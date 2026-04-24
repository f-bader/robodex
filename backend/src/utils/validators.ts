/**
 * Express-validator validation chains for all API routes.
 * Imported by route files and placed before controller handlers.
 */
import { body, query } from 'express-validator';

// Shared length limits
const MAX_SHORT = 255; // names, titles, emails, etc.
const MAX_MEDIUM = 1000; // descriptions, locations, URLs, roles
const MAX_LONG = 10000; // note content
const MAX_IMPORT = 1000; // max import array size
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function optionalDateField(target: typeof body | typeof query, field: string) {
  return target(field)
    .customSanitizer((value) => value === '' ? null : value)
    .optional({ values: 'null' })
    .isString()
    .matches(DATE_ONLY_REGEX).withMessage(`${field} must be YYYY-MM-DD`);
}

// ---- Contact routes ----

export const createContact = [
  body('firstname')
    .isString().withMessage('firstname must be a string')
    .trim()
    .notEmpty().withMessage('First name is required')
    .isLength({ max: MAX_SHORT }).withMessage(`firstname max ${MAX_SHORT} chars`),
  body('lastname')
    .optional({ values: 'null' })
    .isString().withMessage('lastname must be a string')
    .isLength({ max: MAX_SHORT }),
  body('title')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('company')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('email')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('twitter')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('linkedin')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('bsky')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('mastodon')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('microsoft_mvp_profile')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  optionalDateField(body, 'last_contact'),
  body('contact_frequency')
    .optional({ values: 'null' })
    .isInt({ min: 1, max: 3650 }).withMessage('contact_frequency must be 1-3650'),
  optionalDateField(body, 'birthday'),
  body('tag_ids')
    .optional()
    .isArray({ max: 100 }).withMessage('tag_ids must be an array'),
  body('tag_ids.*')
    .optional()
    .isInt({ min: 1 }).withMessage('tag_ids values must be positive integers'),
  body('attribute_ids')
    .optional()
    .isArray({ max: 100 }).withMessage('attribute_ids must be an array'),
  body('attribute_ids.*')
    .optional()
    .isInt({ min: 1 }).withMessage('attribute_ids values must be positive integers'),
];

export const updateContact = [
  body('firstname')
    .optional()
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
  body('lastname')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('title')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('company')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('email')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('twitter')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('linkedin')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('bsky')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('mastodon')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('microsoft_mvp_profile')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  optionalDateField(body, 'last_contact'),
  body('contact_frequency')
    .optional({ values: 'null' })
    .isInt({ min: 1, max: 3650 }),
  optionalDateField(body, 'birthday'),
  body('tag_ids')
    .optional()
    .isArray({ max: 100 }),
  body('tag_ids.*')
    .optional()
    .isInt({ min: 1 }),
  body('attribute_ids')
    .optional()
    .isArray({ max: 100 }),
  body('attribute_ids.*')
    .optional()
    .isInt({ min: 1 }),
];

export const searchContacts = [
  query('q')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  query('tags')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT })
    .matches(/^\d+(,\d+)*$/).withMessage('tags must be comma-separated positive integers'),
  query('attributes')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT })
    .matches(/^\d+(,\d+)*$/).withMessage('attributes must be comma-separated positive integers'),
];

export const importContacts = [
  body('contacts')
    .isArray({ min: 1, max: MAX_IMPORT }).withMessage(`contacts must be an array (1-${MAX_IMPORT})`),
  body('contacts.*.firstname')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('contacts.*.lastname')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('contacts.*.title')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('contacts.*.company')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('contacts.*.email')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  optionalDateField(body, 'contacts.*.birthday'),
  body('contacts.*.tag_names')
    .optional()
    .isArray({ max: 50 }),
  body('contacts.*.tag_names.*')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('contacts.*.photo_url')
    .optional()
    .isString()
    .isLength({ max: MAX_MEDIUM }),
];

// ---- Tag routes ----

export const createTag = [
  body('name')
    .isString().withMessage('name must be a string')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ max: MAX_SHORT }).withMessage(`name max ${MAX_SHORT} chars`),
  body('color')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: 30 }),
];

export const updateTag = [
  body('name')
    .optional()
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
  body('color')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: 30 }),
];

export const addTagToContact = [
  body('tag_id')
    .isInt({ min: 1 }).withMessage('tag_id must be a positive integer'),
];

// ---- Attribute routes ----

export const createAttribute = [
  body('name')
    .isString().withMessage('name must be a string')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ max: MAX_SHORT }).withMessage(`name max ${MAX_SHORT} chars`),
];

export const updateAttribute = [
  body('name')
    .optional()
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
];

export const addAttributeToContact = [
  body('attribute_id')
    .isInt({ min: 1 }).withMessage('attribute_id must be a positive integer'),
];

// ---- Note routes ----

export const createNote = [
  body('content')
    .isString().withMessage('content must be a string')
    .trim()
    .notEmpty().withMessage('Content is required')
    .isLength({ max: MAX_LONG }).withMessage(`content max ${MAX_LONG} chars`),
  optionalDateField(body, 'note_date'),
];

export const updateNote = [
  body('content')
    .optional()
    .isString()
    .isLength({ max: MAX_LONG }),
  optionalDateField(body, 'note_date'),
];

// ---- Event routes ----

export const createEvent = [
  body('name')
    .isString().withMessage('name must be a string')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ max: MAX_SHORT }).withMessage(`name max ${MAX_SHORT} chars`),
  optionalDateField(body, 'event_date'),
  optionalDateField(body, 'end_date'),
  body('description')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_MEDIUM }),
  body('location')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('city')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('country')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
];

export const updateEvent = [
  body('name')
    .optional()
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
  optionalDateField(body, 'event_date'),
  optionalDateField(body, 'end_date'),
  body('description')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_MEDIUM }),
  body('location')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('city')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('country')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
];

export const linkContact = [
  body('contact_id')
    .isInt({ min: 1 }).withMessage('contact_id must be a positive integer'),
  body('role')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
];

export const updateContactRole = [
  body('role')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
];

export const enrichEvents = [
  body('events')
    .isArray({ min: 1, max: 20 }).withMessage('events must be an array of 1-20 items'),
  body('events.*.name')
    .isString().withMessage('Each event must have a name')
    .trim()
    .notEmpty().withMessage('Event name cannot be empty')
    .isLength({ max: MAX_SHORT }).withMessage(`Event name max ${MAX_SHORT} chars`),
];

export const bulkCreateEvents = [
  body('events')
    .isArray({ min: 1, max: 20 }).withMessage('events must be an array of 1-20 items'),
  body('events.*.name')
    .isString().withMessage('Each event must have a name')
    .trim()
    .notEmpty().withMessage('Event name cannot be empty')
    .isLength({ max: MAX_SHORT }),
  optionalDateField(body, 'events.*.event_date'),
  optionalDateField(body, 'events.*.end_date'),
  body('events.*.description')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_MEDIUM }),
  body('events.*.location')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('events.*.city')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('events.*.country')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
];

export const searchWhereMyMvpsConferences = [
  query('q')
    .isString().withMessage('q must be a string')
    .trim()
    .isLength({ min: 3, max: MAX_SHORT }).withMessage(`q must be between 3 and ${MAX_SHORT} chars`),
];

export const importWhereMyMvpsConferences = [
  body('conferenceIds')
    .optional()
    .isArray({ min: 1, max: MAX_IMPORT }).withMessage(`conferenceIds must be an array of 1-${MAX_IMPORT} items`),
  body('conferenceIds.*')
    .optional()
    .isString().withMessage('conferenceIds values must be strings')
    .trim()
    .notEmpty().withMessage('conferenceIds values cannot be empty')
    .isLength({ max: MAX_SHORT }).withMessage(`conferenceIds values max ${MAX_SHORT} chars`),
];

// ---- Auth routes ----

export const setupPasskeyOptions = [];

export const setupPasskeyVerify = [
  body('credential')
    .notEmpty().withMessage('Credential required'),
  body('device_name')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
];

export const setupEmail = [
  body('emailEnabled')
    .optional()
    .isBoolean(),
  body('email_notifications_enabled')
    .optional()
    .isBoolean(),
  body('smtpHost')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
  body('smtp_host')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
  body('smtpPort')
    .optional({ values: 'null' })
    .isInt({ min: 1, max: 65535 }),
  body('smtp_port')
    .optional({ values: 'null' })
    .isInt({ min: 1, max: 65535 }),
  body('smtpUser')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
  body('smtp_user')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
  body('smtpPassword')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_LONG }),
  body('smtp_password')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_LONG }),
  body('emailFrom')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
  body('smtp_from')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ max: MAX_SHORT }),
  body().custom((_, { req }) => {
    const emailEnabled = req.body.emailEnabled ?? req.body.email_notifications_enabled;
    if (!emailEnabled) {
      return true;
    }

    const smtpHost = req.body.smtpHost ?? req.body.smtp_host;
    const smtpPort = req.body.smtpPort ?? req.body.smtp_port;
    const smtpUser = req.body.smtpUser ?? req.body.smtp_user;
    const smtpPassword = req.body.smtpPassword ?? req.body.smtp_password;
    const smtpFrom = req.body.emailFrom ?? req.body.smtp_from;

    if (!smtpHost || !smtpPort || !smtpUser || !smtpPassword || !smtpFrom) {
      throw new Error('SMTP host, port, user, password, and from address are required when email notifications are enabled');
    }

    return true;
  }),
];

export const loginVerify = [
  body('credential')
    .notEmpty().withMessage('Credential required'),
  body('challenge_id')
    .isUUID().withMessage('Valid challenge ID required'),
];

export const recoveryVerify = [
  body('recovery_phrase')
    .isString().withMessage('Recovery phrase required')
    .notEmpty().withMessage('Recovery phrase required')
    .isLength({ max: 200 }).withMessage('Recovery phrase too long'),
];

export const addPasskey = [
  body('credential')
    .notEmpty().withMessage('Credential required'),
  body('device_name')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
];

// ---- Settings routes ----

export const updateSettings = [
  body('emailEnabled')
    .optional()
    .isBoolean(),
  body('email_notifications_enabled')
    .optional()
    .isBoolean(),
  body('dailyReminderTime')
    .optional()
    .isString()
    .isLength({ max: 10 }),
  body('daily_reminder_time')
    .optional()
    .isString()
    .isLength({ max: 10 }),
  body('timezone')
    .optional()
    .isString()
    .isLength({ max: 100 }),
  body('smtpHost')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('smtp_host')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('smtpPort')
    .optional()
    .isInt({ min: 1, max: 65535 }),
  body('smtp_port')
    .optional()
    .isInt({ min: 1, max: 65535 }),
  body('smtpUser')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('smtp_user')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('smtpPassword')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('smtp_password')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('emailFrom')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('smtp_from')
    .optional()
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('autoLinkEvents')
    .optional()
    .isBoolean(),
  body('auto_link_events')
    .optional()
    .isBoolean(),
  body('llmProvider')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('llm_provider')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('llmApiKey')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('llm_api_key')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('llmModel')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('llm_model')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('llmBaseUrl')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_MEDIUM }),
  body('llm_base_url')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_MEDIUM }),
  body('llmKeyFactsPrompt')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_LONG }),
  body('llm_key_facts_prompt')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_LONG }),
  body('llmFunFactsPrompt')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_LONG }),
  body('llm_fun_facts_prompt')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_LONG }),
  body('llmSuggestionModel')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
  body('llm_suggestion_model')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: MAX_SHORT }),
];

export const updateWhereMyMvpsToken = [
  body('token')
    .isString().withMessage('token is required')
    .trim()
    .isLength({ min: 20, max: MAX_MEDIUM }).withMessage(`token must be between 20 and ${MAX_MEDIUM} chars`),
];
