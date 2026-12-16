/* Lecture 1 interactives. Depends on assets/js/core.js (window.Cls). */
document.addEventListener('DOMContentLoaded', () => {
  const { $, $$, Stepper, seg, svg, scene } = Cls;

  /* ---------- Part 1: pen drive or network ---------- */
  (function () {
    const host = $('#lab-why'), root = $('svg', host);
    const steps = [
      { caption: 'Meera\'s shop: <b>Billing</b> at the counter, <b>Stock</b> in the back room, and a printer plugged into Stock by USB. No network yet.' },
      { show: ['pen'], at: { pen: [60, 108] }, on: ['pc1'], caption: 'A customer pays. The bill is on Billing, but the printer is at the back. Step 1: copy the bill to a pen drive.' },
      { show: ['pen', 'walk'], at: { pen: [300, 108] }, on: ['pc2'], caption: 'Step 2: walk it to the back room. Moving files by carrying them is jokingly called a <b>sneakernet</b>.' },
      { show: ['pen'], at: { pen: [300, 108] }, on: ['pr'], caption: 'Step 3: print. One bill, one walk. On a wedding-season Saturday, <b>200 bills means 200 walks</b>.' },
      { show: ['c1', 'c2', 'sw'], caption: 'Now Meera adds one <b>switch</b> and two cables. The computers are now <b>nodes</b>, and the cables are <b>links</b>.' },
      { show: ['c1', 'c2', 'sw', 'pkt'], at: { pkt: [60, 63] }, on: ['pc1'], caption: 'The same bill leaves Billing as <b>data</b>, not as a pen drive.' },
      { show: ['c1', 'c2', 'sw', 'pkt'], at: { pkt: [180, 150] }, hot: ['c1'], on: ['sw'], caption: 'It travels down the cable to the switch in a few microseconds…' },
      { show: ['c1', 'c2', 'sw', 'pkt'], at: { pkt: [300, 63] }, hot: ['c2'], on: ['pc2'], caption: '…and the switch sends it on to Stock. Nobody walked.' },
      { show: ['c1', 'c2', 'sw', 'pkt'], at: { pkt: [300, 167] }, on: ['pr'], caption: 'Printed. The printer and the stock file are now <b>shared resources</b>: every node can use them. That is the first use of a network.' }
    ];
    new Stepper(host, { steps, render: (i, s) => scene(root, s) });
  })();

  /* ---------- Part 2: client-server vs P2P ---------- */
  (function () {
    const host = $('#lab-cs'), root = $('svg', host);
    const csText = { An: 'Client', As: 'counter', Bn: 'Server', Bs: 'stock DB' };
    const pText = { An: 'Peer 1', As: 'phone', Bn: 'Peer 2', Bs: 'phone' };
    const t = (base, extra) => Object.assign({}, base, extra);
    const cs = [
      { text: t(csText, { reqt: 'request' }), caption: 'A customer asks: "Do you have the red Banarasi, item 42?" The counter computer is a <b>client</b>; the stock database lives on the <b>server</b>.' },
      { show: ['req'], at: { req: [95, 68] }, on: ['A'], text: t(csText, { reqt: 'qty of #42?' }), caption: 'The client process builds a <b>request</b> message.' },
      { show: ['req'], at: { req: [265, 68] }, hot: ['ln'], text: t(csText, { reqt: 'qty of #42?' }), caption: 'The request crosses the network to the server.' },
      { show: ['think'], on: ['B'], text: t(csText, { reqt: '' }), caption: 'The server process does the work: it looks up item 42 in the stock database.' },
      { show: ['req'], at: { req: [265, 122] }, on: ['B'], text: t(csText, { reqt: 'reply: 7' }), caption: 'It builds a <b>reply</b>: 7 in stock.' },
      { show: ['req'], at: { req: [95, 122] }, hot: ['ln'], text: t(csText, { reqt: 'reply: 7' }), caption: 'The reply travels back to the client.' },
      { show: ['out'], on: ['A'], text: t(csText, { reqt: '' }), caption: 'Shown on the counter screen. <b>Two messages</b>: one request, one reply. Websites, UPI apps and bank ATMs all work this way.' }
    ];
    const p2p = [
      { text: t(pText, { reqt: '' }), caption: 'Two phones on a bus, no internet, no server. Both are <b>peers</b>.' },
      { show: ['req'], at: { req: [95, 68] }, on: ['A'], text: t(pText, { reqt: 'photo.jpg' }), caption: 'Peer 1 sends a photo to Peer 2. Right now Peer 1 is acting as the server.' },
      { show: ['req'], at: { req: [265, 68] }, hot: ['ln'], on: ['B'], text: t(pText, { reqt: 'photo.jpg' }), caption: 'Peer 2 receives it.' },
      { show: ['req'], at: { req: [265, 122] }, on: ['B'], text: t(pText, { reqt: 'song.mp3' }), caption: 'Now Peer 2 sends a song back. The roles have swapped.' },
      { show: ['req'], at: { req: [95, 122] }, hot: ['ln'], on: ['A'], text: t(pText, { reqt: 'song.mp3' }), caption: 'Peer 1 receives it.' },
      { on: ['A', 'B'], text: t(pText, { reqt: '' }), caption: 'Each machine both asked and answered. There is no fixed server: that is <b>peer-to-peer</b>.' }
    ];
    const st = new Stepper(host, { steps: cs, render: (i, s) => scene(root, s) });
    seg($('#cs-mode'), v => st.setSteps(v === 'cs' ? cs : p2p));
  })();

  /* ---------- Part 3: broadcast link with unicast / multicast / broadcast ---------- */
  (function () {
    const host = $('#lab-bc'), root = $('svg', host);
    const all = ['sB', 'sC', 'sD', 'sE'];
    const modes = {
      uni: { label: 'to: C', keep: ['sC'], words: 'only <b>C</b> keeps it', name: 'unicast' },
      multi: { label: 'to: grp', keep: ['sB', 'sD'], words: '<b>B</b> and <b>D</b> (the group) keep it', name: 'multicast' },
      all: { label: 'to: ALL', keep: all, words: '<b>everyone</b> keeps it', name: 'broadcast' }
    };
    const build = m => {
      const M = modes[m], drop = all.filter(x => !M.keep.includes(x));
      return [
        { show: ['fr'], at: { fr: [40, 100] }, on: ['sA'], text: { frt: M.label }, caption: 'A has one frame to send (' + M.name + '). Its header carries a destination address.' },
        { show: ['fr'], at: { fr: [180, 100] }, hot: ['bus'], on: ['sA'], text: { frt: M.label }, caption: 'A puts the frame on the shared cable <b>once</b>. The signal spreads in both directions.' },
        { show: ['fr'], at: { fr: [320, 100] }, hot: ['bus'], on: all, text: { frt: M.label }, caption: 'Every station on the cable <b>receives</b> it: B, C, D and E. That is what "broadcast link" means.' },
        { show: ['fr'], at: { fr: [320, 100] }, on: M.keep, dim: drop, text: { frt: M.label }, caption: 'Each station reads the address: ' + M.words + '. ' + (drop.length ? 'The others <b>discard</b> it.' : 'Nobody discards it.') },
        { on: M.keep, dim: drop, text: { frt: M.label }, caption: 'Received by 4, kept by ' + M.keep.length + '. Same cable, same single frame: only the <b>address</b> changed.' }
      ];
    };
    const st = new Stepper(host, { steps: build('uni'), render: (i, s) => scene(root, s) });
    seg($('#bc-mode'), v => st.setSteps(build(v)));
  })();

  /* ---------- Part 4: scale slider ---------- */
  (function () {
    const data = [
      ['1 m', 'square metre', 'PAN', 'Meera\'s phone and her Bluetooth earbuds.', 'Bluetooth'],
      ['10 m', 'room', 'LAN', 'The computers and printer inside Meera\'s shop.', 'Ethernet, Wi-Fi'],
      ['100 m', 'building', 'LAN', 'Every shop in a textile market building sharing one network.', 'Switched Ethernet, Wi-Fi'],
      ['1 km', 'campus', 'LAN', 'A university campus network joining all departments.', 'Ethernet over fibre between buildings'],
      ['10 km', 'city', 'MAN', 'Surat\'s cable TV and broadband operator connecting homes and shops.', 'Cable TV network, city fibre, WiMAX'],
      ['100 km', 'country', 'WAN', 'A cooperative bank linking its branches across south Gujarat.', 'Leased lines, routers'],
      ['1000 km', 'continent', 'WAN', 'Meera\'s Surat shop and her Delhi warehouse.', 'ISP backbone, routers'],
      ['10,000 km', 'planet', 'The Internet', 'A customer in Toronto ordering from Meera\'s website.', 'Interconnection of many WANs']
    ];
    const r = $('#scale-r');
    const show = () => {
      const d = data[+r.value];
      $('#sc-d').textContent = d[0];
      $('#sc-in').textContent = d[1];
      $('#sc-k').textContent = d[2];
      $('#sc-cap').innerHTML = '<b>' + d[2] + '.</b> ' + d[3] + ' <span class="dim">Typical technology: ' + d[4] + '.</span>';
    };
    r.addEventListener('input', show); show();
  })();

  /* ---------- Part 5: topology lab ---------- */
  (function () {
    const S = $('#topo-svg');
    let topo = 'mesh', n = 5, cut = new Set(), hubDown = false;
    const pos = [];
    function layout() {
      pos.length = 0;
      if (topo === 'bus') {
        for (let i = 0; i < n; i++) {
          const x = 30 + (300 / (n - 1)) * i;
          pos.push([x, i % 2 ? 230 : 70]);
        }
      } else {
        const R = topo === 'star' ? 115 : 118;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
          pos.push([180 + R * Math.cos(a), 150 + R * Math.sin(a)]);
        }
      }
    }
    function links() {
      const L = [];
      if (topo === 'mesh') for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) L.push({ id: i + '-' + j, a: pos[i], b: pos[j], ends: [i, j] });
      if (topo === 'ring') for (let i = 0; i < n; i++) { const j = (i + 1) % n; L.push({ id: i + '-' + j, a: pos[i], b: pos[j], ends: [i, j] }); }
      if (topo === 'star') for (let i = 0; i < n; i++) L.push({ id: 'h-' + i, a: [180, 150], b: pos[i], ends: [i] });
      if (topo === 'bus') {
        for (let i = 0; i < n - 1; i++) L.push({ id: 'bb' + i, a: [pos[i][0], 150], b: [pos[i + 1][0], 150], back: true });
        for (let i = 0; i < n; i++) L.push({ id: 'd' + i, a: [pos[i][0], 150], b: [pos[i][0], pos[i][1] + (pos[i][1] < 150 ? 16 : -16)], ends: [i] });
      }
      return L;
    }
    function status(L) {
      const isolated = [];
      let msg, bad = false;
      if (topo === 'mesh') {
        const adj = Array.from({ length: n }, () => []);
        L.forEach(l => { if (!cut.has(l.id)) { adj[l.ends[0]].push(l.ends[1]); adj[l.ends[1]].push(l.ends[0]); } });
        const seen = new Set([0]), q = [0];
        while (q.length) { const v = q.shift(); adj[v].forEach(w => { if (!seen.has(w)) { seen.add(w); q.push(w); } }); }
        const comps = []; const left = new Set([...Array(n).keys()]);
        while (left.size) { const s0 = left.values().next().value; const c = new Set([s0]); const qq = [s0];
          while (qq.length) { const v = qq.shift(); adj[v].forEach(w => { if (!c.has(w)) { c.add(w); qq.push(w); } }); }
          c.forEach(x => left.delete(x)); comps.push([...c]); }
        if (comps.length === 1) msg = cut.size ? cut.size + ' cable(s) cut, and still every device can reach every other: traffic takes another path. This is why mesh is called robust.' : 'All devices can reach each other. Tap cables to cut them.';
        else { bad = true; comps.filter(c => c.length < n).forEach(c => { if (c.length === 1) isolated.push(c[0]); });
          msg = 'The network has split into ' + comps.length + ' separate groups: ' + comps.map(c => '{' + c.map(x => x + 1).join(', ') + '}').join(' '); }
      } else if (topo === 'star') {
        if (hubDown) { bad = true; for (let i = 0; i < n; i++) isolated.push(i); msg = 'The hub has failed: every device is cut off. This is the single point of failure of a star.'; }
        else { L.forEach(l => { if (cut.has(l.id)) isolated.push(l.ends[0]); });
          msg = isolated.length ? 'Only device ' + isolated.map(x => x + 1).join(', ') + ' lost the network. Everyone else is fine.' : 'All devices reach each other through the hub. Tap a cable, or tap the hub itself.';
          bad = isolated.length > 0; }
      } else if (topo === 'bus') {
        const bb = L.filter(l => l.back && cut.has(l.id));
        if (bb.length) { bad = true; for (let i = 0; i < n; i++) isolated.push(i); msg = 'The backbone is broken: per Forouzan, a fault or break in the bus cable stops all transmission, even between devices on the same side.'; }
        else { L.forEach(l => { if (!l.back && cut.has(l.id)) isolated.push(l.ends[0]); });
          bad = isolated.length > 0;
          msg = isolated.length ? 'Drop line cut: device ' + isolated.map(x => x + 1).join(', ') + ' is off the network; the rest still work.' : 'One backbone, ' + n + ' drop lines. Tap the thick backbone or a drop line.'; }
      } else {
        if (cut.size) { bad = true; for (let i = 0; i < n; i++) isolated.push(i); msg = 'In a simple (one-direction) ring the signal can no longer travel all the way round, so one break can disable the whole network. A dual ring adds a second ring in the opposite direction to survive this.'; }
        else msg = 'The signal passes from device to device in one direction. Tap any cable.';
      }
      return { msg, bad, isolated };
    }
    function draw() {
      layout();
      const L = links();
      const st = status(L);
      S.innerHTML = '';
      L.forEach(l => {
        svg('line', { x1: l.a[0], y1: l.a[1], x2: l.b[0], y2: l.b[1], class: 'link' + (cut.has(l.id) ? ' cut' : ''), style: l.back ? 'stroke-width:6' : '' }, S);
        const h = svg('line', { x1: l.a[0], y1: l.a[1], x2: l.b[0], y2: l.b[1], class: 'hit', tabindex: 0, role: 'button', 'aria-label': 'Cut or repair cable' }, S);
        const tog = () => { cut.has(l.id) ? cut.delete(l.id) : cut.add(l.id); draw(); };
        h.addEventListener('click', tog);
        h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
      });
      if (topo === 'star') {
        const g = svg('g', { class: hubDown ? 'n-off' : 'n-on', style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': 'Fail or repair the hub' }, S);
        svg('rect', { class: 'n-body', x: 152, y: 136, width: 56, height: 28, rx: 5 }, g);
        const t = svg('text', { class: 'n-label', x: 180, y: 154, 'text-anchor': 'middle' }, g); t.textContent = hubDown ? 'FAILED' : 'Hub';
        const tog = () => { hubDown = !hubDown; draw(); };
        g.addEventListener('click', tog);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
      }
      pos.forEach((p, i) => {
        const g = svg('g', { class: st.isolated.includes(i) ? 'n-off' : '' }, S);
        svg('circle', { class: 'n-body', cx: p[0], cy: p[1], r: 16 }, g);
        const t = svg('text', { class: 'n-label', x: p[0], y: p[1] + 4, 'text-anchor': 'middle' }, g); t.textContent = i + 1;
      });
      const f = {
        mesh: [n * (n - 1) / 2, n - 1, 'n(n−1)/2 = ' + n + '×' + (n - 1) + '/2'],
        star: [n, 1, 'n links; hub needs ' + n + ' ports'],
        bus: ['1 + ' + n, 1, '1 backbone + n drop lines'],
        ring: [n, 2, 'n links, 2 per device']
      }[topo];
      $('#t-links').textContent = f[0];
      $('#t-ports').textContent = f[1];
      $('#t-f').textContent = f[2];
      const m = $('#t-msg'); m.textContent = st.msg; m.className = 'msg ' + (st.bad ? 'bad' : 'ok');
    }
    seg($('#topo-mode'), v => { topo = v; cut.clear(); hubDown = false; draw(); });
    $('#topo-n').addEventListener('input', e => { n = +e.target.value; $('#topo-nv').textContent = n; cut.clear(); hubDown = false; draw(); });
    draw();
  })();

  /* ---------- Part 6: WAN store-and-forward ---------- */
  (function () {
    const host = $('#lab-wan'), root = $('svg', host);
    const P = { H1: [32, 230], R1: [95, 200], R2: [150, 150], R3: [210, 90], R4: [230, 210], Rg: [270, 140], Rd: [285, 55], H2: [334, 27] };
    const name = { R1: 'R1 (Surat)', R2: 'R2 (Vadodara)', R3: 'R3 (Jaipur)', R4: 'R4 (Indore)', Rg: 'R5 (Gwalior)', Rd: 'R6 (Delhi)' };
    function build(route, lines, extra) {
      const steps = [{ show: ['pk'].concat(extra.show), cut: extra.cut, at: { pk: P.H1 }, on: ['H1'], caption: 'Meera\'s shop computer sends a stock update to the Delhi godown. It is cut into <b>packets</b>; follow one.' + (extra.intro || '') }];
      for (let k = 1; k < route.length; k++) {
        const r = route[k], last = k === route.length - 1;
        steps.push({
          show: ['pk'].concat(extra.show), cut: extra.cut, at: { pk: P[r] }, on: [r], hot: [lines[k - 1]],
          caption: last
            ? 'Delivered to the godown. The packet was <b>stored, then forwarded</b> ' + (route.length - 2) + ' times on the way.'
            : (k === 1 ? '<b>' + name[r] + '</b> receives the <b>whole</b> packet and stores it. Only then does it read the destination and choose an outgoing line.'
              : '<b>' + name[r] + '</b> receives the complete packet, stores it in memory, and forwards it when the next line is free.') + (extra.notes && extra.notes[k] ? ' ' + extra.notes[k] : '')
        });
      }
      return steps;
    }
    const normal = build(['H1', 'R1', 'R2', 'R3', 'Rd', 'H2'], ['l01', 'l12', 'l23', 'l35', 'l56'], { show: [], cut: [] });
    const broken = build(['H1', 'R1', 'R4', 'Rg', 'Rd', 'H2'], ['l01', 'l14', 'l43', 'l45', 'l56'],
      { show: ['x'], cut: ['l23'], intro: ' Today the Vadodara–Jaipur line is down.', notes: { 1: 'R1 knows the usual path is broken, so it picks the line to Indore instead.' } });
    const st = new Stepper(host, { steps: normal, render: (i, s) => scene(root, s) });
    seg($('#wan-mode'), v => st.setSteps(v === 'ok' ? normal : broken));
  })();
});
