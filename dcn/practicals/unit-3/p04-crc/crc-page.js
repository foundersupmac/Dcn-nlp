/* Practical 3.4 · CRC page: scroll scene, sender and receiver simulators.
   The division itself lives in crc-core.js (root.CRC), which is checked by
   tools/verify_crc.py against an independent method and against crc.c. */
(function (root) {
  'use strict';
  const CRC = root.CRC;
  const { $, $$, svg, Stepper } = root.Cls;
  const MAXD = 24, MAXG = 17;
  const sp = n => ' '.repeat(n);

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

  /* ---------- XOR playground ---------- */
  (function () {
    const A = '1011'.split(''), B = '1110'.split('');
    function draw() {
      [['#xa', A], ['#xb', B]].forEach(([id, arr]) => {
        $(id).innerHTML = arr.map((b, i) => '<button type="button" class="bit d" data-i="' + i + '" aria-label="Flip bit ' + (i + 1) + '">' + b + '</button>').join('');
        $$('button', $(id)).forEach(btn => btn.addEventListener('click', () => { const i = +btn.dataset.i; arr[i] = arr[i] === '1' ? '0' : '1'; draw(); }));
      });
      $('#xc').innerHTML = A.map((a, i) => '<span class="bit ' + (a === B[i] ? 'd' : 'pb') + '">' + (a === B[i] ? '0' : '1') + '</span>').join('');
    }
    draw();
  })();

  /* ---------- bits and polynomial ---------- */
  (function () {
    const pb = $('#pb'), pp = $('#pp'), m = $('#pmsg');
    const say = (ok, t) => { m.className = 'msg ' + (ok ? 'ok' : 'bad'); m.textContent = t; };
    const deg = b => { const t = b.replace(/^0+/, ''); return t.length ? t.length - 1 : 0; };
    pb.addEventListener('input', () => {
      const v = pb.value.trim();
      if (!CRC.isBits(v)) return say(false, 'Use only 0 and 1.');
      pp.value = CRC.toPoly(v);
      say(true, 'Degree ' + deg(v) + ', so as a generator this makes ' + deg(v) + ' CRC bits.');
    });
    pp.addEventListener('input', () => {
      try { const b = CRC.fromPoly(pp.value); pb.value = b; say(true, 'Degree ' + (b.length - 1) + ', so as a generator this makes ' + (b.length - 1) + ' CRC bits.'); }
      catch (e) { say(false, e.message + ' Write it like x^3 + x + 1.'); }
    });
  })();

  /* ---------- scroll scene: Forouzan's 1001 / 1011 ---------- */
  const SV = $('#crc-svg'), keyEl = $('#crc-key');
  const D0 = '1001', G0 = '1011';
  const E0 = CRC.encode(D0, G0);                       /* remainder 110, codeword 1001110 */
  const BAD = '1000110';
  const R1 = CRC.check(E0.codeword, G0), R2 = CRC.check(BAD, G0);
  const X0 = 96, C = 28;
  function boxes(y, bits, at, kinds) {
    bits.split('').forEach((b, j) => {
      const g = svg('g', { class: 'cl ' + (kinds ? kinds(j) : 'd') }, SV);
      svg('rect', { x: X0 + (at + j) * C, y: y, width: 26, height: 26, rx: 4 }, g);
      svg('text', { x: X0 + (at + j) * C + 13, y: y + 18, 'text-anchor': 'middle' }, g).textContent = b;
    });
  }
  const label = (y, t, k) => { svg('text', { class: 'n-small cl-note ' + (k || ''), x: 6, y: y + 17 }, SV).textContent = t; };
  const note = (y, t, k) => { svg('text', { class: 'n-small cl-note ' + (k || ''), x: 6, y: y }, SV).textContent = t; };
  /* one division step i of a run (steps from CRC.divide) */
  function drawStep(word, steps, i, zerosFrom, remName) {
    const st = steps[i];
    label(10, 'Dividend');
    boxes(10, word, 0, j => (j < i ? 'gone' : j >= zerosFrom ? 'es' : 'd') + (j >= i && j < i + st.win.length ? ' cur' : ''));
    label(52, 'Window');
    boxes(52, st.win, i);
    label(86, 'XOR with');
    boxes(86, st.used, i, () => st.lead === '1' ? 'fl' : 'd');
    svg('line', { x1: X0 + i * C, y1: 118, x2: X0 + (i + st.win.length) * C - 2, y2: 118, stroke: 'var(--wbase)', 'stroke-width': 1.5 }, SV);
    label(124, 'Result');
    const fin = remName === 'syndrome' ? (/^0+$/.test(st.rest) ? 'good' : 'bad') : 'pb';
    boxes(124, st.x, i, j => j === 0 ? 'gone' : (st.brought === null ? fin : 'd'));
    if (st.brought !== null) { boxes(124, st.brought, i + st.win.length, () => 'd cur'); note(176, 'Drop the leading 0, bring down ' + st.brought); }
    else note(176, 'Nothing left to bring down: ' + remName + ' ' + st.rest, remName === 'syndrome' ? (/^0+$/.test(st.rest) ? 'good' : 'bad') : '');
  }
  const KG = [['wbase', 'Grey: data bits'], ['w2', 'Orange: appended zeros'], ['w1', 'Blue: generator'], ['w3', 'Purple: remainder (CRC)']];
  const S = [
    { draw() { label(10, 'Dataword'); boxes(10, D0, 0); label(56, 'Generator'); boxes(56, G0, 0, () => 'fl'); note(118, 'Generator 1011 = x³ + x + 1, 4 bits'); note(136, 'So r = 3 CRC bits'); }, key: [KG[0], KG[2]], count: 'Generator has 4 bits: <b>r = 3</b>' },
    { draw() { label(10, 'Augmented'); boxes(10, E0.augmented, 0, j => j >= 4 ? 'es' : 'd'); note(70, 'Append r = 3 zeros: 1001 becomes 1001000'); note(88, 'They make room for the remainder'); }, key: KG.slice(0, 2), count: 'Dividend: <b>1001000</b>' },
    { draw() { drawStep(E0.augmented, E0.steps, 0, 4, 'remainder'); }, key: KG.slice(0, 3), count: 'Step 1: 1001 ⊕ 1011 = <b>0010</b>' },
    { draw() { label(10, 'Dividend'); boxes(10, E0.augmented, 0, j => (j < 1 ? 'gone' : j >= 4 ? 'es' : 'd') + (j >= 1 && j < 5 ? ' cur' : '')); label(52, 'Window'); boxes(52, E0.steps[1].win, 1); note(118, 'The new window starts with 0'); }, key: KG.slice(0, 2), count: 'Window <b>0100</b>: XOR with what?' },
    { draw() { drawStep(E0.augmented, E0.steps, 1, 4, 'remainder'); }, key: KG.slice(0, 2), count: 'Step 2: 0100 ⊕ 0000 = <b>0100</b>' },
    { draw() { drawStep(E0.augmented, E0.steps, 2, 4, 'remainder'); }, key: KG.slice(0, 3), count: 'Step 3: 1000 ⊕ 1011 = <b>0011</b>' },
    { draw() { drawStep(E0.augmented, E0.steps, 3, 4, 'remainder'); }, key: [KG[0], KG[1], KG[3]], count: 'Step 4: remainder <b style="color:var(--w3)">110</b>' },
    { draw() { label(10, 'Codeword'); boxes(10, E0.codeword, 0, j => j >= 4 ? 'pb' : 'd'); note(70, 'The remainder 110 takes the place of the zeros'); note(88, 'Codeword 1001110 goes on the wire'); }, key: [KG[0], KG[3]], count: 'Sent: <b>1001110</b>' },
    { draw() { drawStep(E0.codeword, R1.steps, 3, 99, 'syndrome'); }, key: [KG[0], KG[2], ['ok', 'Green: syndrome 000, a clean frame']], count: 'Received clean: syndrome <b style="color:var(--ok)">000</b>' },
    { draw() { label(10, 'Received'); boxes(10, BAD, 0, j => j === 3 ? 'bad' : 'd'); note(70, 'Noise flipped bit 4: 1001110 became 1000110', 'bad'); note(88, 'No zeros are appended at the receiver'); }, key: [KG[0], ['bad', 'Red: flipped bit']], count: 'Bit 4 flipped. Caught? <b>?</b>' },
    { draw() { drawStep(BAD, R2.steps, 3, 99, 'syndrome'); }, key: [KG[0], KG[2], ['bad', 'Red: syndrome not zero, error found']], count: 'Syndrome <b style="color:var(--bad)">011</b>: discard' }
  ];
  function drawScene(st) {
    while (SV.firstChild) SV.removeChild(SV.firstChild);
    st.draw();
    keyEl.innerHTML = st.key.map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
    $('#crc-count').innerHTML = st.count;
  }
  drawScene(S[0]);
  root.Path.scrolly($('#crc-scrolly'), i => drawScene(S[i]));

  /* ---------- long-division grid (text) ---------- */
  function grid(el, dividend, gen, steps, upto, opt) {
    const r = gen.length - 1, pad = gen.length + 3;
    const q = steps.slice(0, upto).map(s => s.lead).join('');
    const lines = [];
    lines.push(sp(pad + r) + '<span class="dim">' + q + '</span>' + (q ? '  <span class="dim">quotient</span>' : ''));
    lines.push(sp(pad) + '_'.repeat(dividend.length));
    let dv = '';
    for (let i = 0; i < dividend.length; i++) dv += (opt.zerosFrom !== undefined && i >= opt.zerosFrom) ? '<span class="z">' + dividend[i] + '</span>' : dividend[i];
    lines.push(gen + ' ) ' + dv);
    for (let s = 0; s < upto; s++) {
      const st = steps[s], cur = s === upto - 1 ? ' cur' : '';
      lines.push(sp(pad + s) + '<span class="xor' + (st.lead === '1' ? '' : ' zero') + cur + '">' + st.used + '</span>' + (cur ? '  <span class="dim">' + (st.lead === '1' ? 'generator' : 'zeros') + '</span>' : ''));
      lines.push(sp(pad + s) + '-'.repeat(r + 1));
      if (st.brought !== null) lines.push(sp(pad + s + 1) + '<span class="' + cur.trim() + '">' + st.rest + '<span class="ul">' + st.brought + '</span></span>');
      else lines.push(sp(pad + s + 1) + '<span class="rem ' + opt.remClass + cur + '">' + st.rest + '</span>  <span class="dim">' + opt.remName + '</span>');
    }
    el.innerHTML = lines.join('\n');
  }
  function stepCaption(st, gen, i, remName) {
    const r = gen.length - 1;
    let t = '<b>Step ' + (i + 1) + '.</b> Window <b>' + st.win + '</b>. Its leading bit is <b>' + st.lead + '</b>, so XOR with ' +
      (st.lead === '1' ? 'the generator <b>' + gen + '</b>' : '<b>' + '0'.repeat(r + 1) + '</b> (all zeros)') + ': result ' + st.x + '. ';
    t += st.brought !== null
      ? 'Drop the leading 0 and bring down <b>' + st.brought + '</b>: next window ' + st.rest + st.brought + '.'
      : 'Nothing left to bring down, so the last ' + r + ' bits, <b>' + st.rest + '</b>, are the ' + remName + '.';
    return t;
  }

  /* ---------- sender ---------- */
  const sd = $('#sd'), sg = $('#sg'), serr = $('#serr');
  let sent = null, sendStep = null;
  function buildSender() {
    const data = sd.value.trim(), gen = sg.value.trim();
    try {
      if (data.length > MAXD) throw new Error('Keep the dataword to ' + MAXD + ' bits so the division fits on screen.');
      if (gen.length > MAXG) throw new Error('Keep the generator to ' + MAXG + ' bits.');
      const e = CRC.encode(data, gen);
      serr.style.display = 'none';
      sent = { data: data, gen: gen, codeword: e.codeword, r: e.r };
      $('#sinfo').innerHTML = 'k = ' + data.length + ' data bits · generator ' + gen + ' = ' + CRC.toPoly(gen) + ' · r = ' + e.r + ' CRC bits · codeword n = ' + (data.length + e.r) + ' bits';
      const steps = [{ caption: 'The generator has ' + gen.length + ' bits, so <b>r = ' + e.r + '</b>. Append ' + e.r + ' zeros to the dataword: <b>' + e.augmented + '</b>. The first window is the leftmost ' + gen.length + ' bits.', n: 0 }];
      e.steps.forEach((st, i) => steps.push({ caption: stepCaption(st, gen, i, 'remainder'), n: i + 1 }));
      steps.push({ caption: 'Codeword = dataword <b>' + data + '</b> followed by remainder <b>' + e.remainder + '</b> = <b>' + e.codeword + '</b>. This is what goes on the wire.', n: e.steps.length, done: true });
      const render = (i, s) => {
        grid($('#sgrid'), e.augmented, gen, e.steps, s.n, { zerosFrom: data.length, remName: 'remainder (CRC)', remClass: 'crc' });
        $('#scode').innerHTML = s.done
          ? data.split('').map(b => '<span class="bit d">' + b + '</span>').join('') + e.remainder.split('').map(b => '<span class="bit pb">' + b + '</span>').join('')
          : '<span class="dim">Appears after the last step.</span>';
      };
      if (!sendStep) sendStep = new Stepper($('#lab-send'), { steps: steps, render: render });
      else sendStep.setSteps(steps, render);
      $('#ro-k').textContent = data.length;
      $('#ro-r').textContent = e.r;
      $('#ro-c').textContent = e.remainder;
      resetReceiver();
    } catch (err) {
      serr.style.display = 'block';
      serr.textContent = err.message;
    }
  }
  [sd, sg].forEach(i => i.addEventListener('input', buildSender));
  $('#sp').addEventListener('change', e => { if (!e.target.value) return; const [d, g] = e.target.value.split('|'); sd.value = d; sg.value = g; buildSender(); });

  /* ---------- receiver ---------- */
  let flips = new Set(), recvStep = null;
  const received = () => sent.codeword.split('').map((b, i) => flips.has(i) ? (b === '1' ? '0' : '1') : b).join('');
  function drawBits() {
    const w = received();
    $('#rbits').innerHTML = w.split('').map((b, i) =>
      '<button type="button" class="bit ' + (flips.has(i) ? 'no' : i >= sent.data.length ? 'pb' : 'd') + '" data-i="' + i + '" aria-label="Flip bit ' + (i + 1) + '">' + b + '</button>').join('');
    $$('button', $('#rbits')).forEach(b => b.addEventListener('click', () => { const i = +b.dataset.i; if (flips.has(i)) flips.delete(i); else flips.add(i); buildReceiver(); }));
  }
  function burstLen() {
    const f = Array.from(flips).sort((a, b) => a - b);
    return f.length ? f[f.length - 1] - f[0] + 1 : 0;
  }
  function buildReceiver() {
    if (!sent) return;
    drawBits();
    const w = received(), gen = sent.gen;
    const c = CRC.check(w, gen);
    const nf = flips.size;
    const steps = [{ caption: 'Received <b>' + w + '</b> (' + (nf ? nf + ' bit' + (nf > 1 ? 's' : '') + ' flipped, shown in red' : 'no bits flipped') + '). The receiver divides it by <b>' + gen + '</b> exactly as received: no zeros are appended.', n: 0 }];
    c.steps.forEach((st, i) => steps.push({ caption: stepCaption(st, gen, i, 'syndrome'), n: i + 1 }));
    let verdict;
    if (c.ok && nf === 0) verdict = ['ok', 'Syndrome ' + c.syndrome + ' is all zeros: a clean frame. Dataword ' + w.slice(0, sent.data.length) + ' accepted, and nothing was damaged.'];
    else if (c.ok) verdict = ['bad', 'Syndrome ' + c.syndrome + ' is all zeros, so the receiver accepts, but ' + nf + ' bits were flipped. This error pattern is an exact multiple of the generator, so CRC cannot see it. Good generators make this rare.'];
    else verdict = ['bad', 'Syndrome ' + c.syndrome + ' is not all zeros: error found, codeword discarded. CRC caught the damage.'];
    steps.push({ caption: '<b>Decision.</b> ' + verdict[1], n: c.steps.length, done: true });
    const render = (i, s) => {
      grid($('#rgrid'), w, gen, c.steps, s.n, { remName: 'syndrome', remClass: s.done ? (c.ok ? 'okr' : 'badr') : 'crc' });
      const v = $('#rverdict');
      v.style.display = s.done ? 'block' : 'none';
      v.className = 'msg ' + verdict[0];
      v.textContent = verdict[1];
    };
    if (!recvStep) recvStep = new Stepper($('#lab-recv'), { steps: steps, render: render });
    else recvStep.setSteps(steps, render);
    $('#ro-n').textContent = nf;
    $('#ro-b').textContent = nf > 1 ? burstLen() : nf;
  }
  function resetReceiver() { flips = new Set(); buildReceiver(); }
  $('#r0').addEventListener('click', resetReceiver);
  $('#r1').addEventListener('click', () => { flips = new Set([Math.floor(Math.random() * sent.codeword.length)]); buildReceiver(); });
  $('#rburst').addEventListener('click', () => {
    const n = sent.codeword.length, L = Math.min(sent.r, n);
    const start = Math.floor(Math.random() * (n - L + 1));
    flips = new Set();
    for (let i = start; i < start + L; i++) flips.add(i);
    buildReceiver();
  });

  buildSender();
})(this);
