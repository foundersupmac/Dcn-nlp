/* NLP Lecture 8: tokenization scene, MLM/CLM scene, BPE lab, two-model lab */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const line = (g, x1, y1, x2, y2, c, w, dash) => svg('line', { class: 'link', x1, y1, x2, y2, style: 'stroke:var(--' + (c || 'wbase') + ');stroke-width:' + (w || 1.6) + (dash ? ';stroke-dasharray:5 4' : '') }, g);

  /* ---------- the maths of this lecture ---------- */
  const END = '_';
  /* corpus: [[word, count], ...] -> words split into characters plus the end mark */
  const bpeInit = corpus => corpus.map(([w, f]) => ({ toks: Array.from(w).concat(END), f }));
  /* adjacent pair counts weighted by word frequency, in the order first seen */
  function pairCounts(words) {
    const idx = new Map(), list = [];
    words.forEach(({ toks, f }) => {
      for (let i = 0; i + 1 < toks.length; i++) {
        const k = toks[i] + '\u0000' + toks[i + 1];
        if (!idx.has(k)) { idx.set(k, list.length); list.push({ a: toks[i], b: toks[i + 1], count: 0 }); }
        list[idx.get(k)].count += f;
      }
    });
    return list;
  }
  /* most frequent pair; ties go to the pair seen first */
  function bestPair(words) {
    let best = null;
    pairCounts(words).forEach(p => { if (!best || p.count > best.count) best = p; });
    return best;
  }
  function mergeToks(toks, a, b) {
    const out = [];
    for (let i = 0; i < toks.length; i++) {
      if (i + 1 < toks.length && toks[i] === a && toks[i + 1] === b) { out.push(a + b); i++; } else out.push(toks[i]);
    }
    return out;
  }
  const applyMerge = (words, a, b) => words.map(({ toks, f }) => ({ toks: mergeToks(toks, a, b), f }));
  function bpeTrain(corpus, k) {
    let words = bpeInit(corpus);
    const rules = [];
    for (let s = 0; s < k; s++) {
      const p = bestPair(words);
      if (!p) break;
      rules.push(p);
      words = applyMerge(words, p.a, p.b);
    }
    return { words, rules };
  }
  /* cut a new word by applying the learned rules in order */
  function segment(word, rules) {
    let toks = Array.from(word).concat(END);
    rules.forEach(r => { toks = mergeToks(toks, r.a, r.b); });
    return toks;
  }
  const baseSymbols = corpus => new Set(bpeInit(corpus).flatMap(w => w.toks)).size;
  /* "saree:5 sari:4" or plain repeated words -> [[word, count]] in first-seen order */
  function parseCorpus(text) {
    const m = new Map();
    String(text).toLowerCase().split(/[\s,;]+/).filter(Boolean).forEach(t => {
      const p = t.split(':');
      const w = p[0].replace(/_/g, '');
      const n = p.length > 1 ? parseInt(p[1], 10) : 1;
      if (!w || !(n > 0)) return;
      m.set(w, (m.get(w) || 0) + n);
    });
    return [...m.entries()];
  }
  const wpScore = (cab, ca, cb) => cab / (ca * cb);
  const nll = p => -Math.log(p);
  /* BERT's masking, rounded to whole tokens with integer arithmetic (half rounds up) */
  function mlmCounts(n) {
    const chosen = Math.floor((15 * n + 50) / 100);
    const mask = Math.floor((8 * chosen + 5) / 10);
    const random = Math.floor((chosen + 5) / 10);
    return { chosen, mask, random, same: chosen - mask - random, clm: n - 1 };
  }
  const LECT = [['saree', 5], ['sari', 4], ['sarees', 2], ['share', 3]];
  window.L8 = { bpeInit, pairCounts, bestPair, applyMerge, bpeTrain, segment, parseCorpus, baseSymbols, wpScore, nll, mlmCounts, LECT };

  /* ======================================================
     1. Tokenization scene
     ====================================================== */
  const TK = $('#tok');
  const tkG = svg('g', {}, TK);
  /* a row of token chips; kinds: '' plain, 'new' orange, 'unk' red, 'ok' green, 'blue' */
  function chips(g, x, y, toks, kinds) {
    let cx = x;
    toks.forEach((t, i) => {
      const k = kinds ? (typeof kinds === 'string' ? kinds : kinds[i]) : '';
      const w = Math.max(14, 6.4 * Array.from(t).length + 8);
      const st = k === 'new' ? 'fill:var(--story-soft);stroke:var(--w2);stroke-width:1.8' : k === 'unk' ? 'fill:var(--bad-soft);stroke:var(--bad);stroke-width:1.8'
        : k === 'ok' ? 'fill:var(--ok-soft);stroke:var(--ok);stroke-width:1.8' : k === 'blue' ? 'fill:var(--signal-soft);stroke:var(--w1);stroke-width:1.6' : '';
      svg('rect', { class: 'tok', x: cx, y: y - 12, width: w, height: 17, rx: 4, style: st }, g);
      txt(g, cx + w / 2, y, t, 'n-small', { 'text-anchor': 'middle', style: 'font-family:var(--mono);font-size:10px' + (k === 'unk' ? ';fill:var(--bad)' : '') });
      cx += w + 3;
    });
    return cx;
  }
  function corpusRows(g, words, y0, newSym) {
    words.forEach(({ toks, f }, r) => {
      const y = y0 + r * 24;
      txt(g, 14, y, '×' + f, 'n-small', { style: 'font-family:var(--mono)' });
      chips(g, 40, y, toks, toks.map(t => (newSym && newSym.includes(t) ? 'new' : '')));
    });
  }
  function ruleList(g, rules, x, y) {
    txt(g, x, y, 'MERGE RULES', 'floor-t');
    rules.forEach((r, i) => txt(g, x, y + 16 + i * 15, (i + 1) + '. ' + r.a + ' + ' + r.b + ' → ' + r.a + r.b + '  (' + r.count + ')', 'n-small', { style: 'font-family:var(--mono);font-size:9.5px' }));
  }
  const T0 = bpeInit(LECT), T2 = bpeTrain(LECT, 2), T4 = bpeTrain(LECT, 4);
  const top0 = pairCounts(T0).slice().sort((p, q) => q.count - p.count).slice(0, 5);
  const TOK = [
    { draw: g => {
      txt(g, 14, 20, 'WORD-LEVEL VOCABULARY (20,000 WORDS)', 'floor-t');
      [['saree', 'saree', 'ok'], ['sareeeee', '[UNK]', 'unk'], ['saari', '[UNK]', 'unk'], ['સાડી', '[UNK]', 'unk']].forEach(([w, t, k], r) => {
        const y = 52 + r * 40;
        txt(g, 14, y, w, 'n-label', { style: 'font-size:12px' });
        line(g, 110, y - 4, 160, y - 4, 'wbase', 1.4);
        chips(g, 170, y, [t], k);
      });
    }, count: 'Three spellings, <b>one [UNK]</b>', key: [['ok', 'Green: a word in the vocabulary'], ['bad', 'Red: out-of-vocabulary, replaced by [UNK]']] },
    { draw: g => {
      txt(g, 14, 20, 'ONE TOKEN PER CHARACTER', 'floor-t');
      chips(g, 14, 48, Array.from('sareeeee'), 'blue');
      txt(g, 14, 90, 'attention cells for a 40-word message', 'n-small');
      svg('rect', { x: 14, y: 100, width: 300 * 1600 / 40000, height: 18, rx: 3, style: 'fill:var(--w1)' }, g);
      txt(g, 26 + 300 * 1600 / 40000, 113, 'words: 40² = 1,600', 'n-small');
      svg('rect', { x: 14, y: 140, width: 300, height: 18, rx: 3, style: 'fill:var(--w2)' }, g);
      txt(g, 14, 176, 'characters: 200² = 40,000 (25 times more)', 'n-small');
    }, count: 'No [UNK], but <b>25×</b> the attention cost', key: [['w1', 'Blue: tokens and cost with whole words'], ['w2', 'Orange: cost with single characters']] },
    { draw: g => {
      txt(g, 14, 20, 'SUBWORDS (ILLUSTRATIVE SPLITS)', 'floor-t');
      [['saree', ['saree']], ['sareeeee', ['saree', 'eee']], ['refunded', ['refund', 'ed']], ['saari', ['sa', 'ari']]].forEach(([w, t], r) => {
        const y = 52 + r * 40;
        txt(g, 14, y, w, 'n-label', { style: 'font-size:12px' });
        line(g, 110, y - 4, 160, y - 4, 'wbase', 1.4);
        chips(g, 170, y, t, 'blue');
      });
    }, count: 'Frequent words whole, rare words <b>in pieces</b>', key: [['w1', 'Blue chips: subword pieces from a fixed vocabulary']] },
    { draw: g => {
      txt(g, 14, 16, 'CORPUS, SPLIT INTO CHARACTERS', 'floor-t');
      corpusRows(g, T0, 40);
      txt(g, 14, 150, 'TOP PAIRS', 'floor-t');
      top0.forEach((p, i) => txt(g, 14 + (i % 3) * 112, 170 + Math.floor(i / 3) * 18, p.a + ' + ' + p.b + ': ' + p.count, 'n-small', { style: 'font-family:var(--mono)' }));
    }, count: 'Count every pair: a+r <b>14</b>, s+a 11, r+e 10', key: [['wbase', 'Chips: one symbol each; _ marks the end of a word']] },
    { draw: g => {
      txt(g, 14, 16, 'WHICH PAIR IS MERGED FIRST?', 'floor-t');
      corpusRows(g, T0, 40);
      txt(g, 14, 170, 'merge 1: ? + ? → ?', 'n-label');
    }, count: 'Merge 1 is <b>?</b>', key: [['wbase', 'Chips: the corpus before any merge']] },
    { draw: g => {
      txt(g, 14, 16, 'AFTER MERGES 1 AND 2', 'floor-t');
      corpusRows(g, T2.words, 40, ['sar', 'ar']);
      ruleList(g, T2.rules, 14, 150);
    }, count: 'a + r → ar (14), s + ar → <b>sar</b> (11)', key: [['w2', 'Orange chip: a symbol made by a merge'], ['wbase', 'Grey chip: a single character']] },
    { draw: g => {
      txt(g, 14, 16, 'AFTER MERGES 1 TO 4', 'floor-t');
      corpusRows(g, T4.words, 40, ['sare', 'e_', 'sar', 'ar']);
      ruleList(g, T4.rules, 14, 150);
      txt(g, 220, 166, 'vocabulary:', 'n-small'); txt(g, 220, 184, '7 + 4 = ' + (baseSymbols(LECT) + 4) + ' symbols', 'n-label');
    }, count: 'e + _ → e_ (8), sar + e → <b>sare</b> (7)', key: [['w2', 'Orange chip: a symbol made by a merge'], ['wbase', 'Grey chip: a single character']] },
    { draw: g => {
      txt(g, 14, 20, 'NEW WORDS, RULES APPLIED IN ORDER', 'floor-t');
      [['sareeee', segment('sareeee', T4.rules)], ['saari', segment('saari', T4.rules)]].forEach(([w, t], r) => {
        const y = 60 + r * 50;
        txt(g, 14, y, w, 'n-label', { style: 'font-size:12px' });
        chips(g, 100, y, t, t.map(s => (s.length > 1 ? 'new' : '')));
        txt(g, 100, y + 20, t.length + ' tokens, all in the vocabulary', 'n-small', { style: 'fill:var(--ok)' });
      });
      ruleList(g, T4.rules, 14, 160);
    }, count: '"sareeee" → <b>sare e e e_</b>, no [UNK]', key: [['w2', 'Orange chip: a merged symbol'], ['ok', 'Green text: every piece is known']] },
    { draw: g => {
      txt(g, 14, 20, 'WORDPIECE SCORE = count(ab) / (count(a) × count(b))', 'floor-t');
      [['##r ##e', '10 / (14 × 17)'], ['##e ##s', '2 / (17 × 2)']].forEach(([p, f], r) => {
        const y = 70 + r * 60;
        txt(g, 14, y, p, 'n-label', { style: 'font-family:var(--mono)' });
        txt(g, 100, y, f + ' = ?', 'n-small', { style: 'font-family:var(--mono)' });
      });
    }, count: 'Which pair does WordPiece prefer? <b>?</b>', key: [['wbase', 'Two pairs from the same corpus, written WordPiece style']] },
    { draw: g => {
      txt(g, 14, 20, 'WORDPIECE SCORE = count(ab) / (count(a) × count(b))', 'floor-t');
      const sc = [['##r ##e', wpScore(10, 14, 17), 'w1'], ['##e ##s', wpScore(2, 17, 2), 'w2']];
      sc.forEach(([p, v, c], r) => {
        const y = 60 + r * 46;
        txt(g, 14, y, p, 'n-label', { style: 'font-family:var(--mono)' });
        svg('rect', { x: 90, y: y - 12, width: v * 3000, height: 16, rx: 3, style: 'fill:var(--' + c + ')' }, g);
        txt(g, 96 + v * 3000, y, v.toFixed(3), 'n-small');
      });
      txt(g, 14, 170, '"sarees" in BERT style:', 'n-small');
      chips(g, 150, 170, ['saree', '##s'], ['blue', 'new']);
    }, count: '##e ##s <b>0.059</b> beats ##r ##e 0.042', key: [['w1', 'Blue: the frequent pair, 10 times'], ['w2', 'Orange: the rarer pair with the higher score; also a ## piece']] },
    { draw: g => {
      txt(g, 14, 18, 'SENTENCEPIECE: RAW TEXT, SPACE = ▁', 'floor-t');
      txt(g, 14, 44, 'mari saadi phaati', 'n-label', { style: 'font-family:var(--mono)' });
      chips(g, 14, 74, ['▁mari', '▁saa', 'di', '▁phaa', 'ti'], ['new', 'new', '', 'new', '']);
      txt(g, 14, 108, 'UNIGRAM: START BIG, DROP THE LEAST USEFUL', 'floor-t');
      [['▁saadi', 0.002, true], ['▁saa', 0.010, false], ['di', 0.030, false], ['▁sa', 0.020, false]].forEach(([p, v, drop], i) => {
        const y = 128 + i * 22;
        txt(g, 14, y, p, 'n-small', { style: 'font-family:var(--mono)' });
        svg('rect', { x: 80, y: y - 10, width: v * 4000, height: 12, rx: 3, style: 'fill:var(--' + (drop ? 'wbase' : 'w3') + ')' }, g);
        txt(g, 86 + v * 4000, y, 'P = ' + v + (drop ? '  (dropped)' : ''), 'n-small');
      });
    }, count: '▁ marks a word start; unigram <b>prunes</b> pieces', key: [['w2', 'Orange chip: a piece that starts a word (▁)'], ['w3', 'Purple bar: a kept piece and its probability (illustrative)'], ['wbase', 'Grey bar: a pruned piece']] }
  ];
  function renderTok(i) {
    clear(tkG);
    TOK[i].draw(tkG);
    $('#tok-count').innerHTML = TOK[i].count;
    $('#tok-key').innerHTML = keyHTML(TOK[i].key);
  }
  renderTok(0);
  Path.scrolly($('#tok-scrolly'), i => renderTok(i));

  /* ======================================================
     2. MLM / CLM scene
     ====================================================== */
  const LMS = $('#lm');
  const lmG = svg('g', {}, LMS);
  const S = ['the', 'blouse', 'that', 'came', 'with', 'the', 'saree', 'was', 'torn'];
  /* states per token: 'see', 'hid', 'tgt', 'mask', '' */
  function sentRow(g, y, states, words) {
    const ws = words || S, xs = [];
    let cx = 10;
    ws.forEach((w, i) => {
      const s = states ? states[i] : '';
      const label = s === 'mask' ? '[MASK]' : w;
      const wd = 6 * label.length + 8;
      const st = s === 'see' ? 'fill:var(--signal-soft);stroke:var(--w1);stroke-width:1.5' : s === 'hid' ? 'fill:var(--panel);stroke:var(--wbase);stroke-dasharray:3 3'
        : (s === 'tgt' || s === 'mask') ? 'fill:var(--story-soft);stroke:var(--w2);stroke-width:2' : '';
      svg('rect', { class: 'tok', x: cx, y: y - 12, width: wd, height: 17, rx: 4, style: st }, g);
      txt(g, cx + wd / 2, y, label, 'n-small', { 'text-anchor': 'middle', style: 'font-family:var(--mono);font-size:9.5px' + (s === 'hid' ? ';fill:var(--muted)' : '') });
      xs.push(cx + wd / 2);
      cx += wd + 3;
    });
    return xs;
  }
  function candBars(g, x, y, list, title) {
    txt(g, x, y, title, 'floor-t');
    list.forEach(([w, p], i) => {
      const yy = y + 18 + i * 18;
      txt(g, x + 64, yy, w, 'n-small', { 'text-anchor': 'end', style: 'font-family:var(--mono)' });
      svg('rect', { x: x + 70, y: yy - 10, width: p * 160, height: 12, rx: 3, style: 'fill:var(--w1)' }, g);
      txt(g, x + 76 + p * 160, yy, p.toFixed(2), 'n-small');
    });
  }
  const M200 = mlmCounts(200), M128 = mlmCounts(128);
  const LM = [
    { draw: g => { sentRow(g, 40); txt(g, 10, 84, 'no human labels: hide a part,', 'n-label'); txt(g, 10, 102, 'predict it, check against the text', 'n-label'); txt(g, 10, 140, 'the hidden part is the answer key', 'n-small'); },
      count: 'Text is its own <b>answer key</b>', key: [['wbase', 'Grey boxes: the tokens of one sentence']] },
    { draw: g => {
      const xs = sentRow(g, 40, S.map((_, i) => (i < 8 ? 'see' : 'tgt')));
      for (let i = 0; i < 8; i++) svg('path', { class: 'link', d: 'M' + xs[i] + ' 48 Q' + ((xs[i] + xs[8]) / 2) + ' ' + (70 + (8 - i) * 4) + ' ' + xs[8] + ' 48', style: 'stroke:var(--w1);stroke-width:1.2;fill:none' }, g);
      candBars(g, 10, 130, [['torn', 0.62], ['damaged', 0.18], ['fine', 0.08]], 'NEXT-TOKEN PROBABILITIES (ILLUSTRATIVE)');
    }, count: 'CLM: predict <b>"torn"</b> from the left only', key: [['w1', 'Blue: tokens it may read, and their arrows'], ['w2', 'Orange: the next token to predict']] },
    { draw: g => {
      txt(g, 10, 16, 'ONE PASS, 8 PREDICTIONS (THE CAUSAL MASK)', 'floor-t');
      const x0 = 84, y0 = 28, c = 19;
      for (let r = 0; r < 8; r++) {
        txt(g, x0 - 4, y0 + r * c + 13, 'predict ' + S[r + 1], 'n-small', { 'text-anchor': 'end', style: 'font-size:8.5px' });
        for (let j = 0; j < 9; j++) {
          const st = j <= r ? 'fill:var(--w1);fill-opacity:.45' : j === r + 1 ? 'fill:var(--w2);fill-opacity:.7' : 'fill:var(--panel)';
          svg('rect', { class: 'cellbg', x: x0 + j * c, y: y0 + r * c, width: c, height: c, style: st }, g);
        }
      }
      S.forEach((w, j) => txt(g, x0 + j * c + c / 2, y0 + 8 * c + 12, w.slice(0, 3), 'n-small', { 'text-anchor': 'middle', style: 'font-size:7.5px' }));
    }, count: '9 tokens → <b>8</b> predictions in one pass', key: [['w1', 'Blue cell: tokens a row may read'], ['w2', 'Orange cell: the token that row predicts'], ['wbase', 'Empty cell: hidden by the mask']] },
    { draw: g => {
      txt(g, 10, 20, 'LOSS AT ONE POSITION = −ln P(true token)', 'floor-t');
      [[0.62, 'ok'], [0.05, 'bad']].forEach(([p, c], r) => {
        const y = 60 + r * 60, L = nll(p);
        txt(g, 10, y, 'P(torn) = ' + p, 'n-label');
        svg('rect', { x: 120, y: y - 12, width: L * 50, height: 16, rx: 3, style: 'fill:var(--' + c + ')' }, g);
        txt(g, 126 + L * 50, y, 'loss ' + L.toFixed(3), 'n-small');
      });
      txt(g, 10, 190, 'training lowers the average loss', 'n-small');
    }, count: '−ln 0.62 = <b>0.478</b>, −ln 0.05 = <b>2.996</b>', key: [['ok', 'Green: confident and right, small loss'], ['bad', 'Red: the true token got little probability, large loss']] },
    { draw: g => {
      sentRow(g, 40, S.map((_, i) => (i === 6 ? 'mask' : '')));
      txt(g, 10, 90, 'may BERT read the words on the right?', 'n-label');
      txt(g, 10, 110, '?', 'n-label', { style: 'font-size:20px' });
    }, count: 'Right side allowed? <b>?</b>', key: [['w2', 'Orange: the blank to fill']] },
    { draw: g => {
      const xs = sentRow(g, 40, S.map((_, i) => (i === 6 ? 'mask' : 'see')));
      S.forEach((_, i) => { if (i !== 6) svg('path', { class: 'link', d: 'M' + xs[i] + ' 48 Q' + ((xs[i] + xs[6]) / 2) + ' ' + (66 + Math.abs(6 - i) * 4) + ' ' + xs[6] + ' 48', style: 'stroke:var(--' + (i < 6 ? 'w1' : 'w3') + ');stroke-width:1.3;fill:none' }, g); });
      candBars(g, 10, 130, [['saree', 0.46], ['blouse', 0.18], ['dupatta', 0.11]], 'FILLS FOR [MASK] (ILLUSTRATIVE)');
    }, count: 'MLM: fill [MASK] from <b>both sides</b>', key: [['w1', 'Blue arrows: context from the left'], ['w3', 'Purple arrows: context from the right'], ['w2', 'Orange: the masked token']] },
    { draw: g => {
      txt(g, 10, 16, '200 TOKENS: 30 CHOSEN', 'floor-t');
      let c = 0;
      for (let i = 0; i < 200; i++) {
        const r = Math.floor(i / 20), col = i % 20;
        let k = 'none';
        if ((col * 7 + r * 3) % 20 < 3 && c < 30) { k = c < M200.mask ? 'mask' : c < M200.mask + M200.random ? 'rand' : 'same'; c++; }
        const st = k === 'mask' ? 'fill:var(--w2)' : k === 'rand' ? 'fill:var(--w3)' : k === 'same' ? 'fill:var(--w1)' : 'fill:var(--panel)';
        svg('rect', { class: 'cellbg', x: 10 + col * 13, y: 26 + r * 13, width: 12, height: 12, style: st, 'data-k': k }, g);
      }
      txt(g, 286, 50, M200.chosen + ' chosen', 'n-label');
      txt(g, 286, 76, M200.mask + ' [MASK]', 'n-small', { style: 'fill:var(--w2)' });
      txt(g, 286, 96, M200.random + ' random', 'n-small', { style: 'fill:var(--w3)' });
      txt(g, 286, 116, M200.same + ' same', 'n-small', { style: 'fill:var(--w1)' });
      txt(g, 286, 142, (200 - M200.chosen) + ' no loss', 'n-small');
    }, count: '30 chosen: <b>24</b> [MASK], 3 random, 3 same', key: [['w2', 'Orange: replaced by [MASK] (80%)'], ['w3', 'Purple: replaced by a random token (10%)'], ['w1', 'Blue: chosen but left unchanged (10%)'], ['wbase', 'Empty: not chosen, no loss']] },
    { draw: g => {
      txt(g, 10, 16, 'THE SAME CHOSEN POSITION, THREE WAYS', 'floor-t');
      sentRow(g, 46, S.map((_, i) => (i === 6 ? 'mask' : '')));
      sentRow(g, 90, S.map((_, i) => (i === 6 ? 'tgt' : '')), S.map((w, i) => (i === 6 ? 'lassi' : w)));
      sentRow(g, 134, S.map((_, i) => (i === 6 ? 'tgt' : '')));
      txt(g, 10, 166, 'all three: predict "saree"', 'n-label');
      txt(g, 10, 186, 'so every token must be checked, not only [MASK]', 'n-small');
    }, count: '[MASK], <b>random</b> or <b>unchanged</b>: same target', key: [['w2', 'Orange: the chosen position; the target is always the original word']] },
    { draw: g => {
      [[10, 'ENCODER: BERT, RoBERTa', 'MLM, reads both sides', true], [186, 'DECODER: GPT', 'CLM, reads the left only', false]].forEach(([x, t, s, both]) => {
        svg('rect', { class: 'tok', x, y: 30, width: 164, height: 150, rx: 10 }, g);
        txt(g, x + 10, 50, t, 'floor-t');
        txt(g, x + 10, 70, s, 'n-small');
        const y = 120;
        [0, 1, 2, 3, 4].forEach(i => svg('circle', { cx: x + 22 + i * 30, cy: y, r: 7, style: 'fill:var(--' + (i === 2 ? 'w2' : 'w1') + ');fill-opacity:.6' }, g));
        line(g, x + 30, y, x + 74, y, 'w1', 2);
        if (both) line(g, x + 136, y, x + 92, y, 'w3', 2);
        txt(g, x + 10, 160, both ? 'understand: classify, NER' : 'generate: write replies', 'n-label', { style: 'font-size:9.5px' });
      });
      txt(g, 10, 205, 'T5: hides spans, writes them back (Unit 2)', 'n-small');
    }, count: 'MLM → <b>BERT</b>, CLM → <b>GPT</b>', key: [['w1', 'Blue: context from the left'], ['w3', 'Purple: context from the right (MLM only)'], ['w2', 'Orange: the token being predicted']] },
    { draw: g => {
      txt(g, 10, 20, 'TRAINING SIGNALS FROM ONE 128-TOKEN SENTENCE', 'floor-t');
      [['CLM', M128.clm, 'w1'], ['MLM', M128.chosen, 'w3']].forEach(([m, v, c], r) => {
        const y = 60 + r * 50;
        txt(g, 10, y, m, 'n-label');
        svg('rect', { x: 60, y: y - 12, width: v * 2, height: 16, rx: 3, style: 'fill:var(--' + c + ')' }, g);
        txt(g, 66 + v * 2, y, String(v), 'n-small');
      });
      txt(g, 10, 170, 'CLM: more signals, left context only', 'n-small');
      txt(g, 10, 188, 'MLM: fewer signals, context on both sides', 'n-small');
    }, count: 'CLM <b>127</b> predictions, MLM about <b>19</b>', key: [['w1', 'Blue: causal LM, every position predicts the next'], ['w3', 'Purple: masked LM, 15% of positions']] }
  ];
  function renderLm(i) {
    clear(lmG);
    LM[i].draw(lmG);
    $('#lm-count').innerHTML = LM[i].count;
    $('#lm-key').innerHTML = keyHTML(LM[i].key);
  }
  renderLm(0);
  Path.scrolly($('#lm-scrolly'), i => renderLm(i));

  /* ======================================================
     3. BPE lab
     ====================================================== */
  const PRESET = { lecture: 'saree:5 sari:4 sarees:2 share:3', customer: 'saree:6 sari:4 saari:3 sareeee:2 sarees:2', refund: 'refund:6 refunded:4 refunds:3 fund:2 funded:2' };
  const B = { corpus: [], words: [], rules: [], last: null };
  function bpeReset() {
    B.corpus = parseCorpus($('#bp-text').value);
    B.words = bpeInit(B.corpus);
    B.rules = [];
    B.last = null;
    renderBpe();
  }
  function bpeStep() {
    const p = bestPair(B.words);
    if (!p) { renderBpe('Every word is now a single token: nothing left to merge.'); return; }
    B.rules.push(p);
    B.words = applyMerge(B.words, p.a, p.b);
    B.last = p.a + p.b;
    renderBpe();
  }
  function renderBpe(msg) {
    const host = $('#bp-words');
    if (!B.corpus.length) {
      host.innerHTML = '<p>Type at least one word, for example saree:5.</p>';
      ['#bp-pairs', '#bp-rules', '#bp-seg'].forEach(s => { $(s).innerHTML = ''; });
      $('#bp-step').textContent = '0'; $('#bp-vocab').textContent = '0'; $('#bp-tokens').textContent = '0';
      $('#bp-insight').textContent = 'No corpus yet.';
      return;
    }
    host.innerHTML = B.words.map(({ toks, f }) => '<div class="wrow"><span class="fq">×' + f + '</span>' +
      toks.map(t => '<span class="chip' + (t === B.last ? ' new' : '') + '">' + esc(t) + '</span>').join('') + '</div>').join('');
    const pc = pairCounts(B.words);
    const next = bestPair(B.words);
    const top = pc.slice().sort((p, q) => q.count - p.count || pc.indexOf(p) - pc.indexOf(q)).slice(0, 5);
    $('#bp-pairs').innerHTML = top.length ? top.map(p => '<li' + (p === next ? ' style="color:var(--w1);font-weight:700"' : '') + '>' + esc(p.a) + ' + ' + esc(p.b) + ': ' + p.count + '</li>').join('') : '<li>none</li>';
    $('#bp-rules').innerHTML = B.rules.length ? B.rules.map(r => '<li>' + esc(r.a) + ' + ' + esc(r.b) + ' → ' + esc(r.a + r.b) + ' (' + r.count + ')</li>').join('') : '<li>none yet</li>';
    const base = baseSymbols(B.corpus);
    $('#bp-step').textContent = String(B.rules.length);
    $('#bp-vocab').textContent = String(base + B.rules.length);
    $('#bp-tokens').textContent = String(B.words.reduce((s, w) => s + w.toks.length * w.f, 0));
    const nw = $('#bp-new').value.trim().toLowerCase().replace(/_/g, '');
    if (nw) {
      const seg2 = segment(nw, B.rules);
      $('#bp-seg').innerHTML = '<div class="wrow"><span class="fq">' + esc(nw) + '</span>' + seg2.map(t => '<span class="chip' + (Array.from(t).length > 1 ? ' new' : '') + '">' + esc(t) + '</span>').join('') + '<span class="fq">' + seg2.length + ' tokens</span></div>';
      $('#bp-seg').dataset.toks = seg2.join(' ');
    } else { $('#bp-seg').innerHTML = ''; $('#bp-seg').dataset.toks = ''; }
    $('#bp-merge').disabled = !next;
    $('#bp-insight').innerHTML = msg || (next
      ? 'Next merge: <b>' + esc(next.a) + ' + ' + esc(next.b) + ' → ' + esc(next.a + next.b) + '</b>, seen ' + next.count + ' times. The vocabulary has ' + base + ' starting symbols + ' + B.rules.length + ' merges.'
      : 'Every word is now a single token: nothing left to merge.');
  }
  const pickBpe = seg($('#bp-pre'), v => { $('#bp-text').value = PRESET[v]; bpeReset(); });
  $('#bp-merge').addEventListener('click', bpeStep);
  $('#bp-reset').addEventListener('click', bpeReset);
  $('#bp-text').addEventListener('change', bpeReset);
  $('#bp-new').addEventListener('input', () => renderBpe());
  pickBpe('lecture');

  /* ======================================================
     4. Two-model lab
     ====================================================== */
  /* illustrative predictions; position i is the token to predict */
  const BERT_C = [[['the', 0.62], ['a', 0.21], ['my', 0.08]], [['blouse', 0.41], ['saree', 0.22], ['dupatta', 0.14]], [['that', 0.55], ['which', 0.30], ['i', 0.03]],
    [['came', 0.48], ['arrived', 0.21], ['was', 0.07]], [['with', 0.71], ['for', 0.12], ['in', 0.05]], [['the', 0.64], ['my', 0.19], ['a', 0.09]],
    [['saree', 0.46], ['blouse', 0.18], ['dupatta', 0.11]], [['was', 0.83], ['is', 0.09], ['got', 0.04]], [['torn', 0.58], ['damaged', 0.17], ['stained', 0.09]]];
  const GPT_C = [[['the', 0.08], ['i', 0.07], ['my', 0.05]], [['saree', 0.04], ['order', 0.03], ['blouse', 0.02]], [['is', 0.21], ['was', 0.15], ['that', 0.09]],
    [['i', 0.32], ['came', 0.12], ['you', 0.10]], [['with', 0.41], ['in', 0.18], ['yesterday', 0.07]], [['the', 0.38], ['my', 0.22], ['a', 0.15]],
    [['saree', 0.27], ['order', 0.12], ['dress', 0.06]], [['is', 0.34], ['was', 0.29], ['has', 0.08]], [['torn', 0.62], ['damaged', 0.18], ['fine', 0.08]]];
  const TW = { model: 'bert', pos: 6 };
  function view(model, pos) {
    const n = S.length;
    const states = S.map((_, i) => (i === pos ? 'tgt' : model === 'bert' ? 'see' : i < pos ? 'see' : 'hid'));
    const input = model === 'bert' ? S.map((w, i) => (i === pos ? '[MASK]' : w)).join(' ') : (S.slice(0, pos).join(' ') || '(start of text)');
    const left = pos, right = model === 'bert' ? n - 1 - pos : 0;
    const cands = (model === 'bert' ? BERT_C : GPT_C)[pos];
    const truth = cands.find(c => c[0] === S[pos]);
    return { states, input, left, right, cands, pTrue: truth ? truth[1] : null };
  }
  window.L8.view = view;
  function renderTwo() {
    const V = view(TW.model, TW.pos);
    const row = $('#tw-row');
    row.innerHTML = S.map((w, i) => '<button type="button" data-i="' + i + '" class="' + (V.states[i] === 'see' ? 'see' : V.states[i] === 'hid' ? 'hid' : 'tgt') + '" aria-pressed="' + (i === TW.pos) + '">' +
      (i === TW.pos && TW.model === 'bert' ? '[MASK]' : i === TW.pos ? '?' : esc(w)) + '</button>').join('');
    row.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { TW.pos = +b.dataset.i; renderTwo(); }));
    $('#tw-cands').innerHTML = '<b>' + (TW.model === 'bert' ? 'Fills for [MASK]' : 'Next token') + ' (illustrative)</b>' + V.cands.map(([w, p]) =>
      '<div class="cr"><b' + (w === S[TW.pos] ? ' style="color:var(--w2)"' : '') + '>' + esc(w) + '</b><i style="width:' + Math.round(p * 200) + 'px"></i><span>' + p.toFixed(2) + '</span></div>').join('');
    $('#tw-left').textContent = String(V.left);
    $('#tw-right').textContent = String(V.right);
    $('#tw-input').textContent = V.input;
    $('#tw-insight').innerHTML = TW.model === 'bert'
      ? 'BERT reads ' + V.left + ' word' + (V.left === 1 ? '' : 's') + ' on the left and ' + V.right + ' on the right of the blank, and gives the true word "' + S[TW.pos] + '" probability ' + (V.pTrue === null ? 'below 0.05' : V.pTrue.toFixed(2)) + '.'
      : 'GPT has read ' + V.left + ' word' + (V.left === 1 ? '' : 's') + ' and nothing to the right. It gives the true next word "' + S[TW.pos] + '" probability ' + (V.pTrue === null ? 'below 0.05' : V.pTrue.toFixed(2)) + '. Its loss here is −ln p = ' + (V.pTrue === null ? 'more than 3.0' : nll(V.pTrue).toFixed(3)) + '.';
  }
  seg($('#tw-model'), v => { TW.model = v; renderTwo(); })('bert');
  function renderCounts() {
    const n = +$('#tw-n').value;
    const M = mlmCounts(n);
    $('#tw-nv').textContent = n;
    $('#tw-ch').textContent = String(M.chosen);
    $('#tw-mk').textContent = String(M.mask);
    $('#tw-rs').textContent = M.random + ' / ' + M.same;
    $('#tw-clm').textContent = String(M.clm);
  }
  $('#tw-n').addEventListener('input', renderCounts);
  renderCounts();
})();
