import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AdvisorInsightsService,
  FinancialContextSnapshot,
  FinancialDiagnosticResult,
} from './advisor-insights.service';
import {
  AdvisorChatResponseDto,
  AdvisorClearResponseDto,
  AdvisorMessageDto,
  AdvisorOverviewResponseDto,
} from './dto/advisor.dto';
import { GeminiAdvisorClient } from './gemini-advisor.client';
import {
  ADVISOR_MESSAGE_REPOSITORY,
  AdvisorMessageEntity,
  AdvisorResponseMode,
  IAdvisorMessageRepository,
} from './interfaces/advisor-message-repository.interface';

@Injectable()
export class AdvisorService {
  private readonly logger = new Logger(AdvisorService.name);

  constructor(
    @Inject(ADVISOR_MESSAGE_REPOSITORY)
    private readonly messageRepo: IAdvisorMessageRepository,
    private readonly insightsService: AdvisorInsightsService,
    private readonly geminiClient: GeminiAdvisorClient,
  ) {}

  private toMessageDto(entity: AdvisorMessageEntity): AdvisorMessageDto {
    return {
      id: entity.id,
      role: entity.role,
      content: entity.content,
      mode: entity.mode,
      createdAt: entity.createdAt,
    };
  }

  private buildSystemInstruction(
    snapshot: FinancialContextSnapshot,
    diagnostic: FinancialDiagnosticResult,
  ): string {
    const contextJson = this.insightsService.serializeContextForAi(
      snapshot,
      diagnostic,
    );

    return [
      'Sos el Asesor Financiero Personal de Finanzas Flow.',
      'Tu objetivo es aconsejar al usuario según su situación financiera real actual y darle tips concretos y accionables para mejorarla.',
      '',
      'Reglas obligatorias:',
      '1. Respondé siempre en español claro y cercano (voseo argentino natural: "vos", "tenés", "podés").',
      '2. Seguí la filosofía "Pay Yourself First": priorizá separar ahorro al cobrar, cuidar el Saldo Libre Real (dinero realmente disponible tras obligaciones pendientes y resúmenes de tarjeta) y vigilar las cuotas futuras.',
      '3. Usá EXCLUSIVAMENTE las cifras del JSON de contexto financiero provisto abajo. Nunca inventes saldos, cuentas, cotizaciones ni consumos; si falta algún dato (por ejemplo, tipo de cambio o tasa de interés de cuotas), decilo explícitamente.',
      '4. Sé conciso y estructurado (usá viñetas cortas y **negritas** para montos y veredictos).',
      '5. Si el usuario plantea una compra o escenario, calculá el impacto sobre su Saldo Libre Real y su proyección de tarjetas a 6 meses, emití un veredicto claro (Viable / Con cautela / No recomendable por ahora) y cerrá con 1 o 2 tips prácticos.',
      '6. Incluí de forma natural una breve aclaración cuando des recomendaciones de compra o inversión de que es orientación de presupuesto personal, no asesoramiento financiero o impositivo regulado.',
      '',
      'Contexto financiero actual del usuario (sin datos identificatorios personales):',
      contextJson,
    ].join('\n');
  }

  async getOverview(userId: string): Promise<AdvisorOverviewResponseDto> {
    const [snapshot, messages] = await Promise.all([
      this.insightsService.buildSnapshot(),
      this.messageRepo.findByUserId(userId),
    ]);
    const diagnostic = this.insightsService.buildDiagnostic(snapshot);

    return {
      aiEnabled: this.geminiClient.isConfigured(),
      aiModel: this.geminiClient.getModel(),
      healthScore: diagnostic.healthScore,
      healthLevel: diagnostic.healthLevel,
      summary: diagnostic.summary,
      tips: diagnostic.tips,
      suggestedPrompts: diagnostic.suggestedPrompts,
      metricsSummary: diagnostic.metricsSummary,
      messages: messages.map((msg) => this.toMessageDto(msg)),
    };
  }

  async chat(userId: string, message: string): Promise<AdvisorChatResponseDto> {
    const snapshot = await this.insightsService.buildSnapshot();
    const diagnostic = this.insightsService.buildDiagnostic(snapshot);
    const previousMessages = await this.messageRepo.findByUserId(userId);

    const initialMode: AdvisorResponseMode = this.geminiClient.isConfigured()
      ? 'GEMINI'
      : 'LOCAL_ENGINE';

    const userMessage = await this.messageRepo.append({
      userId,
      role: 'user',
      content: message,
      mode: initialMode,
    });

    let replyContent: string;
    let mode: AdvisorResponseMode = 'LOCAL_ENGINE';
    let fallbackNotice: string | null = null;

    if (this.geminiClient.isConfigured()) {
      try {
        const systemInstruction = this.buildSystemInstruction(
          snapshot,
          diagnostic,
        );
        replyContent = await this.geminiClient.generateReply({
          systemInstruction,
          history: previousMessages.slice(-10).map((turn) => ({
            role: turn.role,
            content: turn.content,
          })),
          userMessage: message,
        });
        mode = 'GEMINI';
      } catch (err) {
        const errorName = err instanceof Error ? err.name : 'UnknownError';
        this.logger.warn(
          `Gemini no disponible (${errorName}); respondiendo con motor local.`,
        );
        fallbackNotice =
          'No pudimos conectar con Gemini en este momento; respondí con el motor financiero local usando tus saldos reales.';
        replyContent = this.insightsService.buildLocalReply(
          message,
          snapshot,
          diagnostic,
        );
      }
    } else {
      replyContent = this.insightsService.buildLocalReply(
        message,
        snapshot,
        diagnostic,
      );
    }

    const assistantMessage = await this.messageRepo.append({
      userId,
      role: 'assistant',
      content: replyContent,
      mode,
    });

    return {
      userMessage: this.toMessageDto(userMessage),
      assistantMessage: this.toMessageDto(assistantMessage),
      mode,
      fallbackNotice,
    };
  }

  async clearMessages(userId: string): Promise<AdvisorClearResponseDto> {
    const clearedCount = await this.messageRepo.clearByUserId(userId);
    return { clearedCount };
  }
}
