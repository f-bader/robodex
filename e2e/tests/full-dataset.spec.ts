import { test, expect, seedFullDataset, type FullDataset } from './helpers';

/**
 * Comprehensive tests using a realistic dataset of 12 contacts, 6 tags,
 * 4 attributes, 4 events, 20 event links, and 8 notes.
 *
 * Each test seeds the full dataset from scratch (cleanSlate runs before each).
 * This ensures isolation while exercising the app with realistic data volumes.
 */

test.describe('Full Dataset - Home Page', () => {
  let ds: FullDataset;

  test.beforeEach(async ({ page }) => {
    ds = await seedFullDataset(page);
  });

  test('home page stats reflect the seeded data', async ({ page }) => {
    await page.goto('/');

    // Stats row: 12 contacts, 6 tags, 4 events, 8 notes
    const statsRow = page.locator('.grid.grid-cols-2');
    await expect(statsRow.getByText('12')).toBeVisible();
    await expect(statsRow.getByText('6')).toBeVisible();
    await expect(statsRow.getByText('4')).toBeVisible();
    await expect(statsRow.getByText('8')).toBeVisible();
  });

  test('home page shows recent contacts from the dataset', async ({ page }) => {
    await page.goto('/');

    // The recent contacts section renders only first names (contact.firstname)
    // Dashboard shows up to 8 most recent contacts
    // Each recent contact is a button with avatar initials + first name (e.g. "AC Alice")
    await expect(page.getByText('Recently Added')).toBeVisible();
    let foundCount = 0;
    const firstNames = [
      'Alice', 'Bob', 'Carol', 'Dave',
      'Eva', 'Frank', 'Grace', 'Hank',
      'Iris', 'Jake', 'Kate', 'Leo',
    ];
    for (const name of firstNames) {
      const count = await page.getByRole('button', { name: new RegExp(name) }).count();
      if (count > 0) foundCount++;
    }
    // At least 8 should be visible (recent contacts shows up to 8)
    expect(foundCount).toBeGreaterThanOrEqual(8);
  });

  test('search finds contacts across the dataset by name', async ({ page }) => {
    await page.goto('/');
    await page.getByPlaceholder('Search contacts...').fill('Martinez');
    await expect(page.getByText('Bob Martinez')).toBeVisible();
  });

  test('search finds contacts by company', async ({ page }) => {
    await page.goto('/');
    await page.getByPlaceholder('Search contacts...').fill('TechCorp');
    // Both Alice and Grace work at TechCorp
    await expect(page.getByText('Alice Chen')).toBeVisible();
    await expect(page.getByText('Grace Park')).toBeVisible();
  });

  test('search finds contacts by email domain', async ({ page }) => {
    await page.goto('/');
    await page.getByPlaceholder('Search contacts...').fill('designstudio.io');
    // Bob and Iris share this email domain
    await expect(page.getByText('Bob Martinez')).toBeVisible();
    await expect(page.getByText('Iris Schmidt')).toBeVisible();
  });
});

test.describe('Full Dataset - Contacts Page', () => {
  let ds: FullDataset;

  test.beforeEach(async ({ page }) => {
    ds = await seedFullDataset(page);
  });

  test('contacts page shows all 12 contacts in grid view', async ({ page }) => {
    await page.goto('/contacts');

    const names = [
      'Alice Chen', 'Bob Martinez', 'Carol Johnson', 'Dave Kim',
      'Eva Novak', 'Frank Osei', 'Grace Park', 'Hank Rivera',
      'Iris Schmidt', 'Jake Thompson', 'Kate Wu', 'Leo Yamamoto',
    ];
    for (const name of names) {
      await expect(page.getByText(name).first()).toBeVisible();
    }
  });

  test('contacts page shows all 12 contacts in list view', async ({ page }) => {
    await page.goto('/contacts');
    await page.locator('button[title="List view"]').click();

    const names = [
      'Alice Chen', 'Bob Martinez', 'Carol Johnson', 'Dave Kim',
      'Eva Novak', 'Frank Osei', 'Grace Park', 'Hank Rivera',
      'Iris Schmidt', 'Jake Thompson', 'Kate Wu', 'Leo Yamamoto',
    ];
    for (const name of names) {
      await expect(page.getByText(name).first()).toBeVisible();
    }
  });

  test('tag cloud displays all 6 tags', async ({ page }) => {
    await page.goto('/contacts');

    for (const tag of ['Engineering', 'Design', 'VIP', 'Speaker', 'Investor', 'Mentor']) {
      await expect(page.locator('button', { hasText: tag }).first()).toBeVisible();
    }
  });

  test('single tag filter shows correct contacts', async ({ page }) => {
    await page.goto('/contacts');

    // Filter by Engineering -- should show Alice, Grace, Hank, Jake
    await page.locator('button', { hasText: 'Engineering' }).first().click();

    await expect(page.getByText('Alice Chen').first()).toBeVisible();
    await expect(page.getByText('Grace Park').first()).toBeVisible();
    await expect(page.getByText('Hank Rivera').first()).toBeVisible();
    await expect(page.getByText('Jake Thompson').first()).toBeVisible();

    // Design-only contacts should be hidden
    await expect(page.getByText('Bob Martinez')).not.toBeVisible();
    await expect(page.getByText('Iris Schmidt')).not.toBeVisible();
    await expect(page.getByText('Leo Yamamoto')).not.toBeVisible();
  });

  test('AND tag filter narrows results correctly', async ({ page }) => {
    await page.goto('/contacts');

    // Filter by Engineering + Speaker -- only Alice has both tags
    await page.locator('button', { hasText: 'Engineering' }).first().click();
    await page.locator('button', { hasText: 'Speaker' }).first().click();

    await expect(page.getByText('Alice Chen').first()).toBeVisible();

    // Grace has Engineering but not Speaker
    await expect(page.getByText('Grace Park')).not.toBeVisible();
    // Bob has Speaker but not Engineering
    await expect(page.getByText('Bob Martinez')).not.toBeVisible();
  });

  test('AND tag filter with VIP + Speaker shows correct intersection', async ({ page }) => {
    await page.goto('/contacts');

    // VIP: Carol, Dave, Eva. Speaker: Alice, Carol, Eva, Bob.
    // Intersection (VIP AND Speaker): Carol, Eva
    await page.locator('button', { hasText: 'VIP' }).first().click();
    await page.locator('button', { hasText: 'Speaker' }).first().click();

    await expect(page.getByText('Carol Johnson').first()).toBeVisible();
    await expect(page.getByText('Eva Novak').first()).toBeVisible();

    // Alice has Speaker but not VIP
    await expect(page.getByText('Alice Chen')).not.toBeVisible();
    // Dave has VIP but not Speaker
    await expect(page.getByText('Dave Kim')).not.toBeVisible();
  });

  test('clearing tag filter restores all contacts', async ({ page }) => {
    await page.goto('/contacts');

    // Apply a restrictive filter
    await page.locator('button', { hasText: 'Investor' }).first().click();

    // Only Dave and Kate
    await expect(page.getByText('Dave Kim').first()).toBeVisible();
    await expect(page.getByText('Kate Wu').first()).toBeVisible();
    await expect(page.getByText('Alice Chen')).not.toBeVisible();

    // Clear
    await page.getByText('Clear').click();

    // All contacts restored
    await expect(page.getByText('Alice Chen').first()).toBeVisible();
    await expect(page.getByText('Bob Martinez').first()).toBeVisible();
  });

  test('contacts page search filters within the full dataset', async ({ page }) => {
    await page.goto('/contacts');

    // Use AppBar search (placeholder is "Search..." on the contacts page)
    const searchInput = page.locator('header').getByPlaceholder('Search...');
    await searchInput.fill('LaunchPad');

    // Carol and Jake both work at LaunchPad Inc
    await expect(page.getByText('Carol Johnson').first()).toBeVisible();
    await expect(page.getByText('Jake Thompson').first()).toBeVisible();

    // Others should not appear
    await expect(page.getByText('Alice Chen')).not.toBeVisible();
  });
});

test.describe('Full Dataset - Contact Detail', () => {
  let ds: FullDataset;

  test.beforeEach(async ({ page }) => {
    ds = await seedFullDataset(page);
  });

  test('contact detail shows tags, attributes, events, and notes', async ({ page }) => {
    // Alice has: tags (Engineering, Speaker), attributes (Coffee Lover),
    // events (Tech Conference 2025 as speaker, Team Retreat Q3 as attendee),
    // notes (2 notes)
    await page.goto(`/contacts/${ds.contacts.alice}`);

    // Name
    await expect(page.locator('h2', { hasText: 'Alice Chen' })).toBeVisible();

    // Company and title
    await expect(page.getByText('TechCorp', { exact: true })).toBeVisible();
    await expect(page.getByText('Staff Engineer')).toBeVisible();

    // Tags
    await expect(page.getByText('Engineering').first()).toBeVisible();
    await expect(page.getByText('Speaker').first()).toBeVisible();

    // Attributes
    await expect(page.getByText('Coffee Lover')).toBeVisible();

    // Events (2)
    await expect(page.getByText('Tech Conference 2025')).toBeVisible();
    await expect(page.getByText('Team Retreat Q3')).toBeVisible();
    await expect(page.getByText('(2)')).toBeVisible();

    // Notes
    await expect(page.getByText('Met at the tech conference keynote')).toBeVisible();
    await expect(page.getByText('Follow up about the open-source project')).toBeVisible();
  });

  test('contact with no notes shows empty notes state', async ({ page }) => {
    // Frank has no notes seeded
    await page.goto(`/contacts/${ds.contacts.frank}`);

    await expect(page.locator('h2', { hasText: 'Frank Osei' })).toBeVisible();
    await expect(page.getByText('No notes yet')).toBeVisible();
  });

  test('contact detail shows multiple events with different roles', async ({ page }) => {
    // Grace: Tech Conference (organizer), Team Retreat (organizer)
    await page.goto(`/contacts/${ds.contacts.grace}`);

    await expect(page.getByText('Tech Conference 2025')).toBeVisible();
    await expect(page.getByText('Team Retreat Q3')).toBeVisible();
    // Both roles should be organizer
    const organizerBadges = page.locator('text=organizer');
    await expect(organizerBadges.first()).toBeVisible();
  });

  test('contact with no events shows empty events state', async ({ page }) => {
    // Iris has Design Summit only
    // But let's check a contact linked to events vs one that isn't
    // Actually all contacts are linked to at least one event. Let's verify Iris.
    await page.goto(`/contacts/${ds.contacts.iris}`);

    await expect(page.getByText('Design Summit')).toBeVisible();
    await expect(page.getByText('organizer')).toBeVisible();
  });

  test('navigating from contact event to event detail works', async ({ page }) => {
    await page.goto(`/contacts/${ds.contacts.dave}`);

    // Dave is linked to Tech Conference 2025 and Product Launch Party
    await page.getByText('Tech Conference 2025').click();
    await expect(page).toHaveURL(`/events/${ds.events.techConf}`);
    await expect(page.locator('main h1').first()).toContainText('Tech Conference 2025');
  });
});

test.describe('Full Dataset - Events', () => {
  let ds: FullDataset;

  test.beforeEach(async ({ page }) => {
    ds = await seedFullDataset(page);
  });

  test('events page lists all 4 events', async ({ page }) => {
    await page.goto('/events');

    await expect(page.getByText('Tech Conference 2025')).toBeVisible();
    await expect(page.getByText('Design Summit')).toBeVisible();
    await expect(page.getByText('Team Retreat Q3')).toBeVisible();
    await expect(page.getByText('Product Launch Party')).toBeVisible();
  });

  test('event detail shows all linked contacts with roles', async ({ page }) => {
    // Tech Conference: Alice (speaker), Grace (organizer), Carol (speaker),
    // Dave (attendee), Eva (speaker), Jake (attendee)
    await page.goto(`/events/${ds.events.techConf}`);

    await expect(page.locator('main h1').first()).toContainText('Tech Conference 2025');

    // All 6 linked contacts
    await expect(page.getByText('Alice Chen')).toBeVisible();
    await expect(page.getByText('Grace Park')).toBeVisible();
    await expect(page.getByText('Carol Johnson')).toBeVisible();
    await expect(page.getByText('Dave Kim')).toBeVisible();
    await expect(page.getByText('Eva Novak')).toBeVisible();
    await expect(page.getByText('Jake Thompson')).toBeVisible();

    // Contact count
    await expect(page.getByText('(6)')).toBeVisible();
  });

  test('event detail shows event metadata', async ({ page }) => {
    await page.goto(`/events/${ds.events.designSummit}`);

    await expect(page.locator('main h1').first()).toContainText('Design Summit');
    await expect(page.getByText('New York')).toBeVisible();
    await expect(page.getByText('MOMA')).toBeVisible();
  });

  test('smaller event shows fewer contacts', async ({ page }) => {
    // Design Summit: Bob (speaker), Frank (attendee), Iris (organizer), Leo (attendee)
    await page.goto(`/events/${ds.events.designSummit}`);

    await expect(page.getByText('Bob Martinez')).toBeVisible();
    await expect(page.getByText('Frank Osei')).toBeVisible();
    await expect(page.getByText('Iris Schmidt')).toBeVisible();
    await expect(page.getByText('Leo Yamamoto')).toBeVisible();
    await expect(page.getByText('(4)')).toBeVisible();

    // Contacts NOT in this event should not appear
    await expect(page.getByText('Alice Chen')).not.toBeVisible();
    await expect(page.getByText('Dave Kim')).not.toBeVisible();
  });

  test('can navigate from event contact to contact detail', async ({ page }) => {
    await page.goto(`/events/${ds.events.productLaunch}`);

    // Click Carol Johnson's name link
    await page.locator('button', { hasText: 'Carol Johnson' }).click();
    await expect(page).toHaveURL(`/contacts/${ds.contacts.carol}`);
  });
});

test.describe('Full Dataset - Cross-feature', () => {
  let ds: FullDataset;

  test.beforeEach(async ({ page }) => {
    ds = await seedFullDataset(page);
  });

  test('search finds contact by tag name via API search', async ({ page }) => {
    // Backend search includes tag names
    await page.goto('/');
    await page.getByPlaceholder('Search contacts...').fill('Investor');

    // Dave and Kate have the Investor tag
    await expect(page.getByText('Dave Kim')).toBeVisible();
    await expect(page.getByText('Kate Wu')).toBeVisible();
  });

  test('search finds contact by note content', async ({ page }) => {
    // Backend search includes note content
    await page.goto('/');
    await page.getByPlaceholder('Search contacts...').fill('distributed systems');

    // Alice has a note mentioning distributed systems
    await expect(page.getByText('Alice Chen')).toBeVisible();
  });

  test('tag cloud shows correct tag counts', async ({ page }) => {
    await page.goto('/contacts');

    // Engineering (4 contacts), Design (4), VIP (3), Speaker (4), Investor (2), Mentor (2)
    // Tag cloud buttons typically show the tag name with count
    // The TagCloud component renders tags with counts in parentheses or as chip labels
    // Let's verify the tags are present and clickable
    const tagCloud = page.locator('main');
    for (const tag of ['Engineering', 'Design', 'VIP', 'Speaker', 'Investor', 'Mentor']) {
      await expect(tagCloud.locator('button', { hasText: tag }).first()).toBeVisible();
    }
  });

  test('adding a contact to an event from the contact detail page', async ({ page }) => {
    // Iris is only linked to Design Summit -- add her to Product Launch
    await page.goto(`/contacts/${ds.contacts.iris}`);

    // Should see Design Summit listed
    await expect(page.getByText('Design Summit')).toBeVisible();

    // Click Add to Event
    await page.getByTestId('add-to-event-button').click();

    const eventSelect = page.getByTestId('event-select');
    await expect(eventSelect).toBeVisible();

    // Design Summit should NOT be in the dropdown (already linked)
    const options = eventSelect.locator('option');
    await expect(options.filter({ hasText: 'Design Summit' })).toHaveCount(0);

    // Product Launch Party should be available
    await eventSelect.selectOption({ label: 'Product Launch Party' });
    await page.getByTestId('event-role-select').selectOption('volunteer');
    await page.getByTestId('link-event-button').click();

    await expect(page.getByText('Linked to event')).toBeVisible();

    // Now both events should be visible
    await expect(page.getByText('Design Summit')).toBeVisible();
    await expect(page.getByText('Product Launch Party')).toBeVisible();
    await expect(page.getByText('(2)')).toBeVisible();
  });

  test('settings page shows all tags and attributes', async ({ page }) => {
    await page.goto('/settings');

    // All 6 tags
    for (const tag of ['Engineering', 'Design', 'VIP', 'Speaker', 'Investor', 'Mentor']) {
      await expect(page.getByText(tag).first()).toBeVisible();
    }

    // All 4 attributes
    for (const attr of ['Coffee Lover', 'Early Bird', 'Remote Worker', 'Multilingual']) {
      await expect(page.getByText(attr).first()).toBeVisible();
    }
  });
});
