/* NLP Lecture 2: one-hot to dense scene, word map lab, word2vec scene, bank card lab */
(function () {
  const { svg, $, $$, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fmt = (x, d) => (Math.abs(x) < 0.5 * Math.pow(10, -d) ? 0 : x).toFixed(d);
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const norm = a => Math.sqrt(dot(a, a));
  const cos = (a, b) => (norm(a) && norm(b)) ? dot(a, b) / (norm(a) * norm(b)) : 0;
  const sigma = x => 1 / (1 + Math.exp(-x));
  const vfmt = v => '[' + v.map(x => +x.toFixed(2)).join(', ') + ']';
  window.L2 = { cos, sigma };
  /* marker for arrow heads, one per colour, made once per svg */
  function arrowDefs(root, id) {
    const defs = svg('defs', {}, root);
    ['w1', 'w2', 'w3', 'ok', 'bad', 'wbase'].forEach(c => {
      const m = svg('marker', { id: id + '-' + c, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
      svg('path', { d: 'M0 0 L10 5 L0 10 z', style: 'fill:var(--' + c + ')' }, m);
    });
  }
  const arrow = (g, id, x1, y1, x2, y2, c, dash) => svg('line', { x1, y1, x2, y2, style: 'stroke:var(--' + c + ');stroke-width:2' + (dash ? ';stroke-dasharray:5 4' : ''), 'marker-end': 'url(#' + id + '-' + c + ')' }, g);

  /* ======================================================
     1. One-hot to dense scene
     ====================================================== */
  const DN = $('#dn');
  arrowDefs(DN, 'dn');
  const dg = svg('g', {}, DN);
  const V6 = ['saree', 'sari', 'lehenga', 'invoice', 'payment', 'silk'];
  const CTX = ['silk', 'wedding', 'wear', 'GST', 'payment'];
  const CO = { saree: [4, 3, 3, 0, 0], sari: [3, 2, 2, 0, 0], lehenga: [1, 4, 2, 0, 0], invoice: [0, 0, 0, 3, 4] };
  const MAP2 = { saree: [4, 3], sari: [4.2, 2.7], lehenga: [3, 4], kurta: [2.4, 4.4], invoice: [3.5, -3], payment: [4.2, -2.2], refund: [2.2, -3.8] };
  function grid(rows, cols, vals, x0, y0, cw, ch, cls) {
    cols.forEach((c, j) => txt(dg, x0 + j * cw + cw / 2, y0 - 6, c, 'n-small', { 'text-anchor': 'middle' }));
    rows.forEach((r, i) => {
      txt(dg, x0 - 6, y0 + i * ch + ch / 2 + 4, r, 'n-small', { 'text-anchor': 'end' });
      cols.forEach((c, j) => {
        svg('rect', { class: 'cell ' + (cls ? cls(i, j) || '' : ''), x: x0 + j * cw + 1, y: y0 + i * ch + 1, width: cw - 2, height: ch - 2, rx: 3 }, dg);
        txt(dg, x0 + j * cw + cw / 2, y0 + i * ch + ch / 2 + 4, String(vals[i][j]), 'n-small', { 'text-anchor': 'middle' });
      });
    });
  }
  const onehot = w => V6.map(v => v === w ? 1 : 0);
  function sentenceChips(words, y, hi, win) {
    words.forEach((w, i) => {
      const x = 8 + i * 70;
      const st = i === hi ? 'fill:var(--story-soft);stroke:var(--story)' : (Math.abs(i - hi) <= win ? 'fill:var(--signal-soft);stroke:var(--w1)' : '');
      svg('rect', { class: 'chip', x, y, width: 64, height: 26, rx: 6, style: st }, dg);
      txt(dg, x + 32, y + 17, w, 'n-small', { 'text-anchor': 'middle' });
    });
  }
  function mapPlot(points, x0, y0, sc, opt) {
    opt = opt || {};
    svg('line', { class: 'axis', x1: x0, y1: y0, x2: x0 + 5.2 * sc, y2: y0 }, dg);
    svg('line', { class: 'axis', x1: x0, y1: y0 - 4.8 * sc, x2: x0, y2: y0 + 4.2 * sc }, dg);
    Object.keys(points).forEach(w => {
      const [x, y] = points[w];
      const money = y < 0;
      const c = money ? 'w2' : 'w1';
      svg('line', { x1: x0, y1: y0, x2: x0 + x * sc, y2: y0 - y * sc, style: 'stroke:var(--' + c + ');stroke-width:1;opacity:.55' }, dg);
      svg('circle', { class: 'pt', cx: x0 + x * sc, cy: y0 - y * sc, r: 5, style: 'fill:var(--' + c + ')' }, dg);
      txt(dg, x0 + x * sc + 8, y0 - y * sc + 4, w, 'n-small');
    });
  }
  const DNS = [
    { draw() { grid(['saree', 'sari'], V6, [onehot('saree'), onehot('sari')], 70, 60, 46, 30, (i, j) => (i === j ? 'on' : '')); txt(dg, 10, 160, 'Each word: a 1 in its own place, 0 elsewhere', 'n-small'); },
      count: 'One-hot: <b>one 1</b> per word', key: [['signal', 'Blue cell: the single 1'], ['wbase', 'Grey cells: zeros']] },
    { draw() { grid(['saree', 'sari'], V6, [onehot('saree'), onehot('sari')], 70, 60, 46, 30, (i, j) => (i === j ? 'on' : '')); txt(dg, 180, 160, 'cos(saree, sari) = ?', 'n-label', { 'text-anchor': 'middle' }); },
      count: 'cos(saree, sari) with one-hot = <b>?</b>', key: [['signal', 'Blue cell: the single 1']] },
    { draw() {
        const W = ['saree', 'sari', 'lehenga', 'invoice'];
        grid(W, W, W.map((a, i) => W.map((b, j) => i === j ? 1 : 0)), 90, 40, 56, 34, (i, j) => i === j ? 'on' : ((i < 2 && j < 2) ? 'zero' : ''));
        txt(dg, 10, 200, 'saree and sari get 0: a wrong verdict', 'n-label', { style: 'fill:var(--bad)' });
      }, count: 'Every pair of different words: cosine <b class="bad-t">0</b>', key: [['signal', 'Blue: a word with itself, 1'], ['bad', 'Red: same meaning, scored 0']] },
    { draw() {
        sentenceChips(['silk', 'saree', 'for', 'wedding'], 50, 1, 2);
        sentenceChips(['silk', 'sari', 'for', 'wedding'], 110, 1, 2);
        txt(dg, 10, 180, 'Same neighbours inside a window of 2', 'n-label');
        txt(dg, 10, 200, '"You shall know a word by the company it keeps"', 'n-small');
      }, count: 'Distributional hypothesis: <b>same company, same meaning</b>', key: [['story', 'Orange: the word we study'], ['w1', 'Blue: its context window']] },
    { draw() { grid(Object.keys(CO), CTX, Object.values(CO), 76, 40, 54, 30); txt(dg, 10, 200, 'Rows are vectors over 5 context words', 'n-small'); },
      count: 'Co-occurrence counts: each row is a <b>vector</b>', key: [['wbase', 'Cell: how often the row word appears near the column word']] },
    { draw() { grid(Object.keys(CO), CTX, Object.values(CO), 76, 40, 54, 30, i => i === 0 ? 'on' : ''); txt(dg, 10, 200, 'Which row points most like saree? ?', 'n-label'); },
      count: 'Closest to saree: <b>?</b>', key: [['signal', 'Blue row: saree']] },
    { draw() {
        const rows = [['sari', cos(CO.saree, CO.sari)], ['lehenga', cos(CO.saree, CO.lehenga)], ['invoice', cos(CO.saree, CO.invoice)]];
        txt(dg, 10, 26, 'cosine with saree', 'n-label');
        rows.forEach(([w, c], i) => {
          const y = 50 + i * 50;
          txt(dg, 74, y + 17, w, 'n-label', { 'text-anchor': 'end' });
          svg('rect', { x: 84, y, width: Math.max(2, 220 * c), height: 26, rx: 4, style: 'fill:var(--w1)' }, dg);
          txt(dg, 90 + Math.max(2, 220 * c), y + 17, fmt(c, 3), 'n-label');
        });
      }, count: 'saree and sari <b>0.998</b> · lehenga <b>0.823</b> · invoice <b>0</b>', key: [['w1', 'Blue bar: cosine with saree']] },
    { draw() {
        txt(dg, 10, 30, 'Count row: 10,000 numbers, mostly 0', 'n-label');
        ['4', '3', '3', '0', '0', '0', '0', '0', '0', '…'].forEach((v, j) => { svg('rect', { class: 'cell', x: 10 + j * 34, y: 44, width: 32, height: 26, rx: 3 }, dg); txt(dg, 26 + j * 34, 62, v, 'n-small', { 'text-anchor': 'middle' }); });
        txt(dg, 10, 110, 'Embedding: 300 numbers, almost none 0', 'n-label');
        ['0.21', '−0.40', '0.73', '0.05', '−0.62', '0.33', '0.18', '−0.27', '0.51', '…'].forEach((v, j) => { svg('rect', { class: 'cell on', x: 10 + j * 34, y: 124, width: 32, height: 26, rx: 3 }, dg); txt(dg, 26 + j * 34, 142, v, 'n-tiny', { 'text-anchor': 'middle' }); });
        txt(dg, 10, 190, 'Short and dense: easy to store, easy to compare', 'n-small');
      }, count: 'Sparse count row vs <b>dense embedding</b>', key: [['wbase', 'Grey: long, mostly zero'], ['signal', 'Blue: short and dense (made-up values)']] },
    { draw() { mapPlot(MAP2, 40, 140, 26); },
      count: 'Words as points: <b>clothes</b> one way, <b>money</b> another', key: [['w1', 'Blue: clothes words'], ['w2', 'Orange: money words']] },
    { draw() {
        txt(dg, 10, 24, 'one-hot (1 × V)   ×   E (V × d)   =   one row', 'n-small');
        [0, 1, 0, 0, 0].forEach((v, j) => { svg('rect', { class: 'cell ' + (v ? 'on' : ''), x: 10 + j * 18, y: 90, width: 16, height: 20, rx: 2 }, dg); txt(dg, 18 + j * 18, 104, String(v), 'n-tiny', { 'text-anchor': 'middle' }); });
        txt(dg, 104, 106, '×', 'n-label');
        for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) svg('rect', { class: 'cell ' + (i === 1 ? 'on' : ''), x: 120 + j * 22, y: 50 + i * 22, width: 20, height: 20, rx: 2 }, dg);
        txt(dg, 216, 106, '=', 'n-label');
        for (let j = 0; j < 4; j++) svg('rect', { class: 'cell on', x: 232 + j * 22, y: 90, width: 20, height: 20, rx: 2 }, dg);
        txt(dg, 120, 176, 'row 2 = the vector of "sari"', 'n-small');
        txt(dg, 10, 210, 'V = 50,000, d = 300: 15,000,000 numbers', 'n-label');
      }, count: 'Embedding table: <b>50,000 × 300 = 15,000,000</b>', key: [['signal', 'Blue: the 1 in the one-hot vector picks one row']] }
  ];
  function renderDn(i) { clear(dg); DNS[i].draw(); $('#dn-count').innerHTML = DNS[i].count; $('#dn-key').innerHTML = keyHTML(DNS[i].key); }
  renderDn(0);
  Path.scrolly($('#dn-scrolly'), i => renderDn(i));

  /* ======================================================
     2. Word map lab
     ====================================================== */
  const SETS = {
    store: { saree: [4, 3], sari: [4.2, 2.7], lehenga: [3, 4], kurta: [2.4, 4.4], invoice: [3.5, -3], payment: [4.2, -2.2], refund: [2.2, -3.8] },
    analogy: { man: [1, 1], woman: [1, 3], king: [4, 1], queen: [4, 3], prince: [3.5, 1.2] }
  };
  const MONEY = ['invoice', 'payment', 'refund'];
  let set = 'store', pts = {}, sel = 'saree';
  const WM = $('#wm-svg');
  arrowDefs(WM, 'wm');
  const wg = svg('g', {}, WM);
  const X = x => 160 + x * 30, Y = y => 160 - y * 30;
  const analogy = () => [0, 1].map(k => pts.king[k] - pts.man[k] + pts.woman[k]);
  function nearest(v, skip) {
    let best = null, bc = -2;
    Object.keys(pts).forEach(w => { if (skip.includes(w)) return; const c = cos(v, pts[w]); if (c > bc + 1e-12) { bc = c; best = w; } });
    return [best, bc];
  }
  function drawMap() {
    clear(wg);
    for (let k = -5; k <= 5; k++) { svg('line', { class: 'grid', x1: X(k), y1: Y(-5), x2: X(k), y2: Y(5) }, wg); svg('line', { class: 'grid', x1: X(-5), y1: Y(k), x2: X(5), y2: Y(k) }, wg); }
    svg('line', { class: 'axis', x1: X(-5), y1: Y(0), x2: X(5), y2: Y(0) }, wg);
    svg('line', { class: 'axis', x1: X(0), y1: Y(-5), x2: X(0), y2: Y(5) }, wg);
    if (set === 'analogy') {
      const r = analogy();
      arrow(wg, 'wm', X(pts.man[0]), Y(pts.man[1]), X(pts.woman[0]), Y(pts.woman[1]), 'w3');
      arrow(wg, 'wm', X(pts.king[0]), Y(pts.king[1]), X(r[0]), Y(r[1]), 'w3', true);
      svg('circle', { cx: X(r[0]), cy: Y(r[1]), r: 10, style: 'fill:none;stroke:var(--w2);stroke-width:2.5' }, wg);
      txt(wg, X(r[0]) - 12, Y(r[1]) - 12, 'result', 'n-small', { 'text-anchor': 'end', style: 'fill:var(--w2)' });
    } else {
      const s = pts[sel];
      svg('line', { x1: X(0), y1: Y(0), x2: X(s[0]), y2: Y(s[1]), style: 'stroke:var(--w1);stroke-width:1.5;stroke-dasharray:4 3' }, wg);
      if (sel !== 'saree') svg('line', { x1: X(0), y1: Y(0), x2: X(pts.saree[0]), y2: Y(pts.saree[1]), style: 'stroke:var(--w1);stroke-width:1.5;stroke-dasharray:4 3' }, wg);
    }
    Object.keys(pts).forEach(w => {
      const g = svg('g', { class: 'wpt' + (w === sel ? ' sel' : ''), 'data-w': w, tabindex: 0, role: 'button', 'aria-label': 'Select ' + w }, wg);
      const c = set === 'analogy' ? 'w1' : (MONEY.includes(w) ? 'w2' : 'w1');
      svg('circle', { class: 'pt', cx: X(pts[w][0]), cy: Y(pts[w][1]), r: 7, style: 'fill:var(--' + c + ')' }, g);
      txt(g, X(pts[w][0]) + 10, Y(pts[w][1]) + 4, w, 'n-small');
    });
  }
  function renderWm() {
    drawMap();
    const s = pts[sel];
    $('#wm-sel').textContent = sel; $('#wm-xv').textContent = +s[0].toFixed(1); $('#wm-yv').textContent = +s[1].toFixed(1);
    $('#wm-x').value = s[0]; $('#wm-y').value = s[1];
    const others = Object.keys(pts).filter(w => w !== sel).map(w => [w, cos(s, pts[w])]).sort((a, b) => b[1] - a[1]);
    $('#wm-tab').innerHTML = '<tr><th>word</th><th>cos with ' + sel + '</th><th></th></tr>' + others.map(([w, c], i) =>
      '<tr><td' + (i === 0 ? ' class="hi"' : '') + '>' + w + '</td><td' + (i === 0 ? ' class="hi"' : '') + '>' + fmt(c, 3) + '</td><td style="text-align:left"><span class="cbar' + (c < 0 ? ' neg' : '') + '" style="width:' + Math.round(Math.abs(c) * 80) + 'px"></span></td></tr>').join('');
    $('#wm-near').textContent = others[0][0] + ' · ' + fmt(others[0][1], 3);
    const ins = $('#wm-insight');
    if (set === 'store') {
      $('#wm-cosl').textContent = 'cos(saree, sari)';
      const c = cos(pts.saree, pts.sari);
      $('#wm-cos').textContent = fmt(c, 3);
      $('#wm-an').textContent = 'switch to Analogy';
      $('#wm-key').innerHTML = keyHTML([['w1', 'Blue: clothes words'], ['w2', 'Orange: money words'], ['w1', 'Dashed: direction from the origin, which cosine compares', true]]);
      ins.innerHTML = c > 0.9 ? 'saree and sari point almost the same way: cosine <b>' + fmt(c, 3) + '</b>. Distance from the origin does not matter, only direction.'
        : c > 0.5 ? 'sari is drifting: cosine with saree is now <b>' + fmt(c, 3) + '</b>.'
        : 'sari now points like the money words: cosine with saree is only <b>' + fmt(c, 3) + '</b>. A search for "silk sari" would no longer find sarees.';
    } else {
      const r = analogy(), [nw, nc] = nearest(r, ['king', 'man', 'woman']);
      $('#wm-cosl').textContent = 'cos(result, queen)';
      $('#wm-cos').textContent = fmt(cos(r, pts.queen), 3);
      $('#wm-an').textContent = vfmt(r) + ' → ' + nw + ' (' + fmt(nc, 3) + ')';
      $('#wm-key').innerHTML = keyHTML([['w3', 'Purple: the arrow man → woman, copied onto king'], ['w2', 'Orange ring: king − man + woman']]);
      ins.innerHTML = nw === 'queen' ? 'king − man + woman lands on <b>' + vfmt(r) + '</b>, nearest to <b>queen</b>. The man → woman arrow and the king → queen arrow are the same.'
        : 'Now the result ' + vfmt(r) + ' is nearest to <b>' + nw + '</b>: the analogy broke because the two arrows are no longer parallel.';
    }
    ins.dataset.near = others[0][0];
  }
  function buildPick() {
    const host = $('#wm-pick');
    host.innerHTML = Object.keys(pts).map(w => '<button type="button" data-v="' + w + '">' + w + '</button>').join('');
    return seg(host, v => { sel = v; renderWm(); });
  }
  let pickWord;
  function loadSet(name) {
    set = name;
    pts = {}; Object.keys(SETS[name]).forEach(w => { pts[w] = SETS[name][w].slice(); });
    sel = name === 'store' ? 'saree' : 'woman';
    pickWord = buildPick();
    pickWord(sel);
  }
  seg($('#wm-set'), v => loadSet(v))('store');
  const move = () => { pts[sel] = [+$('#wm-x').value, +$('#wm-y').value]; renderWm(); };
  $('#wm-x').addEventListener('input', move); $('#wm-y').addEventListener('input', move);
  $('#wm-reset').addEventListener('click', () => loadSet(set));
  /* tap or drag on the map */
  let dragging = false;
  const toData = e => {
    if (!WM.getScreenCTM || !WM.createSVGPoint || !WM.getScreenCTM()) return null;
    const p = WM.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(WM.getScreenCTM().inverse());
    const c = v => Math.max(-5, Math.min(5, Math.round(v * 10) / 10));
    return [c((q.x - 160) / 30), c((160 - q.y) / 30)];
  };
  WM.addEventListener('pointerdown', e => { const g = e.target.closest && e.target.closest('.wpt'); if (g) { dragging = true; pickWord(g.dataset.w); if (WM.setPointerCapture && e.pointerId !== undefined) { try { WM.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } } } });
  WM.addEventListener('pointermove', e => { if (!dragging) return; const d = toData(e); if (d) { pts[sel] = d; renderWm(); } });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => WM.addEventListener(t, () => { dragging = false; }));
  WM.addEventListener('click', e => { const g = e.target.closest && e.target.closest('.wpt'); if (g) pickWord(g.dataset.w); });
  WM.addEventListener('keydown', e => { const g = e.target.closest && e.target.closest('.wpt'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickWord(g.dataset.w); } });

  /* ======================================================
     3. word2vec scene
     ====================================================== */
  const WV = $('#wv');
  arrowDefs(WV, 'wv');
  const vg = svg('g', {}, WV);
  const SENT = ['red', 'silk', 'saree', 'for', 'wedding'];
  function chips(words, y, hi, win, ex) {
    words.forEach((w, i) => {
      const x = 8 + i * 70;
      const st = i === hi ? 'fill:var(--story-soft);stroke:var(--story)' : (win && Math.abs(i - hi) <= win ? 'fill:var(--signal-soft);stroke:var(--w1)' : '');
      svg('rect', { class: 'chip', x, y, width: 64, height: 26, rx: 6, style: st }, vg);
      txt(vg, x + 32, y + 17, w, 'n-small', { 'text-anchor': 'middle' });
    });
    if (ex) ex();
  }
  const cx = i => 40 + i * 70;
  function pairsList() {
    const out = [];
    SENT.forEach((w, i) => { const ctx = SENT.filter((_, j) => j !== i && Math.abs(j - i) <= 2); out.push([w, ctx]); });
    return out;
  }
  window.L2.pairs = (n, win) => { let s = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && Math.abs(i - j) <= win) s++; return s; };
  function pointsPanel(x0, title, P) {
    svg('rect', { class: 'cell', x: x0, y: 34, width: 160, height: 150, rx: 8 }, vg);
    txt(vg, x0 + 80, 26, title, 'n-label', { 'text-anchor': 'middle' });
    Object.keys(P).forEach(w => {
      const [x, y] = P[w];
      const c = ['invoice', 'GST'].includes(w) ? 'w2' : 'w1';
      svg('circle', { class: 'pt', cx: x0 + x, cy: 34 + y, r: 5, style: 'fill:var(--' + c + ')' }, vg);
      txt(vg, x0 + x + 7, 34 + y + 4, w, 'n-small');
    });
  }
  const WVS = [
    { draw() { chips(SENT, 140, 2, 2, () => [0, 1, 3, 4].forEach(j => arrow(vg, 'wv', cx(2), 138, cx(j), 110, 'w1'))); txt(vg, 10, 60, 'Skip-gram: the centre word predicts', 'n-label'); txt(vg, 10, 80, 'each word in its window (2 each side)', 'n-label'); },
      count: 'Skip-gram: centre <b>saree</b> predicts 4 neighbours', key: [['story', 'Orange: centre word'], ['w1', 'Blue: words to predict']] },
    { draw() { chips(SENT, 140, -9, 0); txt(vg, 10, 60, '5 words, window 2 on each side', 'n-label'); txt(vg, 10, 80, 'number of (centre, context) pairs = ?', 'n-label'); },
      count: 'How many training pairs? <b>?</b>', key: [['wbase', 'Grey: the five words of one message']] },
    { draw() {
        pairsList().forEach(([w, ctx], i) => { txt(vg, 10, 30 + i * 36, w, 'n-label', { style: 'fill:var(--story)' }); ctx.forEach((c, j) => { svg('rect', { class: 'chip', x: 90 + j * 64, y: 14 + i * 36, width: 58, height: 24, rx: 5, style: 'fill:var(--signal-soft);stroke:var(--w1)' }, vg); txt(vg, 119 + j * 64, 30 + i * 36, c, 'n-small', { 'text-anchor': 'middle' }); }); });
        txt(vg, 10, 210, '2 + 3 + 4 + 3 + 2 = 14 pairs', 'n-label');
      }, count: 'Positive pairs: <b>14</b>', key: [['story', 'Orange: centre word'], ['w1', 'Blue: one positive pair each']] },
    { draw() {
        const x0 = 40, y0 = 190, sx = 25, sy = 150;
        svg('line', { class: 'axis', x1: x0 - 4 * sx + 100, y1: y0, x2: x0 + 4 * sx + 100, y2: y0 }, vg);
        let d = ''; for (let k = -40; k <= 40; k++) { const x = k / 10; d += (k === -40 ? 'M' : 'L') + (x0 + 100 + x * sx).toFixed(1) + ' ' + (y0 - sigma(x) * sy).toFixed(1) + ' '; }
        svg('path', { d, style: 'fill:none;stroke:var(--w1);stroke-width:2.2' }, vg);
        svg('circle', { cx: x0 + 100 + 3 * sx, cy: y0 - sigma(3) * sy, r: 5, style: 'fill:var(--w2)' }, vg);
        txt(vg, x0 + 100 + 3 * sx - 6, y0 - sigma(3) * sy - 10, 'σ(3) = 0.953', 'n-label', { 'text-anchor': 'end' });
        txt(vg, x0 + 100, y0 + 16, '0', 'n-small', { 'text-anchor': 'middle' });
        txt(vg, 10, 24, 'w · c = 1×2 + 2×0.5 = 3', 'n-label');
      }, count: 'σ(w · c) = σ(3) ≈ <b>0.953</b>', key: [['w1', 'Blue curve: sigmoid, turns any score into 0 to 1'], ['w2', 'Orange dot: our pair']] },
    { draw() {
        const C = [180, 120];
        svg('circle', { cx: C[0], cy: C[1], r: 24, style: 'fill:var(--story-soft);stroke:var(--story)' }, vg); txt(vg, C[0], C[1] + 4, 'saree', 'n-small', { 'text-anchor': 'middle' });
        [['silk', 60, 50, 'ok'], ['wedding', 60, 190, 'ok'], ['invoice', 300, 50, 'bad'], ['GST', 300, 190, 'bad']].forEach(([w, x, y, c]) => {
          svg('circle', { cx: x, cy: y, r: 22, style: 'fill:var(--' + c + '-soft);stroke:var(--' + c + ')' }, vg); txt(vg, x, y + 4, w, 'n-small', { 'text-anchor': 'middle' });
          arrow(vg, 'wv', C[0] + (x - C[0]) * 0.22, C[1] + (y - C[1]) * 0.22, x - (x - C[0]) * 0.25, y - (y - C[1]) * 0.25, c, c === 'bad');
        });
        txt(vg, 10, 238, 'push σ up for real pairs, down for random ones', 'n-small');
      }, count: 'Negative sampling: <b class="ok-t">up</b> for real, <b class="bad-t">down</b> for random', key: [['ok', 'Green: real neighbours, score pushed up'], ['bad', 'Red dashed: random words, score pushed down', true]] },
    { draw() {
        pointsPanel(10, 'before training', { saree: [120, 30], sari: [30, 120], silk: [80, 70], invoice: [40, 40], GST: [120, 120] });
        pointsPanel(190, 'after training', { saree: [40, 40], sari: [52, 58], silk: [30, 72], invoice: [118, 110], GST: [100, 128] });
      }, count: 'Training moves <b>saree</b> and <b>sari</b> together', key: [['w1', 'Blue: clothes words'], ['w2', 'Orange: money words']] },
    { draw() {
        chips(SENT, 40, 2, 2);
        svg('rect', { class: 'cell on', x: 130, y: 110, width: 100, height: 34, rx: 8 }, vg); txt(vg, 180, 132, 'average', 'n-label', { 'text-anchor': 'middle' });
        [0, 1, 3, 4].forEach(j => arrow(vg, 'wv', cx(j), 68, 180 + (j - 2) * 12, 108, 'w1'));
        arrow(vg, 'wv', 180, 146, 180, 186, 'w2');
        svg('rect', { class: 'chip', x: 148, y: 190, width: 64, height: 26, rx: 6, style: 'fill:var(--story-soft);stroke:var(--story)' }, vg); txt(vg, 180, 207, 'saree ?', 'n-small', { 'text-anchor': 'middle' });
      }, count: 'CBOW: the window predicts the <b>centre</b>', key: [['w1', 'Blue arrows: context vectors, averaged'], ['w2', 'Orange arrow: predict the centre word']] },
    { draw() {
        [['(saree, silk)', 40], ['(saree, invoice)', 110]].forEach(([p, y]) => { txt(vg, 10, y + 18, p, 'n-label'); svg('rect', { class: 'cell', x: 150, y, width: 190, height: 28, rx: 4 }, vg); txt(vg, 245, y + 19, '?', 'n-label', { 'text-anchor': 'middle' }); });
        txt(vg, 10, 200, 'Which dot product is larger after training?', 'n-small');
      }, count: 'Larger dot product after training: <b>?</b>', key: [['wbase', 'Grey bars: unknown scores']] },
    { draw() {
        txt(vg, 10, 24, 'GloVe: start from the global count table X', 'n-label');
        [['', 'silk', 'GST'], ['saree', '4', '0'], ['invoice', '0', '3']].forEach((row, i) => row.forEach((v, j) => { svg('rect', { class: 'cell ' + (i === 1 && j === 1 ? 'on' : ''), x: 20 + j * 70, y: 40 + i * 30, width: 66, height: 26, rx: 3 }, vg); txt(vg, 53 + j * 70, 57 + i * 30, v, 'n-small', { 'text-anchor': 'middle' }); }));
        txt(vg, 10, 160, 'fit  w_saree · c_silk + b + b′ ≈ log 4 ≈ 1.386', 'n-label');
        txt(vg, 10, 184, 'one equation per non-zero cell of X', 'n-small');
      }, count: 'GloVe: w · c + biases ≈ <b>log X</b>', key: [['signal', 'Blue cell: X(saree, silk) = 4']] },
    { draw() {
        const S = 40, O = [40, 200];
        const P = { man: [1, 1], woman: [1, 3], king: [4, 1], queen: [4, 3] };
        svg('line', { class: 'axis', x1: O[0], y1: O[1], x2: O[0] + 5.5 * S, y2: O[1] }, vg); svg('line', { class: 'axis', x1: O[0], y1: O[1], x2: O[0], y2: O[1] - 4.5 * S }, vg);
        const p = w => [O[0] + P[w][0] * S, O[1] - P[w][1] * S];
        arrow(vg, 'wv', ...p('man'), ...p('woman'), 'w3'); arrow(vg, 'wv', ...p('king'), ...p('queen'), 'w3');
        arrow(vg, 'wv', ...p('man'), ...p('king'), 'w1', true);
        Object.keys(P).forEach(w => { const [x, y] = p(w); svg('circle', { class: 'pt', cx: x, cy: y, r: 6, style: 'fill:var(--' + (w === 'queen' ? 'w2' : 'w1') + ')' }, vg); txt(vg, x + 9, y + 4, w, 'n-small'); });
        txt(vg, 10, 238, 'king − man + woman = [4, 3] = queen', 'n-label');
      }, count: 'king − man + woman = <b>queen</b>', key: [['w3', 'Purple: the same arrow, man → woman and king → queen'], ['w1', 'Blue dashed: man → king', true], ['w2', 'Orange: the answer']] },
    { draw() {
        const S = 40, O = [40, 220];
        const P = { account: [4, 1], cash: [4.5, 0.5], loan: [3.5, 1.8], river: [1, 4], water: [0.5, 4.5], Sabarmati: [1.2, 4.2] };
        svg('line', { class: 'axis', x1: O[0], y1: O[1], x2: O[0] + 5.5 * S, y2: O[1] }, vg); svg('line', { class: 'axis', x1: O[0], y1: O[1], x2: O[0], y2: O[1] - 5 * S }, vg);
        Object.keys(P).forEach(w => { const c = P[w][1] > 3 ? 'w3' : 'w1'; svg('circle', { class: 'pt', cx: O[0] + P[w][0] * S, cy: O[1] - P[w][1] * S, r: 5, style: 'fill:var(--' + c + ')' }, vg); txt(vg, O[0] + P[w][0] * S + 7, O[1] - P[w][1] * S + 4, w, 'n-small'); });
        arrow(vg, 'wv', O[0], O[1], O[0] + 2.6 * S, O[1] - 2.6 * S, 'w2');
        txt(vg, O[0] + 2.6 * S + 8, O[1] - 2.6 * S, 'bank (static)', 'n-label', { style: 'fill:var(--w2)' });
        txt(vg, 160, 236, 'one vector, halfway between', 'n-small');
      }, count: 'Static "bank": <b>one vector</b>, two meanings', key: [['w1', 'Blue: money words'], ['w3', 'Purple: river words'], ['w2', 'Orange: the single static vector for bank']] }
  ];
  function renderWv(i) { clear(vg); WVS[i].draw(); $('#wv-count').innerHTML = WVS[i].count; $('#wv-key').innerHTML = keyHTML(WVS[i].key); }
  renderWv(0);
  Path.scrolly($('#wv-scrolly'), i => renderWv(i));

  /* ======================================================
     4. Bank card lab
     ====================================================== */
  const BW = { account: [4, 1], cash: [4.5, 0.5], loan: [3.5, 1.8], river: [1, 4], water: [0.5, 4.5], Sabarmati: [1.2, 4.2], flooded: [0.8, 3.8] };
  const STATIC = [2.6, 2.6];
  const SENTS = { s1: ['account'], s2: ['loan', 'cash'], s3: ['Sabarmati'], s4: ['river', 'flooded'] };
  const contextual = s => { const c = SENTS[s]; const m = [0, 1].map(k => c.reduce((t, w) => t + BW[w][k], 0) / c.length); return [0, 1].map(k => 0.3 * STATIC[k] + 0.7 * m[k]); };
  window.L2.contextual = contextual;
  const BK = $('#bk-svg');
  arrowDefs(BK, 'bk');
  const kg = svg('g', {}, BK);
  const BX = x => 30 + x * 52, BY = y => 290 - y * 52;
  let bs = 's1', bm = 'static';
  function renderBank() {
    clear(kg);
    svg('line', { class: 'axis', x1: BX(0), y1: BY(0), x2: BX(5.4), y2: BY(0) }, kg);
    svg('line', { class: 'axis', x1: BX(0), y1: BY(0), x2: BX(0), y2: BY(5.2) }, kg);
    Object.keys(BW).forEach(w => {
      const c = BW[w][1] > 3 ? 'w3' : 'w1';
      const used = SENTS[bs].includes(w);
      if (used) svg('circle', { cx: BX(BW[w][0]), cy: BY(BW[w][1]), r: 11, style: 'fill:none;stroke:var(--ink);stroke-width:1.5' }, kg);
      svg('circle', { class: 'pt', cx: BX(BW[w][0]), cy: BY(BW[w][1]), r: 6, style: 'fill:var(--' + c + ')' }, kg);
      txt(kg, BX(BW[w][0]) + 12, BY(BW[w][1]) + 4, w, 'n-small');
    });
    const v = bm === 'static' ? STATIC : contextual(bs);
    arrow(kg, 'bk', BX(0), BY(0), BX(v[0]), BY(v[1]), 'w2');
    txt(kg, BX(v[0]) + 8, BY(v[1]) - 8, 'bank', 'n-label', { style: 'fill:var(--w2)' });
    const ca = cos(v, BW.account), cr = cos(v, BW.river);
    $('#bk-v').textContent = vfmt(v);
    $('#bk-acc').textContent = fmt(ca, 3);
    $('#bk-riv').textContent = fmt(cr, 3);
    const V = $('#bk-verdict');
    const money = bs === 's1' || bs === 's2';
    if (bm === 'static') { V.className = 'verdict bad'; V.textContent = 'Static: the same vector in every sentence, cosine ' + fmt(ca, 3) + ' with both account and river. It cannot tell which bank this sentence means.'; V.dataset.state = 'static'; }
    else {
      const right = money ? ca > cr : cr > ca;
      V.className = 'verdict ' + (right ? 'ok' : 'bad');
      V.textContent = 'Contextual: the vector moved towards the ' + (ca > cr ? 'money' : 'river') + ' words (cos with ' + (ca > cr ? 'account ' + fmt(ca, 3) : 'river ' + fmt(cr, 3)) + '). That is the right meaning for this sentence.';
      V.dataset.state = ca > cr ? 'money' : 'river';
    }
  }
  seg($('#bk-s'), v => { bs = v; renderBank(); })('s1');
  seg($('#bk-mode'), v => { bm = v; renderBank(); })('static');
})();
