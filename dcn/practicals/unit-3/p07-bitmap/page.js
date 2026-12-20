/* DCN Practical 3.7 · Bitmap (reservation) protocol
   The core follows bitmap.c line by line, so both give the same cycles. */
(function () {
  'use strict';

  /* ---------- core ---------- */
  function run(N, d, queue) {
    const q = queue.slice(0, N).map(x => Math.max(0, Math.min(9, x | 0)));
    while (q.length < N) q.push(0);
    const cycles = [], events = [];
    let t = 0, frames = 0, overhead = 0;
    while (q.some(x => x > 0)) {
      const c = { n: cycles.length + 1, start: t, bitmap: q.map(x => x > 0 ? 1 : 0), sends: [] };
      c.bitmap.forEach((b, j) => events.push({ type: 'bit', cycle: c.n, st: j, bit: b, from: t + j, to: t + j }));
      t += N; overhead += N;
      for (let j = 0; j < N; j++) if (q[j] > 0) {
        const s = { st: j, from: t, to: t + d - 1 };
        c.sends.push(s);
        events.push({ type: 'send', cycle: c.n, st: j, from: s.from, to: s.to, left: q[j] - 1 });
        t += d; q[j]--; frames++;
      }
      c.k = c.sends.length;
      c.eff = (c.k * d) / (N + c.k * d);
      c.end = t;
      cycles.push(c);
    }
    return { N, d, cycles, events, t, frames, overhead, data: frames * d,
      eff: t > 0 ? frames * d / t : 0, low: d / (d + N), high: d / (d + 1) };
  }
  window.BitmapCore = { run };

  if (typeof document === 'undefined') return;
  const { $, $$, svg } = window.Cls;
  const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); };
  const text = (p, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), p); t.textContent = s; return t; };
  const keyHTML = items => items.map(([c, t, dash]) => '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');

  /* copy buttons */
  $$('button.copy[data-copy]').forEach(b => b.addEventListener('click', () => {
    const src = document.getElementById(b.dataset.copy);
    const txt = src ? src.textContent : '';
    const done = ok => { b.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { b.textContent = 'Copy'; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), () => done(false));
    else {
      const r = document.createRange(); r.selectNodeContents(src);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      done(ok);
    }
  }));

  /* ---------- drawing: one row per cycle ----------
     upto = number of events shown (events in time order) */
  function drawRun(host, res, upto, o) {
    clear(host);
    o = o || {};
    const W = o.w || 640;
    const L = 58, maxLen = Math.max(1, ...res.cycles.map(c => c.end - c.start), res.N + res.d);
    const px = Math.max(4, Math.min(26, (W - L - 10) / maxLen));
    const rowH = 54, top = 16;
    const nc = Math.max(1, res.cycles.length);
    const H = top + nc * rowH + 6;
    host.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    if (o.fixedWidth) host.setAttribute('width', W);
    const shown = res.events.slice(0, upto);
    const cur = upto > 0 ? res.events[upto - 1] : null;
    res.cycles.forEach((c, ci) => {
      const y = top + ci * rowH;
      if (!shown.some(e => e.cycle === c.n)) return;
      text(host, 4, y + 18, 'Cycle ' + c.n, 'n-label');
      text(host, 4, y + 32, 'slot ' + c.start, 'n-small');
      svg('line', { class: 'link wb', x1: L, y1: y + 40, x2: L + (c.end - c.start) * px, y2: y + 40 }, host);
    });
    shown.forEach(e => {
      const ci = e.cycle - 1, c = res.cycles[ci];
      const y = top + ci * rowH;
      const x = L + (e.from - c.start) * px;
      const w = (e.to - e.from + 1) * px;
      const isCur = cur && e === cur;
      if (e.type === 'bit') {
        const g = svg('g', { class: 'cslot' + (e.bit ? ' one' : '') + (isCur ? ' cur' : '') }, host);
        svg('rect', { x: x + 0.5, y: y + 6, width: Math.max(2, w - 1), height: 30, rx: 3 }, g);
        if (px >= 9) text(g, x + w / 2, y + 26, String(e.bit), 'n-label', { 'text-anchor': 'middle' });
        if (px >= 14) text(host, x + w / 2, y + 50, String(e.st), 'n-small', { 'text-anchor': 'middle' });
      } else {
        const g = svg('g', { class: 'dframe' + (isCur ? ' cur' : '') }, host);
        svg('rect', { x: x + 0.5, y: y + 6, width: w - 1, height: 30, rx: 5 }, g);
        text(g, x + w / 2, y + 26, (w > 44 ? 'Stn ' : '') + e.st, 'n-label', { 'text-anchor': 'middle' });
      }
    });
    return { px };
  }

  function stationsHTML(N, q, active, editable) {
    let h = '';
    for (let j = 0; j < N; j++) {
      const cls = 'stn' + (q[j] > 0 ? ' has' : '') + (active === j ? ' now' : '');
      h += (editable ? '<button type="button" ' : '<span ') + 'class="' + cls + '" data-j="' + j + '" aria-label="Station ' + j + ', ' + q[j] + ' frames waiting">' +
        '<b>' + j + '</b><small>' + (q[j] > 0 ? q[j] + ' waiting' : 'idle') + '</small>' + (editable ? '</button>' : '</span>');
    }
    return h;
  }
  /* queue left after the first `upto` events */
  function queuesAt(res, q0, upto) {
    const q = q0.slice();
    res.events.slice(0, upto).forEach(e => { if (e.type === 'send') q[e.st]--; });
    return q;
  }

  /* ---------- scroll scene ---------- */
  const SC = $('#bm-scene');
  if (SC) {
    const Q1 = [0, 2, 0, 1, 0, 0, 0, 1], QALL = [1, 1, 1, 1, 1, 1, 1, 1], QONE = [0, 0, 0, 0, 0, 1, 0, 0];
    const r1 = run(8, 4, Q1), rAll = run(8, 4, QALL), rOne = run(8, 4, QONE);
    const KBIT = [['w3', 'Purple boxes: contention slots, one bit per station (shaded = 1, a reservation)'], ['story', 'Orange outline: this step']];
    const KALL = KBIT.concat([['w1', 'Blue: data frame, d = 4 slots']]);
    const S = [
      { r: r1, q: Q1, upto: 0, key: [], c: '8 stations, frames waiting at 1, 3 and 7' },
      { r: r1, q: Q1, upto: 4, key: KBIT, c: 'Contention slots 0 to 3: bitmap <b>0 1 0 1</b>' },
      { r: r1, q: Q1, upto: 8, key: KBIT, c: 'Bitmap <b>0 1 0 1 0 0 0 1</b>' },
      { r: r1, q: Q1, upto: 8, key: KBIT, c: 'Who goes first?' },
      { r: r1, q: Q1, upto: 9, key: KALL, c: 'Station 1 sends: slots 8 to 11' },
      { r: r1, q: Q1, upto: 11, key: KALL, c: 'Then 3, then 7. <b style="color:var(--ok)">No collisions</b>' },
      { r: r1, q: Q1, upto: 19, key: KALL, c: 'Cycle 2 bitmap: only station 1' },
      { r: r1, q: Q1, upto: 20, key: KALL, c: 'All 4 frames sent in <b>32</b> slots' },
      { r: r1, q: Q1, upto: 20, key: KALL, c: 'Efficiency <b>16 / 32 = 0.5</b>' },
      { r: rAll, q: QALL, upto: 0, key: KALL, c: 'All 8 stations busy: efficiency?' },
      { r: rAll, q: QALL, upto: 16, key: KALL, c: 'High load: <b>32 / 40 = 0.8 = d/(d+1)</b>' },
      { r: rOne, q: QONE, upto: 9, key: KALL, c: 'Low load: <b>4 / 12 = 0.33 = d/(d+N)</b>' }
    ];
    const draw = i => {
      const s = S[i];
      drawRun(SC, s.r, s.upto, { w: 360 });
      const cur = s.upto ? s.r.events[s.upto - 1] : null;
      $('#bm-scene-st').innerHTML = stationsHTML(8, queuesAt(s.r, s.q, s.upto), cur ? cur.st : -1, false);
      $('#bm-scene-key').innerHTML = keyHTML(s.key);
      $('#bm-scene-count').innerHTML = s.c;
    };
    draw(0);
    Path.scrolly($('#bm-scrolly'), i => draw(i));
  }

  /* ---------- the lab ---------- */
  const lab = $('#lab-bitmap');
  if (!lab) return;
  const nIn = $('#bm-n'), dIn = $('#bm-d'), stBox = $('#bm-st'), tl = $('#bm-tl');
  let q = [0, 2, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0];
  let stepper = null, res = null;
  const f4 = v => v.toFixed(4);

  function caption(e, i) {
    if (!e) return 'Press <b>Next</b> to start the first contention period. Tap a station above to change how many frames it has waiting (0 to 3).';
    if (e.type === 'bit') return 'Cycle ' + e.cycle + ', contention slot ' + e.from + ': station <b>' + e.st + '</b> ' +
      (e.bit ? 'has a frame, so it sends a <b>1</b> in its own slot.' : 'has nothing, so its slot stays <b>0</b>.');
    return 'Cycle ' + e.cycle + ': station <b>' + e.st + '</b> sends its frame in slots ' + e.from + ' to ' + e.to +
      '. Only stations that sent a 1 may send, lowest number first. ' + (e.left > 0 ? e.left + (e.left > 1 ? ' more frames wait' : ' more frame waits') + ' at this station for the next cycle.' : 'Its queue is now empty.');
  }

  function rebuild() {
    const N = +nIn.value, d = +dIn.value;
    $('#bm-nv').textContent = N; $('#bm-dv').textContent = d;
    const q0 = q.slice(0, N);
    res = run(N, d, q0);
    $('#bm-cycles').textContent = res.cycles.length;
    $('#bm-frames').textContent = res.frames;
    $('#bm-time').textContent = res.t;
    $('#bm-over').textContent = res.overhead;
    $('#bm-eff').textContent = res.t ? f4(res.eff) : '-';
    $('#bm-low').textContent = f4(res.low);
    $('#bm-high').textContent = f4(res.high);
    $('#bm-cmd').textContent = N + ', ' + d + ', ' + q0.join(' ');
    const steps = [{ caption: caption(null), upto: 0 }];
    res.events.forEach((e, i) => steps.push({ caption: caption(e, i), upto: i + 1 }));
    steps.push({ caption: res.frames ? '<b>Done.</b> ' + res.frames + ' frames in ' + res.cycles.length + ' cycle' + (res.cycles.length > 1 ? 's' : '') + ', ' + res.t + ' slots in all, of which ' + res.overhead + ' were contention slots. Efficiency = ' + res.data + ' / ' + res.t + ' = <b>' + f4(res.eff) + '</b>.' : 'No station has a frame. The contention period would just repeat with an all-zero bitmap.', upto: res.events.length, done: true });
    const render = (i, s) => {
      drawRun(tl, res, s.upto, { w: Math.max(360, Math.min(900, 58 + (N + N * d) * 14 + 10)), fixedWidth: true });
      const cur = s.upto ? res.events[s.upto - 1] : null;
      stBox.innerHTML = stationsHTML(N, queuesAt(res, q0, s.upto), s.done ? -1 : (cur ? cur.st : -1), true);
      $$('button.stn', stBox).forEach(b => b.addEventListener('click', () => { const j = +b.dataset.j; q[j] = (q[j] + 1) % 4; rebuild(); }));
      const k = [['w3', 'Purple boxes: contention slots, one bit each (shaded = 1, a reservation)'], ['w1', 'Blue box: data frame, ' + d + ' slots'], ['story', 'Orange outline: this step']];
      $('#bm-key').innerHTML = keyHTML(k);
    };
    if (!stepper) stepper = new Cls.Stepper($('#bm-player'), { steps, render });
    else stepper.setSteps(steps, render);
    const busy = q0.filter(x => x > 0).length;
    $('#bm-insight').innerHTML = busy === 0 ? 'No station is ready: nothing to send.' :
      'Cycle 1 has <b>' + res.cycles[0].k + '</b> ready station' + (res.cycles[0].k > 1 ? 's' : '') + ' out of ' + N + ': cycle efficiency ' + res.cycles[0].k + '×' + d + ' / (' + N + ' + ' + res.cycles[0].k + '×' + d + ') = <b>' + f4(res.cycles[0].eff) + '</b>. ' +
      'The more stations that are ready, the closer each cycle gets to d/(d+1) = ' + f4(res.high) + '; with one ready station it falls to d/(d+N) = ' + f4(res.low) + '.';
  }
  nIn.addEventListener('input', rebuild);
  dIn.addEventListener('input', rebuild);
  const PRE = { tan: [0, 2, 0, 1, 0, 0, 0, 1], all: Array(16).fill(1), one: [0, 0, 0, 0, 0, 1], none: [] };
  $$('#bm-pre button').forEach(b => b.addEventListener('click', () => {
    const p = PRE[b.dataset.p];
    q = Array(16).fill(0).map((_, j) => p[j] || 0);
    if (b.dataset.p === 'tan') nIn.value = 8;
    rebuild();
  }));
  rebuild();
})();
