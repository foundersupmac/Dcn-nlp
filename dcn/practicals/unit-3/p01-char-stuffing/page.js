/* Practical 3.1 · Character (byte) stuffing and destuffing.
   The logic at the top is pure and is also loaded by Node in
   tools/verify/dcn-p3-01-05.py to cross-check it against the C program. */
(function (root) {
  'use strict';

  /* ---------- logic ---------- */
  /* Sender. Returns the frame as a list of {ch, kind, src}:
     kind 'flag' (added FLAG), 'esc' (added ESC) or 'data' (a data byte, src = its index).
     forget = true models a sender that does not stuff. */
  function stuff(data, flag, esc, forget) {
    const frame = [{ ch: flag, kind: 'flag', src: -1 }];
    let added = 0;
    for (let i = 0; i < data.length; i++) {
      const c = data[i];
      if (!forget && (c === flag || c === esc)) { frame.push({ ch: esc, kind: 'esc', src: i }); added++; }
      frame.push({ ch: c, kind: 'data', src: i });
    }
    frame.push({ ch: flag, kind: 'flag', src: -1 });
    return { frame: frame, added: added, text: frame.map(f => f.ch).join('') };
  }

  /* Receiver. frame is a string. Returns status 'ok', 'noopen', 'noclose' or 'badesc',
     the delivered data, the index of the closing FLAG (end), the bytes left after it,
     and one step per decision so the page can replay it. */
  function destuff(frame, flag, esc) {
    const steps = [];
    let data = '';
    if (!frame.length || frame[0] !== flag) {
      steps.push({ at: 0, len: 1, act: 'noopen', data: '' });
      return { status: 'noopen', data: '', end: -1, left: 0, steps: steps };
    }
    steps.push({ at: 0, len: 1, act: 'open', data: '' });
    let i = 1;
    while (i < frame.length) {
      const c = frame[i];
      if (c === esc) {
        if (i + 1 >= frame.length) {
          steps.push({ at: i, len: 1, act: 'badesc', data: data });
          return { status: 'badesc', data: data, end: -1, left: 0, steps: steps };
        }
        data += frame[i + 1];
        steps.push({ at: i, len: 2, act: 'esc', ch: frame[i + 1], data: data });
        i += 2;
      } else if (c === flag) {
        steps.push({ at: i, len: 1, act: 'close', data: data });
        return { status: 'ok', data: data, end: i, left: frame.length - i - 1, steps: steps };
      } else {
        data += c;
        steps.push({ at: i, len: 1, act: 'keep', ch: c, data: data });
        i++;
      }
    }
    steps.push({ at: frame.length - 1, len: 0, act: 'noclose', data: data });
    return { status: 'noclose', data: data, end: -1, left: 0, steps: steps };
  }

  const L = { stuff, destuff };
  if (typeof module !== 'undefined' && module.exports) { module.exports = L; return; }
  root.CharStuff = L;

  /* ---------- page ---------- */
  const { $, $$, svg, Stepper, seg } = root.Cls;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const show = c => c === ' ' ? '␣' : c;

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

  /* ---------- scroll scene: one order, start to finish ---------- */
  const SV = $('#cs-svg');
  const keyEl = $('#cs-key');
  const CW = 23, GAP = 2, X0 = 12;
  const ROWS = [['SENDER DATA', 44], ['ON THE WIRE', 118], ['RECEIVER GETS', 192]];
  const KEYS = {
    data: [['wbase', 'Grey box: a data byte']],
    flag: [['w1', 'Blue: FLAG byte ~ marks a frame edge'], ['wbase', 'Grey: data byte']],
    cut: [['w1', 'Blue: FLAG'], ['bad', 'Red: wrongly cut or lost bytes']],
    esc: [['w1', 'Blue: FLAG'], ['w2', 'Orange: ESC } added by the sender'], ['wbase', 'Grey: data byte']],
    recv: [['w1', 'Blue: FLAG'], ['w2', 'Orange: ESC, dropped by the receiver'], ['ok', 'Green: delivered data']],
    done: [['ok', 'Green: delivered exactly as sent'], ['w2', 'Orange: overhead bytes']]
  };
  function cells(spec) { return spec.split('').map(c => [c, 'd']); }
  function drawScene(st) {
    while (SV.firstChild) SV.removeChild(SV.firstChild);
    ROWS.forEach(([t, y], r) => {
      svg('text', { class: 'n-small', x: X0, y: y - 8 }, SV).textContent = t;
      const row = st.rows[r] || [];
      row.forEach(([c, k], i) => {
        const g = svg('g', { class: 'cl ' + k }, SV);
        svg('rect', { x: X0 + i * (CW + GAP), y: y, width: CW, height: 28, rx: 5 }, g);
        svg('text', { x: X0 + i * (CW + GAP) + CW / 2, y: y + 19, 'text-anchor': 'middle' }, g).textContent = show(c);
        if (k.indexOf('gone') >= 0) svg('line', { class: 'strike', x1: X0 + i * (CW + GAP) + 3, y1: y + 25, x2: X0 + i * (CW + GAP) + CW - 3, y2: y + 3 }, g);
      });
      if (st.notes && st.notes[r]) {
        const n = svg('text', { class: 'n-small cl-note ' + (st.notes[r][1] || ''), x: X0, y: y + 44 }, SV);
        n.textContent = st.notes[r][0];
      }
    });
    keyEl.innerHTML = (st.key || []).map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
    $('#cs-count').innerHTML = st.count;
  }
  const D = 'Silk~Red}5';
  const dataRow = cells(D);
  const naive = [['~', 'fl']].concat(cells(D), [['~', 'fl']]);
  const naiveCut = naive.map((c, i) => i === 0 || i === 5 ? [c[0], 'fl'] : i > 5 ? [c[0], 'bad'] : c);
  const oneEsc = [['~', 'fl']].concat(cells('Silk'), [['}', 'es']], cells('~Red}5'), [['~', 'fl']]);
  const full = [['~', 'fl']].concat(cells('Silk'), [['}', 'es']], cells('~Red'), [['}', 'es']], cells('}5'), [['~', 'fl']]);
  const fullRead = full.map(c => c[1] === 'es' ? [c[0], 'es gone'] : c);
  const good = cells(D).map(c => [c[0], 'good']);
  const S = [
    { rows: [dataRow], key: KEYS.data, count: 'Data: <b>10</b> bytes', notes: [['One order line from Meera’s billing app']] },
    { rows: [dataRow, naive], key: KEYS.flag, count: 'Frame: <b>12</b> bytes, no stuffing yet', notes: [null, ['FLAG at the start and at the end']] },
    { rows: [dataRow, naive], key: KEYS.flag, count: 'Where does the receiver stop? <b>?</b>' },
    { rows: [dataRow, naiveCut, cells('Silk').map(c => [c[0], 'bad'])], key: KEYS.cut, count: 'Delivered: <b style="color:var(--bad)">Silk</b>, the rest is lost', notes: [null, ['The ~ inside the data looks like the end FLAG', 'bad'], ['Wrong order: "Silk" only', 'bad']] },
    { rows: [dataRow, oneEsc], key: KEYS.esc, count: 'ESC added before the data ~', notes: [null, ['} in front means: the next byte is data']] },
    { rows: [dataRow, oneEsc], key: KEYS.esc, count: 'The data also holds a } : <b>?</b>' },
    { rows: [dataRow, full], key: KEYS.esc, count: 'Frame: <b>14</b> bytes = 10 data + 2 ESC + 2 FLAG', notes: [null, ['Escape the escape: } becomes }}']] },
    { rows: [dataRow, fullRead, cells('Silk~Red}5').map(c => [c[0], 'good'])], key: KEYS.recv, count: 'Receiver drops each ESC, keeps the next byte', notes: [null, ['Struck out: ESC bytes the receiver drops']] },
    { rows: [dataRow, full, good], key: KEYS.done, count: 'Delivered: <b style="color:var(--ok)">Silk~Red}5</b>', notes: [null, null, ['Same 10 bytes as the sender had', 'good']] },
    { rows: [cells('~~~'), [['~', 'fl'], ['}', 'es'], ['~', 'd'], ['}', 'es'], ['~', 'd'], ['}', 'es'], ['~', 'd'], ['~', 'fl']]], key: KEYS.esc, count: 'Worst case: <b>2n + 2</b> bytes', notes: [['n = 3 bytes, all FLAGs'], ['3 data + 3 ESC + 2 FLAG = 8 bytes']] }
  ];
  drawScene(S[0]);
  root.Path.scrolly($('#cs-scrolly'), i => drawScene(S[i]));

  /* ---------- simulator ---------- */
  const inData = $('#sim-data'), inFlag = $('#sim-flag'), inEsc = $('#sim-esc');
  const errEl = $('#sim-err');
  let forget = false, stepper = null;
  const cellHtml = (c, k, extra) => '<span class="bit ' + k + (extra || '') + '">' + esc(show(c)) + '</span>';

  function build() {
    const data = inData.value, flag = inFlag.value, escc = inEsc.value;
    let msg = '';
    if (flag.length !== 1 || escc.length !== 1) msg = 'FLAG and ESC must each be exactly one character.';
    else if (flag === escc) msg = 'FLAG and ESC must be two different characters.';
    else if (data.length > 24) msg = 'Keep the data to 24 characters so it fits on a phone.';
    errEl.style.display = msg ? 'block' : 'none';
    errEl.textContent = msg;
    if (msg) return;

    const s = stuff(data, flag, escc, forget);
    const r = destuff(s.text, flag, escc);
    const match = r.status === 'ok' && r.data === data && r.left === 0;
    $('#ro-d').textContent = data.length;
    $('#ro-e').textContent = s.added;
    $('#ro-f').textContent = s.frame.length;
    $('#ro-o').textContent = data.length ? Math.round((s.frame.length - data.length) / data.length * 100) + '%' : 'n/a';

    /* steps: sender builds the frame, then the receiver reads it */
    const steps = [];
    const name = c => c === flag ? 'FLAG' : 'ESC';
    steps.push({ cap: 'The sender starts the frame with the FLAG byte <b>' + esc(flag) + '</b>.', from: 0, upto: 1, cur: -1 });
    let k = 1;
    for (let i = 0; i < data.length; i++) {
      const c = data[i], special = c === flag || c === escc, from = k;
      let cap;
      if (special && !forget) { k += 2; cap = 'Data byte <b>' + esc(show(c)) + '</b> is the ' + name(c) + ' character, so the sender puts an ESC <b>' + esc(escc) + '</b> in front of it, then copies it.'; }
      else if (special) { k += 1; cap = 'Data byte <b>' + esc(show(c)) + '</b> is the ' + name(c) + ' character, but this sender <b>forgets to stuff</b>. It copies the byte as it is.'; }
      else { k += 1; cap = 'Data byte <b>' + esc(show(c)) + '</b> is ordinary data. Copy it.'; }
      steps.push({ cap: cap, from: from, upto: k, cur: i });
    }
    steps.push({ cap: 'The sender closes the frame with a FLAG. The frame has <b>' + s.frame.length + '</b> bytes: ' + data.length + ' data, ' + s.added + ' ESC, 2 FLAG.', from: k, upto: k + 1, cur: -1 });
    r.steps.forEach(st => {
      let cap;
      if (st.act === 'open') cap = 'Now the receiver. It sees the opening FLAG: a frame starts here.';
      else if (st.act === 'keep') cap = 'Byte <b>' + esc(show(st.ch)) + '</b> is data. Keep it.';
      else if (st.act === 'esc') cap = 'Byte <b>' + esc(escc) + '</b> is ESC. Drop it and keep the next byte <b>' + esc(show(st.ch)) + '</b> as data' + (st.ch === flag || st.ch === escc ? ', even though it is the ' + name(st.ch) + ' character.' : '.');
      else if (st.act === 'close') cap = 'A FLAG with no ESC in front: the frame ends here.' + (r.left ? ' But <b>' + r.left + '</b> more byte' + (r.left > 1 ? 's are' : ' is') + ' still on the line, shown in red.' : '');
      else if (st.act === 'noclose') cap = 'The bytes ran out and no closing FLAG came. The receiver cannot tell where the frame ends.';
      else if (st.act === 'badesc') cap = 'The frame ends straight after an ESC. That is a broken frame.';
      else cap = 'The first byte is not FLAG, so no frame starts here.';
      steps.push({ cap: cap, rx: st, from: -1, upto: s.frame.length });
    });
    steps.push({ final: true, from: -1, upto: s.frame.length, cap: match
      ? '<b>Delivered.</b> The receiver has exactly the data that was sent. Stuffing let the frame carry FLAG and ESC bytes safely.'
      : '<b>Wrong delivery.</b> The receiver handed up "' + esc(r.data) + '" instead of "' + esc(data) + '".' + (forget ? ' Without stuffing, a data byte that looks like FLAG or ESC confuses the receiver.' : '') });

    const escAt = new Set(r.steps.filter(x => x.act === 'esc').map(x => x.at));
    const render = (i, st) => {
      const rx = st.rx, recvPhase = !!(rx || st.final);
      /* data row: the byte being copied is outlined */
      $('#sim-drow').innerHTML = data.length
        ? data.split('').map((c, j) => cellHtml(c, (c === flag || c === escc) ? 'd sp' : 'd', st.cur === j ? ' cur' : '')).join('')
        : '<span class="dim">Empty data: the frame is just two FLAGs.</span>';
      /* frame row */
      const readTo = rx ? rx.at + rx.len : st.final ? s.frame.length : -1;
      $('#sim-frow').innerHTML = s.frame.slice(0, st.upto).map((f, j) => {
        let cls = f.kind === 'flag' ? 'fl' : f.kind === 'esc' ? 'es' : (f.ch === flag || f.ch === escc) ? 'd sp' : 'd';
        let extra = '';
        if (!recvPhase && j >= st.from) extra = ' cur';
        if (rx && j >= rx.at && j < rx.at + Math.max(rx.len, 1)) extra = ' cur';
        if (recvPhase && escAt.has(j) && j < readTo) extra += ' gone';
        if (recvPhase && r.end >= 0 && j > r.end && (st.final || rx.act === 'close')) extra += ' no';
        return cellHtml(f.ch, cls, extra);
      }).join('');
      /* received row */
      const got = rx ? rx.data : st.final ? r.data : null;
      const rr = $('#sim-rrow');
      if (got === null) rr.innerHTML = '<span class="dim">The receiver starts once the frame is sent.</span>';
      else if (!got.length) rr.innerHTML = '<span class="dim">Nothing delivered yet.</span>';
      else rr.innerHTML = got.split('').map(c => cellHtml(c, st.final ? (match ? 'yes' : 'no') : 'd')).join('');
      const v = $('#sim-verdict');
      v.style.display = st.final ? 'block' : 'none';
      v.className = 'msg ' + (match ? 'ok' : 'bad');
      v.textContent = match ? 'Delivered "' + data + '" exactly as sent.' : 'Wrong: delivered "' + r.data + '" instead of "' + data + '".';
      $('#sim-phase').textContent = recvPhase ? 'Receiver is reading' : 'Sender is building';
    };
    const st2 = steps.map(x => Object.assign({ caption: x.cap }, x));
    if (!stepper) stepper = new Stepper($('#lab-sim'), { steps: st2, render: render });
    else stepper.setSteps(st2, render);
  }
  [inData, inFlag, inEsc].forEach(e => e.addEventListener('input', build));
  seg($('#sim-mode'), v => { forget = v === 'forget'; build(); })('stuff');
  const PRESETS = [['Silk~Red}5', '~', '}'], ['Hi~}', '~', '}'], ['~~~', '~', '}'], ['A#B/C', '#', '/'], ['Rs 1250', '~', '}']];
  $('#sim-preset').addEventListener('change', e => {
    const p = PRESETS[+e.target.value] || PRESETS[0];
    inData.value = p[0]; inFlag.value = p[1]; inEsc.value = p[2]; build();
  });
})(this);
