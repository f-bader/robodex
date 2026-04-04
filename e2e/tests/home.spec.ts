import { test, expect } from './helpers';

test.describe('Home Page', () => {
  test('displays the Robodex title and search bar', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1', { hasText: 'Robodex' })).toBeVisible();
    await expect(page.getByPlaceholder('Search contacts...')).toBeVisible();
  });

  test('displays quick action chips', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Add Contact' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Event' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'All Contacts' })).toBeVisible();
    // "Events" chip -- use exact match to avoid matching "Add Event"
    await expect(page.getByRole('button', { name: 'Events', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Insights', exact: true })).toBeVisible();
  });

  test('displays stats row', async ({ page }) => {
    await page.goto('/');
    // Use exact text match to avoid matching "All Contacts" chip or nav items
    await expect(page.getByText('Contacts', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Tags', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Events', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Notes', { exact: true }).first()).toBeVisible();
  });

  test('navigates to contacts page via quick action chip', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'All Contacts' }).click();
    await expect(page).toHaveURL('/contacts');
  });

  test('navigates to add contact page via quick action chip', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Add Contact' }).click();
    await expect(page).toHaveURL('/contacts/new');
  });

  test('navigates to add event page via quick action chip', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Add Event' }).click();
    await expect(page).toHaveURL('/events/new');
  });

  test('navigates to events page via quick action chip', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Events', exact: true }).click();
    await expect(page).toHaveURL('/events');
  });

  test('navigates to insights page via quick action chip', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Insights', exact: true }).click();
    await expect(page).toHaveURL('/insights');
  });
});
