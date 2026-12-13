// Fast checks on the recipe files and the build. Run: npm run test:unit
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fmt, parseItem, recipeSections, recipePage, loadRecipes, build, CATEGORIES } from '../../build.mjs';

describe('fmt (amount formatting)', () => {
  const cases = [
    [1, '1'], [3, '3'], [0.5, '½'], [1.5, '1½'], [0.25, '¼'], [0.75, '¾'],
    [1 / 3, '⅓'], [2 / 3, '⅔'], [0.375, '⅜'], [0.125, '⅛'], [2.25, '2¼'],
    [0.99, '1'], [0.05, '⅛'], [12, '12'], [4.375, '4⅜']
  ];
  for (const [n, out] of cases) test(`${n} → ${out}`, () => assert.equal(fmt(n), out));
});

describe('parseItem (ingredient lines)', () => {
  test('whole number', () => {
    const it = parseItem('1 lb sweet potatoes');
    assert.equal(it.q1, 1); assert.equal(it.rest, 'lb sweet potatoes'); assert.equal(it.q2, null);
  });
  test('mixed number', () => assert.equal(parseItem('1 1/2 cups brown rice').q1, 1.5));
  test('simple fraction', () => assert.equal(parseItem('3/4 tsp salt').q1, 0.75));
  test('unicode fraction', () => assert.equal(parseItem('½ cup milk').q1, 0.5));
  test('decimal', () => assert.equal(parseItem('0.5 cup milk').q1, 0.5));
  test('range', () => {
    const it = parseItem('2-3 medium tomatoes');
    assert.equal(it.q1, 2); assert.equal(it.q2, 3); assert.equal(it.rest, 'medium tomatoes');
  });
  test('can size in parentheses stays in the text', () => {
    const it = parseItem('1 (15 oz) can chickpeas');
    assert.equal(it.q1, 1); assert.equal(it.rest, '(15 oz) can chickpeas');
  });
  test('note after " | "', () => {
    const it = parseItem('1/2 bunch collard greens | Kale works too');
    assert.equal(it.rest, 'bunch collard greens'); assert.equal(it.note, 'Kale works too');
  });
  test('no amount → not scaled', () => {
    const it = parseItem('salt and pepper, to taste');
    assert.equal(it.q1, undefined); assert.equal(it.rest, 'salt and pepper, to taste');
  });
  test('long form with scale and changed', () => {
    const it = parseItem({ item: '1/2 cup mayonnaise', note: '3×', scale: 3, changed: true });
    assert.equal(it.q1, 0.5); assert.equal(it.mult, 3); assert.equal(it.changed, true); assert.equal(it.note, '3×');
  });
  test('fixed: true keeps the number as text', () => {
    const it = parseItem({ item: '2 sprigs thyme', fixed: true });
    assert.equal(it.q1, undefined); assert.equal(it.rest, '2 sprigs thyme');
  });
  test('missing item text is an error', () => assert.throws(() => parseItem({ note: 'x' }, 'recipes/x.yml'), /needs an "item"/));
  test('ids come from the text, not the amount', () => {
    assert.equal(parseItem('2 cloves garlic').id, parseItem('4 cloves garlic').id);
  });
});

describe('recipeSections', () => {
  test('duplicate items get unique ids', () => {
    const sections = recipeSections({ _file: 'x', ingredients: [{ section: 'A', items: ['1 egg', '2 egg'] }] });
    const ids = sections[0].items.map((i) => i.id);
    assert.equal(new Set(ids).size, 2);
  });
});

// Load once up front. If a file is broken badly enough that loading throws,
// this test fails (instead of the suites below silently registering nothing).
let loaded = { recipes: [], toTry: [] };
let loadError = null;
try { loaded = loadRecipes(); } catch (e) { loadError = e; }
test('all recipe files load', () => { if (loadError) throw loadError; });

describe('recipe files', () => {
  const { recipes, toTry } = loaded;
  const TOP_KEYS = new Set(['title', 'category', 'source', 'saved_copy', 'also', 'serves', 'serves_unit', 'default_scale',
    'scale_note', 'ingredients', 'notes', 'questions', 'method', 'method_note', 'tags', 'meatless']);
  const ITEM_KEYS = new Set(['item', 'note', 'changed', 'scale', 'fixed']);
  const isUrl = (u) => typeof u === 'string' && /^https?:\/\/\S+$/.test(u);
  const strings = (v) => v === undefined || (Array.isArray(v) && v.every((s) => typeof s === 'string' && s.trim()));

  test('there are recipes', () => assert.ok(recipes.length >= 50, `only ${recipes.length} recipes`));

  for (const r of recipes) {
    test(r._file, () => {
      for (const k of Object.keys(r)) if (!k.startsWith('_')) assert.ok(TOP_KEYS.has(k), `unknown key "${k}" (typo?)`);
      assert.ok(typeof r.title === 'string' && r.title.trim(), 'title');
      assert.ok(CATEGORIES.includes(r.category), `category "${r.category}"`);
      assert.equal(typeof r.meatless, 'boolean', 'needs "meatless: true" or "meatless: false"');
      assert.match(r._slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, 'file name should be lowercase-with-dashes');
      if (r.source) {
        assert.ok(r.source.name, 'source needs a name');
        if (r.source.url) assert.ok(isUrl(r.source.url), `source url: ${r.source.url}`);
      }
      if (r.saved_copy) assert.ok(isUrl(r.saved_copy), 'saved_copy url');
      for (const a of r.also || []) assert.ok(a.name && isUrl(a.url), 'also needs name + url');
      assert.ok(r.serves === undefined || r.serves === false || (typeof r.serves === 'number' && r.serves > 0), 'serves must be a number or false');
      if (r.default_scale !== undefined) assert.ok(typeof r.default_scale === 'number' && r.default_scale > 0, 'default_scale');
      assert.ok(strings(r.notes), 'notes must be a list of text');
      assert.ok(strings(r.questions), 'questions must be a list of text');
      assert.ok(strings(r.method), 'method must be a list of text');
      assert.ok(Array.isArray(r.ingredients) && r.ingredients.length, 'needs ingredients');
      for (const sec of r.ingredients) {
        assert.ok(typeof sec.section === 'string' && sec.section.trim(), 'each ingredient group needs a section name');
        assert.ok(Array.isArray(sec.items) && sec.items.length, `section "${sec.section}" has no items`);
        for (const it of sec.items) {
          if (typeof it === 'string') { assert.ok(it.trim(), 'empty ingredient line'); continue; }
          for (const k of Object.keys(it)) assert.ok(ITEM_KEYS.has(k), `unknown ingredient key "${k}" in ${JSON.stringify(it)}`);
          if (it.scale !== undefined) assert.ok(typeof it.scale === 'number' && it.scale > 0, 'item scale must be a positive number');
        }
      }
      const items = r._sections.flatMap((s) => s.items);
      assert.ok(items.every((i) => i.q1 === undefined || (Number.isFinite(i.q1) && i.q1 > 0)), 'every amount parses to a positive number');
    });
  }

  test('titles are unique', () => {
    const seen = new Set();
    for (const r of recipes) { assert.ok(!seen.has(r.title), `duplicate title ${r.title}`); seen.add(r.title); }
  });
  test('no recipe file is named like a site page', () => {
    for (const r of recipes) assert.ok(!['index', 'week', 'recipes'].includes(r._slug), r._slug);
  });
  test('to-try entries have names and valid links', () => {
    for (const t of toTry) {
      assert.ok(t.name, 'name');
      if (t.url) assert.ok(isUrl(t.url), t.url);
    }
  });
});

describe('build output', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'recipes-build-'));
  let recipes = [];
  let buildError = null;
  try { ({ recipes } = build(out, { quiet: true })); } catch (e) { buildError = e; }
  test('the build runs', () => { if (buildError) throw buildError; });

  test('writes the home, week and data files and assets', () => {
    for (const f of ['index.html', 'week.html', 'recipes.json', '.nojekyll',
      'assets/style.css', 'assets/store.js', 'assets/recipe.js', 'assets/home.js', 'assets/week.js', 'assets/favicon.svg']) {
      assert.ok(fs.existsSync(path.join(out, f)), f);
    }
  });
  test('writes one page per recipe, linked from the home page', () => {
    const home = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
    for (const r of recipes) {
      assert.ok(fs.existsSync(path.join(out, `${r._slug}.html`)), r._slug);
      assert.ok(home.includes(`href="${r._slug}.html"`), `home links ${r._slug}`);
    }
    assert.ok(home.includes('href="week.html"'), 'home links the week page');
  });
  test('recipes.json matches the recipe pages', () => {
    const data = JSON.parse(fs.readFileSync(path.join(out, 'recipes.json'), 'utf8'));
    assert.equal(data.length, recipes.length);
    for (const d of data) {
      const html = fs.readFileSync(path.join(out, `${d.slug}.html`), 'utf8');
      const pageIds = [...html.matchAll(/data-id="([^"]+)"/g)].map((m) => m[1]);
      const dataIds = d.sections.flatMap((s) => s.items.map((i) => i.id));
      assert.deepEqual(dataIds, pageIds, `${d.slug}: week page and recipe page must use the same item ids`);
      assert.match(html, new RegExp(`data-total="${dataIds.length}"`), `${d.slug} total`);
    }
  });
  test('recipe pages have the shopping list controls', () => {
    const html = fs.readFileSync(path.join(out, 'west-african-peanut-stew.html'), 'utf8');
    for (const needle of ['data-week', 'data-clear', 'data-scale="1.5"', 'data-serves="6"', 'assets/store.js', 'assets/recipe.js']) {
      assert.ok(html.includes(needle), needle);
    }
  });
  test('text from recipe files is escaped', () => {
    const r = { _slug: 'x', _file: 'x', title: '<b>Bad</b>', category: 'Dinner', notes: ['<script>alert(1)</script>'],
      ingredients: [{ section: 'A', items: ['1 <i>egg</i>'] }] };
    r._sections = recipeSections(r);
    const html = recipePage(r);
    assert.ok(html.includes('&lt;b&gt;Bad&lt;/b&gt;'));
    assert.ok(!html.includes('<script>alert'));
    assert.ok(!html.includes('<i>egg'));
  });
});
