/* DCN Lecture 2: network software. Layers and peers, encapsulation,
   design issues, connection-oriented and connectionless services,
   service primitives, header overhead.
   Uses Cls (core.js) and Path (path.js). Every scroll step redraws its whole state. */
(function () {
  const { svg, $, $$, Stepper, seg } = window.Cls;

  /* ---------- small helpers (same pattern as Lecture 1) ---------- */
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const lineEl = (parent, k, a, b, cls) => svg('line', { class: 'link ' + (cls || ''), x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'data-k': k }, parent);
  const pathEl = (parent, k, d, cls) => svg('path', { class: 'link ' + (cls || ''), d: d, 'data-k': k }, parent);
  const box = (parent, k, x, y, w, h, label, o) => {
    const g = svg('g', { 'data-k': k, class: 'mv' }, parent);
    g.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    svg('rect', { class: 'n-body', x: -w / 2, y: -h / 2, width: w, height: h, rx: 8 }, g);
    const t = svg('text', { class: 'n-label', x: 0, y: 4, 'text-anchor': 'middle', style: 'font-size:' + ((o && o.fs) || 10) + 'px' }, g);
    t.textContent = label;
    if (o && o.tk) t.setAttribute('data-k', o.tk);
    return g;
  };
  const txt = (parent, k, x, y, s, cls, anchor) => {
    const t = svg('text', { class: cls || 'lay-t', x: x, y: y, 'text-anchor': anchor || 'middle' }, parent);
    if (k) t.setAttribute('data-k', k);
    t.textContent = s;
    return t;
  };
  /* a packet tag: rounded box with a label whose text can change (key tk) */
  const tag = (parent, k, tk, w, label) => {
    const g = svg('g', { class: 'mv', 'data-k': k }, parent);
    svg('rect', { class: 'pkt', x: -w / 2, y: -8, width: w, height: 16, rx: 4 }, g);
    txt(g, tk, 0, 3, label || '', 'tag-pk');
    return g;
  };
  /* a data unit drawn as coloured segments: parts = [[label, cls, width], ...] */
  const unit = (parent, k, x, y, parts) => {
    const g = svg('g', { 'data-k': k }, parent);
    let cx = x;
    parts.forEach(([lab, cls, w]) => {
      svg('rect', { class: cls, x: cx, y: y - 9, width: w, height: 18, rx: 2 }, g);
      txt(g, null, cx + w / 2, y + 3, lab, 'seg-t');
      cx += w;
    });
    return g;
  };
  const BASE = new WeakMap();
  function applyState(root, st) {
    $$('[data-k]', root).forEach(e => {
      const k = e.getAttribute('data-k');
      if (e.hasAttribute('data-opt')) e.style.display = (st.show || []).includes(k) ? '' : 'none';
      e.classList.toggle('hot', (st.hot || []).includes(k));
      e.classList.toggle('dead', (st.dead || []).includes(k));
      e.classList.toggle('good', (st.good || []).includes(k));
      e.classList.toggle('n-on', (st.on || []).includes(k));
      e.classList.toggle('n-off', (st.off || []).includes(k));
      e.classList.toggle('n-dim', (st.dim || []).includes(k));
      e.classList.toggle('n-good', (st.ok || []).includes(k));
      if (!BASE.has(e)) BASE.set(e, { tf: e.style.transform || '', tx: e.children.length ? null : e.textContent });
      const b0 = BASE.get(e);
      e.style.transform = (st.at && st.at[k]) ? 'translate(' + st.at[k][0] + 'px,' + st.at[k][1] + 'px)' : b0.tf;
      if (st.text && st.text[k] !== undefined) e.textContent = st.text[k];
      else if (b0.tx !== null) e.textContent = b0.tx;
    });
  }
  const opt = el => { el.setAttribute('data-opt', '1'); return el; };
  const scene = (svgId, keyId, countId, scrollId, states) => {
    const S = $(svgId), keyEl = $(keyId), cnt = $(countId);
    const render = i => { const st = states[i] || states[0]; applyState(S, st); keyEl.innerHTML = keyHTML(st.key); cnt.innerHTML = st.count; };
    render(0);
    Path.scrolly($(scrollId), i => render(i));
  };

  /* =====================================================
     Scene 1: three pairs, three agreements
     ===================================================== */
  (function () {
    const S = $('#peer-svg');
    if (!S) return;
    const LX = 80, RX = 280, Y = { 3: 50, 2: 115, 1: 180 };
    txt(S, null, LX, 16, 'SURAT', 'side-t');
    txt(S, null, RX, 16, 'VARANASI', 'side-t');
    /* real path: interfaces down the left, the medium, interfaces up the right */
    opt(lineEl(S, 'iL3', [LX, Y[3] + 17], [LX, Y[2] - 17], 'w1'));
    opt(lineEl(S, 'iL2', [LX, Y[2] + 17], [LX, Y[1] - 17], 'w1'));
    opt(lineEl(S, 'iR3', [RX, Y[3] + 17], [RX, Y[2] - 17], 'w1'));
    opt(lineEl(S, 'iR2', [RX, Y[2] + 17], [RX, Y[1] - 17], 'w1'));
    opt(pathEl(S, 'med', 'M' + LX + ' 197 V 228 H ' + RX + ' V 197', 'wb'));
    /* virtual peer conversations */
    const peers = [['p3', 3, 'w2', 'order talk', 'pt3'], ['p2', 2, 'w3', 'English', 'pt2'], ['p1', 1, 'w4', 'Speed post', 'pt1']];
    peers.forEach(([k, l, c, lab, tk]) => {
      opt(lineEl(S, k, [LX + 56, Y[l]], [RX - 56, Y[l]], c + ' vline'));
      opt(txt(S, tk, 180, Y[l] - 6, lab, 'tag-pk'));
    });
    box(S, 'L3', LX, Y[3], 110, 34, 'Meera (Gujarati)', { fs: 9 });
    box(S, 'L2', LX, Y[2], 110, 34, 'Translator', { fs: 9 });
    box(S, 'L1', LX, Y[1], 110, 34, 'Courier office', { fs: 9 });
    box(S, 'R3', RX, Y[3], 110, 34, 'Supplier (Hindi)', { fs: 9 });
    box(S, 'R2', RX, Y[2], 110, 34, 'Translator', { fs: 9 });
    box(S, 'R1', RX, Y[1], 110, 34, 'Courier office', { fs: 9 });
    [3, 2, 1].forEach(l => txt(S, null, 180, Y[l] + 14, 'LAYER ' + l, 'lay-t'));
    opt(tag(S, 'pkt', 'pt', 104, 'order'));
    const q = opt(txt(S, 'q', RX + 2, 168, '?', 'qmark'));
    q.setAttribute('style', 'font-size:40px');

    const real = ['iL3', 'iL2', 'med', 'iR3', 'iR2'];
    const allp = ['p3', 'pt3', 'p2', 'pt2', 'p1', 'pt1'];
    const K = {
      layers: [[null, 'Three layers on each side'], ['wbase', 'Grey: the postal network (the medium)']],
      down: [['w1', 'Blue: an interface, one layer hands work to the one below']],
      across: [['w1', 'Blue: interfaces'], ['wbase', 'Grey: the medium, the only real crossing']],
      peers: [['w2', 'Owners: the order itself', 1], ['w3', 'Translators: agree on English', 1], ['w4', 'Couriers: agree on speed post', 1], ['w1', 'Blue: the real path, down, across, up']],
      swap: [['w3', 'Translators change their protocol', 1], ['w2', 'Owners: unchanged', 1], ['w4', 'Couriers: unchanged', 1]],
      done: [['ok', 'Green: the new protocol works'], ['w2', 'Owners: unchanged', 1], ['w4', 'Couriers: unchanged', 1]]
    };
    scene('#peer-svg', '#peer-key', '#peer-count', '#peer-scrolly', [
      { show: ['med'], key: K.layers, count: 'Layers per side: <b>3</b>' },
      { show: ['med', 'iL3', 'pkt'], hot: ['iL3'], on: ['L3'], at: { pkt: [LX, 82] }, text: { pt: 'order (Gujarati)' }, key: K.down, count: 'Interfaces crossed: <b>1</b>' },
      { show: ['med', 'iL3', 'iL2', 'pkt'], hot: ['iL2'], on: ['L2'], at: { pkt: [LX, 148] }, text: { pt: 'L:Eng | order' }, key: K.down, count: 'Headers so far: <b>1</b> (language note)' },
      { show: ['med', 'iL3', 'iL2', 'pkt'], on: ['L1'], at: { pkt: [LX, 212] }, text: { pt: 'Post | L:Eng | order' }, key: K.down, count: 'Headers so far: <b>2</b> (note, envelope)' },
      { show: real.concat(['pkt']), hot: ['med'], at: { pkt: [180, 228] }, text: { pt: 'Post | L:Eng | order' }, key: K.across, count: 'Real crossings: <b>1</b>, at the bottom only' },
      { show: real.concat(['pkt', 'q']), on: ['R1'], at: { pkt: [RX, 212] }, text: { pt: 'Post | L:Eng | order' }, key: K.across, count: 'Handed up: <b>?</b>' },
      { show: real.concat(['pkt']), hot: ['iR2', 'iR3'], on: ['R3'], at: { pkt: [RX, 82] }, text: { pt: 'order (Hindi)' }, key: K.across, count: 'Headers removed: <b>2</b> · order read' },
      { show: real.concat(allp), good: [], key: K.peers, text: { pt2: 'English' }, count: 'Peer pairs: <b>3</b> · protocols: <b>3</b>' },
      { show: real.concat(allp, ['q']), hot: ['p2'], on: ['L2', 'R2'], text: { pt2: 'English to Marathi?' }, key: K.swap, count: 'Who else must change? <b>?</b>' },
      { show: real.concat(allp), good: ['p2'], ok: ['L2', 'R2'], text: { pt2: 'Marathi' }, key: K.done, count: 'Layers changed: <b>1</b> of 3 · others: <b>0</b>' }
    ]);
  })();

  /* =====================================================
     Scene 2: wrapping and unwrapping (Tanenbaum's five layers)
     ===================================================== */
  (function () {
    const S = $('#wrap-svg');
    if (!S) return;
    const ROW = { 5: 26, 4: 66, 3: 106, 2: 146, 1: 186 };
    const LX0 = 12, RX0 = 196;
    const M = ['M', 'seg-m', 60], H4 = ['H4', 'seg-h4', 16], H3 = ['H3', 'seg-h3', 16], H2 = ['H2', 'seg-h2', 16], T2 = ['T2', 'seg-h2', 12];
    const M1 = ['M1', 'seg-m', 20], M2 = ['M2', 'seg-m', 18];
    const rows = {
      5: [[M]],
      4: [[H4, M]],
      3: [[H3, H4, M1], [H3, M2]],
      2: [[H2, H3, H4, M1, T2], [H2, H3, M2, T2]]
    };
    const draw = (side, x0) => {
      [5, 4, 3, 2].forEach(l => {
        const g = opt(svg('g', { 'data-k': side + l }, S));
        let x = x0;
        rows[l].forEach(parts => {
          unit(g, null, x, ROW[l], parts);
          x += parts.reduce((a, p) => a + p[2], 0) + 6;
        });
      });
      opt(txt(S, side + '1', x0 + 74, ROW[1] + 3, '0110 1001 0111 0100 ...', 'bits-t'));
    };
    [5, 4, 3, 2, 1].forEach(l => txt(S, null, 180, ROW[l] + 3, 'L' + l, 'side-t'));
    txt(S, null, 86, 10, 'SENDER', 'lay-t');
    txt(S, null, 274, 10, 'RECEIVER', 'lay-t');
    opt(lineEl(S, 'dn', [5, 18], [5, 194], 'w1'));
    opt(lineEl(S, 'up', [355, 194], [355, 18], 'w1'));
    opt(pathEl(S, 'med', 'M 86 196 V 226 H 274 V 196', 'wb'));
    [5, 4, 3, 2].forEach(l => opt(lineEl(S, 'v' + l, [172, ROW[l] + 9], [188, ROW[l] + 9], 'w5 vline')));
    draw('s', LX0);
    draw('r', RX0);
    const q = opt(txt(S, 'q', 120, 128, '?', 'qmark'));
    const q2 = opt(txt(S, 'q2', 300, 98, '?', 'qmark'));
    q.setAttribute('style', 'font-size:40px'); q2.setAttribute('style', 'font-size:40px');

    const hdr = [['w4', 'H4: layer 4 header'], ['w3', 'H3: layer 3 header'], ['w2', 'H2 and T2: layer 2 header and trailer']];
    const sAll = ['s5', 's4', 's3', 's2', 's1'], rAll = ['r5', 'r4', 'r3', 'r2', 'r1'];
    scene('#wrap-svg', '#wrap-key', '#wrap-count', '#wrap-scrolly', [
      { show: ['s5'], key: [[null, 'M: the message from layer 5']], count: 'Headers: <b>0</b>' },
      { show: ['s5', 's4'], key: [hdr[0]], count: 'Headers: <b>H4</b>' },
      { show: ['s5', 's4', 'q'], key: [hdr[0]], count: 'Too big for layer 3: <b>?</b>' },
      { show: ['s5', 's4', 's3'], key: hdr.slice(0, 2), count: 'Packets: <b>2</b> (M1, M2) · each has H3' },
      { show: ['s5', 's4', 's3', 's2'], key: hdr, count: 'Pieces on each frame: H2, H3, data, T2' },
      { show: sAll.concat(['dn', 'med']), hot: ['dn', 'med'], key: hdr.concat([['w1', 'Blue: down the sender'], ['wbase', 'Grey: the wire']]), count: 'On the wire: <b>bits</b> only' },
      { show: sAll.concat(rAll, ['dn', 'med', 'up']), hot: ['up'], key: hdr.concat([['w1', 'Blue: up the receiver']]), count: 'Receiver gets back: <b>M</b>' },
      { show: sAll.concat(rAll, ['dn', 'med', 'up', 'q2']), key: hdr, count: 'Layer 4 sees H3? <b>?</b>' },
      { show: sAll.concat(rAll, ['dn', 'med', 'up', 'v5', 'v4', 'v3', 'v2']), good: ['dn', 'med', 'up'], key: [['w5', 'Brown dashes: virtual, peer to peer', 1], ['ok', 'Green: the real path, down, across, up']], count: 'Encapsulate going down · decapsulate going up' }
    ]);
  })();

  /* =====================================================
     Scene 3: design issues
     ===================================================== */
  (function () {
    const S = $('#issue-svg');
    if (!S) return;
    const P = { A: [40, 110], B: [320, 110], R1: [180, 40], R2: [130, 170], R3: [230, 170] };
    ['aR1', 'R1b'].forEach((k, j) => lineEl(S, k, j ? P.R1 : P.A, j ? P.B : P.R1, 'w1'));
    lineEl(S, 'aR2', P.A, P.R2, 'w3'); lineEl(S, 'R2R3', P.R2, P.R3, 'w3'); lineEl(S, 'R3b', P.R3, P.B, 'w3');
    box(S, 'A', P.A[0], P.A[1], 56, 30, 'Host A');
    box(S, 'B', P.B[0], P.B[1], 56, 30, 'Host B');
    box(S, 'R1', P.R1[0], P.R1[1], 40, 24, 'R1', { fs: 9 });
    box(S, 'R2', P.R2[0], P.R2[1], 40, 24, 'R2', { fs: 9 });
    box(S, 'R3', P.R3[0], P.R3[1], 40, 24, 'R3', { fs: 9 });
    opt(txt(S, 'aA', 40, 140, 'addr A', 'tag-pk'));
    opt(txt(S, 'aB', 320, 140, 'addr B, port 443', 'tag-pk'));
    /* receiver buffer for flow control */
    const bg = opt(svg('g', { 'data-k': 'buf' }, S));
    svg('rect', { class: 'buf', x: 296, y: 150, width: 48, height: 56, rx: 4 }, bg);
    txt(bg, null, 320, 216, 'buffer', 'lay-t');
    opt(svg('rect', { class: 'buf-fill', x: 298, y: 178, width: 44, height: 26, 'data-k': 'bfill' }, S));
    opt(svg('rect', { class: 'buf-over', x: 298, y: 152, width: 44, height: 52, 'data-k': 'bover' }, S));
    opt(txt(S, 'lost', 262, 200, 'lost', 'tag-pk')).setAttribute('style', 'fill:var(--bad)');
    opt(tag(S, 'p1', 't1', 52, ''));
    opt(tag(S, 'p2', 't2', 52, ''));
    opt(tag(S, 'p3', 't3', 52, ''));
    const kUp = ['w1', 'Blue: upper path, 2 links'], kLo = ['w3', 'Purple: lower path, 3 links'];
    const base = [kUp, kLo];
    const T = (a, b, c) => ({ t1: a || '', t2: b || '', t3: c || '' });
    scene('#issue-svg', '#issue-key', '#issue-count', '#issue-scrolly', [
      { show: [], key: base, count: 'Paths from A to B: <b>2</b>' },
      { show: ['aA', 'aB', 'p1'], on: ['B'], hot: ['aR1'], at: { p1: [110, 75] }, text: T('to B:443'), key: base, count: 'Address: machine <b>B</b>, process <b>443</b>' },
      { show: ['p1', 'p2'], hot: ['aR1', 'R1b'], at: { p1: [110, 75], p2: [250, 75] }, text: T('A to B', 'B to A'), key: base, count: 'Both ways at once: <b>full-duplex</b>' },
      { show: ['p1', 'p2'], hot: ['aR1'], at: { p1: [250, 75], p2: [110, 75] }, text: T('1001?', 'resend 3'), key: base.concat([['story', 'Orange tags: data and its acknowledgement']]), count: 'Bit flipped: <b>1011</b> sent, <b>1001</b> received' },
      { show: ['buf', 'bfill', 'p1', 'p2', 'p3'], hot: ['aR1', 'R1b'], at: { p1: [90, 85], p2: [150, 55], p3: [250, 75] }, text: T('100/s', '100/s', '100/s'), key: base.concat([[null, 'Receiver handles 40 a second']]), count: 'In: <b>100</b>/s · out: <b>40</b>/s · lost: <b>?</b>' },
      { show: ['buf', 'bover', 'lost', 'p1'], off: ['B'], at: { p1: [250, 75] }, text: T('slow down'), key: [['bad', 'Red: buffer full, packets lost'], kUp], count: 'Lost without flow control: <b>60</b> a second' },
      { show: ['p1', 'p2', 'p3'], hot: ['aR1', 'R1b', 'R3b'], at: { p1: [272, 145], p2: [282, 84], p3: [232, 64] }, text: T('1', '2', '3'), key: base, count: 'Arrived: <b>2, 3, 1</b> · sorted: <b>1, 2, 3</b>' },
      { show: ['p1', 'p2', 'p3'], hot: ['aR1', 'R1b'], at: { p1: [92, 84], p2: [150, 55], p3: [250, 75] }, text: T('M3', 'M2', 'M1'), key: base, count: '1 message, <b>3</b> pieces, 1 message again' },
      { show: ['p1', 'p2', 'p3'], hot: ['aR1', 'R1b'], at: { p1: [92, 84], p2: [150, 55], p3: [250, 75] }, text: T('mail', 'UPI', 'video'), key: [['w1', 'One connection on the upper path'], ['story', 'Three conversations inside it']], count: 'Conversations: <b>3</b> · connections: <b>1</b>' },
      { show: ['p1'], good: ['aR1', 'R1b'], dim: ['R2', 'R3'], at: { p1: [110, 75] }, text: T('to B'), key: [['ok', 'Green: the chosen path, A, R1, B'], kLo], count: 'Path chosen: <b>2</b> links instead of 3' }
    ]);
  })();

  /* =====================================================
     Scene 4: connection-oriented and connectionless
     ===================================================== */
  (function () {
    const S = $('#svc-svg');
    if (!S) return;
    const P = { A: [40, 110], B: [320, 110], R1: [180, 40], R2: [180, 110], R3: [180, 180] };
    lineEl(S, 'aR1', P.A, P.R1, 'w1'); lineEl(S, 'R1b', P.R1, P.B, 'w1');
    lineEl(S, 'aR2', P.A, P.R2, 'w2'); lineEl(S, 'R2b', P.R2, P.B, 'w2');
    lineEl(S, 'aR3', P.A, P.R3, 'w3'); lineEl(S, 'R3b', P.R3, P.B, 'w3');
    const tube = opt(svg('rect', { 'data-k': 'tube', x: 68, y: 100, width: 224, height: 20, rx: 10 }, S));
    tube.setAttribute('style', 'fill:var(--signal-soft);stroke:var(--signal);stroke-width:2');
    box(S, 'A', P.A[0], P.A[1], 50, 30, 'A');
    box(S, 'B', P.B[0], P.B[1], 50, 30, 'B');
    box(S, 'R1', P.R1[0], P.R1[1], 36, 22, 'R1', { fs: 9 });
    box(S, 'R3', P.R3[0], P.R3[1], 36, 22, 'R3', { fs: 9 });
    opt(tag(S, 'p1', 't1', 46, ''));
    opt(tag(S, 'p2', 't2', 46, ''));
    opt(tag(S, 'p3', 't3', 46, ''));
    const T = (a, b, c) => ({ t1: a || '', t2: b || '', t3: c || '' });
    const k3 = [['w1', 'Blue: top path'], ['w2', 'Orange: middle path'], ['w3', 'Purple: bottom path, slowest']];
    const kTube = [['signal', 'Blue tube: one connection, set up first']];
    scene('#svc-svg', '#svc-key', '#svc-count', '#svc-scrolly', [
      { show: [], key: k3, count: 'Paths from A to B: <b>3</b>' },
      { show: ['tube', 'p1'], on: ['A', 'B'], at: { p1: [180, 110] }, text: T('set up'), key: kTube, count: 'Phase 1: <b>set up</b> · settings agreed' },
      { show: ['tube', 'p1', 'p2', 'p3'], at: { p1: [250, 110], p2: [190, 110], p3: [130, 110] }, text: T('1', '2', '3'), key: kTube, count: 'Arrive in order: <b>1, 2, 3</b>' },
      { show: ['tube', 'p1'], at: { p1: [180, 110] }, text: T('release'), key: kTube, count: 'Phases: set up, use, <b>release</b>' },
      { show: ['p1', 'p2', 'p3'], hot: ['aR1', 'aR2', 'aR3'], at: { p1: [110, 145], p2: [110, 75], p3: [110, 110] }, text: T('1 to B', '2 to B', '3 to B'), key: k3, count: 'Order on arrival: <b>?</b>' },
      { show: ['p1', 'p2', 'p3'], hot: ['R1b', 'R2b', 'R3b'], at: { p1: [230, 155], p2: [270, 85], p3: [262, 110] }, text: T('1 to B', '2 to B', '3 to B'), key: k3, count: 'Arrived: <b>2, 1, 3</b> · each with full address' },
      { show: ['p1', 'p2'], good: ['aR2', 'R2b'], at: { p1: [250, 110], p2: [110, 110] }, text: T('data', 'ack'), key: [['ok', 'Green: data delivered and acknowledged']], count: 'Reliable: <b>yes</b> · extra time: one ack' },
      { show: ['tube', 'p1', 'p2', 'p3'], at: { p1: [180, 110], p2: [110, 145], p3: [250, 75] }, text: T('TCP', 'UDP', 'ping'), key: kTube.concat([['w1', 'Lines: no connection, each packet alone']]), count: 'Connection: <b>TCP</b> · none: <b>UDP, IP, ping</b>' }
    ]);
  })();

  /* =====================================================
     Lab: service primitives on a layer stack
     ===================================================== */
  (function () {
    const host = $('#lab-prim');
    if (!host) return;
    const S = $('#prim-svg');
    const CX = 70, SX = 290, LY = { App: 40, Transport: 95, Network: 150, Link: 205 };
    const names = Object.keys(LY);
    txt(S, null, CX, 14, 'CLIENT', 'side-t');
    txt(S, null, SX, 14, 'SERVER', 'side-t');
    for (let i = 0; i < 3; i++) {
      const a = LY[names[i]] + 15, b = LY[names[i + 1]] - 15;
      lineEl(S, 'c' + i, [CX, a], [CX, b], 'w1');
      lineEl(S, 's' + i, [SX, a], [SX, b], 'w1');
    }
    pathEl(S, 'wire', 'M' + CX + ' 220 V 236 H ' + SX + ' V 220', 'wb');
    names.forEach(n => {
      box(S, 'C' + n, CX, LY[n], 100, 30, n, { fs: 9 });
      box(S, 'S' + n, SX, LY[n], 100, 30, n, { fs: 9 });
    });
    const hName = { Transport: 'TH', Network: 'NH', Link: 'LH' };
    ['Transport', 'Network', 'Link'].forEach(n => {
      txt(S, 'cT' + n, CX + 56, LY[n] + 3, '', 'side-tag', 'start');
      txt(S, 'sT' + n, SX - 56, LY[n] + 3, '', 'side-tag', 'end');
    });
    const pk = opt(svg('g', { class: 'mv', 'data-k': 'pk' }, S));
    pk.style.transform = 'translate(180px,236px)';
    unit(pk, null, -66, 0, [['LH', 'seg-h2', 18], ['NH', 'seg-h3', 18], ['TH', 'seg-h4', 18]]);
    const pl = svg('rect', { class: 'pkt', x: -12, y: -9, width: 78, height: 18, rx: 3 }, pk);
    txt(pk, 'pkl', 27, 3, '', 'tag-pk');
    const dir = opt(txt(S, 'dir', 180, 222, '', 'side-t'));
    const pkOut = $('#prim-pk'), lastOut = $('#prim-last'), row = $('#prim-row');

    /* who: 'c' client sends, 's' server sends, null no packet */
    const CO = [
      { caption: 'The server calls <b>LISTEN</b>. It blocks and waits for a connection. No packet yet.', prim: 'LISTEN', who: null, n: 0, used: ['LISTEN'] },
      { caption: 'The client calls <b>CONNECT</b>. Packet 1, the <b>connection request</b>, goes down the client, gets three headers, crosses the wire and is unwrapped up the server.', prim: 'CONNECT', who: 'c', lab: 'conn request', n: 1, used: ['LISTEN', 'CONNECT'] },
      { caption: 'The server\'s LISTEN unblocks and it accepts. Packet 2, the <b>accept response</b>, goes back. The client\'s CONNECT returns: the connection exists.', prim: '(accept)', who: 's', lab: 'accept', n: 2, used: ['LISTEN', 'CONNECT'] },
      { caption: 'The server calls <b>RECEIVE</b> to wait. The client calls <b>SEND</b>: packet 3, the <b>request for data</b>.', prim: 'SEND', who: 'c', lab: 'request', n: 3, used: ['LISTEN', 'CONNECT', 'RECEIVE', 'SEND'] },
      { caption: 'The server does the work and calls <b>SEND</b>: packet 4, the <b>reply</b>. The client\'s <b>RECEIVE</b> gets it.', prim: 'SEND', who: 's', lab: 'reply', n: 4, used: ['LISTEN', 'CONNECT', 'RECEIVE', 'SEND'] },
      { caption: 'The client is done and calls <b>DISCONNECT</b>: packet 5.', prim: 'DISCONNECT', who: 'c', lab: 'disconnect', n: 5, used: ['LISTEN', 'CONNECT', 'RECEIVE', 'SEND', 'DISCONNECT'] },
      { caption: 'The server calls <b>DISCONNECT</b> too: packet 6. The connection is released. Total: <b>6 packets</b> for one question and one answer.', prim: 'DISCONNECT', who: 's', lab: 'disconnect', n: 6, used: ['LISTEN', 'CONNECT', 'RECEIVE', 'SEND', 'DISCONNECT'], done: true }
    ];
    const CL = [
      { caption: 'No connection. The server calls <b>RECEIVE</b> and waits. No packet yet.', prim: 'RECEIVE', who: null, n: 0, used: ['RECEIVE'] },
      { caption: 'The client calls <b>SEND</b>: packet 1, the request, carrying the server\'s <b>full address</b>. No set-up first.', prim: 'SEND', who: 'c', lab: 'request', n: 1, used: ['RECEIVE', 'SEND'] },
      { caption: 'The server calls <b>SEND</b>: packet 2, the reply. Total: <b>2 packets</b>. Faster, but if a packet is lost or late, nothing in this service notices.', prim: 'SEND', who: 's', lab: 'reply', n: 2, used: ['RECEIVE', 'SEND'], done: true }
    ];
    const ALL = ['LISTEN', 'CONNECT', 'RECEIVE', 'SEND', 'DISCONNECT'];
    const render = (i, s) => {
      const st = { show: [], hot: [], on: [], ok: [], text: { pkl: s.lab || '', dir: '' } };
      ['Transport', 'Network', 'Link'].forEach(n => { st.text['cT' + n] = ''; st.text['sT' + n] = ''; });
      if (s.who) {
        st.show.push('pk', 'dir');
        const snd = s.who, rcv = snd === 'c' ? 's' : 'c';
        st.hot.push(snd + '0', snd + '1', snd + '2', 'wire', rcv + '0', rcv + '1', rcv + '2');
        names.forEach(n => st.on.push((snd === 'c' ? 'C' : 'S') + n));
        if (s.done) names.forEach(n => st.ok.push((rcv === 'c' ? 'C' : 'S') + n));
        ['Transport', 'Network', 'Link'].forEach(n => {
          st.text[snd + 'T' + n] = '+' + hName[n];
          st.text[rcv + 'T' + n] = '-' + hName[n];
          st.on.push(snd + 'T' + n, rcv + 'T' + n);
        });
        st.text.dir = snd === 'c' ? 'client to server' : 'server to client';
      } else {
        st.on.push('SApp');
      }
      applyState(S, st);
      pkOut.textContent = s.n;
      lastOut.textContent = s.prim;
      row.innerHTML = ALL.map(p => '<code class="' + (p === s.prim ? 'on' : '') + '"' + (s.used.includes(p) ? '' : ' style="opacity:.35"') + '>' + p + '</code>').join('');
    };
    $('#prim-key').innerHTML = keyHTML([['w4', 'TH: transport header', 0], ['w3', 'NH: network header'], ['w2', 'LH: link header'], ['w1', 'Blue: interfaces between layers'], ['wbase', 'Grey: the wire']]);
    const st = new Stepper(host, { steps: CO, render: render });
    seg($('#prim-mode'), v => st.setSteps(v === 'cl' ? CL : CO, render));
  })();

  /* bytes sent and efficiency when n layers each add an h-byte header to an m-byte message */
  function ovModel(M, N, H) { const hdr = N * H, tot = M + hdr; return { hdr, tot, eff: M / tot, share: hdr / tot }; }
  /* packets for q request-reply pairs; connection-oriented adds 2 to set up and 2 to release */
  function packets(q, co) { return 2 * q + (co ? 4 : 0); }

  /* =====================================================
     Lab: what do headers cost?
     ===================================================== */
  (function () {
    const m = $('#ov-m'), n = $('#ov-n'), h = $('#ov-h');
    if (!m) return;
    const bar = $('#ov-bar');
    $('#ov-key').innerHTML = keyHTML([['signal', 'Blue: your data'], ['w3', 'Purple and pink: one header per layer']]);
    const pct = x => (Math.round(x * 1000) / 10).toFixed(1) + '%';
    const upd = () => {
      const M = +m.value, N = +n.value, H = +h.value;
      const o = ovModel(M, N, H), hdr = o.hdr, tot = o.tot, eff = o.eff;
      $('#ov-mv').textContent = M; $('#ov-nv').textContent = N; $('#ov-hv').textContent = H;
      $('#ov-tot').textContent = tot;
      $('#ov-eff').textContent = pct(eff);
      $('#ov-share').textContent = pct(hdr / tot);
      let html = '';
      for (let i = 0; i < N; i++) html += '<span title="header ' + (i + 1) + '" style="width:' + (H / tot * 100) + '%;background:var(--' + (i % 2 ? 'w4' : 'w3') + ')"></span>';
      html += '<span title="data" style="width:' + (M / tot * 100) + '%;background:var(--signal)"></span>';
      bar.innerHTML = html;
      const ins = $('#ov-ins');
      ins.innerHTML = eff >= 0.9
        ? 'Headers cost <b>' + hdr + '</b> bytes, only ' + pct(hdr / tot) + ' of the line. Long messages hide the overhead.'
        : eff >= 0.7
          ? 'Headers now take ' + pct(hdr / tot) + ' of the line. Every extra layer adds ' + H + ' more bytes to <b>every</b> message.'
          : 'Headers take ' + pct(hdr / tot) + ' of the line: more than a quarter is control, not data. Short messages pay most, which is why chat and UPI traffic is header heavy.';
    };
    [m, n, h].forEach(x => x.addEventListener('input', upd));
    upd();
  })();
  window.L2 = { ovModel, packets };
})();
