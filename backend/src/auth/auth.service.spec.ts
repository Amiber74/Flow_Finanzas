import { HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ICollectionStorage } from '../common/persistence/collection-storage.interface';
import { CryptoService } from '../common/security/crypto.service';
import { AuthService } from './auth.service';
import { JsonUserRepository } from './repositories/json-user.repository';
import { TokenService } from './token.service';

const VALID_HEX_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

class InMemoryCollectionStorage implements ICollectionStorage {
  readonly collections = new Map<string, unknown[]>();
  private queue = Promise.resolve();

  async runExclusive<T>(
    _lockKey: string,
    task: () => Promise<T>,
  ): Promise<T> {
    const prev = this.queue;
    let release!: () => void;
    this.queue = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      return await task();
    } finally {
      release();
    }
  }

  async readCollection<T>(collectionName: string): Promise<T[]> {
    return (this.collections.get(collectionName) as T[] | undefined) ?? [];
  }

  async writeCollection<T>(collectionName: string, data: T[]): Promise<void> {
    this.collections.set(collectionName, JSON.parse(JSON.stringify(data)));
  }

  async checkConnection(): Promise<void> {}
}

function buildAuthHarness(env: Record<string, string | undefined>) {
  const storage = new InMemoryCollectionStorage();
  const configService = {
    get: jest.fn((key: string) => env[key]),
  } as unknown as ConfigService;
  const cryptoService = new CryptoService(configService);
  const userRepo = new JsonUserRepository(storage, cryptoService);
  const tokenService = new TokenService(configService, cryptoService);
  const authService = new AuthService(
    userRepo,
    configService,
    cryptoService,
    tokenService,
  );
  return { storage, authService, userRepo };
}

describe('AuthService', () => {
  it('fails closed when bootstrapping without AUTH_ADMIN_INITIAL_PASSWORD', async () => {
    const { authService } = buildAuthHarness({
      ENCRYPTION_KEY: VALID_HEX_KEY,
      AUTH_ADMIN_USERNAME: 'admin',
    });

    await expect(authService.onModuleInit()).rejects.toThrow(
      /AUTH_ADMIN_INITIAL_PASSWORD/,
    );
  });

  it('bootstraps initial admin user encrypted at rest, signs in, changes password, revokes previous token, and logs out', async () => {
    const { authService, storage } = buildAuthHarness({
      ENCRYPTION_KEY: VALID_HEX_KEY,
      AUTH_ADMIN_USERNAME: 'admin',
      AUTH_ADMIN_INITIAL_PASSWORD: 'InitTempPassword1!',
    });

    await authService.onModuleInit();

    const storedUsers = storage.collections.get('users.json') as Array<{
      username: string;
      passwordHash: string;
      usernameBlindIndex: string;
    }>;
    expect(storedUsers).toHaveLength(1);
    expect(storedUsers[0].username.startsWith('enc:v1:')).toBe(true);
    expect(storedUsers[0].passwordHash.startsWith('scrypt:v1:')).toBe(true);
    expect(storedUsers[0].username).not.toContain('admin');
    expect(storedUsers[0].passwordHash).not.toContain('InitTempPassword1!');

    await expect(
      authService.login({ username: 'admin', password: 'wrong' }, '127.0.0.1'),
    ).rejects.toThrow(UnauthorizedException);

    const session1 = await authService.login(
      { username: 'ADMIN', password: 'InitTempPassword1!' },
      '127.0.0.1',
    );
    expect(session1.user.username).toBe('admin');
    expect(session1.user.mustChangePassword).toBe(true);

    const validated1 = await authService.validateToken(session1.accessToken);
    expect(validated1.id).toBe(session1.user.id);

    const session2 = await authService.changePassword(session1.user.id, {
      currentPassword: 'InitTempPassword1!',
      newPassword: 'MiNuevaClaveSegura99',
    });
    expect(session2.user.mustChangePassword).toBe(false);
    expect(session2.accessToken).not.toBe(session1.accessToken);

    // Previous token must be revoked after password change
    await expect(
      authService.validateToken(session1.accessToken),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      authService.validateToken(session2.accessToken),
    ).resolves.toMatchObject({ username: 'admin', mustChangePassword: false });

    // Logout revokes current token
    await authService.logout(session2.user.id);
    await expect(
      authService.validateToken(session2.accessToken),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('blocks login attempts with 429 Too Many Requests after 8 consecutive failures', async () => {
    const { authService } = buildAuthHarness({
      ENCRYPTION_KEY: VALID_HEX_KEY,
      AUTH_ADMIN_USERNAME: 'admin',
      AUTH_ADMIN_INITIAL_PASSWORD: 'InitTempPassword1!',
    });
    await authService.onModuleInit();

    for (let i = 0; i < 8; i += 1) {
      await expect(
        authService.login({ username: 'admin', password: 'bad' }, '10.0.0.5'),
      ).rejects.toThrow(UnauthorizedException);
    }

    try {
      await authService.login(
        { username: 'admin', password: 'InitTempPassword1!' },
        '10.0.0.5',
      );
      fail('Expected 429 rate limit error');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  });
});
