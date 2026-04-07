import { test as base, type Page } from '@playwright/test';

/**
 * Seed a contact via the API and return its id.
 */
export async function seedContact(
  page: Page,
  data: {
    firstname: string;
    lastname?: string;
    email?: string;
    company?: string;
    title?: string;
  }
): Promise<number> {
  const resp = await page.request.post('/api/contacts', { data });
  const body = await resp.json();
  // API returns { contact: { id, ... } }
  return body.contact?.id ?? body.id;
}

/**
 * Seed an event via the API and return its id.
 */
export async function seedEvent(
  page: Page,
  data: {
    name: string;
    date?: string;
    location?: string;
    city?: string;
    country?: string;
    description?: string;
  }
): Promise<number> {
  const resp = await page.request.post('/api/events', { data });
  const body = await resp.json();
  // API returns { event: { id, ... } }
  return body.event?.id ?? body.id;
}

/**
 * Seed a tag via the API and return its id.
 */
export async function seedTag(
  page: Page,
  name: string
): Promise<number> {
  const resp = await page.request.post('/api/tags', { data: { name } });
  const body = await resp.json();
  return body.id;
}

/**
 * Seed a personal attribute via the API and return its id.
 */
export async function seedAttribute(
  page: Page,
  name: string
): Promise<number> {
  const resp = await page.request.post('/api/attributes', { data: { name } });
  const body = await resp.json();
  return body.id;
}

/**
 * Assign a tag to a contact via the API.
 */
export async function assignTag(
  page: Page,
  contactId: number,
  tagId: number
): Promise<void> {
  await page.request.post(`/api/contacts/${contactId}/tags`, {
    data: { tag_id: tagId },
  });
}

/**
 * Assign a personal attribute to a contact via the API.
 */
export async function assignAttribute(
  page: Page,
  contactId: number,
  attributeId: number
): Promise<void> {
  await page.request.post(`/api/contacts/${contactId}/attributes`, {
    data: { attribute_id: attributeId },
  });
}

/**
 * Link a contact to an event via the API.
 */
export async function linkContactToEvent(
  page: Page,
  eventId: number,
  contactId: number,
  role: string = 'attendee'
): Promise<void> {
  await page.request.post(`/api/events/${eventId}/contacts`, {
    data: { contact_id: contactId, role },
  });
}

/**
 * Add a note to a contact via the API.
 */
export async function addNote(
  page: Page,
  contactId: number,
  content: string,
  noteDate?: string
): Promise<void> {
  await page.request.post(`/api/contacts/${contactId}/notes`, {
    data: { content, note_date: noteDate },
  });
}

/**
 * Seed a full realistic dataset: 12 contacts, 6 tags, 4 attributes, 4 events,
 * with cross-links between contacts/events/tags/attributes/notes.
 * Returns all created IDs for use in tests.
 */
export interface FullDataset {
  contacts: {
    alice: number;
    bob: number;
    carol: number;
    dave: number;
    eva: number;
    frank: number;
    grace: number;
    hank: number;
    iris: number;
    jake: number;
    kate: number;
    leo: number;
  };
  tags: {
    engineering: number;
    design: number;
    vip: number;
    speaker: number;
    investor: number;
    mentor: number;
  };
  attributes: {
    coffeeLover: number;
    earlyBird: number;
    remote: number;
    multilingual: number;
  };
  events: {
    techConf: number;
    designSummit: number;
    teamRetreat: number;
    productLaunch: number;
  };
}

export async function seedFullDataset(page: Page): Promise<FullDataset> {
  // --- Contacts (12) ---
  const [alice, bob, carol, dave, eva, frank, grace, hank, iris, jake, kate, leo] =
    await Promise.all([
      seedContact(page, { firstname: 'Alice', lastname: 'Chen', email: 'alice@techcorp.com', company: 'TechCorp', title: 'Staff Engineer' }),
      seedContact(page, { firstname: 'Bob', lastname: 'Martinez', email: 'bob@designstudio.io', company: 'Design Studio', title: 'Creative Director' }),
      seedContact(page, { firstname: 'Carol', lastname: 'Johnson', email: 'carol@startup.co', company: 'LaunchPad Inc', title: 'CEO' }),
      seedContact(page, { firstname: 'Dave', lastname: 'Kim', email: 'dave@bigbank.com', company: 'BigBank Capital', title: 'Investment Partner' }),
      seedContact(page, { firstname: 'Eva', lastname: 'Novak', email: 'eva@university.edu', company: 'State University', title: 'Professor' }),
      seedContact(page, { firstname: 'Frank', lastname: 'Osei', email: 'frank@agency.net', company: 'Creative Agency', title: 'UX Lead' }),
      seedContact(page, { firstname: 'Grace', lastname: 'Park', email: 'grace@techcorp.com', company: 'TechCorp', title: 'Engineering Manager' }),
      seedContact(page, { firstname: 'Hank', lastname: 'Rivera', email: 'hank@freelance.dev', company: 'Freelance', title: 'Full-Stack Developer' }),
      seedContact(page, { firstname: 'Iris', lastname: 'Schmidt', email: 'iris@designstudio.io', company: 'Design Studio', title: 'Brand Strategist' }),
      seedContact(page, { firstname: 'Jake', lastname: 'Thompson', email: 'jake@startup.co', company: 'LaunchPad Inc', title: 'CTO' }),
      seedContact(page, { firstname: 'Kate', lastname: 'Wu', email: 'kate@bigbank.com', company: 'BigBank Capital', title: 'Analyst' }),
      seedContact(page, { firstname: 'Leo', lastname: 'Yamamoto', email: 'leo@agency.net', company: 'Creative Agency', title: 'Motion Designer' }),
    ]);

  // --- Tags (6) ---
  const [engineering, design, vip, speakerTag, investor, mentor] =
    await Promise.all([
      seedTag(page, 'Engineering'),
      seedTag(page, 'Design'),
      seedTag(page, 'VIP'),
      seedTag(page, 'Speaker'),
      seedTag(page, 'Investor'),
      seedTag(page, 'Mentor'),
    ]);

  // --- Attributes (4) ---
  const [coffeeLover, earlyBird, remote, multilingual] =
    await Promise.all([
      seedAttribute(page, 'Coffee Lover'),
      seedAttribute(page, 'Early Bird'),
      seedAttribute(page, 'Remote Worker'),
      seedAttribute(page, 'Multilingual'),
    ]);

  // --- Events (4) ---
  const [techConf, designSummit, teamRetreat, productLaunch] =
    await Promise.all([
      seedEvent(page, { name: 'Tech Conference 2025', date: '2025-09-15', location: 'Moscone Center', city: 'San Francisco', country: 'USA', description: 'Annual technology conference' }),
      seedEvent(page, { name: 'Design Summit', date: '2025-07-10', location: 'MOMA', city: 'New York', country: 'USA', description: 'Design leadership summit' }),
      seedEvent(page, { name: 'Team Retreat Q3', date: '2025-08-01', location: 'Mountain Lodge', city: 'Aspen', country: 'USA', description: 'Quarterly team building retreat' }),
      seedEvent(page, { name: 'Product Launch Party', date: '2025-10-20', location: 'Rooftop Venue', city: 'Austin', country: 'USA', description: 'Launch event for v2.0' }),
    ]);

  // --- Tag assignments ---
  // Engineering: Alice, Grace, Hank, Jake
  // Design: Bob, Frank, Iris, Leo
  // VIP: Carol, Dave, Eva
  // Speaker: Alice, Carol, Eva, Bob
  // Investor: Dave, Kate
  // Mentor: Eva, Grace
  await Promise.all([
    assignTag(page, alice, engineering),
    assignTag(page, grace, engineering),
    assignTag(page, hank, engineering),
    assignTag(page, jake, engineering),
    assignTag(page, bob, design),
    assignTag(page, frank, design),
    assignTag(page, iris, design),
    assignTag(page, leo, design),
    assignTag(page, carol, vip),
    assignTag(page, dave, vip),
    assignTag(page, eva, vip),
    assignTag(page, alice, speakerTag),
    assignTag(page, carol, speakerTag),
    assignTag(page, eva, speakerTag),
    assignTag(page, bob, speakerTag),
    assignTag(page, dave, investor),
    assignTag(page, kate, investor),
    assignTag(page, eva, mentor),
    assignTag(page, grace, mentor),
  ]);

  // --- Attribute assignments ---
  // Coffee Lover: Alice, Bob, Frank, Hank
  // Early Bird: Grace, Carol, Eva
  // Remote: Hank, Iris, Leo
  // Multilingual: Eva, Iris, Kate
  await Promise.all([
    assignAttribute(page, alice, coffeeLover),
    assignAttribute(page, bob, coffeeLover),
    assignAttribute(page, frank, coffeeLover),
    assignAttribute(page, hank, coffeeLover),
    assignAttribute(page, grace, earlyBird),
    assignAttribute(page, carol, earlyBird),
    assignAttribute(page, eva, earlyBird),
    assignAttribute(page, hank, remote),
    assignAttribute(page, iris, remote),
    assignAttribute(page, leo, remote),
    assignAttribute(page, eva, multilingual),
    assignAttribute(page, iris, multilingual),
    assignAttribute(page, kate, multilingual),
  ]);

  // --- Event links ---
  // Tech Conference: Alice (speaker), Grace (organizer), Carol (speaker), Dave (attendee), Eva (speaker), Jake (attendee)
  // Design Summit: Bob (speaker), Frank (attendee), Iris (organizer), Leo (attendee)
  // Team Retreat: Alice (attendee), Bob (attendee), Grace (organizer), Hank (attendee), Frank (attendee)
  // Product Launch: Carol (speaker), Jake (organizer), Kate (attendee), Dave (attendee), Leo (attendee)
  await Promise.all([
    linkContactToEvent(page, techConf, alice, 'speaker'),
    linkContactToEvent(page, techConf, grace, 'organizer'),
    linkContactToEvent(page, techConf, carol, 'speaker'),
    linkContactToEvent(page, techConf, dave, 'attendee'),
    linkContactToEvent(page, techConf, eva, 'speaker'),
    linkContactToEvent(page, techConf, jake, 'attendee'),
    linkContactToEvent(page, designSummit, bob, 'speaker'),
    linkContactToEvent(page, designSummit, frank, 'attendee'),
    linkContactToEvent(page, designSummit, iris, 'organizer'),
    linkContactToEvent(page, designSummit, leo, 'attendee'),
    linkContactToEvent(page, teamRetreat, alice, 'attendee'),
    linkContactToEvent(page, teamRetreat, bob, 'attendee'),
    linkContactToEvent(page, teamRetreat, grace, 'organizer'),
    linkContactToEvent(page, teamRetreat, hank, 'attendee'),
    linkContactToEvent(page, teamRetreat, frank, 'attendee'),
    linkContactToEvent(page, productLaunch, carol, 'speaker'),
    linkContactToEvent(page, productLaunch, jake, 'organizer'),
    linkContactToEvent(page, productLaunch, kate, 'attendee'),
    linkContactToEvent(page, productLaunch, dave, 'attendee'),
    linkContactToEvent(page, productLaunch, leo, 'attendee'),
  ]);

  // --- Notes ---
  await Promise.all([
    addNote(page, alice, 'Met at the tech conference keynote. Very knowledgeable about distributed systems.'),
    addNote(page, alice, 'Follow up about the open-source project collaboration.'),
    addNote(page, bob, 'Showed impressive portfolio at the design summit.'),
    addNote(page, carol, 'Pitched her startup idea -- very compelling vision for AI in healthcare.'),
    addNote(page, dave, 'Interested in seed-stage investments in developer tools.'),
    addNote(page, eva, 'Great conversation about mentorship programs in STEM.'),
    addNote(page, grace, 'Discussed engineering team scaling challenges.'),
    addNote(page, hank, 'Available for freelance React and Node.js projects.'),
  ]);

  return {
    contacts: { alice, bob, carol, dave, eva, frank, grace, hank, iris, jake, kate, leo },
    tags: { engineering, design, vip, speaker: speakerTag, investor, mentor },
    attributes: { coffeeLover, earlyBird, remote, multilingual },
    events: { techConf, designSummit, teamRetreat, productLaunch },
  };
}

/**
 * Delete all contacts, events, tags via API to get a clean slate.
 */
export async function cleanAll(page: Page): Promise<void> {
  // Delete all contacts
  const contactsResp = await page.request.get('/api/contacts');
  const contactsBody = await contactsResp.json();
  const contacts = contactsBody.contacts || [];
  for (const c of contacts) {
    await page.request.delete(`/api/contacts/${c.id}`);
  }

  // Permanently delete from recycle bin
  const recycleResp = await page.request.get('/api/recycle-bin');
  const recycled = await recycleResp.json();
  if (Array.isArray(recycled)) {
    for (const c of recycled) {
      await page.request.delete(`/api/recycle-bin/${c.id}`);
    }
  }

  // Delete all events
  const eventsResp = await page.request.get('/api/events');
  const events = await eventsResp.json();
  for (const e of events) {
    await page.request.delete(`/api/events/${e.id}`);
  }

  // Delete all tags
  const tagsResp = await page.request.get('/api/tags');
  const tags = await tagsResp.json();
  for (const t of tags) {
    await page.request.delete(`/api/tags/${t.id}`);
  }

  // Delete all attributes
  const attrsResp = await page.request.get('/api/attributes');
  const attrs = await attrsResp.json();
  for (const a of attrs) {
    await page.request.delete(`/api/attributes/${a.id}`);
  }
}

/**
 * Extended test fixture that cleans data before each test.
 */
export const test = base.extend<{ cleanSlate: void }>({
  cleanSlate: [async ({ page }, use) => {
    await cleanAll(page);
    await use();
  }, { auto: true }],
});

export { expect } from '@playwright/test';
