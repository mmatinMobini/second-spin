import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const photo1 = fileURLToPath(new URL('./fixtures/record-player.png', import.meta.url));
const photo2 = fileURLToPath(new URL('./fixtures/record-player-2.png', import.meta.url));

const seller = {
  name: 'Robin Vale',
  email: `robin.${Date.now()}@example.com`,
  password: 'spin-the-ring-2026',
};
const findTitle = 'Teal portable record player';
const findDescription =
  'Portable suitcase record player in deep teal. The belt was replaced last month, it sounds warm and it comes with the original dust cover.';

test.describe('selling a find', () => {
  test('a new seller signs up, lists a find with photos and sees it at the front of the ring', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto('/#/sell');

    // Signed-out visitors meet the stall gate first.
    const gate = page.locator('.gate-card');
    await expect(gate).toContainText('Turn a good thing into someone else’s new favourite.');
    await gate.getByRole('button', { name: 'Create an account' }).click();

    const auth = page.getByRole('dialog', { name: 'Join the market' });
    await expect(auth).toBeVisible();
    await expect(auth.getByRole('note')).toContainText('Sign in to put your find on the ring');
    await auth.locator('#auth-name').fill(seller.name);
    await auth.locator('#auth-email').fill(seller.email);
    await auth.locator('#auth-password').fill(seller.password);
    await auth.getByRole('button', { name: 'Create my account' }).click();
    await expect(auth).toBeHidden();
    await expect(page.locator('.toast-region')).toContainText('Welcome, Robin!');
    await expect(
      page.locator('.site-header').getByRole('button', { name: `Open ${seller.name}'s stall` }),
    ).toBeVisible();

    const form = page.getByRole('form', { name: 'List a find' });
    await expect(form).toBeVisible();
    const preview = page.getByRole('complementary', { name: 'Live stall preview' });
    await expect(preview).toContainText('Live preview');
    await expect(preview.locator('.sell-preview-price')).toHaveText('Your price');

    // Submitting an empty form surfaces inline errors and moves focus to the first one.
    await form.getByRole('button', { name: 'Put it on the ring' }).click();
    await expect(form.locator('#listing-title-error')).toContainText('Give your listing a title');
    await expect(form.locator('#listing-price-error')).toContainText('Set a price for your find.');
    await expect(form.locator('#listing-location-error')).toContainText('Where is the item located?');
    await expect(form.locator('#listing-description-error')).toContainText('at least 20 characters');
    await expect(form.locator('#listing-photos-error')).toContainText('Add at least one photo');

    // Photos: upload two, pick which one is the cover.
    await form.locator('#listing-photos').setInputFiles([photo1, photo2]);
    await expect(form.locator('.photo-tile')).toHaveCount(2);
    await expect(form.locator('.photo-tile.is-cover img')).toHaveAttribute('alt', 'Cover photo: record-player.png');
    await expect(form.locator('.dropzone')).toContainText('2/5 added');
    await expect(form.locator('#listing-photos-error')).toHaveCount(0);

    await form.getByRole('button', { name: 'Make record-player-2.png the cover photo' }).click();
    await expect(form.locator('.photo-tile.is-cover img')).toHaveAttribute('alt', 'Cover photo: record-player-2.png');

    // Details — the live preview mirrors every choice.
    await form.locator('#listing-title').fill(findTitle);
    await form.locator('label.category-option').filter({ hasText: 'Music' }).click();
    await form.locator('label.condition-option').filter({ hasText: 'Well loved' }).click();
    await form.locator('#listing-price').fill('64.50');
    await form.locator('#listing-location').fill('Austin, TX');
    await form.locator('#listing-description').fill(findDescription);

    await expect(form.locator('#listing-title-error')).toHaveCount(0);
    await expect(preview.locator('.sell-preview-chips')).toContainText('Music');
    await expect(preview.locator('.sell-preview-chips')).toContainText('Well loved');
    await expect(preview.locator('.sell-preview-price')).toHaveText('$64.50');

    await form.getByRole('button', { name: 'Put it on the ring' }).click();

    // Listing lands the seller on the showroom with the new find at the front of the ring.
    await expect(page).toHaveURL(/#\/showroom$/);
    await expect(page.locator('.toast-region')).toContainText(`“${findTitle}” is live on the ring!`);

    // 02-checkout claimed the seed camera, so the market holds 8 seeds plus this new find.
    const stage = page.getByRole('region', { name: '3D showroom ring' });
    await expect(stage.locator('.stage-meta-title')).toHaveText(findTitle);
    await expect(stage.locator('.stage-meta-price')).toHaveText('$64.50');
    await expect(stage.locator('.stage-meta-index')).toHaveText('01 / 09');
    await expect(stage.locator('.stage-badge-count')).toHaveText('9 of 9 finds');
    await expect(page.locator('#fresh .listing-card')).toHaveCount(9);

    const firstCard = page.locator('#fresh .listing-card').first();
    await expect(firstCard.locator('.listing-card-title')).toHaveText(findTitle);
    await expect(firstCard.locator('.listing-card-price')).toHaveText('$64.50');
    await expect(firstCard.locator('.card-chip-condition')).toHaveText('Well loved');
    const cover = firstCard.locator('img');
    await expect(cover).toHaveAttribute('src', /^\/uploads\/[\w-]+\.png$/);
    await expect
      .poll(() => cover.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0))
      .toBe(true);

    // The uploaded photo is also the first photo inside the detail drawer.
    await firstCard.locator('.listing-card-title button').click();
    const detail = page.getByRole('dialog', { name: findTitle });
    await expect(detail).toBeVisible();
    await expect(detail.locator('.detail-price')).toHaveText('$64.50');
    await expect(detail.locator('.detail-description')).toHaveText(findDescription);
    await expect(detail.locator('.gallery-counter')).toHaveText('1 / 2');
    await expect
      .poll(() =>
        detail
          .locator('.detail-gallery-image')
          .evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0),
      )
      .toBe(true);
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();

    // And the seller's stall lists it as live.
    await page.locator('.site-header').getByRole('button', { name: `Open ${seller.name}'s stall` }).click();
    await expect(page).toHaveURL(/#\/account$/);
    const row = page.locator('.stall-row').filter({ hasText: findTitle });
    await expect(row).toHaveCount(1);
    await expect(row.locator('.status-pill')).toHaveText('Active');
    await expect(row.getByRole('button', { name: 'Mark as sold' })).toBeVisible();
    await expect(page.locator('.stat-active dd')).toHaveText('1');
  });
});
