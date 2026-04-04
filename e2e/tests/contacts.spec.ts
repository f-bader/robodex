import { test, expect, seedContact, seedEvent, linkContactToEvent } from './helpers';

test.describe('Contacts CRUD', () => {
  test('shows empty state when no contacts exist', async ({ page }) => {
    await page.goto('/contacts');
    await expect(page.getByText('No contacts yet')).toBeVisible();
  });

  test('creates a new contact with basic fields', async ({ page }) => {
    await page.goto('/contacts/new');

    // Fill in required and optional fields
    await page.getByLabel('First Name').fill('John');
    await page.getByLabel('Last Name').fill('Doe');
    await page.getByLabel('Title').fill('Software Engineer');
    await page.getByPlaceholder('Company').fill('Acme Corp');
    await page.getByLabel('Email').fill('john@example.com');

    // Click Create
    await page.getByRole('button', { name: 'Create' }).click();

    // Should navigate to the contact detail page
    await expect(page).toHaveURL(/\/contacts\/\d+/);
    await expect(page.getByText('Contact created')).toBeVisible();

    // Verify the contact details are displayed (use h2 in the hero card)
    await expect(page.locator('h2', { hasText: 'John Doe' })).toBeVisible();
    await expect(page.getByText('Software Engineer')).toBeVisible();
    await expect(page.getByText('Acme Corp')).toBeVisible();
  });

  test('validates that first name is required', async ({ page }) => {
    await page.goto('/contacts/new');

    // Try to create without a first name
    await page.getByRole('button', { name: 'Create' }).click();

    // Should show validation error
    await expect(page.getByText('First name is required')).toBeVisible();
  });

  test('displays contacts in the contacts list', async ({ page }) => {
    // Seed a contact via API
    await seedContact(page, {
      firstname: 'Alice',
      lastname: 'Smith',
      company: 'TechCo',
    });

    await page.goto('/contacts');
    await expect(page.getByText('Alice Smith')).toBeVisible();
    await expect(page.getByText('TechCo')).toBeVisible();
  });

  test('navigates to contact detail when clicking a contact', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'Bob',
      lastname: 'Jones',
    });

    await page.goto('/contacts');
    await page.getByText('Bob Jones').click();
    await expect(page).toHaveURL(`/contacts/${id}`);
  });

  test('edits an existing contact', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'Charlie',
      lastname: 'Brown',
      company: 'Old Corp',
    });

    await page.goto(`/contacts/${id}`);

    // Click Edit button in AppBar
    await page.getByRole('button', { name: 'Edit' }).click();

    // Modify fields
    await page.getByLabel('First Name').fill('Charles');
    await page.getByPlaceholder('Company').fill('New Corp');

    // Save
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText('Contact updated')).toBeVisible();
    await expect(page.locator('h2', { hasText: 'Charles Brown' })).toBeVisible();
    await expect(page.getByText('New Corp')).toBeVisible();
  });

  test('deletes a contact via the detail page', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'DeleteMe',
      lastname: 'Please',
    });

    await page.goto(`/contacts/${id}`);

    // Click the delete button in the AppBar (Button variant="text" with DeleteIcon)
    // It's the last button in the actions area, and it has text-error class
    await page.locator('header').getByRole('button').filter({ has: page.locator('svg') }).last().click();

    // Confirm deletion in dialog
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Delete Contact')).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    // Should navigate back to contacts list
    await expect(page).toHaveURL('/contacts');
  });

  test('can cancel editing without saving changes', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'NoChange',
      lastname: 'Test',
    });

    await page.goto(`/contacts/${id}`);
    await page.getByRole('button', { name: 'Edit' }).click();

    // Modify a field
    await page.getByLabel('First Name').fill('Changed');

    // Cancel
    await page.getByRole('button', { name: 'Cancel' }).click();

    // Original name should still be visible
    await expect(page.locator('h2', { hasText: 'NoChange Test' })).toBeVisible();
  });

  test('toggles between grid and list view', async ({ page }) => {
    await seedContact(page, { firstname: 'ViewTest', lastname: 'User' });

    await page.goto('/contacts');
    await expect(page.getByText('ViewTest User')).toBeVisible();

    // Switch to list view
    await page.locator('button[title="List view"]').click();
    await expect(page.getByText('ViewTest User')).toBeVisible();

    // Switch back to grid view
    await page.locator('button[title="Grid view"]').click();
    await expect(page.getByText('ViewTest User')).toBeVisible();
  });

  test('navigates to new contact page from contacts page', async ({ page }) => {
    await page.goto('/contacts/new');
    await expect(page.getByLabel('First Name')).toBeVisible();
  });
});

test.describe('Contact Detail - Events Section', () => {
  test('shows events card with empty state when contact has no events', async ({ page }) => {
    const contactId = await seedContact(page, {
      firstname: 'Lonely',
      lastname: 'Person',
    });

    await page.goto(`/contacts/${contactId}`);

    // Events card should be visible even with no events
    await expect(page.getByText('Events', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('No events')).toBeVisible();
    await expect(page.getByText('Link this contact to events they attended')).toBeVisible();
  });

  test('displays linked events with roles', async ({ page }) => {
    const contactId = await seedContact(page, {
      firstname: 'EventGoer',
      lastname: 'Smith',
    });
    const eventId = await seedEvent(page, { name: 'Annual Meetup' });
    await linkContactToEvent(page, eventId, contactId, 'speaker');

    await page.goto(`/contacts/${contactId}`);

    // Event should appear in the events section
    await expect(page.getByText('Annual Meetup')).toBeVisible();
    await expect(page.getByText('speaker')).toBeVisible();
    // Count badge should show (1)
    await expect(page.getByText('(1)')).toBeVisible();
  });

  test('links a contact to an event via the add-to-event form', async ({ page }) => {
    const contactId = await seedContact(page, {
      firstname: 'LinkMe',
      lastname: 'ToEvent',
    });
    await seedEvent(page, { name: 'Big Conference' });

    await page.goto(`/contacts/${contactId}`);

    // Click the "Add to Event" button
    await page.getByTestId('add-to-event-button').click();

    // The event dropdown should appear
    const eventSelect = page.getByTestId('event-select');
    await expect(eventSelect).toBeVisible();

    // Select the event
    await eventSelect.selectOption({ label: 'Big Conference' });

    // Role picker should appear
    const roleSelect = page.getByTestId('event-role-select');
    await expect(roleSelect).toBeVisible();

    // Change role to speaker
    await roleSelect.selectOption('speaker');

    // Click Add (within the event form section)
    await page.getByTestId('link-event-button').click();

    // Should see success message
    await expect(page.getByText('Linked to event')).toBeVisible();

    // Event should now appear in the list
    await expect(page.getByText('Big Conference')).toBeVisible();
    await expect(page.getByText('speaker')).toBeVisible();
  });

  test('excludes already-linked events from the dropdown', async ({ page }) => {
    const contactId = await seedContact(page, {
      firstname: 'Exclusive',
      lastname: 'Contact',
    });
    const event1Id = await seedEvent(page, { name: 'Already Linked Event' });
    const event2Id = await seedEvent(page, { name: 'Available Event' });
    await linkContactToEvent(page, event1Id, contactId, 'attendee');

    await page.goto(`/contacts/${contactId}`);

    // Already linked event should be visible in the list
    await expect(page.getByText('Already Linked Event')).toBeVisible();

    // Open the add-to-event form
    await page.getByTestId('add-to-event-button').click();

    const eventSelect = page.getByTestId('event-select');
    await expect(eventSelect).toBeVisible();

    // Available Event should be in dropdown, Already Linked Event should not
    const options = eventSelect.locator('option');
    await expect(options.filter({ hasText: 'Available Event' })).toHaveCount(1);
    await expect(options.filter({ hasText: 'Already Linked Event' })).toHaveCount(0);
  });

  test('can cancel the add-to-event form', async ({ page }) => {
    const contactId = await seedContact(page, {
      firstname: 'Cancel',
      lastname: 'Test',
    });
    await seedEvent(page, { name: 'Some Event' });

    await page.goto(`/contacts/${contactId}`);

    // Open the add form
    await page.getByTestId('add-to-event-button').click();
    await expect(page.getByTestId('event-select')).toBeVisible();

    // Click Cancel
    await page.getByRole('button', { name: 'Cancel' }).click();

    // Form should be hidden
    await expect(page.getByTestId('event-select')).toBeHidden();
  });

  test('navigates to event page when clicking a linked event', async ({ page }) => {
    const contactId = await seedContact(page, {
      firstname: 'Navigator',
      lastname: 'Test',
    });
    const eventId = await seedEvent(page, { name: 'Clickable Linked Event' });
    await linkContactToEvent(page, eventId, contactId, 'organizer');

    await page.goto(`/contacts/${contactId}`);

    // Click the event name
    await page.getByText('Clickable Linked Event').click();

    // Should navigate to the event detail page
    await expect(page).toHaveURL(`/events/${eventId}`);
  });
});
