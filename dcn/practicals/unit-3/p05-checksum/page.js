/* Practical 3.5 · Checksum: one's complement sum with wrap-around, as in
   IP, TCP and UDP (16-bit words) and the 8-bit version used for practice.
   The logic at the top is pure and is also loaded by Node in
   tools/verify/dcn-p3-01-05.py to cross-check it against the C program. */
(function (root) {
  'use strict';

  /* ---------- logic ---------- */
  const mask = bits => (1 << bits) - 1;
  /* one's complement addition, one word at a time; a carry out of the top is added back */
  function onesSum(words, bits) {
    const m = mask(bits);
    let sum = 0;
    const steps = [];
    words.forEach((w, i) => {
      const raw = sum + w;
      const carry = raw > m;
      const next = carry ? (raw & m) + 1 : raw;
      steps.push({ i: i, w: w, before: sum, raw: raw, carry: carry, sum: next });
      sum = next;
    });
    return { sum: sum, steps: steps };
  }
  function checksum(words, bits) {
    const r = onesSum(words, bits);
    return { sum: r.sum, cks: ~r.sum & mask(bits), steps: r.steps };
  }
  /* receiver: words include the checksum; all 1s means no error detected */
  function receive(words, bits) {
    const r = onesSum(words, bits);
    return { sum: r.sum, comp: ~r.sum & mask(bits), ok: r.sum === mask(bits), steps: r.steps };
  }
  /* text: two characters per 16-bit word, first character in the high byte; odd byte padded with 0 */
  function textWords(t) {
    const w = [];
    for (let i = 0; i < t.length; i += 2) w.push(((t.charCodeAt(i) & 255) << 8) | (i + 1 < t.length ? t.charCodeAt(i + 1) & 255 : 0));
    return w;
  }
  const fmt = (v, bits, wide) => bits === 16 ? v.toString(16).padStart(wide ? 5 : 4, '0') : v.toString(2).padStart(wide ? 9 : 8, '0');
  const bin = (v, n) => v.toString(2).padStart(n, '0');
  function parseWords(s, bits) {
    const parts = s.trim().split(/[\s,]+/).filter(Boolean);
    const re = bits === 16 ? /^[0-9a-fA-F]{1,4}$/ : /^[01]{8}$/;
    if (!parts.length || !parts.every(p => re.test(p))) return null;
    return parts.map(p => parseInt(p, bits === 16 ? 16 : 2));
  }

  const L = { onesSum, checksum, receive, textWords, fmt, parseWords };
  if (typeof module !== 'undefined' && module.exports) { module.exports = L; return; }
  root.Checksum = L;

  /* ---------- page ---------- */
  const { $, $$, svg, Stepper, seg } = root.Cls;

  /* copy buttons for code and the record template */
  $$('button[data-copy]').forEach(b => {
    const label = b.textContent;
    b.addEventListener('click', () => {
      const t = document.getElementById(b.dataset.copy).textContent;
      const done = ok => { b.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { b.textContent = label; }, 1800); };
      const fallback = () => {
        try {
          const ta = document.createElement('textarea');
          ta.value = t; document.body.appendChild(ta); ta.select();
          const ok = document.execCommand && document.execCommand('copy');
          ta.remove(); done(!!ok);
        } catch (e) { done(false); }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => done(true), fallback);
      else fallback();
    });
  });

  /* ---------- scroll scene: the 8-bit textbook example ---------- */
  const SV = $('#ck-svg'), keyEl = $('#ck-key');
  const W = [0b10110011, 0b10101011, 0b01011010];
  const CK = checksum(W, 8).cks;                     /* 01000110 */
  function row(y, label, bits, k, opt) {
    opt = opt || {};
    svg('text', { class: 'n-small cl-note ' + (opt.lk || ''), x: 8, y: y + 17 }, SV).textContent = label;
    const X = 110, C = 26;
    const off = 9 - bits.length;                     /* right-align 8-bit words under a 9-bit raw sum */
    bits.split('').forEach((b, j) => {
      const g = svg('g', { class: 'cl ' + ((opt.carry && j === 0) ? 'es' : (opt.flip === j ? 'bad' : k)) }, SV);
      svg('rect', { x: X + (off + j) * C, y: y, width: 24, height: 24, rx: 4 }, g);
      svg('text', { x: X + (off + j) * C + 12, y: y + 17, 'text-anchor': 'middle' }, g).textContent = b;
    });
  }
  const line = y => svg('line', { x1: 110, y1: y, x2: 110 + 9 * 26, y2: y, class: 'arr', stroke: 'var(--wbase)', 'stroke-width': 1.5 }, SV);
  const note = (y, t, k) => { svg('text', { class: 'n-small cl-note ' + (k || ''), x: 8, y: y }, SV).textContent = t; };
  const KD = [['wbase', 'Grey: data word'], ['w2', 'Orange: carry out of the top bit'], ['w3', 'Purple: checksum']];
  const S = [
    { draw() { row(14, 'Word 1', bin(W[0], 8), 'd'); row(44, 'Word 2', bin(W[1], 8), 'd'); row(74, 'Word 3', bin(W[2], 8), 'd'); note(126, 'Three 8-bit data words to send'); }, key: KD.slice(0, 1), count: 'Data: <b>3</b> words of 8 bits' },
    { draw() { row(14, 'Word 1', bin(W[0], 8), 'd'); row(44, '+ Word 2', bin(W[1], 8), 'd'); line(76); row(84, '= 9 bits', '101011110', 'cur', { carry: true }); note(136, 'The sum needs 9 bits: a carry comes out'); }, key: KD.slice(0, 2), count: 'Raw sum: <b>101011110</b>' },
    { draw() { row(14, 'Lower 8', '01011110', 'd'); row(44, '+ carry', '00000001', 'es'); line(76); row(84, '= sum', '01011111', 'cur'); note(136, 'Wrap around: add the carry back at the right'); }, key: KD.slice(0, 2), count: 'After wrap-around: <b>01011111</b>' },
    { draw() { row(14, 'Sum so far', '01011111', 'd'); row(44, '+ Word 3', bin(W[2], 8), 'd'); line(76); row(84, '= sum', '10111001', 'cur'); note(136, 'No carry this time'); }, key: KD.slice(0, 1), count: 'Sum of all data: <b>10111001</b>' },
    { draw() { row(14, 'Sum', '10111001', 'd'); row(54, 'Checksum', bin(CK, 8), 'pb'); note(106, 'Complement: flip every bit of the sum'); }, key: KD.slice(0, 1).concat([KD[2]]), count: 'Checksum: <b style="color:var(--w3)">01000110</b>' },
    { draw() { row(14, 'Word 1', bin(W[0], 8), 'd'); row(44, 'Word 2', bin(W[1], 8), 'd'); row(74, 'Word 3', bin(W[2], 8), 'd'); row(104, 'Checksum', bin(CK, 8), 'pb'); note(156, 'All four words go on the wire'); }, key: [KD[0], KD[2]], count: 'Sent: <b>4</b> words, <b>32</b> bits' },
    { draw() { row(14, 'Data sum', '10111001', 'd'); row(44, '+ Checksum', bin(CK, 8), 'pb'); line(76); row(84, '= sum', '11111111', 'good'); note(136, 'Receiver sum is all 1s: complement 00000000', 'good'); note(154, 'No error detected, data accepted', 'good'); }, key: [KD[0], KD[2], ['ok', 'Green: all 1s, accepted']], count: 'Receiver: <b style="color:var(--ok)">11111111</b>' },
    { draw() { row(14, 'Word 1', '10110111', 'd', { flip: 5 }); row(44, 'Word 2', bin(W[1], 8), 'd'); row(74, 'Word 3', bin(W[2], 8), 'd'); row(104, 'Checksum', bin(CK, 8), 'pb'); note(156, 'Noise flips one bit of word 1 (worth 4)', 'bad'); }, key: [KD[0], KD[2], ['bad', 'Red: flipped by noise']], count: 'One bit flips. What sum? <b>?</b>' },
    { draw() { row(14, 'All 4 words', '00000100', 'bad'); note(66, 'Receiver sum is 00000100, not all 1s', 'bad'); note(84, 'Error detected, data discarded', 'bad'); }, key: [['bad', 'Red: error detected']], count: 'Receiver: <b style="color:var(--bad)">00000100</b>' },
    { draw() { row(14, 'Word 1', bin(W[1], 8), 'bad'); row(44, 'Word 2', bin(W[0], 8), 'bad'); row(74, 'Word 3', bin(W[2], 8), 'd'); row(104, 'Checksum', bin(CK, 8), 'pb'); note(156, 'Words 1 and 2 arrive swapped: sum still 11111111', 'bad'); note(174, 'Order does not change a sum, so this is missed', 'bad'); }, key: [KD[0], KD[2], ['bad', 'Red: an error that is missed']], count: 'Swapped words: <b style="color:var(--bad)">missed</b>' }
  ];
  function drawScene(st) {
    while (SV.firstChild) SV.removeChild(SV.firstChild);
    st.draw();
    keyEl.innerHTML = st.key.map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
    $('#ck-count').innerHTML = st.count;
  }
  drawScene(S[0]);
  root.Path.scrolly($('#ck-scrolly'), i => drawScene(S[i]));

  /* ---------- simulator ---------- */
  const PRESETS = [
    ['8', '10110011 10101011 01011010'],
    ['8', '11001100 10101010 11110000'],
    ['8', '11111111 00000001'],
    ['16', '4500 0073 0000 4000 4011 0000 c0a8 0001 c0a8 00c7'],
    ['16', 'ffff 0001'],
    ['text', 'Silk saree']
  ];
  const inp = $('#sim-data'), err = $('#sim-err');
  let mode = '8', flips = new Set(), swapped = false, st = null, wireAt = 0;
  const HINT = { '8': 'Words of 8 binary digits, separated by spaces (up to 6)', '16': 'Words of 1 to 4 hex digits, separated by spaces (up to 10)', text: 'Any text, up to 20 characters (2 characters make one 16-bit word)' };
  function readWords() {
    const v = inp.value;
    if (mode === 'text') {
      if (!v.length) return 'Type some text.';
      if (v.length > 20) return 'Keep it to 20 characters.';
      if (/[^\x20-\x7e]/.test(v)) return 'Use plain keyboard characters (ASCII).';
      return textWords(v);
    }
    const bits = +mode;
    const w = parseWords(v, bits);
    if (!w) return bits === 8 ? 'Each word must be exactly 8 binary digits, separated by spaces.' : 'Each word must be 1 to 4 hex digits (0 to 9, a to f), separated by spaces.';
    if (w.length > (bits === 8 ? 6 : 10)) return bits === 8 ? 'Keep it to 6 words.' : 'Keep it to 10 words.';
    return w;
  }
  const cell = (b, k, wi, bi) => wi === undefined ? '<span class="bit ' + k + '">' + b + '</span>'
    : '<button type="button" class="bit ' + k + '" data-w="' + wi + '" data-b="' + bi + '" aria-label="Flip bit ' + (bi + 1) + ' of word ' + (wi + 1) + '">' + b + '</button>';
  function build(resume) {
    const words = readWords();
    const msg = typeof words === 'string' ? words : '';
    err.style.display = msg ? 'block' : 'none';
    err.textContent = msg;
    if (msg) return;
    const bits = mode === '8' ? 8 : 16;
    const tx = checksum(words, bits);
    const sent = words.concat([tx.cks]);
    /* the wire: swap words 1 and 2 if asked, then flip bits (bit 0 is the leftmost) */
    let got = sent.slice();
    if (swapped && words.length >= 2) { const t = got[0]; got[0] = got[1]; got[1] = t; }
    flips.forEach(key => { const [wi, bi] = key.split(':').map(Number); got[wi] ^= 1 << (bits - 1 - bi); });
    const rx = receive(got, bits);
    const changed = got.some((v, i) => v !== sent[i]);
    const f = (v, wide) => fmt(v, bits, wide);
    const lbl = (i, v) => (i === sent.length - 1 ? 'Checksum' : 'Word ' + (i + 1)) + (bits === 16 ? ' · ' + f(v) : '') +
      (mode === 'text' && i < words.length ? ' · "' + inp.value.substr(2 * i, 2) + '"' : '');
    const steps = [];
    steps.push({ caption: 'The sender has <b>' + words.length + '</b> data word' + (words.length > 1 ? 's' : '') + ' of ' + bits + ' bits. It adds them with one\'s complement addition, starting from 0.', ph: 'tx', at: -1, sum: 0 });
    tx.steps.forEach(s => {
      steps.push({ caption: f(s.before) + ' + ' + f(s.w) + ' = <b>' + f(s.raw, s.carry) + '</b>' + (s.carry ? '. That is ' + (bits + 1) + ' bits: a <b>carry</b> came out of the top.' : '. No carry.'), ph: 'tx', at: s.i, sum: s.carry ? s.raw : s.sum, carry: s.carry });
      if (s.carry) steps.push({ caption: 'Wrap around: drop the carry and add 1 at the right. Sum = <b>' + f(s.sum) + '</b>.', ph: 'tx', at: s.i, sum: s.sum, wrap: true });
    });
    steps.push({ caption: 'Sum = ' + f(tx.sum) + '. The checksum is its complement (flip every bit): <b>' + f(tx.cks) + '</b>.', ph: 'ck', at: words.length, sum: tx.sum });
    wireAt = steps.length;
    steps.push({ caption: 'Data and checksum go on the wire. <b>Tap any bit to flip it</b>, or swap words 1 and 2. Then press Next to see the receiver.', ph: 'wire' });
    rx.steps.forEach(s => {
      steps.push({ caption: 'Receiver: ' + f(s.before) + ' + ' + f(s.w) + ' = <b>' + f(s.raw, s.carry) + '</b>' + (s.carry ? '. Carry: wrap it around, sum = <b>' + f(s.sum) + '</b>.' : '.'), ph: 'rx', at: s.i, sum: s.sum });
    });
    let verdict, tone;
    if (rx.ok && !changed) { verdict = 'The sum is all 1s (complement ' + f(rx.comp) + '). No error detected, and nothing changed: accepted, correctly.'; tone = 'ok'; }
    else if (rx.ok) { verdict = 'The sum is all 1s, so the data is accepted, but it was changed on the way. ' + (swapped && !flips.size ? 'Swapping words does not change a sum: the checksum misses it.' : 'These changes cancel out in the sum: the checksum misses them.'); tone = 'bad'; }
    else { verdict = 'The sum is ' + f(rx.sum) + ', not all 1s (complement ' + f(rx.comp) + '). Error detected, data discarded.'; tone = 'bad'; }
    steps.push({ caption: '<b>Decision.</b> ' + verdict, ph: 'done', sum: rx.sum });

    const render = (i, s) => {
      const onWire = s.ph === 'wire' || s.ph === 'rx' || s.ph === 'done';
      const list = onWire ? got : sent;
      let h = '';
      list.forEach((v, wi) => {
        if (wi === words.length && !(s.ph === 'ck' || onWire)) return;
        const isC = wi === words.length;
        const cur = s.at === wi;
        h += '<div class="brow"><span class="lb">' + lbl(wi, v) + '</span><div class="bits' + (bits === 16 ? ' xs' : ' sm') + '">';
        bin(v, bits).split('').forEach((b, bi) => {
          let k = isC ? 'pb' : 'd';
          if (onWire && flips.has(wi + ':' + bi)) k = 'no';
          if (cur) k += ' cur';
          h += cell(b, k, onWire ? wi : undefined, bi);
        });
        h += '</div></div>';
      });
      $('#sim-words').innerHTML = h;
      $$('#sim-words button').forEach(btn => btn.addEventListener('click', () => {
        const key = btn.dataset.w + ':' + btn.dataset.b;
        if (flips.has(key)) flips.delete(key); else flips.add(key);
        build(true);
      }));
      /* running sum, with the carry bit in orange */
      const sr = $('#sim-sum');
      if (s.ph === 'wire') sr.innerHTML = '<span class="lb">Running sum</span><span class="dim">The receiver starts again from 0.</span>';
      else {
        const wide = !!s.carry;
        const bs = s.carry ? bin(s.sum, bits + 1) : bin(s.sum, bits);
        const fin = s.ph === 'done';
        sr.innerHTML = '<span class="lb">' + (s.ph === 'rx' || fin ? 'Receiver sum' : 'Sender sum') + ' · ' + f(s.sum, wide) + '</span><div class="bits' + (bits === 16 ? ' xs' : ' sm') + '">' +
          bs.split('').map((b, j) => cell(b, (wide && j === 0 ? 'es' : fin ? (tone === 'ok' ? 'yes' : 'no') : 'd') + (s.wrap && j === bits - 1 ? ' cur' : ''))).join('') + '</div>';
      }
      $('#sim-phase').textContent = { tx: 'Sender: adding', ck: 'Sender: checksum', wire: 'On the wire', rx: 'Receiver: adding', done: 'Receiver: decision' }[s.ph];
      const v = $('#sim-verdict');
      v.style.display = s.ph === 'done' ? 'block' : 'none';
      v.className = 'msg ' + tone;
      v.textContent = verdict;
      $('#ro-r').textContent = s.ph === 'rx' || s.ph === 'done' ? f(s.sum) : '?';
    };
    if (!st) st = new Stepper($('#lab-sim'), { steps: steps, render: render });
    else st.setSteps(steps, render);
    if (resume === true) st.go(wireAt);
    $('#ro-w').textContent = words.length;
    $('#ro-s').textContent = f(tx.sum);
    $('#ro-c').textContent = f(tx.cks);
    $('#ro-n').textContent = flips.size + (swapped && words.length >= 2 ? ' + swap' : '');
    $('#sim-swap').disabled = words.length < 2;
    $('#sim-swap').textContent = swapped ? 'Unswap words 1 and 2' : 'Swap words 1 and 2';
  }
  const reset = () => { flips = new Set(); swapped = false; };
  const setMode = seg($('#sim-mode'), v => { mode = v; $('#sim-hint').textContent = HINT[v]; reset(); build(); });
  inp.addEventListener('input', () => { reset(); build(); });
  $('#sim-preset').addEventListener('change', e => {
    const p = PRESETS[+e.target.value];
    if (!p) return;
    inp.value = p[1];
    setMode(p[0]);
  });
  $('#sim-swap').addEventListener('click', () => { swapped = !swapped; build(true); });
  $('#sim-clear').addEventListener('click', () => { reset(); build(true); });
  setMode('8');
})(this);
