import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dns from 'dns';
import sharp from 'sharp';
import logger from './logger';
import { ContactService } from '../services/contact.service';

const UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');
const PHOTOS_DIR = path.join(UPLOADS_DIR, 'photos');
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);

/**
 * Blocked IP ranges for SSRF prevention.
 * Returns true if the IP address is in a private/reserved range.
 */
function isPrivateIP(ip: string): boolean {
  // IPv4 private/reserved ranges
  const parts = ip.split('.').map(Number);
  if (parts.length === 4 && parts.every(p => p >= 0 && p <= 255)) {
    if (parts[0] === 127) return true;                                    // 127.0.0.0/8 loopback
    if (parts[0] === 10) return true;                                     // 10.0.0.0/8 private
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true; // 172.16.0.0/12 private
    if (parts[0] === 192 && parts[1] === 168) return true;               // 192.168.0.0/16 private
    if (parts[0] === 169 && parts[1] === 254) return true;               // 169.254.0.0/16 link-local
    if (parts[0] === 0) return true;                                      // 0.0.0.0/8
  }

  // IPv6 private/reserved
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;           // loopback / unspecified
  if (normalized.startsWith('fd') || normalized.startsWith('fc')) return true; // fd00::/8 unique local
  if (normalized.startsWith('fe80')) return true;                         // fe80::/10 link-local

  return false;
}

/**
 * Validate a URL for SSRF safety: enforce http/https scheme and
 * resolve the hostname to ensure it does not point to a private IP.
 */
async function validateUrl(urlStr: string): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error('Invalid URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Blocked URL scheme: ${parsed.protocol}`);
  }

  // Resolve hostname to IP and check against blocklist
  const hostname = parsed.hostname;
  try {
    const { address } = await dns.promises.lookup(hostname);
    if (isPrivateIP(address)) {
      throw new Error(`Blocked private IP for hostname: ${hostname}`);
    }
  } catch (err: unknown) {
    if (err instanceof Error && err.message.startsWith('Blocked')) throw err;
    throw new Error(`DNS resolution failed for hostname: ${hostname}`);
  }
}

/**
 * Download a photo from a URL, validate it with sharp, strip metadata,
 * and save it for the given contact. Updates the contact's photo_path.
 *
 * Failures are non-fatal -- logs a warning and returns false.
 */
export async function downloadAndSavePhoto(
  userId: number,
  contactId: number,
  photoUrl: string
): Promise<boolean> {
  try {
    // Validate URL for SSRF safety
    await validateUrl(photoUrl);

    // Ensure photos directory exists
    if (!fs.existsSync(PHOTOS_DIR)) {
      fs.mkdirSync(PHOTOS_DIR, { recursive: true });
    }

    // Download with a timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    let response: Response;
    try {
      response = await fetch(photoUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Robodex/1.0',
        },
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      logger.warn('Photo download failed for contact %d: HTTP %d', contactId, response.status);
      return false;
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    // Validate image with sharp
    const metadata = await sharp(buffer).metadata();
    if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
      logger.warn('Invalid photo format for contact %d: %s', contactId, metadata.format || 'unknown');
      return false;
    }

    // Re-encode to strip all metadata (EXIF, IPTC, XMP)
    let pipeline = sharp(buffer).rotate(); // auto-orient before stripping

    switch (metadata.format) {
      case 'jpeg':
        pipeline = pipeline.jpeg({ quality: 90 });
        break;
      case 'png':
        pipeline = pipeline.png();
        break;
      case 'webp':
        pipeline = pipeline.webp({ quality: 90 });
        break;
    }

    const cleanBuffer = await pipeline.toBuffer();

    // Generate safe filename
    const timestamp = Date.now();
    const hash = crypto.randomBytes(8).toString('hex');
    const ext = metadata.format === 'jpeg' ? '.jpg' : `.${metadata.format}`;
    const filename = `${contactId}_${timestamp}_${hash}${ext}`;
    const filePath = path.join(PHOTOS_DIR, filename);

    fs.writeFileSync(filePath, cleanBuffer);

    // Update contact's photo_path
    const photoPath = `/photos/${filename}`;
    ContactService.updateContact(userId, contactId, { photo_path: photoPath });

    return true;
  } catch (error) {
    logger.warn('Photo download error for contact %d: %s', contactId, error);
    return false;
  }
}
