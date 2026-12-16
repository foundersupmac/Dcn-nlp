/* L12 IPv4 addressing and forwarding of IP packets */
(function () {
  const { svg, $, $$, seg } = window.Cls;
  const clr = el => { while (el.firstChild) el.removeChild(el.firstChild); };
  const T = (p, x, y, s, cls, anchor) => { const t = svg('text', { class: 'tx ' + (cls || ''), x, y, 'text-anchor': anchor || 'middle' }, p); t.textContent = s; return t; };
  const R = (p, x, y, w, h, cls, rx) => svg('rect', { class: cls, x, y, width: Math.max(0, w), height: h, rx: rx == null ? 4 : rx }, p);
  const L = (p, x1, y1, x2, y2, cls) => svg('line', { class: cls, x1, y1, x2, y2 }, p);
  const C = (p, cx, cy, r, cls) => svg('circle', { class: cls, cx, cy, r }, p);
  const keyHTML = items => (items || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const big = x => x.toLocaleString('en-US');

  /* ---------- address arithmetic (unsigned 32-bit) ---------- */
  function ipToInt(s) {
    const m = /^\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*$/.exec(s || '');
    if (!m) return null;
    const b = m.slice(1).map(Number);
    if (b.some(v => v > 255)) return null;
    return ((b[0] * 256 + b[1]) * 256 + b[2]) * 256 + b[3];
  }
  const intToIp = v => [24, 16, 8, 0].map(s => Math.floor(v / Math.pow(2, s)) % 256).join('.');
  const maskInt = n => n === 0 ? 0 : (Math.pow(2, 32) - Math.pow(2, 32 - n));
  function block(ip, n) {
    const N = Math.pow(2, 32 - n), first = Math.floor(ip / N) * N;
    return { N, first, last: first + N - 1, mask: maskInt(n) };
  }
  function classOf(ip) {
    const f = Math.floor(ip / 16777216);
    return f < 128 ? 'A' : f < 192 ? 'B' : f < 224 ? 'C' : f < 240 ? 'D' : 'E';
  }
  const bits32 = v => { let s = ''; for (let i = 31; i >= 0; i--) s += Math.floor(v / Math.pow(2, i)) % 2; return s; };
  const bin8 = n => n.toString(2).padStart(8, '0');

  /* ====================== scene 1: reading an address ====================== */
  const A = $('#ad-sv');
  const EX = ipToInt('205.16.37.39');
  function strip(y, cls, bitsStr, small) {
    const s = bitsStr || bits32(EX);
    for (let i = 0; i < 32; i++) {
      const o = Math.floor(i / 8), x = 8 + o * 88 + (i % 8) * 10;
      R(A, x, y, 10, 22, 'bit ' + (typeof cls === 'function' ? cls(i) : cls), 1);
      T(A, x + 5, y + 15, s[i], 'sm');
    }
  }
  const octCls = i => 'c' + (Math.floor(i / 8) + 1);
  function lastByteRows(rows) {
    rows.forEach(([lab, bitsS, cls, sub], r) => {
      const y = 40 + r * 44 + (r === 2 ? 10 : 0);
      T(A, 8, y + 19, lab, r === 2 ? 'sig' : '', 'start');
      T(A, 128, y + 19, sub, 'm sm', 'end');
      for (let i = 0; i < 8; i++) { R(A, 140 + i * 26, y, 24, 28, 'bit ' + (r === 2 ? (bitsS[i] === '1' ? 'ok' : '') : cls(i)), 3); T(A, 152 + i * 26, y + 19, bitsS[i], r === 2 ? 'ok' : ''); }
    });
    L(A, 136, 128, 352, 128, 'tl-ax');
  }
  const CLS5 = [['A', 0, 128, 'c1', '0'], ['B', 128, 64, 'c2', '10'], ['C', 192, 32, 'c3', '110'], ['D', 224, 16, 'c4', '1110'], ['E', 240, 16, 'c5', '1111']];
  function classBar(mark) {
    CLS5.forEach(([nm, s, w, c, lead]) => { const x = 20 + s * 1.25; R(A, x, 90, w * 1.25, 30, 'seg1 ' + c, 0); T(A, x + w * 0.625, 82, lead, 'sm ' + c); T(A, x + w * 0.625, 136, nm, c); });
    T(A, 20, 170, 'A 0 to 127 · B 128 to 191 · C 192 to 223', 'sm', 'start'); T(A, 20, 186, 'D 224 to 239 (multicast) · E 240 to 255', 'sm', 'start');
    T(A, 20, 60, 'first byte decides the class', 'm', 'start');
    if (mark) { L(A, 276, 84, 276, 126, 'tl-ax'); T(A, 180, 216, '205 = 11001101 → class ?', 'big st'); }
  }
  const KO = [['w1', 'Byte 1'], ['w2', 'Byte 2'], ['w3', 'Byte 3'], ['w4', 'Byte 4']];
  const KPS = [['w1', 'Prefix (network part)'], ['w2', 'Suffix (host part)']];
  const SA = [
    () => { clr(A); T(A, 180, 36, '205.16.37.39', 'big'); strip(60, octCls); ['205', '16', '37', '39'].forEach((v, o) => T(A, 48 + o * 88, 104, v, 'c' + (o + 1)));
      T(A, 180, 140, '32 bits = 4 bytes, each 0 to 255', 'm'); return ['<b>32</b> bits, 4 bytes', KO]; },
    () => { clr(A); const b = bin8(37); [128, 64, 32, 16, 8, 4, 2, 1].forEach((p, i) => { T(A, 54 + i * 36, 70, String(p), 'm sm'); R(A, 38 + i * 36, 80, 32, 32, 'bit ' + (b[i] === '1' ? 'ok' : ''), 3); T(A, 54 + i * 36, 101, b[i], b[i] === '1' ? 'ok' : ''); });
      T(A, 180, 150, '32 + 4 + 1 = 37', 'sig'); T(A, 180, 40, 'third byte of 205.16.37.39', 'm');
      return ['00100101 = <b>37</b>', [['ok', 'Green: bit is 1, add its place value']]]; },
    () => { clr(A); R(A, 20, 90, 320, 30, 'fr sel', 4); T(A, 180, 50, '2³² = 4,294,967,296 addresses', 'sig');
      T(A, 20, 82, '0.0.0.0', 'sm', 'start'); T(A, 340, 82, '255.255.255.255', 'sm', 'end');
      L(A, 276, 90, 276, 150, 'tl-grid'); T(A, 276, 166, '205.16.37.39', 'st');
      return ['<b>4,294,967,296</b> addresses', [['signal', 'The whole IPv4 address space'], ['story', 'Where our address sits']]]; },
    () => { clr(A); classBar(false); return ['Class from the <b>first bits</b>', [['w1', 'A: half the space'], ['w2', 'B: a quarter'], ['w3', 'C: an eighth'], ['w4', 'D'], ['w5', 'E']]]; },
    () => { clr(A); classBar(true); return ['205.16.37.39 is class <b>?</b>', [['w1', 'A'], ['w2', 'B'], ['w3', 'C'], ['w4', 'D'], ['w5', 'E']]]; },
    () => { clr(A); [['A', 8, '255.0.0.0'], ['B', 16, '255.255.0.0'], ['C', 24, '255.255.255.0']].forEach(([nm, k, m], r) => {
        const y = 30 + r * 66; T(A, 20, y + 15, nm, 'big', 'start'); R(A, 44, y, k * 9, 20, 'seg1 c1', 0); R(A, 44 + k * 9, y, (32 - k) * 9, 20, 'seg1 c2', 0);
        T(A, 44, y + 36, 'netid ' + k + ' + hostid ' + (32 - k) + ' · default mask ' + m, 'sm', 'start'); });
      return ['C: <b>24</b> bits netid, 8 hostid', [['w1', 'Netid (network part)'], ['w2', 'Hostid (host part)']]]; },
    () => { clr(A); T(A, 20, 76, 'one class B block: 65,536 addresses', 'm', 'start'); R(A, 20, 86, 320, 30, 'fr hi', 2); R(A, 21, 87, 2, 28, 'seg1 c1', 0);
      T(A, 20, 140, 'needed: 300', 'c1', 'start'); T(A, 340, 140, 'unused: 65,236 (99.5%)', 'st', 'end');
      T(A, 20, 186, 'one class C block: 256, too small for 300', 'm', 'start');
      return ['Wasted: <b>65,236</b> addresses', [['w1', 'Addresses used (300)'], ['story', 'Orange: unused, wasted']]]; },
    () => { clr(A); T(A, 180, 36, 'a.b.c.d/n', 'big'); strip(60, i => i < 28 ? 'c1' : 'c2');
      T(A, 8, 104, 'prefix: first n bits', 'c1', 'start'); T(A, 352, 104, 'suffix: 32 − n', 'c2', 'end');
      T(A, 180, 150, 'block size N = 2^(32 − n)', 'sig'); T(A, 180, 172, 'mask = n ones, then 32 − n zeros', 'm');
      return ['/n: prefix <b>n</b>, suffix <b>32 − n</b>', KPS]; },
    () => { clr(A); T(A, 180, 36, '205.16.37.39/28', 'big'); strip(60, i => i < 28 ? 'c1' : 'c2');
      T(A, 8, 104, 'prefix 28', 'c1', 'start'); T(A, 352, 104, 'suffix ?', 'c2', 'end'); T(A, 180, 160, 'N = ?', 'big st');
      return ['Block size: <b>?</b>', KPS]; },
    () => { clr(A); lastByteRows([['39', bin8(39), i => (i < 4 ? 'c1' : 'c2'), '205.16.37.'], ['mask 240', bin8(240), () => '', '255.255.255.'], ['AND', bin8(32), null, '205.16.37.']]);
      T(A, 180, 210, 'first address 205.16.37.32 · N = 2⁴ = 16', 'sig');
      return ['first = <b>205.16.37.32</b>', [['w1', 'Prefix bits kept'], ['w2', 'Suffix bits'], ['ok', 'Green: result bit is 1']]]; },
    () => { clr(A); lastByteRows([['39', bin8(39), i => (i < 4 ? 'c1' : 'c2'), '205.16.37.'], ['NOT mask', bin8(15), () => '', '0.0.0.'], ['OR', bin8(47), null, '205.16.37.']]);
      T(A, 180, 210, 'last address 205.16.37.47 · 14 usable hosts', 'sig');
      return ['last = <b>205.16.37.47</b>', [['w1', 'Prefix bits kept'], ['w2', 'Suffix bits'], ['ok', 'Green: result bit is 1']]]; }
  ];
  Path.scrolly($('#addr-scrolly'), i => { const [c, k] = (SA[i] || SA[0])(); $('#ad-count').innerHTML = c; $('#ad-key').innerHTML = keyHTML(k); });

  /* ====================== scene 2: cutting a block ====================== */
  const B = $('#sb-sv');
  const BX = a => 20 + a * 1.25;
  function bar(title) {
    R(B, BX(0), 60, 320, 34, 'fr ghost', 0);
    [0, 64, 128, 192].forEach(a => { L(B, BX(a), 96, BX(a), 102, 'tl-ax'); T(B, BX(a), 114, '.' + a, 'm sm', a === 0 ? 'start' : 'middle'); });
    T(B, BX(256), 114, '.255', 'm sm', 'end');
    T(B, 20, 30, title, 'm', 'start');
  }
  function blk(a, n, c, lab, above) { R(B, BX(a), 60, n * 1.25, 34, 'fr ' + c, 0); if (lab) T(B, above ? BX(a) + n * 0.625 : BX(a) + n * 0.625, above ? 52 : 81, lab, above ? 'sm ' + c : c); }
  function rows(list) {
    T(B, 20, 140, 'part', 'm sm', 'start'); T(B, 96, 140, 'block', 'm sm', 'start'); T(B, 232, 140, 'range', 'm sm', 'start'); T(B, 340, 140, 'size', 'm sm', 'end');
    list.forEach(([a, b, c, d, cls], i) => { const y = 158 + i * 18; T(B, 20, y, a, 'sm ' + (cls || ''), 'start'); T(B, 96, y, b, 'sm', 'start'); T(B, 232, y, c, 'sm', 'start'); T(B, 340, y, d, 'sm', 'end'); });
  }
  const RS = ['Surat', '14.24.74.0/25', '.0 to .127', '128', 'c1'], RA = ['Ahmedabad', '14.24.74.128/26', '.128 to .191', '64', 'c2'], RM = ['Mumbai', '14.24.74.192/28', '.192 to .207', '16', 'c3'];
  const KB = [['w1', 'Surat'], ['w2', 'Ahmedabad'], ['w3', 'Mumbai']];
  const SB = [
    () => { clr(B); bar('14.24.74.0/24'); R(B, BX(0), 60, 320, 34, 'fr sel', 0); T(B, 180, 81, '256 addresses: .0 to .255', 'sig'); return ['<b>256</b> addresses', [['signal', 'The whole block from the ISP']]]; },
    () => { clr(B); bar('14.24.74.0/24'); for (let a = 16; a < 256; a += 16) L(B, BX(a), 60, BX(a), 94, 'tl-grid');
      ['1. size N is a power of 2', '2. first address divisible by N', '3. give out the biggest block first'].forEach((s, i) => T(B, 20, 150 + i * 22, s, i === 2 ? 'sig' : '', 'start'));
      return ['Rules: size <b>2ᵏ</b>, aligned start', [['', 'Dashed lines: every 16 addresses']]]; },
    () => { clr(B); bar('needs: 120, 60, 10'); blk(0, 128, 'c1', 'Surat /25'); rows([RS]); return ['Surat: <b>/25</b>', KB]; },
    () => { clr(B); bar('needs: 120, 60, 10'); blk(0, 128, 'c1', 'Surat /25'); R(B, BX(128), 60, 80, 34, 'fr ghost', 0); T(B, BX(160), 81, '/?', 'st'); rows([RS, ['Ahmedabad', '60 → ?', '', '', 'c2']]); return ['Ahmedabad: <b>/?</b>', KB]; },
    () => { clr(B); bar('needs: 120, 60, 10'); blk(0, 128, 'c1', 'Surat /25'); blk(128, 64, 'c2', '/26'); rows([RS, RA]); return ['Ahmedabad: <b>/26</b>', KB]; },
    () => { clr(B); bar('needs: 120, 60, 10'); blk(0, 128, 'c1', 'Surat /25'); blk(128, 64, 'c2', '/26'); blk(192, 16, 'c3', 'Mumbai /28', true); rows([RS, RA, RM]); return ['Mumbai: <b>/28</b>', KB]; },
    () => { clr(B); bar('needs: 120, 60, 10'); blk(0, 128, 'c1', 'Surat /25'); blk(128, 64, 'c2', '/26'); blk(192, 16, 'c3', 'Mumbai /28', true);
      R(B, BX(208), 60, 20, 34, 'fr ghost', 0); R(B, BX(224), 60, 40, 34, 'fr ghost', 0); T(B, 334, 52, 'free', 'm sm', 'end');
      rows([RS, RA, RM, ['free', '.208/28, .224/27', '.208 to .255', '48', 'm']]); return ['Used <b>208</b> of 256', KB.concat([['muted', 'Dashed: free for later', 1]])]; },
    () => { clr(B); bar('192.168.10.0/24 into 4 equal subnets'); [0, 64, 128, 192].forEach((a, i) => blk(a, 64, 'c' + (i + 1), '.' + a + '/26'));
      rows([['subnet 1', '192.168.10.0/26', '.0 to .63', '64', 'c1'], ['subnet 2', '192.168.10.64/26', '.64 to .127', '64', 'c2'], ['subnet 3', '192.168.10.128/26', '.128 to .191', '64', 'c3'], ['subnet 4', '192.168.10.192/26', '.192 to .255', '64', 'c4']]);
      return ['4 subnets of <b>/26</b>', [['w1', 'Subnet 1'], ['w2', 'Subnet 2'], ['w3', 'Subnet 3'], ['w4', 'Subnet 4']]]; },
    () => { clr(B); [['0.0.0.0', 'this host', ''], ['255.255.255.255', 'limited broadcast', ''], ['127.0.0.0/8', 'loopback', ''], ['10.0.0.0/8', 'private', 'c1'], ['172.16.0.0/12', 'private', 'c1'], ['192.168.0.0/16', 'private', 'c1']].forEach(([a, b, c], i) => {
        const y = 14 + i * 36; R(B, 20, y, 320, 28, 'fr ' + c, 5); T(B, 32, y + 18, a, '', 'start'); T(B, 328, y + 18, b, c ? 'c1' : 'm', 'end'); });
      return ['<b>3</b> private blocks', [['w1', 'Private: inside only, not routed on the Internet'], ['wbase', 'Special purpose']]]; }
  ];
  Path.scrolly($('#sub-scrolly'), i => { const [c, k] = (SB[i] || SB[0])(); $('#sb-count').innerHTML = c; $('#sb-key').innerHTML = keyHTML(k); });

  /* ====================== forwarding table (shared by scene 3 and the game) ====================== */
  const TABLE = [['14.24.74.192', 28, 'm2'], ['14.24.74.128', 26, 'm1'], ['14.24.74.0', 24, 'm0'], ['0.0.0.0', 0, 'm3']].map(([a, n, i]) => ({ net: ipToInt(a), n, ifc: i, txt: a + '/' + n }));
  function lpm(ip) {
    const checks = TABLE.map(r => { const masked = block(ip, r.n).first; return { masked, match: masked === r.net }; });
    let best = -1;
    checks.forEach((c, i) => { if (c.match && (best < 0 || TABLE[i].n > TABLE[best].n)) best = i; });
    return { checks, row: best, ifc: TABLE[best].ifc };
  }

  /* ====================== scene 3: forwarding and NAT ====================== */
  const F = $('#fw-sv');
  const RT = [180, 58];
  const DEST = { m0: [50, 30, 'Surat (/24)'], m1: [50, 92, 'Ahmedabad'], m2: [310, 92, 'Mumbai'], m3: [310, 30, 'Internet'] };
  function topo(hot, tags) {
    Object.keys(DEST).forEach(k => {
      const [x, y, nm] = DEST[k];
      const ex = x < 180 ? x + 40 : x - 40;
      L(F, RT[0], RT[1], ex, y, 'link' + ((hot || []).includes(k) ? ' hot' : ''));
      const d = Math.hypot(ex - RT[0], y - RT[1]); T(F, RT[0] + (ex - RT[0]) * 44 / d, RT[1] + (y - RT[1]) * 44 / d + (y < 58 ? 12 : -5), k, 'm sm');
      R(F, x - 40, y - 12, 80, 24, 'stn' + ((hot || []).includes(k) ? ' on' : ''), 5); T(F, x, y + 4, nm, 'sm');
      if (tags && tags[k]) T(F, x, y + (y < 58 ? -16 : 26), tags[k], 'sig', 'middle');
    });
    C(F, RT[0], RT[1], 18, 'rtr on'); T(F, RT[0], RT[1] + 4, 'ISP', 'sm');
  }
  function ftable(mode, ip) {
    T(F, 16, 132, 'network/mask', 'm sm', 'start'); T(F, 196, 132, 'exit', 'm sm', 'middle'); if (mode) T(F, 226, 132, mode === 'pk' ? 'packets' : 'destination AND mask', 'm sm', 'start');
    const res = ip != null ? lpm(ip) : null;
    TABLE.forEach((r, i) => {
      const y = 140 + i * 22; let cls = 'fr';
      if (res && mode === 'chk' && res.checks[i].match) cls = 'fr ok';
      if (res && mode === 'win' && res.checks[i].match) cls = i === res.row ? 'fr sel' : 'fr ok';
      R(F, 10, y, 340, 18, cls, 3);
      T(F, 16, y + 13, r.n === 0 ? '0.0.0.0/0 (default)' : r.txt, 'sm', 'start'); T(F, 196, y + 13, r.ifc, 'sm');
      if (res && (mode === 'chk' || mode === 'win')) { const c = res.checks[i]; T(F, 226, y + 13, intToIp(c.masked) + (c.match ? ' match' : ' no'), 'sm ' + (c.match ? 'ok' : 'm'), 'start'); }
      if (mode === 'pk') T(F, 226, y + 13, ['.200', '.150', '.20', '8.8.8.8'][i], 'sm sig', 'start');
    });
  }
  const P200 = ipToInt('14.24.74.200');
  function packet(s) { R(F, 120, 104, 120, 16, 'fr sel', 3); T(F, 180, 116, 'dst ' + s, 'sm sig'); }
  function nat(left, right, row, q) {
    clr(F);
    R(F, 8, 50, 112, 82, 'fr', 6); T(F, 64, 46, 'Surat LAN (private)', 'm sm');
    R(F, 18, 60, 92, 22, 'stn' + (row ? ' on' : ''), 4); T(F, 64, 75, '192.168.1.5', 'sm'); R(F, 18, 98, 92, 22, 'stn', 4); T(F, 64, 113, '192.168.1.6', 'sm');
    L(F, 110, 71, 150, 90, 'link w1'); L(F, 190, 90, 282, 90, 'link w2');
    C(F, 170, 90, 20, 'rtr on'); T(F, 170, 94, 'NAT', 'sm'); T(F, 170, 126, 'public 14.24.74.1', 'm sm');
    R(F, 282, 78, 70, 26, 'stn', 5); T(F, 317, 95, 'web server', 'sm');
    if (left) T(F, 92, 30, left, q ? 'big st' : 'c1');
    if (right) T(F, 250, 30, right, 'c2');
    T(F, 16, 160, 'translation table: private address:port ↔ public port', 'm sm', 'start');
    [['192.168.1.5:3345', '5001'], ['192.168.1.6:4100', '5002']].forEach(([a, p], i) => { const y = 170 + i * 24; R(F, 10, y, 340, 20, i === 0 && row ? 'fr sel' : 'fr', 3); T(F, 20, y + 14, a, 'sm', 'start'); T(F, 200, y + 14, '↔ 14.24.74.1:' + p, 'sm', 'start'); });
  }
  const KN = [['w1', 'Private side, inside the shop'], ['w2', 'Public side, the Internet']];
  const SC = [
    () => { clr(F); topo(); ftable(); return ['<b>4</b> rows, longest mask first', [['', 'Row: network address/mask → exit']]]; },
    () => { clr(F); topo(); ftable(); packet('14.24.74.200'); return ['Destination: <b>14.24.74.200</b>', [['signal', 'The packet to forward']]]; },
    () => { clr(F); topo(); ftable('chk', P200); packet('14.24.74.200'); return ['Matching rows: <b>3</b>', [['ok', 'Green row: destination AND mask = network address']]]; },
    () => { clr(F); topo(); ftable('chk', P200); packet('14.24.74.200'); T(F, 252, 116, '?', 'big st'); return ['Which exit: <b>?</b>', [['ok', 'Green row: destination AND mask = network address']]]; },
    () => { clr(F); topo(['m2'], { m2: '.200' }); ftable('win', P200); return ['Longest match /28 → <b>m2</b>', [['signal', 'Blue: the chosen row and exit', 1], ['ok', 'Other rows that also match']]]; },
    () => { clr(F); topo(['m0', 'm1', 'm2', 'm3'], { m0: '.20', m1: '.150', m2: '.200', m3: '8.8.8.8' }); ftable('pk'); return ['<b>4</b> packets, 4 exits', [['signal', 'Moving dashes: each packet leaves on its own exit', 1]]]; },
    () => { clr(F); topo(); T(F, 180, 128, 'a router far away keeps one row:', 'm');
      R(F, 30, 140, 300, 24, 'fr sel', 4); T(F, 180, 156, '14.24.74.0/24 → towards this ISP', 'sig');
      R(F, 30, 172, 300, 24, 'fr', 4); T(F, 180, 188, 'other prefixes of the Internet', 'm sm');
      T(F, 180, 222, 'three branches, one row: aggregation', 'st');
      return ['<b>1</b> row for the whole block', [['signal', 'The aggregated row']]]; },
    () => { nat('src 192.168.1.5:3345', 'src 14.24.74.1:5001', true); return ['Outgoing: source <b>rewritten</b>', KN]; },
    () => { nat('?', 'dst 14.24.74.1:5001', false, true); return ['Reply goes to <b>?</b>', KN]; },
    () => { nat('dst 192.168.1.5:3345', 'dst 14.24.74.1:5001', true); return ['Incoming: to <b>192.168.1.5</b>', KN]; }
  ];
  Path.scrolly($('#fwd-scrolly'), i => { const [c, k] = (SC[i] || SC[0])(); $('#fw-count').innerHTML = c; $('#fw-key').innerHTML = keyHTML(k); });

  /* ====================== lab: address dissector ====================== */
  const DMASK = { A: '255.0.0.0 (/8)', B: '255.255.0.0 (/16)', C: '255.255.255.0 (/24)', D: 'none: multicast', E: 'none: reserved' };
  function dissect() {
    const n = +$('#ds-n').value; $('#ds-nv').textContent = n;
    const ip = ipToInt($('#ds-ip').value);
    const out = ['#ds-mask', '#ds-first', '#ds-last', '#ds-count', '#ds-hosts', '#ds-class'];
    $('#ds-key').innerHTML = keyHTML(KPS);
    if (ip === null) { $('#ds-bits').innerHTML = ''; out.forEach(s => { $(s).textContent = 'none'; }); $('#ds-insight').innerHTML = 'Type four numbers from 0 to 255 separated by dots, such as 205.16.37.39.'; return; }
    const b = block(ip, n), s = bits32(ip);
    $('#ds-bits').innerHTML = [0, 1, 2, 3].map(o => '<div class="oct">' + [0, 1, 2, 3, 4, 5, 6, 7].map(k => { const i = o * 8 + k; return '<span class="' + (i < n ? 'p' : 'h') + '">' + s[i] + '</span>'; }).join('') + '<small>' + parseInt(s.substr(o * 8, 8), 2) + '</small></div>').join('');
    $('#ds-mask').textContent = intToIp(b.mask);
    $('#ds-first').textContent = intToIp(b.first);
    $('#ds-last').textContent = intToIp(b.last);
    $('#ds-count').textContent = big(b.N);
    $('#ds-hosts').textContent = n <= 30 ? big(b.N - 2) : 'none';
    const cl = classOf(ip); $('#ds-class').textContent = cl;
    $('#ds-insight').innerHTML = 'Suffix ' + (32 - n) + ' bits, so N = 2<sup>' + (32 - n) + '</sup> = <b>' + big(b.N) + '</b>. ' +
      (n > 30 ? 'A /' + n + ' block is too small for a network with its own network and broadcast address' + (n === 32 ? '; /32 names one host.' : '.') :
        'First = address AND mask = <b>' + intToIp(b.first) + '</b>; last = address OR the complement = <b>' + intToIp(b.last) + '</b>; ' + big(b.N - 2) + ' addresses are left for hosts.') +
      ' In the old classful view this is class ' + cl + ', default mask ' + DMASK[cl] + '.';
  }
  $('#ds-ip').addEventListener('input', dissect); $('#ds-n').addEventListener('input', dissect);
  dissect();

  /* ====================== lab: subnet planner ====================== */
  const pow2up = x => { let p = 1; while (p < x) p *= 2; return p; };
  function plan(blockStr, needs, plus2) {
    const m = /^\s*([\d.]+)\s*\/\s*(\d{1,2})\s*$/.exec(blockStr || '');
    if (!m || ipToInt(m[1]) === null || +m[2] > 32) return { error: 'Write the block as a.b.c.d/n, such as 14.24.74.0/24.' };
    const n = +m[2], base = ipToInt(m[1]), bk = block(base, n);
    if (!needs.length || needs.some(x => !(x > 0))) return { error: 'Give at least one need, each a whole number above 0.' };
    const parts = needs.map((need, i) => { const want = need + (plus2 ? 2 : 0); const size = pow2up(want); return { i, need, size, n: 32 - Math.log2(size) }; });
    const total = parts.reduce((s, p) => s + p.size, 0);
    if (total > bk.N) return { error: 'The rounded sizes add up to ' + big(total) + ', more than the ' + big(bk.N) + ' addresses in the block.', parts, aligned: bk.first === base };
    const order = parts.slice().sort((a, b) => b.size - a.size || a.i - b.i);
    let at = bk.first;
    order.forEach(p => { p.first = at; p.last = at + p.size - 1; at += p.size; });
    return { parts, order, block: bk, n, free: bk.last - at + 1, freeFirst: at, aligned: bk.first === base };
  }
  const SP = $('#sp-sv');
  function planner() {
    const raw = $('#sp-need').value.split(/[\s,]+/).filter(Boolean);
    const needs = raw.map(x => /^\d+$/.test(x) ? +x : NaN);
    const r = plan($('#sp-blk').value, needs, $('#sp-hosts').checked);
    const msg = $('#sp-msg'); clr(SP); $('#sp-table').innerHTML = '';
    $('#sp-key').innerHTML = keyHTML([['w1', 'Sub-blocks, biggest first'], ['muted', 'Dashed: free', 1]]);
    if (r.error) { msg.className = 'msg bad'; msg.textContent = r.error; return; }
    const k = 320 / r.block.N, cs = ['c1', 'c2', 'c3', 'c4', 'c5'];
    R(SP, 20, 18, 320, 30, 'fr ghost', 0);
    r.order.forEach((p, j) => { const x = 20 + (p.first - r.block.first) * k; R(SP, x, 18, Math.max(1, p.size * k), 30, 'fr ' + cs[j % 5], 0); if (p.size * k > 26) T(SP, x + p.size * k / 2, 37, '/' + p.n, 'sm ' + cs[j % 5]); });
    T(SP, 20, 64, intToIp(r.block.first), 'm sm', 'start'); T(SP, 340, 64, intToIp(r.block.last), 'm sm', 'end');
    let t = '<table class="stab"><tr><th>Need</th><th>Block</th><th>Mask</th><th>First to last</th><th>Size</th></tr>';
    r.order.forEach(p => { t += '<tr><td>' + p.need + '</td><td>' + intToIp(p.first) + '/' + p.n + '</td><td>' + intToIp(maskInt(p.n)) + '</td><td>' + intToIp(p.first) + ' to ' + intToIp(p.last) + '</td><td>' + big(p.size) + '</td></tr>'; });
    $('#sp-table').innerHTML = t + '</table>';
    msg.className = 'msg ok';
    msg.textContent = (r.aligned ? '' : 'The block was not on its own boundary, so it starts at ' + intToIp(r.block.first) + '. ') +
      'Used ' + big(r.block.N - r.free) + ' of ' + big(r.block.N) + ' addresses. ' + (r.free ? 'Free: ' + intToIp(r.freeFirst) + ' to ' + intToIp(r.block.last) + ' (' + big(r.free) + ').' : 'Nothing is left over.');
  }
  ['#sp-blk', '#sp-need'].forEach(s => $(s).addEventListener('input', planner)); $('#sp-hosts').addEventListener('change', planner);
  planner();

  /* ====================== lab: forwarding game ====================== */
  const PACKETS = ['14.24.74.200', '14.24.74.150', '14.24.74.20', '14.24.74.240', '8.8.8.8', '14.24.74.195', '14.24.74.127', '14.24.74.208'];
  let pi = 0, answered = false, right = 0, tried = 0;
  function tableHTML(res) {
    return '<table class="stab"><tr><th>Network/mask</th><th>Exit</th>' + (res ? '<th>Destination AND mask</th>' : '') + '</tr>' + TABLE.map((r, i) => {
      const c = res && res.checks[i];
      return '<tr class="' + (res ? (i === res.row ? 'win' : c.match ? 'match' : '') : '') + '"><td>' + (r.n ? r.txt : '0.0.0.0/0 (default)') + '</td><td>' + r.ifc + '</td>' + (res ? '<td>' + intToIp(c.masked) + (c.match ? ' match' : ' no') + '</td>' : '') + '</tr>';
    }).join('') + '</table>';
  }
  const pickIf = seg($('#fg-if'), v => {
    if (answered) return;
    answered = true; tried++;
    const ip = ipToInt(PACKETS[pi]), r = lpm(ip), ok = v === r.ifc;
    if (ok) right++;
    $('#fg-tab').innerHTML = tableHTML(r);
    const fb = $('#fg-fb'); fb.className = 'msg ' + (ok ? 'ok' : 'bad');
    fb.textContent = (ok ? 'Right. ' : 'Not this time: it goes to ' + r.ifc + '. ') + 'Matching rows: ' + r.checks.map((c, i) => c.match ? TABLE[i].txt : null).filter(Boolean).join(', ') + '. The longest is /' + TABLE[r.row].n + ', so the exit is ' + r.ifc + '.';
    $('#fg-score').textContent = 'Score: ' + right + ' of ' + tried;
  });
  function showPacket() {
    answered = false;
    $('#fg-pkt').textContent = PACKETS[pi]; $('#fg-n').textContent = '(' + (pi + 1) + ' of ' + PACKETS.length + ')';
    $('#fg-tab').innerHTML = tableHTML(null);
    const fb = $('#fg-fb'); fb.className = 'msg'; fb.textContent = '';
    $$('#fg-if button').forEach(b => b.setAttribute('aria-pressed', 'false'));
  }
  $('#fg-next').addEventListener('click', () => { pi = (pi + 1) % PACKETS.length; showPacket(); });
  function own() {
    const ip = ipToInt($('#fg-own').value);
    if (ip === null) { $('#fg-ownout').textContent = 'Type a full IPv4 address, such as 14.24.74.195.'; return; }
    const r = lpm(ip);
    $('#fg-ownout').innerHTML = r.checks.map((c, i) => (TABLE[i].n ? '/' + TABLE[i].n : 'default') + ': ' + intToIp(c.masked) + (c.match ? ' match' : ' no')).join(' · ') + '. Longest match: <b>' + (TABLE[r.row].n ? TABLE[r.row].txt : 'the default row') + '</b>, exit <b>' + r.ifc + '</b>.';
  }
  $('#fg-own').addEventListener('input', own);
  showPacket(); own(); $('#fg-score').textContent = 'Score: 0 of 0';

  window.L12 = { ipToInt, intToIp, block, classOf, maskInt, plan, lpm, TABLE, PACKETS, pickIf };
})();
