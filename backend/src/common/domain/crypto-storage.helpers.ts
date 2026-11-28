import { CryptoService } from '../security/crypto.service';
import { roundMoney } from './money-date.utils';

export function encryptNumber(crypto: CryptoService, value: number): string {
  return crypto.encrypt(String(roundMoney(value)));
}

export function decryptNumber(crypto: CryptoService, encrypted: string): number {
  const raw = crypto.decrypt(encrypted);
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    throw new Error('Dato numérico cifrado corrupto.');
  }
  return parsed;
}

export function encryptOptionalNumber(
  crypto: CryptoService,
  value: number | null | undefined,
): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return encryptNumber(crypto, value);
}

export function decryptOptionalNumber(
  crypto: CryptoService,
  encrypted: string | null | undefined,
): number | null {
  if (encrypted === null || encrypted === undefined) {
    return null;
  }
  return decryptNumber(crypto, encrypted);
}

export function encryptOptionalString(
  crypto: CryptoService,
  value: string | null | undefined,
): string | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return crypto.encrypt(value);
}

export function decryptOptionalString(
  crypto: CryptoService,
  encrypted: string | null | undefined,
): string | null {
  if (encrypted === null || encrypted === undefined) {
    return null;
  }
  return crypto.decrypt(encrypted);
}
