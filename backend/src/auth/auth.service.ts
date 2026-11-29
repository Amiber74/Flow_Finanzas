import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CryptoService } from '../common/security/crypto.service';
import {
  AuthResponseDto,
  AuthStatusResponseDto,
  AuthUserDto,
  ChangePasswordDto,
  LoginDto,
} from './dto/auth.dto';
import {
  IUserRepository,
  USER_REPOSITORY,
  UserEntity,
} from './interfaces/user-repository.interface';
import { TokenService } from './token.service';

const USERNAME_BLIND_CONTEXT = 'auth:username';
const MAX_FAILED_ATTEMPTS = 8;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService implements OnModuleInit {
  private bootstrapPromise: Promise<void> | null = null;
  private dummyHashPromise: Promise<string> | null = null;
  private readonly failedAttempts = new Map<
    string,
    { count: number; resetAt: number }
  >();

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    private readonly configService: ConfigService,
    private readonly cryptoService: CryptoService,
    private readonly tokenService: TokenService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.ensureBootstrapUser();
  }

  private getDummyHash(): Promise<string> {
    if (!this.dummyHashPromise) {
      this.dummyHashPromise = this.cryptoService.hashSecret(
        'finanzas-flow-constant-time-dummy-secret',
      );
    }
    return this.dummyHashPromise;
  }

  private toUserDto(entity: UserEntity): AuthUserDto {
    return {
      id: entity.id,
      username: entity.username,
      mustChangePassword: entity.mustChangePassword,
      lastLoginAt: entity.lastLoginAt,
    };
  }

  private normalizeUsername(username: string): string {
    return username.trim().toLowerCase();
  }

  async ensureBootstrapUser(): Promise<void> {
    if (!this.bootstrapPromise) {
      this.bootstrapPromise = (async () => {
        const count = await this.userRepository.count();
        if (count > 0) {
          return;
        }

        const username = this.normalizeUsername(
          this.configService.get<string>('AUTH_ADMIN_USERNAME') || 'admin',
        );
        const initialPassword = (
          this.configService.get<string>('AUTH_ADMIN_INITIAL_PASSWORD') || ''
        ).trim();

        if (!initialPassword) {
          throw new Error(
            'AUTH_ADMIN_INITIAL_PASSWORD es obligatorio cuando no existen usuarios registrados.',
          );
        }

        const usernameBlindIndex = this.cryptoService.createBlindIndex(
          username,
          USERNAME_BLIND_CONTEXT,
        );
        const passwordHash = await this.cryptoService.hashSecret(initialPassword);

        await this.userRepository.create({
          username,
          usernameBlindIndex,
          passwordHash,
          mustChangePassword: true,
          tokenVersion: 1,
          lastLoginAt: null,
        });
      })().catch((err) => {
        this.bootstrapPromise = null;
        throw err;
      });
    }
    return this.bootstrapPromise;
  }

  private getRateLimitKey(clientIp: string, normalizedUsername: string): string {
    return `${clientIp || 'unknown'}:${normalizedUsername}`;
  }

  private assertNotRateLimited(rateKey: string): void {
    const entry = this.failedAttempts.get(rateKey);
    if (!entry) return;
    const now = Date.now();
    if (now >= entry.resetAt) {
      this.failedAttempts.delete(rateKey);
      return;
    }
    if (entry.count >= MAX_FAILED_ATTEMPTS) {
      throw new HttpException(
        'Demasiados intentos fallidos. Esperá unos minutos.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private recordFailedAttempt(rateKey: string): void {
    const now = Date.now();
    const existing = this.failedAttempts.get(rateKey);
    if (!existing || now >= existing.resetAt) {
      this.failedAttempts.set(rateKey, {
        count: 1,
        resetAt: now + RATE_LIMIT_WINDOW_MS,
      });
      return;
    }
    existing.count += 1;
  }

  async getStatus(): Promise<AuthStatusResponseDto> {
    await this.ensureBootstrapUser();
    const count = await this.userRepository.count();
    return {
      authEnabled: true,
      initialized: count > 0,
    };
  }

  async login(dto: LoginDto, clientIp = 'unknown'): Promise<AuthResponseDto> {
    await this.ensureBootstrapUser();

    const normalizedUsername = this.normalizeUsername(dto.username);
    const rateKey = this.getRateLimitKey(clientIp, normalizedUsername);
    this.assertNotRateLimited(rateKey);

    const blindIndex = this.cryptoService.createBlindIndex(
      normalizedUsername,
      USERNAME_BLIND_CONTEXT,
    );
    const user =
      await this.userRepository.findByUsernameBlindIndex(blindIndex);

    if (!user) {
      await this.cryptoService.verifySecret(
        dto.password,
        await this.getDummyHash(),
      );
      this.recordFailedAttempt(rateKey);
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    const passwordMatches = await this.cryptoService.verifySecret(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      this.recordFailedAttempt(rateKey);
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    this.failedAttempts.delete(rateKey);

    const updatedUser = await this.userRepository.update(user.id, {
      lastLoginAt: new Date().toISOString(),
    });
    const { token, expiresAt } = this.tokenService.signToken({
      sub: updatedUser.id,
      ver: updatedUser.tokenVersion,
    });

    return {
      accessToken: token,
      expiresAt,
      user: this.toUserDto(updatedUser),
    };
  }

  async validateToken(token: string): Promise<AuthUserDto> {
    let payload: { sub: string; ver: number };
    try {
      payload = this.tokenService.verifyToken(token);
    } catch {
      throw new UnauthorizedException('Sesión inválida o expirada.');
    }

    const user = await this.userRepository.findById(payload.sub);
    if (!user || user.tokenVersion !== payload.ver) {
      throw new UnauthorizedException('Sesión inválida o revocada.');
    }

    return this.toUserDto(user);
  }

  async getCurrentUser(userId: string): Promise<AuthUserDto> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado.');
    }
    return this.toUserDto(user);
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<AuthResponseDto> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado.');
    }

    const currentValid = await this.cryptoService.verifySecret(
      dto.currentPassword,
      user.passwordHash,
    );
    if (!currentValid) {
      throw new UnauthorizedException('La contraseña actual es incorrecta.');
    }

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        'La nueva contraseña debe ser distinta a la actual.',
      );
    }

    const newHash = await this.cryptoService.hashSecret(dto.newPassword);
    const updatedUser = await this.userRepository.update(user.id, {
      passwordHash: newHash,
      mustChangePassword: false,
      tokenVersion: user.tokenVersion + 1,
    });

    const { token, expiresAt } = this.tokenService.signToken({
      sub: updatedUser.id,
      ver: updatedUser.tokenVersion,
    });

    return {
      accessToken: token,
      expiresAt,
      user: this.toUserDto(updatedUser),
    };
  }

  async logout(userId: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      return;
    }
    await this.userRepository.update(user.id, {
      tokenVersion: user.tokenVersion + 1,
    });
  }
}
