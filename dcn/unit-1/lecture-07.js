/* DCN Lecture 7: switching scene, switching race, data link layer scene, stuffing machine */
(function () {
  const { svg, $, $$, seg } = window.Cls;
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const rect = (g, x, y, w, h, style, extra) => svg('rect', Object.assign({ x, y, width: w, height: h, rx: 3, style }, extra || {}), g);
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fmtN = (x, d) => Number(x.toFixed(d === undefined ? 0 : d)).toLocaleString('en-US');
  const fmtMs = s => fmtN(s * 1000, 1) + ' ms';
  window.L7 = {};

  /* ---------- models (also used by the tests) ---------- */
  // x bits, b bps, k hops (links), d s per hop, s s setup, p bits per packet
  function delays(x, b, k, d, s, p) {
    const trans = x / b, prop = k * d, pe = Math.min(p, x), sf = (k - 1) * pe / b;
    return { trans, prop, sf, setup: s, circuit: s + trans + prop, dgram: trans + sf + prop, vc: s + trans + sf + prop };
  }
  const isF = t => /^flag$/i.test(t), isE = t => /^esc$/i.test(t);
  function byteStuff(data) {
    const out = [], added = [];
    data.forEach(t => { if (isF(t) || isE(t)) { added.push(out.length); out.push('ESC'); } out.push(isF(t) ? 'FLAG' : isE(t) ? 'ESC' : t); });
    return { out, added };
  }
  function byteUnstuff(stuffed) {
    const data = []; let ok = true;
    for (let i = 0; i < stuffed.length; i++) {
      const t = stuffed[i];
      if (isE(t)) { if (i + 1 >= stuffed.length) { ok = false; break; } data.push(stuffed[++i]); }
      else if (isF(t)) { ok = false; break; }
      else data.push(t);
    }
    return { data, ok };
  }
  function bitStuff(bits) {
    let out = '', run = 0; const added = [];
    for (const c of bits) {
      out += c; run = c === '1' ? run + 1 : 0;
      if (run === 5) { added.push(out.length); out += '0'; run = 0; }
    }
    return { out, added };
  }
  function bitUnstuff(bits) {
    let out = '', run = 0, err = false; const removed = [];
    for (let i = 0; i < bits.length; i++) {
      const c = bits[i];
      if (run === 5) { if (c === '0') { removed.push(i); run = 0; continue; } err = true; break; }
      out += c; run = c === '1' ? run + 1 : 0;
    }
    return { data: out, removed, err };
  }
  // character count parse: returns [start, len] for each frame the receiver finds
  function charCount(bytes) {
    const fr = []; let i = 0;
    while (i < bytes.length) { const n = Math.max(1, bytes[i]); fr.push([i, Math.min(n, bytes.length - i), n]); i += n; }
    return fr;
  }
  Object.assign(window.L7, { delays, byteStuff, byteUnstuff, bitStuff, bitUnstuff, charCount });

  /* ======================================================
     1. Switching scene
     ====================================================== */
  const SW = $('#swv');
  const swG = svg('g', {}, SW);
  const NODE = { A: [30, 92], S1: [112, 40], S2: [112, 144], S3: [248, 40], S4: [248, 144], B: [330, 92] };
  const LINKS = [['A', 'S1'], ['A', 'S2'], ['S1', 'S2'], ['S1', 'S3'], ['S1', 'S4'], ['S2', 'S4'], ['S3', 'S4'], ['S3', 'B'], ['S4', 'B']];
  const lk = (a, b) => a + '-' + b;
  function onPath(path) { const set = {}; for (let i = 0; i < path.length - 1; i++) { set[lk(path[i], path[i + 1])] = 1; set[lk(path[i + 1], path[i])] = 1; } return set; }
  function mid(a, b, t) { const p = NODE[a], q = NODE[b]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
  function drawNet(g, opt) {
    // opt.paths: [{path, cls}] drawn over the grey base links
    LINKS.forEach(([a, b]) => svg('line', { class: 'link wb', x1: NODE[a][0], y1: NODE[a][1], x2: NODE[b][0], y2: NODE[b][1], style: 'opacity:.45' }, g));
    (opt.paths || []).forEach(pp => {
      for (let i = 0; i < pp.path.length - 1; i++) {
        const a = NODE[pp.path[i]], b = NODE[pp.path[i + 1]], off = pp.off || 0;
        svg('line', { class: 'link ' + pp.cls, x1: a[0], y1: a[1] + off, x2: b[0], y2: b[1] + off, style: pp.style || '' }, g);
      }
    });
    Object.keys(NODE).forEach(n => {
      const [x, y] = NODE[n], host = n === 'A' || n === 'B';
      const gg = svg('g', { class: (opt.dim && opt.dim.indexOf(n) >= 0) ? 'n-dim' : '' }, g);
      svg('rect', { class: 'n-body', x: x - 19, y: y - 12, width: 38, height: 24, rx: host ? 12 : 5 }, gg);
      txt(gg, x, y + 4, n, 'n-label', { 'text-anchor': 'middle' });
    });
    txt(g, 30, 122, 'Meera', 'n-tiny', { 'text-anchor': 'middle' });
    txt(g, 330, 122, 'Supplier', 'n-tiny', { 'text-anchor': 'middle' });
  }
  function pkt(g, x, y, label, colour, extra) {
    rect(g, x - 9, y - 8, 18, 16, 'fill:var(--' + colour + ')' + (extra || ''));
    txt(g, x, y + 4, label, 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--panel);font-weight:700' });
  }
  function strip(g, title, cells) {
    txt(g, 6, 186, title, 'floor-t');
    let x = 6;
    cells.forEach(c => {
      const w = c.w || 86;
      rect(g, x, 194, w, 36, c.on ? 'fill:var(--signal-soft);stroke:var(--signal)' : c.bad ? 'fill:var(--bad-soft);stroke:var(--bad)' : c.good ? 'fill:var(--ok-soft);stroke:var(--ok)' : 'fill:var(--panel-2);stroke:var(--rule-hard)');
      txt(g, x + w / 2, 209, c.t, 'n-small', { 'text-anchor': 'middle', style: c.bad ? 'fill:var(--bad)' : c.good ? 'fill:var(--ok)' : '' });
      if (c.s) txt(g, x + w / 2, 223, c.s, 'n-tiny', { 'text-anchor': 'middle' });
      x += w + 4;
    });
  }
  const CP = ['A', 'S1', 'S3', 'B'];
  const phases = on => [['Setup', 'reserve channels'], ['Data transfer', 'stream, no headers'], ['Teardown', 'release channels']]
    .map((p, i) => ({ t: p[0], s: p[1], on: i === on, w: 112 }));
  const SWS = [
    { count: '4 switches, <b>3</b> ways to use them', key: [['wbase', 'Grey: links between switches']], draw: g => { drawNet(g, {}); strip(g, 'THREE WAYS', [{ t: 'Circuit', s: 'reserve a path', w: 112 }, { t: 'Datagram', s: 'each packet alone', w: 112 }, { t: 'Virtual circuit', s: 'fixed route, VCI', w: 112 }]); } },
    { count: 'Phase 1: <b>setup</b>', key: [['w3', 'Purple dashed: setup request and acknowledgement', 1], ['wbase', 'Grey: other links']], draw: g => {
        drawNet(g, { paths: [{ path: CP, cls: 'w3', style: 'stroke-dasharray:6 4' }] });
        [['S1', 'reserve'], ['S3', 'reserve']].forEach(([n, t]) => txt(g, NODE[n][0], NODE[n][1] - 17, t, 'n-tiny', { 'text-anchor': 'middle' }));
        txt(g, 180, 30, 'request → ← ack', 'n-tiny', { 'text-anchor': 'middle' });
        strip(g, 'CIRCUIT SWITCHING · PHASES', phases(0)); } },
    { count: 'Phase 2: data on a <b>dedicated</b> path', key: [['w1', 'Blue: Meera\'s reserved circuit, data flowing'], ['wbase', 'Grey: other links']], draw: g => {
        drawNet(g, { paths: [{ path: CP, cls: 'w1 hot' }] });
        strip(g, 'CIRCUIT SWITCHING · PHASES', phases(1)); } },
    { count: 'Phase 3: <b>teardown</b>', key: [['wbase', 'Grey dashed: channels released', 1]], draw: g => {
        drawNet(g, { paths: [{ path: CP, cls: 'wb', style: 'stroke-dasharray:3 5' }] });
        txt(g, 180, 30, 'released', 'n-tiny', { 'text-anchor': 'middle' });
        strip(g, 'CIRCUIT SWITCHING · PHASES', phases(2)); } },
    { count: 'Can others use the silence? <b>?</b>', key: [['w1', 'Blue: Meera\'s reserved circuit'], ['bad', 'Red: capacity reserved but idle', 1]], draw: g => {
        drawNet(g, { paths: [{ path: CP, cls: 'w1', style: 'stroke-dasharray:2 6' }] });
        txt(g, 180, 30, 'reserved, but nothing to send', 'n-tiny', { 'text-anchor': 'middle', style: 'fill:var(--bad)' });
        strip(g, 'CIRCUIT SWITCHING · DURING A SILENCE', [{ t: 'Talking', s: 'channel used', w: 112 }, { t: 'Silent', s: 'reserved, unused', bad: 1, w: 112 }, { t: 'Talking', s: 'channel used', w: 112 }]); } },
    { count: 'Datagrams: each packet picks <b>its own</b> route', key: [['w1', 'Blue: packet 1 via S1, S3'], ['w2', 'Orange: packet 2 via S2, S4'], ['w4', 'Pink: packet 3 via S1, S4']], draw: g => {
        drawNet(g, { paths: [{ path: ['A', 'S1', 'S3', 'B'], cls: 'w1', off: -3 }, { path: ['A', 'S2', 'S4', 'B'], cls: 'w2' }, { path: ['A', 'S1', 'S4', 'B'], cls: 'w4', off: 3 }] });
        pkt(g, 30, 64, '1', 'w1'); pkt(g, 52, 64, '2', 'w2'); pkt(g, 74, 64, '3', 'w4');
        strip(g, 'ROUTING TABLE AT S1 (DESTINATION → PORT)', [{ t: 'to B', s: 'via S3 or S4', w: 112 }, { t: 'to A', s: 'direct', w: 112 }, { t: 'full address', s: 'in every packet', on: 1, w: 112 }]); } },
    { count: 'Arrived: <b>3, 1</b>; packet 2 <b class="bad-t">lost</b>', key: [['w1', 'Blue: packet 1'], ['bad', 'Red: packet 2 dropped at a full buffer in S4', 1], ['w4', 'Pink: packet 3']], draw: g => {
        drawNet(g, { paths: [{ path: ['A', 'S1', 'S3', 'B'], cls: 'w1', off: -3 }, { path: ['A', 'S2', 'S4'], cls: 'dead' }, { path: ['A', 'S1', 'S4', 'B'], cls: 'w4', off: 3 }] });
        txt(g, 248, 172, '✕ buffer full', 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--bad)' });
        pkt(g, 300, 64, '3', 'w4'); pkt(g, 322, 64, '1', 'w1');
        strip(g, 'ARRIVAL ORDER AT THE SUPPLIER', [{ t: 'first: 3', s: 'shorter queue', w: 112 }, { t: 'then: 1', s: 'out of order', w: 112 }, { t: '2 never comes', s: 'a higher layer resends', bad: 1, w: 112 }]); } },
    { count: 'Virtual circuit set up: VCI <b>14 → 22 → 77</b>', key: [['w3', 'Purple: the one route chosen at setup'], ['', 'Numbers: the VCI used on each link']], draw: g => {
        drawNet(g, { paths: [{ path: CP, cls: 'w3' }] });
        [['A', 'S1', '14'], ['S1', 'S3', '22'], ['S3', 'B', '77']].forEach(([a, b, v]) => { const [x, y] = mid(a, b, 0.5); rect(g, x - 11, y - 18, 22, 14, 'fill:var(--def-soft);stroke:var(--w3)'); txt(g, x, y - 7, v, 'n-tiny', { 'text-anchor': 'middle', style: 'fill:var(--w3);font-weight:700' }); });
        strip(g, 'SWITCHING TABLES (IN PORT, VCI → OUT PORT, VCI)', [{ t: 'S1: 1, 14 → 3, 22', s: 'written at setup', w: 170 }, { t: 'S3: 1, 22 → 2, 77', s: 'written at setup', w: 170 }]); } },
    { count: 'Each packet carries: <b>?</b>', key: [['w3', 'Purple: the virtual circuit']], draw: g => {
        drawNet(g, { paths: [{ path: CP, cls: 'w3' }] });
        pkt(g, 54, 70, '?', 'w3');
        strip(g, 'SWITCHING TABLES (IN PORT, VCI → OUT PORT, VCI)', [{ t: 'S1: 1, 14 → 3, 22', s: 'written at setup', w: 170 }, { t: 'S3: 1, 22 → 2, 77', s: 'written at setup', w: 170 }]); } },
    { count: 'Same path, arrive <b>in order</b>: 1, 2, 3', key: [['w3', 'Purple: the virtual circuit'], ['ok', 'Green: delivered in order']], draw: g => {
        drawNet(g, { paths: [{ path: CP, cls: 'w3 hot' }] });
        [['A', 'S1', '14'], ['S1', 'S3', '22'], ['S3', 'B', '77']].forEach(([a, b, v]) => { const [x, y] = mid(a, b, 0.5); pkt(g, x, y - 12, v, 'w3', ';opacity:.9'); });
        strip(g, 'ARRIVAL ORDER AT THE SUPPLIER', [{ t: '1', s: 'VCI 77', good: 1, w: 112 }, { t: '2', s: 'VCI 77', good: 1, w: 112 }, { t: '3', s: 'VCI 77', good: 1, w: 112 }]); } },
    { count: 'Circuit <b>188 ms</b>, datagram <b>91 ms</b>', key: [['w3', 'Setup s'], ['w2', 'Transmission x/b'], ['w4', 'Store and forward (k − 1)p/b'], ['w1', 'Propagation k·d']], draw: g => {
        const m = delays(80000, 1e6, 4, 0.002, 0.1, 1000), sc = 220 / 0.2;
        txt(g, 6, 22, 'x = 80,000 bits, b = 1 Mbps, k = 4, d = 2 ms, s = 100 ms, p = 1000 bits', 'n-tiny');
        [['Circuit', [['w3', m.setup], ['w2', m.trans], ['w1', m.prop]], m.circuit, 50],
         ['Datagram', [['w2', m.trans], ['w4', m.sf], ['w1', m.prop]], m.dgram, 100],
         ['Virtual circ.', [['w3', m.setup], ['w2', m.trans], ['w4', m.sf], ['w1', m.prop]], m.vc, 150]].forEach(([n, parts, tot, y]) => {
          txt(g, 6, y + 14, n, 'n-small');
          let x = 80;
          parts.forEach(([c, v]) => { rect(g, x, y, Math.max(1.5, v * sc), 20, 'fill:var(--' + c + ')'); x += v * sc; });
          txt(g, x + 4, y + 14, fmtMs(tot), 'n-label');
        });
        svg('line', { class: 'axis', x1: 80, y1: 182, x2: 300, y2: 182 }, g);
        [0, 50, 100, 150, 200].forEach(t => txt(g, 80 + t / 1000 * sc, 196, t + ' ms', 'n-tiny', { 'text-anchor': 'middle' }));
        txt(g, 180, 226, 'packet wins when s > (k − 1)p/b: 100 ms > 3 ms', 'n-small', { 'text-anchor': 'middle' }); } }
  ];
  function renderSW(i) {
    clear(swG);
    SWS[i].draw(swG);
    $('#swv-count').innerHTML = SWS[i].count;
    $('#swv-key').innerHTML = keyHTML(SWS[i].key);
  }
  renderSW(0);
  Path.scrolly($('#sw-scrolly'), i => renderSW(i));

  /* ======================================================
     2. Switching race
     ====================================================== */
  let rcP = 1000, rcB = 1e6;
  function bar(host, parts, max) {
    host.innerHTML = parts.filter(p => p[1] > 0).map(([c, v, t]) => '<span title="' + t + '" style="width:' + (v / max * 100).toFixed(2) + '%;background:var(--' + c + ')"></span>').join('');
  }
  function renderRace() {
    const xk = +$('#rc-x').value, k = +$('#rc-k').value, s = +$('#rc-s').value / 1000, d = +$('#rc-d').value / 1000;
    $('#rc-xv').textContent = xk + ' KB'; $('#rc-kv').textContent = k; $('#rc-sv').textContent = (s * 1000) + ' ms'; $('#rc-dv').textContent = (d * 1000) + ' ms';
    const m = delays(xk * 8000, rcB, k, d, s, rcP), max = Math.max(m.circuit, m.dgram, m.vc);
    $('#rc-c').textContent = fmtMs(m.circuit); $('#rc-g').textContent = fmtMs(m.dgram); $('#rc-v').textContent = fmtMs(m.vc);
    bar($('#rc-cb'), [['w3', m.setup, 'setup'], ['w2', m.trans, 'transmission'], ['w1', m.prop, 'propagation']], max);
    bar($('#rc-gb'), [['w2', m.trans, 'transmission'], ['w4', m.sf, 'store and forward'], ['w1', m.prop, 'propagation']], max);
    bar($('#rc-vb'), [['w3', m.setup, 'setup'], ['w2', m.trans, 'transmission'], ['w4', m.sf, 'store and forward'], ['w1', m.prop, 'propagation']], max);
    const I = $('#rc-insight'), diff = Math.abs(m.circuit - m.dgram);
    const cmp = 'Setup s = ' + fmtMs(m.setup) + ', store and forward (k − 1)p/b = ' + fmtMs(m.sf) + '. ';
    if (diff < 1e-9) I.innerHTML = cmp + 'They are equal, so circuit and datagram <b>tie</b>.';
    else if (m.circuit < m.dgram) I.innerHTML = cmp + 'Setup is cheaper than storing packets at every switch, so <b>circuit switching wins</b> by ' + fmtMs(diff) + '.';
    else I.innerHTML = cmp + 'Setup costs more than storing packets at the switches, so the <b>datagram wins</b> by ' + fmtMs(diff) + '. The virtual circuit pays both costs here; its gains (order, reserved resources) show only under load.';
    I.dataset.winner = diff < 1e-9 ? 'tie' : m.circuit < m.dgram ? 'circuit' : 'datagram';
  }
  const pickP = seg($('#rc-p'), v => { rcP = +v; renderRace(); });
  const pickB = seg($('#rc-b'), v => { rcB = +v; renderRace(); });
  ['#rc-x', '#rc-k', '#rc-s', '#rc-d'].forEach(s => $(s).addEventListener('input', renderRace));
  pickP('1000'); pickB('1e6'); renderRace();

  /* ======================================================
     3. Data link layer scene
     ====================================================== */
  const DV = $('#dllv');
  const dG = svg('g', {}, DV);
  function tokRow(g, x, y, toks, w) {
    // toks: [{t, c}] c in flag|esc|data|bad|ok|x
    let xx = x;
    toks.forEach(k => {
      const ww = k.w || w || 34;
      const st = k.c === 'flag' ? 'fill:var(--signal-soft);stroke:var(--signal)' : k.c === 'esc' ? 'fill:var(--story-soft);stroke:var(--story)'
        : k.c === 'bad' ? 'fill:var(--bad-soft);stroke:var(--bad)' : k.c === 'ok' ? 'fill:var(--ok-soft);stroke:var(--ok)' : 'fill:var(--panel);stroke:var(--rule-hard)';
      rect(g, xx, y, ww - 2, 20, st + (k.c === 'x' ? ';opacity:.35' : ''));
      txt(g, xx + (ww - 2) / 2, y + 14, k.t, ww < 30 ? 'n-tiny' : 'n-small', { 'text-anchor': 'middle', style: k.c === 'flag' ? 'fill:var(--signal);font-weight:700' : k.c === 'esc' ? 'fill:var(--story);font-weight:700' : k.c === 'bad' ? 'fill:var(--bad)' : k.c === 'x' ? 'text-decoration:line-through' : '' });
      xx += ww;
    });
    return xx;
  }
  const bitToks = (bits, stuffed, cls) => bits.split('').map((b, i) => ({ t: b, c: stuffed && stuffed.indexOf(i) >= 0 ? (cls || 'esc') : 'data' }));
  const FLAGB = '01111110';
  const CC = [5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 8, 0, 1, 2, 3, 4, 5, 6, 8, 7, 8, 9, 0, 1, 2, 3];
  const FC = ['w1', 'w2', 'w3', 'w4', 'w5'];
  function countRows(g, bytes, title) {
    const fr = charCount(bytes), own = [];
    fr.forEach(([s, l], f) => { for (let j = s; j < s + l; j++) own[j] = [f, j === s]; });
    txt(g, 6, 22, title, 'floor-t');
    bytes.forEach((v, j) => {
      const row = j < 13 ? 0 : 1, x = 10 + (j % 13) * 26, y = 36 + row * 44;
      const [f, head] = own[j];
      rect(g, x, y, 24, 22, head ? 'fill:var(--' + FC[f % 5] + ')' : 'fill:var(--panel);stroke:var(--' + FC[f % 5] + ');stroke-width:1.6');
      txt(g, x + 12, y + 15, String(v), 'n-small', { 'text-anchor': 'middle', style: head ? 'fill:var(--panel);font-weight:700' : '' });
    });
    return fr;
  }
  const DS = [
    { count: '1 message, <b>3</b> links, 3 data link hops', key: [['w1', 'Blue: the hop this data link layer handles'], ['wbase', 'Grey: other hops']], draw: g => {
        const xs = [30, 130, 230, 330], nm = ['A', 'S1', 'S3', 'B'];
        for (let i = 0; i < 3; i++) {
          svg('line', { class: 'link ' + (i === 1 ? 'w1 hot' : 'wb'), x1: xs[i] + 20, y1: 70, x2: xs[i + 1] - 20, y2: 70 }, g);
          txt(g, (xs[i] + xs[i + 1]) / 2, 60, 'hop ' + (i + 1), 'n-tiny', { 'text-anchor': 'middle' });
        }
        xs.forEach((x, i) => { svg('rect', { class: 'n-body', x: x - 20, y: 58, width: 40, height: 24, rx: 5 }, g); txt(g, x, 74, nm[i], 'n-label', { 'text-anchor': 'middle' }); });
        ['Network', 'Data link', 'Physical'].forEach((l, j) => {
          rect(g, 110, 110 + j * 26, 140, 22, j === 1 ? 'fill:var(--signal-soft);stroke:var(--signal)' : 'fill:var(--panel-2);stroke:var(--rule-hard)');
          txt(g, 180, 125 + j * 26, l + (j === 1 ? ': DLC + MAC' : ''), 'n-small', { 'text-anchor': 'middle' });
        });
        txt(g, 180, 210, 'node to node: one link at a time', 'n-label', { 'text-anchor': 'middle' }); } },
    { count: 'Services: framing, flow, error, <b>addressing</b>', key: [['w1', 'Blue: services of the data link layer'], ['w3', 'Purple: Tanenbaum\'s three kinds of service']], draw: g => {
        [['Framing', 'where frames start, end'], ['Flow control', 'do not flood receiver'], ['Error control', 'detect, resend'], ['Addressing', 'next node\'s address']].forEach(([t, s], j) => {
          const x = 6 + (j % 2) * 176, y = 12 + Math.floor(j / 2) * 52;
          rect(g, x, y, 170, 44, 'fill:var(--signal-soft);stroke:var(--w1)');
          txt(g, x + 85, y + 19, t, 'n-label', { 'text-anchor': 'middle' }); txt(g, x + 85, y + 35, s, 'n-tiny', { 'text-anchor': 'middle' });
        });
        [['Unacknowledged connectionless', 'Ethernet'], ['Acknowledged connectionless', 'Wi-Fi'], ['Acknowledged connection-oriented', 'numbered, in order, once']].forEach(([t, s], j) => {
          rect(g, 6, 128 + j * 36, 346, 30, 'fill:var(--def-soft);stroke:var(--w3)');
          txt(g, 14, 147 + j * 36, t, 'n-small'); txt(g, 344, 147 + j * 36, s, 'n-tiny', { 'text-anchor': 'end' });
        }); } },
    { count: 'Frame = <b>header + data + trailer</b>', key: [['w3', 'Purple: header'], ['w1', 'Blue: data (the packet)'], ['w2', 'Orange: trailer']], draw: g => {
        txt(g, 6, 22, 'ONE FRAME', 'floor-t');
        rect(g, 10, 32, 80, 30, 'fill:var(--w3)'); rect(g, 92, 32, 180, 30, 'fill:var(--w1)'); rect(g, 274, 32, 76, 30, 'fill:var(--w2)');
        [[50, 'Header'], [182, 'Data from network layer'], [312, 'Trailer']].forEach(([x, t]) => txt(g, x, 52, t, 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--panel);font-weight:700' }));
        txt(g, 50, 76, 'addresses, control', 'n-tiny', { 'text-anchor': 'middle' }); txt(g, 312, 76, 'error-check bits', 'n-tiny', { 'text-anchor': 'middle' });
        txt(g, 6, 108, 'FIXED SIZE: NO DELIMITER NEEDED', 'floor-t');
        for (let j = 0; j < 6; j++) rect(g, 10 + j * 57, 116, 55, 22, 'fill:var(--panel);stroke:var(--w1)');
        txt(g, 6, 166, 'VARIABLE SIZE: WHERE DOES EACH END?', 'floor-t');
        let x = 10; [40, 110, 70, 90].forEach((w, j) => { rect(g, x, 174, w - 2, 22, 'fill:var(--panel);stroke:var(--' + FC[j] + ')'); x += w; });
        txt(g, 180, 222, 'count · byte stuffing · bit stuffing', 'n-label', { 'text-anchor': 'middle' }); } },
    { count: 'Counts read: <b>5, 5, 8, 8</b>', key: [['w1', 'Filled box: a count byte'], ['', 'Each colour: one frame']], draw: g => {
        const fr = countRows(g, CC, 'BYTES ON THE WIRE (COUNT METHOD)');
        txt(g, 180, 150, 'Frame lengths: ' + fr.map(f => f[2]).join(', '), 'n-label', { 'text-anchor': 'middle' });
        txt(g, 180, 172, 'the count includes the count byte itself', 'n-tiny', { 'text-anchor': 'middle' }); } },
    { count: 'One bad count: <b class="bad-t">every later frame wrong</b>', key: [['bad', 'Red: the damaged count (5 became 7)'], ['', 'Colours: frames as the receiver now reads them']], draw: g => {
        const bad = CC.slice(); bad[5] = 7;
        const fr = countRows(g, bad, 'SAME BYTES, ONE COUNT DAMAGED');
        rect(g, 10 + 5 * 26 - 2, 34, 28, 26, 'fill:none;stroke:var(--bad);stroke-width:2.4');
        txt(g, 180, 150, 'Receiver reads lengths: ' + fr.map(f => f[2]).join(', '), 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--bad)' });
        txt(g, 180, 172, 'should be 5, 5, 8, 8: synchronisation is lost', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: 'FLAG inside the data: <b>ESC</b> it', key: [['w1', 'Blue: FLAG byte'], ['w2', 'Orange: ESC byte added by the sender']], draw: g => {
        txt(g, 6, 22, 'FRAME (BYTE-ORIENTED)', 'floor-t');
        tokRow(g, 10, 30, [{ t: 'FLAG', c: 'flag', w: 48 }, { t: 'Header', w: 70 }, { t: 'Data', w: 110 }, { t: 'Trailer', w: 70 }, { t: 'FLAG', c: 'flag', w: 48 }]);
        txt(g, 6, 88, 'DATA FROM ABOVE', 'floor-t');
        tokRow(g, 10, 96, [{ t: 'A' }, { t: 'FLAG', c: 'flag', w: 48 }, { t: 'B' }]);
        txt(g, 6, 150, 'AFTER BYTE STUFFING', 'floor-t');
        tokRow(g, 10, 158, [{ t: 'A' }, { t: 'ESC', c: 'esc', w: 44 }, { t: 'FLAG', c: 'flag', w: 48 }, { t: 'B' }]);
        txt(g, 180, 216, 'receiver: drop ESC, keep next byte as data', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: 'ESC bytes to add: <b>?</b>', key: [['w1', 'Blue: FLAG byte'], ['w2', 'Orange: ESC byte']], draw: g => {
        txt(g, 6, 40, 'DATA FROM ABOVE', 'floor-t');
        tokRow(g, 10, 48, [{ t: 'FLAG', c: 'flag', w: 48 }, { t: 'ESC', c: 'esc', w: 44 }, { t: 'FLAG', c: 'flag', w: 48 }]);
        txt(g, 6, 120, 'AFTER BYTE STUFFING', 'floor-t');
        txt(g, 60, 174, '?', 'qmark'); } },
    { count: '<b>3</b> ESC added: 3 data bytes → 6', key: [['w1', 'Blue: FLAG byte'], ['w2', 'Orange: ESC byte'], ['', 'Underline: added by the sender']], draw: g => {
        txt(g, 6, 22, 'DATA FROM ABOVE', 'floor-t');
        tokRow(g, 10, 30, [{ t: 'FLAG', c: 'flag', w: 48 }, { t: 'ESC', c: 'esc', w: 44 }, { t: 'FLAG', c: 'flag', w: 48 }]);
        txt(g, 6, 82, 'STUFFED DATA', 'floor-t');
        const row = [['ESC', 1], ['FLAG', 0], ['ESC', 1], ['ESC', 0], ['ESC', 1], ['FLAG', 0]];
        let x = 10; row.forEach(([t, add]) => { const w = t === 'FLAG' ? 48 : 44; tokRow(g, x, 90, [{ t, c: t === 'FLAG' ? 'flag' : 'esc', w }]); if (add) svg('line', { x1: x + 2, y1: 114, x2: x + w - 4, y2: 114, style: 'stroke:var(--story);stroke-width:2.5' }, g); x += w; });
        txt(g, 6, 146, 'FRAME ON THE WIRE', 'floor-t');
        tokRow(g, 10, 154, [{ t: 'FLAG', c: 'flag', w: 36 }].concat(row.map(([t]) => ({ t, c: t === 'FLAG' ? 'flag' : 'esc', w: 36 }))).concat([{ t: 'FLAG', c: 'flag', w: 36 }]));
        txt(g, 180, 210, '8 bytes (header and trailer not shown)', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: 'Stuffed 0s: <b>?</b>', key: [['w1', 'Blue: flag 01111110'], ['', 'White: data bits']], draw: g => {
        txt(g, 6, 22, 'THE FLAG', 'floor-t'); tokRow(g, 10, 30, bitToks(FLAGB).map(t => ({ t: t.t, c: 'flag' })), 22);
        txt(g, 6, 88, 'DATA FROM ABOVE', 'floor-t'); tokRow(g, 10, 96, bitToks('0111111111110'), 22);
        txt(g, 6, 150, 'AFTER BIT STUFFING', 'floor-t'); txt(g, 60, 206, '?', 'qmark'); } },
    { count: '0111111111110 → <b>011111011111010</b>', key: [['w2', 'Orange: stuffed 0 (after five 1s)'], ['w1', 'Blue: flags']], draw: g => {
        const st = bitStuff('0111111111110');
        txt(g, 6, 22, 'DATA FROM ABOVE', 'floor-t'); tokRow(g, 10, 30, bitToks('0111111111110'), 22);
        [[1, 5], [6, 5]].forEach(([s, n]) => svg('line', { x1: 10 + s * 22, y1: 54, x2: 10 + (s + n) * 22 - 4, y2: 54, style: 'stroke:var(--w1);stroke-width:2' }, g));
        txt(g, 6, 84, 'AFTER BIT STUFFING', 'floor-t'); tokRow(g, 10, 92, bitToks(st.out, st.added), 22);
        txt(g, 6, 146, 'FRAME ON THE WIRE', 'floor-t');
        tokRow(g, 8, 154, bitToks(FLAGB).map(t => ({ t: t.t, c: 'flag' })).concat(bitToks(st.out, st.added)).concat(bitToks(FLAGB).map(t => ({ t: t.t, c: 'flag' }))), 11);
        txt(g, 180, 206, '15 data bits on the wire, 2 of them stuffed', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: 'Receiver drops the 0 after five 1s: <b class="ok-t">13 bits back</b>', key: [['w2', 'Orange, struck: stuffed 0 removed'], ['ok', 'Green: data handed up']], draw: g => {
        const st = bitStuff('0111111111110'), un = bitUnstuff(st.out);
        txt(g, 6, 22, 'RECEIVED (BETWEEN THE FLAGS)', 'floor-t');
        tokRow(g, 10, 30, st.out.split('').map((b, i) => ({ t: b, c: un.removed.indexOf(i) >= 0 ? 'x' : 'data' })), 22);
        un.removed.forEach(i => svg('line', { x1: 10 + i * 22, y1: 40, x2: 10 + i * 22 + 20, y2: 40, style: 'stroke:var(--story);stroke-width:2' }, g));
        txt(g, 6, 92, 'DESTUFFED DATA', 'floor-t');
        tokRow(g, 10, 100, un.data.split('').map(b => ({ t: b, c: 'ok' })), 22);
        txt(g, 6, 156, 'RULE', 'floor-t');
        txt(g, 10, 178, 'five 1s, then 0 → drop the 0', 'n-small'); txt(g, 10, 198, 'five 1s, then 1 → a flag (or an error)', 'n-small'); } },
    { count: 'Buffer full: <b class="bad-t">2 frames lost</b>', key: [['w1', 'Blue: frames stored in the receiver buffer'], ['bad', 'Red: frames dropped, buffer full'], ['w3', 'Purple: feedback the sender needs (ACK, wait)']], draw: g => {
        svg('rect', { class: 'n-body', x: 6, y: 60, width: 60, height: 40, rx: 6 }, g); txt(g, 36, 84, 'Billing PC', 'n-tiny', { 'text-anchor': 'middle' });
        svg('rect', { class: 'n-body', x: 254, y: 40, width: 100, height: 120, rx: 6 }, g); txt(g, 304, 56, 'Printer buffer', 'n-tiny', { 'text-anchor': 'middle' });
        for (let j = 0; j < 4; j++) { rect(g, 266, 66 + j * 22, 76, 18, 'fill:var(--w1)'); txt(g, 304, 79 + j * 22, 'frame ' + (j + 1), 'n-tiny', { 'text-anchor': 'middle', style: 'fill:var(--panel)' }); }
        svg('line', { class: 'link wb', x1: 66, y1: 80, x2: 254, y2: 80 }, g);
        [5, 6].forEach((f, j) => { rect(g, 160 + j * 40, 70, 30, 18, 'fill:var(--bad-soft);stroke:var(--bad)'); txt(g, 175 + j * 40, 83, '✕ ' + f, 'n-tiny', { 'text-anchor': 'middle', style: 'fill:var(--bad)' }); });
        svg('line', { class: 'link w3', x1: 254, y1: 130, x2: 66, y2: 130, style: 'stroke-dasharray:6 4' }, g); txt(g, 160, 124, '← "wait" / ACK', 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--w3)' });
        txt(g, 6, 192, 'FLOW CONTROL: SLOW THE SENDER', 'floor-t'); txt(g, 6, 214, 'ERROR CONTROL: ACK, TIMER, SEQUENCE NUMBERS', 'floor-t'); } }
  ];
  function renderDLL(i) {
    clear(dG);
    DS[i].draw(dG);
    $('#dllv-count').innerHTML = DS[i].count;
    $('#dllv-key').innerHTML = keyHTML(DS[i].key);
  }
  renderDLL(0);
  Path.scrolly($('#dll-scrolly'), i => renderDLL(i));

  /* ======================================================
     4. Stuffing machine
     ====================================================== */
  let stMode = 'byte';
  const tokHTML = (t, c) => '<span class="tok' + (c ? ' ' + c : '') + '">' + t.replace(/[<>&"]/g, '') + '</span>';
  const bitHTML = (b, c) => '<span class="bit sm' + (c ? ' ' + c : '') + '">' + b + '</span>';
  function renderStuff() {
    $('#st-bytef').hidden = stMode !== 'byte';
    $('#st-bitf').hidden = stMode !== 'bit';
    const IN = $('#st-in'), OUT = $('#st-out'), BACK = $('#st-back'), V = $('#st-verdict');
    if (stMode === 'byte') {
      IN.className = OUT.className = BACK.className = 'toks';
      const data = $('#st-bytes').value.trim().split(/\s+/).filter(Boolean).slice(0, 24).map(t => t.slice(0, 6));
      const cls = t => isF(t) ? 'f' : isE(t) ? 'e' : '';
      const st = byteStuff(data), un = byteUnstuff(st.out);
      IN.innerHTML = data.map(t => tokHTML(isF(t) ? 'FLAG' : isE(t) ? 'ESC' : t, cls(t))).join('') || '<span class="dim">(no data)</span>';
      OUT.innerHTML = tokHTML('FLAG', 'f') + st.out.map((t, i) => tokHTML(t, st.added.indexOf(i) >= 0 ? 'e' : isF(t) ? 'f' : '')).join('') + tokHTML('FLAG', 'f');
      BACK.innerHTML = un.data.map(t => tokHTML(t, '')).join('');
      const same = un.ok && un.data.join(' ').toUpperCase() === data.map(t => isF(t) ? 'FLAG' : isE(t) ? 'ESC' : t).join(' ').toUpperCase();
      V.className = 'verdict ' + (same ? 'ok' : 'bad');
      V.textContent = (same ? 'Receiver got back the same ' + data.length + ' bytes. ' : 'Mismatch. ') + 'The sender added ' + st.added.length + ' ESC byte' + (st.added.length === 1 ? '' : 's') + ': ' + data.length + ' data bytes became a ' + (st.out.length + 2) + '-byte frame (with the two flags).';
      V.dataset.added = st.added.length;
    } else {
      IN.className = OUT.className = BACK.className = 'bits';
      const raw = $('#st-bits').value.replace(/\s+/g, '');
      if (/[^01]/.test(raw)) { IN.innerHTML = OUT.innerHTML = BACK.innerHTML = ''; V.className = 'verdict bad'; V.textContent = 'Type only 0s and 1s.'; V.dataset.added = ''; return; }
      const data = raw.slice(0, 48), st = bitStuff(data), un = bitUnstuff(st.out);
      IN.innerHTML = data.split('').map(b => bitHTML(b)).join('') || '<span class="dim">(no data)</span>';
      OUT.innerHTML = FLAGB.split('').map(b => bitHTML(b, 'f')).join('') + st.out.split('').map((b, i) => bitHTML(b, st.added.indexOf(i) >= 0 ? 'r' : '')).join('') + FLAGB.split('').map(b => bitHTML(b, 'f')).join('');
      BACK.innerHTML = un.data.split('').map(b => bitHTML(b)).join('');
      const same = !un.err && un.data === data;
      V.className = 'verdict ' + (same ? 'ok' : 'bad');
      V.textContent = (same ? 'Receiver got back the same ' + data.length + ' bits. ' : 'Mismatch. ') + 'The sender stuffed ' + st.added.length + ' zero' + (st.added.length === 1 ? '' : 's') + ': ' + data.length + ' data bits became ' + st.out.length + ', plus 16 flag bits.' + (data.indexOf('111111') >= 0 ? ' Your data had six 1s in a row; after stuffing it cannot look like a flag.' : '');
      V.dataset.added = st.added.length;
    }
  }
  seg($('#st-mode'), v => { stMode = v; renderStuff(); });
  ['#st-bytes', '#st-bits'].forEach(s => $(s).addEventListener('input', renderStuff));
  $('#st-mode button[data-v="byte"]').click();
})();
