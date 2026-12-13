// Builds the static site into _site/ from recipes/*.yml and to-try.yml.
// Run: npm install && npm run build
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT_DEFAULT = path.join(ROOT, '_site');
export const CATEGORIES = ['Dinner', 'Brunch & lunch', 'Drinks & snacks', 'Dessert'];
const SCALES = [1, 1.5, 2, 3];

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => String(s).toLowerCase()
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// ---- quantities ---------------------------------------------------------
const UNI = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+\s*[¼½¾⅓⅔⅛⅜⅝⅞]|[¼½¾⅓⅔⅛⅜⅝⅞]|\d*\.\d+|\d+)`;
const QTY_RE = new RegExp(String.raw`^(${NUM})(?:\s*(?:-|–|to)\s*(${NUM}))?(?=\s|$)\s*(.*)$`);

function toNumber(s) {
  s = s.trim();
  let m;
  if ((m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[1] + m[2] / m[3];
  if ((m = s.match(/^(\d+)\/(\d+)$/))) return m[1] / m[2];
  if ((m = s.match(/^(\d*)\s*([¼½¾⅓⅔⅛⅜⅝⅞])$/))) return (m[1] ? +m[1] : 0) + UNI[m[2]];
  return parseFloat(s);
}

export function fmt(n) {
  if (!isFinite(n)) return '';
  const fr = [[0, ''], [0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.375, '⅜'], [0.5, '½'], [0.625, '⅝'], [2 / 3, '⅔'], [0.75, '¾'], [0.875, '⅞'], [1, '']];
  let whole = Math.floor(n + 1e-9);
  const rest = n - whole;
  let best = fr[0];
  for (const f of fr) if (Math.abs(f[0] - rest) < Math.abs(best[0] - rest)) best = f;
  if (best[0] === 1) { whole += 1; best = fr[0]; }
  if (whole === 0 && best[1] === '' && n > 0) return '⅛';
  return (whole ? String(whole) : '') + best[1] || '0';
}

export function parseItem(raw, recipeFile) {
  let o = typeof raw === 'string' ? { item: raw } : { ...raw };
  if (typeof o.item !== 'string') throw new Error(`${recipeFile}: ingredient needs an "item" text: ${JSON.stringify(raw)}`);
  let text = o.item.trim();
  // "text | note" shorthand
  if (o.note == null && text.includes(' | ')) {
    const i = text.indexOf(' | ');
    o.note = text.slice(i + 3).trim();
    text = text.slice(0, i).trim();
  }
  const m = o.fixed ? null : text.match(QTY_RE);
  const item = { note: o.note || '', changed: !!o.changed, mult: o.scale ? Number(o.scale) : 1 };
  if (m && m[3]) {
    item.q1 = toNumber(m[1]);
    item.q2 = m[2] ? toNumber(m[2]) : null;
    item.rest = m[3];
  } else {
    item.rest = text;
  }
  item.id = slugify(item.rest).slice(0, 60) || 'item';
  return item;
}

// ---- pages --------------------------------------------------------------
function page({ title, body, script, depth = 0, bodyAttrs = '' }) {
  const up = depth ? '../'.repeat(depth) : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
<link rel="icon" href="${up}assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${up}assets/style.css">
</head>
<body${bodyAttrs}>
<main class="wrap">
${body}
</main>
${[].concat(script || []).map((f) => `<script src="${up}assets/${f}"></script>`).join('\n')}
</body>
</html>
`;
}

function qtyHtml(it) {
  if (it.q1 == null) return '';
  const base = it.q1 * it.mult;
  const base2 = it.q2 != null ? it.q2 * it.mult : null;
  const shown = fmt(base) + (base2 != null ? '–' + fmt(base2) : '');
  return `<strong class="qty" data-q1="${it.q1 * it.mult}"${base2 != null ? ` data-q2="${base2}"` : ''}>${shown}</strong> `;
}

export function recipeSections(r) {
  const sections = (r.ingredients || []).map((sec) => {
    const items = (sec.items || []).map((raw) => parseItem(raw, r._file));
    return { title: sec.section || 'Ingredients', items };
  });
  // unique ids
  const seen = new Set();
  sections.forEach((s) => s.items.forEach((it) => {
    let id = it.id, n = 2;
    while (seen.has(id)) id = `${it.id}-${n++}`;
    it.id = id; seen.add(id);
  }));
  return sections;
}

export function recipePage(r) {
  const sections = r._sections;
  const total = sections.reduce((a, s) => a + s.items.length, 0);
  const scalable = sections.some((s) => s.items.some((it) => it.q1 != null));
  const def = Number(r.default_scale || 1);
  const scales = [...new Set([...SCALES, def])].sort((a, b) => a - b);

  const src = r.source || {};
  const links = [];
  if (r.saved_copy) links.push(`<a href="${esc(r.saved_copy)}">${src.name ? esc(src.name) + ' · ' : ''}our saved copy ↗</a>`);
  else if (src.url) links.push(`<a href="${esc(src.url)}">Original recipe${src.name ? ' · ' + esc(src.name) : ''} ↗</a>`);
  else if (src.name) links.push(`<span>From ${esc(src.name)}</span>`);
  (r.also || []).forEach((a) => links.push(`<a href="${esc(a.url)}">${esc(a.name)} ↗</a>`));

  const servesHtml = r.serves
    ? `<strong class="makes">Makes <span data-serves="${Number(r.serves)}">${fmt(Number(r.serves) * def)}</span> ${esc(r.serves_unit || 'servings')}</strong>`
    : (r.serves === false ? '' : '<span class="makes">Servings not listed yet</span>');
  const scaleNote = [servesHtml, r.scale_note ? esc(r.scale_note) : ''].filter(Boolean).join(' · ');

  let list;
  if (!total) {
    list = `<section class="card empty-list" aria-labelledby="list-h">
<h2 id="list-h">Shopping list</h2>
<p>Ingredients aren't on the site yet. ${src.url || r.saved_copy ? 'Use the original recipe for now, and add them to' : 'Add them to'} <code>recipes/${esc(r._slug)}.yml</code>.</p>
</section>`;
  } else {
    list = `<div class="week-row"><button type="button" class="btn week-btn" data-week aria-pressed="false">Add to this week</button><a href="week.html" class="week-go" data-week-go hidden>See this week's list →</a></div>
<section class="card" aria-labelledby="list-h">
<div class="card-head"><h2 id="list-h">Shopping list</h2><span class="count"><span data-done>0</span> of ${total}</span></div>
<div class="bar"><div class="bar-fill" data-bar></div></div>
${sections.map((s) => `<h3>${esc(s.title)}</h3>
<ul class="items">
${s.items.map((it) => `<li><label class="item"><input type="checkbox" data-id="${esc(it.id)}"><span class="text"><span class="line">${qtyHtml(it)}${esc(it.rest)}</span>${it.note ? `<span class="sub">${esc(it.note)}</span>` : ''}</span>${it.changed ? '<span class="dot" title="We change this from the original" aria-label="We change this from the original" role="img"></span>' : ''}</label></li>`).join('\n')}
</ul>`).join('\n')}
<div class="card-foot"><p>Ticks are saved on this device and clear <span data-expiry>4 days after your first tick</span>.</p><button type="button" class="btn" data-clear>Clear list</button></div>
</section>`;
  }

  const listBlock = (title, items, cls = '') => items && items.length
    ? `<section aria-label="${esc(title)}"${cls ? ` class="${cls}"` : ''}><h2>${esc(title)}</h2><ul class="prose-list">${items.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></section>` : '';

  const method = r.method && r.method.length
    ? `<section aria-labelledby="method-h"><h2 id="method-h">Method</h2>${r.method_note ? `<p class="muted">${esc(r.method_note)}</p>` : ''}<ol class="steps">${r.method.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>`
    : (src.url || r.saved_copy || r.method_note ? `<section aria-labelledby="method-h"><h2 id="method-h">Method</h2><p class="muted">${esc(r.method_note || 'Follow the original recipe, linked at the top.')}</p></section>` : '');

  const body = `<a class="back" href="index.html"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>All recipes</a>
<header class="head">
<p class="eyebrow">${esc(r.category)}</p>
<h1>${esc(r.title)}</h1>
${links.length ? `<p class="links">${links.join('<span aria-hidden="true"> · </span>')}</p>` : ''}
${!scalable && r.serves ? `<p class="muted small"><strong class="makes">Makes ${fmt(Number(r.serves))} ${esc(r.serves_unit || 'servings')}</strong></p>` : ''}
</header>
${scalable ? `<section aria-labelledby="scale-h" class="scale">
<h2 id="scale-h" class="label">Batch size</h2>
<div class="pills">${scales.map((s) => `<button type="button" class="pill" data-scale="${s}" aria-pressed="${s === def}">${fmt(s)}×</button>`).join('')}</div>
${scaleNote ? `<p class="muted small">${scaleNote}</p>` : ''}
</section>` : ''}
${list}
${listBlock('Our changes', r.notes)}
${listBlock('Still figuring out', r.questions, 'questions')}
${method}`;
  return page({
    title: r.title,
    body,
    script: total ? ['store.js', 'recipe.js'] : '',
    bodyAttrs: ` data-slug="${esc(r._slug)}" data-default-scale="${def}" data-total="${total}"`
  });
}

function indexPage(recipes, toTry) {
  const groups = CATEGORIES.map((c) => ({ c, rs: recipes.filter((r) => r.category === c) })).filter((g) => g.rs.length);
  const body = `<header class="head">
<h1>Our recipes</h1>
<p class="muted">The ones we cook again, with the changes we make.</p>
<a class="week-link" href="week.html"><span>This week's shopping list</span><span class="tag" data-week-count hidden></span></a>
</header>
<div class="finder">
<label for="q" class="label">Find a recipe</label>
<input id="q" type="search" placeholder="Peanut, pork, soup…" autocomplete="off">
<div class="pills" role="group" aria-label="Category">
<button type="button" class="pill" data-cat="All" aria-pressed="true">All</button>
${groups.map((g) => `<button type="button" class="pill" data-cat="${esc(g.c)}" aria-pressed="false">${esc(g.c)}</button>`).join('\n')}
</div>
<div class="pills" role="group" aria-label="Meat or meatless">
<button type="button" class="pill" data-diet="any" aria-pressed="true">Any</button>
<button type="button" class="pill" data-diet="meat" aria-pressed="false">Meat</button>
<button type="button" class="pill" data-diet="meatless" aria-pressed="false">Meatless</button>
</div>
</div>
${groups.map((g) => `<section class="group" data-group="${esc(g.c)}">
<h2 class="label">${esc(g.c)} <span class="n">· <span data-n>${g.rs.length}</span></span></h2>
<ul class="rows">
${g.rs.map((r) => `<li data-meatless="${r.meatless}" data-name="${esc(r.title.toLowerCase())} ${esc((r.tags || []).join(' ').toLowerCase())}"><a href="${esc(r._slug)}.html"><span class="name">${esc(r.title)}</span><span class="tag" data-progress="${esc(r._slug)}" hidden></span></a></li>`).join('\n')}
</ul>
</section>`).join('\n')}
<p class="muted" data-empty hidden>Nothing matches that. Try one word, like “chicken”.</p>
${toTry && toTry.length ? `<section class="group to-try" data-group="To try">
<h2 class="label">To try</h2>
<ul class="rows">
${toTry.map((t) => `<li data-name="${esc(String(t.name).toLowerCase())}">${t.url ? `<a href="${esc(t.url)}"><span class="name">${esc(t.name)} ↗</span></a>` : `<span class="row-text"><span class="name">${esc(t.name)}</span></span>`}${t.note ? `<span class="sub">${esc(t.note)}</span>` : ''}</li>`).join('\n')}
</ul>
</section>` : ''}`;
  return page({ title: 'Our recipes', body, script: ['store.js', 'home.js'] });
}

function weekPage() {
  const body = `<a class="back" href="index.html"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>All recipes</a>
<header class="head">
<h1>This week</h1>
<p class="muted">The recipes you've added on this phone, each with its own shopping list. Tick things off at home and at the store.</p>
</header>
<div data-week-list><p class="muted">Loading…</p></div>
<div class="week-foot" data-week-foot hidden>
<p class="muted small">Saved on this phone only. Clears <span data-week-expiry>4 days after you start the week</span>.</p>
<button type="button" class="btn" data-new-week>Start new week</button>
</div>`;
  return page({ title: 'This week', body, script: ['store.js', 'week.js'] });
}

export function recipeData(recipes) {
  return recipes.filter((r) => r._sections.some((s) => s.items.length)).map((r) => ({
    slug: r._slug,
    title: r.title,
    serves: r.serves || null,
    serves_unit: r.serves_unit || 'servings',
    default_scale: Number(r.default_scale || 1),
    sections: r._sections.map((s) => ({
      title: s.title,
      items: s.items.map((it) => {
        const o = { id: it.id, text: it.rest };
        if (it.q1 != null) o.q1 = it.q1 * it.mult;
        if (it.q2 != null) o.q2 = it.q2 * it.mult;
        if (it.note) o.note = it.note;
        if (it.changed) o.changed = true;
        return o;
      })
    }))
  }));
}

// ---- main ---------------------------------------------------------------
export function loadRecipes(root = ROOT) {
  const dir = path.join(root, 'recipes');
  const files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort();
  const recipes = files.map((f) => {
    const r = yaml.load(fs.readFileSync(path.join(dir, f), 'utf8')) || {};
    r._file = `recipes/${f}`;
    r._slug = f.replace(/\.ya?ml$/, '');
    if (!r.title) throw new Error(`${r._file}: missing title`);
    if (!CATEGORIES.includes(r.category)) throw new Error(`${r._file}: category must be one of ${CATEGORIES.join(', ')} (got "${r.category}")`);
    if (typeof r.meatless !== 'boolean') throw new Error(`${r._file}: add "meatless: true" or "meatless: false"`);
    r._sections = recipeSections(r);
    return r;
  }).sort((a, b) => a.title.localeCompare(b.title));
  const toTryPath = path.join(root, 'to-try.yml');
  const toTry = fs.existsSync(toTryPath) ? yaml.load(fs.readFileSync(toTryPath, 'utf8')) || [] : [];
  return { recipes, toTry };
}

export function build(OUT = OUT_DEFAULT, { quiet = false } = {}) {
  const { recipes, toTry } = loadRecipes();

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'assets'))) fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(OUT, 'assets', f));
  fs.writeFileSync(path.join(OUT, 'index.html'), indexPage(recipes, toTry));
  for (const r of recipes) fs.writeFileSync(path.join(OUT, `${r._slug}.html`), recipePage(r));
  fs.writeFileSync(path.join(OUT, 'week.html'), weekPage());
  fs.writeFileSync(path.join(OUT, 'recipes.json'), JSON.stringify(recipeData(recipes)));
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
  const missing = recipes.filter((r) => !(r.ingredients || []).length).map((r) => r._slug);
  if (!quiet) console.log(`Built ${recipes.length} recipes into ${path.relative(ROOT, OUT) || '.'}/` + (missing.length ? `\nNo ingredients yet: ${missing.join(', ')}` : ''));
  return { recipes, toTry };
}

// Run the build when called directly (node build.mjs), not when imported by tests.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) build();
