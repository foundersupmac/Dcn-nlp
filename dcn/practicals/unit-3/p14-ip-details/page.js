/* Practical 3.14: network details from an IPv4 address. Same rules as ip_details.c. */
(function () {
  'use strict';

  const core = {
    parseDotted(s) {
      const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s).trim());
      if (!m) return null;
      const o = m.slice(1).map(Number);
      if (o.some(x => x > 255)) return null;
      return ((o[0] << 24) >>> 0) + (o[1] << 16) + (o[2] << 8) + o[3];
    },
    dotted: a => [a >>> 24, (a >>> 16) & 255, (a >>> 8) & 255, a & 255].join('.'),
    maskOf: p => p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0,
    prefixOfMask(m) {
      let p = 0;
      while (p < 32 && ((m >>> (31 - p)) & 1)) p++;
      return core.maskOf(p) === m ? p : -1;
    },
    classOf(a) {
      const f = a >>> 24;
      return f < 128 ? 'A' : f < 192 ? 'B' : f < 224 ? 'C' : f < 240 ? 'D' : 'E';
    },
    kindOf(a) {
      const f = a >>> 24, s = (a >>> 16) & 255;
      if (f === 10 || (f === 172 && s >= 16 && s <= 31) || (f === 192 && s === 168)) return 'private (RFC 1918)';
      if (f === 0) return '"this network" (reserved)';
      if (f === 127) return 'loopback';
      if (f === 169 && s === 254) return 'link-local';
      if (f >= 224 && f <= 239) return 'multicast';
      if (f >= 240) return 'reserved';
      return 'public';
    },
    /* text as typed into the C program: "a.b.c.d", "a.b.c.d/p" or "a.b.c.d mask" */
    details(text, forcePrefix) {
      const parts = String(text).trim().split(/\s+/);
      let a = parts[0] || '', prefix = -1;
      if (a.includes('/')) {
        const [x, p] = a.split('/');
        if (!/^\d{1,2}$/.test(p) || +p > 32) return { error: 'Prefix must be a number from 0 to 32.' };
        a = x; prefix = +p;
      }
      const addr = core.parseDotted(a);
      if (addr === null) return { error: '"' + a + '" is not a valid IPv4 address (four numbers 0 to 255).' };
      const cls = core.classOf(addr);
      if (prefix < 0 && parts[1]) {
        const m = core.parseDotted(parts[1]);
        prefix = m === null ? -1 : core.prefixOfMask(m);
        if (prefix < 0) return { error: '"' + parts[1] + '" is not a valid subnet mask.' };
      }
      if (forcePrefix !== undefined && forcePrefix !== null) prefix = forcePrefix;
      let classful = false;
      if (prefix < 0) {
        classful = true;
        prefix = { A: 8, B: 16, C: 24 }[cls];
        if (prefix === undefined) return { addr, cls, kind: core.kindOf(addr), noMask: true };
      }
      const mask = core.maskOf(prefix);
      const net = (addr & mask) >>> 0;
      const bcast = (net | (~mask >>> 0)) >>> 0;
      const size = 2 ** (32 - prefix);
      let first, last, hosts;
      if (prefix === 32) { first = last = addr; hosts = 1; }
      else if (prefix === 31) { first = net; last = bcast; hosts = 2; }
      else { first = net + 1; last = bcast - 1; hosts = size - 2; }
      return { addr, prefix, classful, cls, kind: core.kindOf(addr), mask, net, bcast, size, first, last, hosts };
    }
  };
  if (typeof module !== 'undefined') module.exports = core;
  if (typeof document === 'undefined') return;
  window.P314 = core;

  const { svg, $, $$, seg } = window.Cls;
  const bits8 = v => { const r = []; for (let i = 7; i >= 0; i--) r.push((v >> i) & 1); return r; };

  /* ---------- scene: 205.16.37.39/28 ---------- */
  const B = $('#bits');
  if (B) {
    const W = [128, 64, 32, 16, 8, 4, 2, 1];
    W.forEach((w, i) => { svg('text', { class: 'tlab', x: 138 + i * 24, y: 18, 'text-anchor': 'middle' }, B).textContent = w; });
    const ROWS = [['addr', 'Address', '205.16.37.', 39], ['mask', 'Mask', '255.255.255.', 240], ['net', 'Network', '205.16.37.', 32], ['bc', 'Broadcast', '205.16.37.', 47]];
    const R = {};
    ROWS.forEach(([k, lab, pre, v], r) => {
      const y = 30 + r * 38;
      const g = svg('g', { 'data-k': k }, B);
      svg('text', { class: 'tlab', x: 4, y: y + 17 }, g).textContent = lab;
      svg('text', { class: 'tval', x: 124, y: y + 17, 'text-anchor': 'end' }, g).textContent = pre;
      const cells = bits8(v).map((b, i) => {
        const c = svg('rect', { class: 'cell', x: 127 + i * 24, y, width: 22, height: 26, rx: 4 }, g);
        const t = svg('text', { class: 'tval', x: 138 + i * 24, y: y + 17, 'text-anchor': 'middle' }, g);
        t.textContent = b;
        return c;
      });
      svg('text', { class: 'tval', x: 324, y: y + 17 }, g).textContent = '= ' + v;
      R[k] = { g, cells };
    });
    const bound = svg('line', { class: 'mark', x1: 222, y1: 24, x2: 222, y2: 182 }, B);
    const cap = svg('text', { class: 'tlab', x: 4, y: 196 }, B);
    const cap2 = svg('text', { class: 'tlab', x: 4, y: 212 }, B);
    const S = [
      { rows: ['addr'], cap: '205.16.37.39/28: the first three octets in decimal,', cap2: 'the last octet in binary. 39 = 32 + 4 + 2 + 1.', count: 'Prefix /28: <b>28</b> network bits' },
      { rows: ['addr'], split: true, cap: '24 bits in 205.16.37 plus 4 bits here = 28 network bits (blue).', cap2: 'The last 4 bits (orange) are the host part.', count: 'Network bits <b>28</b>, host bits <b>4</b>' },
      { rows: ['addr'], split: true, cap: 'First octet 205 = 11001101. It starts with 110.', count: 'Class: <b>?</b>' },
      { rows: ['addr', 'mask'], split: true, cap: 'Mask: 28 ones then 4 zeros. Last octet 11110000 = 240.', cap2: 'So /28 = 255.255.255.240.', count: 'Mask <b>255.255.255.240</b>' },
      { rows: ['addr', 'mask', 'net'], split: true, hl: 'net', cap: 'Network = address AND mask: keep network bits, host bits to 0.', cap2: '00100000 = 32, so the network is 205.16.37.32.', count: 'Network <b>205.16.37.32</b>' },
      { rows: ['addr', 'mask', 'net'], split: true, cap: 'What is the broadcast address?', count: 'Broadcast: <b>?</b>' },
      { rows: ['addr', 'mask', 'net', 'bc'], split: true, hl: 'bc', cap: 'Broadcast = network bits kept, host bits all 1.', cap2: '00101111 = 47, so the broadcast is 205.16.37.47.', count: 'Broadcast <b>205.16.37.47</b>' },
      { rows: ['addr', 'mask', 'net', 'bc'], split: true, cap: 'First host = network + 1 = .33.', cap2: 'Last host = broadcast − 1 = .46.', count: 'Hosts <b>.33 to .46</b>' },
      { rows: ['addr', 'mask', 'net', 'bc'], split: true, cap: 'Block = 2⁴ = 16 addresses (.32 to .47).', cap2: 'Usable = 16 − 2 = 14 (network and broadcast kept back).', count: 'Usable hosts <b>14</b>' },
      { rows: ['addr', 'mask', 'net', 'bc'], split: true, cap: 'Class C, mask .240, network .32, broadcast .47,', cap2: 'hosts .33 to .46, 14 usable. Same as the C program.', count: 'Done: <b>all six details</b>' }
    ];
    const key = $('#bits-key');
    const render = i => {
      const st = S[i] || S[0];
      Object.entries(R).forEach(([k, r]) => {
        r.g.style.display = st.rows.includes(k) ? '' : 'none';
        r.cells.forEach((c, j) => {
          c.classList.toggle('hl', !!st.split && j < 4 && k !== 'mask');
          c.style.stroke = st.split ? (j < 4 ? 'var(--w1)' : 'var(--w2)') : '';
          c.style.strokeWidth = st.hl === k ? '2.6' : '';
        });
      });
      bound.style.display = st.split ? '' : 'none';
      cap.textContent = st.cap || ''; cap2.textContent = st.cap2 || '';
      $('#bits-count').innerHTML = st.count;
      key.innerHTML = st.split
        ? '<span><i style="--c:var(--w1)"></i>Network bits (first 28)</span><span><i style="--c:var(--w2)"></i>Host bits (last 4)</span><span><i class="dash" style="--c:var(--story)"></i>Prefix boundary</span>'
        : '<span><i style="--c:var(--rule-hard)"></i>Bits of the last octet</span>';
    };
    render(0);
    Path.scrolly($('#bits-scrolly'), render);
  }

  /* ---------- lab: dissector ---------- */
  const L = $('#ip-lab');
  if (L) {
    const inp = $('#ip-in'), rng = $('#ip-pre');
    let mode = 'prefix';
    const run = fromText => {
      const raw = inp.value.trim();
      let d;
      if (fromText && /[\/\s]/.test(raw)) {
        d = core.details(raw);
        if (!d.error && !d.noMask) { rng.value = d.prefix; mode = 'prefix'; pickMode('prefix', true); }
      }
      const addrOnly = raw.split(/[\/\s]/)[0];
      d = core.details(addrOnly, mode === 'prefix' ? +rng.value : null);
      rng.disabled = mode === 'classful';
      const msg = $('#ip-msg');
      const grid = $('#ip-bits');
      if (d.error || d.noMask) {
        grid.innerHTML = '';
        $('#ip-table').innerHTML = '';
        msg.className = 'msg bad';
        msg.textContent = d.error || ('Class ' + d.cls + ' has no network and host parts, so there is no classful mask. Switch to Prefix and pick one.');
        $('#ip-pre-out').textContent = '';
        return;
      }
      $('#ip-pre-out').textContent = '/' + d.prefix + ' = ' + core.dotted(d.mask);
      let h = '';
      for (let i = 31; i >= 0; i--) {
        const pos = 31 - i;
        h += '<span class="bit ' + (pos < d.prefix ? 'nb' : 'hb') + '">' + ((d.addr >>> i) & 1) + '</span>';
        if (i % 8 === 0 && i) h += '<span class="bit sep"></span>';
      }
      grid.innerHTML = h;
      const rows = [
        ['Class', d.cls + (d.cls === 'D' ? ' (multicast)' : d.cls === 'E' ? ' (reserved)' : '')],
        ['Type', d.kind],
        ['Subnet mask', core.dotted(d.mask) + ' (/' + d.prefix + (d.classful ? ', classful default' : '') + ')'],
        ['Network address', core.dotted(d.net)],
        ['Broadcast', core.dotted(d.bcast) + (d.prefix >= 31 ? ' (not used on a /' + d.prefix + ')' : '')],
        ['Block size', d.size.toLocaleString('en-IN') + (d.size === 1 ? ' address' : ' addresses')],
        ['First host', core.dotted(d.first)],
        ['Last host', core.dotted(d.last)],
        ['Usable hosts', d.hosts.toLocaleString('en-IN') + (d.prefix < 31 ? ' (2^' + (32 - d.prefix) + ' − 2)' : d.prefix === 31 ? ' (point-to-point link)' : ' (single host)')]
      ];
      $('#ip-table').innerHTML = rows.map(([a, b]) => '<tr><th scope="row">' + a + '</th><td>' + b + '</td></tr>').join('');
      let note, cls = 'msg';
      if (d.prefix < 31 && d.addr === d.net) { note = 'This is the network address itself. It names the network and cannot be given to a host.'; cls = 'msg bad'; }
      else if (d.prefix < 31 && d.addr === d.bcast) { note = 'This is the broadcast address. A packet sent here goes to every host on the network, so no host may use it.'; cls = 'msg bad'; }
      else if (d.cls === 'D' || d.cls === 'E') { note = 'Class ' + d.cls + ' addresses are not given to ordinary hosts. The numbers above are only bit arithmetic.'; }
      else note = 'A usable host address: ' + core.dotted(d.addr) + ' is host number ' + (d.addr - d.net).toLocaleString('en-IN') + ' in its block of ' + d.size.toLocaleString('en-IN') + '.';
      msg.className = cls; msg.textContent = note;
    };
    const pickMode = seg($('#ip-mode'), v => { mode = v; run(false); });
    inp.addEventListener('input', () => run(true));
    rng.addEventListener('input', () => { if (mode !== 'prefix') pickMode('prefix'); else run(false); });
    $$('#ip-ex button').forEach(b => b.addEventListener('click', () => { inp.value = b.dataset.v; run(true); }));
    pickMode('prefix');
    run(true);
  }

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
