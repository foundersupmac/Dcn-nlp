/* ==========================================================
   Learning-path template engine (works with core.js)
   - path chip + hero rail: shows which stage of the lecture you are in
   - scroll scene: sticky graphic driven by step cards (with Back/Next)
   - guess-then-see cards, flip key words, unit map, faded examples
   Pages call Path.scrolly(root, onStep) for their own scene.
   ========================================================== */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const hasIO = 'IntersectionObserver' in window;
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const norm = v => String(v).trim().toLowerCase().replace(/\s+/g, '');

  /* ---------- where am I: chip at the bottom + rail in the hero ---------- */
  function pathChip() {
    const parts = $$('section.part.tp[data-label]');
    if (!parts.length) return;
    const chip = document.createElement('button');
    chip.className = 'pchip';
    chip.type = 'button';
    chip.setAttribute('aria-label', 'Show all stages of this lecture');
    chip.innerHTML = '<span class="n">1/' + parts.length + '</span><span class="t"></span>';
    document.body.appendChild(chip);
    chip.addEventListener('click', () => { const b = $('#btnParts'); if (b) b.click(); });
    const rail = $$('.lpath a');
    const set = i => {
      const p = parts[i];
      chip.querySelector('.n').textContent = (i + 1) + '/' + parts.length;
      chip.querySelector('.t').textContent = p.dataset.label;
      rail.forEach((a, j) => { a.classList.toggle('now', j === i); a.classList.toggle('done', j < i); });
    };
    set(0);
    const hero = $('header.hero');
    const onScroll = () => {
      chip.classList.toggle('show', hero ? hero.getBoundingClientRect().bottom < 80 : true);
      const line = innerHeight * 0.35;
      let cur = 0;
      parts.forEach((p, i) => { if (p.getBoundingClientRect().top < line) cur = i; });
      set(cur);
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- scroll scene ----------
     root: .scrolly element with .sfig (holds svg, .sbar, .sdots) and .steps > .step
     onStep(i, stepEl): page draws scene i */
  function scrolly(root, onStep) {
    const steps = $$('.step', root);
    const dots = $('.sdots', root);
    const prev = $('[data-s="prev"]', root), next = $('[data-s="next"]', root);
    let cur = -1;
    if (dots) dots.innerHTML = steps.map(() => '<i></i>').join('');
    const go = i => {
      if (i === cur || i < 0 || i >= steps.length) return;
      cur = i;
      steps.forEach((s, j) => s.classList.toggle('on', j === i));
      if (dots) $$('i', dots).forEach((d, j) => d.classList.toggle('on', j === i));
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === steps.length - 1;
      onStep(i, steps[i]);
    };
    const jump = i => {
      if (i < 0 || i >= steps.length) return;
      go(i);
      if (!root.classList.contains('no-io')) {
        const fig = $('.sfig', root);
        const wide = innerWidth >= 900;
        const off = wide ? innerHeight * 0.3 : (fig ? fig.getBoundingClientRect().height + 70 : 300);
        const y = steps[i].querySelector('.scard').getBoundingClientRect().top + scrollY - off;
        scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });
      }
    };
    if (prev) prev.addEventListener('click', () => jump(cur - 1));
    if (next) next.addEventListener('click', () => jump(cur + 1));
    steps.forEach((s, i) => s.addEventListener('click', e => { if (!e.target.closest('button,input,a')) go(i); }));

    if (!hasIO) { root.classList.add('no-io'); go(0); return { go }; }
    /* pick the step whose card crosses a line just below the sticky graphic */
    const pick = () => {
      const wide = innerWidth >= 900;
      const fig = $('.sfig', root);
      const line = wide ? innerHeight * 0.5 : Math.min(innerHeight * 0.82, (fig ? fig.getBoundingClientRect().bottom : 0) + innerHeight * 0.22);
      let best = 0;
      steps.forEach((s, i) => { if (s.querySelector('.scard').getBoundingClientRect().top < line) best = i; });
      go(best);
    };
    let raf = 0;
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; pick(); }); }, { passive: true });
    addEventListener('resize', pick);
    go(0); pick();
    return { go };
  }

  /* ---------- guess, then see ---------- */
  function guesses() {
    $$('.guess').forEach(g => {
      const fb = $('.gfb', g);
      const bs = $$('.gopts button', g);
      bs.forEach(b => b.addEventListener('click', () => {
        if (g.dataset.done) return;
        g.dataset.done = '1';
        const right = b.dataset.right === '1';
        bs.forEach(x => { if (x.dataset.right === '1') x.classList.add('right'); x.setAttribute('aria-disabled', 'true'); });
        if (!right) b.classList.add('wrong');
        if (fb) {
          const lead = right ? '<b style="color:var(--ok)">Your guess was right.</b> ' : '<b style="color:var(--bad)">Not quite, and that is how we learn.</b> ';
          fb.innerHTML = lead + fb.innerHTML;
          fb.classList.add('show');
        }
        g.dispatchEvent(new CustomEvent('guessed', { detail: { right } }));
      }));
    });
  }

  /* ---------- key words: tap to flip ---------- */
  function keyWords() {
    $$('.kcard').forEach(k => {
      k.setAttribute('aria-pressed', 'false');
      k.addEventListener('click', () => k.setAttribute('aria-pressed', k.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'));
    });
  }

  /* ---------- unit map ---------- */
  function unitMap() {
    $$('.umap').forEach(m => {
      const card = $('.ucard', m);
      const ns = $$('.unode', m);
      const show = n => {
        ns.forEach(x => x.setAttribute('aria-pressed', x === n ? 'true' : 'false'));
        card.innerHTML = '<span class="tag">Lecture ' + n.dataset.n + (n.classList.contains('here') ? ' · this lecture' : '') + '</span><br>' +
          '<b>' + n.dataset.story + '</b><br><span class="dim">' + n.dataset.topic + '</span>' +
          (n.dataset.href ? '<br><a href="' + n.dataset.href + '">Open lecture ' + n.dataset.n + '</a>' : '<br><span class="dim">Coming in phase 2</span>');
      };
      ns.forEach(n => n.addEventListener('click', () => show(n)));
      const here = $('.unode.here', m) || ns[0];
      show(here);
      const tr = $('.utrack', m);
      if (tr && here) tr.scrollLeft = Math.max(0, here.offsetLeft - tr.clientWidth / 2 + 37);
    });
  }

  /* ---------- worked examples ---------- */
  function examples() {
    /* fully worked: reveal one step at a time */
    $$('.wex[data-reveal]').forEach(w => {
      const items = $$('li', w);
      const btn = $('.btn', w);
      let shown = 1;
      items.forEach((li, i) => li.classList.toggle('hidden', i >= shown));
      const upd = () => { btn.textContent = shown >= items.length ? 'Start again' : 'Show step ' + (shown + 1); };
      upd();
      btn.addEventListener('click', () => {
        if (shown >= items.length) { shown = 1; items.forEach((li, i) => li.classList.toggle('hidden', i >= 1)); }
        else { items[shown].classList.remove('hidden'); items[shown].classList.add('fresh'); shown++; }
        upd();
      });
    });
    /* your steps: type and check */
    $$('.ans-in').forEach(a => {
      const inp = $('input', a), fb = $('.fb', a), btn = $('button.check', a);
      const ok = (a.dataset.ans || '').split('|').map(norm);
      let tries = 0;
      const check = () => {
        const v = norm(inp.value);
        if (!v) { fb.className = 'fb no'; fb.textContent = 'Type a number first.'; return; }
        tries++;
        const good = ok.includes(v);
        inp.classList.toggle('ok', good); inp.classList.toggle('no', !good);
        fb.className = 'fb ' + (good ? 'ok' : 'no');
        fb.textContent = good ? 'Right. ' + (a.dataset.why || '') : (tries >= 2 ? 'The answer is ' + ok[0] + '. ' + (a.dataset.why || '') : 'Not yet. Try once more, or open the hint.');
      };
      btn.addEventListener('click', check);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
    });
    $$('.linkbtn[data-hint]').forEach(b => b.addEventListener('click', () => {
      const h = document.getElementById(b.dataset.hint);
      if (h) { h.classList.toggle('show'); b.textContent = h.classList.contains('show') ? 'Hide hint' : 'Show a hint'; }
    }));
  }

  window.Path = { scrolly, $, $$ };
  document.addEventListener('DOMContentLoaded', () => {
    pathChip(); guesses(); keyWords(); unitMap(); examples();
  });
})();
