import { test, expect, seedContact } from './helpers';

test.describe('Search', () => {
  test('searches contacts from home page', async ({ page }) => {
    await seedContact(page, {
      firstname: 'Searchable',
      lastname: 'Person',
      company: 'SearchCo',
    });

    await page.goto('/');

    const searchInput = page.getByPlaceholder('Search contacts...');
    await searchInput.fill('Searchable');

    // Wait for search results dropdown
    await expect(page.getByText('Searchable Person')).toBeVisible();
  });

  test('shows no results message for unmatched search', async ({ page }) => {
    await page.goto('/');

    const searchInput = page.getByPlaceholder('Search contacts...');
    await searchInput.fill('zzzznonexistent');

    await expect(page.getByText(/No contacts found/)).toBeVisible();
  });

  test('clicking a search result navigates to contact detail', async ({ page }) => {
    const id = await seedContact(page, {
      firstname: 'ClickSearch',
      lastname: 'Result',
    });

    await page.goto('/');
    await page.getByPlaceholder('Search contacts...').fill('ClickSearch');

    // Click the result
    await page.getByText('ClickSearch Result').click();
    await expect(page).toHaveURL(`/contacts/${id}`);
  });

  test('searches contacts by company name', async ({ page }) => {
    await seedContact(page, {
      firstname: 'Company',
      lastname: 'Worker',
      company: 'UniqueCompanyName',
    });

    await page.goto('/');
    await page.getByPlaceholder('Search contacts...').fill('UniqueCompanyName');
    await expect(page.getByText('Company Worker')).toBeVisible();
  });

  test('searches contacts by email', async ({ page }) => {
    await seedContact(page, {
      firstname: 'Email',
      lastname: 'Searcher',
      email: 'unique-search-test@example.com',
    });

    await page.goto('/');
    await page.getByPlaceholder('Search contacts...').fill('unique-search-test');
    await expect(page.getByText('Email Searcher')).toBeVisible();
  });
});
