/* Progress ticks for guests: saved on this device only (localStorage).
   Lecture and practical pages get a "Mark done" button at the end of each part
   and a progress bar under the title. Cards and lists that link to those pages
   show how far the reader has got. The list of pages comes from library-data.js,
   which tools/build_site.py writes. No sign-in, nothing leaves the device. */
(function () {
  'use strict';
  const LIB = window.LIB || { name: 'Study Library', pages: {}, subjects: [] };
  const KEY = 'lib-progress-v1';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------- storage: one store for guests, one per signed-in account ---------- */
  const keyFor = uid => (uid ? KEY + ':u:' + uid : KEY);
  const activeKey = () => keyFor(window.LibAuth && window.LibAuth.uid);
  function read(k) {
    try {
      const d = JSON.parse(localStorage.getItem(k) || 'null');
      if (d && d.v === 1 && d.pages) return d;
    } catch (e) { /* broken data: start empty */ }
    return { v: 1, pages: {} };
  }
  function write(k, d) {
    try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) { /* storage full or blocked */ }
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(activeKey()) || 'null');
      if (d && d.v === 1 && d.pages) return d;
    } catch (e) { /* private mode or broken data: start empty */ }
    return { v: 1, pages: {} };
  }
  let data = load();
  function save() {
    write(activeKey(), data);
  }

  /* ---------- paths: every page is named by its path from the library root ---------- */
  const home = document.body.dataset.home || '';
  const rootPath = new URL(home || './', location.href).pathname;
  function relOf(url) {
    let p;
    try { p = decodeURIComponent(new URL(url, location.href).pathname); } catch (e) { return null; }
    const r = decodeURIComponent(rootPath);
    if (p.indexOf(r) !== 0) return null;
    p = p.slice(r.length);
    if (p === '' || p.endsWith('/')) p += 'index.html';
    return p;
  }
  const here = relOf(location.href);

  /* ---------- counting ---------- */
  function pageStat(rel) {
    const pg = LIB.pages[rel];
    if (!pg) return null;
    const ticks = data.pages[rel] || {};
    const done = pg.p.filter(id => ticks[id]).length;
    return { done, total: pg.p.length };
  }
  function groupStat(rels) {
    let done = 0, total = 0, full = 0;
    rels.forEach(r => {
      const s = pageStat(r);
      if (!s) return;
      done += s.done; total += s.total;
      if (s.total && s.done === s.total) full++;
    });
    return { done, total, full, pages: rels.length };
  }
  const pct = s => (s && s.total ? Math.max(s.done ? 1 : 0, Math.floor(100 * s.done / s.total)) : 0);
  const subjectPages = slug => Object.keys(LIB.pages).filter(r => LIB.pages[r].s === slug);

  const savedWhere = () => (window.LibAuth && window.LibAuth.uid ? 'Saved to your account.' : 'Saved on this device only.');

  /* ---------- little bits of UI ---------- */
  function bar(p) {
    return '<span class="lib-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p +
      '"><i style="width:' + p + '%"></i></span>';
  }
  function css() {
    const s = document.createElement('style');
    s.textContent =
      '.lib-bar{display:block;height:8px;border-radius:999px;background:var(--rule);overflow:hidden;margin:6px 0 2px}' +
      '.lib-bar i{display:block;height:100%;background:var(--ok);border-radius:999px;transition:width .3s}' +
      '.lib-pbox{border:1px solid var(--rule-hard);background:var(--panel);border-radius:var(--radius-s);padding:10px 14px;margin:14px 0;font-size:.92rem}' +
      '.lib-pbox b{font-weight:700}.lib-pbox small{color:var(--muted)}' +
      '.lib-tick{display:flex;justify-content:flex-end;margin:14px 0 2px}' +
      '.lib-tick button{border:1.5px solid var(--rule-hard);background:var(--panel);color:var(--ink);border-radius:999px;padding:6px 16px;font:inherit;font-size:.86rem;font-weight:600;cursor:pointer;min-height:38px}' +
      '.lib-tick button[aria-pressed="true"]{border-color:var(--ok);background:var(--ok-soft);color:var(--ok)}' +
      '.lib-mini{display:block;margin-top:8px;font-size:.78rem;color:var(--muted)}' +
      '.lib-badge{display:inline-block;margin-left:6px;padding:0 7px;border-radius:999px;font-size:.72rem;font-weight:700;border:1px solid var(--ok);color:var(--ok);white-space:nowrap}' +
      '.lib-sum{font-size:.88rem;color:var(--muted);margin:-4px 0 10px}' +
      '.lib-mine-row{margin:10px 0}.lib-mine-row a{font-weight:600}' +
      '.lib-clear{border:1px solid var(--rule-hard);background:var(--panel);color:var(--ink);border-radius:999px;padding:4px 14px;font:inherit;font-size:.82rem;cursor:pointer;margin-top:6px}' +
      '.lib-lic{display:block;margin-top:6px}';
    document.head.appendChild(s);
  }

  /* ---------- a lecture or practical page: ticks per part ---------- */
  function wirePage() {
    const pg = LIB.pages[here];
    if (!pg) return;
    const box = document.createElement('div');
    box.className = 'lib-pbox';
    box.setAttribute('aria-live', 'polite');
    const hero = $('header.hero');
    if (hero) hero.after(box); else (document.querySelector('main') || document.body).prepend(box);
    const draw = () => {
      const s = pageStat(here);
      box.innerHTML = '<b>Your progress on this page:</b> ' + s.done + ' of ' + s.total + ' parts done' +
        bar(pct(s)) + '<small>Tap Mark done at the end of each part. ' + savedWhere() + '</small>';
    };
    pg.p.forEach(id => {
      const sec = document.getElementById(id);
      if (!sec) return;
      const row = document.createElement('div');
      row.className = 'lib-tick';
      const b = document.createElement('button');
      b.type = 'button';
      const label = sec.dataset.label || 'this part';
      const paint = () => {
        const on = !!((data.pages[here] || {})[id]);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.textContent = on ? 'Done \u2713' : 'Mark done';
        b.setAttribute('aria-label', (on ? 'Done: ' : 'Mark done: ') + label);
      };
      b.addEventListener('click', () => {
        data = load();
        const t = data.pages[here] || (data.pages[here] = {});
        if (t[id]) delete t[id]; else t[id] = Date.now();
        const when = t[id] || 0;
        if (!Object.keys(t).length) delete data.pages[here];
        save(); paint(); draw();
        if (window.LibAuth && window.LibAuth.push) window.LibAuth.push(here, id, when);
      });
      paint();
      row.appendChild(b);
      sec.appendChild(row);
    });
    draw();
  }

  /* ---------- anywhere: cards and lists that link to tracked pages ---------- */
  function wireLinks() {
    // subject cards on the home page
    $$('a.card[data-subject]').forEach(c => {
      const s = groupStat(subjectPages(c.dataset.subject));
      if (!s.total) return;
      const m = document.createElement('span');
      m.className = 'lib-mini';
      m.innerHTML = bar(pct(s)) + (s.done ? pct(s) + '% done on this device' : 'Not started');
      c.appendChild(m);
    });
    // cards that open one lecture or practical
    $$('a.card:not([data-subject])').forEach(c => {
      const rel = relOf(c.getAttribute('href'));
      const s = rel && pageStat(rel);
      if (!s || !s.done) return;
      const m = document.createElement('span');
      m.className = 'lib-mini';
      m.innerHTML = bar(pct(s)) + (s.done === s.total ? 'Done' : s.done + ' of ' + s.total + ' parts done');
      c.appendChild(m);
    });
    // a group of cards (a unit) gets one summary line under its heading
    $$('section.part').forEach(sec => {
      const rels = [...new Set($$('a.card', sec).map(a => relOf(a.getAttribute('href'))).filter(r => r && LIB.pages[r]))];
      if (rels.length < 2) return;
      const s = groupStat(rels);
      if (!s.done) return;
      const h = $('h2', sec);
      const p = document.createElement('p');
      p.className = 'lib-sum';
      p.textContent = 'Your progress here: ' + s.full + ' of ' + rels.length + ' finished, ' + pct(s) + '% of all parts.';
      if (h) h.after(p);
    });
    // tables and lists: a small badge after the first link to each page in a row
    $$('table tr, ul li, ol li').forEach(row => {
      if (row.closest('.topbar, .drawer, .lpath')) return;
      const a = $$('a[href]', row).find(x => { const r = relOf(x.getAttribute('href')); return r && LIB.pages[r] && r !== here; });
      if (!a || a.closest('.card')) return;
      const s = pageStat(relOf(a.getAttribute('href')));
      if (!s || !s.done) return;
      const b = document.createElement('span');
      b.className = 'lib-badge';
      b.textContent = s.done === s.total ? 'Done' : pct(s) + '%';
      a.after(b);
    });
  }

  /* ---------- a subject's own page: one bar for the whole subject ---------- */
  function wireSubject() {
    const sub = (LIB.subjects || []).find(x => here === x.slug + '/index.html');
    if (!sub) return;
    const s = groupStat(subjectPages(sub.slug));
    if (!s.total) return;
    const box = document.createElement('div');
    box.className = 'lib-pbox';
    box.innerHTML = '<b>Your progress in ' + sub.short + ':</b> ' + s.full + ' of ' + s.pages + ' lectures and practicals finished' +
      bar(pct(s)) + '<small>' + pct(s) + '% of all parts. ' + savedWhere() + '</small>';
    const hero = $('header.hero');
    if (hero) hero.after(box);
  }

  /* ---------- home page: progress per subject, continue, clear ---------- */
  function wireHome() {
    const host = document.getElementById('lib-mine');
    if (!host) return;
    let last = null, lastT = 0;
    Object.keys(data.pages).forEach(r => {
      if (!LIB.pages[r]) return;
      Object.values(data.pages[r]).forEach(t => { if (t > lastT) { lastT = t; last = r; } });
    });
    const rows = (LIB.subjects || []).map(sub => {
      const s = groupStat(subjectPages(sub.slug));
      if (!s.total) return '';
      return '<div class="lib-mine-row"><a href="' + home + sub.slug + '/index.html">' + sub.name + '</a>' +
        bar(pct(s)) + '<small>' + pct(s) + '% of all parts, ' + s.full + ' of ' + s.pages + ' pages finished</small></div>';
    }).join('');
    if (!last) return; // keep the plain how-to text until the first tick
    host.innerHTML = rows +
      '<p>Continue where you left off: <a href="' + home + last + '">' + LIB.pages[last].t + '</a></p>' +
      (window.LibAuth && window.LibAuth.uid
        ? '<p><small>Saved to your account. See <a href="' + home + 'account.html">your account</a>.</small></p>'
        : '<p><small>Saved on this device only. <a href="' + home + 'account.html">Sign in</a> to keep it on every device.</small><br><button type="button" class="lib-clear">Clear my progress</button></p>');
    if ($('.lib-clear', host)) $('.lib-clear', host).addEventListener('click', () => {
      if (!confirm('Clear every tick on this device? This cannot be undone.')) return;
      data = { v: 1, pages: {} }; save(); location.reload();
    });
  }

  /* ---------- footer: name and licence on every page ---------- */
  function footer() {
    const f = $('footer.foot');
    if (!f || $('.lib-lic', f)) return;
    const s = document.createElement('span');
    s.className = 'lib-lic';
    s.innerHTML = LIB.name + ': free to use and share with credit (<a href="' + home + 'licence.html">CC BY 4.0</a>).';
    f.appendChild(s);
  }

  function start() {
    css(); wirePage(); wireSubject(); wireLinks(); wireHome(); footer();
  }
  /* draw again after the account's ticks arrive from the server */
  function redraw() {
    $$('.lib-pbox, .lib-tick, .lib-mini, .lib-sum, .lib-badge').forEach(n => n.remove());
    data = load();
    wirePage(); wireSubject(); wireLinks(); wireHome();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.LibProgress = { load, relOf, pageStat, groupStat, redraw, read, write, keyFor, KEY, pct, subjectPages, home };
})();
