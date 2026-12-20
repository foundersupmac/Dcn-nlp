/* Practical 4.12: communication between devices in Packet Tracer.
   A small teaching model of two LANs joined by a router (plus an optional branch reached by a
   static route): ARP, ICMP echo, hop-by-hop forwarding, TTL, ARP caches, ping output and the
   simulation-mode event list. Uses Cls (core.js) and Path (path.js) for the page parts. */
(function () {
  'use strict';

  /* =================== the model (no DOM; also used by the verifier through node) =================== */
  const ip2n = s => s.split('.').reduce((a, x) => a * 256 + (+x), 0);
  const netOf = (ip, p) => Math.floor(ip2n(ip) / 2 ** (32 - p));
  const same = (a, b, p) => netOf(a, p) === netOf(b, p);
  const BCAST = 'FFFF.FFFF.FFFF';
  const SW = { shop: 'Shop-SW1', godown: 'Godown-SW1', branch: 'Branch-SW1', wan: null };
  const FAULTS = {
    gw: 'GodownPC has no default gateway',
    gwwrong: 'Counter1 gateway typed as 192.168.10.254',
    shut: 'Shop-R1 G0/1 left shut down',
    r1route: 'Shop-R1 has no route to the branch',
    r2route: 'Branch-R2 has no default route back'
  };

  /* f: { branch: true/false, gw, gwwrong, shut, r1route, r2route } */
  function newNet(f) {
    f = Object.assign({}, f || {});
    const hosts = {
      Counter1: { ip: '192.168.10.11', p: 24, gw: f.gwwrong ? '192.168.10.254' : '192.168.10.1', mac: '00D0.BA11.0011', lan: 'shop' },
      Billing: { ip: '192.168.10.20', p: 24, gw: '192.168.10.1', mac: '00D0.BA11.0020', lan: 'shop' },
      GodownPC: { ip: '192.168.20.11', p: 24, gw: f.gw ? '' : '192.168.20.1', mac: '0060.2F20.0011', lan: 'godown' }
    };
    const routers = {
      'Shop-R1': {
        ifs: {
          'G0/0': { ip: '192.168.10.1', p: 24, mac: '0001.6410.0001', lan: 'shop', up: true },
          'G0/1': { ip: '192.168.20.1', p: 24, mac: '0001.6410.0002', lan: 'godown', up: !f.shut },
          'G0/2': { ip: '10.0.0.1', p: 30, mac: '0001.6410.0003', lan: 'wan', up: !!f.branch }
        },
        routes: f.branch && !f.r1route ? [{ net: '192.168.30.0', p: 24, via: '10.0.0.2' }] : []
      }
    };
    if (f.branch) {
      hosts.BranchPC = { ip: '192.168.30.11', p: 24, gw: '192.168.30.1', mac: '0002.1730.0011', lan: 'branch' };
      routers['Branch-R2'] = {
        ifs: {
          'G0/0': { ip: '10.0.0.2', p: 30, mac: '0030.A330.0001', lan: 'wan', up: true },
          'G0/1': { ip: '192.168.30.1', p: 24, mac: '0030.A330.0002', lan: 'branch', up: true }
        },
        routes: f.r2route ? [] : [{ net: '0.0.0.0', p: 0, via: '10.0.0.1' }]
      };
    }
    return { f, hosts, routers, arp: {} };
  }

  /* every interface on one LAN: { dev, ifn, ip, mac, up } */
  function members(N, lan) {
    const out = [];
    Object.keys(N.hosts).forEach(d => { const h = N.hosts[d]; if (h.lan === lan) out.push({ dev: d, ifn: 'Fa0', ip: h.ip, mac: h.mac, up: true }); });
    Object.keys(N.routers).forEach(d => {
      const r = N.routers[d];
      Object.keys(r.ifs).forEach(n => { const i = r.ifs[n]; if (i.lan === lan) out.push({ dev: d, ifn: n, ip: i.ip, mac: i.mac, up: i.up }); });
    });
    return out;
  }

  /* the routing decision: which interface goes out, and which IP is the next hop */
  function route(N, dev, dst) {
    const h = N.hosts[dev];
    if (h) {
      const oif = { ip: h.ip, p: h.p, mac: h.mac, lan: h.lan, ifn: 'Fa0' };
      if (same(dst, h.ip, h.p)) return { oif, nh: dst, how: 'local' };
      if (!h.gw) return { err: 'nogw' };
      return { oif, nh: h.gw, how: 'gateway' };
    }
    const r = N.routers[dev];
    const cands = [];
    Object.keys(r.ifs).forEach(n => { const i = r.ifs[n]; if (i.up) cands.push({ p: i.p, net: i.ip, oif: Object.assign({ ifn: n }, i), nh: dst, how: 'C' }); });
    r.routes.forEach(s => {
      const i = Object.keys(r.ifs).map(n => Object.assign({ ifn: n }, r.ifs[n])).find(x => x.up && same(s.via, x.ip, x.p));
      if (i) cands.push({ p: s.p, net: s.net, oif: i, nh: s.via, how: s.p === 0 ? 'S*' : 'S' });
    });
    const fit = cands.filter(c => same(dst, c.net, c.p)).sort((a, b) => b.p - a.p);
    return fit.length ? { oif: fit[0].oif, nh: fit[0].nh, how: fit[0].how } : null;
  }

  /* events of one link crossing; through the LAN's switch when it has one */
  function hop(ev, lan, from, to, info) {
    const sw = SW[lan];
    if (sw) { ev.push(Object.assign({ last: from, at: sw }, info)); ev.push(Object.assign({ last: sw, at: to }, info)); }
    else ev.push(Object.assign({ last: from, at: to }, info));
  }

  function arpResolve(N, ev, dev, oif, nh) {
    const c = N.arp[dev] || (N.arp[dev] = {});
    if (c[nh]) return { mac: c[nh], fresh: false };
    const others = members(N, oif.lan).filter(m => m.dev !== dev && m.up);
    const info = { type: 'ARP', kind: 'arpreq', smac: oif.mac, dmac: BCAST, sip: oif.ip, dip: nh, lan: oif.lan };
    const sw = SW[oif.lan];
    if (sw) ev.push(Object.assign({ last: dev, at: sw, note: 'ARP request, broadcast: who has ' + nh + '? Tell ' + oif.ip + '.' }, info));
    others.forEach(m => ev.push(Object.assign({ last: sw || dev, at: m.dev, note: m.ip === nh ? m.dev + ' owns ' + nh + ' and will answer.' : m.dev + ' is not ' + nh + ', so it ignores the request.' }, info)));
    const owner = others.find(m => m.ip === nh);
    if (!owner) {
      ev.push({ last: dev, at: dev, type: 'ARP', kind: 'drop', lan: oif.lan, smac: oif.mac, dmac: BCAST, sip: oif.ip, dip: nh, note: 'No device on this LAN has ' + nh + '. Nobody answers, so ' + dev + ' cannot build the frame and the packet is lost.' });
      return null;
    }
    (N.arp[owner.dev] || (N.arp[owner.dev] = {}))[oif.ip] = oif.mac;
    hop(ev, oif.lan, owner.dev, dev, { type: 'ARP', kind: 'arprep', smac: owner.mac, dmac: oif.mac, sip: nh, dip: oif.ip, lan: oif.lan, note: 'ARP reply, unicast: ' + nh + ' is at ' + owner.mac + '.' });
    c[nh] = owner.mac;
    return { mac: owner.mac, fresh: true };
  }

  const KINDNAME = { echo: 'echo request', reply: 'echo reply', unreach: 'destination unreachable' };

  function send(N, ev, dev, pkt, depth) {
    if (depth > 16) return { res: 'lost', at: dev };
    const hdr = { type: 'ICMP', sip: pkt.src, dip: pkt.dst, ttl: pkt.ttl };
    const r = route(N, dev, pkt.dst);
    if (r && r.err === 'nogw') {
      ev.push(Object.assign({ last: dev, at: dev, kind: 'drop', note: dev + ' has no default gateway, so it has nowhere to send a packet for another network.' }, hdr));
      return { res: 'lost', at: dev };
    }
    if (!r) {
      ev.push(Object.assign({ last: dev, at: dev, kind: 'drop', note: dev + ' has no route to ' + pkt.dst + '. It drops the ICMP ' + KINDNAME[pkt.kind] + '.' }, hdr));
      if (pkt.kind !== 'unreach') {
        const back = route(N, dev, pkt.src);
        if (back && !back.err) return send(N, ev, dev, { src: back.oif.ip, dst: pkt.src, ttl: 255, kind: 'unreach', about: pkt.dst }, depth + 1);
      }
      return { res: 'lost', at: dev };
    }
    const a = arpResolve(N, ev, dev, r.oif, r.nh);
    if (!a) return { res: 'lost', at: dev };
    if (a.fresh && N.routers[dev]) {
      ev.push(Object.assign({ last: dev, at: dev, kind: 'drop', note: dev + ' had to ask ARP first, so it dropped this packet. The next one will go through.' }, hdr));
      return { res: 'lost', at: dev };
    }
    const tgt = members(N, r.oif.lan).find(m => m.mac === a.mac);
    hop(ev, r.oif.lan, dev, tgt.dev, Object.assign({ kind: pkt.kind, smac: r.oif.mac, dmac: a.mac, lan: r.oif.lan, note: 'ICMP ' + KINDNAME[pkt.kind] + ', ' + pkt.src + ' to ' + pkt.dst + ', TTL ' + pkt.ttl + '.' }, hdr));
    return receive(N, ev, tgt.dev, pkt, depth);
  }

  function receive(N, ev, dev, pkt, depth) {
    const h = N.hosts[dev];
    if (h) {
      if (pkt.dst !== h.ip) return { res: 'lost', at: dev };
      if (pkt.kind === 'echo') return send(N, ev, dev, { src: h.ip, dst: pkt.src, ttl: 128, kind: 'reply' }, depth + 1);
      return { res: pkt.kind, at: dev, from: pkt.src, ttl: pkt.ttl };
    }
    const r = N.routers[dev];
    const own = Object.keys(r.ifs).some(n => r.ifs[n].up && r.ifs[n].ip === pkt.dst);
    if (own) {
      if (pkt.kind === 'echo') return send(N, ev, dev, { src: pkt.dst, dst: pkt.src, ttl: 255, kind: 'reply' }, depth + 1);
      return { res: 'lost', at: dev };
    }
    const ttl = pkt.ttl - 1;
    if (ttl <= 0) {
      ev.push({ last: dev, at: dev, type: 'ICMP', kind: 'drop', sip: pkt.src, dip: pkt.dst, ttl: 0, note: 'TTL reached 0 at ' + dev + '. Packet dropped.' });
      return { res: 'lost', at: dev };
    }
    return send(N, ev, dev, Object.assign({}, pkt, { ttl }), depth + 1);
  }

  /* one ping (4 echoes, like a Windows or Packet Tracer PC) */
  function ping(N, src, dst, count) {
    count = count || 4;
    const h = N.hosts[src];
    const outs = [], events = [];
    for (let i = 0; i < count; i++) {
      const ev = [];
      const o = send(N, ev, src, { src: h.ip, dst, ttl: 128, kind: 'echo' }, 0);
      const out = o.at === src && (o.res === 'reply' || o.res === 'unreach') ? o : { res: 'lost' };
      ev.forEach(e => { e.echo = i + 1; });
      outs.push(out);
      events.push.apply(events, ev);
    }
    return { outs, events, text: pingText(dst, outs), stats: stats(outs) };
  }

  function stats(outs) {
    const rec = outs.filter(o => o.res === 'reply' || o.res === 'unreach').length;
    const lost = outs.length - rec;
    return { sent: outs.length, rec, lost, pct: Math.round(lost * 100 / outs.length), replies: outs.filter(o => o.res === 'reply').length };
  }

  function pingText(dst, outs) {
    const L = ['C:\\>ping ' + dst, '', 'Pinging ' + dst + ' with 32 bytes of data:', ''];
    outs.forEach(o => {
      if (o.res === 'reply') L.push('Reply from ' + o.from + ': bytes=32 time<1ms TTL=' + o.ttl);
      else if (o.res === 'unreach') L.push('Reply from ' + o.from + ': Destination host unreachable.');
      else L.push('Request timed out.');
    });
    const s = stats(outs);
    L.push('', 'Ping statistics for ' + dst + ':', '    Packets: Sent = ' + s.sent + ', Received = ' + s.rec + ', Lost = ' + s.lost + ' (' + s.pct + '% loss),');
    if (s.replies) L.push('Approximate round trip times in milli-seconds:', '    Minimum = 0ms, Maximum = 0ms, Average = 0ms');
    return L.join('\n');
  }

  /* show ip route lines for a router of the model (codes list and the "variably subnetted" headings left out) */
  function routeTable(N, dev) {
    const r = N.routers[dev];
    if (!r) return [];
    const rows = [];
    const def = r.routes.find(s => s.p === 0);
    Object.keys(r.ifs).forEach(n => {
      const i = r.ifs[n];
      if (!i.up) return;
      const nw = [24, 16, 8, 0].map(s => Math.floor(netOf(i.ip, i.p) * 2 ** (32 - i.p) / 2 ** s) % 256).join('.');
      rows.push([ip2n(nw), 0, 'C       ' + nw + '/' + i.p + ' is directly connected, GigabitEthernet' + n.slice(1)]);
      rows.push([ip2n(nw), 1, 'L       ' + i.ip + '/32 is directly connected, GigabitEthernet' + n.slice(1)]);
    });
    r.routes.forEach(s => rows.push([ip2n(s.net), 0, (s.p === 0 ? 'S*      ' : 'S       ') + s.net + '/' + s.p + ' [1/0] via ' + s.via]));
    rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return [def ? 'Gateway of last resort is ' + def.via + ' to network 0.0.0.0' : 'Gateway of last resort is not set', ''].concat(rows.map(x => x[2]));
  }

  const core = { ip2n, same, newNet, route, ping, pingText, stats, routeTable, members, FAULTS, BCAST };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined' || !window.Cls) return;

  /* =================== page parts =================== */
  const { svg, $, $$, seg } = window.Cls;
  const PG = Object.assign({}, core);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- copy buttons for command blocks ---------- */
  function copyText(t, done) {
    const fall = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        done(!!ok);
      } catch (e) { done(false); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => done(true), fall);
    else fall();
  }
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
    const src = document.getElementById(b.dataset.copy);
    if (!src) return;
    copyText(src.textContent, ok => {
      b.classList.toggle('done', ok);
      b.textContent = ok ? 'Copied' : 'Select and copy';
      setTimeout(() => { b.classList.remove('done'); b.textContent = 'Copy'; }, 1800);
    });
  }));

  /* ---------- annotated outputs ---------- */
  $$('.anno').forEach(a => {
    const note = $('.anote', a);
    const lines = $$('.al', a);
    const pick = l => {
      lines.forEach(x => x.classList.toggle('on', x === l));
      note.innerHTML = '<b>' + esc(l.textContent.trim()).slice(0, 60) + '</b><br>' + l.dataset.note;
    };
    lines.forEach(l => {
      l.addEventListener('click', () => pick(l));
      l.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(l); } });
    });
  });

  /* ---------- part tabs ---------- */
  $$('.ostabs').forEach(t => {
    const grp = t.dataset.group;
    const panels = $$('[data-os][data-group="' + grp + '"]');
    const pick = seg(t, v => panels.forEach(p => { p.hidden = p.dataset.os !== v; }));
    pick($('button', t).dataset.v);
  });

  /* ---------- procedure ticks ---------- */
  $$('ol.proc .tick input').forEach(c => c.addEventListener('change', () => {
    const li = c.closest('li');
    li.classList.toggle('ticked', c.checked);
    const ol = c.closest('ol.proc');
    const out = ol && ol.dataset.count && document.getElementById(ol.dataset.count);
    if (out) {
      const all = $$('.tick input', ol), n = all.filter(x => x.checked).length;
      out.textContent = n + ' of ' + all.length + ' steps done';
      out.className = 'msg ' + (n === all.length ? 'ok' : '');
    }
  }));

  /* ---------- practical map ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    $$('.pmap').forEach(m => {
      const card = $('.ucard', m);
      const ns = $$('.unode', m);
      const show = n => {
        card.innerHTML = '<span class="tag">Practical ' + n.dataset.n + (n.classList.contains('here') ? ' · this practical' : '') + '</span><br><b>' +
          n.dataset.story + '</b><br>' + (n.classList.contains('here') ? '<span class="dim">You are on this page.</span>' : '<a href="' + n.dataset.href + '">Open practical ' + n.dataset.n + '</a>');
      };
      ns.forEach(n => n.addEventListener('click', () => show(n)));
      show($('.unode.here', m) || ns[0]);
    });
  });

  /* colours of the flows, used by the scene and the simulator */
  const FLOW = {
    arpreq: { cls: 'w2', c: 'var(--w2)', t: 'Orange: ARP request (broadcast, who has this IP?)' },
    arprep: { cls: 'w2', c: 'var(--w2)', t: 'Orange: ARP reply (unicast, this IP is at this MAC)' },
    echo: { cls: 'w1', c: 'var(--w1)', t: 'Blue: ICMP echo request' },
    reply: { cls: 'w3', c: 'var(--w3)', t: 'Purple: ICMP echo reply' },
    unreach: { cls: 'dead', c: 'var(--bad)', t: 'Red dashed: ICMP destination unreachable (an error report)', dash: true },
    drop: { cls: 'dead', c: 'var(--bad)', t: 'Red: the packet is dropped here', dash: false }
  };

  /* ---------- scroll scene: one ping from the godown to the billing server ---------- */
  const SS = $('#hop-svg');
  if (SS) {
    const X = { GodownPC: 34, 'Godown-SW1': 107, 'Shop-R1': 180, 'Shop-SW1': 253, Billing: 326 };
    const LK = [['GodownPC', 'Godown-SW1'], ['Godown-SW1', 'Shop-R1'], ['Shop-R1', 'Shop-SW1'], ['Shop-SW1', 'Billing']];
    svg('text', { class: 'svgtag', x: 70, y: 14, 'text-anchor': 'middle' }, SS).textContent = 'Godown LAN 192.168.20.0/24';
    svg('text', { class: 'svgtag', x: 290, y: 14, 'text-anchor': 'middle' }, SS).textContent = 'Shop LAN 192.168.10.0/24';
    const links = LK.map(([a, b]) => svg('line', { class: 'link', x1: X[a] + 30, y1: 42, x2: X[b] - 30, y2: 42 }, SS));
    const nodes = {};
    Object.keys(X).forEach(k => {
      const g = svg('g', {}, SS);
      svg('rect', { class: 'n-body', x: X[k] - 30, y: 28, width: 60, height: 28, rx: 7 }, g);
      svg('text', { class: 'n-label', x: X[k], y: 46, 'text-anchor': 'middle', style: 'font-size:9.5px' }, g).textContent = k;
      nodes[k] = g;
    });
    svg('text', { class: 'svgtag', x: 34, y: 70, 'text-anchor': 'middle' }, SS).textContent = '.20.11';
    svg('text', { class: 'svgtag', x: 155, y: 70, 'text-anchor': 'middle' }, SS).textContent = 'G0/1 .20.1';
    svg('text', { class: 'svgtag', x: 207, y: 70, 'text-anchor': 'middle' }, SS).textContent = 'G0/0 .10.1';
    svg('text', { class: 'svgtag', x: 326, y: 70, 'text-anchor': 'middle' }, SS).textContent = '.10.20';
    /* the frame on the wire: Ethernet header, then IP header */
    const fy = 84;
    svg('text', { class: 'svgb', x: 8, y: fy + 10 }, SS).textContent = 'Frame on the wire now';
    const cell = (x, w, y, lab) => {
      const r = svg('rect', { class: 'cellr', x, y, width: w, height: 30, rx: 4 }, SS);
      svg('text', { class: 'svgtag', x: x + 5, y: y + 11 }, SS).textContent = lab;
      const v = svg('text', { class: 'svgt', x: x + 5, y: y + 24 }, SS);
      return { r, v };
    };
    const F = {
      dmac: cell(8, 112, fy + 18, 'Ethernet: dest MAC'), smac: cell(124, 112, fy + 18, 'Ethernet: source MAC'), kind: cell(240, 112, fy + 18, 'Carries'),
      sip: cell(8, 112, fy + 52, 'IP: source'), dip: cell(124, 112, fy + 52, 'IP: destination'), ttl: cell(240, 112, fy + 52, 'IP: TTL')
    };
    const tabs = [0, 1, 2, 3].map(j => svg('text', { class: 'svgt', x: 8, y: fy + 104 + j * 13 }, SS));
    const BL = '0001.6410.0001', GO = '0001.6410.0002', GP = '0060.2F20.0011', BI = '00D0.BA11.0020';
    const S = [
      { on: ['GodownPC'], fl: [], fr: null, t: ['GodownPC ARP table: empty', 'Shop-R1 ARP table: its own two addresses', 'Billing ARP table: empty', 'Command: ping 192.168.10.20'], count: 'GodownPC wants <b>192.168.10.20</b>' },
      { on: ['GodownPC'], fl: [], fr: null, t: ['192.168.20.11 AND 255.255.255.0 = 192.168.20.0', '192.168.10.20 AND 255.255.255.0 = 192.168.10.0', 'Different networks: send to the gateway', '192.168.20.1 (Shop-R1 G0/1)'], count: 'Different network: <b>use the gateway</b>' },
      { on: ['GodownPC'], fl: [[0, 'arpreq'], [1, 'arpreq']], fr: { dmac: 'FFFF.FFFF.FFFF', smac: GP, kind: 'ARP request', sip: 'who has', dip: '192.168.20.1', ttl: '(no IP header)' }, ch: ['dmac'], t: ['ARP request: who has 192.168.20.1?', 'Tell 192.168.20.11', 'Godown-SW1 floods it to every port', 'GodownPC ARP table: empty'], count: 'ARP request, <b>broadcast</b>' },
      { on: ['Shop-R1'], fl: [[1, 'arprep'], [0, 'arprep']], fr: { dmac: GP, smac: GO, kind: 'ARP reply', sip: '192.168.20.1', dip: 'is at ' + GO, ttl: '(no IP header)' }, ch: ['smac'], t: ['ARP reply: 192.168.20.1 is at ' + GO, 'GodownPC ARP: 192.168.20.1 = ' + GO, 'Shop-R1 also learns 192.168.20.11', 'from the request it answered'], count: 'ARP reply, <b>unicast</b>' },
      { on: ['GodownPC'], fl: [], fr: { dmac: '?', smac: GP, kind: 'ICMP echo request', sip: '192.168.20.11', dip: '192.168.10.20', ttl: '128' }, ch: ['dmac'], t: ['Which destination MAC goes on the frame?', 'GodownPC ARP: 192.168.20.1 = ' + GO, '', ''], count: 'Destination MAC: <b>?</b>' },
      { on: ['GodownPC'], fl: [[0, 'echo'], [1, 'echo']], fr: { dmac: GO, smac: GP, kind: 'ICMP echo request', sip: '192.168.20.11', dip: '192.168.10.20', ttl: '128' }, ch: [], t: ['Echo 1 leaves GodownPC', 'IP destination: the billing server', 'MAC destination: the router', ''], count: 'Echo 1 on the <b>godown</b> LAN' },
      { on: [], bad: ['Shop-R1'], fl: [[2, 'arpreq'], [3, 'arpreq']], fr: { dmac: 'FFFF.FFFF.FFFF', smac: BL, kind: 'ARP request', sip: 'who has', dip: '192.168.10.20', ttl: '(no IP header)' }, ch: ['dmac', 'smac'], t: ['Shop-R1: 192.168.10.0/24 is out of G0/0 (C)', 'TTL 128 - 1 = 127', 'No MAC yet for 192.168.10.20: ask ARP', 'Echo 1 is dropped while it asks'], count: 'Echo 1 <b style="color:var(--bad)">dropped</b> at Shop-R1' },
      { on: ['Billing'], fl: [[3, 'arprep'], [2, 'arprep']], fr: { dmac: BL, smac: BI, kind: 'ARP reply', sip: '192.168.10.20', dip: 'is at ' + BI, ttl: '(no IP header)' }, ch: ['smac'], t: ['Shop-R1 ARP: 192.168.10.20 = ' + BI, 'Billing ARP: 192.168.10.1 = ' + BL, 'GodownPC waited 1 second, then printed:', 'Request timed out.'], count: 'GodownPC: <b>Request timed out.</b>' },
      { on: ['Shop-R1'], fl: [[0, 'echo'], [1, 'echo'], [2, 'echo'], [3, 'echo']], fr: { dmac: BI, smac: BL, kind: 'ICMP echo request', sip: '192.168.20.11', dip: '192.168.10.20', ttl: '127' }, ch: ['dmac', 'smac', 'ttl'], t: ['Echo 2 crosses the router.', 'New MACs for the new link,', 'same IP addresses,', 'TTL one lower: 127'], count: 'Echo 2: <b>new MACs, same IPs</b>' },
      { on: ['Billing'], fl: [[3, 'echo']], fr: { dmac: BI, smac: BL, kind: 'ICMP echo request', sip: '192.168.20.11', dip: '192.168.10.20', ttl: '127' }, ch: [], t: ['Billing will reply with TTL 128.', 'What TTL will GodownPC see?', '', ''], count: 'TTL at GodownPC: <b>?</b>' },
      { on: [], good: ['GodownPC'], fl: [[3, 'reply'], [2, 'reply'], [1, 'reply'], [0, 'reply']], fr: { dmac: GP, smac: GO, kind: 'ICMP echo reply', sip: '192.168.10.20', dip: '192.168.20.11', ttl: '127' }, ch: ['sip', 'dip', 'ttl'], t: ['Billing to Shop-R1: TTL 128', 'Shop-R1 to GodownPC: TTL 127', 'No ARP needed: every cache is full', 'Reply from 192.168.10.20: TTL=127'], count: 'Reply arrives: <b style="color:var(--ok)">TTL=127</b>' },
      { on: [], good: ['GodownPC', 'Billing'], fl: [[0, 'reply'], [1, 'reply'], [2, 'reply'], [3, 'reply']], fr: null, t: ['Request timed out.', 'Reply from 192.168.10.20: bytes=32 time<1ms TTL=127 (3 times)', 'Packets: Sent = 4, Received = 3, Lost = 1 (25% loss)', 'Ping again: 4 of 4, because every ARP table is now full'], count: 'Result: <b style="color:var(--ok)">3 of 4</b>, then 4 of 4' }
    ];
    const key = $('#hop-key');
    const draw = i => {
      const st = S[i] || S[0];
      Object.keys(nodes).forEach(k => {
        nodes[k].classList.toggle('n-on', st.on.includes(k));
        nodes[k].classList.toggle('n-bad', !!(st.bad && st.bad.includes(k)));
        nodes[k].classList.toggle('n-good', !!(st.good && st.good.includes(k)));
      });
      const kinds = [];
      links.forEach((l, j) => {
        const f = st.fl.find(x => x[0] === j);
        l.setAttribute('class', 'link' + (f ? ' ' + FLOW[f[1]].cls : ''));
        if (f && !kinds.includes(f[1])) kinds.push(f[1]);
      });
      Object.keys(F).forEach(k => {
        F[k].v.textContent = st.fr ? st.fr[k] : '';
        F[k].r.setAttribute('class', 'cellr' + (st.fr && st.ch && st.ch.includes(k) ? ' hl' : ''));
      });
      tabs.forEach((t, j) => { t.textContent = st.t[j] || ''; });
      $('#hop-count').innerHTML = st.count;
      key.innerHTML = (kinds.length ? kinds.map(k => '<span><i style="--c:' + FLOW[k].c + '"></i>' + FLOW[k].t + '</span>').join('') : '<span><i style="--c:var(--wbase)"></i>Grey: cables with nothing on them yet</span>') +
        (st.bad ? '<span><i style="--c:var(--bad)"></i>Red box: packet dropped here</span>' : '') +
        (st.good ? '<span><i style="--c:var(--ok)"></i>Green box: reply delivered</span>' : '') +
        (st.fr ? '<span><i style="--c:var(--signal)"></i>Blue cells: fields that changed at this step</span>' : '');
    };
    draw(0);
    Path.scrolly($('#hop-scrolly'), draw);
  }

  /* ---------- the simulator: ping, event list, PDU details ---------- */
  const LAB = $('#lab-sim');
  if (LAB) {
    const T = $('#sim-svg');
    const P = { Counter1: [40, 30], Billing: [40, 104], 'Shop-SW1': [118, 67], 'Shop-R1': [200, 67], 'Godown-SW1': [282, 67], GodownPC: [346, 67], 'Branch-R2': [200, 160], 'Branch-SW1': [282, 160], BranchPC: [346, 160] };
    const LKS = [['Counter1', 'Shop-SW1'], ['Billing', 'Shop-SW1'], ['Shop-SW1', 'Shop-R1'], ['Shop-R1', 'Godown-SW1'], ['Godown-SW1', 'GodownPC'], ['Shop-R1', 'Branch-R2'], ['Branch-R2', 'Branch-SW1'], ['Branch-SW1', 'BranchPC']];
    const lk = {};
    LKS.forEach(([a, b]) => { lk[a + '|' + b] = lk[b + '|' + a] = svg('line', { class: 'link', x1: P[a][0], y1: P[a][1], x2: P[b][0], y2: P[b][1] }, T); });
    const nd = {};
    Object.keys(P).forEach(k => {
      const g = svg('g', {}, T);
      svg('rect', { class: 'n-body', x: P[k][0] - 32, y: P[k][1] - 13, width: 64, height: 26, rx: 7 }, g);
      svg('text', { class: 'n-label', x: P[k][0], y: P[k][1] + 4, 'text-anchor': 'middle', style: 'font-size:9.5px' }, g).textContent = k;
      nd[k] = g;
    });
    const tag = (x, y, t) => { svg('text', { class: 'svgtag', x, y, 'text-anchor': 'middle' }, T).textContent = t; };
    tag(40, 54, '.10.11'); tag(40, 128, '.10.20'); tag(346, 91, '.20.11'); tag(346, 184, '.30.11');
    tag(160, 59, 'G0/0'); tag(240, 59, 'G0/1'); tag(214, 118, 'G0/2 to G0/0'); tag(118, 200, 'link 10.0.0.0/30');
    const branchOnly = ['Branch-R2', 'Branch-SW1', 'BranchPC'];
    const DST = [['192.168.10.20', 'Billing 192.168.10.20'], ['192.168.10.11', 'Counter1 192.168.10.11'], ['192.168.20.11', 'GodownPC 192.168.20.11'], ['192.168.10.1', 'Shop-R1 G0/0 192.168.10.1'], ['192.168.20.1', 'Shop-R1 G0/1 192.168.20.1'], ['192.168.30.11', 'BranchPC 192.168.30.11']];
    const sSrc = $('#sim-src'), sDst = $('#sim-dst'), cBr = $('#sim-branch');
    sDst.innerHTML = DST.map(d => '<option value="' + d[0] + '">' + d[1] + '</option>').join('');
    sDst.value = '192.168.10.20';
    $('#sim-faults').innerHTML = Object.keys(FAULTS).map(k => '<label class="tick"><input type="checkbox" data-f="' + k + '"> ' + FAULTS[k] + '</label>').join('');
    let N, run = null, cur = -1;
    const opts = () => { const f = { branch: cBr.checked }; $$('#sim-faults input').forEach(c => { f[c.dataset.f] = c.checked; }); return f; };
    const rebuild = () => { N = newNet(opts()); run = null; cur = -1; draw(); };
    const pdu = e => {
      if (!e) return '<span class="dim">Press Ping, then step through the events or tap a row.</span>';
      const isArp = e.type === 'ARP';
      return '<b>Event ' + (cur + 1) + ' of ' + run.events.length + ' · echo ' + e.echo + '</b> · ' + esc(e.last) + ' to ' + esc(e.at) + '<br>' + esc(e.note || '') +
        (e.smac ? '<div class="pdu"><span><small>Ethernet dest MAC</small>' + esc(e.dmac) + '</span><span><small>Ethernet source MAC</small>' + esc(e.smac) + '</span>' +
          (isArp ? '<span><small>ARP: sender IP</small>' + esc(e.sip) + '</span><span><small>ARP: target IP</small>' + esc(e.dip) + '</span>' :
            '<span><small>IP source</small>' + esc(e.sip) + '</span><span><small>IP destination</small>' + esc(e.dip) + '</span><span><small>TTL</small>' + esc(e.ttl) + '</span>') + '</div>' : '');
    };
    function draw() {
      const f = opts();
      branchOnly.forEach(k => { nd[k].style.display = f.branch ? '' : 'none'; });
      ['Shop-R1|Branch-R2', 'Branch-R2|Branch-SW1', 'Branch-SW1|BranchPC'].forEach(k => { lk[k].style.display = f.branch ? '' : 'none'; });
      Object.keys(lk).forEach(k => lk[k].setAttribute('class', 'link'));
      if (f.shut) lk['Shop-R1|Godown-SW1'].setAttribute('class', 'link dead');
      Object.keys(nd).forEach(k => { nd[k].classList.remove('n-on', 'n-bad', 'n-good'); });
      nd[sSrc.value].classList.add('n-on');
      $$('#sim-src option').forEach(o => { o.disabled = o.value === 'BranchPC' && !f.branch; });
      const e = run && run.events[cur];
      let keyH = '';
      if (e) {
        const fl = FLOW[e.kind];
        if (e.kind === 'drop') nd[e.at].classList.add('n-bad');
        else {
          const l = lk[e.last + '|' + e.at];
          if (l) l.setAttribute('class', 'link ' + fl.cls);
          nd[e.at].classList.add('n-on');
        }
        keyH = '<span><i ' + (fl.dash ? 'class="dash" ' : '') + 'style="--c:' + fl.c + '"></i>Now: ' + fl.t + '</span>';
      }
      const done = run && cur === run.events.length - 1;
      if (done && run.stats.replies) nd[sSrc.value].classList.add('n-good');
      $('#sim-key').innerHTML = keyH + '<span><i style="--c:var(--w2)"></i>Orange: ARP</span><span><i style="--c:var(--w1)"></i>Blue: echo request</span><span><i style="--c:var(--w3)"></i>Purple: echo reply</span><span><i class="dash" style="--c:var(--bad)"></i>Red dashed: unreachable message or link down</span><span><i style="--c:var(--ok)"></i>Green box: ping succeeded</span>';
      $('#sim-pdu').innerHTML = pdu(e);
      $$('#sim-events tr').forEach((r, j) => r.classList.toggle('on', j === cur));
      $('#sim-pos').textContent = run ? (cur + 1) + ' / ' + run.events.length : '0 / 0';
      const arpT = Object.keys(N.arp).filter(d => Object.keys(N.arp[d]).length).map(d => d + ': ' + Object.keys(N.arp[d]).map(ip => ip + ' = ' + N.arp[d][ip]).join(', '));
      $('#sim-arp').textContent = arpT.length ? arpT.join('\n') : 'All ARP tables are empty.';
      $('#sim-rt').textContent = routeTable(N, 'Shop-R1').join('\n') + (N.routers['Branch-R2'] ? '\n\nBranch-R2#show ip route\n' + routeTable(N, 'Branch-R2').join('\n') : '');
    }
    const doPing = () => {
      const src = sSrc.value, dst = sDst.value;
      if (N.hosts[src] === undefined) return;
      run = ping(N, src, dst);
      cur = 0;
      $('#sim-out').textContent = run.text;
      $('#sim-events').innerHTML = run.events.map((e, j) => '<tr data-i="' + j + '" class="k-' + e.kind + '"><td>' + (j + 1) + '</td><td>' + e.echo + '</td><td>' + esc(e.last) + '</td><td>' + esc(e.at) + '</td><td>' + e.type + '</td></tr>').join('');
      const s = run.stats, m = $('#sim-msg');
      if (s.replies === s.sent) { m.className = 'msg ok'; m.textContent = 'All ' + s.sent + ' echoes answered. ' + (run.events.some(x => x.type === 'ARP') ? 'ARP was needed first.' : 'No ARP needed: the tables were already full.'); }
      else if (s.replies) { m.className = 'msg ok'; m.textContent = s.replies + ' of ' + s.sent + ' answered. The lost ones were dropped while a router waited for ARP. Ping again.'; }
      else if (run.outs.some(o => o.res === 'unreach')) { m.className = 'msg bad'; m.textContent = 'Failed: a router answered "destination unreachable". It has no route to ' + dst + '. (Windows counts these as Received.)'; }
      else { m.className = 'msg bad'; m.textContent = 'Failed: no reply at all. Step through the events and find the red one.'; }
      draw();
      PG.last = run;
    };
    PG.sim = { ping: doPing, net: () => N, run: () => run, rebuild };
    $('#sim-ping').addEventListener('click', doPing);
    $('#sim-clear').addEventListener('click', () => { N.arp = {}; run = null; cur = -1; $('#sim-out').textContent = 'ARP tables cleared on every device.'; $('#sim-events').innerHTML = ''; $('#sim-msg').className = 'msg'; $('#sim-msg').textContent = ''; draw(); });
    $('#sim-next').addEventListener('click', () => { if (run && cur < run.events.length - 1) { cur++; draw(); } });
    $('#sim-prev').addEventListener('click', () => { if (run && cur > 0) { cur--; draw(); } });
    $('#sim-events').addEventListener('click', e => { const r = e.target.closest('tr[data-i]'); if (r) { cur = +r.dataset.i; draw(); } });
    sSrc.addEventListener('change', () => { run = null; cur = -1; draw(); });
    sDst.addEventListener('change', () => { run = null; cur = -1; draw(); });
    cBr.addEventListener('change', () => { if (!cBr.checked && sSrc.value === 'BranchPC') sSrc.value = 'Counter1'; rebuild(); });
    $('#sim-faults').addEventListener('change', rebuild);
    rebuild();
  }

  window.PracticalPage = PG;
})();
