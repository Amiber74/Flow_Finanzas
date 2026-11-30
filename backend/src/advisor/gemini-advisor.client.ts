import { GoogleGenAI } from '@google/genai';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdvisorMessageRole } from './interfaces/advisor-message-repository.interface';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
const REQUEST_TIMEOUT_MS = 25_000;

export interface GeminiHistoryTurn {
  role: AdvisorMessageRole;
  content: string;
}

export interface GeminiReplyParams {
  systemInstruction: string;
  history: GeminiHistoryTurn[];
  userMessage: string;
}

@Injectable()
export class GeminiAdvisorClient {
  private readonly apiKey: string;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = (
      this.configService.get<string>('GEMINI_API_KEY') ?? ''
    ).trim();
    this.model =
      (this.configService.get<string>('GEMINI_MODEL') ?? '').trim() ||
      DEFAULT_GEMINI_MODEL;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  getModel(): string {
    return this.model;
  }

  private buildConversationInput(
    history: GeminiHistoryTurn[],
    userMessage: string,
  ): string {
    if (history.length === 0) {
      return userMessage;
    }

    const transcript = history
      .slice(-10)
      .map(
        (turn) =>
          `${turn.role === 'user' ? 'Usuario' : 'Asesor'}: ${turn.content}`,
      )
      .join('\n\n');

    return [
      'Historial reciente de esta conversación:',
      transcript,
      'Consulta actual del usuario:',
      userMessage,
    ].join('\n\n');
  }

  private extractText(interaction: {
    output_text?: string;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
  }): string {
    const direct = interaction.output_text?.trim();
    if (direct) {
      return direct;
    }

    const parts: string[] = [];
    for (const step of interaction.steps ?? []) {
      if (step.type !== 'model_output' || !Array.isArray(step.content)) {
        continue;
      }
      for (const block of step.content) {
        if (block.type === 'text' && typeof block.text === 'string') {
          parts.push(block.text);
        }
      }
    }

    return parts.join('\n').trim();
  }

  async generateReply(params: GeminiReplyParams): Promise<string> {
    if (!this.isConfigured()) {
      throw new Error('GEMINI_API_KEY no configurada.');
    }

    const ai = new GoogleGenAI({ apiKey: this.apiKey });
    const input = this.buildConversationInput(
      params.history,
      params.userMessage,
    );

    const interaction = await ai.interactions.create(
      {
        model: this.model,
        system_instruction: params.systemInstruction,
        input,
        store: false,
        generation_config: {
          max_output_tokens: 1000,
        },
      },
      {
        timeout_ms: REQUEST_TIMEOUT_MS,
      },
    );

    const text = this.extractText(interaction);
    if (!text) {
      throw new Error('Gemini devolvió una respuesta vacía.');
    }

    return text;
  }
}
