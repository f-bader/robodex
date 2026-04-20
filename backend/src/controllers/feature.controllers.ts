import { Request, Response } from 'express';
import type { NetworkNodeType } from '@robodex/shared';
import { TagService, AttributeService, NoteService } from '../services/common.service';
import { EventService, DashboardService, RecycleBinService, DuplicateEventError, NetworkService } from '../services/feature.service';
import { EventAIService } from '../services/event-ai.service';
import { WhereMyMvpsError, WhereMyMvpsService } from '../services/wheremymvps.service';
import { SummaryService } from '../services/summary.service';
import { InsightService } from '../services/insight.service';
import { parseId } from '../utils/validation';
import logger from '../utils/logger';

// Tags Controller
export class TagController {
  static async getTags(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const tags = TagService.getTags(req.user.userId);
      res.json(tags);
    } catch (error) {
      logger.error('Get tags error:', error);
      res.status(500).json({ error: 'Failed to get tags' });
    }
  }

  static async createTag(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      if (!req.body.name) return res.status(400).json({ error: 'Name is required' });

      const tagId = TagService.createTag(req.user.userId, req.body.name, req.body.color);
      res.status(201).json({ id: tagId, name: req.body.name, color: req.body.color });
    } catch (error) {
      logger.error('Create tag error:', error);
      res.status(500).json({ error: 'Failed to create tag' });
    }
  }

  static async updateTag(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const tagId = parseId(req.params.id);
      if (!tagId) return res.status(400).json({ error: 'Invalid tag ID' });
      const success = TagService.updateTag(req.user.userId, tagId, req.body.name, req.body.color);
      if (!success) return res.status(404).json({ error: 'Tag not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Update tag error:', error);
      res.status(500).json({ error: 'Failed to update tag' });
    }
  }

  static async deleteTag(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const tagId = parseId(req.params.id);
      if (!tagId) return res.status(400).json({ error: 'Invalid tag ID' });
      const success = TagService.deleteTag(req.user.userId, tagId);
      if (!success) return res.status(404).json({ error: 'Tag not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Delete tag error:', error);
      res.status(500).json({ error: 'Failed to delete tag' });
    }
  }

  static async addTagToContact(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
      const { tag_id } = req.body;
      TagService.addTagToContact(req.user.userId, contactId, tag_id);
      res.json({ success: true });
    } catch (error) {
      logger.error('Add tag to contact error:', error);
      res.status(500).json({ error: 'Failed to add tag' });
    }
  }

  static async removeTagFromContact(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      const tagId = parseId(req.params.tagId);
      if (!contactId || !tagId) return res.status(400).json({ error: 'Invalid ID' });
      TagService.removeTagFromContact(req.user.userId, contactId, tagId);
      res.json({ success: true });
    } catch (error) {
      logger.error('Remove tag from contact error:', error);
      res.status(500).json({ error: 'Failed to remove tag' });
    }
  }
}

// Attributes Controller
export class AttributeController {
  static async getAttributes(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const attributes = AttributeService.getAttributes(req.user.userId);
      res.json(attributes);
    } catch (error) {
      logger.error('Get attributes error:', error);
      res.status(500).json({ error: 'Failed to get attributes' });
    }
  }

  static async createAttribute(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      if (!req.body.name) return res.status(400).json({ error: 'Name is required' });
      const attributeId = AttributeService.createAttribute(req.user.userId, req.body.name);
      res.status(201).json({ id: attributeId, name: req.body.name });
    } catch (error) {
      logger.error('Create attribute error:', error);
      res.status(500).json({ error: 'Failed to create attribute' });
    }
  }

  static async updateAttribute(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const attributeId = parseId(req.params.id);
      if (!attributeId) return res.status(400).json({ error: 'Invalid attribute ID' });
      const success = AttributeService.updateAttribute(req.user.userId, attributeId, req.body.name);
      if (!success) return res.status(404).json({ error: 'Attribute not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Update attribute error:', error);
      res.status(500).json({ error: 'Failed to update attribute' });
    }
  }

  static async deleteAttribute(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const attributeId = parseId(req.params.id);
      if (!attributeId) return res.status(400).json({ error: 'Invalid attribute ID' });
      const success = AttributeService.deleteAttribute(req.user.userId, attributeId);
      if (!success) return res.status(404).json({ error: 'Attribute not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Delete attribute error:', error);
      res.status(500).json({ error: 'Failed to delete attribute' });
    }
  }

  static async addAttributeToContact(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
      const { attribute_id } = req.body;
      AttributeService.addAttributeToContact(req.user.userId, contactId, attribute_id);
      res.json({ success: true });
    } catch (error) {
      logger.error('Add attribute to contact error:', error);
      res.status(500).json({ error: 'Failed to add attribute' });
    }
  }

  static async removeAttributeFromContact(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      const attributeId = parseId(req.params.attributeId);
      if (!contactId || !attributeId) return res.status(400).json({ error: 'Invalid ID' });
      AttributeService.removeAttributeFromContact(req.user.userId, contactId, attributeId);
      res.json({ success: true });
    } catch (error) {
      logger.error('Remove attribute from contact error:', error);
      res.status(500).json({ error: 'Failed to remove attribute' });
    }
  }
}

// Notes Controller
export class NoteController {
  static async getNotes(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
      const notes = NoteService.getNotes(req.user.userId, contactId);
      res.json(notes);
    } catch (error) {
      logger.error('Get notes error:', error);
      res.status(500).json({ error: 'Failed to get notes' });
    }
  }

  static async createNote(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
      if (!req.body.content) return res.status(400).json({ error: 'Content is required' });
      const noteId = NoteService.createNote(req.user.userId, contactId, req.body.content, req.body.note_date);
      if (noteId === null) return res.status(404).json({ error: 'Contact not found' });

      // Fire-and-forget: check if auto-summarization should trigger
      SummaryService.checkAndAutoSummarize(req.user.userId, contactId).catch((err) => {
        logger.error('Auto-summarize check failed:', err);
      });

      res.status(201).json({ id: noteId });
    } catch (error) {
      logger.error('Create note error:', error);
      res.status(500).json({ error: 'Failed to create note' });
    }
  }

  static async updateNote(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const noteId = parseId(req.params.noteId);
      if (!noteId) return res.status(400).json({ error: 'Invalid note ID' });
      const success = NoteService.updateNote(req.user.userId, noteId, req.body.content, req.body.note_date);
      if (!success) return res.status(404).json({ error: 'Note not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Update note error:', error);
      res.status(500).json({ error: 'Failed to update note' });
    }
  }

  static async deleteNote(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const noteId = parseId(req.params.noteId);
      if (!noteId) return res.status(400).json({ error: 'Invalid note ID' });
      const success = NoteService.deleteNote(req.user.userId, noteId);
      if (!success) return res.status(404).json({ error: 'Note not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Delete note error:', error);
      res.status(500).json({ error: 'Failed to delete note' });
    }
  }
}

// Events Controller
export class EventController {
  static async getEvents(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const events = EventService.getEvents(req.user.userId);
      res.json(events);
    } catch (error) {
      logger.error('Get events error:', error);
      res.status(500).json({ error: 'Failed to get events' });
    }
  }

  static async getEvent(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const eventId = parseId(req.params.id);
      if (!eventId) return res.status(400).json({ error: 'Invalid event ID' });
      const event = EventService.getEvent(req.user.userId, eventId);
      if (!event) return res.status(404).json({ error: 'Event not found' });
      res.json({ event });
    } catch (error) {
      logger.error('Get event error:', error);
      res.status(500).json({ error: 'Failed to get event' });
    }
  }

  static async createEvent(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      if (!req.body.name) return res.status(400).json({ error: 'Name is required' });
      const eventId = EventService.createEvent(req.user.userId, req.body);
      const event = EventService.getEvent(req.user.userId, eventId);
      res.status(201).json({ event });
    } catch (error) {
      if (error instanceof DuplicateEventError) {
        return res.status(409).json({ error: error.message });
      }

      logger.error('Create event error:', error);
      res.status(500).json({ error: 'Failed to create event' });
    }
  }

  static async updateEvent(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const eventId = parseId(req.params.id);
      if (!eventId) return res.status(400).json({ error: 'Invalid event ID' });
      const success = EventService.updateEvent(req.user.userId, eventId, req.body);
      if (!success) return res.status(404).json({ error: 'Event not found' });
      const event = EventService.getEvent(req.user.userId, eventId);
      res.json({ event });
    } catch (error) {
      if (error instanceof DuplicateEventError) {
        return res.status(409).json({ error: error.message });
      }

      logger.error('Update event error:', error);
      res.status(500).json({ error: 'Failed to update event' });
    }
  }

  static async deleteEvent(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const eventId = parseId(req.params.id);
      if (!eventId) return res.status(400).json({ error: 'Invalid event ID' });
      const success = EventService.deleteEvent(req.user.userId, eventId);
      if (!success) return res.status(404).json({ error: 'Event not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Delete event error:', error);
      res.status(500).json({ error: 'Failed to delete event' });
    }
  }

  static async copyEvent(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const eventId = parseId(req.params.id);
      if (!eventId) return res.status(400).json({ error: 'Invalid event ID' });
      const newEventId = EventService.copyEvent(req.user.userId, eventId);
      if (!newEventId) return res.status(404).json({ error: 'Event not found' });
      const event = EventService.getEvent(req.user.userId, newEventId);
      res.status(201).json({ event });
    } catch (error) {
      logger.error('Copy event error:', error);
      res.status(500).json({ error: 'Failed to copy event' });
    }
  }

  static async linkContact(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const eventId = parseId(req.params.id);
      if (!eventId) return res.status(400).json({ error: 'Invalid event ID' });
      const { contact_id, role } = req.body;
      const linkId = EventService.linkContactToEvent(req.user.userId, eventId, contact_id, role);
      if (linkId === null) return res.status(404).json({ error: 'Event or contact not found' });
      res.json({ id: linkId });
    } catch (error) {
      logger.error('Link contact error:', error);
      res.status(500).json({ error: 'Failed to link contact' });
    }
  }

  static async updateContactRole(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactEventId = parseId(req.params.contactEventId);
      if (!contactEventId) return res.status(400).json({ error: 'Invalid ID' });
      const { role } = req.body;
      const success = EventService.updateContactEventRole(req.user.userId, contactEventId, role);
      if (!success) return res.status(404).json({ error: 'Link not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Update contact role error:', error);
      res.status(500).json({ error: 'Failed to update role' });
    }
  }

  static async unlinkContact(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactEventId = parseId(req.params.contactEventId);
      if (!contactEventId) return res.status(400).json({ error: 'Invalid ID' });
      const success = EventService.unlinkContactFromEvent(req.user.userId, contactEventId);
      if (!success) return res.status(404).json({ error: 'Link not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Unlink contact error:', error);
      res.status(500).json({ error: 'Failed to unlink contact' });
    }
  }

  static async getContactEvents(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
      const events = EventService.getContactEvents(req.user.userId, contactId);
      res.json(events);
    } catch (error) {
      logger.error('Get contact events error:', error);
      res.status(500).json({ error: 'Failed to get events' });
    }
  }

  static async enrichEvents(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const { events } = req.body;
      if (!Array.isArray(events) || events.length === 0) {
        return res.status(400).json({ error: 'Events array is required' });
      }
      const names = events.map((e: { name: string }) => e.name);
      logger.info(`[EventController] enrichEvents called with ${names.length} event(s): ${names.join(', ')}`);
      const result = await EventAIService.enrichEvents(req.user.userId, names);
      logger.info(`[EventController] enrichEvents completed successfully`);
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to enrich events';
      if (error instanceof Error && (
        message.includes('not configured') ||
        message.includes('incomplete') ||
        message.includes('parse')
      )) {
        return res.status(400).json({ error: message });
      }
      logger.error('Enrich events error:', error);
      res.status(500).json({ error: 'Failed to enrich events' });
    }
  }

  static async bulkCreate(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const { events } = req.body;
      if (!Array.isArray(events) || events.length === 0) {
        return res.status(400).json({ error: 'Events array is required' });
      }
      const result = EventAIService.bulkCreateEvents(req.user.userId, events);
      res.status(201).json(result);
    } catch (error) {
      logger.error('Bulk create events error:', error);
      res.status(500).json({ error: 'Failed to create events' });
    }
  }

  static async searchWhereMyMvps(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const query = typeof req.query.q === 'string' ? req.query.q : '';
      const conferences = await WhereMyMvpsService.searchConferences(req.user.userId, query);
      res.json({ conferences });
    } catch (error) {
      if (error instanceof WhereMyMvpsError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }

      logger.error('Search WhereMyMVPs conferences error:', error);
      res.status(500).json({ error: 'Failed to search conferences' });
    }
  }

  static async previewWhereMyMvpsImport(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const result = await WhereMyMvpsService.previewImportConferences(req.user.userId);
      res.json(result);
    } catch (error) {
      if (error instanceof WhereMyMvpsError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }

      logger.error('Preview WhereMyMVPs conferences error:', error);
      res.status(500).json({ error: 'Failed to preview conferences' });
    }
  }

  static async importWhereMyMvps(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const conferenceIds = Array.isArray(req.body?.conferenceIds)
        ? req.body.conferenceIds.filter((value: unknown): value is string => typeof value === 'string')
        : undefined;
      const result = await WhereMyMvpsService.importAllConferences(req.user.userId, conferenceIds);
      res.status(201).json(result);
    } catch (error) {
      if (error instanceof WhereMyMvpsError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }

      logger.error('Import WhereMyMVPs conferences error:', error);
      res.status(500).json({ error: 'Failed to import conferences' });
    }
  }

  static async suggestContacts(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const eventId = parseId(req.params.id);
      if (!eventId) return res.status(400).json({ error: 'Invalid event ID' });
      logger.info(`[EventController] suggestContacts called for event id=${eventId}`);
      const result = await EventAIService.suggestContacts(req.user.userId, eventId);
      logger.info(`[EventController] suggestContacts completed with ${result.suggestions.length} suggestion(s)`);
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to suggest contacts';
      if (error instanceof Error && (
        message.includes('not configured') ||
        message.includes('incomplete') ||
        message.includes('not found') ||
        message.includes('parse')
      )) {
        return res.status(400).json({ error: message });
      }
      logger.error('Suggest contacts error:', error);
      res.status(500).json({ error: 'Failed to suggest contacts' });
    }
  }
}

// Dashboard Controller
export class DashboardController {
  static async getDashboard(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      
      const reconnectReminders = DashboardService.getReconnectReminders(req.user.userId);
      const upcomingBirthdays = DashboardService.getUpcomingBirthdays(req.user.userId);
      const stats = DashboardService.getStats(req.user.userId);
      const recentContacts = DashboardService.getRecentContacts(req.user.userId);

      res.json({
        reconnectReminders,
        upcomingBirthdays,
        statistics: {
          totalContacts: stats.total_contacts,
          totalTags: stats.total_tags,
          totalEvents: stats.total_events,
          totalNotes: stats.total_notes,
          contactsAddedThisMonth: stats.contacts_added_this_month,
          deletedContacts: stats.deleted_contacts,
        },
        recentContacts,
      });
    } catch (error) {
      logger.error('Get dashboard error:', error);
      res.status(500).json({ error: 'Failed to get dashboard data' });
    }
  }

  static async getFunFacts(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const result = await DashboardService.generateFunFacts(req.user.userId);
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to generate fun facts';
      if (error instanceof Error && (
        message.includes('not configured') ||
        message.includes('incomplete') ||
        message.includes('parse')
      )) {
        return res.status(400).json({ error: message });
      }
      logger.error('Generate fun facts error:', error);
      res.status(500).json({ error: 'Failed to generate fun facts' });
    }
  }
}

// Network Controller
export class NetworkController {
  static async getGraph(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });

      const query = typeof req.query.q === 'string' ? req.query.q : '';
      const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
      const rawTypes = typeof req.query.types === 'string'
        ? req.query.types.split(',').map((value) => value.trim()).filter(Boolean)
        : [];

      if (rawTypes.some((value) => !NetworkService.isValidType(value))) {
        return res.status(400).json({ error: 'Invalid network type filter' });
      }

      const graph = NetworkService.getGraph(req.user.userId, {
        query,
        limit: rawLimit,
        types: rawTypes as NetworkNodeType[],
      });

      res.json(graph);
    } catch (error) {
      logger.error('Get network graph error:', error);
      res.status(500).json({ error: 'Failed to get network graph' });
    }
  }
}

// Summary Controller
export class SummaryController {
  static async getSummary(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });

      const result = SummaryService.getSummary(req.user.userId, contactId);
      if (result === null) return res.status(404).json({ error: 'Contact not found' });

      res.json(result);
    } catch (error) {
      logger.error('Get summary error:', error);
      res.status(500).json({ error: 'Failed to get summary' });
    }
  }

  static async generateSummary(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });

      const result = await SummaryService.generateSummary(req.user.userId, contactId);
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to generate summary';
      // Return user-facing errors for known issues (config, no notes, parse)
      if (error instanceof Error && (
        message.includes('not configured') ||
        message.includes('incomplete') ||
        message.includes('No notes') ||
        message.includes('not found') ||
        message.includes('parse')
      )) {
        return res.status(400).json({ error: message });
      }
      logger.error('Generate summary error:', error);
      res.status(500).json({ error: 'Failed to generate summary' });
    }
  }
}

// Recycle Bin Controller
export class RecycleBinController {
  static async getDeletedContacts(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contacts = RecycleBinService.getDeletedContacts(req.user.userId);
      res.json(contacts);
    } catch (error) {
      logger.error('Get deleted contacts error:', error);
      res.status(500).json({ error: 'Failed to get deleted contacts' });
    }
  }

  static async restoreContact(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
      const success = RecycleBinService.restoreContact(req.user.userId, contactId);
      if (!success) return res.status(404).json({ error: 'Contact not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Restore contact error:', error);
      res.status(500).json({ error: 'Failed to restore contact' });
    }
  }

  static async permanentlyDelete(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const contactId = parseId(req.params.id);
      if (!contactId) return res.status(400).json({ error: 'Invalid contact ID' });
      const success = RecycleBinService.permanentlyDeleteContact(req.user.userId, contactId);
      if (!success) return res.status(404).json({ error: 'Contact not found' });
      res.json({ success: true });
    } catch (error) {
      logger.error('Permanently delete contact error:', error);
      res.status(500).json({ error: 'Failed to delete contact' });
    }
  }
}

// Insight Controller
export class InsightController {
  static async getSummaries(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const summaries = InsightService.getSummaries(req.user.userId);
      res.json({ summaries });
    } catch (error) {
      logger.error('Get insight summaries error:', error);
      res.status(500).json({ error: 'Failed to get insight summaries' });
    }
  }

  static async regenerateSummary(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const period = req.params.period as string;
      if (!InsightService.isValidPeriod(period)) {
        return res.status(400).json({ error: 'Invalid period. Must be one of: 30d, 3m, 6m, 12m' });
      }
      const summary = await InsightService.generateSummary(req.user.userId, period);
      res.json({ summary });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to generate summary';
      if (error instanceof Error && (
        message.includes('not configured') ||
        message.includes('incomplete')
      )) {
        return res.status(400).json({ error: message });
      }
      logger.error('Regenerate insight summary error:', error);
      res.status(500).json({ error: 'Failed to generate insight summary' });
    }
  }
}
