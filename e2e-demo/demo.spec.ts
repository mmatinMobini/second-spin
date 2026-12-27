import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const { version: appVersion } = JSON.parse(
  readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
) as { version: string };

const DEMO_BASE = '/second-spin/';
const photo = fileURLToPath(new URL('../e2e/fixtures/record-player.png', import.meta.url));
const seller = {
  name: 'Robin Vale',
  email: `robin.demo.${Date.now()}@example.com`,
  password: 'spin-the-ring-2026',
};
const findTitle = 'Teal portable record player';
const findDescription =
  'Portable suitcase record player in deep teal. The belt was replaced last month, it sounds warm and it comes with the original dust cover.';

function trackBrowserIssues(page: import('@playwright/test').Page) {
  const pageErrors: string[] = [];
  const apiRequests: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
  });
  return { pageErrors, apiRequests };
}

test.describe('browser-only demo (GitHub Pages build)', () => {
  test('the showroom, seeds and assets load under the project Pages path without calling an API', async ({ page }) => {
    const { pageErrors, apiRequests } = trackBrowserIssues(page);

    await page.goto(DEMO_BASE);
    await expect(page).toHaveURL(/\/second-spin\/#\/showroom$/);
    await expect(page.locator('.demo-bar')).toContainText('Browser demo');
    await expect(page.locator('.demo-bar')).toContainText('stay in this browser');
    await expect(page.locator('.demo-bar')).toContainText('Checkout is simulated');
    await expect(page.locator('.site-footer .footer-version')).toHaveText(`v${appVersion}`);

    // The favicon and the seed illustrations resolve under /second-spin/.
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', `${DEMO_BASE}favicon.svg`);
    expect((await page.request.get(`${DEMO_BASE}favicon.svg`)).status()).toBe(200);

    const stage = page.getByRole('region', { name: '3D showroom ring' });
    await expect(stage.locator('.stage-badge-count')).toHaveText('9 of 9 finds');
    await expect(stage.locator('.stage-meta-title')).toHaveText('Walnut & mustard bouclé lounge chair');
    await expect(stage.locator('.stage-canvas canvas, .stage-fallback').first()).toBeVisible({ timeout: 20_000 });

    const fresh = page.locator('#fresh');
    await expect(fresh.locator('.listing-card')).toHaveCount(9);
    const cover = fresh.locator('.listing-card').first().locator('img');
    await expect(cover).toHaveAttribute('src', `${DEMO_BASE}seed/chair.svg`);
    await expect
      .poll(() => cover.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0))
      .toBe(true);

    expect(apiRequests).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('sign up, list a find, buy it with demo account, keep it across reloads and reset the demo', async ({ page }) => {
    test.setTimeout(120_000);
    const { pageErrors, apiRequests } = trackBrowserIssues(page);

    // 1. A new seller signs up at the Sell gate.
    await page.goto(`${DEMO_BASE}#/sell`);
    await page.locator('.gate-card').getByRole('button', { name: 'Create an account' }).click();
    const auth = page.getByRole('dialog', { name: 'Join the market' });
    await expect(auth).toBeVisible();
    await auth.locator('#auth-name').fill(seller.name);
    await auth.locator('#auth-email').fill(seller.email);
    await auth.locator('#auth-password').fill(seller.password);
    await auth.getByRole('button', { name: 'Create my account' }).click();
    await expect(auth).toBeHidden();

    // 2. Lists a find with a real photo upload (stored as a compressed data URL).
    const form = page.getByRole('form', { name: 'List a find' });
    await expect(form).toBeVisible();
    await form.locator('#listing-photos').setInputFiles(photo);
    await expect(form.locator('.photo-tile')).toHaveCount(1);
    await form.locator('#listing-title').fill(findTitle);
    await form.locator('label.category-option').filter({ hasText: 'Music' }).click();
    await form.locator('label.condition-option').filter({ hasText: 'Well loved' }).click();
    await form.locator('#listing-price').fill('64.50');
    await form.locator('#listing-location').fill('Austin, TX');
    await form.locator('#listing-description').fill(findDescription);
    await form.getByRole('button', { name: 'Put it on the ring' }).click();

    await expect(page).toHaveURL(/\/second-spin\/#\/showroom$/);
    await expect(page.locator('.toast-region')).toContainText(`“${findTitle}” is live on the ring!`);
    const stage = page.getByRole('region', { name: '3D showroom ring' });
    await expect(stage.locator('.stage-meta-title')).toHaveText(findTitle);
    await expect(stage.locator('.stage-meta-index')).toHaveText('01 / 10');
    await expect(stage.locator('.stage-badge-count')).toHaveText('10 of 10 finds');

    const fresh = page.locator('#fresh');
    await expect(fresh.locator('.listing-card')).toHaveCount(10);
    const firstCard = fresh.locator('.listing-card').first();
    await expect(firstCard.locator('.listing-card-title')).toHaveText(findTitle);
    const cover = firstCard.locator('img');
    await expect(cover).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
    await expect
      .poll(() => cover.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0))
      .toBe(true);

    // 3. Reload: the session and the listing survive in localStorage.
    await page.reload();
    await expect(page.locator('.site-header').getByRole('button', { name: `Open ${seller.name}'s stall` })).toBeVisible();
    await expect(stage.locator('.stage-meta-title')).toHaveText(findTitle);
    await expect(stage.locator('.stage-badge-count')).toHaveText('10 of 10 finds');

    // 4. Sign out, then sign in with the one-click demo account.
    await page.locator('.site-header').getByRole('button', { name: `Open ${seller.name}'s stall` }).click();
    await expect(page).toHaveURL(/#\/account$/);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/#\/showroom$/);
    await expect(page.locator('.site-header').getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();

    await page.locator('.site-header').getByRole('button', { name: 'Sign in', exact: true }).click();
    const signIn = page.getByRole('dialog', { name: 'Welcome back' });
    await signIn.getByRole('button', { name: 'Sign in as demo' }).click();
    await expect(signIn).toBeHidden();
    await expect(page.locator('.toast-region')).toContainText('Welcome, Maya!');

    // 5. The demo buyer claims the new find through simulated checkout.
    await fresh.getByRole('button', { name: findTitle }).click();
    const detail = page.getByRole('dialog', { name: findTitle });
    await expect(detail.locator('.detail-gallery-image')).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
    await detail.getByRole('button', { name: 'Add to bag · $64.50' }).click();
    const cart = page.locator('.cart-drawer');
    await expect(cart).toBeVisible();
    await cart.getByRole('button', { name: 'Checkout · $64.50' }).click();

    const success = page.getByRole('dialog', { name: 'Off to their second spin.' });
    await expect(success).toBeVisible();
    await expect(success.locator('.order-receipt-title')).toHaveText(findTitle);
    await expect(success.locator('.order-receipt-total')).toContainText('$64.50');
    await success.getByRole('button', { name: 'View my purchases' }).click();
    const purchases = page.locator('#account-panel-purchases');
    await expect(purchases.locator('.order-card')).toHaveCount(1);
    await expect(purchases.locator('.order-item-title')).toHaveText(findTitle);

    // 6. The sold find left the ring; the order and session survive a reload.
    await page
      .locator('.site-header')
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('button', { name: 'Showroom' })
      .click();
    await expect(stage.locator('.stage-badge-count')).toHaveText('9 of 9 finds');
    await expect(fresh.locator('.listing-card')).toHaveCount(9);
    await expect(fresh.getByRole('button', { name: findTitle })).toHaveCount(0);

    await page.reload();
    await expect(page.locator('.site-header').getByRole('button', { name: "Open Maya Chen's stall" })).toBeVisible();
    await expect(stage.locator('.stage-badge-count')).toHaveText('9 of 9 finds');
    await page.locator('.site-header').getByRole('button', { name: "Open Maya Chen's stall" }).click();
    await page.getByRole('tab', { name: /Purchases/ }).click();
    await expect(page.locator('#account-panel-purchases .order-item-title')).toHaveText(findTitle);

    // 7. Reset demo data wipes everything local and re-seeds the showroom as a guest.
    await page.locator('.demo-bar-reset').click();
    await expect(page).toHaveURL(/\/second-spin\/#\/showroom$/);
    await expect(page.locator('.demo-bar')).toBeVisible();
    await expect(page.locator('.site-header').getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await expect(stage.locator('.stage-badge-count')).toHaveText('9 of 9 finds');
    await expect(fresh.locator('.listing-card')).toHaveCount(9);
    await expect(fresh.getByRole('button', { name: findTitle })).toHaveCount(0);
    // The demo account still works against the fresh seed data.
    await page.locator('.site-header').getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('dialog', { name: 'Welcome back' }).getByRole('button', { name: 'Sign in as demo' }).click();
    await expect(page.locator('.site-header').getByRole('button', { name: "Open Maya Chen's stall" })).toBeVisible();

    expect(apiRequests).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
