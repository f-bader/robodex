import { Request, Response } from 'express';
import { ContactService } from '../services/contact.service';
import logger from '../utils/logger';

export class ContactController {
  /**
   * Get all contacts
   */
  static async getContacts(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const contacts = ContactService.getContacts(req.user.userId);
      res.json({ contacts, total: contacts.length });
    } catch (error) {
      logger.error('Get contacts error:', error);
      res.status(500).json({ error: 'Failed to get contacts' });
    }
  }

  /**
   * Get single contact
   */
  static async getContact(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const contactId = parseInt(req.params.id);
      const contact = ContactService.getContact(req.user.userId, contactId);

      if (!contact) {
        return res.status(404).json({ error: 'Contact not found' });
      }

      res.json(contact);
    } catch (error) {
      logger.error('Get contact error:', error);
      res.status(500).json({ error: 'Failed to get contact' });
    }
  }

  /**
   * Create contact
   */
  static async createContact(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      if (!req.body.firstname) {
        return res.status(400).json({ error: 'First name is required' });
      }

      // Strip photo_path -- it must only be set via the photo upload endpoint
      const { photo_path: _photo, ...createData } = req.body;
      const contactId = ContactService.createContact(req.user.userId, createData);
      const contact = ContactService.getContact(req.user.userId, contactId);

      res.status(201).json(contact);
    } catch (error) {
      logger.error('Create contact error:', error);
      res.status(500).json({ error: 'Failed to create contact' });
    }
  }

  /**
   * Update contact
   */
  static async updateContact(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const contactId = parseInt(req.params.id);
      // Strip photo_path -- it must only be set via the photo upload/delete endpoints
      const { photo_path: _photo, ...updateData } = req.body;
      const success = ContactService.updateContact(req.user.userId, contactId, updateData);

      if (!success) {
        return res.status(404).json({ error: 'Contact not found' });
      }

      const contact = ContactService.getContact(req.user.userId, contactId);
      res.json(contact);
    } catch (error) {
      logger.error('Update contact error:', error);
      res.status(500).json({ error: 'Failed to update contact' });
    }
  }

  /**
   * Delete contact (soft delete)
   */
  static async deleteContact(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const contactId = parseInt(req.params.id);
      const success = ContactService.deleteContact(req.user.userId, contactId);

      if (!success) {
        return res.status(404).json({ error: 'Contact not found' });
      }

      res.json({ success: true });
    } catch (error) {
      logger.error('Delete contact error:', error);
      res.status(500).json({ error: 'Failed to delete contact' });
    }
  }

  /**
   * Search contacts
   */
  static async searchContacts(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const query = req.query.q as string;
      const tags = req.query.tags ? (req.query.tags as string).split(',').map(Number) : undefined;
      const attributes = req.query.attributes ? (req.query.attributes as string).split(',').map(Number) : undefined;

      const contacts = ContactService.searchContacts(req.user.userId, query, tags, attributes);

      res.json({ results: contacts, total: contacts.length });
    } catch (error) {
      logger.error('Search contacts error:', error);
      res.status(500).json({ error: 'Failed to search contacts' });
    }
  }
}
