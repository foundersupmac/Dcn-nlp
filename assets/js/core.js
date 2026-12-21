/* Classroom core: top bar, theme, teacher mode (when a page has teacher notes), reveal boxes,
   auto glossary, lecture flow, and a reusable step-through player.
   Plain JS, no build step. Works from file:// and GitHub Pages. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- theme ---------- */
  const prefersDark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = store.get('cls-theme', prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);

  function el(tag, attrs, html) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  function buildTopbar() {
    const b = document.body;
    const home = b.dataset.home || './';
    const crumb = b.dataset.crumb || '';
    const bar = el('div', { class: 'topbar', role: 'banner' });
    const hasParts = $$('section.part[data-label]').length > 0;
    const hasTeacher = $$('.tnote, .flow').length > 0;
    bar.innerHTML =
      '<div class="topbar-in">' +
      '<div class="crumb"><a href="' + home + 'index.html">Home</a>' + (crumb ? ' / ' + crumb : '') + '</div>' +
      (hasParts ? '<button class="tbtn" id="btnParts" aria-haspopup="dialog">Parts</button>' : '') +
      (hasTeacher ? '<button class="tbtn" id="btnTeacher" aria-pressed="false" title="Show lecture flow and talking points">Teacher</button>' : '') +
      '<button class="tbtn" id="btnTheme" aria-label="Switch light or dark">' + (document.documentElement.dataset.theme === 'dark' ? 'Light' : 'Dark') + '</button>' +
      '</div><div class="progress" id="prog"></div>';
    b.insertBefore(bar, b.firstChild);

    $('#btnTheme').addEventListener('click', e => {
      const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', t);
      store.set('cls-theme', t);
      e.currentTarget.textContent = t === 'dark' ? 'Light' : 'Dark';
    });

    if (hasTeacher) {
      const tb = $('#btnTeacher');
      const setT = on => {
        b.classList.toggle('teacher', on);
        tb.setAttribute('aria-pressed', on ? 'true' : 'false');
        store.set('cls-teacher', on ? '1' : '0');
      };
      setT(store.get('cls-teacher', '0') === '1');
      tb.addEventListener('click', () => setT(!b.classList.contains('teacher')));
    }

    if (hasParts) {
      const d = el('div', { class: 'drawer', role: 'dialog', 'aria-label': 'Parts of this page' });
      const items = $$('section.part[data-label]').map(s => {
        const num = $('.part-num', s);
        return '<li><a href="#' + s.id + '"><span>' + (num ? num.textContent.split('·')[0].trim() : '') + '</span>' + s.dataset.label + '</a></li>';
      }).join('');
      d.innerHTML = '<div class="scrim"></div><div class="sheet"><h4>Jump to</h4><ol>' + items + '</ol></div>';
      document.body.appendChild(d);
      const close = () => d.classList.remove('open');
      $('#btnParts').addEventListener('click', () => d.classList.add('open'));
      $('.scrim', d).addEventListener('click', close);
      $$('a', d).forEach(a => a.addEventListener('click', close));
      document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    }

    const prog = $('#prog');
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      prog.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
    };
    document.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- reveal buttons (definition checks, trace, exam corner) ---------- */
  function wireReveals(root) {
    $$('.reveal', root).forEach(btn => {
      if (btn.dataset.wired) return;
      btn.dataset.wired = '1';
      const ans = btn.nextElementSibling && btn.nextElementSibling.classList.contains('ans')
        ? btn.nextElementSibling : $('.ans', btn.parentElement);
      if (!ans) return;
      btn.setAttribute('aria-expanded', 'false');
      const label = btn.textContent;
      btn.addEventListener('click', () => {
        const open = !ans.classList.contains('show');
        ans.classList.toggle('show', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.textContent = open ? 'Hide answer' : label;
      });
    });
  }

  /* ---------- glossary: collected from every definition box ---------- */
  function buildGlossary() {
    const host = $('#glossary');
    if (!host) return;
    const defs = $$('.defn[data-term]');
    const extra = $$('#glossary-extra > div').map(d => ({ term: d.dataset.term, short: d.textContent.trim(), id: '' }));
    const all = defs.map(d => ({ term: d.dataset.term, short: d.dataset.short || '', id: d.id })).concat(extra);
    all.sort((a, b) => a.term.localeCompare(b.term));
    host.innerHTML = all.map(g =>
      '<a href="' + (g.id ? '#' + g.id : '#glossary') + '"><b>' + g.term + '</b><span>' + g.short + '</span></a>').join('');
  }

  /* ---------- lecture flow table for teacher mode ---------- */
  function buildFlow() {
    const host = $('#flow-table');
    if (!host) return;
    const rows = $$('section.part[data-label]').map(s => {
      const num = $('.part-num', s);
      const t = num ? (num.textContent.split('·')[1] || '').trim() : '';
      const goal = s.dataset.goal || '';
      return '<tr><td>' + t + '</td><td><a href="#' + s.id + '"><b>' + s.dataset.label + '</b></a><br><span class="dim">' + goal + '</span></td></tr>';
    }).join('');
    host.innerHTML = '<table><tbody>' + rows + '</tbody></table>';
  }

  /* ---------- Stepper: Next / Back / Reset / Play + numbered dots ----------
     new Stepper(hostEl, { steps: [{caption:'...'}, ...], render(i, step) {} })
     hostEl needs children: .caption, .controls (filled automatically), .dots (optional) */
  class Stepper {
    constructor(host, opts) {
      this.host = host; this.steps = opts.steps; this.render = opts.render;
      this.i = 0; this.timer = null; this.onChange = opts.onChange || null;
      this.cap = $('.caption', host);
      let ctr = $('.controls', host);
      if (!ctr) { ctr = el('div', { class: 'controls' }); host.appendChild(ctr); }
      ctr.innerHTML =
        '<button class="btn alt" data-a="back" aria-label="Previous step">&larr; Back</button>' +
        '<button class="btn" data-a="next" aria-label="Next step">Next &rarr;</button>' +
        '<button class="btn alt" data-a="play" aria-label="Play all steps">Play</button>' +
        '<button class="btn alt" data-a="reset" aria-label="Start again">Reset</button>' +
        '<span class="stepcount" aria-live="polite"></span>';
      this.count = $('.stepcount', ctr);
      this.bBack = $('[data-a=back]', ctr); this.bNext = $('[data-a=next]', ctr); this.bPlay = $('[data-a=play]', ctr);
      this.bBack.onclick = () => { this.stop(); this.go(this.i - 1); };
      this.bNext.onclick = () => { this.stop(); this.go(this.i + 1); };
      $('[data-a=reset]', ctr).onclick = () => { this.stop(); this.go(0); };
      this.bPlay.onclick = () => this.timer ? this.stop() : this.play();
      this.dots = $('.dots', host);
      host.tabIndex = host.tabIndex >= 0 ? host.tabIndex : 0;
      host.addEventListener('keydown', e => {
        if (e.target.closest('input,select,textarea')) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); this.bNext.click(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.bBack.click(); }
      });
      this.go(0);
    }
    setSteps(steps, render) { this.stop(); this.steps = steps; if (render) this.render = render; this.go(0); }
    go(i) {
      i = Math.max(0, Math.min(this.steps.length - 1, i));
      this.i = i;
      const s = this.steps[i];
      if (this.cap) {
        this.cap.innerHTML = s.caption || '';
        this.cap.classList.remove('swap'); void this.cap.offsetWidth; this.cap.classList.add('swap');
      }
      this.count.textContent = 'Step ' + (i + 1) + ' / ' + this.steps.length;
      this.bBack.disabled = i === 0;
      this.bNext.disabled = i === this.steps.length - 1;
      if (this.dots) {
        this.dots.innerHTML = this.steps.map((_, k) =>
          '<button class="' + (k === i ? 'on' : k < i ? 'done' : '') + '" aria-label="Go to step ' + (k + 1) + '">' + (k + 1) + '</button>').join('');
        $$('button', this.dots).forEach((b, k) => b.onclick = () => { this.stop(); this.go(k); });
      }
      this.render(i, s);
      if (this.onChange) this.onChange(i, s);
    }
    play() {
      if (this.i >= this.steps.length - 1) this.go(0);
      this.bPlay.textContent = 'Pause';
      this.timer = setInterval(() => {
        if (this.i >= this.steps.length - 1) return this.stop();
        this.go(this.i + 1);
      }, 1900);
    }
    stop() { if (this.timer) clearInterval(this.timer); this.timer = null; if (this.bPlay) this.bPlay.textContent = 'Play'; }
  }

  /* segmented buttons: <div class="seg" data-seg="name"><button data-v="a">A</button>... */
  function seg(host, onPick) {
    const bs = $$('button', host);
    const pick = v => {
      bs.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v ? 'true' : 'false'));
      onPick(v);
    };
    bs.forEach(b => b.addEventListener('click', () => pick(b.dataset.v)));
    return pick;
  }

  /* tiny SVG helper */
  const SVGNS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* scene(svgRoot, step): declarative SVG states for step-through visuals.
     Elements carry data-k="name". In a step:
       show: [names]   -> elements with class "opt" are hidden unless listed
       at:   {name:[x,y]} -> translate element (CSS transition animates it)
       on:   [names]   -> add class n-on (highlight)
       off:  [names]   -> add class n-off (failed / rejected)
       dim:  [names]   -> add class n-dim
       hot:  [names]   -> add class hot (links carrying data)
       text: {name:'string'} -> set text of a <text> element */
  function scene(root, st) {
    $$('[data-k]', root).forEach(e => {
      const k = e.getAttribute('data-k');
      if (e.classList.contains('opt')) e.style.display = (st.show || []).includes(k) ? '' : 'none';
      e.classList.toggle('n-on', (st.on || []).includes(k));
      e.classList.toggle('n-off', (st.off || []).includes(k));
      e.classList.toggle('n-dim', (st.dim || []).includes(k));
      e.classList.toggle('hot', (st.hot || []).includes(k));
      e.classList.toggle('cut', (st.cut || []).includes(k));
      if (st.at && st.at[k]) e.style.transform = 'translate(' + st.at[k][0] + 'px,' + st.at[k][1] + 'px)';
      if (st.text && st.text[k] !== undefined) e.textContent = st.text[k];
    });
  }

  /* ---------- gentle rise-in of each part as it scrolls into view ---------- */
  function riseIn() {
    const parts = $$('section.part');
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!parts.length || calm || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('anim');
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    parts.forEach(p => io.observe(p));
    /* a jump to a part should never land on hidden content */
    const show = () => {
      const t = location.hash && document.getElementById(location.hash.slice(1));
      if (t) (t.closest('section.part') || t).classList.add('in');
    };
    window.addEventListener('hashchange', show); show();
    window.addEventListener('beforeprint', () => parts.forEach(p => p.classList.add('in')));
  }

  window.Cls = { $, $$, Stepper, seg, svg, scene, wireReveals, store };

  document.addEventListener('DOMContentLoaded', () => {
    buildTopbar();
    wireReveals(document);
    buildGlossary();
    buildFlow();
    riseIn();
    loadLibrary();
  });

  /* ---------- library data and progress ticks (assets/js/progress.js) ---------- */
  function loadLibrary() {
    const home = document.body.dataset.home || '';
    ['assets/js/library-data.js', 'assets/js/account.js', 'assets/js/progress.js'].forEach(f => {
      const s = document.createElement('script');
      s.src = home + f + '?v=3';
      s.async = false; /* keep the order: the data, then who is signed in, then the ticks */
      document.head.appendChild(s);
    });
  }
})();
