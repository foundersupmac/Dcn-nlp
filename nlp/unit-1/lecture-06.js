/* NLP Lecture 6: architecture scene, word-order scene, position waves lab, mask lab */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fmt = (x, d) => Number(x.toFixed(d === undefined ? 0 : d)).toLocaleString('en-US');
  const f4 = x => (Math.abs(x) < 5e-5 ? 0 : x).toFixed(4).replace('-', '−');
  const softmax = xs => { const m = Math.max(...xs); const e = xs.map(v => Math.exp(v - m)); const s = e.reduce((a, b) => a + b, 0); return e.map(v => v / s); };
  const arrow = (g, x1, y1, x2, y2, c, w) => svg('line', { class: 'link', x1, y1, x2, y2, style: 'stroke:var(--' + (c || 'wbase') + ');stroke-width:' + (w || 1.6) }, g);

  /* ---------- the maths of this lecture ---------- */
  /* sinusoidal positional encoding: PE(pos, 2i) = sin(pos / 10000^(2i/d)), PE(pos, 2i+1) = cos(same) */
  function pe(pos, d) {
    const v = new Array(d).fill(0);
    for (let i = 0; i < d / 2; i++) {
      const a = pos / Math.pow(10000, (2 * i) / d);
      v[2 * i] = Math.sin(a);
      v[2 * i + 1] = Math.cos(a);
    }
    return v;
  }
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  /* one self-attention head with identity projections (the dog bites man example), dk = width of the vectors */
  function selfAttnId(X) {
    const dk = X[0].length;
    return X.map(q => {
      const w = softmax(X.map(k => dot(q, k) / Math.sqrt(dk)));
      return X[0].map((_, c) => w.reduce((s, wj, j) => s + wj * X[j][c], 0));
    });
  }
  const EMB = { dog: [1, 0], bites: [0, 1], man: [1, 1] };
  /* add [sin pos, cos pos] to each 2-number embedding when withPos is true */
  function orderDemo(words, withPos) {
    const X = words.map((w, p) => withPos ? [EMB[w][0] + Math.sin(p), EMB[w][1] + Math.cos(p)] : EMB[w].slice());
    return { X, out: selfAttnId(X) };
  }
  /* cells of an attention grid: type 'enc' (n × n, all allowed), 'dec' (m × m, causal), 'cross' (m × n, all allowed) */
  function maskModel(type, m, n, off) {
    const rows = type === 'enc' ? n : m, cols = type === 'dec' ? m : n;
    const cells = [];
    let allowed = 0, blocked = 0, cheat = 0;
    for (let i = 0; i < rows; i++) {
      const r = [];
      for (let j = 0; j < cols; j++) {
        const future = type === 'dec' && j > i;
        const st = !future ? 'ok' : (off ? 'cheat' : 'blocked');
        if (st === 'ok') allowed++; else if (st === 'blocked') blocked++; else { cheat++; allowed++; }
        r.push(st);
      }
      cells.push(r);
    }
    return { rows, cols, cells, allowed, blocked, cheat, total: rows * cols };
  }
  window.L6 = { pe, dot, selfAttnId, orderDemo, maskModel, softmax };

  /* ======================================================
     1. Architecture scene
     ====================================================== */
  const AR = $('#arch');
  const arG = svg('g', {}, AR);
  /* blocks: id, x, y, w, label, step to jump to */
  const EX = 22, DX = 196, BW = 142, BH = 17;
  const BLOCKS = [
    ['e-emb', EX, 290, 'Input embedding', 1], ['e-pe', EX, 268, '+ positional encoding', 1],
    ['e-att', EX, 226, 'Multi-head attention', 2], ['e-an1', EX, 204, 'Add and norm', 2],
    ['e-ffn', EX, 182, 'Feed-forward', 2], ['e-an2', EX, 160, 'Add and norm', 2],
    ['d-emb', DX, 290, 'Output embedding', 5], ['d-pe', DX, 268, '+ positional encoding', 5],
    ['d-msk', DX, 236, 'Masked self-attention', 6], ['d-an1', DX, 214, 'Add and norm', 6],
    ['d-crs', DX, 192, 'Cross-attention', 8], ['d-an2', DX, 170, 'Add and norm', 8],
    ['d-ffn', DX, 148, 'Feed-forward', 8], ['d-an3', DX, 126, 'Add and norm', 8],
    ['d-lin', DX, 84, 'Linear', 9], ['d-sm', DX, 62, 'Softmax', 9]
  ];
  let archJump = null;
  function archBase(g, on, opt) {
    const isOn = id => on.includes(id) || on.includes(id.slice(0, 1) + '*');
    /* frames */
    svg('rect', { class: 'grp e', x: EX - 8, y: 140, width: BW + 16, height: 100, rx: 10, style: opt.frame === 'e' ? 'stroke-width:2.4' : '' }, g);
    svg('rect', { class: 'grp d', x: DX - 8, y: 106, width: BW + 16, height: 142, rx: 10, style: opt.frame === 'd' ? 'stroke-width:2.4' : '' }, g);
    txt(g, EX - 6, 136, 'ENCODER × 6', 'floor-t');
    txt(g, DX - 6, 102, 'DECODER × 6', 'floor-t');
    /* data flow backbones (grey), drawn under the blocks */
    [EX, DX].forEach(x => {
      const ys = BLOCKS.filter(b => b[1] === x).map(b => b[2]).sort((a, b) => b - a);
      arrow(g, x + BW / 2, 308, x + BW / 2, ys[0] + 4);
      for (let k = 1; k < ys.length; k++) arrow(g, x + BW / 2, ys[k - 1] - BH + 4, x + BW / 2, ys[k] + 4);
    });
    /* encoder memory into cross-attention */
    const mem = opt.mem ? 'w1' : 'wbase';
    svg('path', { class: 'link', d: 'M' + (EX + BW / 2) + ' 147 L' + (EX + BW / 2) + ' 130 L' + (DX - 14) + ' 130 L' + (DX - 14) + ' 187 L' + DX + ' 187', style: 'stroke:var(--' + mem + ');stroke-width:' + (opt.mem ? 3 : 1.6) + (opt.mem ? '' : ';stroke-dasharray:4 4') }, g);
    BLOCKS.forEach(([id, x, y, label, step]) => {
      const r = svg('rect', { class: 'blk' + (isOn(id) ? ' on' : (on.length ? ' dim' : '')), x, y: y - BH + 4, width: BW, height: BH, rx: 5, 'data-b': id, 'data-step': step }, g);
      r.addEventListener('click', () => { if (archJump) archJump(step); });
      const t = txt(g, x + BW / 2, y - 1, label, isOn(id) ? 'n-label' : 'n-small', { 'text-anchor': 'middle', 'data-step': step, style: 'cursor:pointer' + (isOn(id) ? ';font-size:10px' : '') });
      t.addEventListener('click', () => { if (archJump) archJump(step); });
    });
    txt(g, EX + BW / 2, 315, opt.inTok || 'saadi phaati gayi chhe', 'n-small', { 'text-anchor': 'middle' });
    txt(g, DX + BW / 2, 315, opt.outTok || '<s> sorry your saree is', 'n-small', { 'text-anchor': 'middle' });
    txt(g, EX + BW / 2, 328, 'INPUTS (MESSAGE)', 'floor-t', { 'text-anchor': 'middle' });
    txt(g, DX + BW / 2, 328, 'OUTPUTS SHIFTED RIGHT', 'floor-t', { 'text-anchor': 'middle' });
  }
  /* a panel in the empty top-left corner for the extra picture of a step */
  function panel(g, title) {
    svg('rect', { class: 'overlay', x: 8, y: 6, width: 170, height: 118, rx: 10 }, g);
    txt(g, 16, 20, title, 'floor-t');
  }
  function maskGrid(g, x0, y0, n, cell, words) {
    for (let i = 0; i < n; i++) {
      txt(g, x0 - 3, y0 + i * cell + cell / 2 + 3, words[i], 'n-small', { 'text-anchor': 'end', style: 'font-size:7.5px' });
      for (let j = 0; j < n; j++) {
        const ok = j <= i;
        svg('rect', { class: 'cellbg', x: x0 + j * cell, y: y0 + i * cell, width: cell, height: cell, style: ok ? 'fill:var(--w2);fill-opacity:.35' : 'fill:var(--wbase);fill-opacity:.55' }, g);
      }
    }
  }
  const BAR_WORDS = [['torn', 0.62], ['damaged', 0.18], ['fine', 0.08], ['late', 0.07], ['blue', 0.05]];
  const ARCH = [
    { on: ['e*', 'd*'], opt: {}, count: 'Encoder <b>reads</b>, decoder <b>writes</b>',
      extra: g => { panel(g, 'TWO HALVES'); txt(g, 22, 46, 'Encoder reads the', 'n-label'); txt(g, 22, 60, 'Gujarati message', 'n-small'); txt(g, 22, 80, 'Decoder writes the', 'n-label'); txt(g, 22, 94, 'English reply', 'n-small'); txt(g, 22, 114, 'tap any block to jump', 'n-small'); },
      key: [['w1', 'Blue frame: the encoder'], ['w2', 'Orange frame: the decoder'], ['wbase', 'Grey: data flowing up']] },
    { on: ['e-emb', 'e-pe', 'd-emb', 'd-pe'], opt: {}, count: 'Embedding <b>+</b> position, 512 numbers each',
      extra: g => { panel(g, 'INTO VECTORS'); txt(g, 22, 48, 'x = embedding(token)', 'n-label'); txt(g, 22, 70, '  + PE(position)', 'n-label'); txt(g, 22, 96, 'both have d_model = 512', 'n-small'); },
      key: [['signal', 'Blue fill: the blocks this card is about'], ['wbase', 'Grey: data flowing up']] },
    { on: ['e-att', 'e-an1', 'e-ffn', 'e-an2'], opt: { frame: 'e' }, count: 'One encoder layer: <b>2 sub-layers</b>',
      extra: g => { panel(g, 'ONE ENCODER LAYER'); txt(g, 22, 48, '1. self-attention', 'n-label'); txt(g, 22, 68, '2. feed-forward', 'n-label'); txt(g, 22, 92, 'each + add and norm', 'n-small'); txt(g, 22, 110, 'stacked N = 6 times', 'n-small'); },
      key: [['w1', 'Blue frame: one encoder layer, repeated 6 times'], ['signal', 'Blue fill: its sub-layers']] },
    { on: ['e-att', 'e-an1', 'e-ffn', 'e-an2'], opt: { frame: 'e' }, count: '4 × 512 in, <b>? out</b>',
      extra: g => { panel(g, 'SHAPE IN, SHAPE OUT'); for (let k = 0; k < 4; k++) svg('rect', { x: 22 + k * 22, y: 40, width: 16, height: 40, rx: 3, style: 'fill:var(--w1);fill-opacity:.3;stroke:var(--w1)' }, g); txt(g, 120, 64, '→ ?', 'n-label'); txt(g, 22, 100, '4 tokens × 512 numbers', 'n-small'); },
      key: [['w1', 'Blue bars: four token vectors of 512 numbers']] },
    { on: ['e-an2'], opt: { mem: true }, count: 'Encoder output goes to <b>every</b> decoder layer',
      extra: g => { panel(g, 'THE MEMORY'); txt(g, 22, 48, 'one vector per', 'n-label'); txt(g, 22, 66, 'message token', 'n-label'); txt(g, 22, 94, 'read by all 6 decoder', 'n-small'); txt(g, 22, 108, 'cross-attentions', 'n-small'); },
      key: [['w1', 'Thick blue line: encoder output (keys and values for the decoder)']] },
    { on: ['d-emb', 'd-pe'], opt: {}, count: 'Decoder input: the reply <b>shifted right</b>',
      extra: g => { panel(g, 'SHIFTED RIGHT'); txt(g, 22, 40, 'INPUT', 'floor-t'); txt(g, 22, 54, '<s> sorry your saree is', 'n-label', { style: 'font-size:9.5px' }); txt(g, 22, 74, 'TARGET', 'floor-t'); txt(g, 22, 88, 'sorry your saree is torn', 'n-label', { style: 'font-size:9.5px' }); txt(g, 22, 112, 'teacher forcing (training)', 'n-small'); },
      key: [['signal', 'Blue fill: the decoder input blocks'], ['story', 'Shifted by one: each position predicts the next word']] },
    { on: ['d-msk'], opt: { frame: 'd' }, count: 'Masked: grey cells are <b>blocked</b>',
      extra: g => { panel(g, 'CAUSAL MASK, 5 × 5'); maskGrid(g, 72, 30, 5, 17, ['<s>', 'sorry', 'your', 'saree', 'is']); },
      key: [['w2', 'Orange cell: allowed (itself or an earlier word)'], ['wbase', 'Grey cell: blocked, score set to −∞']] },
    { on: ['d-msk'], opt: { frame: 'd' }, count: 'Why hide later words? <b>?</b>',
      extra: g => { panel(g, 'WHY THE MASK?'); txt(g, 22, 46, '"your" must predict', 'n-small'); txt(g, 22, 60, 'the next word, "saree"', 'n-small'); txt(g, 22, 84, 'may it see "saree"?', 'n-label'); txt(g, 22, 108, 'yes or no, and why?', 'n-small'); },
      key: [['w2', 'Orange: what a position may see'], ['wbase', 'Grey: what it must not see']] },
    { on: ['d-crs', 'd-an2', 'd-ffn', 'd-an3'], opt: { mem: true, frame: 'd' }, count: 'Cross-attention: <b>Q from decoder, K and V from encoder</b>',
      extra: g => { panel(g, 'DECODER LAYER: 3 SUB-LAYERS'); txt(g, 22, 46, '1. masked self-attention', 'n-small'); txt(g, 22, 64, '2. cross-attention', 'n-label'); txt(g, 22, 82, '3. feed-forward', 'n-small'); txt(g, 22, 106, 'each + add and norm', 'n-small'); },
      key: [['w1', 'Blue line: keys and values from the encoder'], ['w2', 'Orange frame: one decoder layer, repeated 6 times']] },
    { on: ['d-lin', 'd-sm'], opt: {}, count: 'Linear + softmax: <b>"torn"</b> most likely',
      extra: g => { panel(g, 'NEXT-TOKEN PROBABILITIES');
        BAR_WORDS.forEach(([w, p], k) => { txt(g, 62, 42 + k * 17, w, 'n-small', { 'text-anchor': 'end' }); svg('rect', { x: 68, y: 33 + k * 17, width: p * 140, height: 11, rx: 3, style: 'fill:var(--w1)' }, g); txt(g, 72 + p * 140, 42 + k * 17, p.toFixed(2), 'n-small'); }); },
      key: [['w1', 'Blue bars: probability of each next word (illustrative)']] },
    { on: ['d*'], opt: { mem: true, outTok: '<s> sorry your saree is torn' }, count: 'Auto-regressive: <b>one token per step</b>',
      extra: g => { panel(g, 'WRITING THE REPLY'); ['<s>', '<s> sorry', '<s> sorry your', '… saree is', '… is torn </s>'].forEach((s, k) => txt(g, 22, 40 + k * 17, (k + 1) + '. ' + s, k === 4 ? 'n-label' : 'n-small')); },
      key: [['w1', 'Blue line: encoder output, computed once and reused'], ['signal', 'Blue fill: the decoder, run once per new token']] }
  ];
  function renderArch(i) {
    clear(arG);
    const st = ARCH[i];
    archBase(arG, st.on, st.opt);
    st.extra(arG);
    $('#arch-count').innerHTML = st.count;
    $('#arch-key').innerHTML = keyHTML(st.key);
  }
  renderArch(0);
  const archCtl = Path.scrolly($('#arch-scrolly'), i => renderArch(i));
  archJump = i => {
    archCtl.go(i);
    const card = $('#arch-scrolly').querySelectorAll('.step')[i].querySelector('.scard');
    if (card.scrollIntoView) card.scrollIntoView({ block: 'center' });
  };
  window.L6.archJump = i => archJump(i);

  /* ======================================================
     2. Word order scene
     ====================================================== */
  const PS = $('#pos');
  const psG = svg('g', {}, PS);
  const S1 = ['dog', 'bites', 'man'], S2 = ['man', 'bites', 'dog'];
  const vec = v => '[' + v.map(x => x.toFixed(3).replace('-', '−')).join(', ') + ']';
  function sentenceRows(g, withPos, showOut, hideOut) {
    [[S1, 40], [S2, 140]].forEach(([s, y], r) => {
      txt(g, 8, y - 14, (r ? 'SENTENCE 2: ' : 'SENTENCE 1: ') + s.join(' ').toUpperCase(), 'floor-t');
      const D = orderDemo(s, withPos);
      s.forEach((w, p) => {
        const x = 8 + p * 117, isDog = w === 'dog';
        svg('rect', { class: 'tok', x, y, width: 112, height: 24, rx: 6, style: isDog ? 'stroke:var(--w2);stroke-width:2' : '' }, g);
        txt(g, x + 6, y + 16, w + ' ' + vec(D.X[p]), 'n-small', { style: 'font-size:8.5px' });
        if (showOut && isDog) {
          const st = hideOut ? 'fill:var(--panel-2);stroke:var(--wbase);stroke-dasharray:4 3' : withPos ? 'fill:var(--ok-soft);stroke:var(--ok)' : 'fill:var(--bad-soft);stroke:var(--bad)';
          svg('rect', { x, y: y + 32, width: 112, height: 24, rx: 6, style: st }, g);
          txt(g, x + 6, y + 48, 'out ' + (hideOut ? '[?, ?]' : vec(D.out[p])), 'n-label', { style: 'font-size:9px' });
        }
      });
    });
  }
  function waveChart(g, pairs, d, mark, maxPos) {
    const P = maxPos || 50, x0 = 30, x1 = 350, y0 = 40, H = 150;
    svg('line', { class: 'link wb', x1: x0, y1: y0 + H / 2, x2: x1, y2: y0 + H / 2, style: 'stroke-width:1' }, g);
    txt(g, x0 - 4, y0 + 4, '+1', 'n-small', { 'text-anchor': 'end' });
    txt(g, x0 - 4, y0 + H + 4, '−1', 'n-small', { 'text-anchor': 'end' });
    txt(g, x0, y0 + H + 18, 'position 0', 'n-small');
    txt(g, x1, y0 + H + 18, String(P), 'n-small', { 'text-anchor': 'end' });
    pairs.forEach(([dim, colour, dash]) => {
      let dd = '';
      for (let p = 0; p <= P; p += P / 200) {
        const v = pe(p, d)[dim];
        dd += (p ? 'L' : 'M') + (x0 + (p / P) * (x1 - x0)).toFixed(1) + ' ' + (y0 + H / 2 - v * H / 2).toFixed(1);
      }
      svg('path', { class: 'link', d: dd, style: 'stroke:var(--' + colour + ');stroke-width:1.8' + (dash ? ';stroke-dasharray:5 4' : '') }, g);
    });
    if (mark) mark.forEach(([p, dim, colour]) => {
      const v = pe(p, d)[dim], x = x0 + (p / P) * (x1 - x0), y = y0 + H / 2 - v * H / 2;
      svg('circle', { cx: x, cy: y, r: 4.5, style: 'fill:var(--' + colour + ');stroke:var(--ink)' }, g);
      txt(g, x + 8, y + (dim % 2 ? 12 : -6), f4(v), 'n-label');
    });
  }
  const POS = [
    { draw: g => sentenceRows(g, false, false), count: 'Same three words, <b>two meanings</b>', key: [['w2', 'Orange outline: the word "dog"'], ['wbase', 'Each box: word and its 2-number embedding']] },
    { draw: g => sentenceRows(g, false, true, true), count: 'Is "dog" different? <b>?</b>', key: [['w2', 'Orange outline: "dog"'], ['wbase', 'Grey dashed box: the output of "dog", still hidden', true]] },
    { draw: g => sentenceRows(g, false, true), count: '"dog" → <b>[0.802, 0.599]</b> in both', key: [['bad', 'Red: same output in both sentences, so order is lost']] },
    { draw: g => sentenceRows(g, true, true), count: 'With positions: <b>[1.290, 1.032]</b> vs <b>[1.696, 0.060]</b>', key: [['ok', 'Green: outputs now differ, so order is kept'], ['wbase', 'Box: embedding + [sin pos, cos pos]']] },
    { draw: g => {
      txt(g, 8, 18, 'ADD THE POSITION NUMBER ITSELF?', 'floor-t');
      [[0, 'pos 0'], [1, 'pos 1'], [10, 'pos 10'], [50, 'pos 50'], [500, 'pos 500']].forEach(([p, l], k) => {
        const w = Math.min(250, 20 + p * 0.5);
        txt(g, 60, 52 + k * 34, l, 'n-small', { 'text-anchor': 'end' });
        svg('rect', { x: 68, y: 40 + k * 34, width: w, height: 16, rx: 4, style: 'fill:var(--' + (p >= 50 ? 'bad' : 'w1') + ');fill-opacity:.8' }, g);
        txt(g, 74 + w, 52 + k * 34, '+' + p, 'n-small');
      });
      txt(g, 68, 222, 'word values are about ±1; big positions drown them', 'n-small');
    }, count: 'Raw numbers grow <b>without limit</b>', key: [['w1', 'Blue: small positions, fine'], ['bad', 'Red: large positions swamp the word vector']] },
    { draw: g => { txt(g, 8, 18, 'i = 0: SINE IN DIMENSION 0, COSINE IN DIMENSION 1', 'floor-t'); waveChart(g, [[0, 'w1'], [1, 'w2', true]], 16); },
      count: 'sin for even, cos for odd, values in <b>[−1, 1]</b>', key: [['w1', 'Blue: PE(pos, 0) = sin(pos)'], ['w2', 'Orange dashed: PE(pos, 1) = cos(pos)', true]] },
    { draw: g => { txt(g, 8, 18, 'd = 16: FOUR SPEEDS', 'floor-t'); waveChart(g, [[0, 'w1'], [2, 'w2'], [4, 'w3'], [6, 'w4']], 16); },
      count: 'Fast waves first, <b>slow</b> waves later', key: [['w1', 'Blue: i = 0 (divisor 1)'], ['w2', 'Orange: i = 1 (divisor 3.16)'], ['w3', 'Purple: i = 2 (divisor 10)'], ['w4', 'Pink: i = 3 (divisor 31.6)']] },
    { draw: g => { txt(g, 8, 18, 'POSITION 1, PAIR i = 0 (POSITIONS 0 TO 10)', 'floor-t'); waveChart(g, [[0, 'w1'], [1, 'w2', true]], 16, [[1, 0, 'w1'], [1, 1, 'w2']], 10); },
      count: 'sin(1) ≈ <b>0.8415</b>, cos(1) ≈ <b>0.5403</b>', key: [['w1', 'Blue dot: PE(1, 0) = sin 1'], ['w2', 'Orange dot: PE(1, 1) = cos 1']] },
    { draw: g => {
      txt(g, 8, 18, 'LEARNED TABLE: ONE ROW PER POSITION', 'floor-t');
      const rows = ['0', '1', '2', '…', '511'];
      rows.forEach((r, k) => {
        txt(g, 40, 52 + k * 24, r, 'n-small', { 'text-anchor': 'end' });
        for (let c = 0; c < 12; c++) svg('rect', { class: 'cellbg', x: 48 + c * 22, y: 40 + k * 24, width: 22, height: 18, style: r === '…' ? '' : 'fill:var(--w3);fill-opacity:' + (0.15 + ((k * 7 + c * 3) % 10) / 20).toFixed(2) }, g);
      });
      txt(g, 40, 52 + 5 * 24, '512', 'n-small', { 'text-anchor': 'end' });
      svg('rect', { x: 48, y: 40 + 5 * 24, width: 264, height: 18, rx: 3, style: 'fill:var(--bad-soft);stroke:var(--bad);stroke-dasharray:4 3' }, g);
      txt(g, 180, 52 + 5 * 24, 'no row: too long for BERT', 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--bad)' });
      txt(g, 180, 200, '512 positions × 768 = 393,216 weights', 'n-label', { 'text-anchor': 'middle' });
    }, count: 'Learned: <b>393,216</b> weights in BERT-base', key: [['w3', 'Purple cells: learned numbers, one row per position'], ['bad', 'Red dashed: a position the table does not have', true]] }
  ];
  function renderPos(i) {
    clear(psG);
    POS[i].draw(psG);
    $('#pos-count').innerHTML = POS[i].count;
    $('#pos-key').innerHTML = keyHTML(POS[i].key);
  }
  renderPos(0);
  Path.scrolly($('#pos-scrolly'), i => renderPos(i));

  /* ======================================================
     3. Position waves lab
     ====================================================== */
  const PW = $('#pw-svg');
  const pwG = svg('g', {}, PW);
  let pwD = 16;
  function renderWaves() {
    const pos = +$('#pw-pos').value, k = +$('#pw-k').value;
    $('#pw-posv').textContent = pos; $('#pw-kv').textContent = k;
    clear(pwG);
    const x0 = 28, W = 326, y0 = 12, H = 160, cw = W / 51, ch = H / pwD;
    for (let p = 0; p <= 50; p++) {
      const v = pe(p, pwD);
      for (let r = 0; r < pwD; r++) {
        const c = v[r] >= 0 ? 'w1' : 'w2';
        svg('rect', { x: (x0 + p * cw).toFixed(2), y: (y0 + r * ch).toFixed(2), width: cw.toFixed(2), height: ch.toFixed(2), style: 'fill:var(--' + c + ');fill-opacity:' + Math.abs(v[r]).toFixed(2) }, pwG);
      }
    }
    [pos, pos + k].forEach(p => { if (p <= 50) svg('rect', { x: (x0 + p * cw).toFixed(2), y: y0, width: cw.toFixed(2), height: H, style: 'fill:none;stroke:var(--ink);stroke-width:1.6' }, pwG); });
    txt(pwG, x0 - 4, y0 + 8, 'dim 0', 'n-small', { 'text-anchor': 'end', style: 'font-size:7px' });
    txt(pwG, x0 - 4, y0 + H, 'dim ' + (pwD - 1), 'n-small', { 'text-anchor': 'end', style: 'font-size:7px' });
    txt(pwG, x0, y0 + H + 14, 'position 0', 'n-small');
    txt(pwG, x0 + W, y0 + H + 14, 'position 50', 'n-small', { 'text-anchor': 'end' });
    const a = pe(pos, pwD), b = pe(pos + k, pwD), z = pe(k, pwD), o = pe(0, pwD);
    const show = a.slice(0, 8).map(f4);
    $('#pw-vec').textContent = 'PE(' + pos + ') = [' + show.join(', ') + (pwD > 8 ? ', …' : '') + ']';
    const d1 = dot(a, b), d0 = dot(o, z), ds = dot(a, a);
    $('#pw-dot').textContent = f4(d1);
    $('#pw-dot0').textContent = f4(d0);
    $('#pw-self').textContent = f4(ds);
    PW.dataset.dot = d1.toFixed(6);
    $('#pw-insight').innerHTML = 'The two outlined columns are ' + k + ' apart. Their dot product is <b>' + f4(d1) + '</b>, the same as for positions 0 and ' + k +
      ': it depends only on the gap, because sin a sin b + cos a cos b = cos(a − b). A vector with itself always gives d / 2 = <b>' + (pwD / 2) + '</b>.' +
      (pos + k > 50 ? ' (Position ' + (pos + k) + ' is off the chart, but the formula still gives it a vector.)' : '');
  }
  seg($('#pw-d'), v => { pwD = +v; renderWaves(); })('16');
  $('#pw-pos').addEventListener('input', renderWaves);
  $('#pw-k').addEventListener('input', renderWaves);

  /* ======================================================
     4. Mask lab
     ====================================================== */
  const MK = $('#mk-svg');
  const mkG = svg('g', {}, MK);
  const REPLY = ['<s>', 'sorry', 'your', 'saree', 'is', 'torn', 'refund', 'soon'];
  const MSG = ['saadi', 'phaati', 'gayi', 'chhe', 'mane', 'refund', 'joie', 'chhe'];
  let mkType = 'dec';
  function renderMask() {
    const m = +$('#mk-m').value, n = +$('#mk-n').value, off = $('#mk-off').checked;
    $('#mk-mv').textContent = m; $('#mk-nv').textContent = n;
    const M = maskModel(mkType, m, n, off);
    clear(mkG);
    const rowsL = mkType === 'enc' ? MSG.slice(0, n) : REPLY.slice(0, m);
    const colsL = mkType === 'dec' ? REPLY.slice(0, m) : MSG.slice(0, n);
    const cell = Math.min(21, 168 / Math.max(M.rows, M.cols)), x0 = 120, y0 = 46;
    txt(mkG, 8, 16, (mkType === 'enc' ? 'ENCODER SELF-ATTENTION' : mkType === 'dec' ? 'DECODER MASKED SELF-ATTENTION' : 'DECODER CROSS-ATTENTION') + ': ROWS = QUERIES', 'floor-t');
    colsL.forEach((c, j) => txt(mkG, x0 + j * cell + cell / 2, y0 - 4, c, 'n-small', { 'text-anchor': 'start', transform: 'rotate(-40 ' + (x0 + j * cell + cell / 2) + ' ' + (y0 - 4) + ')', style: 'font-size:7.5px' }));
    rowsL.forEach((r, i) => {
      txt(mkG, x0 - 4, y0 + i * cell + cell / 2 + 3, r, 'n-small', { 'text-anchor': 'end', style: 'font-size:8px' });
      M.cells[i].forEach((st, j) => {
        const fill = st === 'ok' ? 'fill:var(--w1);fill-opacity:.45' : st === 'blocked' ? 'fill:var(--wbase);fill-opacity:.5' : 'fill:var(--bad);fill-opacity:.6';
        svg('rect', { class: 'cellbg', x: x0 + j * cell, y: y0 + i * cell, width: cell, height: cell, style: fill, 'data-st': st }, mkG);
      });
    });
    $('#mk-grid').textContent = M.rows + ' × ' + M.cols;
    $('#mk-allow').textContent = M.allowed;
    $('#mk-block').textContent = M.blocked;
    const key = [['w1', 'Blue cell: allowed (query may look at this key)']];
    if (mkType === 'dec') key.push(off ? ['bad', 'Red cell: a later word the model can now see, so it copies the answer'] : ['wbase', 'Grey cell: blocked by the mask (score −∞)']);
    $('#mk-key').innerHTML = keyHTML(key);
    const v = $('#mk-verdict');
    const bad = mkType === 'dec' && off;
    v.className = 'verdict ' + (bad ? 'bad' : 'ok');
    v.innerHTML = mkType === 'enc'
      ? 'Encoder: the whole message is known, so all ' + M.total + ' cells are allowed (n² = ' + n + '²).'
      : mkType === 'cross'
        ? 'Cross-attention: every reply word may look at the whole message: ' + m + ' × ' + n + ' = ' + M.total + ' cells, a rectangle.'
        : bad
          ? 'Cheating: ' + M.cheat + ' red cells let a word see the words after it, which are the answers it must predict. Training would look perfect and generation would fail.'
          : 'Masked: ' + M.allowed + ' allowed = ' + m + ' × ' + (m + 1) + ' / 2, and ' + M.blocked + ' blocked = ' + m + ' × ' + (m - 1) + ' / 2. No word sees its future.';
    const mOn = mkType !== 'enc', nOn = mkType !== 'dec';
    $('#mk-m').disabled = !mOn; $('#mk-n').disabled = !nOn; $('#mk-off').disabled = mkType !== 'dec';
  }
  seg($('#mk-type'), v => { mkType = v; renderMask(); })('dec');
  ['#mk-m', '#mk-n'].forEach(s => $(s).addEventListener('input', renderMask));
  $('#mk-off').addEventListener('change', renderMask);
})();
