import logger from '../utils/logger';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface LLMResponse {
  content: string;
}

/**
 * Simulated LLM responses for demo mode.
 * Analyzes prompt content to return context-aware fake responses that match
 * the expected JSON/text format for each AI feature. This avoids any real
 * API calls and therefore costs nothing.
 */
export class DemoLLMService {
  /**
   * Route to the appropriate fake response based on prompt analysis.
   * Adds a small artificial delay to simulate network latency.
   */
  static async fakeCompletion(messages: ChatMessage[]): Promise<LLMResponse> {
    await DemoLLMService.simulateDelay();

    const systemPrompt = messages.find(m => m.role === 'system')?.content || '';
    const userPrompt = messages.find(m => m.role === 'user')?.content || '';

    // Test connection check
    if (userPrompt.trim() === 'Reply with exactly: OK') {
      logger.info('[Demo LLM] Responding to connection test');
      return { content: 'OK' };
    }

    // Contact key facts
    if (systemPrompt.includes('key facts') && systemPrompt.includes('CRM assistant')) {
      logger.info('[Demo LLM] Generating fake contact key facts');
      return DemoLLMService.fakeKeyFacts(userPrompt);
    }

    // Fun facts / dashboard observations
    if (systemPrompt.includes('fun, witty') || systemPrompt.includes('observations about their network')) {
      logger.info('[Demo LLM] Generating fake fun facts');
      return DemoLLMService.fakeFunFacts(userPrompt);
    }

    // Event enrichment
    if (systemPrompt.includes('enrich event information') || systemPrompt.includes('structured details about each event')) {
      logger.info('[Demo LLM] Generating fake event enrichment');
      return DemoLLMService.fakeEventEnrichment(userPrompt);
    }

    // Event contact suggestions
    if (systemPrompt.includes('CONFIRMED') && (systemPrompt.includes('speakers, organizers') || systemPrompt.includes('speakers or organizers'))) {
      logger.info('[Demo LLM] Generating fake contact suggestions');
      return DemoLLMService.fakeContactSuggestions(userPrompt);
    }

    // Insight summaries
    if (systemPrompt.includes('networking activity') && systemPrompt.includes('CRM assistant')) {
      logger.info('[Demo LLM] Generating fake insight summary');
      return DemoLLMService.fakeInsightSummary(userPrompt);
    }

    // Fallback: return a generic response
    logger.warn('[Demo LLM] No matching handler, returning generic response');
    return { content: 'This is a simulated response in demo mode.' };
  }

  /**
   * Generate fake key facts for a contact based on their notes.
   * Extracts the contact name from the user prompt and generates
   * plausible-sounding facts.
   */
  private static fakeKeyFacts(userPrompt: string): LLMResponse {
    const nameMatch = userPrompt.match(/notes about (.+?):/);
    const name = nameMatch ? nameMatch[1].trim() : 'this contact';

    // Extract some note content to reference
    const noteLines = userPrompt
      .split('\n')
      .filter(line => line.startsWith('['))
      .slice(0, 3);

    const facts: string[] = [];

    if (noteLines.length > 0) {
      // Extract a keyword from the first note for a realistic-sounding fact
      const firstNote = noteLines[0].replace(/^\[\d{4}-\d{2}-\d{2}\]\s*/, '');
      facts.push(`${name} has been actively involved in discussions about ${DemoLLMService.extractTopic(firstNote)}.`);
    } else {
      facts.push(`${name} is a valued connection with expertise in cybersecurity and digital infrastructure.`);
    }

    if (noteLines.length > 1) {
      const secondNote = noteLines[1].replace(/^\[\d{4}-\d{2}-\d{2}\]\s*/, '');
      facts.push(`Has shown particular interest in ${DemoLLMService.extractTopic(secondNote)}, suggesting strong technical depth.`);
    } else {
      facts.push(`${name} appears to be well-connected in the security community and is a reliable source of intel.`);
    }

    facts.push(`Maintaining regular contact with ${name} could yield valuable insights for ongoing security initiatives.`);

    return { content: JSON.stringify(facts) };
  }

  /**
   * Generate fake fun facts based on CRM data.
   * Parses the stats from the user prompt for realistic observations.
   */
  private static fakeFunFacts(userPrompt: string): LLMResponse {
    const contactCount = DemoLLMService.extractNumber(userPrompt, /(\d+) contacts/) || 50;
    const eventCount = DemoLLMService.extractNumber(userPrompt, /(\d+) events/) || 15;
    const tagCount = DemoLLMService.extractNumber(userPrompt, /(\d+) tags/) || 12;
    const noteCount = DemoLLMService.extractNumber(userPrompt, /(\d+) notes/) || 200;

    const facts = [
      `With ${contactCount} contacts in your network, you're building quite the digital rolodex! That's more people than most remember from their last conference.`,
      `You've tracked ${eventCount} events -- at this rate, your calendar is busier than a keynote speaker's during conference season.`,
      `${noteCount} notes across your contacts shows serious relationship investment. Your future self will thank you when you remember that one crucial detail at the next meetup.`,
      `Your ${tagCount} tags suggest a well-organized mind. Most people just throw contacts into one big pile and hope for the best.`,
    ];

    if (contactCount > 30) {
      facts.push(`Fun fact: you have more contacts than the average person has at their wedding. Your network is officially a party.`);
    }

    return { content: JSON.stringify(facts.slice(0, 5)) };
  }

  /**
   * Generate fake event enrichment data.
   * Extracts event names from the user prompt and returns plausible details.
   */
  private static fakeEventEnrichment(userPrompt: string): LLMResponse {
    // Extract event names from numbered list or single event
    const eventNames: string[] = [];
    const numberedMatches = userPrompt.matchAll(/\d+\.\s*(.+)/g);
    for (const match of numberedMatches) {
      eventNames.push(match[1].trim());
    }

    // If no numbered list, try to extract single event name
    if (eventNames.length === 0) {
      const singleMatch = userPrompt.match(/Enrich this event:\s*\n\s*(.+)/);
      if (singleMatch) {
        eventNames.push(singleMatch[1].trim());
      } else {
        eventNames.push('Unknown Event');
      }
    }

    const enriched = eventNames.map(name => ({
      name,
      event_date: DemoLLMService.generateFutureDate(),
      end_date: DemoLLMService.generateFutureDate(3),
      description: `A premier technology and security event bringing together industry leaders, researchers, and practitioners for in-depth discussions on the latest trends and challenges.`,
      location: 'Convention Center',
      city: 'San Francisco',
      country: 'USA',
      suggested_contacts: [] as { name: string; role: string }[],
    }));

    return { content: JSON.stringify(enriched) };
  }

  /**
   * Generate fake contact suggestions for an event.
   * Returns a small list of Altered Carbon characters as suggested speakers.
   */
  private static fakeContactSuggestions(userPrompt: string): LLMResponse {
    const eventMatch = userPrompt.match(/Event:\s*(.+)/);
    const eventName = eventMatch ? eventMatch[1].trim() : '';

    // Return a few plausible suggestions from the seeded Altered Carbon characters
    const suggestions = [
      { name: 'Elena Soseki', role: 'speaker' },
      { name: 'Priya Singh', role: 'speaker' },
      { name: 'Rashid Johal', role: 'speaker' },
    ];

    // For well-known security conferences, include more
    const isWellKnown = /def\s*con|black\s*hat|rsa|ccc|shmoocon/i.test(eventName);
    if (isWellKnown) {
      suggestions.push(
        { name: 'Keiko Hasegawa', role: 'speaker' },
        { name: 'Felix Morrow', role: 'organizer' },
      );
    }

    return { content: JSON.stringify(suggestions) };
  }

  /**
   * Generate a fake insight summary for a time period.
   * Extracts stats from the user prompt for a realistic plain-text summary.
   */
  private static fakeInsightSummary(userPrompt: string): LLMResponse {
    const newContacts = DemoLLMService.extractNumber(userPrompt, /New contacts added:\s*(\d+)/) || 0;
    const newEvents = DemoLLMService.extractNumber(userPrompt, /New events created:\s*(\d+)/) || 0;
    const newNotes = DemoLLMService.extractNumber(userPrompt, /New notes written:\s*(\d+)/) || 0;
    const totalContacts = DemoLLMService.extractNumber(userPrompt, /total:\s*(\d+)/) || 0;

    const periodMatch = userPrompt.match(/Period:\s*(.+)/);
    const period = periodMatch ? periodMatch[1].trim() : 'this period';

    let summary: string;

    if (newContacts === 0 && newEvents === 0 && newNotes === 0) {
      summary = `Things have been quiet over ${period} -- no new contacts, events, or notes added. It might be a good time to reach out to some existing connections or attend an upcoming event to keep your network active.`;
    } else if (newContacts > 10) {
      summary = `You've been on a networking spree over ${period}! Adding ${newContacts} new contacts to bring your total to ${totalContacts} is impressive. With ${newNotes} notes captured, you're doing a great job documenting these new relationships.`;
    } else {
      summary = `Over ${period}, you added ${newContacts} new contacts and wrote ${newNotes} notes. ${newEvents > 0 ? `You also tracked ${newEvents} event${newEvents > 1 ? 's' : ''}, which is a great way to stay engaged with the community.` : 'Consider attending some upcoming events to expand your network further.'}`;
    }

    return { content: summary };
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /** Add 30-80ms of artificial latency to simulate a real API call. */
  private static simulateDelay(): Promise<void> {
    const delay = 30 + Math.floor(Math.random() * 50);
    return new Promise(resolve => setTimeout(resolve, delay));
  }

  /** Extract a number from text using a regex with a capture group. */
  private static extractNumber(text: string, pattern: RegExp): number | null {
    const match = text.match(pattern);
    return match ? parseInt(match[1], 10) : null;
  }

  /** Extract a meaningful topic from a note sentence. */
  private static extractTopic(note: string): string {
    // Try to find a meaningful phrase after common verbs
    const topicPatterns = [
      /(?:discussed|talked about|shared|mentioned|working on|briefed on|provided|reviewed)\s+(.{10,60}?)(?:\.|$)/i,
      /(?:about|on|regarding)\s+(.{10,60}?)(?:\.|$)/i,
    ];

    for (const pattern of topicPatterns) {
      const match = note.match(pattern);
      if (match) {
        return match[1].trim().toLowerCase();
      }
    }

    // Fallback: use first meaningful chunk of the note
    const words = note.split(/\s+/).slice(0, 6).join(' ').toLowerCase();
    return words || 'security-related topics';
  }

  /** Generate a plausible future date string in YYYY-MM-DD format. */
  private static generateFutureDate(offsetDays = 0): string {
    const date = new Date();
    date.setMonth(date.getMonth() + 3 + Math.floor(Math.random() * 6));
    date.setDate(date.getDate() + offsetDays);
    return date.toISOString().split('T')[0];
  }
}
