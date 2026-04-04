import { test, expect, seedContact } from './helpers';

test.describe('Tags and Attributes', () => {
  test('adds a tag to a contact during creation', async ({ page }) => {
    await page.goto('/contacts/new');

    await page.getByLabel('First Name').fill('Tagged');
    await page.getByLabel('Last Name').fill('Contact');

    // Add a tag by typing and pressing Enter (creates new tag)
    const tagInput = page.getByPlaceholder('Add tag...');
    await tagInput.fill('VIP');
    await tagInput.press('Enter');

    // Wait for tag chip to appear
    await expect(page.getByText('VIP').first()).toBeVisible();

    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('Contact created')).toBeVisible();

    // Tag should be visible on the contact detail page (appears in hero and tags card)
    await expect(page.getByText('VIP').first()).toBeVisible();
  });

  test('adds an attribute to a contact during creation', async ({ page }) => {
    await page.goto('/contacts/new');

    await page.getByLabel('First Name').fill('Attributed');
    await page.getByLabel('Last Name').fill('Person');

    // Add an attribute by typing and pressing Enter
    const attrInput = page.getByPlaceholder('Add personal attribute...');
    await attrInput.fill('Loves Coffee');
    await attrInput.press('Enter');

    await expect(page.getByText('Loves Coffee').first()).toBeVisible();

    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('Contact created')).toBeVisible();
    await expect(page.getByText('Loves Coffee')).toBeVisible();
  });

  test('removes a tag from a contact in edit mode', async ({ page }) => {
    // Create contact with tag via API
    const contactId = await seedContact(page, {
      firstname: 'HasTag',
      lastname: 'Person',
    });

    // Create tag and assign it
    const tagResp = await page.request.post('/api/tags', {
      data: { name: 'RemoveMe' },
    });
    const tag = await tagResp.json();
    await page.request.post(`/api/contacts/${contactId}/tags`, {
      data: { tag_id: tag.id },
    });

    await page.goto(`/contacts/${contactId}`);
    await page.getByRole('button', { name: 'Edit' }).click();

    // Remove the tag via the chip's remove button (aria-label="Remove RemoveMe")
    await page.getByRole('button', { name: 'Remove RemoveMe' }).click();

    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Contact updated')).toBeVisible();
  });

  test('manages tags from settings page', async ({ page }) => {
    // Create a tag via API
    await page.request.post('/api/tags', { data: { name: 'SettingsTag' } });

    await page.goto('/settings');

    // The tag should appear in the Manage Tags section
    await expect(page.getByText('SettingsTag')).toBeVisible();

    // Delete it via the chip's remove button (aria-label="Remove SettingsTag")
    await page.getByRole('button', { name: 'Remove SettingsTag' }).click();

    // Confirm in dialog
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('Tag deleted')).toBeVisible();
  });

  test('manages attributes from settings page', async ({ page }) => {
    // Create an attribute via API
    await page.request.post('/api/attributes', { data: { name: 'SettingsAttr' } });

    await page.goto('/settings');

    await expect(page.getByText('SettingsAttr')).toBeVisible();

    // Delete it via chip's remove button (aria-label="Remove SettingsAttr")
    await page.getByRole('button', { name: 'Remove SettingsAttr' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('Attribute deleted')).toBeVisible();
  });

  test('tag cloud filters contacts on contacts page', async ({ page }) => {
    // Create contacts and tags
    const id1 = await seedContact(page, { firstname: 'Alice', lastname: 'Filtered' });
    const id2 = await seedContact(page, { firstname: 'Bob', lastname: 'Unfiltered' });

    const tagResp = await page.request.post('/api/tags', { data: { name: 'FilterTag' } });
    const tag = await tagResp.json();
    await page.request.post(`/api/contacts/${id1}/tags`, { data: { tag_id: tag.id } });

    await page.goto('/contacts');

    // Both contacts should be visible
    await expect(page.getByText('Alice Filtered')).toBeVisible();
    await expect(page.getByText('Bob Unfiltered')).toBeVisible();

    // Click the tag in the tag cloud to filter
    await page.locator('button', { hasText: 'FilterTag' }).first().click();

    // Only Alice should be visible
    await expect(page.getByText('Alice Filtered')).toBeVisible();
    await expect(page.getByText('Bob Unfiltered')).not.toBeVisible();

    // Clear the filter
    await page.getByText('Clear').click();

    // Both should be visible again
    await expect(page.getByText('Alice Filtered')).toBeVisible();
    await expect(page.getByText('Bob Unfiltered')).toBeVisible();
  });
});
