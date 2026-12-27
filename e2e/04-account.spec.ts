import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, type APIRequestContext } from '@playwright/test';
import type { AuthResponse, Listing, Order } from '../shared/types';

const photo = fileURLToPath(new URL('./fixtures/record-player.png', import.meta.url));
const PASSWORD = 'spin-the-ring-2026';
const runId = Date.now();

interface NewListing {
  title: string;
  description: string;
  priceCents: string;
  category: string;
  condition: string;
  location: string;
}

async function register(api: APIRequestContext, name: string, email: string): Promise<AuthResponse> {
  const response = await api.post('/api/auth/register', { data: { name, email, password: PASSWORD } });
  expect(response.status()).toBe(201);
  return (await response.json()) as AuthResponse;
}

async function createListing(
  api: APIRequestContext,
  token: string,
  fields: NewListing,
): Promise<Listing> {
  const response = await api.post('/api/listings', {
    headers: { Authorization: `Bearer ${token}` },
    multipart: {
      ...fields,
      images: { name: 'record-player.png', mimeType: 'image/png', buffer: fs.readFileSync(photo) },
    },
  });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { listing: Listing }).listing;
}

test.describe('my stall', () => {
  test('a signed-out visitor is invited to sign in', async ({ page }) => {
    await page.goto('/#/account');
    const gate = page.locator('.gate-card');
    await expect(gate).toContainText('Sign in to visit your stall.');
    await gate.getByRole('button', { name: 'Sign in', exact: true }).click();
    const auth = page.getByRole('dialog', { name: 'Welcome back' });
    await expect(auth).toBeVisible();
    await expect(auth.getByRole('note')).toContainText('Sign in to visit your stall');
    await page.keyboard.press('Escape');
    await expect(auth).toBeHidden();
  });

  test('a seller signs in, marks a listing sold, relists it, removes it, and sees order-backed sales locked', async ({
    page,
    request,
  }) => {
    // Arrange two listings through the API; a buyer claims the second one.
    const seller = await register(request, 'Robin Vale', `robin.account.${runId}@example.com`);
    const buyer = await register(request, 'Sam Buyer', `sam.account.${runId}@example.com`);

    const lampTitle = 'Brass reading lamp';
    const potTitle = 'Ceramic herb planter';
    const lamp = await createListing(request, seller.token, {
      title: lampTitle,
      description: 'A warm brass reading lamp with a weighted base and a new fabric cord. Rewired last winter.',
      priceCents: '3200',
      category: 'home',
      condition: 'good',
      location: 'Denver, CO',
    });
    const pot = await createListing(request, seller.token, {
      title: potTitle,
      description: 'Hand-thrown ceramic planter in a soft sage glaze with a matching saucer. No chips or cracks.',
      priceCents: '2600',
      category: 'home',
      condition: 'like-new',
      location: 'Denver, CO',
    });

    const orderResponse = await request.post('/api/orders', {
      headers: { Authorization: `Bearer ${buyer.token}` },
      data: { listingIds: [pot.id] },
    });
    expect(orderResponse.status()).toBe(201);
    const order = ((await orderResponse.json()) as { order: Order }).order;
    expect(order.items[0].listingId).toBe(pot.id);

    // Sign in through the UI.
    await page.goto('/');
    await page.locator('.site-header').getByRole('button', { name: 'Sign in', exact: true }).click();
    const auth = page.getByRole('dialog', { name: 'Welcome back' });
    await expect(auth).toBeVisible();
    await auth.locator('#auth-email').fill(seller.user.email);
    await auth.locator('#auth-password').fill(PASSWORD);
    await auth.locator('.auth-form').getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(auth).toBeHidden();
    await expect(page.locator('.toast-region')).toContainText('Welcome, Robin!');

    // Open My stall from the header chip.
    await page.locator('.site-header').getByRole('button', { name: "Open Robin Vale's stall" }).click();
    await expect(page).toHaveURL(/#\/account$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Robin’s');
    await expect(page.getByRole('tab', { name: /My listings/ })).toHaveAttribute('aria-selected', 'true');

    const rows = page.locator('.stall-row');
    await expect(rows).toHaveCount(2);
    const lampRow = rows.filter({ hasText: lampTitle });
    const potRow = rows.filter({ hasText: potTitle });

    // The order-backed listing is kept for the buyer's records and has no actions.
    await expect(potRow.locator('.status-pill')).toHaveText('Sold via order');
    await expect(potRow.locator('.stall-note')).toContainText('Kept for your buyer’s records');
    await expect(potRow.getByRole('button')).toHaveCount(0);

    // The live listing can be marked sold...
    await expect(lampRow.locator('.status-pill')).toHaveText('Active');
    await expect(page.locator('.stat-active dd')).toHaveText('1');
    await expect(page.locator('.stat-sold dd')).toHaveText('1');
    await lampRow.getByRole('button', { name: 'Mark as sold' }).click();
    await expect(lampRow.locator('.status-pill')).toHaveText('Sold');
    await expect(page.locator('.toast-region')).toContainText(
      `“${lampTitle}” is marked as sold and has left the ring.`,
    );
    await expect(lampRow.getByRole('button', { name: 'Relist' })).toBeVisible();
    await expect(page.locator('.stat-active dd')).toHaveText('0');
    await expect(page.locator('.stat-sold dd')).toHaveText('2');

    const afterSold = (await (await request.get('/api/listings')).json()) as { listings: Listing[] };
    expect(afterSold.listings.some((item) => item.id === lamp.id)).toBe(false);

    // ...and brought back with Relist.
    await lampRow.getByRole('button', { name: 'Relist' }).click();
    await expect(lampRow.locator('.status-pill')).toHaveText('Active');
    await expect(page.locator('.toast-region')).toContainText(`“${lampTitle}” is back on the ring.`);
    await expect(lampRow.getByRole('button', { name: 'Mark as sold' })).toBeVisible();
    await expect(page.locator('.stat-active dd')).toHaveText('1');
    await expect(page.locator('.stat-sold dd')).toHaveText('1');

    // Tabs work with the keyboard; this seller has not bought anything yet.
    const listingsTab = page.getByRole('tab', { name: /My listings/ });
    const purchasesTab = page.getByRole('tab', { name: /Purchases/ });
    await purchasesTab.click();
    await expect(purchasesTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#account-panel-purchases')).toContainText('No finds claimed yet');
    await purchasesTab.press('ArrowLeft');
    await expect(listingsTab).toHaveAttribute('aria-selected', 'true');
    await expect(listingsTab).toBeFocused();
    await expect(page.locator('#account-panel-listings')).toBeVisible();

    // Removing asks for confirmation first.
    await lampRow.getByRole('button', { name: 'Remove' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Remove this listing?' });
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText(lampTitle);
    await confirm.getByRole('button', { name: 'Keep it' }).click();
    await expect(confirm).toBeHidden();
    await expect(lampRow).toHaveCount(1);

    await lampRow.getByRole('button', { name: 'Remove' }).click();
    await confirm.getByRole('button', { name: 'Remove listing' }).click();
    await expect(confirm).toBeHidden();
    await expect(page.locator('.toast-region')).toContainText(`“${lampTitle}” was removed from the market.`);
    await expect(lampRow).toHaveCount(0);
    await expect(potRow).toHaveCount(1);
    await expect(page.locator('.stat-active dd')).toHaveText('0');

    // The removed listing is gone from the market for good.
    const market = (await (await request.get('/api/listings')).json()) as { listings: Listing[] };
    expect(market.listings.some((item) => item.id === lamp.id)).toBe(false);
    expect(market.listings.some((item) => item.id === pot.id)).toBe(false);

    // Signing out returns to the showroom as a guest.
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/#\/showroom$/);
    await expect(page.locator('.toast-region')).toContainText('Signed out. See you at the next spin.');
    await expect(page.locator('.site-header').getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  });
});
