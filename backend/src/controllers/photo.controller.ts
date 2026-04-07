import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import sharp from 'sharp';
import { ContactService } from '../services/contact.service';
import { parseId } from '../utils/validation';
import logger from '../utils/logger';

const UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');
const PHOTOS_DIR = path.join(UPLOADS_DIR, 'photos');

/**
 * Safely resolve a photo_path from the database to an absolute filesystem path,
 * ensuring it stays within the uploads directory. Returns null if the path
 * would escape the uploads directory (path traversal attempt).
 */
function safePhotoPath(photoPath: string): string | null {
  const resolved = path.resolve(UPLOADS_DIR, photoPath.replace(/^\//, ''));
  if (!resolved.startsWith(PHOTOS_DIR + path.sep) && resolved !== PHOTOS_DIR) {
    return null;
  }
  return resolved;
}

/**
 * Delete a photo file from disk if it exists and the path is safe.
 * Logs a warning and returns false if a path traversal is detected.
 */
function safeDeletePhoto(photoPath: string): boolean {
  const resolved = safePhotoPath(photoPath);
  if (!resolved) {
    logger.warn('Blocked path traversal attempt in photo_path: %s', photoPath);
    return false;
  }
  if (fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
  return true;
}

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);

/**
 * Validate that a file is a real image by reading it with sharp, then
 * re-encode it to strip all EXIF, IPTC, XMP, and other metadata.
 * Overwrites the original file in place.
 *
 * Throws if the file is not a valid image.
 */
async function validateAndStripMetadata(filePath: string): Promise<void> {
  const metadata = await sharp(filePath).metadata();

  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
    throw new Error(`Invalid image format: ${metadata.format || 'unknown'}`);
  }

  // Re-encode the image to strip all metadata. sharp's toBuffer() without
  // withMetadata() drops EXIF, IPTC, XMP, and ICC profiles by default.
  let pipeline = sharp(filePath).rotate(); // .rotate() auto-orients using EXIF before stripping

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
  fs.writeFileSync(filePath, cleanBuffer);
}

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(PHOTOS_DIR)) {
      fs.mkdirSync(PHOTOS_DIR, { recursive: true });
    }
    cb(null, PHOTOS_DIR);
  },
  filename: (req, file, cb) => {
    const id = req.params.id;
    if (typeof id !== 'string') {
      return cb(new Error('Invalid contact ID'), '');
    }
    const contactId = parseInt(id, 10);
    if (isNaN(contactId) || contactId <= 0) {
      return cb(new Error('Invalid contact ID'), '');
    }
    const timestamp = Date.now();
    const hash = crypto.randomBytes(8).toString('hex');
    const ext = path.extname(file.originalname);
    cb(null, `${contactId}_${timestamp}_${hash}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPG, PNG, WebP allowed.'));
    }
  },
});

export class PhotoController {
  static upload = upload;

  /**
   * Upload contact photo
   */
  static async uploadPhoto(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      // Validate the file is a real image and strip all metadata (EXIF, IPTC, XMP)
      try {
        await validateAndStripMetadata(req.file.path);
      } catch {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Invalid image file' });
      }

      const contactId = parseId(req.params.id);
      if (!contactId) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Invalid contact ID' });
      }
      const photoPath = `/photos/${req.file.filename}`;

      // Get current contact to delete old photo
      const contact = ContactService.getContact(req.user.userId, contactId);
      if (!contact) {
        // Delete uploaded file
        fs.unlinkSync(req.file.path);
        return res.status(404).json({ error: 'Contact not found' });
      }

      // Delete old photo if exists
      if (contact.photo_path) {
        safeDeletePhoto(contact.photo_path);
      }

      // Update contact with new photo path
      ContactService.updateContact(req.user.userId, contactId, { photo_path: photoPath });

      res.json({ photoUrl: photoPath });
    } catch (error) {
      logger.error('Upload photo error:', error);
      res.status(500).json({ error: 'Failed to upload photo' });
    }
  }

  /**
   * Delete contact photo
   */
  static async deletePhoto(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
      const contact = ContactService.getContact(req.user.userId, contactId);

      if (!contact) {
        return res.status(404).json({ error: 'Contact not found' });
      }

      if (contact.photo_path) {
        safeDeletePhoto(contact.photo_path);
        ContactService.updateContact(req.user.userId, contactId, { photo_path: null });
      }

      res.json({ success: true });
    } catch (error) {
      logger.error('Delete photo error:', error);
      res.status(500).json({ error: 'Failed to delete photo' });
    }
  }
}
