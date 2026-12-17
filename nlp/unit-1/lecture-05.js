/* NLP Lecture 5: self and cross attention scene, multi-head scene, head explorer lab, size lab */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fmt = (x, d) => Number(x.toFixed(d === undefined ? 0 : d)).toLocaleString('en-US');
  const softmax = xs => { const m = Math.max(...xs); const e = xs.map(v => Math.exp(v - m)); const s = e.reduce((a, b) => a + b, 0); return e.map(v => v / s); };
  const matmul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
  /* one attention head: returns scores, scaled scores, weights and outputs for every query row */
  function attention(Q, K, V) {
    const dk = K[0].length;
    return Q.map(q => {
      const s = K.map(k => k.reduce((a, v, i) => a + v * q[i], 0));
      const sc = s.map(v => v / Math.sqrt(dk));
      const w = softmax(sc);
      const out = V[0].map((_, d) => w.reduce((a, wi, j) => a + wi * V[j][d], 0));
      return { s, sc, w, out };
    });
  }
  function selfAttn(X, WQ, WK, WV) { const Q = matmul(X, WQ), K = matmul(X, WK), V = matmul(X, WV); return { Q, K, V, rows: attention(Q, K, V) }; }
  window.L5 = { softmax, matmul, attention, selfAttn };

  /* two rows of tokens: queries on top, keys below; returns x centres */
  function tokenRows(g, top, bottom, opt) {
    const W = 360, yT = opt.yT || 34, yB = opt.yB || 150;
    const pos = (n, i) => (W / n) * (i + 0.5);
    top.forEach((t, i) => {
      const x = pos(top.length, i), w = Math.min(64, W / top.length - 4);
      svg('rect', { class: 'tok' + (i === opt.q ? ' q' : ''), x: x - w / 2, y: yT - 14, width: w, height: 20, rx: 6 }, g);
      txt(g, x, yT, t, i === opt.q ? 'n-label' : 'n-small', { 'text-anchor': 'middle' });
    });
    bottom.forEach((t, i) => {
      const x = pos(bottom.length, i), w = Math.min(64, W / bottom.length - 4);
      svg('rect', { class: 'tok' + (opt.enc ? ' enc' : ''), x: x - w / 2, y: yB - 6, width: w, height: 20, rx: 6 }, g);
      txt(g, x, yB + 8, t, 'n-small', { 'text-anchor': 'middle' });
    });
    if (opt.lt) txt(g, 4, yT - 20, opt.lt, 'floor-t');
    if (opt.lb) txt(g, 4, yB + 30, opt.lb, 'floor-t');
    return { xt: i => pos(top.length, i), xb: i => pos(bottom.length, i), yT: yT + 6, yB: yB - 6 };
  }
  function lines(g, R, q, w, colour, minW) {
    w.forEach((v, j) => {
      if (v < (minW || 0.02)) return;
      svg('line', { class: 'link', x1: R.xt(q), y1: R.yT, x2: R.xb(j), y2: R.yB, style: 'stroke:var(--' + colour + ');stroke-width:' + (0.6 + v * 9).toFixed(2) + ';opacity:' + (0.35 + v * 0.65).toFixed(2) }, g);
    });
  }
  function grid(g, rowsL, colsL, M, x0, y0, cell, colour) {
    colsL.forEach((c, j) => txt(g, x0 + j * cell + cell / 2, y0 - 5, c, 'n-small', { 'text-anchor': 'middle' }));
    rowsL.forEach((r, i) => {
      txt(g, x0 - 5, y0 + i * cell + cell / 2 + 3, r, 'n-small', { 'text-anchor': 'end' });
      colsL.forEach((_, j) => {
        svg('rect', { class: 'cellbg', x: x0 + j * cell, y: y0 + i * cell, width: cell, height: cell }, g);
        if (M) {
          svg('rect', { x: x0 + j * cell, y: y0 + i * cell, width: cell, height: cell, style: 'fill:var(--' + colour + ');fill-opacity:' + M[i][j].toFixed(2) }, g);
          txt(g, x0 + j * cell + cell / 2, y0 + i * cell + cell / 2 + 3, M[i][j].toFixed(2), 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--ink)' });
        }
      });
    });
  }
  function box(g, x, y, w, h, label, cls) {
    svg('rect', { class: cls || 'n-body', x, y, width: w, height: h, rx: 7 }, g);
    txt(g, x + w / 2, y + h / 2 + 4, label, 'n-label', { 'text-anchor': 'middle' });
  }
  const arrow = (g, x1, y1, x2, y2, c) => svg('line', { class: 'link', x1, y1, x2, y2, style: 'stroke:var(--' + (c || 'wbase') + ');stroke-width:2' }, g);

  /* ======================================================
     1. Self and cross attention scene
     ====================================================== */
  const GU = ['saadi', 'phaati', 'gayi', 'chhe'];
  const EN = ['sorry', 'your', 'saree', 'is', 'torn'];
  const SELF = [[0.40, 0.30, 0.10, 0.20], [0.55, 0.25, 0.12, 0.08], [0.15, 0.45, 0.25, 0.15], [0.20, 0.30, 0.30, 0.20]];
  const CROSS = [[0.15, 0.45, 0.15, 0.25], [0.70, 0.10, 0.05, 0.15], [0.80, 0.10, 0.05, 0.05], [0.10, 0.20, 0.30, 0.40], [0.10, 0.75, 0.10, 0.05]];
  window.L5.SELF = SELF; window.L5.CROSS = CROSS;
  const SA = $('#sa');
  const saG = svg('g', {}, SA);
  function qkvDiagram(g, cross, hideV) {
    if (!cross) {
      box(g, 20, 96, 60, 30, 'X');
      txt(g, 50, 142, 'message', 'n-small', { 'text-anchor': 'middle' });
      [['WQ', 'Q', 'w1', 40], ['WK', 'K', 'w2', 110], ['WV', 'V', 'w3', 180]].forEach(([m, o, c, y]) => {
        arrow(g, 80, 111, 130, y + 15, c);
        box(g, 130, y, 56, 30, m, 'mtx');
        arrow(g, 186, y + 15, 236, y + 15, c);
        box(g, 236, y, 46, 30, o);
      });
      txt(g, 300, 120, 'all from X', 'n-small', { 'text-anchor': 'middle' });
    } else {
      box(g, 14, 30, 74, 30, 'Y reply');
      box(g, 14, 160, 74, 30, 'H message');
      txt(g, 51, 76, 'decoder', 'n-small', { 'text-anchor': 'middle' });
      txt(g, 51, 206, 'encoder output', 'n-small', { 'text-anchor': 'middle' });
      [['WQ', 'Q', 'w1', 30, 45], ['WK', 'K', 'w2', 110, 175], ['WV', 'V', 'w3', 180, 175]].forEach(([m, o, c, y, ys]) => {
        arrow(g, 88, ys, 140, y + 15, c);
        box(g, 140, y, 56, 30, m, 'mtx');
        arrow(g, 196, y + 15, 246, y + 15, c);
        box(g, 246, y, 46, 30, hideV && o === 'V' ? '?' : o);
      });
    }
  }
  const SAS = [
    { draw: g => { const R = tokenRows(g, GU, GU, { q: 1, lt: 'QUERIES: THE MESSAGE', lb: 'KEYS: THE SAME MESSAGE', enc: true }); lines(g, R, 1, SELF[1], 'w1'); },
      count: 'Self-attention: "phaati" looks at its own message', key: [['w1', 'Blue: weights from "phaati" (thicker = more)']] },
    { draw: g => qkvDiagram(g, false), count: 'Q, K and V all from the <b>same</b> X', key: [['w1', 'Blue: queries'], ['w2', 'Orange: keys'], ['w3', 'Purple: values']] },
    { draw: g => { txt(g, 4, 18, 'SELF-ATTENTION WEIGHTS, 4 × 4', 'floor-t'); grid(g, GU, GU, SELF, 110, 50, 40, 'w1'); txt(g, 190, 226, 'each row adds up to 1', 'n-small', { 'text-anchor': 'middle' }); },
      count: '4 tokens: a <b>4 × 4</b> grid', key: [['w1', 'Blue shade: weight (darker = more)']] },
    { draw: g => { txt(g, 4, 18, 'A 10-TOKEN MESSAGE', 'floor-t'); const L = Array.from({ length: 10 }, (_, i) => 't' + (i + 1)); grid(g, L, L, null, 90, 32, 18, 'w1'); txt(g, 180, 230, '10 × 10 = ?', 'n-label', { 'text-anchor': 'middle' }); },
      count: '10 tokens: how many weights? <b>?</b>', key: [['w1', 'Each empty square will hold one weight']] },
    { draw: g => { const R = tokenRows(g, EN, GU, { q: 4, lt: 'QUERIES: THE REPLY (DECODER)', lb: 'KEYS AND VALUES: THE MESSAGE (ENCODER)', enc: true }); lines(g, R, 4, CROSS[4], 'w2'); },
      count: 'Cross-attention: "torn" looks at the message', key: [['w2', 'Orange: weights from "torn" to the Gujarati words']] },
    { draw: g => qkvDiagram(g, true), count: 'Q from the <b>reply</b>; K and V from the <b>message</b>', key: [['w1', 'Blue: queries, from the decoder'], ['w2', 'Orange: keys, from the encoder'], ['w3', 'Purple: values, from the encoder']] },
    { draw: g => { txt(g, 4, 18, 'CROSS-ATTENTION WEIGHTS, 5 × 4', 'floor-t'); grid(g, EN, GU, CROSS, 110, 44, 34, 'w2'); },
      count: 'm × n = 5 × 4 = <b>20</b> weights', key: [['w2', 'Orange shade: weight, reply row over message column']] },
    { draw: g => qkvDiagram(g, true, true), count: 'Values from where? <b>?</b>', key: [['w1', 'Blue: queries, from the decoder'], ['w2', 'Orange: keys, from the encoder'], ['w3', 'Purple: values, from ?']] },
    { draw: g => {
      const rows = [['', 'Self', 'Cross'], ['Q from', 'same seq.', 'decoder'], ['K, V from', 'same seq.', 'encoder'], ['grid', 'n × n', 'm × n'], ['used in', 'enc. + dec.', 'decoder']];
      rows.forEach((r, i) => r.forEach((c, j) => {
        if (i && j) svg('rect', { x: 120 + (j - 1) * 115, y: 24 + i * 38, width: 108, height: 30, rx: 6, style: 'fill:var(--' + (j === 1 ? 'w1' : 'w2') + ');fill-opacity:.15;stroke:var(--' + (j === 1 ? 'w1' : 'w2') + ')' }, g);
        txt(g, j ? 174 + (j - 1) * 115 : 10, 44 + i * 38, c, i === 0 || j === 0 ? 'n-label' : 'n-small', { 'text-anchor': j ? 'middle' : 'start' });
      }));
    }, count: 'Self vs cross: <b>where Q, K, V come from</b>', key: [['w1', 'Blue: self-attention'], ['w2', 'Orange: cross-attention']] }
  ];
  function renderSA(i) {
    clear(saG);
    SAS[i].draw(saG);
    $('#sa-count').innerHTML = SAS[i].count;
    $('#sa-key').innerHTML = keyHTML(SAS[i].key);
  }
  renderSA(0);
  Path.scrolly($('#sa-scrolly'), i => renderSA(i));

  /* ======================================================
     2. Heads: patterns over one sentence
     ====================================================== */
  const SENT = ['the', 'blouse', 'that', 'came', 'with', 'the', 'saree', 'was', 'torn'];
  const HC = ['w1', 'w1', 'w2', 'w2', 'w3', 'w4', 'w2', 'w5'];
  const HNAME = ['looks at the word before', 'looks at the word after', 'links a verb to its subject', 'pairs "the" with its noun', 'finds what "that" refers to', 'spreads attention over the sentence', 'links "with" to its phrase', 'looks at the word itself'];
  /* scores: 3 for a strong target, 1.5 for a weaker one, 0.5 for the word itself in mixed heads */
  function headScores(h, q) {
    const s = new Array(SENT.length).fill(0);
    const n = SENT.length;
    if (h === 0) s[Math.max(0, q - 1)] = 3;
    else if (h === 1) s[Math.min(n - 1, q + 1)] = 3;
    else if (h === 2) { if ([3, 7, 8].includes(q)) s[1] = 3; else if (q === 2) s[1] = 1.5; else s[q] = 3; }
    else if (h === 3) { const pair = { 0: 1, 1: 0, 5: 6, 6: 5 }; if (q in pair) s[pair[q]] = 3; else s[q] = 3; }
    else if (h === 4) { if (q === 2) s[1] = 3; else s[q] = 0.5; }
    else if (h === 5) { /* uniform */ }
    else if (h === 6) { const t = { 3: 4, 4: 6, 6: 4 }; if (q in t) s[t[q]] = 3; else s[q] = 3; }
    else s[q] = 3;
    return s;
  }
  const headWeights = (h, q) => softmax(headScores(h, q));
  window.L5.headWeights = headWeights;
  window.L5.SENT = SENT;

  const MH = $('#mh');
  const mhG = svg('g', {}, MH);
  function headPattern(g, h, onlyQ) {
    const R = tokenRows(g, SENT, SENT, { q: onlyQ === undefined ? -1 : onlyQ, yT: 40, yB: 160, lt: 'QUERIES', lb: 'KEYS' });
    const qs = onlyQ === undefined ? SENT.map((_, i) => i) : [onlyQ];
    qs.forEach(q => lines(g, R, q, headWeights(h, q), HC[h], onlyQ === undefined ? 0.3 : 0.02));
  }
  function splitBar(g, d, h, label) {
    txt(g, 4, 18, label, 'floor-t');
    const x0 = 14, W = 332, w = W / h;
    for (let k = 0; k < h; k++) {
      svg('rect', { x: x0 + k * w, y: 60, width: w - 2, height: 40, rx: 4, style: 'fill:var(--' + ['w1', 'w2', 'w3', 'w4', 'w5'][k % 5] + ')' }, g);
      txt(g, x0 + k * w + w / 2, 118, d === null ? '?' : String(d / h), 'n-small', { 'text-anchor': 'middle' });
    }
    txt(g, 180, 150, d === null ? '768 numbers ÷ 12 heads = ?' : d + ' numbers = ' + h + ' heads × ' + (d / h), 'n-label', { 'text-anchor': 'middle' });
  }
  const MHS = [
    { draw: g => headPattern(g, 5, 8), count: 'One attention: "torn" spreads <b>thin</b>', key: [['w4', 'Pink: one attention, about 0.11 on every word']] },
    { draw: g => { splitBar(g, 512, 8, 'ONE 512-NUMBER VECTOR, CUT INTO 8 HEADS'); txt(g, 180, 180, 'each head has its own WQ, WK, WV (512 × 64)', 'n-small', { 'text-anchor': 'middle' }); },
      count: '512 / 8 = <b>64</b> per head', key: [['w1', 'Each colour: the slice one head works in']] },
    { draw: g => headPattern(g, 0), count: 'Head 1: the word <b>before</b>', key: [['w1', 'Blue: strongest line of each word (position head)']] },
    { draw: g => headPattern(g, 2), count: 'Head 3: verbs look at <b>blouse</b>', key: [['w2', 'Orange: strongest lines (grammar head)']] },
    { draw: g => headPattern(g, 4), count: 'Head 5: <b>that → blouse</b>', key: [['w3', 'Purple: strongest line (reference head); others are thin']] },
    { draw: g => splitBar(g, null, 12, 'BERT-BASE: 768 NUMBERS, 12 HEADS'), count: 'd<sub>model</sub> = 768, h = 12: dₖ = <b>?</b>', key: [['w1', 'Each colour: one head\'s slice']] },
    { draw: g => {
      txt(g, 4, 18, 'CONCATENATE, THEN MIX WITH W O', 'floor-t');
      for (let k = 0; k < 8; k++) { svg('rect', { x: 14 + k * 42, y: 34, width: 38, height: 26, rx: 5, style: 'fill:var(--' + HC[k] + ');fill-opacity:.25;stroke:var(--' + HC[k] + ')' }, g); txt(g, 33 + k * 42, 51, '64', 'n-small', { 'text-anchor': 'middle' }); arrow(g, 33 + k * 42, 60, 180, 96, HC[k]); }
      box(g, 100, 96, 160, 28, 'Concat: 512');
      arrow(g, 180, 124, 180, 140);
      box(g, 130, 140, 100, 30, 'WO', 'mtx');
      arrow(g, 180, 170, 180, 188);
      box(g, 100, 188, 160, 28, 'output: 512');
    }, count: '8 × 64 = 512, then <b>W<sup>O</sup></b>', key: [['w1', 'Each colour: one head\'s 64 outputs (colour = kind of head)'], ['wbase', 'Grey: data flowing up']] },
    { draw: g => {
      txt(g, 4, 18, 'FOUR MATRICES, EACH 512 × 512', 'floor-t');
      ['WQ', 'WK', 'WV', 'WO'].forEach((m, k) => { box(g, 14 + k * 86, 40, 76, 76, m, 'mtx'); txt(g, 52 + k * 86, 134, '262,144', 'n-small', { 'text-anchor': 'middle' }); });
      txt(g, 180, 180, '4 × 512 × 512 = 1,048,576', 'n-label', { 'text-anchor': 'middle' });
      txt(g, 180, 202, '+ 4 × 512 biases = 1,050,624', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'Total: <b>1,048,576</b> weights', key: [['def', 'Purple boxes: learned weight matrices']] },
    { draw: g => {
      const R = tokenRows(g, SENT, SENT, { q: 8, yT: 40, yB: 160, lt: 'ALL 8 HEADS FROM "TORN"', lb: 'KEYS' });
      for (let h = 0; h < 8; h++) {
        const w = headWeights(h, 8), j = w.indexOf(Math.max(...w));
        svg('line', { class: 'link', x1: R.xt(8) - 14 + h * 4, y1: R.yT, x2: R.xb(j) - 14 + h * 4, y2: R.yB, style: 'stroke:var(--' + HC[h] + ');stroke-width:2.2' }, g);
      }
    }, count: 'Many heads, <b>same cost</b>, many views', key: [['w1', 'Blue: position heads'], ['w2', 'Orange: grammar heads'], ['w3', 'Purple: reference head'], ['w4', 'Pink: broad head'], ['w5', 'Brown: self head']] }
  ];
  function renderMH(i) {
    clear(mhG);
    MHS[i].draw(mhG);
    $('#mh-count').innerHTML = MHS[i].count;
    $('#mh-key').innerHTML = keyHTML(MHS[i].key);
  }
  renderMH(0);
  Path.scrolly($('#mh-scrolly'), i => renderMH(i));

  /* ======================================================
     3. Head explorer lab
     ====================================================== */
  const HX = $('#hx-svg');
  const hxG = svg('g', {}, HX);
  let hxHead = '2', hxQ = 8;
  const KIND = { w1: 'Blue: position head', w2: 'Orange: grammar head', w3: 'Purple: reference head', w4: 'Pink: broad head', w5: 'Brown: self head' };
  function renderHX() {
    clear(hxG);
    const R = tokenRows(hxG, SENT, SENT, { q: hxQ, yT: 26, yB: 120 });
    let w, colour;
    if (hxHead === 'all') {
      const tops = [];
      for (let h = 0; h < 8; h++) {
        const wh = headWeights(h, hxQ), j = wh.indexOf(Math.max(...wh));
        tops.push(j);
        svg('line', { class: 'link', x1: R.xt(hxQ) - 14 + h * 4, y1: R.yT, x2: R.xb(j) - 14 + h * 4, y2: R.yB, style: 'stroke:var(--' + HC[h] + ');stroke-width:2.2' }, hxG);
      }
      $('#hx-key').innerHTML = keyHTML([['w1', 'Blue: heads 1, 2 (position)'], ['w2', 'Orange: heads 3, 4, 7 (grammar)'], ['w3', 'Purple: head 5 (reference)'], ['w4', 'Pink: head 6 (broad)'], ['w5', 'Brown: head 8 (self)']]);
      $('#hx-bars').innerHTML = tops.map((j, h) => '<div class="wr" style="--c:var(--' + HC[h] + ')"><span>head ' + (h + 1) + '</span><span class="wt"><span style="width:' + (headWeights(h, hxQ)[j] * 100).toFixed(1) + '%"></span></span><span>' + SENT[j] + '</span></div>').join('');
      const cnt = {}; tops.forEach(j => { cnt[j] = (cnt[j] || 0) + 1; });
      const best = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
      $('#hx-top').textContent = SENT[best]; $('#hx-w').textContent = cnt[best] + ' of 8 heads'; $('#hx-sum').textContent = '1 per head';
      $('#hx-insight').innerHTML = 'For "<b>' + SENT[hxQ] + '</b>" the eight heads point at <b>' + new Set(tops).size + '</b> different words. Multi-head attention keeps all these views and W<sup>O</sup> mixes them.';
      HX.dataset.top = SENT[best];
      return;
    }
    const h = +hxHead;
    w = headWeights(h, hxQ); colour = HC[h];
    lines(hxG, R, hxQ, w, colour);
    const j = w.indexOf(Math.max(...w));
    $('#hx-key').innerHTML = keyHTML([[colour, KIND[colour] + ' (line thickness = weight)']]);
    $('#hx-bars').innerHTML = w.map((v, k) => '<div class="wr" style="--c:var(--' + colour + ')"><span>' + SENT[k] + '</span><span class="wt"><span style="width:' + (v * 100).toFixed(1) + '%"></span></span><span>' + v.toFixed(3) + '</span></div>').join('');
    $('#hx-top').textContent = SENT[j];
    $('#hx-w').textContent = w[j].toFixed(3);
    $('#hx-sum').textContent = w.reduce((a, b) => a + b, 0).toFixed(3);
    HX.dataset.top = SENT[j];
    $('#hx-insight').innerHTML = 'Head ' + (h + 1) + ' <b>' + HNAME[h] + '</b>. For "<b>' + SENT[hxQ] + '</b>" it puts ' + Math.round(w[j] * 100) + '% of its attention on "<b>' + SENT[j] + '</b>".' +
      (h === 2 && hxQ === 8 ? ' This head answers the guess: the <b>blouse</b> was torn.' : '') +
      (h === 5 ? ' A broad head gives every word 1/9 ≈ 0.111: it gathers a summary of the whole sentence.' : '');
  }
  seg($('#hx-head'), v => { hxHead = v; renderHX(); })('2');
  seg($('#hx-q'), v => { hxQ = +v; renderHX(); })('8');

  /* ======================================================
     4. Size lab
     ====================================================== */
  let szD = 512, szH = 8;
  function sizeModel(d, h, n) {
    const dk = d / h;
    return { dk, whole: Number.isInteger(dk), p: 4 * d * d, pb: 4 * d * d + 4 * d, aw: h * n * n, perHead: d * dk };
  }
  window.L5.sizeModel = sizeModel;
  function renderSize() {
    const n = +$('#sz-n').value;
    $('#sz-nv').textContent = n;
    const m = sizeModel(szD, szH, n);
    $('#sz-dk').textContent = m.whole ? String(m.dk) : fmt(m.dk, 1);
    $('#sz-dk').style.color = m.whole ? '' : 'var(--bad)';
    $('#sz-p').textContent = fmt(m.p);
    $('#sz-pb').textContent = fmt(m.pb);
    $('#sz-aw').textContent = fmt(m.aw);
    const bar = $('#sz-bar');
    bar.innerHTML = Array.from({ length: szH }, (_, k) => '<span style="--c:var(--' + ['w1', 'w2', 'w3', 'w4', 'w5'][k % 5] + ')">' + (szH <= 12 && m.whole ? m.dk : '') + '</span>').join('');
    const v = $('#sz-verdict');
    v.className = 'verdict ' + (m.whole ? 'ok' : 'bad');
    v.innerHTML = m.whole
      ? 'Works: ' + szH + ' heads of dₖ = ' + m.dk + '. Weights stay 4 × ' + szD + '² = ' + fmt(m.p) + ' whatever h is; each layer computes ' + szH + ' × ' + n + '² = ' + fmt(m.aw) + ' attention weights.'
      : 'Not possible: ' + szD + ' / ' + szH + ' = ' + fmt(m.dk, 1) + ' is not a whole number. Choose h so that d<sub>model</sub> divides evenly.';
  }
  seg($('#sz-d'), v => { szD = +v; renderSize(); })('512');
  seg($('#sz-h'), v => { szH = +v; renderSize(); })('8');
  $('#sz-n').addEventListener('input', renderSize);
  renderSize();
})();
