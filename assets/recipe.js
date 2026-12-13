// Recipe page: batch-size scaling, ticks, and "Add to this week". Uses store.js.
(function () {
  var S = window.RecipeStore;
  var body = document.body;
  var slug = body.dataset.slug;
  var total = Number(body.dataset.total) || 0;
  var defScale = Number(body.dataset.defaultScale) || 1;
  var state;

  function fresh() { return { checked: {}, scale: defScale, inWeek: false, startedAt: null }; }
  function load() { state = S.read(slug) || fresh(); if (!state.scale) state.scale = defScale; }
  function save() { state.total = total; S.write(slug, state, defScale); }

  function render() {
    if (state.startedAt && Date.now() - state.startedAt >= S.KEEP) state = fresh();
    document.querySelectorAll('.qty').forEach(function (el) {
      var a = Number(el.dataset.q1) * state.scale;
      var b = el.dataset.q2 ? Number(el.dataset.q2) * state.scale : null;
      el.textContent = S.fmt(a) + (b != null ? '–' + S.fmt(b) : '');
    });
    document.querySelectorAll('[data-serves]').forEach(function (el) {
      el.textContent = S.fmt(Number(el.dataset.serves) * state.scale);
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
    if (exp) exp.textContent = state.startedAt ? S.timeLeft(state.startedAt) : '4 days after your first tick';
    var wk = document.querySelector('[data-week]');
    if (wk) {
      wk.setAttribute('aria-pressed', String(!!state.inWeek));
      wk.textContent = state.inWeek ? '✓ In this week · Remove' : 'Add to this week';
    }
    var go = document.querySelector('[data-week-go]'); if (go) go.hidden = !state.inWeek;
  }

  document.addEventListener('change', function (e) {
    var cb = e.target;
    if (!cb.matches || !cb.matches('input[data-id]')) return;
    if (cb.checked) state.checked[cb.dataset.id] = true; else delete state.checked[cb.dataset.id];
    save(); render();
  });
  document.querySelectorAll('[data-scale]').forEach(function (b) {
    b.addEventListener('click', function () { state.scale = Number(b.dataset.scale); save(); render(); });
  });
  var wk = document.querySelector('[data-week]');
  if (wk) wk.addEventListener('click', function () {
    state.inWeek = !state.inWeek;
    if (state.inWeek) state.addedAt = Date.now();
    save(); render();
  });
  var clear = document.querySelector('[data-clear]');
  if (clear) clear.addEventListener('click', function () { state.checked = {}; save(); render(); });
  window.addEventListener('pageshow', function () { load(); render(); });
  setInterval(render, 60000);
  load(); render();
})();
