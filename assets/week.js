// "This week" page: one shopping list per recipe added on this phone. Uses store.js and recipes.json.
(function () {
  var S = window.RecipeStore;
  var listEl = document.querySelector('[data-week-list]');
  var foot = document.querySelector('[data-week-foot]');
  var data = null;

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function qty(it, scale) {
    if (it.q1 == null) return '';
    return S.fmt(it.q1 * scale) + (it.q2 != null ? '–' + S.fmt(it.q2 * scale) : '') + ' ';
  }

  function recipeCard(entry, r) {
    var rec = entry.rec;
    var scale = rec.scale || r.default_scale || 1;
    var total = 0, done = 0;
    r.sections.forEach(function (s) { s.items.forEach(function (it) { total++; if (rec.checked[it.id]) done++; }); });

    var meta = [S.fmt(scale) + '× batch'];
    if (r.serves) meta.push('makes ' + S.fmt(r.serves * scale) + ' ' + r.serves_unit);

    var head = el('div', { class: 'card-head' }, [
      el('h2', {}, [el('a', { href: r.slug + '.html', class: 'recipe-link', text: r.title })]),
      el('span', { class: 'count', text: done + ' of ' + total })
    ]);
    var sub = el('p', { class: 'card-meta', text: meta.join(' · ') });
    var bar = el('div', { class: 'bar' }, [el('div', { class: 'bar-fill', style: 'width:' + Math.round(done / total * 100) + '%' })]);

    var kids = [head, sub, bar];
    r.sections.forEach(function (s) {
      kids.push(el('h3', { text: s.title }));
      var ul = el('ul', { class: 'items' });
      s.items.forEach(function (it) {
        var cb = el('input', { type: 'checkbox', 'data-slug': r.slug, 'data-id': it.id });
        cb.checked = !!rec.checked[it.id];
        var line = el('span', { class: 'line' }, [
          it.q1 != null ? el('strong', { class: 'qty', text: qty(it, scale) }) : null,
          document.createTextNode(it.text)
        ]);
        var text = el('span', { class: 'text' }, [line, it.note ? el('span', { class: 'sub', text: it.note }) : null]);
        ul.appendChild(el('li', {}, [el('label', { class: 'item' }, [cb, text,
          it.changed ? el('span', { class: 'dot', role: 'img', 'aria-label': 'We change this from the original', title: 'We change this from the original' }) : null])]));
      });
      kids.push(ul);
    });
    var remove = el('button', { type: 'button', class: 'btn', 'data-remove': r.slug, text: 'Remove from week' });
    kids.push(el('div', { class: 'card-foot' }, [el('p', { text: done === total ? 'All set for this one.' : (total - done) + ' left to get.' }), remove]));
    return el('section', { class: 'card', 'aria-label': r.title }, kids);
  }

  function render() {
    if (!data) return;
    var week = S.week().filter(function (e) { return data[e.slug]; });
    listEl.textContent = '';
    if (!week.length) {
      listEl.appendChild(el('div', { class: 'card empty-list' }, [
        el('h2', { text: 'Nothing added yet' }),
        el('p', {}, [document.createTextNode('Open a recipe, pick the batch size, and tap '), el('strong', { text: 'Add to this week' }), document.createTextNode('.')]),
        el('p', {}, [el('a', { href: 'index.html', text: 'Browse recipes →' })])
      ]));
      foot.hidden = true;
      return;
    }
    week.forEach(function (e) { listEl.appendChild(recipeCard(e, data[e.slug])); });
    var first = Math.min.apply(null, week.map(function (e) { return e.rec.startedAt; }));
    document.querySelector('[data-week-expiry]').textContent = S.timeLeft(first);
    foot.hidden = false;
  }

  listEl.addEventListener('change', function (e) {
    var cb = e.target;
    if (!cb.matches('input[data-id]')) return;
    var slug = cb.dataset.slug, r = data[slug];
    var rec = S.read(slug);
    if (!rec) return render();
    if (cb.checked) rec.checked[cb.dataset.id] = true; else delete rec.checked[cb.dataset.id];
    S.write(slug, rec, r.default_scale);
    render();
  });
  listEl.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-remove]');
    if (!b) return;
    var slug = b.dataset.remove, rec = S.read(slug);
    if (rec) { rec.inWeek = false; S.write(slug, rec, data[slug].default_scale); }
    render();
  });
  document.querySelector('[data-new-week]').addEventListener('click', function () {
    if (!window.confirm('Start a new week? This clears every recipe from this week and all ticks on this phone.')) return;
    S.clearAll();
    render();
  });
  window.addEventListener('pageshow', render);
  setInterval(render, 60000);

  fetch('recipes.json').then(function (r) { return r.json(); }).then(function (list) {
    data = {};
    list.forEach(function (r) { data[r.slug] = r; });
    render();
  }).catch(function () {
    listEl.textContent = '';
    listEl.appendChild(el('p', { class: 'muted', text: "Couldn't load the recipes. Check your connection and reload." }));
  });
})();
