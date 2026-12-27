import { test, expect } from '@playwright/test';

/**
 * These tests buy a seed listing, so they live in the second spec file: with a
 * single worker Playwright runs 01-showroom first against the untouched seeds.
 */
test.describe('demo checkout', () => {
  test('a guest adds a find, signs in mid-checkout and claims it', async ({ page }) => {
    await page.goto('/');
    const fresh = page.locator('#fresh');
    await fresh.getByRole('button', { name: '1970s rangefinder film camera' }).click();

    const detail = page.getByRole('dialog', { name: '1970s rangefinder film camera' });
    await detail.getByRole('button', { name: 'Add to bag · $135' }).click();

    const cart = page.locator('.cart-drawer');
    await expect(cart).toBeVisible();
    await expect(cart).toContainText('You’ll be asked to sign in to finish checkout.');
    await cart.getByRole('button', { name: 'Checkout · $135' }).click();

    // Checkout while signed out opens the sign-in dialog on top of the bag.
    const auth = page.getByRole('dialog', { name: 'Welcome back' });
    await expect(auth).toBeVisible();
    await expect(auth.getByRole('note')).toContainText('Sign in to claim the finds in your bag');
    await expect(page.locator('.cart-layer')).toHaveClass(/is-covered/);
    await expect(page.locator('.cart-layer')).toHaveAttribute('aria-hidden', 'true');

    await auth.getByRole('button', { name: 'Sign in as demo' }).click();

    // Signing in resumes checkout automatically and lands on the confirmation.
    const success = page.getByRole('dialog', { name: 'Off to their second spin.' });
    await expect(success).toBeVisible();
    await expect(auth).toBeHidden();
    await expect(cart).toHaveCount(0);
    await expect(success.locator('.order-receipt-title')).toHaveText('1970s rangefinder film camera');
    await expect(success.locator('.order-receipt-total')).toContainText('$135');
    await expect(success).toContainText('This was a demo checkout — no payment was taken');
    await expect(page.locator('.site-header').getByRole('button', { name: "Open Maya Chen's stall" })).toBeVisible();
    await expect(page.locator('.site-header').getByRole('button', { name: 'Open bag, empty' })).toBeVisible();

    // "View my purchases" opens My stall on the Purchases tab with the order on record.
    await success.getByRole('button', { name: 'View my purchases' }).click();
    await expect(page).toHaveURL(/#\/account$/);
    await expect(success).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Maya’s');
    const purchasesTab = page.getByRole('tab', { name: /Purchases/ });
    await expect(purchasesTab).toHaveAttribute('aria-selected', 'true');
    const purchases = page.locator('#account-panel-purchases');
    await expect(purchases.locator('.order-card')).toHaveCount(1);
    await expect(purchases.locator('.order-item-title')).toHaveText('1970s rangefinder film camera');
    await expect(purchases.locator('.order-total')).toContainText('$135');
    await expect(purchases.locator('.order-demo-note')).toHaveText('Demo order · no payment taken');

    // The claimed find has left the ring and the fresh grid.
    await page
      .locator('.site-header')
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('button', { name: 'Showroom' })
      .click();
    await expect(page).toHaveURL(/#\/showroom$/);
    const stage = page.getByRole('region', { name: '3D showroom ring' });
    await expect(stage.locator('.stage-badge-count')).toHaveText('8 of 8 finds');
    await expect(stage.locator('.stage-meta-title')).not.toHaveText('1970s rangefinder film camera');
    await expect(page.locator('#fresh .listing-card')).toHaveCount(8);
    await expect(fresh.getByRole('button', { name: '1970s rangefinder film camera' })).toHaveCount(0);
  });

  test('signing in as the seller of a bag item keeps it in the bag with an explanation', async ({ page }) => {
    await page.goto('/');
    // The orange lamp belongs to the demo account, which we sign in as below.
    await page.locator('#fresh').getByRole('button', { name: 'Orange mushroom table lamp' }).click();
    await page.locator('.detail-drawer').getByRole('button', { name: 'Add to bag · $68' }).click();

    const cart = page.locator('.cart-drawer');
    await cart.getByRole('button', { name: 'Checkout · $68' }).click();
    const auth = page.getByRole('dialog', { name: 'Welcome back' });
    await auth.getByRole('button', { name: 'Sign in as demo' }).click();
    await expect(auth).toBeHidden();

    // No order is placed: the bag stays open, explains the problem and disables checkout.
    await expect(cart).toBeVisible();
    await expect(cart.locator('.cart-alert')).toContainText('You can’t buy your own find.');
    await expect(cart.getByRole('button', { name: 'Checkout · $68' })).toBeDisabled();
    await expect(page.locator('.toast-region')).toContainText('You can’t buy your own find.');
    await expect(page.getByRole('dialog', { name: 'Off to their second spin.' })).toHaveCount(0);

    // Removing it lets the bag settle back to its empty state.
    await cart.getByRole('button', { name: 'Remove Orange mushroom table lamp from your bag' }).click();
    await expect(cart.locator('.cart-empty')).toContainText('Your bag is waiting.');
  });

  test('the bag drops finds that are no longer on the market', async ({ page }) => {
    await page.goto('/');
    // Seed a bag with one live find and one that no longer exists.
    await page.evaluate(() => {
      window.localStorage.setItem('secondspin.bag.v1', JSON.stringify(['lst_gone_forever', 'lst_seed_chair']));
    });
    await page.reload();

    await expect(page.locator('.toast-region')).toContainText(
      'One find in your bag is no longer available, so we removed it.',
    );
    await expect(page.locator('.site-header').getByRole('button', { name: 'Open bag, 1 item' })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('secondspin.bag.v1')))
      .toBe(JSON.stringify(['lst_seed_chair']));

    await page.locator('.site-header').getByRole('button', { name: 'Open bag, 1 item' }).click();
    const cart = page.locator('.cart-drawer');
    await expect(cart.locator('.cart-item-title')).toHaveText(['Walnut & mustard bouclé lounge chair']);
    // Still a guest: checkout invites sign-in instead of placing an order.
    await expect(cart.getByRole('button', { name: 'Checkout · $240' })).toBeEnabled();
    await cart.getByRole('button', { name: 'Checkout · $240' }).click();
    await expect(page.getByRole('dialog', { name: 'Welcome back' })).toBeVisible();
  });
});
