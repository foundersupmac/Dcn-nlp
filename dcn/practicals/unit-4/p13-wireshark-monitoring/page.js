/* Practical 4.13: network traffic monitoring with Wireshark.
   A teaching capture of 43 frames taken on Counter1 in the shop LAN, a display-filter evaluator for a
   subset of Wireshark's language, preset capture filters, and the Statistics views (Capture File
   Properties, Protocol Hierarchy, Conversations, Endpoints, I/O Graph). Uses Cls and Path for the page. */
(function () {
  'use strict';

  /* =================== the model (no DOM; the verifier reads CAP and calls these through node) =================== */
  /* Teaching capture on Counter1 (192.168.10.11). Documentation and private addresses only.
     ls = the layers Wireshark would dissect; sp/dp = ports; fl = TCP flags; rc = DNS reply code; bc = broadcast; aip = ARP sender and target IP. */
  /*CAP-START*/
  const CAP = [
    {"no":1,"t":0.0,"src":"192.168.10.12","dst":"Broadcast","proto":"ARP","len":60,"info":"Who has 192.168.10.1? Tell 192.168.10.12","ls":["eth","arp"],"bc":1,"aip":["192.168.10.12","192.168.10.1"]},
    {"no":2,"t":0.412,"src":"192.168.10.11","dst":"192.168.10.1","proto":"DNS","len":75,"info":"Standard query 0x1a2b A pay.example.com","ls":["eth","ip","udp","dns"],"sp":51034,"dp":53,"rc":0},
    {"no":3,"t":0.431,"src":"192.168.10.1","dst":"192.168.10.11","proto":"DNS","len":91,"info":"Standard query response 0x1a2b A pay.example.com A 203.0.113.50","ls":["eth","ip","udp","dns"],"sp":53,"dp":51034,"rc":0},
    {"no":4,"t":0.433,"src":"192.168.10.11","dst":"203.0.113.50","proto":"TCP","len":66,"info":"50211 → 443 [SYN] Seq=0 Win=64240 Len=0 MSS=1460 WS=256 SACK_PERM","ls":["eth","ip","tcp"],"sp":50211,"dp":443,"fl":"S"},
    {"no":5,"t":0.468,"src":"203.0.113.50","dst":"192.168.10.11","proto":"TCP","len":66,"info":"443 → 50211 [SYN, ACK] Seq=0 Ack=1 Win=65535 Len=0 MSS=1460 SACK_PERM WS=64","ls":["eth","ip","tcp"],"sp":443,"dp":50211,"fl":"SA"},
    {"no":6,"t":0.468,"src":"192.168.10.11","dst":"203.0.113.50","proto":"TCP","len":54,"info":"50211 → 443 [ACK] Seq=1 Ack=1 Win=262656 Len=0","ls":["eth","ip","tcp"],"sp":50211,"dp":443,"fl":"A"},
    {"no":7,"t":0.47,"src":"192.168.10.11","dst":"203.0.113.50","proto":"TLSv1.3","len":571,"info":"Client Hello (SNI=pay.example.com)","ls":["eth","ip","tcp","tls"],"sp":50211,"dp":443,"fl":"PA"},
    {"no":8,"t":0.509,"src":"203.0.113.50","dst":"192.168.10.11","proto":"TLSv1.3","len":1414,"info":"Server Hello, Change Cipher Spec, Application Data","ls":["eth","ip","tcp","tls"],"sp":443,"dp":50211,"fl":"PA"},
    {"no":9,"t":0.509,"src":"192.168.10.11","dst":"203.0.113.50","proto":"TCP","len":54,"info":"50211 → 443 [ACK] Seq=518 Ack=1361 Win=262656 Len=0","ls":["eth","ip","tcp"],"sp":50211,"dp":443,"fl":"A"},
    {"no":10,"t":0.512,"src":"192.168.10.11","dst":"203.0.113.50","proto":"TLSv1.3","len":134,"info":"Change Cipher Spec, Application Data","ls":["eth","ip","tcp","tls"],"sp":50211,"dp":443,"fl":"PA"},
    {"no":11,"t":0.513,"src":"192.168.10.11","dst":"203.0.113.50","proto":"TLSv1.3","len":612,"info":"Application Data","ls":["eth","ip","tcp","tls"],"sp":50211,"dp":443,"fl":"PA"},
    {"no":12,"t":0.561,"src":"203.0.113.50","dst":"192.168.10.11","proto":"TLSv1.3","len":1514,"info":"Application Data","ls":["eth","ip","tcp","tls"],"sp":443,"dp":50211,"fl":"A"},
    {"no":13,"t":0.561,"src":"203.0.113.50","dst":"192.168.10.11","proto":"TLSv1.3","len":980,"info":"Application Data","ls":["eth","ip","tcp","tls"],"sp":443,"dp":50211,"fl":"PA"},
    {"no":14,"t":0.562,"src":"192.168.10.11","dst":"203.0.113.50","proto":"TCP","len":54,"info":"50211 → 443 [ACK] Seq=1156 Ack=3747 Win=262656 Len=0","ls":["eth","ip","tcp"],"sp":50211,"dp":443,"fl":"A"},
    {"no":15,"t":1.018,"src":"192.168.10.11","dst":"Broadcast","proto":"ARP","len":42,"info":"Who has 192.168.10.20? Tell 192.168.10.11","ls":["eth","arp"],"bc":1,"aip":["192.168.10.11","192.168.10.20"]},
    {"no":16,"t":1.019,"src":"192.168.10.20","dst":"192.168.10.11","proto":"ARP","len":60,"info":"192.168.10.20 is at 00:d0:ba:11:00:20","ls":["eth","arp"],"aip":["192.168.10.20","192.168.10.11"]},
    {"no":17,"t":1.02,"src":"192.168.10.11","dst":"192.168.10.20","proto":"ICMP","len":74,"info":"Echo (ping) request  id=0x0001, seq=1/256, ttl=128","ls":["eth","ip","icmp"]},
    {"no":18,"t":1.021,"src":"192.168.10.20","dst":"192.168.10.11","proto":"ICMP","len":74,"info":"Echo (ping) reply    id=0x0001, seq=1/256, ttl=128","ls":["eth","ip","icmp"]},
    {"no":19,"t":2.022,"src":"192.168.10.11","dst":"192.168.10.20","proto":"ICMP","len":74,"info":"Echo (ping) request  id=0x0001, seq=2/512, ttl=128","ls":["eth","ip","icmp"]},
    {"no":20,"t":2.023,"src":"192.168.10.20","dst":"192.168.10.11","proto":"ICMP","len":74,"info":"Echo (ping) reply    id=0x0001, seq=2/512, ttl=128","ls":["eth","ip","icmp"]},
    {"no":21,"t":3.024,"src":"192.168.10.11","dst":"192.168.10.20","proto":"ICMP","len":74,"info":"Echo (ping) request  id=0x0001, seq=3/768, ttl=128","ls":["eth","ip","icmp"]},
    {"no":22,"t":3.025,"src":"192.168.10.20","dst":"192.168.10.11","proto":"ICMP","len":74,"info":"Echo (ping) reply    id=0x0001, seq=3/768, ttl=128","ls":["eth","ip","icmp"]},
    {"no":23,"t":4.026,"src":"192.168.10.11","dst":"192.168.10.20","proto":"ICMP","len":74,"info":"Echo (ping) request  id=0x0001, seq=4/1024, ttl=128","ls":["eth","ip","icmp"]},
    {"no":24,"t":4.027,"src":"192.168.10.20","dst":"192.168.10.11","proto":"ICMP","len":74,"info":"Echo (ping) reply    id=0x0001, seq=4/1024, ttl=128","ls":["eth","ip","icmp"]},
    {"no":25,"t":5.204,"src":"192.168.10.11","dst":"192.168.10.20","proto":"TCP","len":66,"info":"50214 → 80 [SYN] Seq=0 Win=64240 Len=0 MSS=1460 WS=256 SACK_PERM","ls":["eth","ip","tcp"],"sp":50214,"dp":80,"fl":"S"},
    {"no":26,"t":5.205,"src":"192.168.10.20","dst":"192.168.10.11","proto":"TCP","len":66,"info":"80 → 50214 [SYN, ACK] Seq=0 Ack=1 Win=65535 Len=0 MSS=1460 SACK_PERM WS=256","ls":["eth","ip","tcp"],"sp":80,"dp":50214,"fl":"SA"},
    {"no":27,"t":5.205,"src":"192.168.10.11","dst":"192.168.10.20","proto":"TCP","len":54,"info":"50214 → 80 [ACK] Seq=1 Ack=1 Win=262656 Len=0","ls":["eth","ip","tcp"],"sp":50214,"dp":80,"fl":"A"},
    {"no":28,"t":5.206,"src":"192.168.10.11","dst":"192.168.10.20","proto":"HTTP","len":412,"info":"GET /stock?item=saree-112 HTTP/1.1","ls":["eth","ip","tcp","http"],"sp":50214,"dp":80,"fl":"PA"},
    {"no":29,"t":5.209,"src":"192.168.10.20","dst":"192.168.10.11","proto":"TCP","len":60,"info":"80 → 50214 [ACK] Seq=1 Ack=359 Win=262144 Len=0","ls":["eth","ip","tcp"],"sp":80,"dp":50214,"fl":"A"},
    {"no":30,"t":5.231,"src":"192.168.10.20","dst":"192.168.10.11","proto":"HTTP","len":1236,"info":"HTTP/1.1 200 OK  (text/html)","ls":["eth","ip","tcp","http"],"sp":80,"dp":50214,"fl":"PA"},
    {"no":31,"t":5.232,"src":"192.168.10.11","dst":"192.168.10.20","proto":"TCP","len":54,"info":"50214 → 80 [ACK] Seq=359 Ack=1183 Win=261376 Len=0","ls":["eth","ip","tcp"],"sp":50214,"dp":80,"fl":"A"},
    {"no":32,"t":6.54,"src":"192.168.10.11","dst":"192.168.10.20","proto":"TCP","len":54,"info":"50214 → 80 [FIN, ACK] Seq=359 Ack=1183 Win=261376 Len=0","ls":["eth","ip","tcp"],"sp":50214,"dp":80,"fl":"FA"},
    {"no":33,"t":6.541,"src":"192.168.10.20","dst":"192.168.10.11","proto":"TCP","len":60,"info":"80 → 50214 [FIN, ACK] Seq=1183 Ack=360 Win=262144 Len=0","ls":["eth","ip","tcp"],"sp":80,"dp":50214,"fl":"FA"},
    {"no":34,"t":6.541,"src":"192.168.10.11","dst":"192.168.10.20","proto":"TCP","len":54,"info":"50214 → 80 [ACK] Seq=360 Ack=1184 Win=261376 Len=0","ls":["eth","ip","tcp"],"sp":50214,"dp":80,"fl":"A"},
    {"no":35,"t":7.803,"src":"192.168.10.11","dst":"192.168.10.1","proto":"DNS","len":79,"info":"Standard query 0x5c31 A updates.example.org","ls":["eth","ip","udp","dns"],"sp":62011,"dp":53,"rc":0},
    {"no":36,"t":7.829,"src":"192.168.10.1","dst":"192.168.10.11","proto":"DNS","len":95,"info":"Standard query response 0x5c31 A updates.example.org A 198.51.100.7","ls":["eth","ip","udp","dns"],"sp":53,"dp":62011,"rc":0},
    {"no":37,"t":8.604,"src":"192.168.10.12","dst":"Broadcast","proto":"ARP","len":60,"info":"Who has 192.168.10.20? Tell 192.168.10.12","ls":["eth","arp"],"bc":1,"aip":["192.168.10.12","192.168.10.20"]},
    {"no":38,"t":9.112,"src":"192.168.10.11","dst":"192.168.10.1","proto":"DNS","len":78,"info":"Standard query 0x7d02 A stock.shop.invalid","ls":["eth","ip","udp","dns"],"sp":57390,"dp":53,"rc":0},
    {"no":39,"t":9.14,"src":"192.168.10.1","dst":"192.168.10.11","proto":"DNS","len":78,"info":"Standard query response 0x7d02 No such name A stock.shop.invalid","ls":["eth","ip","udp","dns"],"sp":53,"dp":57390,"rc":3},
    {"no":40,"t":9.655,"src":"192.168.10.11","dst":"203.0.113.50","proto":"TLSv1.3","len":93,"info":"Application Data","ls":["eth","ip","tcp","tls"],"sp":50211,"dp":443,"fl":"PA"},
    {"no":41,"t":9.69,"src":"203.0.113.50","dst":"192.168.10.11","proto":"TCP","len":60,"info":"443 → 50211 [ACK] Seq=3747 Ack=1195 Win=65535 Len=0","ls":["eth","ip","tcp"],"sp":443,"dp":50211,"fl":"A"},
    {"no":42,"t":9.812,"src":"192.168.10.11","dst":"192.168.10.1","proto":"ICMP","len":74,"info":"Echo (ping) request  id=0x0001, seq=5/1280, ttl=128","ls":["eth","ip","icmp"]},
    {"no":43,"t":9.813,"src":"192.168.10.1","dst":"192.168.10.11","proto":"ICMP","len":74,"info":"Echo (ping) reply    id=0x0001, seq=5/1280, ttl=255","ls":["eth","ip","icmp"]}
  ];
  /*CAP-END*/

  const MAC = { '192.168.10.11': '00:d0:ba:11:00:11', '192.168.10.12': '00:d0:ba:11:00:12', '192.168.10.20': '00:d0:ba:11:00:20', '192.168.10.1': '00:01:64:10:00:01' };
  const GWMAC = MAC['192.168.10.1'];
  const BMAC = 'ff:ff:ff:ff:ff:ff';
  const PROTOS = ['frame', 'eth', 'arp', 'ip', 'udp', 'tcp', 'dns', 'icmp', 'http', 'tls'];
  const ip2n = s => s.split('.').reduce((a, x) => a * 256 + (+x), 0);
  const isIp = s => /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split('.').every(x => +x <= 255);
  const r1 = x => Math.round(x * 10) / 10;

  /* which colour family a frame belongs to (used for rows, ticks and bars) */
  function cat(p) {
    if (p.ls.includes('arp')) return 'arp';
    if (p.ls.includes('udp')) return 'udp';
    if (p.ls.includes('icmp')) return 'icmp';
    if (p.ls.includes('tls') || p.ls.includes('http')) return 'app';
    return 'tcp';
  }
  const CATS = {
    arp: { c: 'var(--w2)', t: 'Orange: ARP (no IP header)' },
    udp: { c: 'var(--w4)', t: 'Pink: UDP (here, DNS)' },
    icmp: { c: 'var(--w5)', t: 'Brown: ICMP (ping)' },
    tcp: { c: 'var(--w1)', t: 'Blue: TCP with no data (handshake, ACK, FIN)' },
    app: { c: 'var(--w3)', t: 'Purple: TCP carrying data (HTTP or TLS)' }
  };

  const local = ip => ip in MAC;
  function ethSrc(p) { return p.ls.includes('arp') ? MAC[p.aip[0]] : (local(p.src) ? MAC[p.src] : GWMAC); }
  function ethDst(p) { return p.bc ? BMAC : (p.ls.includes('arp') ? MAC[p.aip[1]] : (local(p.dst) ? MAC[p.dst] : GWMAC)); }
  function tcpLen(p) {
    if (!p.ls.includes('tcp')) return undefined;
    if (p.len === 60 && !(p.fl || '').includes('P')) return 0;
    return p.len - 54 - ((p.fl || '').includes('S') ? 12 : 0);
  }

  /* field values of one frame: an array (a field can occur twice, like ip.addr), or undefined when absent */
  const FIELDS = {
    'frame.number': p => [p.no], 'frame.len': p => [p.len], 'frame.time_relative': p => [p.t],
    'eth.src': p => [ethSrc(p)], 'eth.dst': p => [ethDst(p)], 'eth.addr': p => [ethSrc(p), ethDst(p)],
    'arp.opcode': p => p.ls.includes('arp') ? [p.info.startsWith('Who has') ? 1 : 2] : undefined,
    'arp.src.proto_ipv4': p => p.ls.includes('arp') ? [p.aip[0]] : undefined,
    'arp.dst.proto_ipv4': p => p.ls.includes('arp') ? [p.aip[1]] : undefined,
    'ip.src': p => p.ls.includes('ip') ? [p.src] : undefined,
    'ip.dst': p => p.ls.includes('ip') ? [p.dst] : undefined,
    'ip.addr': p => p.ls.includes('ip') ? [p.src, p.dst] : undefined,
    'tcp.srcport': p => p.ls.includes('tcp') ? [p.sp] : undefined,
    'tcp.dstport': p => p.ls.includes('tcp') ? [p.dp] : undefined,
    'tcp.port': p => p.ls.includes('tcp') ? [p.sp, p.dp] : undefined,
    'tcp.len': p => p.ls.includes('tcp') ? [tcpLen(p)] : undefined,
    'tcp.flags.syn': p => p.ls.includes('tcp') ? [(p.fl || '').includes('S') ? 1 : 0] : undefined,
    'tcp.flags.ack': p => p.ls.includes('tcp') ? [(p.fl || '').includes('A') ? 1 : 0] : undefined,
    'tcp.flags.fin': p => p.ls.includes('tcp') ? [(p.fl || '').includes('F') ? 1 : 0] : undefined,
    'tcp.flags.push': p => p.ls.includes('tcp') ? [(p.fl || '').includes('P') ? 1 : 0] : undefined,
    'udp.srcport': p => p.ls.includes('udp') ? [p.sp] : undefined,
    'udp.dstport': p => p.ls.includes('udp') ? [p.dp] : undefined,
    'udp.port': p => p.ls.includes('udp') ? [p.sp, p.dp] : undefined,
    'dns.flags.response': p => p.ls.includes('dns') ? [p.sp === 53 ? 1 : 0] : undefined,
    'dns.flags.rcode': p => p.ls.includes('dns') ? [p.rc] : undefined,
    'icmp.type': p => p.ls.includes('icmp') ? [/request/.test(p.info) ? 8 : 0] : undefined
  };
  const FIELD_NAMES = Object.keys(FIELDS);

  /* ---------- display filters: a teaching subset of Wireshark's language ---------- */
  function tokens(s) {
    const out = [];
    const re = /\s*(\(|\)|==|!=|>=|<=|>|<|&&|\|\||!|[A-Za-z0-9_.:\/-]+|\S)/y;
    let m;
    re.lastIndex = 0;
    while (re.lastIndex < s.length && (m = re.exec(s))) out.push(m[1]);
    return out.filter(t => t !== undefined && t !== '');
  }
  const OPS = { '==': '==', eq: '==', '!=': '!=', ne: '!=', '>': '>', gt: '>', '<': '<', lt: '<', '>=': '>=', ge: '>=', '<=': '<=', le: '<=' };
  function parseValue(v) {
    if (/^\d+$/.test(v)) return { k: 'n', v: +v };
    if (/^0x[0-9a-f]+$/i.test(v)) return { k: 'n', v: parseInt(v, 16) };
    if (/^\d+\.\d+$/.test(v)) return { k: 'n', v: +v };
    if (isIp(v)) return { k: 'ip', v };
    const n = v.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
    if (n && isIp(n[1]) && +n[2] <= 32) return { k: 'net', v: n[1], p: +n[2] };
    if (/^[0-9a-f]{2}([:-][0-9a-f]{2}){5}$/i.test(v)) return { k: 'mac', v: v.toLowerCase().replace(/-/g, ':') };
    return null;
  }
  function cmp(a, op, b) {
    let x = a, y = b.v;
    if (b.k === 'net') {
      if (!isIp(String(a))) return false;
      const inNet = Math.floor(ip2n(a) / 2 ** (32 - b.p)) === Math.floor(ip2n(b.v) / 2 ** (32 - b.p));
      return op === '==' ? inNet : op === '!=' ? !inNet : false;
    }
    if (b.k === 'ip') { if (!isIp(String(a))) return false; x = ip2n(a); y = ip2n(b.v); }
    if (b.k === 'mac') { x = String(a); }
    if (b.k === 'n' && typeof a !== 'number') return false;
    switch (op) {
      case '==': return x === y; case '!=': return x !== y;
      case '>': return x > y; case '<': return x < y; case '>=': return x >= y; case '<=': return x <= y;
    }
    return false;
  }
  /* returns { ok: true, fn } or { ok: false, err } ; an empty filter shows every frame */
  function parse(src) {
    const s = String(src || '').trim();
    if (!s) return { ok: true, fn: () => true, empty: true };
    const T = tokens(s);
    let i = 0;
    const peek = () => T[i], next = () => T[i++];
    const fail = m => { throw new Error(m); };
    function orE() { let a = andE(); while (peek() && /^(or|\|\|)$/i.test(peek())) { next(); const b = andE(), l = a; a = p => l(p) || b(p); } return a; }
    function andE() { let a = notE(); while (peek() && /^(and|&&)$/i.test(peek())) { next(); const b = notE(), l = a; a = p => l(p) && b(p); } return a; }
    function notE() { if (peek() && /^(not|!)$/i.test(peek())) { next(); const a = notE(); return p => !a(p); } return prim(); }
    function prim() {
      const t = next();
      if (t === undefined) fail('The filter ends too early.');
      if (t === '(') { const a = orE(); if (next() !== ')') fail('A bracket "(" is not closed.'); return a; }
      if (!/^[A-Za-z][A-Za-z0-9_.]*$/.test(t)) fail('"' + t + '" was unexpected in this context.');
      const f = t.toLowerCase();
      if (!PROTOS.includes(f) && !FIELD_NAMES.includes(f)) fail('"' + t + '" is neither a field nor a protocol name.');
      const op = peek() && OPS[peek().toLowerCase()];
      if (!op) {
        if (PROTOS.includes(f)) return f === 'frame' ? () => true : p => p.ls.includes(f);
        return p => FIELDS[f](p) !== undefined;
      }
      next();
      if (PROTOS.includes(f)) fail('"' + t + '" is a protocol name. Compare a field of it, such as ' + (f === 'tcp' ? 'tcp.port' : f === 'ip' ? 'ip.addr' : f + '.something') + '.');
      const vt = next();
      if (vt === undefined) fail('A value is missing after "' + op + '".');
      const v = parseValue(vt);
      if (!v) fail('"' + vt + '" is not a valid value for ' + f + '.');
      return p => {
        const vals = FIELDS[f](p);
        if (vals === undefined) return false;
        return op === '!=' ? vals.every(x => cmp(x, '!=', v)) : vals.some(x => cmp(x, op, v));
      };
    }
    try {
      const fn = orE();
      if (i < T.length) fail('"' + T[i] + '" was unexpected in this context.');
      return { ok: true, fn };
    } catch (e) { return { ok: false, err: e.message }; }
  }
  function filter(list, src) { const r = parse(src); return r.ok ? list.filter(r.fn) : null; }

  /* ---------- capture filters (BPF), as presets ---------- */
  const BPF = {
    '': { t: 'none: keep everything', f: () => true },
    'not arp': { t: 'not arp', f: p => !p.ls.includes('arp') },
    'host 192.168.10.20': { t: 'host 192.168.10.20', f: p => p.ls.includes('arp') ? p.aip.includes('192.168.10.20') : (p.src === '192.168.10.20' || p.dst === '192.168.10.20') },
    'port 53': { t: 'port 53', f: p => (p.ls.includes('tcp') || p.ls.includes('udp')) && (p.sp === 53 || p.dp === 53) },
    'tcp port 443': { t: 'tcp port 443', f: p => p.ls.includes('tcp') && (p.sp === 443 || p.dp === 443) }
  };
  const captured = cf => CAP.filter((BPF[cf] || BPF['']).f);

  /* ---------- statistics ---------- */
  function props(list) {
    const n = list.length, bytes = list.reduce((a, p) => a + p.len, 0);
    const span = n > 1 ? Math.round((list[n - 1].t - list[0].t) * 1000) / 1000 : 0;
    return { n, bytes, span, pps: span ? n / span : 0, avg: n ? bytes / n : 0, Bps: span ? bytes / span : 0, bps: span ? 8 * bytes / span : 0 };
  }
  const HIER = [['frame', 'Frame', 0], ['eth', 'Ethernet', 1], ['arp', 'Address Resolution Protocol', 2], ['ip', 'Internet Protocol Version 4', 2], ['udp', 'User Datagram Protocol', 3], ['dns', 'Domain Name System', 4], ['tcp', 'Transmission Control Protocol', 3], ['tls', 'Transport Layer Security', 4], ['http', 'Hypertext Transfer Protocol', 4], ['icmp', 'Internet Control Message Protocol', 3]];
  function hierarchy(list) {
    const n = list.length;
    return HIER.map(([k, name, depth]) => {
      const has = list.filter(p => k === 'frame' || p.ls.includes(k));
      const end = has.filter(p => (p.ls.length ? p.ls[p.ls.length - 1] : 'frame') === k);
      return { k, name, depth, pkts: has.length, pct: n ? 100 * has.length / n : 0, bytes: has.reduce((a, p) => a + p.len, 0), end: end.length };
    }).filter(r => r.pkts > 0);
  }
  function conversations(list) {
    const m = {};
    list.filter(p => p.ls.includes('ip')).forEach(p => {
      const [a, b] = [p.src, p.dst].sort((x, y) => ip2n(x) - ip2n(y));
      const c = m[a + '|' + b] || (m[a + '|' + b] = { a, b, pkts: 0, bytes: 0, ab: 0, ba: 0, abB: 0, baB: 0, t0: p.t, t1: p.t });
      c.pkts++; c.bytes += p.len; c.t1 = p.t;
      if (p.src === a) { c.ab++; c.abB += p.len; } else { c.ba++; c.baB += p.len; }
    });
    return Object.values(m).map(c => Object.assign(c, { dur: Math.round((c.t1 - c.t0) * 1000) / 1000 })).sort((x, y) => y.bytes - x.bytes);
  }
  function endpoints(list) {
    const m = {};
    list.filter(p => p.ls.includes('ip')).forEach(p => {
      [[p.src, 'tx'], [p.dst, 'rx']].forEach(([ip, d]) => {
        const e = m[ip] || (m[ip] = { ip, pkts: 0, bytes: 0, tx: 0, rx: 0, txB: 0, rxB: 0 });
        e.pkts++; e.bytes += p.len; e[d]++; e[d + 'B'] += p.len;
      });
    });
    return Object.values(m).sort((x, y) => y.bytes - x.bytes);
  }
  /* packets in each 1-second interval, from the first frame of the whole capture */
  function io(list, width) {
    width = width || 1;
    const nb = Math.floor(CAP[CAP.length - 1].t / width) + 1;
    const b = new Array(nb).fill(0);
    list.forEach(p => { b[Math.floor((p.t - CAP[0].t) / width)]++; });
    return b;
  }
  const pctTxt = (k, n) => (n ? (100 * k / n).toFixed(1) : '0.0') + '%';

  const core = { CAP, BPF, MAC, cat, parse, filter, captured, props, hierarchy, conversations, endpoints, io, tcpLen, ethSrc, ethDst, pctTxt, r1, FIELD_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined' || !window.Cls) return;

  /* =================== page parts =================== */
  const { svg, $, $$, seg } = window.Cls;
  const PG = Object.assign({}, core);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (x, d) => Number(x).toFixed(d === undefined ? 1 : d);

  /* ---------- copy buttons ---------- */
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

  /* ---------- operating-system tabs ---------- */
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

  const catKey = cats => cats.map(k => '<span><i style="--c:' + CATS[k].c + '"></i>' + CATS[k].t + '</span>').join('');
  const ALLCATS = ['arp', 'udp', 'icmp', 'tcp', 'app'];

  /* ---------- scroll scene: one monitoring session ---------- */
  const SS = $('#mon-svg');
  if (SS) {
    const G = svg('g', {}, SS);
    const T = (x, y, t, cls, extra) => { const e = svg('text', Object.assign({ x, y, class: cls || 'svgt' }, extra || {}), G); e.textContent = t; return e; };
    const R = (x, y, w, h, cls, style) => svg('rect', Object.assign({ x, y, width: w, height: h, rx: 4, class: cls || 'cellr' }, style ? { style } : {}), G);
    const bar = (text, state) => { R(8, 6, 344, 22, 'fbar ' + (state || '')); T(14, 21, text || 'Apply a display filter ...', 'svgt'); };
    const X = t => 24 + t * 32;
    const timeline = (show, bad) => {
      svg('line', { x1: 20, y1: 168, x2: 344, y2: 168, class: 'axis' }, G);
      for (let s = 0; s <= 10; s++) { svg('line', { x1: X(s), y1: 168, x2: X(s), y2: 172, class: 'axis' }, G); T(X(s), 182, String(s), 'svgtag', { 'text-anchor': 'middle' }); }
      T(184, 194, 'time (s) since the first frame', 'svgtag', { 'text-anchor': 'middle' });
      CAP.forEach(p => {
        const h = 10 + 70 * p.len / 1514;
        const on = !show || show.includes(p);
        svg('line', { x1: X(p.t), y1: 168, x2: X(p.t), y2: 168 - h, class: 'tick' + (on ? '' : ' off'), style: '--c:' + (bad && bad.includes(p) ? 'var(--bad)' : CATS[cat(p)].c) }, G);
      });
    };
    const status = (shown, extra) => { R(8, 204, 344, 20, 'cellr'); T(14, 218, 'Packets: ' + CAP.length + ' · Displayed: ' + shown + ' (' + pctTxt(shown, CAP.length) + ')' + (extra || ''), 'svgt'); };
    const P0 = props(CAP);
    const top = conversations(CAP);
    const S = [
      { key: () => '<span><i style="--c:var(--w1)"></i>Blue line: live traffic on that interface</span>', count: 'Pick the interface <b>with traffic</b>', draw: () => {
        T(8, 20, 'Capture: using this filter: (empty)', 'svgb');
        [['Ethernet', [2, 9, 4, 12, 6, 14, 5, 10, 13, 7]], ['Wi-Fi', [0, 0, 1, 0, 0, 0, 1, 0, 0, 0]], ['Adapter for loopback traffic capture', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]]].forEach(([n, v], j) => {
          const y = 44 + j * 44;
          R(8, y, 344, 34, j === 0 ? 'cellr hl' : 'cellr');
          T(16, y + 21, n, 'svgt');
          svg('polyline', { points: v.map((h, k) => (250 + k * 10) + ',' + (y + 28 - h * 1.6)).join(' '), class: 'link w1', style: 'stroke-width:1.6' }, G);
        });
        T(8, 196, 'Double-click Ethernet to start. Wi-Fi and loopback are nearly flat.', 'svgtag');
      } },
      { key: () => '<span><i style="--c:var(--signal)"></i>Blue row: the filter chosen (none)</span>', count: 'Capture filter: <b>none</b>, keep all ' + CAP.length, draw: () => {
        T(8, 20, 'A capture filter decides what is SAVED', 'svgb');
        Object.keys(BPF).forEach((k, j) => {
          const y = 34 + j * 30, n = captured(k).length;
          R(8, y, 344, 24, k === '' ? 'cellr hl' : 'cellr');
          T(16, y + 16, (k || '(empty)'), 'svgt');
          T(344, y + 16, 'would keep ' + n + ' of ' + CAP.length, 'svgtag', { 'text-anchor': 'end' });
        });
        T(8, 196, 'Frames a capture filter rejects are never stored.', 'svgtag');
      } },
      { key: () => catKey(ALLCATS), count: CAP.length + ' frames in <b>' + P0.span.toFixed(3) + ' s</b>', draw: () => { bar(); timeline(); status(CAP.length); } },
      { key: () => catKey(['udp']) + '<span><i style="--c:var(--ok)"></i>Green bar: valid filter</span>', count: 'dns: <b>' + filter(CAP, 'dns').length + '</b> displayed', draw: () => { const f = filter(CAP, 'dns'); bar('dns', 'ok'); timeline(f); status(f.length); } },
      { key: () => '<span><i style="--c:var(--ok)"></i>Green bar: valid filter</span><span><i style="--c:var(--wbase)"></i>Grey: frames not yet sorted</span>', count: 'ip.addr == 192.168.10.20: <b>?</b>', draw: () => { bar('ip.addr == 192.168.10.20', 'ok'); timeline([]); status(0, ' ... ?'); } },
      { key: () => catKey(['icmp', 'tcp', 'app']) + '<span><i style="--c:var(--ok)"></i>Green bar: valid filter</span>', count: 'ip.addr == 192.168.10.20: <b>' + filter(CAP, 'ip.addr == 192.168.10.20').length + '</b> displayed', draw: () => { const f = filter(CAP, 'ip.addr == 192.168.10.20'); bar('ip.addr == 192.168.10.20', 'ok'); timeline(f); status(f.length); } },
      { key: () => '<span><i style="--c:var(--bad)"></i>Red bar: the filter is not valid</span>', count: '<b style="color:var(--bad)">Red bar</b>: nothing applied', draw: () => { bar('ip.address == 192.168.10.20', 'bad'); timeline(); status(CAP.length); T(8, 44, parse('ip.address == 192.168.10.20').err, 'svgtag', { style: 'fill:var(--bad)' }); } },
      { key: () => '<span><i style="--c:var(--signal)"></i>Blue: the numbers to copy into your record</span>', count: 'Average <b>' + fmt(P0.bps / 1000, 2) + ' kbit/s</b>', draw: () => {
        T(8, 20, 'Statistics, Capture File Properties', 'svgb');
        [['Packets', String(P0.n)], ['Time span, s', P0.span.toFixed(3)], ['Average pps', fmt(P0.pps)], ['Average packet size, B', fmt(P0.avg)], ['Bytes', String(P0.bytes)], ['Average bytes/s', fmt(P0.Bps)], ['Average bits/s', fmt(P0.bps)]].forEach(([k, v], j) => {
          const y = 32 + j * 24; R(8, y, 344, 20, j === 6 ? 'cellr hl' : 'cellr'); T(16, y + 14, k, 'svgt'); T(344, y + 14, v, 'svgt', { 'text-anchor': 'end' });
        });
      } },
      { key: () => '<span><i style="--c:var(--wbase)"></i>Grey: lower layers (every frame has them)</span>' + catKey(ALLCATS), count: 'TCP in <b>' + fmt(hierarchy(CAP).find(r => r.k === 'tcp').pct) + '%</b> of frames', draw: () => {
        T(8, 20, 'Statistics, Protocol Hierarchy (% of packets)', 'svgb');
        const col = { arp: CATS.arp.c, udp: CATS.udp.c, dns: CATS.udp.c, icmp: CATS.icmp.c, tcp: CATS.tcp.c, tls: CATS.app.c, http: CATS.app.c };
        hierarchy(CAP).forEach((r, j) => {
          const y = 30 + j * 17;
          T(8 + r.depth * 8, y + 11, r.name.replace('Internet Protocol Version 4', 'IPv4').replace('Transmission Control Protocol', 'TCP').replace('User Datagram Protocol', 'UDP').replace('Internet Control Message Protocol', 'ICMP').replace('Address Resolution Protocol', 'ARP').replace('Domain Name System', 'DNS').replace('Transport Layer Security', 'TLS').replace('Hypertext Transfer Protocol', 'HTTP'), 'svgt');
          svg('rect', { x: 120, y: y + 2, width: Math.max(1, 1.9 * r.pct), height: 11, rx: 2, style: 'fill:' + (col[r.k] || 'var(--wbase)') }, G);
          T(352, y + 11, fmt(r.pct) + '% (' + r.pkts + ')', 'svgtag', { 'text-anchor': 'end' });
        });
      } },
      { key: () => '<span><i style="--c:var(--signal)"></i>Blue bar: the busiest pair (top talker)</span><span><i style="--c:var(--wbase)"></i>Grey bars: the other pairs</span>', count: 'Top talker: <b>' + top[0].b + '</b>', draw: () => {
        T(8, 20, 'Statistics, Conversations, IPv4 tab (bytes)', 'svgb');
        const max = top[0].bytes;
        top.forEach((c, j) => {
          const y = 36 + j * 46;
          T(8, y + 10, c.a + ' and ' + c.b, 'svgt');
          svg('rect', { x: 8, y: y + 16, width: 250 * c.bytes / max, height: 14, rx: 3, style: 'fill:' + (j ? 'var(--wbase)' : 'var(--signal)') }, G);
          T(352, y + 27, c.bytes + ' B, ' + c.pkts + ' pkts', 'svgtag', { 'text-anchor': 'end' });
        });
        T(8, 196, 'The payment server moved ' + fmt(100 * top[0].bytes / P0.bytes) + '% of all bytes.', 'svgtag');
      } },
      { key: () => '<span><i style="--c:var(--wbase)"></i>Grey bars: all packets in each second</span>', count: 'Busiest second: <b>0 to 1 s</b>, ' + io(CAP)[0] + ' packets', draw: () => {
        T(8, 20, 'Statistics, I/O Graphs (packets per 1 s)', 'svgb');
        const b = io(CAP);
        svg('line', { x1: 20, y1: 168, x2: 344, y2: 168, class: 'axis' }, G);
        b.forEach((v, s) => {
          svg('rect', { x: X(s) + 2, y: 168 - v * 8, width: 28, height: v * 8, style: 'fill:var(--wbase)' }, G);
          T(X(s) + 16, 164 - v * 8, String(v), 'svgtag', { 'text-anchor': 'middle' });
          T(X(s) + 16, 182, s + '', 'svgtag', { 'text-anchor': 'middle' });
        });
        T(184, 196, 'second of the capture', 'svgtag', { 'text-anchor': 'middle' });
      } },
      { key: () => '<span><i style="--c:var(--bad)"></i>Red: the DNS answer that reports an error</span><span><i style="--c:var(--ok)"></i>Green bar: valid filter</span>', count: 'Problem found: <b style="color:var(--bad)">1 failed lookup</b>', draw: () => { const f = filter(CAP, 'dns.flags.rcode != 0'); bar('dns.flags.rcode != 0', 'ok'); timeline(f, f); status(f.length); T(8, 44, 'Frame ' + f[0].no + ': ' + f[0].info, 'svgtag', { style: 'fill:var(--bad)' }); } }
    ];
    const key = $('#mon-key');
    const draw = i => {
      const st = S[i] || S[0];
      while (G.firstChild) G.removeChild(G.firstChild);
      st.draw();
      $('#mon-count').innerHTML = st.count;
      key.innerHTML = st.key();
    };
    draw(0);
    Path.scrolly($('#mon-scrolly'), draw);
  }

  /* ---------- lab: capture filter, display filter, packet list, statistics ---------- */
  const LAB = $('#lab-ws');
  if (LAB) {
    const cf = $('#ws-cf'), df = $('#ws-df');
    cf.innerHTML = Object.keys(BPF).map(k => '<option value="' + esc(k) + '">' + esc(BPF[k].t) + '</option>').join('');
    let tab = 'props', sel = null;
    const state = { cap: CAP, shown: CAP };
    const srcCol = p => p.ls.includes('arp') ? ethSrc(p) : p.src;
    const dstCol = p => p.ls.includes('arp') ? (p.bc ? 'Broadcast' : ethDst(p)) : p.dst;
    const apply = () => {
      const cap = captured(cf.value);
      const r = parse(df.value);
      const fb = $('#ws-bar');
      fb.className = 'fbarh ' + (r.empty ? '' : r.ok ? 'ok' : 'bad');
      $('#ws-err').textContent = r.ok ? (r.empty ? 'No display filter: every captured frame is shown.' : 'Valid filter.') : r.err;
      $('#ws-err').className = 'small ' + (r.ok ? '' : 'hl-bad');
      state.cap = cap;
      if (r.ok) state.shown = cap.filter(r.fn);
      const shown = state.shown;
      $('#ws-status').textContent = 'Packets: ' + cap.length + ' · Displayed: ' + shown.length + ' (' + pctTxt(shown.length, cap.length) + ')';
      $('#ws-list').innerHTML = shown.map(p => '<tr data-no="' + p.no + '" class="c-' + cat(p) + (sel === p.no ? ' on' : '') + '"><td>' + p.no + '</td><td>' + p.t.toFixed(3) + '</td><td>' + esc(srcCol(p)) + '</td><td>' + esc(dstCol(p)) + '</td><td>' + esc(p.proto) + '</td><td>' + p.len + '</td><td>' + esc(p.info) + '</td></tr>').join('') ||
        '<tr><td colspan="7">No frame matches this filter.</td></tr>';
      const used = ALLCATS.filter(k => shown.some(p => cat(p) === k));
      $('#ws-key').innerHTML = catKey(used.length ? used : ALLCATS);
      stats();
      return r;
    };
    const pickRow = no => {
      sel = no;
      const p = CAP.find(x => x.no === no);
      $$('#ws-list tr').forEach(r => r.classList.toggle('on', +r.dataset.no === no));
      const names = { eth: 'Ethernet II', arp: 'ARP', ip: 'IPv4', udp: 'UDP', tcp: 'TCP', dns: 'DNS', icmp: 'ICMP', http: 'HTTP', tls: 'TLS' };
      $('#ws-pick').innerHTML = '<b>Frame ' + p.no + ': ' + p.len + ' bytes</b> · layers: Frame, ' + p.ls.map(l => names[l]).join(', ') +
        '<br>Ethernet ' + ethSrc(p) + ' to ' + ethDst(p) + (p.ls.includes('ip') ? ' · IP ' + p.src + ' to ' + p.dst : ' · ARP: no IP header') +
        (p.sp !== undefined ? ' · ports ' + p.sp + ' to ' + p.dp : '') + (tcpLen(p) !== undefined ? ' · TCP data ' + tcpLen(p) + ' bytes' : '') +
        '<br><span class="dim">Right-click it in Wireshark, Conversation Filter, IPv4, to show only its pair.</span>';
    };
    const tbl = (head, rows) => '<div class="tablewrap"><table class="t st"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
    function stats() {
      const cap = state.cap, shown = state.shown, out = $('#ws-stat');
      if (tab === 'props') {
        const a = props(cap), b = props(shown);
        out.innerHTML = tbl(['Measurement', 'Captured', 'Displayed'], [['Packets', a.n, b.n], ['Time span, s', a.span.toFixed(3), b.span.toFixed(3)], ['Average pps', fmt(a.pps), fmt(b.pps)], ['Average packet size, B', fmt(a.avg), fmt(b.avg)], ['Bytes', a.bytes, b.bytes], ['Average bytes/s', fmt(a.Bps), fmt(b.Bps)], ['Average bits/s', fmt(a.bps), fmt(b.bps)]].map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'));
      } else if (tab === 'hier') {
        const col = { arp: 'arp', udp: 'udp', dns: 'udp', icmp: 'icmp', tcp: 'tcp', tls: 'app', http: 'app' };
        out.innerHTML = tbl(['Protocol', '% packets', 'Packets', 'Frame bytes', 'End packets'], hierarchy(shown).map(r => '<tr><td style="padding-left:' + (6 + r.depth * 12) + 'px">' + r.name + '</td><td><span class="hb" style="--c:' + (col[r.k] ? CATS[col[r.k]].c : 'var(--wbase)') + ';--w:' + r.pct.toFixed(1) + '%"></span>' + fmt(r.pct) + '</td><td>' + r.pkts + '</td><td>' + r.bytes + '</td><td>' + r.end + '</td></tr>'));
      } else if (tab === 'conv') {
        const all = props(shown).bytes;
        out.innerHTML = tbl(['Address A', 'Address B', 'Packets', 'Bytes', 'A to B', 'B to A', 'Duration, s'], conversations(shown).map((c, j) => '<tr class="' + (j ? '' : 'topt') + '"><td>' + c.a + '</td><td>' + c.b + '</td><td>' + c.pkts + '</td><td>' + c.bytes + ' (' + pctTxt(c.bytes, all) + ')</td><td>' + c.ab + '</td><td>' + c.ba + '</td><td>' + c.dur.toFixed(3) + '</td></tr>')) || '<p class="small">No IPv4 frames are displayed.</p>';
      } else if (tab === 'ends') {
        out.innerHTML = tbl(['Address', 'Packets', 'Bytes', 'Tx packets', 'Rx packets'], endpoints(shown).map(e => '<tr><td>' + e.ip + '</td><td>' + e.pkts + '</td><td>' + e.bytes + '</td><td>' + e.tx + '</td><td>' + e.rx + '</td></tr>'));
      } else {
        const a = io(cap), b = io(shown), mx = Math.max(1, ...a);
        out.innerHTML = '<svg class="iog" viewBox="0 0 360 150" role="img" aria-label="Packets per second">' + a.map((v, s) => {
          const x = 14 + s * 34, h1 = 110 * v / mx, h2 = 110 * b[s] / mx;
          return '<rect x="' + x + '" y="' + (124 - h1) + '" width="28" height="' + h1 + '" style="fill:var(--wbase)"></rect><rect x="' + (x + 6) + '" y="' + (124 - h2) + '" width="16" height="' + h2 + '" style="fill:var(--signal)"></rect><text class="svgtag" x="' + (x + 14) + '" y="' + (120 - h1) + '" text-anchor="middle">' + b[s] + '/' + v + '</text><text class="svgtag" x="' + (x + 14) + '" y="138" text-anchor="middle">' + s + '</text>';
        }).join('') + '<text class="svgtag" x="180" y="149" text-anchor="middle">second of the capture</text></svg><div class="wkey"><span><i style="--c:var(--wbase)"></i>Grey: all captured packets in that second</span><span><i style="--c:var(--signal)"></i>Blue: packets that pass the display filter</span></div>';
      }
    }
    PG.ws = { apply, set: (c, d) => { cf.value = c; df.value = d; return apply(); }, state, tab: t => { tab = t; stats(); }, pick: pickRow };
    $('#ws-apply').addEventListener('click', apply);
    df.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
    df.addEventListener('input', () => { const r = parse(df.value); $('#ws-bar').className = 'fbarh ' + (r.empty ? '' : r.ok ? 'ok' : 'bad'); });
    cf.addEventListener('change', apply);
    $('#ws-chips').addEventListener('click', e => { const b = e.target.closest('button[data-f]'); if (b) { df.value = b.dataset.f; apply(); } });
    $('#ws-list').addEventListener('click', e => { const r = e.target.closest('tr[data-no]'); if (r) pickRow(+r.dataset.no); });
    seg($('#ws-tabs'), v => { tab = v; stats(); })('props');
    /* filter builder: protocol and address to a display filter */
    const bp = { proto: '', addr: '', dir: 'ip.addr' };
    const build = () => {
      const parts = [];
      if (bp.proto) parts.push(bp.proto);
      if (bp.addr) parts.push(bp.dir + ' == ' + bp.addr);
      df.value = parts.join(' && ');
      $('#ws-built').textContent = df.value || '(empty filter: show everything)';
      apply();
    };
    seg($('#ws-proto'), v => { bp.proto = v; build(); });
    seg($('#ws-dir'), v => { bp.dir = v; build(); });
    $('#ws-addr').addEventListener('change', () => { bp.addr = $('#ws-addr').value; build(); });
    apply();
  }

  window.PracticalPage = PG;
})();
