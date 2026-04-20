import { getDatabase } from '../models/database';
import config from '../config';
import { LLMService } from './llm.service';
import type { LLMConfig } from './llm.service';
import logger from '../utils/logger';
import { decryptOptionalSecret } from '../utils/secret-crypto';

function normalizeEventName(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

export class DuplicateEventError extends Error {
  constructor() {
    super('An event with the same name and start date already exists.');
    this.name = 'DuplicateEventError';
  }
}

export class EventService {
  private static hasDuplicateEvent(userId: number, name: string, eventDate?: string | null, excludeEventId?: number): boolean {
    if (!eventDate) {
      return false;
    }

    const db = getDatabase();
    const rows = db.prepare(
      `SELECT id, name
       FROM events
       WHERE user_id = ? AND event_date = ?`
    ).all(userId, eventDate) as Array<{ id: number; name: string }>;

    const normalizedName = normalizeEventName(name);
    return rows.some((row) => row.id !== excludeEventId && normalizeEventName(row.name) === normalizedName);
  }

  static getEvents(userId: number) {
    const db = getDatabase();
    const events = db
      .prepare('SELECT * FROM events WHERE user_id = ? ORDER BY event_date DESC NULLS LAST')
      .all(userId) as any[];

    // Enrich with contacts
    return events.map((event) => {
      const contacts = db
        .prepare(
          `SELECT c.id, c.firstname, c.lastname, c.photo_path, ce.role, ce.id as contact_event_id
           FROM contacts c
           JOIN contact_events ce ON ce.contact_id = c.id
           WHERE ce.event_id = ?`
        )
        .all(event.id);

      return { ...event, contacts };
    });
  }

  static getEvent(userId: number, eventId: number) {
    const db = getDatabase();
    const event = db.prepare('SELECT * FROM events WHERE id = ? AND user_id = ?').get(eventId, userId);

    if (!event) return null;

    const contacts = db
      .prepare(
        `SELECT c.id, c.firstname, c.lastname, c.photo_path, ce.role, ce.id as contact_event_id
         FROM contacts c
         JOIN contact_events ce ON ce.contact_id = c.id
         WHERE ce.event_id = ?`
      )
      .all(eventId);

    return { ...event, contacts };
  }

  static createEvent(userId: number, data: any) {
    if (this.hasDuplicateEvent(userId, data.name, data.event_date)) {
      throw new DuplicateEventError();
    }

    const db = getDatabase();
    const result = db
      .prepare(
        `INSERT INTO events (user_id, name, event_date, end_date, description, location, city, country)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        data.name,
        data.event_date || null,
        data.end_date || null,
        data.description || null,
        data.location || null,
        data.city || null,
        data.country || null
      );
    return result.lastInsertRowid as number;
  }

  static updateEvent(userId: number, eventId: number, data: any) {
    const db = getDatabase();
    const existingEvent = db.prepare('SELECT name, event_date FROM events WHERE id = ? AND user_id = ?').get(eventId, userId) as { name: string; event_date?: string | null } | undefined;
    if (!existingEvent) {
      return false;
    }

    const nextName = data.name !== undefined ? data.name : existingEvent.name;
    const nextEventDate = data.event_date !== undefined ? data.event_date : existingEvent.event_date;
    if (this.hasDuplicateEvent(userId, nextName, nextEventDate, eventId)) {
      throw new DuplicateEventError();
    }

    const fields: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      fields.push('name = ?');
      values.push(data.name);
    }
    if (data.event_date !== undefined) {
      fields.push('event_date = ?');
      values.push(data.event_date || null);
    }
    if (data.end_date !== undefined) {
      fields.push('end_date = ?');
      values.push(data.end_date || null);
    }
    if (data.description !== undefined) {
      fields.push('description = ?');
      values.push(data.description);
    }
    if (data.location !== undefined) {
      fields.push('location = ?');
      values.push(data.location);
    }
    if (data.city !== undefined) {
      fields.push('city = ?');
      values.push(data.city);
    }
    if (data.country !== undefined) {
      fields.push('country = ?');
      values.push(data.country);
    }

    if (fields.length === 0) return false;

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(eventId, userId);

    const result = db.prepare(`UPDATE events SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`).run(...values);
    return result.changes > 0;
  }

  static deleteEvent(userId: number, eventId: number) {
    const db = getDatabase();
    const result = db.prepare('DELETE FROM events WHERE id = ? AND user_id = ?').run(eventId, userId);
    return result.changes > 0;
  }

  static copyEvent(userId: number, eventId: number) {
    const db = getDatabase();
    const sourceEvent = db.prepare(
      `SELECT id, name, description, location, city, country
       FROM events
       WHERE id = ? AND user_id = ?`
    ).get(eventId, userId) as {
      id: number;
      name: string;
      description?: string | null;
      location?: string | null;
      city?: string | null;
      country?: string | null;
    } | undefined;

    if (!sourceEvent) {
      return null;
    }

    return db.transaction(() => {
      const insertResult = db.prepare(
        `INSERT INTO events (user_id, name, event_date, end_date, description, location, city, country)
         VALUES (?, ?, NULL, NULL, ?, ?, ?, ?)`
      ).run(
        userId,
        `${sourceEvent.name} (Copy)`,
        sourceEvent.description || null,
        sourceEvent.location || null,
        sourceEvent.city || null,
        sourceEvent.country || null,
      );

      const newEventId = Number(insertResult.lastInsertRowid);
      const organizers = db.prepare(
        `SELECT ce.contact_id
         FROM contact_events ce
         JOIN contacts c ON c.id = ce.contact_id
         WHERE ce.event_id = ?
           AND ce.role = ?
           AND c.user_id = ?
           AND c.deleted_at IS NULL`
      ).all(eventId, 'organizer', userId) as Array<{ contact_id: number }>;

      const insertContactEvent = db.prepare(
        'INSERT INTO contact_events (event_id, contact_id, role) VALUES (?, ?, ?)'
      );

      for (const organizer of organizers) {
        insertContactEvent.run(newEventId, organizer.contact_id, 'organizer');
      }

      return newEventId;
    })();
  }

  static linkContactToEvent(userId: number, eventId: number, contactId: number, role: string) {
    const db = getDatabase();
    // Verify both event and contact belong to user
    const event = db.prepare('SELECT id FROM events WHERE id = ? AND user_id = ?').get(eventId, userId);
    if (!event) return null;
    const contact = db.prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL').get(contactId, userId);
    if (!contact) return null;
    try {
      const result = db
        .prepare('INSERT INTO contact_events (event_id, contact_id, role) VALUES (?, ?, ?)')
        .run(eventId, contactId, role);
      return result.lastInsertRowid as number;
    } catch (error) {
      return null; // Already linked
    }
  }

  static updateContactEventRole(userId: number, contactEventId: number, role: string) {
    const db = getDatabase();
    // Verify the contact_event link belongs to user (via event ownership)
    const link = db.prepare(
      'SELECT ce.id FROM contact_events ce JOIN events e ON ce.event_id = e.id WHERE ce.id = ? AND e.user_id = ?'
    ).get(contactEventId, userId);
    if (!link) return false;
    const result = db.prepare('UPDATE contact_events SET role = ? WHERE id = ?').run(role, contactEventId);
    return result.changes > 0;
  }

  static unlinkContactFromEvent(userId: number, contactEventId: number) {
    const db = getDatabase();
    // Verify the contact_event link belongs to user (via event ownership)
    const link = db.prepare(
      'SELECT ce.id FROM contact_events ce JOIN events e ON ce.event_id = e.id WHERE ce.id = ? AND e.user_id = ?'
    ).get(contactEventId, userId);
    if (!link) return false;
    const result = db.prepare('DELETE FROM contact_events WHERE id = ?').run(contactEventId);
    return result.changes > 0;
  }

  static getContactEvents(userId: number, contactId: number) {
    const db = getDatabase();
    // Verify contact belongs to user
    const contact = db.prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ?').get(contactId, userId);
    if (!contact) return [];
    return db
      .prepare(
        `SELECT e.*, ce.role, ce.id as contact_event_id
         FROM events e
         JOIN contact_events ce ON ce.event_id = e.id
         WHERE ce.contact_id = ?
         ORDER BY e.event_date DESC NULLS LAST`
      )
      .all(contactId);
  }
}

export class DashboardService {
  static getReconnectReminders(userId: number, limit: number = 5) {
    const db = getDatabase();
    const today = new Date().toISOString().split('T')[0];

    return db
      .prepare(
        `SELECT c.*,
                CAST(julianday(?) - julianday(c.last_contact) AS INTEGER) as days_since_last,
                CAST(julianday(?) - julianday(c.last_contact) - c.contact_frequency AS INTEGER) as overdue_days
         FROM contacts c
         WHERE c.user_id = ?
           AND c.deleted_at IS NULL
           AND c.last_contact IS NOT NULL
           AND c.contact_frequency IS NOT NULL
           AND julianday(?) - julianday(c.last_contact) >= c.contact_frequency
         ORDER BY overdue_days DESC
         LIMIT ?`
      )
      .all(today, today, userId, today, limit);
  }

  static getUpcomingBirthdays(userId: number, days: number = 30) {
    const db = getDatabase();
    const today = new Date().toISOString().split('T')[0];

    // Year-agnostic birthday matching: compute each contact's birthday in the
    // current year, then check if it falls within the next `days` days.  If the
    // birthday already passed this year, look at next year's occurrence.
    return db
      .prepare(
        `SELECT *, 
                CASE
                  WHEN julianday(strftime('%Y', ?) || strftime('-%m-%d', birthday)) >= julianday(?)
                  THEN CAST(julianday(strftime('%Y', ?) || strftime('-%m-%d', birthday)) - julianday(?) AS INTEGER)
                  ELSE CAST(julianday((CAST(strftime('%Y', ?) AS INTEGER) + 1) || strftime('-%m-%d', birthday)) - julianday(?) AS INTEGER)
                END as days_until_birthday
         FROM contacts
         WHERE user_id = ?
           AND deleted_at IS NULL
           AND birthday IS NOT NULL
           AND CASE
                 WHEN julianday(strftime('%Y', ?) || strftime('-%m-%d', birthday)) >= julianday(?)
                 THEN CAST(julianday(strftime('%Y', ?) || strftime('-%m-%d', birthday)) - julianday(?) AS INTEGER)
                 ELSE CAST(julianday((CAST(strftime('%Y', ?) AS INTEGER) + 1) || strftime('-%m-%d', birthday)) - julianday(?) AS INTEGER)
               END <= ?
         ORDER BY days_until_birthday ASC
         LIMIT 10`
      )
      .all(today, today, today, today, today, today, userId, today, today, today, today, today, today, days);
  }

  static getStats(userId: number) {
    const db = getDatabase();

    const totalContacts = (db.prepare('SELECT COUNT(*) as count FROM contacts WHERE user_id = ? AND deleted_at IS NULL').get(userId) as any).count;
    const totalTags = (db.prepare('SELECT COUNT(*) as count FROM tags WHERE user_id = ?').get(userId) as any).count;
    const totalEvents = (db.prepare('SELECT COUNT(*) as count FROM events WHERE user_id = ?').get(userId) as any).count;
    const totalNotes = (db.prepare('SELECT COUNT(*) as count FROM notes n JOIN contacts c ON c.id = n.contact_id WHERE c.user_id = ?').get(userId) as any).count;
    
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    const contactsAddedThisMonth = (db.prepare('SELECT COUNT(*) as count FROM contacts WHERE user_id = ? AND deleted_at IS NULL AND created_at >= ?').get(userId, startOfMonth.toISOString()) as any).count;
    
    const deletedContacts = (db.prepare('SELECT COUNT(*) as count FROM contacts WHERE user_id = ? AND deleted_at IS NOT NULL').get(userId) as any).count;

    return {
      total_contacts: totalContacts,
      total_tags: totalTags,
      total_events: totalEvents,
      total_notes: totalNotes,
      contacts_added_this_month: contactsAddedThisMonth,
      deleted_contacts: deletedContacts,
    };
  }

  static getRecentContacts(userId: number, limit: number = 10) {
    const db = getDatabase();
    return db
      .prepare(
        `SELECT * FROM contacts 
         WHERE user_id = ? AND deleted_at IS NULL 
         ORDER BY updated_at DESC 
         LIMIT ?`
      )
      .all(userId, limit);
  }

  static async generateFunFacts(userId: number): Promise<{
    facts: string[];
    llm_provider: string;
    llm_model: string;
    generated_at: string;
  }> {
    const db = getDatabase();

    // Get LLM config from settings
    const settings = db.prepare(
      'SELECT llm_provider, llm_api_key, llm_model, llm_base_url, llm_fun_facts_prompt FROM settings WHERE user_id = ?'
    ).get(userId) as {
      llm_provider?: string;
      llm_api_key?: string;
      llm_model?: string;
      llm_base_url?: string;
      llm_fun_facts_prompt?: string;
    } | undefined;

    if (!settings?.llm_provider) {
      throw new Error('LLM provider not configured. Please configure AI settings first.');
    }

    const llmConfig: LLMConfig = {
      provider: settings.llm_provider,
      apiKey: config.demoMode ? 'demo-key-not-used' : decryptOptionalSecret(settings.llm_api_key) || '',
      model: settings.llm_model || LLMService.getDefaultModel(settings.llm_provider),
      baseUrl: settings.llm_base_url || undefined,
    };

    if (!LLMService.validateConfig(llmConfig)) {
      throw new Error('LLM configuration is incomplete. Please check AI settings.');
    }

    // Gather aggregate CRM data
    const stats = DashboardService.getStats(userId);

    const topTags = db.prepare(
      `SELECT t.name, COUNT(ct.contact_id) as usage_count
       FROM tags t
       LEFT JOIN contact_tags ct ON ct.tag_id = t.id
       WHERE t.user_id = ?
       GROUP BY t.id
       ORDER BY usage_count DESC
       LIMIT 10`
    ).all(userId) as { name: string; usage_count: number }[];

    const topCompanies = db.prepare(
      `SELECT company, COUNT(*) as count
       FROM contacts
       WHERE user_id = ? AND deleted_at IS NULL AND company IS NOT NULL AND company != ''
       GROUP BY company
       ORDER BY count DESC
       LIMIT 5`
    ).all(userId) as { company: string; count: number }[];

    const recentEvents = db.prepare(
      `SELECT e.name, e.event_date,
              (SELECT COUNT(*) FROM contact_events ce WHERE ce.event_id = e.id) as participant_count
       FROM events e
       WHERE e.user_id = ?
       ORDER BY e.event_date DESC NULLS LAST
       LIMIT 5`
    ).all(userId) as { name: string; event_date: string; participant_count: number }[];

    const contactsWithBirthday = (db.prepare(
      'SELECT COUNT(*) as count FROM contacts WHERE user_id = ? AND deleted_at IS NULL AND birthday IS NOT NULL'
    ).get(userId) as { count: number }).count;

    const totalAttributes = (db.prepare(
      'SELECT COUNT(*) as count FROM personal_attributes WHERE user_id = ?'
    ).get(userId) as { count: number }).count;

    // Build context string
    const dataContext = [
      `CRM Stats: ${stats.total_contacts} contacts, ${stats.total_events} events, ${stats.total_tags} tags, ${stats.total_notes} notes, ${totalAttributes} attributes.`,
      `${stats.contacts_added_this_month} contacts added this month.`,
      `${contactsWithBirthday} contacts have birthdays on file.`,
      topTags.length > 0 ? `Top tags: ${topTags.map(t => `${t.name} (${t.usage_count})`).join(', ')}.` : '',
      topCompanies.length > 0 ? `Top companies: ${topCompanies.map(c => `${c.company} (${c.count})`).join(', ')}.` : '',
      recentEvents.length > 0 ? `Recent events: ${recentEvents.map(e => `${e.name} (${e.participant_count} participants)`).join(', ')}.` : '',
    ].filter(Boolean).join('\n');

    const systemPrompt = settings.llm_fun_facts_prompt || `You are a personal CRM assistant. Analyze the user's CRM data and generate 3-5 fun, witty, and insightful observations about their network. These should be entertaining yet informative.

Rules:
- Return ONLY a JSON array of strings
- Each observation should be 1-2 sentences
- Be creative, witty, and slightly humorous
- Focus on interesting patterns, trends, or notable facts
- Do NOT include any text outside the JSON array
- The response must be valid JSON`;

    const userPrompt = `Here is my CRM data:\n\n${dataContext}\n\nGenerate fun and insightful observations about my network as a JSON array of strings.`;

    const response = await LLMService.chatCompletion(llmConfig, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]);

    // Parse the response
    let facts: string[];
    try {
      let jsonStr = response.content.trim();
      try {
        facts = JSON.parse(jsonStr);
      } catch {
        const jsonMatch = jsonStr.match(/\[[\s\S]*?\]/);
        if (jsonMatch) {
          jsonStr = jsonMatch[0];
        }
        facts = JSON.parse(jsonStr);
      }
      if (!Array.isArray(facts) || facts.length === 0) {
        throw new Error('Invalid response format');
      }
      facts = facts.filter(f => typeof f === 'string' && f.trim().length > 0);
    } catch (parseError) {
      logger.error('Failed to parse fun facts response:', response.content);
      throw new Error('Failed to parse AI response');
    }

    return {
      facts,
      llm_provider: llmConfig.provider,
      llm_model: llmConfig.model,
      generated_at: new Date().toISOString(),
    };
  }
}

export class RecycleBinService {
  static getDeletedContacts(userId: number) {
    const db = getDatabase();
    const contacts = db
      .prepare(
        `SELECT *, 
                90 - CAST(julianday('now') - julianday(deleted_at) AS INTEGER) as days_until_deletion
         FROM contacts 
         WHERE user_id = ? AND deleted_at IS NOT NULL 
         ORDER BY deleted_at DESC`
      )
      .all(userId);

    return contacts;
  }

  static restoreContact(userId: number, contactId: number) {
    const db = getDatabase();
    const result = db
      .prepare('UPDATE contacts SET deleted_at = NULL WHERE id = ? AND user_id = ?')
      .run(contactId, userId);
    return result.changes > 0;
  }

  static permanentlyDeleteContact(userId: number, contactId: number) {
    const db = getDatabase();
    const result = db
      .prepare('DELETE FROM contacts WHERE id = ? AND user_id = ?')
      .run(contactId, userId);
    return result.changes > 0;
  }

  static cleanupOldContacts() {
    const db = getDatabase();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 90);

    const result = db
      .prepare('DELETE FROM contacts WHERE deleted_at IS NOT NULL AND deleted_at < ?')
      .run(cutoffDate.toISOString());

    return result.changes;
  }
}
