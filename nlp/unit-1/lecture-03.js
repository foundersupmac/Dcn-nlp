/* NLP Lecture 3: RNN scene, memory fade lab, gates and attention scene, gate lab */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  /* numbers as students read them: 117.4, 2.59, 0.605, 0.00515, 8.88 × 10⁻¹⁶ */
  function num(v) {
    if (!isFinite(v)) return 'huge';
    const a = Math.abs(v);
    if (a === 0) return '0';
    if (a >= 1e6) { const e = Math.floor(Math.log10(a)); return (v / Math.pow(10, e)).toFixed(2) + ' × 10' + String(e).split('').map(c => SUP[c]).join(''); }
    if (a >= 100) return v.toFixed(1);
    if (a >= 1) return v.toFixed(2);
    if (a >= 0.01) return v.toFixed(3);
    if (a >= 0.0001) return v.toPrecision(3);
    const e = Math.floor(Math.log10(a));
    return (v / Math.pow(10, e)).toFixed(2) + ' × 10' + String(e).split('').map(c => SUP[c]).join('');
  }
  const f3 = v => (Math.abs(v) < 0.0005 ? 0 : v).toFixed(3);
  const tanh = Math.tanh;
  const sigma = x => 1 / (1 + Math.exp(-x));
  /* steps until below 1%: the smallest whole n with k^n < 0.01; Infinity if it never happens */
  const belowOnePct = k => {
    if (k >= 1) return Infinity;
    if (k <= 0) return 1;
    let n = Math.floor(Math.log(0.01) / Math.log(k));
    while (Math.pow(k, n) >= 0.01) n++;
    while (n > 1 && Math.pow(k, n - 1) < 0.01) n--;
    return n;
  };
  /* one-number RNN: h_t = tanh(W x_t + U h_{t-1}) */
  const rnnRun = (xs, W, U) => { let h = 0; return xs.map(x => (h = tanh(W * x + U * h))); };
  const lstmStep = (c, f, i, g, o) => { const cn = f * c + i * g; return { c: cn, h: o * tanh(cn), kept: f * c, added: i * g }; };
  const gruStep = (h, z, n) => ({ h: z * h + (1 - z) * n, kept: z * h, added: (1 - z) * n });
  const softmax = s => { const m = Math.max(...s); const e = s.map(x => Math.exp(x - m)); const t = e.reduce((a, b) => a + b, 0); return e.map(x => x / t); };
  window.L3 = { num, belowOnePct, rnnRun, lstmStep, gruStep, softmax, sigma };

  /* arrow heads, one per colour, made once per svg */
  function arrowDefs(root, id) {
    const defs = svg('defs', {}, root);
    ['w1', 'w2', 'w3', 'w4', 'ok', 'bad', 'wbase'].forEach(c => {
      const m = svg('marker', { id: id + '-' + c, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
      svg('path', { d: 'M0 0 L10 5 L0 10 z', style: 'fill:var(--' + c + ')' }, m);
    });
  }
  const arrow = (g, id, x1, y1, x2, y2, c, dash, w) => svg('line', { x1, y1, x2, y2, style: 'stroke:var(--' + c + ');stroke-width:' + (w || 2) + (dash ? ';stroke-dasharray:5 4' : ''), 'marker-end': 'url(#' + id + '-' + c + ')' }, g);
  const apath = (g, id, d, c, dash) => svg('path', { d, style: 'fill:none;stroke:var(--' + c + ');stroke-width:2' + (dash ? ';stroke-dasharray:5 4' : ''), 'marker-end': 'url(#' + id + '-' + c + ')' }, g);
  const box = (g, x, y, w, h, label, st, cls) => {
    svg('rect', { class: 'cell' + (cls ? ' ' + cls : ''), x, y, width: w, height: h, rx: 7, style: st || '' }, g);
    if (label !== undefined && label !== null) txt(g, x + w / 2, y + h / 2 + 4, label, 'n-small', { 'text-anchor': 'middle' });
  };
  const soft = c => 'fill:var(--' + c + '-soft);stroke:var(--' + c + ')';

  /* ======================================================
     1. RNN scene: loop, unroll, fade, BPTT, vanishing, exploding, sequential
     ====================================================== */
  const RN = $('#rn');
  arrowDefs(RN, 'rn');
  const rg = svg('g', {}, RN);
  const W4 = ['Wrong', 'saree', 'delivered', 'today'];
  const H6 = rnnRun([1, 0, 0, 0, 0, 0], 1, 0.5);
  /* unrolled chain of RNN boxes; vals = text inside each box */
  function chain(vals, opt) {
    opt = opt || {};
    const n = vals.length, bw = 62, gap = (340 - n * bw) / (n - 1);
    const X = i => 10 + i * (bw + gap);
    vals.forEach((v, i) => {
      box(rg, X(i), 96, bw, 44, v, i === 0 && opt.first ? soft('story') : '');
      if (opt.words) { txt(rg, X(i) + bw / 2, 214, opt.words[i], 'n-small', { 'text-anchor': 'middle' }); arrow(rg, 'rn', X(i) + bw / 2, 200, X(i) + bw / 2, 143, 'w1'); }
      if (i < n - 1) {
        arrow(rg, 'rn', X(i) + bw, 112, X(i + 1) - 2, 112, 'w2');
        txt(rg, X(i) + bw + gap / 2, 106, 'h' + '₁₂₃₄₅₆'[i], 'n-small', { 'text-anchor': 'middle' });
      }
      if (opt.back && i < n - 1) {
        arrow(rg, 'rn', X(i + 1) + 4, 128, X(i) + bw + 2, 128, 'w4', true);
        txt(rg, X(i) + bw + gap / 2, 150, opt.back, 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--w4)' });
      }
    });
    return X;
  }
  function linePlot(g, f, t0, t1, x0, y0, w, h, ymax, c) {
    svg('line', { class: 'axis', x1: x0, y1: y0, x2: x0 + w, y2: y0 }, g);
    svg('line', { class: 'axis', x1: x0, y1: y0, x2: x0, y2: y0 - h }, g);
    let d = '';
    for (let t = t0; t <= t1; t++) d += (t === t0 ? 'M' : 'L') + (x0 + (t - t0) / (t1 - t0) * w).toFixed(1) + ' ' + (y0 - Math.min(f(t), ymax) / ymax * h).toFixed(1) + ' ';
    svg('path', { d, style: 'fill:none;stroke:var(--' + c + ');stroke-width:2.2' }, g);
    return (t, v) => [x0 + (t - t0) / (t1 - t0) * w, y0 - Math.min(v, ymax) / ymax * h];
  }
  const RNS = [
    { draw() {
        box(rg, 130, 95, 100, 50, 'RNN cell');
        arrow(rg, 'rn', 180, 205, 180, 148, 'w1'); txt(rg, 188, 200, 'xₜ (this word)', 'n-small');
        arrow(rg, 'rn', 180, 93, 180, 40, 'w3'); txt(rg, 188, 44, 'yₜ (output)', 'n-small');
        apath(rg, 'rn', 'M232 108 H290 V170 H212 V148', 'w2');
        txt(rg, 296, 140, 'hₜ₋₁', 'n-label');
        txt(rg, 10, 238, 'The same weights U and W at every step', 'n-small');
      }, count: 'An RNN: a box with a <b>loop</b>', key: [['w1', 'Blue: the word going in'], ['w2', 'Orange: the hidden state fed back in'], ['w3', 'Purple: the output']] },
    { draw() {
        chain(['step 1', 'step 2', 'step 3', 'step 4'], { words: W4 });
        arrow(rg, 'rn', 319, 94, 319, 48, 'w3');
        box(rg, 240, 14, 108, 30, 'complaint?', soft('def'));
        txt(rg, 10, 30, 'h₄ is the summary', 'n-label');
      }, count: 'Unrolled: one copy per word, <b>4 steps</b>', key: [['w1', 'Blue: each word going in'], ['w2', 'Orange: hidden state passed along'], ['w3', 'Purple: the classifier reads h₄']] },
    { draw() {
        txt(rg, 10, 24, 'hₜ = tanh(U hₜ₋₁ + W xₜ),  W = 1, U = 0.5', 'n-label');
        const x0 = 190, y0 = 140, s = 45;
        svg('line', { class: 'axis', x1: x0 - 3.3 * s / 1.1, y1: y0, x2: x0 + 3.3 * s / 1.1, y2: y0 }, rg);
        svg('line', { class: 'axis', x1: x0, y1: y0 - 80, x2: x0, y2: y0 + 80 }, rg);
        let d = ''; for (let k = -30; k <= 30; k++) { const x = k / 10; d += (k === -30 ? 'M' : 'L') + (x0 + x * s).toFixed(1) + ' ' + (y0 - tanh(x) * 70).toFixed(1) + ' '; }
        svg('path', { d, style: 'fill:none;stroke:var(--w1);stroke-width:2.2' }, rg);
        svg('circle', { cx: x0 + s, cy: y0 - tanh(1) * 70, r: 5, style: 'fill:var(--w2)' }, rg);
        txt(rg, x0 + s + 10, y0 - tanh(1) * 70 + 22, 'tanh(1) = ' + f3(H6[0]), 'n-label');
        txt(rg, x0 + 4, y0 - 72, '1', 'n-small'); txt(rg, x0 + 4, y0 + 80, '−1', 'n-small');
        txt(rg, 10, 236, 'h₁ = tanh(1 × 1 + 0.5 × 0) ≈ 0.762', 'n-label');
      }, count: 'h₁ = tanh(1) ≈ <b>' + f3(H6[0]) + '</b>', key: [['w1', 'Blue curve: tanh squashes any number into −1 to 1'], ['w2', 'Orange dot: h₁ after reading "Wrong"']] },
    { draw() {
        chain([f3(H6[0]), '?', '?', '?'], { words: ['Wrong (x=1)', 'x = 0', 'x = 0', 'x = 0'], first: true });
        txt(rg, 10, 30, 'each step: h = tanh(0.5 × h)', 'n-label');
      }, count: 'h₄ = <b>?</b>', key: [['story', 'Orange box: the step that read "Wrong"'], ['w2', 'Orange arrows: memory passed along']] },
    { draw() {
        txt(rg, 10, 24, 'How much of "Wrong" the memory holds', 'n-label');
        H6.forEach((h, i) => {
          const x = 24 + i * 54, hh = h / H6[0] * 150;
          svg('rect', { x, y: 200 - hh, width: 36, height: hh, rx: 3, style: 'fill:var(--w2)' }, rg);
          txt(rg, x + 18, 196 - hh, f3(h), 'n-small', { 'text-anchor': 'middle' });
          txt(rg, x + 18, 218, 'h' + '₁₂₃₄₅₆'[i], 'n-label', { 'text-anchor': 'middle' });
        });
        txt(rg, 10, 240, 'each step keeps about half', 'n-small');
      }, count: 'Memory fade: ' + f3(H6[0]) + ' → ' + f3(H6[3]) + ' → <b>' + f3(H6[5]) + '</b>', key: [['w2', 'Orange bar: what is left of "Wrong" after each word']] },
    { draw() {
        chain(['h₁', 'h₂', 'h₃', 'h₄'], { back: '× ≤ 0.5' });
        box(rg, 250, 30, 98, 30, 'loss', soft('def'));
        arrow(rg, 'rn', 300, 62, 300, 93, 'w4', true);
        txt(rg, 10, 210, 'Backpropagation through time: the error', 'n-label');
        txt(rg, 10, 230, 'is multiplied by ∂hₜ / ∂hₜ₋₁ at every step back', 'n-small');
      }, count: 'BPTT: the error goes back, <b>multiplied</b> at each step', key: [['w2', 'Orange: forward pass, the memory'], ['w4', 'Pink dashed: backward pass, the error signal', true]] },
    { draw() {
        svg('line', { class: 'axis', x1: 30, y1: 150, x2: 330, y2: 150 }, rg);
        svg('circle', { cx: 330, cy: 150, r: 6, style: 'fill:var(--w4)' }, rg); txt(rg, 330, 175, 'last word: 1', 'n-small', { 'text-anchor': 'end' });
        svg('circle', { cx: 30, cy: 150, r: 6, style: 'fill:var(--story)' }, rg); txt(rg, 30, 175, 'Wrong: ?', 'n-label');
        arrow(rg, 'rn', 320, 130, 40, 130, 'w4', true);
        txt(rg, 180, 120, '50 steps back, × 0.9 each', 'n-label', { 'text-anchor': 'middle' });
      }, count: '0.9⁵⁰ = <b>?</b>', key: [['w4', 'Pink dashed: the gradient travelling back', true], ['story', 'Orange dot: the first word']] },
    { draw() {
        const P = linePlot(rg, t => Math.pow(0.9, t), 0, 50, 40, 200, 300, 160, 1, 'w1');
        [10, 20].forEach(t => { const [x, y] = P(t, Math.pow(0.9, t)); svg('circle', { cx: x, cy: y, r: 4, style: 'fill:var(--w1)' }, rg); txt(rg, x + 6, y - 6, t + ' steps: ' + f3(Math.pow(0.9, t)), 'n-small'); });
        const [x5, y5] = P(50, Math.pow(0.9, 50));
        svg('circle', { cx: x5, cy: y5, r: 6, style: 'fill:var(--bad)' }, rg);
        txt(rg, x5, y5 - 12, num(Math.pow(0.9, 50)), 'n-label', { 'text-anchor': 'end', style: 'fill:var(--bad)' });
        txt(rg, 40, 220, 'steps back →', 'n-small'); txt(rg, 30, 44, '1', 'n-small', { 'text-anchor': 'end' });
      }, count: '0.9⁵⁰ ≈ <b class="bad-t">0.00515</b>: the gradient vanishes', key: [['w1', 'Blue curve: gradient left, 0.9ᵗ'], ['bad', 'Red dot: almost nothing reaches "Wrong"']] },
    { draw() {
        [0, 10, 20, 30, 40, 50].forEach((t, i) => {
          const v = Math.pow(1.1, t), hh = Math.max(2, v / 117.4 * 150), x = 12 + i * 32;
          svg('rect', { x, y: 200 - hh, width: 24, height: hh, rx: 3, style: 'fill:var(--' + (t === 50 ? 'bad' : 'w1') + ')' }, rg);
          txt(rg, x + 12, 196 - hh, num(v), 'n-tiny', { 'text-anchor': 'middle' });
          txt(rg, x + 12, 214, String(t), 'n-small', { 'text-anchor': 'middle' });
        });
        txt(rg, 12, 232, '1.1ᵗ after t steps', 'n-small');
        const ox = 252, oy = 210, s = 2.5;
        arrow(rg, 'rn', ox, oy, ox + 30 * s, oy - 40 * s, 'bad');
        txt(rg, ox + 30 * s - 4, oy - 40 * s - 6, 'g = [30, 40]', 'n-small', { 'text-anchor': 'middle' });
        arrow(rg, 'rn', ox, oy, ox + 3 * s * 4, oy - 4 * s * 4, 'ok', false, 3);
        txt(rg, ox + 4, oy - 44, 'clipped', 'n-small', { 'text-anchor': 'end', style: 'fill:var(--ok)' });
        txt(rg, ox + 4, oy - 32, '[3, 4]', 'n-small', { 'text-anchor': 'end', style: 'fill:var(--ok)' });
      }, count: '1.1⁵⁰ ≈ <b class="bad-t">117.4</b>: it explodes; clip it', key: [['w1', 'Blue bars: gradient size 1.1ᵗ'], ['bad', 'Red: the exploded gradient'], ['ok', 'Green: clipped to length 5, same direction (drawn 4 times longer)']] },
    { draw() {
        ['t = 1', 't = 2', 't = 3', 't = 4'].forEach((s, i) => {
          box(rg, 10 + i * 86, 40, 64, 40, s);
          if (i < 3) arrow(rg, 'rn', 74 + i * 86, 60, 94 + i * 86, 60, 'w2');
        });
        txt(rg, 10, 110, 'h₂ waits for h₁, h₃ waits for h₂ ...', 'n-label');
        txt(rg, 10, 140, 'GPU cores at one moment:', 'n-small');
        for (let k = 0; k < 40; k++) svg('rect', { class: 'cell' + (k === 0 ? ' on' : ''), x: 10 + (k % 20) * 17, y: 150 + Math.floor(k / 20) * 17, width: 15, height: 15, rx: 2 }, rg);
        txt(rg, 10, 210, 'one busy, the rest wait', 'n-small');
        txt(rg, 10, 236, '75 words: 75 steps in a row', 'n-label');
      }, count: 'Sequential: <b>75 words, 75 steps in a row</b>', key: [['w2', 'Orange: each step needs the one before'], ['signal', 'Blue cell: the only core with work'], ['wbase', 'Grey cells: cores left idle']] }
  ];
  function renderRn(i) { clear(rg); RNS[i].draw(); $('#rn-count').innerHTML = RNS[i].count; $('#rn-key').innerHTML = keyHTML(RNS[i].key); }
  renderRn(0);
  Path.scrolly($('#rn-scrolly'), i => renderRn(i));

  /* ======================================================
     2. Memory fade lab
     ====================================================== */
  const MSG = ("Wrong saree delivered to my home today. I had ordered the red Banarasi silk saree for my sister's wedding on Sunday and paid the full amount by UPI last Monday. " +
    'The courier came late in the evening, the blouse piece was missing, and the colour is green, not red. I am taking the train to Surat on Friday, so please send the right saree before Thursday or call me back today. I am very upset.').split(' ');
  const FD = $('#fd-svg');
  arrowDefs(FD, 'fd');
  const fg = svg('g', {}, FD);
  let fmode = 'rnn';
  /* log-scale plot: 10^-4 at the bottom, 10^3 at the top */
  const LY = v => { const l = Math.log10(Math.max(1e-4, Math.min(1e3, v))); return 150 - (l + 4) / 7 * 135; };
  function renderFade() {
    const t = +$('#fd-t').value, k = +$('#fd-k').value, f = +$('#fd-f').value;
    $('#fd-tv').textContent = t; $('#fd-kv').textContent = k.toFixed(2); $('#fd-fv').textContent = f.toFixed(2);
    const factor = fmode === 'rnn' ? k : (fmode === 'lstm' ? f : 1);
    const left = fmode === 'attn' ? 1 : Math.pow(factor, t);
    const state = fmode === 'attn' ? 'direct' : (left < 0.01 ? 'vanish' : (left > 10 ? 'explode' : 'ok'));
    clear(fg);
    const X = s => 30 + s / Math.max(1, t) * 295;
    svg('line', { class: 'axis', x1: 30, y1: 150, x2: 325, y2: 150 }, fg);
    svg('line', { class: 'axis', x1: 30, y1: 150, x2: 30, y2: 15 }, fg);
    [[1, '1'], [0.01, '1%']].forEach(([v, s]) => { svg('line', { x1: 30, y1: LY(v), x2: 325, y2: LY(v), style: 'stroke:var(--wbase);stroke-width:1;stroke-dasharray:4 3' }, fg); txt(fg, 26, LY(v) + 3, s, 'n-tiny', { 'text-anchor': 'end' }); });
    const c = fmode === 'rnn' ? 'w1' : (fmode === 'lstm' ? 'w3' : 'w2');
    let d = '';
    for (let s = 0; s <= t; s++) d += (s ? 'L' : 'M') + X(s).toFixed(1) + ' ' + LY(fmode === 'attn' ? 1 : Math.pow(factor, s)).toFixed(1) + ' ';
    if (t === 0) d += 'L' + X(0) + ' ' + LY(1);
    svg('path', { d, style: 'fill:none;stroke:var(--' + c + ');stroke-width:2.2' }, fg);
    svg('circle', { cx: X(t), cy: LY(left), r: 6, style: 'fill:var(--' + (state === 'vanish' || state === 'explode' ? 'bad' : 'ok') + ')' }, fg);
    txt(fg, 30, 165, 'steps travelled back from the last word →  (log scale)', 'n-tiny');
    $('#fd-key').innerHTML = keyHTML([
      [c, fmode === 'rnn' ? 'Blue: RNN signal, factorᵗ' : (fmode === 'lstm' ? 'Purple: LSTM cell path, forget gateᵗ' : 'Orange: attention, a direct line, no fading')],
      ['wbase', 'Grey dashed: the 1 and 1% lines', true],
      [state === 'vanish' || state === 'explode' ? 'bad' : 'ok', state === 'vanish' ? 'Red dot: the signal of "Wrong" has vanished' : (state === 'explode' ? 'Red dot: the signal has exploded' : 'Green dot: "Wrong" still reaches the end')]
    ]);
    /* the message strip: each word shown as strongly as its signal at the end */
    const words = [];
    for (let j = 0; j <= t; j++) {
      const s = fmode === 'attn' ? 1 : Math.pow(factor, t - j);
      const op = Math.max(0.12, Math.min(1, s));
      const cls = j === 0 ? 'first ' + (state === 'vanish' || state === 'explode' ? 'bad' : 'ok') : (j === t ? 'last' : '');
      words.push('<span class="' + cls + '" style="opacity:' + op.toFixed(2) + '">' + MSG[j % MSG.length] + '</span>');
    }
    $('#fd-strip').innerHTML = words.join(' ');
    $('#fd-left').textContent = fmode === 'attn' ? '1 (direct)' : num(left);
    const n1 = belowOnePct(factor);
    $('#fd-one').textContent = fmode === 'attn' ? 'never' : (n1 === Infinity ? (factor > 1 ? 'never, it grows' : 'never') : String(n1));
    $('#fd-path').textContent = fmode === 'attn' ? '1 step' : t + (t === 1 ? ' step' : ' steps');
    const V = $('#fd-verdict');
    V.dataset.state = state;
    V.className = 'verdict ' + (state === 'vanish' || state === 'explode' ? 'bad' : 'ok');
    V.textContent = state === 'vanish' ? 'Vanished: only ' + num(left) + ' of the signal of "Wrong" reaches the end. The model cannot learn that "Wrong" decides the label.'
      : state === 'explode' ? 'Exploded: the signal is ' + num(left) + ' times too large. One update throws the weights away. Clip the gradient.'
      : state === 'direct' ? 'Attention: every word, "Wrong" included, has a direct line of 1 step to the last word. Nothing fades with distance.'
      : 'Survives: ' + num(left) + ' of the signal of "Wrong" reaches the end, enough to learn from.';
  }
  ['#fd-t', '#fd-k', '#fd-f'].forEach(s => $(s).addEventListener('input', renderFade));
  seg($('#fd-mode'), v => { fmode = v; renderFade(); })('rnn');

  /* ======================================================
     3. Gates, bottleneck and attention scene
     ====================================================== */
  const GT = $('#gt');
  arrowDefs(GT, 'gt');
  const gg = svg('g', {}, GT);
  const L1 = lstmStep(2, 0.9, 0.2, 0.5, 0.8);
  /* LSTM cell drawing; hi = gates to highlight, notes = text near the belt */
  function lstm(hi, note) {
    hi = hi || [];
    svg('rect', { class: 'cell', x: 40, y: 50, width: 280, height: 160, rx: 12 }, gg);
    arrow(gg, 'gt', 8, 72, 352, 72, 'w3', false, 3);
    txt(gg, 8, 64, 'cₜ₋₁', 'n-label'); txt(gg, 352, 64, 'cₜ', 'n-label', { 'text-anchor': 'end' });
    const node = (x, s, on) => { svg('circle', { cx: x, cy: 72, r: 11, style: on ? soft('signal') : 'fill:var(--panel);stroke:var(--rule-hard)' }, gg); txt(gg, x, 76, s, 'n-label', { 'text-anchor': 'middle' }); };
    const gate = (x, s, k) => {
      const on = hi.includes(k);
      svg('rect', { class: 'cell' + (on ? ' on' : ''), x: x - 20, y: 150, width: 40, height: 28, rx: 6 }, gg);
      txt(gg, x, 168, s, 'n-small', { 'text-anchor': 'middle' });
      return on;
    };
    const fo = gate(90, 'σ f', 'f'), io = gate(150, 'σ i', 'i'), go = gate(200, 'tanh g', 'g'), oo = gate(270, 'σ o', 'o');
    svg('line', { x1: 90, y1: 148, x2: 90, y2: 84, style: 'stroke:var(--' + (fo ? 'w1' : 'wbase') + ');stroke-width:1.6' }, gg);
    svg('line', { x1: 150, y1: 148, x2: 150, y2: 118, style: 'stroke:var(--' + (io ? 'w1' : 'wbase') + ');stroke-width:1.6' }, gg);
    svg('line', { x1: 200, y1: 148, x2: 200, y2: 118, style: 'stroke:var(--' + (go ? 'w1' : 'wbase') + ');stroke-width:1.6' }, gg);
    svg('circle', { cx: 175, cy: 110, r: 9, style: 'fill:var(--panel);stroke:var(--rule-hard)' }, gg); txt(gg, 175, 114, '×', 'n-small', { 'text-anchor': 'middle' });
    svg('line', { x1: 150, y1: 118, x2: 166, y2: 112, style: 'stroke:var(--wbase);stroke-width:1.6' }, gg);
    svg('line', { x1: 200, y1: 118, x2: 184, y2: 112, style: 'stroke:var(--wbase);stroke-width:1.6' }, gg);
    svg('line', { x1: 175, y1: 101, x2: 175, y2: 84, style: 'stroke:var(--' + (io ? 'w1' : 'wbase') + ');stroke-width:1.6' }, gg);
    node(90, '×', fo); node(175, '+', io || go);
    /* output: tanh(c) times o */
    svg('line', { x1: 290, y1: 72, x2: 290, y2: 100, style: 'stroke:var(--wbase);stroke-width:1.6' }, gg);
    box(gg, 266, 100, 48, 20, 'tanh', oo ? 'fill:var(--signal-soft);stroke:var(--signal)' : '');
    svg('line', { x1: 270, y1: 148, x2: 280, y2: 130, style: 'stroke:var(--' + (oo ? 'w1' : 'wbase') + ');stroke-width:1.6' }, gg);
    svg('circle', { cx: 290, cy: 132, r: 9, style: oo ? soft('signal') : 'fill:var(--panel);stroke:var(--rule-hard)' }, gg); txt(gg, 290, 136, '×', 'n-small', { 'text-anchor': 'middle' });
    apath(gg, 'gt', 'M299 132 H352', 'w2'); txt(gg, 352, 126, 'hₜ', 'n-label', { 'text-anchor': 'end' });
    /* inputs */
    apath(gg, 'gt', 'M8 228 H60 V196', 'w2'); txt(gg, 8, 222, 'hₜ₋₁', 'n-small');
    arrow(gg, 'gt', 150, 246, 150, 214, 'w1'); txt(gg, 158, 244, 'xₜ', 'n-small');
    svg('line', { x1: 60, y1: 196, x2: 270, y2: 196, style: 'stroke:var(--wbase);stroke-width:1.2' }, gg);
    [90, 150, 200, 270].forEach(x => svg('line', { x1: x, y1: 196, x2: x, y2: 180, style: 'stroke:var(--wbase);stroke-width:1.2' }, gg));
    if (note) txt(gg, 180, 40, note, 'n-label', { 'text-anchor': 'middle' });
  }
  const LSTMKEY = [['w3', 'Purple: cell state, the memory belt'], ['w2', 'Orange: hidden state'], ['w1', 'Blue: the input word and the active gate']];
  function twoCurves() {
    const P = linePlot(gg, t => Math.pow(0.99, t), 0, 50, 40, 200, 290, 160, 1, 'ok');
    let d = ''; for (let t = 0; t <= 50; t++) { const [x, y] = P(t, Math.pow(0.9, t)); d += (t ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1) + ' '; }
    svg('path', { d, style: 'fill:none;stroke:var(--bad);stroke-width:2.2' }, gg);
    const [xa, ya] = P(50, Math.pow(0.99, 50)), [xb, yb] = P(50, Math.pow(0.9, 50));
    svg('circle', { cx: xa, cy: ya, r: 5, style: 'fill:var(--ok)' }, gg); txt(gg, xa - 6, ya - 24, 'LSTM 0.99⁵⁰ ≈ ' + f3(Math.pow(0.99, 50)), 'n-small', { 'text-anchor': 'end' });
    svg('circle', { cx: xb, cy: yb, r: 5, style: 'fill:var(--bad)' }, gg); txt(gg, xb - 6, yb - 10, 'RNN 0.9⁵⁰ ≈ 0.005', 'n-small', { 'text-anchor': 'end' });
    txt(gg, 40, 220, 'steps back →', 'n-small');
  }
  const ENC = ['saadi', 'phaati', 'gayi'], DEC = ['your', 'saree', 'is', 'torn'];
  const AW = softmax([1, 2, 0]);
  function encDec(withC) {
    ENC.forEach((w, i) => { box(gg, 14 + i * 66, 40, 56, 34, 'h' + '₁₂₃'[i]); txt(gg, 42 + i * 66, 96, w, 'n-small', { 'text-anchor': 'middle' }); if (i < 2) arrow(gg, 'gt', 70 + i * 66, 57, 78 + i * 66, 57, 'w2'); });
    if (withC) {
      arrow(gg, 'gt', 202, 57, 246, 57, 'w2');
      box(gg, 250, 38, 96, 38, 'context c', soft('def'));
      apath(gg, 'gt', 'M298 78 V120 H44 V146', 'w3');
    }
    DEC.forEach((w, i) => { box(gg, 14 + i * 84, 150, 64, 34, 'd' + '₁₂₃₄'[i]); txt(gg, 46 + i * 84, 206, w, 'n-small', { 'text-anchor': 'middle' }); if (i < 3) arrow(gg, 'gt', 78 + i * 84, 167, 96 + i * 84, 167, 'w2'); });
  }
  const GTS = [
    { draw() { lstm([], 'a memory belt with only × and +'); }, count: 'LSTM: a <b>cell state</b> runs along the top', key: LSTMKEY },
    { draw() { lstm(['f'], 'forget: 0.9 × 2 = 1.8'); }, count: 'Forget gate fₜ = 0.9 keeps <b>1.8</b> of 2', key: LSTMKEY.concat([['signal', 'Blue box: the forget gate']]) },
    { draw() { lstm(['i', 'g'], 'input: 1.8 + 0.2 × 0.5 = 1.9'); }, count: 'Input gate writes: cₜ = <b>' + L1.c.toFixed(1) + '</b>', key: LSTMKEY.concat([['signal', 'Blue boxes: input gate and candidate']]) },
    { draw() { lstm(['o'], 'output: 0.8 × tanh(1.9) = 0.765'); }, count: 'Output gate: hₜ = <b>' + f3(L1.h) + '</b>', key: LSTMKEY.concat([['signal', 'Blue boxes: output gate and tanh']]) },
    { draw() {
        txt(gg, 10, 26, 'Signal left after 50 steps on the belt', 'n-label');
        ['0.50', '0.90', '0.99'].forEach((v, i) => { const y = 60 + i * 56; txt(gg, 70, y + 18, 'f = ' + v, 'n-label', { 'text-anchor': 'end' }); svg('rect', { class: 'cell', x: 80, y, width: 250, height: 28, rx: 4 }, gg); txt(gg, 205, y + 19, '?', 'n-label', { 'text-anchor': 'middle' }); });
      }, count: 'Which forget gate keeps the most? <b>?</b>', key: [['wbase', 'Grey bars: unknown, guess first']] },
    { draw() { twoCurves(); }, count: 'Belt <b class="ok-t">0.605</b> against RNN <b class="bad-t">0.005</b>', key: [['ok', 'Green: LSTM belt, 0.99ᵗ, the signal survives'], ['bad', 'Red: plain RNN, 0.9ᵗ, the signal vanishes']] },
    { draw() {
        svg('rect', { class: 'cell', x: 40, y: 88, width: 280, height: 104, rx: 12 }, gg);
        arrow(gg, 'gt', 8, 72, 352, 72, 'w2', false, 3);
        txt(gg, 8, 58, 'hₜ₋₁ = 0.8', 'n-small'); txt(gg, 330, 58, 'hₜ = 0.67', 'n-small', { 'text-anchor': 'end' });
        [['σ z (update)', 100], ['σ r (reset)', 182], ['tanh h̃', 264]].forEach(([s, x]) => box(gg, x - 35, 146, 70, 28, s, 'fill:var(--signal-soft);stroke:var(--signal)'));
        svg('line', { x1: 100, y1: 144, x2: 100, y2: 84, style: 'stroke:var(--w1);stroke-width:1.6' }, gg);
        svg('line', { x1: 264, y1: 144, x2: 264, y2: 84, style: 'stroke:var(--w1);stroke-width:1.6' }, gg);
        txt(gg, 110, 104, 'keep z = 0.9 → 0.72', 'n-small');
        txt(gg, 110, 124, 'add (1 − z) h̃ = −0.05', 'n-small');
        txt(gg, 10, 222, 'hₜ = zₜ hₜ₋₁ + (1 − zₜ) h̃ₜ = 0.72 − 0.05 = 0.67', 'n-label');
        txt(gg, 10, 242, 'two gates, one state, three weight blocks', 'n-small');
      }, count: 'GRU: update and reset gates, hₜ = <b>' + gruStep(0.8, 0.9, -0.5).h.toFixed(2) + '</b>', key: [['w2', 'Orange: the hidden state, the GRU\'s only memory'], ['w1', 'Blue: gates and candidate']] },
    { draw() {
        [['Sequential', 'word t waits for word t − 1'], ['Long path', 'first to last: n − 1 steps'], ['One summary', 'all squeezed into one vector']].forEach(([a, b], i) => {
          const y = 22 + i * 74;
          svg('rect', { x: 20, y, width: 320, height: 60, rx: 10, style: soft('bad') }, gg);
          txt(gg, 36, y + 26, a, 'n-label', { style: 'fill:var(--bad)' });
          txt(gg, 36, y + 46, b, 'n-small');
        });
      }, count: 'Three limits gates <b class="bad-t">did not fix</b>', key: [['bad', 'Red: a limit that remains in LSTM and GRU']] },
    { draw() { encDec(true); txt(gg, 10, 240, 'decoder starts from c alone', 'n-small'); }, count: 'Encoder-decoder: everything passes through <b>c</b>', key: [['w2', 'Orange: hidden states inside the encoder and decoder'], ['def', 'Purple box: the context vector'], ['w3', 'Purple line: c is handed to the decoder']] },
    { draw() {
        box(gg, 40, 40, 280, 40, 'context vector: 512 numbers', soft('def'));
        for (let k = 0; k < 20; k++) svg('rect', { class: 'cell', x: 20 + k * 16.5, y: 120, width: 14, height: 22, rx: 2 }, gg);
        txt(gg, 20, 110, '100 words, each needs room', 'n-label');
        txt(gg, 20, 180, 'numbers per word = ?', 'n-label');
      }, count: 'Numbers per word: <b>?</b>', key: [['def', 'Purple: one fixed box'], ['wbase', 'Grey: the words that must fit in it']] },
    { draw() {
        [[10, 51.2, 'w1'], [100, 5.12, 'bad']].forEach(([n, per, c], r) => {
          const y = 34 + r * 100;
          txt(gg, 10, y, n + ' words', 'n-label');
          const cells = n === 10 ? 10 : 50;
          for (let k = 0; k < cells; k++) svg('rect', { x: 10 + (k % 25) * 9, y: y + 8 + Math.floor(k / 25) * 9, width: 8, height: 8, rx: 2, style: 'fill:var(--' + (c === 'bad' ? 'bad-soft' : 'signal-soft') + ');stroke:var(--' + c + ')' }, gg);
          box(gg, 240, y + 4, 110, 30, '512 numbers', soft('def'));
          txt(gg, 240, y + 54, per + ' per word', 'n-label', { style: 'fill:var(--' + c + ')' });
        });
        txt(gg, 10, 240, '(100 words drawn as 50 squares)', 'n-tiny');
      }, count: 'Same box: 51.2 per word, then <b class="bad-t">5.12</b>', key: [['w1', 'Blue: a short message fits'], ['bad', 'Red: a long message is squeezed and loses detail'], ['def', 'Purple: the fixed context vector']] },
    { draw() {
        ENC.forEach((w, i) => {
          const x = 30 + i * 120;
          box(gg, x, 40, 80, 34, 'h' + '₁₂₃'[i] + ' ' + w);
          svg('line', { x1: x + 40, y1: 76, x2: 180, y2: 176, style: 'stroke:var(--w1);stroke-width:' + (1 + 10 * AW[i]).toFixed(1) }, gg);
          txt(gg, [x + 34, x + 50, x + 46][i], 100, f3(AW[i]), 'n-label', { 'text-anchor': i === 0 ? 'end' : 'start', style: 'fill:var(--w1)' });
        });
        box(gg, 130, 178, 100, 34, 'writing "torn"', soft('story'));
        txt(gg, 10, 236, 'context = 0.245 h₁ + 0.665 h₂ + 0.090 h₃', 'n-small');
      }, count: 'Attention: weights <b>' + AW.map(f3).join(', ') + '</b>', key: [['w1', 'Blue lines: attention, thicker means a larger weight'], ['story', 'Orange: the decoder step looking back']] }
  ];
  function renderGt(i) { clear(gg); GTS[i].draw(); $('#gt-count').innerHTML = GTS[i].count; $('#gt-key').innerHTML = keyHTML(GTS[i].key); }
  renderGt(0);
  Path.scrolly($('#gt-scrolly'), i => renderGt(i));

  /* ======================================================
     4. Gate lab: one LSTM or GRU step
     ====================================================== */
  const GL = $('#gl-svg');
  const lg = svg('g', {}, GL);
  let gtype = 'lstm';
  const ZX = 200, SX = 50;
  function bars(rows) {
    clear(lg);
    svg('line', { class: 'axis', x1: ZX, y1: 8, x2: ZX, y2: 162 }, lg);
    txt(lg, ZX, 168, '0', 'n-tiny', { 'text-anchor': 'middle' });
    rows.forEach(([label, v, c], i) => {
      const y = 12 + i * 30, w = Math.max(1, Math.abs(v) * SX);
      txt(lg, 6, y + 15, label, 'n-small');
      svg('rect', { x: v >= 0 ? ZX : ZX - w, y, width: w, height: 20, rx: 3, style: 'fill:var(--' + c + ')' }, lg);
      txt(lg, v >= 0 ? ZX + w + 4 : ZX - w - 4, y + 15, f3(v), 'n-tiny', { 'text-anchor': v >= 0 ? 'start' : 'end' });
    });
  }
  function renderGate() {
    const v = id => +$(id).value;
    $('#gl-lstm').classList.toggle('hide', gtype !== 'lstm');
    $('#gl-gru').classList.toggle('hide', gtype !== 'gru');
    const ins = $('#gl-insight');
    if (gtype === 'lstm') {
      const c = v('#gl-c'), f = v('#gl-f'), i = v('#gl-i'), g = v('#gl-g'), o = v('#gl-o');
      $('#gl-cv').textContent = +c.toFixed(1); $('#gl-fv').textContent = +f.toFixed(2); $('#gl-iv').textContent = +i.toFixed(2); $('#gl-gv').textContent = +g.toFixed(2); $('#gl-ov').textContent = +o.toFixed(2);
      const r = lstmStep(c, f, i, g, o);
      bars([['old cell cₜ₋₁', c, 'wbase'], ['kept fₜ cₜ₋₁', r.kept, 'w1'], ['added iₜ gₜ', r.added, 'w2'], ['new cell cₜ', r.c, 'w3'], ['new hidden hₜ', r.h, 'w4']]);
      $('#gl-l1').textContent = 'new cell cₜ'; $('#gl-l2').textContent = 'new hidden hₜ'; $('#gl-l3').textContent = 'kept after 50 such steps, f⁵⁰';
      $('#gl-out1').textContent = f3(r.c); $('#gl-out2').textContent = f3(r.h); $('#gl-out3').textContent = num(Math.pow(f, 50));
      $('#gl-key').innerHTML = keyHTML([['wbase', 'Grey: old cell'], ['w1', 'Blue: part kept by the forget gate'], ['w2', 'Orange: part written by the input gate'], ['w3', 'Purple: new cell, blue plus orange'], ['w4', 'Pink: new hidden state shown by the output gate']]);
      let s, st;
      if (f >= 0.99 && i <= 0.01) { st = 'copy'; s = 'Copy mode: the forget gate is 1 and the input gate is 0, so the cell passes through unchanged. This is how an LSTM carries "Wrong" across many words.'; }
      else if (f <= 0.01) { st = 'erase'; s = 'Erase mode: the forget gate is 0, so the old cell ' + f3(c) + ' is wiped. The new cell holds only this word: ' + f3(r.c) + '.'; }
      else { st = 'mix'; s = 'The cell keeps <b>' + f3(r.kept) + '</b> of the old memory and adds <b>' + f3(r.added) + '</b> from this word: cₜ = <b>' + f3(r.c) + '</b>, hₜ = ' + f3(o) + ' × tanh(' + f3(r.c) + ') = <b>' + f3(r.h) + '</b>.'; }
      ins.innerHTML = s; ins.dataset.state = st;
    } else {
      const h = v('#gl-h'), z = v('#gl-z'), n = v('#gl-n');
      $('#gl-hv').textContent = +h.toFixed(2); $('#gl-zv').textContent = +z.toFixed(2); $('#gl-nv').textContent = +n.toFixed(2);
      const r = gruStep(h, z, n);
      bars([['old state hₜ₋₁', h, 'wbase'], ['kept zₜ hₜ₋₁', r.kept, 'w1'], ['added (1 − zₜ) h̃ₜ', r.added, 'w2'], ['new state hₜ', r.h, 'w4']]);
      $('#gl-l1').textContent = 'new state hₜ'; $('#gl-l2').textContent = 'part kept from the old state'; $('#gl-l3').textContent = 'kept after 50 such steps, z⁵⁰';
      $('#gl-out1').textContent = f3(r.h); $('#gl-out2').textContent = f3(r.kept); $('#gl-out3').textContent = num(Math.pow(z, 50));
      $('#gl-key').innerHTML = keyHTML([['wbase', 'Grey: old state'], ['w1', 'Blue: part kept by the update gate'], ['w2', 'Orange: part taken from the candidate'], ['w4', 'Pink: new state, blue plus orange']]);
      let s, st;
      if (z >= 0.99) { st = 'copy'; s = 'Copy mode: z = 1 keeps the old state and ignores the new word. The GRU remembers by holding z near 1.'; }
      else if (z <= 0.01) { st = 'erase'; s = 'Replace mode: z = 0 throws the old state away; the new state is the candidate ' + f3(n) + '.'; }
      else { st = 'mix'; s = 'hₜ = ' + f3(z) + ' × ' + f3(h) + ' + ' + f3(1 - z) + ' × ' + f3(n) + ' = <b>' + f3(r.h) + '</b>: a blend of old memory and the new word.'; }
      ins.innerHTML = s; ins.dataset.state = st;
    }
  }
  ['#gl-c', '#gl-f', '#gl-i', '#gl-g', '#gl-o', '#gl-h', '#gl-z', '#gl-n'].forEach(s => $(s).addEventListener('input', renderGate));
  seg($('#gl-type'), t => { gtype = t; renderGate(); })('lstm');
})();
