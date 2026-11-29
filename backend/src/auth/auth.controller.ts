import {
  Body,
  Controller,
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
import { AuthService } from './auth.service';
import { Public } from './decorators/public.decorator';
import {
  AuthResponseDto,
  AuthStatusResponseDto,
  AuthUserDto,
  ChangePasswordDto,
  LoginDto,
} from './dto/auth.dto';
import { AuthenticatedRequest } from './guards/auth.guard';

@ApiTags('auth')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private extractClientIp(req: AuthenticatedRequest): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || 'unknown';
  }

  @Public()
  @Get('status')
  @ApiOperation({ summary: 'Consulta el estado de inicialización de auth' })
  @ApiResponse({ status: 200, type: AuthStatusResponseDto })
  getStatus(): Promise<AuthStatusResponseDto> {
    return this.authService.getStatus();
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Inicia sesión y emite token de acceso HS256' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas' })
  @ApiResponse({ status: 429, description: 'Demasiados intentos fallidos' })
  login(
    @Body() dto: LoginDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<AuthResponseDto> {
    return this.authService.login(dto, this.extractClientIp(req));
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Obtiene el usuario autenticado actual' })
  @ApiResponse({ status: 200, type: AuthUserDto })
  getMe(@Req() req: AuthenticatedRequest): Promise<AuthUserDto> {
    return this.authService.getCurrentUser(req.user!.id);
  }

  @ApiBearerAuth()
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cambia la contraseña actual, revoca sesiones previas y emite nuevo token',
  })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 400, description: 'Nueva contraseña inválida o igual' })
  @ApiResponse({ status: 401, description: 'Contraseña actual incorrecta' })
  changePassword(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ChangePasswordDto,
  ): Promise<AuthResponseDto> {
    return this.authService.changePassword(req.user!.id, dto);
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoca la sesión actual incrementando tokenVersion' })
  @ApiResponse({ status: 200, description: 'Sesión cerrada' })
  async logout(@Req() req: AuthenticatedRequest): Promise<{ ok: boolean }> {
    await this.authService.logout(req.user!.id);
    return { ok: true };
  }
}
