/* L11 The network layer: services, packet switching, performance, IPv4 datagram */
(function () {
  const { svg, $, $$, seg } = window.Cls;
  const clr = el => { while (el.firstChild) el.removeChild(el.firstChild); };
  const T = (p, x, y, s, cls, anchor) => { const t = svg('text', { class: 'tx ' + (cls || ''), x, y, 'text-anchor': anchor || 'middle' }, p); t.textContent = s; return t; };
  const R = (p, x, y, w, h, cls, rx) => svg('rect', { class: cls, x, y, width: Math.max(0, w), height: h, rx: rx == null ? 4 : rx }, p);
  const L = (p, x1, y1, x2, y2, cls, style) => { const a = { class: cls, x1, y1, x2, y2 }; if (style) a.style = style; return svg('line', a, p); };
  const C = (p, cx, cy, r, cls) => svg('circle', { class: cls, cx, cy, r }, p);
  const keyHTML = items => (items || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fmt = (x, d) => (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('en-IN', { maximumFractionDigits: d });

  /* ====================== scene 1: services and packet switching ====================== */
  const A = $('#sv-sv');
  const N = { S: [30, 120], R1: [105, 120], R2: [180, 62], R3: [180, 178], R4: [255, 120], M: [330, 120] };
  const LINKS = [['S', 'R1'], ['R1', 'R2'], ['R1', 'R3'], ['R2', 'R4'], ['R3', 'R4'], ['R4', 'M']];
  /* interface numbers: router -> neighbour -> number */
  const IF = { R1: { S: 1, R2: 2, R3: 3 }, R3: { R1: 1, R4: 2 }, R4: { R2: 1, R3: 2, M: 3 }, R2: { R1: 1, R4: 2 } };
  function link(a, b, cls, style) { const [x1, y1] = N[a], [x2, y2] = N[b]; return L(A, x1, y1, x2, y2, 'link ' + (cls || ''), style); }
  function pathLinks(names, cls) { for (let i = 0; i + 1 < names.length; i++) link(names[i], names[i + 1], cls); }
  function ifLabels(list) {
    (list || Object.keys(IF)).forEach(r => Object.keys(IF[r]).forEach(nb => {
      const [x1, y1] = N[r], [x2, y2] = N[nb]; const d = Math.hypot(x2 - x1, y2 - y1);
      const x = x1 + (x2 - x1) * 24 / d, y = y1 + (y2 - y1) * 24 / d;
      T(A, x, y - 3, String(IF[r][nb]), 'm sm');
    }));
  }
  function nodes(on) {
    ['S', 'M'].forEach(k => { const [x, y] = N[k]; R(A, x - 20, y - 13, 40, 26, 'stn' + ((on || []).includes(k) ? ' on' : ''), 6); T(A, x, y + 4, k, ''); });
    ['R1', 'R2', 'R3', 'R4'].forEach(k => { const [x, y] = N[k]; C(A, x, y, 15, 'rtr' + ((on || []).includes(k) ? ' on' : '')); T(A, x, y + 4, k, ''); });
  }
  function base(on, ifs) { clr(A); LINKS.forEach(([a, b]) => link(a, b)); }
  function pkt(x, y, label, c) { R(A, x - 9, y - 8, 18, 16, 'fr ' + c, 3); T(A, x, y + 4, label, 'sm'); }
  function vtable(x, y, name, row, cls) { R(A, x, y, 104, 30, 'fr ' + (cls || 'c4'), 4); T(A, x + 52, y + 12, name, 'm sm'); T(A, x + 52, y + 25, row, 'sm'); }
  const VCR = { R1: [4, 146, 'R1: in 1,14 → out 3,66'], R3: [128, 202, 'R3: in 1,66 → out 2,22'], R4: [250, 146, 'R4: in 2,22 → out 3,41'] };
  const VCP = ['S', 'R1', 'R3', 'R4', 'M'];
  function vcTables(hi, gone) {
    Object.keys(VCR).forEach(k => { const [x, y, row] = VCR[k]; vtable(x, y, k + ' table', gone ? 'row deleted' : row.slice(4), gone ? '' : hi === k ? 'hi' : 'c4'); });
  }
  function dgPaths() { pathLinks(['S', 'R1', 'R2', 'R4', 'M'], 'w1'); pathLinks(['R1', 'R3', 'R4'], 'w2'); }
  const KA = {
    dg: [['w1', 'Path of packets 1 and 3'], ['w2', 'Path of packet 2']],
    vc: [['w4', 'The virtual circuit: one fixed path'], ['', 'Row: in interface, VCI → out interface, VCI']]
  };
  const SA = [
    () => { base(); nodes(['S']);
      R(A, 70, 14, 90, 24, 'fr c3', 4); T(A, 115, 30, 'header: S → M', 'c3');
      R(A, 160, 14, 120, 24, 'fr c1', 4); T(A, 220, 30, 'order (payload)', 'c1');
      L(A, 40, 105, 90, 40, 'tl-grid'); T(A, 8, 152, 'encapsulate', 'sig', 'start'); T(A, 352, 152, 'decapsulate', 'sig', 'end');
      return ['Source S: <b>packetize</b>', [['w3', 'Header added by the network layer'], ['w1', 'Payload from the transport layer, never changed']]]; },
    () => { base(); [['R1', 'R2'], ['R1', 'R3'], ['R2', 'R4'], ['R3', 'R4']].forEach(([a, b]) => link(a, b, 'w4', 'stroke-dasharray:5 4')); nodes(['R1', 'R2', 'R3', 'R4']);
      T(A, 180, 22, 'routing protocols fill the tables', 'sig');
      R(A, 6, 160, 118, 44, 'fr c4', 4); T(A, 65, 174, 'R1 table', 'm sm'); T(A, 65, 188, 'to M → interface 2', 'sm'); T(A, 65, 199, 'to S → interface 1', 'sm');
      return ['Routing: <b>build the tables</b>', [['w4', 'Routing messages between neighbours', 1], ['', 'Done before data flows']]]; },
    () => { base(); link('S', 'R1', 'hot'); link('R1', 'R2', 'hot'); nodes(['R1']); ifLabels(['R1']);
      pkt(70, 104, 'M', 'c3');
      R(A, 6, 160, 118, 44, 'fr c4', 4); T(A, 65, 174, 'R1 table', 'm sm'); R(A, 10, 179, 110, 13, 'fr hi', 3); T(A, 65, 189, 'to M → interface 2', 'sm st'); T(A, 65, 201, 'to S → interface 1', 'sm');
      T(A, 180, 22, 'R1 reads only the destination', 'sig');
      return ['Forwarding: out of interface <b>2</b>', [['signal', 'Moving dashes: this packet\'s path', 1], ['w3', 'Packet: R1 reads its header']]]; },
    () => { clr(A);
      R(A, 20, 14, 120, 30, 'fr c3', 4); T(A, 80, 33, 'header + checksum', 'c3');
      R(A, 140, 14, 200, 30, 'fr c1', 4); T(A, 240, 33, 'payload: not checked by IP', 'c1');
      const rows = [['Error control', 'header checksum only', 'st'], ['Flow control', 'none in IP', 'm'], ['Congestion control', 'routers drop packets', 'm'], ['Quality of service', 'extra, added later', 'm'], ['Security', 'extra (IPsec)', 'm']];
      rows.forEach(([a, b, c], i) => { const y = 62 + i * 34; R(A, 20, y, 320, 26, 'fr', 5); T(A, 30, y + 17, a, '', 'start'); T(A, 330, y + 17, b, c, 'end'); });
      return ['IPv4: <b>best effort</b>', [['w3', 'Checksum covers the header'], ['w1', 'Payload is left to upper layers']]]; },
    () => { base(); nodes(['S']); pkt(30, 160, '1', 'c1'); pkt(52, 160, '2', 'c2'); pkt(74, 160, '3', 'c3');
      T(A, 10, 190, 'message cut into packets', 'sig', 'start');
      return ['Message → <b>3</b> packets', [['w1', 'Packet 1'], ['w2', 'Packet 2'], ['w3', 'Packet 3']]]; },
    () => { base(); dgPaths(); nodes(); pkt(222, 92, '1', 'c1'); pkt(150, 150, '2', 'c2'); pkt(140, 80, '3', 'c3');
      T(A, 180, 22, 'each packet chosen on its own', 'sig');
      return ['Each packet routed <b>on its own</b>', KA.dg]; },
    () => { base(); dgPaths(); nodes(); pkt(222, 92, '1', 'c1'); pkt(150, 150, '2', 'c2'); pkt(140, 80, '3', 'c3'); T(A, 330, 160, '?', 'big st');
      return ['Arrival order at M: <b>?</b>', KA.dg]; },
    () => { base(); dgPaths(); nodes(['M']); pkt(292, 160, '1', 'c1'); pkt(314, 160, '3', 'c3'); pkt(336, 160, '2', 'c2');
      T(A, 352, 190, 'arrived 1, 3, 2', 'st', 'end'); T(A, 352, 206, 'TCP reorders', 'm', 'end');
      return ['Arrived: <b>1, 3, 2</b>', KA.dg]; },
    () => { base(); pathLinks(VCP, 'w4'); nodes(); ifLabels(); vcTables();
      T(A, 180, 18, 'set-up request S → M', 'sig'); T(A, 180, 32, 'acknowledgment M → S', 'sig');
      return ['Set-up: <b>3</b> table rows written', KA.vc]; },
    () => { base(); pathLinks(VCP, 'w4'); nodes(['R3']); ifLabels(); vcTables('R3'); pkt(138, 146, '66', 'c4');
      T(A, 180, 24, 'packet reaches R3 with VCI 66', 'sig');
      return ['Leaves R3 with VCI <b>?</b>', KA.vc]; },
    () => { base(); pathLinks(VCP, 'hot'); nodes(); vcTables();
      [['S', 'R1', '14'], ['R1', 'R3', '66'], ['R3', 'R4', '22'], ['R4', 'M', '41']].forEach(([a, b, v]) => { const x = (N[a][0] + N[b][0]) / 2, y = (N[a][1] + N[b][1]) / 2; R(A, x - 13, y - 9, 26, 18, 'fr c4', 4); T(A, x, y + 4, v, 'c4'); });
      T(A, 180, 24, 'every packet, same path, in order', 'sig');
      return ['Labels: <b>14 → 66 → 22 → 41</b>', [['signal', 'Moving dashes: every packet takes this path', 1], ['w4', 'VCI on each link']]]; },
    () => { base(); nodes(); vcTables(null, true);
      T(A, 180, 18, 'teardown request S → M', 'sig'); T(A, 180, 32, 'confirmation M → S', 'sig');
      return ['Teardown: <b>0</b> rows left', [['muted', 'Grey: the circuit is gone'], ['', 'Set-up, data transfer, teardown']]]; }
  ];
  Path.scrolly($('#svc-scrolly'), i => { const [c, k] = (SA[i] || SA[0])(); $('#sv-count').innerHTML = c; $('#sv-key').innerHTML = keyHTML(k); });

  /* ====================== scene 2: performance ====================== */
  const B = $('#pf-sv');
  const PN = [['S', 22], ['R1', 130], ['R2', 240], ['M', 338]];
  function pathTop(on, lab) {
    for (let i = 0; i < 3; i++) L(B, PN[i][1], 34, PN[i + 1][1], 34, 'link' + ((on || []).includes('l' + i) ? ' hot' : ''));
    PN.forEach(([n, x], i) => { if (i === 0 || i === 3) { R(B, x - 16, 22, 32, 24, 'stn' + ((on || []).includes(n) ? ' on' : ''), 5); } else C(B, x, 34, 13, 'rtr' + ((on || []).includes(n) ? ' on' : '')); T(B, x, 38, n, 'sm'); });
    if (lab) for (let i = 0; i < 3; i++) T(B, (PN[i][1] + PN[i + 1][1]) / 2, 58, lab, 'm sm');
  }
  const DK = [['w1', 'Transmission'], ['w2', 'Propagation'], ['w3', 'Processing'], ['w4', 'Queuing']];
  function hopBar(focus) {
    const parts = [[10, 'c1', 'tr 10 ms'], [10, 'c2', 'pg 10 ms'], [1, 'c3', 'pr 1'], [2, 'c4', 'qu 2']];
    let x = 30; const k = 300 / 23;
    parts.forEach(([ms, c, lab], i) => {
      const w = ms * k; const r = R(B, x, 150, w, 30, 'seg1 ' + c, 0);
      if (focus && !focus.includes(i)) r.setAttribute('opacity', '0.22');
      T(B, x + w / 2, i < 2 ? 200 : (i === 2 ? 200 : 214), lab, focus && !focus.includes(i) ? 'm sm' : 'sm');
      x += w;
    });
    T(B, 30, 140, 'one hop (link + router)', 'm', 'start'); T(B, 330, 140, '23 ms', 'm', 'end');
  }
  function e2e() {
    const seq = [[10, 'c1'], [10, 'c2'], [1, 'c3'], [2, 'c4'], [10, 'c1'], [10, 'c2'], [1, 'c3'], [2, 'c4'], [10, 'c1'], [10, 'c2'], [1, 'c3']];
    const k = 320 / 67; let x = 20, t = 0;
    seq.forEach(([ms, c]) => { R(B, x, 120, ms * k, 30, 'seg1 ' + c, 0); x += ms * k; t += ms; });
    [[0, '0'], [23, '23'], [46, '46'], [67, '67 ms']].forEach(([ms, s]) => { const xx = 20 + ms * k; L(B, xx, 114, xx, 156, 'tl-ax'); T(B, xx, 170, s, 'sm', ms === 67 ? 'end' : ms === 0 ? 'start' : 'middle'); });
    [['link 1 + R1', 11.5], ['link 2 + R2', 34.5], ['link 3 + M', 56.5]].forEach(([s, m]) => T(B, 20 + m * k, 108, s, 'm sm'));
    T(B, 180, 196, '3 × (10 + 10 + 1) + 2 × 2 = 67 ms', 'sig');
  }
  function pipes(rates, bn, q) {
    const xs = [30, 130, 230];
    rates.forEach((r, i) => { const h = r * 0.3; R(B, xs[i], 130 - h / 2, 100, h, 'fr' + (i === bn ? ' hi' : ''), 3); T(B, xs[i] + 50, 130 + h / 2 + 14, r + ' kbps', i === bn ? 'st' : 'sm'); });
    T(B, 180, 222, q, bn >= 0 ? 'st' : 'big st');
  }
  function curves() {
    [[20, 'delay', 'c1'], [190, 'throughput', 'c2']].forEach(([x0, nm, c]) => {
      L(B, x0, 200, x0 + 150, 200, 'tl-ax'); L(B, x0, 200, x0, 80, 'tl-ax');
      L(B, x0 + 95, 200, x0 + 95, 80, 'tl-grid'); T(B, x0 + 95, 214, 'capacity', 'm sm'); T(B, x0 + 150, 214, 'load', 'm sm', 'end');
      T(B, x0 + 4, 76, nm, c, 'start');
      let d = '';
      if (nm === 'delay') { for (let i = 0; i <= 30; i++) { const L0 = i / 30 * 0.97; const y = 196 - Math.min(110, 6 / (1 - L0)); d += (i ? 'L' : 'M') + (x0 + L0 * 98).toFixed(1) + ',' + y.toFixed(1); } }
      else { d = 'M' + x0 + ',200'; for (let i = 1; i <= 30; i++) { const L0 = i / 30 * 1.5; const y = L0 <= 1 ? 200 - 100 * L0 : 200 - 100 * Math.max(0.25, 1 - 1.4 * (L0 - 1)); d += 'L' + (x0 + L0 * 95).toFixed(1) + ',' + y.toFixed(1); } }
      svg('path', { d, class: 'crv ' + c }, B);
    });
  }
  const SB = [
    () => { clr(B); pathTop(['S', 'R1', 'l0']); hopBar(); return ['One hop: <b>4</b> delays', DK]; },
    () => { clr(B); pathTop(['S', 'l0']); R(B, 38, 26, 50, 16, 'fr c1', 2); T(B, 20, 80, '10,000 bits onto the link', 'c1', 'start'); hopBar([0]); T(B, 180, 112, 'L / R = 10,000 ÷ 1,000,000 = 0.01 s', 'sig');
      return ['delay_tr = <b>10 ms</b>', DK]; },
    () => { clr(B); pathTop(['l0']); C(B, 92, 34, 5, 'seg1 c2'); L(B, 100, 46, 120, 46, 'link w2'); T(B, 20, 80, 'one bit travels 2,000 km', 'c2', 'start'); hopBar([1]); T(B, 180, 112, 'd / s = 2 × 10⁶ m ÷ 2 × 10⁸ m/s = 0.01 s', 'sig');
      return ['delay_pg = <b>10 ms</b>', DK]; },
    () => { clr(B); pathTop(['R1']); [0, 1, 2].forEach(i => R(B, 82 + i * 12, 60, 10, 14, 'fr c4', 2)); T(B, 100, 92, 'waiting in the queue', 'c4'); T(B, 130, 110, 'R1 reads the header', 'c3'); hopBar([2, 3]);
      return ['pr = <b>1 ms</b>, qu = <b>2 ms</b>', DK]; },
    () => { clr(B); pathTop(['S', 'R1', 'R2', 'M'], '1 Mbps · 2,000 km'); T(B, 180, 120, 'total = ?', 'big st'); T(B, 180, 150, 'n = 2 routers, n + 1 = 3 links', 'm');
      return ['Total = <b>?</b>', DK]; },
    () => { clr(B); pathTop(['S', 'R1', 'R2', 'M'], '1 Mbps · 2,000 km'); e2e(); return ['Total = <b>67 ms</b>', DK]; },
    () => { clr(B); pathTop(); pipes([200, 100, 150], 1, 'throughput = min = 100 kbps'); return ['Throughput = <b>100 kbps</b>', [['story', 'Orange: the bottleneck link'], ['', 'Pipe height follows the link rate']]]; },
    () => { clr(B); pathTop(); pipes([200, 300, 150], -1, '?'); return ['New throughput = <b>?</b>', [['', 'Pipe height follows the link rate']]]; },
    () => { clr(B); pathTop(); pipes([200, 300, 150], 2, '1 MB: 80 s before, 53.3 s after'); return ['Throughput = <b>150 kbps</b>', [['story', 'Orange: the new bottleneck'], ['', 'Pipe height follows the link rate']]]; },
    () => { clr(B); C(B, 260, 130, 24, 'rtr on'); T(B, 260, 134, 'R1', ''); R(B, 110, 112, 126, 36, 'fr', 4);
      for (let i = 0; i < 6; i++) R(B, 115 + i * 20, 118, 16, 24, 'fr c1', 2);
      T(B, 173, 104, 'buffer: 6 of 6 full', 'm'); R(B, 50, 118, 16, 24, 'fr bad', 2); L(B, 46, 114, 70, 146, 'xmark'); L(B, 70, 114, 46, 146, 'xmark');
      T(B, 58, 168, 'dropped', 'bad'); L(B, 284, 130, 340, 130, 'link hot'); T(B, 312, 120, 'out', 'm'); T(B, 58, 100, 'in', 'm');
      T(B, 180, 210, 'arrivals faster than departures', 'sig');
      return ['Buffer full: packet <b>dropped</b>', [['bad', 'Red: the dropped packet'], ['w1', 'Packets waiting in the buffer']]]; },
    () => { clr(B); curves(); T(B, 180, 40, 'load above capacity = congestion', 'sig');
      return ['Load &gt; capacity: <b>congestion</b>', [['w1', 'Delay'], ['w2', 'Throughput'], ['rule-hard', 'Capacity of the network', 1]]]; }
  ];
  Path.scrolly($('#perf-scrolly'), i => { const [c, k] = (SB[i] || SB[0])(); $('#pf-count').innerHTML = c; $('#pf-key').innerHTML = keyHTML(k); });

  /* ====================== scene 3: IPv4 header and fragmentation ====================== */
  const I = $('#ip-sv');
  const X0 = 20, BW = 10, Y0 = 34, RH = 26;
  const FIELDS = [
    ['ver', 0, 0, 4, 'VER', '4'], ['hlen', 0, 4, 4, 'HLEN', '5'], ['svc', 0, 8, 8, 'service', ''], ['tl', 0, 16, 16, 'total length', '4000'],
    ['id', 1, 0, 16, 'identification', '7101'], ['fl', 1, 16, 3, 'flags', ''], ['off', 1, 19, 13, 'fragment offset', '0'],
    ['ttl', 2, 0, 8, 'TTL', '64'], ['pr', 2, 8, 8, 'protocol', '6'], ['ck', 2, 16, 16, 'header checksum', ''],
    ['src', 3, 0, 32, 'source IP address', '14.24.74.10'], ['dst', 4, 0, 32, 'destination IP address', '14.24.74.200'], ['opt', 5, 0, 32, 'options: 0 to 40 bytes', '']
  ];
  function header(hi, c) {
    clr(I);
    [0, 8, 16, 24, 31].forEach(b => T(I, X0 + b * BW + (b === 31 ? BW : 0), Y0 - 6, String(b), 'm sm', b === 31 ? 'end' : 'start'));
    FIELDS.forEach(([k, row, b, w, name, val]) => {
      const on = (hi || []).includes(k);
      const r = R(I, X0 + b * BW, Y0 + row * RH, w * BW, RH, 'hf' + (on ? ' ' + c : ''), 0);
      if (k === 'opt') r.setAttribute('style', 'stroke-dasharray:4 3');
      const short = w <= 4;
      T(I, X0 + (b + w / 2) * BW, Y0 + row * RH + (on && val && !short ? 11 : 16), on && short && val ? name + ' ' + val : name, (short ? 'sm ' : '') + (on ? c : (k === 'opt' ? 'm' : '')));
      if (on && val && !short) T(I, X0 + (b + w / 2) * BW, Y0 + row * RH + 22, val, 'sm');
    });
    T(I, 180, Y0 + 6 * RH + 18, 'rows 1 to 5: fixed 20 bytes · header 20 to 60 bytes', 'm');
  }
  const SC = 300 / 3980;
  function fragRow(y, a, b, c, label, small) {
    const x = 34 + a * SC; R(I, x - 14, y, 14, 18, 'fr c3', 0); T(I, x - 7, y + 13, 'H', 'sm c3');
    R(I, x, y, (b - a + 1) * SC, 18, 'fr ' + c, 0); if (label) T(I, 20, y + 32, label, small ? 'sm' : '', 'start');
  }
  const FR = [[0, 1399, 'c1', 'fragment 1: total 1420 · offset 0 · M = 1'], [1400, 2799, 'c2', 'fragment 2: total 1420 · offset 175 · M = 1'], [2800, 3979, 'c4', 'fragment 3: total 1200 · offset 350 · M = 0']];
  function original(split) {
    T(I, 20, 26, 'original: 4000 bytes, id 7101', 'm', 'start');
    if (!split) fragRow(34, 0, 3979, 'c5', '');
    else { const x = 34; R(I, x - 14, 34, 14, 18, 'fr c3', 0); T(I, x - 7, 47, 'H', 'sm c3'); FR.forEach(([a, b, c]) => R(I, 34 + a * SC, 34, (b - a + 1) * SC, 18, 'fr ' + c, 0)); }
  }
  const KF = [['w3', 'Header (20 bytes, drawn wider)'], ['w1', 'Fragment 1 data'], ['w2', 'Fragment 2 data'], ['w4', 'Fragment 3 data']];
  const SI = [
    () => { header([]); return ['Header: <b>20 to 60</b> bytes', [['wbase', 'Field, drawn 10 px per bit']]]; },
    () => { header(['ver', 'hlen', 'svc', 'tl'], 'c1'); return ['HLEN 5 × 4 = <b>20</b> bytes', [['w1', 'Version and length fields']]]; },
    () => { header(['id', 'fl', 'off'], 'c2'); return ['Offset counts <b>8-byte</b> units', [['w2', 'Fragmentation fields']]]; },
    () => { header(['ttl', 'pr', 'ck'], 'c3'); return ['Protocol 6 = <b>TCP</b>', [['w3', 'Fields that routers check or change']]]; },
    () => { header(['src', 'dst', 'opt'], 'c4'); return ['Addresses: <b>32</b> bits each', [['w4', 'Addresses and options']]]; },
    () => { clr(I); original(false); R(I, 34, 110, 1420 * SC, 40, 'fr sel', 6); T(I, 34 + 710 * SC, 134, 'MTU 1420', 'sig'); T(I, 200, 134, 'next network', 'm', 'start');
      T(I, 180, 190, '4000 bytes will not fit in 1420', 'st');
      return ['4000 &gt; 1420: <b>must fragment</b>', [['w3', 'Header (20 bytes, drawn wider)'], ['w5', 'Data: 3980 bytes'], ['signal', 'Largest datagram the next network takes']]]; },
    () => { clr(I); original(false); R(I, 34, 110, 1420 * SC, 40, 'fr sel', 6); T(I, 34 + 710 * SC, 134, 'MTU 1420', 'sig'); T(I, 180, 190, 'data in fragment 1 = ?', 'big st');
      return ['Data per fragment: <b>?</b>', [['w3', 'Header (20 bytes, drawn wider)'], ['w5', 'Data: 3980 bytes'], ['signal', 'Largest datagram the next network takes']]]; },
    () => { clr(I); original(true); FR.forEach(([a, b, c, lab], i) => fragRow(80 + i * 52, a, b, c, lab, true)); return ['<b>1400 + 1400 + 1180</b> bytes', KF]; },
    () => { clr(I); original(true); FR.forEach(([a, b, c], i) => { fragRow(80 + i * 52, a, b, c, ''); const x = 34 + a * SC; L(I, x, 52, x, 80 + i * 52, 'tl-grid'); T(I, 20, 112 + i * 52, 'first byte ' + a + ' = ' + (a / 8) + ' × 8' + (i === 2 ? ', last 3979' : ''), 'sm', 'start'); });
      return ['first byte = <b>offset × 8</b>', KF]; }
  ];
  Path.scrolly($('#ip-scrolly'), i => { const [c, k] = (SI[i] || SI[0])(); $('#ip-count').innerHTML = c; $('#ip-key').innerHTML = keyHTML(k); });

  /* ====================== lab: delay calculator ====================== */
  /* all inputs in base units; returns milliseconds */
  function totalDelay(Lbits, Rbps, dKm, n, prMs, quMs) {
    const tr = Lbits / Rbps * 1000, pg = dKm * 1000 / 2e8 * 1000;
    return { tr, pg, total: (n + 1) * (tr + pg + prMs) + n * quMs, parts: { tr: (n + 1) * tr, pg: (n + 1) * pg, pr: (n + 1) * prMs, qu: n * quMs } };
  }
  const ms = x => x === 0 ? '0 ms' : x < 1 ? fmt(x * 1000, 1) + ' µs' : fmt(x, 2) + ' ms';
  let Rbps = 1e6;
  const DS = $('#dl-sv');
  function delayLab() {
    const Lb = +$('#dl-L').value, d = +$('#dl-d').value, n = +$('#dl-n').value, pr = +$('#dl-pr').value, qu = +$('#dl-qu').value;
    $('#dl-Lv').textContent = fmt(Lb, 0); $('#dl-dv').textContent = fmt(d, 0); $('#dl-nv').textContent = n; $('#dl-prv').textContent = fmt(pr, 1); $('#dl-quv').textContent = qu;
    const r = totalDelay(Lb, Rbps, d, n, pr, qu);
    $('#dl-tr').textContent = ms(r.tr); $('#dl-pg').textContent = ms(r.pg); $('#dl-tot').textContent = ms(r.total);
    clr(DS);
    const k = r.total > 0 ? 340 / r.total : 0; let x = 10;
    for (let h = 0; h <= n; h++) {
      const segs = [[r.tr, 'c1'], [r.pg, 'c2'], [pr, 'c3']]; if (h < n) segs.push([qu, 'c4']);
      const x0 = x;
      segs.forEach(([v, c]) => { R(DS, x, 40, v * k, 30, 'seg1 ' + c, 0); x += v * k; });
      L(DS, x, 34, x, 76, 'tl-ax');
      if (x - x0 > 26) T(DS, (x0 + x) / 2, 28, h < n ? 'hop ' + (h + 1) : 'to M', 'm sm');
    }
    L(DS, 10, 34, 10, 76, 'tl-ax'); T(DS, 10, 92, '0', 'sm', 'start'); T(DS, 350, 92, ms(r.total), 'sm', 'end');
    T(DS, 180, 112, (n + 1) + ' links, ' + n + ' routers', 'm');
    $('#dl-key').innerHTML = keyHTML(DK);
    const names = { tr: 'transmission', pg: 'propagation', pr: 'processing', qu: 'queuing' };
    const big = Object.keys(r.parts).reduce((a, b) => r.parts[b] > r.parts[a] ? b : a, 'tr');
    const share = r.total > 0 ? Math.round(r.parts[big] / r.total * 100) : 0;
    $('#dl-insight').innerHTML = r.total === 0 ? 'Every delay is zero: no time passes.' :
      '<b>' + names[big] + '</b> is the largest part: ' + share + '% of the total. ' + ((n + 1) + ' × (' + ms(r.tr) + ' + ' + ms(r.pg) + ' + ' + fmt(pr, 1) + ' ms) + ' + n + ' × ' + qu + ' ms = <b>' + ms(r.total) + '</b>.');
  }
  ['#dl-L', '#dl-d', '#dl-n', '#dl-pr', '#dl-qu'].forEach(s => $(s).addEventListener('input', delayLab));
  seg($('#dl-R'), v => { Rbps = +v; delayLab(); })('1000000');

  /* ====================== lab: bottleneck pipes ====================== */
  function throughput(rates) { const t = Math.min(...rates); return { t, bn: rates.indexOf(t) }; }
  let fileMB = 1;
  const TS = $('#tp-sv');
  function pipeLab() {
    const rates = [1, 2, 3].map(i => +$('#tp-' + i).value);
    rates.forEach((r, i) => { $('#tp-' + (i + 1) + 'v').textContent = r; });
    const { t, bn } = throughput(rates);
    clr(TS);
    rates.forEach((r, i) => { const x = 20 + i * 108, h = r * 0.16; R(TS, x, 50 - h / 2, 104, Math.max(2, h), 'fr' + (i === bn ? ' hi' : ''), 3); T(TS, x + 52, 104, 'link ' + (i + 1) + ': ' + r + ' kbps', i === bn ? 'st' : 'sm'); });
    $('#tp-key').innerHTML = keyHTML([['story', 'Orange: the bottleneck'], ['', 'Pipe height follows the rate']]);
    const sec = fileMB * 8e6 / (t * 1000);
    $('#tp-out').textContent = t + ' kbps'; $('#tp-bn').textContent = 'link ' + (bn + 1);
    $('#tp-time').textContent = fmt(sec, 1) + ' s' + (sec >= 60 ? ' (' + Math.floor(sec / 60) + ' min ' + Math.round(sec % 60) + ' s)' : '');
  }
  [1, 2, 3].forEach(i => $('#tp-' + i).addEventListener('input', pipeLab));
  seg($('#tp-f'), v => { fileMB = +v; pipeLab(); })('1');

  /* ====================== lab: fragmenter ====================== */
  function fragment(total, hlen, mtu, df) {
    if (!Number.isInteger(total) || total <= hlen || total > 65535) return { error: 'Total length must be a whole number of bytes, more than the header (' + hlen + ') and at most 65,535.' };
    if (total <= mtu) return { frags: [{ tl: total, data: total - hlen, first: 0, last: total - hlen - 1, offset: 0, mf: 0 }] };
    if (df) return { error: 'D is set and ' + total + ' &gt; ' + mtu + ': the router discards the datagram and sends an ICMP error to the source.', dropped: true };
    const max = Math.floor((mtu - hlen) / 8) * 8;
    const data = total - hlen, frags = [];
    for (let s = 0; s < data; s += max) { const n = Math.min(max, data - s); frags.push({ tl: n + hlen, data: n, first: s, last: s + n - 1, offset: s / 8, mf: s + n < data ? 1 : 0 }); }
    return { frags, max };
  }
  let MTU = 1420;
  const FS = $('#fg-sv');
  function fragLab() {
    const h = +$('#fg-h').value; $('#fg-hv').textContent = h;
    const raw = $('#fg-tot').value.trim(), total = /^\d+$/.test(raw) ? +raw : NaN;
    const r = fragment(total, h, MTU, $('#fg-df').checked);
    const msg = $('#fg-msg'); clr(FS); $('#fg-table').innerHTML = '';
    $('#fg-key').innerHTML = keyHTML([['w3', 'Header'], ['w1', 'Fragment data'], ['ok', 'Green row: last fragment (M = 0)']]);
    if (r.error) { msg.className = 'msg bad'; msg.innerHTML = r.error; T(FS, 180, 50, r.dropped ? 'dropped' : 'no datagram', 'bad'); return; }
    const data = total - h, sc = 320 / data, cs = ['c1', 'c2', 'c4', 'c5'];
    r.frags.forEach((f, i) => { const x = 20 + f.first * sc; R(FS, x, 30, Math.max(1, f.data * sc), 26, 'fr ' + cs[i % 4], 0); if (f.data * sc > 30) T(FS, x + f.data * sc / 2, 47, String(f.data), 'sm'); });
    T(FS, 20, 20, 'data: ' + fmt(data, 0) + ' bytes', 'm', 'start'); T(FS, 340, 20, 'MTU ' + MTU, 'm', 'end');
    T(FS, 180, 78, r.frags.length === 1 ? 'fits: sent as it is' : r.frags.length + ' fragments of at most ' + r.max + ' data bytes', 'sig');
    let t = '<table class="ftab"><tr><th>#</th><th>Total length</th><th>Data</th><th>Bytes</th><th>Offset</th><th>M</th></tr>';
    r.frags.forEach((f, i) => { const last = f.mf === 0 ? ' class="last"' : ''; t += '<tr><td' + last + '>' + (i + 1) + '</td><td>' + f.tl + '</td><td>' + f.data + '</td><td>' + f.first + ' to ' + f.last + '</td><td>' + f.offset + '</td><td' + last + '>' + f.mf + '</td></tr>'; });
    $('#fg-table').innerHTML = t + '</table>';
    msg.className = 'msg ok';
    msg.innerHTML = r.frags.length === 1 ? 'The datagram fits in the MTU, so it is not fragmented.' :
      'Data per fragment: ' + r.max + ' bytes = the largest multiple of 8 that fits in ' + MTU + ' − ' + h + ' = ' + (MTU - h) + '. All fragments keep the same identification; only the destination reassembles them.';
  }
  $('#fg-tot').addEventListener('input', fragLab); $('#fg-h').addEventListener('input', fragLab); $('#fg-df').addEventListener('change', fragLab);
  seg($('#fg-mtu'), v => { MTU = +v; fragLab(); })('1420');

  /* ====================== lab: header decoder ====================== */
  function checksum(bytes) {
    let s = 0;
    for (let i = 0; i < bytes.length; i += 2) { if (i === 10) continue; s += (bytes[i] << 8) + (bytes[i + 1] || 0); }
    while (s > 0xffff) s = (s & 0xffff) + (s >>> 16);
    return (~s) & 0xffff;
  }
  function build(tl, id, ff, ttl, pr, src, dst) {
    const b = [0x45, 0, tl >> 8, tl & 255, id >> 8, id & 255, ff >> 8, ff & 255, ttl, pr, 0, 0].concat(src, dst);
    const c = checksum(b); b[10] = c >> 8; b[11] = c & 255; return b;
  }
  const SRC = [14, 24, 74, 10], DST = [14, 24, 74, 200];
  const PRE = { orig: build(4000, 7101, 0, 64, 6, SRC, DST), frag2: build(1420, 7101, 0x2000 | 175, 63, 6, SRC, DST) };
  PRE.bad = PRE.orig.slice(); PRE.bad[19] = 201;
  const hex = b => b.map(x => x.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  function parseHex(s) { const h = s.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, ''); if (h.length !== 40) return null; const b = []; for (let i = 0; i < 40; i += 2) b.push(parseInt(h.substr(i, 2), 16)); return b; }
  function decode(b) {
    const w = i => (b[i] << 8) + b[i + 1];
    const ff = w(6);
    return { ver: b[0] >> 4, hlen: b[0] & 15, tl: w(2), id: w(4), D: (ff >> 14) & 1, M: (ff >> 13) & 1, offset: ff & 0x1fff, ttl: b[8], pr: b[9], ck: w(10), ok: checksum(b) === w(10), src: b.slice(12, 16).join('.'), dst: b.slice(16, 20).join('.') };
  }
  const SPAN = { ver: [0], tl: [2, 3], id: [4, 5], ff: [6, 7], ttl: [8], pr: [9], ck: [10, 11], src: [12, 13, 14, 15], dst: [16, 17, 18, 19] };
  const PROTO = { 1: 'ICMP', 6: 'TCP', 17: 'UDP', 2: 'IGMP', 89: 'OSPF' };
  let field = 'tl';
  function hdrLab() {
    const b = parseHex($('#hd-in').value);
    const g = $('#hd-grid');
    if (!b) { g.innerHTML = ''; $('#hd-val').textContent = 'none'; $('#hd-data').textContent = 'none'; $('#hd-ck').textContent = 'none'; $('#hd-out').innerHTML = 'Type exactly 20 bytes (40 hex digits). Spaces are ignored.'; return; }
    const d = decode(b);
    g.innerHTML = b.map((x, i) => '<span class="' + (SPAN[field].includes(i) ? 'on' : '') + '">' + hex([x]) + '</span>').join('');
    const h4 = '0x' + hex(SPAN[field].map(i => b[i])).replace(/ /g, '');
    const V = {
      ver: ['VER ' + d.ver + ', HLEN ' + d.hlen, 'One byte holds two fields. HLEN ' + d.hlen + ' × 4 = <b>' + d.hlen * 4 + ' bytes</b> of header.' + (d.hlen < 5 ? ' That is below the 20-byte minimum: a router would <b>discard</b> this packet.' : '') + (d.ver !== 4 ? ' Version is not 4, so this is not an IPv4 header.' : '')],
      tl: [h4 + ' = ' + d.tl + ' B', 'Total length counts header and data in <b>bytes</b>: ' + d.tl + ' − ' + d.hlen * 4 + ' = <b>' + (d.tl - d.hlen * 4) + '</b> data bytes.'],
      id: [h4 + ' = ' + d.id, 'Every fragment of one datagram carries the same identification, <b>' + d.id + '</b>, so the destination can group them.'],
      ff: ['D ' + d.D + ', M ' + d.M + ', offset ' + d.offset, 'The first 3 bits are flags, the last 13 the offset. Offset ' + d.offset + ' × 8 = data starts at byte <b>' + d.offset * 8 + '</b>. ' + (d.M ? 'M = 1: more fragments follow.' : d.offset ? 'M = 0 with an offset: this is the <b>last</b> fragment.' : 'M = 0 and offset 0: the datagram is not fragmented.')],
      ttl: [String(d.ttl), 'Each router subtracts 1. This packet can cross at most <b>' + d.ttl + '</b> more routers.'],
      pr: [d.pr + ' = ' + (PROTO[d.pr] || 'other'), 'The protocol field tells the destination which upper-layer protocol gets the payload.'],
      ck: [h4, 'The checksum is the one\'s complement of the one\'s complement sum of the header\'s 16-bit words. ' + (d.ok ? 'Here it adds up: the header is <b>intact</b>.' : 'Here it does <b>not</b> add up: the router discards the packet.')],
      src: [d.src, 'Four bytes, written in dotted decimal: <b>' + d.src + '</b>.'],
      dst: [d.dst, 'Four bytes, written in dotted decimal: <b>' + d.dst + '</b>. Routers forward by this address.']
    };
    $('#hd-val').textContent = V[field][0];
    $('#hd-data').textContent = d.tl - d.hlen * 4;
    $('#hd-ck').textContent = d.ok ? 'correct' : 'wrong';
    $('#hd-out').innerHTML = V[field][1];
  }
  $('#hd-in').addEventListener('input', hdrLab);
  const pickEx = seg($('#hd-ex'), v => { $('#hd-in').value = hex(PRE[v]); hdrLab(); });
  seg($('#hd-f'), v => { field = v; hdrLab(); })('tl');
  pickEx('orig');

  window.L11 = { totalDelay, throughput, fragment, checksum, decode, parseHex, PRE, hex };
})();
