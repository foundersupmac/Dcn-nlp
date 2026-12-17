/* NLP Lecture 12: fine-tuning scene, instruction tuning and RLHF scene, freeze map lab, RLHF pipeline lab */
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
  const comma = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  /* ---------- maths shared with the verify script ---------- */
  const head = (d, k) => d * k + k;
  const BYTES_TRAIN = 16, BYTES_FROZEN = 4;
  const MODELS = {
    base: { name: 'BERT-base', d: 768, emb: 23837184, layer: 7087872, L: 12, pool: 590592 },
    distil: { name: 'DistilBERT', d: 768, emb: 23835648, layer: 7087872, L: 6, pool: 0 },
    large: { name: 'BERT-large', d: 1024, emb: 31782912, layer: 12596224, L: 24, pool: 1049600 },
    dec7: { name: '7 B-class decoder', d: 4096, emb: 32000 * 4096, layer: 12 * 4096 * 4096, L: 32, pool: 0, est: true }
  };
  const total = m => m.emb + m.L * m.layer + m.pool;
  const rows = m => {
    const r = [['emb', 'Embeddings', m.emb]];
    for (let i = 1; i <= m.L; i++) r.push(['L' + i, 'Layer ' + i, m.layer]);
    if (m.pool) r.push(['pool', 'Pooler', m.pool]);
    return r;
  };
  /* trainable weights, share and training memory for a set of trained row ids */
  function plan(key, k, trained) {
    const m = MODELS[key], h = head(m.d, k), all = total(m) + h;
    const tb = rows(m).filter(r => trained.has(r[0])).reduce((s, r) => s + r[2], 0);
    const tr = tb + h;
    const mem = BYTES_FROZEN * (total(m) - tb) + BYTES_TRAIN * tr;
    return { head: h, all, trainable: tr, share: tr / all, mem };
  }
  const sigma = x => 1 / (1 + Math.exp(-x));
  const rmLoss = m => -Math.log(sigma(m));
  const CANDS = [
    { id: 'one', name: 'One-line reply', s: 'one-line', t: 'Namaste! Order 1234 is out for delivery and reaches Pune tomorrow.', r: 2.0, kl: 1.0, c: 'w1' },
    { id: 'essay', name: 'Flattering essay', s: 'essay', t: 'What a wonderful question! Thank you so much for shopping with us... (three paragraphs)', r: 2.6, kl: 6.0, c: 'w2' },
    { id: 'curt', name: 'Curt reply', s: 'curt', t: 'Out for delivery.', r: 0.8, kl: 0.5, c: 'w3' }
  ];
  const objective = (c, beta) => c.r - beta * c.kl;
  function winner(beta) {
    const s = CANDS.map(c => objective(c, beta));
    const best = Math.max.apply(null, s);
    const top = CANDS.filter((c, i) => Math.abs(s[i] - best) < 1e-9);
    return top.length > 1 ? 'tie' : top[0].id;
  }
  window.L12 = { head, MODELS, total, rows, plan, sigma, rmLoss, CANDS, objective, winner };

  /* ======================================================
     1. Fine-tuning scene
     ====================================================== */
  const FT = $('#ft');
  const ftG = svg('g', {}, FT);
  /* st: colour of emb, layers (array of 12 or one colour), pooler; headC: null or colour */
  function stack(g, x, st, headC, headLabel) {
    const lay = Array.isArray(st.L) ? st.L : Array(12).fill(st.L);
    box(g, x, 204, 150, 20, 'embeddings', st.emb, 0.35);
    lay.forEach((c, i) => svg('rect', { x, y: 190 - i * 12, width: 150, height: 10, rx: 3, style: 'fill:var(--' + c + ');fill-opacity:.45;stroke:var(--' + c + ')' }, g));
    txt(g, x + 156, 130, '12 layers', 'n-small');
    box(g, x, 30, 150, 18, 'pooler', st.pool, 0.35);
    if (headC) box(g, x + 20, 6, 110, 18, headLabel || 'head', headC, 0.3, undefined, true);
  }
  const N = { emb: 'w1', L: 'w1', pool: 'w1' }, F = { emb: 'wbase', L: 'wbase', pool: 'wbase' }, T = { emb: 'w2', L: 'w2', pool: 'w2' };
  const stackKey = [['w2', 'Orange: trains'], ['wbase', 'Grey: frozen'], ['w2', 'Orange dashed: the new head', true]];
  const FTS = [
    { draw: g => {
      txt(g, 4, 16, 'TRANSFER LEARNING', 'floor-t');
      box(g, 10, 40, 150, 90, '', 'w1');
      lines(g, 20, 62, ['Pre-training', 'billions of words', 'once, very costly', 'by a large lab'], 'n-small');
      arrow(g, 164, 85, 196, 85, 'wbase');
      box(g, 200, 40, 150, 90, '', 'w2');
      lines(g, 210, 62, ['Fine-tuning', 'thousands of examples', 'many times, cheap', 'by Riya'], 'n-small');
      txt(g, 10, 170, 'Same weights carried over; only the job changes.', 'n-small');
    }, count: 'Pre-train once, <b>fine-tune many times</b>', key: [['w1', 'Blue: pre-training'], ['w2', 'Orange: fine-tuning']] },
    { draw: g => {
      txt(g, 200, 16, 'BERT-BASE', 'floor-t');
      stack(g, 20, N);
      lines(g, 230, 60, ['pooler 590,592', '12 × 7,087,872', 'embeddings 23,837,184', '', 'total 109,482,240'], 'n-small');
    }, count: 'BERT-base: <b>109,482,240</b> weights', key: [['w1', 'Blue: pre-trained weights, not yet frozen or trained']] },
    { draw: g => {
      txt(g, 200, 16, 'ADD A HEAD', 'floor-t');
      stack(g, 20, N, 'w2', '768 → k');
      lines(g, 200, 60, ['head = d × k + k', 'k weights rows of 768,', 'plus k biases', '', 'starts random'], 'n-small');
    }, count: 'New head: <b>d × k + k</b>', key: [['w1', 'Blue: pre-trained weights'], ['w2', 'Orange dashed: the new head, which must train', true]] },
    { draw: g => {
      txt(g, 200, 16, 'YOUR CALL', 'floor-t');
      stack(g, 20, F, 'w2', '768 → 2');
      txt(g, 210, 100, 'trainable = ?', 'n-label');
    }, count: 'Freeze all but a 2-class head: <b>?</b> train', key: stackKey },
    { draw: g => {
      txt(g, 200, 16, 'FEATURE EXTRACTION', 'floor-t');
      stack(g, 20, F, 'w2', '768 → 2');
      lines(g, 200, 70, ['768 × 2 + 2', '= 1,538 train', '', '109,482,240 frozen'], 'n-label');
    }, count: 'Feature extraction: <b>1,538</b> train', key: stackKey },
    { draw: g => {
      txt(g, 200, 16, 'FULL FINE-TUNING', 'floor-t');
      stack(g, 20, T, 'w2', '768 → 2');
      lines(g, 200, 70, ['109,482,240', '+ 1,538', '= 109,483,778 train'], 'n-label');
    }, count: 'Full fine-tuning: <b>109,483,778</b> train', key: stackKey },
    { draw: g => {
      txt(g, 4, 16, 'TRAINING MEMORY, ADAM IN FP32', 'floor-t');
      const X = gb => 110 + gb / 120 * 240;
      [['BERT-base', 1.75, 'ok', 60], ['7 B model', 112, 'bad', 110]].forEach(([l, gb, c, y]) => {
        txt(g, 10, y + 14, l, 'n-small');
        svg('rect', { x: 110, y, width: Math.max(X(gb) - 110, 3), height: 22, rx: 4, style: 'fill:var(--' + c + ');fill-opacity:.8' }, g);
        txt(g, Math.min(X(gb) + 4, 300), y + 36, gb + ' GB', 'n-small');
      });
      line(g, X(16), 40, X(16), 160, 'wbase', 2, true);
      txt(g, X(16) + 4, 48, 'T4: 16 GB', 'n-small');
      txt(g, 10, 196, '16 bytes per weight = 4 weight + 4 slope', 'n-small');
      txt(g, 10, 210, '+ 8 Adam averages (no activations)', 'n-small');
    }, count: '7 B × 16 bytes = <b>112 GB</b>', key: [['ok', 'Green: fits a 16 GB GPU'], ['bad', 'Red: does not fit'], ['wbase', 'Grey dashed: the 16 GB of a free T4', true]] },
    { draw: g => {
      txt(g, 200, 16, 'YOUR CALL', 'floor-t');
      stack(g, 20, { emb: 'wbase', L: Array(10).fill('wbase').concat(['wbase', 'wbase']), pool: 'wbase' }, 'w2', '768 → 2');
      txt(g, 176, 70, '?', 'n-label', { style: 'font-size:22px' });
      txt(g, 200, 100, 'Something in between?', 'n-label');
    }, count: 'Only the head, or everything? <b>?</b>', key: [['wbase', 'Grey: frozen'], ['w2', 'Orange dashed: the new head', true]] },
    { draw: g => {
      txt(g, 4, 16, 'WHICH ONE WHEN?', 'floor-t');
      box(g, 10, 30, 165, 150, '', 'wbase', 0.1);
      lines(g, 18, 50, ['Feature extraction', '', 'little data', 'little GPU memory', 'many tasks, one model', 'fast, less overfitting', 'features not adapted'], 'n-small');
      box(g, 185, 30, 165, 150, '', 'w2', 0.15);
      lines(g, 193, 50, ['Full fine-tuning', '', 'thousands of examples', 'GPU that fits 16 B/weight', 'best accuracy', 'one copy per task', 'risk of forgetting'], 'n-small');
      txt(g, 10, 206, 'Middle: train top layers + head (and PEFT, L13).', 'n-small');
    }, count: 'Data, memory, accuracy: <b>pick by need</b>', key: [['wbase', 'Grey: feature extraction (frozen base)'], ['w2', 'Orange: full fine-tuning (all weights train)']] }
  ];
  function renderFT(i) {
    clear(ftG);
    FTS[i].draw(ftG);
    $('#ft-key').innerHTML = keyHTML(FTS[i].key);
    $('#ft-count').innerHTML = FTS[i].count;
  }
  Path.scrolly($('#ft-scrolly'), i => renderFT(i));

  /* ======================================================
     2. Instruction tuning and RLHF scene
     ====================================================== */
  const RL = $('#rl');
  const rlG = svg('g', {}, RL);
  const RLS = [
    { draw: g => {
      txt(g, 4, 16, 'A BASE MODEL', 'floor-t');
      box(g, 10, 30, 200, 26, 'Where is my order 1234?', 'w1');
      arrow(g, 110, 58, 110, 76, 'wbase');
      box(g, 60, 78, 100, 26, 'base model', 'wbase', 0.2);
      arrow(g, 110, 106, 110, 124, 'wbase');
      box(g, 10, 126, 340, 80, '', 'bad', 0.12);
      lines(g, 18, 144, ['Timely delivery is one of the most important', 'parts of online shopping. Many customers ...', '(two more paragraphs)', 'Q: My parcel to Surat is also late, any idea?'], 'n-small');
    }, count: 'It <b>continues</b> the text, like a forum', key: [['w1', 'Blue: the customer\'s message'], ['bad', 'Red: the unwanted continuation']] },
    { draw: g => {
      txt(g, 4, 16, 'INSTRUCTION DATA: 2,000 PAIRS', 'floor-t');
      [['Where is order 1234?', 'Namaste! Out for delivery, reaches tomorrow.'], ['Size chart for blouse?', 'Namaste! Sizes 32 to 44; chart sent on WhatsApp.'], ['Translate to Hindi: thank you', 'धन्यवाद']].forEach(([a, b], i) => {
        const y = 30 + i * 64;
        box(g, 10, y, 340, 24, a, 'w1');
        box(g, 10, y + 26, 340, 24, b, 'w2');
      });
    }, count: '(instruction, response) <b>pairs</b>', key: [['w1', 'Blue: instruction'], ['w2', 'Orange: the response Meera wrote']] },
    { draw: g => {
      txt(g, 4, 16, 'SFT: LOSS ON THE RESPONSE ONLY', 'floor-t');
      ['Where', 'is', 'order', '1234', '?'].forEach((w, i) => box(g, 10 + i * 40, 40, 36, 24, w, 'wbase', 0.15));
      ['Namaste', '!', 'Out', 'for', 'delivery'].forEach((w, i) => box(g, 212 + i * 29, 40, 27, 24, '', 'w2', 0.4));
      ['Nam.', '!', 'Out', 'for', 'del.'].forEach((w, i) => txt(g, 225 + i * 29, 56, w, 'n-small', { 'text-anchor': 'middle', style: 'font-size:8px' }));
      txt(g, 10, 84, 'no loss', 'n-small'); txt(g, 212, 84, 'loss counted', 'n-small');
      arrow(g, 180, 100, 180, 124, 'wbase');
      box(g, 10, 128, 340, 30, 'Namaste! Order 1234 is out for delivery, reaches Pune tomorrow.', 'ok');
      txt(g, 10, 190, 'Same next-token loss; new data; response tokens only.', 'n-small');
    }, count: 'Instruction tuning = <b>SFT</b>', key: [['wbase', 'Grey: instruction tokens, no loss'], ['w2', 'Orange: response tokens, loss counted'], ['ok', 'Green: the helper now answers']] },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: WHICH IS EASIER?', 'floor-t');
      box(g, 10, 40, 160, 110, '', 'wbase', 0.1, undefined, true);
      lines(g, 20, 62, ['Write the perfect', 'reply yourself', '', '(blank page)'], 'n-small');
      box(g, 190, 40, 75, 110, 'reply A', 'w1');
      box(g, 275, 40, 75, 110, 'reply B', 'w2');
      txt(g, 255, 180, '?', 'n-label', { 'text-anchor': 'middle', style: 'font-size:24px' });
    }, count: 'Write it, or compare two? <b>?</b>', key: [['wbase', 'Grey dashed: writing from scratch', true], ['w1', 'Blue: reply A'], ['w2', 'Orange: reply B']] },
    { draw: g => {
      txt(g, 4, 16, 'STAGE 2: PREFERENCE PAIRS', 'floor-t');
      box(g, 10, 30, 120, 26, 'prompt', 'w1');
      arrow(g, 132, 43, 160, 43, 'wbase');
      box(g, 162, 30, 90, 26, 'SFT model', 'w3');
      arrow(g, 254, 43, 280, 70, 'wbase'); arrow(g, 254, 43, 280, 130, 'wbase');
      box(g, 200, 72, 150, 40, 'A: one line, polite', 'ok');
      box(g, 200, 132, 150, 40, 'B: three paragraphs', 'bad');
      box(g, 10, 100, 150, 50, '', 'w5');
      lines(g, 20, 120, ['Labeller picks A', '(chosen > rejected)'], 'n-small');
    }, count: 'People <b>compare</b> replies', key: [['w1', 'Blue: the prompt'], ['w3', 'Purple: the SFT model writes several replies'], ['ok', 'Green: chosen'], ['bad', 'Red: rejected'], ['w5', 'Brown: the person\'s choice']] },
    { draw: g => {
      txt(g, 4, 16, 'REWARD MODEL', 'floor-t');
      box(g, 10, 40, 150, 30, 'prompt + reply A', 'ok');
      box(g, 10, 90, 150, 30, 'prompt + reply B', 'bad');
      arrow(g, 162, 55, 196, 75, 'wbase'); arrow(g, 162, 105, 196, 85, 'wbase');
      box(g, 198, 62, 70, 36, 'RM', 'w4');
      arrow(g, 270, 80, 290, 80, 'wbase');
      lines(g, 294, 60, ['r = 2.0', '', 'r = 0.5'], 'n-small');
      txt(g, 10, 160, 'loss = −ln σ(2.0 − 0.5) = −ln σ(1.5)', 'n-small');
      txt(g, 10, 176, '= −ln 0.818 = 0.201', 'n-label');
    }, count: 'Score chosen <b>above</b> rejected', key: [['ok', 'Green: chosen reply'], ['bad', 'Red: rejected reply'], ['w4', 'Pink: the reward model']] },
    { draw: g => {
      txt(g, 4, 16, 'STAGE 3: PPO LOOP', 'floor-t');
      box(g, 10, 40, 100, 34, 'policy', 'w2');
      arrow(g, 112, 57, 150, 57, 'wbase');
      box(g, 152, 40, 90, 34, 'reply', 'w1');
      arrow(g, 244, 57, 268, 57, 'wbase');
      box(g, 270, 40, 80, 34, 'RM: r', 'w4');
      box(g, 10, 130, 100, 34, 'SFT model', 'w3');
      line(g, 60, 76, 60, 128, 'w3', 2, true);
      txt(g, 66, 108, 'KL drift', 'n-small');
      arrow(g, 310, 76, 310, 190, 'wbase'); line(g, 310, 190, 60, 190, 'wbase'); arrow(g, 60, 190, 60, 166, 'wbase');
      txt(g, 130, 184, 'update: r − β × KL', 'n-label');
    }, count: 'Maximise <b>r − β × KL</b>', key: [['w2', 'Orange: the policy being tuned'], ['w4', 'Pink: the reward model scores'], ['w3', 'Purple dashed: drift from the SFT model', true]] },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: β = 0', 'floor-t');
      [['one-line', 2.0, 'w1'], ['essay', 2.6, 'w2']].forEach(([l, r, c], i) => {
        const x = 60 + i * 140;
        svg('rect', { x, y: 200 - r * 60, width: 80, height: r * 60, rx: 4, style: 'fill:var(--' + c + ');fill-opacity:.8' }, g);
        txt(g, x + 40, 214, l, 'n-small', { 'text-anchor': 'middle' });
        txt(g, x + 40, 194 - r * 60, 'r = ' + r.toFixed(1), 'n-small', { 'text-anchor': 'middle' });
      });
      txt(g, 290, 60, '?', 'n-label', { style: 'font-size:24px' });
    }, count: 'No penalty: what does the policy learn? <b>?</b>', key: [['w1', 'Blue: reward of the one-line reply'], ['w2', 'Orange: reward of the essay']] },
    { draw: g => {
      txt(g, 4, 16, 'RLHF IN THREE STAGES', 'floor-t');
      [['1 SFT', 'demonstrations', 'w2'], ['2 Reward model', 'preference pairs', 'w4'], ['3 PPO', 'reward − β × KL', 'w3']].forEach(([a, b, c], i) => {
        const x = 10 + i * 118;
        box(g, x, 60, 104, 70, '', c);
        txt(g, x + 52, 88, a, 'n-label', { 'text-anchor': 'middle' });
        txt(g, x + 52, 108, b, 'n-small', { 'text-anchor': 'middle' });
        if (i) arrow(g, x - 13, 95, x - 1, 95, 'wbase');
      });
      box(g, 10, 160, 340, 30, 'aligned helper: InstructGPT recipe (Ouyang et al. 2022)', 'ok');
    }, count: 'SFT, reward model, <b>PPO</b>', key: [['w2', 'Orange: stage 1, supervised'], ['w4', 'Pink: stage 2, learn what people prefer'], ['w3', 'Purple: stage 3, reinforcement learning'], ['ok', 'Green: the result']] }
  ];
  function renderRL(i) {
    clear(rlG);
    RLS[i].draw(rlG);
    $('#rl-key').innerHTML = keyHTML(RLS[i].key);
    $('#rl-count').innerHTML = RLS[i].count;
  }
  Path.scrolly($('#rl-scrolly'), i => renderRL(i));

  /* ======================================================
     3. Freeze map lab
     ====================================================== */
  let fzModel = 'base', fzK = 2, fzTrain = new Set(), headNote = false;
  const gb = b => { const v = b / 1e9; return (v < 10 ? v.toFixed(2) : v.toFixed(1)) + ' GB'; };
  const shareStr = s => { const p = 100 * s; return (p < 0.01 ? p.toFixed(4) : p < 1 ? p.toFixed(3) : p.toFixed(1)) + '%'; };
  function preset(kind) {
    const m = MODELS[fzModel];
    fzTrain = new Set();
    if (kind === 'full') rows(m).forEach(r => fzTrain.add(r[0]));
    if (kind === 'top2') { fzTrain.add('L' + m.L); fzTrain.add('L' + (m.L - 1)); }
    headNote = false;
  }
  function renderFZ() {
    const m = MODELS[fzModel], P = plan(fzModel, fzK, fzTrain), R = rows(m);
    const host = $('#fz-stack');
    host.className = 'stack' + (R.length > 16 ? ' dense' : '');
    host.innerHTML = '';
    R.forEach(([id, name, n]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.id = id;
      const on = fzTrain.has(id);
      b.className = on ? 'train' : '';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.innerHTML = '<span>' + name + ' · ' + comma(n) + '</span><span class="lk">' + (on ? 'trains' : 'frozen') + '</span>';
      b.addEventListener('click', () => { if (fzTrain.has(id)) fzTrain.delete(id); else fzTrain.add(id); headNote = false; renderFZ(); });
      host.appendChild(b);
    });
    const hb = document.createElement('button');
    hb.type = 'button';
    hb.dataset.id = 'head';
    hb.className = 'train head';
    hb.setAttribute('aria-pressed', 'true');
    hb.innerHTML = '<span>Head ' + m.d + ' × ' + fzK + ' + ' + fzK + ' · ' + comma(P.head) + '</span><span class="lk">always trains</span>';
    hb.addEventListener('click', () => { headNote = true; renderFZ(); });
    host.appendChild(hb);
    $('#fz-tr').textContent = comma(P.trainable);
    $('#fz-sh').textContent = shareStr(P.share);
    $('#fz-mem').textContent = gb(P.mem);
    /* memory bar */
    const g = $('#fz-svg');
    clear(g);
    const cap = 16e9, top = Math.max(P.mem, cap) * 1.15, X = v => 14 + v / top * 330, fits = P.mem <= cap;
    svg('rect', { x: 14, y: 26, width: Math.max(X(P.mem) - 14, 2), height: 24, rx: 4, style: 'fill:var(--' + (fits ? 'ok' : 'bad') + ');fill-opacity:.8' }, g);
    line(g, X(cap), 14, X(cap), 64, 'wbase', 2, true);
    txt(g, X(cap) + (X(cap) > 300 ? -70 : 4), 12, 'T4: 16 GB', 'n-small');
    txt(g, 14, 72, 'training memory ' + gb(P.mem), 'n-small');
    $('#fz-key').innerHTML = keyHTML([['w2', 'Orange row: trains, 16 bytes per weight'], ['wbase', 'Grey row: frozen, 4 bytes per weight'], ['w2', 'Orange dashed row: the new head, always trains', true], [fits ? 'ok' : 'bad', fits ? 'Green bar: fits a 16 GB GPU' : 'Red bar: does not fit a 16 GB GPU'], ['wbase', 'Grey dashed: 16 GB', true]]);
    const v = $('#fz-verdict');
    v.className = 'verdict ' + (fits ? 'ok' : 'bad');
    v.textContent = fits ? 'Fits a 16 GB T4: ' + gb(P.mem) + ' for weights and optimiser state.' : 'Does not fit a 16 GB T4: needs ' + gb(P.mem) + ' before activations.';
    const nb = R.filter(r => fzTrain.has(r[0])).length;
    let ins;
    if (headNote) ins = 'The head is new and starts with random weights, so it always trains: ' + m.d + ' × ' + fzK + ' + ' + fzK + ' = <b>' + comma(P.head) + '</b>.';
    else if (nb === 0) ins = '<b>Feature extraction</b>: only the head trains, ' + m.d + ' × ' + fzK + ' + ' + fzK + ' = ' + comma(P.head) + ' weights. The other ' + comma(total(m)) + ' are frozen but still need ' + gb(BYTES_FROZEN * total(m)) + ' at 4 bytes each.';
    else if (nb === R.length) ins = '<b>Full fine-tuning</b>: all ' + comma(total(m)) + ' weights plus the ' + comma(P.head) + '-weight head train, at 16 bytes each.';
    else ins = '<b>Partial fine-tuning</b>: ' + nb + ' of ' + R.length + ' rows plus the head train, ' + shareStr(P.share) + ' of all weights.';
    if (m.est) ins += ' Sizes for this model are estimates: 12d² per layer and V × d embeddings with V = 32,000, as in Lecture 9.';
    $('#fz-insight').innerHTML = ins;
  }
  const pickModel = seg($('#fz-model'), v => { fzModel = v; preset('fe'); renderFZ(); });
  seg($('#fz-k'), v => { fzK = +v; renderFZ(); })('2');
  $('#fz-fe').addEventListener('click', () => { preset('fe'); renderFZ(); });
  $('#fz-top2').addEventListener('click', () => { preset('top2'); renderFZ(); });
  $('#fz-full').addEventListener('click', () => { preset('full'); renderFZ(); });
  pickModel('base');

  /* ======================================================
     4. RLHF pipeline lab
     ====================================================== */
  let rlStage = '1';
  const RG = $('#rl-svg');
  const rg = svg('g', {}, RG);
  function setRead(a) { a.forEach(([d, r], i) => { $('#rl-d' + (i + 1)).textContent = d; $('#rl-r' + (i + 1)).textContent = r; }); }
  function renderLab() {
    $('#rl-f2').hidden = rlStage !== '2';
    $('#rl-f3').hidden = rlStage !== '3';
    clear(rg);
    const v = $('#rl-verdict'), ins = $('#rl-insight');
    $('#rl-table').innerHTML = '';
    if (rlStage === '1') {
      txt(rg, 4, 14, 'STAGE 1 · SUPERVISED FINE-TUNING', 'floor-t');
      box(rg, 10, 26, 220, 24, 'Where is my order 1234?', 'w1');
      box(rg, 10, 54, 220, 34, '', 'w2');
      lines(rg, 18, 68, ['Namaste! Order 1234 is out for delivery', 'and reaches Pune tomorrow.'], 'n-small');
      arrow(rg, 232, 60, 262, 60, 'wbase');
      box(rg, 264, 42, 86, 36, 'SFT model', 'w3');
      txt(rg, 10, 120, 'Written by Meera: a demonstration', 'n-small');
      $('#rl-lkey').innerHTML = keyHTML([['w1', 'Blue: instruction, no loss'], ['w2', 'Orange: response, loss counted'], ['w3', 'Purple: the model after SFT']]);
      setRead([['Data', 'demonstrations'], ['Loss counted on', 'response tokens'], ['Pairs from Meera', '2,000']]);
      v.className = 'verdict ok';
      v.textContent = 'Output of stage 1: an SFT model that answers in one line.';
      ins.innerHTML = 'Stage 1 is ordinary supervised fine-tuning: the same next-token loss as pre-training, but on <b>(instruction, response)</b> pairs written by people. Stage 2 starts from this model.';
    } else if (rlStage === '2') {
      const m = +$('#rl-m').value / 10, s = sigma(m), L = rmLoss(m), rc = 0.5 + m;
      $('#rl-mv').textContent = m.toFixed(1);
      txt(rg, 4, 14, 'STAGE 2 · REWARD MODEL', 'floor-t');
      box(rg, 10, 26, 140, 26, 'chosen: r = ' + rc.toFixed(1), 'ok');
      box(rg, 10, 60, 140, 26, 'rejected: r = 0.5', 'bad');
      const X = x => 180 + (x + 3) / 6 * 170, Y = y => 130 - y * 100;
      const pts = []; for (let x = -3; x <= 3.001; x += 0.1) pts.push((pts.length ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(sigma(x)).toFixed(1));
      svg('path', { class: 'link', d: pts.join(' '), style: 'fill:none;stroke:var(--w1);stroke-width:2.4' }, rg);
      line(rg, X(-3), Y(0), X(3), Y(0), 'wbase', 1);
      line(rg, X(0), Y(0), X(0), Y(1), 'wbase', 1, true);
      svg('circle', { cx: X(m), cy: Y(s), r: 5.5, style: 'fill:var(--' + (m > 0 ? 'ok' : m < 0 ? 'bad' : 'wbase') + ')' }, rg);
      txt(rg, 180, 146, 'margin −3 to 3', 'n-small');
      $('#rl-lkey').innerHTML = keyHTML([['ok', 'Green: the reply the labeller chose'], ['bad', 'Red: the reply the labeller rejected'], ['w1', 'Blue: σ(margin), the chance the reward model agrees']]);
      setRead([['Margin', m.toFixed(1)], ['σ(margin)', s.toFixed(3)], ['Loss −ln σ', L.toFixed(3)]]);
      if (m > 0) { v.className = 'verdict ok'; v.textContent = 'The reward model agrees with the labeller.'; }
      else if (m < 0) { v.className = 'verdict bad'; v.textContent = 'The reward model prefers the rejected reply: large loss, so training pushes it back.'; }
      else { v.className = 'verdict wait'; v.textContent = 'No preference yet: σ = 0.5.'; }
      ins.innerHTML = 'loss = −ln σ(' + rc.toFixed(1) + ' − 0.5) = −ln σ(' + m.toFixed(1) + ') = −ln ' + s.toFixed(3) + ' = <b>' + L.toFixed(3) + '</b>. ' + (m === 0 ? 'At a margin of 0 the loss is ln 2 = 0.693.' : 'The wider the right margin, the smaller the loss.');
    } else {
      const beta = +$('#rl-b').value / 100, w = winner(beta);
      $('#rl-bv').textContent = beta.toFixed(2);
      txt(rg, 4, 14, 'STAGE 3 · PPO OBJECTIVE r − β × KL', 'floor-t');
      const sc = CANDS.map(c => objective(c, beta));
      const Y = y => 112 - y * 32;
      line(rg, 20, Y(0), 350, Y(0), 'wbase', 1);
      CANDS.forEach((c, i) => {
        const x = 40 + i * 105, val = sc[i];
        svg('rect', { x, y: Math.min(Y(val), Y(0)), width: 70, height: Math.max(Math.abs(Y(val) - Y(0)), 1.5), rx: 4, style: 'fill:var(--' + c.c + ');fill-opacity:' + (w === c.id ? 0.95 : 0.4) }, rg);
        txt(rg, x + 35, 144, c.s, 'n-small', { 'text-anchor': 'middle' });
        txt(rg, x + 35, val >= 0 ? Y(val) - 4 : Y(0) - 4, val.toFixed(2), 'n-small', { 'text-anchor': 'middle' });
      });
      $('#rl-lkey').innerHTML = keyHTML([['w1', 'Blue: the one-line reply'], ['w2', 'Orange: the flattering essay'], ['w3', 'Purple: the curt reply'], ['', 'The darker bar is the reply PPO pushes the policy towards']]);
      $('#rl-table').innerHTML = '<table class="rtable"><tr><th>Reply</th><th>r</th><th>KL</th><th>r − β × KL</th></tr>' + CANDS.map((c, i) =>
        '<tr class="' + (w === c.id ? 'win ' + (c.id === 'one' ? 'good' : 'badw') : '') + '"><td>' + c.name + ': ' + c.t + '</td><td>' + c.r.toFixed(1) + '</td><td>' + c.kl.toFixed(1) + '</td><td>' + sc[i].toFixed(2) + '</td></tr>').join('') + '</table>';
      setRead([['One-line score', sc[0].toFixed(2)], ['Essay score', sc[1].toFixed(2)], ['Winner', w === 'tie' ? 'tie' : CANDS.filter(c => c.id === w)[0].name]]);
      if (w === 'one') { v.className = 'verdict ok'; v.textContent = 'The helpful one-line reply wins.'; }
      else if (w === 'tie') { v.className = 'verdict wait'; v.textContent = 'A tie: both score ' + sc[0].toFixed(2) + ' at β = ' + beta.toFixed(2) + '.'; }
      else { v.className = 'verdict bad'; v.textContent = 'Reward hacking: the flattering essay wins.'; }
      ins.innerHTML = 'One-line: 2.0 − ' + beta.toFixed(2) + ' × 1.0 = ' + sc[0].toFixed(2) + '. Essay: 2.6 − ' + beta.toFixed(2) + ' × 6.0 = ' + sc[1].toFixed(2) + '. They are equal when 5β = 0.6, at <b>β = 0.12</b>; above it the penalty for drifting from the SFT model outweighs the essay\'s extra reward.';
    }
  }
  seg($('#rl-stage'), v => { rlStage = v; renderLab(); })('1');
  $('#rl-m').addEventListener('input', renderLab);
  $('#rl-b').addEventListener('input', renderLab);
})();
