import { getDatabase } from '../models/database';
import config from '../config';
import { LLMService } from './llm.service';
import type { LLMConfig } from './llm.service';
import { EventService } from './feature.service';
import logger from '../utils/logger';
import { decryptOptionalSecret } from '../utils/secret-crypto';
import type {
  EnrichedEventResult,
  SuggestedContact,
  EventWithContacts,
} from '@robodex/shared';

interface SettingsRow {
  llm_provider: string | null;
  llm_api_key: string | null;
  llm_model: string | null;
  llm_base_url: string | null;
  llm_suggestion_model: string | null;
}

interface ContactRow {
  id: number;
  firstname: string;
  lastname: string | null;
}

/**
 * Get LLM config from user settings. Throws if not configured.
 * When useSuggestionModel is true, uses llm_suggestion_model if set,
 * otherwise falls back to the default model.
 */
function getLLMConfig(userId: number, useSuggestionModel = false): { config: LLMConfig; provider: string; model: string } {
  const db = getDatabase();
  const settings = db.prepare(
    'SELECT llm_provider, llm_api_key, llm_model, llm_base_url, llm_suggestion_model FROM settings WHERE user_id = ?'
  ).get(userId) as SettingsRow | undefined;

  if (!settings?.llm_provider) {
    throw new Error('LLM provider not configured. Please configure AI settings first.');
  }

  const defaultModel = settings.llm_model || LLMService.getDefaultModel(settings.llm_provider);
  const selectedModel = useSuggestionModel && settings.llm_suggestion_model
    ? settings.llm_suggestion_model
    : defaultModel;

  const llmConfig: LLMConfig = {
    provider: settings.llm_provider,
    apiKey: config.demoMode ? 'demo-key-not-used' : decryptOptionalSecret(settings.llm_api_key) || '',
    model: selectedModel,
    baseUrl: settings.llm_base_url || undefined,
  };

  if (!LLMService.validateConfig(llmConfig)) {
    throw new Error('LLM configuration is incomplete. Please check AI settings.');
  }

  const model = llmConfig.model || LLMService.getDefaultModel(llmConfig.provider);

  return { config: llmConfig, provider: llmConfig.provider, model };
}

/**
 * Parse a JSON object or array from LLM response text.
 * Handles markdown code blocks and extracts the first JSON structure.
 */
function parseJSONResponse<T>(content: string): T {
  let jsonStr = content.trim();

  // Strip markdown code fences
  const fenceMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    jsonStr = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(jsonStr);
  } catch {
    // Fall through to first-structure extraction when the model wraps JSON in extra text.
  }

  // Try to find a JSON array or object
  const arrayMatch = jsonStr.match(/\[[\s\S]*?\]/);
  const objectMatch = jsonStr.match(/\{[\s\S]*?\}/);

  if (arrayMatch) {
    jsonStr = arrayMatch[0];
  } else if (objectMatch) {
    jsonStr = objectMatch[0];
  }

  return JSON.parse(jsonStr);
}

/**
 * Normalize a name for fuzzy comparison: lowercase, trim, remove accents.
 */
function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Fuzzy match a suggested name against the user's contacts.
 * Returns the best match with a confidence score.
 */
function fuzzyMatchContact(
  suggestedName: string,
  contacts: ContactRow[],
): { contact: ContactRow; confidence: number } | null {
  const normalizedSuggestion = normalizeName(suggestedName);
  const parts = normalizedSuggestion.split(/\s+/);

  let bestMatch: ContactRow | null = null;
  let bestScore = 0;

  for (const contact of contacts) {
    const fullName = normalizeName(
      [contact.firstname, contact.lastname].filter(Boolean).join(' ')
    );
    const firstName = normalizeName(contact.firstname);
    const lastName = normalizeName(contact.lastname || '');

    // Exact full name match
    if (fullName === normalizedSuggestion) {
      return { contact, confidence: 1.0 };
    }

    // Check if all suggested name parts appear in the contact name
    const allPartsMatch = parts.every(p => fullName.includes(p));
    if (allPartsMatch && parts.length >= 2) {
      const score = 0.9;
      if (score > bestScore) {
        bestScore = score;
        bestMatch = contact;
      }
      continue;
    }

    // Last name + first initial match
    if (parts.length >= 2) {
      const suggestedLast = parts[parts.length - 1];
      const suggestedFirstInitial = parts[0][0];
      if (lastName === suggestedLast && firstName[0] === suggestedFirstInitial) {
        const score = 0.7;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = contact;
        }
        continue;
      }
    }

    // Partial last name match
    if (parts.some(p => p === lastName && lastName.length > 2)) {
      const score = 0.5;
      if (score > bestScore) {
        bestScore = score;
        bestMatch = contact;
      }
    }
  }

  if (bestMatch && bestScore >= 0.5) {
    return { contact: bestMatch, confidence: bestScore };
  }
  return null;
}

export class EventAIService {
  /**
   * Enrich one or more events using LLM. The LLM is asked to fill in dates,
   * location, description, and suggest notable speakers/organizers.
   */
  static async enrichEvents(
    userId: number,
    eventNames: string[],
  ): Promise<{
    events: EnrichedEventResult[];
    llm_provider: string;
    llm_model: string;
  }> {
    const { config, provider, model } = getLLMConfig(userId, true);

    const isSingle = eventNames.length === 1;

    logger.info(`[EventAI] enrichEvents: enriching ${eventNames.length} event(s) with provider=${provider}, model=${model}`);

    const systemPrompt = `You are a personal CRM assistant that helps enrich event information. Given event name(s), provide structured details about each event.

For each event, return a JSON object with these fields:
- name: the event name (cleaned up if needed)
- event_date: start date in YYYY-MM-DD format (only if you know the actual date for this specific event edition; if the year is ambiguous, assume the next upcoming occurrence)
- end_date: end date in YYYY-MM-DD format (only if the event spans multiple days AND you know the actual dates)
- description: a brief 1-2 sentence description of what the event is about
- location: the venue name (only if you are certain of the specific venue)
- city: the city where this event takes place (only if you are certain)
- country: the country (full name, only if you are certain)
- suggested_contacts: an array of people who are CONFIRMED speakers, organizers, or hosts of THIS SPECIFIC event edition. Each entry has "name" (full name) and "role" ("speaker" or "organizer")

CRITICAL RULES for suggested_contacts:
- ONLY include people you are CERTAIN were announced as speakers or organizers for THIS SPECIFIC event
- Do NOT list people who are merely prominent in the field or industry
- Do NOT guess or speculate -- if you are unsure whether someone was at this event, do NOT include them
- It is PERFECTLY FINE to return an empty array: "suggested_contacts": []
- An empty array is ALWAYS better than listing people who might not have been involved
- For lesser-known or regional events, you almost certainly should return an empty array

General rules:
- Return ONLY a JSON array of objects, one per event
- Omit any field you are not confident about rather than guessing
- Dates should be in YYYY-MM-DD format
- Do NOT include any text outside the JSON array
- The response must be valid JSON`;

    const eventList = eventNames.map((name, i) => `${i + 1}. ${name}`).join('\n');

    const userPrompt = isSingle
      ? `Enrich this event:\n\n${eventNames[0]}\n\nReturn a JSON array with one object.`
      : `Enrich these ${eventNames.length} events:\n\n${eventList}\n\nReturn a JSON array with one object per event, in the same order.`;

    const response = await LLMService.chatCompletion(config, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { webSearch: true });

    logger.info(`[EventAI] enrichEvents: received LLM response (${response.content.length} chars)`);

    let enrichedEvents: EnrichedEventResult[];
    try {
      const parsed = parseJSONResponse<EnrichedEventResult[]>(response.content);

      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Invalid response format: expected a JSON array');
      }

      // Ensure each result has at least a name and sanitize the data
      enrichedEvents = parsed.map((item, i) => ({
        name: String(item.name || eventNames[i] || '').trim(),
        event_date: item.event_date || undefined,
        end_date: item.end_date || undefined,
        description: item.description || undefined,
        location: item.location || undefined,
        city: item.city || undefined,
        country: item.country || undefined,
        suggested_contacts: Array.isArray(item.suggested_contacts)
          ? item.suggested_contacts.map(sc => ({
              name: String(sc.name || '').trim(),
              role: String(sc.role || 'speaker').trim(),
            })).filter(sc => sc.name.length > 0)
          : undefined,
      }));
    } catch (parseError) {
      logger.error('Failed to parse event enrichment response:', response.content);
      throw new Error('Failed to parse AI response. Please try again.');
    }

    return { events: enrichedEvents, llm_provider: provider, llm_model: model };
  }

  /**
   * Bulk create multiple events in a transaction.
   */
  static bulkCreateEvents(
    userId: number,
    events: Array<{
      name: string;
      event_date?: string;
      end_date?: string;
      description?: string;
      location?: string;
      city?: string;
      country?: string;
    }>,
  ): { events: any[]; errors: Array<{ index: number; error: string }> } {
    const db = getDatabase();
    const created: any[] = [];
    const errors: Array<{ index: number; error: string }> = [];

    const transaction = db.transaction(() => {
      for (let i = 0; i < events.length; i++) {
        try {
          const eventId = EventService.createEvent(userId, events[i]);
          const event = EventService.getEvent(userId, Number(eventId));
          if (event) {
            created.push(event);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Unknown error';
          errors.push({ index: i, error: message });
        }
      }
    });

    transaction();

    return { events: created, errors };
  }

  /**
   * Suggest speakers and organizers for an existing event using LLM,
   * then fuzzy-match against the user's contacts.
   */
  static async suggestContacts(
    userId: number,
    eventId: number,
  ): Promise<{
    suggestions: SuggestedContact[];
    llm_provider: string;
    llm_model: string;
  }> {
    const event = EventService.getEvent(userId, eventId) as EventWithContacts | null;
    if (!event) {
      throw new Error('Event not found');
    }

    const { config, provider, model } = getLLMConfig(userId, true);

    logger.info(`[EventAI] suggestContacts: suggesting contacts for event "${event.name}" (id=${eventId}) with provider=${provider}, model=${model}`);

    const systemPrompt = `You are a personal CRM assistant. Given an event, identify people who are CONFIRMED to have been speakers, organizers, or key participants at THIS SPECIFIC event.

CRITICAL RULES:
- ONLY include people you are CERTAIN were officially listed as speakers, organizers, or hosts of THIS SPECIFIC event (or edition)
- Do NOT list people who are merely well-known in the field, industry leaders, or "likely" attendees
- Do NOT guess or speculate -- being wrong is much worse than returning fewer results
- If you do not have specific knowledge about who participated in this event, return an EMPTY array: []
- An empty array is ALWAYS the correct answer when you are unsure
- For events you don't recognize, niche events, or regional events, return an empty array
- For well-known events (e.g. major tech conferences), only include people you are confident about from specific editions

Response format:
- Return ONLY a JSON array of objects with "name" (full name) and "role" ("speaker", "organizer", or "attendee")
- Include up to 30 people maximum
- Do NOT include any text outside the JSON array
- The response must be valid JSON
- When unsure, return: []`;

    const eventDetails = [
      `Event: ${event.name}`,
      event.description ? `Description: ${event.description}` : '',
      event.event_date ? `Date: ${event.event_date}` : '',
      event.location ? `Location: ${event.location}` : '',
      event.city ? `City: ${event.city}` : '',
      event.country ? `Country: ${event.country}` : '',
    ].filter(Boolean).join('\n');

    const userPrompt = `Who were the confirmed speakers and organizers at this event? Only list people you are certain about. If you don't know, return an empty JSON array [].\n\n${eventDetails}\n\nReturn a JSON array of objects with "name" and "role" fields. Return [] if unsure.`;

    const response = await LLMService.chatCompletion(config, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { webSearch: true });

    logger.info(`[EventAI] suggestContacts: received LLM response (${response.content.length} chars)`);

    let rawSuggestions: Array<{ name: string; role: string }>;
    try {
      const parsed = parseJSONResponse<Array<{ name: string; role: string }>>(response.content);
      if (!Array.isArray(parsed)) {
        throw new Error('Expected a JSON array');
      }
      rawSuggestions = parsed
        .filter(s => s.name && typeof s.name === 'string')
        .map(s => ({
          name: String(s.name).trim(),
          role: String(s.role || 'speaker').trim(),
        }));
    } catch (parseError) {
      logger.error('Failed to parse contact suggestions response:', response.content);
      throw new Error('Failed to parse AI response. Please try again.');
    }

    // Get all user contacts for fuzzy matching
    const db = getDatabase();
    const contacts = db.prepare(
      'SELECT id, firstname, lastname FROM contacts WHERE user_id = ? AND deleted_at IS NULL'
    ).all(userId) as ContactRow[];

    // Get already-linked contact IDs to exclude from suggestions
    const linkedIds = new Set(
      event.contacts?.map(c => c.id) || []
    );

    // Fuzzy-match suggestions against contacts
    const suggestions: SuggestedContact[] = rawSuggestions.map(suggestion => {
      const match = fuzzyMatchContact(suggestion.name, contacts);

      if (match) {
        const matchedName = [match.contact.firstname, match.contact.lastname]
          .filter(Boolean)
          .join(' ');
        return {
          name: suggestion.name,
          role: suggestion.role,
          matched_contact_id: match.contact.id,
          matched_contact_name: matchedName,
          confidence: match.confidence,
        };
      }

      return {
        name: suggestion.name,
        role: suggestion.role,
        confidence: 0,
      };
    });

    // Filter out already-linked contacts that were matched
    const filtered = suggestions.filter(s => {
      if (s.matched_contact_id && linkedIds.has(s.matched_contact_id)) {
        return false;
      }
      return true;
    });

    return { suggestions: filtered, llm_provider: provider, llm_model: model };
  }
}
