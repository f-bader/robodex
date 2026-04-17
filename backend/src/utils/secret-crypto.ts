import crypto from 'crypto';
import config from '../config';

const IV_LENGTH = 12;
const SALT_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const PBKDF2_ITERATIONS = 210000;
const PAYLOAD_VERSION = 'v2';
export const MASKED_SECRET = '********';

function getSecretKeyMaterial(): string {
  if (!config.secretEncryptionKey) {
    throw new Error(
      'SECRET_ENCRYPTION_KEY is required for stored secret encryption (WHEREMYMVPS_TOKEN_ENCRYPTION_KEY is supported temporarily as a fallback)'
    );
  }

  return config.secretEncryptionKey;
}

function getLegacyKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update(getSecretKeyMaterial())
    .digest();
}

function deriveV2Key(salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(getSecretKeyMaterial(), salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha256');
}

function encryptWithKey(value: string, key: Buffer): { iv: Buffer; authTag: Buffer; encrypted: Buffer } {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return { iv, authTag, encrypted };
}

function decryptWithKey(key: Buffer, iv: Buffer, authTag: Buffer, encrypted: Buffer): string {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

export function encryptSecret(value: string): string {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const { iv, authTag, encrypted } = encryptWithKey(value, deriveV2Key(salt));

  return [
    PAYLOAD_VERSION,
    salt.toString('base64'),
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
}

export function decryptSecret(payload: string): string {
  if (payload.startsWith(`${PAYLOAD_VERSION}:`)) {
    const [, saltB64, ivB64, authTagB64, encryptedB64] = payload.split(':');
    if (!saltB64 || !ivB64 || !authTagB64 || !encryptedB64) {
      throw new Error('Invalid encrypted secret payload');
    }

    const salt = Buffer.from(saltB64, 'base64');
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(authTagB64, 'base64');
    const encrypted = Buffer.from(encryptedB64, 'base64');

    return decryptWithKey(deriveV2Key(salt), iv, authTag, encrypted);
  }

  const raw = Buffer.from(payload, 'base64');
  const iv = raw.subarray(0, IV_LENGTH);
  const authTag = raw.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = raw.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  return decryptWithKey(getLegacyKey(), iv, authTag, encrypted);
}

export function encryptOptionalSecret(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return encryptSecret(value);
}

export function decryptOptionalSecret(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return decryptSecret(value);
}
