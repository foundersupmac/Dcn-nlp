/* NLP Lecture 14: memory and SLM scene, quantization scene, memory calculator lab, quantizer lab */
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
  const dot = (g, x, y, r, c, op) => svg('circle', { cx: x, cy: y, r, style: 'fill:var(--' + c + ');fill-opacity:' + (op === undefined ? 1 : op) }, g);
  const bar = (g, x, y, w, h, c, op) => svg('rect', { x, y, width: Math.max(w, 1.5), height: h, rx: 4, style: 'fill:var(--' + c + ');fill-opacity:' + (op === undefined ? 0.8 : op) }, g);

  /* ---------- maths shared with the verify script ---------- */
  const BYTES = { fp32: 4, fp16: 2, int8: 1, int4: 0.5 };
  const PNAME = { fp32: 'fp32', fp16: 'fp16', int8: 'int8', int4: '4-bit' };
  const DEVICES = [['Phone', 6], ['Shop laptop', 8], ['T4 GPU', 16]];
  const BUDGET = 0.75;
  const memGB = (billions, prec) => billions * BYTES[prec];
  const fits = (gb, devGB) => gb <= BUDGET * devGB + 1e-9;
  const rnd = x => Math.floor(x + 0.5);
  /* quantize a row; mode 'asym' (zero point, 2^b levels) or 'sym' (absmax, 2^b − 1 levels) */
  function quant(w, b, mode) {
    let s, z, q, lo, hi;
    if (mode === 'asym') {
      const mn = Math.min.apply(null, w), mx = Math.max.apply(null, w), n = Math.pow(2, b) - 1;
      s = (mx - mn) / n; z = rnd(-mn / s); lo = 0; hi = n;
      q = w.map(x => Math.min(hi, Math.max(lo, rnd(x / s) + z)));
    } else {
      const qm = Math.pow(2, b - 1) - 1;
      s = Math.max.apply(null, w.map(Math.abs)) / qm; z = 0; lo = -qm; hi = qm;
      q = w.map(x => Math.min(hi, Math.max(lo, rnd(x / s))));
    }
    const back = q.map(v => (v - z) * s), err = w.map((x, i) => Math.abs(x - back[i]));
    return { s, z, q, back, err, levels: hi - lo + 1, lo, hi, max: Math.max.apply(null, err), mean: err.reduce((a, e) => a + e, 0) / err.length };
  }
  const ROW = [-0.82, -0.31, 0.04, 0.27, 0.55, 0.91, -0.12, 0.66];
  const OUTLIER = 4.0;
  function prune(w, frac) {
    const k = Math.round(w.length * frac);
    const order = w.map((x, i) => [Math.abs(x), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, k).map(p => p[1]);
    return w.map((x, i) => order.indexOf(i) >= 0 ? 0 : x);
  }
  window.L14 = { BYTES, DEVICES, BUDGET, memGB, fits, quant, ROW, OUTLIER, prune, rnd };

  const gbStr = v => (v < 10 ? v.toFixed(2) : v.toFixed(1)) + ' GB';

  /* ======================================================
     1. Memory and SLM scene
     ====================================================== */
  const SZ = $('#size');
  const szG = svg('g', {}, SZ);
  /* four horizontal bars for 7 B at each precision against a device line */
  function precBars(g, hide, line8) {
    const X = v => 80 + v / 30 * 260;
    [['fp32', 28, 'w1'], ['fp16', 14, 'w2'], ['int8', 7, 'w3'], ['4-bit', 3.5, 'w4']].forEach(([l, v, c], i) => {
      const y = 36 + i * 40;
      txt(g, 4, y + 15, l, 'n-label');
      if (hide && i > 0) { bar(g, 80, y, 6, 22, 'wbase', 0.4); txt(g, 92, y + 15, '?', 'n-label'); return; }
      bar(g, 80, y, X(v) - 80, 22, c);
      txt(g, Math.min(X(v) + 4, 310), y + 15, v + ' GB', 'n-small');
    });
    if (line8) { line(g, X(6), 28, X(6), 200, 'wbase', 2, true); txt(g, X(6) + 4, 212, 'laptop budget 6 GB', 'n-small'); }
  }
  const precKey = [['w1', 'Blue: fp32'], ['w2', 'Orange: fp16'], ['w3', 'Purple: int8'], ['w4', 'Pink: 4-bit']];
  const SZS = [
    { draw: g => {
      txt(g, 4, 16, 'THE SHOP LAPTOP', 'floor-t');
      box(g, 60, 40, 240, 120, '', 'wbase', 0.12);
      box(g, 70, 50, 220, 70, '', 'w1', 0.12);
      lines(g, 90, 76, ['8 GB memory', 'shared with Windows, billing, browser', 'no AI graphics card: runs on CPU'], 'n-small');
      box(g, 40, 160, 280, 14, '', 'wbase', 0.25);
      bar(g, 40, 190, 210, 18, 'ok', 0.7);
      bar(g, 250, 190, 70, 18, 'wbase', 0.35);
      txt(g, 40, 224, 'model budget: three quarters = 6 GB', 'n-small');
    }, count: 'Shop laptop: <b>8 GB</b>, no GPU', key: [['w1', 'Blue: the laptop screen'], ['ok', 'Green: the 6 GB we allow for model weights'], ['wbase', 'Grey: kept free for the system']] },
    { draw: g => {
      txt(g, 4, 16, 'ONE WEIGHT = 4 BYTES IN FP32', 'floor-t');
      for (let i = 0; i < 4; i++) box(g, 20 + i * 40, 40, 36, 30, 'byte', 'w1', 0.25);
      txt(g, 190, 60, '= one weight', 'n-label');
      txt(g, 20, 110, 'memory = weights × bytes per weight', 'n-label');
      txt(g, 20, 140, '7 × 10⁹ × 4 = 28 × 10⁹ bytes = 28 GB', 'n-label');
      bar(g, 20, 160, 320, 20, 'bad', 0.7);
      txt(g, 20, 200, 'more than three shop laptops', 'n-small');
    }, count: '7 B × 4 bytes = <b>28 GB</b>', key: [['w1', 'Blue: one byte'], ['bad', 'Red: far too big for the laptop']] },
    { draw: g => {
      txt(g, 4, 16, 'BITS INSIDE A FLOAT', 'floor-t');
      const W = 9;
      [['fp32', 1, 8, 23], ['fp16', 1, 5, 10], ['bf16', 1, 8, 7]].forEach(([l, s, e, m], i) => {
        const y = 40 + i * 50;
        txt(g, 4, y + 14, l, 'n-label');
        let x = 50;
        bar(g, x, y, s * W - 1, 20, 'w1'); x += s * W;
        bar(g, x, y, e * W * 0.3 + 0, 20, 'w2'); x += e * W * 0.3 + 1;
        bar(g, x, y, m * W * 0.3, 20, 'w3'); x += m * W * 0.3 + 4;
        txt(g, x, y + 14, s + ' + ' + e + ' + ' + m + ' = ' + (s + e + m), 'n-small');
      });
      txt(g, 4, 210, 'fp16 largest value about 65,504; bf16 keeps fp32 range', 'n-small');
    }, count: 'fp32 32 bits, fp16 and bf16 <b>16 bits</b>', key: [['w1', 'Blue: sign bit'], ['w2', 'Orange: exponent bits (range)'], ['w3', 'Purple: mantissa bits (precision)']] },
    { draw: g => { txt(g, 4, 16, 'YOUR CALL: 7 B IN FP16', 'floor-t'); precBars(g, true, false); },
      count: '7 B in fp16: <b>?</b>', key: [['w1', 'Blue: fp32'], ['wbase', 'Grey: not shown yet']] },
    { draw: g => { txt(g, 4, 16, 'WEIGHTS OF A 7 B MODEL', 'floor-t'); precBars(g, false, true); },
      count: '<b>14, 7, 3.5 GB</b> in fp16, int8, 4-bit', key: precKey.concat([['wbase', 'Grey dashed: the laptop budget, 6 GB', true]]) },
    { draw: g => {
      txt(g, 4, 16, 'WEIGHTS ARE A FLOOR', 'floor-t');
      bar(g, 20, 50, 180, 30, 'w4');
      txt(g, 24, 70, 'weights 3.5 GB', 'n-small');
      bar(g, 200, 50, 40, 30, 'w2', 0.6);
      bar(g, 240, 50, 60, 30, 'w5', 0.6);
      lines(g, 20, 110, ['+ activations for the current input', '+ KV cache: keys and values of earlier tokens,', '  growing with the conversation'], 'n-small');
    }, count: 'Weights only: add <b>working memory</b>', key: [['w4', 'Pink: 4-bit weights'], ['w2', 'Orange: activations'], ['w5', 'Brown: KV cache']] },
    { draw: g => {
      txt(g, 4, 16, 'SLM VS LLM', 'floor-t');
      box(g, 10, 30, 165, 180, '', 'w3', 0.12);
      lines(g, 18, 50, ['SLM', '', '0.1 to a few B', 'laptop, phone, one GPU', 'cheap, fast, private', 'less knowledge', 'weaker reasoning'], 'n-small');
      box(g, 185, 30, 165, 180, '', 'w1', 0.12);
      lines(g, 193, 50, ['LLM', '', 'tens to hundreds of B', 'data-centre GPUs, API', 'costly per answer', 'broad knowledge', 'stronger reasoning'], 'n-small');
    }, count: 'SLM: about <b>0.1 to a few B</b> weights', key: [['w3', 'Purple: small language model'], ['w1', 'Blue: large language model']] },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: A NARROW JOB', 'floor-t');
      lines(g, 20, 50, ['order status', 'sizes and blouse chart', 'return policy', 'in Meera\'s one-line style'], 'n-label');
      box(g, 200, 40, 70, 80, '70 B', 'w1', 0.2);
      box(g, 290, 80, 40, 40, '1 B', 'w3', 0.3);
      txt(g, 250, 160, '?', 'n-label', { style: 'font-size:24px' });
    }, count: 'Which to try first? <b>?</b>', key: [['w1', 'Blue: a large general model'], ['w3', 'Purple: a small model']] },
    { draw: g => {
      txt(g, 4, 16, 'SOME SMALL MODELS (WEIGHTS)', 'floor-t');
      const X = v => 110 + v / 4 * 230;
      [['DistilBERT', 0.066], ['TinyLlama', 1.1], ['Llama 3.2 1B', 1], ['Gemma 2 2B', 2], ['Llama 3.2 3B', 3], ['Phi-3-mini', 3.8]].forEach(([l, v], i) => {
        const y = 30 + i * 30;
        txt(g, 4, y + 14, l, 'n-small');
        bar(g, 110, y, X(v) - 110, 18, 'w3', 0.7);
        txt(g, Math.min(X(v) + 4, 320), y + 14, v < 0.1 ? '66 M' : v + ' B', 'n-small');
      });
    }, count: 'Small models: <b>66 M to about 4 B</b>', key: [['w3', 'Purple: number of weights (check each model card)']] }
  ];
  function renderSZ(i) { clear(szG); SZS[i].draw(szG); $('#size-key').innerHTML = keyHTML(SZS[i].key); $('#size-count').innerHTML = SZS[i].count; }
  Path.scrolly($('#size-scrolly'), i => renderSZ(i));

  /* ======================================================
     2. Quantization scene
     ====================================================== */
  const QS = $('#qs');
  const qsG = svg('g', {}, QS);
  const R4 = [0.5, -1.2, 0.031, 2.54];
  /* number line with original points and optional dequantized points */
  function nl(g, w, back, lo, hi, s, opts) {
    const o = opts || {};
    const X = v => 20 + (v - lo) / (hi - lo) * 320, Y = 120;
    line(g, 20, Y, 340, Y, 'wbase', 1.5);
    if (s && o.ticks) { for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) line(g, X(v), Y - 4, X(v), Y + 4, 'wbase', 1); }
    [lo, 0, hi].forEach(v => txt(g, X(v), Y + 30, String(+v.toFixed(2)), 'n-small', { 'text-anchor': 'middle' }));
    w.forEach((x, i) => {
      dot(g, X(x), Y - 20, 5, 'w1');
      if (o.labels) txt(g, X(x), Y - 30, String(x), 'n-small', { 'text-anchor': 'middle' });
      if (back) {
        const bad = o.zeroBad && Math.abs(back[i]) < 1e-9 && Math.abs(x) > 1e-9;
        if (Math.abs(back[i] - x) > 1e-6) line(g, X(x), Y - 20, X(back[i]), Y + 18, 'bad', 1.5);
        dot(g, X(back[i]), Y + 18, bad ? 6 : 5, bad ? 'bad' : 'w2');
      }
    });
  }
  const nlKey = [['w1', 'Blue dots: original weights'], ['w2', 'Orange dots: after quantize and dequantize'], ['bad', 'Red: rounding error (or a weight lost)']];
  const PR = [0.5, -1.2, 0.031, 2.54, -0.08, 0.9, 0.2, -0.6];
  const QSS = [
    { draw: g => { txt(g, 4, 16, 'FOUR WEIGHTS, FP32', 'floor-t'); nl(g, R4, null, -1.5, 3, 0, { labels: true }); txt(g, 20, 200, '32 bits each: 128 bits in all', 'n-small'); },
      count: 'Four weights, <b>32 bits each</b>', key: [['w1', 'Blue dots: original weights']] },
    { draw: g => { txt(g, 4, 16, 'ABSMAX SCALE', 'floor-t'); nl(g, R4, null, -1.5, 3, 0, { labels: true }); txt(g, 20, 200, 's = max |w| / 127 = 2.54 / 127 = 0.02', 'n-label'); },
      count: 's = 2.54 / 127 = <b>0.02</b>', key: [['w1', 'Blue dots: original weights']] },
    { draw: g => { txt(g, 4, 16, 'YOUR CALL: q FOR 2.54', 'floor-t'); nl(g, R4, null, -1.5, 3, 0, { labels: true }); txt(g, 20, 200, 'q = round(2.54 / 0.02) = ?', 'n-label'); },
      count: 'q = round(w / s) for 2.54: <b>?</b>', key: [['w1', 'Blue dots: original weights']] },
    { draw: g => {
      txt(g, 4, 16, 'ROUND', 'floor-t');
      [['w', 'w / s', 'q']].concat(R4.map(x => [String(x), (x / 0.02).toFixed(2), String(rnd(x / 0.02))])).forEach((r, i) => r.forEach((c, j) => txt(g, 30 + j * 110, 50 + i * 30, c, i ? 'n-label' : 'n-small')));
      txt(g, 30, 210, '8 bits each + one scale', 'n-small');
    }, count: 'q = <b>[25, −60, 2, 127]</b>', key: [['', 'Table: weight, weight divided by the scale, rounded integer']] },
    { draw: g => { txt(g, 4, 16, 'DEQUANTIZE: ŵ = q × s', 'floor-t'); const Q = quant(R4, 8, 'sym'); nl(g, R4, Q.back, -1.5, 3, 0); txt(g, 20, 200, 'ŵ = [0.50, −1.20, 0.04, 2.54]; largest error 0.009', 'n-small'); },
      count: 'Largest error <b>0.009</b>', key: nlKey },
    { draw: g => { txt(g, 4, 16, 'ONLY 4 BITS: LEVELS −7 TO 7', 'floor-t'); const Q = quant(R4, 4, 'sym'); nl(g, R4, Q.back, -2.54, 2.54, Q.s, { ticks: true }); txt(g, 20, 200, 's = 0.363; q = [1, −3, 0, 7]; errors up to 0.137', 'n-small'); },
      count: '4-bit: errors up to <b>0.137</b>', key: nlKey.concat([['wbase', 'Grey ticks: the 15 levels']]) },
    { draw: g => { txt(g, 4, 16, 'YOUR CALL: ONE OUTLIER, 20.0', 'floor-t'); nl(g, R4.concat([20]), null, -2, 21, 0); txt(g, 20, 200, 's = 20 / 127; what happens to 0.031?', 'n-small'); },
      count: 'Outlier 20.0: what happens to 0.031? <b>?</b>', key: [['w1', 'Blue dots: weights, now with an outlier']] },
    { draw: g => { txt(g, 4, 16, 'THE OUTLIER STRETCHES THE SCALE', 'floor-t'); const w = R4.concat([20]), Q = quant(w, 8, 'sym'); nl(g, w, Q.back, -2, 21, 0, { zeroBad: true }); txt(g, 20, 200, 's = 0.157: 0.031 → 0, lost', 'n-small'); txt(g, 20, 214, 'fix: a scale per block, or outliers in 16-bit', 'n-small'); },
      count: 'One outlier: s = <b>0.157</b>', key: nlKey.concat([['bad', 'Big red dot: a weight rounded to zero']]) },
    { draw: g => {
      txt(g, 4, 16, 'ASYMMETRIC, 3 BITS: 8 LEVELS', 'floor-t');
      const Q = quant(ROW, 3, 'asym'), lo = Math.min.apply(null, ROW), hi = Math.max.apply(null, ROW);
      nl(g, ROW, Q.back, lo, hi, 0);
      const X = v => 20 + (v - lo) / (hi - lo) * 320;
      for (let k = 0; k < 8; k++) { const v = (k - Q.z) * Q.s; if (v >= lo - 1e-9 && v <= hi + 1e-9) { line(g, X(v), 112, X(v), 128, 'w5', 2); txt(g, X(v), 108, String(k), 'n-small', { 'text-anchor': 'middle' }); } }
      txt(g, 20, 200, 's = (0.91 + 0.82) / 7 = 0.247; z = 3', 'n-small');
    }, count: 'Zero point: <b>z = round(−min / s)</b>', key: nlKey.concat([['w5', 'Brown: integer levels 0 to 7 (those inside the range)']]) },
    { draw: g => {
      txt(g, 4, 16, 'WHEN TO QUANTIZE', 'floor-t');
      box(g, 10, 40, 165, 150, '', 'w1', 0.12);
      lines(g, 18, 60, ['Post-training (PTQ)', '', 'trained model in', 'set scales, maybe on', 'a little sample data', 'GPTQ, NF4 at 4 bits', 'fast, no training'], 'n-small');
      box(g, 185, 40, 165, 150, '', 'w2', 0.12);
      lines(g, 193, 60, ['Quantization-aware (QAT)', '', 'simulate rounding', 'while training', 'model learns to cope', 'better at very low bits', 'needs training'], 'n-small');
    }, count: '<b>PTQ</b> after training, <b>QAT</b> during', key: [['w1', 'Blue: post-training quantization'], ['w2', 'Orange: quantization-aware training']] },
    { draw: g => {
      txt(g, 4, 16, 'MAGNITUDE PRUNING, 50%', 'floor-t');
      const P = prune(PR, 0.5);
      PR.forEach((x, i) => {
        const y = 30 + i * 24, cut = P[i] === 0;
        txt(g, 10, y + 14, String(x), 'n-small');
        bar(g, 80, y, Math.abs(x) / 2.6 * 200, 16, cut ? 'bad' : 'w3', cut ? 0.35 : 0.8);
        txt(g, 290, y + 14, cut ? '→ 0' : 'kept', 'n-small');
      });
    }, count: '50% pruned: <b>4 of 8</b> zeroed', key: [['w3', 'Purple: kept (largest |w|)'], ['bad', 'Red: pruned to zero']] },
    { draw: g => {
      txt(g, 4, 16, 'THE COMPRESSION FAMILY', 'floor-t');
      [['Quantization', 'fewer bits per weight', 'w1', 'L14'], ['Pruning', 'fewer weights', 'w3', 'L14'], ['Distillation', 'a small student', 'w2', 'L15'], ['Low-rank', 'thin matrices', 'w4', 'L13']].forEach(([a, b, c, l], i) => {
        box(g, 10 + (i % 2) * 175, 34 + Math.floor(i / 2) * 90, 165, 76, '', c, 0.2);
        txt(g, 20 + (i % 2) * 175, 58 + Math.floor(i / 2) * 90, a, 'n-label');
        txt(g, 20 + (i % 2) * 175, 76 + Math.floor(i / 2) * 90, b, 'n-small');
        txt(g, 20 + (i % 2) * 175, 94 + Math.floor(i / 2) * 90, 'see ' + l, 'n-small');
      });
    }, count: 'Four ways to <b>compress</b>', key: [['w1', 'Blue: quantization'], ['w3', 'Purple: pruning'], ['w2', 'Orange: distillation'], ['w4', 'Pink: low-rank']] }
  ];
  function renderQS(i) { clear(qsG); QSS[i].draw(qsG); $('#q-key').innerHTML = keyHTML(QSS[i].key); $('#q-count').innerHTML = QSS[i].count; }
  Path.scrolly($('#q-scrolly'), i => renderQS(i));

  /* ======================================================
     3. Memory calculator lab
     ====================================================== */
  let mmN = 7, mmP = 'fp32';
  function renderMM() {
    const gb = memGB(mmN, mmP), ok = DEVICES.map(d => fits(gb, d[1]));
    $('#mm-gb').textContent = gbStr(gb);
    const names = DEVICES.filter((d, i) => ok[i]).map(d => d[0]);
    $('#mm-fit').textContent = names.length ? names.join(', ') : 'none';
    const g = $('#mm-svg');
    clear(g);
    const top = Math.max(gb, 16) * 1.1, X = v => 100 + v / top * 250;
    DEVICES.forEach(([nm, mem], i) => {
      const y = 14 + i * 44;
      txt(g, 4, y + 14, nm, 'n-small');
      txt(g, 4, y + 27, mem + ' GB', 'n-small');
      bar(g, 100, y + 2, X(gb) - 100, 16, ok[i] ? 'ok' : 'bad');
      svg('rect', { x: 100, y, width: X(BUDGET * mem) - 100, height: 20, rx: 4, style: 'fill:none;stroke:var(--wbase);stroke-width:1.5;stroke-dasharray:5 4' }, g);
      txt(g, 100, y + 34, 'budget ' + (BUDGET * mem) + ' GB', 'n-small');
    });
    $('#mm-key').innerHTML = keyHTML([['ok', 'Green bar: weights fit the budget'], ['bad', 'Red bar: weights do not fit'], ['wbase', 'Grey dashed box: three quarters of the device memory', true]]);
    $('#mm-table').innerHTML = '<table class="rtable"><tr><th>Device</th><th>Budget</th><th>' + mmN + ' B in ' + PNAME[mmP] + '</th></tr>' + DEVICES.map((d, i) =>
      '<tr><td>' + d[0] + ' (' + d[1] + ' GB)</td><td>' + (BUDGET * d[1]) + ' GB</td><td class="' + (ok[i] ? 'good' : 'badc') + '">' + (ok[i] ? 'fits' : 'too big') + '</td></tr>').join('') + '</table>';
    const v = $('#mm-verdict');
    v.className = 'verdict ' + (ok[1] ? 'ok' : 'bad');
    v.textContent = mmN + ' × 10⁹ × ' + BYTES[mmP] + ' bytes = ' + gbStr(gb) + '. ' + (ok[1] ? 'Fits the shop laptop budget of 6 GB.' : 'Too big for the shop laptop budget of 6 GB.');
  }
  seg($('#mm-n'), v => { mmN = +v; renderMM(); })('7');
  seg($('#mm-p'), v => { mmP = v; renderMM(); })('fp32');

  /* ======================================================
     4. Quantizer lab
     ====================================================== */
  let qlMode = 'asym';
  function renderQL() {
    const b = +$('#ql-b').value, out = $('#ql-out').checked;
    const w = out ? ROW.slice(0, 7).concat([OUTLIER]) : ROW.slice();
    const Q = quant(w, b, qlMode);
    $('#ql-bv').textContent = b;
    $('#ql-lv').textContent = Q.levels;
    $('#ql-s').textContent = Q.s.toFixed(4);
    $('#ql-max').textContent = Q.max.toFixed(3);
    $('#ql-mean').textContent = Q.mean.toFixed(3);
    const g = $('#ql-svg');
    clear(g);
    const all = w.concat(Q.back), am = Math.max.apply(null, all.map(Math.abs));
    const lo = qlMode === 'sym' ? -am : Math.min.apply(null, all);
    const hi = qlMode === 'sym' ? am : Math.max.apply(null, all);
    const X = v => 20 + (v - lo) / (hi - lo) * 320, Y = 78;
    line(g, 20, Y, 340, Y, 'wbase', 1.5);
    if (Q.levels <= 64) for (let k = Q.lo; k <= Q.hi; k++) { const v = (k - Q.z) * Q.s; line(g, X(v), Y - 5, X(v), Y + 5, 'w5', 1.5); }
    const worst = Q.err.indexOf(Q.max);
    w.forEach((x, i) => {
      if (Math.abs(Q.back[i] - x) > 1e-9) line(g, X(x), Y - 22, X(Q.back[i]), Y + 22, 'bad', i === worst ? 2.5 : 1.2);
      dot(g, X(x), Y - 22, 4.5, 'w1');
      dot(g, X(Q.back[i]), Y + 22, 4.5, 'w2');
    });
    [lo, hi].forEach(v => txt(g, X(v), Y + 48, v.toFixed(2), 'n-small', { 'text-anchor': 'middle' }));
    txt(g, 20, 144, Q.levels + ' levels, step s = ' + Q.s.toFixed(4), 'n-small');
    $('#ql-key').innerHTML = keyHTML([['w1', 'Blue: original weights'], ['w2', 'Orange: after rounding to a level'], ['w5', 'Brown ticks: the allowed levels'], ['bad', 'Red: rounding error (thick: the largest)']]);
    $('#ql-table').innerHTML = '<table class="rtable"><tr><th>w</th><th>q</th><th>ŵ</th><th>error</th></tr>' + w.map((x, i) =>
      '<tr><td>' + x + '</td><td>' + Q.q[i] + '</td><td>' + Q.back[i].toFixed(3) + '</td><td' + (i === worst ? ' class="badc"' : '') + '>' + Q.err[i].toFixed(3) + '</td></tr>').join('') + '</table>';
    const fz = qlMode === 'asym' ? 's = (max − min) / (2^' + b + ' − 1) = ' + Q.s.toFixed(4) + ', zero point z = ' + Q.z + '.' : 's = max |w| / ' + Q.hi + ' = ' + Q.s.toFixed(4) + ', no zero point.';
    $('#ql-insight').innerHTML = fz + ' Largest error <b>' + Q.max.toFixed(3) + '</b> (at most s / 2 = ' + (Q.s / 2).toFixed(4) + '). Storage: 8 weights × ' + b + ' bits = ' + (8 * b) + ' bits, plus the scale, instead of 256 bits in fp32.' + (out ? ' The outlier 4.0 stretches the range, so the other seven weights share only a few levels.' : '');
  }
  seg($('#ql-mode'), v => { qlMode = v; renderQL(); })('asym');
  $('#ql-b').addEventListener('input', renderQL);
  $('#ql-out').addEventListener('change', renderQL);
})();
