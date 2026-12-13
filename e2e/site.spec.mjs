// Browser tests for the shopping list, batch sizes, "This week" and the home page.
// Run: npm run test:e2e   (locally: CHROME_PATH=/usr/bin/google-chrome npm run test:e2e)
import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const HOUR = 3600 * 1000;
const STEW = 'west-african-peanut-stew';
const KEY = (slug) => `recipe-checks:${slug}`;

// Keep tests offline and fail on any script error from our own pages.
test.beforeEach(async ({ page, context }) => {
  await context.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname;
    return host === '127.0.0.1' ? route.continue() : route.abort();
  });
  page.on('pageerror', (e) => { throw new Error(`Script error on ${page.url()}: ${e.message}`); });
});

async function ageRecord(page, slug, hoursAgo) {
  await page.evaluate(([k, ms]) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.startedAt = Date.now() - ms;
    localStorage.setItem(k, JSON.stringify(s));
  }, [KEY(slug), hoursAgo * HOUR]);
}

const firstQty = (page) => page.locator('.qty').first();
const ticked = (page) => page.locator('input[data-id]:checked');

test.describe('recipe page', () => {
  test('opens at our usual batch size and rescales amounts and servings', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await expect(page.locator('[data-scale="1.5"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(firstQty(page)).toHaveText('1½');
    await expect(page.locator('[data-serves]')).toHaveText('9');
    await page.locator('[data-scale="2"]').click();
    await expect(firstQty(page)).toHaveText('2');
    await expect(page.locator('[data-serves]')).toHaveText('12');
    await page.locator('[data-scale="1"]').click();
    await expect(page.locator('[data-serves]')).toHaveText('6');
  });

  test('per-line multipliers (3× sauce) scale on top of the batch size', async ({ page }) => {
    await page.goto('halal-cart-chicken.html');
    const mayo = page.locator('.line', { hasText: 'mayonnaise' });
    await expect(mayo.locator('.qty')).toHaveText('1½');
    await page.locator('[data-scale="2"]').click();
    await expect(mayo.locator('.qty')).toHaveText('3');
  });

  test('ticks are saved and survive a reload, with progress', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    const boxes = page.locator('input[data-id]');
    await boxes.nth(0).check();
    await boxes.nth(3).check();
    await expect(page.locator('[data-done]')).toHaveText('2');
    await expect(page.locator('[data-expiry]')).toHaveText('in 4 days');
    await page.reload();
    await expect(ticked(page)).toHaveCount(2);
    await expect(page.locator('[data-done]')).toHaveText('2');
  });

  test('batch size is remembered with the ticks', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('[data-scale="3"]').click();
    await page.locator('input[data-id]').first().check();
    await page.reload();
    await expect(page.locator('[data-scale="3"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-serves]')).toHaveText('18');
  });

  test('ticks last 4 days, then clear', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('input[data-id]').first().check();
    await ageRecord(page, STEW, 80);
    await page.reload();
    await expect(ticked(page)).toHaveCount(1);
    await expect(page.locator('[data-expiry]')).toHaveText('in 16 hours');
    await ageRecord(page, STEW, 97);
    await page.reload();
    await expect(ticked(page)).toHaveCount(0);
    await expect(page.locator('[data-expiry]')).toHaveText('4 days after your first tick');
  });

  test('Clear list unticks everything', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('input[data-id]').nth(0).check();
    await page.locator('input[data-id]').nth(1).check();
    await page.locator('[data-clear]').click();
    await expect(ticked(page)).toHaveCount(0);
    await page.reload();
    await expect(ticked(page)).toHaveCount(0);
  });

  test('ticks on one recipe do not affect another', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('input[data-id]').first().check();
    await page.goto('falafel.html');
    await expect(ticked(page)).toHaveCount(0);
  });
});

test.describe('this week', () => {
  test('starts empty', async ({ page }) => {
    await page.goto('week.html');
    await expect(page.getByText('Nothing added yet')).toBeVisible();
    await expect(page.locator('[data-new-week]')).toBeHidden();
  });

  test('adding recipes builds one list per recipe at the chosen batch size', async ({ page }) => {
    await page.goto('falafel.html');
    await page.locator('[data-week]').click();
    await expect(page.locator('[data-week]')).toHaveText('✓ In this week · Remove');
    await expect(page.locator('[data-week-go]')).toBeVisible();

    await page.goto('halal-cart-chicken.html');
    await page.locator('[data-scale="2"]').click();
    await page.locator('[data-week]').click();

    await page.goto('week.html');
    const cards = page.locator('[data-week-list] section.card');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0).locator('h2')).toHaveText('Falafel');
    await expect(cards.nth(0).locator('.card-meta')).toHaveText('2× batch · makes 8 servings');
    await expect(cards.nth(1).locator('h2')).toHaveText('Halal Cart Chicken & Rice');
    await expect(cards.nth(1).locator('.line', { hasText: 'mayonnaise' }).locator('.qty')).toHaveText('3');
    await expect(page.locator('[data-week-expiry]')).toHaveText('in 4 days');
  });

  test('ticks are shared between the week page and the recipe page', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('[data-week]').click();
    await page.locator('input[data-id]').nth(0).check();

    await page.goto('week.html');
    const card = page.locator('[data-week-list] section.card').first();
    await expect(card.locator('input[data-id]:checked')).toHaveCount(1);
    await card.locator('input[data-id]').nth(2).check();
    await expect(card.locator('.count')).toHaveText('2 of 14');

    await page.goto(`${STEW}.html`);
    await expect(ticked(page)).toHaveCount(2);
  });

  test('Remove from week takes it off the list but keeps its ticks', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('[data-week]').click();
    await page.locator('input[data-id]').first().check();
    await page.goto('week.html');
    await page.locator(`[data-remove="${STEW}"]`).click();
    await expect(page.getByText('Nothing added yet')).toBeVisible();
    await page.goto(`${STEW}.html`);
    await expect(page.locator('[data-week]')).toHaveText('Add to this week');
    await expect(ticked(page)).toHaveCount(1);
  });

  test('Start new week clears every recipe and tick', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('[data-week]').click();
    await page.locator('input[data-id]').first().check();
    await page.goto('chili.html');
    await page.locator('input[data-id]').first().check();

    await page.goto('week.html');
    page.once('dialog', (d) => d.accept());
    await page.locator('[data-new-week]').click();
    await expect(page.getByText('Nothing added yet')).toBeVisible();
    const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('recipe-checks:')).length);
    expect(left).toBe(0);
  });

  test('cancelling Start new week keeps everything', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('[data-week]').click();
    await page.goto('week.html');
    page.once('dialog', (d) => d.dismiss());
    await page.locator('[data-new-week]').click();
    await expect(page.locator('[data-week-list] section.card')).toHaveCount(1);
  });

  test('the week clears itself after 4 days', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('[data-week]').click();
    await ageRecord(page, STEW, 97);
    await page.goto('week.html');
    await expect(page.getByText('Nothing added yet')).toBeVisible();
  });
});

test.describe('home page', () => {
  test('lists every recipe, grouped by category, plus To try', async ({ page }) => {
    const data = JSON.parse(fs.readFileSync(new URL('../_site/recipes.json', import.meta.url), 'utf8'));
    await page.goto('index.html');
    await expect(page.locator('[data-group]:not(.to-try) .rows li')).toHaveCount(data.length);
    await expect(page.locator('[data-group="To try"]')).toBeVisible();
  });

  test('search filters recipes', async ({ page }) => {
    await page.goto('index.html');
    await page.fill('#q', 'peanut');
    const visible = page.locator('.rows li:visible');
    await expect(visible.first()).toBeVisible();
    for (const t of await visible.allInnerTexts()) expect(t.toLowerCase()).toContain('peanut');
    await page.fill('#q', 'zzzz');
    await expect(page.locator('[data-empty]')).toBeVisible();
  });

  test('category buttons filter recipes', async ({ page }) => {
    await page.goto('index.html');
    await page.locator('[data-cat="Dessert"]').click();
    await expect(page.locator('[data-cat="Dessert"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-group]:visible')).toHaveCount(1);
    await expect(page.locator('[data-group="Dessert"]')).toBeVisible();
  });

  test('meat / meatless filter', async ({ page }) => {
    const data = JSON.parse(fs.readFileSync(new URL('../_site/recipes.json', import.meta.url), 'utf8'));
    await page.goto('index.html');
    const rows = page.locator('[data-group]:not(.to-try) .rows li:visible');
    await page.locator('[data-diet="meatless"]').click();
    await expect(page.locator('[data-diet="meatless"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-group="To try"]')).toBeHidden();
    const meatless = await rows.count();
    expect(meatless).toBeGreaterThan(0);
    await expect(page.locator('.rows li[data-meatless="false"]:visible')).toHaveCount(0);
    await expect(page.locator('.rows li', { hasText: 'Falafel' })).toBeVisible();
    await expect(page.locator('.rows li', { hasText: 'Chili (Super Bowl)' })).toBeHidden();

    await page.locator('[data-diet="meat"]').click();
    await expect(page.locator('.rows li[data-meatless="true"]:visible')).toHaveCount(0);
    expect(meatless + await rows.count()).toBe(data.length);

    // combines with category and search
    await page.locator('[data-cat="Dessert"]').click();
    await expect(page.locator('[data-empty]')).toBeVisible();
    await page.locator('[data-diet="meatless"]').click();
    await expect(page.locator('[data-group="Dessert"]')).toBeVisible();
    await page.locator('[data-cat="All"]').click();
    await page.fill('#q', 'soup');
    for (const t of await rows.allInnerTexts()) expect(t.toLowerCase()).toContain('soup');
    await expect(page.locator('.rows li', { hasText: 'Tomato Soup' })).toBeVisible();
    await expect(page.locator('.rows li', { hasText: 'Pork Noodle Soup' })).toBeHidden();

    await page.locator('[data-diet="any"]').click();
    await expect(page.locator('.rows li', { hasText: 'Pork Noodle Soup' })).toBeVisible();
  });

  test('shows week and shopping tags', async ({ page }) => {
    await page.goto(`${STEW}.html`);
    await page.locator('[data-week]').click();
    await page.locator('input[data-id]').first().check();
    await page.goto('chili.html');
    await page.locator('input[data-id]').first().check();

    await page.goto('index.html');
    await expect(page.locator('[data-week-count]')).toHaveText('1 recipe');
    await expect(page.locator(`[data-progress="${STEW}"]`)).toHaveText('This week · 1/14');
    await expect(page.locator('[data-progress="chili"]')).toHaveText(/^Shopping 1\/\d+$/);
  });
});

test('every page loads without script errors and fits a phone screen', async ({ page }) => {
  test.slow();
  const data = JSON.parse(fs.readFileSync(new URL('../_site/recipes.json', import.meta.url), 'utf8'));
  for (const p of ['index.html', 'week.html', ...data.map((r) => `${r.slug}.html`)]) {
    await page.goto(p);
    await expect(page.locator('h1')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${p} scrolls sideways`).toBeLessThanOrEqual(1);
  }
});
