/* NLP Lecture 4: query-key-value scene, attention calculator, matrix and scaling scene, matrix lab */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fx = (v, d) => (Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d);
  const f3 = v => fx(v, 3);
  const vec = (v, d) => '[' + v.map(x => fx(x, d)).join(', ') + ']';
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const softmax = s => { const m = Math.max(...s); const e = s.map(x => Math.exp(x - m)); const t = e.reduce((a, b) => a + b, 0); return e.map(x => x / t); };
  /* softmax(Q Kᵀ / √dk) V for small matrices given as arrays of rows */
  /* 0.00034 -> "3.4 × 10⁻⁴" with Unicode superscripts */
  const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  const sci = x => { const [m, e] = x.toExponential(1).split('e'); return m + ' × 10' + e.replace('+', '').split('').map(c => SUP[c]).join(''); };
  function attention(Q, K, V, scale) {
    const dk = K[0].length;
    const S = Q.map(q => K.map(k => dot(q, k)));
    const Ss = S.map(r => r.map(x => scale ? x / Math.sqrt(dk) : x));
    const A = Ss.map(softmax);
    const O = A.map(a => V[0].map((_, c) => a.reduce((t, w, j) => t + w * V[j][c], 0)));
    return { S, Ss, A, O };
  }
  window.L4 = { softmax, attention, dot };
  const soft = c => 'fill:var(--' + c + '-soft);stroke:var(--' + c + ')';
  function arrowDefs(root, id) {
    const defs = svg('defs', {}, root);
    ['w1', 'w2', 'w3', 'w4', 'wbase'].forEach(c => {
      const m = svg('marker', { id: id + '-' + c, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
      svg('path', { d: 'M0 0 L10 5 L0 10 z', style: 'fill:var(--' + c + ')' }, m);
    });
  }
  const arrow = (g, id, x1, y1, x2, y2, c, dash) => svg('line', { x1, y1, x2, y2, style: 'stroke:var(--' + c + ');stroke-width:2' + (dash ? ';stroke-dasharray:5 4' : ''), 'marker-end': 'url(#' + id + '-' + c + ')' }, g);
  const box = (g, x, y, w, h, label, st, cls) => {
    svg('rect', { class: 'cell' + (cls ? ' ' + cls : ''), x, y, width: w, height: h, rx: 6, style: st || '' }, g);
    if (label !== undefined && label !== null) txt(g, x + w / 2, y + h / 2 + 4, label, 'n-small', { 'text-anchor': 'middle' });
  };

  /* ---------- the toy sentence (4 features: clothing item, does the action, small grammar word, action word) ---------- */
  const WORDS = ['the', 'blouse', 'that', 'came', 'with', 'the', 'saree', 'was', 'torn'];
  const KEYS = { the: [0, 0, 1, 0], blouse: [1, 1, 0, 0], that: [0, 0, 1, 0.5], came: [0, 0.5, 0, 1], with: [0, 0, 1, 0], saree: [1, 0, 0, 0], was: [0, 0.5, 0.5, 1], torn: [0.5, 0, 0, 1] };
  const QUERIES = { torn: [2, 2, 0, 0], was: [1, 2, 0, 0], saree: [0, 0, 2, 0] };
  const VAL = w => (w === 'blouse' ? [1, 0, 0] : (w === 'saree' ? [0, 1, 0] : [0, 0, 1]));
  /* raw scores for a query; dk is the pretend key length (scores grow like √dk) */
  function toy(qw, dk, scale) {
    const raw = WORDS.map(w => dot(QUERIES[qw], KEYS[w]) * Math.sqrt(dk / 4));
    const s = raw.map(x => scale ? x / Math.sqrt(dk) : x);
    const a = softmax(s);
    const out = [0, 1, 2].map(c => a.reduce((t, w, j) => t + w * VAL(WORDS[j])[c], 0));
    return { raw, s, a, out };
  }
  window.L4.toy = toy;
  const T4 = toy('torn', 4, true);
  const kstr = k => '[' + k.join(', ') + ']';

  /* ======================================================
     1. Query, key, value scene
     ====================================================== */
  const QK = $('#qk');
  arrowDefs(QK, 'qk');
  const qg = svg('g', {}, QK);
  /* one row per word: columns appear as the scene goes on */
  function rows(cols, hi) {
    const head = { key: 'key k', score: 'q · k', scaled: '÷ √4', weight: 'weight', value: 'value v' };
    const X = { key: 66, score: 150, scaled: 190, weight: 228, value: 228 };
    txt(qg, 58, 14, 'word', 'n-tiny', { 'text-anchor': 'end' });
    cols.forEach(c => { if (head[c]) txt(qg, X[c], 14, head[c], 'n-tiny'); });
    WORDS.forEach((w, i) => {
      const y = 22 + i * 24;
      const on = hi && hi.includes(w);
      if (on) svg('rect', { x: 2, y, width: 356, height: 21, rx: 4, style: 'fill:var(--signal-soft)' }, qg);
      txt(qg, 58, y + 15, w, w === 'torn' ? 'n-label' : 'n-small', { 'text-anchor': 'end', style: w === 'torn' ? 'fill:var(--story)' : '' });
      cols.forEach(c => {
        if (c === 'key') txt(qg, X.key, y + 15, kstr(KEYS[w]), 'n-tiny', { style: 'fill:var(--w2)' });
        if (c === 'score') txt(qg, X.score, y + 15, cols.includes('?') ? '?' : String(T4.raw[i]), 'n-small');
        if (c === 'scaled') txt(qg, X.scaled, y + 15, String(T4.s[i]), 'n-small');
        if (c === 'weight') {
          svg('rect', { x: X.weight, y: y + 4, width: Math.max(2, T4.a[i] * 250), height: 13, rx: 3, style: 'fill:var(--w4)' }, qg);
          txt(qg, X.weight + Math.max(2, T4.a[i] * 250) + 4, y + 15, f3(T4.a[i]), 'n-tiny');
        }
        if (c === 'value') txt(qg, X.value, y + 15, kstr(VAL(w)), 'n-tiny', { style: 'fill:var(--w3)' });
      });
    });
  }
  function chipLine(words, y, hiIdx) {
    let x = 8;
    words.forEach((w, i) => {
      const wd = 12 + w.length * 7.2;
      svg('rect', { class: 'chip', x, y, width: wd, height: 24, rx: 6, style: i === hiIdx ? soft('story') : '' }, qg);
      txt(qg, x + wd / 2, y + 16, w, 'n-small', { 'text-anchor': 'middle' });
      x += wd + 6;
    });
  }
  const QKS = [
    { draw() {
        chipLine(WORDS.slice(0, 5), 60, -1); chipLine(WORDS.slice(5), 100, 3);
        txt(qg, 10, 170, '"torn" asks: what was torn?', 'n-label');
        txt(qg, 10, 196, 'It will look at all nine words at once.', 'n-small');
      }, count: 'One word, <b>torn</b>, asks a question', key: [['story', 'Orange: the word that asks']] },
    { draw() {
        box(qg, 20, 100, 80, 40, 'x (torn)', soft('story'));
        [['q', 'W_Q', 'w1', 40], ['k', 'W_K', 'w2', 120], ['v', 'W_V', 'w3', 200]].forEach(([n, m, c, y]) => {
          arrow(qg, 'qk', 102, 120, 236, y + 18, c);
          box(qg, 240, y, 110, 36, n + ' = x ' + m, 'fill:var(--panel);stroke:var(--' + c + ')');
        });
        txt(qg, 250, 34, 'what I look for', 'n-tiny'); txt(qg, 250, 114, 'what I offer', 'n-tiny'); txt(qg, 250, 194, 'what I hand over', 'n-tiny');
      }, count: 'Every word makes <b>q</b>, <b>k</b> and <b>v</b>', key: [['w1', 'Blue: query'], ['w2', 'Orange: key'], ['w3', 'Purple: value']] },
    { draw() {
        const q = QUERIES.torn, k = KEYS.blouse;
        txt(qg, 10, 46, 'q (torn)', 'n-label'); txt(qg, 10, 96, 'k (blouse)', 'n-label'); txt(qg, 10, 146, 'q × k', 'n-label');
        q.forEach((v, j) => {
          box(qg, 110 + j * 58, 28, 50, 26, String(v), 'fill:var(--panel);stroke:var(--w1)');
          box(qg, 110 + j * 58, 78, 50, 26, String(k[j]), 'fill:var(--panel);stroke:var(--w2)');
          box(qg, 110 + j * 58, 128, 50, 26, String(v * k[j]), v * k[j] ? 'fill:var(--signal-soft);stroke:var(--signal)' : '');
        });
        txt(qg, 10, 196, 'score = 2 + 2 + 0 + 0 = 4', 'n-label');
        txt(qg, 10, 220, 'features: clothing, doer, grammar word, action', 'n-tiny');
      }, count: 'q · k(blouse) = <b>4</b>', key: [['w1', 'Blue: the query of torn'], ['w2', 'Orange: the key of blouse'], ['signal', 'Blue fill: features that match']] },
    { draw() { rows(['key', 'score', '?'], ['torn']); }, count: 'Highest score: <b>?</b>', key: [['w2', 'Orange: each word\'s key'], ['story', 'Orange word: the query word']] },
    { draw() { rows(['key', 'score'], ['blouse', 'saree']); }, count: 'Scores: blouse <b>4</b>, saree <b>2</b>', key: [['w2', 'Orange: keys'], ['signal', 'Blue rows: the two nouns, blouse ahead']] },
    { draw() { rows(['key', 'score', 'scaled'], ['blouse']); }, count: 'Divide by √4 = 2: blouse <b>2</b>', key: [['w2', 'Orange: keys'], ['signal', 'Blue row: the top score']] },
    { draw() { rows(['score', 'weight'], ['blouse']); }, count: 'Softmax: blouse <b>' + f3(T4.a[1]) + '</b>, saree ' + f3(T4.a[6]), key: [['w4', 'Pink bar: attention weight, all nine add up to 1']] },
    { draw() { rows(['score', 'value'], []); txt(qg, 356, 14, 'output = ?', 'n-label', { 'text-anchor': 'end' }); }, count: 'Output of torn: <b>?</b>', key: [['w3', 'Purple: values, [blouse, saree, rest]']] },
    { draw() {
        txt(qg, 10, 30, 'output = Σ weight × value', 'n-label');
        const parts = [['blouse', T4.out[0], 'w1'], ['saree', T4.out[1], 'w2'], ['everything else', T4.out[2], 'wbase']];
        let x = 20;
        parts.forEach(([n, v, c]) => { svg('rect', { x, y: 60, width: v * 320, height: 40, style: 'fill:var(--' + c + ')' }, qg); x += v * 320; });
        parts.forEach(([n, v, c], i) => { svg('rect', { x: 20, y: 130 + i * 30, width: 14, height: 14, rx: 2, style: 'fill:var(--' + c + ')' }, qg); txt(qg, 42, 142 + i * 30, n + ': ' + f3(v), 'n-label'); });
        txt(qg, 10, 236, 'torn now carries far more blouse than saree', 'n-small');
      }, count: 'Output <b>' + vec(T4.out, 3) + '</b>', key: [['w1', 'Blue: blouse information'], ['w2', 'Orange: saree information'], ['wbase', 'Grey: everything else']] },
    { draw() {
        const m = (x, y, w, h, l, s, c) => { svg('rect', { x, y, width: w, height: h, rx: 4, style: 'fill:var(--panel-2);stroke-width:2;stroke:var(--' + c + ')' }, qg); txt(qg, x + w / 2, y + h / 2 + 4, l, 'n-label', { 'text-anchor': 'middle' }); txt(qg, x + w / 2, y + h + 14, s, 'n-tiny', { 'text-anchor': 'middle' }); };
        m(6, 70, 40, 80, 'Q', 'n × dₖ', 'w1'); txt(qg, 52, 114, '×', 'n-label');
        m(62, 90, 80, 40, 'Kᵀ', 'dₖ × n', 'w2'); txt(qg, 148, 114, '=', 'n-label');
        m(160, 70, 80, 80, 'QKᵀ', 'n × n', 'w4'); txt(qg, 246, 114, '×', 'n-label');
        m(258, 70, 34, 80, 'V', 'n × dᵥ', 'w3'); txt(qg, 296, 114, '→', 'n-label');
        m(312, 70, 34, 80, 'out', 'n × dᵥ', 'signal');
        txt(qg, 180, 36, 'softmax(QKᵀ / √dₖ) V', 'n-label', { 'text-anchor': 'middle' });
        txt(qg, 160, 200, 'softmax on each row of QKᵀ / √dₖ', 'n-tiny');
        txt(qg, 10, 232, 'all words in one go: no waiting', 'n-small');
      }, count: '<b>softmax(QKᵀ / √dₖ) V</b> for all words at once', key: [['w1', 'Blue: queries'], ['w2', 'Orange: keys'], ['w4', 'Pink: scores and weights, n × n'], ['w3', 'Purple: values']] }
  ];
  function renderQk(i) { clear(qg); QKS[i].draw(); $('#qk-count').innerHTML = QKS[i].count; $('#qk-key').innerHTML = keyHTML(QKS[i].key); }
  renderQk(0);
  Path.scrolly($('#qk-scrolly'), i => renderQk(i));

  /* ======================================================
     2. Attention calculator lab
     ====================================================== */
  const AC = $('#ac-svg');
  const ag = svg('g', {}, AC);
  let aq = 'torn', ascale = 'on';
  function renderCalc() {
    const dk = Math.pow(2, +$('#ac-dk').value);
    $('#ac-dkv').textContent = dk;
    const r = toy(aq, dk, ascale === 'on');
    clear(ag);
    txt(ag, 80, 12, 'score used', 'n-tiny', { 'text-anchor': 'end' });
    txt(ag, 88, 12, 'attention weight', 'n-tiny');
    let top = 0; r.a.forEach((w, i) => { if (w > r.a[top] + 1e-12) top = i; });
    WORDS.forEach((w, i) => {
      const y = 18 + i * 20;
      txt(ag, 46, y + 13, w, w === aq ? 'n-label' : 'n-small', { 'text-anchor': 'end', style: w === aq ? 'fill:var(--story)' : '' });
      txt(ag, 80, y + 13, fx(r.s[i], 2), 'n-tiny', { 'text-anchor': 'end' });
      const bw = Math.max(1.5, r.a[i] * 210);
      svg('rect', { x: 88, y: y + 3, width: bw, height: 13, rx: 3, style: 'fill:var(--w4)' + (i === top ? ';stroke:var(--ink);stroke-width:1.2' : '') }, ag);
      txt(ag, 92 + bw, y + 13, f3(r.a[i]), 'n-tiny');
    });
    const sum = r.a.reduce((a, b) => a + b, 0);
    $('#ac-top').textContent = WORDS[top];
    $('#ac-w').textContent = f3(r.a[top]);
    $('#ac-sum').textContent = f3(sum);
    $('#ac-out').textContent = vec(r.out, 3);
    const sharp = r.a[top] > 0.95;
    $('#ac-key').innerHTML = keyHTML([['w4', 'Pink bar: attention weight of the query word "' + aq + '"'], ['story', 'Orange word: the word that asks'],
      ['', ascale === 'on' ? 'Scores divided by √' + dk + ' = ' + fx(Math.sqrt(dk), 2) : 'Raw scores, not divided']]);
    const V = $('#ac-verdict');
    V.dataset.state = sharp ? 'sharp' : 'soft';
    V.className = 'verdict ' + (sharp ? 'bad' : 'ok');
    V.textContent = sharp
      ? 'Too sharp: "' + WORDS[top] + '" takes ' + f3(r.a[top]) + ' of the attention and the other words almost nothing. Softmax gradients are tiny here, so the model cannot learn to look elsewhere. Turn scaling on.'
      : 'Soft: the largest weight is ' + f3(r.a[top]) + ' on "' + WORDS[top] + '", and the other words still get a share. Softmax is in its useful range.';
  }
  $('#ac-dk').addEventListener('input', renderCalc);
  seg($('#ac-scale'), v => { ascale = v; renderCalc(); })('on');
  seg($('#ac-q'), v => { aq = v; renderCalc(); })('torn');

  /* ======================================================
     3. Matrices and √dk scene
     ====================================================== */
  const SC = $('#sc');
  arrowDefs(SC, 'sc');
  const sg = svg('g', {}, SC);
  const PQ = [[1, 0], [0, 1]], PV = [[1, 2], [3, 4]];
  const PR = attention(PQ, PQ, PV, true);
  /* a 2 x 2 (or r x c) matrix drawn as cells */
  function mat(x, y, M, label, c, d, hiDiag) {
    txt(sg, x, y - 6, label, 'n-label');
    M.forEach((row, i) => row.forEach((v, j) => {
      const st = hiDiag && i === j ? soft('signal') : 'fill:var(--panel);stroke:var(--' + c + ')';
      svg('rect', { x: x + j * 46, y: y + i * 30, width: 44, height: 28, rx: 3, style: st }, sg);
      txt(sg, x + j * 46 + 22, y + i * 30 + 18, typeof v === 'string' ? v : fx(v, d), 'n-small', { 'text-anchor': 'middle' });
    }));
  }
  function wbars(x, y, ws, c, title) {
    txt(sg, x, y - 8, title, 'n-label');
    ws.forEach((w, i) => {
      svg('rect', { x, y: y + i * 26, width: Math.max(1.5, w * 140), height: 18, rx: 3, style: 'fill:var(--' + c + ')' }, sg);
      txt(sg, x + Math.max(1.5, w * 140) + 4, y + i * 26 + 13, w > 0.001 ? f3(w) : sci(w), 'n-tiny');
    });
  }
  const SH = softmax([16, 8, 0]), SS = softmax([2, 1, 0]);
  const SCS = [
    { draw() { mat(20, 40, PQ, 'Q', 'w1', 0); mat(130, 40, PQ, 'K', 'w2', 0); mat(240, 40, PV, 'V', 'w3', 0); txt(sg, 20, 150, 'dₖ = 2, two words', 'n-label'); txt(sg, 20, 176, 'row i belongs to word i', 'n-small'); },
      count: 'Q = K = I, V = [[1, 2], [3, 4]]', key: [['w1', 'Blue: queries'], ['w2', 'Orange: keys'], ['w3', 'Purple: values']] },
    { draw() { mat(20, 40, PQ, 'Q', 'w1', 0); mat(130, 40, PQ, 'Kᵀ', 'w2', 0); mat(240, 40, PR.S, 'QKᵀ', 'w4', 0, true); txt(sg, 20, 150, 'entry (i, j) = query i · key j', 'n-label'); },
      count: 'QKᵀ = <b>[[1, 0], [0, 1]]</b>', key: [['w4', 'Pink: score matrix, n × n'], ['signal', 'Blue cells: each word matches itself']] },
    { draw() { mat(20, 40, PR.S, 'QKᵀ', 'w4', 0); txt(sg, 125, 72, '÷ √2', 'n-label'); mat(190, 40, PR.Ss, 'scaled', 'w4', 3, true); },
      count: 'Scaled: <b>0.707</b> on the diagonal', key: [['w4', 'Pink: scores'], ['signal', 'Blue cells: 1 / 1.414']] },
    { draw() { mat(20, 40, PR.Ss, 'scaled', 'w4', 3); txt(sg, 125, 72, 'softmax', 'n-label'); mat(190, 40, [['?', '?'], ['?', '?']], 'weights', 'w4', 0); },
      count: 'Row 1 weights: <b>?</b>', key: [['w4', 'Pink: scores, then weights']] },
    { draw() { mat(20, 40, PR.Ss, 'scaled', 'w4', 3); txt(sg, 125, 72, 'softmax', 'n-label'); mat(190, 40, PR.A, 'weights A', 'w4', 2, true); txt(sg, 190, 128, 'each row adds up to 1', 'n-small'); },
      count: 'A = <b>[[0.67, 0.33], [0.33, 0.67]]</b>', key: [['w4', 'Pink: weights'], ['signal', 'Blue: each word mostly on itself']] },
    { draw() { mat(10, 40, PR.A, 'A', 'w4', 2); txt(sg, 108, 72, '×', 'n-label'); mat(124, 40, PV, 'V', 'w3', 0); txt(sg, 222, 72, '=', 'n-label'); mat(240, 40, PR.O, 'output', 'signal', 2);
        txt(sg, 10, 150, 'row 1: 0.67 × [1, 2] + 0.33 × [3, 4]', 'n-small'); txt(sg, 10, 172, 'row 2: 0.33 × [1, 2] + 0.67 × [3, 4]', 'n-small'); },
      count: 'Output <b>[[' + vec(PR.O[0], 2).slice(1, -1) + '], [' + vec(PR.O[1], 2).slice(1, -1) + ']]</b>', key: [['w4', 'Pink: weights'], ['w3', 'Purple: values'], ['signal', 'Blue: one blended vector per word']] },
    { draw() {
        txt(sg, 10, 24, 'typical size of q · k = √dₖ', 'n-label');
        [[4, 'w1'], [64, 'w2'], [512, 'w3']].forEach(([d, c], i) => {
          const y = 50 + i * 56, s = Math.sqrt(d);
          txt(sg, 80, y + 18, 'dₖ = ' + d, 'n-label', { 'text-anchor': 'end' });
          svg('rect', { x: 90, y, width: s * 10, height: 26, rx: 3, style: 'fill:var(--' + c + ')' }, sg);
          txt(sg, 96 + s * 10, y + 18, fx(s, 1), 'n-label');
        });
      }, count: 'Scores grow like <b>√dₖ</b>: 2, 8, 22.6', key: [['w1', 'Blue: dₖ = 4'], ['w2', 'Orange: dₖ = 64'], ['w3', 'Purple: dₖ = 512']] },
    { draw() { txt(sg, 10, 40, 'dₖ = 64, raw scores [16, 8, 0]', 'n-label'); ['16', '8', '0'].forEach((s, i) => { box(sg, 20 + i * 70, 70, 60, 30, s); box(sg, 20 + i * 70, 140, 60, 30, '?'); }); txt(sg, 10, 130, 'softmax without scaling:', 'n-small'); },
      count: 'Weight of word 1 without scaling: <b>?</b>', key: [['wbase', 'Grey: unknown weights, guess first']] },
    { draw() {
        wbars(14, 40, SH, 'bad', 'not scaled [16, 8, 0]');
        txt(sg, 14, 136, 'slope p(1 − p) = ' + fx(SH[0] * (1 - SH[0]), 5), 'n-small', { style: 'fill:var(--bad)' });
        wbars(190, 40, SS, 'ok', '÷ 8: [2, 1, 0]');
        txt(sg, 190, 136, 'slope p(1 − p) = ' + f3(SS[0] * (1 - SS[0])), 'n-small', { style: 'fill:var(--ok)' });
        txt(sg, 14, 200, 'same ranking, but only one side can still learn', 'n-small');
      }, count: 'Slope <b class="bad-t">0.00034</b> against <b class="ok-t">0.223</b>', key: [['bad', 'Red: too sharp, gradients vanish'], ['ok', 'Green: scaled, softmax stays soft']] },
    { draw() {
        const steps = ['MatMul', 'Scale', 'Mask', 'SoftMax', 'MatMul'];
        steps.forEach((s, i) => {
          const y = 196 - i * 40;
          svg('rect', { class: 'cell', x: 110, y, width: 100, height: 28, rx: 6, style: s === 'Mask' ? 'stroke-dasharray:4 3' : (i === 4 ? soft('signal') : '') }, sg);
          txt(sg, 160, y + 18, s + (s === 'Mask' ? ' (opt.)' : ''), 'n-small', { 'text-anchor': 'middle' });
          if (i < 4) arrow(sg, 'sc', 160, y - 1, 160, y - 10, 'wbase');
        });
        arrow(sg, 'sc', 130, 246, 130, 226, 'w1'); txt(sg, 116, 244, 'Q', 'n-label', { 'text-anchor': 'end' });
        arrow(sg, 'sc', 190, 246, 190, 226, 'w2'); txt(sg, 198, 244, 'K', 'n-label');
        svg('path', { d: 'M260 246 V48 H213', style: 'fill:none;stroke:var(--w3);stroke-width:2', 'marker-end': 'url(#sc-w3)' }, sg); txt(sg, 266, 240, 'V', 'n-label');
        /* a small causal mask */
        txt(sg, 280, 150, 'mask', 'n-tiny');
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { svg('rect', { class: 'cell', x: 280 + j * 22, y: 156 + i * 22, width: 20, height: 20, rx: 2, style: j > i ? 'fill:var(--panel-2);stroke-dasharray:3 2' : '' }, sg); txt(sg, 290 + j * 22, 170 + i * 22, j > i ? '−∞' : 's', 'n-tiny', { 'text-anchor': 'middle' }); }
        txt(sg, 8, 30, 'Vaswani et al. 2017, figure 2 (left)', 'n-tiny');
      }, count: 'MatMul, Scale, <b>Mask</b>, SoftMax, MatMul', key: [['w1', 'Blue: Q'], ['w2', 'Orange: K'], ['w3', 'Purple: V enters last'], ['wbase', 'Dashed: optional mask, −∞ gives weight 0', true]] }
  ];
  function renderSc(i) { clear(sg); SCS[i].draw(); $('#sc-count').innerHTML = SCS[i].count; $('#sc-key').innerHTML = keyHTML(SCS[i].key); }
  renderSc(0);
  Path.scrolly($('#sc-scrolly'), i => renderSc(i));

  /* ======================================================
     4. Matrix lab
     ====================================================== */
  const PRESETS = {
    plan: { Q: [[1, 0], [0, 1]], K: [[1, 0], [0, 1]], V: [[1, 2], [3, 4]] },
    equal: { Q: [[1, 0], [0, 1]], K: [[1, 1], [1, 1]], V: [[1, 2], [3, 4]] },
    cross: { Q: [[0, 1], [1, 0]], K: [[1, 0], [0, 1]], V: [[1, 2], [3, 4]] }
  };
  let mscale = 'on';
  const cellIds = m => [0, 1].map(i => [0, 1].map(j => '#mx-' + m + i + j));
  const read = m => cellIds(m).map(r => r.map(id => { const v = parseFloat($(id).value); return isFinite(v) ? v : 0; }));
  function renderMat() {
    const Q = read('q'), K = read('k'), V = read('v');
    const r = attention(Q, K, V, mscale === 'on');
    const row = (label, M, d, cls) => '<tr><td class="lbl">' + label + '</td>' + M.map(x => '<td' + (cls ? cls(x) : '') + '>' + vec(x, d) + '</td>').join('') + '</tr>';
    const zeroCls = a => (Math.min(...a) < 0.01 ? ' class="zero"' : '');
    $('#mx-tab').innerHTML = '<tr><th>step</th><th>word 1</th><th>word 2</th></tr>' +
      row('QKᵀ', r.S, 2) + row(mscale === 'on' ? '÷ √2' : 'not scaled', r.Ss, 3) + row('softmax', r.A, 3, zeroCls) + row('× V', r.O, 2);
    $('#mx-o1').textContent = vec(r.O[0], 2);
    $('#mx-o2').textContent = vec(r.O[1], 2);
    const collapsed = r.A.some(a => Math.min(...a) < 0.01);
    const equal = r.A.every(a => Math.abs(a[0] - 0.5) < 1e-9);
    const ins = $('#mx-insight');
    ins.dataset.state = collapsed ? 'collapsed' : (equal ? 'equal' : 'mixed');
    ins.innerHTML = collapsed ? 'A weight has fallen below 0.01 (red cell): softmax has become a hard choice and its gradient is almost 0.'
      : equal ? 'Every weight is 0.5: the keys cannot be told apart, so each output is the plain average of the values, <b>' + vec(r.O[0], 2) + '</b>.'
      : 'Word 1 gives <b>' + f3(r.A[0][0]) + '</b> to itself and <b>' + f3(r.A[0][1]) + '</b> to word 2; each row of weights adds up to 1.';
    $('#mx-key').innerHTML = keyHTML([['bad', 'Red cell: a weight below 0.01, attention collapsed'], ['', 'Rows: one query each; softmax works along a row']]);
  }
  function loadPreset(p) {
    const P = PRESETS[p];
    ['q', 'k', 'v'].forEach(m => cellIds(m).forEach((r, i) => r.forEach((id, j) => { $(id).value = P[m.toUpperCase()][i][j]; })));
    renderMat();
  }
  ['q', 'k', 'v'].forEach(m => cellIds(m).forEach(r => r.forEach(id => $(id).addEventListener('input', renderMat))));
  seg($('#mx-scale'), v => { mscale = v; renderMat(); })('on');
  seg($('#mx-preset'), loadPreset)('plan');
})();
