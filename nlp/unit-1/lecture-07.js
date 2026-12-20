/* NLP Lecture 7: block scene, deep-stack scene, block lab, stack lab */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
  const n3 = x => (Math.abs(x) < 5e-4 ? 0 : x).toFixed(3).replace('-', '−');
  const vec3 = v => '[' + v.map(n3).join(', ') + ']';
  const line = (g, x1, y1, x2, y2, c, w, dash) => svg('line', { class: 'link', x1, y1, x2, y2, style: 'stroke:var(--' + (c || 'wbase') + ');stroke-width:' + (w || 1.6) + (dash ? ';stroke-dasharray:5 4' : '') }, g);
  const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  /* numbers for readouts: plain below 100,000 and above 0.01, otherwise a × 10ⁿ */
  function sci(x) {
    if (x === 0) return '0';
    if (x >= 0.01 && x < 1e5) return x >= 100 ? Math.round(x).toLocaleString('en-US') : String(Number(x.toPrecision(3)));
    const e = Math.floor(Math.log10(x)); let m = x / Math.pow(10, e);
    if (+m.toFixed(2) >= 10) { m /= 10; return m.toFixed(2) + ' × 10' + String(e + 1).split('').map(c => SUP[c]).join(''); }
    return m.toFixed(2) + ' × 10' + String(e).split('').map(c => SUP[c]).join('');
  }

  /* ---------- the maths of this lecture ---------- */
  const EPS = 1e-5;
  /* layer norm over the features of one vector: gamma * (x - mean) / sqrt(var + eps) + beta, population variance */
  function ln(v, g, b, eps) {
    const e = eps === undefined ? EPS : eps;
    const m = v.reduce((s, x) => s + x, 0) / v.length;
    const va = v.reduce((s, x) => s + (x - m) * (x - m), 0) / v.length;
    const sd = Math.sqrt(va + e);
    return { out: v.map((x, i) => (g ? g[i] : 1) * (x - m) / sd + (b ? b[i] : 0)), mean: m, variance: va };
  }
  const relu = x => Math.max(0, x);
  /* GELU, tanh approximation of x * Phi(x) */
  const gelu = x => 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x * x * x)));
  /* the tiny FFN of the scene and the lab: d_model = 4, d_ff = 8 */
  const W1 = [[1, -1, 0, 0, 1, 0, -1, 0], [0, 1, 1, 0, -1, 0, 0, 1], [0, 0, -1, 1, 0, 1, 0, 1], [1, 0, 0, -1, 0, 1, 1, 0]];
  const B1 = [0.5, 0, 0.5, 0, 0, 0, 0, -0.5];
  const TO = [0, 1, 2, 3, 1, 0, 3, 2]; /* W2: hidden unit j adds 0.5 x its value to output TO[j] */
  const B2 = [0, 0, 0, 0];
  function ffn(v, act) {
    const f = act === 'gelu' ? gelu : relu;
    const h = B1.map((b, j) => v.reduce((s, x, i) => s + x * W1[i][j], b));
    const r = h.map(f);
    const out = B2.slice();
    r.forEach((x, j) => { out[TO[j]] += 0.5 * x; });
    return { h, r, f: out };
  }
  const add = (a, b) => a.map((x, i) => x + b[i]);
  /* one block. o = {res: true|false, norm: 'post'|'pre'|'none', act: 'relu'|'gelu'}; a is the attention output, kept fixed */
  function block(x, a, o) {
    const s1 = o.res ? add(x, a) : a.slice();
    const n1 = o.norm === 'none' ? s1.slice() : ln(s1).out;
    const F = ffn(n1, o.act);
    let s2, out;
    if (o.norm === 'post') { s2 = o.res ? add(n1, F.f) : F.f.slice(); out = ln(s2).out; }
    else { s2 = o.res ? add(s1, F.f) : F.f.slice(); out = s2.slice(); }
    return { s1, n1, h: F.h, r: F.r, f: F.f, s2, out };
  }
  /* a deep stack: gradient reaching block k (1..L) in a plain stack is g^(L-k+1); spread after block k without norm is (sqrt 2)^k */
  function stack(L, g) {
    const grads = [], grow = [];
    for (let k = 1; k <= L; k++) { grads.push(Math.pow(g, L - k + 1)); grow.push(Math.pow(2, k / 2)); }
    return { plain: Math.pow(g, L), paths: Math.pow(2, L), spread: Math.pow(2, L / 2), grads, grow };
  }
  const stats = v => { const m = v.reduce((s, x) => s + x, 0) / v.length; return { mean: m, sd: Math.sqrt(v.reduce((s, x) => s + (x - m) * (x - m), 0) / v.length), max: Math.max(...v.map(Math.abs)) }; };
  function parseVec(s) {
    const p = String(s).replace(/−/g, '-').split(/[\s,;]+/).filter(Boolean).map(Number);
    return p.length === 4 && p.every(Number.isFinite) ? p : null;
  }
  window.L7 = { ln, relu, gelu, ffn, block, stack, stats, parseVec, W1, B1, TO, B2, EPS };

  /* ======================================================
     1. Block scene
     ====================================================== */
  const BK = $('#blk');
  const bkG = svg('g', {}, BK);
  const BX = 18, BWD = 140, BHT = 18;
  const BOX = [['in', 268, 'Input x ("torn")'], ['att', 228, 'Multi-head attention'], ['an1', 192, 'Add and norm'],
    ['up', 156, 'Linear 4 → 8 (W₁, b₁)'], ['act', 134, 'ReLU'], ['dn', 112, 'Linear 8 → 4 (W₂, b₂)'], ['an2', 76, 'Add and norm'], ['out', 36, 'Output to next block']];
  function pipeline(g, on, skip) {
    const ys = BOX.map(b => b[1]);
    for (let k = 1; k < ys.length; k++) line(g, BX + BWD / 2, ys[k - 1] - BHT + 4, BX + BWD / 2, ys[k] + 4, 'wbase', 1.4);
    svg('rect', { x: BX - 6, y: 54, width: BWD + 12, height: 182, rx: 8, style: 'fill:none;stroke:var(--rule-hard);stroke-dasharray:4 4' }, g);
    /* skip arcs: x around attention, and the FFN input around the FFN */
    [[262, 188, 1], [182, 72, 2]].forEach(([y1, y2, k]) => {
      const hot = skip === k;
      svg('path', { class: 'link', d: 'M' + BX + ' ' + y1 + ' L' + (BX - 12) + ' ' + y1 + ' L' + (BX - 12) + ' ' + y2 + ' L' + BX + ' ' + y2, style: 'stroke:var(--w2);stroke-width:' + (hot ? 3.2 : 1.6) + (hot ? '' : ';stroke-dasharray:4 3') }, g);
    });
    BOX.forEach(([id, y, label]) => {
      const isOn = on.includes(id);
      svg('rect', { class: 'blk' + (isOn ? ' on' : (on.length ? ' dim' : '')), x: BX, y: y - BHT + 4, width: BWD, height: BHT, rx: 5 }, g);
      txt(g, BX + BWD / 2, y - 1, label, isOn ? 'n-label' : 'n-small', { 'text-anchor': 'middle', style: 'font-size:' + (isOn ? 9.5 : 9) + 'px' });
    });
    txt(g, BX - 2, 296, 'ONE ENCODER BLOCK', 'floor-t');
  }
  /* bar chart of a vector in the right panel */
  function bars(g, v, opt) {
    const x0 = 172, W = 180, base = opt.base || 130, n = v.length;
    const gap = n > 4 ? 4 : 10, bw = (W - gap * (n - 1)) / n;
    const mx = Math.max(1, ...v.map(Math.abs)), sc = (opt.h || 70) / mx;
    line(g, x0 - 2, base, x0 + W + 2, base, 'rule-hard', 1);
    txt(g, x0, opt.ty || 26, opt.title, 'floor-t');
    v.forEach((val, i) => {
      const x = x0 + i * (bw + gap), hgt = Math.abs(val) * sc;
      const col = (opt.zero && opt.zero[i]) ? 'wbase' : (opt.col || 'w1');
      svg('rect', { x: x.toFixed(1), y: (val >= 0 ? base - hgt : base).toFixed(1), width: bw.toFixed(1), height: Math.max(1, hgt).toFixed(1), rx: 2, style: 'fill:var(--' + col + ');fill-opacity:.85' }, g);
      txt(g, x + bw / 2, val >= 0 ? base - hgt - 4 : base + hgt + 11, opt.hide ? '?' : n3(val), 'n-small', { 'text-anchor': 'middle', style: 'font-size:' + (n > 4 ? 7 : 9) + 'px' });
    });
    if (opt.mean !== undefined) {
      const y = base - opt.mean * sc;
      line(g, x0 - 2, y, x0 + W + 2, y, 'w3', 1.4, true);
      txt(g, x0 + W, y - 4, 'mean ' + opt.mean, 'n-small', { 'text-anchor': 'end' });
    }
    if (opt.note) opt.note.forEach((s, k) => txt(g, x0, 236 + k * 14, s, k ? 'n-small' : 'n-label', { style: 'font-size:9px' }));
  }
  const X0 = [1, 3, 2, 2], A0 = [1, 1, 4, 6];
  const RB = block(X0, A0, { res: true, norm: 'post', act: 'relu' });
  const KEY_PIPE = ['wbase', 'Grey arrows: data flowing up the block'];
  const BLK = [
    { on: ['in'], skip: 0, draw: g => bars(g, X0, { title: 'TOKEN x', note: ['x = [1, 3, 2, 2]', '4 numbers (512 in the real model)'] }),
      count: 'Token "torn" enters as <b>[1, 3, 2, 2]</b>', key: [['w1', 'Blue bars: the 4 numbers of the token'], KEY_PIPE, ['w2', 'Orange dashed: the two skip (residual) roads', true]] },
    { on: ['att'], skip: 0, draw: g => bars(g, A0, { title: 'ATTENTION OUTPUT a', col: 'w3', note: ['a = [1, 1, 4, 6]', 'information from "blouse" and others'] }),
      count: 'Attention returns <b>[1, 1, 4, 6]</b>', key: [['w3', 'Purple bars: what attention brings from the other words'], KEY_PIPE] },
    { on: ['an1'], skip: 1, draw: g => bars(g, RB.s1, { title: 'ADD: x + a', note: ['[1, 3, 2, 2] + [1, 1, 4, 6]', '= [2, 4, 6, 8]'] }),
      count: 'Residual: x + a = <b>[2, 4, 6, 8]</b>', key: [['w2', 'Thick orange: x skips round attention and is added back'], ['w1', 'Blue bars: x + a']] },
    { on: ['an1'], skip: 1, draw: g => bars(g, RB.s1, { title: 'BEFORE THE NORM', mean: 5, note: ['mean now 5', 'after layer norm: mean = ?'] }),
      count: 'After the norm, the mean will be <b>?</b>', key: [['w1', 'Blue bars: [2, 4, 6, 8]'], ['w3', 'Purple dashed: the mean, 5', true]] },
    { on: ['an1'], skip: 0, draw: g => bars(g, RB.n1, { title: 'LAYER NORM: (x − μ) / σ', mean: 0, note: ['μ = 5, σ² = 5, σ = 2.236', vec3(RB.n1)] }),
      count: 'Norm: <b>' + vec3(RB.n1) + '</b>', key: [['w1', 'Blue bars: normalized values, mean 0, spread 1'], ['w3', 'Purple dashed: the new mean, 0', true]] },
    { on: ['up'], skip: 0, draw: g => bars(g, RB.h, { title: 'HIDDEN: xW₁ + b₁ (8 NUMBERS)', note: ['expand 4 → 8 (512 → 2048)', 'd_ff = 8 here'] }),
      count: 'Expand to <b>d<sub>ff</sub> = 8</b> numbers', key: [['w1', 'Blue bars: the 8 hidden numbers']] },
    { on: ['act'], skip: 0, draw: g => bars(g, RB.r, { title: 'AFTER ReLU: max(0, h)', zero: RB.h.map(v => v < 0), note: ['4 negative numbers become 0', 'the bend that makes the FFN non-linear'] }),
      count: 'ReLU: <b>4 of 8</b> become 0', key: [['w1', 'Blue bars: values that pass'], ['wbase', 'Grey: values set to 0 by ReLU']] },
    { on: ['dn'], skip: 0, draw: g => bars(g, RB.f, { title: 'FFN OUTPUT: ReLU(h)W₂ + b₂', note: ['shrink 8 → 4', vec3(RB.f)] }),
      count: 'FFN output <b>' + vec3(RB.f) + '</b>', key: [['w1', 'Blue bars: the FFN output, back to 4 numbers']] },
    { on: ['an2'], skip: 2, draw: g => bars(g, RB.s2, { title: 'ADD: norm output + FFN', note: ['second residual', vec3(RB.s2)] }),
      count: 'Add again: <b>' + vec3(RB.s2) + '</b>', key: [['w2', 'Thick orange: the FFN input skips round the FFN'], ['w1', 'Blue bars: the sum']] },
    { on: ['an2', 'out'], skip: 0, draw: g => bars(g, RB.out, { title: 'BLOCK OUTPUT', mean: 0, note: ['4 numbers in, 4 out', vec3(RB.out)] }),
      count: 'Output <b>' + vec3(RB.out) + '</b>', key: [['w1', 'Blue bars: the block output, mean 0, spread 1'], ['w3', 'Purple dashed: mean 0', true]] },
    { on: ['up', 'act', 'dn'], skip: 0, draw: g => {
      txt(g, 172, 26, 'SAME FFN, EACH TOKEN ALONE', 'floor-t');
      ['blouse', 'was', 'torn'].forEach((w, k) => {
        const x = 176 + k * 60;
        svg('rect', { class: 'tok', x, y: 190, width: 52, height: 22, rx: 6 }, g);
        txt(g, x + 26, 205, w, 'n-small', { 'text-anchor': 'middle' });
        line(g, x + 26, 190, x + 26, 150, 'w1', 2);
        svg('rect', { class: 'blk on', x, y: 110, width: 52, height: 40, rx: 6 }, g);
        txt(g, x + 26, 128, 'FFN', 'n-label', { 'text-anchor': 'middle' });
        txt(g, x + 26, 142, 'W₁, W₂', 'n-small', { 'text-anchor': 'middle', style: 'font-size:8px' });
        line(g, x + 26, 110, x + 26, 70, 'w1', 2);
      });
      txt(g, 172, 236, 'one set of weights, used 3 times', 'n-label', { style: 'font-size:9px' });
      txt(g, 172, 250, 'no arrows between the tokens', 'n-small', { style: 'font-size:9px' });
    }, count: 'Position-wise: <b>same weights</b>, each token alone', key: [['w1', 'Blue lines: each token goes through its own copy of the same FFN'], ['signal', 'Blue boxes: one shared set of weights']] }
  ];
  function renderBlk(i) {
    clear(bkG);
    pipeline(bkG, BLK[i].on, BLK[i].skip);
    BLK[i].draw(bkG);
    $('#blk-count').innerHTML = BLK[i].count;
    $('#blk-key').innerHTML = keyHTML(BLK[i].key);
  }
  renderBlk(0);
  Path.scrolly($('#blk-scrolly'), i => renderBlk(i));

  /* ======================================================
     2. Deep-stack scene
     ====================================================== */
  const DP = $('#deep');
  const dpG = svg('g', {}, DP);
  const NB = 12, SX = 22, SW = 22, SG = 5.6;
  const bx = k => SX + (k - 1) * (SW + SG);
  function row(g, opt) {
    for (let k = 1; k <= NB; k++) {
      svg('rect', { class: 'blk' + (opt && opt.on ? ' on' : ''), x: bx(k), y: 24, width: SW, height: 22, rx: 4 }, g);
      txt(g, bx(k) + SW / 2, 39, String(k), 'n-small', { 'text-anchor': 'middle' });
      if (k > 1) line(g, bx(k) - SG + 0.5, 35, bx(k) - 0.5, 35, 'wbase', 1.2);
    }
    if (opt && opt.skips) for (let k = 1; k <= NB; k++) svg('path', { class: 'link', d: 'M' + (bx(k) - 2) + ' 24 Q' + (bx(k) + SW / 2) + ' 6 ' + (bx(k) + SW + 2) + ' 24', style: 'stroke:var(--w2);stroke-width:1.6' }, g);
  }
  /* log-scale bars from a baseline: value 1 at y = top, 10^-4 at the bottom */
  function logBars(g, vals, opt) {
    const top = 70, bot = 190, ly = v => top + (Math.min(4, Math.max(0, -Math.log10(v))) / 4) * (bot - top);
    txt(g, 18, top + 3, '1', 'n-small', { 'text-anchor': 'end' });
    txt(g, 18, bot + 3, '10⁻⁴', 'n-small', { 'text-anchor': 'end', style: 'font-size:8px' });
    line(g, 20, bot, 352, bot, 'rule-hard', 1);
    vals.forEach((v, i) => {
      const k = i + 1, y = ly(v);
      svg('rect', { x: bx(k) + 3, y: y.toFixed(1), width: SW - 6, height: Math.max(1, bot - y).toFixed(1), rx: 2, style: 'fill:var(--' + (v < 0.01 ? 'bad' : 'w1') + ');fill-opacity:.85' }, g);
    });
    if (opt && opt.direct) { line(g, 20, top, 352, top, 'ok', 2, true); txt(g, 350, top - 4, 'direct path: 1', 'n-label', { 'text-anchor': 'end', style: 'fill:var(--ok);font-size:9px' }); }
  }
  const half = stack(NB, 0.5);
  function linBars(g, vals, colour, lastBad) {
    const bot = 200, sc = 2;
    line(g, 20, bot, 352, bot, 'rule-hard', 1);
    vals.forEach((v, i) => {
      const k = i + 1, hgt = v * sc;
      const c = lastBad && v > 10 ? 'bad' : colour;
      svg('rect', { x: bx(k) + 3, y: (bot - hgt).toFixed(1), width: SW - 6, height: hgt.toFixed(1), rx: 2, style: 'fill:var(--' + c + ');fill-opacity:.85' }, g);
      if (k === vals.length || k === 6) txt(g, bx(k) + SW / 2, bot - hgt - 4, (Math.round(v * 100) / 100) + '×', 'n-small', { 'text-anchor': 'middle' });
    });
  }
  function grid(g, mark) {
    const x0 = 96, y0 = 62, cw = 30, ch = 26;
    txt(g, x0, 50, 'FEATURES 1 TO 6 →', 'floor-t');
    ['sentence 1', 'sentence 2', 'sentence 3', 'sentence 4'].forEach((s, r) => {
      txt(g, x0 - 6, y0 + r * ch + 17, s, 'n-small', { 'text-anchor': 'end' });
      for (let c = 0; c < 6; c++) {
        let st = '';
        if (mark && c === 2) st = 'fill:var(--w3);fill-opacity:.45';
        if (mark && r === 2) st = 'fill:var(--w1);fill-opacity:.45';
        if (mark && r === 2 && c === 2) st = 'fill:var(--w1);fill-opacity:.7';
        svg('rect', { class: 'cellbg', x: x0 + c * cw, y: y0 + r * ch, width: cw, height: ch, style: st }, g);
      }
    });
    if (mark) {
      txt(g, x0 + 2 * cw + cw / 2, y0 + 4 * ch + 16, 'batch norm: this column', 'n-label', { 'text-anchor': 'middle', style: 'font-size:9px' });
      txt(g, x0 + 6 * cw + 6, y0 + 2 * ch + 17, '← layer norm', 'n-label', { style: 'font-size:9px' });
    } else txt(g, x0 + 3 * cw, y0 + 4 * ch + 16, 'which cells does batch norm average? ?', 'n-small', { 'text-anchor': 'middle' });
  }
  function normFlow(g, x0, title, pre) {
    txt(g, x0, 18, title, 'floor-t');
    const items = pre ? [['x', 196], ['LN', 160], ['F', 124], ['+', 88], ['out', 52]] : [['x', 196], ['F', 160], ['+', 124], ['LN', 88], ['out', 52]];
    items.forEach(([s, y], k) => {
      const isLN = s === 'LN';
      if (s === '+') { svg('circle', { cx: x0 + 50, cy: y - 4, r: 9, class: 'tok' }, g); txt(g, x0 + 50, y, '+', 'n-label', { 'text-anchor': 'middle' }); }
      else { svg('rect', { class: 'blk' + (isLN ? ' on' : ''), x: x0 + 20, y: y - 16, width: 60, height: 18, rx: 5 }, g); txt(g, x0 + 50, y - 3, s, 'n-label', { 'text-anchor': 'middle' }); }
      if (k) line(g, x0 + 50, items[k - 1][1] - 16, x0 + 50, y + (s === '+' ? 5 : 2), 'wbase', 1.4);
    });
    /* skip: from x up to + */
    const yp = items.find(i => i[0] === '+')[1];
    svg('path', { class: 'link', d: 'M' + (x0 + 20) + ' 188 L' + (x0 + 8) + ' 188 L' + (x0 + 8) + ' ' + (yp - 4) + ' L' + (x0 + 41) + ' ' + (yp - 4), style: 'stroke:var(--w2);stroke-width:2.2' }, g);
    txt(g, x0, 222, pre ? 'x + F(LN(x))' : 'LN(x + F(x))', 'n-label');
  }
  const DEEP = [
    { draw: g => { row(g); txt(g, 22, 70, 'forward: data goes 1 → 12', 'n-label'); line(g, 22, 80, 340, 80, 'wbase', 2); txt(g, 22, 120, 'backward: the gradient goes 12 → 1', 'n-label'); line(g, 340, 130, 22, 130, 'w1', 2); txt(g, 22, 170, 'block 1 learns only from what', 'n-small'); txt(g, 22, 184, 'reaches it', 'n-small'); },
      count: 'Riya\'s stack: <b>12 blocks</b>', key: [['wbase', 'Grey: data going forward'], ['w1', 'Blue: the gradient going back']] },
    { draw: g => { row(g); logBars(g, half.grads); txt(g, bx(1), 205, '0.000244', 'n-label', { style: 'fill:var(--bad);font-size:9px' }); txt(g, bx(12) + SW, 62, '0.5', 'n-small', { 'text-anchor': 'end' }); },
      count: 'Plain stack: 0.5¹² ≈ <b>0.000244</b> reaches block 1', key: [['w1', 'Blue bar: gradient reaching each block (log scale)'], ['bad', 'Red bar: below 0.01, too small to learn from']] },
    { draw: g => {
      svg('rect', { class: 'blk on', x: 150, y: 90, width: 80, height: 50, rx: 8 }, g); txt(g, 190, 120, 'F(x)', 'n-label', { 'text-anchor': 'middle' });
      line(g, 190, 190, 190, 140, 'wbase', 2); line(g, 190, 90, 190, 60, 'wbase', 2);
      svg('circle', { cx: 190, cy: 52, r: 10, class: 'tok' }, g); txt(g, 190, 56, '+', 'n-label', { 'text-anchor': 'middle' });
      svg('path', { class: 'link', d: 'M190 175 L120 175 L120 52 L180 52', style: 'stroke:var(--w2);stroke-width:2.4' }, g);
      txt(g, 196, 200, 'x', 'n-label'); txt(g, 200, 30, 'y = x + F(x)', 'n-label'); txt(g, 100, 115, 'x', 'n-label', { style: 'fill:var(--w2)' });
      txt(g, 250, 120, 'dy/dx = ?', 'n-label');
    }, count: 'y = x + F(x): dy/dx = <b>?</b>', key: [['w2', 'Orange: x skips round the block'], ['wbase', 'Grey: x goes through F']] },
    { draw: g => { row(g, { skips: true }); logBars(g, half.grads, { direct: true }); },
      count: 'Each block passes back <b>1 + F′</b>: the 1 goes straight through', key: [['w2', 'Orange arcs: skip roads round every block'], ['ok', 'Green dashed: the direct path keeps the gradient at 1', true], ['w1', 'Blue and red bars: the old plain-stack path, still there']] },
    { draw: g => {
      txt(g, 22, 20, '3 BLOCKS: EVERY ROUTE THROUGH (●) OR ROUND (○)', 'floor-t');
      for (let p = 0; p < 8; p++) {
        const y = 40 + p * 21;
        [0, 1, 2].forEach(b => { const on = (p >> (2 - b)) & 1; svg('circle', { cx: 40 + b * 30, cy: y, r: 7, style: on ? 'fill:var(--w1)' : 'fill:var(--panel);stroke:var(--w2);stroke-width:2' }, g); });
        txt(g, 140, y + 4, p === 0 ? 'skips all 3: carries the gradient unchanged' : (((p >> 2) & 1) + ((p >> 1) & 1) + (p & 1)) + ' block' + (((p >> 2) & 1) + ((p >> 1) & 1) + (p & 1) > 1 ? 's' : ''), p === 0 ? 'n-label' : 'n-small', { style: 'font-size:9px' });
      }
      txt(g, 22, 222, '2³ = 8 paths. 12 blocks: 2¹² = 4,096 paths.', 'n-label');
    }, count: '12 blocks: 2¹² = <b>4,096</b> paths', key: [['w1', 'Filled dot: the path goes through that block'], ['w2', 'Hollow orange dot: the path takes the skip road']] },
    { draw: g => { row(g, { skips: true }); txt(g, 22, 64, 'spread of the numbers after block k, no norm', 'n-small'); linBars(g, stack(NB, 1).grow, 'w2', true); },
      count: 'Without norm the spread grows to (√2)¹² = <b>64×</b>', key: [['w2', 'Orange bar: spread after block k, growing by √2 each block'], ['bad', 'Red bar: more than 10 times too large']] },
    { draw: g => { row(g, { skips: true }); txt(g, 22, 64, 'spread after block k, with layer norm after each add', 'n-small'); linBars(g, new Array(NB).fill(1), 'ok'); line(g, 20, 198, 352, 198, 'ok', 2, true); txt(g, 350, 190, 'spread 1 in every block', 'n-label', { 'text-anchor': 'end', style: 'fill:var(--ok);font-size:9px' }); },
      count: 'Layer norm keeps the spread at <b>1</b>', key: [['ok', 'Green: every block\'s output rescaled to spread 1'], ['w2', 'Orange arcs: the skip roads, still there']] },
    { draw: g => grid(g, false), count: 'Batch norm averages <b>?</b>', key: [['wbase', 'Grid: 4 sentences in a batch × 6 features']] },
    { draw: g => grid(g, true), count: 'Batch norm: a <b>column</b>. Layer norm: a <b>row</b>', key: [['w3', 'Purple column: batch norm, one feature across the batch'], ['w1', 'Blue row: layer norm, one token\'s own features']] },
    { draw: g => { normFlow(g, 40, 'POST-NORM (2017)', false); normFlow(g, 210, 'PRE-NORM (GPT-2, LATER)', true); },
      count: 'Post-norm <b>LN(x + F(x))</b> or pre-norm <b>x + F(LN(x))</b>', key: [['signal', 'Blue box: where the layer norm sits'], ['w2', 'Orange: the skip road; in pre-norm it never passes a norm']] }
  ];
  function renderDeep(i) {
    clear(dpG);
    DEEP[i].draw(dpG);
    $('#deep-count').innerHTML = DEEP[i].count;
    $('#deep-key').innerHTML = keyHTML(DEEP[i].key);
  }
  renderDeep(0);
  Path.scrolly($('#deep-scrolly'), i => renderDeep(i));

  /* ======================================================
     3. Block lab
     ====================================================== */
  const BL = $('#bl-svg');
  const blG = svg('g', {}, BL);
  const PRE = { riya: ['1, 3, 2, 2', '1, 1, 4, 6'], zero: ['1, 3, 2, 2', '0, 0, 0, 0'], big: ['10, 30, 20, 20', '10, 10, 40, 60'] };
  const st = { res: 'on', norm: 'post', act: 'relu' };
  const seg4 = (g, y, label, v, opt) => {
    txt(g, 8, y + 4, label, 'n-small', { style: 'font-size:8.5px' });
    const n = v.length, x0 = 104, W = 248, cw = W / n, mx = 5;
    v.forEach((val, i) => {
      const cx = x0 + i * cw + cw / 2, wd = Math.min(1, Math.abs(val) / mx) * (cw / 2 - 3);
      const big = Math.abs(val) > 5, zero = opt && opt.zero && opt.zero[i];
      svg('rect', { class: 'cellbg', x: x0 + i * cw + 1, y: y - 10, width: cw - 2, height: 20, rx: 3 }, g);
      svg('rect', { x: (val >= 0 ? cx : cx - wd).toFixed(1), y: y - 9, width: Math.max(0.5, wd).toFixed(1), height: 7, style: 'fill:var(--' + (big ? 'bad' : zero ? 'wbase' : 'w1') + ');fill-opacity:.8' }, g);
      txt(g, cx, y + 8, n3(val), 'n-small', { 'text-anchor': 'middle', style: 'font-size:' + (n > 4 ? 7 : 8.5) + 'px' + (big ? ';fill:var(--bad)' : '') });
    });
  };
  function renderBlock() {
    let x = parseVec($('#bl-x').value), a = parseVec($('#bl-a').value);
    const v = $('#bl-verdict');
    if (!x || !a) {
      v.className = 'verdict bad';
      v.textContent = 'Type exactly four numbers in each box, separated by commas.';
      return;
    }
    const o = { res: st.res === 'on', norm: st.norm, act: st.act };
    const B = block(x, a, o);
    clear(blG);
    const nm = o.norm === 'none' ? 'no norm' : o.norm === 'post' ? 'LN(' + (o.res ? 'x + a' : 'a') + ')' : 'LN(' + (o.res ? 'x + a' : 'a') + ') into FFN';
    const rows = [['token x', x], ['attention a', a], [o.res ? 'x + a' : 'a only (no skip)', B.s1], [nm, B.n1],
      ['hidden, ' + (o.act === 'gelu' ? 'GELU' : 'ReLU'), B.r, { zero: B.h.map(h => o.act === 'relu' && h <= 0) }], ['FFN output', B.f], ['block output', B.out]];
    rows.forEach(([l, vv, op], k) => seg4(blG, 22 + k * 34, l, vv, op));
    const S = stats(B.out);
    $('#bl-out').textContent = 'Output = ' + vec3(B.out);
    $('#bl-mean').textContent = n3(S.mean);
    $('#bl-sd').textContent = n3(S.sd);
    $('#bl-max').textContent = n3(S.max);
    BL.dataset.out = B.out.map(z => z.toFixed(6)).join(',');
    const key = [['w1', 'Blue bar: a value (right of centre positive, left negative)']];
    if (o.act === 'relu') key.push(['wbase', 'Grey bar: hidden value set to 0 by ReLU']);
    key.push(['bad', 'Red: a value above 5 in size, outside the range layer norm keeps']);
    $('#bl-key').innerHTML = keyHTML(key);
    const aZero = a.every(z => Math.abs(z) < 1e-12);
    let bad = false, msg;
    if (!o.res && aZero) { bad = true; msg = 'Lost: with no residual the block saw only a = [0, 0, 0, 0], so the token\'s own numbers x never reached the output. Every later block sees nothing of this token.'; }
    else if (!o.res) { bad = true; msg = 'Residual off: x reaches the output only through attention. Stack 12 such blocks and you have the plain stack whose gradients fade (Stack lab).'; }
    else if (o.norm === 'none' && S.max > 5) { bad = true; msg = 'No norm: the output reaches ' + n3(S.max) + '. Each block adds more, so after 12 blocks the numbers are far too large.'; }
    else if (o.norm === 'none') { msg = 'No norm, but these numbers happen to stay small. Try "Ten times larger".'; }
    else if (o.norm === 'pre') { msg = 'Pre-norm: the residual stream x + a + FFN is not normalized inside the block (largest value ' + n3(S.max) + '); one final layer norm after the last block rescales it. The FFN itself read normalized input.'; }
    else msg = 'Post-norm with residual: x is carried forward and the output has mean ' + n3(S.mean) + ' and spread ' + n3(S.sd) + ', ready for the next block.';
    v.className = 'verdict ' + (bad ? 'bad' : 'ok');
    v.textContent = msg;
  }
  const pickPre = seg($('#bl-pre'), p => { $('#bl-x').value = PRE[p][0]; $('#bl-a').value = PRE[p][1]; renderBlock(); });
  seg($('#bl-res'), val => { st.res = val; renderBlock(); })('on');
  seg($('#bl-norm'), val => { st.norm = val; renderBlock(); })('post');
  seg($('#bl-act'), val => { st.act = val; renderBlock(); })('relu');
  ['#bl-x', '#bl-a'].forEach(s => $(s).addEventListener('input', renderBlock));
  pickPre('riya');

  /* ======================================================
     4. Stack lab
     ====================================================== */
  const DS = $('#dp-svg');
  const dsG = svg('g', {}, DS);
  function renderStack() {
    const L = +$('#dp-L').value, g = +(+$('#dp-g').value).toFixed(1);
    $('#dp-Lv').textContent = L; $('#dp-gv').textContent = g;
    const S = stack(L, g);
    clear(dsG);
    const x0 = 34, W = 318, top = 14, bot = 174, mid = (top + bot) / 2, slot = W / L;
    const ly = v => mid - (Math.max(-4, Math.min(4, Math.log10(v))) / 4) * (mid - top);
    txt(dsG, x0 - 4, top + 6, '10⁴', 'n-small', { 'text-anchor': 'end', style: 'font-size:8px' });
    txt(dsG, x0 - 4, mid + 3, '1', 'n-small', { 'text-anchor': 'end' });
    txt(dsG, x0 - 4, bot, '10⁻⁴', 'n-small', { 'text-anchor': 'end', style: 'font-size:8px' });
    for (let k = 1; k <= L; k++) {
      const gv = S.grads[k - 1], sv = S.grow[k - 1], x = x0 + (k - 1) * slot, bw = Math.max(1, slot / 2 - 1);
      const y1 = ly(gv), y2 = ly(sv);
      svg('rect', { x: x.toFixed(2), y: Math.min(y1, mid).toFixed(2), width: bw.toFixed(2), height: Math.max(0.8, Math.abs(mid - y1)).toFixed(2), style: 'fill:var(--' + (gv < 0.01 || gv > 100 ? 'bad' : 'w1') + ');fill-opacity:.85', 'data-kind': 'grad' }, dsG);
      svg('rect', { x: (x + bw + 0.5).toFixed(2), y: Math.min(y2, mid).toFixed(2), width: bw.toFixed(2), height: Math.max(0.8, Math.abs(mid - y2)).toFixed(2), style: 'fill:var(--' + (sv > 100 ? 'bad' : 'w2') + ');fill-opacity:.85', 'data-kind': 'grow' }, dsG);
    }
    line(dsG, x0, mid, x0 + W, mid, 'ok', 1.8, true);
    txt(dsG, x0, bot + 16, 'block 1', 'n-small');
    txt(dsG, x0 + W, bot + 16, 'block ' + L, 'n-small', { 'text-anchor': 'end' });
    $('#dp-plain').textContent = sci(S.plain);
    $('#dp-paths').textContent = S.paths.toLocaleString('en-US');
    $('#dp-grow').textContent = sci(S.spread);
    const v = $('#dp-verdict');
    const state = S.plain < 0.01 ? 'vanished' : S.plain > 100 ? 'exploded' : 'fine';
    v.className = 'verdict ' + (state === 'fine' ? 'ok' : 'bad');
    v.dataset.state = state;
    v.textContent = (state === 'vanished' ? 'Plain stack: the gradient has vanished (' + sci(S.plain) + ' reaches block 1). '
      : state === 'exploded' ? 'Plain stack: the gradient has exploded (' + sci(S.plain) + '). '
        : 'Plain stack: ' + sci(S.plain) + ' reaches block 1, still usable. ') +
      'With residuals, 1 of the ' + S.paths.toLocaleString('en-US') + ' paths skips every block and carries the gradient unchanged; layer norm keeps the spread at 1 instead of ' + sci(S.spread) + '.';
  }
  ['#dp-L', '#dp-g'].forEach(s => $(s).addEventListener('input', renderStack));
  renderStack();
})();
