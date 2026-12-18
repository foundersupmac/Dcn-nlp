/* NLP Lecture 15: distillation scene, API vs local scene, temperature lab, decision board lab */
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
  const arrow = (g, x1, y1, x2, y2, c, dash) => {
    line(g, x1, y1, x2, y2, c, 2, dash);
    const a = Math.atan2(y2 - y1, x2 - x1), s = 7;
    svg('path', { d: 'M' + x2 + ' ' + y2 + ' L' + (x2 - s * Math.cos(a - 0.45)).toFixed(1) + ' ' + (y2 - s * Math.sin(a - 0.45)).toFixed(1) + ' L' + (x2 - s * Math.cos(a + 0.45)).toFixed(1) + ' ' + (y2 - s * Math.sin(a + 0.45)).toFixed(1) + ' Z', style: 'fill:var(--' + (c || 'wbase') + ')' }, g);
  };
  const bar = (g, x, y, w, h, c, op) => svg('rect', { x, y, width: Math.max(w, 1.5), height: h, rx: 4, style: 'fill:var(--' + c + ');fill-opacity:' + (op === undefined ? 0.8 : op) }, g);
  const ghost = (g, x, y, w, h) => svg('rect', { x, y, width: Math.max(w, 1.5), height: h, rx: 4, style: 'fill:none;stroke:var(--wbase);stroke-width:1.5;stroke-dasharray:4 3' }, g);
  const comma = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const rs = v => '₹' + comma(v);

  /* ---------- maths shared with the verify script ---------- */
  function softmax(z, T) {
    const m = Math.max.apply(null, z.map(v => v / T));
    const e = z.map(v => Math.exp(v / T - m)), s = e.reduce((a, b) => a + b, 0);
    return e.map(v => v / s);
  }
  const entropy = p => -p.reduce((a, x) => a + (x > 0 ? x * Math.log2(x) : 0), 0);
  const crossEnt = (p, q) => -p.reduce((a, x, i) => a + x * Math.log(q[i]), 0);
  const kl = (p, q) => p.reduce((a, x, i) => a + (x > 0 ? x * Math.log(x / q[i]) : 0), 0);
  const CLASSES = ['order status', 'return or exchange', 'size help'];
  const ZSETS = { parcel: [4, 1, 0], unsure: [2, 1, 0], sure: [0, 1, 8] };
  const STUDENT = [0.5, 0.3, 0.2];
  /* API vs local: example prices in rupees per million tokens, and the shop's example figures */
  const PRICES = { small: [25, 100], large: [250, 1000] };
  const TOK = [400, 100];
  const DAYS = 30;
  const LOCAL = { machine: 90000, monthly: 1500, life: 24, speed: 40 };
  const API_SPEED = 60;
  const NET = { good: 0.3, patchy: 2, down: null };
  const perMessage = (tier, tin, tout) => ((tin === undefined ? TOK[0] : tin) * PRICES[tier][0] + (tout === undefined ? TOK[1] : tout) * PRICES[tier][1]) / 1e6;
  const apiMonthly = (n, tier) => n * DAYS * perMessage(tier);
  const localMonthly = () => LOCAL.machine / LOCAL.life + LOCAL.monthly;
  const breakEven = api => api > LOCAL.monthly ? LOCAL.machine / (api - LOCAL.monthly) : Infinity;
  const latency = (net, tokens) => {
    const t = tokens === undefined ? TOK[1] : tokens;
    return { api: NET[net] === null ? null : NET[net] + t / API_SPEED, local: t / LOCAL.speed };
  };
  function board(n, tier, net, pii) {
    const api = apiMonthly(n, tier), loc = localMonthly(), L = latency(net);
    const rows = [];
    rows.push(api < loc ? ['Cost a month', 'good', 'badc', rs(api), rs(loc)] : ['Cost a month', 'badc', 'good', rs(api), rs(loc)]);
    rows.push(pii ? ['Privacy', 'badc', 'good', 'data leaves the shop', 'stays in the shop'] : ['Privacy', 'same', 'same', 'no personal data', 'no personal data']);
    if (L.api === null) rows.push(['Latency', 'badc', 'good', 'no answer', L.local.toFixed(2) + ' s']);
    else rows.push(L.api < L.local ? ['Latency', 'good', 'badc', L.api.toFixed(2) + ' s', L.local.toFixed(2) + ' s'] : ['Latency', 'badc', 'good', L.api.toFixed(2) + ' s', L.local.toFixed(2) + ' s']);
    rows.push(['Upkeep', 'good', 'badc', 'the provider', 'you']);
    const apiWins = rows.filter(r => r[1] === 'good').length, locWins = rows.filter(r => r[2] === 'good').length;
    let choice;
    if (L.api === null || locWins > apiWins) choice = 'local';
    else if (apiWins > locWins) choice = 'api';
    else choice = 'hybrid';
    return { api, loc, be: breakEven(api), lat: L, rows, apiWins, locWins, choice };
  }
  window.L15 = { softmax, entropy, crossEnt, kl, ZSETS, STUDENT, PRICES, TOK, DAYS, LOCAL, API_SPEED, NET, perMessage, apiMonthly, localMonthly, breakEven, latency, board };

  const p3 = p => '[' + p.map(v => v.toFixed(3)).join(', ') + ']';
  const clsCol = ['w1', 'w2', 'w3'];
  const clsKey = [['w1', 'Blue: order status'], ['w2', 'Orange: return or exchange'], ['w3', 'Purple: size help']];

  /* ======================================================
     1. Distillation scene
     ====================================================== */
  const KD = $('#kd');
  const kdG = svg('g', {}, KD);
  /* three probability bars, optional ghost bars and value labels */
  function probBars(g, x0, p, opts) {
    const o = opts || {}, H = o.h || 150, base = o.base || 200, W = o.w || 40, gap = o.gap || 60;
    p.forEach((v, i) => {
      const x = x0 + i * gap;
      if (o.ghost) ghost(g, x, base - o.ghost[i] * H, W, o.ghost[i] * H);
      if (o.hide) { bar(g, x, base - 6, W, 6, 'wbase', 0.4); txt(g, x + W / 2, base - 12, '?', 'n-label', { 'text-anchor': 'middle' }); }
      else { bar(g, x, base - v * H, W, v * H, o.col || clsCol[i], o.op); txt(g, x + W / 2, base - v * H - 5, o.fmt ? o.fmt(v) : v.toFixed(3), 'n-small', { 'text-anchor': 'middle' }); }
      if (!o.noLabels) txt(g, x + W / 2, base + 14, ['order', 'return', 'size'][i], 'n-small', { 'text-anchor': 'middle' });
    });
  }
  const PT1 = softmax(ZSETS.parcel, 1), PT4 = softmax(ZSETS.parcel, 4);
  const KDS = [
    { draw: g => {
      txt(g, 4, 16, 'TEACHER AND STUDENT', 'floor-t');
      for (let i = 0; i < 12; i++) bar(g, 30, 196 - i * 14, 110, 11, 'w1', 0.7);
      txt(g, 30, 222, 'teacher: 12 layers, 110 M', 'n-small');
      for (let i = 0; i < 6; i++) bar(g, 220, 196 - i * 14, 70, 11, 'w3', 0.7);
      txt(g, 210, 222, 'student: 6 layers, 66 M', 'n-small');
      arrow(g, 150, 120, 205, 150, 'wbase');
      txt(g, 152, 112, 'teaches', 'n-small');
    }, count: 'Teacher <b>12 layers</b>, student <b>6</b>', key: [['w1', 'Blue: teacher layers (trained, frozen)'], ['w3', 'Purple: student layers (being trained)']] },
    { draw: g => {
      txt(g, 4, 16, 'HARD LABEL FROM A HUMAN', 'floor-t');
      txt(g, 20, 40, '"Ordered 5 days back, where is my parcel?"', 'n-small');
      probBars(g, 90, [1, 0, 0], { col: 'w4', fmt: v => String(v) });
      txt(g, 20, 230, 'one-hot: says nothing about the wrong classes', 'n-small');
    }, count: 'Hard label <b>[1, 0, 0]</b>', key: [['w4', 'Pink: the human label, one-hot']] },
    { draw: g => {
      txt(g, 4, 16, 'TEACHER AT T = 1', 'floor-t');
      txt(g, 20, 40, 'logits [4, 1, 0] → softmax', 'n-small');
      probBars(g, 90, PT1);
      txt(g, 20, 230, 'almost one-hot: small numbers, hard to learn from', 'n-small');
    }, count: 'T = 1: <b>' + p3(PT1) + '</b>', key: clsKey },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: T = 4', 'floor-t');
      txt(g, 20, 40, 'logits [4, 1, 0] / 4 = [1, 0.25, 0] → softmax', 'n-small');
      probBars(g, 90, PT1, { hide: true });
    }, count: 'T = 4: top probability <b>?</b>', key: [['wbase', 'Grey: not shown yet']] },
    { draw: g => {
      txt(g, 4, 16, 'SOFT TARGETS AT T = 4', 'floor-t');
      txt(g, 20, 40, 'return is closer than size: dark knowledge', 'n-small');
      probBars(g, 90, PT4, { ghost: PT1 });
    }, count: 'Soft targets <b>' + p3(PT4) + '</b>', key: clsKey.concat([['wbase', 'Grey dashed: the same at T = 1', true]]) },
    { draw: g => {
      txt(g, 4, 16, 'PROBABILITIES AS T GROWS', 'floor-t');
      const X = T => 40 + (T - 0.5) / 7.5 * 300, Y = p => 200 - p * 170;
      line(g, 40, 200, 340, 200, 'wbase', 1.5); line(g, 40, 30, 40, 200, 'wbase', 1.5);
      [0, 1, 2].forEach(k => {
        const pts = [];
        for (let T = 0.5; T <= 8.0001; T += 0.25) pts.push(X(T).toFixed(1) + ',' + Y(softmax(ZSETS.parcel, T)[k]).toFixed(1));
        svg('polyline', { points: pts.join(' '), style: 'fill:none;stroke:var(--' + clsCol[k] + ');stroke-width:2.5' }, g);
      });
      line(g, 40, Y(1 / 3), 340, Y(1 / 3), 'wbase', 1, true);
      [1, 4, 8].forEach(T => txt(g, X(T), 214, 'T = ' + T, 'n-small', { 'text-anchor': 'middle' }));
      txt(g, 44, Y(1 / 3) - 4, '1/3', 'n-small');
      txt(g, 44, 42, '1', 'n-small');
    }, count: 'pᵢ = exp(zᵢ / T) / Σ exp(zⱼ / T)', key: clsKey.concat([['wbase', 'Grey dashed: equal shares, 1/3', true]]) },
    { draw: g => {
      txt(g, 4, 16, 'THE STUDENT COPIES AT THE SAME T', 'floor-t');
      probBars(g, 30, PT4, { w: 30, gap: 40, h: 140 });
      txt(g, 30, 40, 'teacher', 'n-label');
      probBars(g, 210, STUDENT, { w: 30, gap: 40, h: 140, op: 0.45 });
      txt(g, 210, 40, 'student', 'n-label');
      txt(g, 20, 232, 'KL(teacher ‖ student) = ' + kl(PT4, STUDENT).toFixed(3) + ': close, not equal', 'n-small');
    }, count: 'Student <b>[0.5, 0.3, 0.2]</b> vs teacher', key: clsKey.concat([['', 'Pale bars: the student at T = 4']]) },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: KEEP THE TRUE LABELS?', 'floor-t');
      box(g, 20, 50, 140, 50, 'true label y', 'w4', 0.2);
      box(g, 200, 50, 140, 50, 'teacher soft targets', 'w1', 0.2);
      box(g, 110, 160, 140, 46, 'student', 'w3', 0.25);
      arrow(g, 180, 112, 180, 150, 'w1');
      line(g, 90, 106, 150, 150, 'wbase', 1.5, true);
      txt(g, 60, 134, '?', 'n-label', { style: 'font-size:22px' });
    }, count: 'Keep the hard-label loss? <b>?</b>', key: [['w4', 'Pink: true label'], ['w1', 'Blue: teacher soft targets'], ['w3', 'Purple: student'], ['wbase', 'Grey dashed: in question', true]] },
    { draw: g => {
      txt(g, 4, 16, 'THE DISTILLATION LOSS', 'floor-t');
      box(g, 10, 40, 150, 44, 'α · CE(y, q)', 'w4', 0.2, 'n-label');
      box(g, 190, 40, 160, 44, '(1 − α) · T² · KL', 'w1', 0.2, 'n-label');
      arrow(g, 85, 90, 165, 140, 'w4'); arrow(g, 270, 90, 195, 140, 'w1');
      box(g, 120, 142, 120, 40, 'L (sum)', 'w3', 0.25, 'n-label');
      txt(g, 10, 214, 'hard part at T = 1; soft part at T, times T² (16 at T = 4)', 'n-small');
      txt(g, 10, 230, 'after training: use the student at T = 1', 'n-small');
    }, count: 'L = α · CE + (1 − α) · <b>T²</b> · KL', key: [['w4', 'Pink: loss on true labels'], ['w1', 'Blue: loss on soft targets'], ['w3', 'Purple: total loss for the student']] },
    { draw: g => {
      txt(g, 4, 16, 'THE TRANSFER SET', 'floor-t');
      bar(g, 20, 60, 300, 30, 'w1', 0.6);
      txt(g, 24, 80, '20,000 old messages: teacher soft targets', 'n-small');
      bar(g, 20, 120, 30, 30, 'w4', 0.8);
      txt(g, 58, 140, '2,000 human-labelled messages', 'n-small');
      txt(g, 20, 190, 'no human needed to label the big set', 'n-small');
    }, count: '<b>20,000</b> teacher-labelled messages', key: [['w1', 'Blue: labelled by the teacher (soft)'], ['w4', 'Pink: labelled by people (hard)']] },
    { draw: g => {
      txt(g, 4, 16, 'DISTILBERT (SANH ET AL. 2019)', 'floor-t');
      [['layers', 12, 6, '12', '6'], ['weights', 110, 66, '110 M', '66 M'], ['speed', 1, 1.6, '1×', '1.6×'], ['GLUE score', 100, 97, '100%', '97%']].forEach(([l, a, b, sa, sb], i) => {
        const y = 32 + i * 48, m = Math.max(a, b);
        txt(g, 4, y + 12, l, 'n-small');
        bar(g, 90, y, a / m * 200, 14, 'w1', 0.7); txt(g, 90 + a / m * 200 + 4, y + 12, 'BERT ' + sa, 'n-small');
        bar(g, 90, y + 18, b / m * 200, 14, 'w3', 0.7); txt(g, 90 + b / m * 200 + 4, y + 30, 'Distil ' + sb, 'n-small');
      });
    }, count: 'DistilBERT: <b>6 layers</b>, about 97% of the score', key: [['w1', 'Blue: BERT-base (teacher)'], ['w3', 'Purple: DistilBERT (student)']] }
  ];
  function renderKD(i) { clear(kdG); KDS[i].draw(kdG); $('#kd-key').innerHTML = keyHTML(KDS[i].key); $('#kd-count').innerHTML = KDS[i].count; }
  Path.scrolly($('#kd-scrolly'), i => renderKD(i));

  /* ======================================================
     2. API vs local scene
     ====================================================== */
  const DP = $('#dep');
  const dpG = svg('g', {}, DP);
  const pm = perMessage('large'), m300 = apiMonthly(300, 'large'), m3000 = apiMonthly(3000, 'large');
  const be3000 = breakEven(m3000), Lg = latency('good'), Lp = latency('patchy');
  const DPS = [
    { draw: g => {
      txt(g, 4, 16, 'TWO ROADS', 'floor-t');
      box(g, 130, 100, 100, 44, 'the shop', 'wbase', 0.2, 'n-label');
      box(g, 230, 30, 120, 44, 'provider (API)', 'w1', 0.2);
      box(g, 10, 180, 130, 44, 'shop machine', 'w3', 0.2);
      arrow(g, 210, 100, 255, 78, 'w1');
      arrow(g, 150, 146, 100, 176, 'w3');
      txt(g, 250, 100, 'over the Internet', 'n-small');
      txt(g, 150, 200, 'inside the shop', 'n-small');
    }, count: 'API or <b>local</b>?', key: [['w1', 'Blue: API-based use'], ['w3', 'Purple: local deployment']] },
    { draw: g => {
      txt(g, 4, 16, 'ONE API CALL', 'floor-t');
      box(g, 10, 60, 90, 40, 'shop program', 'wbase', 0.2);
      box(g, 250, 60, 100, 40, 'provider GPU', 'w1', 0.2);
      arrow(g, 104, 72, 246, 72, 'w1'); arrow(g, 246, 92, 104, 92, 'w2');
      lines(g, 112, 62, ['token, model, messages'], 'n-small');
      txt(g, 130, 110, 'reply text', 'n-small');
      bar(g, 30, 150, 240, 20, 'w1', 0.6); txt(g, 34, 165, 'input tokens (billed)', 'n-small');
      bar(g, 30, 180, 60, 20, 'w2', 0.7); txt(g, 96, 195, 'output tokens (billed)', 'n-small');
    }, count: 'Billed: <b>input + output tokens</b>', key: [['w1', 'Blue: request and input tokens'], ['w2', 'Orange: reply and output tokens']] },
    { draw: g => {
      txt(g, 4, 16, 'TOKENS BILLED (EXAMPLE PRICES)', 'floor-t');
      bar(g, 20, 44, 240, 22, 'w1', 0.6); txt(g, 24, 60, '400 in × ₹250 / 10⁶ = ₹0.10', 'n-small');
      bar(g, 20, 76, 60, 22, 'w2', 0.7); txt(g, 86, 92, '100 out × ₹1,000 / 10⁶ = ₹0.10', 'n-small');
      txt(g, 20, 128, 'per message: ₹' + pm.toFixed(2), 'n-label');
      txt(g, 20, 156, '300 a day × 30 = 9,000 messages', 'n-small');
      txt(g, 20, 176, 'month: ' + rs(m300), 'n-label');
    }, count: '₹0.20 a message, <b>' + rs(m300) + '</b> a month', key: [['w1', 'Blue: input tokens'], ['w2', 'Orange: output tokens (dearer each)']] },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: THE DIWALI BILL', 'floor-t');
      bar(g, 40, 180, 60, 30, 'w1', 0.7); txt(g, 40, 174, rs(m300), 'n-small'); txt(g, 40, 226, '300 a day', 'n-small');
      bar(g, 200, 204, 60, 6, 'wbase', 0.4); txt(g, 222, 194, '?', 'n-label', { style: 'font-size:22px' }); txt(g, 200, 226, '3,000 a day', 'n-small');
    }, count: 'Diwali bill: <b>?</b>', key: [['w1', 'Blue: normal month'], ['wbase', 'Grey: not shown yet']] },
    { draw: g => {
      txt(g, 4, 16, 'TOTAL COST OVER 12 MONTHS', 'floor-t');
      const X = m => 40 + m / 12 * 300, Y = v => 200 - v / 240000 * 170;
      line(g, 40, 200, 340, 200, 'wbase', 1.5); line(g, 40, 30, 40, 200, 'wbase', 1.5);
      svg('polyline', { points: [0, 12].map(m => X(m) + ',' + Y(m * m3000)).join(' '), style: 'fill:none;stroke:var(--w1);stroke-width:2.5' }, g);
      svg('polyline', { points: [0, 12].map(m => X(m) + ',' + Y(LOCAL.machine + m * LOCAL.monthly)).join(' '), style: 'fill:none;stroke:var(--w3);stroke-width:2.5' }, g);
      line(g, X(be3000), 30, X(be3000), 200, 'w5', 1.5, true);
      txt(g, X(be3000) + 4, 44, 'break-even ' + be3000.toFixed(2) + ' months', 'n-small');
      [0, 6, 12].forEach(m => txt(g, X(m), 214, m + ' mo', 'n-small', { 'text-anchor': 'middle' }));
      txt(g, 44, Y(LOCAL.machine) - 6, '₹90,000 start', 'n-small');
    }, count: 'Break-even: <b>' + be3000.toFixed(2) + ' months</b>', key: [['w1', 'Blue: API at 3,000 messages a day'], ['w3', 'Purple: local machine plus ₹1,500 a month'], ['w5', 'Brown dashed: where they cross', true]] },
    { draw: g => {
      txt(g, 4, 16, 'LATENCY FOR A 100-TOKEN REPLY', 'floor-t');
      const X = s => 120 + s / 4 * 220;
      [['API, good net', NET.good, Lg.api], ['API, patchy', NET.patchy, Lp.api], ['local GPU', 0, Lg.local]].forEach(([l, net, tot], i) => {
        const y = 40 + i * 50;
        txt(g, 4, y + 14, l, 'n-small');
        if (net) bar(g, 120, y, X(net) - 120, 20, 'w5', 0.7);
        bar(g, X(net), y, X(tot) - X(net), 20, i === 2 ? 'w3' : 'w1', 0.7);
        txt(g, Math.min(X(tot) + 4, 320), y + 14, tot.toFixed(2) + ' s', 'n-small');
      });
      txt(g, 4, 210, 'Internet down: the API gives no answer', 'n-small');
    }, count: 'API <b>' + Lg.api.toFixed(2) + ' s</b>, local <b>' + Lg.local.toFixed(1) + ' s</b>', key: [['w5', 'Brown: network time'], ['w1', 'Blue: API generation, 60 tokens a second'], ['w3', 'Purple: local generation, 40 tokens a second']] },
    { draw: g => {
      txt(g, 4, 16, 'WHAT LEAVES THE SHOP', 'floor-t');
      box(g, 10, 40, 160, 90, '', 'wbase', 0.12);
      lines(g, 18, 60, ['Customer message:', 'name, phone number,', 'address, order details'], 'n-small');
      arrow(g, 172, 70, 236, 70, 'bad'); box(g, 240, 50, 110, 40, 'provider', 'bad', 0.15);
      txt(g, 180, 62, 'as is', 'n-small');
      arrow(g, 172, 160, 236, 160, 'ok'); box(g, 240, 140, 110, 40, 'provider', 'ok', 0.15);
      lines(g, 18, 150, ['masked: [NAME], [PHONE],', '[ADDRESS], order details'], 'n-small');
      txt(g, 10, 220, 'DPDP Act 2023: the shop answers for personal data', 'n-small');
    }, count: '<b>Mask</b> personal data before sending', key: [['bad', 'Red: personal data sent to another company'], ['ok', 'Green: masked before sending'], ['wbase', 'Grey: inside the shop']] },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: A CLINIC IN SURAT', 'floor-t');
      box(g, 120, 40, 120, 44, 'patient notes', 'w4', 0.2);
      arrow(g, 150, 90, 80, 150, 'wbase', true); arrow(g, 210, 90, 280, 150, 'wbase', true);
      box(g, 20, 156, 120, 40, 'local', 'w3', 0.15); box(g, 220, 156, 120, 40, 'public API', 'w1', 0.15);
      txt(g, 170, 140, '?', 'n-label', { style: 'font-size:22px' });
    }, count: 'Clinic notes: which road? <b>?</b>', key: [['w4', 'Pink: health records'], ['w3', 'Purple: local'], ['w1', 'Blue: API']] },
    { draw: g => {
      txt(g, 4, 16, 'WHO DOES THE UPKEEP?', 'floor-t');
      box(g, 10, 30, 165, 190, '', 'w1', 0.12);
      lines(g, 18, 50, ['API', '', 'no hardware', 'provider updates and scales', 'model may change or retire', 'prices can change', 'outages out of your hands'], 'n-small');
      box(g, 185, 30, 165, 190, '', 'w3', 0.12);
      lines(g, 193, 50, ['Local', '', 'you install and patch', 'you monitor and back up', 'you replace hardware', 'version frozen by you', 'power cuts are yours'], 'n-small');
    }, count: 'Who does the <b>upkeep</b>?', key: [['w1', 'Blue: API'], ['w3', 'Purple: local']] },
    { draw: g => {
      txt(g, 4, 16, 'HYBRID: ROUTE EACH MESSAGE', 'floor-t');
      box(g, 10, 90, 90, 44, 'message', 'wbase', 0.2);
      box(g, 140, 90, 70, 44, 'router', 'w5', 0.2);
      arrow(g, 102, 112, 136, 112, 'wbase');
      arrow(g, 212, 104, 250, 60, 'w3'); box(g, 250, 36, 100, 44, 'local student', 'w3', 0.2);
      arrow(g, 212, 120, 250, 166, 'w1'); box(g, 250, 150, 100, 44, 'API, masked', 'w1', 0.2);
      txt(g, 214, 72, 'common, private', 'n-small'); txt(g, 214, 214, 'rare, hard', 'n-small');
    }, count: 'Hybrid: <b>local first</b>, API for hard ones', key: [['w5', 'Brown: a simple rule or classifier decides'], ['w3', 'Purple: local distilled model'], ['w1', 'Blue: API with masking']] }
  ];
  function renderDP(i) { clear(dpG); DPS[i].draw(dpG); $('#dep-key').innerHTML = keyHTML(DPS[i].key); $('#dep-count').innerHTML = DPS[i].count; }
  Path.scrolly($('#dep-scrolly'), i => renderDP(i));

  /* ======================================================
     3. Temperature lab
     ====================================================== */
  let tlZ = 'parcel';
  const tStr = T => String(+T.toFixed(2));
  function renderTL() {
    const T = +$('#tl-t').value, z = ZSETS[tlZ];
    const p = softmax(z, T), p1 = softmax(z, 1), H = entropy(p), H1 = entropy(p1);
    const top = p.indexOf(Math.max.apply(null, p));
    $('#tl-tv').textContent = tStr(T);
    $('#tl-p').textContent = p3(p);
    $('#tl-top').textContent = CLASSES[top] + ', ' + p[top].toFixed(3);
    $('#tl-h').textContent = H.toFixed(3) + ' bits';
    $('#tl-w').textContent = tStr(T * T);
    const g = $('#tl-svg');
    clear(g);
    p.forEach((v, i) => {
      const x = 40 + i * 110, base = 120, Hh = 100;
      ghost(g, x, base - p1[i] * Hh, 60, p1[i] * Hh);
      bar(g, x, base - v * Hh, 60, v * Hh, clsCol[i]);
      txt(g, x + 30, base - v * Hh - 5, v.toFixed(3), 'n-small', { 'text-anchor': 'middle' });
      txt(g, x + 30, base + 16, CLASSES[i], 'n-small', { 'text-anchor': 'middle' });
    });
    txt(g, 4, 144, 'logits [' + z.join(', ') + '] / ' + tStr(T), 'n-small');
    $('#tl-key').innerHTML = keyHTML(clsKey.concat([['wbase', 'Grey dashed: the same message at T = 1', true]]));
    const how = T > 1 ? 'softer than' : T < 1 ? 'sharper than' : 'the same as';
    $('#tl-insight').innerHTML = 'At T = ' + tStr(T) + ' the list is ' + how + ' ordinary softmax: the top class stays <b>' + CLASSES[top] + '</b> at ' + p[top].toFixed(3) + ' (' + p1[top].toFixed(3) + ' at T = 1). Entropy ' + H.toFixed(3) + ' bits (' + H1.toFixed(3) + ' at T = 1; the most for three classes is ' + Math.log2(3).toFixed(3) + '). In distillation the soft term would be weighted by T² = ' + tStr(T * T) + '.';
  }
  seg($('#tl-z'), v => { tlZ = v; renderTL(); })('parcel');
  $('#tl-t').addEventListener('input', renderTL);

  /* ======================================================
     4. Decision board lab
     ====================================================== */
  let dbN = 300, dbTier = 'large', dbNet = 'good';
  function renderDB() {
    const pii = $('#db-pii').checked, B = board(dbN, dbTier, dbNet, pii);
    $('#db-api').textContent = rs(B.api);
    $('#db-loc').textContent = rs(B.loc);
    $('#db-be').textContent = B.be === Infinity ? 'never: the API costs less than local running costs'
      : B.be > LOCAL.life ? Math.round(B.be) + ' months: longer than the machine\'s 2-year life' : B.be.toFixed(2) + ' months';
    $('#db-lat').textContent = (B.lat.api === null ? 'no answer' : B.lat.api.toFixed(2) + ' s') + ' / ' + B.lat.local.toFixed(2) + ' s';
    const g = $('#db-svg');
    clear(g);
    const top = Math.max(B.api, B.loc) * 1.15, X = v => 80 + v / top * 260;
    [['API', B.api], ['Local', B.loc]].forEach(([l, v], i) => {
      const y = 24 + i * 50, cheap = v <= Math.min(B.api, B.loc);
      txt(g, 4, y + 15, l, 'n-label');
      bar(g, 80, y, X(v) - 80, 24, cheap ? 'ok' : 'bad');
      txt(g, Math.min(X(v) + 4, 300), y + 16, rs(v), 'n-small');
    });
    txt(g, 4, 140, dbN + ' messages a day × 30 × ₹' + perMessage(dbTier).toFixed(2) + ' (API); ₹90,000 / 24 + ₹1,500 (local)', 'n-small');
    $('#db-key').innerHTML = keyHTML([['ok', 'Green: cheaper this month'], ['bad', 'Red: dearer this month']]);
    $('#db-board').innerHTML = '<table class="rtable"><tr><th>Question</th><th>API</th><th>Local</th></tr>' + B.rows.map(r =>
      '<tr><td>' + r[0] + '</td><td class="' + r[1] + '">' + r[3] + '</td><td class="' + r[2] + '">' + r[4] + '</td></tr>').join('') + '</table>';
    const v = $('#db-verdict');
    const tally = ' (API ' + B.apiWins + ', local ' + B.locWins + ')';
    if (B.lat.api === null) { v.className = 'verdict ok'; v.textContent = 'Local: with the Internet down, the API cannot answer at all.' + tally; }
    else if (B.choice === 'local') { v.className = 'verdict ok'; v.textContent = 'Run it locally: it wins more of the four questions.' + tally; }
    else if (B.choice === 'api') { v.className = 'verdict ok'; v.textContent = 'Use the API' + (pii ? ', and mask phone numbers and addresses before sending.' : '.') + tally; }
    else { v.className = 'verdict wait'; v.textContent = 'A tie: consider a hybrid, the local student for common and private messages, the API for rare hard ones with personal details masked.' + tally; }
  }
  seg($('#db-n'), v => { dbN = +v; renderDB(); })('300');
  seg($('#db-tier'), v => { dbTier = v; renderDB(); })('large');
  seg($('#db-net'), v => { dbNet = v; renderDB(); })('good');
  $('#db-pii').addEventListener('change', renderDB);
})();
