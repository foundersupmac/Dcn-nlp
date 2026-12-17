/* Practical 4.7: troubleshooting of networks */
(function () {
  'use strict';

  /* ---------- core: a small shop network with one hidden fault (also used by tools/verify) ---------- */
  const NET = {
    me: '192.168.10.11', peer: '192.168.10.12', router: '192.168.10.1', out: '203.0.113.10', name: 'example.com', nameIp: '203.0.113.80',
    apipa: '169.254.37.8', meMac: '00-00-5e-00-53-11', peerMac: '00-00-5e-00-53-12', rMac: '00-00-5e-00-53-01'
  };
  const BASE = { link: 1, nic: 1, dhcp: 1, stat: 0, gw: '192.168.10.1', dns: '192.168.10.1', fw: 0, router: 1, wan: 1 };
  /* the fault tickets: what the user says, the hidden fault, and the fix */
  const SCN = [
    { id: 'ok', t: 'Practice: a healthy network', say: 'Nothing is wrong. Run every test once and note what normal output looks like.', cfg: {}, fault: 'none',
      fix: 'Keep these outputs in your record book as the baseline. A fault shows up as a difference from them.' },
    { id: 'cable', t: 'Ticket 1', say: 'Counter1: "No network at all since the cleaner moved my desk."', cfg: { link: 0 }, fault: 'phys',
      fix: 'The cable was pulled out of the wall socket. Plug it in (or replace it), check the link light, then run ping again.' },
    { id: 'dhcp', t: 'Ticket 2', say: 'Counter1: "The PC says No Internet, and I cannot open the billing share either."', cfg: { dhcp: 0 }, fault: 'dhcp',
      fix: 'The router\'s DHCP server was switched off, so the PC gave itself 169.254.37.8. Turn DHCP back on, then ipconfig /release and ipconfig /renew.' },
    { id: 'gw', t: 'Ticket 3', say: 'Counter1: "I can open the billing share and print, but no website opens."', cfg: { gw: '192.168.10.254', stat: 1 }, fault: 'gw',
      fix: 'Someone typed static settings with the gateway 192.168.10.254, but the router is 192.168.10.1. Correct the gateway, or set the PC back to Obtain an IP address automatically.' },
    { id: 'dns', t: 'Ticket 4', say: 'Counter1: "Websites do not open by name, but the card machine that uses an IP address works."', cfg: { dns: '192.168.10.53' }, fault: 'dns',
      fix: 'The DNS server was set to 192.168.10.53, where no server runs. Set it to 192.168.10.1 (or obtain it automatically), then ipconfig /flushdns.' },
    { id: 'fw', t: 'Ticket 5', say: 'Counter1: "I cannot ping the billing PC, but its shared folder opens fine."', cfg: { fw: 1 }, fault: 'fw',
      fix: 'The billing PC\'s firewall blocks ICMP echo requests. Nothing is broken. Allow "File and Printer Sharing (Echo Request)" there if you need ping.' },
    { id: 'nic', t: 'Ticket 6', say: 'Counter1: "Someone cleaned up my settings yesterday. Now there is no network."', cfg: { nic: 0 }, fault: 'nic',
      fix: 'The Ethernet adapter was disabled. Enable it in ncpa.cpl (or Device Manager). If it is missing there, reinstall the driver (Practical 4.8).' },
    { id: 'router', t: 'Ticket 7', say: 'Every PC: "The billing share works, but there is no internet anywhere."', cfg: { router: 0 }, fault: 'router',
      fix: 'The router was switched off at the plug. Switch it on, wait for it to start, then test again from one PC.' },
    { id: 'wan', t: 'Ticket 8', say: 'Every PC: "The internet stopped at 11 am. The LAN works."', cfg: { wan: 0 }, fault: 'wan',
      fix: 'The router answers, but nothing beyond it does: the internet line is down. Check the router\'s WAN light and call the service provider.' }
  ];
  const DIAG = [
    ['phys', 'Cable or switch port'], ['nic', 'NIC disabled or driver missing'], ['dhcp', 'No DHCP lease'], ['gw', 'Wrong default gateway setting'],
    ['dns', 'Wrong DNS server setting'], ['fw', 'Firewall on the other PC'], ['router', 'Router is down'], ['wan', 'Internet line is down'], ['none', 'No fault']
  ];
  const TESTS = [
    ['link', 'Link light', 'Look at the port lights'], ['ipconfig', 'ipconfig /all', 'ipconfig /all'], ['lo', 'ping 127.0.0.1', 'ping 127.0.0.1'],
    ['self', 'ping own address', 'ping (your own IPv4 address)'], ['peer', 'ping neighbour', 'ping 192.168.10.12'], ['arp', 'arp -a', 'arp -a'],
    ['gw', 'ping gateway', 'ping (the Default Gateway in ipconfig)'], ['out', 'ping outside IP', 'ping 203.0.113.10'],
    ['ns', 'nslookup', 'nslookup example.com'], ['name', 'ping by name', 'ping example.com']
  ];
  const scn = id => SCN.find(s => s.id === id);
  const cfgOf = id => Object.assign({}, BASE, scn(id).cfg);
  const ipn = s => s.split('.').reduce((a, x) => a * 256 + (+x), 0);
  const sameNet = (a, b, p) => Math.floor(ipn(a) / Math.pow(2, 32 - p)) === Math.floor(ipn(b) / Math.pow(2, 32 - p));
  /* the PC's address settings as ipconfig would show them */
  function addr(c) {
    if (!c.nic || !c.link) return null;
    if (!c.dhcp) return { ip: NET.apipa, p: 16, mask: '255.255.0.0', gw: '', dns: '' };
    return { ip: NET.me, p: 24, mask: '255.255.255.0', gw: c.gw, dns: c.dns };
  }
  const alive = (c, h) => h === NET.peer || (h === NET.router && !!c.router);
  /* what happens to one ICMP echo request: reply | timeout | unreach (ARP for the next hop failed) | fail (cannot send at all) */
  function reach(c, dst) {
    if (/^127\./.test(dst)) return { r: 'reply', ttl: 128, ms: 0 };
    const A = addr(c);
    if (!A) return { r: 'fail' };
    if (dst === A.ip) return { r: 'reply', ttl: 128, ms: 0 };
    let hop;
    if (sameNet(A.ip, dst, A.p)) hop = dst;
    else if (A.gw && sameNet(A.ip, A.gw, A.p)) hop = A.gw;
    else return { r: 'fail' };
    if (!alive(c, hop)) return { r: 'unreach', from: A.ip };
    if (hop === dst) {
      if (dst === NET.peer && c.fw) return { r: 'timeout' };
      return { r: 'reply', ttl: dst === NET.router ? 64 : 128, ms: 0 };
    }
    if (!c.wan) return { r: 'timeout' };
    return { r: 'reply', ttl: 52, ms: 24 };
  }
  /* a DNS lookup for example.com: ok | servfail | timeout | noserver */
  function lookup(c) {
    const A = addr(c);
    if (!A || !A.dns) return 'noserver';
    const r = reach(Object.assign({}, c, { fw: 0 }), A.dns);
    if (r.r !== 'reply') return r.r === 'fail' ? 'noserver' : 'timeout';
    if (A.dns === NET.router) return c.wan ? 'ok' : 'servfail';
    return 'ok';
  }
  function pingText(dst, r, shown) {
    const head = 'Pinging ' + (shown ? shown + ' [' + dst + ']' : dst) + ' with 32 bytes of data:';
    let lines, rec;
    if (r.r === 'reply') { lines = 'Reply from ' + dst + ': bytes=32 time' + (r.ms ? '=' + r.ms + 'ms' : '<1ms') + ' TTL=' + r.ttl; rec = 4; }
    else if (r.r === 'unreach') { lines = 'Reply from ' + r.from + ': Destination host unreachable.'; rec = 4; }
    else if (r.r === 'timeout') { lines = 'Request timed out.'; rec = 0; }
    else { lines = 'PING: transmit failed. General failure.'; rec = 0; }
    const lost = 4 - rec;
    let t = head + '\n' + [lines, lines, lines, lines].join('\n') + '\n\nPing statistics for ' + dst + ':\n    Packets: Sent = 4, Received = ' + rec + ', Lost = ' + lost + ' (' + (lost * 25) + '% loss),';
    if (r.r === 'reply') t += '\nApproximate round trip times in milli-seconds:\n    Minimum = ' + r.ms + 'ms, Maximum = ' + r.ms + 'ms, Average = ' + r.ms + 'ms';
    return t;
  }
  function ipconfigText(c) {
    let t = 'Windows IP Configuration\n\n   Host Name . . . . . . . . . . . . : COUNTER1\n';
    if (!c.nic) return t + '\n(no Ethernet adapter is listed)';
    t += '\nEthernet adapter Ethernet:\n\n';
    if (!c.link) return t + '   Media State . . . . . . . . . . . : Media disconnected\n   Description . . . . . . . . . . . : Realtek PCIe GbE Family Controller\n   Physical Address. . . . . . . . . : ' + NET.meMac.toUpperCase();
    const A = addr(c);
    t += '   Description . . . . . . . . . . . : Realtek PCIe GbE Family Controller\n   Physical Address. . . . . . . . . : ' + NET.meMac.toUpperCase() + '\n   DHCP Enabled. . . . . . . . . . . : ' + (c.stat ? 'No' : 'Yes') + '\n';
    if (!c.dhcp) return t + '   Autoconfiguration IPv4 Address. . : ' + A.ip + '(Preferred)\n   Subnet Mask . . . . . . . . . . . : ' + A.mask + '\n   Default Gateway . . . . . . . . . :\n   DNS Servers . . . . . . . . . . . :';
    return t + '   IPv4 Address. . . . . . . . . . . : ' + A.ip + '(Preferred)\n   Subnet Mask . . . . . . . . . . . : ' + A.mask + '\n   Default Gateway . . . . . . . . . : ' + A.gw + (c.stat ? '' : '\n   DHCP Server . . . . . . . . . . . : 192.168.10.1') + '\n   DNS Servers . . . . . . . . . . . : ' + A.dns;
  }
  function arpText(c) {
    const A = addr(c);
    if (!A) return 'No ARP Entries Found.';
    const rows = [];
    if (A.p === 24) {
      if (c.router) rows.push([NET.router, NET.rMac]);
      rows.push([NET.peer, NET.peerMac]);
      rows.push(['192.168.10.255', 'ff-ff-ff-ff-ff-ff', 'static']);
    } else rows.push(['169.254.255.255', 'ff-ff-ff-ff-ff-ff', 'static']);
    rows.push(['224.0.0.22', '01-00-5e-00-00-16', 'static']);
    const pad = (s, n) => s + ' '.repeat(Math.max(1, n - s.length));
    return 'Interface: ' + A.ip + ' --- 0x5\n  Internet Address      Physical Address      Type\n' + rows.map(r => '  ' + pad(r[0], 22) + pad(r[1], 22) + (r[2] || 'dynamic')).join('\n');
  }
  function nslookupText(c) {
    const A = addr(c), L = lookup(c);
    if (L === 'noserver') return '*** Default servers are not available\nServer:  UnKnown\nAddress:  127.0.0.1\n\n*** UnKnown can\'t find example.com: No response from server';
    const head = 'Server:  UnKnown\nAddress:  ' + A.dns + '\n\n';
    if (L === 'timeout') return 'DNS request timed out.\n    timeout was 2 seconds.\n' + head + 'DNS request timed out.\n    timeout was 2 seconds.\n*** Request to UnKnown timed-out';
    if (L === 'servfail') return head + '*** UnKnown can\'t find example.com: Server failed';
    return head + 'Non-authoritative answer:\nName:    example.com\nAddress:  ' + NET.nameIp;
  }
  /* run one test in one scenario. seg: which links a result proves (ok) or puts under suspicion (bad):
     a = Counter1 to switch, b = switch to Billing PC, c = switch to router, d = router to the internet */
  function run(id, test) {
    const c = cfgOf(id), A = addr(c);
    const ping = (dst, segs, shown) => { const r = reach(c, dst); return { out: pingText(dst, r, shown), ok: r.r === 'reply', res: r.r, segs }; };
    switch (test) {
      case 'link': {
        const on = c.nic && c.link;
        return { out: on ? 'The light on the PC\'s network port and on switch port 1 is ON (green, blinking with traffic).' : 'The light on the PC\'s network port and on switch port 1 is OFF.', ok: !!on, res: on ? 'on' : 'off', segs: 'a' };
      }
      case 'ipconfig': return { out: ipconfigText(c), ok: !!A && !!c.dhcp, res: !c.nic ? 'noadapter' : !c.link ? 'media' : !c.dhcp ? 'apipa' : 'ip', segs: '' };
      case 'lo': return ping('127.0.0.1', '');
      case 'self': return ping(A ? A.ip : NET.me, '');
      case 'peer': return ping(NET.peer, 'ab');
      case 'arp': { const t = arpText(c); return { out: t, ok: t.includes(NET.peer), res: t.includes(NET.peer) ? 'entries' : 'none', segs: '' }; }
      case 'gw':
        if (!A || !A.gw) return { out: 'ipconfig shows no Default Gateway, so there is nothing to ping. That is itself a clue.', ok: false, res: 'nogw', segs: '' };
        return ping(A.gw, 'ac');
      case 'out': return ping(NET.out, 'acd');
      case 'ns': { const L = lookup(c); return { out: nslookupText(c), ok: L === 'ok', res: L, segs: L === 'noserver' ? '' : 'acd' }; }
      case 'name': {
        if (lookup(c) !== 'ok') return { out: 'Ping request could not find host example.com. Please check the name and try again.', ok: false, res: 'noname', segs: '' };
        return ping(NET.nameIp, 'acd', 'example.com');
      }
    }
    return null;
  }
  /* what a result proves about each link: proven links turn green, links on a failed path become suspects */
  function evidence(res, test, segs) {
    const out = { ok: [], bad: [] };
    if (!segs) return out;
    const S = segs.split('');
    if (test === 'ns') {
      if (res === 'ok') out.ok = S;
      else if (res === 'servfail') { out.ok = ['a', 'c']; out.bad = ['d']; }
      else out.bad = ['a', 'c'];
      return out;
    }
    if (res === 'reply' || res === 'on') out.ok = S;
    else if (res === 'timeout' && test === 'peer') out.bad = ['b'];
    else if (res !== 'fail') out.bad = S;
    return out;
  }
  const core = { NET, BASE, SCN, DIAG, TESTS, cfgOf, addr, reach, lookup, run, evidence, sameNet };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined') return;
  window.P47 = core;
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
  const keyHtml = k => k.map(([c, t, dash]) => '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');

  /* ---------- the network drawing, shared by the scene and the lab ---------- */
  const BOX = {
    pc: { x: 8, y: 20, w: 100, h: 42, n: 'Counter1', s: '192.168.10.11' },
    peer: { x: 8, y: 148, w: 100, h: 42, n: 'Billing PC', s: '192.168.10.12' },
    sw: { x: 140, y: 88, w: 64, h: 34, n: 'Switch', s: '' },
    rt: { x: 238, y: 20, w: 112, h: 42, n: 'Shop-R1', s: '192.168.10.1' },
    net: { x: 238, y: 148, w: 112, h: 42, n: 'Internet', s: '203.0.113.10' }
  };
  const WIRES = { a: [108, 41, 140, 96], b: [108, 169, 140, 114], c: [204, 96, 238, 41], d: [294, 62, 294, 148] };
  const WNAME = { a: 'Counter1 to switch', b: 'switch to Billing PC', c: 'switch to router', d: 'router to the internet' };
  function netDraw(host) {
    svg('rect', { class: 'floor', x: 2, y: 2, width: 356, height: 216, rx: 14 }, host);
    const wires = {}, nodes = {};
    Object.keys(WIRES).forEach(k => { const w = WIRES[k]; wires[k] = svg('line', { x1: w[0], y1: w[1], x2: w[2], y2: w[3], class: 'link wb' }, host); });
    Object.keys(BOX).forEach(k => {
      const b = BOX[k], g = svg('g', {}, host);
      svg('rect', { class: 'n-body', x: b.x, y: b.y, width: b.w, height: b.h, rx: 7 }, g);
      svg('text', { class: 'n-label', x: b.x + b.w / 2, y: b.y + (b.s ? 17 : 21), 'text-anchor': 'middle' }, g).textContent = b.n;
      if (b.s) nodes[k + 't'] = svg('text', { class: 'iplab', x: b.x + b.w / 2, y: b.y + 33, 'text-anchor': 'middle' }, g);
      if (b.s) nodes[k + 't'].textContent = b.s;
      nodes[k] = g;
    });
    const cap = svg('text', { class: 'n-small', x: 180, y: 211, 'text-anchor': 'middle' }, host);
    /* st: { ok: [wires], bad: [wires], hot: [wires], good: [nodes], badn: [nodes], pcip: [text, cls], cap } */
    return st => {
      Object.keys(wires).forEach(k => {
        const cls = (st.ok || []).includes(k) ? 'link good' : (st.bad || []).includes(k) ? 'link dead' : (st.hot || []).includes(k) ? 'link hot' : 'link wb';
        wires[k].setAttribute('class', cls);
      });
      Object.keys(BOX).forEach(k => nodes[k].setAttribute('class', (st.badn || []).includes(k) ? 'n-bad' : (st.good || []).includes(k) ? 'n-good' : ''));
      const ip = st.pcip || ['192.168.10.11', ''];
      nodes.pct.textContent = ip[0];
      nodes.pct.setAttribute('class', 'iplab' + (ip[1] ? ' ' + ip[1] : ''));
      cap.textContent = st.cap || '';
    };
  }
  const KG = ['wbase', 'Grey: not tested yet'], KOK = ['ok', 'Green: a test proved this link works'], KBAD = ['bad', 'Red dashes: a test through here failed, and nothing has proved it works', 1];

  /* ---------- scroll scene: the checklist on Ticket 3 ---------- */
  const SV = $('#tssv');
  const sceneDraw = netDraw(SV);
  const TS = [
    { c: 'Ticket: <b>no website opens</b>', st: { cap: 'Start at the bottom layer and climb' }, key: [KG] },
    { c: 'Layer 1: link light <b style="color:var(--ok)">on</b>', st: { ok: ['a'], cap: 'Port lights on: cable and NIC have a link' }, key: [KG, KOK] },
    { c: 'ipconfig: address, mask, gateway, DNS', st: { ok: ['a'], pcip: ['.11/24 gw .254', ''], cap: 'Write down all four. Do they look right?' }, key: [KG, KOK] },
    { c: 'ping 127.0.0.1: TCP/IP works', st: { ok: ['a'], good: ['pc'], pcip: ['.11/24 gw .254', ''], cap: 'Reply from 127.0.0.1: the PC\'s own stack is fine' }, key: [KG, KOK, ['ok', 'Green box: this device passed its own test']] },
    { c: 'ping neighbour: <b style="color:var(--ok)">4 replies</b>', st: { ok: ['a', 'b'], good: ['pc', 'peer'], pcip: ['.11/24 gw .254', ''], cap: 'Reply from 192.168.10.12: the LAN works' }, key: [KG, KOK] },
    { c: 'ping the gateway: <b>?</b>', st: { ok: ['a', 'b'], hot: ['c'], good: ['pc', 'peer'], pcip: ['.11/24 gw .254', ''], cap: 'ping 192.168.10.254 (the gateway in ipconfig)' }, key: [KG, KOK, ['signal', 'Blue: the path of the next ping']] },
    { c: 'Gateway: <b style="color:var(--bad)">host unreachable</b>', st: { ok: ['a', 'b'], bad: ['c'], good: ['pc', 'peer'], pcip: ['.11/24 gw .254', ''], cap: 'Reply from 192.168.10.11: Destination host unreachable' }, key: [KG, KOK, KBAD] },
    { c: 'ping 192.168.10.1: <b style="color:var(--ok)">replies</b>', st: { ok: ['a', 'b', 'c'], good: ['pc', 'peer', 'rt'], pcip: ['gw .254 is wrong', 'badip'], cap: 'The router is fine at .1. The setting points to .254' }, key: [KG, KOK, ['bad', 'Red text: the wrong setting, found']] },
    { c: 'Fixed: gateway .1, <b style="color:var(--ok)">all green</b>', st: { ok: ['a', 'b', 'c', 'd'], good: ['pc', 'peer', 'rt', 'net'], pcip: ['.11/24 gw .1', 'goodip'], cap: 'ping 203.0.113.10 and nslookup example.com both work' }, key: [KOK, ['ok', 'Green text: the corrected setting']] }
  ];
  function tsRender(i) {
    const s = TS[i];
    sceneDraw(s.st);
    $('#ts-count').innerHTML = s.c;
    $('#ts-key').innerHTML = keyHtml(s.key);
  }
  tsRender(0);
  Path.scrolly($('#ts-scrolly'), i => tsRender(i));
  window.P47.render = tsRender; window.P47.steps = TS.length;

  /* ---------- lab: fault-finding tickets ---------- */
  const LV = $('#fxsv');
  const labDraw = netDraw(LV);
  const L = { id: 'cable', ran: [], ok: [], bad: [], answered: false };
  const sel = $('#fx-scn');
  sel.innerHTML = SCN.map(s => '<option value="' + s.id + '">' + s.t + '</option>').join('');
  $('#fx-tests').innerHTML = TESTS.map(t => '<button type="button" class="tbtn" data-t="' + t[0] + '">' + t[1] + '</button>').join('');
  $('#fx-diag').innerHTML = DIAG.map(d => '<button type="button" class="tbtn" data-d="' + d[0] + '">' + d[1] + '</button>').join('');
  function labShow() {
    labDraw({ ok: L.ok, bad: L.bad.filter(x => !L.ok.includes(x)), pcip: L.pcip || ['192.168.10.11', ''] });
    const k = [KG];
    if (L.ok.length) k.push(KOK);
    if (L.bad.some(x => !L.ok.includes(x))) k.push(KBAD);
    $('#fx-key').innerHTML = keyHtml(k);
    $('#fx-n').textContent = L.ran.length + (L.ran.length === 1 ? ' test run' : ' tests run');
  }
  function labReset(id) {
    Object.assign(L, { id, ran: [], ok: [], bad: [], answered: false, pcip: null });
    $('#fx-say').textContent = scn(id).say;
    $('#fx-out').textContent = 'Pick a test. Start at the bottom of the checklist: the link light.';
    $('#fx-msg').className = 'msg'; $('#fx-msg').textContent = '';
    $$('#fx-tests button').forEach(b => b.classList.remove('done-ok', 'done-bad'));
    $$('#fx-diag button').forEach(b => b.classList.remove('right', 'wrong'));
    labShow();
  }
  function labRun(t) {
    const r = run(L.id, t);
    const cmd = TESTS.find(x => x[0] === t)[2];
    $('#fx-out').textContent = (t === 'link' ? '' : 'C:\\> ' + cmd + '\n') + r.out;
    if (!L.ran.includes(t)) L.ran.push(t);
    const e = evidence(r.res, t, r.segs);
    e.ok.forEach(x => { if (!L.ok.includes(x)) L.ok.push(x); });
    e.bad.forEach(x => { if (!L.bad.includes(x)) L.bad.push(x); });
    if (t === 'ipconfig') { const A = addr(cfgOf(L.id)); L.pcip = A ? [A.ip, A.p === 16 ? 'badip' : ''] : ['no address', 'badip']; }
    const b = $('#fx-tests [data-t="' + t + '"]');
    b.classList.remove('done-ok', 'done-bad'); b.classList.add(r.ok ? 'done-ok' : 'done-bad');
    labShow();
    return r;
  }
  function labDiag(d) {
    const s = scn(L.id), right = d === s.fault, msg = $('#fx-msg');
    $$('#fx-diag button').forEach(b => b.classList.toggle(right ? 'right' : 'wrong', b.dataset.d === d));
    if (right) {
      msg.className = 'msg ok';
      msg.innerHTML = 'Right, after ' + L.ran.length + (L.ran.length === 1 ? ' test' : ' tests') + '. ' + s.fix;
      L.answered = true;
    } else {
      msg.className = 'msg bad';
      msg.innerHTML = L.ran.length < 3 ? 'Not yet. Run more tests first: climb the checklist until one fails, then compare it with the test just below it.' : 'Not this one. Find the first test that failed, and ask what the test just below it proved. Then read ipconfig again.';
    }
    return right;
  }
  sel.addEventListener('change', () => labReset(sel.value));
  $('#fx-tests').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) labRun(b.dataset.t); });
  $('#fx-diag').addEventListener('click', e => { const b = e.target.closest('button[data-d]'); if (b) labDiag(b.dataset.d); });
  $('#fx-reset').addEventListener('click', () => labReset(sel.value));
  sel.value = 'cable';
  labReset('cable');
  window.P47.lab = { run: labRun, diag: labDiag, reset: id => { sel.value = id; labReset(id); }, state: L };

  U4.init();
})();
