// User and Authentication Types
export interface User {
  id: number;
  username: string;
  created_at: string;
  updated_at: string;
}

export interface Passkey {
  id: number;
  user_id: number;
  credential_id: string;
  public_key: string;
  counter: number;
  device_name?: string;
  created_at: string;
  last_used_at?: string;
}

export interface Session {
  id: number;
  user_id: number;
  token_hash: string;
  ip_address_hash: string;
  user_agent?: string;
  created_at: string;
  last_activity: string;
  expires_at: string;
}

// JWT Token Payload
export interface JWTPayload {
  userId: number;
  username: string;
  sessionId: number;
  iat: number;
  exp: number;
}

// Contact Types
export interface Contact {
  id: number;
  user_id: number;
  firstname: string;
  lastname?: string;
  title?: string;
  company?: string;
  email?: string;
  twitter?: string;
  linkedin?: string;
  bsky?: string;
  mastodon?: string;
  microsoft_mvp_profile?: string;
  last_contact?: string; // ISO date
  contact_frequency?: number; // days
  birthday?: string; // ISO date
  photo_path?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface ContactWithRelations extends Contact {
  tags?: Tag[];
  attributes?: PersonalAttribute[];
  events?: EventWithRole[];
  notes_count?: number;
}

export interface ContactFrequencyPreset {
  label: string;
  days: number;
}

export const CONTACT_FREQUENCY_PRESETS: ContactFrequencyPreset[] = [
  { label: 'Weekly', days: 7 },
  { label: 'Bi-weekly', days: 14 },
  { label: 'Monthly', days: 30 },
  { label: 'Quarterly', days: 90 },
  { label: 'Yearly', days: 365 },
];

// Tag Types
export interface Tag {
  id: number;
  user_id: number;
  name: string;
  color?: string;
  created_at: string;
  usage_count?: number;
}

// Personal Attribute Types
export interface PersonalAttribute {
  id: number;
  user_id: number;
  name: string;
  created_at: string;
  usage_count?: number;
}

// Note/Journal Types
export interface Note {
  id: number;
  contact_id: number;
  content: string;
  note_date: string; // ISO date
  created_at: string;
  updated_at: string;
}

// Contact Summary Types (LLM-generated key facts)
export interface ContactSummary {
  id: number;
  contact_id: number;
  summary: string[]; // JSON-parsed array of key facts
  notes_count_at_summary: number;
  llm_provider?: string;
  llm_model?: string;
  created_at: string;
  updated_at: string;
}

// Event Types
export interface Event {
  id: number;
  user_id: number;
  name: string;
  event_date?: string; // ISO date
  end_date?: string; // ISO date (optional end of date range)
  description?: string;
  location?: string;
  city?: string;
  country?: string;
  created_at: string;
  updated_at: string;
}

export interface ContactEvent {
  id: number;
  contact_id: number;
  event_id: number;
  role: string; // 'speaker' | 'attendee' | 'organizer' | 'volunteer' | custom text
  created_at: string;
}

export interface EventWithRole extends Event {
  role?: string;
  contact_event_id?: number;
}

export interface EventWithContacts extends Event {
  contacts?: Array<{
    id: number;
    firstname: string;
    lastname?: string;
    photo_path?: string;
    role: string;
    contact_event_id: number;
  }>;
}

export const EVENT_ROLE_PRESETS = [
  'speaker',
  'attendee',
  'organizer',
  'volunteer',
] as const;

// Network Graph Types
export type NetworkNodeType = 'contact' | 'tag' | 'event' | 'company';

export type NetworkEdgeType = 'contact_tag' | 'contact_event' | 'contact_company';

export interface NetworkNode {
  id: string;
  type: NetworkNodeType;
  label: string;
  secondary_label?: string;
  color?: string;
  photo_path?: string;
  contact_id?: number;
  tag_id?: number;
  event_id?: number;
  company_name?: string;
}

export interface NetworkEdge {
  id: string;
  source: string;
  target: string;
  type: NetworkEdgeType;
  label?: string;
}

// Settings Types
export interface Settings {
  user_id: number;
  email_notifications_enabled: boolean;
  daily_reminder_time: string; // HH:MM format
  timezone: string;
  auto_link_events: boolean;
  smtp_host?: string;
  smtp_port?: number;
  smtp_user?: string;
  smtp_password?: string;
  smtp_from?: string;
  llm_provider?: string;
  llm_api_key?: string;
  llm_model?: string;
  llm_base_url?: string;
  llm_key_facts_prompt?: string;
  llm_fun_facts_prompt?: string;
  llm_suggestion_model?: string;
}

// Backup Types
export interface Backup {
  id: number;
  filename: string;
  size_bytes: number;
  created_at: string;
}

// Search Types
export interface SearchFilters {
  query?: string;
  tags?: number[];
  attributes?: number[];
  has_birthday?: boolean;
  needs_reconnect?: boolean;
}

// Insight Summary Types
export type InsightPeriod = '30d' | '3m' | '6m' | '12m';

export interface InsightSummary {
  id: number;
  user_id: number;
  period: InsightPeriod;
  summary: string;
  generated_at: string;
}
