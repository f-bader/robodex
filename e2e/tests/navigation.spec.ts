import { test, expect } from './helpers';

test.describe('Navigation', () => {
  test('desktop nav shows all 6 items in AppBar', async ({ page }) => {
    // The home page does NOT render AppBar, so navigate to /contacts which does
    await page.goto('/contacts');
    const headerNav = page.locator('header nav');
    await expect(headerNav).toBeVisible();
    await expect(headerNav.getByRole('button', { name: 'Home' })).toBeVisible();
    await expect(headerNav.getByRole('button', { name: 'Contacts' })).toBeVisible();
    await expect(headerNav.getByRole('button', { name: 'Network' })).toBeVisible();
    await expect(headerNav.getByRole('button', { name: 'Events' })).toBeVisible();
    await expect(headerNav.getByRole('button', { name: 'Insights' })).toBeVisible();
    await expect(headerNav.getByRole('button', { name: 'Settings' })).toBeVisible();
  });

  test('navigates to contacts page via AppBar nav', async ({ page }) => {
    await page.goto('/events');
    await page.locator('header nav').getByRole('button', { name: 'Contacts' }).click();
    await expect(page).toHaveURL('/contacts');
  });

  test('navigates to events page via AppBar nav', async ({ page }) => {
    await page.goto('/contacts');
    await page.locator('header nav').getByRole('button', { name: 'Events' }).click();
    await expect(page).toHaveURL('/events');
  });

  test('navigates to network page via AppBar nav', async ({ page }) => {
    await page.goto('/contacts');
    await page.locator('header nav').getByRole('button', { name: 'Network' }).click();
    await expect(page).toHaveURL('/network');
  });

  test('navigates to insights page via AppBar nav', async ({ page }) => {
    await page.goto('/contacts');
    await page.locator('header nav').getByRole('button', { name: 'Insights' }).click();
    await expect(page).toHaveURL('/insights');
  });

  test('navigates to settings page via AppBar nav', async ({ page }) => {
    await page.goto('/contacts');
    await page.locator('header nav').getByRole('button', { name: 'Settings' }).click();
    await expect(page).toHaveURL('/settings');
  });

  test('navigates back to home via AppBar nav', async ({ page }) => {
    await page.goto('/contacts');
    await page.locator('header nav').getByRole('button', { name: 'Home' }).click();
    await expect(page).toHaveURL('/');
  });
});
