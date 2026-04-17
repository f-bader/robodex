import { Request, Response } from 'express';
import { ContactService } from '../services/contact.service';
import { TagService } from '../services/common.service';
import { downloadAndSavePhoto } from '../utils/photo-download';
import { parseId } from '../utils/validation';
import logger from '../utils/logger';
import type { ImportContactItem, ImportContactsResponse } from '@robodex/shared';

function parseIdList(value: unknown): number[] | null | undefined {
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }

  const parsed = value.split(',').map((item) => Number(item.trim()));
  if (parsed.some((item) => !Number.isInteger(item) || item <= 0)) {
    return null;
  }

  return parsed;
}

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

      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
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
      const autoLinkedEvents = ContactService.autoLinkToEvents(req.user.userId, contactId);
      const contact = ContactService.getContact(req.user.userId, contactId);

      const response: { contact: typeof contact; auto_linked_events?: string[] } = { contact };
      if (autoLinkedEvents.length > 0) {
        response.auto_linked_events = autoLinkedEvents;
      }

      res.status(201).json(response);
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

      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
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

      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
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
      const tags = parseIdList(req.query.tags);
      const attributes = parseIdList(req.query.attributes);

      if (tags === null || attributes === null) {
        return res.status(400).json({ error: 'tags and attributes must be comma-separated positive integers' });
      }

      const contacts = ContactService.searchContacts(req.user.userId, query, tags, attributes);

      res.json({ results: contacts, total: contacts.length });
    } catch (error) {
      logger.error('Search contacts error:', error);
      res.status(500).json({ error: 'Failed to search contacts' });
    }
  }

  /**
   * Get distinct company names for autocomplete
   */
  static async getCompanies(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const companies = ContactService.getDistinctCompanies(req.user.userId);
      res.json(companies);
    } catch (error) {
      logger.error('Get companies error:', error);
      res.status(500).json({ error: 'Failed to get companies' });
    }
  }

  /**
   * Import contacts from parsed CSV data (e.g. Google Contacts export)
   */
  static async importContacts(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { contacts } = req.body as { contacts: ImportContactItem[] };

      if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
        return res.status(400).json({ error: 'No contacts provided' });
      }

      if (contacts.length > 1000) {
        return res.status(400).json({ error: 'Maximum 1000 contacts per import' });
      }

      const userId = req.user.userId;
      const result: ImportContactsResponse = {
        imported: 0,
        failed: 0,
        photos_queued: 0,
        tags_created: [],
        errors: [],
      };

      // Track which tag names have been created (to avoid duplicates in response)
      const createdTagNames = new Set<string>();

      // Pre-resolve all unique tag names to IDs
      const allTagNames = new Set<string>();
      for (const item of contacts) {
        if (item.tag_names) {
          for (const name of item.tag_names) {
            allTagNames.add(name);
          }
        }
      }

      // Get existing tags to determine which are new
      const existingTags = TagService.getTags(userId) as { id: number; name: string }[];
      const existingTagNamesLower = new Set(existingTags.map(t => t.name.toLowerCase()));

      const tagNameToId = new Map<string, number>();
      for (const tagName of allTagNames) {
        const tagId = TagService.findOrCreateTag(userId, tagName);
        tagNameToId.set(tagName, tagId);

        if (!existingTagNamesLower.has(tagName.toLowerCase())) {
          createdTagNames.add(tagName);
        }
      }

      // Import contacts
      const photoDownloads: { userId: number; contactId: number; photoUrl: string }[] = [];

      for (const item of contacts) {
        try {
          if (!item.firstname || item.firstname.trim() === '') {
            result.failed++;
            result.errors!.push(`Skipped contact with no first name`);
            continue;
          }

          // Resolve tag names to IDs
          const tagIds: number[] = [];
          if (item.tag_names) {
            for (const name of item.tag_names) {
              const id = tagNameToId.get(name);
              if (id) tagIds.push(id);
            }
          }

          const contactId = ContactService.createContact(userId, {
            firstname: item.firstname.trim(),
            lastname: item.lastname?.trim() || null,
            title: item.title?.trim() || null,
            company: item.company?.trim() || null,
            email: item.email?.trim() || null,
            birthday: item.birthday || null,
            tag_ids: tagIds,
          });

          result.imported++;

          // Queue photo download (done after response)
          if (item.photo_url) {
            photoDownloads.push({ userId, contactId, photoUrl: item.photo_url });
            result.photos_queued++;
          }
        } catch (error) {
          result.failed++;
          const name = `${item.firstname || ''} ${item.lastname || ''}`.trim();
          result.errors!.push(`Failed to import: ${name}`);
          logger.error('Import contact error for "%s":', name, error);
        }
      }

      result.tags_created = Array.from(createdTagNames).sort();

      // Remove empty errors array
      if (result.errors!.length === 0) {
        delete result.errors;
      }

      // Send response immediately, then download photos in background
      res.status(201).json(result);

      // Download photos in background (non-blocking)
      if (photoDownloads.length > 0) {
        (async () => {
          for (const dl of photoDownloads) {
            try {
              await downloadAndSavePhoto(dl.userId, dl.contactId, dl.photoUrl);
            } catch (error) {
              logger.warn('Background photo download failed for contact %d: %s', dl.contactId, error);
            }
          }
          logger.info('Finished downloading %d photos for import', photoDownloads.length);
        })();
      }
    } catch (error) {
      logger.error('Import contacts error:', error);
      res.status(500).json({ error: 'Failed to import contacts' });
    }
  }
}
