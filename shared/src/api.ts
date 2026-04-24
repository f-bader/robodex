// API Request/Response Types
import type {
  ContactWithRelations,
  EventWithContacts,
  Contact,
  NetworkEdge,
  NetworkNode,
  NetworkNodeType,
} from './types';

// Authentication
export interface SetupInitResponse {
  setup_complete: boolean;
  has_user: boolean;
}

export interface SetupRecoveryPhraseResponse {
  success: boolean;
  user_id: number;
  recovery_phrase: string;
}

export interface RecoveryVerifyRequest {
  recovery_phrase: string;
}

export interface RecoveryVerifyResponse {
  success: boolean;
  user_id: number;
}

export interface RegenerateRecoveryPhraseResponse {
  success: boolean;
  recovery_phrase: string;
}

export interface SetupStatusResponse {
  setup_complete: boolean;
  has_user: boolean;
}

export interface LoginResponse {
  success: boolean;
  user?: {
    id: number;
    username: string;
  };
}

export interface PasskeyOptionsResponse {
  options: any; // PublicKeyCredentialCreationOptions from @simplewebauthn
}

export interface PasskeyVerifyRequest {
  credential: any; // RegistrationResponseJSON from @simplewebauthn
  device_name?: string;
}

export interface PasskeyVerifyResponse {
  success: boolean;
  passkey_id?: number;
}

export interface SetupEmailRequest {
  smtp_host?: string;
  smtp_port?: number;
  smtp_user?: string;
  smtp_password?: string;
  smtp_from?: string;
  email_notifications_enabled?: boolean;
}

export interface LoginPasskeyOptionsResponse {
  options: any; // PublicKeyCredentialRequestOptions from @simplewebauthn
  challenge_id: string;
}

export interface LoginPasskeyVerifyRequest {
  credential: any; // AuthenticationResponseJSON from @simplewebauthn
  challenge_id: string;
}

export interface LoginPasskeyVerifyResponse {
  success: boolean;
  token: string;
  user: {
    id: number;
    username: string;
  };
}

export interface AuthMeResponse {
  user: {
    id: number;
    username: string;
  };
}

// Sessions
export interface SessionListItem {
  id: number;
  device_info: string;
  last_activity: string;
  created_at: string;
  current: boolean;
}

export interface RevokeSessionResponse {
  success: boolean;
}

export interface RevokeOtherSessionsResponse {
  success: boolean;
  revoked_count: number;
}

// Contacts
export interface CreateContactRequest {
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
  last_contact?: string;
  contact_frequency?: number | null;
  birthday?: string;
  tag_ids?: number[];
  attribute_ids?: number[];
}

export interface UpdateContactRequest extends Partial<CreateContactRequest> {
  id: number;
}

export interface ContactResponse {
  contact: ContactWithRelations;
  auto_linked_events?: string[];
}

export interface ContactListResponse {
  contacts: ContactWithRelations[];
  total: number;
}

export interface SearchContactsResponse {
  results: ContactWithRelations[];
  total: number;
}

// Tags
export interface CreateTagRequest {
  name: string;
  color?: string;
}

export interface UpdateTagRequest {
  name?: string;
  color?: string;
}

// Personal Attributes
export interface CreateAttributeRequest {
  name: string;
}

export interface UpdateAttributeRequest {
  name: string;
}

// Notes
export interface CreateNoteRequest {
  content: string;
  note_date?: string; // defaults to today
}

export interface UpdateNoteRequest {
  content?: string;
  note_date?: string;
}

// Events
export interface CreateEventRequest {
  name: string;
  event_date?: string;
  end_date?: string;
  description?: string;
  location?: string;
  city?: string;
  country?: string;
}

export interface UpdateEventRequest extends Partial<CreateEventRequest> {}

export interface LinkContactToEventRequest {
  contact_id: number;
  role: string;
}

export interface UpdateContactEventRoleRequest {
  role: string;
}

export interface EventResponse {
  event: EventWithContacts;
}

// Recycle Bin
export interface RecycleBinItem extends Contact {
  days_until_deletion: number;
}

// Dashboard
export interface DashboardResponse {
  reconnectReminders: ContactWithRelations[];
  upcomingBirthdays: ContactWithRelations[];
  recentContacts: ContactWithRelations[];
  statistics: {
    totalContacts: number;
    totalTags: number;
    totalEvents: number;
    totalNotes: number;
    contactsAddedThisMonth: number;
    deletedContacts: number;
  };
}

// Settings
export interface UpdateSettingsRequest {
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPassword?: string;
  emailFrom?: string;
  emailEnabled?: boolean;
  dailyReminderTime?: string;
  timezone?: string;
  autoLinkEvents?: boolean;
  llmProvider?: string;
  llmApiKey?: string;
  llmModel?: string;
  llmBaseUrl?: string;
  llmKeyFactsPrompt?: string;
  llmFunFactsPrompt?: string;
  llmSuggestionModel?: string;
}

export interface UpdateWhereMyMvpsTokenRequest {
  token: string;
}

export interface WhereMyMvpsTokenStatus {
  configured: boolean;
  valid: boolean;
  needs_token: boolean;
  source: 'demo_env' | 'stored';
  can_manage_in_ui: boolean;
  token_id?: string;
  expires_at?: string;
  regenerated_at?: string;
  lifetime_hours?: number;
  scopes?: string[];
  message?: string;
}

export interface WhereMyMvpsConference {
  id: string;
  name: string;
  location?: string;
  country?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
}

export interface SearchWhereMyMvpsConferencesResponse {
  conferences: WhereMyMvpsConference[];
}

export interface WhereMyMvpsImportPreviewResponse {
  importable: WhereMyMvpsConference[];
  skipped: number;
  total: number;
}

export interface ImportWhereMyMvpsRequest {
  conferenceIds?: string[];
}

export interface ImportWhereMyMvpsResponse {
  imported: number;
  skipped: number;
  total: number;
  events: EventWithContacts[];
}

// Contact Summaries
export interface ContactSummaryResponse {
  summary: string[] | null;
  stale: boolean;
  notes_count_at_summary: number;
  current_notes_count: number;
  llm_provider?: string;
  llm_model?: string;
  updated_at?: string;
}

export interface GenerateSummaryResponse {
  summary: string[];
  notes_count_at_summary: number;
  llm_provider: string;
  llm_model: string;
  updated_at: string;
}

// Fun Facts (AI-generated insights)
export interface FunFactsResponse {
  facts: string[];
  llm_provider: string;
  llm_model: string;
  generated_at: string;
}

// Event AI Enrichment
export interface EnrichEventItem {
  name: string;
}

export interface EnrichEventsRequest {
  events: EnrichEventItem[];
}

export interface EnrichedEventResult {
  name: string;
  event_date?: string;
  end_date?: string;
  description?: string;
  location?: string;
  city?: string;
  country?: string;
  suggested_contacts?: Array<{
    name: string;
    role: string;
  }>;
}

export interface EnrichEventsResponse {
  events: EnrichedEventResult[];
  llm_provider: string;
  llm_model: string;
}

// Bulk Event Creation
export interface BulkCreateEventsRequest {
  events: CreateEventRequest[];
}

export interface BulkCreateEventsResponse {
  events: EventWithContacts[];
  errors?: Array<{ index: number; error: string }>;
}

// Event Contact Suggestions
export interface SuggestedContact {
  name: string;
  role: string;
  matched_contact_id?: number;
  matched_contact_name?: string;
  confidence: number;
}

export interface SuggestContactsResponse {
  suggestions: SuggestedContact[];
  llm_provider: string;
  llm_model: string;
}

// Network Graph
export interface GetNetworkGraphParams {
  q?: string;
  limit?: number;
  types?: NetworkNodeType[];
}

export interface NetworkGraphResponse {
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  query: string;
  total_contacts: number;
  included_types: NetworkNodeType[];
}

// Import
export interface ImportContactItem {
  firstname: string;
  lastname?: string;
  title?: string;
  company?: string;
  email?: string;
  birthday?: string;
  tag_names?: string[];
  photo_url?: string;
}

export interface ImportContactsRequest {
  contacts: ImportContactItem[];
}

export interface ImportContactsResponse {
  imported: number;
  failed: number;
  photos_queued: number;
  tags_created: string[];
  errors?: string[];
}

// Error Response
export interface ErrorResponse {
  error: string;
  code?: string;
  reason?: string;
  details?: any;
}

// Generic Success Response
export interface SuccessResponse {
  success: boolean;
  message?: string;
}

// Insight Summaries (AI-generated network summaries)
export interface InsightSummariesResponse {
  summaries: import('./types').InsightSummary[];
}

export interface InsightSummaryResponse {
  summary: import('./types').InsightSummary;
}
