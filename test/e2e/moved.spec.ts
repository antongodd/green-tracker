import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { contrastFailures, settled, signUp, textBoxes } from './helpers';

// D102: our own address. Once the move's second step is on, the old address answers /api/auth/me with `movedTo`, and
// the app shows We've moved there every time (a Home Screen icon always opens the address it was made with): the new
// address to copy, four steps, and, only as an option, Set a new password (signed out: Sign in with Face ID first).
// The test servers never move, so `movedTo` is added to their answer; GT Dev shows the screen with ?moved.
const TO = 'https://app.greentracker.app';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const WORDS = '.moved .inst-name, .moved h1, .moved .lead, .inst-steps b, .inst-n, .inst-url, .moved .btn';
const axe = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`);

/** The old address, moved: every /api/auth/me answer carries `movedTo` (and `site`, to be GT Dev). */
async function moved(page: Page, extra: Record<string, unknown> = { movedTo: TO }) {
  await page.route('**/api/auth/me', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), ...extra } });
  });
}

const steps = (page: Page) => page.locator('.inst-steps li').evaluateAll((ls) => ls.map((l) => (l as HTMLElement).innerText.replace(/\s+/g, ' ').trim()));

test('signed in on the old address: We’ve moved, the address to copy, the steps, and Set a new password only as an option', async ({ browser }) => {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  await signUp(page, `mv${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`);
  await moved(page);
  await page.goto('/strainz');
  await expect(page.getByRole('heading', { name: 'We’ve moved' })).toBeVisible();
  await expect(page.locator('.tabs')).toHaveCount(0); // nothing else of the app
  await expect(page.locator('.inst-url')).toHaveText('app.greentracker.app');
  expect(await steps(page)).toEqual([
    '1 Open Safari and paste the address.',
    '2 It shows you how to add it to your Home Screen.',
    '3 Sign in with your email and password, then turn Face ID back on in Settings.',
    '4 Delete this old icon.',
  ]);
  await expect(page.locator('.moved-password')).toContainText('Not sure of your password? You’ll need it to sign in at the new address.');
  await settled(page);
  expect(await axe(page)).toEqual([]);
  expect(await contrastFailures(page, await textBoxes(page, WORDS))).toEqual([]);

  await page.getByRole('button', { name: 'Copy the new address' }).click();
  await expect(page.getByRole('button', { name: 'Copied. Now open Safari' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(TO);

  // The password screen opens from it, and Back comes back to it.
  await page.getByRole('button', { name: 'Set a new password' }).click();
  await expect(page.getByLabel('New password', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/more\/password$/);
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { name: 'We’ve moved' })).toBeVisible();
  await context.close();
});

test('signed out on the old address: Sign in with Face ID first, to set a new password', async ({ page }) => {
  await moved(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'We’ve moved' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Set a new password' })).toHaveCount(0);
  await expect(page.locator('.moved-password')).toContainText('Forgotten your password?');
  await expect(page.getByRole('button', { name: 'Sign in with Face ID' })).toBeVisible();
  await settled(page);
  expect(await axe(page)).toEqual([]);
});

test('in Safari on an iPhone, We’ve moved comes before the Home Screen steps, and fits with the password button in reach', async ({ browser }) => {
  const context = await browser.newContext({ userAgent: IPHONE, viewport: { width: 390, height: 664 }, hasTouch: true });
  const page = await context.newPage();
  await moved(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'We’ve moved' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'First, put Green Tracker on your Home Screen' })).toHaveCount(0);
  await settled(page);
  // Nothing wider than the screen; the Face ID button can be scrolled to and seen whole.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const button = page.getByRole('button', { name: 'Sign in with Face ID' });
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeInViewport({ ratio: 1 });
  await context.close();
});

test('GT Dev shows it with ?moved, until Close the preview; the live site never does', async ({ page }) => {
  await moved(page, { site: 'dev' });
  await page.goto('/?moved');
  await expect(page.getByRole('heading', { name: 'We’ve moved' })).toBeVisible();
  await expect(page.locator('.inst-url')).toHaveText('app.greentracker.app');
  await page.getByRole('button', { name: 'Close the preview' }).click();
  await expect(page.getByRole('heading', { name: 'We’ve moved' })).toHaveCount(0);
  await expect(page).toHaveURL(/\/signin$/);

  // The live site (no `site: 'dev'`): ?moved does nothing.
  await page.unrouteAll();
  await page.goto('/?moved');
  await expect(page).toHaveURL(/\/signin$/);
  await expect(page.locator('main')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'We’ve moved' })).toHaveCount(0);
});
