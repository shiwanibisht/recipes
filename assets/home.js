// Home page: search, category filter, and "Shopping 3/14" tags for lists in progress.
(function () {
  var KEEP = 4 * 24 * 60 * 60 * 1000; // must match recipe.js
  var q = document.getElementById('q');
  var cat = 'All';

  function apply() {
    var term = (q.value || '').trim().toLowerCase();
    var shownAny = false;
    document.querySelectorAll('[data-group]').forEach(function (g) {
      var inCat = cat === 'All' || g.dataset.group === cat;
      var n = 0;
      g.querySelectorAll('li').forEach(function (li) {
        var hit = inCat && (!term || li.dataset.name.indexOf(term) !== -1);
        li.hidden = !hit;
        if (hit) n++;
      });
      g.hidden = n === 0;
      var c = g.querySelector('[data-n]'); if (c) c.textContent = n;
      if (n) shownAny = true;
    });
    document.querySelector('[data-empty]').hidden = shownAny;
  }

  q.addEventListener('input', apply);
  document.querySelectorAll('[data-cat]').forEach(function (b) {
    b.addEventListener('click', function () {
      cat = b.dataset.cat;
      document.querySelectorAll('[data-cat]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      apply();
    });
  });

  function tags() {
    document.querySelectorAll('[data-progress]').forEach(function (el) {
      var s = null;
      try { s = JSON.parse(localStorage.getItem('recipe-checks:' + el.dataset.progress) || 'null'); } catch (e) {}
      var n = s && s.checked ? Object.keys(s.checked).length : 0;
      if (s && s.startedAt && Date.now() - s.startedAt < KEEP && n) {
        el.textContent = 'Shopping ' + n + (s.total ? '/' + s.total : '');
        el.hidden = false;
      } else el.hidden = true;
    });
  }
  window.addEventListener('pageshow', tags);
  tags();
  apply();
})();
