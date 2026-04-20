import { test, expect, seedContact, seedEvent, seedTag, assignTag, linkContactToEvent } from './helpers';

test.describe('Network Page', () => {
  test('finds connected people through a shared tag and event', async ({ page }) => {
    const aliceId = await seedContact(page, {
      firstname: 'Alice',
      lastname: 'Chen',
      company: 'Orbit Labs',
    });
    const graceId = await seedContact(page, {
      firstname: 'Grace',
      lastname: 'Park',
      company: 'Orbit Labs',
    });
    const vipTagId = await seedTag(page, 'VIP');
    const launchEventId = await seedEvent(page, { name: 'Launch Day' });

    await assignTag(page, aliceId, vipTagId);
    await assignTag(page, graceId, vipTagId);
    await linkContactToEvent(page, launchEventId, graceId, 'speaker');

    await page.goto('/network');

    await expect(page.getByTestId('network-graph')).toBeVisible();

    await page.getByPlaceholder('Search...').fill('VIP');

    await expect(page.getByRole('heading', { name: 'VIP' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Alice Chen/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Grace Park/ })).toBeVisible();

    await page.getByRole('button', { name: /Grace Park/ }).click();
    await expect(page.getByRole('heading', { name: 'Grace Park' })).toBeVisible();

    await page.getByRole('button', { name: 'Open detail' }).click();
    await expect(page).toHaveURL(`/contacts/${graceId}`);
  });

  test('can expand the graph workspace', async ({ page }) => {
    const adaId = await seedContact(page, {
      firstname: 'Ada',
      lastname: 'Lovelace',
      company: 'Analytical Engines',
    });
    const alanId = await seedContact(page, {
      firstname: 'Alan',
      lastname: 'Turing',
      company: 'Analytical Engines',
    });
    const foundersTagId = await seedTag(page, 'Founders');

    await assignTag(page, adaId, foundersTagId);
    await assignTag(page, alanId, foundersTagId);

    await page.goto('/network');

    const graph = page.getByTestId('network-graph');
    await expect(graph).toBeVisible();

    const collapsedBox = await graph.boundingBox();
    expect(collapsedBox).not.toBeNull();

    await page.getByRole('button', { name: 'Expand', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Collapse' })).toBeVisible();

    const expandedBox = await graph.boundingBox();
    expect(expandedBox).not.toBeNull();
    expect(expandedBox!.height).toBeGreaterThan(collapsedBox!.height);

    await expect(page.getByLabel('Reset focus')).toBeVisible();
    await expect(page.getByLabel('Reset layout')).toBeVisible();
  });
});
