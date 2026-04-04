import { test, expect } from './helpers';

test.describe('Settings Page', () => {
  test('displays all settings sections', async ({ page }) => {
    await page.goto('/settings');

    // Use headings to identify sections
    await expect(page.getByRole('heading', { name: 'Passkeys' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Active Sessions' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Email Notifications' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Backups' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recycle Bin' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Manage Tags' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Manage Personal Attributes' })).toBeVisible();
  });

  test('creates and deletes a backup', async ({ page }) => {
    await page.goto('/settings');

    await page.getByRole('button', { name: 'Create Backup Now' }).click();
    await expect(page.getByText('Backup created')).toBeVisible();

    // A backup entry should appear with download and delete buttons
    await expect(page.locator('button[title="Download"]').first()).toBeVisible();
    await expect(page.locator('button[title="Delete backup"]').first()).toBeVisible();

    // Delete the backup
    await page.locator('button[title="Delete backup"]').first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();
  });

  test('navigates to recycle bin from settings', async ({ page }) => {
    await page.goto('/settings');

    await page.getByRole('button', { name: 'Open Recycle Bin' }).click();
    await expect(page).toHaveURL('/recycle-bin');
  });

  test('email notification toggle reveals SMTP fields', async ({ page }) => {
    await page.goto('/settings');

    // The toggle is a sr-only checkbox inside a label; click the checkbox directly
    const checkbox = page.locator('input[type="checkbox"]').first();
    await checkbox.check({ force: true });

    // SMTP fields should be visible
    await expect(page.getByLabel('SMTP Host')).toBeVisible();
    await expect(page.getByLabel('SMTP Port')).toBeVisible();
    await expect(page.getByLabel('SMTP Username')).toBeVisible();
    await expect(page.getByLabel('SMTP Password')).toBeVisible();
    await expect(page.getByLabel('From Email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save Settings' })).toBeVisible();
  });

  test('shows empty state for tags when none exist', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByText('No tags')).toBeVisible();
  });

  test('shows empty state for attributes when none exist', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByText('No personal attributes')).toBeVisible();
  });
});
