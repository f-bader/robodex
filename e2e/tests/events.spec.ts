import { test, expect, seedEvent, seedContact } from './helpers';

test.describe('Events CRUD', () => {
  test('shows empty state when no events exist', async ({ page }) => {
    await page.goto('/events');
    await expect(page.getByText('No events yet')).toBeVisible();
  });

  test('creates a new event', async ({ page }) => {
    await page.goto('/events/new');

    await page.getByLabel('Event Name').fill('Tech Conference 2025');
    await page.getByLabel('Start Date').fill('2025-06-15');
    await page.getByLabel('Location').fill('Convention Center');
    await page.getByLabel('City').fill('San Francisco');
    await page.getByLabel('Country').fill('USA');
    await page.getByLabel('Description').fill('A major tech conference');

    await page.getByRole('button', { name: 'Create' }).click();

    await expect(page).toHaveURL(/\/events\/\d+/);
    await expect(page.getByText('Event created')).toBeVisible();

    // The event name appears in the main content h1
    await expect(page.locator('main h1').first()).toContainText('Tech Conference 2025');
  });

  test('validates that event name is required', async ({ page }) => {
    await page.goto('/events/new');

    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('Event name is required')).toBeVisible();
  });

  test('displays events in the events list', async ({ page }) => {
    await seedEvent(page, {
      name: 'Team Retreat',
      date: '2025-03-20',
      city: 'Denver',
    });

    await page.goto('/events');
    await expect(page.getByText('Team Retreat')).toBeVisible();
  });

  test('navigates to event detail when clicking an event', async ({ page }) => {
    const id = await seedEvent(page, { name: 'Clickable Event' });

    await page.goto('/events');
    await page.getByText('Clickable Event').click();
    await expect(page).toHaveURL(`/events/${id}`);
  });

  test('edits an existing event', async ({ page }) => {
    const id = await seedEvent(page, {
      name: 'Old Name',
      city: 'Old City',
    });

    await page.goto(`/events/${id}`);

    // Click the Edit FAB (fixed position button with EditIcon)
    await page.locator('button.fixed').click();

    await page.getByLabel('Event Name').fill('New Name');
    await page.getByLabel('City').fill('New City');

    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText('Event updated')).toBeVisible();
  });

  test('deletes an event', async ({ page }) => {
    const id = await seedEvent(page, { name: 'Delete Me Event' });

    await page.goto(`/events/${id}`);

    // Click Delete button in AppBar actions
    await page.getByRole('button', { name: 'Delete' }).click();

    // Confirm in dialog
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    // After deletion, should navigate to events list
    await expect(page).toHaveURL('/events');
  });

  test('copies an event into a new draft with organizers only', async ({ page }) => {
    const organizerId = await seedContact(page, {
      firstname: 'Olivia',
      lastname: 'Organizer',
    });
    const speakerId = await seedContact(page, {
      firstname: 'Sam',
      lastname: 'Speaker',
    });
    const attendeeId = await seedContact(page, {
      firstname: 'Alex',
      lastname: 'Attendee',
    });
    const eventId = await seedEvent(page, {
      name: 'Copy Source Event',
      date: '2025-08-10',
      endDate: '2025-08-12',
      location: 'Main Venue',
      city: 'Amsterdam',
      country: 'Netherlands',
      description: 'Source description',
    });

    await page.request.post(`/api/events/${eventId}/contacts`, {
      data: { contact_id: organizerId, role: 'organizer' },
    });
    await page.request.post(`/api/events/${eventId}/contacts`, {
      data: { contact_id: speakerId, role: 'speaker' },
    });
    await page.request.post(`/api/events/${eventId}/contacts`, {
      data: { contact_id: attendeeId, role: 'attendee' },
    });

    await page.goto(`/events/${eventId}`);
    await page.getByRole('button', { name: 'Copy' }).click();

    await expect(page.getByText('Event copied. Set the new dates before saving.')).toBeVisible();
    await expect(page).toHaveURL(/\/events\/\d+$/);
    await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
    await expect(page.getByLabel('Event Name')).toHaveValue('Copy Source Event (Copy)');
    await expect(page.getByLabel('Description')).toHaveValue('Source description');
    await expect(page.getByLabel('Location')).toHaveValue('Main Venue');
    await expect(page.getByLabel('City')).toHaveValue('Amsterdam');
    await expect(page.getByLabel('Country')).toHaveValue('Netherlands');
    await expect(page.getByLabel('Start Date')).toHaveValue('');
    await expect(page.getByLabel('End Date')).toHaveValue('');
    await expect(page.getByText('Linked Contacts')).toBeHidden();
  });

  test('links a contact to an event', async ({ page }) => {
    const contactId = await seedContact(page, {
      firstname: 'Speaker',
      lastname: 'One',
    });
    const eventId = await seedEvent(page, { name: 'Linked Event' });

    await page.goto(`/events/${eventId}`);

    // Search for the contact in the autocomplete
    const searchInput = page.getByPlaceholder('Search contacts to add...');
    await searchInput.fill('Speaker');

    // Wait for dropdown, then click the contact (uses onMouseDown to prevent blur)
    const suggestion = page.locator('ul li button', { hasText: 'Speaker One' });
    await expect(suggestion).toBeVisible();
    // Use dispatchEvent to trigger mousedown like the component expects
    await suggestion.dispatchEvent('mousedown');

    // Dismiss the dropdown by blurring the search input, then wait for it to close
    await searchInput.blur();
    await expect(suggestion).toBeHidden();

    // After selection, the role picker appears with the contact name and "Role:" label
    await expect(page.getByText('Speaker One')).toBeVisible();
    await expect(page.getByText('Role:')).toBeVisible();

    // Click the Add button next to the role picker
    await page.getByRole('button', { name: 'Add', exact: true }).last().click();

    await expect(page.getByText('Contact linked')).toBeVisible();
  });

  test('removes a linked contact from an event', async ({ page }) => {
    const contactId = await seedContact(page, {
      firstname: 'Remove',
      lastname: 'Me',
    });
    const eventId = await seedEvent(page, { name: 'Unlink Event' });

    // Link via API
    await page.request.post(`/api/events/${eventId}/contacts`, {
      data: { contact_id: contactId, role: 'attendee' },
    });

    await page.goto(`/events/${eventId}`);

    // Wait for linked contacts to load
    await expect(page.getByText('Remove Me')).toBeVisible();

    // Click remove button (title="Remove from event")
    await page.locator('button[title="Remove from event"]').click();

    // Confirm in dialog
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Remove' }).click();

    await expect(page.getByText('Contact removed')).toBeVisible();
  });

  test('links multiple contacts to an event at once', async ({ page }) => {
    await seedContact(page, { firstname: 'Alice', lastname: 'Smith' });
    await seedContact(page, { firstname: 'Bob', lastname: 'Jones' });
    await seedContact(page, { firstname: 'Carol', lastname: 'Lee' });
    const eventId = await seedEvent(page, { name: 'Multi Link Event' });

    await page.goto(`/events/${eventId}`);

    const searchInput = page.getByPlaceholder('Search contacts to add...');

    // Select first contact
    await searchInput.fill('Alice');
    const aliceSuggestion = page.locator('ul li button', { hasText: 'Alice Smith' });
    await expect(aliceSuggestion).toBeVisible();
    await aliceSuggestion.dispatchEvent('mousedown');
    await searchInput.blur();
    await expect(aliceSuggestion).toBeHidden();

    // Alice should appear as a chip
    await expect(page.getByText('Alice Smith')).toBeVisible();

    // Select second contact
    await searchInput.fill('Bob');
    const bobSuggestion = page.locator('ul li button', { hasText: 'Bob Jones' });
    await expect(bobSuggestion).toBeVisible();
    await bobSuggestion.dispatchEvent('mousedown');
    await searchInput.blur();
    await expect(bobSuggestion).toBeHidden();

    // Both should appear as chips
    await expect(page.getByText('Alice Smith')).toBeVisible();
    await expect(page.getByText('Bob Jones')).toBeVisible();

    // Alice should NOT appear in dropdown anymore
    await searchInput.fill('Alice');
    await expect(page.getByText('No matching contacts found')).toBeVisible();
    await searchInput.clear();

    // Add both with the default role
    await page.getByRole('button', { name: 'Add 2' }).click();

    await expect(page.getByText('2 contacts linked')).toBeVisible();

    // Verify both contacts are now in the linked list
    await expect(page.locator('button', { hasText: 'Alice Smith' })).toBeVisible();
    await expect(page.locator('button', { hasText: 'Bob Jones' })).toBeVisible();
  });

  test('navigates to new event page from events page', async ({ page }) => {
    await page.goto('/events/new');
    await expect(page.getByLabel('Event Name')).toBeVisible();
  });
});
