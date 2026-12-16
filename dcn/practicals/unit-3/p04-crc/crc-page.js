/* CRC practical page interactions. Needs core.js (Cls) and crc-core.js (CRC). */
document.addEventListener('DOMContentLoaded', () => {
  const { $, $$, Stepper } = Cls;
  const MAXD = 32, MAXG = 17;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const sp = (n) => ' '.repeat(n);

  /* ---------- XOR playground ---------- */
  (function () {
    const A = '1011'.split(''), B = '1110'.split('');
    function draw() {
      ['xa', 'xb'].forEach((id, k) => {
        const arr = k ? B : A;
        $('#' + id).innerHTML = arr.map((b, i) => '<button class="bit d" data-i="' + i + '" aria-label="Flip bit ' + (i + 1) + '">' + b + '</button>').join('');
        $$('button', $('#' + id)).forEach(btn => btn.onclick = () => { arr[+btn.dataset.i] = arr[+btn.dataset.i] === '1' ? '0' : '1'; draw(); });
      });
      $('#xc').innerHTML = A.map((a, i) => '<span class="bit ' + (a === B[i] ? '' : 'r') + '">' + (a === B[i] ? '0' : '1') + '</span>').join('');
    }
    draw();
  })();

  /* ---------- bits <-> polynomial ---------- */
  (function () {
    const pb = $('#pb'), pp = $('#pp'), m = $('#pmsg');
    const say = (ok, t) => { m.className = 'msg ' + (ok ? 'ok' : 'bad'); m.textContent = t; };
    const deg = b => { const t = b.replace(/^0+/, ''); return t.length ? t.length - 1 : 0; };
    pb.addEventListener('input', () => {
      const v = pb.value.trim();
      if (!CRC.isBits(v)) return say(false, 'Use only 0 and 1.');
      pp.value = CRC.toPoly(v);
      const d = deg(v);
      say(true, 'Degree ' + d + ', so as a generator this makes ' + d + ' CRC bits.');
    });
    pp.addEventListener('input', () => {
      try { const b = CRC.fromPoly(pp.value); pb.value = b; say(true, 'Degree ' + (b.length - 1) + ', so as a generator this makes ' + (b.length - 1) + ' CRC bits.'); }
      catch (e) { say(false, e.message + ' Write it like x^3 + x + 1.'); }
    });
  })();

  /* ---------- long-division grid ---------- */
  function grid(el, dividend, gen, steps, upto, opt) {
    const r = gen.length - 1, pad = gen.length + 3;
    const q = steps.slice(0, upto).map(s => s.lead).join('');
    const lines = [];
    lines.push(sp(pad + r) + '<span class="dim">' + q + '</span>' + (q ? '  <span class="dim">← quotient</span>' : ''));
    lines.push(sp(pad) + '_'.repeat(dividend.length));
    let dv = '';
    for (let i = 0; i < dividend.length; i++) dv += (opt.zerosFrom !== undefined && i >= opt.zerosFrom) ? '<span class="rem">' + dividend[i] + '</span>' : dividend[i];
    lines.push(gen + ' ) ' + dv);
    for (let s = 0; s < upto; s++) {
      const st = steps[s], cur = s === upto - 1 ? ' cur' : '';
      lines.push(sp(pad + s) + '<span class="xor' + cur + '">' + st.used + '</span>' + (cur ? '  <span class="dim">' + (st.lead === '1' ? '← generator' : '← zeros') + '</span>' : ''));
      lines.push(sp(pad + s) + '-'.repeat(r + 1));
      if (st.brought !== null) lines.push(sp(pad + s + 1) + '<span class="' + cur.trim() + '">' + st.rest + '<span class="ul">' + st.brought + '</span></span>');
      else lines.push(sp(pad + s + 1) + '<span class="rem' + cur + '">' + st.rest + '</span>  <span class="dim">← ' + opt.remName + '</span>');
    }
    el.innerHTML = lines.join('\n');
  }

  function stepCaption(st, gen, i) {
    const r = gen.length - 1;
    let t = '<b>Step ' + (i + 1) + '.</b> Window <b>' + st.win + '</b>. Leading bit is <b>' + st.lead + '</b>, so XOR with ' +
      (st.lead === '1' ? 'the generator <b>' + gen + '</b>' : '<b>' + '0'.repeat(r + 1) + '</b> (all zeros)') + ': result ' + st.x + '. ';
    t += st.brought !== null
      ? 'Drop the leading 0 and bring down <b>' + st.brought + '</b>: next window ' + st.rest + st.brought + '.'
      : 'No bits left to bring down, so the last ' + r + ' bits, <b>' + st.rest + '</b>, are the remainder.';
    return t;
  }

  /* ---------- sender ---------- */
  const sd = $('#sd'), sg = $('#sg'), serr = $('#serr');
  let sent = null; // {data, gen, codeword, r}
  const sendHost = $('#lab-send');
  let sendStepper = null;

  function buildSender() {
    const data = sd.value.trim(), gen = sg.value.trim();
    try {
      if (data.length > MAXD) throw new Error('Keep the dataword to ' + MAXD + ' bits so the division fits on screen.');
      if (gen.length > MAXG) throw new Error('Keep the generator to ' + MAXG + ' bits.');
      const e = CRC.encode(data, gen);
      serr.style.display = 'none';
      sent = { data, gen, codeword: e.codeword, r: e.r };
      $('#sinfo').innerHTML = 'k = ' + data.length + ' data bits · generator ' + gen + ' = ' + CRC.toPoly(gen) + ' · r = ' + e.r + ' CRC bits · codeword n = ' + (data.length + e.r) + ' bits';
      const steps = [{ caption: 'The generator has ' + gen.length + ' bits, so <b>r = ' + e.r + '</b>. Append ' + e.r + ' zeros to the dataword: <b>' + e.augmented + '</b>. The first window is the leftmost ' + gen.length + ' bits.', n: 0 }];
      e.steps.forEach((st, i) => steps.push({ caption: stepCaption(st, gen, i), n: i + 1 }));
      steps.push({ caption: 'Codeword = dataword <b>' + data + '</b> followed by remainder <b>' + e.remainder + '</b> = <b>' + e.codeword + '</b>. This is what goes on the wire.', n: e.steps.length, done: true });
      const render = (i, s) => {
        grid($('#sgrid'), e.augmented, gen, e.steps, s.n, { zerosFrom: data.length, remName: 'remainder (CRC)' });
        $('#scode').innerHTML = s.done
          ? data.split('').map(b => '<span class="bit d">' + b + '</span>').join('') + e.remainder.split('').map(b => '<span class="bit r">' + b + '</span>').join('')
          : '<span class="dim">Appears after the last step.</span>';
      };
      if (!sendStepper) sendStepper = new Stepper(sendHost, { steps, render });
      else sendStepper.setSteps(steps, render);
      resetReceiver();
    } catch (err) {
      serr.style.display = 'block';
      serr.textContent = err.message;
    }
  }
  [sd, sg].forEach(i => i.addEventListener('input', buildSender));
  $('#sp').addEventListener('change', e => { const [d, g] = e.target.value.split('|'); sd.value = d; sg.value = g; buildSender(); });

  /* ---------- receiver ---------- */
  let flips = new Set();
  const recvHost = $('#lab-recv');
  let recvStepper = null;

  function received() {
    return sent.codeword.split('').map((b, i) => flips.has(i) ? (b === '1' ? '0' : '1') : b).join('');
  }
  function drawBits() {
    const w = received();
    $('#rbits').innerHTML = w.split('').map((b, i) =>
      '<button class="bit ' + (flips.has(i) ? 'flip' : i >= sent.data.length ? 'r' : 'd') + '" data-i="' + i + '" aria-label="Flip bit ' + (i + 1) + '">' + b + '</button>').join('');
    $$('button', $('#rbits')).forEach(b => b.onclick = () => { const i = +b.dataset.i; flips.has(i) ? flips.delete(i) : flips.add(i); buildReceiver(); });
  }
  function buildReceiver() {
    if (!sent) return;
    drawBits();
    const w = received(), gen = sent.gen;
    const c = CRC.check(w, gen);
    const v = $('#rverdict');
    v.style.display = 'none';
    const nf = flips.size;
    const steps = [{ caption: 'Received <b>' + w + '</b> (' + (nf ? nf + ' bit' + (nf > 1 ? 's' : '') + ' flipped in red' : 'no bits flipped') + '). The receiver divides it by <b>' + gen + '</b> exactly as received: no zeros are appended.', n: 0 }];
    c.steps.forEach((st, i) => steps.push({ caption: stepCaption(st, gen, i).replace('are the remainder', 'are the syndrome'), n: i + 1 }));
    let verdict;
    if (c.ok && nf === 0) verdict = ['ok', 'Syndrome ' + c.syndrome + ' is all zeros: no error detected, dataword ' + w.slice(0, sent.data.length) + ' accepted. Correct, nothing was damaged.'];
    else if (c.ok) verdict = ['bad', 'Syndrome ' + c.syndrome + ' is all zeros, so the receiver accepts, but ' + nf + ' bits WERE flipped. This error pattern is an exact multiple of the generator, so CRC cannot see it. Rare with good generators.'];
    else verdict = ['ok', 'Syndrome ' + c.syndrome + ' is not all zeros: error detected, codeword discarded. CRC caught the damage.'];
    steps.push({ caption: '<b>Decision.</b> ' + verdict[1], n: c.steps.length, done: true });
    const render = (i, s) => {
      grid($('#rgrid'), w, gen, c.steps, s.n, { remName: 'syndrome' });
      v.style.display = s.done ? 'block' : 'none';
      v.className = 'msg ' + verdict[0];
      v.textContent = verdict[1];
    };
    if (!recvStepper) recvStepper = new Stepper(recvHost, { steps, render });
    else recvStepper.setSteps(steps, render);
  }
  function resetReceiver() { flips = new Set(); buildReceiver(); }
  $('#r0').onclick = resetReceiver;
  $('#r1').onclick = () => { flips = new Set([Math.floor(Math.random() * sent.codeword.length)]); buildReceiver(); };
  $('#rburst').onclick = () => {
    const L = Math.min(sent.r, sent.codeword.length);
    const start = Math.floor(Math.random() * (sent.codeword.length - L + 1));
    flips = new Set();
    for (let i = start; i < start + L; i++) flips.add(i);
    // a burst of length L has its first and last bits flipped; inner bits flipped too here
    buildReceiver();
  };

  buildSender();

  /* ---------- show the C source ---------- */
  fetch('crc.c').then(r => { if (!r.ok) throw 0; return r.text(); }).then(src => {
    const out = esc(src)
      .replace(/(\/\*[\s\S]*?\*\/|\/\/[^\n]*)/g, '<span class="c">$1</span>')
      .replace(/\b(int|char|void|return|if|else|for|while|const|include|define)\b(?![^<]*<\/span>)/g, '<span class="k">$1</span>');
    $('#ccode').innerHTML = out;
  }).catch(() => { $('#ccode').textContent = 'Open crc.c from the Download link above (the browser blocked loading it from a local file).'; });
});
