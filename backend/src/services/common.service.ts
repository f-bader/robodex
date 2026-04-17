import { getDatabase } from '../models/database';

export class TagService {
  static getTags(userId: number) {
    const db = getDatabase();
    return db
      .prepare(
        `SELECT t.*, COUNT(ct.contact_id) as usage_count 
         FROM tags t
         LEFT JOIN contact_tags ct ON ct.tag_id = t.id
         WHERE t.user_id = ?
         GROUP BY t.id
         ORDER BY t.name ASC`
      )
      .all(userId);
  }

  static createTag(userId: number, name: string, color?: string) {
    const db = getDatabase();
    const result = db
      .prepare('INSERT INTO tags (user_id, name, color) VALUES (?, ?, ?)')
      .run(userId, name, color || null);
    return result.lastInsertRowid as number;
  }

  static updateTag(userId: number, tagId: number, name?: string, color?: string) {
    const db = getDatabase();
    const fields: string[] = [];
    const values: any[] = [];

    if (name !== undefined) {
      fields.push('name = ?');
      values.push(name);
    }
    if (color !== undefined) {
      fields.push('color = ?');
      values.push(color);
    }

    if (fields.length === 0) return false;

    values.push(tagId, userId);
    const result = db
      .prepare(`UPDATE tags SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`)
      .run(...values);
    return result.changes > 0;
  }

  static deleteTag(userId: number, tagId: number) {
    const db = getDatabase();
    const result = db.prepare('DELETE FROM tags WHERE id = ? AND user_id = ?').run(tagId, userId);
    return result.changes > 0;
  }

  static addTagToContact(userId: number, contactId: number, tagId: number) {
    const db = getDatabase();
    // Verify contact belongs to user
    const contact = db.prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL').get(contactId, userId);
    if (!contact) return false;
    try {
      db.prepare('INSERT INTO contact_tags (contact_id, tag_id) VALUES (?, ?)').run(contactId, tagId);
      return true;
    } catch (error) {
      return false; // Already exists or constraint violation
    }
  }

  static removeTagFromContact(userId: number, contactId: number, tagId: number) {
    const db = getDatabase();
    // Verify contact belongs to user
    const contact = db.prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL').get(contactId, userId);
    if (!contact) return false;
    const result = db
      .prepare('DELETE FROM contact_tags WHERE contact_id = ? AND tag_id = ?')
      .run(contactId, tagId);
    return result.changes > 0;
  }

  /**
   * Find a tag by name (case-insensitive) or create it if it doesn't exist.
   * Returns the tag ID.
   */
  static findOrCreateTag(userId: number, name: string): number {
    const db = getDatabase();
    const normalizedName = name.trim();

    // Case-insensitive lookup
    const existing = db
      .prepare('SELECT id FROM tags WHERE user_id = ? AND LOWER(name) = LOWER(?)')
      .get(userId, normalizedName) as { id: number } | undefined;

    if (existing) {
      return existing.id;
    }

    // Generate a random color from a curated MD3 palette
    const colors = [
      '#6750A4', '#625B71', '#7D5260', '#006C4C', '#006590',
      '#984061', '#5B6300', '#8B5000', '#006B5E', '#6A5FA0',
    ];
    const color = colors[Math.floor(Math.random() * colors.length)];

    try {
      const result = db
        .prepare('INSERT INTO tags (user_id, name, color) VALUES (?, ?, ?)')
        .run(userId, normalizedName, color);
      return result.lastInsertRowid as number;
    } catch (error) {
      const isUniqueViolation = error instanceof Error && error.message.includes('UNIQUE constraint failed');
      if (!isUniqueViolation) {
        throw error;
      }

      const concurrent = db
        .prepare('SELECT id FROM tags WHERE user_id = ? AND LOWER(name) = LOWER(?)')
        .get(userId, normalizedName) as { id: number } | undefined;

      if (concurrent) {
        return concurrent.id;
      }

      throw error;
    }
  }
}

export class AttributeService {
  static getAttributes(userId: number) {
    const db = getDatabase();
    return db
      .prepare(
        `SELECT a.*, COUNT(ca.contact_id) as usage_count 
         FROM personal_attributes a
         LEFT JOIN contact_attributes ca ON ca.attribute_id = a.id
         WHERE a.user_id = ?
         GROUP BY a.id
         ORDER BY a.name ASC`
      )
      .all(userId);
  }

  static createAttribute(userId: number, name: string) {
    const db = getDatabase();
    const result = db
      .prepare('INSERT INTO personal_attributes (user_id, name) VALUES (?, ?)')
      .run(userId, name);
    return result.lastInsertRowid as number;
  }

  static updateAttribute(userId: number, attributeId: number, name: string) {
    const db = getDatabase();
    const result = db
      .prepare('UPDATE personal_attributes SET name = ? WHERE id = ? AND user_id = ?')
      .run(name, attributeId, userId);
    return result.changes > 0;
  }

  static deleteAttribute(userId: number, attributeId: number) {
    const db = getDatabase();
    const result = db
      .prepare('DELETE FROM personal_attributes WHERE id = ? AND user_id = ?')
      .run(attributeId, userId);
    return result.changes > 0;
  }

  static addAttributeToContact(userId: number, contactId: number, attributeId: number) {
    const db = getDatabase();
    // Verify contact belongs to user
    const contact = db.prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL').get(contactId, userId);
    if (!contact) return false;
    try {
      db.prepare('INSERT INTO contact_attributes (contact_id, attribute_id) VALUES (?, ?)').run(
        contactId,
        attributeId
      );
      return true;
    } catch (error) {
      return false;
    }
  }

  static removeAttributeFromContact(userId: number, contactId: number, attributeId: number) {
    const db = getDatabase();
    // Verify contact belongs to user
    const contact = db.prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL').get(contactId, userId);
    if (!contact) return false;
    const result = db
      .prepare('DELETE FROM contact_attributes WHERE contact_id = ? AND attribute_id = ?')
      .run(contactId, attributeId);
    return result.changes > 0;
  }
}

export class NoteService {
  static getNotes(userId: number, contactId: number) {
    const db = getDatabase();
    // Verify contact belongs to user
    const contact = db.prepare('SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL').get(contactId, userId);
    if (!contact) return [];
    return db
      .prepare('SELECT * FROM notes WHERE contact_id = ? ORDER BY note_date DESC, created_at DESC')
      .all(contactId);
  }

  static createNote(userId: number, contactId: number, content: string, noteDate?: string) {
    const db = getDatabase();
    // Verify contact belongs to user
    const contact = db.prepare('SELECT id, last_contact FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL').get(contactId, userId) as { id: number; last_contact: string | null } | undefined;
    if (!contact) return null;
    const date = noteDate || new Date().toISOString().split('T')[0];
    const result = db
      .prepare('INSERT INTO notes (contact_id, content, note_date) VALUES (?, ?, ?)')
      .run(contactId, content, date);

    // Update last_contact if the note date is more recent
    if (!contact.last_contact || date > contact.last_contact) {
      db.prepare('UPDATE contacts SET last_contact = ? WHERE id = ?').run(date, contactId);
    }

    return result.lastInsertRowid as number;
  }

  static updateNote(userId: number, noteId: number, content?: string, noteDate?: string) {
    const db = getDatabase();
    // Verify note belongs to a contact owned by user
    const note = db.prepare(
      'SELECT n.id FROM notes n JOIN contacts c ON n.contact_id = c.id WHERE n.id = ? AND c.user_id = ?'
    ).get(noteId, userId);
    if (!note) return false;

    const fields: string[] = [];
    const values: any[] = [];

    if (content !== undefined) {
      fields.push('content = ?');
      values.push(content);
    }
    if (noteDate !== undefined) {
      const normalizedNoteDate = noteDate || new Date().toISOString().split('T')[0];
      fields.push('note_date = ?');
      values.push(normalizedNoteDate);
    }

    if (fields.length === 0) return false;

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(noteId);

    const result = db.prepare(`UPDATE notes SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    return result.changes > 0;
  }

  static deleteNote(userId: number, noteId: number) {
    const db = getDatabase();
    // Verify note belongs to a contact owned by user
    const note = db.prepare(
      'SELECT n.id FROM notes n JOIN contacts c ON n.contact_id = c.id WHERE n.id = ? AND c.user_id = ?'
    ).get(noteId, userId);
    if (!note) return false;
    const result = db.prepare('DELETE FROM notes WHERE id = ?').run(noteId);
    return result.changes > 0;
  }
}
