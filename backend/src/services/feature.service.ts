import { getDatabase } from '../models/database';

export class EventService {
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
    const db = getDatabase();
    const result = db
      .prepare(
        `INSERT INTO events (user_id, name, event_date, description, location, city, country)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        data.name,
        data.event_date || null,
        data.description || null,
        data.location || null,
        data.city || null,
        data.country || null
      );
    return result.lastInsertRowid as number;
  }

  static updateEvent(userId: number, eventId: number, data: any) {
    const db = getDatabase();
    const fields: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      fields.push('name = ?');
      values.push(data.name);
    }
    if (data.event_date !== undefined) {
      fields.push('event_date = ?');
      values.push(data.event_date);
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

    const result = db
      .prepare(`UPDATE events SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`)
      .run(...values);
    return result.changes > 0;
  }

  static deleteEvent(userId: number, eventId: number) {
    const db = getDatabase();
    const result = db.prepare('DELETE FROM events WHERE id = ? AND user_id = ?').run(eventId, userId);
    return result.changes > 0;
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
