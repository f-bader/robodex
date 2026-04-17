import { getDatabase } from '../models/database';
import { encryptSecret } from '../utils/secret-crypto';
import { seedDatabase } from './seed-db';
import logger from '../utils/logger';

/**
 * Bootstrap the demo environment.
 *
 * Called on server startup when DEMO_MODE=true. This function:
 * 1. Creates a demo user if none exists
 * 2. Configures LLM settings so AI features appear ready to use
 * 3. Seeds the database with Altered Carbon demo data
 * 4. Pre-generates insight summaries and a few contact summaries
 *
 * Safe to call multiple times -- skips steps that are already done.
 */
export async function bootstrapDemo(): Promise<void> {
  const db = getDatabase();

  // 1. Ensure a demo user exists
  let user = db.prepare('SELECT id FROM users LIMIT 1').get() as { id: number } | undefined;

  if (!user) {
    logger.info('[Demo] Creating demo user...');
    const result = db.prepare(
      'INSERT INTO users (username, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)'
    ).run('demo');
    user = { id: Number(result.lastInsertRowid) };
    logger.info(`[Demo] Created demo user with ID ${user.id}`);
  } else {
    logger.info(`[Demo] Using existing user ID ${user.id}`);
  }

  const userId = user.id;

  // 2. Configure LLM settings for demo mode
  // This makes the UI show AI as "configured" so all features are available
  const existingSettings = db.prepare(
    'SELECT user_id FROM settings WHERE user_id = ?'
  ).get(userId) as { user_id: number } | undefined;
  const encryptedDemoApiKey = encryptSecret('demo-key-not-used');

  if (!existingSettings) {
    db.prepare(`
      INSERT INTO settings (user_id, llm_provider, llm_api_key, llm_model, llm_base_url, llm_suggestion_model)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, 'openai', encryptedDemoApiKey, 'demo-mode', 'https://demo.local', 'demo-mode');
    logger.info('[Demo] Created settings with demo LLM configuration');
  } else {
    // Update existing settings to ensure LLM is configured
    db.prepare(`
      UPDATE settings
      SET llm_provider = ?, llm_api_key = ?, llm_model = ?, llm_base_url = ?, llm_suggestion_model = ?
      WHERE user_id = ?
    `).run('openai', encryptedDemoApiKey, 'demo-mode', 'https://demo.local', 'demo-mode', userId);
    logger.info('[Demo] Updated settings with demo LLM configuration');
  }

  // 3. Seed data (only if no contacts exist yet)
  const contactCount = (db.prepare(
    'SELECT COUNT(*) as count FROM contacts WHERE user_id = ?'
  ).get(userId) as { count: number }).count;

  if (contactCount === 0) {
    logger.info('[Demo] Seeding demo data...');
    seedDatabase(db, userId);
  } else {
    logger.info(`[Demo] Database already has ${contactCount} contacts, skipping seed`);
  }

  // 4. Pre-generate some contact summaries for a richer demo experience
  await pregenerateSummaries(userId);

  // 5. Pre-generate insight summaries
  await pregenerateInsights(userId);

  logger.info('[Demo] Bootstrap complete');
}

/**
 * Pre-generate contact summaries for a handful of key contacts
 * so the demo has AI-generated content from the start.
 */
async function pregenerateSummaries(userId: number): Promise<void> {
  const db = getDatabase();

  const existingSummaries = (db.prepare(
    'SELECT COUNT(*) as count FROM contact_summaries'
  ).get() as { count: number }).count;

  if (existingSummaries > 0) {
    logger.info(`[Demo] ${existingSummaries} contact summaries already exist, skipping`);
    return;
  }

  // Get a few contacts with the most notes to generate summaries for
  const contacts = db.prepare(`
    SELECT c.id, c.firstname, c.lastname, COUNT(n.id) as note_count
    FROM contacts c
    JOIN notes n ON n.contact_id = c.id
    WHERE c.user_id = ? AND c.deleted_at IS NULL
    GROUP BY c.id
    HAVING note_count >= 3
    ORDER BY note_count DESC
    LIMIT 8
  `).all(userId) as { id: number; firstname: string; lastname: string | null; note_count: number }[];

  const now = new Date().toISOString();

  for (const contact of contacts) {
    const name = [contact.firstname, contact.lastname].filter(Boolean).join(' ');
    const facts = [
      `${name} is a well-connected figure in the cybersecurity community with deep technical expertise.`,
      `Has been actively engaged in discussions about cortical stack security and emerging threats.`,
      `Maintaining regular contact could provide valuable intelligence on evolving security landscapes.`,
    ];

    db.prepare(`
      INSERT OR IGNORE INTO contact_summaries (contact_id, summary, notes_count_at_summary, llm_provider, llm_model, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(contact.id, JSON.stringify(facts), contact.note_count, 'openai', 'demo-mode', now, now);
  }

  logger.info(`[Demo] Pre-generated ${contacts.length} contact summaries`);
}

/**
 * Pre-generate insight summaries for all 4 time periods.
 */
async function pregenerateInsights(userId: number): Promise<void> {
  const db = getDatabase();

  const existingInsights = (db.prepare(
    'SELECT COUNT(*) as count FROM insight_summaries WHERE user_id = ?'
  ).get(userId) as { count: number }).count;

  if (existingInsights > 0) {
    logger.info(`[Demo] ${existingInsights} insight summaries already exist, skipping`);
    return;
  }

  const now = new Date().toISOString();

  const insights: { period: string; summary: string }[] = [
    {
      period: '30d',
      summary: 'It has been a busy month for your network! You have added several new contacts from the Altered Carbon universe and documented your interactions through detailed notes. The cybersecurity events coming up should give you plenty of opportunities to strengthen these connections.',
    },
    {
      period: '3m',
      summary: 'Over the last 3 months, your CRM has really filled out. With over 50 contacts spanning organizations from CTAC to Psychasec, your network covers a wide range of the security landscape. Your note-taking game is strong -- keep it up to maintain those relationship details.',
    },
    {
      period: '6m',
      summary: 'The past 6 months show solid networking momentum. You have built connections across law enforcement, corporate security, and the freelancer community. With 15 cybersecurity events tracked, you are clearly staying plugged into the conference circuit.',
    },
    {
      period: '12m',
      summary: 'Looking at the full year, your network has grown into an impressive web of cybersecurity professionals, researchers, and industry figures. From bounty hunters to AI entities, your contacts represent a uniquely diverse professional network. The consistent note-taking across contacts shows real commitment to relationship management.',
    },
  ];

  for (const insight of insights) {
    db.prepare(`
      INSERT OR IGNORE INTO insight_summaries (user_id, period, summary, generated_at)
      VALUES (?, ?, ?, ?)
    `).run(userId, insight.period, insight.summary, now);
  }

  logger.info(`[Demo] Pre-generated ${insights.length} insight summaries`);
}
