/* NLP Lecture 10: scaling laws scene, emergence scene, scaling lab, metric lab */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const sup = n => String(n).split('').map(ch => SUP[ch]).join('');
  /* 5.88 × 10²¹ */
  function sci(x, d) {
    let e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e);
    if (Number(m.toFixed(d === undefined ? 2 : d)) >= 10) { m /= 10; e += 1; }
    return m.toFixed(d === undefined ? 2 : d) + ' × 10' + sup(e);
  }
  /* 7 B, 175 B, 1.4 T, 6.31 B */
  function shortN(x) {
    const u = x >= 1e12 ? [1e12, 'T'] : x >= 1e9 ? [1e9, 'B'] : [1e6, 'M'];
    const v = x / u[0];
    const s = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
    return s.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1') + ' ' + u[1];
  }
  const ratioStr = r => r >= 100 ? r.toFixed(0) : r >= 10 ? r.toFixed(1) : r.toFixed(2);
  const box = (g, x, y, w, h, label, c, op, cls) => {
    svg('rect', { class: 'n-body', x, y, width: w, height: h, rx: 7, style: c ? 'fill:var(--' + c + ');fill-opacity:' + (op === undefined ? 0.18 : op) + ';stroke:var(--' + c + ')' : '' }, g);
    if (label) txt(g, x + w / 2, y + h / 2 + 4, label, cls || 'n-small', { 'text-anchor': 'middle' });
  };
  const line = (g, x1, y1, x2, y2, c, w, dash) => svg('line', { class: 'link', x1, y1, x2, y2, style: 'stroke:var(--' + (c || 'wbase') + ');stroke-width:' + (w || 2) + (dash ? ';stroke-dasharray:5 4' : '') }, g);
  const path = (g, pts, c, w, op, dash) => svg('path', { class: 'link', d: pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' '), style: 'fill:none;stroke:var(--' + c + ');stroke-width:' + (w || 2.2) + ';opacity:' + (op === undefined ? 1 : op) + (dash ? ';stroke-dasharray:5 4' : '') }, g);

  /* ---------- model maths, shared with the verify script ---------- */
  const powerRatio = (k, alpha) => Math.pow(k, -alpha);
  const compute = (N, D) => 6 * N * D;
  const CH = { E: 1.69, A: 406.4, B: 410.7, a: 0.34, b: 0.28 };
  const loss = (N, D) => CH.E + CH.A / Math.pow(N, CH.a) + CH.B / Math.pow(D, CH.b);
  function alt20(C) { const N = Math.sqrt(C / 120); return { N, D: 20 * N, L: loss(N, 20 * N) }; }
  const zone = r => r < 5 ? 'few' : r > 1000 ? 'many' : 'ok';
  const pTok = x => 1 / (1 + Math.exp(-1.5 * (x - 9)));     /* x = log10 N, illustrative */
  const exact = (p, k) => Math.pow(p, k);
  const xForP = p => 9 + Math.log(p / (1 - p)) / 1.5;
  const kaplanL = N => Math.pow(8.8e13 / N, 0.076);          /* illustrative constants after Kaplan et al. */
  window.L10 = { powerRatio, compute, loss, alt20, zone, pTok, exact, xForP, CH };

  /* plot frame: returns X(v), Y(v) for data coordinates */
  function frame(g, o) {
    const X = v => o.x + (v - o.xmin) / (o.xmax - o.xmin) * o.w;
    const Y = v => o.y + o.h - (v - o.ymin) / (o.ymax - o.ymin) * o.h;
    (o.yt || []).forEach(([v, l]) => { svg('line', { class: 'grid', x1: o.x, y1: Y(v), x2: o.x + o.w, y2: Y(v) }, g); txt(g, o.x - 4, Y(v) + 3, l, 'n-small', { 'text-anchor': 'end', style: 'font-size:9px' }); });
    (o.xt || []).forEach(([v, l]) => { svg('line', { class: 'grid', x1: X(v), y1: o.y, x2: X(v), y2: o.y + o.h }, g); txt(g, X(v), o.y + o.h + 12, l, 'n-small', { 'text-anchor': 'middle', style: 'font-size:9px' }); });
    svg('line', { class: 'axis', x1: o.x, y1: o.y + o.h, x2: o.x + o.w, y2: o.y + o.h }, g);
    svg('line', { class: 'axis', x1: o.x, y1: o.y, x2: o.x, y2: o.y + o.h }, g);
    if (o.xl) txt(g, o.x + o.w / 2, o.y + o.h + 26, o.xl, 'n-small', { 'text-anchor': 'middle' });
    if (o.yl) txt(g, 4, o.y - 8, o.yl, 'floor-t');
    return { X, Y };
  }
  const decades = (a, b) => { const t = []; for (let e = a; e <= b; e++) t.push([e, '10' + sup(e)]); return t; };
  const LOGL = [1.5, 2, 2.5, 3, 4].map(v => [Math.log10(v), String(v)]);

  /* ======================================================
     1. Scaling laws scene
     ====================================================== */
  const SC = $('#sc');
  const scG = svg('g', {}, SC);
  const knobKey = [['w1', 'Blue: parameters N'], ['w2', 'Orange: tokens D'], ['w3', 'Purple: compute C']];
  function loglogN(g, extra) {
    const F = frame(g, { x: 46, y: 26, w: 296, h: 170, xmin: 7, xmax: 12, ymin: Math.log10(1.3), ymax: Math.log10(3.6), xt: decades(7, 12), yt: LOGL, xl: 'parameters N (log scale)', yl: 'TEST LOSS (LOG SCALE)' });
    const pts = []; for (let x = 7; x <= 12.001; x += 0.25) pts.push([F.X(x), F.Y(Math.log10(kaplanL(Math.pow(10, x))))]);
    path(g, pts, 'w1', 2.6);
    if (extra) extra(F);
    return F;
  }
  const SCS = [
    { draw: g => {
      txt(g, 4, 18, 'THREE KNOBS, ONE RESULT', 'floor-t');
      [['N', 'parameters', 'w1', 30], ['D', 'tokens', 'w2', 100], ['C', 'compute', 'w3', 170]].forEach(([k, l, c, y]) => {
        box(g, 20, y, 110, 46, '', c);
        txt(g, 75, y + 22, k, 'n-label', { 'text-anchor': 'middle' }); txt(g, 75, y + 38, l, 'n-small', { 'text-anchor': 'middle' });
        line(g, 130, y + 23, 230, 120, c, 2);
      });
      box(g, 230, 96, 112, 48, 'test loss', 'wbase', 0.15, 'n-label');
      txt(g, 286, 164, 'lower is better', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'Three knobs: <b>N, D, C</b>', key: knobKey.concat([['wbase', 'Grey: the result we measure']]) },
    { draw: g => {
      txt(g, 4, 18, 'LOSS = AVERAGE OF −ln P(CORRECT TOKEN)', 'floor-t');
      const toks = ['your', 'saree', 'ships', 'today'], P = [0.5, 0.1, 0.9, 0.25];
      let sum = 0;
      toks.forEach((t, i) => {
        const x = 30 + i * 82, h = P[i] * 120, l = -Math.log(P[i]); sum += l;
        svg('rect', { x, y: 170 - h, width: 50, height: h, rx: 4, style: 'fill:var(--w1);fill-opacity:.7' }, g);
        txt(g, x + 25, 165 - h, 'P ' + P[i], 'n-small', { 'text-anchor': 'middle' });
        txt(g, x + 25, 186, t, 'n-label', { 'text-anchor': 'middle' });
        txt(g, x + 25, 202, '−ln = ' + l.toFixed(3), 'n-small', { 'text-anchor': 'middle' });
      });
      txt(g, 180, 228, 'average loss = ' + (sum / toks.length).toFixed(3) + ' nats per token', 'n-label', { 'text-anchor': 'middle' });
    }, count: 'Lower loss = <b>better next-token guesses</b>', key: [['w1', 'Blue bar: probability the model gave the correct next token']] },
    { draw: g => {
      const F = frame(g, { x: 46, y: 26, w: 296, h: 170, xmin: 0, xmax: 10, ymin: 1.8, ymax: 3.6, xt: [[0, '0'], [2, '2 B'], [4, '4 B'], [6, '6 B'], [8, '8 B'], [10, '10 B']], yt: [[2, '2.0'], [2.5, '2.5'], [3, '3.0'], [3.5, '3.5']], xl: 'parameters N (ordinary scale)', yl: 'TEST LOSS (ORDINARY SCALE)' });
      const pts = []; for (let x = 0.01; x <= 10.001; x += 0.05) pts.push([F.X(x), F.Y(kaplanL(x * 1e9))]);
      path(g, pts, 'w1', 2.6);
    }, count: 'Ordinary axes: <b>steep, then flat</b>', key: [['w1', 'Blue: test loss of models of each size (illustrative)']] },
    { draw: g => loglogN(g, F => txt(g, F.X(10.2), F.Y(Math.log10(kaplanL(1e10))) - 10, 'slope −0.076', 'n-label')),
      count: 'Log-log axes: a <b>straight line</b>', key: [['w1', 'Blue: L(N) = (Nc / N) to the power 0.076']] },
    { draw: g => loglogN(g, F => {
      [9, Math.log10(2e9)].forEach((x, i) => { svg('circle', { cx: F.X(x), cy: F.Y(Math.log10(kaplanL(Math.pow(10, x)))), r: 5, style: 'fill:var(--' + (i ? 'w2' : 'signal') + ')' }, g); });
      txt(g, F.X(9.4), F.Y(Math.log10(kaplanL(1e9))) - 18, 'N → 2N: loss × ?', 'n-label');
    }), count: 'Double N: loss × <b>?</b>', key: [['w1', 'Blue: the power law'], ['signal', 'Blue dot: a 1 B model'], ['w2', 'Orange dot: the same model doubled']] },
    { draw: g => {
      const F = frame(g, { x: 46, y: 26, w: 296, h: 170, xmin: 0, xmax: 5, ymin: Math.log10(1.2), ymax: Math.log10(4.4), xt: [[0, '×1'], [1, '×10'], [2, '×100'], [3, '×10³'], [4, '×10⁴'], [5, '×10⁵']], yt: [[Math.log10(1.5), '1.5'], [Math.log10(2), '2'], [Math.log10(3), '3'], [Math.log10(4), '4']], xl: 'growth of the knob (log scale)', yl: 'TEST LOSS (LOG SCALE)' });
      [['w1', 0.076, 'N, α 0.076'], ['w2', 0.095, 'D, α 0.095'], ['w3', 0.050, 'C, α 0.050']].forEach(([c, a, l]) => {
        path(g, [[F.X(0), F.Y(Math.log10(4))], [F.X(5), F.Y(Math.log10(4) - 5 * a)]], c, 2.6);
        txt(g, F.X(5) - 4, F.Y(Math.log10(4) - 5 * a) - 6, l, 'n-small', { 'text-anchor': 'end' });
      });
    }, count: 'Three power laws: <b>N, D and C</b>', key: knobKey.concat([['wbase', 'Each line holds only if the other knobs are not the bottleneck']]) },
    { draw: g => {
      txt(g, 4, 18, 'FLOPS FOR ONE TRAINING TOKEN', 'floor-t');
      box(g, 14, 96, 70, 40, 'token', 'wbase', 0.15, 'n-label');
      line(g, 84, 106, 160, 70, 'w1', 2.4); box(g, 160, 50, 110, 40, 'forward 2N', 'w1', 0.2, 'n-label');
      line(g, 270, 90, 270, 150, 'w2', 2.4); box(g, 160, 150, 110, 40, 'backward 4N', 'w2', 0.2, 'n-label');
      txt(g, 180, 226, '6N per token, × D tokens: C ≈ 6ND', 'n-label', { 'text-anchor': 'middle' });
    }, count: 'One token costs about <b>6N</b> FLOPs', key: [['w1', 'Blue: forward pass, 2N'], ['w2', 'Orange: backward pass, 4N']] },
    { draw: g => {
      txt(g, 4, 18, 'A 7 B MODEL ON 140 B TOKENS', 'floor-t');
      box(g, 20, 60, 90, 44, '6', 'wbase', 0.15, 'n-label');
      box(g, 135, 60, 90, 44, '7 × 10⁹', 'w1', 0.2, 'n-label');
      box(g, 250, 60, 90, 44, '1.4 × 10¹¹', 'w2', 0.2, 'n-label');
      txt(g, 122, 88, '×', 'n-label', { 'text-anchor': 'middle' }); txt(g, 237, 88, '×', 'n-label', { 'text-anchor': 'middle' });
      txt(g, 180, 160, 'C = ? FLOPs', 'n-label', { 'text-anchor': 'middle' });
    }, count: '6 × 7×10⁹ × 140×10⁹ = <b>?</b>', key: [['w1', 'Blue: parameters N'], ['w2', 'Orange: tokens D']] },
    { draw: g => {
      txt(g, 4, 18, 'GPT-3: PARAMETERS AND TOKENS, BILLIONS', 'floor-t');
      [['N', 175, 'w1', 90], ['D', 300, 'w2', 210]].forEach(([k, v, c, x]) => {
        svg('rect', { x, y: 200 - v * 0.5, width: 60, height: v * 0.5, rx: 4, style: 'fill:var(--' + c + ');fill-opacity:.75' }, g);
        txt(g, x + 30, 194 - v * 0.5, v + ' B', 'n-label', { 'text-anchor': 'middle' });
        txt(g, x + 30, 216, k === 'N' ? 'parameters' : 'tokens', 'n-small', { 'text-anchor': 'middle' });
      });
      txt(g, 180, 234, '300 / 175 = 1.71 tokens per parameter', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'Kaplan era: <b>big N</b>, modest D', key: [['w1', 'Blue: parameters N'], ['w2', 'Orange: tokens D']] },
    { draw: g => {
      txt(g, 4, 18, 'ABOUT THE SAME COMPUTE, BILLIONS', 'floor-t');
      const s = 0.11;
      [['Gopher', 280, 300, 40, '5.04 × 10²³'], ['Chinchilla', 70, 1400, 210, '5.88 × 10²³']].forEach(([nm, n, d, x, c]) => {
        svg('rect', { x, y: 196 - n * s, width: 44, height: n * s, rx: 4, style: 'fill:var(--w1);fill-opacity:.75' }, g);
        svg('rect', { x: x + 50, y: 196 - d * s, width: 44, height: d * s, rx: 4, style: 'fill:var(--w2);fill-opacity:.75' }, g);
        txt(g, x + 22, 190 - n * s, n + ' B', 'n-small', { 'text-anchor': 'middle' });
        txt(g, x + 72, 190 - d * s, d >= 1000 ? (d / 1000) + ' T' : d + ' B', 'n-small', { 'text-anchor': 'middle' });
        txt(g, x + 47, 212, nm, 'n-label', { 'text-anchor': 'middle' });
        txt(g, x + 47, 228, c + ' FLOPs', 'n-small', { 'text-anchor': 'middle' });
      });
    }, count: 'Same compute: <b>smaller model, more data wins</b>', key: [['w1', 'Blue: parameters N'], ['w2', 'Orange: tokens D']] }
  ];
  function renderSC(i) {
    clear(scG);
    SCS[i].draw(scG);
    $('#sc-count').innerHTML = SCS[i].count;
    $('#sc-key').innerHTML = keyHTML(SCS[i].key);
  }
  renderSC(0);
  Path.scrolly($('#sc-scrolly'), i => renderSC(i));

  /* ======================================================
     2. Emergence scene
     ====================================================== */
  const EM = $('#em');
  const emG = svg('g', {}, EM);
  function scorePlot(g, curves, title, sample) {
    const F = frame(g, { x: 40, y: 26, w: 300, h: 168, xmin: 7, xmax: 12, ymin: 0, ymax: 1, xt: decades(7, 12), yt: [[0, '0'], [0.5, '0.5'], [1, '1']], xl: 'parameters N (log scale)', yl: title });
    curves.forEach(([fn, c, w]) => {
      const pts = []; for (let x = 7; x <= 12.001; x += 0.05) pts.push([F.X(x), F.Y(fn(x))]);
      path(g, pts, c, w || 2.6);
      if (sample) [7.5, 8.5, 9.5, 10.5, 11.5].forEach(x => svg('circle', { cx: F.X(x), cy: F.Y(fn(x)), r: 3.5, style: 'fill:var(--' + c + ')' }, g));
    });
    return F;
  }
  const EMS = [
    { draw: g => loglogN(g), count: 'Loss falls <b>smoothly</b>', key: [['w1', 'Blue: test loss against size, log-log']] },
    { draw: g => {
      txt(g, 4, 18, 'A FEW-SHOT PROMPT', 'floor-t');
      [['great saree', 'positive'], ['torn on arrival', 'negative'], ['colours faded', '?']].forEach(([a, b], i) => {
        const y = 40 + i * 52;
        box(g, 16, y, 170, 36, a, 'w1', 0.15);
        line(g, 186, y + 18, 220, y + 18, i < 2 ? 'w1' : 'w2', 2);
        box(g, 220, y, 120, 36, b, i < 2 ? 'w1' : 'w2', i < 2 ? 0.15 : 0.3, i < 2 ? 'n-small' : 'n-label');
      });
      txt(g, 180, 214, 'weights unchanged: the examples are only in the prompt', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'Examples in the prompt, <b>no training</b>', key: [['w1', 'Blue: the solved examples in the prompt'], ['w2', 'Orange: the new case the model must complete']] },
    { draw: g => scorePlot(g, [[x => exact(pTok(x), 5), 'w2']], 'TASK SCORE (EXACT MATCH)', true),
      count: 'Near zero, then a <b>jump</b>', key: [['w2', 'Orange: exact-match score of a model family (illustrative)']] },
    { draw: g => {
      txt(g, 4, 18, 'REPORTED AS EMERGENT (WEI ET AL. 2022)', 'floor-t');
      ['few-shot multi-digit arithmetic', 'unscrambling the letters of a word', 'exam questions across many subjects', 'gains from step-by-step reasoning'].forEach((s, i) => box(g, 30, 36 + i * 46, 300, 34, s, 'w2', 0.15));
    }, count: 'Reported: <b>arithmetic, unscrambling, exams</b>', key: [['w2', 'Orange: tasks scored right or wrong as a whole']] },
    { draw: g => {
      txt(g, 4, 18, 'A 5-DIGIT ANSWER, EACH DIGIT RIGHT WITH PROBABILITY p', 'floor-t');
      ['1', '2', '4', '5', '0'].forEach((dg, i) => { box(g, 40 + i * 58, 60, 46, 50, dg, 'w1', 0.2, 'n-label'); txt(g, 63 + i * 58, 128, 'p', 'n-small', { 'text-anchor': 'middle' }); });
      txt(g, 180, 170, 'all five right: p × p × p × p × p', 'n-label', { 'text-anchor': 'middle' });
      txt(g, 180, 196, 'smooth inside, jump outside?', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'Smooth inside, jump outside? <b>?</b>', key: [['w1', 'Blue: one digit, right with probability p']] },
    { draw: g => scorePlot(g, [[pTok, 'w1'], [x => exact(pTok(x), 5), 'w2']], 'SCORE'),
      count: 'p rises smoothly; <b>p⁵ jumps</b>', key: [['w1', 'Blue: per-token accuracy p'], ['w2', 'Orange: exact match p⁵ on a 5-token answer']] },
    { draw: g => scorePlot(g, [[pTok, 'w1']], 'SCORE (PER-TOKEN ACCURACY)', true),
      count: 'Same outputs, smooth metric: <b>no jump</b>', key: [['w1', 'Blue: the same models re-scored per token']] },
    { draw: g => {
      txt(g, 4, 18, 'TWO READINGS OF THE SAME CURVES', 'floor-t');
      box(g, 10, 34, 164, 170, '', 'w2', 0.12);
      box(g, 186, 34, 164, 170, '', 'w1', 0.12);
      txt(g, 92, 56, 'Wei et al. 2022', 'n-label', { 'text-anchor': 'middle' });
      txt(g, 268, 56, 'Schaeffer et al. 2023', 'n-label', { 'text-anchor': 'middle' });
      ['users see right', 'or wrong answers;', 'some skills appear', 'only past a size'].forEach((s, i) => txt(g, 92, 90 + i * 22, s, 'n-small', { 'text-anchor': 'middle' }));
      ['jumps come from', 'all-or-nothing', 'metrics and few', 'sizes tested'].forEach((s, i) => txt(g, 268, 90 + i * 22, s, 'n-small', { 'text-anchor': 'middle' }));
      txt(g, 180, 228, 'Riya: test her own task, at several sizes', 'n-small', { 'text-anchor': 'middle' });
    }, count: 'Both sides: <b>test on your own task</b>', key: [['w2', 'Orange: the emergence view'], ['w1', 'Blue: the metric view']] }
  ];
  function renderEM(i) {
    clear(emG);
    EMS[i].draw(emG);
    $('#em-count').innerHTML = EMS[i].count;
    $('#em-key').innerHTML = keyHTML(EMS[i].key);
  }
  renderEM(0);
  Path.scrolly($('#em-scrolly'), i => renderEM(i));

  /* ======================================================
     3. Scaling lab
     ====================================================== */
  const PRE = { plan: [7e9, 140e9], gpt3: [175e9, 300e9], gopher: [280e9, 300e9], chinchilla: [70e9, 1.4e12], small: [1e9, 20e9] };
  window.L10.PRE = PRE;
  const NMIN = 1e7, NMAX = 1e12, DMIN = 1e9, DMAX = Math.pow(10, 13.5);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let st = { N: 7e9, D: 140e9 }, quiet = false, pickPre;
  const SL = $('#sl-svg');
  const slG = svg('g', {}, SL);
  function renderSL() {
    const { N, D } = st, C = compute(N, D), L = loss(N, D), r = D / N, a = alt20(C), z = zone(r);
    $('#sl-nv').textContent = shortN(N);
    $('#sl-dv').textContent = shortN(D);
    $('#sl-loss').textContent = L.toFixed(3);
    $('#sl-c').textContent = sci(C) + ' FLOPs';
    $('#sl-r').textContent = ratioStr(r);
    $('#sl-alt').textContent = shortN(a.N) + ' on ' + shortN(a.D) + ': loss ' + a.L.toFixed(3);
    const v = $('#sl-verdict');
    v.className = 'verdict ' + (z === 'ok' ? 'ok' : 'bad');
    v.innerHTML = z === 'few'
      ? 'Too few tokens per parameter (' + ratioStr(r) + '). Data is the bottleneck: the same compute spent on ' + shortN(a.N) + ' parameters and ' + shortN(a.D) + ' tokens reaches loss ' + a.L.toFixed(3) + ' instead of ' + L.toFixed(3) + '.'
      : z === 'many'
        ? 'Too many tokens for so small a model (' + ratioStr(r) + ' per parameter). The model is the bottleneck: the same compute at 20 tokens per parameter reaches loss ' + a.L.toFixed(3) + ' instead of ' + L.toFixed(3) + '.'
        : 'Balanced: ' + ratioStr(r) + ' tokens per parameter is inside the wide valley around Chinchilla\'s 20. Moving to exactly 20 changes the loss by ' + (a.L - L >= 0 ? '+' : '') + (a.L - L).toFixed(3) + '.';
    const l2n = loss(2 * N, D), l2d = loss(N, 2 * D);
    $('#sl-insight').innerHTML = 'From here, doubling N gives loss ' + l2n.toFixed(3) + ' (' + (100 * (l2n - L) / L).toFixed(1) + '%); doubling D gives ' + l2d.toFixed(3) + ' (' + (100 * (l2d - L) / L).toFixed(1) + '%). Each doubling also doubles the compute.';
    SL.dataset.loss = L.toFixed(3);
    /* plot */
    clear(slG);
    const F = frame(slG, { x: 44, y: 20, w: 300, h: 140, xmin: 7, xmax: 12, ymin: Math.log10(1.6), ymax: Math.log10(5), xt: decades(7, 12), yt: [[Math.log10(1.69), '1.69'], [Math.log10(2), '2'], [Math.log10(3), '3'], [Math.log10(4), '4']], xl: 'parameters N (log scale)', yl: 'LOSS (LOG SCALE)' });
    line(slG, F.X(7), F.Y(Math.log10(1.69)), F.X(12), F.Y(Math.log10(1.69)), 'wbase', 1.4, true);
    const cur = [], opt = [];
    for (let x = 7; x <= 12.001; x += 0.05) {
      const n = Math.pow(10, x);
      cur.push([F.X(x), F.Y(Math.log10(Math.min(5, loss(n, D))))]);
      if (20 * n <= DMAX * 10) opt.push([F.X(x), F.Y(Math.log10(Math.min(5, loss(n, 20 * n))))]);
    }
    path(slG, opt, 'w2', 2, 0.9, true);
    path(slG, cur, 'w1', 2.6);
    svg('circle', { cx: F.X(Math.log10(N)), cy: F.Y(Math.log10(L)), r: 6, style: 'fill:var(--' + (z === 'ok' ? 'ok' : 'bad') + ');stroke:var(--panel);stroke-width:1.5' }, slG);
    $('#sl-key').innerHTML = keyHTML([['w1', 'Blue: loss for each N with D fixed at ' + shortN(D) + ' tokens'], ['w2', 'Orange dashed: loss when D = 20 × N', true], ['wbase', 'Grey dashed: floor 1.69, the loss no model can beat', true], [z === 'ok' ? 'ok' : 'bad', z === 'ok' ? 'Green dot: your model, balanced' : 'Red dot: your model, badly balanced']]);
  }
  const setSliders = () => { $('#sl-n').value = Math.round(10 * Math.log10(st.N)); $('#sl-d').value = Math.round(10 * Math.log10(st.D)); };
  function custom() { quiet = true; $('#sl-model').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')); quiet = false; }
  pickPre = seg($('#sl-model'), v => { if (quiet) return; st = { N: PRE[v][0], D: PRE[v][1] }; setSliders(); renderSL(); });
  $('#sl-n').addEventListener('input', () => { st.N = Math.pow(10, +$('#sl-n').value / 10); custom(); renderSL(); });
  $('#sl-d').addEventListener('input', () => { st.D = Math.pow(10, +$('#sl-d').value / 10); custom(); renderSL(); });
  $('#sl-2n').addEventListener('click', () => { st.N = clamp(2 * st.N, NMIN, NMAX); setSliders(); custom(); renderSL(); });
  $('#sl-2d').addEventListener('click', () => { st.D = clamp(2 * st.D, DMIN, DMAX); setSliders(); custom(); renderSL(); });
  pickPre('plan');

  /* ======================================================
     4. Metric lab
     ====================================================== */
  let metric = 'exact';
  const MT = $('#mt-svg');
  const mtG = svg('g', {}, MT);
  function renderMT() {
    const x = +$('#mt-n').value / 10, k = +$('#mt-k').value, p = pTok(x), e = exact(p, k);
    $('#mt-nv').textContent = shortN(Math.pow(10, x)) + ' parameters';
    $('#mt-kv').textContent = k;
    $('#mt-p').textContent = p.toFixed(3);
    $('#mt-e').textContent = e.toFixed(3);
    $('#mt-m').textContent = (metric === 'exact' ? 'exact match ' + e.toFixed(3) : 'per-token ' + p.toFixed(3));
    clear(mtG);
    const F = frame(mtG, { x: 40, y: 16, w: 300, h: 130, xmin: 7, xmax: 12, ymin: 0, ymax: 1, xt: decades(7, 12), yt: [[0, '0'], [0.5, '0.5'], [1, '1']], xl: 'parameters N (log scale)', yl: '' });
    const ptsP = [], ptsE = [];
    for (let xx = 7; xx <= 12.001; xx += 0.05) { ptsP.push([F.X(xx), F.Y(pTok(xx))]); ptsE.push([F.X(xx), F.Y(exact(pTok(xx), k))]); }
    path(mtG, ptsP, 'w1', metric === 'token' ? 3 : 1.6, metric === 'token' ? 1 : 0.35);
    path(mtG, ptsE, 'w2', metric === 'exact' ? 3 : 1.6, metric === 'exact' ? 1 : 0.35);
    line(mtG, F.X(x), F.Y(0), F.X(x), F.Y(1), 'wbase', 1.2, true);
    svg('circle', { cx: F.X(x), cy: F.Y(metric === 'exact' ? e : p), r: 5.5, style: 'fill:var(--' + (metric === 'exact' ? 'w2' : 'w1') + ')' }, mtG);
    $('#mt-key').innerHTML = keyHTML([['w1', 'Blue: per-token accuracy p' + (metric === 'token' ? ' (chosen)' : '')], ['w2', 'Orange: exact match p to the power ' + k + (metric === 'exact' ? ' (chosen)' : '')], ['wbase', 'Grey dashed: the size you chose', true]]);
    const x1 = xForP(Math.pow(0.1, 1 / k)), x2 = xForP(Math.pow(0.5, 1 / k));
    $('#mt-insight').innerHTML = metric === 'exact'
      ? 'Exact match on a ' + k + '-token answer goes from 0.1 to 0.5 between about ' + shortN(Math.pow(10, x1)) + ' and ' + shortN(Math.pow(10, x2)) + ' parameters, a span of only ' + (x2 - x1).toFixed(2) + ' decades. Over the same span, per-token accuracy moves only from ' + pTok(x1).toFixed(2) + ' to ' + pTok(x2).toFixed(2) + '.' + (k === 1 ? ' With k = 1 the two metrics are the same and nothing looks sudden.' : ' The jump is in the marking.')
      : 'Per-token accuracy rises steadily: ' + pTok(x - 0.5).toFixed(2) + ' at half a decade smaller, ' + p.toFixed(2) + ' here, ' + pTok(x + 0.5).toFixed(2) + ' at half a decade bigger. No sudden switch.';
  }
  $('#mt-n').addEventListener('input', renderMT);
  $('#mt-k').addEventListener('input', renderMT);
  seg($('#mt-metric'), v => { metric = v; renderMT(); })('exact');
})();
