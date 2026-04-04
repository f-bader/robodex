import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import sharp from 'sharp';
import logger from './logger';
import { ContactService } from '../services/contact.service';

const UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');
const PHOTOS_DIR = path.join(UPLOADS_DIR, 'photos');
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);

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
