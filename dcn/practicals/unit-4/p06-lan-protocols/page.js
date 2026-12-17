/* Practical 4.6: use of protocols in establishing a LAN */
(function () {
  'use strict';

  /* ---------- core: the DHCP pool model and the protocol explorer data (also used by tools/verify) ---------- */
  const PRINTER = 105;
  /* a link-local address for PC number i (1, 2, ...): 169.254.1.0 to 169.254.254.255 are the usable ones */
  const apipaOf = i => '169.254.' + ((36 + 53 * i) % 254 + 1) + '.' + ((7 + 97 * i) % 254 + 1);
  /* o: { start, end, n, lease (hours), srv: 'on'|'off', ex: 'ex'|'in' } ; start and end are the last byte */
  function pool(o) {
    const start = Math.round(+o.start), end = Math.round(+o.end), n = Math.round(+o.n), lease = +o.lease;
    const r = { size: 0, excluded: 0, usable: 0, leases: [], t1: lease * 0.5, t2: lease * 0.875, err: '' };
    if (!(start >= 2 && start <= 254 && end >= 2 && end <= 254)) r.err = 'Each end of the pool must be from 2 to 254 (.1 is the router, .255 the broadcast address).';
    else if (start > end) r.err = 'The pool starts after it ends. Make the start smaller than the end.';
    if (!(lease > 0)) r.err = r.err || 'The lease must be more than 0 hours.';
    const ok = !r.err && o.srv === 'on';
    if (!r.err) {
      r.size = end - start + 1;
      r.excluded = (o.ex === 'ex' && PRINTER >= start && PRINTER <= end) ? 1 : 0;
      r.usable = r.size - ((PRINTER >= start && PRINTER <= end) ? 1 : 0);
    }
    let next = start;
    for (let i = 1; i <= n; i++) {
      const L = { pc: i, ip: '', apipa: false, declined: '' };
      if (ok && o.ex === 'ex' && next === PRINTER) next++;
      if (ok && next <= end) {
        if (next === PRINTER) { L.declined = '192.168.10.' + PRINTER; next++; }
        if (next <= end) { L.ip = '192.168.10.' + next; next++; }
      }
      if (!L.ip) { L.ip = apipaOf(i); L.apipa = true; }
      r.leases.push(L);
    }
    r.leased = r.leases.filter(l => !l.apipa).length;
    r.noLease = n - r.leased;
    return r;
  }
  /* what one everyday action puts on the wire, in order */
  const LAYERS = { app: ['w3', 'Purple: application layer'], tr: ['w2', 'Orange: transport layer (UDP or TCP)'], net: ['w1', 'Blue: network layer (IP, ICMP)'], link: ['w5', 'Brown: link layer (ARP, Ethernet)'] };
  const ACTS = {
    boot: [
      ['DHCP Discover, Offer, Request, Ack', 'app', 'UDP, ports 68 and 67; Discover and Request broadcast', 'Gets address, mask, gateway, DNS server and lease', 'ipconfig /all · ip addr'],
      ['ARP probe for its own new address', 'link', 'Ethernet broadcast', 'Checks no other host already uses the address', 'arp -a · ip neigh'],
      ['Ethernet frames', 'link', 'the cable and the switch', 'Carry every message above to the next NIC', 'link light · ip link']
    ],
    ping: [
      ['ARP request and reply', 'link', 'Ethernet: broadcast request, unicast reply', 'Finds the MAC address of 192.168.10.12', 'arp -a · ip neigh'],
      ['IP', 'net', 'Ethernet frame, type IPv4', 'Carries the ICMP message from address to address', 'ipconfig · ip addr'],
      ['ICMP echo request and reply', 'net', 'inside IP', 'The ping itself: four requests, four replies', 'ping 192.168.10.12']
    ],
    share: [
      ['ARP request and reply', 'link', 'Ethernet', 'Finds the MAC address of the sharing PC', 'arp -a · ip neigh'],
      ['TCP three-way handshake', 'tr', 'IP', 'Opens a connection to port 445: SYN, SYN-ACK, ACK', 'netstat -an | findstr :445 · ss -tn'],
      ['SMB negotiate, session set-up, tree connect', 'app', 'TCP port 445', 'Agrees the SMB version, checks the user name and password, opens the share', 'net use · smbclient'],
      ['SMB read and write', 'app', 'TCP port 445', 'Lists the folder and copies files', 'net share · smbstatus']
    ],
    name: [
      ['ARP request and reply', 'link', 'Ethernet', 'Finds the MAC of 192.168.10.1, the DNS server and gateway', 'arp -a · ip neigh'],
      ['DNS query and response', 'app', 'UDP port 53', 'Asks for the address of example.com and gets it', 'nslookup example.com'],
      ['ICMP echo request and reply', 'net', 'IP, in frames sent to the gateway MAC', 'The address is outside the LAN, so frames go to the router', 'ping example.com · tracert']
    ]
  };
  const core = { pool, apipaOf, PRINTER, ACTS, LAYERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined') return;
  window.P46 = core;
  if (!window.Cls) return;
  const { svg, $, $$ } = window.Cls;

  /* ---------- shared helpers for the Unit 4 practical guides ---------- */
  const U4 = {
    copies() {
      document.querySelectorAll('pre.code.cmd').forEach(pre => {
        if (pre.dataset.cw) return;
        pre.dataset.cw = '1';
        const bar = document.createElement('div');
        bar.className = 'cmdbar';
        bar.innerHTML = '<button class="tbtn" type="button">Copy</button>';
        pre.parentNode.insertBefore(bar, pre);
        const b = bar.firstChild;
        b.addEventListener('click', () => {
          const txt = pre.textContent;
          const done = ok => { b.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { b.textContent = 'Copy'; }, 1600); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), () => done(false));
          else {
            try { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); const r = document.execCommand && document.execCommand('copy'); t.remove(); done(!!r); } catch (e) { done(false); }
          }
        });
      });
    },
    pmap() {
      document.querySelectorAll('.pmap').forEach(m => {
        const card = m.querySelector('.ucard');
        const ns = Array.from(m.querySelectorAll('.unode'));
        const show = n => {
          ns.forEach(x => x.setAttribute('aria-pressed', x === n ? 'true' : 'false'));
          card.innerHTML = '<span class="tag">Practical ' + n.dataset.n + (n.classList.contains('here') ? ' · this page' : '') + '</span><br><b>' + n.dataset.topic + '</b>' +
            (n.classList.contains('here') ? '' : '<br><a href="' + n.dataset.href + '">Open practical ' + n.dataset.n + '</a>');
        };
        ns.forEach(n => n.addEventListener('click', () => show(n)));
        const here = m.querySelector('.unode.here') || ns[0];
        show(here);
        const tr = m.querySelector('.utrack');
        if (tr && here) tr.scrollLeft = Math.max(0, here.offsetLeft - tr.clientWidth / 2 + 37);
      });
    },
    outx() {
      document.querySelectorAll('.outx').forEach(o => {
        const box = o.querySelector('.xbox');
        const lines = Array.from(o.querySelectorAll('.ln'));
        lines.forEach(l => {
          l.setAttribute('tabindex', '0');
          l.setAttribute('role', 'button');
          const pick = () => {
            lines.forEach(x => x.classList.toggle('on', x === l));
            box.innerHTML = '<b>' + (l.dataset.h || 'This line') + ':</b> ' + l.dataset.x;
          };
          l.addEventListener('click', pick);
          l.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
        });
      });
    },
    checklists() {
      document.querySelectorAll('ol.chk').forEach(ol => {
        const bar = document.querySelector('.chkbar[data-for="' + ol.id + '"]');
        const items = Array.from(ol.children);
        const upd = () => {
          const n = items.filter(li => li.querySelector('input.tick').checked).length;
          items.forEach(li => li.classList.toggle('done', li.querySelector('input.tick').checked));
          if (bar) {
            bar.querySelector('.fill').style.width = (n / items.length * 100) + '%';
            bar.querySelector('.n').textContent = n + ' / ' + items.length + ' steps done' + (n === items.length ? ': procedure complete' : '');
          }
        };
        items.forEach(li => li.querySelector('input.tick').addEventListener('change', upd));
        upd();
      });
    },
    ostabs() {
      document.querySelectorAll('.ostabs').forEach(t => {
        const grp = t.dataset.group;
        const panes = Array.from(document.querySelectorAll('.osp[data-group="' + grp + '"]'));
        Cls.seg(t, v => panes.forEach(p => p.classList.toggle('on', p.dataset.os === v)))(t.querySelector('button').dataset.v);
      });
    },
    init() { this.copies(); this.pmap(); this.outx(); this.checklists(); this.ostabs(); }
  };
  const keyHtml = k => k.map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');

  /* ---------- scroll scene: DHCP in four messages ---------- */
  const NODES = [
    { n: 'New PC', x: 8, y: 14, end: [63, 58], port: [162, 110] },
    { n: 'Router + DHCP', x: 242, y: 14, end: [297, 58], port: [206, 110], ip: '192.168.10.1/24' },
    { n: 'PC 2', x: 125, y: 184, end: [180, 184], port: [183, 144], ip: '192.168.10.12/24' }
  ];
  const DV = $('#dhsv');
  svg('rect', { class: 'floor', x: 4, y: 4, width: 352, height: 252, rx: 14 }, DV);
  const cabG = svg('g', {}, DV), msgG = svg('g', {}, DV);
  const swG = svg('g', {}, DV);
  svg('rect', { class: 'n-body', x: 150, y: 110, width: 66, height: 34, rx: 6 }, swG);
  svg('text', { class: 'n-label', x: 183, y: 131, 'text-anchor': 'middle' }, swG).textContent = 'Switch';
  const nodeG = NODES.map(p => {
    const g = svg('g', {}, DV);
    svg('rect', { class: 'n-body', x: p.x, y: p.y, width: 110, height: 44, rx: 7 }, g);
    svg('text', { class: 'n-label', x: p.x + 55, y: p.y + 16, 'text-anchor': 'middle' }, g).textContent = p.n;
    return g;
  });
  const dyn = svg('g', {}, DV);
  const KC = ['wbase', 'Grey: straight cables to the switch'];
  /* m: [[colour 1..5, [node indexes]]] ; ip0: the new PC's label and its state ; srv: 'off' crosses out the server */
  const DS = [
    { ip0: ['0.0.0.0', ''], hl: [0], c: 'New PC: address <b>0.0.0.0</b>', cap: 'IPv4: Obtain an IP address automatically', key: [KC, ['signal', 'Blue outline: the new PC, with no address yet']] },
    { ip0: ['0.0.0.0', ''], hl: [0], c: 'First message goes <b>where?</b>', cap: 'Who can the PC ask, with no address?', key: [KC, ['signal', 'Blue outline: the new PC']] },
    { ip0: ['0.0.0.0', ''], hl: [0], m: [[1, [0, 1, 2]]], c: '1. <b>Discover</b>, broadcast', cap: '0.0.0.0:68 to 255.255.255.255:67', cap2: 'frame to FF-FF-FF-FF-FF-FF, flooded by the switch', key: [KC, ['w1', 'Blue: DHCP Discover, broadcast to every port']] },
    { ip0: ['0.0.0.0', ''], hl: [0, 1], m: [[2, [1, 0]]], c: '2. <b>Offer</b> from the server', cap: 'Offer: 192.168.10.101, mask /24, gateway and DNS .1, 24 h', key: [KC, ['w2', 'Orange: DHCP Offer, server to the new PC']] },
    { ip0: ['0.0.0.0', ''], hl: [0], m: [[3, [0, 1, 2]]], c: '3. <b>Request</b>, broadcast again', cap: 'Request: I take 192.168.10.101 from server 192.168.10.1', cap2: 'broadcast, so every server hears which offer was taken', key: [KC, ['w3', 'Purple dashes: DHCP Request, broadcast to every port']] },
    { ip0: ['192.168.10.101/24', 'goodip'], hl: [0, 1], m: [[4, [1, 0]]], c: '4. <b style="color:var(--ok)">Ack</b>: address in use', cap: 'Ack: lease recorded for the PC\'s MAC address', key: [KC, ['w4', 'Pink: DHCP Ack, server to the new PC'], ['ok', 'Green: the leased address']] },
    { ip0: ['192.168.10.101/24', 'goodip'], hl: [0], m: [[5, [0, 1, 2]]], c: 'ARP probe: <b>no answer</b>, address is free', cap: 'ARP: who has 192.168.10.101? (no reply)', key: [KC, ['w5', 'Brown: ARP probe for its own new address, broadcast'], ['ok', 'Green: the leased address']] },
    { ip0: ['192.168.10.101/24', 'goodip'], hl: [0, 1], m: [[3, [0, 1]], [4, [1, 0]]], c: 'T1 = 12 h: <b>renew</b> by unicast', cap: '12 hours later: Request to 192.168.10.1, Ack back', cap2: 'unicast: PC 2 sees nothing', key: [KC, ['w3', 'Purple dashes: Request, unicast to the server'], ['w4', 'Pink: Ack, a new 24-hour lease']] },
    { ip0: ['0.0.0.0', ''], srv: 'off', hl: [0], m: [[1, [0, 2]]], name: 'Another new PC', c: 'Server off: <b>?</b>', cap: 'Discover after Discover, and no Offer comes', key: [KC, ['w1', 'Blue: DHCP Discover, broadcast'], ['bad', 'Red: the DHCP server is switched off']] },
    { ip0: ['169.254.37.8/16', 'badip'], srv: 'off', hl: [0], c: '<b style="color:var(--bad)">169.254.37.8</b>: DHCP failed', cap: 'link-local address: reaches no 192.168.10.x host', key: [KC, ['bad', 'Red: server off, and the self-made 169.254 address']] }
  ];
  function dhRender(i) {
    const st = DS[i];
    [cabG, msgG, dyn].forEach(g => { while (g.firstChild) g.removeChild(g.firstChild); });
    NODES.forEach((p, k) => {
      const dead = st.srv === 'off' && k === 1;
      svg('line', { class: 'link ' + (dead ? 'dead' : 'wb'), x1: p.end[0], y1: p.end[1], x2: p.port[0], y2: p.port[1] }, cabG);
      nodeG[k].setAttribute('class', dead ? 'n-bad' : ((st.hl || []).includes(k) ? 'hl' : ''));
      if (k === 0) {
        svg('text', { class: 'iplab' + (st.ip0[1] ? ' ' + st.ip0[1] : ''), x: p.x + 55, y: p.y + 33, 'text-anchor': 'middle' }, dyn).textContent = st.ip0[0];
        nodeG[0].querySelector('.n-label').textContent = st.name || p.n;
      } else svg('text', { class: 'iplab', x: p.x + 55, y: p.y + 33, 'text-anchor': 'middle' }, dyn).textContent = dead ? 'switched off' : p.ip;
    });
    (st.m || []).forEach(([w, who], j) => who.forEach(k => {
      const p = NODES[k], dx = p.port[0] - p.end[0], dy = p.port[1] - p.end[1], len = Math.hypot(dx, dy);
      const f = st.m.length > 1 ? (j ? 4 : -4) / len : 0, ox = -dy * f, oy = dx * f;
      svg('line', { class: 'msgline ml' + w, x1: p.end[0] + ox, y1: p.end[1] + oy, x2: p.port[0] + ox, y2: p.port[1] + oy }, msgG);
    }));
    if (st.srv === 'off') {
      svg('line', { class: 'link dead', x1: 244, y1: 74, x2: 264, y2: 94 }, dyn);
      svg('line', { class: 'link dead', x1: 264, y1: 74, x2: 244, y2: 94 }, dyn);
    }
    if (st.cap) svg('text', { class: 'n-small', x: 180, y: 239 + (st.cap2 ? 0 : 7), 'text-anchor': 'middle' }, dyn).textContent = st.cap;
    if (st.cap2) svg('text', { class: 'n-small', x: 180, y: 251, 'text-anchor': 'middle' }, dyn).textContent = st.cap2;
    $('#dh-count').innerHTML = st.c;
    $('#dh-key').innerHTML = keyHtml(st.key);
  }
  dhRender(0);
  Path.scrolly($('#dhcp-scrolly'), i => dhRender(i));
  window.P46.render = dhRender; window.P46.steps = DS.length;

  /* ---------- lab: DHCP pool ---------- */
  const st = { srv: 'on', ex: 'ex' };
  const hrs = h => (Math.round(h * 100) / 100) + ' h';
  function poolDraw() {
    const n = +$('#d-n').value;
    $('#d-nv').textContent = n;
    const r = pool({ start: $('#d-start').value, end: $('#d-end').value, lease: $('#d-lease').value, n, srv: st.srv, ex: st.ex });
    const msg = $('#d-msg');
    if (r.err) {
      $('#d-out').innerHTML = '<div><dt>Pool</dt><dd>?</dd></div>';
      $('#d-list').innerHTML = '';
      msg.className = 'msg bad'; msg.textContent = r.err;
      $('#d-key').innerHTML = keyHtml([['bad', 'Red: the pool settings are not valid']]);
      window.P46.last = r;
      return r;
    }
    $('#d-out').innerHTML = [['Pool size', r.size], ['Free for PCs', st.srv === 'on' ? r.usable : 0], ['Leased', r.leased], ['No lease (169.254)', r.noLease], ['Renew at T1', hrs(r.t1)], ['Rebind at T2', hrs(r.t2)]]
      .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('');
    $('#d-list').innerHTML = r.leases.map(l => '<li class="' + (l.apipa ? 'apipa' : (l.declined ? 'decl' : '')) + '"><b>PC ' + l.pc + '</b>' + l.ip + (l.declined ? '<br>declined ' + l.declined : '') + '</li>').join('');
    const k = [['ok', 'Green edge: leased from the pool']];
    if (r.leases.some(l => l.declined)) k.push(['bad', 'Red edge, white tile: declined an address the printer already had']);
    if (r.noLease) k.push(['bad', 'Red tile: no lease, so a 169.254 address']);
    $('#d-key').innerHTML = keyHtml(k);
    const dec = r.leases.find(l => l.declined);
    if (st.srv === 'off') { msg.className = 'msg bad'; msg.innerHTML = 'No DHCP server: every PC gave itself a 169.254 address and none can reach 192.168.10.1.'; }
    else if (r.noLease) { msg.className = 'msg bad'; msg.innerHTML = 'The pool has only ' + r.usable + ' free addresses for ' + n + ' PCs: <b>' + r.noLease + '</b> PC' + (r.noLease > 1 ? 's get' : ' gets') + ' no Offer and fall' + (r.noLease > 1 ? '' : 's') + ' back to 169.254. Make the pool bigger.'; }
    else if (dec) { msg.className = 'msg bad'; msg.innerHTML = 'PC ' + dec.pc + ' was offered ' + dec.declined + ', found the printer already there with its ARP probe, sent a <b>Decline</b> and got ' + dec.ip + ' instead. Exclude static addresses from the pool.'; }
    else { msg.className = 'msg ok'; msg.innerHTML = 'All ' + n + ' PCs leased an address' + (r.excluded ? ', and the printer\'s .105 was skipped' : '') + '. They renew after ' + hrs(r.t1) + '.'; }
    window.P46.last = r;
    return r;
  }
  ['#d-start', '#d-end', '#d-lease', '#d-n'].forEach(s => $(s).addEventListener('input', poolDraw));
  Cls.seg($('#d-srv'), v => { st.srv = v; poolDraw(); })('on');
  Cls.seg($('#d-ex'), v => { st.ex = v; poolDraw(); })('ex');
  window.P46.poolDraw = poolDraw;

  /* ---------- lab: which protocols does one action use ---------- */
  Cls.seg($('#p-act'), v => {
    const rows = ACTS[v];
    $('#p-rows').innerHTML = rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + r[0] + '</b></td><td><span class="lay" style="--c:var(--' + LAYERS[r[1]][0] + ')">' + LAYERS[r[1]][1].split(': ')[1] + '</span></td><td>' + r[2] + '</td><td>' + r[3] + '</td><td><code>' + r[4] + '</code></td></tr>').join('');
    const used = Object.keys(LAYERS).filter(k => rows.some(r => r[1] === k));
    $('#p-key').innerHTML = keyHtml(used.map(k => LAYERS[k]));
  })('boot');

  U4.init();
})();
