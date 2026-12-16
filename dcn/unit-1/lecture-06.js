/* DCN Lecture 6: multiplexing scene and lab, spread spectrum scene, DSSS lab, guided media scene, fibre lab */
(function () {
  const { svg, $, $$, seg } = window.Cls;
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const rect = (g, x, y, w, h, style, extra) => svg('rect', Object.assign({ x, y, width: w, height: h, rx: 3, style }, extra || {}), g);
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fmtN = (x, d) => Number(x.toFixed(d === undefined ? 0 : d)).toLocaleString('en-US');
  const fmtBps = x => x >= 1e6 ? fmtN(x / 1e6, 3) + ' Mbps' : x >= 1e3 ? fmtN(x / 1e3, 2) + ' kbps' : fmtN(x, 0) + ' bps';
  const fmtT = s => s >= 1 ? fmtN(s, 3) + ' s' : s >= 1e-3 ? fmtN(s * 1e3, 3) + ' ms' : fmtN(s * 1e6, 3) + ' µs';
  const UC = ['w1', 'w2', 'w3', 'w4'], UN = ['Floor 1', 'Floor 2', 'Floor 3', 'CCTV'];
  window.L6 = {};

  /* ---------- what travels on the link: shared by the scene and the lab ---------- */
  function drawChart(g, type, active, o) {
    const x0 = o.x, y0 = o.y, W = o.w, H = o.h;
    if (type === 'mix') {
      for (let u = 0; u < 4; u++) rect(g, x0 + 90 + u * 6, y0 + 20 + u * 6, 120, 34, 'fill:var(--' + UC[u] + ');opacity:.45');
      txt(g, x0 + W / 2, y0 + H - 6, 'all four on one wire at once: unreadable', 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--bad)' });
      return;
    }
    if (type === 'fdm') {
      const n = o.n || 4, B = o.B || 100, G = o.G === undefined ? 10 : o.G;
      const tot = n * B + (n - 1) * G, sc = (W - 10) / tot;
      let x = x0 + 5;
      svg('line', { class: 'axis', x1: x0, y1: y0 + H - 18, x2: x0 + W, y2: y0 + H - 18 }, g);
      for (let c = 0; c < n; c++) {
        const on = active[c % 4];
        const w = B * sc;
        rect(g, x, y0 + 14, w, H - 34, on ? 'fill:var(--' + UC[c % 4] + ');opacity:.85' : 'fill:var(--bad-soft);stroke:var(--bad);stroke-dasharray:4 3', { 'data-band': c });
        txt(g, x + w / 2, y0 + 34, on ? (n === 4 ? UN[c] : 'Ch ' + (c + 1)) : 'idle', 'n-small', { 'text-anchor': 'middle', style: on ? 'fill:var(--panel)' : 'fill:var(--bad)' });
        txt(g, x + w / 2, y0 + H - 6, B + ' kHz', 'n-tiny', { 'text-anchor': 'middle' });
        x += w;
        if (c < n - 1 && G > 0) {
          rect(g, x, y0 + 14, G * sc, H - 34, 'fill:var(--panel-2);stroke:var(--wbase);stroke-dasharray:2 2');
          x += G * sc;
        }
      }
      txt(g, x0 + W, y0 + 8, 'total ' + fmtN(tot, 1) + ' kHz', 'n-label', { 'text-anchor': 'end' });
      return;
    }
    if (type === 'wdm') {
      const cx1 = x0 + 90, cx2 = x0 + W - 90, cy = y0 + H / 2;
      for (let u = 0; u < 4; u++) {
        const yy = y0 + 12 + u * (H - 24) / 3;
        svg('line', { class: 'link w' + (u + 1), x1: x0 + 6, y1: yy, x2: cx1 - 10, y2: cy }, g);
        svg('line', { class: 'link w' + (u + 1), x1: cx2 + 10, y1: cy, x2: x0 + W - 6, y2: yy }, g);
        txt(g, x0 + 6, yy - 4, 'λ' + (u + 1), 'n-tiny');
      }
      [cx1, cx2].forEach(cx => svg('polygon', { points: (cx - 12) + ',' + (cy + 14) + ' ' + (cx + 12) + ',' + (cy + 14) + ' ' + cx + ',' + (cy - 16), class: 'n-body' }, g));
      svg('line', { class: 'link wb', x1: cx1 + 12, y1: cy, x2: cx2 - 12, y2: cy }, g);
      txt(g, (cx1 + cx2) / 2, cy - 8, 'one fibre, four colours', 'n-small', { 'text-anchor': 'middle' });
      txt(g, cx1, cy + 30, 'prism', 'n-tiny', { 'text-anchor': 'middle' });
      txt(g, cx2, cy + 30, 'prism', 'n-tiny', { 'text-anchor': 'middle' });
      return;
    }
    if (type === 'sync') {
      const frames = 3, f = o.f === undefined ? 1 : o.f, per = 4 + f, sw = (W - 8) / (frames * per);
      let x = x0 + 4, empty = 0;
      for (let fr = 0; fr < frames; fr++) {
        const fx = x;
        if (f) { rect(g, x, y0 + 18, sw - 2, 30, 'fill:var(--panel-2);stroke:var(--wbase)'); txt(g, x + sw / 2 - 1, y0 + 38, String((fr + 1) % 2), 'n-small', { 'text-anchor': 'middle' }); x += sw; }
        for (let u = 0; u < 4; u++) {
          if (active[u]) { rect(g, x, y0 + 18, sw - 2, 30, 'fill:var(--' + UC[u] + ')', { 'data-slot': u }); }
          else { empty++; rect(g, x, y0 + 18, sw - 2, 30, 'fill:var(--bad-soft);stroke:var(--bad);stroke-dasharray:3 3', { 'data-slot': 'empty' }); }
          x += sw;
        }
        svg('line', { class: 'axis', x1: fx, y1: y0 + 56, x2: x - 2, y2: y0 + 56 }, g);
        txt(g, (fx + x) / 2, y0 + 70, 'frame ' + (fr + 1), 'n-tiny', { 'text-anchor': 'middle' });
      }
      txt(g, x0 + 4, y0 + 10, 'time →', 'n-tiny');
      if (empty) txt(g, x0 + W, y0 + 10, empty + ' empty slots travel', 'n-small', { 'text-anchor': 'end', style: 'fill:var(--bad)' });
      if (o.nums) txt(g, x0 + W / 2, y0 + H - 2, '5 bits × 250,000 frames/s = 1.25 Mbps', 'n-label', { 'text-anchor': 'middle' });
      return;
    }
    if (type === 'stat') {
      const act = [0, 1, 2, 3].filter(u => active[u]);
      const slots = 8, sw = (W - 8) / slots;
      if (!act.length) { txt(g, x0 + W / 2, y0 + 40, 'nobody has data: the link is quiet', 'n-small', { 'text-anchor': 'middle' }); return; }
      for (let s = 0; s < slots; s++) {
        const u = act[s % act.length], x = x0 + 4 + s * sw;
        rect(g, x, y0 + 18, sw - 3, 30, 'fill:var(--' + UC[u] + ')', { 'data-slot': u });
        rect(g, x, y0 + 18, 16, 30, 'fill:var(--panel);opacity:.85');
        txt(g, x + 8, y0 + 37, u.toString(2).padStart(2, '0'), 'n-tiny', { 'text-anchor': 'middle' });
      }
      txt(g, x0 + 4, y0 + 10, 'time →  each slot starts with a 2-bit address', 'n-tiny');
      txt(g, x0 + W / 2, y0 + 68, 'only users with data get slots: no empty slots', 'n-small', { 'text-anchor': 'middle' });
    }
  }

  /* ======================================================
     1. Multiplexing scene
     ====================================================== */
  const MV = $('#muxv');
  const mvG = svg('g', {}, MV);
  const MS = [
    { chart: 'mix', act: [1, 1, 1, 1], bad: true, count: '4 users, <b>1</b> cable', key: [['w1', 'Floor 1'], ['w2', 'Floor 2'], ['w3', 'Floor 3'], ['w4', 'CCTV'], ['bad', 'Red: signals mixed, unreadable']] },
    { chart: null, act: [1, 1, 1, 1], hot: true, count: '1 link, <b>4</b> channels', key: [['w1', 'Floor 1'], ['w2', 'Floor 2'], ['w3', 'Floor 3'], ['w4', 'CCTV'], ['wbase', 'Grey: the one shared link']] },
    { chart: 'fdm', act: [1, 1, 1, 1], hot: true, title: 'ON THE LINK · BY FREQUENCY', count: 'FDM: each user has its own <b>band</b>', key: [['w1', 'Floor 1 band'], ['w2', 'Floor 2 band'], ['w3', 'Floor 3 band'], ['w4', 'CCTV band'], ['wbase', 'Grey dashed: guard band', 1]] },
    { chart: 'fdm', n: 5, act: [1, 1, 1, 1], hot: true, hideTot: true, title: 'ON THE LINK · 5 CHANNELS OF 100 kHz', count: 'Bandwidth needed: <b>?</b>', key: [['w1', 'A 100 kHz channel'], ['wbase', 'Grey dashed: 10 kHz guard band', 1]] },
    { chart: 'fdm', n: 5, act: [1, 1, 1, 1], hot: true, title: 'ON THE LINK · 5 CHANNELS OF 100 kHz', count: '5 × 100 + 4 × 10 = <b>540 kHz</b>', key: [['w1', 'A 100 kHz channel'], ['wbase', 'Grey dashed: 10 kHz guard band (4 of them)', 1]] },
    { chart: 'wdm', act: [1, 1, 1, 1], hot: true, fibre: true, title: 'ON THE LINK · BY WAVELENGTH (COLOUR)', count: 'WDM: FDM for <b>light</b>', key: [['w1', 'λ1'], ['w2', 'λ2'], ['w3', 'λ3'], ['w4', 'λ4'], ['wbase', 'Grey: one optical fibre']] },
    { chart: 'sync', act: [1, 1, 1, 1], hot: true, title: 'ON THE LINK · BY TIME SLOT', count: 'Synchronous TDM: <b>fixed</b> slots', key: [['w1', 'Floor 1 slot'], ['w2', 'Floor 2 slot'], ['w3', 'Floor 3 slot'], ['w4', 'CCTV slot'], ['wbase', 'Grey box: framing bit']] },
    { chart: 'sync', act: [1, 1, 1, 0], hot: true, title: 'ON THE LINK · CCTV IDLE', count: 'CCTV idle: <b class="bad-t">3</b> empty slots', key: [['w1', 'Floor 1'], ['w2', 'Floor 2'], ['w3', 'Floor 3'], ['bad', 'Red dashed: empty slot, wasted', 1]] },
    { chart: 'sync', act: [1, 1, 1, 1], hot: true, title: 'ON THE LINK · 4 × 250 kbps, 1 BIT PER SLOT', count: 'Link rate: <b>?</b>', key: [['w1', 'One bit from each user'], ['wbase', 'Grey box: framing bit']] },
    { chart: 'sync', nums: true, act: [1, 1, 1, 1], hot: true, title: 'ON THE LINK · 4 × 250 kbps, 1 BIT PER SLOT', count: 'Link rate: <b>1.25 Mbps</b>', key: [['w1', 'One bit from each user'], ['wbase', 'Grey box: framing bit'], ['', '5 bits per frame, 250,000 frames/s']] },
    { chart: 'stat', act: [1, 0, 1, 0], hot: true, title: 'ON THE LINK · STATISTICAL TDM', count: 'Statistical TDM: <b>no</b> empty slots', key: [['w1', 'Floor 1 (address 00)'], ['w3', 'Floor 3 (address 10)'], ['', 'Floor 2 and CCTV idle: no slots']] }
  ];
  function renderMux(i) {
    const st = MS[i];
    clear(mvG);
    for (let u = 0; u < 4; u++) {
      const y = 14 + u * 24, on = st.act[u];
      const g = svg('g', { class: on ? '' : 'n-dim' }, mvG);
      svg('rect', { class: 'n-body', x: 4, y, width: 58, height: 18, rx: 5 }, g);
      txt(g, 33, y + 13, UN[u], 'n-small', { 'text-anchor': 'middle' });
      svg('line', { class: 'link w' + (u + 1), x1: 62, y1: y + 9, x2: 92, y2: 58 }, g);
      svg('rect', { class: 'n-body', x: 298, y, width: 58, height: 18, rx: 5 }, g);
      txt(g, 327, y + 13, UN[u], 'n-small', { 'text-anchor': 'middle' });
      svg('line', { class: 'link w' + (u + 1), x1: 268, y1: 58, x2: 298, y2: y + 9 }, g);
    }
    svg('rect', { class: 'n-body', x: 92, y: 18, width: 22, height: 80, rx: 5 }, mvG);
    svg('rect', { class: 'n-body', x: 246, y: 18, width: 22, height: 80, rx: 5 }, mvG);
    txt(mvG, 103, 112, 'MUX', 'n-tiny', { 'text-anchor': 'middle' });
    txt(mvG, 257, 112, 'DEMUX', 'n-tiny', { 'text-anchor': 'middle' });
    svg('line', { class: 'link wb' + (st.hot ? ' hot' : ''), x1: 114, y1: 58, x2: 246, y2: 58, style: st.bad ? 'stroke:var(--bad)' : '' }, mvG);
    txt(mvG, 180, 50, st.fibre ? 'one optical fibre' : 'one ISP cable', 'n-small', { 'text-anchor': 'middle' });
    if (st.chart) {
      txt(mvG, 6, 136, st.title || 'ON THE LINK', 'floor-t');
      drawChart(mvG, st.chart, st.act, { x: 4, y: 142, w: 352, h: 100, n: st.n, B: 100, G: 10, nums: st.nums });
      if (st.hideTot) { const t = $$('text', mvG).find(e => /^total/.test(e.textContent)); if (t) t.textContent = 'total ? kHz'; }
    } else if (i === 1) {
      txt(mvG, 180, 170, 'n inputs → MUX → 1 link (n channels) → DEMUX → n outputs', 'n-small', { 'text-anchor': 'middle' });
      txt(mvG, 180, 196, 'Three ways: by frequency, by wavelength, by time', 'n-label', { 'text-anchor': 'middle' });
    }
    $('#muxv-count').innerHTML = st.count;
    $('#muxv-key').innerHTML = keyHTML(st.key);
  }
  renderMux(0);
  Path.scrolly($('#mux-scrolly'), i => renderMux(i));

  /* ======================================================
     2. Multiplexer lab
     ====================================================== */
  const mxActive = [1, 1, 1, 1];
  let mxMode = 'sync', mxK = 1, mxF = 1;
  function muxModel(mode, active, p) {
    const n = 4, act = active.filter(Boolean).length;
    if (mode === 'fdm') {
      const total = n * p.B + (n - 1) * p.G;
      return { total, used: act * p.B, idle: (n - act) * p.B };
    }
    if (mode === 'sync') {
      const frameRate = p.r * 1000 / p.k, frameBits = n * p.k + p.f, link = frameBits * frameRate;
      return { frameRate, frameBits, link, frameDur: 1 / frameRate, slotDur: p.k / link, emptyPct: (n - act) / n * 100 };
    }
    const a = 2, link = act * p.r * 1000 * (p.k + a) / p.k;
    return { link, eff: p.k / (p.k + a) * 100, addr: a, act };
  }
  window.L6.muxModel = muxModel;
  const MXS = $('#mx-svg');
  const mxG = svg('g', {}, MXS);
  function renderMuxLab() {
    const B = +$('#mx-b').value, G = +$('#mx-g').value, r = +$('#mx-r').value;
    $('#mx-bv').textContent = B + ' kHz'; $('#mx-gv').textContent = G + ' kHz'; $('#mx-rv').textContent = r + ' kbps';
    $('#mx-ffields').hidden = mxMode !== 'fdm';
    $('#mx-tfields').hidden = mxMode === 'fdm';
    $('#mx-f').closest('.field').hidden = mxMode === 'stat';
    clear(mxG);
    drawChart(mxG, mxMode, mxActive, { x: 0, y: 6, w: 340, h: 104, n: 4, B, G, f: mxF });
    const m = muxModel(mxMode, mxActive, { B, G, r, k: mxK, f: mxF });
    const R = $('#mx-read'), I = $('#mx-insight');
    const idle = mxActive.map((a, u) => a ? null : UN[u]).filter(Boolean);
    let key = mxActive.map((a, u) => a ? [UC[u], UN[u]] : null).filter(Boolean);
    if (mxMode === 'fdm') {
      key = key.concat([['wbase', 'Guard band', 1]]); if (idle.length) key.push(['bad', 'Reserved but idle', 1]);
      R.innerHTML = '<div><dt>Link bandwidth</dt><dd>' + fmtN(m.total, 1) + ' kHz</dd></div><div><dt>Used by active</dt><dd>' + fmtN(m.used, 1) + ' kHz</dd></div><div><dt>Idle bands</dt><dd>' + fmtN(m.idle, 1) + ' kHz</dd></div>';
      I.innerHTML = '4 × ' + B + ' + 3 × ' + G + ' = <b>' + fmtN(m.total, 1) + ' kHz</b>. ' + (idle.length ? 'The bands of ' + idle.join(' and ') + ' stay reserved even when idle: FDM cannot lend them out.' : 'Every band is in use.');
    } else if (mxMode === 'sync') {
      key = key.concat([['wbase', 'Framing bit']]); if (idle.length) key.push(['bad', 'Empty slot', 1]);
      R.innerHTML = '<div><dt>Frame size</dt><dd>' + m.frameBits + ' bits</dd></div><div><dt>Frames per second</dt><dd>' + fmtN(m.frameRate) + '</dd></div><div><dt>Link rate</dt><dd>' + fmtBps(m.link) + '</dd></div><div><dt>Frame duration</dt><dd>' + fmtT(m.frameDur) + '</dd></div><div><dt>Empty slots</dt><dd>' + fmtN(m.emptyPct) + '%</dd></div>';
      I.innerHTML = 'Each frame has 4 × ' + mxK + (mxF ? ' + 1' : '') + ' = ' + m.frameBits + ' bits, and ' + fmtN(m.frameRate) + ' frames go every second, so the link runs at <b>' + fmtBps(m.link) + '</b> whoever is idle. ' + (idle.length ? '<span class="bad-t">' + fmtN(m.emptyPct) + '% of the slots travel empty.</span>' : 'No slot is wasted right now.');
    } else {
      key.push(['', 'White tab: 2-bit address']);
      R.innerHTML = '<div><dt>Link needed</dt><dd>' + fmtBps(m.link) + '</dd></div><div><dt>Address bits per slot</dt><dd>' + m.addr + '</dd></div><div><dt>Data share of a slot</dt><dd>' + fmtN(m.eff, 1) + '%</dd></div><div><dt>Empty slots</dt><dd>0%</dd></div>';
      I.innerHTML = m.act ? 'Only the ' + m.act + ' active user' + (m.act > 1 ? 's get' : ' gets') + ' slots, so no slot is wasted. The price: every slot carries a 2-bit address, so only ' + fmtN(m.eff, 1) + '% of each slot is data.' : 'Nobody has data, so nothing is sent.';
    }
    $('#mx-key').innerHTML = keyHTML(key);
  }
  seg($('#mx-mode'), v => { mxMode = v; renderMuxLab(); });
  const pk = seg($('#mx-k'), v => { mxK = +v; renderMuxLab(); });
  const pf = seg($('#mx-f'), v => { mxF = +v; renderMuxLab(); });
  $$('#mx-users button').forEach(b => b.addEventListener('click', () => {
    const u = +b.dataset.u; mxActive[u] = mxActive[u] ? 0 : 1;
    b.setAttribute('aria-pressed', mxActive[u] ? 'true' : 'false'); renderMuxLab();
  }));
  ['#mx-b', '#mx-g', '#mx-r'].forEach(s => $(s).addEventListener('input', renderMuxLab));
  pk('1'); pf('1');
  $('#mx-mode button[data-v="sync"]').click();

  /* ======================================================
     3. Spread spectrum scene
     ====================================================== */
  const SV = $('#ssv');
  const svG = svg('g', {}, SV);
  const HOP = [5, 7, 1, 0, 2, 6, 3, 4], HOP2 = [2, 0, 6, 5, 7, 1, 4, 3];
  const BARKER = [1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0];
  const SS = [
    { v: 'spec', count: 'B<sub>ss</sub> <b>≫</b> B', key: [['w1', 'Blue: original signal, narrow band B'], ['w2', 'Orange: spread signal, wide band B_ss']] },
    { v: 'hop', n: 8, count: 'FHSS: hop every period, <b>M = 2³ = 8</b>', key: [['w1', 'Blue: frequency used in each hop period']] },
    { v: 'hop', n: 8, count: 'Jammer on one frequency: <b>?</b>', key: [['w1', 'Blue: frequency used in each hop period']] },
    { v: 'hop', n: 8, jam: 2, count: 'Hops hit by the jammer: <b class="bad-t">1 of 8</b>', key: [['w1', 'Blue: hop not affected'], ['bad', 'Red: jammed frequency and the one hop it hits']] },
    { v: 'hop', n: 8, two: true, count: 'Two stations, two codes: <b>no clash</b>', key: [['w1', 'Blue: station A'], ['w2', 'Orange: station B']] },
    { v: 'dsss', rows: 3, count: '1 bit → <b>11 chips</b>', key: [['w1', 'Blue: data bits'], ['w3', 'Purple: Barker code'], ['w2', 'Orange: chips sent = data XOR code']] },
    { v: 'dsss', rows: 5, count: '2 chips flipped, majority still <b class="ok-t">right</b>', key: [['w2', 'Orange: chips sent'], ['bad', 'Red: chip flipped by noise'], ['ok', 'Green: bit decoded right']] },
    { v: 'dsss', rows: 5, rate: true, count: '1 Mbps × 11 = <b>?</b> chips per second', key: [['w2', 'Orange: chips sent'], ['bad', 'Red: chip flipped by noise'], ['ok', 'Green: bit decoded right']] }
  ];
  function renderSS(i) {
    const st = SS[i];
    clear(svG);
    if (st.v === 'spec') {
      svg('line', { class: 'axis', x1: 20, y1: 190, x2: 340, y2: 190 }, svG);
      txt(svG, 340, 206, 'frequency →', 'n-tiny', { 'text-anchor': 'end' });
      rect(svG, 160, 60, 40, 130, 'fill:var(--w1);opacity:.85');
      txt(svG, 180, 52, 'B', 'n-label', { 'text-anchor': 'middle' });
      rect(svG, 30, 160, 300, 30, 'fill:var(--w2);opacity:.55');
      txt(svG, 180, 152, 'B_ss: same power, spread thin', 'n-small', { 'text-anchor': 'middle' });
      txt(svG, 180, 26, 'spreading code is independent of the data', 'n-small', { 'text-anchor': 'middle' });
    }
    if (st.v === 'hop') {
      const x0 = 70, cw = 34, y0 = 30, rh = 19;
      txt(svG, x0, 18, 'PN code →', 'n-tiny', { 'text-anchor': 'end' });
      for (let r = 0; r < 8; r++) {
        const y = y0 + (7 - r) * rh;
        txt(svG, x0 - 6, y + 13, (200 + r * 100) + ' kHz', 'n-tiny', { 'text-anchor': 'end' });
        if (st.jam === r) rect(svG, x0, y, cw * 8, rh - 2, 'fill:var(--bad-soft)');
        for (let c = 0; c < 8; c++) rect(svG, x0 + c * cw + 1, y + 1, cw - 2, rh - 4, 'fill:none;stroke:var(--rule)');
      }
      for (let c = 0; c < 8; c++) {
        txt(svG, x0 + c * cw + cw / 2, 22, HOP[c].toString(2).padStart(3, '0'), 'n-tiny', { 'text-anchor': 'middle' });
        const draw = (seq, col, dy) => {
          const r = seq[c], y = y0 + (7 - r) * rh;
          const hit = st.jam === r && seq === HOP;
          rect(svG, x0 + c * cw + 3, y + 3 + dy, cw - 6, rh - 8 - (st.two ? 5 : 0), 'fill:var(--' + (hit ? 'bad' : col) + ')', { 'data-hit': hit ? '1' : '0' });
        };
        draw(HOP, 'w1', 0);
        if (st.two) draw(HOP2, 'w2', 6);
      }
      txt(svG, x0 + 4 * cw, y0 + 8 * rh + 16, 'hop period → time', 'n-tiny', { 'text-anchor': 'middle' });
    }
    if (st.v === 'dsss') {
      const data = [0, 1], x0 = 56, cw = 13.5;
      const code = BARKER.concat(BARKER), sent = code.map((c, j) => c ^ data[Math.floor(j / 11)]);
      const flip = { 3: 1, 15: 1 }, rx = sent.map((c, j) => c ^ (flip[j] || 0));
      const rows = [['Data', null], ['Code', code, 'w3'], ['Sent', sent, 'w2'], ['Received', rx, 'w2'], ['XOR code', rx.map((c, j) => c ^ code[j]), 'w1']];
      rows.slice(0, st.rows).forEach((row, ri) => {
        const y = 18 + ri * 38;
        txt(svG, x0 - 6, y + 15, row[0], 'n-tiny', { 'text-anchor': 'end' });
        if (!row[1]) {
          data.forEach((b, k) => { rect(svG, x0 + k * 11 * cw + 1, y, 11 * cw - 2, 20, 'fill:var(--w1)'); txt(svG, x0 + k * 11 * cw + 11 * cw / 2, y + 15, 'bit ' + b, 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--panel)' }); });
          return;
        }
        row[1].forEach((c, j) => {
          const bad = ri >= 3 && flip[j];
          rect(svG, x0 + j * cw + 0.5, y, cw - 1, 20, bad ? 'fill:var(--bad-soft);stroke:var(--bad)' : 'fill:var(--panel);stroke:var(--' + row[2] + ')');
          txt(svG, x0 + j * cw + cw / 2, y + 14, String(c), 'n-tiny', { 'text-anchor': 'middle', style: bad ? 'fill:var(--bad)' : '' });
        });
      });
      if (st.rows >= 5) {
        data.forEach((b, k) => {
          const xr = rx.slice(k * 11, k * 11 + 11).map((c, j) => c ^ BARKER[j]);
          const ones = xr.reduce((a, c) => a + c, 0), dec = ones > 5 ? 1 : 0, ok = dec === b;
          txt(svG, x0 + k * 11 * cw + 11 * cw / 2, 18 + 5 * 38 + 12, ones + ' of 11 say 1 → bit ' + dec, 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--' + (ok ? 'ok' : 'bad') + ')', 'data-dec': dec });
        });
      }
      if (st.rate) txt(svG, 180, 236, 'chip rate = 11 × bit rate', 'n-label', { 'text-anchor': 'middle' });
    }
    $('#ssv-count').innerHTML = st.count;
    $('#ssv-key').innerHTML = keyHTML(st.key);
  }
  renderSS(0);
  Path.scrolly($('#ss-scrolly'), i => renderSS(i));

  /* ======================================================
     4. DSSS lab
     ====================================================== */
  let dsFlip = [];
  function dsssDecode(dataBits, flips) {
    const tx = [], rx = [], res = [];
    dataBits.forEach((b, k) => BARKER.forEach((c, j) => { const t = c ^ b; tx.push(t); rx.push(t ^ (flips[k * 11 + j] ? 1 : 0)); }));
    dataBits.forEach((b, k) => {
      let ones = 0; for (let j = 0; j < 11; j++) ones += rx[k * 11 + j] ^ BARKER[j];
      const dec = ones > 5 ? 1 : 0; res.push({ ones, dec, ok: dec === b });
    });
    return { tx, rx, res };
  }
  window.L6.dsssDecode = dsssDecode;
  function renderDS() {
    const raw = $('#ds-in').value.trim();
    const okIn = /^[01]{1,4}$/.test(raw);
    const data = okIn ? raw.split('').map(Number) : [];
    if (dsFlip.length !== data.length * 11) dsFlip = new Array(data.length * 11).fill(0);
    const m = dsssDecode(data, dsFlip);
    $('#ds-code').innerHTML = data.map(() => BARKER.map(c => '<span class="bit p">' + c + '</span>').join('')).join('<span style="width:8px"></span>');
    $('#ds-tx').innerHTML = m.rx.map((c, j) => '<button type="button" class="bit' + (dsFlip[j] ? ' bad' : '') + '" data-j="' + j + '" aria-label="Chip ' + (j + 1) + '">' + c + '</button>' + ((j % 11 === 10 && j < m.rx.length - 1) ? '<span style="width:8px"></span>' : '')).join('');
    $$('#ds-tx button').forEach(b => b.addEventListener('click', () => { const j = +b.dataset.j; dsFlip[j] = dsFlip[j] ? 0 : 1; renderDS(); }));
    $('#ds-rx').innerHTML = okIn ? m.res.map((r, k) => '<div class="msg ' + (r.ok ? 'ok' : 'bad') + '">Bit ' + (k + 1) + ' sent as ' + data[k] + ': ' + r.ones + ' of 11 chips say 1, so the receiver decides <b>' + r.dec + '</b>' + (r.ok ? ', right.' : ', wrong.') + '</div>').join('') : '<div class="msg bad">Type 1 to 4 bits, using only 0 and 1.</div>';
    const flips = dsFlip.reduce((a, c) => a + c, 0), wrong = m.res.filter(r => !r.ok).length;
    $('#ds-insight').innerHTML = !okIn ? 'Waiting for valid bits.' : flips === 0 ? 'No noise yet. Tap chips to flip them.' :
      flips + ' chip' + (flips > 1 ? 's' : '') + ' flipped; ' + (wrong ? '<span class="bad-t">' + wrong + ' bit' + (wrong > 1 ? 's' : '') + ' decoded wrong</span>: more than 5 of its 11 chips were hit.' : '<span class="ok-t">every bit still decoded right</span>: the majority of chips agree.');
  }
  $('#ds-in').addEventListener('input', () => { dsFlip = []; renderDS(); });
  renderDS();

  /* ======================================================
     5. Guided media scene
     ====================================================== */
  const MD = $('#medv');
  const mdG = svg('g', {}, MD);
  const ring = (cx, cy, r, style) => svg('circle', { cx, cy, r, style }, mdG);
  const lead = (x1, y1, x2, y2, label, anchor) => { svg('line', { class: 'axis', x1, y1, x2, y2 }, mdG); txt(mdG, x2 + (anchor === 'end' ? -3 : 3), y2 + 3, label, 'n-small', { 'text-anchor': anchor || 'start' }); };
  function fibreSide(y, h, mode, label) {
    rect(mdG, 20, y, 320, h, 'fill:var(--panel-2);stroke:var(--wbase)');
    const coreH = mode === 'single' ? 6 : h - 16;
    rect(mdG, 20, y + (h - coreH) / 2, 320, coreH, 'fill:var(--signal-soft);stroke:none');
    txt(mdG, 22, y - 4, label, 'n-small');
    const cy = y + h / 2, a = coreH / 2;
    if (mode === 'step') {
      [[a, 40], [a, 64], [a * 0.5, 0]].forEach(([amp, per], k) => {
        let d = 'M20 ' + cy;
        if (!per) d += ' L340 ' + cy;
        else { let up = true; for (let x = 20 + per / 2; x <= 340; x += per / 2) { d += ' L' + x + ' ' + (cy + (up ? -amp : amp)); up = !up; } }
        svg('path', { d, class: 'sig', style: 'stroke:var(--w' + (k + 1) + ');stroke-width:1.6' }, mdG);
      });
    } else if (mode === 'graded') {
      [[a * 0.9, 80], [a * 0.5, 80], [0, 80]].forEach(([amp, per], k) => {
        let d = '';
        for (let x = 20; x <= 340; x += 4) d += (x === 20 ? 'M' : 'L') + x + ' ' + (cy - amp * Math.sin((x - 20) / per * 2 * Math.PI)).toFixed(1) + ' ';
        svg('path', { d, class: 'sig', style: 'stroke:var(--w' + (k + 1) + ');stroke-width:1.6' }, mdG);
      });
    } else svg('line', { x1: 20, y1: cy, x2: 340, y2: cy, class: 'sig', style: 'stroke:var(--w1)' }, mdG);
    /* input and output pulses */
    const spread = mode === 'step' ? 14 : mode === 'graded' ? 8 : 3;
    svg('path', { d: 'M4 ' + (y + h) + ' L8 ' + (y + h) + ' L8 ' + (y + 4) + ' L12 ' + (y + 4) + ' L12 ' + (y + h) + ' L16 ' + (y + h), class: 'sig', style: 'stroke:var(--ink);stroke-width:1.2' }, mdG);
    svg('path', { d: 'M342 ' + (y + h) + ' Q' + (350 - spread / 2) + ' ' + (y + h) + ' 350 ' + (y + h / 2 - (mode === 'single' ? h / 2 - 4 : mode === 'graded' ? 4 : 0)) + ' Q' + (350 + spread / 2) + ' ' + (y + h) + ' 358 ' + (y + h), class: 'sig', style: 'stroke:var(--ink);stroke-width:1.2' }, mdG);
  }
  const MSN = [
    { count: '<b>3</b> guided media', key: [['w5', 'Brown: copper'], ['w1', 'Blue: glass that carries light']] },
    { count: 'Twists make noise <b>cancel</b>', key: [['w1', 'Wire A'], ['w2', 'Wire B'], ['bad', 'Red: noise from the AC unit', 1]] },
    { count: '<b>UTP</b> and <b>STP</b>', key: [['w1', 'Pair 1'], ['w2', 'Pair 2'], ['w3', 'Pair 3'], ['w5', 'Pair 4'], ['wbase', 'Grey dashed: metal shield (STP only)', 1]] },
    { count: 'Coaxial: <b>4</b> layers', key: [['w5', 'Brown: copper core'], ['wbase', 'Grey dashed: braid, the outer conductor', 1]] },
    { count: 'Light bounces <b>inside</b> the core', key: [['w1', 'Blue: light ray in the core'], ['wbase', 'Grey: cladding']] },
    { count: 'Shallow ray: <b>?</b>', key: [['w1', 'Blue: light ray']] },
    { count: 'Glass to air: θc ≈ <b>41.8°</b>', key: [['w1', 'Incoming rays'], ['w2', 'Orange: refracted, escapes'], ['w3', 'Purple: totally reflected, stays'], ['wbase', 'Dashed: normal', 1]] },
    { count: 'Multimode: pulse <b>spreads</b>', key: [['w1', 'Steep ray'], ['w2', 'Medium ray'], ['w3', 'Straight ray'], ['', 'Different paths, different arrival times']] },
    { count: 'Single-mode: pulse <b>keeps its shape</b>', key: [['w1', 'Blue: one straight ray'], ['', 'Thin core, least spreading']] }
  ];
  function renderMed(i) {
    clear(mdG);
    if (i === 0) {
      [['Twisted pair', 60], ['Coaxial', 180], ['Optical fibre', 300]].forEach(([n, x], k) => {
        txt(mdG, x, 190, n, 'n-label', { 'text-anchor': 'middle' });
        if (k === 0) { ring(x - 12, 110, 14, 'fill:var(--w5)'); ring(x + 12, 110, 14, 'fill:var(--w5)'); ring(x - 12, 110, 8, 'fill:var(--panel)'); }
        if (k === 1) { ring(x, 110, 40, 'fill:var(--panel-2);stroke:var(--wbase)'); ring(x, 110, 30, 'fill:var(--panel);stroke:var(--wbase);stroke-dasharray:3 2;stroke-width:3'); ring(x, 110, 8, 'fill:var(--w5)'); }
        if (k === 2) { ring(x, 110, 40, 'fill:var(--panel-2);stroke:var(--wbase)'); ring(x, 110, 26, 'fill:var(--panel);stroke:var(--rule-hard)'); ring(x, 110, 12, 'fill:var(--w1);opacity:.7'); }
      });
      txt(mdG, 180, 30, 'guided media: the signal follows a physical path', 'n-small', { 'text-anchor': 'middle' });
    }
    if (i === 1) {
      let a = '', b = '';
      for (let x = 20; x <= 340; x += 4) { const s = 18 * Math.sin((x - 20) / 40 * Math.PI); a += (x === 20 ? 'M' : 'L') + x + ' ' + (120 - s).toFixed(1) + ' '; b += (x === 20 ? 'M' : 'L') + x + ' ' + (120 + s).toFixed(1) + ' '; }
      svg('path', { d: a, class: 'sig', style: 'stroke:var(--w1);stroke-width:3' }, mdG);
      svg('path', { d: b, class: 'sig', style: 'stroke:var(--w2);stroke-width:3' }, mdG);
      svg('rect', { class: 'n-body', x: 150, y: 14, width: 60, height: 24, rx: 6 }, mdG);
      txt(mdG, 180, 30, 'AC unit', 'n-small', { 'text-anchor': 'middle' });
      [120, 180, 240].forEach(x => svg('line', { x1: 180, y1: 40, x2: x, y2: 92, style: 'stroke:var(--bad);stroke-width:1.5;stroke-dasharray:4 3' }, mdG));
      txt(mdG, 180, 176, 'noise on A ≈ noise on B', 'n-label', { 'text-anchor': 'middle' });
      txt(mdG, 180, 196, 'receiver uses A − B, so the noise cancels', 'n-small', { 'text-anchor': 'middle' });
    }
    if (i === 2) {
      [[95, false, 'UTP'], [265, true, 'STP']].forEach(([cx, sh, n]) => {
        ring(cx, 105, 62, 'fill:var(--panel-2);stroke:var(--wbase)');
        if (sh) ring(cx, 105, 54, 'fill:none;stroke:var(--wbase);stroke-width:3;stroke-dasharray:4 3');
        [[-22, -22], [22, -22], [-22, 22], [22, 22]].forEach(([dx, dy], k) => {
          const c = ['w1', 'w2', 'w3', 'w5'][k];
          ring(cx + dx - 7, 105 + dy, 7, 'fill:var(--' + c + ')'); ring(cx + dx + 7, 105 + dy, 7, 'fill:var(--panel);stroke:var(--' + c + ');stroke-width:3');
        });
        txt(mdG, cx, 190, n, 'n-label', { 'text-anchor': 'middle' });
      });
      txt(mdG, 180, 214, 'four twisted pairs; RJ-45 connector', 'n-small', { 'text-anchor': 'middle' });
    }
    if (i === 3) {
      const cx = 110, cy = 110;
      ring(cx, cy, 70, 'fill:var(--panel-2);stroke:var(--wbase)');
      ring(cx, cy, 56, 'fill:var(--panel);stroke:var(--wbase);stroke-width:4;stroke-dasharray:4 3');
      ring(cx, cy, 46, 'fill:var(--signal-soft);stroke:var(--rule-hard)');
      ring(cx, cy, 12, 'fill:var(--w5)');
      lead(cx + 8, cy - 6, 230, 50, 'copper core conductor');
      lead(cx + 30, cy + 10, 230, 90, 'insulator');
      lead(cx + 40, cy + 36, 230, 130, 'outer braid conductor');
      lead(cx + 50, cy + 48, 230, 170, 'plastic cover');
      txt(mdG, 180, 214, 'RG-59 cable TV · RG-58 thin Ethernet · BNC connector', 'n-small', { 'text-anchor': 'middle' });
    }
    if (i === 4) {
      ring(70, 100, 50, 'fill:var(--panel-2);stroke:var(--wbase)');
      ring(70, 100, 34, 'fill:var(--panel);stroke:var(--rule-hard)');
      ring(70, 100, 16, 'fill:var(--signal-soft);stroke:var(--w1)');
      txt(mdG, 70, 170, 'core · cladding · jacket', 'n-small', { 'text-anchor': 'middle' });
      rect(mdG, 140, 70, 210, 60, 'fill:var(--panel-2);stroke:var(--wbase)');
      rect(mdG, 140, 82, 210, 36, 'fill:var(--signal-soft);stroke:none');
      svg('path', { d: 'M140 100 L170 82 L210 118 L250 82 L290 118 L330 82 L350 94', class: 'sig', style: 'stroke:var(--w1)' }, mdG);
      txt(mdG, 245, 60, 'cladding (less dense)', 'n-small', { 'text-anchor': 'middle' });
      txt(mdG, 245, 150, 'light reflects at every bounce', 'n-small', { 'text-anchor': 'middle' });
    }
    if (i === 5 || i === 6) {
      rect(mdG, 20, 20, 320, 90, 'fill:var(--panel)'); rect(mdG, 20, 110, 320, 100, 'fill:var(--signal-soft)');
      svg('line', { class: 'axis', x1: 20, y1: 110, x2: 340, y2: 110 }, mdG);
      txt(mdG, 26, 34, 'air, n₂ = 1.0', 'n-small'); txt(mdG, 26, 204, 'glass, n₁ = 1.5', 'n-small');
      svg('line', { class: 'thr', x1: 180, y1: 24, x2: 180, y2: 206 }, mdG);
      const L = 92, ray = (deg, col) => { const r = deg * Math.PI / 180; svg('line', { x1: 180 - L * Math.sin(r), y1: 110 + L * Math.cos(r), x2: 180, y2: 110, class: 'sig', style: 'stroke:var(--' + col + ')' }, mdG); };
      if (i === 5) { ray(70, 'w1'); txt(mdG, 180, 60, '?', 'qmark', { 'text-anchor': 'middle' }); }
      else {
        const n1 = 1.5, n2 = 1;
        [[25, 'w1'], [41.8, 'w1'], [65, 'w1']].forEach(([d, c]) => {
          ray(d, c);
          const r = d * Math.PI / 180, s = n1 * Math.sin(r) / n2;
          if (s < 0.999) { const t = Math.asin(s); svg('line', { x1: 180, y1: 110, x2: 180 + L * Math.sin(t), y2: 110 - L * Math.cos(t), class: 'sig', style: 'stroke:var(--w2)' }, mdG); }
          else if (s <= 1.001) svg('line', { x1: 180, y1: 110, x2: 330, y2: 108, class: 'sig', style: 'stroke:var(--w2);stroke-dasharray:4 3' }, mdG);
          else svg('line', { x1: 180, y1: 110, x2: 180 + L * Math.sin(r), y2: 110 + L * Math.cos(r), class: 'sig', style: 'stroke:var(--w3)' }, mdG);
        });
        txt(mdG, 338, 102, 'at θc: skims along', 'n-tiny', { 'text-anchor': 'end' });
        txt(mdG, 334, 196, 'beyond θc: reflected', 'n-tiny', { 'text-anchor': 'end' });
      }
    }
    if (i === 7) { fibreSide(30, 54, 'step', 'Multimode step-index'); fibreSide(130, 54, 'graded', 'Multimode graded-index'); }
    if (i === 8) { fibreSide(80, 40, 'single', 'Single-mode'); txt(mdG, 180, 160, 'very thin core: one path, one arrival time', 'n-small', { 'text-anchor': 'middle' }); }
    $('#medv-count').innerHTML = MSN[i].count;
    $('#medv-key').innerHTML = keyHTML(MSN[i].key);
  }
  renderMed(0);
  Path.scrolly($('#med-scrolly'), i => renderMed(i));

  /* ======================================================
     6. Fibre lab
     ====================================================== */
  const FB = $('#fb-svg');
  const fbG = svg('g', {}, FB);
  let fbN = [1.5, 1.0];
  function fibreModel(n1, n2, deg) {
    const crit = Math.asin(n2 / n1) * 180 / Math.PI;
    const s = n1 * Math.sin(deg * Math.PI / 180) / n2;
    return { crit, tir: s > 1, refr: s <= 1 ? Math.asin(s) * 180 / Math.PI : null };
  }
  window.L6.fibreModel = fibreModel;
  function renderFibre() {
    const deg = +$('#fb-a').value;
    $('#fb-av').textContent = deg + '°';
    const m = fibreModel(fbN[0], fbN[1], deg);
    clear(fbG);
    rect(fbG, 0, 95, 340, 95, 'fill:var(--signal-soft)');
    svg('line', { class: 'axis', x1: 0, y1: 95, x2: 340, y2: 95 }, fbG);
    svg('line', { class: 'thr', x1: 170, y1: 6, x2: 170, y2: 184 }, fbG);
    txt(fbG, 6, 16, 'less dense, n₂ = ' + fbN[1].toFixed(2), 'n-small');
    txt(fbG, 6, 184, 'denser, n₁ = ' + fbN[0].toFixed(2), 'n-small');
    const L = 88, r = deg * Math.PI / 180;
    svg('line', { x1: 170 - L * Math.sin(r), y1: 95 + L * Math.cos(r), x2: 170, y2: 95, class: 'sig', style: 'stroke:var(--w1)' }, fbG);
    svg('line', { x1: 170, y1: 95, x2: 170 + L * Math.sin(r), y2: 95 + L * Math.cos(r), class: 'sig', style: 'stroke:var(--w3);opacity:' + (m.tir ? 1 : 0.3) }, fbG);
    if (!m.tir) { const t = m.refr * Math.PI / 180; svg('line', { x1: 170, y1: 95, x2: 170 + L * Math.sin(t), y2: 95 - L * Math.cos(t), class: 'sig', style: 'stroke:var(--w2)' }, fbG); }
    txt(fbG, 162, 150, 'θ = ' + deg + '°', 'n-small', { 'text-anchor': 'end' });
    $('#fb-c').textContent = m.crit.toFixed(1) + '°';
    $('#fb-r').textContent = m.tir ? 'none' : m.refr.toFixed(1) + '°';
    const v = $('#fb-verdict');
    v.className = 'verdict ' + (m.tir ? 'ok' : 'bad');
    v.textContent = m.tir ? 'Total internal reflection: ' + deg + '° is beyond the critical angle of ' + m.crit.toFixed(1) + '°, so all the light stays in the denser medium.'
      : 'Refraction: ' + deg + '° is below the critical angle of ' + m.crit.toFixed(1) + '°, so light escapes into the less dense medium. In a fibre, that light is lost.';
  }
  seg($('#fb-pair'), v => { fbN = v.split(',').map(Number); renderFibre(); });
  $('#fb-a').addEventListener('input', renderFibre);
  $('#fb-pair button').click();
})();
