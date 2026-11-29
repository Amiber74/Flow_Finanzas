import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { CryptoService } from '../common/security/crypto.service';

export interface AuthTokenPayload {
  sub: string;
  ver: number;
  iat: number;
  exp: number;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly configService: ConfigService,
    private readonly cryptoService: CryptoService,
  ) {}

  private getSigningKey(): Buffer {
    const rawSecret = (
      this.configService.get<string>('JWT_SECRET') || ''
    ).trim();
    if (rawSecret.length >= 32) {
      return Buffer.from(rawSecret, 'utf8');
    }
    return this.cryptoService.deriveSubkey('auth-session-token:v1');
  }

  private getTtlSeconds(): number {
    const rawHours = Number(
      this.configService.get<string>('AUTH_TOKEN_TTL_HOURS') || 12,
    );
    const hours = Number.isFinite(rawHours) && rawHours > 0 ? rawHours : 12;
    return Math.round(hours * 3600);
  }

  signToken(subject: { sub: string; ver: number }): {
    token: string;
    expiresAt: string;
  } {
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + this.getTtlSeconds();
    const header = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
      'utf8',
    ).toString('base64url');
    const body = Buffer.from(
      JSON.stringify({
        sub: subject.sub,
        ver: subject.ver,
        iat,
        exp,
      }),
      'utf8',
    ).toString('base64url');

    const signingInput = `${header}.${body}`;
    const signature = createHmac('sha256', this.getSigningKey())
      .update(signingInput, 'utf8')
      .digest('base64url');

    return {
      token: `${signingInput}.${signature}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  verifyToken(token: string): AuthTokenPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Formato de token inválido.');
    }

    const [headerB64, bodyB64, signatureB64] = parts;
    if (!headerB64 || !bodyB64 || !signatureB64) {
      throw new Error('Token incompleto.');
    }

    const signingInput = `${headerB64}.${bodyB64}`;
    const expectedSig = createHmac('sha256', this.getSigningKey())
      .update(signingInput, 'utf8')
      .digest();
    const providedSig = Buffer.from(signatureB64, 'base64url');

    if (
      providedSig.length !== expectedSig.length ||
      !timingSafeEqual(providedSig, expectedSig)
    ) {
      throw new Error('Firma de token inválida.');
    }

    let header: { alg?: string; typ?: string };
    let payload: AuthTokenPayload;
    try {
      header = JSON.parse(
        Buffer.from(headerB64, 'base64url').toString('utf8'),
      ) as { alg?: string; typ?: string };
      payload = JSON.parse(
        Buffer.from(bodyB64, 'base64url').toString('utf8'),
      ) as AuthTokenPayload;
    } catch {
      throw new Error('Payload de token ilegible.');
    }

    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      throw new Error('Algoritmo de token inválido.');
    }

    if (
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.ver !== 'number' ||
      typeof payload.exp !== 'number'
    ) {
      throw new Error('Claims de token inválidos.');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec >= payload.exp) {
      throw new Error('Token expirado.');
    }

    return payload;
  }
}
