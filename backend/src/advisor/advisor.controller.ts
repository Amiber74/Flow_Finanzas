import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/guards/auth.guard';
import { AdvisorService } from './advisor.service';
import {
  AdvisorChatRequestDto,
  AdvisorChatResponseDto,
  AdvisorClearResponseDto,
  AdvisorOverviewResponseDto,
} from './dto/advisor.dto';

@ApiTags('advisor')
@ApiBearerAuth()
@Controller('api/advisor')
export class AdvisorController {
  constructor(private readonly advisorService: AdvisorService) {}

  @Get('overview')
  @ApiOperation({
    summary:
      'Obtiene diagnóstico financiero, puntaje de salud, tips personalizados e historial cifrado del asesor',
  })
  @ApiResponse({ status: 200, type: AdvisorOverviewResponseDto })
  getOverview(
    @Req() req: AuthenticatedRequest,
  ): Promise<AdvisorOverviewResponseDto> {
    return this.advisorService.getOverview(req.user!.id);
  }

  @Post('chat')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Envía una consulta o escenario al asesor financiero híbrido (Gemini API o motor local)',
  })
  @ApiResponse({ status: 200, type: AdvisorChatResponseDto })
  @ApiResponse({ status: 400, description: 'Consulta inválida o demasiado larga' })
  chat(
    @Req() req: AuthenticatedRequest,
    @Body() dto: AdvisorChatRequestDto,
  ): Promise<AdvisorChatResponseDto> {
    return this.advisorService.chat(req.user!.id, dto.message);
  }

  @Delete('messages')
  @ApiOperation({
    summary: 'Elimina el historial de conversación del usuario autenticado',
  })
  @ApiResponse({ status: 200, type: AdvisorClearResponseDto })
  clearMessages(
    @Req() req: AuthenticatedRequest,
  ): Promise<AdvisorClearResponseDto> {
    return this.advisorService.clearMessages(req.user!.id);
  }
}
