---
layout: null
sitemap: false
---
(() => {
  const themeButton = document.querySelector('[data-theme-toggle]');
  const html = document.documentElement;

  function updateThemeButton() {
    const light = html.dataset.theme === 'light';
    themeButton.setAttribute('aria-pressed', String(light));
    themeButton.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
  }

  function toggleTheme() {
    const light = html.dataset.theme !== 'light';
    if (light) html.dataset.theme = 'light';
    else delete html.dataset.theme;
    document.querySelector('meta[name="theme-color"]').content = light ? '#faf7f1' : '#1e1f2a';
    try { localStorage.setItem('theme', light ? 'light' : 'dark'); } catch {}
    updateThemeButton();
  }

  updateThemeButton();
  themeButton.addEventListener('click', toggleTheme);

  const INDEX = [
    {% for post in site.posts %}{ "t": {{ post.title | jsonify }}, "u": {{ post.url | relative_url | jsonify }}, "k": "post", "d": {{ post.date | date: "%b %Y" | jsonify }}, "c": {{ post.categories | join: ", " | jsonify }} },
    {% endfor %}
    {% for page in site.pages %}{% if page.title and page.main_nav == true %}{ "t": {{ page.title | jsonify }}, "u": {{ page.url | relative_url | jsonify }}, "k": "page" },
    {% endif %}{% endfor %}
    { "t": "Home", "u": {{ "/" | relative_url | jsonify }}, "k": "go" },
    { "t": "GitHub", "u": "{{ site.github_url }}", "k": "go", "x": true },
    { "t": "Email Rishi", "u": "{% include email_url.html %}", "k": "go", "x": true },
    { "t": "LinkedIn", "u": "{{ site.linkedin_url }}", "k": "go", "x": true },
    { "t": "RSS feed", "u": {{ "/feed.xml" | relative_url | jsonify }}, "k": "go", "x": true },
    { "t": "Toggle light / dark theme", "k": "action", "a": "theme" }
  ];

  const root = document.getElementById('cmdk');
  const input = root.querySelector('.cmdk-input');
  const list = root.querySelector('.cmdk-results');
  const empty = root.querySelector('.cmdk-empty');
  let sel = 0, rows = [], lastFocus = null;

  function meta(it) {
    if (it.k === 'post') return (it.d || '') + (it.c ? ' · ' + it.c : '');
    if (it.k === 'page') return 'page';
    if (it.k === 'action') return 'toggle';
    return it.x ? 'open ↗' : 'go';
  }

  /* Subsequence fuzzy match: every query char must appear in order. Score
     rewards contiguous runs and an early/word-boundary start; -1 = no match. */
  function score(q, text) {
    if (!q) return 0;
    let t = text.toLowerCase(), s = 0, ti = 0, run = 0, first = -1;
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi], found = t.indexOf(c, ti);
      if (found === -1) return -1;
      if (first === -1) first = found;
      run = (found === ti) ? run + 1 : 0;
      s += 1 + run * 2;
      if (found === 0 || t[found - 1] === ' ') s += 3;
      ti = found + 1;
    }
    return s - first * 0.1;
  }

  function render() {
    const q = input.value.trim().toLowerCase();
    const scored = [];
    for (const it of INDEX) {
      const sc = score(q, it.t + ' ' + (it.c || ''));
      if (sc >= 0) scored.push({ it: it, sc: sc });
    }
    if (q) scored.sort((a, b) => b.sc - a.sc);

    list.innerHTML = '';
    rows = [];
    scored.slice(0, 12).forEach(function (entry, idx) {
      const it = entry.it;
      const li = document.createElement('li');
      li.className = 'cmdk-row';
      li.setAttribute('role', 'option');
      li.innerHTML =
        '<span class="cmdk-kind">' + it.k + '</span>' +
        '<span class="cmdk-title"></span>' +
        '<span class="cmdk-meta"></span>';
      li.querySelector('.cmdk-title').textContent = it.t;
      li.querySelector('.cmdk-meta').textContent = meta(it);
      li.addEventListener('mouseenter', function () { select(idx); });
      li.addEventListener('click', function () { go(it); });
      list.appendChild(li);
      rows.push({ el: li, it: it });
    });
    empty.hidden = rows.length > 0;
    select(0);
  }

  function select(i) {
    if (!rows.length) return;
    sel = (i + rows.length) % rows.length;
    rows.forEach(function (r, idx) {
      const on = idx === sel;
      r.el.classList.toggle('is-selected', on);
      r.el.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) r.el.scrollIntoView({ block: 'nearest' });
    });
  }

  function go(it) {
    close();
    if (it.k === 'action' && it.a === 'theme') { toggleTheme(); return; }
    if (it.x) { window.open(it.u, '_blank', 'noopener'); }
    else { window.location.href = it.u; }
  }

  function open() {
    if (!root.hidden) return;
    lastFocus = document.activeElement;
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('is-open'));
    input.value = '';
    render();
    input.focus();
  }

  function close() {
    root.classList.remove('is-open');
    root.hidden = true;
    lastFocus?.focus();
  }

  document.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === 'k') {
      event.preventDefault();
      root.hidden ? open() : close();
    } else if (key === '/' && root.hidden &&
               !event.target.matches('input, textarea') && !event.target.isContentEditable) {
      event.preventDefault();
      open();
    }
  });

  root.addEventListener('keydown', event => {
    switch (event.key) {
      case 'Escape': close(); break;
      case 'ArrowDown': select(sel + 1); break;
      case 'ArrowUp': select(sel - 1); break;
      case 'Enter': if (rows[sel]) go(rows[sel].it); break;
      default: return;
    }
    event.preventDefault();
  });
  input.addEventListener('input', render);
  root.querySelector('[data-cmdk-close]').addEventListener('click', close);
  document.querySelector('[data-cmdk-open]').addEventListener('click', open);
})();
