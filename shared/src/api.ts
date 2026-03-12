// API Request/Response Types
import type {
  ContactWithRelations,
  Tag,
  PersonalAttribute,
  Note,
  EventWithContacts,
  Contact,
  Backup,
} from './types';

// Authentication
export interface SetupInitResponse {
  setup_complete: boolean;
  has_user: boolean;
}

export interface SetupPasswordRequest {
  username: string;
  password: string;
}

export interface SetupPasswordResponse {
  success: boolean;
  user_id: number;
  token: string;
}

export interface SetupStatusResponse {
  setup_complete: boolean;
  has_user: boolean;
}

export interface LoginPasswordRequest {
  password: string;
}

export interface LoginResponse {
  token: string;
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
}

export interface LoginPasskeyVerifyRequest {
  credential: any; // AuthenticationResponseJSON from @simplewebauthn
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
    password_disabled: boolean;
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

export interface SessionsResponse {
  sessions: SessionListItem[];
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
  company?: string;
  email?: string;
  twitter?: string;
  linkedin?: string;
  bsky?: string;
  mastodon?: string;
  last_contact?: string;
  contact_frequency?: number;
  birthday?: string;
  tag_ids?: number[];
  attribute_ids?: number[];
}

export interface UpdateContactRequest extends Partial<CreateContactRequest> {
  id: number;
}

export interface ContactResponse {
  contact: ContactWithRelations;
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

export interface TagListResponse {
  tags: Tag[];
}

// Personal Attributes
export interface CreateAttributeRequest {
  name: string;
}

export interface UpdateAttributeRequest {
  name: string;
}

export interface AttributeListResponse {
  attributes: PersonalAttribute[];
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

export interface NoteListResponse {
  notes: Note[];
}

// Events
export interface CreateEventRequest {
  name: string;
  event_date?: string;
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

export interface EventListResponse {
  events: EventWithContacts[];
}

export interface EventResponse {
  event: EventWithContacts;
}

// Recycle Bin
export interface RecycleBinItem extends Contact {
  days_until_deletion: number;
}

export interface RecycledContact extends Contact {
  deletedAt: string;
  daysUntilDeletion: number;
}

export interface RecycleBinResponse {
  contacts: RecycleBinItem[];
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
  smtp_host?: string;
  smtp_port?: number;
  smtp_user?: string;
  smtp_password?: string;
  smtp_from?: string;
  email_notifications_enabled?: boolean;
  daily_reminder_time?: string;
  timezone?: string;
}

// Backups
export interface BackupListResponse {
  backups: Backup[];
}

export interface CreateBackupResponse {
  success: boolean;
  backup: Backup;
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
