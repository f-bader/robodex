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
  return body.id;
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
