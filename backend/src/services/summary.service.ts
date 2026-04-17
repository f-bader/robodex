import { getDatabase } from '../models/database';
import config from '../config';
import { LLMService } from './llm.service';
import type { LLMConfig } from './llm.service';
import logger from '../utils/logger';
import { decryptOptionalSecret } from '../utils/secret-crypto';

const AUTO_SUMMARY_THRESHOLD = 3;

interface SummaryRow {
  id: number;
  contact_id: number;
  summary: string; // JSON string
  notes_count_at_summary: number;
  llm_provider: string | null;
  llm_model: string | null;
  created_at: string;
  updated_at: string;
}

interface NoteRow {
  id: number;
  content: string;
  note_date: string;
}

interface SettingsRow {
  llm_provider: string | null;
  llm_api_key: string | null;
  llm_model: string | null;
  llm_base_url: string | null;
}

export class SummaryService {
  /**
   * Get the existing summary for a contact, plus staleness info.
   */
  static getSummary(userId: number, contactId: number): {
    summary: string[] | null;
    stale: boolean;
    notes_count_at_summary: number;
    current_notes_count: number;
    llm_provider?: string;
    llm_model?: string;
    updated_at?: string;
  } | null {
    const db = getDatabase();

    // Verify contact belongs to user
    const contact = db.prepare(
      'SELECT id FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL'
    ).get(contactId, userId) as { id: number } | undefined;
    if (!contact) return null;

    // Get current note count
    const noteCount = db.prepare(
      'SELECT COUNT(*) as count FROM notes WHERE contact_id = ?'
    ).get(contactId) as { count: number };

    // Get existing summary
    const row = db.prepare(
      'SELECT * FROM contact_summaries WHERE contact_id = ?'
    ).get(contactId) as SummaryRow | undefined;

    if (!row) {
      return {
        summary: null,
        stale: false,
        notes_count_at_summary: 0,
        current_notes_count: noteCount.count,
      };
    }

    let parsedSummary: string[];
    try {
      parsedSummary = JSON.parse(row.summary);
    } catch {
      parsedSummary = [];
    }

    const newNotesSinceSummary = noteCount.count - row.notes_count_at_summary;

    return {
      summary: parsedSummary,
      stale: newNotesSinceSummary >= AUTO_SUMMARY_THRESHOLD,
      notes_count_at_summary: row.notes_count_at_summary,
      current_notes_count: noteCount.count,
      llm_provider: row.llm_provider || undefined,
      llm_model: row.llm_model || undefined,
      updated_at: row.updated_at,
    };
  }

  /**
   * Generate (or regenerate) a summary for a contact using the configured LLM.
   */
  static async generateSummary(userId: number, contactId: number): Promise<{
    summary: string[];
    notes_count_at_summary: number;
    llm_provider: string;
    llm_model: string;
    updated_at: string;
  }> {
    const db = getDatabase();

    // Verify contact belongs to user
    const contact = db.prepare(
      'SELECT id, firstname, lastname FROM contacts WHERE id = ? AND user_id = ? AND deleted_at IS NULL'
    ).get(contactId, userId) as { id: number; firstname: string; lastname?: string } | undefined;
    if (!contact) {
      throw new Error('Contact not found');
    }

    // Get LLM config from settings
    const settings = db.prepare(
      'SELECT llm_provider, llm_api_key, llm_model, llm_base_url, llm_key_facts_prompt FROM settings WHERE user_id = ?'
    ).get(userId) as (SettingsRow & { llm_key_facts_prompt?: string }) | undefined;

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

    // Get all notes for this contact
    const notes = db.prepare(
      'SELECT id, content, note_date FROM notes WHERE contact_id = ? ORDER BY note_date DESC, created_at DESC'
    ).all(contactId) as NoteRow[];

    if (notes.length === 0) {
      throw new Error('No notes to summarize');
    }

    // Build the prompt
    const contactName = [contact.firstname, contact.lastname].filter(Boolean).join(' ');
    const notesText = notes.map(n =>
      `[${n.note_date}] ${n.content}`
    ).join('\n\n');

    const systemPrompt = settings.llm_key_facts_prompt || `You are a personal CRM assistant. Your task is to analyze notes about a contact and extract exactly 3 key facts about them. These facts should be the most important, distinctive, and useful things to remember about this person.

Rules:
- Return ONLY a JSON array of exactly 3 strings
- Each fact should be concise (1-2 sentences max)
- Focus on actionable, memorable information (interests, expertise, relationship context, preferences, important dates/events)
- Do NOT include generic observations
- Do NOT include any text outside the JSON array
- The response must be valid JSON`;

    const userPrompt = `Here are the notes about ${contactName}:

${notesText}

Extract the 3 most important key facts about this person as a JSON array of strings.`;

    // Call the LLM
    const response = await LLMService.chatCompletion(llmConfig, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]);

    // Parse the response
    let keyFacts: string[];
    try {
      // Try to extract JSON array from the response (handle markdown code blocks)
      let jsonStr = response.content.trim();
      try {
        keyFacts = JSON.parse(jsonStr);
      } catch {
        const jsonMatch = jsonStr.match(/\[[\s\S]*?\]/);
        if (jsonMatch) {
          jsonStr = jsonMatch[0];
        }
        keyFacts = JSON.parse(jsonStr);
      }
      if (!Array.isArray(keyFacts) || keyFacts.length === 0) {
        throw new Error('Invalid response format');
      }
      // Ensure exactly 3 items, truncate or pad
      keyFacts = keyFacts.slice(0, 3).map(f => String(f));
      while (keyFacts.length < 3) {
        keyFacts.push('No additional fact available');
      }
    } catch (parseError) {
      logger.error('Failed to parse LLM response:', response.content);
      throw new Error('Failed to parse AI response. Please try again.');
    }

    // Upsert the summary
    const now = new Date().toISOString();
    const summaryJson = JSON.stringify(keyFacts);
    const model = llmConfig.model || LLMService.getDefaultModel(llmConfig.provider);

    const existing = db.prepare(
      'SELECT id FROM contact_summaries WHERE contact_id = ?'
    ).get(contactId) as { id: number } | undefined;

    if (existing) {
      db.prepare(`
        UPDATE contact_summaries
        SET summary = ?, notes_count_at_summary = ?, llm_provider = ?, llm_model = ?, updated_at = ?
        WHERE contact_id = ?
      `).run(summaryJson, notes.length, llmConfig.provider, model, now, contactId);
    } else {
      db.prepare(`
        INSERT INTO contact_summaries (contact_id, summary, notes_count_at_summary, llm_provider, llm_model, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(contactId, summaryJson, notes.length, llmConfig.provider, model, now, now);
    }

    return {
      summary: keyFacts,
      notes_count_at_summary: notes.length,
      llm_provider: llmConfig.provider,
      llm_model: model,
      updated_at: now,
    };
  }

  /**
   * Check if auto-summarization should be triggered after a note is added.
   * Called as fire-and-forget after note creation.
   */
  static async checkAndAutoSummarize(userId: number, contactId: number): Promise<void> {
    try {
      const db = getDatabase();

      // Check if LLM is configured
      const settings = db.prepare(
        'SELECT llm_provider, llm_api_key FROM settings WHERE user_id = ?'
      ).get(userId) as SettingsRow | undefined;

      if (!settings?.llm_provider) return;

      // Get current note count
      const noteCount = db.prepare(
        'SELECT COUNT(*) as count FROM notes WHERE contact_id = ?'
      ).get(contactId) as { count: number };

      // Get existing summary
      const existing = db.prepare(
        'SELECT notes_count_at_summary FROM contact_summaries WHERE contact_id = ?'
      ).get(contactId) as { notes_count_at_summary: number } | undefined;

      const countAtSummary = existing?.notes_count_at_summary ?? 0;
      const newNotes = noteCount.count - countAtSummary;

      if (newNotes >= AUTO_SUMMARY_THRESHOLD) {
        logger.info(`Auto-summarizing contact ${contactId} (${newNotes} new notes since last summary)`);
        await SummaryService.generateSummary(userId, contactId);
      }
    } catch (error) {
      // Non-blocking: log but don't throw
      logger.error('Auto-summarize failed:', error);
    }
  }
}
