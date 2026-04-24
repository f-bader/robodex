import { getDatabase } from '../models/database';
import { Contact, ContactWithRelations } from '@robodex/shared';

export class ContactService {
  /**
   * Get all contacts (excluding deleted)
   */
  static getContacts(userId: number): ContactWithRelations[] {
    const db = getDatabase();
    const contacts = db
      .prepare(`SELECT * FROM contacts WHERE user_id = ? AND deleted_at IS NULL ORDER BY firstname ASC`)
      .all(userId) as Contact[];

    return contacts.map(contact => this.enrichContact(contact));
  }

  /**
   * Get single contact by ID
   */
  static getContact(userId: number, contactId: number): ContactWithRelations | null {
    const db = getDatabase();
    const contact = db
      .prepare(`SELECT * FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL`)
      .get(contactId, userId) as Contact;

    return contact ? this.enrichContact(contact) : null;
  }

  /**
   * Create contact
   */
  static createContact(userId: number, data: any): number {
    const db = getDatabase();
    const createContactTx = db.transaction((transactionUserId: number, transactionData: any) => {
      const today = new Date().toISOString().split('T')[0];
      const result = db
        .prepare(
          `INSERT INTO contacts (user_id, firstname, lastname, title, company, email, twitter, linkedin, bsky, mastodon, microsoft_mvp_profile, last_contact, contact_frequency, birthday, photo_path)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          transactionUserId,
          transactionData.firstname,
          transactionData.lastname || null,
          transactionData.title || null,
          transactionData.company || null,
          transactionData.email || null,
          transactionData.twitter || null,
          transactionData.linkedin || null,
          transactionData.bsky || null,
          transactionData.mastodon || null,
          transactionData.microsoft_mvp_profile || null,
          transactionData.last_contact || today,
          transactionData.contact_frequency || null,
          transactionData.birthday || null,
          transactionData.photo_path || null,
        );

      const contactId = result.lastInsertRowid as number;

      if (transactionData.tag_ids && Array.isArray(transactionData.tag_ids)) {
        const stmt = db.prepare('INSERT INTO contact_tags (contact_id, tag_id) VALUES (?, ?)');
        for (const tagId of transactionData.tag_ids) {
          stmt.run(contactId, tagId);
        }
      }

      if (transactionData.attribute_ids && Array.isArray(transactionData.attribute_ids)) {
        const stmt = db.prepare('INSERT INTO contact_attributes (contact_id, attribute_id) VALUES (?, ?)');
        for (const attrId of transactionData.attribute_ids) {
          stmt.run(contactId, attrId);
        }
      }

      return contactId;
    });

    return createContactTx(userId, data);
  }

  /**
   * Auto-link a newly created contact to events happening today.
   * Returns array of event names that were linked, or empty array.
   */
  static autoLinkToEvents(userId: number, contactId: number): string[] {
    const db = getDatabase();

    // Check if auto_link_events is enabled
    const settings = db.prepare('SELECT auto_link_events FROM settings WHERE user_id = ?').get(userId) as { auto_link_events: number } | undefined;
    // Default to enabled if no settings row exists
    if (settings && !settings.auto_link_events) {
      return [];
    }

    const today = new Date().toISOString().split('T')[0];

    // Find events where today falls within the event's date range
    const matchingEvents = db.prepare(
      `SELECT id, name FROM events
       WHERE user_id = ?
         AND event_date IS NOT NULL
         AND (
           (end_date IS NULL AND event_date = ?)
           OR (end_date IS NOT NULL AND event_date <= ? AND end_date >= ?)
         )`
    ).all(userId, today, today, today) as { id: number; name: string }[];

    if (matchingEvents.length === 0) return [];

    const linkedNames: string[] = [];
    const stmt = db.prepare('INSERT OR IGNORE INTO contact_events (event_id, contact_id, role) VALUES (?, ?, ?)');

    for (const event of matchingEvents) {
      const result = stmt.run(event.id, contactId, 'attendee');
      if (result.changes > 0) {
        linkedNames.push(event.name);
      }
    }

    return linkedNames;
  }

  /**
   * Update contact
   */
  static updateContact(userId: number, contactId: number, data: any): boolean {
    const db = getDatabase();

    const updateContactTx = db.transaction((transactionUserId: number, transactionContactId: number, transactionData: any) => {
      const fields: string[] = [];
      const values: any[] = [];

      if (transactionData.firstname !== undefined) { fields.push('firstname = ?'); values.push(transactionData.firstname); }
      if (transactionData.lastname !== undefined) { fields.push('lastname = ?'); values.push(transactionData.lastname); }
      if (transactionData.title !== undefined) { fields.push('title = ?'); values.push(transactionData.title); }
      if (transactionData.company !== undefined) { fields.push('company = ?'); values.push(transactionData.company); }
      if (transactionData.email !== undefined) { fields.push('email = ?'); values.push(transactionData.email); }
      if (transactionData.twitter !== undefined) { fields.push('twitter = ?'); values.push(transactionData.twitter); }
      if (transactionData.linkedin !== undefined) { fields.push('linkedin = ?'); values.push(transactionData.linkedin); }
      if (transactionData.bsky !== undefined) { fields.push('bsky = ?'); values.push(transactionData.bsky); }
      if (transactionData.mastodon !== undefined) { fields.push('mastodon = ?'); values.push(transactionData.mastodon); }
      if (transactionData.microsoft_mvp_profile !== undefined) { fields.push('microsoft_mvp_profile = ?'); values.push(transactionData.microsoft_mvp_profile); }
      if (transactionData.last_contact !== undefined) {
        const today = new Date().toISOString().split('T')[0];
        fields.push('last_contact = ?'); values.push(transactionData.last_contact || today);
      }
      if (transactionData.contact_frequency !== undefined) { fields.push('contact_frequency = ?'); values.push(transactionData.contact_frequency); }
      if (transactionData.birthday !== undefined) { fields.push('birthday = ?'); values.push(transactionData.birthday || null); }
      if (transactionData.photo_path !== undefined) { fields.push('photo_path = ?'); values.push(transactionData.photo_path); }

      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(transactionContactId, transactionUserId);

      const result = db
        .prepare(`UPDATE contacts SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`)
        .run(...values);

      if (result.changes === 0) {
        return false;
      }

      if (transactionData.tag_ids !== undefined && Array.isArray(transactionData.tag_ids)) {
        db.prepare('DELETE FROM contact_tags WHERE contact_id = ?').run(transactionContactId);

        if (transactionData.tag_ids.length > 0) {
          const stmt = db.prepare('INSERT INTO contact_tags (contact_id, tag_id) VALUES (?, ?)');
          for (const tagId of transactionData.tag_ids) {
            stmt.run(transactionContactId, tagId);
          }
        }
      }

      if (transactionData.attribute_ids !== undefined && Array.isArray(transactionData.attribute_ids)) {
        db.prepare('DELETE FROM contact_attributes WHERE contact_id = ?').run(transactionContactId);

        if (transactionData.attribute_ids.length > 0) {
          const stmt = db.prepare('INSERT INTO contact_attributes (contact_id, attribute_id) VALUES (?, ?)');
          for (const attrId of transactionData.attribute_ids) {
            stmt.run(transactionContactId, attrId);
          }
        }
      }

      return true;
    });

    return updateContactTx(userId, contactId, data);
  }

  /**
   * Soft delete contact
   */
  static deleteContact(userId: number, contactId: number): boolean {
    const db = getDatabase();
    const result = db
      .prepare(`UPDATE contacts SET deleted_at = datetime('now') WHERE id = ? AND user_id = ?`)
      .run(contactId, userId);
    return result.changes > 0;
  }

  /**
   * Enrich contact with related data
   */
  private static enrichContact(contact: Contact): ContactWithRelations {
    const db = getDatabase();

    // Get tags
    const tags = db
      .prepare(
        `SELECT t.* FROM tags t
         JOIN contact_tags ct ON ct.tag_id = t.id
         WHERE ct.contact_id = ?`
      )
      .all(contact.id);

    // Get attributes
    const attributes = db
      .prepare(
        `SELECT a.* FROM personal_attributes a
         JOIN contact_attributes ca ON ca.attribute_id = a.id
         WHERE ca.contact_id = ?`
      )
      .all(contact.id);

    // Get notes count
    const notesCount = db
      .prepare('SELECT COUNT(*) as count FROM notes WHERE contact_id = ?')
      .get(contact.id) as { count: number };

    return {
      ...contact,
      tags: tags as any[],
      attributes: attributes as any[],
      notes_count: notesCount.count,
    };
  }

  /**
   * Search contacts
   */
  static searchContacts(userId: number, query?: string, tags?: number[], attributes?: number[]): ContactWithRelations[] {
    const db = getDatabase();
    let sql = `SELECT DISTINCT c.* FROM contacts c WHERE c.user_id = ? AND c.deleted_at IS NULL`;
    const params: any[] = [userId];

    if (query) {
      sql += ` AND (
        c.firstname LIKE ? OR c.lastname LIKE ? OR c.title LIKE ? OR c.company LIKE ? OR c.email LIKE ?
        OR EXISTS (SELECT 1 FROM contact_tags ct JOIN tags t ON t.id = ct.tag_id WHERE ct.contact_id = c.id AND t.name LIKE ?)
        OR EXISTS (SELECT 1 FROM contact_attributes ca JOIN personal_attributes pa ON pa.id = ca.attribute_id WHERE ca.contact_id = c.id AND pa.name LIKE ?)
        OR EXISTS (SELECT 1 FROM notes n WHERE n.contact_id = c.id AND n.content LIKE ?)
      )`;
      const searchTerm = `%${query}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }

    if (tags && tags.length > 0) {
      sql += ` AND EXISTS (SELECT 1 FROM contact_tags ct WHERE ct.contact_id = c.id AND ct.tag_id IN (${tags.map(() => '?').join(',')}))`;
      params.push(...tags);
    }

    if (attributes && attributes.length > 0) {
      sql += ` AND EXISTS (SELECT 1 FROM contact_attributes ca WHERE ca.contact_id = c.id AND ca.attribute_id IN (${attributes.map(() => '?').join(',')}))`;
      params.push(...attributes);
    }

    sql += ` ORDER BY c.firstname ASC LIMIT 100`;

    const contacts = db.prepare(sql).all(...params) as Contact[];
    return contacts.map(contact => this.enrichContact(contact));
  }

  /**
   * Get distinct company names for autocomplete
   */
  static getDistinctCompanies(userId: number): string[] {
    const db = getDatabase();
    const rows = db
      .prepare(
        `SELECT DISTINCT company FROM contacts
         WHERE user_id = ? AND company IS NOT NULL AND company != '' AND deleted_at IS NULL
         ORDER BY company ASC`
      )
      .all(userId) as { company: string }[];
    return rows.map(row => row.company);
  }
}
