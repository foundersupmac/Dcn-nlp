/* Practical 3.17: Cisco Packet Tracer. Interface tour, cable picker, simulation-mode scene, two-PC set-up checker,
   Spanning Tree explorer for the topology lab (ring and mesh of four switches). */
(function () {
  'use strict';

  /* PT groups: PCs and routers on one side, switches and hubs on the other.
     Different groups: straight-through. Same group: cross-over. */
  const GROUP = { PC: 'end', Laptop: 'end', Server: 'end', Router: 'end', Switch: 'net', Hub: 'net' };
  const CASES = [
    { a: 'PC', b: 'Switch', port: 'FastEthernet', want: 'straight' },
    { a: 'PC', b: 'PC', port: 'FastEthernet', want: 'cross' },
    { a: 'Switch', b: 'Switch', port: 'FastEthernet', want: 'cross' },
    { a: 'Router', b: 'Switch', port: 'GigabitEthernet', want: 'straight' },
    { a: 'PC', b: 'Router', port: 'FastEthernet', want: 'cross' },
    { a: 'PC', b: 'Router', port: 'RS-232 to Console', want: 'console' },
    { a: 'Router', b: 'Router', port: 'Serial', want: 'serial' },
    { a: 'Laptop', b: 'Hub', port: 'FastEthernet', want: 'straight' }
  ];
  const CABLES = { straight: 'Copper straight-through', cross: 'Copper cross-over', console: 'Console', serial: 'Serial DCE', fiber: 'Fiber', auto: 'Automatic' };

  /* ---------- Spanning Tree (IEEE 802.1D rules, as run by the 2960 in PVST+ for VLAN 1) ----------
     Switch n has bridge ID n (we pretend Switch0 has the lowest MAC address). Every FastEthernet link costs 19.
     Ring:  S0 Fa0/23 - S1 Fa0/24, S1 Fa0/23 - S2 Fa0/24, S2 Fa0/23 - S3 Fa0/24, S3 Fa0/23 - S0 Fa0/24.
     Mesh:  the ring plus S0 Fa0/22 - S2 Fa0/22 and S1 Fa0/22 - S3 Fa0/22. */
  const RING = [[0, 23, 1, 24], [1, 23, 2, 24], [2, 23, 3, 24], [3, 23, 0, 24]];
  const MESH = RING.concat([[0, 22, 2, 22], [1, 22, 3, 22]]);
  const lt = (x, y) => { for (let i = 0; i < x.length; i++) { if (x[i] !== y[i]) return x[i] < y[i]; } return false; };
  function stp(n, links, down) {
    down = down || [];
    const up = links.map((l, i) => down.indexOf(i) < 0);
    /* each connected group of switches elects its own root: the lowest bridge ID */
    const comp = Array(n).fill(-1);
    for (let s = 0; s < n; s++) {
      if (comp[s] >= 0) continue;
      const q = [s]; comp[s] = s;
      while (q.length) { const x = q.shift(); links.forEach((l, i) => { if (!up[i]) return; const y = l[0] === x ? l[2] : l[2] === x ? l[0] : -1; if (y >= 0 && comp[y] < 0) { comp[y] = s; q.push(y); } }); }
    }
    const isRoot = Array.from({ length: n }, (_, s) => comp[s] === s);
    /* root path cost: 19 per hop from the root */
    const cost = Array(n).fill(Infinity);
    isRoot.forEach((r, s) => { if (r) cost[s] = 0; });
    for (let k = 0; k < n; k++) links.forEach((l, i) => { if (!up[i]) return; const [a, , b] = l; cost[b] = Math.min(cost[b], cost[a] + 19); cost[a] = Math.min(cost[a], cost[b] + 19); });
    /* root port: best (cost via neighbour, neighbour ID, neighbour port, own port) */
    const rootPort = Array(n).fill(null);
    for (let s = 0; s < n; s++) {
      if (isRoot[s]) continue;
      let best = null;
      links.forEach((l, i) => {
        if (!up[i]) return;
        let own, nb, nbp;
        if (l[0] === s) { own = l[1]; nb = l[2]; nbp = l[3]; } else if (l[2] === s) { own = l[3]; nb = l[0]; nbp = l[1]; } else return;
        const v = [cost[nb] + 19, nb, nbp, own];
        if (!best || lt(v, best.v)) best = { v, link: i, port: own };
      });
      rootPort[s] = best;
    }
    /* each link end: Root, Desg (designated) or Altn (blocked) */
    const ends = links.map((l, i) => {
      const [a, pa, b, pb] = l;
      if (!up[i]) return [{ sw: a, port: pa, role: 'down' }, { sw: b, port: pb, role: 'down' }];
      const aDes = lt([cost[a], a, pa], [cost[b], b, pb]);
      const role = (s, p, des) => des ? 'Desg' : (rootPort[s] && rootPort[s].link === i ? 'Root' : 'Altn');
      return [{ sw: a, port: pa, role: role(a, pa, aDes) }, { sw: b, port: pb, role: role(b, pb, !aDes) }];
    });
    const blocked = [];
    ends.forEach(e => e.forEach(x => { if (x.role === 'Altn') blocked.push('Switch' + x.sw + ' Fa0/' + x.port); }));
    const carrying = ends.filter(e => e[0].role !== 'down' && e[0].role !== 'Altn' && e[1].role !== 'Altn').length;
    return { roots: isRoot.map((r, s) => r ? s : -1).filter(s => s >= 0), cost, rootPort, ends, blocked, carrying, up: up.filter(Boolean).length };
  }
  /* a simplified "show spanning-tree" for one switch */
  function showStp(r, s) {
    const lines = ['Switch' + s + '#show spanning-tree', 'VLAN0001', '  Spanning tree enabled protocol ieee'];
    const rp = r.rootPort[s];
    if (!rp) lines.push('  Root ID    Priority    32769', '             This bridge is the root');
    else lines.push('  Root ID    Priority    32769', '             Cost        ' + r.cost[s], '             Port        ' + rp.port + '(FastEthernet0/' + rp.port + ')');
    lines.push('', 'Interface        Role Sts Cost      Prio.Nbr Type', '---------------- ---- --- --------- -------- ----');
    const rows = [[1, 'Desg']];
    r.ends.forEach(e => e.forEach(x => { if (x.sw === s && x.role !== 'down') rows.push([x.port, x.role]); }));
    rows.sort((a, b) => a[0] - b[0]).forEach(([p, role]) => {
      const name = ('Fa0/' + p).padEnd(17), sts = role === 'Altn' ? 'BLK' : 'FWD';
      lines.push(name + role + ' ' + sts + ' 19        ' + ('128.' + p).padEnd(9) + 'P2p');
    });
    return lines.join('\n');
  }

  const ip2n = s => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s).trim()); return m && m.slice(1).every(x => +x < 256) ? m.slice(1).reduce((a, x) => a * 256 + +x, 0) : null; };
  const maskBits = m => { const n = ip2n(m); if (n === null) return -1; let p = 0; while (p < 32 && Math.floor(n / 2 ** (31 - p)) % 2 === 1) p++; return (2 ** 32 - 2 ** (32 - p)) === n || (p === 0 && n === 0) ? p : -1; };
  const core = {
    CASES, CABLES, GROUP, RING, MESH, stp, showStp,
    cableFor: (a, b, port) => /Console/.test(port) ? 'console' : /Serial/.test(port) ? 'serial' : GROUP[a] === GROUP[b] ? 'cross' : 'straight',
    /* PC0 is 192.168.1.1/24. Does a ping from PC0 to PC1 succeed? */
    ping(ip1, mask1, cable) {
      const a = ip2n('192.168.1.1'), b = ip2n(ip1), p1 = maskBits(mask1);
      if (cable !== 'straight' && cable !== 'auto') return { ok: false, why: cable === 'cross' ? 'A cross-over cable between a PC and a switch does not link up in Packet Tracer: the port lights stay red.' : 'That cable does not fit an Ethernet port. The PC and switch are not connected.', out: 'unreach' };
      if (b === null) return { ok: false, why: 'PC1\'s IP address is not valid: four numbers 0 to 255.', out: 'bad' };
      if (p1 < 0) return { ok: false, why: 'PC1\'s subnet mask is not valid: the 1 bits must all be on the left.', out: 'bad' };
      if (b === a) return { ok: false, why: 'PC1 has the same address as PC0. Every host needs its own address.', out: 'dup' };
      const div0 = 2 ** 8, div1 = 2 ** (32 - p1);
      if (Math.floor(a / div0) !== Math.floor(b / div0) || Math.floor(a / div1) !== Math.floor(b / div1))
        return { ok: false, why: 'PC0 (192.168.1.1/24) and PC1 are not on the same network, and there is no router between them.', out: 'timeout' };
      if (b % div0 === 0 || b % div0 === 255) return { ok: false, why: 'That is the network or broadcast address of 192.168.1.0/24, not a host address.', out: 'timeout' };
      return { ok: true, why: 'Same network, valid host address, right cable: ARP finds PC1\'s MAC, then the echo requests get replies.', out: 'reply' };
    }
  };
  if (typeof module !== 'undefined') module.exports = core;
  if (typeof document === 'undefined') return;
  window.P317 = core;

  const { svg, $, $$, seg } = window.Cls;

  /* ---------- interface tour ---------- */
  const TOUR = $('#pt-ui');
  if (TOUR) {
    const AREAS = [
      ['menu', 6, 6, 348, 16, 'Menu bar', 'File, Edit, Options, View, Tools, Extensions, Help. File, Save As saves your network as a <b>.pkt</b> file. Options, Preferences lets you show port labels on the workspace (useful while learning).'],
      ['tools', 6, 24, 348, 18, 'Toolbars', 'Shortcuts for new, open, save, zoom, and the common tools: <b>Select</b>, <b>Inspect</b>, <b>Delete</b>, <b>Place Note</b>, <b>Add Simple PDU</b> (the closed envelope, a quick ping between two devices) and Add Complex PDU.'],
      ['tabs', 6, 44, 130, 16, 'Logical / Physical', 'The <b>Logical</b> workspace shows the network as a diagram (what we use). The <b>Physical</b> workspace shows cities, buildings, racks and cable lengths.'],
      ['work', 6, 62, 348, 102, 'Workspace', 'Where you build the network. Drag devices here, join them with cables, and <b>click a device</b> to open its window: Physical, Config, and for PCs a Desktop tab with IP Configuration and Command Prompt.'],
      ['types', 6, 166, 120, 52, 'Device-type selection box', 'Bottom left. Pick a category: network devices (routers, switches, hubs, wireless), end devices (PC, laptop, server), <b>connections</b> (the lightning-bolt icon: cables), and more.'],
      ['models', 128, 166, 120, 52, 'Device-specific selection box', 'The models in the chosen category, such as switch 2960 or router 2911, or the cable types: Automatic, Console, Copper straight-through, Copper cross-over, Fiber, Serial DCE and DTE.'],
      ['mode', 250, 166, 104, 52, 'Realtime / Simulation', 'Bottom right. <b>Realtime</b>: the network runs as fast as a real one. <b>Simulation</b>: time stops; packets move one step at a time as envelopes and the Event List records each one.']
    ];
    const SHORT = { menu: 'Menu bar', tools: 'Toolbars', tabs: 'Logical | Physical', work: 'Workspace', types: 'Device types', models: 'Device models', mode: 'Mode tabs' };
    AREAS.forEach(([k, x, y, w, h, t]) => {
      const g = svg('g', { class: 'tap', 'data-k': k, tabindex: 0, role: 'button', 'aria-label': t }, TOUR);
      svg('rect', { class: 'n-body', x, y, width: w, height: h, rx: 4 }, g);
      svg('text', { class: 'tlab', x: x + 5, y: y + (h > 30 ? 13 : h - 5) }, g).textContent = SHORT[k];
    });
    /* a tiny network drawn in the workspace */
    [[90, 120, 'PC0'], [180, 92, 'Switch0'], [270, 120, 'PC1']].forEach(([x, y, l]) => {
      svg('rect', { class: 'cell', x: x - 18, y: y - 10, width: 36, height: 20, rx: 4, 'pointer-events': 'none' }, TOUR);
      svg('text', { class: 'tlab', x, y: y + 22, 'text-anchor': 'middle', 'pointer-events': 'none' }, TOUR).textContent = l;
    });
    svg('line', { class: 'link good', x1: 108, y1: 118, x2: 162, y2: 96, 'pointer-events': 'none' }, TOUR);
    svg('line', { class: 'link good', x1: 198, y1: 96, x2: 252, y2: 118, 'pointer-events': 'none' }, TOUR);
    const pickArea = k => {
      const A = AREAS.find(a => a[0] === k);
      $$('g.tap', TOUR).forEach(g => g.classList.toggle('n-on', g.dataset.k === k));
      $('#pt-ui-out').innerHTML = '<b>' + A[5] + '.</b> ' + A[6];
      $('#pt-ui-count').textContent = 'Seen ' + (seen.add(k), seen.size) + ' of ' + AREAS.length + ' areas';
    };
    const seen = new Set();
    $$('g.tap', TOUR).forEach(g => {
      g.addEventListener('click', () => pickArea(g.dataset.k));
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickArea(g.dataset.k); } });
    });
  }

  /* ---------- cable picker game ---------- */
  const CG = $('#cg');
  if (CG) {
    let i = 0, score = 0, answered = false;
    const pic = $('#cg-svg');
    const draw = () => {
      const c = CASES[i];
      pic.innerHTML = '';
      [[70, c.a], [290, c.b]].forEach(([x, l], j) => {
        svg('rect', { class: 'n-body', x: x - 44, y: 20, width: 88, height: 40, rx: 8 }, pic);
        svg('text', { class: 'n-label', x, y: 45, 'text-anchor': 'middle' }, pic).textContent = l + j;
      });
      svg('line', { class: 'link ' + (answered ? (answered === 'ok' ? 'good' : 'dead') : 'wb'), x1: 114, y1: 40, x2: 246, y2: 40, 'data-k': 'cable' }, pic);
      svg('text', { class: 'tlab', x: 180, y: 78, 'text-anchor': 'middle' }, pic).textContent = 'Ports: ' + c.port;
      $('#cg-q').textContent = 'Case ' + (i + 1) + ' of ' + CASES.length + ': which cable joins ' + c.a + '0 and ' + c.b + '1?';
      $('#cg-score').textContent = 'Score: ' + score + ' / ' + CASES.length;
      $('#cg-next').disabled = !answered;
    };
    $$('#cg-opts button').forEach(b => b.addEventListener('click', () => {
      if (answered) return;
      const c = CASES[i], v = b.dataset.v;
      const msg = $('#cg-msg');
      if (v === c.want) { answered = 'ok'; score++; msg.className = 'msg ok'; msg.textContent = 'Right: ' + CABLES[v] + '. ' + why(c); }
      else if (v === 'auto') { answered = 'no'; msg.className = 'msg bad'; msg.textContent = 'Automatic would work in Packet Tracer, but you must know the real cable: ' + CABLES[c.want] + '. ' + why(c); }
      else { answered = 'no'; msg.className = 'msg bad'; msg.textContent = 'Not this one. The answer is ' + CABLES[c.want] + '. ' + why(c); }
      draw();
    }));
    const why = c => c.want === 'console' ? 'The console port takes the light-blue console (rollover) cable from the PC\'s RS-232 port, for setting up the router with a terminal.'
      : c.want === 'serial' ? 'Serial ports join routers over a WAN link; one end is the DCE, which supplies the clock.'
      : c.want === 'straight' ? c.a + ' and ' + c.b + ' are in different groups (end device or router, versus switch or hub), so the wires go straight through.'
      : c.a + ' and ' + c.b + ' are in the same group, so transmit must cross to receive: cross-over.';
    $('#cg-next').addEventListener('click', () => {
      if (!answered) return;
      i = (i + 1) % CASES.length; if (i === 0) score = 0;
      answered = false; $('#cg-msg').className = 'msg'; $('#cg-msg').textContent = '';
      draw();
    });
    draw();
  }

  /* ---------- scene: simulation mode, first ping ---------- */
  const SM = $('#sim');
  if (SM) {
    const P = { pc0: [50, 40], sw: [180, 40], pc1: [310, 40] };
    const EV = [
      ['PC0', 'Switch0', 'ARP'], ['Switch0', 'PC1', 'ARP'], ['PC1', 'Switch0', 'ARP'], ['Switch0', 'PC0', 'ARP'],
      ['PC0', 'Switch0', 'ICMP'], ['Switch0', 'PC1', 'ICMP'], ['PC1', 'Switch0', 'ICMP'], ['Switch0', 'PC0', 'ICMP']];
    const S = [
      { ev: 0, cap: 'PC0 192.168.1.1 and PC1 192.168.1.2 on Switch0.', count: 'Simulation mode: <b>time stopped</b>' },
      { ev: 0, cap: 'ping 192.168.1.2 on PC0. It needs PC1\'s MAC first.', pk: ['pc0', 'ARP?', 'w2'], count: 'Event list: <b>0</b> events' },
      { ev: 1, cap: 'ARP request, broadcast: "Who has 192.168.1.2?"', pk: ['sw', 'ARP', 'w2'], mac: ['Fa0/1: PC0'], count: 'Event 1: <b>ARP</b> to Switch0' },
      { ev: 1, cap: 'The switch has a broadcast. Where does it send it?', pk: ['sw', 'ARP', 'w2'], mac: ['Fa0/1: PC0'], q: true, count: 'Event 2: <b>?</b>' },
      { ev: 2, cap: 'Flooded out of every other port: here only to PC1.', pk: ['pc1', 'ARP', 'w2'], mac: ['Fa0/1: PC0'], count: 'Event 2: <b>ARP</b> flooded' },
      { ev: 4, cap: 'PC1 answers with its MAC (unicast). Switch learns PC1.', pk: ['pc0', 'ARP', 'w2'], mac: ['Fa0/1: PC0', 'Fa0/2: PC1'], count: 'Events 3 to 4: <b>ARP reply</b>' },
      { ev: 6, cap: 'Now the ICMP echo request goes straight to PC1.', pk: ['pc1', 'ICMP', 'w1'], mac: ['Fa0/1: PC0', 'Fa0/2: PC1'], count: 'Events 5 to 6: <b>echo request</b>' },
      { ev: 8, cap: 'Echo reply back to PC0. "Reply from 192.168.1.2"', pk: ['pc0', 'ICMP', 'w1'], mac: ['Fa0/1: PC0', 'Fa0/2: PC1'], good: true, count: 'Events 7 to 8: <b>echo reply</b>' },
      { ev: 8, cap: 'Second echo: does PC0 need ARP again?', mac: ['Fa0/1: PC0', 'Fa0/2: PC1'], q: true, count: 'Next echo: ARP <b>?</b>' },
      { ev: 8, cap: 'No: the MAC is in PC0\'s ARP cache. Only ICMP now.', pk: ['pc1', 'ICMP', 'w1'], mac: ['Fa0/1: PC0', 'Fa0/2: PC1'], count: 'Echoes 2 to 4: <b>ICMP only</b>' }
    ];
    const key = $('#sim-key');
    const draw = i => {
      const st = S[i] || S[0];
      SM.innerHTML = '';
      svg('line', { class: 'link wb', x1: 76, y1: 40, x2: 154, y2: 40 }, SM);
      svg('line', { class: 'link wb', x1: 206, y1: 40, x2: 284, y2: 40 }, SM);
      Object.entries(P).forEach(([k, [x, y]]) => {
        const g = svg('g', { 'data-k': k }, SM);
        if (st.good && k !== 'sw') g.classList.add('n-good');
        svg('rect', { class: 'n-body', x: x - 26, y: y - 14, width: 52, height: 28, rx: 6 }, g);
        svg('text', { class: 'n-label', x, y: y + 4, 'text-anchor': 'middle' }, g).textContent = k === 'sw' ? 'Switch0' : k.toUpperCase();
      });
      svg('text', { class: 'tlab', x: 50, y: 68, 'text-anchor': 'middle' }, SM).textContent = '.1.1  Fa0/1';
      svg('text', { class: 'tlab', x: 310, y: 68, 'text-anchor': 'middle' }, SM).textContent = '.1.2  Fa0/2';
      if (st.pk) {
        const [at, lab, w] = st.pk; const [x, y] = P[at];
        const g = svg('g', { transform: 'translate(' + (x - 16) + ' ' + (y - 40) + ')' }, SM);
        svg('rect', { x: 0, y: 0, width: 32, height: 18, rx: 3, style: 'fill:var(--' + w + ')' }, g);
        svg('text', { class: 'tlab', x: 16, y: 13, 'text-anchor': 'middle', style: 'fill:var(--panel)' }, g).textContent = lab;
      }
      svg('text', { class: 'tval', x: 6, y: 92 }, SM).textContent = st.cap;
      /* MAC table of the switch */
      svg('text', { class: 'tlab', x: 6, y: 112 }, SM).textContent = 'Switch0 MAC table:';
      (st.mac || ['(empty)']).forEach((m, j) => { svg('text', { class: 'tval', x: 110 + j * 90, y: 112 }, SM).textContent = m; });
      /* event list */
      const COLX = [6, 44, 150, 256];
      ['Event', 'Last device', 'At device', 'Type'].forEach((h, c) => { svg('text', { class: 'tlab', x: COLX[c], y: 132 }, SM).textContent = h; });
      EV.slice(0, st.ev).slice(-5).forEach((e, j, arr) => {
        const n = st.ev - arr.length + j + 1;
        [String(n)].concat(e).forEach((v, c) => {
          svg('text', { class: j === arr.length - 1 ? 'tval' : 'tlab', x: COLX[c], y: 148 + j * 14 }, SM).textContent = v;
        });
      });
      if (!st.ev) svg('text', { class: 'tlab', x: 6, y: 148 }, SM).textContent = '(no events yet)';
      $('#sim-count').innerHTML = st.count;
      key.innerHTML = '<span><i style="--c:var(--w2)"></i>ARP envelope</span><span><i style="--c:var(--w1)"></i>ICMP envelope</span><span><i style="--c:var(--wbase)"></i>Copper straight-through</span>' + (st.good ? '<span><i style="--c:var(--ok)"></i>Ping succeeded</span>' : '');
    };
    draw(0);
    Path.scrolly($('#sim-scrolly'), draw);
  }

  /* ---------- two-PC set-up checker ---------- */
  const CF = $('#cfg');
  if (CF) {
    let cable = 'straight';
    const run = () => {
      const r = core.ping($('#cfg-ip').value, $('#cfg-mask').value, cable);
      const ip = $('#cfg-ip').value.trim();
      const T = {
        reply: 'C:\\>ping ' + ip + '\n\nPinging ' + ip + ' with 32 bytes of data:\n\n' + 'Reply from ' + ip + ': bytes=32 time<1ms TTL=128\n'.repeat(4) + '\nPing statistics for ' + ip + ':\n    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),\nApproximate round trip times in milli-seconds:\n    Minimum = 0ms, Maximum = 0ms, Average = 0ms',
        timeout: 'C:\\>ping ' + ip + '\n\nPinging ' + ip + ' with 32 bytes of data:\n\n' + 'Request timed out.\n'.repeat(4) + '\nPing statistics for ' + ip + ':\n    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),',
        unreach: 'C:\\>ping ' + ip + '\n\nPinging ' + ip + ' with 32 bytes of data:\n\n' + 'Request timed out.\n'.repeat(4) + '\nPing statistics for ' + ip + ':\n    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),',
        dup: '(Two hosts with one address: Packet Tracer warns about the conflict, and the ping cannot reach PC1.)',
        bad: '(The setting is not accepted: the address or the mask is not valid.)'
      };
      $('#cfg-out').textContent = T[r.out];
      const m = $('#cfg-msg');
      m.className = 'msg ' + (r.ok ? 'ok' : 'bad');
      m.textContent = r.why;
      const L = $('#cfg-svg line[data-k="l2"]');
      if (L) L.setAttribute('class', 'link ' + (cable === 'straight' || cable === 'auto' ? 'good' : 'dead'));
    };
    const pic = $('#cfg-svg');
    [[50, 'PC0'], [180, 'Switch0'], [310, 'PC1']].forEach(([x, l]) => {
      svg('rect', { class: 'n-body', x: x - 30, y: 12, width: 60, height: 28, rx: 6 }, pic);
      svg('text', { class: 'n-label', x, y: 30, 'text-anchor': 'middle' }, pic).textContent = l;
    });
    svg('line', { class: 'link good', x1: 80, y1: 26, x2: 150, y2: 26, 'data-k': 'l1' }, pic);
    svg('line', { class: 'link good', x1: 210, y1: 26, x2: 280, y2: 26, 'data-k': 'l2' }, pic);
    svg('text', { class: 'tlab', x: 50, y: 56, 'text-anchor': 'middle' }, pic).textContent = '192.168.1.1 /24';
    const pcl = svg('text', { class: 'tlab', x: 310, y: 56, 'text-anchor': 'middle' }, pic);
    const upd = () => { pcl.textContent = $('#cfg-ip').value.trim() + ' / ' + $('#cfg-mask').value.trim(); run(); };
    seg($('#cfg-cable'), v => { cable = v; run(); })('straight');
    $('#cfg-ip').addEventListener('input', upd);
    $('#cfg-mask').addEventListener('input', upd);
    $('#cfg-go').addEventListener('click', upd);
    upd();
  }

  /* ---------- Spanning Tree explorer (topology lab) ---------- */
  const SX = $('#stp');
  if (SX) {
    const pic = $('#stp-svg');
    const POS = [[80, 55], [280, 55], [280, 175], [80, 175]];
    let topo = 'ring', down = [], sel = 2;
    const links = () => topo === 'ring' ? RING : MESH;
    const draw = () => {
      const L = links(), r = stp(4, L, down);
      pic.innerHTML = '';
      L.forEach((l, i) => {
        const [a, pa, b, pb] = l, A = POS[a], B = POS[b];
        const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
        const x1 = A[0] + ux * 28, y1 = A[1] + uy * 28, x2 = B[0] - ux * 28, y2 = B[1] - uy * 28;
        const g = svg('g', { class: 'stp-l', 'data-l': i, tabindex: 0, role: 'button', 'aria-label': 'Link Switch' + a + ' Fa0/' + pa + ' to Switch' + b + ' Fa0/' + pb + (r.ends[i][0].role === 'down' ? ', shut down. Tap to bring it back.' : '. Tap to shut it down.') }, pic);
        svg('line', { class: 'lk w-cross', x1, y1, x2, y2 }, g);
        svg('line', { x1, y1, x2, y2, stroke: 'transparent', 'stroke-width': 22 }, g);
        r.ends[i].forEach((e, j) => {
          const s = j === 0 ? 1 : -1, bx = j === 0 ? x1 : x2, by = j === 0 ? y1 : y2;
          const cls = e.role === 'down' ? 'li-down' : e.role === 'Altn' ? 'li-block' : 'li-up';
          svg('circle', { class: cls, cx: bx + s * ux * 5, cy: by + s * uy * 5, r: 5 }, g);
          svg('text', { class: 'pl', x: bx + s * ux * 20 - uy * 9, y: by + s * uy * 20 + ux * 9 + 3, 'text-anchor': 'middle' }, g).textContent = (e.role === 'Altn' ? 'BLK ' : '') + 'Fa0/' + e.port;
        });
        if (r.ends[i][0].role === 'down') { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; svg('path', { class: 'cut', d: 'M' + (mx - 6) + ' ' + (my - 6) + ' L' + (mx + 6) + ' ' + (my + 6) + ' M' + (mx + 6) + ' ' + (my - 6) + ' L' + (mx - 6) + ' ' + (my + 6) }, g); }
      });
      POS.forEach(([x, y], s) => {
        const g = svg('g', { class: 'stp-s', 'data-s': s, tabindex: 0, role: 'button', 'aria-label': 'Show spanning-tree on Switch' + s }, pic);
        svg('rect', { class: 'dv', x: x - 24, y: y - 11, width: 48, height: 22, rx: 3 }, g);
        svg('text', { class: 'dv-l', x, y: y + 4 }, g).textContent = 'Switch' + s;
        if (r.roots.indexOf(s) >= 0) svg('text', { class: 'dv-s', x, y: y - 17 }, g).textContent = 'root bridge';
        if (s === sel) svg('rect', { class: 'hi-ring', x: x - 29, y: y - 16, width: 58, height: 32, rx: 6 }, g);
      });
      const nDown = down.length, n = L.length;
      const m = $('#stp-out');
      m.className = 'msg ' + (r.roots.length > 1 ? 'bad' : 'ok');
      m.textContent = (r.roots.length > 1 ? 'The switches are split into ' + r.roots.length + ' groups that cannot reach each other. ' : 'All four switches can reach each other. ') +
        (r.blocked.length ? 'Blocked (amber): ' + r.blocked.join(', ') + '. ' : 'No port is blocked: there is no loop left. ') +
        'Links carrying traffic: ' + r.carrying + ' of ' + n + (nDown ? ' (' + nDown + ' shut down)' : '') + '.';
      $('#stp-show').textContent = showStp(r, sel);
      $('#stp-key').innerHTML = '<span><svg viewBox="0 0 30 10" aria-hidden="true"><line class="lk w-cross" x1="2" y1="5" x2="28" y2="5"/></svg><b>Copper Cross-Over</b> (switch to switch)</span>' +
        '<span><svg viewBox="0 0 30 10" aria-hidden="true"><circle class="li-up" cx="15" cy="5" r="4"/></svg>Green: port forwarding</span>' +
        (r.blocked.length ? '<span><svg viewBox="0 0 30 10" aria-hidden="true"><circle class="li-block" cx="15" cy="5" r="4"/></svg>Amber: port blocked by STP (BLK)</span>' : '') +
        (nDown ? '<span><svg viewBox="0 0 30 10" aria-hidden="true"><circle class="li-down" cx="15" cy="5" r="4"/></svg>Red with a cross: link shut down</span>' : '');
      $$('g.stp-l', pic).forEach(g => {
        const go = () => { const i = +g.dataset.l, k = down.indexOf(i); if (k >= 0) down.splice(k, 1); else down.push(i); draw(); };
        g.addEventListener('click', go);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
      $$('g.stp-s', pic).forEach(g => {
        const go = () => { sel = +g.dataset.s; draw(); };
        g.addEventListener('click', go);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
    };
    seg($('#stp-topo'), v => { topo = v; down = []; draw(); })('ring');
    $('#stp-reset').addEventListener('click', () => { down = []; draw(); });
  }

  /* ---------- checklist ---------- */
  const CK = $$('.cklist input[type=checkbox]');
  const ckOut = $('#ck-count');
  const ckDraw = () => {
    CK.forEach(i => i.closest('li').classList.toggle('done', i.checked));
    if (ckOut) ckOut.textContent = CK.filter(i => i.checked).length + ' of ' + CK.length + ' done';
  };
  CK.forEach(i => i.addEventListener('change', ckDraw));
  ckDraw();

  /* ---------- copy buttons ---------- */
  $$('[data-copy]').forEach(b => {
    const label = b.textContent;
    b.addEventListener('click', () => {
      const el = document.getElementById(b.dataset.copy);
      const txt = el ? el.textContent : '';
      const done = t => { b.textContent = t; setTimeout(() => { b.textContent = label; }, 1800); };
      const fallback = () => {
        const r = document.createRange(); r.selectNodeContents(el);
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        let ok = false;
        try { ok = document.execCommand && document.execCommand('copy'); } catch (e) { ok = false; }
        done(ok ? 'Copied' : 'Selected: press Ctrl+C');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done('Copied'), fallback);
      else fallback();
    });
  });
})();
