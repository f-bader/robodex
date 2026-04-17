import { getDatabase } from '../models/database';
import config from '../config';
import { LLMService } from './llm.service';
import type { LLMConfig } from './llm.service';
import type { InsightSummary, InsightPeriod } from '@robodex/shared';
import logger from '../utils/logger';
import { decryptOptionalSecret } from '../utils/secret-crypto';

const VALID_PERIODS: InsightPeriod[] = ['30d', '3m', '6m', '12m'];

const PERIOD_LABELS: Record<InsightPeriod, string> = {
  '30d': 'the last 30 days',
  '3m': 'the last 3 months',
  '6m': 'the last 6 months',
  '12m': 'the last 12 months',
};

interface PeriodStats {
  new_contacts: number;
  new_events: number;
  new_notes: number;
  total_contacts: number;
  total_events: number;
  top_tags: { name: string; count: number }[];
  top_companies: { company: string; count: number }[];
  recent_events: { name: string; event_date: string | null; participant_count: number }[];
}

export class InsightService {
  /**
   * Validate that a period string is a valid InsightPeriod.
   */
  static isValidPeriod(period: string): period is InsightPeriod {
    return VALID_PERIODS.includes(period as InsightPeriod);
  }

  /**
   * Get all cached insight summaries for a user.
   */
  static getSummaries(userId: number): InsightSummary[] {
    const db = getDatabase();
    return db.prepare(
      'SELECT id, user_id, period, summary, generated_at FROM insight_summaries WHERE user_id = ? ORDER BY id'
    ).all(userId) as InsightSummary[];
  }

  /**
   * Generate a summary for a specific period and store it in the database.
   */
  static async generateSummary(userId: number, period: InsightPeriod): Promise<InsightSummary> {
    const db = getDatabase();

    // Get LLM config
    const settings = db.prepare(
      'SELECT llm_provider, llm_api_key, llm_model, llm_base_url FROM settings WHERE user_id = ?'
    ).get(userId) as {
      llm_provider?: string;
      llm_api_key?: string;
      llm_model?: string;
      llm_base_url?: string;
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

    // Gather stats for the period
    const stats = InsightService.getStatsForPeriod(userId, period);

    // Build context
    const dataContext = InsightService.buildDataContext(stats, period);

    const systemPrompt = `You are a personal CRM assistant. Generate a concise, informative summary of the user's networking activity for ${PERIOD_LABELS[period]}. The summary should highlight key trends, notable activity, and actionable observations.

Rules:
- Return ONLY a plain text summary (NOT JSON, NOT markdown)
- Keep it to 2-4 sentences
- Do NOT be professional or formal - use a friendly, casual tone as if talking to a friend about their networking activity
- Mention specific numbers when relevant
- If activity is low, acknowledge it and suggest ways to stay connected
- Do NOT make this about leads or sales - this is purely about relationship management and networking insights
- Do NOT include any formatting, headers, or bullet points`;

    const userPrompt = `Here is my CRM activity data for ${PERIOD_LABELS[period]}:\n\n${dataContext}\n\nGenerate a brief summary of my networking activity for this period.`;

    const response = await LLMService.chatCompletion(llmConfig, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]);

    const summary = response.content.trim();
    if (!summary) {
      throw new Error('Empty response from AI');
    }

    // Upsert into database
    const now = new Date().toISOString();
    const existing = db.prepare(
      'SELECT id FROM insight_summaries WHERE user_id = ? AND period = ?'
    ).get(userId, period) as { id: number } | undefined;

    if (existing) {
      db.prepare(
        'UPDATE insight_summaries SET summary = ?, generated_at = ? WHERE id = ?'
      ).run(summary, now, existing.id);

      return {
        id: existing.id,
        user_id: userId,
        period,
        summary,
        generated_at: now,
      };
    } else {
      const result = db.prepare(
        'INSERT INTO insight_summaries (user_id, period, summary, generated_at) VALUES (?, ?, ?, ?)'
      ).run(userId, period, summary, now);

      return {
        id: result.lastInsertRowid as number,
        user_id: userId,
        period,
        summary,
        generated_at: now,
      };
    }
  }

  /**
   * Generate summaries for all 4 periods. Used by the cron job.
   */
  static async generateAllSummaries(userId: number): Promise<void> {
    for (const period of VALID_PERIODS) {
      try {
        await InsightService.generateSummary(userId, period);
        logger.info(`Generated insight summary for user ${userId}, period ${period}`);
      } catch (error) {
        logger.error(`Failed to generate insight summary for user ${userId}, period ${period}:`, error);
      }
    }
  }

  /**
   * Get aggregate stats for a specific time period.
   */
  private static getStatsForPeriod(userId: number, period: InsightPeriod): PeriodStats {
    const db = getDatabase();
    const dateCutoff = InsightService.getDateCutoff(period);

    // New contacts in the period
    const newContacts = (db.prepare(
      `SELECT COUNT(*) as count FROM contacts
       WHERE user_id = ? AND deleted_at IS NULL AND created_at >= ?`
    ).get(userId, dateCutoff) as { count: number }).count;

    // New events in the period
    const newEvents = (db.prepare(
      `SELECT COUNT(*) as count FROM events
       WHERE user_id = ? AND created_at >= ?`
    ).get(userId, dateCutoff) as { count: number }).count;

    // New notes in the period
    const newNotes = (db.prepare(
      `SELECT COUNT(*) as count FROM notes n
       JOIN contacts c ON n.contact_id = c.id
       WHERE c.user_id = ? AND n.created_at >= ?`
    ).get(userId, dateCutoff) as { count: number }).count;

    // Total contacts and events (current state)
    const totalContacts = (db.prepare(
      'SELECT COUNT(*) as count FROM contacts WHERE user_id = ? AND deleted_at IS NULL'
    ).get(userId) as { count: number }).count;

    const totalEvents = (db.prepare(
      'SELECT COUNT(*) as count FROM events WHERE user_id = ?'
    ).get(userId) as { count: number }).count;

    // Top tags for contacts added in period
    const topTags = db.prepare(
      `SELECT t.name, COUNT(DISTINCT ct.contact_id) as count
       FROM tags t
       JOIN contact_tags ct ON ct.tag_id = t.id
       JOIN contacts c ON c.id = ct.contact_id
       WHERE t.user_id = ? AND c.deleted_at IS NULL AND c.created_at >= ?
       GROUP BY t.id
       ORDER BY count DESC
       LIMIT 5`
    ).all(userId, dateCutoff) as { name: string; count: number }[];

    // Top companies for contacts added in period
    const topCompanies = db.prepare(
      `SELECT company, COUNT(*) as count
       FROM contacts
       WHERE user_id = ? AND deleted_at IS NULL AND created_at >= ?
         AND company IS NOT NULL AND company != ''
       GROUP BY company
       ORDER BY count DESC
       LIMIT 5`
    ).all(userId, dateCutoff) as { company: string; count: number }[];

    // Events in the period (by event_date or created_at)
    const recentEvents = db.prepare(
      `SELECT e.name, e.event_date,
              (SELECT COUNT(*) FROM contact_events ce WHERE ce.event_id = e.id) as participant_count
       FROM events e
       WHERE e.user_id = ? AND (e.event_date >= ? OR (e.event_date IS NULL AND e.created_at >= ?))
       ORDER BY e.event_date DESC NULLS LAST
       LIMIT 10`
    ).all(userId, dateCutoff, dateCutoff) as { name: string; event_date: string | null; participant_count: number }[];

    return {
      new_contacts: newContacts,
      new_events: newEvents,
      new_notes: newNotes,
      total_contacts: totalContacts,
      total_events: totalEvents,
      top_tags: topTags,
      top_companies: topCompanies,
      recent_events: recentEvents,
    };
  }

  /**
   * Build a human-readable data context string for the LLM prompt.
   */
  private static buildDataContext(stats: PeriodStats, period: InsightPeriod): string {
    const lines: string[] = [
      `Period: ${PERIOD_LABELS[period]}`,
      `New contacts added: ${stats.new_contacts} (total: ${stats.total_contacts})`,
      `New events created: ${stats.new_events} (total: ${stats.total_events})`,
      `New notes written: ${stats.new_notes}`,
    ];

    if (stats.top_tags.length > 0) {
      lines.push(`Top tags on new contacts: ${stats.top_tags.map(t => `${t.name} (${t.count})`).join(', ')}`);
    }

    if (stats.top_companies.length > 0) {
      lines.push(`Top companies for new contacts: ${stats.top_companies.map(c => `${c.company} (${c.count})`).join(', ')}`);
    }

    if (stats.recent_events.length > 0) {
      lines.push(`Events in this period: ${stats.recent_events.map(e => `${e.name}${e.event_date ? ` (${e.event_date})` : ''} - ${e.participant_count} participants`).join('; ')}`);
    }

    return lines.join('\n');
  }

  /**
   * Get the ISO date string for the start of a period.
   */
  private static getDateCutoff(period: InsightPeriod): string {
    const now = new Date();
    switch (period) {
      case '30d':
        now.setDate(now.getDate() - 30);
        break;
      case '3m':
        now.setMonth(now.getMonth() - 3);
        break;
      case '6m':
        now.setMonth(now.getMonth() - 6);
        break;
      case '12m':
        now.setFullYear(now.getFullYear() - 1);
        break;
    }
    return now.toISOString();
  }
}
