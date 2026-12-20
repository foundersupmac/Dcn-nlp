/* NLP Lecture 1: bag-of-words scene, shaker lab, n-gram scene, bigram lab */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fmt = (x, d) => Number(x.toFixed(d)).toLocaleString('en-US', { maximumFractionDigits: d });
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; };
  const tokens = s => (s.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []);

  /* bag-of-words: shared vocabulary in order of first use, and count vectors */
  function bow(a, b) {
    const ta = tokens(a), tb = tokens(b), vocab = [];
    ta.concat(tb).forEach(w => { if (!vocab.includes(w)) vocab.push(w); });
    const cnt = t => vocab.map(v => t.filter(x => x === v).length);
    const va = cnt(ta), vb = cnt(tb);
    const dot = va.reduce((s, x, i) => s + x * vb[i], 0);
    const na = Math.sqrt(va.reduce((s, x) => s + x * x, 0)), nb = Math.sqrt(vb.reduce((s, x) => s + x * x, 0));
    const cos = na && nb ? dot / (na * nb) : null;
    return { ta, tb, vocab, va, vb, dot, cos, typesA: new Set(ta).size };
  }

  /* bigram model with <s> and </s>; words matched without case */
  function bigram(lines) {
    const sents = lines.map(l => (l.match(/[\p{L}\p{N}']+/gu) || [])).filter(t => t.length);
    const show = {}, types = [];
    sents.forEach(t => t.forEach(w => { const k = w.toLowerCase(); if (!(k in show)) { show[k] = w; types.push(k); } }));
    const C1 = {}, C2 = {};
    sents.forEach(t => {
      const seq = ['<s>'].concat(t.map(w => w.toLowerCase()), ['</s>']);
      for (let i = 0; i < seq.length - 1; i++) {
        C1[seq[i]] = (C1[seq[i]] || 0) + 1;
        const k = seq[i] + ' ' + seq[i + 1];
        C2[k] = (C2[k] || 0) + 1;
      }
    });
    const V = types.length + 1; /* every word type that can come next, plus </s> */
    const prob = (p, n, add1) => {
      const c = C2[p + ' ' + n] || 0, cp = C1[p] || 0;
      return add1 ? [c + 1, cp + V] : [c, cp];
    };
    return { sents, show, types, C1, C2, V, prob, rows: ['<s>'].concat(types), cols: types.concat(['</s>']) };
  }
  function scoreSentence(M, sentence, add1) {
    const t = (sentence.match(/[\p{L}\p{N}']+/gu) || []).map(w => w.toLowerCase());
    const seq = ['<s>'].concat(t, ['</s>']);
    const oov = t.filter(w => !M.types.includes(w));
    let num = 1, den = 1;
    const factors = [];
    for (let i = 0; i < seq.length - 1; i++) {
      const p = seq[i], n = seq[i + 1];
      if (oov.includes(p) || oov.includes(n)) { factors.push({ p, n, f: null }); num = 0; continue; }
      const f = M.prob(p, n, add1);
      factors.push({ p, n, f });
      if (f[1] === 0) { num = 0; } else { num *= f[0]; den *= f[1]; }
      const g = gcd(num, den); num /= g; den /= g;
    }
    const P = num === 0 ? 0 : num / den;
    const N = seq.length - 1;
    const pp = P > 0 ? Math.pow(P, -1 / N) : Infinity;
    return { seq, factors, num, den, P, N, pp, oov };
  }
  window.L1 = { bow, bigram, scoreSentence };

  /* ======================================================
     1. Bag-of-words scene
     ====================================================== */
  const BOW = $('#bow');
  const bg = svg('g', {}, BOW);
  const CW = 46, X0 = 66;
  function sentence(y, label, s, cls) {
    txt(bg, 8, y, label, 'n-label');
    txt(bg, X0, y, s, cls || 'n-label');
  }
  function vocabRow(words, y) {
    txt(bg, 8, y + 16, 'vocab', 'n-small');
    words.forEach((w, i) => {
      svg('rect', { class: 'chip', x: X0 + i * CW + 2, y, width: CW - 4, height: 24, rx: 6 }, bg);
      txt(bg, X0 + i * CW + CW / 2, y + 16, w, 'n-small', { 'text-anchor': 'middle' });
    });
  }
  function countRow(label, vals, y, classes) {
    txt(bg, 8, y + 17, label, 'n-label');
    vals.forEach((v, i) => {
      svg('rect', { class: 'cell ' + (classes ? classes[i] || '' : ''), x: X0 + i * CW + 2, y, width: CW - 4, height: 26, rx: 4 }, bg);
      txt(bg, X0 + i * CW + CW / 2, y + 18, String(v), 'n-label', { 'text-anchor': 'middle' });
    });
  }
  const V6 = ['the', 'saree', 'is', 'good', 'not', 'bad'];
  const BOWS = [
    { draw() { sentence(26, 'A', '"the saree is good not bad"'); vocabRow(V6, 60); },
      count: 'Vocabulary: <b>6</b> different words', key: [['story', 'Orange text: Review A'], ['wbase', 'Grey chips: one column per word']] },
    { draw() { sentence(26, 'A', '"the saree is good not bad"'); vocabRow(V6, 60); countRow('A', [1, 1, 1, 1, 1, 1], 100, Array(6).fill('on')); },
      count: 'Review A = <b>[1, 1, 1, 1, 1, 1]</b>', key: [['signal', 'Blue cells: counts of Review A']] },
    { draw() { sentence(26, 'A', '"the saree is good not bad"'); sentence(46, 'B', '"the saree is bad not good"'); vocabRow(V6, 60); countRow('A', [1, 1, 1, 1, 1, 1], 100, Array(6).fill('on')); countRow('B', Array(6).fill('?'), 136); },
      count: 'Review B = <b>?</b>', key: [['signal', 'Blue cells: Review A'], ['wbase', 'Grey cells: Review B, not counted yet']] },
    { draw() { sentence(26, 'A', '"the saree is good not bad"'); sentence(46, 'B', '"the saree is bad not good"'); vocabRow(V6, 60); countRow('A', [1, 1, 1, 1, 1, 1], 100, Array(6).fill('same')); countRow('B', [1, 1, 1, 1, 1, 1], 136, Array(6).fill('same')); txt(bg, 180, 200, 'A and B: identical vectors, cosine = 1', 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--bad)' }); },
      count: 'A = B: the bag <b class="bad-t">cannot tell them apart</b>', key: [['story', 'Orange cells: same count in A and B'], ['bad', 'Red text: a wrong conclusion']] },
    { draw() { sentence(26, 'A', '"not good not at all"'); sentence(46, 'B', '"good"'); vocabRow(['not', 'good', 'at', 'all'], 60); countRow('A', [2, 1, 1, 1], 100, ['', 'on', '', '']); countRow('B', [0, 1, 0, 0], 136, ['', 'on', '', '']); txt(bg, 180, 200, 'Counter reads only "good": +1 and +1', 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--bad)' }); },
      count: 'Riya\'s counter: <b class="bad-t">+1 for both</b>', key: [['signal', 'Blue cells: the "good" column the counter reads'], ['bad', 'Red text: a wrong conclusion']] },
    { draw() {
        txt(bg, 8, 30, 'One review of 20 different words, vocabulary of 10,000', 'n-label');
        svg('rect', { class: 'cell', x: 20, y: 60, width: 320, height: 40, rx: 4 }, bg);
        for (let i = 0; i < 20; i++) { const x = 24 + ((i * 7919) % 311); svg('line', { x1: x, y1: 62, x2: x, y2: 98, style: 'stroke:var(--w1);stroke-width:1.5' }, bg); }
        txt(bg, 20, 122, '20 non-zero entries (lines drawn wider than true scale)', 'n-small');
        txt(bg, 20, 150, '9,980 zeros = 99.8% of the vector', 'n-label');
        txt(bg, 20, 176, 'V = 10,000 numbers to store for every review', 'n-small');
      }, count: '<b>9,980</b> of 10,000 entries are zero', key: [['w1', 'Blue lines: the 20 words that occur'], ['wbase', 'Empty bar: zeros']] },
    { draw() { sentence(26, 'A', '"good saree"'); sentence(46, 'B', '"nice sari"'); vocabRow(['good', 'saree', 'nice', 'sari'], 60); countRow('A', [1, 1, 0, 0], 100, ['on', 'on', '', '']); countRow('B', [0, 0, 1, 1], 136, ['', '', 'on', 'on']); txt(bg, 180, 200, 'No shared column: cosine = 0', 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--bad)' }); },
      count: '"saree" vs "sari": similarity <b class="bad-t">0</b>', key: [['signal', 'Blue cells: words present'], ['bad', 'Red text: a wrong conclusion, they mean the same']] },
    { draw() {
        txt(bg, 8, 24, 'Count pairs: one column for every (first, second) pair', 'n-label');
        svg('rect', { class: 'cell', x: 110, y: 40, width: 140, height: 140 }, bg);
        for (let k = 1; k < 10; k++) { svg('line', { x1: 110 + k * 14, y1: 40, x2: 110 + k * 14, y2: 180, class: 'link wb', style: 'stroke-width:.6' }, bg); svg('line', { x1: 110, y1: 40 + k * 14, x2: 250, y2: 40 + k * 14, class: 'link wb', style: 'stroke-width:.6' }, bg); }
        txt(bg, 180, 200, 'second word (V choices)', 'n-small', { 'text-anchor': 'middle' });
        txt(bg, 100, 110, 'first word', 'n-small', { 'text-anchor': 'end' });
        txt(bg, 180, 118, '?', 'n-label', { 'text-anchor': 'middle', style: 'font-size:28px' });
      }, count: 'V = 10,000: how many pair columns? <b>?</b>', key: [['wbase', 'Grey grid: every possible pair']] },
    { draw() {
        txt(bg, 8, 24, 'Count pairs: one column for every (first, second) pair', 'n-label');
        svg('rect', { class: 'cell', x: 110, y: 40, width: 140, height: 140 }, bg);
        for (let k = 1; k < 10; k++) { svg('line', { x1: 110 + k * 14, y1: 40, x2: 110 + k * 14, y2: 180, class: 'link wb', style: 'stroke-width:.6' }, bg); svg('line', { x1: 110, y1: 40 + k * 14, x2: 250, y2: 40 + k * 14, class: 'link wb', style: 'stroke-width:.6' }, bg); }
        svg('rect', { class: 'cell on', x: 152, y: 96, width: 14, height: 14 }, bg);
        txt(bg, 262, 107, '"not good"', 'n-small');
        txt(bg, 180, 200, '10,000 × 10,000 = 10⁸ columns', 'n-label', { 'text-anchor': 'middle' });
        txt(bg, 180, 222, 'almost all never seen in training', 'n-small', { 'text-anchor': 'middle' });
      }, count: 'Pairs: <b>10⁸</b> possible columns', key: [['signal', 'Blue cell: the pair "not good"'], ['wbase', 'Grey grid: pairs, most never seen']] },
    { draw() {
        [['No order', '"not bad" = "bad not"', 'L3, L4'], ['Sparse and huge', 'one column per word', 'L2'], ['No meaning', 'saree ≠ sari', 'L2'], ['Fixed vocabulary', '"sareeee" has no column', 'L8']].forEach(([a, b, c], i) => {
          const y = 14 + i * 56;
          svg('rect', { x: 10, y, width: 230, height: 46, rx: 8, style: 'fill:var(--bad-soft);stroke:var(--bad)' }, bg);
          txt(bg, 22, y + 20, (i + 1) + '. ' + a, 'n-label', { style: 'fill:var(--bad)' });
          txt(bg, 22, y + 37, b, 'n-small');
          svg('rect', { x: 252, y, width: 98, height: 46, rx: 8, style: 'fill:var(--ok-soft);stroke:var(--ok)' }, bg);
          txt(bg, 301, y + 20, 'fixed in', 'n-small', { 'text-anchor': 'middle' });
          txt(bg, 301, y + 37, c, 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--ok)' });
        });
      }, count: 'Four limits of counting', key: [['bad', 'Red: what counting gets wrong'], ['ok', 'Green: the lecture that fixes it']] }
  ];
  function renderBow(i) {
    clear(bg);
    BOWS[i].draw();
    $('#bow-count').innerHTML = BOWS[i].count;
    $('#bow-key').innerHTML = keyHTML(BOWS[i].key);
  }
  renderBow(0);
  Path.scrolly($('#bow-scrolly'), i => renderBow(i));

  /* ======================================================
     2. Shaker lab
     ====================================================== */
  function renderShaker() {
    const a = $('#bw-a').value, b = $('#bw-b').value;
    const r = bow(a, b);
    let h = '<tr><th></th>' + r.vocab.map(v => '<th>' + esc(v) + '</th>').join('') + '</tr>';
    const row = (lab, v) => '<tr><th>' + lab + '</th>' + v.map((x, i) => '<td class="' + (r.va[i] === r.vb[i] ? 'same' : 'diff') + '">' + x + '</td>').join('') + '</tr>';
    h += row('A', r.va) + row('B', r.vb);
    $('#bw-tab').innerHTML = r.vocab.length ? h : '<tr><td>Type some words.</td></tr>';
    $('#bw-v').textContent = r.vocab.length + ' words';
    $('#bw-cos').textContent = r.cos === null ? 'undefined' : fmt(r.cos, 3);
    $('#bw-z').textContent = (10000 - r.typesA).toLocaleString('en-US');
    const V = $('#bw-verdict');
    const same = r.vocab.length && r.va.every((x, i) => x === r.vb[i]);
    const sameText = r.ta.join(' ') === r.tb.join(' ');
    if (!r.vocab.length || r.cos === null) { V.className = 'verdict note'; V.textContent = 'One sentence is empty, so the cosine is undefined. Type words in both boxes.'; }
    else if (same && !sameText) { V.className = 'verdict bad'; V.textContent = 'Different sentences, identical vectors. The word order was thrown away, so any bag-of-words model must treat them the same.'; }
    else if (same) { V.className = 'verdict note'; V.textContent = 'The two sentences are the same, so of course the vectors match.'; }
    else if (r.dot === 0) { V.className = 'verdict note'; V.textContent = 'No shared word, so the cosine is 0, even if the meanings are close.'; }
    else { V.className = 'verdict note'; V.textContent = 'The vectors differ only where the counts differ (blue cells). Order still plays no part.'; }
    V.dataset.same = same ? '1' : '0';
  }
  ['#bw-a', '#bw-b'].forEach(s => $(s).addEventListener('input', renderShaker));
  $('#bw-shake').addEventListener('click', () => {
    const t = tokens($('#bw-a').value);
    /* a fixed shuffle: odd positions first, then even, reversed */
    const out = t.filter((_, i) => i % 2).concat(t.filter((_, i) => !(i % 2))).reverse();
    if (out.join(' ') === t.join(' ') && out.length > 1) out.push(out.shift());
    $('#bw-b').value = out.join(' ');
    renderShaker();
  });
  $('#bw-story').addEventListener('click', () => { $('#bw-a').value = 'not good not at all'; $('#bw-b').value = 'good'; renderShaker(); });
  renderShaker();

  /* ======================================================
     3. n-gram scene
     ====================================================== */
  const NG = $('#ng');
  const ng = svg('g', {}, NG);
  const CORPUS = ['I like tea', 'I like coffee', 'you like tea'];
  const M = bigram(CORPUS);
  const TX = 58, TW = 47, TY = 22, TH = 25;
  const lab = w => w === '<s>' || w === '</s>' ? w : M.show[w];
  /* table(mode): 'count' | 'mle' | 'add1' | 'blank' */
  function table(mode, o) {
    o = o || {};
    M.cols.forEach((c, j) => txt(ng, TX + j * TW + TW / 2, TY - 6, lab(c), 'n-small', { 'text-anchor': 'middle' }));
    M.rows.forEach((r, i) => {
      const y = TY + i * TH;
      txt(ng, TX - 6, y + 17, lab(r), 'n-small', { 'text-anchor': 'end' });
      M.cols.forEach((c, j) => {
        const n = M.C2[r + ' ' + c] || 0;
        const onPath = (o.path || []).some(([p, q]) => p === r && q === c);
        const isQ = o.q && o.q[0] === r && o.q[1] === c;
        let cls = 'cell';
        if (o.zeros && n === 0 && mode !== 'add1' && !isQ) cls += ' zero';
        if (o.row === r) cls += ' on';
        if (o.dead && o.dead[0] === r && o.dead[1] === c) cls += ' zero';
        const rect = svg('rect', { class: cls, x: TX + j * TW + 1, y: y + 1, width: TW - 2, height: TH - 2, rx: 3 }, ng);
        if (onPath || isQ) rect.setAttribute('style', 'stroke:var(--w1);stroke-width:2.4');
        let s = '';
        if (isQ) s = '?';
        else if (mode === 'count') s = n ? String(n) : '0';
        else if (mode === 'mle') { const f = M.prob(r, c, false); s = f[0] ? f[0] + '/' + f[1] : '0'; }
        else if (mode === 'add1') { const f = M.prob(r, c, true); s = f[0] + '/' + f[1]; }
        txt(ng, TX + j * TW + TW / 2, y + 17, s, 'n-small', { 'text-anchor': 'middle', style: (o.zeros && n === 0 && mode !== 'add1' && !isQ) || (o.dead && o.dead[0] === r && o.dead[1] === c) ? 'fill:var(--bad)' : '' });
      });
    });
  }
  const PATH_TEA = [['<s>', 'i'], ['i', 'like'], ['like', 'tea'], ['tea', '</s>']];
  const PATH_YOU = [['<s>', 'i'], ['i', 'like'], ['like', 'you'], ['you', '</s>']];
  function chain(markov) {
    const W = ['<s>', 'I', 'like', 'tea', '</s>'];
    W.forEach((w, i) => { svg('rect', { class: 'chip', x: 14 + i * 68, y: 70, width: 60, height: 28, rx: 7 }, ng); txt(ng, 44 + i * 68, 89, w, 'n-label', { 'text-anchor': 'middle' }); });
    for (let i = 1; i < W.length; i++) {
      for (let j = markov ? i - 1 : 0; j < i; j++) {
        const x1 = 44 + i * 68, x2 = 44 + j * 68, h = 14 + (i - j) * 12;
        svg('path', { class: 'link w1', d: 'M' + x1 + ' 68 Q' + (x1 + x2) / 2 + ' ' + (68 - h * 2) + ' ' + x2 + ' 68', fill: 'none' }, ng);
      }
    }
    const F = markov
      ? ['P(I | <s>)', 'P(like | I)', 'P(tea | like)', 'P(</s> | tea)']
      : ['P(I | <s>)', 'P(like | <s> I)', 'P(tea | <s> I like)', 'P(</s> | <s> I like tea)'];
    txt(ng, 14, 130, 'P(<s> I like tea </s>) =', 'n-label');
    F.forEach((f, i) => txt(ng, 30, 154 + i * 22, (i ? '× ' : '  ') + f, 'n-label'));
  }
  const NGS = [
    { draw() { chain(false); }, count: 'Chain rule: each word sees its <b>whole history</b>', key: [['w1', 'Blue arcs: the history each word depends on']] },
    { draw() { chain(true); }, count: 'Markov (bigram): only <b>one word back</b>', key: [['w1', 'Blue arcs: the one word a bigram model looks at']] },
    { draw() { table('count'); }, count: 'Counts C(previous, next) from 3 sentences', key: [['wbase', 'Rows: previous word · columns: next word']] },
    { draw() { table('count', { row: 'like', q: ['like', 'tea'] }); }, count: 'P(tea | like) = <b>?</b>', key: [['signal', 'Blue row: everything after "like" (3 times)'], ['w1', 'Thick outline: the cell we want']] },
    { draw() { table('mle', { row: 'like' }); }, count: 'MLE: P(tea | like) = <b>2/3</b>, each row sums to 1', key: [['signal', 'Blue row: 2/3 + 1/3 = 1'], ['wbase', 'Other cells: relative counts']] },
    { draw() { table('mle', { path: PATH_TEA }); txt(ng, 10, 200, 'P(<s> I like tea </s>) = 2/3 × 1 × 2/3 × 1', 'n-label'); txt(ng, 10, 222, '= 4/9 ≈ 0.444', 'n-label', { style: 'fill:var(--ok)' }); },
      count: 'P(I like tea) = <b class="ok-t">4/9 ≈ 0.444</b>', key: [['w1', 'Thick outline: the four pairs used'], ['ok', 'Green: a sensible probability']] },
    { draw() { table('count', { zeros: true }); txt(ng, 10, 200, '28 of 36 cells are 0 in this tiny corpus', 'n-label', { style: 'fill:var(--bad)' }); txt(ng, 10, 222, 'V = 10,000: 10⁸ bigrams, 10¹² trigrams', 'n-small'); },
      count: 'Sparsity: <b class="bad-t">28 of 36</b> cells are zero', key: [['bad', 'Red cells: pairs never seen, probability 0']] },
    { draw() { table('mle', { zeros: true, path: [['<s>', 'i'], ['i', 'like'], ['you', '</s>']], q: ['like', 'you'] }); },
      count: 'P(I like you) = <b>?</b>', key: [['w1', 'Thick outline: pairs the sentence uses'], ['bad', 'Red cells: pairs never seen']] },
    { draw() { table('mle', { zeros: true, path: PATH_YOU, dead: ['like', 'you'] }); txt(ng, 10, 200, '2/3 × 1 × 0 × 0 = 0', 'n-label', { style: 'fill:var(--bad)' }); txt(ng, 10, 222, 'one zero makes the whole sentence impossible', 'n-small'); },
      count: 'P(I like you) = <b class="bad-t">0</b>', key: [['w1', 'Thick outline: pairs the sentence uses'], ['bad', 'Red: zero probability, a wrong verdict']] },
    { draw() { table('add1', { path: PATH_YOU }); txt(ng, 10, 200, '3/9 × 3/8 × 1/9 × 1/7 = 1/504', 'n-label'); txt(ng, 10, 222, '≈ 0.00198: small, but possible', 'n-label', { style: 'fill:var(--ok)' }); },
      count: 'Add-one: P(I like you) = <b class="ok-t">0.00198</b>', key: [['w1', 'Thick outline: pairs the sentence uses'], ['ok', 'Green: no zero any more']] },
    { draw() {
        txt(ng, 10, 24, 'Perplexity of "I like tea" (N = 4)', 'n-label');
        const sc = x => 20 + x * 50;
        [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6]].forEach(([k]) => { svg('line', { x1: sc(k), y1: 46, x2: sc(k), y2: 170, class: 'link wb', style: 'stroke-width:.5' }, ng); txt(ng, sc(k), 186, String(k), 'n-small', { 'text-anchor': 'middle' }); });
        svg('rect', { x: 20, y: 60, width: sc(1.2247) - 20, height: 26, rx: 4, style: 'fill:var(--w1)' }, ng);
        txt(ng, sc(1.2247) + 6, 78, 'MLE 1.22', 'n-label');
        svg('rect', { x: 20, y: 104, width: sc(2.8284) - 20, height: 26, rx: 4, style: 'fill:var(--w2)' }, ng);
        txt(ng, sc(2.8284) + 6, 122, 'add-one 2.83', 'n-label');
        svg('line', { x1: sc(6), y1: 140, x2: sc(6), y2: 166, style: 'stroke:var(--w3);stroke-width:3' }, ng);
        txt(ng, sc(6) - 4, 160, 'uniform guess = 6', 'n-small', { 'text-anchor': 'end' });
        txt(ng, 10, 214, 'PP = P^(−1/N): (4/9)^(−1/4) and (1/64)^(−1/4)', 'n-small');
      }, count: 'Perplexity: MLE <b>1.22</b>, add-one <b>2.83</b>', key: [['w1', 'Blue bar: plain counts'], ['w2', 'Orange bar: add-one'], ['w3', 'Purple line: guessing among 6 words']] },
    { draw() {
        const W = ['The', 'saree', 'that', 'my', 'aunt', 'bought', 'from', 'the', 'Surat', 'shop', 'last', 'Diwali', 'was', '___'];
        W.forEach((w, i) => {
          const x = 10 + (i % 5) * 70, y = 40 + Math.floor(i / 5) * 50;
          const cls = i === 1 ? 'fill:var(--story-soft);stroke:var(--story)' : (i === 11 || i === 12) ? 'fill:var(--signal-soft);stroke:var(--signal)' : '';
          svg('rect', { class: 'chip', x, y, width: 64, height: 28, rx: 6, style: cls }, ng);
          txt(ng, x + 32, y + 19, w, 'n-small', { 'text-anchor': 'middle' });
        });
        svg('path', { class: 'link', d: 'M 252 140 Q 160 10 115 40', fill: 'none', style: 'stroke:var(--bad);stroke-dasharray:5 4' }, ng);
        txt(ng, 10, 214, 'A trigram sees only "Diwali was". 11 words sit between.', 'n-small');
        txt(ng, 10, 234, 'Out of reach: the model cannot use it.', 'n-label', { style: 'fill:var(--bad)' });
      }, count: 'Short memory: the clue is <b class="bad-t">out of reach</b>', key: [['signal', 'Blue: the two words a trigram sees'], ['story', 'Orange: the word that decides the answer'], ['bad', 'Red dashed: a link the model cannot make', true]] }
  ];
  function renderNg(i) {
    clear(ng);
    NGS[i].draw();
    $('#ng-count').innerHTML = NGS[i].count;
    $('#ng-key').innerHTML = keyHTML(NGS[i].key);
  }
  renderNg(0);
  Path.scrolly($('#ng-scrolly'), i => renderNg(i));

  /* ======================================================
     4. Bigram builder lab
     ====================================================== */
  let mode = 'mle';
  function renderBigram() {
    const lines = $('#bg-corpus').value.split('\n');
    const B = bigram(lines);
    const add1 = mode === 'add1';
    const S = scoreSentence(B, $('#bg-test').value, add1);
    const used = new Set();
    for (let i = 0; i < S.seq.length - 1; i++) used.add(S.seq[i] + ' ' + S.seq[i + 1]);
    const L = w => w === '<s>' || w === '</s>' ? esc(w) : esc(B.show[w]);
    let h = '<tr><th>prev ↓ next →</th>' + B.cols.map(c => '<th>' + L(c) + '</th>').join('') + '</tr>';
    B.rows.forEach(r => {
      h += '<tr><th>' + L(r) + '</th>' + B.cols.map(c => {
        const f = B.prob(r, c, add1);
        const cls = (f[0] === 0 ? 'zero ' : '') + (used.has(r + ' ' + c) ? 'hit' : '');
        return '<td class="' + cls.trim() + '">' + (f[0] === 0 ? '0' : f[0] + '/' + f[1]) + '</td>';
      }).join('') + '</tr>';
    });
    $('#bg-tab').innerHTML = B.types.length ? h : '<tr><td>Type at least one training sentence.</td></tr>';
    $('#bg-terms').innerHTML = S.factors.map(({ p, n, f }) => {
      const name = 'P(' + esc(n === '</s>' ? n : (B.show[n] || n)) + ' | ' + esc(p === '<s>' ? p : (B.show[p] || p)) + ')';
      if (!f) return '<span class="zero">' + name + ': unknown word</span>';
      const z = f[0] === 0 || f[1] === 0;
      return '<span class="' + (z ? 'zero' : '') + '">' + name + ' = ' + (z ? '0' : f[0] + '/' + f[1]) + '</span>';
    }).join('');
    $('#bg-v').textContent = B.V;
    $('#bg-n').textContent = S.N;
    $('#bg-p').textContent = S.P === 0 ? '0' : (S.num + '/' + S.den + ' ≈ ' + (S.P >= 0.01 ? fmt(S.P, 3) : S.P.toPrecision(3)));
    $('#bg-pp').textContent = isFinite(S.pp) ? fmt(S.pp, 2) : 'infinite';
    const V = $('#bg-verdict');
    if (S.oov.length) { V.className = 'verdict bad'; V.textContent = 'Out of vocabulary: "' + S.oov.join('", "') + '" never appears in training, so it has no row or column. Even add-one cannot help; real systems use <UNK> or subword pieces (Lecture 8).'; }
    else if (S.P === 0) { V.className = 'verdict bad'; V.textContent = 'At least one pair was never seen, so the whole sentence gets probability 0 and perplexity is infinite. Switch to add-one.'; }
    else if (add1) { V.className = 'verdict ok'; V.textContent = 'Add-one gives every pair some probability, so no sentence of known words is impossible. Seen pairs pay for it with lower probabilities.'; }
    else { V.className = 'verdict ok'; V.textContent = 'Every pair in the sentence was seen in training, so the probability is above 0.'; }
    V.dataset.state = S.oov.length ? 'oov' : S.P === 0 ? 'zero' : 'ok';
  }
  const pickMode = seg($('#bg-mode'), v => { mode = v; renderBigram(); });
  ['#bg-corpus', '#bg-test'].forEach(s => $(s).addEventListener('input', renderBigram));
  pickMode('mle');
})();
