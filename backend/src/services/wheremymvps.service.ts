import { getDatabase } from '../models/database';
import { EventService } from './feature.service';
import { encryptSecret, decryptSecret } from '../utils/secret-crypto';
import config from '../config';
import logger from '../utils/logger';
import type { CreateEventRequest, EventWithContacts } from '@robodex/shared';

const TOKEN_LIFETIME_HOURS = 48;
const TOKEN_RENEWAL_WINDOW_MS = 6 * 60 * 60 * 1000;

interface PatResponse {
  exists: boolean;
  tokenId: string;
  createdAt: string;
  expiresAt: string;
  lastUsedAt?: string;
  regeneratedAt?: string;
  lifetimeHours: number;
  scopes: string[];
  defaultLifetimeHours: number;
  minLifetimeHours: number;
  maxLifetimeHours: number;
  validScopes: string[];
}

interface RegeneratePatResponse extends PatResponse {
  token: string;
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

interface WhereMyMvpsConferenceResponse {
  '@odata.count'?: number;
  value: WhereMyMvpsConference[];
}

interface StoredTokenRow {
  wmm_token_encrypted?: string | null;
  wmm_token_token_id?: string | null;
  wmm_token_expires_at?: string | null;
  wmm_token_regenerated_at?: string | null;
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

export interface WhereMyMvpsImportResult {
  imported: number;
  skipped: number;
  total: number;
  events: EventWithContacts[];
}

export interface WhereMyMvpsImportPreview {
  importable: WhereMyMvpsConference[];
  skipped: number;
  total: number;
}

interface TokenSession {
  token: string;
  source: 'demo_env' | 'stored';
}

interface ActiveTokenResult {
  token: string;
  details?: PatResponse;
  source: 'demo_env' | 'stored';
  supportsPatEndpoints: boolean;
}

let demoTokenCache: { token: string; details?: PatResponse } | null = null;

export class WhereMyMvpsError extends Error {
  status: number;
  code: string;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = 'WhereMyMvpsError';
    this.code = code;
    this.status = status;
  }
}

function normalizeEventName(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

function isPatFormat(token: string): boolean {
  return /^ctpat_[A-Za-z0-9-]+_[A-Za-z0-9]+_[A-Za-z0-9]+$/.test(token);
}

function mapConferenceToEvent(conference: WhereMyMvpsConference): CreateEventRequest {
  return {
    name: conference.name,
    event_date: conference.startDate || undefined,
    end_date: conference.endDate || undefined,
    description: conference.description || undefined,
    city: conference.location || undefined,
    country: conference.country || undefined,
  };
}

function buildApiUrl(pathname: string): string {
  return new URL(pathname, `${config.whereMyMvpsBaseUrl.replace(/\/$/, '')}/`).toString();
}

export class WhereMyMvpsService {
  private static describeToken(token: string): string {
    return `length=${token.length}, format=${isPatFormat(token) ? 'pat' : 'unknown'}`;
  }

  private static getStoredRow(userId: number): StoredTokenRow {
    const db = getDatabase();
    const row = db
      .prepare(
        `SELECT wmm_token_encrypted, wmm_token_token_id, wmm_token_expires_at, wmm_token_regenerated_at
         FROM settings
         WHERE user_id = ?`
      )
      .get(userId) as StoredTokenRow | undefined;

    return row || {};
  }

  private static saveStoredToken(userId: number, token: string, details?: PatResponse): void {
    const db = getDatabase();
    db.prepare(
      `UPDATE settings
       SET wmm_token_encrypted = ?,
           wmm_token_token_id = ?,
           wmm_token_expires_at = ?,
           wmm_token_regenerated_at = ?
       WHERE user_id = ?`
    ).run(
      encryptSecret(token),
      details?.tokenId || null,
      details?.expiresAt || null,
      details?.regeneratedAt || null,
      userId,
    );
  }

  private static clearStoredToken(userId: number): void {
    const db = getDatabase();
    db.prepare(
      `UPDATE settings
       SET wmm_token_encrypted = NULL,
           wmm_token_token_id = NULL,
           wmm_token_expires_at = NULL,
           wmm_token_regenerated_at = NULL
       WHERE user_id = ?`
    ).run(userId);
  }

  private static getConfiguredToken(userId: number): TokenSession {
    if (config.demoMode) {
      const token = demoTokenCache?.token || config.whereMyMvpsDemoToken;
      logger.info(
        `WhereMyMVPs demo token lookup: present=${Boolean(token)}, cached=${Boolean(demoTokenCache?.token)}`,
      );
      if (!token) {
        throw new WhereMyMvpsError(
          'Demo token is not configured on the server.',
          'WHEREMYMVPS_DEMO_TOKEN_MISSING',
          409,
        );
      }

      logger.info(`WhereMyMVPs using demo env token (${this.describeToken(token)})`);
      return { token, source: 'demo_env' };
    }

    const row = this.getStoredRow(userId);
    if (!row.wmm_token_encrypted) {
      throw new WhereMyMvpsError(
        'WhereMyMVPs token is not configured.',
        'WHEREMYMVPS_TOKEN_REQUIRED',
        409,
      );
    }

    try {
      return {
        token: decryptSecret(row.wmm_token_encrypted),
        source: 'stored',
      };
    } catch (error) {
      logger.error('Failed to decrypt WhereMyMVPs token:', error);
      throw new WhereMyMvpsError(
        'Stored WhereMyMVPs token could not be decrypted.',
        'WHEREMYMVPS_CONFIG_ERROR',
        500,
      );
    }
  }

  private static getHeaders(token: string): Record<string, string> {
    return {
      authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  private static async fetchPat(token: string): Promise<PatResponse> {
    logger.info(
      `WhereMyMVPs PAT check starting against ${buildApiUrl('pat')} (${this.describeToken(token)})`,
    );
    const response = await fetch(buildApiUrl('pat'), {
      method: 'GET',
      headers: this.getHeaders(token),
    });

    if (response.status === 401 || response.status === 403) {
      logger.warn(`WhereMyMVPs PAT check rejected token with status ${response.status}`);
      throw new WhereMyMvpsError(
        'WhereMyMVPs token is invalid or expired.',
        'WHEREMYMVPS_TOKEN_INVALID',
        409,
      );
    }

    if (!response.ok) {
      const text = await response.text();
      logger.error(`WhereMyMVPs PAT check failed (${response.status}): ${text}`);
      throw new WhereMyMvpsError(
        'Failed to validate WhereMyMVPs token.',
        'WHEREMYMVPS_UPSTREAM_ERROR',
        502,
      );
    }

    const data = await response.json() as PatResponse;
    logger.info(
      `WhereMyMVPs PAT check succeeded: tokenId=${data.tokenId}, expiresAt=${data.expiresAt}, lifetimeHours=${data.lifetimeHours}`,
    );
    if (!data.exists) {
      throw new WhereMyMvpsError(
        'WhereMyMVPs token is invalid or expired.',
        'WHEREMYMVPS_TOKEN_INVALID',
        409,
      );
    }

    return data;
  }

  private static async probeConferenceAccess(token: string): Promise<void> {
    const url = new URL(buildApiUrl('conferences'));
    url.searchParams.set('$count', 'true');
    url.searchParams.set('$top', '1');

    logger.info(`WhereMyMVPs conference probe starting against ${url.toString()}`);

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: this.getHeaders(token),
    });

    if (response.status === 401 || response.status === 403) {
      logger.warn(`WhereMyMVPs conference probe rejected token with status ${response.status}`);
      throw new WhereMyMvpsError(
        'WhereMyMVPs token is invalid or expired.',
        'WHEREMYMVPS_TOKEN_INVALID',
        409,
      );
    }

    if (!response.ok) {
      const text = await response.text();
      logger.error(`WhereMyMVPs conference probe failed (${response.status}): ${text}`);
      throw new WhereMyMvpsError(
        'Failed to validate WhereMyMVPs token.',
        'WHEREMYMVPS_UPSTREAM_ERROR',
        502,
      );
    }

    logger.info('WhereMyMVPs conference probe succeeded');
  }

  private static async regeneratePat(token: string): Promise<RegeneratePatResponse> {
    logger.info(`WhereMyMVPs PAT regeneration starting with lifetimeHours=${TOKEN_LIFETIME_HOURS}`);
    const response = await fetch(buildApiUrl('pat/regenerate'), {
      method: 'POST',
      headers: this.getHeaders(token),
      body: JSON.stringify({ lifetimeHours: TOKEN_LIFETIME_HOURS }),
    });

    if (response.status === 401 || response.status === 403) {
      throw new WhereMyMvpsError(
        'WhereMyMVPs token is invalid or expired.',
        'WHEREMYMVPS_TOKEN_INVALID',
        409,
      );
    }

    if (!response.ok) {
      const text = await response.text();
      logger.error(`WhereMyMVPs PAT regeneration failed (${response.status}): ${text}`);
      throw new WhereMyMvpsError(
        'Failed to regenerate WhereMyMVPs token.',
        'WHEREMYMVPS_UPSTREAM_ERROR',
        502,
      );
    }

    const regenerated = await response.json() as RegeneratePatResponse;
    logger.info(
      `WhereMyMVPs PAT regenerated: tokenId=${regenerated.tokenId}, expiresAt=${regenerated.expiresAt}, lifetimeHours=${regenerated.lifetimeHours}`,
    );
    return regenerated;
  }

  private static shouldRegenerate(details: PatResponse): boolean {
    const expiresAt = Date.parse(details.expiresAt);
    if (Number.isNaN(expiresAt)) {
      return true;
    }

    return details.lifetimeHours !== TOKEN_LIFETIME_HOURS || (expiresAt - Date.now()) <= TOKEN_RENEWAL_WINDOW_MS;
  }

  private static persistToken(userId: number, token: string, details: PatResponse | undefined, source: 'demo_env' | 'stored'): void {
    if (source === 'demo_env') {
      demoTokenCache = { token, details };
      return;
    }

    this.saveStoredToken(userId, token, details);
  }

  private static mapStatus(
    source: 'demo_env' | 'stored',
    details: PatResponse | undefined,
    supportsPatEndpoints: boolean,
  ): WhereMyMvpsTokenStatus {
    return {
      configured: true,
      valid: true,
      needs_token: false,
      source,
      can_manage_in_ui: !config.demoMode,
      token_id: details?.tokenId,
      expires_at: details?.expiresAt,
      regenerated_at: details?.regeneratedAt,
      lifetime_hours: details?.lifetimeHours,
      scopes: details?.scopes,
      message: supportsPatEndpoints
        ? undefined
        : 'Token validated via conference access. PAT metadata and automatic regeneration are unavailable from the upstream API.',
    };
  }

  private static async validateToken(token: string): Promise<{ details?: PatResponse; supportsPatEndpoints: boolean }> {
    try {
      const details = await this.fetchPat(token);
      return { details, supportsPatEndpoints: true };
    } catch (error) {
      if (!(error instanceof WhereMyMvpsError)) {
        throw error;
      }

      if (error.code !== 'WHEREMYMVPS_TOKEN_INVALID' && error.code !== 'WHEREMYMVPS_UPSTREAM_ERROR') {
        throw error;
      }

      logger.warn(
        `WhereMyMVPs PAT endpoint unavailable for validation (${error.code}); trying conference probe fallback`,
      );
      await this.probeConferenceAccess(token);
      return { details: undefined, supportsPatEndpoints: false };
    }
  }

  static async ensureActiveToken(userId: number): Promise<ActiveTokenResult> {
    const session = this.getConfiguredToken(userId);
    let validation: { details?: PatResponse; supportsPatEndpoints: boolean };
    try {
      validation = await this.validateToken(session.token);
    } catch (error) {
      if (error instanceof WhereMyMvpsError && error.code === 'WHEREMYMVPS_TOKEN_INVALID' && session.source === 'demo_env') {
        throw new WhereMyMvpsError(
          'The demo token is invalid or expired and must be updated server-side.',
          'WHEREMYMVPS_DEMO_TOKEN_INVALID',
          409,
        );
      }
      throw error;
    }

    if (!validation.supportsPatEndpoints || !validation.details) {
      this.persistToken(userId, session.token, undefined, session.source);
      return {
        token: session.token,
        details: undefined,
        source: session.source,
        supportsPatEndpoints: false,
      };
    }

    const details = validation.details;

    if (!this.shouldRegenerate(details)) {
      this.persistToken(userId, session.token, details, session.source);
      return {
        token: session.token,
        details,
        source: session.source,
        supportsPatEndpoints: true,
      };
    }

    const regenerated = await this.regeneratePat(session.token);
    const nextDetails: PatResponse = {
      exists: regenerated.exists,
      tokenId: regenerated.tokenId,
      createdAt: regenerated.createdAt,
      expiresAt: regenerated.expiresAt,
      lastUsedAt: regenerated.lastUsedAt,
      regeneratedAt: regenerated.regeneratedAt,
      lifetimeHours: regenerated.lifetimeHours,
      scopes: regenerated.scopes,
      defaultLifetimeHours: regenerated.defaultLifetimeHours,
      minLifetimeHours: regenerated.minLifetimeHours,
      maxLifetimeHours: regenerated.maxLifetimeHours,
      validScopes: regenerated.validScopes,
    };

    this.persistToken(userId, regenerated.token, nextDetails, session.source);

    return {
      token: regenerated.token,
      details: nextDetails,
      source: session.source,
      supportsPatEndpoints: true,
    };
  }

  static async getStatus(userId: number): Promise<WhereMyMvpsTokenStatus> {
    if (config.demoMode && !config.whereMyMvpsDemoToken && !demoTokenCache?.token) {
      return {
        configured: false,
        valid: false,
        needs_token: false,
        source: 'demo_env',
        can_manage_in_ui: false,
        message: 'Demo token is not configured on the server.',
      };
    }

    if (!config.demoMode && !this.getStoredRow(userId).wmm_token_encrypted) {
      return {
        configured: false,
        valid: false,
        needs_token: true,
        source: 'stored',
        can_manage_in_ui: true,
        message: 'Enter a WhereMyMVPs token to enable import and enrichment.',
      };
    }

    try {
      const active = await this.ensureActiveToken(userId);
      return this.mapStatus(active.source, active.details, active.supportsPatEndpoints);
    } catch (error) {
      if (error instanceof WhereMyMvpsError) {
        if (error.code === 'WHEREMYMVPS_TOKEN_INVALID') {
          if (!config.demoMode) {
            this.clearStoredToken(userId);
          }

          return {
            configured: true,
            valid: false,
            needs_token: !config.demoMode,
            source: config.demoMode ? 'demo_env' : 'stored',
            can_manage_in_ui: !config.demoMode,
            message: config.demoMode
              ? 'The demo token is invalid or expired and must be updated server-side.'
              : 'The stored token is invalid or expired. Enter a new token to continue.',
          };
        }

        if (error.code === 'WHEREMYMVPS_DEMO_TOKEN_INVALID') {
          return {
            configured: true,
            valid: false,
            needs_token: false,
            source: 'demo_env',
            can_manage_in_ui: false,
            message: error.message,
          };
        }

        if (error.code === 'WHEREMYMVPS_DEMO_TOKEN_MISSING') {
          return {
            configured: false,
            valid: false,
            needs_token: false,
            source: 'demo_env',
            can_manage_in_ui: false,
            message: error.message,
          };
        }
      }

      throw error;
    }
  }

  static async storeToken(userId: number, rawToken: string): Promise<WhereMyMvpsTokenStatus> {
    if (config.demoMode) {
      throw new WhereMyMvpsError(
        'Demo mode token is managed by the server environment.',
        'WHEREMYMVPS_DEMO_TOKEN_READ_ONLY',
        400,
      );
    }

    const token = rawToken.trim();
    if (!isPatFormat(token)) {
      throw new WhereMyMvpsError(
        'Token format is invalid.',
        'WHEREMYMVPS_TOKEN_FORMAT_INVALID',
        400,
      );
    }

    const validation = await this.validateToken(token);
    if (!validation.supportsPatEndpoints || !validation.details) {
      this.saveStoredToken(userId, token, undefined);
      return this.mapStatus('stored', undefined, false);
    }

    const details = validation.details;
    const active = this.shouldRegenerate(details)
      ? await this.regeneratePat(token)
      : { ...details, token };

    const finalDetails: PatResponse = {
      exists: active.exists,
      tokenId: active.tokenId,
      createdAt: active.createdAt,
      expiresAt: active.expiresAt,
      lastUsedAt: active.lastUsedAt,
      regeneratedAt: active.regeneratedAt,
      lifetimeHours: active.lifetimeHours,
      scopes: active.scopes,
      defaultLifetimeHours: active.defaultLifetimeHours,
      minLifetimeHours: active.minLifetimeHours,
      maxLifetimeHours: active.maxLifetimeHours,
      validScopes: active.validScopes,
    };

    this.saveStoredToken(userId, active.token, finalDetails);

    return this.mapStatus('stored', finalDetails, true);
  }

  static async searchConferences(userId: number, query: string): Promise<WhereMyMvpsConference[]> {
    const normalized = query.trim();
    if (normalized.length < 3) {
      return [];
    }

    const { token } = await this.ensureActiveToken(userId);
    const url = new URL(buildApiUrl('conferences'));
    url.searchParams.set('$search', normalized);
    url.searchParams.set('$orderby', 'startDate asc');
    url.searchParams.set('$count', 'true');

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: this.getHeaders(token),
    });

    if (response.status === 401 || response.status === 403) {
      throw new WhereMyMvpsError(
        'WhereMyMVPs token is invalid or expired.',
        'WHEREMYMVPS_TOKEN_INVALID',
        409,
      );
    }

    if (!response.ok) {
      const text = await response.text();
      logger.error(`WhereMyMVPs conference search failed (${response.status}): ${text}`);
      throw new WhereMyMvpsError(
        'Failed to search conferences from WhereMyMVPs.',
        'WHEREMYMVPS_UPSTREAM_ERROR',
        502,
      );
    }

    const data = await response.json() as WhereMyMvpsConferenceResponse;
    return data.value || [];
  }

  private static async fetchAllConferences(userId: number): Promise<WhereMyMvpsConference[]> {
    const { token } = await this.ensureActiveToken(userId);
    const response = await fetch(buildApiUrl('conferences'), {
      method: 'GET',
      headers: this.getHeaders(token),
    });

    if (response.status === 401 || response.status === 403) {
      throw new WhereMyMvpsError(
        'WhereMyMVPs token is invalid or expired.',
        'WHEREMYMVPS_TOKEN_INVALID',
        409,
      );
    }

    if (!response.ok) {
      const text = await response.text();
      logger.error(`WhereMyMVPs conference import failed (${response.status}): ${text}`);
      throw new WhereMyMvpsError(
        'Failed to import conferences from WhereMyMVPs.',
        'WHEREMYMVPS_UPSTREAM_ERROR',
        502,
      );
    }

    const data = await response.json() as WhereMyMvpsConferenceResponse;
    return data.value || [];
  }

  private static getImportableConferences(
    userId: number,
    conferences: WhereMyMvpsConference[],
  ): WhereMyMvpsImportPreview {
    const db = getDatabase();
    const existingRows = db
      .prepare('SELECT name, event_date FROM events WHERE user_id = ?')
      .all(userId) as Array<{ name: string; event_date?: string | null }>;

    const existingKeys = new Set(
      existingRows.map((row) => `${normalizeEventName(row.name)}::${row.event_date || ''}`),
    );
    const importable: WhereMyMvpsConference[] = [];
    let skipped = 0;

    for (const conference of conferences) {
      const mapped = mapConferenceToEvent(conference);
      const eventKey = `${normalizeEventName(mapped.name)}::${mapped.event_date || ''}`;
      if (existingKeys.has(eventKey)) {
        skipped += 1;
        continue;
      }

      importable.push(conference);
      existingKeys.add(eventKey);
    }

    return {
      importable,
      skipped,
      total: conferences.length,
    };
  }

  static async previewImportConferences(userId: number): Promise<WhereMyMvpsImportPreview> {
    const conferences = await this.fetchAllConferences(userId);
    return this.getImportableConferences(userId, conferences);
  }

  static async importAllConferences(userId: number, selectedConferenceIds?: string[]): Promise<WhereMyMvpsImportResult> {
    const conferences = await this.fetchAllConferences(userId);
    const selectedIds = selectedConferenceIds && selectedConferenceIds.length > 0
      ? new Set(selectedConferenceIds)
      : null;
    const requestedConferences = selectedIds
      ? conferences.filter((conference) => selectedIds.has(conference.id))
      : conferences;
    const preview = this.getImportableConferences(userId, requestedConferences);
    const createdEvents: EventWithContacts[] = [];

    for (const conference of preview.importable) {
      const mapped = mapConferenceToEvent(conference);

      const eventId = EventService.createEvent(userId, mapped);
      const event = EventService.getEvent(userId, eventId) as EventWithContacts | null;
      if (event) {
        createdEvents.push(event);
      }
    }

    return {
      imported: createdEvents.length,
      skipped: preview.skipped,
      total: requestedConferences.length,
      events: createdEvents,
    };
  }
}
