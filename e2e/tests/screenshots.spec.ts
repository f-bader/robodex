/**
 * Capture screenshots of key Robodex pages in desktop and mobile viewports.
 *
 * Usage:
 *   cd e2e && npx playwright test screenshots.ts
 *
 * Requires both backend (port 3000) and frontend (port 5173) to be running
 * with AUTH_BYPASS=true and sample data seeded.
 */
import { test, type Page } from '@playwright/test';
import path from 'path';

const SCREENSHOTS_DIR = path.join(__dirname, '../../docs/screenshots');

const DESKTOP = { width: 1280, height: 720 };
const MOBILE = { width: 390, height: 844 };

interface ScreenshotDef {
  name: string;
  path: string;
  /** Optional setup before taking the screenshot */
  setup?: (page: Page) => Promise<void>;
  /** Selector to wait for before taking the screenshot */
  waitFor?: string;
}

const pages: ScreenshotDef[] = [
  {
    name: 'home',
    path: '/',
    waitFor: '[data-testid="search-input"], input[placeholder*="Search"]',
  },
  {
    name: 'contacts',
    path: '/contacts',
    waitFor: 'a[href*="/contacts/"]',
  },
  {
    name: 'contact-detail',
    path: '', // resolved dynamically
    setup: async (page) => {
      // Find the first contact with tags for a richer screenshot
      const resp = await page.request.get('/api/contacts');
      const body = await resp.json();
      const contact = body.contacts.find((c: any) => c.tags?.length > 0 && c.notes_count > 0) || body.contacts[0];
      await page.goto(`/contacts/${contact.id}`);
    },
    waitFor: 'h1, h2, [class*="text-2xl"], [class*="text-xl"]',
  },
  {
    name: 'events',
    path: '/events',
    waitFor: 'a[href*="/events/"]',
  },
  {
    name: 'event-detail',
    path: '',
    setup: async (page) => {
      const resp = await page.request.get('/api/events');
      const body = await resp.json();
      const event = body[0] || body.events?.[0];
      if (event) {
        await page.goto(`/events/${event.id}`);
      }
    },
    waitFor: 'h1, h2, [class*="text-2xl"], [class*="text-xl"]',
  },
  {
    name: 'settings',
    path: '/settings',
    waitFor: 'text=Settings',
  },
];

async function takeScreenshot(page: Page, name: string, viewport: { width: number; height: number }, suffix: string) {
  await page.setViewportSize(viewport);
  // Small delay for layout to settle after resize
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(SCREENSHOTS_DIR, `${name}-${suffix}.png`),
    fullPage: false,
  });
}

async function capturePages(page: Page, defs: ScreenshotDef[], prefix: string) {
  for (const def of defs) {
    // Navigate
    if (def.setup) {
      await def.setup(page);
    } else {
      await page.goto(def.path);
    }

    // Wait for content
    if (def.waitFor) {
      try {
        await page.waitForSelector(def.waitFor, { timeout: 10000 });
      } catch {
        // Page might have loaded differently, continue anyway
      }
    }

    // Wait for any animations/loading to settle
    await page.waitForTimeout(1000);

    const name = prefix ? `${def.name}-${prefix}` : def.name;

    // Desktop screenshot
    await takeScreenshot(page, name, DESKTOP, 'desktop');

    // Mobile screenshot
    await takeScreenshot(page, name, MOBILE, 'mobile');
  }
}

test('capture light mode screenshots', async ({ page }) => {
  test.setTimeout(120000);
  await capturePages(page, pages, '');
});

test('capture dark mode screenshots', async ({ page }) => {
  test.setTimeout(120000);

  // Enable dark mode via localStorage before navigating
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('theme', 'dark'));
  await page.reload();
  await page.waitForTimeout(500);

  // Capture a subset of pages in dark mode
  const darkPages = pages.filter(p => ['home', 'contacts', 'contact-detail'].includes(p.name));
  await capturePages(page, darkPages, 'dark');
});
