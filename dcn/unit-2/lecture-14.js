/* L14 Transport layer: service scene, demultiplexing lab, header explorer,
   connection set-up scene, release scene, TCP conversation lab, UDP decoder */
(function () {
  const { svg, $, $$, seg } = window.Cls;
  const keyHTML = list => (list || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');

  /* ---------- time diagram helper ---------- */
  function timeline(SV, o) {
    const xL = o.xL || 70, xR = o.xR || 290, top = o.top || 26, bot = o.bot || 252;
    const base = svg('g', {}, SV);
    svg('line', { class: 'link wb', x1: xL, y1: top, x2: xL, y2: bot }, base);
    svg('line', { class: 'link wb', x1: xR, y1: top, x2: xR, y2: bot }, base);
    const tl = svg('text', { class: 'n-label', x: xL, y: top - 8, 'text-anchor': 'middle', style: 'font-weight:700' }, base);
    const tr = svg('text', { class: 'n-label', x: xR, y: top - 8, 'text-anchor': 'middle', style: 'font-weight:700' }, base);
    tl.textContent = o.L; tr.textContent = o.R;
    const dyn = svg('g', {}, SV);
    function arrow(m) {
      const x1 = m.f === 'L' ? xL : xR, x2 = m.f === 'L' ? xR : xL;
      let ex = x2, ey = m.y2;
      if (m.lost) { ex = x1 + (x2 - x1) * 0.55; ey = m.y1 + (m.y2 - m.y1) * 0.55; }
      const c = m.c || 'w1';
      svg('line', { class: 'link ' + (c === 'bad' ? 'bad' : c), x1, y1: m.y1, x2: ex, y2: ey }, dyn);
      if (m.lost) {
        svg('line', { class: 'xmark', x1: ex - 6, y1: ey - 6, x2: ex + 6, y2: ey + 6 }, dyn);
        svg('line', { class: 'xmark', x1: ex + 6, y1: ey - 6, x2: ex - 6, y2: ey + 6 }, dyn);
      } else {
        const L = Math.hypot(ex - x1, ey - m.y1), ux = (ex - x1) / L, uy = (ey - m.y1) / L;
        const p = [[ex, ey], [ex - 9 * ux - 4 * uy, ey - 9 * uy + 4 * ux], [ex - 9 * ux + 4 * uy, ey - 9 * uy - 4 * ux]];
        svg('polygon', { class: 'ah ' + c, points: p.map(q => q.join(',')).join(' ') }, dyn);
      }
      const mx = (x1 + ex) / 2, my = (m.y1 + ey) / 2;
      const t = svg('text', { class: 'mlab', x: mx, y: my - 4, 'text-anchor': 'middle', style: 'paint-order:stroke;stroke:var(--panel);stroke-width:3px' }, dyn);
      t.textContent = m.t;
    }
    function note(n) {
      const x = n.s === 'L' ? xL - 5 : xR + 5;
      const t = svg('text', { class: 'side' + (n.on ? ' on' : ''), x, y: n.y, 'text-anchor': n.s === 'L' ? 'end' : 'start' }, dyn);
      if (n.bad) t.setAttribute('style', 'fill:var(--bad);font-weight:700');
      if (n.good) t.setAttribute('style', 'fill:var(--ok);font-weight:700');
      t.textContent = n.t;
    }
    function render(st) {
      while (dyn.firstChild) dyn.removeChild(dyn.firstChild);
      base.style.display = st.hide ? 'none' : '';
      if (st.hide) return;
      (st.msgs || []).forEach(arrow);
      (st.notes || []).forEach(note);
    }
    return { render, dyn, base };
  }

  /* ================= Scene 1: service and primitives ================= */
  const SV1 = $('#svc');
  const T1 = timeline(SV1, { L: 'Client app', R: 'Server', xL: 74, xR: 286, top: 30, bot: 252 });
  /* layer stacks */
  const stack = svg('g', {}, SV1);
  const LAYERS = ['Application', 'Transport', 'Network', 'Data link', 'Physical'];
  const lay = {};
  const drawStack = (x, w, n, id, title) => {
    svg('text', { class: 'n-label', x: x + w / 2, y: 30, 'text-anchor': 'middle', style: 'font-weight:700' }, stack).textContent = title;
    LAYERS.slice(5 - n).forEach((nm, i) => {
      const y = 40 + (5 - n + i) * 34;
      const r = svg('rect', { class: 'lay', x, y, width: w, height: 28, rx: 6 }, stack);
      svg('text', { class: 'n-small', x: x + w / 2, y: y + 18, 'text-anchor': 'middle' }, stack).textContent = nm;
      lay[id + i] = r;
    });
  };
  drawStack(8, 92, 5, 'H', 'Phone');
  drawStack(134, 92, 3, 'R', 'Router');
  drawStack(260, 92, 5, 'S', 'Server');
  const e2e = svg('line', { class: 'link w1', x1: 100, y1: 88, x2: 260, y2: 88, 'stroke-dasharray': '6 5' }, stack);
  const hop1 = svg('line', { class: 'link w2', x1: 100, y1: 190, x2: 134, y2: 190 }, stack);
  const hop2 = svg('line', { class: 'link w2', x1: 226, y1: 190, x2: 260, y2: 190 }, stack);
  const lostX = svg('g', {}, stack);
  svg('line', { class: 'xmark', x1: 111, y1: 176, x2: 123, y2: 188 }, lostX);
  svg('line', { class: 'xmark', x1: 123, y1: 176, x2: 111, y2: 188 }, lostX);
  svg('text', { class: 'side', x: 117, y: 216, 'text-anchor': 'middle', style: 'fill:var(--bad);font-weight:700' }, lostX).textContent = 'lost';
  const provider = svg('g', {}, stack);
  svg('text', { class: 'side on', x: 180, y: 250, 'text-anchor': 'middle' }, provider).textContent = 'Layers 1 to 4: transport service provider';
  svg('text', { class: 'side on', x: 180, y: 12, 'text-anchor': 'middle' }, provider).textContent = 'Application: transport service user';
  /* nesting */
  const nest = svg('g', {}, SV1);
  const NB = [[10, 340, 'Frame', 'wbase'], [40, 300, 'Packet', 'w3'], [70, 240, 'TPDU', 'w1']];
  NB.forEach(([x, w, t, c], i) => {
    svg('rect', { x, y: 60 + i * 34, width: w, height: 150 - i * 68 + 40, rx: 8, style: 'fill:none;stroke:var(--' + c + ');stroke-width:2.5' }, nest);
    svg('text', { class: 'n-label', x: x + 6, y: 76 + i * 34, style: 'fill:var(--' + c + ');font-weight:700' }, nest).textContent = t + ' header';
  });
  svg('rect', { class: 'lay on', x: 100, y: 150, width: 180, height: 30, rx: 6 }, nest);
  svg('text', { class: 'n-label', x: 190, y: 169, 'text-anchor': 'middle' }, nest).textContent = 'Payload: the order';

  const P = {
    listen: { s: 'R', y: 44, t: 'LISTEN' },
    cr: { f: 'L', y1: 58, y2: 84, t: 'CONNECTION REQUEST', c: 'w1' },
    connect: { s: 'L', y: 60, t: 'CONNECT' },
    ca: { f: 'R', y1: 92, y2: 118, t: 'CONNECTION ACCEPTED', c: 'w2' },
    recv: { s: 'R', y: 132, t: 'RECEIVE' },
    data: { f: 'L', y1: 138, y2: 164, t: 'DATA (the order)', c: 'w1' },
    send: { s: 'L', y: 140, t: 'SEND' },
    dr1: { f: 'L', y1: 180, y2: 206, t: 'DISCONNECTION REQUEST', c: 'w1' },
    disc1: { s: 'L', y: 182, t: 'DISCONNECT' },
    dr2: { f: 'R', y1: 214, y2: 240, t: 'DISCONNECTION REQUEST', c: 'w2' },
    disc2: { s: 'R', y: 216, t: 'DISCONNECT' }
  };
  const on = n => Object.assign({}, n, { on: true });
  const tkey = [['w1', 'Blue: TPDU from the client'], ['w2', 'Orange: TPDU from the server'], ['', 'Grey text: the primitive a program calls']];
  const S1 = [
    { mode: 'stack', e2e: 1, hops: 1, hi: ['H1', 'S1'], key: [['w1', 'Blue dashed: transport talks end to end'], ['w2', 'Orange: physical links, hop by hop']], count: 'Transport: <b>end to end</b>' },
    { mode: 'stack', e2e: 1, hops: 1, lost: 1, hi: ['R0', 'R1', 'R2'], key: [['bad', 'Red: the network may lose a packet'], ['w1', 'Blue dashed: transport repairs it end to end']], count: 'Network: run by carriers' },
    { mode: 'stack', prov: 1, hi: ['H1', 'H2', 'H3', 'H4', 'S1', 'S2', 'S3', 'S4'], key: [['signal', 'Blue boxes: layers 1 to 4, the provider']], count: 'Provider and <b>user</b>' },
    { mode: 'nest', key: [['wbase', 'Grey: frame (data link)'], ['w3', 'Purple: packet (network)'], ['w1', 'Blue: TPDU (transport)']], count: 'TPDU in packet in frame' },
    { mode: 'time', notes: [on(P.listen)], msgs: [], key: tkey, count: 'Server <b>blocks</b>' },
    { mode: 'time', notes: [P.listen, on(P.connect)], msgs: [P.cr, P.ca], key: tkey, count: 'Connection <b>open</b>' },
    { mode: 'time', notes: [P.listen, P.connect, Object.assign({}, P.recv, { t: 'RECEIVE ?', on: true })], msgs: [P.cr, P.ca], key: tkey, count: 'RECEIVE sends: <b>?</b>' },
    { mode: 'time', notes: [P.listen, P.connect, on(P.recv), on(P.send)], msgs: [P.cr, P.ca, P.data], key: tkey, count: 'Order sent as <b>DATA</b>' },
    { mode: 'time', notes: [P.listen, P.connect, P.recv, P.send, on(P.disc1), on(P.disc2)], msgs: [P.cr, P.ca, P.data, P.dr1, P.dr2], key: tkey, count: 'Both sides <b>disconnect</b>' },
    { mode: 'time', notes: [{ s: 'R', y: 40, t: 'SOCKET', on: true }, { s: 'R', y: 51, t: 'BIND', on: true }, { s: 'R', y: 62, t: 'LISTEN', on: true }, { s: 'R', y: 73, t: 'ACCEPT', on: true }, { s: 'L', y: 48, t: 'SOCKET', on: true }, { s: 'L', y: 60, t: 'CONNECT', on: true }, { s: 'L', y: 140, t: 'SEND' }, { s: 'R', y: 132, t: 'RECEIVE' }, { s: 'L', y: 182, t: 'CLOSE', on: true }, { s: 'R', y: 216, t: 'CLOSE', on: true }],
      msgs: [P.cr, P.ca, P.data, P.dr1, P.dr2], key: tkey.concat([['', 'Blue text: Berkeley socket calls']]), count: 'Berkeley <b>sockets</b>' }
  ];
  Path.scrolly($('#svc-scrolly'), i => {
    const s = S1[i] || S1[0];
    stack.style.display = s.mode === 'stack' ? '' : 'none';
    nest.style.display = s.mode === 'nest' ? '' : 'none';
    T1.render(s.mode === 'time' ? s : { hide: true });
    e2e.style.display = s.e2e ? '' : 'none';
    hop1.style.display = hop2.style.display = s.hops ? '' : 'none';
    lostX.style.display = s.lost ? '' : 'none';
    provider.style.display = s.prov ? '' : 'none';
    Object.keys(lay).forEach(k => lay[k].setAttribute('class', 'lay' + ((s.hi || []).includes(k) ? ' on' : '')));
    $('#svc-key').innerHTML = keyHTML(s.key);
    $('#svc-count').innerHTML = s.count;
  });

  /* ================= Demultiplexing lab ================= */
  const SOCKS = [
    { id: 'l443', t: 'LISTEN  203.0.113.5:443  (any remote)' },
    { id: 'c1', t: '203.0.113.5:443  ↔  198.51.100.7:50213' },
    { id: 'c2', t: '203.0.113.5:443  ↔  198.51.100.9:51000' },
    { id: 'c3', t: '203.0.113.5:443  ↔  198.51.100.7:50214' },
    { id: 'l25', t: 'LISTEN  203.0.113.5:25  (mail server)' }
  ];
  const SEGS = [
    { to: 'c1', m: 'Source 198.51.100.7:50213 matches connection 1 exactly. Delivered to that customer\'s socket.' },
    { to: 'c2', m: 'Source 198.51.100.9:51000 matches connection 2.' },
    { to: 'c3', m: 'Same IP as connection 1 but port 50214: a second browser tab is a different connection. Delivered to connection 3.' },
    { to: 'l443', m: 'A SYN from a new client 192.0.2.44:49999 matches no connection, so it goes to the listening socket, which ACCEPTs it as a new connection.' },
    { to: 'l25', m: 'Destination port 25: delivered to the mail server, not the website.' },
    { to: null, m: 'No socket uses port 8080. TCP answers with a RST segment and the data is dropped.' }
  ];
  const sockBox = $('#dm-socks');
  sockBox.innerHTML = SOCKS.map(s => '<div data-id="' + s.id + '">' + s.t + '</div>').join('');
  seg($('#dm-pick'), v => {
    const s = SEGS[+v];
    $$('div', sockBox).forEach(d => {
      d.classList.toggle('hit', d.dataset.id === s.to);
      d.classList.toggle('miss', d.dataset.id !== s.to);
    });
    const m = $('#dm-msg');
    m.className = 'msg ' + (s.to ? 'ok' : 'bad');
    m.textContent = s.m;
  })('0');

  /* ================= Header explorer ================= */
  const HD = {
    udp: [['Source port', 16, 'Port of the sending process. Optional in UDP (0 if not used). Usually an ephemeral port on a client.'],
      ['Destination port', 16, 'Port of the receiving process, for example 53 for DNS.'],
      ['Length', 16, 'Total length of the user datagram, header plus data, in bytes. At least 8.'],
      ['Checksum', 16, 'Error check over a pseudo-header (IP addresses, protocol, length), the UDP header and the data. In IPv4 it may be 0, meaning not used.']],
    tcp: [['Source port', 16, 'Port of the sending process.'], ['Destination port', 16, 'Port of the receiving process.'],
      ['Sequence number', 32, 'Number of the first data byte in this segment. In a SYN it is the initial sequence number (ISN).'],
      ['Acknowledgement number', 32, 'The next byte the sender expects to receive. Valid only when the ACK flag is set.'],
      ['HLEN', 4, 'Header length in 4-byte words: 5 means 20 bytes, 15 means 60 bytes.'],
      ['Reserved', 6, 'Kept for future use (later standards took some of these bits for congestion flags).'],
      ['U', 1, 'URG: the urgent pointer field is valid.'], ['A', 1, 'ACK: the acknowledgement number is valid.'],
      ['P', 1, 'PSH: push the data to the application now.'], ['R', 1, 'RST: reset (abort) the connection.'],
      ['S', 1, 'SYN: synchronise sequence numbers; used to open a connection.'], ['F', 1, 'FIN: the sender has finished sending; used to close.'],
      ['Window size', 16, 'How many bytes the receiver is willing to accept now (flow control, Lecture 15).'],
      ['Checksum', 16, 'Error check over a pseudo-header, the TCP header and the data. Required in TCP.'],
      ['Urgent pointer', 16, 'Points to the end of urgent data when URG is set.'],
      ['Options and padding (0 to 40 bytes)', 32, 'For example maximum segment size, window scale, timestamps, selective acknowledgement.']]
  };
  function drawHdr(kind) {
    const g = $('#hdr-grid');
    g.innerHTML = '<div class="ruler"><span>bit 0</span><span>16</span><span>31</span></div>' +
      HD[kind].map((f, i) => '<button type="button" style="--w:' + f[1] + '" data-i="' + i + '" aria-pressed="false">' + f[0] + (f[1] >= 8 ? '<br><small>' + f[1] + ' bits</small>' : '') + '</button>').join('');
    const exp = $('#hdr-exp');
    exp.innerHTML = kind === 'udp' ? 'UDP: <b>8 bytes</b>, four fields of 16 bits. Tap a field.' : 'TCP: <b>20 bytes</b> without options, up to <b>60</b> with options. Tap a field.';
    $$('button', g).forEach(b => b.addEventListener('click', () => {
      $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      const f = HD[kind][+b.dataset.i];
      exp.innerHTML = '<b>' + f[0] + '</b> (' + f[1] + (f[0].startsWith('Options') ? ' bits per row' : ' bits') + '): ' + f[2];
    }));
  }
  seg($('#hdr-pick'), drawHdr)('udp');

  /* ================= Scene 2: connection set-up ================= */
  const T2 = timeline($('#conn'), { L: 'Host 1', R: 'Host 2', xL: 74, xR: 286 });
  const ck = [['w1', 'Blue: from host 1'], ['w2', 'Orange: from host 2'], ['bad', 'Red dashed: old delayed duplicate', 1]];
  const S2 = [
    { msgs: [{ f: 'L', y1: 40, y2: 150, t: 'Pay ₹18,000 (copy 1, delayed)', c: 'bad' }, { f: 'L', y1: 80, y2: 108, t: 'Pay ₹18,000 (copy 2)', c: 'w1' }],
      notes: [{ s: 'L', y: 78, t: 'timeout, resend' }, { s: 'R', y: 110, t: 'paid' }, { s: 'R', y: 152, t: 'paid again!', bad: true }], key: [['w1', 'Blue: request'], ['bad', 'Red dashed: delayed duplicate', 1]], count: 'Paid <b style="color:var(--bad)">twice</b>' },
    { msgs: [], notes: [{ s: 'L', y: 80, t: 'new port', bad: true }, { s: 'L', y: 92, t: 'every time?', bad: true }, { s: 'R', y: 80, t: 'remember', bad: true }, { s: 'R', y: 92, t: 'every old', bad: true }, { s: 'R', y: 104, t: 'connection?', bad: true }],
      key: [['bad', 'Red: ideas that fail (server cannot be found; memory lost in a crash)']], count: 'Two ideas that <b>fail</b>' },
    { msgs: [{ f: 'L', y1: 50, y2: 200, t: 'old packet', c: 'bad', lost: true }], notes: [{ s: 'R', y: 130, t: 'dies after T' }],
      key: [['bad', 'Red: an old packet killed when its lifetime T runs out', 1]], count: 'Lifetime limited to <b>T</b>' },
    { msgs: [], notes: [{ s: 'L', y: 60, t: 'clock → x', on: true }, { s: 'R', y: 60, t: 'clock → y', on: true }, { s: 'L', y: 76, t: 'x = 8000' }, { s: 'R', y: 76, t: 'y = 15000' }],
      key: [['', 'Each side picks its starting number from a clock']], count: 'ISN from a <b>clock</b>' },
    { msgs: [{ f: 'L', y1: 40, y2: 90, t: 'CR (old)', c: 'bad' }, { f: 'R', y1: 100, y2: 140, t: 'ACCEPT', c: 'w2' }], notes: [{ s: 'R', y: 160, t: '?', on: true }],
      key: ck, count: 'Two-way: <b>?</b>' },
    { msgs: [{ f: 'L', y1: 40, y2: 80, t: 'CR (seq = x)', c: 'w1' }, { f: 'R', y1: 90, y2: 130, t: 'ACK (seq = y, ACK = x)', c: 'w2' }, { f: 'L', y1: 140, y2: 180, t: 'DATA (seq = x, ACK = y)', c: 'w1' }],
      notes: [{ s: 'R', y: 200, t: 'connected', good: true }, { s: 'L', y: 200, t: 'connected', good: true }], key: ck.slice(0, 2), count: 'Normal: <b>3 messages</b>' },
    { msgs: [{ f: 'L', y1: 40, y2: 80, t: 'CR (seq = x), old', c: 'bad' }, { f: 'R', y1: 90, y2: 130, t: 'ACK (seq = y, ACK = x)', c: 'w2' }, { f: 'L', y1: 140, y2: 180, t: 'REJECT (ACK = y)', c: 'w1' }],
      notes: [{ s: 'L', y: 134, t: 'I never asked' }, { s: 'R', y: 200, t: 'gives up', good: true }], key: ck, count: 'Old request: <b>rejected</b>' },
    { msgs: [{ f: 'L', y1: 34, y2: 70, t: 'CR (seq = x), old', c: 'bad' }, { f: 'R', y1: 80, y2: 120, t: 'ACK (seq = y, ACK = x)', c: 'w2' }, { f: 'L', y1: 60, y2: 160, t: 'DATA (seq = x, ACK = z), old', c: 'bad' }, { f: 'L', y1: 170, y2: 210, t: 'REJECT (ACK = y)', c: 'w1' }],
      notes: [{ s: 'R', y: 176, t: 'z ≠ y: old,', good: true }, { s: 'R', y: 188, t: 'discard', good: true }], key: ck, count: 'Old data: <b>discarded</b>' },
    { msgs: [{ f: 'L', y1: 40, y2: 80, t: 'SYN, seq 8000', c: 'w1' }, { f: 'R', y1: 90, y2: 130, t: 'SYN+ACK, seq 15000, ack 8001', c: 'w2' }, { f: 'L', y1: 140, y2: 180, t: 'ACK, seq 8001, ack 15001', c: 'w1' }],
      notes: [{ s: 'L', y: 40, t: 'CONNECT' }, { s: 'R', y: 40, t: 'LISTEN' }], key: ck.slice(0, 2), count: 'TCP: SYN, SYN+ACK, ACK' },
    { msgs: [{ f: 'L', y1: 40, y2: 80, t: 'SYN, seq 8000', c: 'w1' }, { f: 'R', y1: 90, y2: 130, t: 'SYN+ACK, seq 15000, ack 8001', c: 'w2' }, { f: 'L', y1: 140, y2: 180, t: 'ACK, seq 8001, ack 15001', c: 'w1' }, { f: 'L', y1: 192, y2: 232, t: 'DATA 200 bytes, seq ?', c: 'w1' }],
      notes: [], key: ck.slice(0, 2), count: 'Order segment seq: <b>?</b>' },
    { msgs: [{ f: 'L', y1: 40, y2: 76, t: 'SYN, seq 8000', c: 'w1' }, { f: 'R', y1: 84, y2: 120, t: 'SYN+ACK, seq 15000, ack 8001', c: 'w2' }, { f: 'L', y1: 128, y2: 164, t: 'ACK, seq 8001, ack 15001', c: 'w1' }, { f: 'L', y1: 172, y2: 208, t: 'DATA seq 8001 (bytes 8001-8200)', c: 'w1' }, { f: 'R', y1: 214, y2: 248, t: 'ACK, ack 8201', c: 'w2' }],
      notes: [{ s: 'R', y: 210, t: 'order in', good: true }], key: ck.slice(0, 2), count: 'Data seq <b>8001</b>, ack <b>8201</b>' }
  ];
  Path.scrolly($('#conn-scrolly'), i => {
    const s = S2[i] || S2[0];
    T2.render(s);
    $('#conn-key').innerHTML = keyHTML(s.key);
    $('#conn-count').innerHTML = s.count;
  });

  /* ================= Scene 3: release ================= */
  const SV3 = $('#rel');
  const T3 = timeline(SV3, { L: 'Host 1', R: 'Host 2', xL: 74, xR: 286 });
  const army = svg('g', {}, SV3);
  svg('polygon', { class: 'lay', points: '0,230 40,110 110,230' }, army);
  svg('polygon', { class: 'lay', points: '250,230 320,110 360,230' }, army);
  svg('rect', { x: 18, y: 90, width: 66, height: 24, rx: 6, style: 'fill:var(--signal-soft);stroke:var(--w1);stroke-width:2' }, army);
  svg('text', { class: 'n-label', x: 51, y: 106, 'text-anchor': 'middle' }, army).textContent = 'Blue 1';
  svg('rect', { x: 278, y: 90, width: 66, height: 24, rx: 6, style: 'fill:var(--signal-soft);stroke:var(--w1);stroke-width:2' }, army);
  svg('text', { class: 'n-label', x: 311, y: 106, 'text-anchor': 'middle' }, army).textContent = 'Blue 2';
  svg('rect', { class: 'n-body', x: 136, y: 196, width: 88, height: 26, rx: 6 }, army);
  svg('text', { class: 'n-label', x: 180, y: 213, 'text-anchor': 'middle' }, army).textContent = 'White army';
  const amsg = svg('g', {}, army);
  const armyMsgs = (list, lastLost) => {
    while (amsg.firstChild) amsg.removeChild(amsg.firstChild);
    list.forEach((t, i) => {
      const y = 140 + i * 16, ltr = i % 2 === 0;
      const lost = lastLost && i === list.length - 1;
      const x1 = ltr ? 86 : 276, x2 = ltr ? 276 : 86;
      const ex = lost ? (x1 + x2) / 2 : x2;
      svg('line', { class: 'link ' + (lost ? 'bad' : (ltr ? 'w1' : 'w2')), x1, y1: y, x2: ex, y2: y }, amsg);
      const tx = svg('text', { class: 'mlab', x: (x1 + ex) / 2, y: y - 3, 'text-anchor': 'middle', style: 'paint-order:stroke;stroke:var(--panel);stroke-width:3px' }, amsg);
      tx.textContent = t;
      if (lost) { svg('line', { class: 'xmark', x1: ex - 5, y1: y - 5, x2: ex + 5, y2: y + 5 }, amsg); svg('line', { class: 'xmark', x1: ex + 5, y1: y - 5, x2: ex - 5, y2: y + 5 }, amsg); }
    });
  };
  const rk = [['w1', 'Blue: from host 1'], ['w2', 'Orange: from host 2'], ['bad', 'Red X: lost on the way']];
  const DR1 = { f: 'L', y1: 34, y2: 70, t: 'DR', c: 'w1' };
  const S3 = [
    { msgs: [{ f: 'L', y1: 34, y2: 64, t: 'DATA', c: 'w1' }, { f: 'R', y1: 80, y2: 170, t: 'DATA (in flight)', c: 'bad' }, { f: 'L', y1: 100, y2: 134, t: 'DR', c: 'w1' }],
      notes: [{ s: 'L', y: 104, t: 'closed' }, { s: 'R', y: 136, t: 'closed' }, { s: 'L', y: 174, t: 'data lost!', bad: true }], key: [['w1', 'Blue: from host 1'], ['bad', 'Red: data that arrives after release and is lost']], count: 'Asymmetric: data <b style="color:var(--bad)">lost</b>' },
    { msgs: [{ f: 'L', y1: 34, y2: 70, t: 'DR (I am done)', c: 'w1' }, { f: 'R', y1: 84, y2: 120, t: 'DATA (still allowed)', c: 'w2' }, { f: 'R', y1: 134, y2: 170, t: 'DR (me too)', c: 'w2' }],
      notes: [{ s: 'L', y: 124, t: 'still receives', good: true }, { s: 'L', y: 176, t: 'closed' }, { s: 'R', y: 176, t: 'closed' }], key: rk.slice(0, 2), count: 'Symmetric: <b>each way</b> closed' },
    { army: [], key: [['w1', 'Blue: the two allied armies (the two hosts)'], ['', 'White army in the valley: the unreliable network']], count: 'The <b>two-army</b> problem' },
    { army: ['Attack at dawn', 'OK', 'OK to your OK', '?'], key: [['w1', 'Blue: messenger from Blue 1'], ['w2', 'Orange: messenger from Blue 2']], count: 'Can both be <b>sure</b>?' },
    { army: ['Attack at dawn', 'OK', 'OK to your OK'], lastLost: true, key: [['w1', 'Blue: from Blue 1'], ['w2', 'Orange: from Blue 2'], ['bad', 'Red X: the last messenger, captured']], count: 'Last message may be <b style="color:var(--bad)">lost</b>' },
    { msgs: [DR1, { f: 'R', y1: 84, y2: 120, t: 'DR', c: 'w2' }, { f: 'L', y1: 134, y2: 170, t: 'ACK', c: 'w1' }],
      notes: [{ s: 'L', y: 36, t: 'start timer' }, { s: 'R', y: 86, t: 'start timer' }, { s: 'L', y: 136, t: 'release', good: true }, { s: 'R', y: 174, t: 'release', good: true }], key: rk.slice(0, 2), count: 'Normal: <b>DR, DR, ACK</b>' },
    { msgs: [DR1, { f: 'R', y1: 84, y2: 120, t: 'DR', c: 'w2' }, { f: 'L', y1: 134, y2: 170, t: 'ACK', c: 'w1', lost: true }],
      notes: [{ s: 'L', y: 136, t: 'release', good: true }, { s: 'R', y: 210, t: 'timeout:', on: true }, { s: 'R', y: 222, t: 'release', good: true }], key: rk, count: 'Final ACK <b style="color:var(--bad)">lost</b>' },
    { msgs: [DR1, { f: 'R', y1: 80, y2: 116, t: 'DR', c: 'w2', lost: true }, { f: 'L', y1: 140, y2: 170, t: 'DR (again)', c: 'w1' }, { f: 'R', y1: 178, y2: 208, t: 'DR', c: 'w2' }, { f: 'L', y1: 216, y2: 246, t: 'ACK', c: 'w1' }],
      notes: [{ s: 'L', y: 132, t: 'timeout:', on: true }, { s: 'L', y: 144, t: 'send DR' }, { s: 'L', y: 218, t: 'release', good: true }, { s: 'R', y: 250, t: 'release', good: true }], key: rk, count: 'Reply lost: <b>resend DR</b>' },
    { msgs: [DR1, { f: 'R', y1: 80, y2: 116, t: 'DR', c: 'w2', lost: true }, { f: 'L', y1: 136, y2: 172, t: 'DR', c: 'w1', lost: true }, { f: 'L', y1: 190, y2: 226, t: 'DR', c: 'w1', lost: true }],
      notes: [{ s: 'L', y: 132, t: 'timeout 1' }, { s: 'L', y: 186, t: 'timeout 2' }, { s: 'L', y: 236, t: 'N timeouts:', on: true }, { s: 'L', y: 248, t: 'release' }, { s: 'R', y: 160, t: 'timeout:', on: true }, { s: 'R', y: 172, t: 'release' }], key: rk, count: 'Give up after <b>N</b> tries' },
    { msgs: [{ f: 'L', y1: 34, y2: 64, t: 'FIN, seq x', c: 'w1' }, { f: 'R', y1: 72, y2: 102, t: 'ACK, ack x+1', c: 'w2' }, { f: 'R', y1: 112, y2: 142, t: 'DATA (half-close)', c: 'w2' }, { f: 'R', y1: 152, y2: 182, t: 'FIN, seq y', c: 'w2' }, { f: 'L', y1: 192, y2: 222, t: 'ACK, ack y+1', c: 'w1' }],
      notes: [{ s: 'L', y: 108, t: 'can still' }, { s: 'L', y: 120, t: 'receive' }, { s: 'L', y: 236, t: 'TIME_WAIT', on: true }, { s: 'L', y: 248, t: '2 × MSL' }, { s: 'R', y: 226, t: 'closed', good: true }], key: rk.slice(0, 2), count: 'TCP: <b>FIN</b> each way' }
  ];
  Path.scrolly($('#rel-scrolly'), i => {
    const s = S3[i] || S3[0];
    const isArmy = !!s.army;
    army.style.display = isArmy ? '' : 'none';
    T3.render(isArmy ? { hide: true } : s);
    if (isArmy) armyMsgs(s.army, s.lastLost);
    $('#rel-key').innerHTML = keyHTML(s.key);
    $('#rel-count').innerHTML = s.count;
  });

  /* ================= Lab: whole TCP conversation ================= */
  const M32 = 4294967296;
  const add = (a, b) => (a + b) % M32;
  function convo(x, y, n, m) {
    const R = [];
    R.push({ f: 'C', fl: 'SYN', seq: x, ack: '-', d: '-' });
    R.push({ f: 'S', fl: 'SYN+ACK', seq: y, ack: add(x, 1), d: '-' });
    R.push({ f: 'C', fl: 'ACK', seq: add(x, 1), ack: add(y, 1), d: '-' });
    if (n > 0) R.push({ f: 'C', fl: 'PSH+ACK', seq: add(x, 1), ack: add(y, 1), d: n + ' bytes: ' + add(x, 1) + ' to ' + add(x, n) });
    if (m > 0) {
      R.push({ f: 'S', fl: 'PSH+ACK', seq: add(y, 1), ack: add(x, 1 + n), d: m + ' bytes: ' + add(y, 1) + ' to ' + add(y, m) });
      R.push({ f: 'C', fl: 'ACK', seq: add(x, 1 + n), ack: add(y, 1 + m), d: '-' });
    } else if (n > 0) {
      R.push({ f: 'S', fl: 'ACK', seq: add(y, 1), ack: add(x, 1 + n), d: '-' });
    }
    R.push({ f: 'C', fl: 'FIN+ACK', seq: add(x, 1 + n), ack: add(y, 1 + m), d: '-' });
    R.push({ f: 'S', fl: 'FIN+ACK', seq: add(y, 1 + m), ack: add(x, 2 + n), d: '-' });
    R.push({ f: 'C', fl: 'ACK', seq: add(x, 2 + n), ack: add(y, 2 + m), d: '-' });
    return R;
  }
  const T4 = timeline($('#hs-svg'), { L: 'Client', R: 'Server', xL: 74, xR: 286, top: 26, bot: 326 });
  function hsDraw() {
    const xs = $('#hs-x').value.trim(), ys = $('#hs-y').value.trim();
    const n = +$('#hs-n').value, m = +$('#hs-m').value;
    $('#hs-nv').textContent = n; $('#hs-mv').textContent = m;
    const okN = s => /^\d{1,10}$/.test(s) && +s < M32;
    $('#hs-x').style.borderColor = okN(xs) ? '' : 'var(--bad)';
    $('#hs-y').style.borderColor = okN(ys) ? '' : 'var(--bad)';
    if (!okN(xs) || !okN(ys)) { $('#hs-insight').innerHTML = '<b style="color:var(--bad)">Each ISN must be a whole number from 0 to 4294967295 (32 bits).</b>'; return; }
    const x = +xs, y = +ys;
    const R = convo(x, y, n, m);
    $('#hs-rows').innerHTML = R.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + (r.f === 'C' ? 'Client' : 'Server') + '</td><td class="' + (r.f === 'C' ? 'c1' : 'c2') + '">' + r.fl + '</td><td>' + r.seq + '</td><td>' + r.ack + '</td><td>' + r.d + '</td></tr>').join('');
    T4.render({ msgs: R.map((r, i) => ({ f: r.f === 'C' ? 'L' : 'R', y1: 36 + i * 32, y2: 60 + i * 32, t: r.fl + ' ' + r.seq + (r.ack !== '-' ? ' / ' + r.ack : ''), c: r.f === 'C' ? 'w1' : 'w2' })) });
    $('#hs-key').innerHTML = keyHTML([['w1', 'Blue: from the client'], ['w2', 'Orange: from the server'], ['', 'Label: flags seq / ack']]);
    $('#hs-insight').innerHTML = 'The client used numbers <b>' + x + '</b> (SYN) to <b>' + add(x, 1 + n) + '</b> (FIN): 1 + ' + n + ' + 1 = <b>' + (n + 2) + '</b> numbers. ' +
      (m > 0 ? 'After the server\'s ' + m + ' bytes the client acknowledges <b>' + add(y, 1 + m) + '</b>.' : 'The server sent no data, so its only numbers are its SYN and FIN.');
  }
  ['#hs-x', '#hs-y', '#hs-n', '#hs-m'].forEach(id => $(id).addEventListener('input', hsDraw));
  hsDraw();

  /* ================= Lab: UDP decoder + HLEN ================= */
  const KNOWN = { 7: 'echo', 13: 'daytime', 20: 'FTP data', 21: 'FTP control', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 67: 'DHCP server', 68: 'DHCP client', 69: 'TFTP', 80: 'HTTP', 110: 'POP3', 123: 'NTP', 143: 'IMAP', 161: 'SNMP', 443: 'HTTPS' };
  function udpDecode(hex) {
    const h = hex.replace(/\s+/g, '');
    if (!/^[0-9a-fA-F]{16}$/.test(h)) return null;
    const f = i => parseInt(h.substr(i * 4, 4), 16);
    return { sp: f(0), dp: f(1), len: f(2), ck: f(3) };
  }
  function udpDraw() {
    const r = udpDecode($('#udp-hex').value);
    const msg = $('#u-msg');
    if (!r) {
      ['#u-sp', '#u-dp', '#u-len', '#u-data'].forEach(id => { $(id).textContent = '-'; });
      msg.className = 'msg bad'; msg.textContent = 'Type exactly 16 hex digits (0 to 9, A to F). Spaces are ignored.'; return;
    }
    $('#u-sp').textContent = r.sp; $('#u-dp').textContent = r.dp; $('#u-len').textContent = r.len;
    if (r.len < 8) { $('#u-data').textContent = '-'; msg.className = 'msg bad'; msg.textContent = 'Length ' + r.len + ' is less than 8, the size of the header itself. This header is impossible.'; return; }
    $('#u-data').textContent = r.len - 8;
    const nm = p => (KNOWN[p] ? ' (' + KNOWN[p] + ')' : '');
    let dir;
    if (r.dp < 1024 && r.sp >= 1024) dir = 'From a client (port ' + r.sp + ') to a server on well-known port ' + r.dp + nm(r.dp) + '.';
    else if (r.sp < 1024 && r.dp >= 1024) dir = 'From a server on well-known port ' + r.sp + nm(r.sp) + ' back to a client (port ' + r.dp + ').';
    else dir = 'Neither or both ports are well-known, so the direction is not clear from the ports alone.';
    msg.className = 'msg ok';
    msg.textContent = dir + (r.ck === 0 ? ' Checksum 0: the sender did not compute one (allowed in IPv4).' : ' Checksum 0x' + r.ck.toString(16).toUpperCase().padStart(4, '0') + '.');
  }
  $('#udp-hex').addEventListener('input', udpDraw);
  udpDraw();
  function hlenDraw() {
    const v = $('#hlen').value.trim(), m = $('#hlen-msg');
    if (!/^\d{1,2}$/.test(v) || +v > 15) { m.className = 'msg bad'; m.textContent = 'HLEN is 4 bits: type a whole number from 0 to 15.'; return; }
    const k = +v;
    if (k < 5) { m.className = 'msg bad'; m.textContent = 'HLEN ' + k + ' means ' + 4 * k + ' bytes, less than the fixed 20-byte header. Impossible.'; return; }
    m.className = 'msg ok';
    m.textContent = 'HLEN ' + k + ' → header = ' + k + ' × 4 = ' + 4 * k + ' bytes, of which ' + (4 * k - 20) + ' bytes are options.';
  }
  $('#hlen').addEventListener('input', hlenDraw);
  hlenDraw();

  window.L14 = { convo, udpDecode };
})();
