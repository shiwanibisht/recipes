// Home page: search, category filter, "This week" / "Shopping 3/14" tags and the week count. Uses store.js.
(function () {
  var S = window.RecipeStore;
  var q = document.getElementById('q');
  var cat = 'All';
  var diet = 'any';

  function apply() {
    var term = (q.value || '').trim().toLowerCase();
    var shownAny = false;
    document.querySelectorAll('[data-group]').forEach(function (g) {
      var inCat = cat === 'All' || g.dataset.group === cat;
      var n = 0;
      g.querySelectorAll('li').forEach(function (li) {
        var dietOk = diet === 'any' || (li.dataset.meatless !== undefined && (li.dataset.meatless === 'true') === (diet === 'meatless'));
        var hit = inCat && dietOk && (!term || li.dataset.name.indexOf(term) !== -1);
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

  document.querySelectorAll('[data-diet]').forEach(function (b) {
    b.addEventListener('click', function () {
      diet = b.dataset.diet;
      document.querySelectorAll('[data-diet]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      apply();
    });
  });

  function tags() {
    document.querySelectorAll('[data-progress]').forEach(function (el) {
      var s = S.read(el.dataset.progress);
      var n = s ? Object.keys(s.checked).length : 0;
      if (s && s.inWeek) {
        el.textContent = 'This week' + (s.total ? ' · ' + n + '/' + s.total : '');
        el.hidden = false;
      } else if (s && n) {
        el.textContent = 'Shopping ' + n + (s.total ? '/' + s.total : '');
        el.hidden = false;
      } else el.hidden = true;
    });
    var count = S.week().length;
    var wc = document.querySelector('[data-week-count]');
    if (wc) { wc.textContent = count + (count === 1 ? ' recipe' : ' recipes'); wc.hidden = !count; }
  }
  window.addEventListener('pageshow', tags);
  tags();
  apply();
})();
