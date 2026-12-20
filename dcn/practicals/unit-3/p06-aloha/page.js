/* DCN Practical 3.6 · Pure and slotted ALOHA simulator
   Same random numbers and the same rules as aloha.c, so a class that uses
   the same seed sees the same run on every phone and in the C program. */
(function () {
  'use strict';
  const FT = 100, STATIONS = 5, M = 2147483647;
  const NAMES = ['A', 'B', 'C', 'D', 'E'];

  /* ---------- core (pure functions, checked against aloha.c) ---------- */
  function rng(seed) {
    let s = (seed > 0 && seed < M) ? Math.floor(seed) : 1;
    return () => (s = (s * 16807) % M);
  }
  function run(G, T, seed) {
    const r = rng(seed);
    const k = Math.min(20000, Math.floor(G * T + 0.5));
    const f = [];
    for (let i = 0; i < k; i++) {
      const start = r() % (T * FT);
      const station = r() % STATIONS;
      f.push({ start, station, id: i });
    }
    f.sort((a, b) => a.start - b.start || a.id - b.id);
    f.forEach(x => { x.slot = Math.floor(x.start / FT) + 1; });
    let sp = 0, ss = 0;
    f.forEach((x, i) => {
      const cb = i > 0 && x.start - f[i - 1].start < FT;
      const ca = i < k - 1 && f[i + 1].start - x.start < FT;
      x.okPure = !(cb || ca);
      x.okSlot = !((i > 0 && f[i - 1].slot === x.slot) || (i < k - 1 && f[i + 1].slot === x.slot));
      sp += x.okPure; ss += x.okSlot;
    });
    return { G, T, seed, k, frames: f, succPure: sp, succSlot: ss, sPure: sp / T, sSlot: ss / T,
      fPure: G * Math.exp(-2 * G), fSlot: G * Math.exp(-G) };
  }
  const fmtT = t => Math.floor(t / FT) + '.' + String(t % FT).padStart(2, '0');
  window.AlohaCore = { run, rng, fmtT };

  if (typeof document === 'undefined') return;
  const { $, $$, svg } = window.Cls;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); };
  const text = (p, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), p); t.textContent = s; return t; };
  const keyHTML = items => items.map(([c, t, dash]) => '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');

  /* ---------- copy buttons ---------- */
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

  /* ---------- scroll scene: how ALOHA frames collide ---------- */
  const SC = $('#al-scene');
  if (SC) {
    const X0 = 20, PX = 55; /* 1 frame time = 55 px */
    const X = t => X0 + t * PX;
    const LANES = 3, LY = i => 40 + i * 42;
    /* fixed little story: four frames on a shared channel */
    const SF = [
      { s: 0.3, st: 0, lane: 0 }, { s: 0.9, st: 1, lane: 1 }, { s: 2.6, st: 2, lane: 0 }, { s: 4.2, st: 3, lane: 0 }
    ];
    function frameBox(g, x, w, y, st, cls, label) {
      const grp = svg('g', { class: 'fr ' + (cls || '') }, g);
      svg('rect', { class: 'fbody', x, y, width: w, height: 28, rx: 5 }, grp);
      svg('rect', { class: 'fstrip', x: x + 2, y: y + 2, width: Math.max(2, w - 4), height: 4, rx: 2, style: 'fill:var(--w' + (st + 1) + ')' }, grp);
      text(grp, x + w / 2, y + 21, label || NAMES[st], 'n-label', { 'text-anchor': 'middle' });
      return grp;
    }
    const sceneKey = $('#al-scene-key');
    const base = [
      { show: [], key: [['wbase', 'Grey line: the one shared channel (time runs to the right)']], c: 'Channel idle' },
      { show: [0], key: [['w1', 'Blue strip: station A'], ['ok', 'Green: frame got through']], ok: [0], c: 'A sends at once' },
      { show: [0, 1], key: [['w1', 'Station A'], ['w2', 'Station B']], plain: [0, 1], c: 'B starts 0.6 frame time later' },
      { show: [0, 1], key: [['w1', 'Station A'], ['w2', 'Station B'], ['bad', 'Red: frames overlapped, both lost']], bad: [0, 1], overlap: true, c: 'Collision: <b style="color:var(--bad)">2 lost</b>' },
      { show: [0, 1, 2], key: [['w3', 'Station C'], ['ok', 'Green: nobody overlaps C'], ['bad', 'Red: A and B collided']], bad: [0, 1], ok: [2], c: 'C is alone: <b style="color:var(--ok)">1 good</b>' },
      { show: [2], vul: 2, key: [['w3', 'Station C'], ['bad', 'Red band: vulnerable time, 2 frame times', 1]], ok: [2], c: 'Pure: vulnerable time <b>2 T<sub>fr</sub></b>' },
      { show: [], slots: true, key: [['wbase', 'Dashed lines: slot boundaries, one frame time apart', 1]], c: 'Slotted: time cut into slots' },
      { show: [0, 1, 2, 3], slots: true, slotted: true, key: [['wbase', 'Dot: when the frame was ready'], ['bad', 'Red: same slot'], ['ok', 'Green: alone in its slot']], c: 'Frames wait for the next slot' },
      { show: [2], slots: true, slotted: true, vul: 1, key: [['bad', 'Red band: vulnerable time, 1 frame time', 1]], ok: [2], c: 'Slotted: vulnerable time <b>1 T<sub>fr</sub></b>' },
      { show: [], curve: true, key: [['w1', 'Blue: pure ALOHA, S = G e^(−2G)'], ['w2', 'Orange: slotted ALOHA, S = G e^(−G)']], c: 'Best: <b>18.4%</b> and <b>36.8%</b>' }
    ];
    /* the two guess cards repeat the picture of the card before them */
    const steps = [0, 1, 2, 2, 3, 4, 5, 6, 6, 7, 8, 9].map(i => base[i]);
    function draw(i) {
      const st = steps[i];
      clear(SC);
      if (st.curve) { drawCurve(SC, { w: 360, h: 190, marks: true }); }
      else {
        svg('line', { class: 'link wb', x1: X0, y1: 168, x2: 350, y2: 168 }, SC);
        for (let t = 0; t <= 5; t++) { text(SC, X(t), 184, t + '', 'n-small', { 'text-anchor': 'middle' }); }
        text(SC, 350, 160, 'time →', 'n-small', { 'text-anchor': 'end' });
        if (st.slots) for (let t = 0; t <= 5; t++) svg('line', { class: 'slotline', x1: X(t), y1: 26, x2: X(t), y2: 168 }, SC);
        if (st.vul) {
          const f = SF[2];
          const a = st.vul === 2 ? f.s - 1 : Math.floor(f.s), b = st.vul === 2 ? f.s + 1 : Math.floor(f.s) + 1;
          svg('rect', { class: 'vband', x: X(st.slotted ? Math.floor(f.s) : a), y: 28, width: (b - a) * PX, height: 132 }, SC);
          text(SC, X((st.slotted ? Math.floor(f.s) : a)) + 4, 24, st.vul === 2 ? 'vulnerable time = 2 frame times' : 'ready in this slot: same slot as C', 'n-small');
        }
        st.show.forEach(j => {
          const f = SF[j];
          const s = st.slotted ? Math.floor(f.s) + 1 : f.s;
          const lane = st.slotted ? (j === 1 ? 1 : 0) : f.lane;
          let cls = '';
          if ((st.ok || []).includes(j)) cls = 'good';
          if ((st.bad || []).includes(j)) cls = 'bad';
          if (st.slotted && !st.ok) cls = (j === 0 || j === 1) ? 'bad' : 'good';
          frameBox(SC, X(s), PX - 2, LY(lane), f.st, cls);
          if (st.slotted) svg('circle', { class: 'arr', cx: X(f.s), cy: LY(lane) + 14, r: 3.5 }, SC);
        });
        if (st.overlap) svg('rect', { class: 'olap', x: X(0.9), y: LY(0) - 4, width: 0.4 * PX, height: 78 }, SC);
      }
      sceneKey.innerHTML = keyHTML(st.key);
      $('#al-scene-count').innerHTML = st.c;
    }
    draw(0);
    Path.scrolly($('#al-scrolly'), i => draw(i));
  }

  /* ---------- throughput curve (scene and lab) ---------- */
  function drawCurve(host, o) {
    const W = o.w, H = o.h, L = 38, R = 12, Tp = 14, B = 30;
    const gx = g => L + g / 3 * (W - L - R), sy = s => Tp + (1 - s / 0.4) * (H - Tp - B);
    for (let s = 0; s <= 0.4001; s += 0.1) {
      svg('line', { class: 'grid', x1: L, x2: W - R, y1: sy(s), y2: sy(s) }, host);
      text(host, L - 5, sy(s) + 3, s.toFixed(1), 'n-small', { 'text-anchor': 'end' });
    }
    for (let g = 0; g <= 3; g += 0.5) text(host, gx(g), H - B + 14, String(g), 'n-small', { 'text-anchor': 'middle' });
    text(host, W - R, H - 4, 'offered load G', 'n-small', { 'text-anchor': 'end' });
    text(host, 4, 10, 'throughput S', 'n-small');
    const path = f => { let d = ''; for (let i = 0; i <= 120; i++) { const g = i / 40; d += (i ? 'L' : 'M') + gx(g).toFixed(1) + ' ' + sy(f(g)).toFixed(1); } return d; };
    svg('path', { class: 'link w1', d: path(g => g * Math.exp(-2 * g)) }, host);
    svg('path', { class: 'link w2', d: path(g => g * Math.exp(-g)) }, host);
    if (o.marks) {
      [[0.5, 0.5 * Math.exp(-1), 'w1', '0.184 at G = 0.5'], [1, Math.exp(-1), 'w2', '0.368 at G = 1']].forEach(([g, s, c, t]) => {
        svg('circle', { cx: gx(g), cy: sy(s), r: 4.5, style: 'fill:var(--' + c + ')' }, host);
        text(host, gx(g) + 7, sy(s) - 6, t, 'n-small');
      });
    }
    return { gx, sy };
  }

  /* ---------- the lab ---------- */
  const lab = $('#lab-aloha');
  if (!lab) return;
  const gIn = $('#al-g'), seedIn = $('#al-seed'), tl = $('#al-tl'), cv = $('#al-curve');
  let T = 20, mode = 'pure', sweep = null;
  const fx = (v, n) => v.toFixed(n);

  function drawTimeline(res) {
    clear(tl);
    const PX = 30, X0 = 16, W = X0 * 2 + T * PX;
    /* lanes: put each frame in the first lane that is free */
    const lanesEnd = [];
    const placed = res.frames.map(f => {
      const s = mode === 'pure' ? f.start : f.slot * FT;
      let lane = lanesEnd.findIndex(e => e <= s);
      if (lane < 0) { lane = lanesEnd.length; lanesEnd.push(0); }
      lanesEnd[lane] = s + FT;
      return { f, s, lane };
    });
    const nl = Math.max(1, lanesEnd.length);
    const H = 34 + nl * 30 + 26;
    tl.setAttribute('viewBox', '0 0 ' + (W + 14) + ' ' + H);
    tl.setAttribute('width', W + 14);
    const X = t => X0 + t / FT * PX;
    const base = 30 + nl * 30;
    for (let t = 0; t <= T + 1; t++) {
      if (mode === 'slotted' || t % 5 === 0) svg('line', { class: mode === 'slotted' ? 'slotline' : 'grid', x1: X(t * FT), x2: X(t * FT), y1: 18, y2: base }, tl);
      if (t % (T > 12 ? 2 : 1) === 0 && t <= T) text(tl, X(t * FT), base + 16, t + '', 'n-small', { 'text-anchor': 'middle' });
    }
    svg('line', { class: 'link wb', x1: X0, y1: base, x2: X((T + 1) * FT), y2: base }, tl);
    text(tl, X0, 12, mode === 'pure' ? 'Pure ALOHA: each frame is sent the moment it is ready' : 'Slotted ALOHA: each frame waits for the next slot boundary', 'n-small');
    placed.forEach(({ f, s, lane }) => {
      const ok = mode === 'pure' ? f.okPure : f.okSlot;
      const y = 22 + lane * 30;
      const g = svg('g', { class: 'fr ' + (ok ? 'good' : 'bad') }, tl);
      svg('rect', { class: 'fbody', x: X(s) + 0.5, y, width: PX - 1, height: 24, rx: 4 }, g);
      svg('rect', { class: 'fstrip', x: X(s) + 2, y: y + 2, width: PX - 4, height: 4, rx: 2, style: 'fill:var(--w' + (f.station + 1) + ')' }, g);
      text(g, X(s) + PX / 2, y + 18, NAMES[f.station], 'n-label', { 'text-anchor': 'middle', style: 'font-size:10px' });
      const tt = svg('title', {}, g); tt.textContent = 'Station ' + NAMES[f.station] + ', ready at ' + fmtT(f.start) + (mode === 'slotted' ? ', sent in slot ' + f.slot : '') + ': ' + (ok ? 'got through' : 'collided');
      if (mode === 'slotted') svg('circle', { class: 'arr', cx: X(f.start), cy: y + 12, r: 2.6 }, tl);
    });
  }

  function drawLabCurve(res, long) {
    clear(cv);
    const { gx, sy } = drawCurve(cv, { w: 360, h: 210 });
    if (sweep) sweep.forEach(p => {
      svg('circle', { class: 'mdot', cx: gx(p.G), cy: sy(p.sPure), r: 2.6, style: 'stroke:var(--w1)' }, cv);
      svg('circle', { class: 'mdot', cx: gx(p.G), cy: sy(p.sSlot), r: 2.6, style: 'stroke:var(--w2)' }, cv);
    });
    svg('line', { class: 'gnow', x1: gx(res.G), x2: gx(res.G), y1: sy(0.4), y2: sy(0) }, cv);
    svg('circle', { cx: gx(long.G), cy: sy(long.sPure), r: 5, style: 'fill:var(--w1)' }, cv);
    svg('circle', { cx: gx(long.G), cy: sy(long.sSlot), r: 5, style: 'fill:var(--w2)' }, cv);
  }

  function update() {
    const G = Math.round(+gIn.value * 10) / 10;
    let seed = Math.floor(+seedIn.value);
    if (!(seed > 0 && seed < M)) seed = 1;
    $('#al-gv').textContent = fx(G, 1);
    const res = run(G, T, seed);
    const long = run(G, 2000, seed);
    drawTimeline(res);
    drawLabCurve(res, long);
    $('#al-k').textContent = res.k;
    $('#al-sp').textContent = res.succPure + ' / ' + res.k;
    $('#al-ss').textContent = res.succSlot + ' / ' + res.k;
    $('#al-msp').textContent = fx(res.sPure, 3);
    $('#al-mss').textContent = fx(res.sSlot, 3);
    $('#al-lp').textContent = fx(long.sPure, 4);
    $('#al-ls').textContent = fx(long.sSlot, 4);
    $('#al-fp').textContent = fx(long.fPure, 4);
    $('#al-fs').textContent = fx(long.fSlot, 4);
    $('#al-cmd').textContent = G + ', ' + T + ', ' + seed;
    const lost = mode === 'pure' ? res.k - res.succPure : res.k - res.succSlot;
    $('#al-tl-key').innerHTML = keyHTML(NAMES.map((n, i) => ['w' + (i + 1), 'Station ' + n]).concat([['ok', 'Green box: got through (' + (res.k - lost) + ')'], ['bad', 'Red box: collided (' + lost + ')']]));
    const better = long.succSlot / Math.max(1, long.succPure);
    let tip;
    if (G <= 0.3) tip = 'Light load: few frames meet, so almost everything that is sent gets through, but the channel is idle most of the time.';
    else if (Math.abs(G - 0.5) < 0.05) tip = 'G = 0.5 is the best point for <b>pure</b> ALOHA: S = 0.5 × e^(−1) ≈ 0.184.';
    else if (Math.abs(G - 1) < 0.05) tip = 'G = 1 is the best point for <b>slotted</b> ALOHA: S = e^(−1) ≈ 0.368. Pure ALOHA has already fallen to 0.135.';
    else if (G > 1.5) tip = 'Overload: most frames collide. Pushing more frames makes throughput <b>fall</b>, not rise.';
    else tip = 'Slotted ALOHA delivers about <b>' + fx(better, 1) + ' times</b> as many frames as pure ALOHA here, from the same arrivals.';
    $('#al-insight').innerHTML = 'Short run of ' + T + ' frame times: ' + res.k + ' frames, measured S = ' + fx(res.sPure, 3) + ' (pure) and ' + fx(res.sSlot, 3) +
      ' (slotted). A short run is noisy. Over 2000 frame times the measured values come within about ' +
      fx(Math.max(Math.abs(long.sPure - long.fPure), Math.abs(long.sSlot - long.fSlot)), 3) + ' of the formulas. ' + tip;
  }
  gIn.addEventListener('input', () => { sweep = null; update(); });
  seedIn.addEventListener('input', () => { sweep = null; update(); });
  $('#al-new').addEventListener('click', () => { seedIn.value = (Math.floor(+seedIn.value) || 0) + 1; sweep = null; update(); });
  Cls.seg($('#al-mode'), v => { mode = v; update(); })('pure');
  Cls.seg($('#al-t'), v => { T = +v; update(); })('20');
  $('#al-sweep').addEventListener('click', () => {
    let seed = Math.floor(+seedIn.value); if (!(seed > 0 && seed < M)) seed = 1;
    sweep = [];
    for (let i = 1; i <= 30; i++) sweep.push(run(i / 10, 2000, seed));
    update();
    const bp = sweep.reduce((a, b) => b.sPure > a.sPure ? b : a), bs = sweep.reduce((a, b) => b.sSlot > a.sSlot ? b : a);
    $('#al-sweep-out').innerHTML = 'Measured best: pure <b>' + fx(bp.sPure, 3) + '</b> at G = ' + fx(bp.G, 1) + ', slotted <b>' + fx(bs.sSlot, 3) + '</b> at G = ' + fx(bs.G, 1) + '. Theory: 0.184 at G = 0.5 and 0.368 at G = 1.';
  });
  update();
})();
