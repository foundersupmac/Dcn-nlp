/* L15 Flow control, buffering, multiplexing: sliding window scene, buffer and
   credit scene, multiplexing scene, Go-Back-N / Selective Repeat simulator,
   utilisation calculator */
(function () {
  const { svg, $, seg } = window.Cls;
  const keyHTML = list => (list || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (parent, cls, x, y, t, anchor, style) => {
    const e = svg('text', { class: cls, x, y, 'text-anchor': anchor || 'middle' }, parent);
    if (style) e.setAttribute('style', style);
    e.textContent = t; return e;
  };
  const halo = 'paint-order:stroke;stroke:var(--panel);stroke-width:3px';

  /* ---------- shared model: one burst per round ---------- */
  function simulate(proto, N, W, lost) {
    const acked = new Array(N).fill(false);
    const lostOnce = new Set(lost >= 0 && lost < N ? [lost] : []);
    const rounds = [];
    let base = 0, total = 0, guard = 0;
    while (base < N && guard++ < 200) {
      const row = [];
      let gap = false;
      for (let i = base; i < Math.min(base + W, N); i++) {
        if (proto === 'SR' && acked[i]) continue;
        total++;
        if (lostOnce.has(i)) { lostOnce.delete(i); row.push({ i, st: 'lost' }); gap = true; continue; }
        if (gap) {
          if (proto === 'GBN') row.push({ i, st: 'disc' });
          else { acked[i] = true; row.push({ i, st: 'buf' }); }
        } else { acked[i] = true; row.push({ i, st: 'ok' }); }
      }
      rounds.push(row);
      while (base < N && acked[base]) base++;
    }
    return { rounds, total, resent: total - N };
  }
  const limits = m => ({ GBN: Math.pow(2, m) - 1, SR: Math.pow(2, m - 1) });
  function util(Bmbps, rttMs, bits, W) {
    const tt = bits / (Bmbps * 1000);          /* ms */
    const a = (rttMs / 2) / tt;
    const need = 1 + 2 * a;
    const U = Math.min(1, W / need);
    return { tt, a, need, U, thr: U * Bmbps, bdp: Bmbps * 1e6 * rttMs / 1000 };
  }

  /* ================= Scene 1: sliding window ================= */
  const SV1 = $('#sw');
  const CW = 20, GAP = 2, X0 = 4, NC = 16;
  const cx = i => X0 + i * (CW + GAP);
  const ROWS = { S: 30, X: 92, R: 150 };
  const rowLab = {};
  [['S', 'Sender'], ['X', 'Sent again'], ['R', 'Receiver']].forEach(([k, t]) => {
    rowLab[k] = txt(SV1, 'n-label', X0, ROWS[k] - 7, t, 'start', 'font-weight:700');
  });
  const cells = { S: [], X: [], R: [] };
  Object.keys(ROWS).forEach(k => {
    for (let i = 0; i < NC; i++) {
      const g = svg('g', {}, SV1);
      const r = svg('rect', { class: 'cell', x: cx(i), y: ROWS[k], width: CW, height: 26, rx: 4 }, g);
      const t = txt(g, 'ctext', cx(i) + CW / 2, ROWS[k] + 14, '');
      const s = txt(g, 'cidx', cx(i) + CW / 2, ROWS[k] + 23, String(i));
      cells[k].push({ g, r, t, s });
    }
  });
  const dyn1 = svg('g', {}, SV1);
  function swRender(st) {
    clear(dyn1);
    Object.keys(ROWS).forEach(k => {
      const show = k !== 'X' || st.X;
      rowLab[k].style.display = show ? '' : 'none';
      const spec = st[k] || {};
      cells[k].forEach((c, i) => {
        c.g.style.display = show && i < (st.n || NC) ? '' : 'none';
        const cls = spec[i] || '';
        c.r.setAttribute('class', 'cell' + (cls ? ' c-' + cls : ''));
        c.t.textContent = (k === 'X' && !cls) ? '' : String(i % (st.mod || 8));
        if (st.q && st.q[k] === i) c.t.textContent = '?';
      });
    });
    (st.win || []).forEach(w => {
      svg('rect', { class: w.r ? 'winr' : 'winb', x: cx(w.a) - 2, y: ROWS[w.row] - 3, width: (w.b - w.a + 1) * (CW + GAP) + 2, height: 32, rx: 5 }, dyn1);
      if (w.t) txt(dyn1, 'side on', cx(w.a) - 2, ROWS[w.row] + 42, w.t, 'start', w.r ? 'fill:var(--w3);font-weight:700' : '');
    });
    if (st.bar) {
      const [busy, tot, lab] = st.bar, u = 330 / tot;
      txt(dyn1, 'n-small', 12, 196, lab, 'start');
      for (let j = 0; j < tot; j++)
        svg('rect', { class: 'cell' + (j < busy ? ' c-sent' : ''), x: 12 + j * u, y: 202, width: u - 1.5, height: 14, rx: 2 }, dyn1);
    }
    (st.notes || []).forEach((n, j) => txt(dyn1, 'note' + (n.b ? ' b' : ''), 180, 236 + j * 13 - ((st.notes.length - 1) * 6), n.t, 'middle', n.c ? 'fill:var(--' + n.c + ');font-weight:700' : ''));
  }
  const rng = (a, b, v) => { const o = {}; for (let i = a; i <= b; i++) o[i] = v; return o; };
  const mix = (...xs) => Object.assign({}, ...xs);
  const KS = ['w1', 'Blue: sent, waiting for an ack'], KOK = ['ok', 'Green: acknowledged or delivered'],
    KL = ['bad', 'Red: lost or wrongly accepted'], KD = ['w2', 'Orange dashed: arrived but thrown away', 1],
    KB = ['w3', 'Purple: kept out of order'], KW = ['signal', 'Blue frame: sender window'];
  const S1 = [
    { n: 8, S: rng(0, 7, 'sent'), R: mix(rng(0, 3, 'del'), rng(4, 7, 'lost')), win: [{ row: 'R', a: 0, b: 3, r: 1, t: 'Receiver buffer: room for 4' }],
      notes: [{ t: '8 sent, room for 4: four orders overflow', c: 'bad' }], key: [KS, KOK, KL, ['w3', 'Purple dashed: receiver buffer', 1]], count: '<b>4 lost</b> to overflow' },
    { n: 8, S: { 0: 'sent' }, win: [{ row: 'S', a: 0, b: 0, t: 'W = 1' }], bar: [1, 21, 'Line busy 1 ms of every 21 ms'],
      notes: [{ t: 'Busy 1 / 21 ≈ 4.8%', b: 1 }], key: [KS, KW], count: 'Stop-and-wait: <b>4.8%</b>' },
    { n: 10, S: rng(0, 6, 'sent'), win: [{ row: 'S', a: 0, b: 6, t: 'W = 7 in flight' }], bar: [7, 21, 'Line busy 7 ms of every 21 ms'],
      notes: [{ t: 'Busy 7 / 21 ≈ 33%', b: 1 }], key: [KS, KW], count: 'W = 7: <b>33%</b>' },
    { n: 12, S: mix(rng(0, 1, 'ack'), rng(2, 8, 'sent')), R: rng(0, 1, 'del'), win: [{ row: 'S', a: 2, b: 8, t: 'Window slid right by 2' }],
      notes: [{ t: 'Acks for 0 and 1: frames 7 and 8 may go' }], key: [KS, KOK, KW], count: 'Window <b>slides</b>' },
    { n: 16, S: mix(rng(0, 7, 'ack'), { 8: 'hi' }, rng(9, 10, 'sent')), R: rng(0, 7, 'del'), win: [{ row: 'S', a: 8, b: 14, t: 'Frame 8 carries number 0 again' }],
      notes: [{ t: '3 bits: numbers 0 to 7, then 0 again' }], key: [KS, KOK, ['story', 'Orange: number 0 used a second time']], count: 'm = 3: <b>0 to 7</b>' },
    { n: 10, S: mix(rng(0, 1, 'ack'), { 2: 'lost' }, rng(3, 6, 'sent')), R: mix(rng(0, 1, 'del'), { 2: 'lost' }, rng(3, 6, 'sent')), win: [{ row: 'S', a: 2, b: 8 }],
      q: {}, notes: [{ t: 'Frame 2 lost. What happens to 3, 4, 5, 6?' }], key: [KS, KOK, KL], count: 'Go-Back-N: <b>?</b>' },
    { n: 10, X: rng(2, 6, 'sent'), S: mix(rng(0, 1, 'ack'), { 2: 'lost' }, rng(3, 6, 'sent')), R: mix(rng(0, 1, 'del'), { 2: 'lost' }, rng(3, 6, 'disc')), win: [{ row: 'R', a: 2, b: 2, r: 1, t: 'Receiver window = 1' }],
      notes: [{ t: 'Resent: 2, 3, 4, 5, 6 (5 frames)', b: 1 }], key: [KS, KOK, KL, KD], count: 'Go-Back-N: <b>5 resent</b>' },
    { n: 10, X: { 2: 'sent' }, S: mix(rng(0, 1, 'ack'), { 2: 'lost' }, rng(3, 6, 'ack')), R: mix(rng(0, 1, 'del'), { 2: 'lost' }, rng(3, 6, 'buf')), win: [{ row: 'R', a: 2, b: 8, r: 1, t: 'Receiver window keeps 3 to 6' }],
      notes: [{ t: 'Resent: only 2 (1 frame)', b: 1 }], key: [KS, KOK, KL, KB], count: 'Selective Repeat: <b>1 resent</b>' },
    { n: 10, X: { 0: 'hi' }, S: rng(0, 7, 'sent'), R: mix(rng(0, 7, 'del'), { 8: 'hi' }), q: { R: 8 }, win: [{ row: 'S', a: 0, b: 7, t: 'W = 8 (too big?)' }],
      notes: [{ t: 'All 8 acks lost. Old frame 0 is sent again.' }, { t: 'The receiver now expects number 0 for frame 8.' }], key: [KS, KOK, ['story', 'Orange: two frames with number 0']], count: 'Old 0 or new 0?' },
    { n: 10, X: { 0: 'hi' }, S: rng(0, 7, 'sent'), R: mix(rng(0, 7, 'del'), { 8: 'lost' }), win: [{ row: 'S', a: 0, b: 7 }],
      notes: [{ t: 'Old frame 0 accepted as new frame 8: a duplicate', c: 'bad' }, { t: 'GBN W ≤ 2^m − 1 = 7   ·   SR W ≤ 2^(m−1) = 4', b: 1 }], key: [KS, KOK, KL], count: 'GBN ≤ <b>7</b>, SR ≤ <b>4</b>' },
    { n: 16, S: rng(0, 15, 'sent'), win: [{ row: 'S', a: 0, b: 15, t: '20 frames in the pipe; 16 shown' }], bar: [21, 21, 'W = 21: busy all 21 ms'],
      notes: [{ t: '10⁶ × 0.02 = 20,000 bits = 20 frames', b: 1 }], mod: 32, key: [KS, KW], count: '1 + 2a = <b>21</b>' }
  ];
  Path.scrolly($('#sw-scrolly'), i => {
    const s = S1[i] || S1[0];
    swRender(s);
    $('#sw-key').innerHTML = keyHTML(s.key);
    $('#sw-count').innerHTML = s.count;
  });

  /* ================= Scene 2: buffers and credits ================= */
  const SV2 = $('#buf');
  const dyn2 = svg('g', {}, SV2);
  const xA = 80, xB = 280;
  function arrow(g, m) {
    const x1 = m.f === 'A' ? xA : xB, x2 = m.f === 'A' ? xB : xA;
    let ex = x2, ey = m.y2;
    if (m.lost) { ex = x1 + (x2 - x1) * 0.55; ey = m.y1 + (m.y2 - m.y1) * 0.55; }
    const c = m.c || 'w1';
    svg('line', { class: 'link ' + c, x1, y1: m.y1, x2: ex, y2: ey }, g);
    if (m.lost) {
      svg('line', { class: 'xmark', x1: ex - 6, y1: ey - 6, x2: ex + 6, y2: ey + 6 }, g);
      svg('line', { class: 'xmark', x1: ex + 6, y1: ey - 6, x2: ex - 6, y2: ey + 6 }, g);
    } else {
      const L = Math.hypot(ex - x1, ey - m.y1), ux = (ex - x1) / L, uy = (ey - m.y1) / L;
      const p = [[ex, ey], [ex - 9 * ux - 4 * uy, ey - 9 * uy + 4 * ux], [ex - 9 * ux + 4 * uy, ey - 9 * uy - 4 * ux]];
      svg('polygon', { class: 'ah ' + c, points: p.map(q => q.join(',')).join(' ') }, g);
    }
    txt(g, 'mlab', (x1 + ex) / 2, (m.y1 + ey) / 2 - 4, m.t, 'middle', halo);
  }
  function side(g, n) {
    const t = txt(g, 'side' + (n.on ? ' on' : ''), n.s === 'A' ? xA - 6 : xB + 6, n.y, n.t, n.s === 'A' ? 'end' : 'start');
    if (n.bad) t.setAttribute('style', 'fill:var(--bad);font-weight:700');
  }
  const M = {
    req: { f: 'A', y1: 34, y2: 52, t: 'request 8 buffers', c: 'w1' },
    g4: { f: 'B', y1: 58, y2: 76, t: 'buf = 4', c: 'w2' },
    d03: { f: 'A', y1: 84, y2: 102, t: 'TPDUs 0, 1, 2, 3', c: 'w1' },
    a3: { f: 'B', y1: 112, y2: 130, t: 'ack = 3, buf = 2', c: 'w2' },
    d45: { f: 'A', y1: 138, y2: 156, t: 'TPDUs 4, 5', c: 'w1' },
    a5: { f: 'B', y1: 166, y2: 184, t: 'ack = 5, buf = 0', c: 'w2' },
    a5b: { f: 'B', y1: 194, y2: 212, t: 'ack = 5, buf = 3', c: 'w2', lost: 1 }
  };
  const N2 = {
    c4: { s: 'A', y: 76, t: 'credit 4' }, c0: { s: 'A', y: 106, t: 'credit 0: stop' },
    c2: { s: 'A', y: 130, t: 'credit 2' }, c0b: { s: 'A', y: 160, t: 'credit 0' },
    z: { s: 'A', y: 184, t: 'credit 0: send nothing' },
    rd2: { s: 'B', y: 108, t: 'app reads 2' }, rd3: { s: 'B', y: 190, t: 'app reads 3' }
  };
  const on = n => Object.assign({}, n, { on: true });
  function drawHosts(g) {
    [[10, 'Host A (sender)', [['sent', '4'], ['sent', '5'], ['sent', '6']], 'Sent, not yet acked: kept'],
     [190, 'Host B (receiver)', [['buf', '2'], ['buf', '3'], ['', ''], ['', '']], 'Received, not yet read']].forEach(([x, t, cs, sub]) => {
      svg('rect', { class: 'box', x, y: 40, width: 160, height: 120, rx: 10 }, g);
      txt(g, 'n-label', x + 80, 60, t, 'middle', 'font-weight:700');
      cs.forEach(([c, v], i) => {
        svg('rect', { class: 'cell' + (c ? ' c-' + c : ''), x: x + 14 + i * 34, y: 76, width: 28, height: 30, rx: 4 }, g);
        txt(g, 'ctext', x + 28 + i * 34, 95, v);
      });
      txt(g, 'n-small', x + 80, 132, sub);
    });
    svg('line', { class: 'link w1', x1: 170, y1: 100, x2: 190, y2: 100 }, g);
    txt(g, 'note', 180, 190, 'The sender must keep every TPDU until its ack comes.');
    txt(g, 'note', 180, 206, 'The receiver may keep TPDUs until the program reads them.');
  }
  function drawPools(g) {
    txt(g, 'n-label', 60, 24, '(a) Fixed size', 'middle', 'font-weight:700');
    [0, 1, 2].forEach(i => {
      svg('rect', { class: 'cell', x: 30, y: 40 + i * 50, width: 60, height: 34, rx: 4 }, g);
      svg('rect', { class: 'cell c-sent', x: 30, y: 40 + i * 50, width: [60, 20, 60][i], height: 34, rx: 4 }, g);
      if (i < 2) svg('line', { class: 'link wb', x1: 60, y1: 74 + i * 50, x2: 60, y2: 90 + i * 50 }, g);
    });
    txt(g, 'n-small', 60, 205, 'short TPDU wastes space');
    txt(g, 'n-label', 180, 24, '(b) Variable size', 'middle', 'font-weight:700');
    [[24, 0], [60, 1], [40, 2]].forEach(([h, i], j) => {
      const y = 40 + [0, 34, 104][j];
      svg('rect', { class: 'cell c-sent', x: 150, y, width: 60, height: h, rx: 4 }, g);
    });
    txt(g, 'n-small', 180, 205, 'no waste, harder to manage');
    txt(g, 'n-label', 300, 24, '(c) Circular', 'middle', 'font-weight:700');
    const R = 44, C = [300, 110];
    for (let k = 0; k < 8; k++) {
      const a1 = k * Math.PI / 4 - Math.PI / 2, a2 = a1 + Math.PI / 4;
      const p = (a, r) => [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)];
      const [x1, y1] = p(a1, R), [x2, y2] = p(a2, R), [x3, y3] = p(a2, R - 18), [x4, y4] = p(a1, R - 18);
      svg('path', { class: 'cell' + (k < 5 ? ' c-sent' : ''), d: 'M' + x1 + ' ' + y1 + ' A' + R + ' ' + R + ' 0 0 1 ' + x2 + ' ' + y2 + ' L' + x3 + ' ' + y3 + ' A' + (R - 18) + ' ' + (R - 18) + ' 0 0 0 ' + x4 + ' ' + y4 + ' Z' }, g);
    }
    txt(g, 'n-small', 300, 205, 'one per busy connection');
    txt(g, 'note', 180, 240, 'Blue: space holding data. White: free space.');
  }
  function drawTL(g, st) {
    svg('line', { class: 'link wb', x1: xA, y1: 24, x2: xA, y2: 250 }, g);
    svg('line', { class: 'link wb', x1: xB, y1: 24, x2: xB, y2: 250 }, g);
    txt(g, 'n-label', xA, 16, 'A (app)', 'middle', 'font-weight:700');
    txt(g, 'n-label', xB, 16, 'B (server)', 'middle', 'font-weight:700');
    st.msgs.forEach(m => arrow(g, m));
    (st.notes || []).forEach(n => side(g, n));
    if (st.dead) {
      txt(g, 'side', xA, 240, 'waits for credit', 'middle', 'fill:var(--bad);font-weight:700;' + halo);
      txt(g, 'side', xB, 240, 'waits for data', 'middle', 'fill:var(--bad);font-weight:700;' + halo);
      txt(g, 'note', 180, 228, 'Deadlock', 'middle', 'fill:var(--bad);font-weight:700');
    }
  }
  function drawGauge(g, st) {
    const W = 320, x = 20;
    st.bars.forEach((b, j) => {
      const y = 40 + j * 70;
      txt(g, 'n-label', x, y - 8, b.t, 'start', 'font-weight:700');
      svg('rect', { class: 'cell', x, y, width: W, height: 30, rx: 5 }, g);
      let off = 0;
      b.parts.forEach(p => {
        const w = W * p.v / b.max;
        svg('rect', { x: x + off, y, width: w, height: 30, rx: 5, style: 'fill:var(--' + p.c + '-soft, var(--panel-2));stroke:var(--' + p.c + ');stroke-width:2' }, g);
        txt(g, 'n-small', x + off + w / 2, y + 19, p.t);
        off += w;
      });
    });
    (st.notes || []).forEach((n, j) => txt(g, 'note' + (n.b ? ' b' : ''), 180, 222 + j * 15, n.t));
  }
  const S2 = [
    { mode: 'hosts', key: [['w1', 'Blue: sent, kept until acked'], ['w3', 'Purple: waiting for the program to read']], count: 'Sender <b>always</b> buffers' },
    { mode: 'pools', key: [['signal', 'Blue: buffer space in use']], count: 'Three <b>organisations</b>' },
    { mode: 'tl', msgs: [M.req, M.g4], notes: [on(N2.c4)], key: [['w1', 'Blue: from A'], ['w2', 'Orange: from B (acks and credits)']], count: 'Credit <b>4</b>' },
    { mode: 'tl', msgs: [M.req, M.g4, M.d03], notes: [N2.c4, on(N2.c0)], key: [['w1', 'Blue: from A'], ['w2', 'Orange: from B']], count: 'Credit <b>0</b>: stop' },
    { mode: 'tl', msgs: [M.req, M.g4, M.d03, M.a3, M.d45], notes: [N2.c4, N2.c0, on(N2.rd2), on(N2.c2), N2.c0b], key: [['w1', 'Blue: from A'], ['w2', 'Orange: from B']], count: 'ack 3, buf 2' },
    { mode: 'tl', msgs: [M.req, M.g4, M.d03, M.a3, M.d45, Object.assign({}, M.a5, { t: 'ack = 5, buf = ?' })], notes: [N2.c4, N2.c0, N2.rd2, N2.c2, N2.c0b], key: [['w1', 'Blue: from A'], ['w2', 'Orange: from B']], count: 'May A send?' },
    { mode: 'tl', msgs: [M.req, M.g4, M.d03, M.a3, M.d45, M.a5, M.a5b], notes: [N2.c4, N2.c0, N2.rd2, N2.c2, N2.c0b, on(N2.z), on(N2.rd3)], dead: 1, key: [['w1', 'Blue: from A'], ['w2', 'Orange: from B'], ['bad', 'Red: lost credit, deadlock']], count: '<b>Deadlock</b>' },
    { mode: 'gauge', bars: [{ t: 'Receiver buffer: 5000 bytes', max: 5000, parts: [{ v: 1000, c: 'w3', t: '1000 unread' }, { v: 4000, c: 'w1', t: 'rwnd = 4000 free' }] }],
      notes: [{ t: 'rwnd = 5000 − 1000 = 4000 bytes', b: 1 }, { t: 'rwnd = 0 stops the sender; it then sends window probes.' }], key: [['w3', 'Purple: received, not yet read'], ['w1', 'Blue: free space advertised']], count: 'rwnd = <b>4000</b>' },
    { mode: 'gauge', bars: [{ t: 'Receiver allows (rwnd): 4000 bytes', max: 5000, parts: [{ v: 4000, c: 'w1', t: 'rwnd 4000' }] }, { t: 'Network allows (cwnd): 3000 bytes', max: 5000, parts: [{ v: 3000, c: 'w2', t: 'cwnd 3000' }] }],
      notes: [{ t: 'Send at most min(4000, 3000) = 3000 bytes', b: 1 }, { t: 'rwnd is flow control; cwnd is congestion control.' }], key: [['w1', 'Blue: receiver limit (flow control)'], ['w2', 'Orange: network limit (congestion control)']], count: 'min(rwnd, cwnd)' }
  ];
  Path.scrolly($('#buf-scrolly'), i => {
    const s = S2[i] || S2[0];
    clear(dyn2);
    if (s.mode === 'hosts') drawHosts(dyn2);
    else if (s.mode === 'pools') drawPools(dyn2);
    else if (s.mode === 'tl') drawTL(dyn2, s);
    else drawGauge(dyn2, s);
    $('#buf-key').innerHTML = keyHTML(s.key);
    $('#buf-count').innerHTML = s.count;
  });

  /* ================= Scene 3: multiplexing ================= */
  const SV3 = $('#mux');
  const dyn3 = svg('g', {}, SV3);
  function box(g, x, y, w, h, t, onCls, sub) {
    svg('rect', { class: 'box' + (onCls ? ' on' : ''), x, y, width: w, height: h, rx: 8 }, g);
    txt(g, 'n-label', x + w / 2, y + (sub ? h / 2 - 2 : h / 2 + 4), t);
    if (sub) txt(g, 'n-small', x + w / 2, y + h / 2 + 11, sub);
  }
  const line = (g, x1, y1, x2, y2, c, w) => svg('line', { class: 'link ' + c, x1, y1, x2, y2, style: w ? 'stroke-width:' + w : '' }, g);
  function muxPorts(g, server) {
    const L = server ? [['Website', 'port 443'], ['Mail', 'port 25'], ['File server', 'port 21']] : [['Customer 1', 'port 50213'], ['Customer 2', 'port 50214'], ['Customer 3', 'port 50215']];
    const C = ['w1', 'w2', 'w3'];
    txt(g, 'n-label', 180, 14, server ? 'Mumbai server' : 'Shop tablet (one IP address)', 'middle', 'font-weight:700');
    L.forEach(([t, p], i) => { box(g, 14 + i * 116, 24, 100, 42, t, false, p); line(g, 64 + i * 116, 66, 180, 112, C[i]); });
    box(g, 60, 112, 240, 34, server ? 'Transport: demultiplex by port' : 'Transport: multiplex', true);
    line(g, 180, 146, 180, 176, 'wb', 4);
    box(g, 110, 176, 140, 34, 'IP and one line');
    if (server) txt(g, 'note', 180, 226, 'Each arriving segment goes to the program named by its port.');
  }
  function upward(g) {
    txt(g, 'n-label', 180, 14, 'Upward: 3 transport connections, 1 network connection', 'middle', 'font-weight:700');
    ['w1', 'w2', 'w3'].forEach((c, i) => { box(g, 14, 30 + i * 44, 90, 34, 'TC ' + (i + 1)); line(g, 104, 47 + i * 44, 170, 118 - 6 + i * 6, c); });
    svg('rect', { class: 'box on', x: 170, y: 100, width: 50, height: 36, rx: 8 }, g);
    txt(g, 'n-small', 195, 122, 'mux');
    line(g, 220, 118, 340, 118, 'wb', 6);
    txt(g, 'n-small', 280, 108, '1 network connection');
    txt(g, 'note', 180, 190, 'One virtual circuit to pay for instead of three.', 'middle');
    txt(g, 'note', 180, 206, 'The three share its capacity.', 'middle');
  }
  function downward(g, q) {
    txt(g, 'n-label', 180, 14, 'Downward: 1 transport connection, 4 network connections', 'middle', 'font-weight:700');
    box(g, 10, 94, 90, 40, 'TC 1');
    line(g, 100, 114, 150, 114, 'w1', 4);
    svg('rect', { class: 'box on', x: 150, y: 96, width: 46, height: 36, rx: 8 }, g);
    txt(g, 'n-small', 173, 118, 'split');
    for (let k = 0; k < 4; k++) {
      const y = 40 + k * 50;
      line(g, 196, 114, 250, y, 'wb', 3);
      line(g, 250, y, 350, y, 'wb', 3);
      txt(g, 'n-small', 300, y - 5, q ? 'NC ' + (k + 1) : 'NC ' + (k + 1) + ': 8 × 1 KB per 100 ms');
    }
    txt(g, 'note', 100, 214, q ? 'How much faster?' : '≈ 655 kbps × 4 ≈ 2.62 Mbps', 'middle', q ? '' : 'font-weight:700');
  }
  function multipath(g) {
    txt(g, 'n-label', 180, 14, 'Multipath TCP: one connection, two paths', 'middle', 'font-weight:700');
    box(g, 10, 90, 80, 44, 'Phone', false, '1 connection');
    box(g, 270, 90, 80, 44, 'Server');
    svg('path', { class: 'link w1', d: 'M90 104 C 150 40, 210 40, 270 104', fill: 'none' }, g);
    svg('path', { class: 'link w2', d: 'M90 120 C 150 184, 210 184, 270 120', fill: 'none' }, g);
    txt(g, 'n-small', 180, 52, 'Wi-Fi subflow', 'middle', halo);
    txt(g, 'n-small', 180, 180, 'Mobile data subflow', 'middle', halo);
  }
  const S3 = [
    { f: g => muxPorts(g, false), key: [['w1', 'Blue, orange, purple: three customers\' sessions'], ['wbase', 'Grey: the one shared line']], count: '<b>Multiplex</b> by port' },
    { f: g => muxPorts(g, true), key: [['w1', 'Blue, orange, purple: three server programs'], ['wbase', 'Grey: the one shared line']], count: '<b>Demultiplex</b> by port' },
    { f: upward, key: [['w1', 'Coloured: transport connections'], ['wbase', 'Grey: network connection']], count: 'Upward: <b>3 → 1</b>' },
    { f: g => downward(g, true), key: [['w1', 'Blue: one transport connection'], ['wbase', 'Grey: network connections']], count: 'Downward: <b>?</b>' },
    { f: g => downward(g, false), key: [['w1', 'Blue: one transport connection'], ['wbase', 'Grey: network connections']], count: 'Downward: <b>× 4</b>' },
    { f: multipath, key: [['w1', 'Blue: Wi-Fi path'], ['w2', 'Orange: mobile data path']], count: '<b>Multipath</b> TCP' }
  ];
  Path.scrolly($('#mux-scrolly'), i => {
    const s = S3[i] || S3[0];
    clear(dyn3); s.f(dyn3);
    $('#mux-key').innerHTML = keyHTML(s.key);
    $('#mux-count').innerHTML = s.count;
  });

  /* ================= Lab A: GBN / SR simulator ================= */
  let proto = 'GBN';
  const LBL = { ok: 'accepted', lost: 'lost', disc: 'thrown away', buf: 'kept' };
  function swLab() {
    const m = +$('#sw-m').value, W = +$('#sw-w').value, N = +$('#sw-n').value;
    const lostEl = $('#sw-l');
    lostEl.max = String(N - 1);
    if (+lostEl.value > N - 1) lostEl.value = String(N - 1);
    const lost = +lostEl.value;
    $('#sw-mv').textContent = m; $('#sw-wv').textContent = W; $('#sw-nv').textContent = N;
    $('#sw-lv').textContent = lost < 0 ? 'none' : lost;
    const lim = limits(m)[proto];
    const r = simulate(proto, N, W, lost), other = simulate(proto === 'GBN' ? 'SR' : 'GBN', N, W, lost);
    const mod = Math.pow(2, m);
    $('#sw-grid').innerHTML = r.rounds.map((row, j) => '<div class="swrow"><span class="rl">Burst ' + (j + 1) + '</span>' +
      row.map(c => '<span class="swc ' + c.st + '" title="frame ' + c.i + ' ' + LBL[c.st] + '">' + (c.i % mod) + '<small>' + c.i + '</small></span>').join('') + '</div>').join('');
    $('#sw-tot').textContent = r.total;
    $('#sw-re').textContent = r.resent;
    $('#sw-lim').textContent = lim;
    const msg = $('#sw-msg');
    const name = proto === 'GBN' ? 'Go-Back-N' : 'Selective Repeat', oname = proto === 'GBN' ? 'Selective Repeat' : 'Go-Back-N';
    if (W > lim) {
      msg.className = 'msg bad';
      msg.textContent = 'W = ' + W + ' is too big for ' + name + ' with ' + m + '-bit numbers (limit ' + (proto === 'GBN' ? '2^m − 1' : '2^(m−1)') + ' = ' + lim + '). If acks are lost, an old frame could be accepted as new.';
    } else {
      msg.className = 'msg';
      msg.textContent = name + ': ' + r.total + ' transmissions for ' + N + ' frames (' + r.resent + ' resent). ' + oname + ' would need ' + other.total + '.' + (oname === 'Selective Repeat' && W > limits(m).SR ? ' (But W = ' + W + ' is over the Selective Repeat limit of ' + limits(m).SR + '.)' : '');
    }
  }
  const pickProto = seg($('#sw-proto'), v => { proto = v; swLab(); });
  ['#sw-m', '#sw-w', '#sw-n', '#sw-l'].forEach(id => $(id).addEventListener('input', swLab));
  pickProto('GBN');

  /* ================= Lab B: utilisation ================= */
  const fmt = (v, d) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('en-IN');
  function uLab() {
    const B = +$('#u-b').value, R = +$('#u-r').value, L = +$('#u-l').value, W = +$('#u-w').value;
    $('#u-bv').textContent = B; $('#u-rv').textContent = R; $('#u-lv').textContent = L; $('#u-wv').textContent = W;
    const u = util(B, R, L, W);
    $('#u-tt').textContent = fmt(u.tt, 3) + ' ms';
    $('#u-need').textContent = fmt(u.need, 1);
    $('#u-u').textContent = fmt(u.U * 100, 1) + '%';
    $('#u-thr').textContent = fmt(u.thr, 3) + ' Mbps';
    $('#u-bar').style.width = (u.U * 100) + '%';
    $('#u-barv').textContent = fmt(u.U * 100, 0) + '%';
    const frames = u.bdp / L;
    const mNeed = Math.ceil(Math.log2(Math.ceil(u.need) + 1));
    $('#u-insight').innerHTML = 'Bandwidth-delay product: <b>' + fmt(u.bdp, 0) + ' bits</b> (about ' + fmt(frames, 1) + ' frames) fit in one round trip. ' +
      (u.U >= 1 ? 'A window of ' + W + ' keeps the line <b>fully busy</b>.' : 'A window of ' + W + ' covers ' + W + ' of the ' + fmt(u.need, 1) + ' frame times in one cycle, so the line idles the rest of the time.') +
      ' A Go-Back-N window of ' + Math.ceil(u.need) + ' needs at least ' + mNeed + '-bit sequence numbers.';
  }
  ['#u-b', '#u-r', '#u-l', '#u-w'].forEach(id => $(id).addEventListener('input', uLab));
  uLab();

  window.L15 = { simulate, limits, util };
})();
