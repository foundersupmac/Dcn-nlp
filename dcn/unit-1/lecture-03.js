/* DCN Lecture 3: OSI scene, TCP/IP scene, layer tower lab, encapsulation calculator.
   Uses Cls (core.js) and Path (path.js). Every scroll step clears and redraws its whole picture. */
(function () {
  const { svg, $, $$, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, anchor, style) => {
    const t = svg('text', { x: x, y: y, class: cls || 'fl-t', 'text-anchor': anchor || 'start' }, g);
    if (style) t.setAttribute('style', style);
    t.textContent = s;
    return t;
  };
  const pct1 = x => (Math.round(x * 1000) / 10).toFixed(1) + '%';

  /* ---------- shared data: the seven OSI layers ---------- */
  const OSI = [null,
    { n: 1, name: 'Physical', short: 'bits on the wire', unit: 'Bits', addr: 'None', dev: 'Cable, repeater, hub',
      job: ['Sends bits as signals on the medium', 'Defines cables, connectors, how 0 and 1 look, the data rate', 'Keeps sender and receiver in bit sync; sets simplex, half or full duplex'],
      eg: "The fibre from the ISP and the copper cable to Meera's counter carry her email as signals." },
    { n: 2, name: 'Data link', short: 'one hop', unit: 'Frame', addr: 'MAC address', dev: 'Switch, bridge',
      job: ['Hop-to-hop delivery of frames', 'Framing and MAC (physical) addressing', 'Flow, error and access control on one link; adds a trailer'],
      eg: "The shop Wi-Fi puts the packet in a frame addressed to the router's MAC address." },
    { n: 3, name: 'Network', short: 'host to host', unit: 'Packet', addr: 'IP address', dev: 'Router',
      job: ['Host-to-host delivery across many networks', 'Logical (IP) addressing', 'Routing: choosing the path through routers'],
      eg: "Routers in Surat, Prayagraj and Varanasi read the IP address and pass the packet on." },
    { n: 4, name: 'Transport', short: 'process to process', unit: 'Segment', addr: 'Port number', dev: 'Hosts only',
      job: ['Process-to-process (end-to-end) delivery of the whole message', 'Port addressing; segmentation and reassembly', 'Connection, flow and error control end to end'],
      eg: 'TCP numbers the pieces of the order and makes sure all arrive, once, in order, at the mail program.' },
    { n: 5, name: 'Session', short: 'dialog', unit: 'Message', addr: 'None', dev: 'Hosts only',
      job: ['Sets up and manages a session between users', 'Dialog control: whose turn to send', 'Synchronisation: checkpoints so a transfer can resume'],
      eg: 'A long catalogue download breaks at 70% and resumes from the last checkpoint.' },
    { n: 6, name: 'Presentation', short: 'syntax', unit: 'Message', addr: 'None', dev: 'Hosts only',
      job: ['Syntax and meaning of the data', 'Translation into an agreed code', 'Encryption and compression'],
      eg: "Meera's Gujarati letters go out in one agreed code; the lock icon means the order is encrypted." },
    { n: 7, name: 'Application', short: 'user services', unit: 'Message', addr: 'Names (email address, URL)', dev: 'Hosts (gateway)',
      job: ['Network services for the user', 'Email, file transfer, remote login, web, directory', 'The protocols programs use: SMTP, HTTP, FTP, DNS'],
      eg: "Meera's mail program hands the order to SMTP, the email protocol." }
  ];

  /* =====================================================
     Scene A: down seven floors, through a router, up seven floors
     ===================================================== */
  (function () {
    const S = $('#osi-svg');
    if (!S) return;
    const G = svg('g', {}, S);
    const FY = L => 22 + (7 - L) * 30;          /* top of floor L */
    const LX = 6, RX = 246, TW = 108, FH = 26;  /* tower x, width, floor height */
    const DATA = 'Need 50 m red silk';
    /* parcel on a floor: header list outermost first, trailer flag */
    const parcel = L => {
      if (L >= 7) return { h: [], t: false };
      const h = [];
      for (let k = Math.max(2, L); k <= 6; k++) h.push('H' + k);
      return { h: h, t: L <= 2 };
    };
    const UNIT = { 7: 'Message', 6: 'Message + H6', 5: 'Message + H6 + H5', 4: 'Segment', 3: 'Packet', 2: 'Frame', 1: 'Bits' };
    const K = {
      base: [['wbase', 'Grey: the wire between the buildings'], ['', 'Floors 7 to 5 serve the user; 3 to 1 move the data']],
      up: [['signal', "Blue: Meera's data, and the floor at work"]],
      hdr: [['signal', "Blue: Meera's data, and the floor at work"], ['w2', 'Orange: headers added so far (new one shaded)']],
      frm: [['signal', "Blue: Meera's data, and the floor at work"], ['w2', 'Orange: headers'], ['w4', 'Pink: trailer with the error check']],
      path: [['w1', 'Blue line: the real path of the bits'], ['w2', 'Orange: headers (new H2 for the next link)'], ['w4', 'Pink: new trailer']],
      peer: [['w3', 'Purple dashed: each floor talks to its peer', true], ['w1', 'Blue line: the real path, down, across and up'], ['signal', 'Blue bar: the message, delivered']]
    };
    const ST = [
      { cur: 0, bar: null, count: '<b>7</b> floors in Surat, <b>7</b> in Varanasi', key: K.base },
      { cur: 7, bar: 7, count: 'Floor 7 · data unit: <b>Message</b>', key: K.up },
      { cur: 6, bar: 6, count: 'Floor 6 · adds <b>H6</b>: translate, encrypt, compress', key: K.hdr },
      { cur: 5, bar: 5, count: 'Floor 5 · adds <b>H5</b>: dialog and checkpoints', key: K.hdr },
      { cur: 0, ask: 4, bar: 5, count: 'Which floor numbers the pieces? <b>?</b>', key: K.hdr },
      { cur: 4, bar: 4, count: 'Floor 4 · <b>Segment</b> · port numbers', key: K.hdr },
      { cur: 3, bar: 3, count: 'Floor 3 · <b>Packet</b> · IP addresses · router', key: K.hdr },
      { cur: 2, bar: 2, count: 'Floor 2 · <b>Frame</b> · MAC addresses · switch', key: K.frm },
      { cur: 1, bar: 1, count: 'Floor 1 · <b>Bits</b> · cable, repeater, hub', key: K.frm },
      { cur: 0, router: 'ask', bar: 1, count: 'Floors used by the router: <b>?</b>', key: K.frm.concat([['wbase', 'Grey: the wire']]) },
      { cur: 0, router: 'on', path: 'half', bar: 'new', count: 'Router uses floors <b>1, 2, 3</b>; builds a new frame', key: K.path },
      { cur: 0, router: 'on', path: 'full', right: 7, peers: true, bar: 7, count: 'Delivered: floor 7 in Varanasi reads the <b>message</b>', key: K.peer }
    ];

    function tower(x, side, st) {
      for (let L = 7; L >= 1; L--) {
        const on = side === 'L' ? st.cur === L : st.right === L;
        const r = svg('rect', { class: 'fl' + (on ? ' n-on' : ''), x: x, y: FY(L), width: TW, height: FH, rx: 5 }, G);
        txt(G, x + 6, FY(L) + 12, L + ' ' + OSI[L].name, 'fl-t');
        txt(G, x + 6, FY(L) + 22, OSI[L].short, 'fl-s');
      }
    }
    function bar(kind, st) {
      const y = 246, h = 22;
      let parts;
      if (kind === 'new') {
        parts = [['H2', 'u-hdr new'], ['H3', 'u-hdr'], ['H4', 'u-hdr'], ['H5', 'u-hdr'], ['H6', 'u-hdr'], [DATA, 'u-data'], ['T2', 'u-trl new']];
      } else {
        const p = parcel(kind);
        parts = p.h.map((t, i) => [t, 'u-hdr' + (i === 0 && kind >= 2 && kind <= 6 && !st.ask ? ' new' : '')]);
        parts.push([DATA, 'u-data']);
        if (p.t) parts.push(['T2', 'u-trl' + (kind === 2 ? ' new' : '')]);
      }
      const hw = 28, tw = 26;
      let fixed = 0;
      parts.forEach(p => { if (p[1].indexOf('u-data') < 0) fixed += p[0] === 'T2' ? tw : hw; });
      const dw = 344 - fixed;
      let x = 8;
      parts.forEach(p => {
        const w = p[1].indexOf('u-data') >= 0 ? dw : (p[0] === 'T2' ? tw : hw);
        svg('rect', { class: p[1], x: x, y: y, width: w - 2, height: h, rx: 4 }, G);
        txt(G, x + (w - 2) / 2, y + 14, p[0], 'u-t', 'middle');
        x += w;
      });
      let label = kind === 'new' ? 'New frame for the next link' : UNIT[kind];
      if (st.peers) label = 'Message delivered to the supplier';
      if (kind === 1) label = 'Bits: 01001110 01100101 01100101 ...';
      txt(G, 180, 288, label, 'unit-t', 'middle');
    }
    function render(i) {
      const st = ST[i];
      clear(G);
      txt(G, LX + TW / 2, 14, 'SURAT', 'side-t', 'middle');
      txt(G, RX + TW / 2, 14, 'VARANASI', 'side-t', 'middle');
      svg('line', { class: 'link wb', x1: LX + TW / 2, y1: 236, x2: RX + TW / 2, y2: 236 }, G);
      tower(LX, 'L', st);
      tower(RX, 'R', st);
      if (st.ask) txt(G, 180, FY(4) + 18, '?', 'qmark', 'middle', 'font-size:40px');
      if (st.router) {
        const x = 146, w = 68;
        if (st.router === 'ask') {
          svg('rect', { class: 'fl n-on', x: x, y: FY(3), width: w, height: 3 * 30 - 4, rx: 6 }, G);
          txt(G, x + w / 2, FY(3) + 30, 'Router', 'fl-t', 'middle');
          txt(G, x + w / 2, FY(3) + 58, '? floors', 'fl-s', 'middle');
        } else {
          for (let L = 3; L >= 1; L--) {
            svg('rect', { class: 'fl n-on', x: x, y: FY(L), width: w, height: FH, rx: 5 }, G);
            txt(G, x + 5, FY(L) + 15, L + ' ' + OSI[L].name, 'fl-s');
          }
          txt(G, x + w / 2, FY(3) - 6, 'ROUTER', 'side-t', 'middle');
        }
      }
      if (st.path) {
        /* down the gap beside Surat, up the left side of the router, across floor 3, down its right side, up beside Varanasi */
        const lx = 120, rx = 240, mx = 140, mx2 = 220, top = FY(7) + 13, low = 238, rtop = FY(3) + 22;
        let d = 'M' + lx + ' ' + top + ' L' + lx + ' ' + low + ' L' + mx + ' ' + low + ' L' + mx + ' ' + rtop + ' L' + mx2 + ' ' + rtop + ' L' + mx2 + ' ' + low;
        if (st.path === 'full') d += ' L' + rx + ' ' + low + ' L' + rx + ' ' + top;
        svg('path', { class: 'link w1', d: d }, G);
      }
      if (st.peers) {
        for (let L = 7; L >= 4; L--) svg('line', { class: 'link w3 peer', x1: LX + TW, y1: FY(L) + 13, x2: RX, y2: FY(L) + 13 }, G);
        for (let L = 3; L >= 1; L--) {
          svg('line', { class: 'link w3 peer', x1: LX + TW, y1: FY(L) + 6, x2: 146, y2: FY(L) + 6 }, G);
          svg('line', { class: 'link w3 peer', x1: 214, y1: FY(L) + 6, x2: RX, y2: FY(L) + 6 }, G);
        }
      }
      if (st.bar) bar(st.bar, st);
      $('#osi-count').innerHTML = st.count;
      $('#osi-key').innerHTML = keyHTML(st.key);
    }
    render(0);
    Path.scrolly($('#osi-scrolly'), i => render(i));
  })();

  /* =====================================================
     TCP/IP layers and their OSI matches (used by Scene B and the tower lab)
     ===================================================== */
  const TCP4 = [
    { id: 't-app', name: 'Application', from: 7, to: 5, w: 'w1', proto: 'HTTP, SMTP, FTP, DNS' },
    { id: 't-tp', name: 'Transport', from: 4, to: 4, w: 'w2', proto: 'TCP, UDP' },
    { id: 't-in', name: 'Internet', from: 3, to: 3, w: 'w3', proto: 'IP, ICMP' },
    { id: 't-hn', name: 'Host-to-network', from: 2, to: 1, w: 'w4', proto: 'Ethernet, Wi-Fi, PPP' }
  ];
  const TCP5 = [
    TCP4[0], TCP4[1], TCP4[2],
    { id: 't-dl', name: 'Data link', from: 2, to: 2, w: 'w4', proto: 'Ethernet, Wi-Fi frames' },
    { id: 't-ph', name: 'Physical', from: 1, to: 1, w: 'w5', proto: 'Cable, fibre, radio' }
  ];
  const tcpInfo = {
    't-app': { unit: 'Message', dev: 'Hosts (gateway)', addr: 'Names (email address, URL)', job: ['Does the work of OSI layers 7, 6 and 5', 'Apps do their own encryption or checkpoints if they need them', 'Protocols: HTTP, SMTP, FTP, DNS, TELNET'], eg: "Meera's order travels as an SMTP email." },
    't-tp': { unit: 'Segment (TCP), user datagram (UDP)', dev: 'Hosts only', addr: 'Port number', job: ['End-to-end delivery between processes', 'TCP: reliable, connection-oriented byte stream with flow control', 'UDP: unreliable, connectionless, quick'], eg: 'Email uses TCP; a video call often uses UDP.' },
    't-in': { unit: 'Packet (IP datagram)', dev: 'Router', addr: 'IP address', job: ['Injects packets into any network; each travels on its own', 'Connectionless only; packets may arrive out of order', 'Protocol: IP, with ICMP for error reports'], eg: 'Each packet of the order may take a different path to Varanasi.' },
    't-hn': { unit: 'Frame, then bits', dev: 'Switch, hub, cable', addr: 'MAC address', job: ['Tanenbaum: the model says only that the host connects to the network with some protocol that can carry IP packets', 'Not really a layer: an interface', 'Examples: Ethernet, Wi-Fi, a 4G link'], eg: 'The shop Wi-Fi carries the packets to the ISP.' },
    't-dl': { unit: 'Frame', dev: 'Switch, bridge', addr: 'MAC address', job: ["Forouzan's fifth layer: hop-to-hop delivery of frames", 'Framing, MAC addressing, error and flow control on one link'], eg: 'The shop Wi-Fi frame reaches the router.' },
    't-ph': { unit: 'Bits', dev: 'Cable, repeater, hub', addr: 'None', job: ["Forouzan's bottom layer: bits as signals on the medium"], eg: 'Signals on the fibre from the ISP.' }
  };
  const tcpY = (from, to, y0, step, fh) => ({ y: y0 + (7 - from) * step, h: (from - to) * step + fh });

  /* =====================================================
     Scene B: the TCP/IP tower beside OSI
     ===================================================== */
  (function () {
    const S = $('#tcp-svg');
    if (!S) return;
    const G = svg('g', {}, S);
    const Y0 = 22, STEP = 33, FH = 29, OX = 8, OW = 120, TX = 232, TW = 120;
    const ST = [
      { show: 0, count: 'OSI: <b>7</b> layers, the model came first', key: [['', 'OSI on the left; TCP/IP floors appear on the right']] },
      { show: 1, count: 'Application covers OSI <b>7, 6, 5</b>', key: [['w1', 'Blue: OSI floors inside the application layer']] },
      { show: 2, count: 'Transport = OSI <b>4</b>', key: [['w1', 'Blue: into application'], ['w2', 'Orange: into transport']] },
      { show: 3, count: 'Internet = OSI <b>3</b> · IP · connectionless', key: [['w1', 'Blue: into application'], ['w2', 'Orange: into transport'], ['w3', 'Purple: into internet']] },
      { show: 3, ask: true, count: 'Data link and physical become <b>?</b>', key: [['w1', 'Blue: into application'], ['w2', 'Orange: into transport'], ['w3', 'Purple: into internet']] },
      { show: 4, count: 'Host-to-network covers OSI <b>2, 1</b> · Tanenbaum: <b>4</b> layers', key: [['w1', 'Blue: application'], ['w2', 'Orange: transport'], ['w3', 'Purple: internet'], ['w4', 'Pink: host-to-network (dashed box: not really a layer)']] },
      { show: 4, proto: true, count: 'Email: <b>SMTP</b> over <b>TCP</b> over <b>IP</b> over <b>Wi-Fi</b>', key: [['w1', 'Blue: application'], ['w2', 'Orange: transport'], ['w3', 'Purple: internet'], ['w4', 'Pink: host-to-network']] },
      { show: 5, proto: true, count: 'Forouzan: <b>5</b> layers (data link and physical apart)', key: [['w1', 'Blue: application'], ['w2', 'Orange: transport'], ['w3', 'Purple: internet'], ['w4', 'Pink: data link'], ['w5', 'Brown: physical']] },
      { show: 4, proto: true, first: 'ask', count: 'Protocols first, or model first? <b>?</b>', key: [['w1', 'Blue: application'], ['w2', 'Orange: transport'], ['w3', 'Purple: internet'], ['w4', 'Pink: host-to-network']] },
      { show: 4, first: 'yes', svc: true, count: 'OSI: model first · TCP/IP: <b>protocols first</b>', key: [['w2', 'Orange: transport services'], ['w3', 'Purple: network services'], ['', 'CO = connection-oriented, CL = connectionless']] }
    ];
    function render(i) {
      const st = ST[i];
      clear(G);
      txt(G, OX + OW / 2, 14, 'OSI', 'side-t', 'middle');
      if (st.show) txt(G, TX + TW / 2, 14, st.show === 5 ? 'TCP/IP (FOROUZAN)' : 'TCP/IP', 'side-t', 'middle');
      for (let L = 7; L >= 1; L--) {
        const y = Y0 + (7 - L) * STEP;
        svg('rect', { class: 'fl', x: OX, y: y, width: OW, height: FH, rx: 5 }, G);
        txt(G, OX + 6, y + 18, L + ' ' + OSI[L].name, 'fl-t');
      }
      const list = (st.show === 5 ? TCP5 : TCP4).slice(0, st.show >= 4 ? (st.show === 5 ? 5 : 4) : st.show);
      list.forEach(t => {
        const r = tcpY(t.from, t.to, Y0, STEP, FH);
        for (let L = t.from; L >= t.to; L--) {
          const y = Y0 + (7 - L) * STEP + FH / 2;
          svg('line', { class: 'link ' + t.w, x1: OX + OW, y1: y, x2: TX, y2: r.y + r.h / 2 }, G);
        }
        const ghost = t.id === 't-hn';
        svg('rect', { class: 'fl' + (ghost ? ' ghost' : ''), x: TX, y: r.y, width: TW, height: r.h, rx: 5, style: 'stroke:var(--' + t.w + ');stroke-width:2' }, G);
        txt(G, TX + 6, r.y + 12, t.name, 'fl-t');
        if (st.proto) txt(G, TX + 6, r.y + 24, t.proto, 'fl-s');
        if (st.svc && t.id === 't-tp') txt(G, TX + 6, r.y + 24, 'CO (TCP) + CL (UDP)', 'fl-s');
        if (st.svc && t.id === 't-in') txt(G, TX + 6, r.y + 24, 'CL only (IP)', 'fl-s');
      });
      if (st.ask) {
        const y = Y0 + 5 * STEP;
        svg('rect', { class: 'fl ghost', x: TX, y: y, width: TW, height: 2 * STEP - 4, rx: 5 }, G);
        txt(G, TX + TW / 2, y + 42, '?', 'qmark', 'middle', 'font-size:40px');
      }
      if (st.svc) {
        txt(G, OX + 84, Y0 + 3 * STEP + 26, 'CO only', 'fl-s', 'start', 'fill:var(--w2)');
        txt(G, OX + 84, Y0 + 4 * STEP + 26, 'CO + CL', 'fl-s', 'start', 'fill:var(--w3)');
      }
      if (st.first) {
        txt(G, OX + OW / 2, 278, 'model, then protocols', 'unit-t', 'middle', st.first === 'ask' ? 'opacity:.35' : '');
        txt(G, TX + TW / 2, 278, st.first === 'ask' ? '?' : 'protocols, then model', 'unit-t', 'middle');
      }
      $('#tcp-count').innerHTML = st.count;
      $('#tcp-key').innerHTML = keyHTML(st.key);
    }
    render(0);
    Path.scrolly($('#tcp-scrolly'), i => render(i));
  })();

  /* =====================================================
     Lab: tap a floor
     ===================================================== */
  const Tower = (function () {
    const S = $('#tw-svg');
    if (!S) return null;
    const Y0 = 22, STEP = 33, FH = 29, OX = 10, OW = 140, TX = 210, TW = 140;
    let mode = '4', sel = 'o3';
    const tcpList = () => mode === '5' ? TCP5 : TCP4;
    const matches = id => {
      if (id[0] === 'o') {
        const L = +id.slice(1);
        return tcpList().filter(t => L <= t.from && L >= t.to).map(t => t.id);
      }
      const t = tcpList().find(x => x.id === id);
      const out = [];
      for (let L = t.from; L >= t.to; L--) out.push('o' + L);
      return out;
    };
    function pick(id) {
      sel = id;
      draw();
    }
    function draw() {
      clear(S);
      const m = matches(sel);
      txt(S, OX + OW / 2, 14, 'OSI', 'side-t', 'middle');
      txt(S, TX + TW / 2, 14, mode === '5' ? 'TCP/IP · 5 LAYERS' : 'TCP/IP · 4 LAYERS', 'side-t', 'middle');
      const items = [];
      for (let L = 7; L >= 1; L--) items.push({ id: 'o' + L, x: OX, y: Y0 + (7 - L) * STEP, w: OW, h: FH, label: L + ' ' + OSI[L].name });
      tcpList().forEach(t => { const r = tcpY(t.from, t.to, Y0, STEP, FH); items.push({ id: t.id, x: TX, y: r.y, w: TW, h: r.h, label: t.name }); });
      items.forEach(it => {
        const cls = 'fl pick' + (it.id === sel ? ' n-on' : m.indexOf(it.id) >= 0 ? ' match' : '');
        const r = svg('rect', { class: cls, x: it.x, y: it.y, width: it.w, height: it.h, rx: 5, tabindex: 0, role: 'button', 'aria-label': it.label, 'data-id': it.id }, S);
        r.addEventListener('click', () => pick(it.id));
        r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(it.id); } });
        txt(S, it.x + 8, it.y + Math.min(it.h / 2 + 4, 19), it.label, 'fl-t');
      });
      const isO = sel[0] === 'o';
      const o = isO ? OSI[+sel.slice(1)] : null;
      const t = isO ? null : tcpList().find(x => x.id === sel);
      const info = isO ? o : tcpInfo[sel];
      const name = isO ? o.name : t.name;
      $('#tw-name').textContent = name;
      $('#tw-unit').textContent = info.unit;
      $('#tw-dev').textContent = info.dev;
      const other = m.map(id => id[0] === 'o' ? OSI[+id.slice(1)].name : tcpList().find(x => x.id === id).name);
      $('#tw-info').innerHTML = '<h4>' + (isO ? 'OSI layer ' + o.n + ' · ' : 'TCP/IP · ') + name + '</h4><ul>' + info.job.map(j => '<li>' + j + '</li>').join('') + '</ul>' +
        '<p style="margin:8px 0 0"><b>Address used:</b> ' + info.addr + '. <b>In Meera\'s order:</b> ' + info.eg + '</p>' +
        '<p class="dim" style="margin:6px 0 0">Matches in the ' + (isO ? 'TCP/IP' : 'OSI') + ' model: <b>' + other.join(', ') + '</b>.</p>';
      $('#tw-key').innerHTML = keyHTML([['signal', 'Blue: the floor you tapped'], ['w3', 'Purple outline: the matching floors of the other model']]);
    }
    seg($('#tw-mode'), v => {
      mode = v;
      if (mode === '5' && sel === 't-hn') sel = 't-dl';
      if (mode === '4' && (sel === 't-dl' || sel === 't-ph')) sel = 't-hn';
      draw();
    });
    draw();
    return { pick: pick, matches: matches, get sel() { return sel; } };
  })();

  /* =====================================================
     Lab: encapsulation calculator
     ===================================================== */
  /* data bytes d, transport 'tcp'|'udp', network 'v4'|'v6' -> sizes after each layer.
     Ethernet: 14-byte header + 4-byte trailer; data field at least 46 and at most 1500 bytes. */
  function encModel(d, tp, ip) {
    const th = tp === 'udp' ? 8 : 20, ih = ip === 'v6' ? 40 : 20;
    const segB = d + th, pkt = segB + ih, pad = Math.max(0, 46 - pkt), frame = 14 + pkt + pad + 4;
    return { th: th, ih: ih, seg: segB, pkt: pkt, pad: pad, frame: frame, eff: d / frame, fits: pkt <= 1500 };
  }
  /* frames, total bytes and efficiency for a file of size f sent in segments of at most mss data bytes */
  function fileModel(f, mss, perFrame) {
    const n = Math.ceil(f / mss);
    const tot = f + n * perFrame;
    return { frames: n, last: f - (n - 1) * mss, total: tot, eff: f / tot };
  }
  (function () {
    const r = $('#enc-d');
    if (!r) return;
    let tp = 'tcp', ip = 'v4';
    const upd = () => {
      const d = +r.value, m = encModel(d, tp, ip);
      $('#enc-dv').textContent = d;
      $('#enc-seg').textContent = m.seg + ' B';
      $('#enc-pkt').textContent = m.pkt + ' B';
      $('#enc-pad').textContent = m.pad + ' B';
      $('#enc-frame').textContent = m.fits ? m.frame + ' B' : 'too big';
      $('#enc-eff').textContent = m.fits ? pct1(m.eff) : 'none';
      const parts = [['w4', 14, 'Ethernet header'], ['w3', m.ih, 'IP header'], ['w2', m.th, (tp === 'udp' ? 'UDP' : 'TCP') + ' header'], ['signal', d, 'data'], ['wbase', m.pad, 'padding'], ['w4', 4, 'Ethernet trailer']];
      const tot = 14 + m.pkt + m.pad + 4;
      $('#enc-bar').innerHTML = parts.filter(p => p[1] > 0).map(p => '<span title="' + p[2] + '" style="width:' + (p[1] / tot * 100) + '%;background:var(--' + p[0] + ')"></span>').join('');
      $('#enc-key').innerHTML = keyHTML([['w4', 'Pink: Ethernet header and trailer (18)'], ['w3', 'Purple: IP header (' + m.ih + ')'], ['w2', 'Orange: ' + (tp === 'udp' ? 'UDP' : 'TCP') + ' header (' + m.th + ')'], ['signal', 'Blue: data'], ['wbase', 'Grey: padding']]);
      const msg = $('#enc-msg');
      if (!m.fits) {
        msg.className = 'msg bad';
        msg.innerHTML = 'Too big for one Ethernet frame: the packet is ' + m.pkt + ' bytes, but Ethernet carries at most 1500. TCP must send smaller segments (at most ' + (1500 - m.ih - m.th) + ' bytes of data here), or IP must split the packet.';
      } else {
        msg.className = 'msg ok';
        msg.innerHTML = m.pad
          ? 'Fits. The packet is only ' + m.pkt + ' bytes, so Ethernet adds <b>' + m.pad + '</b> bytes of padding to reach its 46-byte minimum. Only ' + d + ' of ' + m.frame + ' bytes are data.'
          : 'Fits in one frame. Headers and trailer take ' + (m.frame - d) + ' of ' + m.frame + ' bytes, so efficiency is ' + pct1(m.eff) + '.';
      }
    };
    seg($('#enc-tp'), v => { tp = v; upd(); });
    seg($('#enc-ip'), v => { ip = v; upd(); });
    r.addEventListener('input', upd);
    upd();
  })();

  window.L3 = { encModel: encModel, fileModel: fileModel, tower: Tower, OSI: OSI };
})();
