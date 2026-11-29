import { ConfigService } from '@nestjs/config';
import { CryptoService } from './crypto.service';

const VALID_HEX_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function createService(encryptionKey?: string): CryptoService {
  const mockConfig = {
    get: jest.fn((key: string) =>
      key === 'ENCRYPTION_KEY' ? encryptionKey : undefined,
    ),
  } as unknown as ConfigService;
  return new CryptoService(mockConfig);
}

describe('CryptoService', () => {
  describe('encrypt & decrypt', () => {
    it('should encrypt and decrypt UTF-8 text and empty string correctly', () => {
      const service = createService(VALID_HEX_KEY);
      const samples = [
        'DNI 35.123.456 — José Peña 🔐',
        '',
        'token-secreto-abc-123',
      ];

      for (const plain of samples) {
        const encrypted = service.encrypt(plain);
        expect(service.isEncrypted(encrypted)).toBe(true);
        expect(encrypted.startsWith('enc:v1:')).toBe(true);
        expect(encrypted).not.toContain(plain || 'non-empty-guard');
        expect(service.decrypt(encrypted)).toBe(plain);
      }
    });

    it('should generate a unique random IV per encryption call', () => {
      const service = createService(VALID_HEX_KEY);
      const plain = 'dato-sensible-repetido';

      const first = service.encrypt(plain);
      const second = service.encrypt(plain);

      expect(first.startsWith('enc:v1:')).toBe(true);
      expect(second.startsWith('enc:v1:')).toBe(true);
      expect(first).not.toBe(second);
      expect(service.decrypt(first)).toBe(plain);
      expect(service.decrypt(second)).toBe(plain);
    });

    it('should fail integrity check when ciphertext, IV, authTag, or format is tampered', () => {
      const service = createService(VALID_HEX_KEY);
      const encrypted = service.encrypt('informacion-confidencial');
      const [prefix, version, ivHex, authTagHex, cipherHex] =
        encrypted.split(':');
      const basePrefix = `${prefix}:${version}:`;

      const flipFirstChar = (hex: string): string =>
        (hex[0] === '0' ? '1' : '0') + hex.slice(1);

      const tamperedCipher = `${basePrefix}${ivHex}:${authTagHex}:${flipFirstChar(cipherHex)}`;
      const tamperedIv = `${basePrefix}${flipFirstChar(ivHex)}:${authTagHex}:${cipherHex}`;
      const tamperedTag = `${basePrefix}${ivHex}:${flipFirstChar(authTagHex)}:${cipherHex}`;

      expect(() => service.decrypt(tamperedCipher)).toThrow();
      expect(() => service.decrypt(tamperedIv)).toThrow();
      expect(() => service.decrypt(tamperedTag)).toThrow();
      expect(() => service.decrypt('texto-sin-prefijo')).toThrow();
      expect(() => service.decrypt('enc:v1:malformado')).toThrow();
      expect(() => service.decrypt('enc:v1:zz:aa:bb')).toThrow();
    });
  });

  describe('fail-closed key validation', () => {
    it.each([undefined, '', '   ', '1234', 'g'.repeat(64), 'a'.repeat(63)])(
      'should refuse encryption operations when ENCRYPTION_KEY is invalid (%p)',
      (badKey) => {
        const service = createService(badKey);
        expect(service.isEncryptionConfigured()).toBe(false);
        expect(() => service.encrypt('secreto')).toThrow(/ENCRYPTION_KEY/);
        expect(() => service.decrypt('enc:v1:00:00:00')).toThrow(
          /ENCRYPTION_KEY/,
        );
        expect(() => service.createBlindIndex('user@example.com')).toThrow(
          /ENCRYPTION_KEY/,
        );
      },
    );

    it('should report configured when a valid 64-char hex key is supplied', () => {
      const service = createService(`  ${VALID_HEX_KEY.toUpperCase()}  `);
      expect(service.isEncryptionConfigured()).toBe(true);
    });
  });

  describe('encryptFields & decryptFields', () => {
    it('should encrypt and decrypt only target fields without mutating original object', () => {
      const service = createService(VALID_HEX_KEY);
      const original = {
        id: 'usr-1',
        name: 'Ana Gómez',
        dni: '30111222',
        phone: null as string | null,
        notes: undefined as string | undefined,
      };

      const encrypted = service.encryptFields(original, [
        'dni',
        'phone',
        'notes',
      ]);

      expect(encrypted).not.toBe(original);
      expect(original.dni).toBe('30111222');
      expect(encrypted.id).toBe('usr-1');
      expect(encrypted.name).toBe('Ana Gómez');
      expect(service.isEncrypted(encrypted.dni)).toBe(true);
      expect(encrypted.phone).toBeNull();
      expect(encrypted.notes).toBeUndefined();

      const decrypted = service.decryptFields(encrypted, [
        'dni',
        'phone',
        'notes',
      ]);
      expect(decrypted).toEqual(original);
    });

    it('should throw TypeError when a designated sensitive field is not a string', () => {
      const service = createService(VALID_HEX_KEY);
      const invalidRecord = { dni: 30111222 as unknown as string };

      expect(() => service.encryptFields(invalidRecord, ['dni'])).toThrow(
        TypeError,
      );
      expect(() => service.decryptFields(invalidRecord, ['dni'])).toThrow(
        TypeError,
      );
    });
  });

  describe('hashSecret & verifySecret', () => {
    it('should hash with unique random salt and verify matching secrets', async () => {
      const service = createService(VALID_HEX_KEY);
      const hashA = await service.hashSecret('MiClaveSegura!2026');
      const hashB = await service.hashSecret('MiClaveSegura!2026');

      expect(hashA.startsWith('scrypt:v1:')).toBe(true);
      expect(hashB.startsWith('scrypt:v1:')).toBe(true);
      expect(hashA).not.toBe(hashB);

      await expect(
        service.verifySecret('MiClaveSegura!2026', hashA),
      ).resolves.toBe(true);
      await expect(
        service.verifySecret('MiClaveSegura!2026', hashB),
      ).resolves.toBe(true);
      await expect(service.verifySecret('ClaveErronea', hashA)).resolves.toBe(
        false,
      );
    });

    it('should return false for malformed or corrupted stored hashes', async () => {
      const service = createService(VALID_HEX_KEY);

      await expect(
        service.verifySecret('test', 'plain-password'),
      ).resolves.toBe(false);
      await expect(
        service.verifySecret('test', 'scrypt:v1:onlyonepart'),
      ).resolves.toBe(false);
      await expect(
        service.verifySecret('test', 'scrypt:v1:zzzz:aaaa'),
      ).resolves.toBe(false);
      await expect(
        service.verifySecret('test', 'scrypt:v1:aa:bb'),
      ).resolves.toBe(false);
    });
  });

  describe('deriveSubkey', () => {
    it('should deterministically derive 32-byte distinct subkeys per context and fail closed without key', () => {
      const service = createService(VALID_HEX_KEY);
      const k1 = service.deriveSubkey('auth-session-token:v1');
      const k2 = service.deriveSubkey('auth-session-token:v1');
      const kOther = service.deriveSubkey('other-context:v1');

      expect(Buffer.isBuffer(k1)).toBe(true);
      expect(k1.length).toBe(32);
      expect(k1.equals(k2)).toBe(true);
      expect(k1.equals(kOther)).toBe(false);

      const unconfigured = createService(undefined);
      expect(() => unconfigured.deriveSubkey('auth-session-token:v1')).toThrow(
        /ENCRYPTION_KEY/,
      );
    });
  });

  describe('createBlindIndex', () => {
    it('should be deterministic per context, differ across contexts, and hide plaintext', () => {
      const service = createService(VALID_HEX_KEY);
      const email = 'persona@ejemplo.com';

      const idx1 = service.createBlindIndex(email, 'users.email');
      const idx2 = service.createBlindIndex(email, 'users.email');
      const idxOtherCtx = service.createBlindIndex(email, 'users.backupEmail');

      expect(idx1).toBe(idx2);
      expect(idx1).not.toBe(idxOtherCtx);
      expect(idx1).not.toContain(email);
      expect(idx1).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  describe('maskSensitive', () => {
    it('should mask sensitive values safely across edge cases', () => {
      const service = createService(VALID_HEX_KEY);

      expect(service.maskSensitive('12345678')).toBe('••••5678');
      expect(service.maskSensitive('1234')).toBe('••••');
      expect(service.maskSensitive('12')).toBe('••');
      expect(service.maskSensitive('12345678', 0)).toBe('••••••••');
      expect(service.maskSensitive('12345678', -2)).toBe('••••••••');
      expect(service.maskSensitive('')).toBe('');
    });
  });
});
