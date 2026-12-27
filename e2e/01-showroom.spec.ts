import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

// The footer shows the version from package.json, so this assertion stays true across releases.
const { version: appVersion } = JSON.parse(
  readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
) as { version: string };

test.describe('showroom & browse (guest)', () => {
  test('the hero, 3D ring and fresh finds load', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    await expect(page).toHaveTitle('Second Spin — The 3D thrift market');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Good things deserve a second spin.');
    await expect(page.getByRole('button', { name: 'Sell a find' }).first()).toBeVisible();

    const stage = page.getByRole('region', { name: '3D showroom ring' });
    await expect(stage).toBeVisible();
    await expect(stage.locator('.stage-badge-count')).toHaveText('9 of 9 finds');
    await expect(stage.locator('.stage-meta-title')).toHaveText('Walnut & mustard bouclé lounge chair');
    await expect(stage.locator('.stage-meta-price')).toHaveText('$240');
    await expect(stage.locator('.stage-meta-index')).toHaveText('01 / 09');
    // The WebGL canvas mounts inside the stage (or the stage shows its fallback if 3D is unavailable).
    await expect(stage.locator('.stage-canvas canvas, .stage-fallback').first()).toBeVisible({ timeout: 20_000 });

    const fresh = page.locator('#fresh');
    await expect(fresh.locator('.listing-card')).toHaveCount(9);
    await expect(fresh.locator('.listing-card-title').first()).toHaveText('Walnut & mustard bouclé lounge chair');
    await expect(fresh.locator('.listing-card-title').last()).toHaveText('Bundle of six bronze-age comics');

    // The running app version is shown in the footer.
    await expect(page.locator('.site-footer .footer-version')).toHaveText(`v${appVersion}`);

    expect(pageErrors).toEqual([]);
  });

  test('the ring flips between finds and filters by category', async ({ page }) => {
    await page.goto('/');
    const stage = page.getByRole('region', { name: '3D showroom ring' });
    await expect(stage.locator('.stage-meta-title')).toHaveText('Walnut & mustard bouclé lounge chair');

    await stage.getByRole('button', { name: 'Next find' }).click();
    await expect(stage.locator('.stage-meta-title')).toHaveText('1970s rangefinder film camera');
    await expect(stage.locator('.stage-meta-index')).toHaveText('02 / 09');

    await stage.getByRole('button', { name: 'Previous find' }).click();
    await expect(stage.locator('.stage-meta-title')).toHaveText('Walnut & mustard bouclé lounge chair');

    const filters = stage.locator('.stage-filters');
    const homeChip = filters.getByRole('button', { name: /^Home/ });
    await homeChip.click();
    await expect(homeChip).toHaveAttribute('aria-pressed', 'true');
    await expect(stage.locator('.stage-badge-count')).toHaveText('2 of 9 finds');
    await expect(stage.locator('.stage-meta-title')).toHaveText('Orange mushroom table lamp');

    await stage.getByRole('button', { name: 'Next find' }).click();
    await expect(stage.locator('.stage-meta-title')).toHaveText('Speckled terracotta vase with pampas');

    // While a category filter is active you can jump straight to its details.
    await stage.getByRole('button', { name: 'See details' }).click();
    const detail = page.getByRole('dialog', { name: 'Speckled terracotta vase with pampas' });
    await expect(detail).toBeVisible();
    await expect(detail.locator('.detail-price')).toHaveText('$34');
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();

    await filters.getByRole('button', { name: /^All finds/ }).click();
    await expect(filters.getByRole('button', { name: /^All finds/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(stage.locator('.stage-badge-count')).toHaveText('9 of 9 finds');
  });

  test('a find opens in the detail drawer and can be added to the bag', async ({ page }) => {
    await page.goto('/');
    const fresh = page.locator('#fresh');
    await fresh.getByRole('button', { name: 'Orange mushroom table lamp' }).click();

    const detail = page.getByRole('dialog', { name: 'Orange mushroom table lamp' });
    await expect(detail).toBeVisible();
    await expect(detail.locator('.detail-price')).toHaveText('$68');
    await expect(detail.locator('.detail-description')).toContainText('mushroom');
    await expect(detail.locator('.seller-card')).toContainText('Maya Chen');
    await expect(detail.getByRole('button', { name: 'Close details' })).toBeFocused();

    await detail.getByRole('button', { name: 'Add to bag · $68' }).click();
    await expect(detail).toBeHidden();

    const cart = page.locator('.cart-drawer');
    await expect(cart).toBeVisible();
    await expect(cart.getByRole('heading', { name: '1 find' })).toBeVisible();
    await expect(cart.locator('.cart-item-title')).toHaveText('Orange mushroom table lamp');
    await expect(cart.locator('.cart-total-row')).toContainText('$68');
    await expect(cart.getByRole('button', { name: 'Checkout · $68' })).toBeEnabled();
    await expect(cart).toContainText('Simulated checkout: no card details, no charge, no delivery.');

    await cart.getByRole('button', { name: 'Close bag' }).click();
    await expect(cart).toBeHidden();
    await expect(page.locator('.site-header').getByRole('button', { name: 'Open bag, 1 item' })).toBeVisible();

    // The bag is remembered across reloads.
    await page.reload();
    await expect(page.locator('.site-header').getByRole('button', { name: 'Open bag, 1 item' })).toBeVisible();
    await page.locator('.site-header').getByRole('button', { name: 'Open bag, 1 item' }).click();
    await expect(page.locator('.cart-drawer .cart-item-title')).toHaveText('Orange mushroom table lamp');
    await page.locator('.cart-drawer').getByRole('button', { name: 'Remove Orange mushroom table lamp from your bag' }).click();
    await expect(page.locator('.cart-drawer .cart-empty')).toContainText('Your bag is waiting.');
    await page.keyboard.press('Escape');
    await expect(page.locator('.cart-drawer')).toBeHidden();
    await expect(page.locator('.site-header').getByRole('button', { name: 'Open bag, empty' })).toBeVisible();
  });

  test('browse searches, filters, sorts and links from the footer', async ({ page }) => {
    await page.goto('/');
    const nav = page.locator('.site-header').getByRole('navigation', { name: 'Primary' });
    await nav.getByRole('button', { name: 'Browse' }).click();
    await expect(page).toHaveURL(/#\/browse$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Browse every find');
    const summary = page.locator('.results-bar [role="status"]');
    await expect(summary).toHaveText('Showing 9 of 9 finds');

    // Free-text search across title, description, location and seller.
    await page.locator('#browse-search').fill('suede');
    await expect(summary).toHaveText('Showing 2 of 9 finds');
    await expect(page.locator('.listing-grid .listing-card-title')).toHaveText([
      'Suede trail runners · size 42',
      'Caramel suede chore jacket',
    ]);

    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(summary).toHaveText('Showing 9 of 9 finds');

    // Category chip + sort.
    const chips = page.locator('.browse-chips');
    await chips.getByRole('button', { name: /^Music/ }).click();
    await expect(summary).toHaveText('Showing 2 of 9 finds');
    await page.locator('#browse-sort').selectOption('price-asc');
    await expect(page.locator('.listing-grid .listing-card-title')).toHaveText([
      'Mystery stack of 12 vintage LPs',
      'Teal suitcase turntable + 3 records',
    ]);

    // Condition filter narrows it further; opening a card shows the drawer.
    await page.locator('#browse-condition').selectOption('well-loved');
    await expect(summary).toHaveText('Showing 0 of 9 finds');
    const emptyPanel = page.locator('.panel-empty');
    await expect(emptyPanel).toContainText('No finds match that mix');
    await emptyPanel.getByRole('button', { name: 'Clear filters' }).click();
    await expect(summary).toHaveText('Showing 9 of 9 finds');

    await page.locator('#browse-search').fill('rangefinder');
    await expect(summary).toHaveText('Showing 1 of 9 finds');
    await page.locator('.listing-grid').getByRole('button', { name: '1970s rangefinder film camera' }).click();
    const detail = page.getByRole('dialog', { name: '1970s rangefinder film camera' });
    await expect(detail).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();

    // Footer category links jump straight to a pre-filtered browse view.
    const categoryNav = page.locator('.site-footer').getByRole('navigation', { name: 'Categories' });
    await categoryNav.getByRole('button', { name: 'Fashion' }).click();
    await expect(page).toHaveURL(/#\/browse\?category=fashion$/);
    await expect(chips.getByRole('button', { name: /^Fashion/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(summary).toHaveText('Showing 2 of 9 finds');
    await expect(page.locator('#browse-search')).toHaveValue('');
    await expect(page.locator('.listing-grid .listing-card-title')).toHaveText([
      'Suede trail runners · size 42',
      'Caramel suede chore jacket',
    ]);
  });
});
