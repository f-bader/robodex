import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { ContactService } from '../services/contact.service';
import logger from '../utils/logger';

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../../uploads/photos');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const contactId = req.params.id;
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

      const contactId = parseInt(req.params.id);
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
        const oldPhotoPath = path.join(__dirname, '../../../uploads', contact.photo_path);
        if (fs.existsSync(oldPhotoPath)) {
          fs.unlinkSync(oldPhotoPath);
        }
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

      const contactId = parseInt(req.params.id);
      const contact = ContactService.getContact(req.user.userId, contactId);

      if (!contact) {
        return res.status(404).json({ error: 'Contact not found' });
      }

      if (contact.photo_path) {
        const photoPath = path.join(__dirname, '../../../uploads', contact.photo_path);
        if (fs.existsSync(photoPath)) {
          fs.unlinkSync(photoPath);
        }

        ContactService.updateContact(req.user.userId, contactId, { photo_path: null });
      }

      res.json({ success: true });
    } catch (error) {
      logger.error('Delete photo error:', error);
      res.status(500).json({ error: 'Failed to delete photo' });
    }
  }
}
