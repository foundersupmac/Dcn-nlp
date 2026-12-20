/* Practical 3.3 · Parity checker: simple (even or odd) parity, then
   two-dimensional even parity that finds and corrects a single error.
   The logic at the top is pure and is also loaded by Node in
   tools/verify/dcn-p3-01-05.py to cross-check it against the C program. */
(function (root) {
  'use strict';

  /* ---------- logic ---------- */
  const ones = s => s.split('').filter(b => b === '1').length;
  /* even = true for even parity */
  function parityBit(data, even) {
    const odd = ones(data) % 2 === 1;
    return even ? (odd ? '1' : '0') : (odd ? '0' : '1');
  }
  function check(word, even) {
    const n = ones(word);
    return { ones: n, ok: even ? n % 2 === 0 : n % 2 === 1 };
  }
  /* 2D even parity: rows of equal length -> block of k+1 rows, each m+1 bits */
  function grid(rows) {
    const m = rows[0].length;
    const blk = rows.map(r => r + parityBit(r, true));
    let last = '';
    for (let c = 0; c <= m; c++) last += blk.map(r => r[c]).join('').split('').filter(b => b === '1').length % 2 ? '1' : '0';
    blk.push(last);
    return blk;
  }
  /* receiver: every row and column must be even */
  function checkGrid(blk) {
    const badRows = [], badCols = [];
    blk.forEach((r, i) => { if (ones(r) % 2) badRows.push(i); });
    for (let c = 0; c < blk[0].length; c++) if (ones(blk.map(r => r[c]).join('')) % 2) badCols.push(c);
    let verdict = 'detected', fix = null, corrected = blk.slice();
    if (!badRows.length && !badCols.length) verdict = 'clean';
    else if (badRows.length === 1 && badCols.length === 1) {
      verdict = 'fixed';
      fix = [badRows[0], badCols[0]];
      const r = corrected[fix[0]];
      corrected[fix[0]] = r.slice(0, fix[1]) + (r[fix[1]] === '1' ? '0' : '1') + r.slice(fix[1] + 1);
    }
    return { badRows, badCols, verdict, fix, corrected };
  }
  const ascii7 = ch => (ch.charCodeAt(0) & 127).toString(2).padStart(7, '0');

  const L = { ones, parityBit, check, grid, checkGrid, ascii7 };
  if (typeof module !== 'undefined' && module.exports) { module.exports = L; return; }
  root.Parity = L;

  /* ---------- page ---------- */
  const { $, $$, svg, Stepper, seg } = root.Cls;
  const flipAt = (s, i) => s.slice(0, i) + (s[i] === '1' ? '0' : '1') + s.slice(i + 1);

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
  const SV = $('#pa-svg'), keyEl = $('#pa-key');
  const box = (x, y, c, k, w) => {
    const g = svg('g', { class: 'cl ' + k }, SV);
    svg('rect', { x: x, y: y, width: w || 26, height: 26, rx: 4 }, g);
    svg('text', { x: x + (w || 26) / 2, y: y + 18, 'text-anchor': 'middle' }, g).textContent = c;
  };
  const label = (x, y, t, k) => { svg('text', { class: 'n-small cl-note ' + (k || ''), x: x, y: y }, SV).textContent = t; };
  /* one-dimensional picture: sent word and received word */
  function draw1D(st) {
    label(14, 34, 'SENT');
    st.sent.split('').forEach((b, i) => box(14 + i * 30, 42, b, i === 7 ? 'pb' : 'd'));
    if (st.sentNote) label(14, 86, st.sentNote);
    if (st.recv) {
      label(14, 124, 'RECEIVED');
      st.recv.split('').forEach((b, i) => box(14 + i * 30, 132, b, st.flips.includes(i) ? 'bad' : i === 7 ? 'pb' : 'd'));
      label(14, 176, st.recvNote, st.tone);
    }
  }
  /* two-dimensional picture: block with parity column and parity row */
  const ROWS2 = ['1100111', '1011101', '0111001', '0101001'];
  const BLK = grid(ROWS2);
  function draw2D(st) {
    const X = 58, Y = 22, C = 26;
    const blk = st.blk;
    blk.forEach((r, i) => {
      if (i >= st.rowsShown) return;
      label(8, Y + i * C + 17, i < 4 ? 'Row ' + (i + 1) : 'Parity', (st.badRows || []).includes(i) ? 'bad' : '');
      r.split('').forEach((b, c) => {
        if (c === 7 && !st.colP) return;
        let k = (i === 4 || c === 7) ? 'pb' : 'd';
        if ((st.flips || []).some(f => f[0] === i && f[1] === c)) k = 'bad';
        if (st.fixed && st.fixed[0] === i && st.fixed[1] === c) k = 'good';
        box(X + c * C, Y + i * C, b, k, 24);
      });
      if ((st.badRows || []).includes(i)) label(X + 8 * C + 4, Y + i * C + 17, 'odd', 'bad');
    });
    (st.badCols || []).forEach(c => label(X + c * C + 3, Y + 5 * C + 12, 'odd', 'bad'));
    if (st.note) label(8, 196, st.note, st.tone);
    if (st.note2) label(8, 212, st.note2, st.tone);
  }
  const K1 = [['wbase', 'Grey: data bit'], ['w3', 'Purple: parity bit']];
  const KB = K1.concat([['bad', 'Red: bit flipped by noise']]);
  const S = [
    { d1: { sent: '1100101' }, key: [['wbase', 'Grey: data bit']], count: '1s in the data: <b>4</b>' },
    { d1: { sent: '11001010', sentNote: 'Four 1s is already even, so the parity bit is 0' }, key: K1, count: 'Even parity bit: <b>0</b>' },
    { d1: { sent: '11001010', sentNote: 'Noise is about to flip one bit' }, key: K1, count: 'One bit flips. Caught? <b>?</b>' },
    { d1: { sent: '11001010', recv: '11101010', flips: [2], recvNote: 'Five 1s: odd. Error detected, discard', tone: 'bad' }, key: KB, count: 'Received 1s: <b style="color:var(--bad)">5</b>, odd' },
    { d1: { sent: '11001010', recv: '11101010', flips: [2], recvNote: 'Now a second bit will flip', tone: 'bad' }, key: KB, count: 'Two bits flip. Caught? <b>?</b>' },
    { d1: { sent: '11001010', recv: '11111010', flips: [2, 3], recvNote: 'Six 1s: even. Accepted, but the data is wrong!', tone: 'bad' }, key: KB, count: 'Missed: <b style="color:var(--bad)">2</b> errors cancel out' },
    { d2: { blk: BLK, rowsShown: 4, colP: true, note: 'Each row gets its own even parity bit' }, key: K1, count: 'Two-dimensional: 4 rows of 7 bits' },
    { d2: { blk: BLK, rowsShown: 5, colP: true, note: 'The parity row makes every column even' }, key: K1, count: 'Parity row added: <b>40</b> bits sent' },
    { d2: { blk: BLK, rowsShown: 5, colP: true, note: 'One bit will flip in row 2, column 3' }, key: K1, count: 'Which row and column fail? <b>?</b>' },
    { d2: { blk: [BLK[0], flipAt(BLK[1], 2)].concat(BLK.slice(2)), rowsShown: 5, colP: true, flips: [[1, 2]], badRows: [1], badCols: [2], note: 'Row 2 is odd and column 3 is odd', note2: 'They cross at one bit: that is the error', tone: 'bad' }, key: KB, count: 'Located: row <b>2</b>, column <b>3</b>' },
    { d2: { blk: BLK, rowsShown: 5, colP: true, fixed: [1, 2], note: 'Flip it back: the block is correct again', tone: 'good' }, key: K1.concat([['ok', 'Green: corrected bit']]), count: '<b style="color:var(--ok)">Corrected</b> without resending' },
    { d2: { blk: [BLK[0], flipAt(flipAt(BLK[1], 2), 4)].concat(BLK.slice(2)), rowsShown: 5, colP: true, flips: [[1, 2], [1, 4]], badCols: [2, 4], note: 'Two flips in one row: row 2 stays even', note2: 'Two columns fail but no row: detected, not located', tone: 'bad' }, key: KB, count: 'Detected, <b style="color:var(--bad)">not correctable</b>' }
  ];
  function drawScene(st) {
    while (SV.firstChild) SV.removeChild(SV.firstChild);
    if (st.d1) draw1D(Object.assign({ flips: [] }, st.d1)); else draw2D(st.d2);
    keyEl.innerHTML = st.key.map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
    $('#pa-count').innerHTML = st.count;
  }
  drawScene(S[0]);
  root.Path.scrolly($('#pa-scrolly'), i => drawScene(S[i]));

  /* ---------- simulator A: simple parity ---------- */
  const aData = $('#a-data'), aErr = $('#a-err');
  let even = true, aFlips = new Set(), aStep = null;
  const cellB = (b, k, i) => i === undefined ? '<span class="bit ' + k + '">' + b + '</span>'
    : '<button type="button" class="bit ' + k + '" data-i="' + i + '" aria-label="Flip bit ' + (i + 1) + '">' + b + '</button>';
  function buildA(resume) {
    const data = aData.value.trim();
    let msg = '';
    if (!/^[01]+$/.test(data)) msg = 'Type 1 to 16 bits of 0 and 1.';
    else if (data.length > 16) msg = 'Keep it to 16 bits.';
    aErr.style.display = msg ? 'block' : 'none';
    aErr.textContent = msg;
    if (msg) return;
    const p = parityBit(data, even);
    const sent = data + p;
    let got = sent;
    aFlips.forEach(i => { got = flipAt(got, i); });
    const rc = check(got, even);
    const kind = even ? 'even' : 'odd';
    const steps = [];
    let run = 0;
    steps.push({ caption: 'The sender counts the 1s in the data, one bit at a time.', ph: 's', cur: -1, run: 0 });
    data.split('').forEach((b, i) => {
      if (b === '1') run++;
      steps.push({ caption: 'Bit ' + (i + 1) + ' is <b>' + b + '</b>. 1s so far: <b>' + run + '</b>.', ph: 's', cur: i, run: run });
    });
    steps.push({ caption: 'The data has <b>' + run + '</b> 1s, which is ' + (run % 2 ? 'odd' : 'even') + '. For <b>' + kind + ' parity</b> the sender adds <b>' + p + '</b>, so the codeword has ' + ones(sent) + ' 1s.', ph: 'p' });
    steps.push({ caption: 'The codeword <b>' + sent + '</b> goes on the wire. <b>Tap any bit to flip it</b>, as noise would. Try one flip, then two.', ph: 'w' });
    steps.push({ caption: 'The receiver counts the 1s in the whole word: <b>' + rc.ones + '</b>, which is ' + (rc.ones % 2 ? 'odd' : 'even') + '. ' + kind[0].toUpperCase() + kind.slice(1) + ' parity expects ' + kind + '.', ph: 'r' });
    let verdict, tone;
    if (rc.ok && !aFlips.size) { verdict = 'Parity is right and nothing was flipped: accepted, correctly.'; tone = 'ok'; }
    else if (rc.ok) { verdict = 'Parity looks right, so the word is accepted, but ' + aFlips.size + ' bits were flipped. An even number of errors cancels out: simple parity misses it.'; tone = 'bad'; }
    else { verdict = 'Parity is wrong: error detected, the word is discarded. ' + aFlips.size + ' bit' + (aFlips.size > 1 ? 's were' : ' was') + ' flipped. Parity cannot say which bit.'; tone = 'bad'; }
    steps.push({ caption: '<b>Decision.</b> ' + verdict, ph: 'd' });
    const render = (i, st) => {
      $('#a-drow').innerHTML = data.split('').map((b, j) => cellB(b, 'd' + (st.cur === j ? ' cur' : ''))).join('');
      $('#a-count').textContent = st.ph === 's' ? st.run : ones(data);
      const w = $('#a-wrow');
      if (st.ph === 's') w.innerHTML = '<span class="dim">The parity bit is added after counting.</span>';
      else {
        const word = st.ph === 'p' ? sent : got;
        w.innerHTML = word.split('').map((b, j) => cellB(b, (aFlips.has(j) && st.ph !== 'p' ? 'no' : j === data.length ? 'pb' : 'd') + (st.ph === 'p' && j === data.length ? ' cur' : ''), st.ph === 'p' ? undefined : j)).join('');
        $$('button', w).forEach(btn => btn.addEventListener('click', () => {
          const j = +btn.dataset.i;
          if (aFlips.has(j)) aFlips.delete(j); else aFlips.add(j);
          buildA(true);
        }));
      }
      $('#a-rx').textContent = st.ph === 'r' || st.ph === 'd' ? rc.ones + ' (' + (rc.ones % 2 ? 'odd' : 'even') + ')' : '?';
      const v = $('#a-verdict');
      v.style.display = st.ph === 'd' ? 'block' : 'none';
      v.className = 'msg ' + tone;
      v.textContent = verdict;
    };
    if (!aStep) aStep = new Stepper($('#lab-a'), { steps: steps, render: render });
    else aStep.setSteps(steps, render);
    if (resume === true) aStep.go(steps.length - 3);
    $('#a-p').textContent = p;
    $('#a-n').textContent = aFlips.size;
  }
  aData.addEventListener('input', () => { aFlips = new Set(); buildA(); });
  seg($('#a-kind'), v => { even = v === 'even'; aFlips = new Set(); buildA(); })('even');
  $('#a-letter').addEventListener('input', e => {
    const v = e.target.value;
    if (v.length) { aData.value = ascii7(v[v.length - 1]); aFlips = new Set(); buildA(); }
  });
  $('#a-clear').addEventListener('click', () => { aFlips = new Set(); buildA(true); });

  /* ---------- simulator B: two-dimensional parity ---------- */
  const bText = $('#b-text'), bErr = $('#b-err');
  let bFlips = [], bStep = null;
  function buildB(resume) {
    const text = bText.value;
    let msg = '';
    if (!text.length) msg = 'Type 1 to 6 characters.';
    else if (text.length > 6) msg = 'Keep it to 6 characters so the grid fits.';
    else if (/[^\x20-\x7e]/.test(text)) msg = 'Use plain keyboard characters (ASCII).';
    bErr.style.display = msg ? 'block' : 'none';
    bErr.textContent = msg;
    if (msg) return;
    const rows = text.split('').map(ascii7);
    const k = rows.length, m = 7;
    const sent = grid(rows);
    const got = sent.slice();
    bFlips.forEach(([r, c]) => { got[r] = flipAt(got[r], c); });
    const res = checkGrid(got);
    const steps = [];
    steps.push({ caption: 'Each character becomes one row of 7 bits (its ASCII code). ' + k + ' rows of ' + m + ' bits.', ph: 'data' });
    rows.forEach((r, i) => steps.push({ caption: 'Row ' + (i + 1) + ' (' + text[i].replace(' ', 'space') + ') has <b>' + ones(r) + '</b> 1s, so its even parity bit is <b>' + sent[i][m] + '</b>.', ph: 'rowp', upto: i }));
    steps.push({ caption: 'The parity row: each bit makes its <b>column</b> even. The corner bit checks the parity column too. <b>' + ((k + 1) * (m + 1)) + '</b> bits are sent for ' + (k * m) + ' data bits.', ph: 'colp' });
    steps.push({ caption: 'The block is on the wire. <b>Tap any bit to flip it</b>. Try one flip, then two in the same row, then four at the corners of a rectangle.', ph: 'wire' });
    steps.push({ caption: 'The receiver checks every row. ' + (res.badRows.length ? 'Odd rows: <b>' + res.badRows.map(r => r === k ? 'parity row' : 'row ' + (r + 1)).join(', ') + '</b>.' : 'Every row is even.'), ph: 'rows' });
    steps.push({ caption: 'Then every column. ' + (res.badCols.length ? 'Odd columns: <b>' + res.badCols.map(c => c === m ? 'parity column' : 'column ' + (c + 1)).join(', ') + '</b>.' : 'Every column is even.'), ph: 'cols' });
    let verdict, tone;
    if (res.verdict === 'clean' && !bFlips.length) { verdict = 'All rows and columns are even. No error, and none happened.'; tone = 'ok'; }
    else if (res.verdict === 'clean') { verdict = 'All rows and columns are even, so the block is accepted, but ' + bFlips.length + ' bits were flipped. These flips form a pattern that 2D parity cannot see.'; tone = 'bad'; }
    else if (res.verdict === 'fixed') {
      const right = bFlips.length === 1 && bFlips[0][0] === res.fix[0] && bFlips[0][1] === res.fix[1];
      verdict = 'One odd row and one odd column cross at row ' + (res.fix[0] + 1) + ', column ' + (res.fix[1] + 1) + '. The receiver flips that bit: ' + (right ? 'the error is corrected.' : 'but more than one bit was flipped, so this "correction" makes the data wrong.');
      tone = right ? 'ok' : 'bad';
    } else { verdict = 'Error detected, but the odd rows and columns do not point to one bit. The receiver asks for the data again.'; tone = 'bad'; }
    steps.push({ caption: '<b>Decision.</b> ' + verdict, ph: 'done' });
    const PH = ['data', 'rowp', 'colp', 'wire', 'rows', 'cols', 'done'];
    const render = (i, st) => {
      const at = PH.indexOf(st.ph);
      const host = $('#b-grid');
      host.style.gridTemplateColumns = '46px repeat(' + (m + 1) + ', 26px) 30px';
      const showRx = at >= 3;
      const blk = showRx ? got : sent;
      let h = '<span></span>';
      for (let c = 0; c <= m; c++) h += '<span class="gh">' + (c === m ? 'P' : c + 1) + '</span>';
      h += '<span></span>';
      for (let r = 0; r <= k; r++) {
        const isP = r === k;
        if (isP && at < 2) break;
        const badR = at >= 4 && res.badRows.includes(r);
        h += '<span class="gl' + (badR ? ' gbad' : '') + '">' + (isP ? 'Parity' : esc1(text[r]) + ' · ' + (r + 1)) + '</span>';
        for (let c = 0; c <= m; c++) {
          const parityCell = isP || c === m;
          if (c === m && !isP && at < 1) { h += '<span></span>'; continue; }
          if (c === m && !isP && at === 1 && r > st.upto) { h += '<span class="bit pb gq">?</span>'; continue; }
          const flipped = bFlips.some(f => f[0] === r && f[1] === c);
          let cls = parityCell ? 'pb' : 'd';
          if (showRx && flipped) cls = 'no';
          if (at === 6 && res.verdict === 'fixed' && res.fix[0] === r && res.fix[1] === c) cls = tone === 'ok' ? 'yes' : 'no';
          if (at === 1 && r === st.upto && c === m) cls += ' cur';
          if (at === 2 && isP) cls += ' cur';
          const b = at === 6 && res.verdict === 'fixed' ? res.corrected[r][c] : blk[r][c];
          h += showRx ? '<button type="button" class="bit ' + cls + '" data-r="' + r + '" data-c="' + c + '" aria-label="Flip row ' + (r + 1) + ' column ' + (c + 1) + '">' + b + '</button>' : '<span class="bit ' + cls + '">' + b + '</span>';
        }
        h += '<span class="gm' + (badR ? ' gbad' : '') + '">' + (badR ? 'odd' : at >= 4 ? 'even' : '') + '</span>';
      }
      if (at >= 5) {
        h += '<span></span>';
        for (let c = 0; c <= m; c++) h += '<span class="gm' + (res.badCols.includes(c) ? ' gbad' : '') + '">' + (res.badCols.includes(c) ? 'odd' : 'even') + '</span>';
        h += '<span></span>';
      }
      host.innerHTML = h;
      $$('button', host).forEach(btn => btn.addEventListener('click', () => {
        const r = +btn.dataset.r, c = +btn.dataset.c;
        const j = bFlips.findIndex(f => f[0] === r && f[1] === c);
        if (j >= 0) bFlips.splice(j, 1); else bFlips.push([r, c]);
        buildB(true);
      }));
      const v = $('#b-verdict');
      v.style.display = at === 6 ? 'block' : 'none';
      v.className = 'msg ' + tone;
      v.textContent = verdict;
    };
    if (!bStep) bStep = new Stepper($('#lab-b'), { steps: steps, render: render });
    else bStep.setSteps(steps, render);
    if (resume === true) bStep.go(steps.length - 4);
    $('#b-n').textContent = bFlips.length;
    $('#b-bits').textContent = (k + 1) * (m + 1);
  }
  function esc1(c) { return c === ' ' ? '␣' : c.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  bText.addEventListener('input', () => { bFlips = []; buildB(); });
  $('#b-clear').addEventListener('click', () => { bFlips = []; buildB(true); });
  buildB();
})(this);
