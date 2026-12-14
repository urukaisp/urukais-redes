import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export interface EncryptedTokenPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
  keyVersion: string;
}

const GCM_NONCE_BYTES = 12;
const GCM_TAG_BYTES = 16;

@Injectable()
export class TokenCipherService {
  private readonly key: Buffer;
  private readonly keyVersion: string;

  constructor(config: ConfigService) {
    const rawKey = config.getOrThrow<string>('OAUTH_ENCRYPTION_KEY');
    if (!/^[0-9a-fA-F]{64}$/.test(rawKey)) {
      throw new Error('OAUTH_ENCRYPTION_KEY must be exactly 64 hexadecimal characters (32 bytes)');
    }
    this.key = Buffer.from(rawKey, 'hex');
    this.keyVersion = config.get<string>('OAUTH_ENCRYPTION_KEY_VERSION') ?? 'v1';
  }

  encrypt(plainText: string, associatedData?: string): EncryptedTokenPayload {
    if (!plainText) throw new Error('Token plaintext must not be empty');
    const iv = randomBytes(GCM_NONCE_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv, { authTagLength: GCM_TAG_BYTES });
    if (associatedData) cipher.setAAD(Buffer.from(associatedData, 'utf8'));
    const ciphertext = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    return {
      ciphertext: ciphertext.toString('base64'),
      iv: iv.toString('hex'),
      authTag: cipher.getAuthTag().toString('hex'),
      keyVersion: this.keyVersion,
    };
  }

  decrypt(payload: EncryptedTokenPayload, associatedData?: string): string {
    if (!/^[0-9a-fA-F]{24}$/.test(payload.iv) || !/^[0-9a-fA-F]{32}$/.test(payload.authTag)) {
      throw new Error('Invalid encrypted token payload');
    }
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.key,
      Buffer.from(payload.iv, 'hex'),
      { authTagLength: GCM_TAG_BYTES },
    );
    if (associatedData) decipher.setAAD(Buffer.from(associatedData, 'utf8'));
    decipher.setAuthTag(Buffer.from(payload.authTag, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(payload.ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  }
}
