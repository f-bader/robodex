import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import config from '../src/config';
import { decryptSecret, encryptSecret } from '../src/utils/secret-crypto';

function buildLegacyPayload(value: string): string {
  const key = crypto
    .createHash('sha256')
    .update(config.secretEncryptionKey || '')
    .digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

describe('secret-crypto', () => {
  it('encrypts new secrets with the v2 payload format', () => {
    const payload = encryptSecret('hello-world');

    expect(payload.startsWith('v2:')).toBe(true);
    expect(decryptSecret(payload)).toBe('hello-world');
  });

  it('decrypts legacy payloads created with the original SHA-256 key derivation', () => {
    const payload = buildLegacyPayload('legacy-secret');

    expect(decryptSecret(payload)).toBe('legacy-secret');
  });
});
