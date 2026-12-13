// Shopping list: scaling + ticks saved per recipe in this browser for 4 days.
(function () {
  var KEEP = 4 * 24 * 60 * 60 * 1000; // how long ticks last after the first one
  var body = document.body;
  var slug = body.dataset.slug;
  var key = 'recipe-checks:' + slug;
  var total = Number(body.dataset.total) || 0;
  var defScale = Number(body.dataset.defaultScale) || 1;

  function fmt(n) {
    var fr = [[0, ''], [0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.375, '⅜'], [0.5, '½'], [0.625, '⅝'], [2 / 3, '⅔'], [0.75, '¾'], [0.875, '⅞'], [1, '']];
    var whole = Math.floor(n + 1e-9), rest = n - whole, best = fr[0];
    fr.forEach(function (f) { if (Math.abs(f[0] - rest) < Math.abs(best[0] - rest)) best = f; });
    if (best[0] === 1) { whole += 1; best = fr[0]; }
    if (whole === 0 && best[1] === '' && n > 0) return '⅛';
    return ((whole ? String(whole) : '') + best[1]) || '0';
  }

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(key) || 'null');
      if (s && s.startedAt && Date.now() - s.startedAt < KEEP) return s;
      if (s && !s.startedAt && s.savedAt && Date.now() - s.savedAt < KEEP) return s;
      localStorage.removeItem(key);
    } catch (e) {}
    return { checked: {}, startedAt: null, scale: defScale };
  }
  var state = load();
  if (!state.checked) state.checked = {};
  if (!state.scale) state.scale = defScale;

  function save() {
    state.total = total;
    state.savedAt = Date.now();
    try {
      if (!Object.keys(state.checked).length && state.scale === defScale) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {}
  }

  function expired() { return state.startedAt && Date.now() - state.startedAt >= KEEP; }

  function render() {
    if (expired()) { state.checked = {}; state.startedAt = null; save(); }
    document.querySelectorAll('.qty').forEach(function (el) {
      var a = Number(el.dataset.q1) * state.scale;
      var b = el.dataset.q2 ? Number(el.dataset.q2) * state.scale : null;
      el.textContent = fmt(a) + (b != null ? '–' + fmt(b) : '');
    });
    document.querySelectorAll('[data-serves]').forEach(function (el) {
      el.textContent = fmt(Number(el.dataset.serves) * state.scale);
    });
    document.querySelectorAll('[data-scale]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.scale) === state.scale));
    });
    var done = 0;
    document.querySelectorAll('input[data-id]').forEach(function (cb) {
      cb.checked = !!state.checked[cb.dataset.id];
      if (cb.checked) done++;
    });
    var d = document.querySelector('[data-done]'); if (d) d.textContent = done;
    var bar = document.querySelector('[data-bar]'); if (bar) bar.style.width = (total ? Math.round(done / total * 100) : 0) + '%';
    var exp = document.querySelector('[data-expiry]');
    if (exp) {
      if (state.startedAt) {
        var hrs = Math.max(1, Math.ceil((state.startedAt + KEEP - Date.now()) / 3600000));
        if (hrs > 24) { var days = Math.round(hrs / 24); exp.textContent = 'in ' + days + (days === 1 ? ' day' : ' days'); }
        else exp.textContent = 'in ' + hrs + (hrs === 1 ? ' hour' : ' hours');
      } else exp.textContent = '4 days after your first tick';
    }
  }

  document.addEventListener('change', function (e) {
    var cb = e.target;
    if (!cb.matches || !cb.matches('input[data-id]')) return;
    if (expired()) { state.checked = {}; state.startedAt = null; }
    if (cb.checked) state.checked[cb.dataset.id] = true; else delete state.checked[cb.dataset.id];
    var any = Object.keys(state.checked).length > 0;
    state.startedAt = any ? (state.startedAt || Date.now()) : null;
    save(); render();
  });
  document.querySelectorAll('[data-scale]').forEach(function (b) {
    b.addEventListener('click', function () { state.scale = Number(b.dataset.scale); save(); render(); });
  });
  var clear = document.querySelector('[data-clear]');
  if (clear) clear.addEventListener('click', function () { state.checked = {}; state.startedAt = null; save(); render(); });
  window.addEventListener('pageshow', function () { state = load(); render(); });
  setInterval(render, 60000);
  render();
})();
