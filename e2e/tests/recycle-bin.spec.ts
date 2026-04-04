import { test, expect, seedContact } from './helpers';

test.describe('Recycle Bin', () => {
  test('shows empty recycle bin', async ({ page }) => {
    await page.goto('/recycle-bin');
    await expect(page.getByText('Recycle bin is empty')).toBeVisible();
  });

  test('deleted contact appears in recycle bin', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'Recycled',
      lastname: 'Contact',
    });

    // Soft-delete via API
    await page.request.delete(`/api/contacts/${id}`);

    await page.goto('/recycle-bin');
    await expect(page.getByText('Recycled Contact')).toBeVisible();
  });

  test('restores a contact from recycle bin', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'Restore',
      lastname: 'Me',
    });

    // Soft-delete via API
    await page.request.delete(`/api/contacts/${id}`);

    await page.goto('/recycle-bin');
    await expect(page.getByText('Restore Me')).toBeVisible();

    // Click Restore
    await page.getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText('Contact restored')).toBeVisible();

    // Recycle bin should be empty
    await expect(page.getByText('Recycle bin is empty')).toBeVisible();

    // Contact should appear in contacts list again
    await page.goto('/contacts');
    await expect(page.getByText('Restore Me')).toBeVisible();
  });

  test('permanently deletes a contact from recycle bin', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'Permanent',
      lastname: 'Delete',
    });

    // Soft-delete via API
    await page.request.delete(`/api/contacts/${id}`);

    await page.goto('/recycle-bin');
    await expect(page.getByText('Permanent Delete')).toBeVisible();

    // Click the delete forever button
    await page.locator('button[title="Delete forever"]').click();

    // Confirm in dialog
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete Forever' }).click();

    await expect(page.getByText('Contact permanently deleted')).toBeVisible();
    await expect(page.getByText('Recycle bin is empty')).toBeVisible();
  });

  test('recycle bin info text is displayed', async ({ page }) => {
    await page.goto('/recycle-bin');
    await expect(
      page.getByText('Deleted contacts are kept for 90 days before being permanently deleted.')
    ).toBeVisible();
  });
});
