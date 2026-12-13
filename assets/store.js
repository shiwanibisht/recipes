// Shared storage for shopping lists. Everything lives in this browser only.
// One record per recipe, under "recipe-checks:<slug>":
//   { checked: {itemId: true}, scale: 1.5, inWeek: true, startedAt: <ms>, total: 14 }
// A record clears itself 4 days after it was started (first tick or first add to the week).
window.RecipeStore = (function () {
  var KEEP = 4 * 24 * 60 * 60 * 1000;
  var PREFIX = 'recipe-checks:';

  function fmt(n) {
    var fr = [[0, ''], [0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.375, '⅜'], [0.5, '½'], [0.625, '⅝'], [2 / 3, '⅔'], [0.75, '¾'], [0.875, '⅞'], [1, '']];
    var whole = Math.floor(n + 1e-9), rest = n - whole, best = fr[0];
    fr.forEach(function (f) { if (Math.abs(f[0] - rest) < Math.abs(best[0] - rest)) best = f; });
    if (best[0] === 1) { whole += 1; best = fr[0]; }
    if (whole === 0 && best[1] === '' && n > 0) return '⅛';
    return ((whole ? String(whole) : '') + best[1]) || '0';
  }

  function expired(rec) {
    var start = rec && (rec.startedAt || rec.savedAt);
    return !start || Date.now() - start >= KEEP;
  }

  function read(slug) {
    var rec = null;
    try { rec = JSON.parse(localStorage.getItem(PREFIX + slug) || 'null'); } catch (e) {}
    if (!rec) return null;
    if (expired(rec)) { remove(slug); return null; }
    rec.checked = rec.checked || {};
    return rec;
  }

  function remove(slug) { try { localStorage.removeItem(PREFIX + slug); } catch (e) {} }

  // Saves a record, or removes it when there's nothing worth keeping.
  function write(slug, rec, defScale) {
    var hasTicks = rec.checked && Object.keys(rec.checked).length > 0;
    var keep = hasTicks || rec.inWeek || (rec.scale != null && rec.scale !== defScale);
    if (!keep) { remove(slug); rec.startedAt = null; return; }
    if (!rec.startedAt) rec.startedAt = Date.now();
    try { localStorage.setItem(PREFIX + slug, JSON.stringify(rec)); } catch (e) {}
  }

  function slugs() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) out.push(k.slice(PREFIX.length));
      }
    } catch (e) {}
    return out;
  }

  function week() {
    return slugs().map(function (s) { return { slug: s, rec: read(s) }; })
      .filter(function (e) { return e.rec && e.rec.inWeek; })
      .sort(function (a, b) { return (a.rec.addedAt || 0) - (b.rec.addedAt || 0); });
  }

  function clearAll() { slugs().forEach(remove); }

  function timeLeft(startedAt) {
    var hrs = Math.max(1, Math.ceil((startedAt + KEEP - Date.now()) / 3600000));
    if (hrs > 24) { var d = Math.round(hrs / 24); return 'in ' + d + (d === 1 ? ' day' : ' days'); }
    return 'in ' + hrs + (hrs === 1 ? ' hour' : ' hours');
  }

  return { KEEP: KEEP, fmt: fmt, read: read, write: write, remove: remove, week: week, clearAll: clearAll, timeLeft: timeLeft };
})();
