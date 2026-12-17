/* NLP Lecture 9: three shapes scene, timeline scene, job matcher lab, parameter estimator lab */
(function () {
  const { svg, $, $$, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fmt = x => Math.round(x).toLocaleString('en-US');
  const short = x => x >= 1e9 ? (x / 1e9).toFixed(1) + ' B' : (x / 1e6).toFixed(1) + ' M';
  function box(g, x, y, w, h, label, style, cls) {
    svg('rect', { class: 'n-body', x, y, width: w, height: h, rx: 7, style: style || '' }, g);
    if (label) txt(g, x + w / 2, y + h / 2 + 4, label, cls || 'n-small', { 'text-anchor': 'middle' });
  }
  const tint = (c, o) => 'fill:var(--' + c + ');fill-opacity:' + (o === undefined ? 0.18 : o) + ';stroke:var(--' + c + ')';
  const arrow = (g, x1, y1, x2, y2, c, w) => svg('line', { class: 'link', x1, y1, x2, y2, style: 'stroke:var(--' + (c || 'wbase') + ');stroke-width:' + (w || 2) }, g);

  /* model maths, shared with the verify script */
  const maskPairs = (n, causal) => causal ? n * (n + 1) / 2 : n * n;
  function estimate(arch, L, d, V) {
    const per = arch === 'encdec' ? 28 : 12; /* encoder 12d² + decoder 16d² per layer pair */
    const blocks = per * L * d * d;
    const emb = V * d;
    return { blocks, emb, total: blocks + emb };
  }
  const JOB_BEST = ['enc', 'enc', 'dec', 'dec', 'encdec', 'encdec'];
  window.L9 = { maskPairs, estimate, JOB_BEST };

  /* ---------- drawing pieces ---------- */
  /* two stacks: encoder left (blue), decoder right (orange), cross-attention purple */
  function stacks(g, show) {
    const on = k => show.includes(k);
    const encOp = on('enc') ? 1 : 0.2, decOp = on('dec') ? 1 : 0.2;
    txt(g, 90, 22, 'ENCODER', 'floor-t', { 'text-anchor': 'middle', style: 'opacity:' + encOp });
    txt(g, 270, 22, 'DECODER', 'floor-t', { 'text-anchor': 'middle', style: 'opacity:' + decOp });
    for (let k = 0; k < 3; k++) {
      const y = 150 - k * 42;
      const ge = svg('g', { style: 'opacity:' + encOp }, g);
      box(ge, 40, y, 100, 32, 'self-attn + FFN', tint('w1'));
      const gd = svg('g', { style: 'opacity:' + decOp }, g);
      box(gd, 210, y, 120, 32, on('cross') ? 'masked + cross + FFN' : 'masked attn + FFN', tint('w2'));
      if (on('cross')) arrow(g, 140, 82, 210, y + 16, 'w3', 1.6);
    }
    const gi = svg('g', { style: 'opacity:' + encOp }, g);
    box(gi, 40, 198, 100, 26, on('enc') ? 'input text' : '', tint('wbase', 0.12));
    const go = svg('g', { style: 'opacity:' + decOp }, g);
    box(go, 210, 198, 120, 26, on('dec') ? 'output so far' : '', tint('wbase', 0.12));
  }
  /* mask grid: rows are queries, columns keys; open cells filled */
  function maskGrid(g, n, causal, x0, y0, cell, colour, label, hideCount) {
    const toks = ['my', 'saree', 'is', 'torn', 'please', 'help', 'me', 'now'].slice(0, n);
    toks.forEach((t, j) => txt(g, x0 + j * cell + cell / 2, y0 - 6, t, 'n-small', { 'text-anchor': 'middle', style: 'font-size:9px' }));
    toks.forEach((t, i) => {
      txt(g, x0 - 5, y0 + i * cell + cell / 2 + 3, t, 'n-small', { 'text-anchor': 'end', style: 'font-size:9px' });
      toks.forEach((_, j) => {
        const open = !causal || j <= i;
        svg('rect', { class: 'cellbg', x: x0 + j * cell, y: y0 + i * cell, width: cell, height: cell }, g);
        if (open) svg('rect', { x: x0 + j * cell + 2, y: y0 + i * cell + 2, width: cell - 4, height: cell - 4, rx: 3, style: 'fill:var(--' + colour + ');fill-opacity:.55' }, g);
      });
    });
    if (label) txt(g, x0 + n * cell / 2, y0 + n * cell + 18, hideCount ? label + ' = ?' : label + ' = ' + maskPairs(n, causal), 'n-label', { 'text-anchor': 'middle' });
  }
  function tokenRow(g, toks, y, hi, cls) {
    const W = 360, n = toks.length;
    toks.forEach((t, i) => {
      const x = (W / n) * (i + 0.5), w = Math.min(70, W / n - 6);
      svg('rect', { class: 'tok' + (i === hi ? ' ' + (cls || 'q') : ''), x: x - w / 2, y: y - 14, width: w, height: 22, rx: 6 }, g);
      txt(g, x, y + 1, t, i === hi ? 'n-label' : 'n-small', { 'text-anchor': 'middle' });
    });
    return i => (W / n) * (i + 0.5);
  }

  /* ======================================================
     1. Three shapes scene
     ====================================================== */
  const SH = $('#sh');
  const shG = svg('g', {}, SH);
  const SHS = [
    { draw: g => stacks(g, ['enc', 'dec', 'cross']), count: 'Lecture 6: <b>encoder + decoder</b>',
      key: [['w1', 'Blue: encoder blocks (read the input)'], ['w2', 'Orange: decoder blocks (write the output)'], ['w3', 'Purple: cross-attention, decoder looks at encoder']] },
    { draw: g => stacks(g, ['enc']), count: 'Encoder-only: <b>BERT shape</b>',
      key: [['w1', 'Blue: the encoder stack we keep'], ['wbase', 'Faded: the decoder we threw away']] },
    { draw: g => { txt(g, 4, 18, 'ENCODER MASK: EVERY CELL OPEN', 'floor-t'); maskGrid(g, 6, false, 120, 44, 24, 'w1', '6 × 6'); },
      count: 'Full mask: <b>36</b> pairs for 6 tokens', key: [['w1', 'Blue cell: this row (query) may look at this column (key)']] },
    { draw: g => {
      txt(g, 4, 18, 'MASKED LANGUAGE MODELLING', 'floor-t');
      const x = tokenRow(g, ['my', 'saree', '[MASK]', 'torn'], 120, 2, 'm');
      [0, 1, 3].forEach(i => arrow(g, x(i), 106, x(2), 72, 'w1', 2));
      box(g, x(2) - 40, 40, 80, 28, 'is', tint('w1', 0.25), 'n-label');
      txt(g, 180, 180, 'left and right words both help fill the blank', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'BERT fills <b>[MASK]</b>', key: [['w1', 'Blue arrows: context from both sides'], ['def', 'Purple token: hidden word to predict']] },
    { draw: g => {
      txt(g, 4, 18, 'CAN THE BLANK USE "TORN"?', 'floor-t');
      const x = tokenRow(g, ['my', 'saree', '[MASK]', 'torn'], 120, 2, 'm');
      [0, 1].forEach(i => arrow(g, x(i), 106, x(2), 72, 'w1', 2));
      svg('line', { class: 'link', x1: x(3), y1: 106, x2: x(2), y2: 72, style: 'stroke:var(--w1);stroke-width:2;stroke-dasharray:5 4' }, g);
      txt(g, x(3) + 6, 86, '?', 'n-label');
      box(g, x(2) - 40, 40, 80, 28, '?', tint('w1', 0.25), 'n-label');
    }, count: 'Does the right side help? <b>?</b>', key: [['w1', 'Blue: context from the left'], ['w1', 'Dashed blue: context from the right, allowed or not?', true]] },
    { draw: g => stacks(g, ['dec']), count: 'Decoder-only: <b>GPT shape</b>',
      key: [['w2', 'Orange: the decoder stack we keep (no cross-attention)'], ['wbase', 'Faded: the encoder we threw away']] },
    { draw: g => { txt(g, 4, 18, 'DECODER MASK: ONLY EARLIER TOKENS', 'floor-t'); maskGrid(g, 6, true, 120, 44, 24, 'w2', 'open cells', true); },
      count: 'Causal mask, 6 tokens: <b>?</b> pairs', key: [['w2', 'Orange cell: allowed (key at or before the query)'], ['wbase', 'Empty cell: blocked, set to minus infinity']] },
    { draw: g => {
      txt(g, 4, 18, 'CAUSAL LANGUAGE MODELLING', 'floor-t');
      const x = tokenRow(g, ['your', 'saree', 'ships', '?'], 120, 3);
      [0, 1, 2].forEach(i => arrow(g, x(i), 106, x(3), 72, 'w2', 2));
      box(g, x(3) - 40, 40, 80, 28, 'today', tint('w2', 0.25), 'n-label');
      txt(g, 180, 180, 'predict, append, predict again', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'GPT predicts the <b>next token</b>', key: [['w2', 'Orange arrows: only earlier words are visible'], ['signal', 'Blue outline: the position being predicted']] },
    { draw: g => {
      txt(g, 4, 18, 'T5: TEXT IN, TEXT OUT', 'floor-t');
      box(g, 10, 40, 340, 30, 'translate English to German: thank you', tint('wbase', 0.12));
      arrow(g, 100, 70, 100, 98, 'w1');
      box(g, 40, 98, 120, 40, 'encoder', tint('w1'), 'n-label');
      arrow(g, 160, 118, 200, 118, 'w3', 2.4);
      box(g, 200, 98, 120, 40, 'decoder', tint('w2'), 'n-label');
      arrow(g, 260, 138, 260, 166, 'w2');
      box(g, 200, 166, 120, 30, 'danke', tint('w2', 0.3), 'n-label');
      txt(g, 180, 222, 'summarize: …  →  short summary', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'Encoder-decoder: <b>T5</b>', key: [['w1', 'Blue: encoder reads the prefixed input'], ['w3', 'Purple: cross-attention'], ['w2', 'Orange: decoder writes the answer as text']] },
    { draw: g => {
      const rows = [['', 'Enc-only', 'Dec-only', 'Enc-dec'], ['mask', 'full', 'causal', 'both'], ['trained', 'fill blank', 'next token', 'fill spans'], ['good at', 'sort, tag', 'write, chat', 'translate'], ['example', 'BERT', 'GPT', 'T5']];
      const col = ['w1', 'w2', 'w3'];
      rows.forEach((r, i) => r.forEach((c, j) => {
        if (i && j) svg('rect', { x: 78 + (j - 1) * 94, y: 22 + i * 40, width: 88, height: 32, rx: 6, style: tint(col[j - 1], 0.15) }, g);
        txt(g, j ? 122 + (j - 1) * 94 : 6, 42 + i * 40, c, i === 0 || j === 0 ? 'n-label' : 'n-small', { 'text-anchor': j ? 'middle' : 'start' });
      }));
    }, count: 'Three shapes, <b>three jobs</b>', key: [['w1', 'Blue: encoder-only'], ['w2', 'Orange: decoder-only'], ['w3', 'Purple: encoder-decoder']] }
  ];
  function renderSH(i) {
    clear(shG);
    SHS[i].draw(shG);
    $('#sh-count').innerHTML = SHS[i].count;
    $('#sh-key').innerHTML = keyHTML(SHS[i].key);
  }
  renderSH(0);
  Path.scrolly($('#sh-scrolly'), i => renderSH(i));

  /* ======================================================
     2. Timeline scene
     ====================================================== */
  const FAM = { enc: ['w1', 70, 'encoder-only'], dec: ['w2', 120, 'decoder-only'], encdec: ['w3', 170, 'encoder-decoder'] };
  const MODELS = [
    { n: 'Transformer', y: 2017, f: 'encdec', s: '', step: 0 },
    { n: 'GPT-1', y: 2018, f: 'dec', s: '117 M', step: 1 },
    { n: 'BERT', y: 2018, f: 'enc', s: '110 M, 340 M', step: 1 },
    { n: 'GPT-2', y: 2019, f: 'dec', s: '1.5 B', step: 2 },
    { n: 'RoBERTa', y: 2019, f: 'enc', s: '', step: 2 },
    { n: 'DistilBERT', y: 2019, f: 'enc', s: '66 M', step: 2 },
    { n: 'T5', y: 2019, f: 'encdec', s: 'up to 11 B', step: 4 },
    { n: 'BART', y: 2019, f: 'encdec', s: '', step: 4 },
    { n: 'GPT-3', y: 2020, f: 'dec', s: '175 B', step: 5 },
    { n: 'T0', y: 2021, f: 'encdec', s: '', step: 6 },
    { n: 'InstructGPT', y: 2022, f: 'dec', s: '', step: 6 },
    { n: 'Flan-T5', y: 2022, f: 'encdec', s: '', step: 6 },
    { n: 'IndicBERT', y: 2020, f: 'enc', s: '', step: 7 },
    { n: 'MuRIL', y: 2021, f: 'enc', s: '', step: 7 },
    { n: 'Llama', y: 2023, f: 'dec', s: '7 B and up', step: 7 }
  ];
  const yearX = y => 36 + (y - 2017) * 50;
  function timeline(g, upto, hiStep) {
    arrow(g, 20, 206, 348, 206, 'wbase', 1.5);
    for (let y = 2017; y <= 2023; y++) { svg('line', { class: 'link wb', x1: yearX(y), y1: 202, x2: yearX(y), y2: 210 }, g); txt(g, yearX(y), 226, String(y), 'n-small', { 'text-anchor': 'middle' }); }
    Object.values(FAM).forEach(([c, y, nm]) => txt(g, 4, y - 18, nm.toUpperCase(), 'floor-t', { style: 'fill:var(--' + c + ')' }));
    const slot = {};
    MODELS.filter(m => m.step <= upto).forEach(m => {
      const [c, yy] = FAM[m.f];
      const k = m.y + m.f; slot[k] = (slot[k] || 0) + 1;
      const x = yearX(m.y), y = yy + (slot[k] - 1) * 13 - 4;
      const hot = m.step === hiStep;
      svg('circle', { cx: x, cy: y, r: hot ? 6 : 4, style: 'fill:var(--' + c + ');opacity:' + (hot ? 1 : 0.45) }, g);
      txt(g, x + 8, y + 4, m.n + (hot && m.s ? ' · ' + m.s : ''), hot ? 'n-label' : 'n-small', { style: hot ? '' : 'opacity:.6;font-size:9px' });
    });
  }
  const famKey = [['w1', 'Blue: encoder-only'], ['w2', 'Orange: decoder-only'], ['w3', 'Purple: encoder-decoder']];
  const TLS = [
    { s: 0, count: '2017: the <b>Transformer</b>', key: [['w3', 'Purple: encoder-decoder, built for translation']] },
    { s: 1, count: '2018: <b>GPT-1</b> and <b>BERT</b>', key: famKey.slice(0, 2).concat([['w3', 'Purple: encoder-decoder (faded: earlier)']]) },
    { s: 2, count: '2019: <b>GPT-2</b>, RoBERTa, DistilBERT', key: famKey },
    { s: 3, count: 'GPT-3 ÷ GPT-2 = <b>?</b>', key: [['w2', 'Orange bars: two decoder-only models, height = parameters']] },
    { s: 4, count: '2019: <b>T5</b> and BART', key: famKey },
    { s: 5, count: '2020: <b>GPT-3</b>, 175 B', key: famKey },
    { s: 6, count: '2021 to 2022: <b>instruction-tuned</b>', key: famKey },
    { s: 7, count: '2023 on: <b>open</b> and Indian-language models', key: famKey }
  ];
  const TL = $('#tl');
  const tlG = svg('g', {}, TL);
  function renderTL(i) {
    clear(tlG);
    if (i === 3) {
      txt(tlG, 4, 18, 'PARAMETERS, SAME SCALE', 'floor-t');
      svg('rect', { x: 90, y: 196 - 1.5 * 0.9, width: 60, height: Math.max(2, 1.5 * 0.9), style: 'fill:var(--w2)' }, tlG);
      svg('rect', { x: 210, y: 196 - 175 * 0.9, width: 60, height: 175 * 0.9, style: 'fill:var(--w2)' }, tlG);
      txt(tlG, 120, 214, 'GPT-2: 1.5 B', 'n-small', { 'text-anchor': 'middle' });
      txt(tlG, 240, 214, 'GPT-3: 175 B', 'n-small', { 'text-anchor': 'middle' });
      txt(tlG, 180, 234, '175 ÷ 1.5 = ?', 'n-label', { 'text-anchor': 'middle' });
    } else {
      timeline(tlG, i, i);
    }
    $('#tl-count').innerHTML = TLS[i].count;
    $('#tl-key').innerHTML = keyHTML(TLS[i].key);
  }
  renderTL(0);
  Path.scrolly($('#tl-scrolly'), i => renderTL(i));

  /* ======================================================
     3. Job matcher lab
     ====================================================== */
  const FNAME = { enc: 'encoder-only', dec: 'decoder-only', encdec: 'encoder-decoder' };
  const WHY = [
    { enc: 'A fixed set of three labels. An encoder sees the whole message in both directions and a tiny head picks the label; DistilBERT can do it cheaply on every message.', dec: 'A decoder can be prompted to write a label, but it is bigger and slower per message than a small encoder with a classifier head.', encdec: 'It would write the label as text, which works, but a decoder stack is not needed to pick one of three labels.' },
    { enc: 'Finding names is token classification: one label per token. The encoder gives one context vector per token, using words on both sides.', dec: 'A causal model labels each token without seeing the words after it, so "Patola" cannot use "sarees" on its right.', encdec: 'Possible as text-to-text, but tagging every token is simplest with an encoder and a token head.' },
    { enc: 'An encoder has no decoder to produce new tokens; it can only label what it reads.', dec: 'Writing new text is next-token prediction, exactly what a decoder-only model is trained for.', encdec: 'It can write replies, but a decoder-only chat model is the usual best fit for open-ended writing.' },
    { enc: 'An encoder cannot continue text: it was trained to fill blanks, not to add the next word.', dec: 'Autocomplete is the next-token task itself, read left to right as the staff type.', encdec: 'There is no separate input to encode: the text being typed is the only sequence.' },
    { enc: 'An encoder reads Gujarati but has no decoder to write English.', dec: 'A large decoder can translate when prompted, but the classic best fit is an encoder for the source and a decoder for the target.', encdec: 'Encoder reads the Gujarati, decoder writes English, cross-attention links each English word to the source words.' },
    { enc: 'An encoder can pick out sentences (extractive) but cannot write a new one-line summary.', dec: 'A decoder-only model can summarise when prompted; it works, but the classic best fit for input-to-short-output is an encoder-decoder.', encdec: 'Long input read in full by the encoder, short new output written by the decoder: the text-to-text "summarize:" task of T5 and BART.' }
  ];
  const JOBS = ['Sort messages', 'Find names', 'Write reply', 'Autocomplete', 'Translate', 'Summarise'];
  let jobSel = -1, famSel = 'enc';
  const placed = {};
  const JB = $('#jb-svg');
  const jbG = svg('g', {}, JB);
  function drawFam(f) {
    clear(jbG);
    if (f === 'enc') { txt(jbG, 6, 16, 'ENCODER-ONLY: FULL MASK', 'floor-t'); maskGrid(jbG, 4, false, 150, 30, 18, 'w1'); }
    else if (f === 'dec') { txt(jbG, 6, 16, 'DECODER-ONLY: CAUSAL MASK', 'floor-t'); maskGrid(jbG, 4, true, 150, 30, 18, 'w2'); }
    else { txt(jbG, 6, 16, 'ENCODER-DECODER: BOTH, PLUS CROSS', 'floor-t'); maskGrid(jbG, 4, false, 70, 30, 18, 'w1'); maskGrid(jbG, 4, true, 250, 30, 18, 'w2'); arrow(jbG, 145, 66, 210, 66, 'w3', 2.4); }
    $('#jb-key').innerHTML = keyHTML(f === 'enc' ? [['w1', 'Blue: encoder, every token sees every token']] : f === 'dec' ? [['w2', 'Orange: decoder, each token sees only earlier tokens']] : [['w1', 'Blue: encoder on the input'], ['w2', 'Orange: decoder on the output'], ['w3', 'Purple: cross-attention']]);
  }
  function renderJobs(msg) {
    $$('#jb-jobs button').forEach((b, j) => {
      b.setAttribute('aria-pressed', j === jobSel ? 'true' : 'false');
      b.classList.toggle('right', placed[j] !== undefined && placed[j] === JOB_BEST[j]);
      b.classList.toggle('wrong', placed[j] !== undefined && placed[j] !== JOB_BEST[j]);
    });
    const n = Object.keys(placed).length, r = Object.keys(placed).filter(j => placed[j] === JOB_BEST[j]).length;
    $('#jb-job').textContent = jobSel < 0 ? 'none chosen' : JOBS[jobSel];
    $('#jb-placed').textContent = n + ' of 6';
    $('#jb-score').textContent = r + ' of 6';
    const v = $('#jb-verdict');
    if (msg) { v.className = 'verdict ' + msg[0]; v.innerHTML = msg[1]; }
  }
  function choose(f) {
    famSel = f; drawFam(f);
    if (jobSel < 0) { renderJobs(['wait', 'Tap a job first, then a family.']); return; }
    placed[jobSel] = f;
    const good = f === JOB_BEST[jobSel];
    renderJobs([good ? 'ok' : 'bad', (good ? 'Best fit: ' : 'Not the best fit: ') + FNAME[f] + '. ' + WHY[jobSel][f] + (good ? '' : ' Best fit: ' + FNAME[JOB_BEST[jobSel]] + '.')]);
  }
  $$('#jb-jobs button').forEach(b => b.addEventListener('click', () => {
    jobSel = +b.dataset.j;
    renderJobs(['wait', 'Job chosen: ' + JOBS[jobSel] + '. Now tap a family.']);
  }));
  const pickFam = seg($('#jb-fam'), v => choose(v));
  drawFam('enc');
  renderJobs(['wait', 'Tap a job, then a family.']);
  window.L9.pickFam = pickFam;

  /* ======================================================
     4. Parameter estimator lab
     ====================================================== */
  const PRESETS = {
    'bert-base': ['enc', 12, 768, 30522, '110 M'],
    'bert-large': ['enc', 24, 1024, 30522, '340 M'],
    distilbert: ['enc', 6, 768, 30522, '66 M'],
    gpt2: ['dec', 12, 768, 50257, '124 M'],
    't5-base': ['encdec', 12, 768, 32128, 'about 220 M'],
    gpt3: ['dec', 96, 12288, 50257, '175 B'],
    custom: null
  };
  window.L9.PRESETS = PRESETS;
  let ps = { arch: 'enc', L: 12, d: 768, V: 30522, rep: '110 M' };
  const PS = $('#ps-svg');
  const psG = svg('g', {}, PS);
  let pickArch, pickD, pickModel, quiet = false;
  function renderPS() {
    $('#ps-Lv').textContent = ps.L;
    const V = parseInt(String($('#ps-V').value).replace(/[, ]/g, ''), 10);
    const okV = Number.isFinite(V) && V > 0;
    const e = estimate(ps.arch, ps.L, ps.d, okV ? V : 0);
    $('#ps-blocks').textContent = short(e.blocks);
    $('#ps-emb').textContent = okV ? short(e.emb) : 'type V';
    $('#ps-total').textContent = short(e.total);
    $('#ps-rep').textContent = ps.rep || 'not a named model';
    PS.dataset.total = String(e.total);
    clear(psG);
    const show = Math.min(ps.L, 10);
    const drawStack = (x, c, lab) => {
      txt(psG, x + 45, 14, lab, 'floor-t', { 'text-anchor': 'middle' });
      for (let k = 0; k < show; k++) svg('rect', { x, y: 104 - (k + 1) * 8.4, width: 90, height: 6.4, rx: 2, style: 'fill:var(--' + c + ');fill-opacity:.7' }, psG);
      txt(psG, x + 100, 60, '× ' + ps.L, 'n-label');
    };
    const key = [];
    if (ps.arch !== 'dec') { drawStack(ps.arch === 'encdec' ? 30 : 120, 'w1', 'ENCODER'); key.push(['w1', 'Blue: encoder layers, 12d² each']); }
    if (ps.arch !== 'enc') { drawStack(ps.arch === 'encdec' ? 210 : 120, 'w2', 'DECODER'); key.push(['w2', 'Orange: decoder layers, ' + (ps.arch === 'encdec' ? '16d² each (with cross-attention)' : '12d² each')]); }
    if (ps.arch === 'encdec') { arrow(psG, 120, 60, 210, 60, 'w3', 2.4); key.push(['w3', 'Purple: cross-attention']); }
    if (ps.L > 10) key.push(['wbase', 'Only 10 layers drawn; the label gives the real count']);
    $('#ps-key').innerHTML = keyHTML(key);
    $('#ps-insight').innerHTML = okV
      ? 'Per layer ' + (ps.arch === 'encdec' ? '28' : '12') + ' × ' + ps.d + '² = ' + fmt((ps.arch === 'encdec' ? 28 : 12) * ps.d * ps.d) + ' weights. The embedding table is <b>' + (100 * e.emb / e.total).toFixed(1) + '%</b> of the estimate' + (e.emb / e.total < 0.05 ? ': in a big model the blocks are almost everything.' : '.')
      : 'Type the vocabulary size as a whole number, for example 30522.';
  }
  function fromControls() {
    if (quiet) return;
    ps.rep = '';
    quiet = true; pickModel('custom'); quiet = false;
    renderPS();
  }
  pickModel = seg($('#ps-model'), v => {
    const p = PRESETS[v];
    if (p && !quiet) {
      quiet = true;
      ps = { arch: p[0], L: p[1], d: p[2], V: p[3], rep: p[4] };
      $('#ps-L').value = p[1]; $('#ps-V').value = String(p[3]);
      pickArch(p[0]); pickD(String(p[2]));
      quiet = false;
    }
    if (!p && !quiet) ps.rep = '';
    if (!quiet || p) renderPS();
  });
  pickArch = seg($('#ps-arch'), v => { ps.arch = v; fromControls(); });
  pickD = seg($('#ps-d'), v => { ps.d = +v; fromControls(); });
  $('#ps-L').addEventListener('input', () => { ps.L = +$('#ps-L').value; fromControls(); });
  $('#ps-V').addEventListener('input', fromControls);
  pickModel('bert-base');
})();
