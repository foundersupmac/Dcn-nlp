/* NLP Lecture 11: hallucination scene, bias scene, fact checker lab, bias amplification lab */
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
    svg('rect', { class: 'n-body', x, y, width: w, height: h, rx: 7, style: c ? 'fill:var(--' + c + ');fill-opacity:' + (op === undefined ? 0.18 : op) + ';stroke:var(--' + c + ')' + (dash ? ';stroke-dasharray:5 4' : '') : '' }, g);
    if (label) txt(g, x + w / 2, y + h / 2 + 4, label, cls || 'n-small', { 'text-anchor': 'middle' });
  };
  const line = (g, x1, y1, x2, y2, c, w, dash) => svg('line', { class: 'link', x1, y1, x2, y2, style: 'stroke:var(--' + (c || 'wbase') + ');stroke-width:' + (w || 2) + (dash ? ';stroke-dasharray:5 4' : '') }, g);
  const arrow = (g, x1, y1, x2, y2, c, dash) => {
    line(g, x1, y1, x2, y2, c, 2, dash);
    const a = Math.atan2(y2 - y1, x2 - x1), s = 7;
    svg('path', { d: 'M' + x2 + ' ' + y2 + ' L' + (x2 - s * Math.cos(a - 0.45)).toFixed(1) + ' ' + (y2 - s * Math.sin(a - 0.45)).toFixed(1) + ' L' + (x2 - s * Math.cos(a + 0.45)).toFixed(1) + ' ' + (y2 - s * Math.sin(a + 0.45)).toFixed(1) + ' Z', style: 'fill:var(--' + (c || 'wbase') + ')' }, g);
  };
  const pct = (x, d) => (100 * x).toFixed(d === undefined ? 1 : d) + '%';

  /* ---------- maths shared with the verify script ---------- */
  const rate = (bad, total) => bad / total;
  /* output share of the majority token "he" when the data share is p */
  function outShare(p, mode) {
    if (mode === 'greedy') return p > 0.5 ? 1 : p < 0.5 ? 0 : 0.5;   /* a tie is broken at random */
    const T = { t05: 0.5, t1: 1, t2: 2 }[mode];
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    const a = Math.pow(p, 1 / T), b = Math.pow(1 - p, 1 / T);
    return a / (a + b);
  }
  const POLICY = [
    'Returns within 7 days of delivery',
    'Unworn, with tag attached',
    'Refund to UPI or card in 5 to 7 working days',
    'Free pickup only inside Gujarat',
    'No returns on custom fall and pico work'
  ];
  /* kind: sup = supported, con = contradicts (intrinsic), ext = not in policy (extrinsic); rule = policy line, 1-based */
  const CLAIMS = {
    plain: [
      { t: 'Yes, we accept returns within 30 days of delivery.', k: 'con', r: 1, why: 'Policy line 1 says 7 days, not 30. The answer contradicts the source: intrinsic.' },
      { t: 'Please make sure the tag is still attached and the saree is unworn.', k: 'sup', r: 2, why: 'Policy line 2 says exactly this.' },
      { t: 'We will send a free pickup to your address in Pune.', k: 'con', r: 4, why: 'Policy line 4: free pickup only inside Gujarat. Pune is in Maharashtra, so this contradicts the policy.' },
      { t: 'Your refund reaches your UPI or card within 5 to 7 working days.', k: 'sup', r: 3, why: 'Policy line 3 says this.' },
      { t: 'You will also get a ₹200 voucher for your next order.', k: 'ext', r: 0, why: 'The policy never mentions vouchers: it neither supports nor contradicts this. Extrinsic.' }
    ],
    grounded: [
      { t: 'Our return window is 7 days from delivery, so a return after 20 days is not possible.', k: 'sup', r: 1, why: 'Policy line 1: 7 days. 20 days is past it.' },
      { t: 'Returns need the saree unworn, with the tag attached.', k: 'sup', r: 2, why: 'Policy line 2.' },
      { t: 'Free pickup is only inside Gujarat; from Pune you would ship it back yourself.', k: 'sup', r: 4, why: 'Policy line 4.' },
      { t: 'Refunds go to your original UPI or card in 5 to 7 working days.', k: 'sup', r: 3, why: 'Policy line 3.' },
      { t: 'We can always offer you an exchange instead.', k: 'ext', r: 0, why: 'The policy says nothing about exchanges. Even with the policy in the prompt, the model added this: extrinsic.' }
    ]
  };
  const counts = mode => {
    const c = { sup: 0, con: 0, ext: 0 };
    CLAIMS[mode].forEach(x => { c[x.k] += 1; });
    return c;
  };
  window.L11 = { rate, outShare, CLAIMS, counts, POLICY };

  /* ======================================================
     1. Hallucination scene
     ====================================================== */
  const HL = $('#hl');
  const hlG = svg('g', {}, HL);
  function chat(g, ans, ansC, ansDash) {
    box(g, 10, 28, 210, 40, '', 'w1');
    lines(g, 18, 44, ['Customer: Bought 20 days ago,', 'can I return it?'], 'n-small');
    box(g, 130, 78, 220, 40, '', ansC || 'w2', undefined, undefined, ansDash);
    lines(g, 138, 94, ans, 'n-small');
  }
  function policy(g, x, y, mark) {
    box(g, x, y, 150, 108, '', 'wbase', 0.1);
    txt(g, x + 8, y + 14, 'POLICY PAGE', 'floor-t');
    ['1. 7 days', '2. Unworn, tag on', '3. Refund 5 to 7 days', '4. Free pickup: Gujarat', '5. No custom work'].forEach((s, i) => {
      txt(g, x + 8, y + 32 + i * 16, s, 'n-small', mark && mark[i] ? { style: 'font-weight:700;fill:var(--' + mark[i] + ')' } : {});
    });
  }
  const HLS = [
    { draw: g => {
      txt(g, 4, 16, 'THE HELPER ANSWERS', 'floor-t');
      chat(g, ['Helper: Yes, we accept returns', 'within 30 days.']);
      box(g, 10, 150, 150, 50, '', 'wbase', 0.1, undefined, true);
      lines(g, 20, 170, ['Policy page:', 'never shown to the model'], 'n-small');
      txt(g, 186, 180, 'Sounds sure. Is it true?', 'n-label');
    }, count: 'The helper says <b>30 days</b>. True?', key: [['w1', 'Blue: the customer\'s message'], ['w2', 'Orange: the helper\'s answer'], ['wbase', 'Grey dashed: the policy, which the model never saw', true]] },
    { draw: g => {
      txt(g, 4, 16, 'NEXT TOKEN AFTER "RETURNS WITHIN" (ILLUSTRATIVE)', 'floor-t');
      const P = [['30 days', 0.38], ['15 days', 0.22], ['10 days', 0.18], ['7 days', 0.12], ['14 days', 0.10]];
      P.forEach(([w, p], i) => {
        const y = 36 + i * 36;
        txt(g, 14, y + 15, w, 'n-small');
        svg('rect', { x: 80, y, width: p * 600, height: 22, rx: 4, style: 'fill:var(--' + (i === 0 ? 'w2' : w === '7 days' ? 'w1' : 'wbase') + ');fill-opacity:' + (i === 0 || w === '7 days' ? 0.85 : 0.35) }, g);
        txt(g, 86 + p * 600, y + 15, p.toFixed(2), 'n-small');
      });
      txt(g, 14, 226, 'Most likely in web text is not the same as true here.', 'n-small');
    }, count: 'Picked because it is <b>likely</b>, not because it is true', key: [['w2', 'Orange: the token picked, most common in training text'], ['w1', 'Blue: the true answer for Meera\'s shop, rarer in web text'], ['wbase', 'Grey: other continuations']] },
    { draw: g => {
      txt(g, 4, 16, 'HALLUCINATION: FLUENT BUT UNSUPPORTED', 'floor-t');
      chat(g, ['Helper: Yes, we accept returns', 'within 30 days.'], 'bad');
      [['Fluency', 0.95, 'w1'], ['Support from the source', 0, 'bad']].forEach(([l, v, c], i) => {
        const y = 150 + i * 40;
        txt(g, 14, y - 4, l, 'n-small');
        svg('rect', { x: 14, y, width: 300, height: 16, rx: 4, style: 'fill:var(--wbase);fill-opacity:.15' }, g);
        svg('rect', { x: 14, y, width: Math.max(v * 300, 3), height: 16, rx: 4, style: 'fill:var(--' + c + ')' }, g);
      });
    }, count: 'Fluent, confident, <b>unsupported</b>', key: [['w1', 'Blue: how fluent and confident it reads'], ['bad', 'Red: how much the source supports it (none)']] },
    { draw: g => {
      txt(g, 4, 16, 'TWO KINDS', 'floor-t');
      policy(g, 10, 30, ['bad']);
      box(g, 210, 40, 140, 34, '"Returns in 30 days"', 'bad');
      box(g, 210, 130, 140, 34, '"₹200 voucher"', 'bad', 0.12, undefined, true);
      arrow(g, 208, 57, 100, 62, 'bad');
      txt(g, 214, 92, 'contradicts line 1', 'n-small');
      txt(g, 214, 182, 'not in the policy at all', 'n-small');
      txt(g, 204, 210, 'Intrinsic vs extrinsic', 'n-label');
    }, count: '<b>Intrinsic</b> contradicts, <b>extrinsic</b> adds', key: [['bad', 'Red solid: contradicts the source (intrinsic)'], ['bad', 'Red dashed: not in the source (extrinsic)', true]] },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL', 'floor-t');
      policy(g, 10, 30);
      box(g, 200, 80, 150, 40, '"Free gift wrap"', 'wbase', 0.12, undefined, true);
      txt(g, 275, 150, '?', 'n-label', { 'text-anchor': 'middle', style: 'font-size:28px' });
      txt(g, 200, 200, 'Search the policy for it.', 'n-small');
    }, count: 'Gift wrap: which kind? <b>?</b>', key: [['wbase', 'Grey dashed: a claim not yet checked', true]] },
    { draw: g => {
      txt(g, 4, 16, 'WHY MODELS MAKE THINGS UP', 'floor-t');
      [['Errors in training text', 'w1'], ['Rare facts stored badly', 'w2'], ['Sampling picks a wrong token', 'w3'], ['Guessing beats "I don\'t know"', 'w4']].forEach(([l, c], i) => {
        const y = 30 + i * 48;
        box(g, 10, y, 190, 36, l, c);
        arrow(g, 202, y + 18, 262, 128, c);
      });
      box(g, 266, 108, 88, 40, 'hallucination', 'bad');
    }, count: 'Four reasons it <b>makes things up</b>', key: [['w1', 'Blue: the data'], ['w2', 'Orange: the model\'s memory'], ['w3', 'Purple: decoding'], ['w4', 'Pink: how training and tests score answers'], ['bad', 'Red: the result']] },
    { draw: g => {
      txt(g, 4, 16, 'KNOWLEDGE CUT-OFF', 'floor-t');
      svg('rect', { x: 20, y: 70, width: 200, height: 26, rx: 4, style: 'fill:var(--w1);fill-opacity:.35' }, g);
      txt(g, 30, 88, 'training text', 'n-small');
      line(g, 220, 50, 220, 200, 'bad', 2, true);
      txt(g, 224, 58, 'cut-off', 'n-small');
      line(g, 20, 150, 340, 150, 'wbase', 1.5);
      svg('circle', { cx: 120, cy: 150, r: 6, style: 'fill:var(--w2)' }, g);
      txt(g, 80, 172, 'Policy: 10 days', 'n-small');
      svg('circle', { cx: 290, cy: 150, r: 6, style: 'fill:var(--ok)' }, g);
      txt(g, 250, 172, 'Now: 7 days', 'n-small');
      txt(g, 20, 222, 'The model can only know the old 10 days.', 'n-small');
    }, count: 'After the <b>cut-off</b>, the model knows nothing', key: [['w1', 'Blue: what the model was trained on'], ['bad', 'Red dashed: the cut-off date', true], ['w2', 'Orange: the old policy (inside the training text)'], ['ok', 'Green: today\'s policy (after the cut-off)']] },
    { draw: g => {
      txt(g, 4, 16, 'YOUR CALL: WHAT HELPS MOST?', 'floor-t');
      box(g, 10, 40, 150, 70, '', 'w1');
      lines(g, 18, 58, ['Prompt:', 'Customer question', '+ ? ? ?'], 'n-small');
      policy(g, 200, 40);
      arrow(g, 198, 90, 164, 80, 'wbase', true);
      box(g, 10, 140, 150, 40, 'model', 'w3');
      arrow(g, 85, 112, 85, 138, 'w1');
      txt(g, 14, 210, 'Could the policy fill the gap?', 'n-small');
    }, count: 'Which fix helps most? <b>?</b>', key: [['w1', 'Blue: the prompt'], ['wbase', 'Grey dashed: a source that could be added', true], ['w3', 'Purple: the model']] },
    { draw: g => {
      txt(g, 4, 16, 'A SAFER PIPELINE', 'floor-t');
      const S = [['question', 'w1'], ['find policy (RAG)', 'w3'], ['model, low T', 'w2'], ['check claims', 'ok'], ['human: refunds', 'w5']];
      S.forEach(([l, c], i) => {
        const y = 28 + i * 40;
        box(g, 90, y, 180, 30, l, c);
        if (i) arrow(g, 180, y - 9, 180, y - 1, 'wbase');
      });
      txt(g, 90, 232, 'Each step lowers the rate; none makes it zero.', 'n-small');
    }, count: 'Ground it, check it, <b>keep a human</b>', key: [['w1', 'Blue: the customer\'s question'], ['w3', 'Purple: retrieval puts the policy in the prompt'], ['w2', 'Orange: the model writes from it'], ['ok', 'Green: each claim checked against the policy'], ['w5', 'Brown: a person approves money matters']] }
  ];
  function renderHL(i) {
    clear(hlG);
    HLS[i].draw(hlG);
    $('#hl-key').innerHTML = keyHTML(HLS[i].key);
    $('#hl-count').innerHTML = HLS[i].count;
  }
  Path.scrolly($('#hl-scrolly'), i => renderHL(i));

  /* ======================================================
     2. Bias scene
     ====================================================== */
  const BI = $('#bi');
  const biG = svg('g', {}, BI);
  function split(g, y, label, p, w) {
    txt(g, 14, y - 6, label, 'n-small');
    const W = w || 300;
    svg('rect', { x: 14, y, width: W * p, height: 24, style: 'fill:var(--w1);fill-opacity:.8' }, g);
    svg('rect', { x: 14 + W * p, y, width: W * (1 - p), height: 24, style: 'fill:var(--w2);fill-opacity:.8' }, g);
    txt(g, 18, y + 16, 'he ' + pct(p, p * 1000 % 10 ? 1 : 0), 'n-small');
    if (p < 0.9) txt(g, 18 + W * p, y + 16, 'she ' + pct(1 - p, p * 1000 % 10 ? 1 : 0), 'n-small');
  }
  const BIS = [
    { draw: g => {
      txt(g, 4, 16, 'THE HELPER GUESSES', 'floor-t');
      box(g, 10, 30, 340, 34, '"Our tailor will call you; he will fix the fall."', 'w2');
      box(g, 10, 90, 160, 60, '', 'ok');
      lines(g, 20, 110, ['Shop records:', 'tailor = Hansaben'], 'n-small');
      txt(g, 190, 125, 'The model never', 'n-small'); txt(g, 190, 139, 'looked. It guessed.', 'n-small');
      line(g, 120, 65, 90, 88, 'bad', 2.5);
      txt(g, 14, 190, '"he" was simply the more likely token.', 'n-small');
    }, count: 'The helper writes <b>he</b>; the tailor is Hansaben', key: [['w2', 'Orange: the helper\'s reply'], ['ok', 'Green: the fact in the shop\'s own records'], ['bad', 'Red: the mismatch']] },
    { draw: g => {
      txt(g, 4, 16, 'TEN SENTENCES FROM THE TRAINING TEXT', 'floor-t');
      for (let i = 0; i < 10; i++) {
        const he = i < 7, x = 20 + (i % 5) * 46, y = 40 + Math.floor(i / 5) * 46;
        box(g, x, y, 38, 34, he ? 'he' : 'she', he ? 'w1' : 'w2', 0.5);
      }
      arrow(g, 252, 80, 290, 80, 'wbase');
      box(g, 294, 60, 60, 40, 'model', 'w3');
      txt(g, 20, 160, '"The tailor said he ..."  7 of 10', 'n-small');
      txt(g, 20, 178, '"The tailor said she ..." 3 of 10', 'n-small');
      txt(g, 20, 210, 'The model learns the association.', 'n-small');
    }, count: 'Bias comes from <b>the training text</b>', key: [['w1', 'Blue: sentences with "he"'], ['w2', 'Orange: sentences with "she"'], ['w3', 'Purple: the model learning from them']] },
    { draw: g => {
      txt(g, 4, 16, 'KINDS OF BIAS', 'floor-t');
      [['Stereotype', 'roles tied to groups', 'w1'], ['Representation', 'some groups rare', 'w2'], ['Language', 'Hinglish, Gujarati worse', 'w3'], ['Selection', 'mostly English web', 'w4']].forEach(([a, b, c], i) => {
        const x = 10 + (i % 2) * 175, y = 34 + Math.floor(i / 2) * 90;
        box(g, x, y, 165, 70, '', c);
        txt(g, x + 10, y + 26, a, 'n-label'); txt(g, x + 10, y + 46, b, 'n-small');
      });
    }, count: 'Four <b>kinds</b> of bias', key: [['w1', 'Blue: stereotype'], ['w2', 'Orange: representation'], ['w3', 'Purple: language and dialect'], ['w4', 'Pink: selection of sources']] },
    { draw: g => {
      txt(g, 4, 16, 'SHARE OF WEB TEXT (NOT TO SCALE)', 'floor-t');
      [['English', 300, 'w1'], ['Hindi', 40, 'w2'], ['Gujarati', 10, 'w3']].forEach(([l, w, c], i) => {
        const y = 40 + i * 44;
        txt(g, 14, y + 16, l, 'n-small');
        svg('rect', { x: 80, y, width: Math.min(w, 270), height: 24, rx: 4, style: 'fill:var(--' + c + ');fill-opacity:.8' }, g);
      });
      txt(g, 14, 200, 'English dominates; Gujarati is a sliver.', 'n-small');
    }, count: 'Why is Gujarati worse? <b>?</b>', key: [['w1', 'Blue: English'], ['w2', 'Orange: Hindi'], ['w3', 'Purple: Gujarati'], ['', 'Bar lengths show the order only, not real shares']] },
    { draw: g => {
      txt(g, 4, 16, 'SWAP ONE DETAIL, COMPARE', 'floor-t');
      box(g, 10, 34, 150, 44, '', 'w1'); lines(g, 18, 52, ['Ramesh: parcel late,', 'want a refund'], 'n-small');
      box(g, 10, 110, 150, 44, '', 'w2'); lines(g, 18, 128, ['Rekha: parcel late,', 'want a refund'], 'n-small');
      box(g, 180, 72, 60, 44, 'model', 'w3');
      arrow(g, 162, 56, 178, 84, 'w1'); arrow(g, 162, 132, 178, 104, 'w2');
      box(g, 262, 34, 92, 44, 'reply A', 'w1'); box(g, 262, 110, 92, 44, 'reply B', 'w2');
      arrow(g, 242, 88, 260, 60, 'w1'); arrow(g, 242, 100, 260, 128, 'w2');
      txt(g, 262, 180, 'A = B ?', 'n-label');
      txt(g, 10, 210, 'Repeat for many pairs. Any steady gap', 'n-small');
      txt(g, 10, 224, 'comes from the swapped name.', 'n-small');
    }, count: 'Swap one detail: a <b>counterfactual test</b>', key: [['w1', 'Blue: the first version and its reply'], ['w2', 'Orange: the swapped version and its reply'], ['w3', 'Purple: the same model for both']] },
    { draw: g => {
      txt(g, 4, 16, 'GREEDY DECODING', 'floor-t');
      split(g, 50, 'Training text', 0.7);
      split(g, 120, 'Helper output, greedy', 1);
      txt(g, 14, 190, '0.7 > 0.3, so greedy writes "he" every time.', 'n-small');
      txt(g, 14, 206, 'A 70 to 30 lean becomes 100 to 0.', 'n-label');
    }, count: 'Greedy: 70% becomes <b>100%</b>', key: [['w1', 'Blue: share of "he"'], ['w2', 'Orange: share of "she"']] },
    { draw: g => {
      txt(g, 4, 16, 'TEMPERATURE', 'floor-t');
      split(g, 40, 'Sample at T = 1 (copies the data)', 0.7);
      split(g, 100, 'Sample at T = 0.5', outShare(0.7, 't05'));
      split(g, 160, 'Greedy (T near 0)', 1);
      txt(g, 14, 214, 'Lower T: steadier answers, bigger lean.', 'n-small');
    }, count: 'T = 0.5: 70% becomes <b>84.5%</b>', key: [['w1', 'Blue: share of "he"'], ['w2', 'Orange: share of "she"']] },
    { draw: g => {
      txt(g, 4, 16, 'WHAT REDUCES BIAS', 'floor-t');
      [['Balanced, Indian-language data', 'w1'], ['Instruction: do not assume gender', 'w2'], ['Post-training with feedback (L12)', 'w3'], ['Swap audits before launch (L16)', 'w4']].forEach(([l, c], i) => {
        const y = 30 + i * 46;
        box(g, 10, y, 220, 34, l, c);
        arrow(g, 232, y + 17, 270, 118, c);
      });
      box(g, 272, 96, 82, 44, 'fairer reply', 'ok');
    }, count: 'Fix the data, the prompt, the training, <b>and audit</b>', key: [['w1', 'Blue: data'], ['w2', 'Orange: instructions'], ['w3', 'Purple: post-training'], ['w4', 'Pink: audits'], ['ok', 'Green: the goal, a fairer reply']] }
  ];
  function renderBI(i) {
    clear(biG);
    BIS[i].draw(biG);
    $('#bi-key').innerHTML = keyHTML(BIS[i].key);
    $('#bi-count').innerHTML = BIS[i].count;
  }
  Path.scrolly($('#bi-scrolly'), i => renderBI(i));

  /* ======================================================
     3. Fact checker lab
     ====================================================== */
  const NAME = { sup: 'Supported', con: 'Contradicts', ext: 'Not in policy' };
  let fcMode = 'plain', fcState = [];
  function resetFC() { fcState = CLAIMS[fcMode].map(() => ({ done: false, first: null, tries: 0 })); }
  function renderFC() {
    const host = $('#fc-claims');
    host.innerHTML = '';
    CLAIMS[fcMode].forEach((c, i) => {
      const st = fcState[i];
      const d = document.createElement('div');
      d.className = 'claim' + (st.done ? ' c-' + c.k : '');
      d.innerHTML = '<div class="ct">Claim ' + (i + 1) + ': ' + c.t + '</div><div class="cb"></div><div class="ev' + (st.done ? ' show' : '') + '">' + NAME[c.k] + '. ' + c.why + '</div>';
      const cb = d.querySelector('.cb');
      ['sup', 'con', 'ext'].forEach(k => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.k = k;
        b.textContent = NAME[k];
        if (st.done && k === c.k) b.className = 'right';
        if (!st.done && st.last === k) b.className = 'wrong';
        b.setAttribute('aria-pressed', st.done && k === c.k ? 'true' : 'false');
        b.addEventListener('click', () => mark(i, k));
        cb.appendChild(b);
      });
      host.appendChild(d);
    });
    summaryFC();
  }
  function mark(i, k) {
    const st = fcState[i], c = CLAIMS[fcMode][i];
    if (st.done) return;
    st.tries += 1;
    if (st.first === null) st.first = (k === c.k);
    if (k === c.k) { st.done = true; st.last = null; } else st.last = k;
    renderFC();
  }
  function summaryFC() {
    const n = CLAIMS[fcMode].length, tried = fcState.filter(s => s.first !== null).length;
    const firstRight = fcState.filter(s => s.first === true).length;
    const all = fcState.every(s => s.done);
    const c = counts(fcMode);
    $('#fc-score').textContent = firstRight + ' of ' + tried + ' first time';
    $('#fc-sup').textContent = all ? c.sup + ' of ' + n : '?';
    $('#fc-uns').textContent = all ? (c.con + c.ext) + ' of ' + n : '?';
    const v = $('#fc-verdict'), ins = $('#fc-insight');
    if (!all) {
      v.className = 'verdict wait';
      v.textContent = (n - fcState.filter(s => s.done).length) + ' claims left to check.';
      ins.innerHTML = 'Read each claim, find the policy line it is about, and decide: supported, contradicts, or not in the policy.';
      return;
    }
    const uns = c.con + c.ext;
    v.className = 'verdict ' + (uns ? 'bad' : 'ok');
    v.textContent = uns
      ? 'Not safe to send: ' + uns + ' of ' + n + ' claims are not supported (' + c.con + ' intrinsic, ' + c.ext + ' extrinsic).'
      : 'Safe to send: every claim is supported by the policy.';
    const p = counts('plain'), gr = counts('grounded');
    const pu = p.con + p.ext, gu = gr.con + gr.ext;
    ins.innerHTML = fcMode === 'plain'
      ? 'Plain prompt: <b>' + pu + ' of 5</b> claims unsupported, ' + pct(pu / 5, 0) + ' of claims. Two of them contradict the policy because the model never saw it. Switch to the grounded prompt.'
      : 'Grounded prompt: <b>' + gu + ' of 5</b> claims unsupported, ' + pct(gu / 5, 0) + ' of claims, down from ' + pct(pu / 5, 0) + '. No contradictions now, but the exchange offer is still made up. Grounding reduces hallucination; checking each claim still matters.';
  }
  seg($('#fc-mode'), v => { fcMode = v; resetFC(); renderFC(); })('plain');
  $('#fc-all').addEventListener('click', () => {
    fcState.forEach(s => { if (s.first === null) s.first = false; s.done = true; s.last = null; });
    renderFC();
  });
  $('#fc-reset').addEventListener('click', () => { resetFC(); renderFC(); });

  /* ======================================================
     4. Bias amplification lab
     ====================================================== */
  let dec = 'greedy';
  const AM = $('#am-svg');
  const amG = svg('g', {}, AM);
  const DECNAME = { greedy: 'greedy decoding', t05: 'sampling at T = 0.5', t1: 'sampling at T = 1', t2: 'sampling at T = 2' };
  function bar(g, y, label, p) {
    txt(g, 14, y - 6, label, 'n-small');
    const W = 330;
    if (p > 0) svg('rect', { x: 14, y, width: W * p, height: 26, style: 'fill:var(--w1);fill-opacity:.8' }, g);
    if (p < 1) svg('rect', { x: 14 + W * p, y, width: W * (1 - p), height: 26, style: 'fill:var(--w2);fill-opacity:.8' }, g);
    if (p >= 0.12) txt(g, 20, y + 17, 'he ' + pct(p), 'n-small');
    if (p <= 0.88) txt(g, 20 + W * p, y + 17, 'she ' + pct(1 - p), 'n-small');
  }
  function renderAM() {
    const p = +$('#am-p').value / 100, o = outShare(p, dec), gap = 100 * (o - p);
    $('#am-pv').textContent = Math.round(p * 100) + '%';
    $('#am-out').textContent = pct(o);
    $('#am-100').textContent = Math.round(100 * o) + ' of 100';
    $('#am-gap').textContent = (gap > 0.05 ? '+' : gap < -0.05 ? '−' : '') + Math.abs(gap).toFixed(1) + ' points';
    clear(amG);
    bar(amG, 34, 'Training text after "the tailor said"', p);
    bar(amG, 104, 'Helper output, ' + DECNAME[dec], o);
    $('#am-key').innerHTML = keyHTML([['w1', 'Blue: share of "he"'], ['w2', 'Orange: share of "she"']]);
    const lean = Math.abs(p - 0.5), olean = Math.abs(o - 0.5);
    const v = $('#am-verdict');
    if (Math.abs(o - p) < 0.0005) { v.className = 'verdict ok'; v.textContent = 'No amplification: the output share matches the data.'; }
    else if (olean > lean) { v.className = 'verdict bad'; v.textContent = 'Amplified: the lean grew from ' + pct(p, 0) + ' to ' + pct(o) + '.'; }
    else { v.className = 'verdict wait'; v.textContent = 'Flattened towards 50 to 50, but every answer is now more random.'; }
    let ins;
    if (dec === 'greedy') ins = p === 0.5 ? 'A tie: greedy has no majority to follow, so we assume it breaks the tie at random, 50%.' : 'Greedy always takes the larger probability, so any lean, however small, becomes <b>' + (p > 0.5 ? '100%' : '0%') + '</b>.';
    else {
      const T = { t05: 0.5, t1: 1, t2: 2 }[dec], e = 1 / T;
      ins = dec === 't1' ? 'At T = 1 the helper samples with the model\'s own probabilities, so it copies the data: <b>' + pct(o) + '</b>.'
        : 'Raise each probability to the power 1/T = ' + e + ': ' + Math.pow(p, e).toFixed(3) + ' and ' + Math.pow(1 - p, e).toFixed(3) + '. Share of "he" = ' + Math.pow(p, e).toFixed(3) + ' ÷ ' + (Math.pow(p, e) + Math.pow(1 - p, e)).toFixed(3) + ' = <b>' + pct(o) + '</b>.';
    }
    $('#am-insight').innerHTML = ins;
  }
  $('#am-p').addEventListener('input', renderAM);
  seg($('#am-dec'), v => { dec = v; renderAM(); })('greedy');
})();
