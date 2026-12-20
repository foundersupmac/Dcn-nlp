/* DCN Lecture 1: why connect, links, topologies, scale.
   Uses Cls (core.js) and Path (path.js). Every scroll step redraws its whole state. */
(function () {
  const { svg, $, $$, Stepper, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const lineEl = (parent, k, a, b, cls) => svg('line', { class: 'link ' + (cls || ''), x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'data-k': k }, parent);
  const box = (parent, k, x, y, w, h, label, o) => {
    const g = svg('g', { 'data-k': k, class: 'mv' }, parent);
    g.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    svg('rect', { class: 'n-body', x: -w / 2, y: -h / 2, width: w, height: h, rx: 8 }, g);
    const t = svg('text', { class: 'n-label', x: 0, y: 4, 'text-anchor': 'middle', style: 'font-size:' + ((o && o.fs) || 10) + 'px' }, g);
    t.textContent = label;
    if (o && o.tk) t.setAttribute('data-k', o.tk);
    return g;
  };
  /* generic state renderer: elements with data-opt are shown only when listed in show */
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

  /* =====================================================
     Scene A: from pen drive to network
     ===================================================== */
  (function () {
    const S = $('#why-svg');
    if (!S) return;
    const P = { C: [70, 60], St: [290, 60], Pr: [290, 190], Sw: [180, 132] };
    svg('rect', { class: 'floor', x: 8, y: 8, width: 344, height: 224, rx: 16 }, S);
    svg('text', { class: 'floor-t', x: 20, y: 26 }, S).textContent = "MEERA'S SHOP · SURAT";
    opt(lineEl(S, 'usb', P.St, P.Pr, 'wb'));
    opt(lineEl(S, 'c1', P.C, P.Sw, 'w1'));
    opt(lineEl(S, 'c2', P.St, P.Sw, 'w2'));
    opt(lineEl(S, 'c3', P.Pr, P.Sw, 'w3'));
    opt(svg('path', { class: 'walk', d: 'M70 82 Q180 150 290 82', 'data-k': 'walk' }, S));
    box(S, 'dC', P.C[0], P.C[1], 70, 30, 'Counter', { tk: 'tC' });
    box(S, 'dS', P.St[0], P.St[1], 70, 30, 'Stock', { tk: 'tS' });
    box(S, 'dP', P.Pr[0], P.Pr[1], 64, 30, 'Printer');
    opt(box(S, 'sw', P.Sw[0], P.Sw[1], 56, 26, 'Switch'));
    const q = opt(svg('text', { class: 'qmark', x: 180, y: 150, 'text-anchor': 'middle', 'data-k': 'q' }, S));
    q.textContent = '?';
    const pen = opt(svg('g', { class: 'mv', 'data-k': 'pen' }, S));
    svg('rect', { class: 'pkt', x: -14, y: -8, width: 28, height: 16, rx: 4 }, pen);
    svg('text', { class: 'tag-pk', x: 0, y: 3, 'text-anchor': 'middle' }, pen).textContent = 'USB';
    const mk = (k, tk) => {
      const g = opt(svg('g', { class: 'mv', 'data-k': k }, S));
      svg('rect', { class: 'pkt', x: -30, y: -9, width: 60, height: 18, rx: 5 }, g);
      svg('text', { class: 'tag-pk', x: 0, y: 3, 'text-anchor': 'middle', 'data-k': tk }, g).textContent = 'bill';
      return g;
    };
    mk('pkt', 'pt'); mk('pkt2', 'pt2');
    const net = ['c1', 'c2', 'c3', 'sw'];
    const T = x => Object.assign({ tC: 'Counter', tS: 'Stock' }, x || {});
    const K = {
      usb: [['wbase', 'Grey: USB cable, printer to Stock only']],
      walk: [['wbase', 'Grey: USB cable'], ['story', 'Orange dots: a person walking with the pen drive', 1]],
      net: [['w1', 'Counter to switch'], ['w2', 'Stock to switch'], ['w3', 'Printer to switch']],
      bill: [['w1', 'Counter cable: carries the bill'], ['w3', 'Printer cable: carries the bill'], ['w2', 'Stock cable: idle']],
      req: [['w1', 'Client cable: request goes out'], ['w2', 'Server cable: request comes in'], ['w3', 'Printer cable: idle']],
      rep: [['w2', 'Server cable: reply goes out'], ['w1', 'Client cable: reply comes in']],
      p2p: [['w1', "Peer 1's cable: sends and receives"], ['w2', "Peer 2's cable: sends and receives"]],
      all: [['ok', 'Green: a working network that every node shares']]
    };
    const S0 = [
      { show: ['usb'], text: T(), key: K.usb, count: 'Network: <b>none</b>' },
      { show: ['usb', 'walk', 'pen'], at: { pen: [180, 116] }, on: ['dC', 'dS'], text: T(), key: K.walk, count: 'One bill = one walk · Saturday: <b>200</b> walks' },
      { show: ['usb', 'q'], text: T(), key: K.usb, count: 'Walks per bill with a switch: <b>?</b>' },
      { show: net, on: ['sw'], text: T(), key: K.net, count: 'Nodes: <b>4</b> · links: <b>3</b>' },
      { show: net.concat(['pkt']), hot: ['c1', 'c3'], on: ['dC', 'dP'], at: { pkt: [222, 168] }, text: T({ pt: 'bill' }), key: K.bill, count: 'Walks: <b style="color:var(--ok)">0</b> · printer shared' },
      { show: net.concat(['pkt']), hot: ['c1', 'c2'], on: ['dC', 'dS'], at: { pkt: [240, 96] }, text: T({ tC: 'Client', tS: 'Server', pt: 'item 42?' }), key: K.req, count: 'Messages: <b>1</b> (request)' },
      { show: net.concat(['pkt']), hot: ['c2', 'c1'], on: ['dS', 'dC'], at: { pkt: [110, 96] }, text: T({ tC: 'Client', tS: 'Server', pt: '7 in stock' }), key: K.rep, count: 'Messages: <b>2</b> (request + reply)' },
      { show: net.concat(['q']), text: T({ tC: 'Phone 1', tS: 'Phone 2' }), key: K.net, count: 'Which one is the server? <b>?</b>' },
      { show: net.concat(['pkt', 'pkt2']), hot: ['c1', 'c2'], on: ['dC', 'dS'], at: { pkt: [240, 96], pkt2: [110, 96] }, text: T({ tC: 'Peer 1', tS: 'Peer 2', pt: 'photo', pt2: 'song' }), key: K.p2p, count: 'Servers: <b>0</b> · peers: <b>2</b>' },
      { show: net, good: ['c1', 'c2', 'c3'], ok: ['sw'], text: T(), key: K.all, count: 'Business · Home · Mobile · <b>Social</b>' }
    ];
    const keyEl = $('#why-key'), cnt = $('#why-count');
    const render = i => { const st = S0[i] || S0[0]; applyState(S, st); keyEl.innerHTML = keyHTML(st.key); cnt.innerHTML = st.count; };
    render(0);
    Path.scrolly($('#why-scrolly'), i => render(i));
  })();

  /* =====================================================
     Lab: point-to-point and broadcast links
     ===================================================== */
  (function () {
    const host = $('#lab-bc');
    if (!host) return;
    const S = $('#bc-svg');
    const ST = { A: [40, 45], B: [110, 155], C: [180, 45], D: [250, 155], E: [320, 45] };
    const BUSY = 100;
    opt(lineEl(S, 'bus', [16, BUSY], [344, BUSY], 'wb'));
    Object.keys(ST).forEach(s => opt(lineEl(S, 'dr' + s, [ST[s][0], BUSY], [ST[s][0], ST[s][1] + (ST[s][1] < BUSY ? 14 : -14)], 'w1')));
    opt(lineEl(S, 'pp', [70, 100], [290, 100], 'w1'));
    Object.keys(ST).forEach(s => opt(box(S, 's' + s, ST[s][0], ST[s][1], 44, 28, s, { fs: 12 })));
    opt(box(S, 'pA', 40, 100, 44, 28, 'A', { fs: 12 }));
    opt(box(S, 'pB', 320, 100, 44, 28, 'B', { fs: 12 }));
    const fr = opt(svg('g', { class: 'mv', 'data-k': 'fr' }, S));
    svg('rect', { class: 'pkt', x: -24, y: -10, width: 48, height: 20, rx: 5 }, fr);
    svg('text', { class: 'tag-pk', x: 0, y: 3, 'text-anchor': 'middle', 'data-k': 'frt' }, fr).textContent = 'to C';
    const stations = ['sA', 'sB', 'sC', 'sD', 'sE'];
    const shared = ['bus', 'drA', 'drB', 'drC', 'drD', 'drE'].concat(stations);
    const others = ['sB', 'sC', 'sD', 'sE'];
    const modes = {
      uni: { label: 'to: C', keep: ['sC'], words: 'only <b>C</b> keeps it', name: 'unicast' },
      multi: { label: 'to: B,D', keep: ['sB', 'sD'], words: '<b>B</b> and <b>D</b>, the group, keep it', name: 'multicast' },
      all: { label: 'to: ALL', keep: others, words: '<b>everyone</b> keeps it', name: 'broadcast' }
    };
    const kShared = [['wbase', 'Grey: the one shared cable'], ['w1', 'Blue: drop line to each station'], ['ok', 'Green: station that keeps the frame']];
    const kP2P = [['w1', 'Blue: a dedicated link for A and B only'], ['ok', 'Green: the receiver']];
    let curKey = kShared;
    const buildShared = m => {
      const M = modes[m], drop = others.filter(x => !M.keep.includes(x));
      const show = shared.concat(['fr']);
      return [
        { show, at: { fr: [40, 100] }, on: ['sA'], text: { frt: M.label }, caption: 'A has one frame to send (' + M.name + '). Its header carries a <b>destination address</b>.' },
        { show, at: { fr: [180, 100] }, hot: ['bus'], on: ['sA'], text: { frt: M.label }, caption: 'A puts the frame on the shared cable <b>once</b>. The signal spreads both ways along the cable.' },
        { show, at: { fr: [320, 100] }, hot: ['bus', 'drB', 'drC', 'drD', 'drE'], on: others, text: { frt: M.label }, caption: 'Every station on the cable <b>receives</b> it: B, C, D and E. That is what a broadcast link means.' },
        { show, at: { fr: [320, 100] }, ok: M.keep, dim: drop, text: { frt: M.label }, caption: 'Each station reads the address: ' + M.words + '. ' + (drop.length ? 'The others <b>discard</b> it.' : 'Nobody discards it.') },
        { show: shared, ok: M.keep, dim: drop, text: { frt: M.label }, caption: 'Received by 4, kept by <b>' + M.keep.length + '</b>. Same cable, same single frame: only the <b>address</b> changed.' }
      ];
    };
    const p2pShow = ['pp', 'pA', 'pB', 'fr'];
    const p2p = [
      { show: p2pShow, at: { fr: [40, 70] }, on: ['pA'], text: { frt: 'to: B' }, caption: 'A <b>point-to-point</b> link joins exactly two devices, A and B. Nobody else is on it.' },
      { show: p2pShow, at: { fr: [180, 100] }, hot: ['pp'], on: ['pA'], text: { frt: 'to: B' }, caption: 'The whole capacity of the link belongs to A and B. No one else can hear the frame.' },
      { show: p2pShow, at: { fr: [320, 70] }, ok: ['pB'], text: { frt: 'to: B' }, caption: 'B receives it. With one sender and one receiver this is <b>unicasting</b>.' },
      { show: ['pp', 'pA', 'pB'], ok: ['pB'], caption: 'In a big network of point-to-point links a frame may pass <b>several machines</b> on the way, so routing matters. WANs between cities work like this.' }
    ];
    const draw = (i, s) => { applyState(S, s); $('#bc-key').innerHTML = keyHTML(curKey); };
    const st = new Stepper(host, { steps: buildShared('uni'), render: draw });
    seg($('#bc-mode'), v => {
      if (v === 'p2p') { curKey = kP2P; st.setSteps(p2p); }
      else { curKey = kShared; st.setSteps(buildShared(v)); }
    });
  })();

  /* =====================================================
     Scene B: topology (adapted from the approved sample)
     ===================================================== */
  (function () {
    const SV = $('#shop');
    if (!SV) return;
    const NAMES = ['Counter 1', 'Counter 2', 'Counter 3', 'Tablet', 'Printer'];
    const N = 5, CX = 180, CY = 136, R = 88;
    const PENT = NAMES.map((_, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / N;
      return [Math.round(CX + R * Math.cos(a)), Math.round(CY + R * Math.sin(a))];
    });
    const BUS = NAMES.map((_, i) => [44 + i * 68, 84]);
    const BUS_Y = 196;
    svg('rect', { class: 'floor', x: 8, y: 8, width: 344, height: 244, rx: 16 }, SV);
    svg('text', { class: 'floor-t', x: 20, y: 26 }, SV).textContent = "MEERA'S SHOP · SURAT";
    const line = (k, a, b, w) => {
      const l = svg('line', { class: 'link ' + w, x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'data-k': k }, SV);
      l.style.setProperty('--len', Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      return l;
    };
    const meshKeys = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { meshKeys.push('m' + i + j); line('m' + i + j, PENT[i], PENT[j], 'w' + (i + 1)); }
    const starKeys = PENT.map((p, i) => { line('s' + i, [CX, CY], p, 'w1'); return 's' + i; });
    const ringKeys = PENT.map((p, i) => { line('r' + i, p, PENT[(i + 1) % N], 'w1'); return 'r' + i; });
    const busKeys = ['bb'];
    line('bb', [18, BUS_Y], [342, BUS_Y], 'wb');
    BUS.forEach((p, i) => { line('b' + i, [p[0], p[1] + 15], [p[0], BUS_Y], 'w1'); busKeys.push('b' + i); });
    const hub = svg('g', { 'data-k': 'hub' }, SV);
    svg('rect', { class: 'n-body', x: CX - 26, y: CY - 14, width: 52, height: 28, rx: 8 }, hub);
    svg('text', { class: 'n-label', x: CX, y: CY + 4, 'text-anchor': 'middle' }, hub).textContent = 'Switch';
    const hx = svg('g', { 'data-k': 'hubx' }, SV);
    svg('line', { class: 'hubx', x1: CX - 14, y1: CY - 14, x2: CX + 14, y2: CY + 14 }, hx);
    svg('line', { class: 'hubx', x1: CX + 14, y1: CY - 14, x2: CX - 14, y2: CY + 14 }, hx);
    const q = svg('text', { class: 'qmark', x: CX, y: CY + 18, 'text-anchor': 'middle', 'data-k': 'q' }, SV);
    q.textContent = '?';
    const devs = NAMES.map((nm, i) => {
      const g = svg('g', { class: 'dev', 'data-k': 'd' + i }, SV);
      svg('rect', { class: 'n-body', x: -32, y: -15, width: 64, height: 30, rx: 9 }, g);
      svg('text', { class: 'n-label', x: 0, y: 4, 'text-anchor': 'middle', style: 'font-size:10px' }, g).textContent = nm;
      return g;
    });
    const pb = svg('g', { 'data-k': 'pb' }, SV);
    svg('circle', { class: 'portb', cx: PENT[0][0] + 38, cy: PENT[0][1] - 14, r: 13 }, pb);
    svg('text', { class: 'portt', x: PENT[0][0] + 38, y: PENT[0][1] - 10, 'text-anchor': 'middle' }, pb).textContent = '4';
    const all = $$('[data-k]', SV);
    const K = {
      mesh: [['w1', "Counter 1's cables: 4"], ['w2', 'Counter 2, new cables: 3'], ['w3', 'Counter 3, new cables: 2'], ['w4', 'Tablet to Printer: 1'], ['', '4 + 3 + 2 + 1 = 10 cables']],
      c1: [['w1', "Counter 1's 4 cables, so 4 ports on Counter 1"]],
      star: [['w1', 'Device to switch cable (one per device)']],
      fail: [['bad', 'Red: switch broken, so no cable carries data', 1]],
      bus: [['wbase', 'Backbone: one long shared cable'], ['w1', 'Drop line: device to backbone']],
      ring: [['w1', 'Neighbour to neighbour cable']],
      pick: [['w1', 'Device to switch cable'], ['ok', 'Green: working network']]
    };
    const S = [
      { show: [], key: [['', 'Five devices, no cables yet']], count: 'Cables: <b>0</b>' },
      { show: ['q'], key: [['', 'Guess: one cable for every pair of devices']], count: 'Cables: <b>?</b>  guess first' },
      { show: meshKeys, draw: true, key: K.mesh, count: 'Mesh · cables: <b>10</b>' },
      { show: meshKeys.concat(['pb']), hot: ['m01', 'm02', 'm03', 'm04'], on: ['d0'], dim: meshKeys.filter(k => k[1] !== '0'), key: K.c1, count: 'Ports: <b>4</b> on Counter 1 · <b>20</b> in all' },
      { show: starKeys.concat(['hub']), draw: true, key: K.star, count: 'Star · cables: <b>5</b>' },
      { show: starKeys.concat(['hub']), on: ['hub'], key: K.star, count: 'Switch fails: devices talking <b>?</b>' },
      { show: starKeys.concat(['hub', 'hubx']), dead: starKeys, off: ['hub'], dim: ['d0', 'd1', 'd2', 'd3', 'd4'], key: K.fail, count: 'Devices talking: <b style="color:var(--bad)">0</b> of 5' },
      { show: busKeys, draw: true, bus: true, key: K.bus, count: 'Bus · <b>1</b> backbone + <b>5</b> drops' },
      { show: ringKeys, draw: true, key: K.ring, count: 'Ring · cables: <b>5</b> · ports <b>2</b> each' },
      { show: starKeys.concat(['hub']), good: starKeys, good2: ['hub'], key: K.pick, count: 'Meera picks: <b style="color:var(--ok)">Star</b>' }
    ];
    const keyEl = $('#shop-key');
    function render(i) {
      const st = S[i] || S[0];
      const pos = st.bus ? BUS : PENT;
      devs.forEach((g, j) => { g.style.transform = 'translate(' + pos[j][0] + 'px,' + pos[j][1] + 'px)'; });
      all.forEach(e => {
        const k = e.getAttribute('data-k');
        if (/^d\d$/.test(k)) {
          e.classList.toggle('n-on', (st.on || []).includes(k));
          e.classList.toggle('n-dim', (st.dim || []).includes(k));
          return;
        }
        const vis = (st.show || []).includes(k);
        e.style.display = vis ? '' : 'none';
        e.classList.toggle('hot', (st.hot || []).includes(k));
        e.classList.toggle('dead', (st.dead || []).includes(k));
        e.classList.toggle('n-dim', (st.dim || []).includes(k));
        e.classList.toggle('n-on', (st.on || []).includes(k));
        e.classList.toggle('n-off', (st.off || []).includes(k));
        e.classList.toggle('good', (st.good || []).includes(k));
        e.classList.toggle('n-good', (st.good2 || []).includes(k));
        e.classList.remove('draw');
        if (vis && st.draw && e.tagName === 'line') e.classList.add('draw');
      });
      $('#shop-count').innerHTML = st.count;
      keyEl.innerHTML = keyHTML(st.key);
    }
    render(0);
    Path.scrolly($('#topo-scrolly'), i => render(i));
  })();

  /* =====================================================
     Scene C: LAN, MAN, WAN, internetwork
     ===================================================== */
  (function () {
    const S = $('#scale-svg');
    if (!S) return;
    const P = {
      S1: [40, 196], c1: [16, 228], c2: [40, 236], c3: [64, 228],
      CT: [112, 236], A2: [166, 208],
      R1: [118, 168], R2: [150, 122], R3: [168, 62], R4: [238, 138], R5: [270, 78], R6: [218, 24], H2: [318, 24]
    };
    svg('rect', { class: 'zone', x: 4, y: 150, width: 192, height: 104, rx: 12 }, S);
    svg('text', { class: 'zone-t', x: 10, y: 162 }, S).textContent = 'SURAT';
    ['c1', 'c2', 'c3'].forEach(c => opt(lineEl(S, 'l' + c, P.S1, P[c], 'w1')));
    opt(lineEl(S, 'm1', P.S1, P.CT, 'w2'));
    opt(lineEl(S, 'm2', P.A2, P.CT, 'w2'));
    const W = [['l0', 'S1', 'R1'], ['l12', 'R1', 'R2'], ['l23', 'R2', 'R3'], ['l36', 'R3', 'R6'], ['l14', 'R1', 'R4'], ['l24', 'R2', 'R4'], ['l45', 'R4', 'R5'], ['l35', 'R3', 'R5'], ['l56', 'R5', 'R6'], ['l6h', 'R6', 'H2']];
    W.forEach(([k, a, b]) => opt(lineEl(S, k, P[a], P[b], 'w3')));
    const mx = (P.R2[0] + P.R3[0]) / 2, my = (P.R2[1] + P.R3[1]) / 2;
    const x = opt(svg('g', { 'data-k': 'x' }, S));
    svg('line', { class: 'hubx', x1: mx - 8, y1: my - 8, x2: mx + 8, y2: my + 8 }, x);
    svg('line', { class: 'hubx', x1: mx + 8, y1: my - 8, x2: mx - 8, y2: my + 8 }, x);
    const dot = (k, p) => { const g = opt(svg('g', { 'data-k': k }, S)); svg('circle', { class: 'n-body', cx: p[0], cy: p[1], r: 7 }, g); return g; };
    ['c1', 'c2', 'c3'].forEach(c => dot(c, P[c]));
    opt(box(S, 'S1', P.S1[0], P.S1[1], 46, 20, 'Shop 1', { fs: 8.5 }));
    opt(box(S, 'CT', P.CT[0], P.CT[1], 58, 20, 'City cable', { fs: 8.5 }));
    opt(box(S, 'A2', P.A2[0], P.A2[1], 50, 20, 'Adajan', { fs: 8.5 }));
    [['R1', 'Surat'], ['R2', 'Vadodara'], ['R3', 'Jaipur'], ['R4', 'Indore'], ['R5', 'Gwalior'], ['R6', 'Delhi']].forEach(([r, city]) => {
      const g = opt(box(S, r, P[r][0], P[r][1], 30, 18, r, { fs: 8.5 }));
      svg('text', { class: 'map-t', x: 0, y: -13, 'text-anchor': 'middle' }, g).textContent = city;
    });
    opt(box(S, 'H2', P.H2[0], P.H2[1], 64, 20, 'Warehouse', { fs: 8.5 }));
    const q = opt(svg('text', { class: 'qmark', x: 240, y: 120, 'text-anchor': 'middle', 'data-k': 'q' }, S));
    q.textContent = '?';
    const pk = opt(svg('g', { class: 'mv', 'data-k': 'pk' }, S));
    svg('rect', { class: 'pkt', x: -9, y: -7, width: 18, height: 14, rx: 3 }, pk);
    const tags = opt(svg('g', { 'data-k': 'tags' }, S));
    [['LAN', 40, 176], ['MAN', 178, 240], ['WAN', 300, 130]].forEach(([t, xx, yy]) => {
      svg('text', { class: 'zone-t', x: xx, y: yy, 'text-anchor': 'middle', style: 'font-size:11px;font-weight:700;fill:var(--signal)' }, tags).textContent = t;
    });
    const lan = ['S1', 'c1', 'c2', 'c3', 'lc1', 'lc2', 'lc3'];
    const man = lan.concat(['CT', 'A2', 'm1', 'm2']);
    const routers = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'];
    const wan = man.concat(routers, W.map(w => w[0]), ['H2']);
    const K = {
      lan: [['w1', 'Blue: LAN cable inside the shop']],
      man: [['w1', 'Blue: LAN cable'], ['w2', 'Orange: city cable network (MAN)']],
      wan: [['w1', 'LAN'], ['w2', 'MAN'], ['w3', "Purple: the carrier's lines (WAN subnet)"]],
      move: [['w3', 'Purple: WAN lines'], ['w3', 'Moving dashes: the line carrying the packet now', 1]],
      cut: [['bad', 'Red dashes: the cut line', 1], ['w3', 'Purple: lines still working']],
      re: [['bad', 'Red dashes: the cut line', 1], ['ok', 'Green: the new working path']],
      inet: [['w1', 'LAN'], ['w2', 'MAN'], ['w3', 'WAN'], ['', 'All three joined by routers = an internetwork']]
    };
    const ST = [
      { show: lan, on: ['S1'], key: K.lan, count: 'LAN · <b>one building</b>' },
      { show: man, on: ['CT'], key: K.man, count: 'MAN · about <b>10 km</b>' },
      { show: man.concat(['H2', 'q']), key: K.man, count: 'Who owns the lines to Delhi? <b>?</b>' },
      { show: wan, on: routers, key: K.wan, count: 'WAN · <b>1,000 km</b> · 6 routers' },
      { show: wan.concat(['pk']), at: { pk: P.R1 }, hot: ['l0'], on: ['R1'], key: K.move, count: 'Stored at: <b>R1</b>' },
      { show: wan.concat(['pk']), at: { pk: P.R3 }, hot: ['l12', 'l23'], on: ['R2', 'R3'], key: K.move, count: 'Stored at: R1, R2, <b>R3</b>' },
      { show: wan.concat(['pk']), at: { pk: P.H2 }, hot: ['l36', 'l6h'], on: ['R6'], ok: ['H2'], key: K.move, count: 'Stored and forwarded by <b>4</b> routers' },
      { show: wan.concat(['x']), dead: ['l23'], key: K.cut, count: 'Vadodara to Jaipur cut: delivered? <b>?</b>' },
      { show: wan.concat(['x', 'pk']), at: { pk: P.H2 }, dead: ['l23'], good: ['l0', 'l14', 'l45', 'l56', 'l6h'], ok: ['R1', 'R4', 'R5', 'R6', 'H2'], key: K.re, count: 'New path: R1, R4, R5, R6 · <b style="color:var(--ok)">delivered</b>' },
      { show: wan.concat(['tags']), on: ['R1'], key: K.inet, count: 'Internetwork = <b>LAN + MAN + WAN</b>' }
    ];
    const keyEl = $('#scale-key'), cnt = $('#scale-count');
    const render = i => { const st = ST[i] || ST[0]; applyState(S, st); keyEl.innerHTML = keyHTML(st.key); cnt.innerHTML = st.count; };
    render(0);
    Path.scrolly($('#scale-scrolly'), i => render(i));
  })();

  /* cables and ports for n devices; bus counts the backbone as one piece plus n drop lines */
  function topoModel(t, n) {
    return {
      mesh: { links: n * (n - 1) / 2, ports: n - 1, total: n * (n - 1) },
      star: { links: n, ports: 1, total: 2 * n },
      ring: { links: n, ports: 2, total: 2 * n },
      bus: { links: n + 1, ports: 1, total: n }
    }[t];
  }

  /* =====================================================
     Lab: build and break a topology
     ===================================================== */
  const Topo = (function () {
    const S = $('#topo-svg');
    if (!S) return null;
    let topo = 'mesh', n = 5, hubDown = false;
    const cut = new Set();
    const pos = [];
    function layout() {
      pos.length = 0;
      if (topo === 'bus') {
        for (let i = 0; i < n; i++) pos.push([30 + (300 / (n - 1)) * i, i % 2 ? 230 : 70]);
      } else {
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
          pos.push([180 + 118 * Math.cos(a), 150 + 118 * Math.sin(a)]);
        }
      }
    }
    function links() {
      const L = [];
      if (topo === 'mesh') for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) L.push({ id: i + '-' + j, a: pos[i], b: pos[j], ends: [i, j] });
      if (topo === 'ring') for (let i = 0; i < n; i++) { const j = (i + 1) % n; L.push({ id: 'r' + i, a: pos[i], b: pos[j], ends: [i, j] }); }
      if (topo === 'star') for (let i = 0; i < n; i++) L.push({ id: 'h-' + i, a: [180, 150], b: pos[i], ends: [i] });
      if (topo === 'bus') {
        for (let i = 0; i < n - 1; i++) L.push({ id: 'bb' + i, a: [pos[i][0], 150], b: [pos[i + 1][0], 150], back: true });
        for (let i = 0; i < n; i++) L.push({ id: 'd' + i, a: [pos[i][0], 150], b: [pos[i][0], pos[i][1] + (pos[i][1] < 150 ? 16 : -16)], ends: [i] });
      }
      return L;
    }
    function components(L) {
      const adj = Array.from({ length: n }, () => []);
      L.forEach(l => { if (!cut.has(l.id)) { adj[l.ends[0]].push(l.ends[1]); adj[l.ends[1]].push(l.ends[0]); } });
      const left = new Set([...Array(n).keys()]), comps = [];
      while (left.size) {
        const s0 = left.values().next().value, c = new Set([s0]), qq = [s0];
        while (qq.length) { const v = qq.shift(); adj[v].forEach(w => { if (!c.has(w)) { c.add(w); qq.push(w); } }); }
        c.forEach(v => left.delete(v)); comps.push([...c]);
      }
      return comps;
    }
    function status(L) {
      const isolated = [];
      let msg, bad = false;
      if (topo === 'mesh') {
        const comps = components(L);
        if (comps.length === 1) msg = cut.size ? cut.size + ' cable(s) cut, and every device can still reach every other: traffic takes another path. This is why a mesh is called robust.' : 'All devices can reach each other. Tap cables to cut them.';
        else {
          bad = true;
          const big = comps.reduce((m, c) => c.length > m.length ? c : m, comps[0]);
          comps.forEach(c => { if (c !== big) c.forEach(v => isolated.push(v)); });
          msg = 'The network has split into ' + comps.length + ' groups: ' + comps.map(c => '{' + c.map(v => v + 1).sort((a, b) => a - b).join(', ') + '}').join(' ') + '. Devices outside the biggest group are shown in red.';
        }
      } else if (topo === 'star') {
        if (hubDown) { bad = true; for (let i = 0; i < n; i++) isolated.push(i); msg = 'The switch has failed: every device is cut off. This is the single point of failure of a star.'; }
        else {
          L.forEach(l => { if (cut.has(l.id)) isolated.push(l.ends[0]); });
          bad = isolated.length > 0;
          msg = isolated.length ? 'Only device ' + isolated.map(v => v + 1).join(', ') + ' lost the network. Everyone else is fine.' : 'All devices reach each other through the switch. Tap a cable, or tap the switch itself.';
        }
      } else if (topo === 'bus') {
        if (L.some(l => l.back && cut.has(l.id))) { bad = true; for (let i = 0; i < n; i++) isolated.push(i); msg = 'The backbone is broken. Forouzan: a fault or break in the bus cable stops all transmission, even between devices on the same side, because the signal reflects back from the break.'; }
        else {
          L.forEach(l => { if (!l.back && cut.has(l.id)) isolated.push(l.ends[0]); });
          bad = isolated.length > 0;
          msg = isolated.length ? 'Drop line cut: device ' + isolated.map(v => v + 1).join(', ') + ' is off the network; the rest still work.' : 'One backbone (thick grey), ' + n + ' drop lines. Tap the backbone or a drop line.';
        }
      } else {
        if (cut.size) { bad = true; for (let i = 0; i < n; i++) isolated.push(i); msg = 'In a simple one-direction ring the signal can no longer go all the way round, so one break can disable the whole ring. A dual ring adds a second ring in the other direction to survive this.'; }
        else msg = 'The signal passes from device to device in one direction. Tap any cable.';
      }
      return { msg, bad, isolated };
    }
    function counts() {
      const m = topoModel(topo, n);
      return [topo === 'bus' ? '1 + ' + n : m.links, m.ports];
    }
    function draw() {
      layout();
      const L = links();
      const st = status(L);
      S.innerHTML = '';
      L.forEach(l => {
        const cls = cut.has(l.id) ? 'cut' : (l.back ? 'wb' : 'w1');
        svg('line', { x1: l.a[0], y1: l.a[1], x2: l.b[0], y2: l.b[1], class: 'link ' + cls, 'data-id': l.id }, S);
        const h = svg('line', { x1: l.a[0], y1: l.a[1], x2: l.b[0], y2: l.b[1], class: 'hit', tabindex: 0, role: 'button', 'aria-label': 'Cut or repair cable', 'data-hit': l.id }, S);
        const tog = () => { if (cut.has(l.id)) cut.delete(l.id); else cut.add(l.id); draw(); };
        h.addEventListener('click', tog);
        h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
      });
      if (topo === 'star') {
        const g = svg('g', { class: hubDown ? 'n-off' : 'n-on', style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': 'Fail or repair the switch', id: 'topo-hub' }, S);
        svg('rect', { class: 'n-body', x: 150, y: 136, width: 60, height: 28, rx: 6 }, g);
        svg('text', { class: 'n-label', x: 180, y: 154, 'text-anchor': 'middle' }, g).textContent = hubDown ? 'FAILED' : 'Switch';
        const tog = () => { hubDown = !hubDown; draw(); };
        g.addEventListener('click', tog);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
      }
      pos.forEach((p, i) => {
        const g = svg('g', { class: st.isolated.includes(i) ? 'n-off' : '' }, S);
        svg('circle', { class: 'n-body', cx: p[0], cy: p[1], r: 16 }, g);
        svg('text', { class: 'n-label', x: p[0], y: p[1] + 4, 'text-anchor': 'middle' }, g).textContent = i + 1;
      });
      const c = counts();
      $('#t-links').textContent = c[0];
      $('#t-ports').textContent = c[1];
      $('#t-cut').textContent = cut.size + (hubDown ? ' + switch' : '');
      $('#t-off').textContent = st.isolated.length;
      const m = $('#t-msg'); m.textContent = st.msg; m.className = 'msg ' + (st.bad ? 'bad' : 'ok');
      const key = [['w1', 'Blue: a working cable']];
      if (topo === 'bus') key.push(['wbase', 'Thick grey: the backbone']);
      key.push(['bad', 'Red dashes: a cut cable', 1], ['bad', 'Red device: cut off from the network']);
      $('#topo-key').innerHTML = keyHTML(key);
    }
    const reset = () => { cut.clear(); hubDown = false; };
    seg($('#topo-mode'), v => { topo = v; reset(); draw(); });
    $('#topo-n').addEventListener('input', e => { n = +e.target.value; $('#topo-nv').textContent = n; reset(); draw(); });
    $('#topo-reset').addEventListener('click', () => { reset(); draw(); });
    draw();
    /* sim: used by the checks in tools/verify; sets a state, redraws, reports who is cut off */
    const sim = (t, nn, cuts, hd) => {
      topo = t; n = nn; cut.clear(); (cuts || []).forEach(c => cut.add(c)); hubDown = !!hd;
      draw();
      return { off: +$('#t-off').textContent, links: $('#t-links').textContent, ports: +$('#t-ports').textContent, bad: $('#t-msg').classList.contains('bad') };
    };
    return { get: () => ({ topo, n, cut: cut.size, hubDown }), sim };
  })();

  /* =====================================================
     Lab: cable race (from the approved sample)
     ===================================================== */
  (function () {
    const rn = $('#race-n');
    if (!rn) return;
    const race = () => {
      const n = +rn.value;
      $('#race-nv').textContent = n;
      const v = { mesh: topoModel('mesh', n).links, star: n, ring: n, bus: n + 1 };
      const max = 20 * 19 / 2;
      for (const k in v) {
        $('#rb-' + k).style.width = Math.max(2, v[k] / max * 100) + '%';
        $('#rv-' + k).textContent = k === 'bus' ? '1+' + n : v[k];
      }
      const x = (n - 1) / 2;
      $('#race-insight').innerHTML = 'With <b>' + n + '</b> devices, a mesh needs <b>' + v.mesh + '</b> cables' +
        (x === 1 ? ', the <b>same</b> as a star.' : ': <b>' + (Number.isInteger(x) ? x : x.toFixed(1)) + ' times</b> the ' + n + ' cables of a star.') + ' Each device in the mesh needs <b>' + (n - 1) + '</b> ports.';
    };
    rn.addEventListener('input', race);
    race();
  })();

  /* =====================================================
     Lab: distance decides the kind of network
     ===================================================== */
  (function () {
    const r = $('#scale-r');
    if (!r) return;
    const data = [
      ['1 m', 'square metre', 'PAN', "Meera's phone and her Bluetooth earbuds.", 'Bluetooth'],
      ['10 m', 'room', 'LAN', "The computers and printer inside Meera's shop.", 'Ethernet, Wi-Fi'],
      ['100 m', 'building', 'LAN', 'Every shop in a textile market building sharing one network.', 'Switched Ethernet, Wi-Fi'],
      ['1 km', 'campus', 'LAN', 'A university campus network joining all departments.', 'Ethernet over fibre between buildings'],
      ['10 km', 'city', 'MAN', "Surat's cable TV and broadband operator joining homes and shops.", 'Cable TV network, city fibre, wireless broadband'],
      ['100 km', 'country', 'WAN', 'A cooperative bank linking its branches across south Gujarat.', 'Leased lines, routers'],
      ['1000 km', 'continent', 'WAN', "Meera's Surat shop and her Delhi warehouse.", 'ISP backbone, routers'],
      ['10,000 km', 'planet', 'The Internet', "A customer in Toronto ordering from Meera's website.", 'Many joined WANs: an internetwork']
    ];
    const show = () => {
      const d = data[+r.value];
      $('#sc-d').textContent = d[0];
      $('#sc-in').textContent = d[1];
      $('#sc-k').textContent = d[2];
      $('#sc-cap').innerHTML = '<b>' + d[2] + '.</b> ' + d[3] + ' <span class="dim">Typical technology: ' + d[4] + '.</span>';
    };
    r.addEventListener('input', show);
    show();
  })();
  window.L1 = { topoModel, topo: Topo };
})();
