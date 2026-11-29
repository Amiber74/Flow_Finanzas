import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';

const ENCRYPTION_PREFIX = 'enc:v1:';
const HASH_PREFIX = 'scrypt:v1:';
const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH_BYTES = 32;
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;

/**
 * Servicio criptográfico para proteger datos sensibles en reposo:
 * - Cifrado autenticado reversible AES-256-GCM para PII y secretos recuperables.
 * - Hashing unidireccional con scrypt y sal aleatoria para contraseñas/credenciales.
 * - Blind index HMAC-SHA256 con subclave derivada (HKDF) para búsquedas exactas.
 * - Enmascaramiento para exposición segura en API/UI.
 */
@Injectable()
export class CryptoService implements OnModuleInit {
  private readonly logger = new Logger(CryptoService.name);
  private readonly masterKey: Buffer | null;

  constructor(private readonly configService: ConfigService) {
    this.masterKey = this.parseEncryptionKey(
      this.configService.get<string>('ENCRYPTION_KEY'),
    );
  }

  onModuleInit(): void {
    if (this.masterKey === null) {
      this.logger.warn(
        'ENCRYPTION_KEY no está configurada o es inválida (debe tener 64 caracteres hexadecimales). Las operaciones de cifrado fallarán hasta configurarla en .env.',
      );
    }
  }

  private parseEncryptionKey(rawKey?: string): Buffer | null {
    if (!rawKey) {
      return null;
    }
    const trimmed = rawKey.trim();
    if (!/^[0-9a-fA-F]{64}$/.test(trimmed)) {
      return null;
    }
    return Buffer.from(trimmed, 'hex');
  }

  private getMasterKeyOrThrow(): Buffer {
    if (this.masterKey === null) {
      throw new Error(
        'ENCRYPTION_KEY inválida o ausente. Definí una clave de 32 bytes (64 caracteres hexadecimales) en backend/.env.',
      );
    }
    return this.masterKey;
  }

  isEncryptionConfigured(): boolean {
    return this.masterKey !== null;
  }

  isEncrypted(value: string): boolean {
    return typeof value === 'string' && value.startsWith(ENCRYPTION_PREFIX);
  }

  encrypt(plainText: string): string {
    const key = this.getMasterKeyOrThrow();
    const iv = randomBytes(IV_LENGTH_BYTES);
    const cipher = createCipheriv(ALGORITHM, key, iv, {
      authTagLength: AUTH_TAG_LENGTH_BYTES,
    });
    const encrypted = Buffer.concat([
      cipher.update(plainText, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    return `${ENCRYPTION_PREFIX}${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  decrypt(payload: string): string {
    const key = this.getMasterKeyOrThrow();
    if (!this.isEncrypted(payload)) {
      throw new Error('El payload cifrado no posee el formato esperado.');
    }

    const raw = payload.slice(ENCRYPTION_PREFIX.length);
    const parts = raw.split(':');
    if (parts.length !== 3) {
      throw new Error('Estructura de payload cifrado inválida.');
    }

    const [ivHex, authTagHex, cipherHex] = parts;
    if (
      !/^[0-9a-fA-F]+$/.test(ivHex) ||
      !/^[0-9a-fA-F]+$/.test(authTagHex) ||
      (cipherHex !== '' &&
        (!/^[0-9a-fA-F]+$/.test(cipherHex) || cipherHex.length % 2 !== 0))
    ) {
      throw new Error('Codificación hexadecimal inválida en payload cifrado.');
    }

    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    if (
      iv.length !== IV_LENGTH_BYTES ||
      authTag.length !== AUTH_TAG_LENGTH_BYTES
    ) {
      throw new Error('Longitud de IV o authTag inválida en payload cifrado.');
    }

    const decipher = createDecipheriv(ALGORITHM, key, iv, {
      authTagLength: AUTH_TAG_LENGTH_BYTES,
    });
    decipher.setAuthTag(authTag);

    const cipherBuffer = Buffer.from(cipherHex, 'hex');
    try {
      const decrypted = Buffer.concat([
        decipher.update(cipherBuffer),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      throw new Error(
        'No se pudo descifrar o verificar la integridad del dato.',
      );
    }
  }

  encryptFields<T extends Record<string, unknown>>(
    record: T,
    fields: readonly (keyof T)[],
  ): T {
    const result = { ...record };
    for (const field of fields) {
      const value = result[field];
      if (value === null || value === undefined) {
        continue;
      }
      if (typeof value !== 'string') {
        throw new TypeError(
          `El campo sensible "${String(field)}" debe ser de tipo string para encriptarse.`,
        );
      }
      (result as Record<keyof T, unknown>)[field] = this.encrypt(value);
    }
    return result;
  }

  decryptFields<T extends Record<string, unknown>>(
    record: T,
    fields: readonly (keyof T)[],
  ): T {
    const result = { ...record };
    for (const field of fields) {
      const value = result[field];
      if (value === null || value === undefined) {
        continue;
      }
      if (typeof value !== 'string') {
        throw new TypeError(
          `El campo sensible "${String(field)}" debe ser de tipo string para desencriptarse.`,
        );
      }
      (result as Record<keyof T, unknown>)[field] = this.decrypt(value);
    }
    return result;
  }

  deriveSubkey(context: string): Buffer {
    const masterKey = this.getMasterKeyOrThrow();
    return Buffer.from(
      hkdfSync(
        'sha256',
        masterKey,
        Buffer.alloc(0),
        Buffer.from(`subkey:${context}`, 'utf8'),
        KEY_LENGTH_BYTES,
      ),
    );
  }

  /**
   * Genera un índice ciego determinista (HMAC-SHA256) usando una subclave derivada vía HKDF.
   * Para búsquedas case-insensitive (por ejemplo, email), el llamador debe normalizar el valor
   * (ej. `value.trim().toLowerCase()`) antes de indexar o consultar.
   */
  createBlindIndex(value: string, context = 'default'): string {
    const masterKey = this.getMasterKeyOrThrow();
    const subkey = Buffer.from(
      hkdfSync(
        'sha256',
        masterKey,
        Buffer.alloc(0),
        Buffer.from(`blind-index:${context}`, 'utf8'),
        KEY_LENGTH_BYTES,
      ),
    );
    return createHmac('sha256', subkey).update(value, 'utf8').digest('hex');
  }

  async hashSecret(secret: string): Promise<string> {
    const salt = randomBytes(SCRYPT_SALT_BYTES);
    const derivedKey = await new Promise<Buffer>((resolve, reject) => {
      scrypt(secret, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS, (err, key) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(key);
      });
    });
    return `${HASH_PREFIX}${salt.toString('hex')}:${derivedKey.toString('hex')}`;
  }

  async verifySecret(secret: string, storedHash: string): Promise<boolean> {
    if (typeof storedHash !== 'string' || !storedHash.startsWith(HASH_PREFIX)) {
      return false;
    }

    const raw = storedHash.slice(HASH_PREFIX.length);
    const parts = raw.split(':');
    if (parts.length !== 2) {
      return false;
    }

    const [saltHex, hashHex] = parts;
    if (
      !/^[0-9a-fA-F]+$/.test(saltHex) ||
      !/^[0-9a-fA-F]+$/.test(hashHex) ||
      saltHex.length % 2 !== 0 ||
      hashHex.length % 2 !== 0
    ) {
      return false;
    }

    const salt = Buffer.from(saltHex, 'hex');
    const expectedHash = Buffer.from(hashHex, 'hex');
    if (
      salt.length !== SCRYPT_SALT_BYTES ||
      expectedHash.length !== SCRYPT_KEY_LENGTH
    ) {
      return false;
    }

    const derivedKey = await new Promise<Buffer>((resolve, reject) => {
      scrypt(secret, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS, (err, key) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(key);
      });
    });

    return timingSafeEqual(derivedKey, expectedHash);
  }

  maskSensitive(value: string, visibleEnd = 4): string {
    if (!value) {
      return '';
    }
    if (visibleEnd <= 0 || value.length <= visibleEnd) {
      return '•'.repeat(value.length);
    }
    return '•'.repeat(value.length - visibleEnd) + value.slice(-visibleEnd);
  }
}
