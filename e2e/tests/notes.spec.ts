import { test, expect, seedContact } from './helpers';

test.describe('Notes', () => {
  test('adds a note to a contact', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'Notes',
      lastname: 'Tester',
    });

    await page.goto(`/contacts/${id}`);

    // Type a note
    await page.getByPlaceholder('Write a note...').fill('This is my first note');

    // Click the Add button (in the notes section)
    await page.getByRole('button', { name: 'Add', exact: true }).click();

    await expect(page.getByText('Note added')).toBeVisible();
    await expect(page.getByText('This is my first note')).toBeVisible();
  });

  test('edits an existing note', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'EditNote',
      lastname: 'Person',
    });

    // Add note via API
    await page.request.post(`/api/contacts/${id}/notes`, {
      data: { content: 'Original note content' },
    });

    await page.goto(`/contacts/${id}`);
    await expect(page.getByText('Original note content')).toBeVisible();

    // The Edit button is hidden (opacity-0) and shows on group-hover
    const noteGroup = page.locator('.group', { hasText: 'Original note content' });
    await noteGroup.hover();
    // Click the Edit button within the note's group (force because of opacity-0)
    await noteGroup.getByRole('button', { name: 'Edit' }).click({ force: true });

    // The note should now show an inline editing textarea
    // The editing textarea is the second textarea on the page (first is "Write a note...")
    const editTextarea = page.locator('textarea').nth(1);
    await editTextarea.fill('Updated note content');
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText('Note updated')).toBeVisible();
    await expect(page.getByText('Updated note content')).toBeVisible();
  });

  test('deletes a note', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'DeleteNote',
      lastname: 'Person',
    });

    // Add note via API
    await page.request.post(`/api/contacts/${id}/notes`, {
      data: { content: 'Note to delete' },
    });

    await page.goto(`/contacts/${id}`);
    await expect(page.getByText('Note to delete')).toBeVisible();

    // Hover and click Delete (force click since it has opacity-0)
    const noteGroup = page.locator('.group', { hasText: 'Note to delete' });
    await noteGroup.hover();
    await noteGroup.getByRole('button', { name: 'Delete' }).click({ force: true });

    // Confirm in dialog
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('Note deleted')).toBeVisible();
  });

  test('shows empty notes message when no notes exist', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'Empty',
      lastname: 'Notes',
    });

    await page.goto(`/contacts/${id}`);
    await expect(page.getByText('No notes yet')).toBeVisible();
  });

  test('adds multiple notes and displays them all', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'Multi',
      lastname: 'Notes',
    });

    await page.goto(`/contacts/${id}`);

    // Add first note
    await page.getByPlaceholder('Write a note...').fill('First note');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('Note added')).toBeVisible();

    // Add second note
    await page.getByPlaceholder('Write a note...').fill('Second note');
    await page.getByRole('button', { name: 'Add', exact: true }).click();

    // Both should be visible
    await expect(page.getByText('First note')).toBeVisible();
    await expect(page.getByText('Second note')).toBeVisible();
  });
});
