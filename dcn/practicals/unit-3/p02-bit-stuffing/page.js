/* Practical 3.2 · Bit stuffing and destuffing (flag 01111110, as in HDLC and PPP).
   The logic at the top is pure and is also loaded by Node in
   tools/verify/dcn-p3-01-05.py to cross-check it against the C program. */
(function (root) {
  'use strict';

  /* ---------- logic ---------- */
  const FLAG = '01111110';

  /* Sender: after five 1s in a row, insert a 0.
     Returns the stuffed bits, the positions (in the stuffed string) of inserted 0s,
     and one step per data bit with the run of 1s seen so far. */
  function stuff(data) {
    let out = '', ones = 0;
    const inserted = [], steps = [];
    for (let i = 0; i < data.length; i++) {
      const b = data[i];
      out += b;
      ones = b === '1' ? ones + 1 : 0;
      let add = false;
      if (ones === 5) { inserted.push(out.length); out += '0'; ones = 0; add = true; }
      steps.push({ i: i, bit: b, run: add ? 5 : ones, add: add, upto: out.length });
    }
    return { out: out, inserted: inserted, steps: steps, frame: FLAG + out + FLAG };
  }

  /* Receiver: opening flag, first closing flag, then remove the 0 after five 1s.
     status: 'ok', 'noopen', 'noclose' or 'six' (six 1s in a row inside the frame). */
  function receive(frame) {
    const steps = [];
    if (frame.length < 8 || frame.slice(0, 8) !== FLAG) {
      return { status: 'noopen', data: '', close: -1, removed: [], steps: [{ act: 'noopen' }] };
    }
    steps.push({ act: 'open' });
    const close = frame.indexOf(FLAG, 8);
    if (close < 0) {
      steps.push({ act: 'noclose' });
      return { status: 'noclose', data: '', close: -1, removed: [], steps: steps };
    }
    steps.push({ act: 'close', at: close });
    let data = '', ones = 0;
    const removed = [];
    for (let j = 8; j < close; j++) {
      const b = frame[j];
      if (ones === 5) {
        if (b === '0') { removed.push(j); ones = 0; steps.push({ act: 'remove', at: j, data: data }); continue; }
        steps.push({ act: 'six', at: j, data: data });
        return { status: 'six', data: data, close: close, removed: removed, steps: steps };
      }
      data += b;
      ones = b === '1' ? ones + 1 : 0;
      steps.push({ act: 'keep', at: j, bit: b, run: ones, data: data });
    }
    return { status: 'ok', data: data, close: close, removed: removed, steps: steps };
  }

  const L = { FLAG, stuff, receive };
  if (typeof module !== 'undefined' && module.exports) { module.exports = L; return; }
  root.BitStuff = L;

  /* ---------- page ---------- */
  const { $, $$, svg, Stepper } = root.Cls;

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

  /* ---------- scroll scene ---------- */
  const SV = $('#bs-svg'), keyEl = $('#bs-key');
  const CW = 16, GAP = 2, FW = 38, X0 = 6;
  const ROWS = [['SENDER DATA', 44], ['ON THE WIRE', 118], ['RECEIVER GETS', 192]];
  /* a row is a list of items: ['FLAG','fl'] draws a wide flag box, ['1','d'] a bit */
  function drawScene(st) {
    while (SV.firstChild) SV.removeChild(SV.firstChild);
    ROWS.forEach(([t, y], r) => {
      svg('text', { class: 'n-small', x: X0, y: y - 8 }, SV).textContent = t;
      let x = X0;
      (st.rows[r] || []).forEach(([c, k]) => {
        const wide = c === 'FLAG';
        const w = wide ? FW : CW;
        const g = svg('g', { class: 'cl ' + k }, SV);
        svg('rect', { x: x, y: y, width: w, height: 26, rx: 4 }, g);
        const tx = svg('text', { x: x + w / 2, y: y + 18, 'text-anchor': 'middle' }, g);
        tx.textContent = c;
        if (wide) tx.setAttribute('style', 'font-size:10px');
        if (k.indexOf('gone') >= 0) svg('line', { class: 'strike', x1: x + 2, y1: y + 23, x2: x + w - 2, y2: y + 3 }, g);
        x += w + GAP;
      });
      if (st.notes && st.notes[r]) {
        const n = svg('text', { class: 'n-small cl-note ' + (st.notes[r][1] || ''), x: X0, y: y + 42 }, SV);
        n.textContent = st.notes[r][0];
      }
    });
    keyEl.innerHTML = (st.key || []).map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
    $('#bs-count').innerHTML = st.count;
  }
  const bits = (s, k) => s.split('').map(b => [b, k || 'd']);
  const F = ['FLAG', 'fl'];
  /* stuffed bits with the inserted 0s marked */
  const stuffed = (d, extra) => { const s = stuff(d); return s.out.split('').map((b, i) => [b, s.inserted.includes(i) ? 'es' + (extra || '') : 'd']); };
  const A = '1011111101', B = '0111111111110';
  const KEY = {
    data: [['wbase', 'Grey: a data bit']],
    flag: [['w1', 'Blue: flag 01111110 at each end'], ['wbase', 'Grey: data bit']],
    cut: [['w1', 'Blue: flag'], ['bad', 'Red: data bits read as a flag, frame cut']],
    stuff: [['w1', 'Blue: flag'], ['w2', 'Orange: 0 stuffed after five 1s'], ['wbase', 'Grey: data bit']],
    recv: [['w2', 'Orange, struck out: stuffed 0 removed'], ['ok', 'Green: delivered data']]
  };
  const S = [
    { rows: [bits(A)], key: KEY.data, count: 'Data: <b>10</b> bits', notes: [['A price code from Meera’s app, as bits']] },
    { rows: [bits(A), [F].concat(bits(A), [F])], key: KEY.flag, count: 'Frame: flag + 10 bits + flag', notes: [null, ['The receiver reads up to the next 01111110']] },
    { rows: [bits(A), [F].concat(bits(A), [F])], key: KEY.flag, count: 'Where does the frame end? <b>?</b>' },
    { rows: [bits(A).map((b, i) => [b[0], i >= 1 && i <= 8 ? 'bad' : 'd']), [F].concat(bits(A).map((b, i) => [b[0], i >= 1 ? 'bad' : 'd']), [F]), [['1', 'bad']]], key: KEY.cut, count: 'Delivered: <b style="color:var(--bad)">1</b> bit only', notes: [['Bits 2 to 9 are 01111110, the flag pattern', 'bad'], null, ['Wrong: the frame was cut after 1 bit', 'bad']] },
    { rows: [bits(A), [F].concat(stuffed(A), [F])], key: KEY.stuff, count: 'After five 1s, the sender adds a <b>0</b>', notes: [null, ['Now no six 1s in a row can appear in the data']] },
    { rows: [bits(B)], key: KEY.data, count: 'Data: <b>13</b> bits. Stuffed 0s: <b>?</b>', notes: [['The textbook example: 0111111111110']] },
    { rows: [bits(B), [F].concat(stuffed(B), [F])], key: KEY.stuff, count: '13 bits become <b>15</b>: 011111011111010', notes: [null, ['Two runs of five 1s, two stuffed 0s']] },
    { rows: [bits(B), [F].concat(stuffed(B, ' gone'), [F]), bits(B, 'good')], key: KEY.recv, count: 'Receiver removes the 0 after five 1s', notes: [null, ['Struck out: the 2 stuffed 0s']] },
    { rows: [bits(B), [F].concat(stuffed(B), [F]), bits(B, 'good')], key: [['ok', 'Green: delivered exactly as sent'], ['w2', 'Orange: overhead bits']], count: 'Delivered: <b style="color:var(--ok)">0111111111110</b>', notes: [null, null, ['Same 13 bits as the sender had', 'good']] },
    { rows: [bits('111110'), [F].concat(stuffed('111110'), [F])], key: KEY.stuff, count: '111110 becomes <b>1111100</b>', notes: [['The next data bit is already 0'], ['The sender still adds a 0: the rule has no exceptions']] }
  ];
  drawScene(S[0]);
  root.Path.scrolly($('#bs-scrolly'), i => drawScene(S[i]));

  /* ---------- simulator ---------- */
  const inData = $('#sim-data'), errEl = $('#sim-err');
  let flips = new Set(), stepper = null, keepAt = -1;
  const cell = (b, k, i) => i === undefined ? '<span class="bit ' + k + '">' + b + '</span>'
    : '<button type="button" class="bit ' + k + '" data-i="' + i + '" aria-label="Flip bit ' + (i + 1) + ' of the frame">' + b + '</button>';

  function build() {
    const data = inData.value.trim();
    let msg = '';
    if (!/^[01]*$/.test(data)) msg = 'Use only 0 and 1.';
    else if (data.length > 24) msg = 'Keep the data to 24 bits so it fits on a phone.';
    errEl.style.display = msg ? 'block' : 'none';
    errEl.textContent = msg;
    if (msg) return;

    const s = stuff(data);
    const sent = s.frame;
    const got = sent.split('').map((b, i) => flips.has(i) ? (b === '1' ? '0' : '1') : b).join('');
    const r = receive(got);
    const match = r.status === 'ok' && r.data === data;
    $('#ro-d').textContent = data.length;
    $('#ro-s').textContent = s.inserted.length;
    $('#ro-f').textContent = sent.length;
    $('#ro-n').textContent = flips.size;
    const inner = new Set(s.inserted.map(x => x + 8));

    const steps = [];
    steps.push({ cap: 'The sender reads the data one bit at a time and counts the <b>1s in a row</b>. After five 1s it adds a 0.', ph: 'send', upto: 0, cur: -1, run: 0 });
    s.steps.forEach(st => {
      const cap = st.add
        ? 'Bit ' + (st.i + 1) + ' is <b>1</b>: that makes <b>five 1s in a row</b>. Copy it, then <b>insert a 0</b> and reset the count to 0.'
        : 'Bit ' + (st.i + 1) + ' is <b>' + st.bit + '</b>. ' + (st.bit === '1' ? 'Copy it. 1s in a row: <b>' + st.run + '</b>.' : 'Copy it. A 0 resets the count to 0.');
      steps.push({ cap: cap, ph: 'send', upto: st.upto, cur: st.i, run: st.run, add: st.add });
    });
    steps.push({ cap: 'Add the flag <b>01111110</b> before and after. ' + s.inserted.length + ' stuffed 0' + (s.inserted.length === 1 ? '' : 's') + '; the frame has <b>' + sent.length + '</b> bits. ' + (flips.size ? '' : 'Tap any bit on the wire to flip it, as noise would.'), ph: 'wire', upto: s.out.length });
    const rxStart = steps.length;
    r.steps.forEach(st => {
      let cap;
      if (st.act === 'noopen') cap = 'The first 8 bits are not <b>01111110</b>. The receiver sees no frame start and discards the bits.';
      else if (st.act === 'open') cap = 'The receiver finds the opening flag <b>01111110</b>.';
      else if (st.act === 'noclose') cap = 'No closing flag anywhere after it. The receiver cannot find the end of the frame.';
      else if (st.act === 'close') cap = 'It finds the next <b>01111110</b> at bit ' + (st.at + 1) + ': the closing flag. The ' + (st.at - 8) + ' bits between the flags are the stuffed data.';
      else if (st.act === 'remove') cap = 'Five 1s in a row, then a <b>0</b>: a stuffed bit. <b>Remove it</b>.';
      else if (st.act === 'six') cap = 'Five 1s and then another <b>1</b>. Six 1s cannot occur in stuffed data: the frame is <b>broken</b> (an abort).';
      else cap = 'Bit <b>' + st.bit + '</b>: keep it. 1s in a row: ' + st.run + '.';
      steps.push({ cap: cap, ph: 'recv', rx: st });
    });
    let verdict;
    if (match) verdict = flips.size ? 'Delivered the right data, because the flipped bit was turned back.' : 'Delivered ' + (data || 'an empty frame') + ' exactly as sent.';
    else if (r.status === 'ok') verdict = 'Wrong data delivered: ' + (r.data || '(nothing)') + ' instead of ' + (data || '(nothing)') + '. Bit stuffing cannot notice changed bits. That is the job of CRC (Practical 3.4).';
    else if (r.status === 'six') verdict = 'Frame discarded: six 1s in a row inside the frame. Noise broke the stuffing pattern.';
    else if (r.status === 'noclose') verdict = 'Frame discarded: no closing flag was found.';
    else verdict = 'Frame discarded: the opening flag was damaged.';
    steps.push({ cap: '<b>' + (match ? 'Delivered.' : 'Problem.') + '</b> ' + verdict, ph: 'done' });

    const render = (i, st) => {
      keepAt = i;
      /* data row */
      $('#sim-drow').innerHTML = data.length ? data.split('').map((b, j) => cell(b, 'd' + (st.ph === 'send' && st.cur === j ? ' cur' : ''))).join('') : '<span class="dim">Empty data: the frame is just two flags.</span>';
      $('#sim-run').textContent = st.ph === 'send' ? st.run : '';
      /* frame row: flags, stuffed data; in the wire, receive and done phases every bit can be flipped */
      const fr = $('#sim-frow');
      if (st.ph === 'send') {
        fr.innerHTML = s.out.slice(0, st.upto).split('').map((b, j) => cell(b, (s.inserted.includes(j) ? 'es' : 'd') + (st.cur >= 0 && j >= st.upto - (st.add ? 2 : 1) ? ' cur' : ''))).join('') || '<span class="dim">Nothing sent yet.</span>';
      } else {
        const rx = st.rx || {};
        fr.innerHTML = got.split('').map((b, j) => {
          /* colour by what the sender put there; red if noise flipped it */
          let k = (j < 8 || j >= sent.length - 8) ? 'fl' : inner.has(j) ? 'es' : 'd';
          if (flips.has(j)) k = 'no';
          if (st.ph !== 'wire' && r.removed.includes(j) && (st.ph === 'done' || (rx.at !== undefined && j <= rx.at))) k += ' gone';
          if (rx.act === 'open' && j < 8) k += ' cur';
          if (rx.act === 'close' && j >= rx.at && j < rx.at + 8) k += ' cur';
          if (rx.at !== undefined && rx.act !== 'close' && j === rx.at) k += ' cur';
          if (st.ph === 'done' && r.close >= 0 && j >= r.close + 8) k += ' no';
          return cell(b, k, j);
        }).join('');
        $$('button', fr).forEach(btn => btn.addEventListener('click', () => {
          const j = +btn.dataset.i;
          if (flips.has(j)) flips.delete(j); else flips.add(j);
          build(true);
        }));
      }
      /* receiver row */
      const rr = $('#sim-rrow');
      if (st.ph === 'send' || st.ph === 'wire') rr.innerHTML = '<span class="dim">The receiver starts once the frame is on the wire.</span>';
      else {
        const sofar = st.ph === 'done' ? r.data : (st.rx.data !== undefined ? st.rx.data : '');
        rr.innerHTML = sofar ? sofar.split('').map(b => cell(b, st.ph === 'done' ? (match ? 'yes' : 'no') : 'd')).join('') : '<span class="dim">Nothing delivered yet.</span>';
      }
      const v = $('#sim-verdict');
      v.style.display = st.ph === 'done' ? 'block' : 'none';
      v.className = 'msg ' + (match ? 'ok' : 'bad');
      v.textContent = verdict;
      $('#sim-phase').textContent = st.ph === 'send' ? 'Sender is stuffing' : st.ph === 'wire' ? 'On the wire: tap a bit to add noise' : 'Receiver is reading';
    };
    const list = steps.map(x => Object.assign({ caption: x.cap }, x));
    const resume = arguments[0] === true;
    if (!stepper) stepper = new Stepper($('#lab-sim'), { steps: list, render: render });
    else stepper.setSteps(list, render);
    if (resume) stepper.go(rxStart - 1);
  }
  inData.addEventListener('input', () => { flips = new Set(); build(); });
  $('#sim-preset').addEventListener('change', e => { inData.value = e.target.value; flips = new Set(); build(); });
  $('#sim-clear').addEventListener('click', () => { flips = new Set(); build(true); });
  build();
})(this);
