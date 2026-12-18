/* NLP Lecture 13: LoRA scene, four PEFT methods scene, LoRA rank lab, method comparison lab */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const lines = (g, x, y, arr, cls, extra) => arr.forEach((s, i) => txt(g, x, y + i * 13, s, cls, extra));
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const box = (g, x, y, w, h, label, c, op, cls, dash) => {
    svg('rect', { class: 'n-body', x, y, width: w, height: h, rx: 6, style: c ? 'fill:var(--' + c + ');fill-opacity:' + (op === undefined ? 0.18 : op) + ';stroke:var(--' + c + ')' + (dash ? ';stroke-dasharray:5 4' : '') : '' }, g);
    if (label) txt(g, x + w / 2, y + h / 2 + 4, label, cls || 'n-small', { 'text-anchor': 'middle' });
  };
  const line = (g, x1, y1, x2, y2, c, w, dash) => svg('line', { class: 'link', x1, y1, x2, y2, style: 'stroke:var(--' + (c || 'wbase') + ');stroke-width:' + (w || 2) + (dash ? ';stroke-dasharray:5 4' : '') }, g);
  const arrow = (g, x1, y1, x2, y2, c, dash) => {
    line(g, x1, y1, x2, y2, c, 2, dash);
    const a = Math.atan2(y2 - y1, x2 - x1), s = 7;
    svg('path', { d: 'M' + x2 + ' ' + y2 + ' L' + (x2 - s * Math.cos(a - 0.45)).toFixed(1) + ' ' + (y2 - s * Math.sin(a - 0.45)).toFixed(1) + ' L' + (x2 - s * Math.cos(a + 0.45)).toFixed(1) + ' ' + (y2 - s * Math.sin(a + 0.45)).toFixed(1) + ' Z', style: 'fill:var(--' + (c || 'wbase') + ')' }, g);
  };
  const comma = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  /* ---------- maths shared with the verify script ---------- */
  const lora = (d, k, r) => r * (d + k);
  const MODELS = {
    base: { name: 'BERT-base', L: 12, d: 768, total: 109482240 },
    distil: { name: 'DistilBERT', L: 6, d: 768, total: 66362880 },
    dec7: { name: '7 B-class decoder', L: 32, d: 4096, total: 6573522944, est: true }
  };
  const TARGETS = { qv: 2, qkvo: 4 };
  const RANKS = [1, 2, 4, 8, 16, 32, 64, 128];
  const BYTES_TRAIN = 16;
  function loraModel(key, r, tgt, bytes) {
    const m = MODELS[key], one = lora(m.d, m.d, r), tr = m.L * TARGETS[tgt] * one;
    return { one, trainable: tr, share: tr / (m.total + tr), mem: bytes * m.total + BYTES_TRAIN * tr };
  }
  const adapterOne = (d, m) => 2 * d * m + d + m;
  const BB = { L: 12, d: 768, total: 109482240 };
  const KNOBS = {
    adapter: { label: 'Bottleneck m', vals: [8, 16, 32, 64, 128, 256], def: 3, c: 'w2', name: 'Adapters', f: '24 × (2 × 768 × m + 768 + m)', inf: 'small extra delay' },
    lora: { label: 'Rank r', vals: [1, 2, 4, 8, 16, 32, 64], def: 3, c: 'w3', name: 'LoRA', f: '12 × 2 × r × 1,536', inf: 'none after merging' },
    prefix: { label: 'Prefix length p', vals: [1, 5, 10, 20, 50, 100], def: 2, c: 'w4', name: 'Prefix tuning', f: '12 × 2 × p × 768', inf: 'p extra keys and values per layer' },
    prompt: { label: 'Soft prompt length p', vals: [1, 5, 10, 20, 50, 100], def: 3, c: 'w5', name: 'Prompt tuning', f: 'p × 768', inf: 'p extra input tokens' }
  };
  function peft(method, k) {
    if (method === 'adapter') return BB.L * 2 * adapterOne(BB.d, k);
    if (method === 'lora') return BB.L * 2 * lora(BB.d, BB.d, k);
    if (method === 'prefix') return BB.L * 2 * k * BB.d;
    return k * BB.d;
  }
  /* toy merge: W' = W + s B A, and both forward paths */
  function merge(W, B, A, s) { return W.map((row, i) => row.map((w, j) => w + s * B[i] * A[j])); }
  const matvec = (M, x) => M.map(row => row.reduce((t, w, j) => t + w * x[j], 0));
  function unmerged(W, B, A, s, x) { const ax = A.reduce((t, a, j) => t + a * x[j], 0); return matvec(W, x).map((v, i) => v + s * B[i] * ax); }
  window.L13 = { lora, MODELS, TARGETS, RANKS, loraModel, adapterOne, peft, KNOBS, merge, matvec, unmerged };

  const gbs = b => (b / 1e9).toFixed(2) + ' GB';
  const shareStr = s => { const p = 100 * s; return (p < 0.01 ? p.toFixed(4) : p < 1 ? p.toFixed(3) : p.toFixed(2)) + '%'; };

  /* ======================================================
     1. LoRA scene
     ====================================================== */
  const LO = $('#lora');
  const loG = svg('g', {}, LO);
  /* big frozen W, then optionally the thin strips B and A */
  function wab(g, bw, opts) {
    const o = opts || {};
    box(g, 10, 40, 140, 140, '', o.wc || 'wbase', 0.22);
    txt(g, 80, 108, o.wl || 'W  d × k', 'n-label', { 'text-anchor': 'middle' });
    txt(g, 80, 124, o.ws || 'frozen', 'n-small', { 'text-anchor': 'middle' });
    if (!o.noAB) {
      txt(g, 164, 114, '+', 'n-label', { style: 'font-size:18px' });
      box(g, 184, 40, bw, 140, '', 'w2', 0.45);
      txt(g, 184 + bw / 2, 194, 'B', 'n-label', { 'text-anchor': 'middle' });
      txt(g, 184 + bw / 2, 208, o.bl || 'd × r', 'n-small', { 'text-anchor': 'middle' });
      box(g, 200 + bw, 40, 140, bw, '', 'w3', 0.45);
      txt(g, 270 + bw, 40 + bw + 14, 'A  r × k', 'n-label', { 'text-anchor': 'middle' });
    }
  }
  const abKey = [['wbase', 'Grey: frozen weight W'], ['w2', 'Orange: B, trains'], ['w3', 'Purple: A, trains']];
  const LOS = [
    { draw: g => {
      txt(g, 4, 16, 'FULL FINE-TUNING, ADAM IN FP32', 'floor-t');
      const X = v => 110 + v / 120 * 240;
      [['7 B model', 112, 'bad', 70]].forEach(([l, v, c, y]) => {
        txt(g, 10, y + 15, l, 'n-small');
        svg('rect', { x: 110, y, width: X(v) - 110, height: 24, rx: 4, style: 'fill:var(--' + c + ');fill-opacity:.8' }, g);
        txt(g, 300, y + 40, v + ' GB', 'n-small');
      });
      line(g, X(16), 40, X(16), 150, 'wbase', 2, true);
      txt(g, X(16) + 4, 50, 'T4: 16 GB', 'n-small');
      lines(g, 10, 180, ['16 bytes per trained weight:', 'weight 4 + slope 4 + Adam averages 8'], 'n-small');
    }, count: 'Full fine-tuning of 7 B: <b>112 GB</b> vs 16 GB', key: [['bad', 'Red: does not fit'], ['wbase', 'Grey dashed: the 16 GB of a free T4', true]] },
    { draw: g => {
      txt(g, 4, 16, 'PEFT: FREEZE AND ADD', 'floor-t');
      box(g, 10, 40, 220, 150, '', 'wbase', 0.22);
      lines(g, 24, 70, ['pre-trained model', 'billions of weights', 'frozen: no slopes,', 'no Adam state'], 'n-small');
      box(g, 250, 90, 90, 50, 'add-on', 'w2', 0.4);
      arrow(g, 248, 115, 232, 115, 'w2');
      lines(g, 250, 160, ['trains', 'well under 3%'], 'n-small');
    }, count: 'PEFT: freeze the base, <b>train a small add-on</b>', key: [['wbase', 'Grey: frozen pre-trained weights'], ['w2', 'Orange: the small trainable add-on']] },
    { draw: g => {
      txt(g, 4, 16, 'ONE ATTENTION MATRIX', 'floor-t');
      wab(g, 0, { noAB: true, wl: 'W  4096 × 4096', ws: '16,777,216 numbers' });
      txt(g, 164, 114, '+', 'n-label', { style: 'font-size:18px' });
      box(g, 190, 40, 140, 140, '', 'w2', 0.3, undefined, true);
      txt(g, 260, 108, 'ΔW  4096 × 4096', 'n-label', { 'text-anchor': 'middle' });
      txt(g, 260, 124, 'same size as W', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'ΔW is as big as W: <b>16,777,216</b>', key: [['wbase', 'Grey: frozen W'], ['w2', 'Orange dashed: the full change ΔW', true]] },
    { draw: g => {
      txt(g, 4, 16, 'LOW RANK: ΔW = B × A', 'floor-t');
      wab(g, 10);
      txt(g, 200, 230, 'r is small: 4, 8 or 16', 'n-small');
    }, count: 'ΔW = B × A, rank <b>r</b>', key: abKey },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: r = 8, 4096 × 4096', 'floor-t');
      wab(g, 10, { wl: 'W  4096 × 4096', bl: '4096 × 8' });
      txt(g, 290, 140, '?', 'n-label', { style: 'font-size:24px' });
    }, count: 'r = 8: how many weights train? <b>?</b>', key: abKey },
    { draw: g => {
      txt(g, 4, 16, 'THE COUNT', 'floor-t');
      wab(g, 10, { wl: 'W  4096 × 4096', bl: '4096 × 8' });
      lines(g, 214, 110, ['B: 32,768', 'A: 32,768', 'total 65,536', '= 0.39% of W'], 'n-label');
    }, count: '<b>65,536</b> instead of 16,777,216: 0.39%', key: abKey },
    { draw: g => {
      txt(g, 4, 16, 'START AT ZERO', 'floor-t');
      wab(g, 10, { bl: 'all zeros' });
      lines(g, 214, 110, ['A: small random', 'B: zeros', 'B × A = 0', 'model = pre-trained'], 'n-label');
    }, count: 'B = 0 at the start, so <b>ΔW = 0</b>', key: abKey },
    { draw: g => {
      txt(g, 4, 16, 'TWO PATHS, ADDED', 'floor-t');
      box(g, 10, 190, 80, 26, 'x', 'w1');
      arrow(g, 50, 188, 50, 150, 'w1');
      box(g, 10, 100, 80, 48, 'W x', 'wbase', 0.22);
      arrow(g, 92, 202, 150, 202, 'w1');
      box(g, 152, 188, 70, 28, 'A x', 'w3', 0.45);
      arrow(g, 187, 186, 187, 150, 'w3');
      box(g, 152, 100, 70, 48, 'B (A x)', 'w2', 0.45);
      arrow(g, 187, 98, 187, 70, 'w2');
      txt(g, 196, 86, '× α / r', 'n-small');
      arrow(g, 50, 98, 50, 70, 'wbase');
      box(g, 10, 30, 212, 36, 'h = W x + (α/r) B A x', 'w1', 0.12);
      lines(g, 240, 110, ['α = 16, r = 8', 'scale = 2'], 'n-small');
    }, count: 'h = Wx + <b>(α/r)</b> B A x', key: [['w1', 'Blue: input x and output h'], ['wbase', 'Grey: frozen path'], ['w3', 'Purple: through A'], ['w2', 'Orange: through B, then scaled']] },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: AFTER MERGING', 'floor-t');
      box(g, 10, 40, 140, 140, '', 'w4', 0.25);
      txt(g, 80, 108, 'W′ = W + (α/r) B A', 'n-small', { 'text-anchor': 'middle' });
      txt(g, 220, 114, 'slower?', 'n-label');
      txt(g, 290, 114, '?', 'n-label', { style: 'font-size:24px' });
    }, count: 'Merged: is answering slower? <b>?</b>', key: [['w4', 'Pink: the merged weight W′']] },
    { draw: g => {
      txt(g, 4, 16, 'MERGE OR SWAP', 'floor-t');
      box(g, 10, 40, 120, 120, '', 'w4', 0.25);
      txt(g, 70, 96, 'W′', 'n-label', { 'text-anchor': 'middle' });
      txt(g, 70, 112, 'same size as W', 'n-small', { 'text-anchor': 'middle' });
      txt(g, 10, 180, 'merge: no extra delay', 'n-small');
      box(g, 170, 40, 80, 120, 'base W', 'wbase', 0.22);
      [['retail', 'w2'], ['wholesale', 'w3'], ['Gujarati', 'w5']].forEach(([l, c], i) => { box(g, 270, 44 + i * 40, 80, 30, l, c, 0.4); line(g, 252, 100, 268, 59 + i * 40, c, 1.5, true); });
      txt(g, 170, 180, 'swap: one small file per job', 'n-small');
    }, count: 'Merge: <b>W′ = W + (α/r)BA</b>', key: [['w4', 'Pink: merged weight'], ['wbase', 'Grey: one frozen base'], ['w2', 'Orange, purple, brown: three task add-ons, swapped in']] }
  ];
  function renderLO(i) {
    clear(loG);
    LOS[i].draw(loG);
    $('#lora-key').innerHTML = keyHTML(LOS[i].key);
    $('#lora-count').innerHTML = LOS[i].count;
  }
  Path.scrolly($('#lora-scrolly'), i => renderLO(i));

  /* ======================================================
     2. Four methods scene
     ====================================================== */
  const FO = $('#four');
  const foG = svg('g', {}, FO);
  /* one Transformer layer; o flags which add-ons to draw */
  function layer(g, o) {
    txt(g, 185, 30, 'to the next layer', 'n-small', { 'text-anchor': 'middle' });
    arrow(g, 185, 196, 185, 36, 'wbase');
    for (let i = 0; i < 5; i++) box(g, 125 + i * 24, 200, 20, 18, '', 'w1', 0.3);
    txt(g, 270, 214, 'tokens', 'n-small');
    if (o.prompt) { box(g, 77, 200, 20, 18, '', 'w5', 0.6); box(g, 101, 200, 20, 18, '', 'w5', 0.6); txt(g, 20, 214, 'soft', 'n-small'); }
    box(g, 120, 150, 130, 32, 'self-attention', 'wbase', 0.22);
    box(g, 120, 74, 130, 32, 'feed-forward', 'wbase', 0.22);
    if (o.adapter) { box(g, 150, 116, 70, 22, 'adapter', 'w2', 0.5); box(g, 150, 42, 70, 22, 'adapter', 'w2', 0.5); }
    if (o.lora) { box(g, 270, 150, 80, 32, 'B × A', 'w3', 0.45); line(g, 250, 160, 270, 160, 'w3', 2); line(g, 250, 172, 270, 172, 'w3', 2); txt(g, 270, 196, 'on W_Q, W_V', 'n-small'); }
    if (o.prefix) { box(g, 20, 150, 80, 32, 'prefix K, V', 'w4', 0.45); arrow(g, 100, 166, 118, 166, 'w4'); }
    if (o.note) lines(g, 6, 60, o.note, 'n-small');
  }
  const BAR = [['Adapters', 2379264, 'w2'], ['LoRA', 294912, 'w3'], ['Prefix', 184320, 'w4'], ['Prompt', 15360, 'w5'], ['Full', 109482240, 'wbase']];
  function logBars(g, rows, showNums) {
    const X = v => 80 + (Math.log10(v) - 3) / 6 * 260;
    [3, 4, 5, 6, 7, 8, 9].forEach(p => { line(g, X(Math.pow(10, p)), 30, X(Math.pow(10, p)), 200, 'wbase', 0.6, true); txt(g, X(Math.pow(10, p)) - 6, 214, '10^' + p, 'n-small', { style: 'font-size:7px' }); });
    rows.forEach(([l, v, c], i) => {
      const y = 36 + i * 32;
      txt(g, 4, y + 15, l, 'n-small');
      svg('rect', { x: 80, y, width: showNums ? X(v) - 80 : 6, height: 20, rx: 4, style: 'fill:var(--' + c + ');fill-opacity:.8' }, g);
      txt(g, showNums ? Math.min(X(v) + 4, 296) : 92, y + 14, showNums ? comma(v) : '?', 'n-small');
    });
  }
  const FOS = [
    { draw: g => { txt(g, 4, 16, 'ONE TRANSFORMER LAYER', 'floor-t'); layer(g, { note: ['BERT-base:', '12 such layers', 'd = 768', 'all frozen'] }); },
      count: 'One Transformer layer, <b>all frozen</b>', key: [['wbase', 'Grey: frozen layer parts'], ['w1', 'Blue: the input tokens']] },
    { draw: g => { txt(g, 4, 16, '1 · ADAPTERS', 'floor-t'); layer(g, { adapter: true, note: ['d → m → d', 'plus skip', '2dm + d + m', 'm = 64: 99,136'] }); },
      count: 'Adapter: d → m → d, <b>2dm + d + m</b>', key: [['wbase', 'Grey: frozen'], ['w2', 'Orange: two adapters per layer, trained']] },
    { draw: g => { txt(g, 4, 16, 'YOUR CALL: COST WHEN ANSWERING', 'floor-t'); layer(g, { adapter: true, note: ['every token', 'passes through', 'the adapters', '?'] }); },
      count: 'Adapters at prediction time: <b>?</b>', key: [['wbase', 'Grey: frozen'], ['w2', 'Orange: adapters in the path of every token']] },
    { draw: g => { txt(g, 4, 16, '2 · LORA', 'floor-t'); layer(g, { lora: true, note: ['r × (d + k)', 'per matrix', 'r = 8, q and v:', '294,912'] }); },
      count: 'LoRA: parallel to <b>W_Q and W_V</b>', key: [['wbase', 'Grey: frozen'], ['w3', 'Purple: LoRA branch beside attention, merges away']] },
    { draw: g => { txt(g, 4, 16, '3 · PREFIX TUNING', 'floor-t'); layer(g, { prefix: true, note: ['', '', '', '', '', '', '', '', 'L × 2 × p × d', 'p = 10: 184,320'] }); },
      count: 'Prefix: <b>L × 2 × p × d</b>', key: [['wbase', 'Grey: frozen'], ['w4', 'Pink: prefix vectors joined to keys and values, every layer']] },
    { draw: g => { txt(g, 4, 16, '4 · PROMPT TUNING', 'floor-t'); layer(g, { prompt: true, note: ['p × d', '20 × 768', '= 15,360', 'input only'] }); },
      count: 'Prompt: <b>p × d</b> = 15,360', key: [['wbase', 'Grey: frozen'], ['w5', 'Brown: soft prompt vectors at the input'], ['w1', 'Blue: the real tokens']] },
    { draw: g => { txt(g, 4, 16, 'YOUR CALL: FEWEST WEIGHTS', 'floor-t'); logBars(g, BAR.slice(0, 4), false); },
      count: 'Which trains the fewest? <b>?</b>', key: [['w2', 'Orange: adapters'], ['w3', 'Purple: LoRA'], ['w4', 'Pink: prefix'], ['w5', 'Brown: prompt']] },
    { draw: g => { txt(g, 4, 16, 'TRAINABLE WEIGHTS, LOG SCALE', 'floor-t'); logBars(g, BAR, true); },
      count: 'From <b>15,360</b> to 109 M', key: [['w2', 'Orange: adapters'], ['w3', 'Purple: LoRA'], ['w4', 'Pink: prefix'], ['w5', 'Brown: prompt'], ['wbase', 'Grey: full fine-tuning'], ['wbase', 'Dashed lines: each is ten times the last', true]] },
    { draw: g => {
      txt(g, 4, 16, 'WHICH WHEN?', 'floor-t');
      [['LoRA', 'first choice for LLMs, merges away', 'w3'], ['Adapters', 'tested on BERT; small delay', 'w2'], ['Prefix', 'generation; every layer', 'w4'], ['Prompt', 'fewest weights; needs big models', 'w5']].forEach(([a, b, c], i) => {
        box(g, 10, 30 + i * 46, 340, 38, '', c, 0.2);
        txt(g, 20, 54 + i * 46, a, 'n-label');
        txt(g, 100, 54 + i * 46, b, 'n-small');
      });
    }, count: 'Pick by <b>memory, speed, tasks</b>', key: [['w3', 'Purple: LoRA'], ['w2', 'Orange: adapters'], ['w4', 'Pink: prefix'], ['w5', 'Brown: prompt']] }
  ];
  function renderFO(i) {
    clear(foG);
    FOS[i].draw(foG);
    $('#four-key').innerHTML = keyHTML(FOS[i].key);
    $('#four-count').innerHTML = FOS[i].count;
  }
  Path.scrolly($('#four-scrolly'), i => renderFO(i));

  /* ======================================================
     3. LoRA rank lab
     ====================================================== */
  let rkModel = 'base', rkTgt = 'qv', rkBytes = 4;
  function renderRK() {
    const r = RANKS[+$('#rk-r').value], m = MODELS[rkModel], P = loraModel(rkModel, r, rkTgt, rkBytes);
    $('#rk-rv').textContent = r;
    $('#rk-one').textContent = comma(P.one);
    $('#rk-tr').textContent = comma(P.trainable);
    $('#rk-sh').textContent = shareStr(P.share);
    $('#rk-mem').textContent = gbs(P.mem);
    const g = $('#rk-svg');
    clear(g);
    const bw = 3 + r / 128 * 40;
    box(g, 10, 14, 100, 100, '', 'wbase', 0.22);
    txt(g, 60, 62, 'W ' + m.d + ' × ' + m.d, 'n-small', { 'text-anchor': 'middle' });
    txt(g, 60, 76, 'frozen', 'n-small', { 'text-anchor': 'middle' });
    txt(g, 118, 68, '+', 'n-label');
    box(g, 134, 14, bw, 100, '', 'w2', 0.5);
    box(g, 142 + bw, 14, 100, bw, '', 'w3', 0.5);
    txt(g, 142 + bw, 30 + bw, 'B ' + m.d + ' × ' + r + ',  A ' + r + ' × ' + m.d, 'n-small');
    const cap = 16e9, top = Math.max(P.mem, cap) * 1.15, X = v => 14 + v / top * 330, fits = P.mem <= cap;
    svg('rect', { x: 14, y: 128, width: Math.max(X(P.mem) - 14, 2), height: 18, rx: 4, style: 'fill:var(--' + (fits ? 'ok' : 'bad') + ');fill-opacity:.8' }, g);
    line(g, X(cap), 122, X(cap), 152, 'wbase', 2, true);
    txt(g, X(cap) + (X(cap) > 300 ? -64 : 4), 160, 'T4: 16 GB', 'n-small');
    txt(g, 14, 164, 'memory ' + gbs(P.mem), 'n-small');
    $('#rk-key').innerHTML = keyHTML([['wbase', 'Grey: frozen weight, ' + rkBytes + ' bytes each'], ['w2', 'Orange: B, trains'], ['w3', 'Purple: A, trains'], [fits ? 'ok' : 'bad', fits ? 'Green bar: fits a 16 GB GPU' : 'Red bar: does not fit a 16 GB GPU'], ['wbase', 'Grey dashed: 16 GB', true]]);
    const v = $('#rk-verdict');
    v.className = 'verdict ' + (fits ? 'ok' : 'bad');
    v.textContent = fits ? 'Fits a 16 GB T4: ' + gbs(P.mem) + ' before activations.' : 'Does not fit a 16 GB T4: ' + gbs(P.mem) + ', almost all of it frozen weights.';
    let ins = 'Per matrix: r × (d + k) = ' + r + ' × (' + m.d + ' + ' + m.d + ') = ' + comma(P.one) + '. Matrices: ' + m.L + ' layers × ' + TARGETS[rkTgt] + ' = ' + (m.L * TARGETS[rkTgt]) + '. LoRA weights: <b>' + comma(P.trainable) + '</b>. Memory: ' + rkBytes + ' × ' + comma(m.total) + ' frozen + 16 × ' + comma(P.trainable) + ' trained.';
    if (m.est) ins += ' The 7 B-class size is the Lecture 12 estimate (12d² per layer, 32,000 × d embeddings).';
    $('#rk-insight').innerHTML = ins;
  }
  seg($('#rk-model'), v => { rkModel = v; renderRK(); })('base');
  seg($('#rk-tgt'), v => { rkTgt = v; renderRK(); })('qv');
  seg($('#rk-prec'), v => { rkBytes = +v; renderRK(); })('4');
  $('#rk-r').addEventListener('input', renderRK);

  /* ======================================================
     4. Method comparison lab
     ====================================================== */
  let cmM = 'adapter';
  function renderCM() {
    const K = KNOBS[cmM], k = K.vals[+$('#cm-k').value], n = peft(cmM, k);
    $('#cm-kl').textContent = K.label;
    $('#cm-kv').textContent = k;
    $('#cm-f').textContent = K.f;
    $('#cm-tr').textContent = comma(n);
    $('#cm-sh').textContent = shareStr(n / (BB.total + n));
    $('#cm-inf').textContent = K.inf;
    const g = $('#cm-svg');
    clear(g);
    /* where it sits: a mini layer on the left */
    box(g, 10, 112, 90, 22, 'attention', 'wbase', 0.22);
    box(g, 10, 60, 90, 22, 'feed-forward', 'wbase', 0.22);
    line(g, 55, 150, 55, 30, 'wbase', 1.5);
    box(g, 30, 152, 50, 14, '', 'w1', 0.3);
    txt(g, 55, 182, 'tokens', 'n-small', { 'text-anchor': 'middle' });
    if (cmM === 'adapter') { box(g, 30, 88, 50, 16, '', 'w2', 0.7); box(g, 30, 36, 50, 16, '', 'w2', 0.7); }
    if (cmM === 'lora') { box(g, 104, 112, 34, 22, '', 'w3', 0.7); }
    if (cmM === 'prefix') { box(g, 2, 112, 12, 22, '', 'w4', 0.8); }
    if (cmM === 'prompt') { box(g, 10, 152, 18, 14, '', 'w5', 0.8); }
    /* log bar against full fine-tuning */
    const X = v => 150 + (Math.log10(v) - 3) / 6 * 195;
    [3, 5, 7, 9].forEach(p => { line(g, X(Math.pow(10, p)), 40, X(Math.pow(10, p)), 150, 'wbase', 0.6, true); txt(g, X(Math.pow(10, p)) - 6, 164, '10^' + p, 'n-small', { style: 'font-size:7px' }); });
    svg('rect', { x: 150, y: 56, width: X(n) - 150, height: 26, rx: 4, style: 'fill:var(--' + K.c + ');fill-opacity:.85' }, g);
    txt(g, 152, 50, K.name + ': ' + comma(n), 'n-small');
    svg('rect', { x: 150, y: 106, width: X(BB.total) - 150, height: 26, rx: 4, style: 'fill:var(--wbase);fill-opacity:.6' }, g);
    txt(g, 152, 100, 'full fine-tuning: 109,482,240', 'n-small');
    $('#cm-key').innerHTML = keyHTML([[K.c, K.name + ' (where it sits, and its count)'], ['wbase', 'Grey: frozen parts, and full fine-tuning for comparison'], ['wbase', 'Dashed: log scale, ×100 per line', true]]);
    const sub = { adapter: '24 × (2 × 768 × ' + k + ' + 768 + ' + k + ')', lora: '12 × 2 × ' + k + ' × 1,536', prefix: '12 × 2 × ' + k + ' × 768', prompt: k + ' × 768' }[cmM];
    $('#cm-insight').innerHTML = K.name + ': ' + sub + ' = <b>' + comma(n) + '</b>, about ' + (BB.total / n).toFixed(0) + ' times fewer than full fine-tuning.';
  }
  seg($('#cm-m'), v => {
    cmM = v;
    const s = $('#cm-k');
    s.max = KNOBS[v].vals.length - 1;
    s.value = KNOBS[v].def;
    renderCM();
  })('adapter');
  $('#cm-k').addEventListener('input', renderCM);
})();
