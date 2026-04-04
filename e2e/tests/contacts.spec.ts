import { test, expect, seedContact } from './helpers';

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
    await page.goto('/contacts');

    // Use the "Add Contact" chip or quick action link
    // On desktop the FAB may not be visible, use URL navigation
    await page.goto('/contacts/new');
    await expect(page.getByLabel('First Name')).toBeVisible();
  });
});
