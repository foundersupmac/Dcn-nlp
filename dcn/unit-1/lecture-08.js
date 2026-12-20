/* DCN Lecture 8: error scene, error lab, CRC/checksum/Hamming scene, Hamming lab, protocol scene, ARQ lab */
(function () {
  const { svg, $, $$, seg } = window.Cls;
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const rect = (g, x, y, w, h, style, extra) => svg('rect', Object.assign({ x, y, width: w, height: h, rx: 3, style }, extra || {}), g);
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fmtN = (x, d) => Number(x.toFixed(d === undefined ? 0 : d)).toLocaleString('en-US');
  window.L8 = {};

  /* ---------- models (also used by the tests) ---------- */
  const xorS = (a, b) => a.split('').map((c, i) => c === b[i] ? '0' : '1').join('');
  const parity = s => s.split('').filter(c => c === '1').length % 2;
  const hdist = (a, b) => xorS(a, b).split('').filter(c => c === '1').length;
  // modulo-2 division of `dividend` by `gen`; returns remainder, quotient and steps
  function mod2div(dividend, gen) {
    const r = gen.length - 1, a = dividend.split('').map(Number), G = gen.split('').map(Number), steps = [];
    for (let i = 0; i + r < a.length; i++) {
      const win = a.slice(i, i + r + 1).join(''), use = a[i] ? gen : '0'.repeat(r + 1);
      if (a[i]) for (let j = 0; j <= r; j++) a[i + j] ^= G[j];
      steps.push({ col: i, win, use, res: a.slice(i + 1, i + r + 1).join('') });
    }
    const q = steps.map(s => s.use === gen ? '1' : '0').join('');
    return { rem: a.slice(a.length - r).join(''), quot: q, steps };
  }
  const crcOf = (data, gen) => mod2div(data + '0'.repeat(gen.length - 1), gen).rem;
  function onesSum(words, m) {
    const M = (1 << m) - 1;
    let s = 0; words.forEach(w => { s += parseInt(w, 2); while (s > M) s = (s & M) + (s >> m); });
    return s;
  }
  const bin = (v, m) => v.toString(2).padStart(m, '0');
  const checksum = (words, m) => bin(~onesSum(words, m) & ((1 << m) - 1), m);
  // Hamming (7, 4), parity at positions 1, 2, 4 (Tanenbaum's layout)
  function hamEncode(d) {
    const c = [0, 0, 0, +d[0], 0, +d[1], +d[2], +d[3]];
    [1, 2, 4].forEach(p => { let s = 0; for (let i = 1; i <= 7; i++) if ((i & p) && i !== p) s ^= c[i]; c[p] = s; });
    return c.slice(1).join('');
  }
  function hamDecode(code) {
    const c = [0].concat(code.split('').map(Number));
    let syn = 0;
    [1, 2, 4].forEach(p => { let s = 0; for (let i = 1; i <= 7; i++) if (i & p) s ^= c[i]; if (s) syn += p; });
    const fixed = c.slice();
    if (syn) fixed[syn] ^= 1;
    return { syn, synBits: bin(syn, 3), fixed: fixed.slice(1).join(''), data: [3, 5, 6, 7].map(i => fixed[i]).join('') };
  }
  // ARQ simulation in frame times. P = one-way delay, timeout = 2P + 2 after a send.
  function arqSim(proto, W, N, lost, P, lostAck) {
    P = P || 2; const TO = 2 * P + 2;
    const sends = [], acks = [], recvQ = {}, ackQ = {}, sendTime = [], firstSent = {}, ackLostDone = {};
    let base = 0, next = 0, t = 0, expected = 0, end = 0;
    const acked = [], buf = [], retx = [];
    if (proto === 'sw') W = 1;
    while (base < N && t < 300) {
      // receiver handles frames that finish arriving now
      (recvQ[t] || []).forEach(f => {
        let ackN, kind;
        if (proto === 'sr') {
          if (f.i >= expected && f.i < expected + W && !buf[f.i]) { buf[f.i] = 1; kind = f.i === expected ? 'ok' : 'buf'; while (buf[expected]) expected++; }
          else kind = 'dup';
          ackN = f.i;
        } else {
          if (f.i === expected) { expected++; kind = 'ok'; } else kind = f.i < expected ? 'dup' : 'disc';
          ackN = expected;
        }
        f.s.kind = kind;
        const a = { n: ackN, t0: t, t1: t + P, lost: false, forFrame: f.i };
        if (lostAck === f.i && kind === 'ok' && !ackLostDone[f.i]) { a.lost = true; ackLostDone[f.i] = 1; }
        acks.push(a);
        if (!a.lost) (ackQ[t + P] = ackQ[t + P] || []).push(a);
      });
      // sender handles ACKs
      (ackQ[t] || []).forEach(a => {
        if (proto === 'sr') { acked[a.n] = 1; while (acked[base]) base++; }
        else if (a.n > base) base = a.n;
      });
      if (next < base) next = base;
      if (base >= N) { end = t; break; }
      // timeouts
      let timedOut = false;
      if (proto === 'sr') {
        for (let i = base; i < next; i++) if (!acked[i] && t >= sendTime[i] + TO && retx.indexOf(i) < 0) retx.push(i);
      } else if (base < next && t >= sendTime[base] + TO) { next = base; timedOut = true; }
      // send at most one frame per frame time
      let i = -1, why = '';
      if (proto === 'sr' && retx.length) { i = retx.shift(); why = 'timeout'; }
      else if (next < base + W && next < N) { i = next++; why = timedOut ? 'timeout' : ''; }
      if (i >= 0) {
        const re = !!firstSent[i];
        const s = { i, t, re, lost: lost === i && !re, kind: '', timeout: why === 'timeout' && re };
        firstSent[i] = 1; sendTime[i] = t; sends.push(s);
        if (!s.lost) (recvQ[t + 1 + P] = recvQ[t + 1 + P] || []).push({ i, s });
      }
      t++;
    }
    if (!end) end = t;
    return { sends, acks, end, total: sends.length, resent: sends.filter(s => s.re).length, W, P };
  }
  Object.assign(window.L8, { xorS, parity, hdist, mod2div, crcOf, onesSum, checksum, hamEncode, hamDecode, arqSim });

  /* ---------- small drawing helpers ---------- */
  function bitRow(g, x, y, bits, cls, w) {
    w = w || 18;
    bits.split('').forEach((b, i) => {
      const c = cls ? cls(i, b) : '';
      const st = c === 'bad' ? 'fill:var(--bad-soft);stroke:var(--bad)' : c === 'ok' ? 'fill:var(--ok-soft);stroke:var(--ok)' : c === 'p' ? 'fill:var(--def-soft);stroke:var(--def)' : c === 'r' ? 'fill:var(--story-soft);stroke:var(--story)' : c === 'dim' ? 'fill:var(--panel-2);stroke:var(--rule)' : 'fill:var(--panel);stroke:var(--rule-hard)';
      rect(g, x + i * w, y, w - 2, 18, st);
      txt(g, x + i * w + (w - 2) / 2, y + 13, b, w < 14 ? 'n-tiny' : 'n-small', { 'text-anchor': 'middle', style: c === 'bad' ? 'fill:var(--bad);font-weight:700' : c === 'ok' ? 'fill:var(--ok)' : c === 'p' ? 'fill:var(--def);font-weight:700' : c === 'r' ? 'fill:var(--story);font-weight:700' : '' });
    });
    return x + bits.length * w;
  }
  const mono = (g, x, y, s, extra) => txt(g, x, y, s, 'n-tiny', Object.assign({ style: 'font-size:8.5px' }, extra || {}));

  /* ======================================================
     1. Errors scene
     ====================================================== */
  const SENT = '0000010011100010', RECV = '0010010000100010';
  const EV = $('#errv'), eG = svg('g', {}, EV);
  const CODE = { '00': '000', '01': '011', '10': '101', '11': '110' };
  const ES = [
    { count: '3 bits flipped, <b>burst length 8</b>', key: [['bad', 'Red: bit that changed'], ['w2', 'Orange bracket: burst, first to last changed bit']], draw: g => {
        txt(g, 6, 22, 'SENT: ₹1,250', 'floor-t'); bitRow(g, 20, 30, SENT, null, 20);
        txt(g, 6, 84, 'RECEIVED: ₹9,250', 'floor-t'); bitRow(g, 20, 92, RECV, i => SENT[i] !== RECV[i] ? 'bad' : '', 20);
        svg('path', { d: 'M ' + (20 + 2 * 20) + ' 118 v 8 H ' + (20 + 10 * 20 - 2) + ' v -8', style: 'fill:none;stroke:var(--w2);stroke-width:2' }, g);
        txt(g, 20 + 6 * 20, 142, 'burst length 8 (bits 2 to 9)', 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--w2)' });
        txt(g, 180, 190, 'XOR of sent and received: ' + xorS(SENT, RECV), 'n-tiny', { 'text-anchor': 'middle' }); } },
    { count: 'Single-bit: <b>1</b> bit. Burst: <b>2 or more</b>', key: [['bad', 'Red: corrupted bit'], ['w2', 'Orange: burst length']], draw: g => {
        txt(g, 6, 22, 'SINGLE-BIT ERROR', 'floor-t');
        bitRow(g, 20, 30, '00000010', null, 24); txt(g, 230, 44, 'sent', 'n-small');
        bitRow(g, 20, 54, '00001010', i => i === 4 ? 'bad' : '', 24); txt(g, 230, 68, 'received', 'n-small');
        txt(g, 6, 108, 'BURST ERROR OF LENGTH 5', 'floor-t');
        bitRow(g, 20, 116, '01000100', null, 24); txt(g, 230, 130, 'sent', 'n-small');
        bitRow(g, 20, 140, '01101110', (i, b) => '01000100'[i] !== b ? 'bad' : '', 24); txt(g, 230, 154, 'received', 'n-small');
        svg('path', { d: 'M ' + (20 + 2 * 24) + ' 162 v 6 H ' + (20 + 7 * 24 - 2) + ' v -6', style: 'fill:none;stroke:var(--w2);stroke-width:2' }, g);
        txt(g, 20 + 4.5 * 24, 182, 'first to last changed bit: 5', 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--w2)' });
        txt(g, 180, 222, 'at 1 Mbps, 1 ms of noise can hit 1000 bits', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: '<b>4</b> valid codewords out of <b>8</b>', key: [['ok', 'Green: valid codeword'], ['', 'White: invalid word']], draw: g => {
        txt(g, 6, 22, 'DATAWORD → CODEWORD', 'floor-t');
        Object.keys(CODE).forEach((d, j) => { bitRow(g, 20, 32 + j * 24, d); txt(g, 64, 46 + j * 24, '→', 'n-small'); bitRow(g, 80, 32 + j * 24, CODE[d], (i) => i === 2 ? 'p' : ''); });
        txt(g, 190, 22, 'ALL 2³ = 8 WORDS', 'floor-t');
        for (let v = 0; v < 8; v++) { const w = bin(v, 3), ok = Object.values(CODE).indexOf(w) >= 0; bitRow(g, 196 + (v % 2) * 74, 32 + Math.floor(v / 2) * 24, w, () => ok ? 'ok' : ''); }
        txt(g, 180, 150, 'redundant bits r = n − k = 1 (purple)', 'n-small', { 'text-anchor': 'middle' });
        txt(g, 180, 172, '2ᵏ valid out of 2ⁿ possible', 'n-label', { 'text-anchor': 'middle' }); } },
    { count: '1 flip: <b class="ok-t">caught</b>. 2 flips: <b class="bad-t">missed</b>', key: [['ok', 'Green: invalid word, error detected'], ['bad', 'Red: lands on a valid codeword, missed']], draw: g => {
        txt(g, 6, 22, 'SENT 011', 'floor-t'); bitRow(g, 20, 30, '011');
        txt(g, 6, 80, 'ONE FLIP', 'floor-t'); bitRow(g, 20, 88, '001', i => i === 1 ? 'bad' : ''); txt(g, 90, 102, 'not a codeword → error detected', 'n-small', { style: 'fill:var(--ok)' });
        txt(g, 6, 140, 'TWO FLIPS', 'floor-t'); bitRow(g, 20, 148, '000', i => i ? 'bad' : ''); txt(g, 90, 162, 'valid codeword 000 → accepted, wrong', 'n-small', { style: 'fill:var(--bad)' }); } },
    { count: 'd(000, 011) = <b>2</b>; d<sub>min</sub> = <b>2</b>', key: [['w1', 'Blue: XOR result, count the 1s']], draw: g => {
        bitRow(g, 40, 22, '000'); txt(g, 20, 36, 'x', 'n-small');
        bitRow(g, 40, 46, '011'); txt(g, 20, 60, 'y', 'n-small'); txt(g, 20, 84, '⊕', 'n-small');
        svg('line', { class: 'axis', x1: 40, y1: 70, x2: 92, y2: 70 }, g);
        bitRow(g, 40, 74, '011', (i, b) => b === '1' ? 'p' : ''); txt(g, 104, 88, 'two 1s → d = 2', 'n-small');
        txt(g, 190, 22, 'DISTANCES BETWEEN CODEWORDS', 'floor-t');
        const cw = ['000', '011', '101', '110'];
        cw.forEach((a, r) => { txt(g, 196, 52 + r * 20, a, 'n-tiny'); txt(g, 230 + r * 32, 38, a, 'n-tiny', { 'text-anchor': 'middle' }); cw.forEach((b, c) => txt(g, 230 + c * 32, 52 + r * 20, a === b ? '·' : String(hdist(a, b)), 'n-small', { 'text-anchor': 'middle' })); });
        txt(g, 180, 170, 'smallest distance between codewords: dmin = 2', 'n-label', { 'text-anchor': 'middle' }); } },
    { count: 'Detect up to 3 errors: d<sub>min</sub> ≥ <b>?</b>', key: [['w1', 'Blue: codeword'], ['wbase', 'Grey: words reachable by 1, 2, 3 flips']], draw: g => {
        svg('line', { class: 'axis', x1: 30, y1: 110, x2: 330, y2: 110 }, g);
        svg('circle', { cx: 50, cy: 110, r: 7, style: 'fill:var(--w1)' }, g); txt(g, 50, 134, 'codeword', 'n-tiny', { 'text-anchor': 'middle' });
        [1, 2, 3].forEach(k => { svg('circle', { cx: 50 + k * 50, cy: 110, r: 4, style: 'fill:var(--wbase)' }, g); txt(g, 50 + k * 50, 98, k + ' flip' + (k > 1 ? 's' : ''), 'n-tiny', { 'text-anchor': 'middle' }); });
        txt(g, 270, 120, '?', 'qmark'); txt(g, 180, 190, 'where may the next codeword sit?', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: 'Detect s: <b>s + 1</b>. Correct t: <b>2t + 1</b>', key: [['w1', 'Blue: codewords'], ['w3', 'Purple: circle of radius t, words corrected to the centre'], ['wbase', 'Grey: one flip']], draw: g => {
        txt(g, 6, 22, 'DETECT s = 3: dmin = 4', 'floor-t');
        svg('line', { class: 'axis', x1: 30, y1: 50, x2: 250, y2: 50 }, g);
        [0, 4].forEach(k => svg('circle', { cx: 40 + k * 50, cy: 50, r: 7, style: 'fill:var(--w1)' }, g));
        [1, 2, 3].forEach(k => svg('circle', { cx: 40 + k * 50, cy: 50, r: 4, style: 'fill:var(--wbase)' }, g));
        txt(g, 256, 54, '3 flips never reach', 'n-tiny'); txt(g, 256, 64, 'the other codeword', 'n-tiny');
        txt(g, 6, 100, 'CORRECT t = 2: dmin = 5', 'floor-t');
        [0, 5].forEach(k => { svg('circle', { cx: 40 + k * 50, cy: 150, r: 46, style: 'fill:var(--def-soft);stroke:var(--w3);stroke-dasharray:4 3' }, g); svg('circle', { cx: 40 + k * 50, cy: 150, r: 7, style: 'fill:var(--w1)' }, g); });
        [1, 2, 3, 4].forEach(k => svg('circle', { cx: 40 + k * 50, cy: 150, r: 4, style: 'fill:var(--wbase)' }, g));
        txt(g, 180, 226, 'circles of radius t must not overlap: dmin ≥ 2t + 1', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: '10111: one flip, parity odd → <b class="ok-t">caught</b>', key: [['p', 'Purple: parity bit'], ['bad', 'Red: flipped bit'], ['ok', 'Green: error detected']], draw: g => {
        txt(g, 6, 22, 'DATA 1011 (THREE 1s) + EVEN PARITY', 'floor-t'); bitRow(g, 20, 30, '10111', i => i === 4 ? 'p' : '', 26);
        txt(g, 6, 92, 'RECEIVED WITH ONE FLIP', 'floor-t'); bitRow(g, 20, 100, '10011', i => i === 2 ? 'bad' : i === 4 ? 'p' : '', 26);
        txt(g, 160, 114, 'three 1s: odd', 'n-small', { style: 'fill:var(--ok)' });
        txt(g, 180, 170, 'parity detects any odd number of flipped bits', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: '01111: two flips, parity is <b>?</b>', key: [['p', 'Purple: parity bit'], ['bad', 'Red: flipped bit']], draw: g => {
        txt(g, 6, 22, 'SENT', 'floor-t'); bitRow(g, 20, 30, '10111', i => i === 4 ? 'p' : '', 26);
        txt(g, 6, 92, 'RECEIVED WITH TWO FLIPS', 'floor-t'); bitRow(g, 20, 100, '01111', i => i < 2 ? 'bad' : i === 4 ? 'p' : '', 26);
        txt(g, 200, 124, '?', 'qmark'); } },
    { count: '1 error located and <b class="ok-t">corrected</b>; 4 at corners <b class="bad-t">missed</b>', key: [['p', 'Purple: row and column parity'], ['bad', 'Red: flipped bit'], ['ok', 'Green: failing row and column']], draw: g => {
        const D = ['1100', '1011', '0111', '0101'];
        function grid(x0, y0, flips, title) {
          txt(g, x0, y0 - 8, title, 'floor-t');
          const M = D.map(r => r.split('').map(Number));
          const rp = M.map(r => r.reduce((a, b) => a ^ b, 0)), cp = [0, 1, 2, 3].map(c => M.reduce((a, r) => a ^ r[c], 0));
          flips.forEach(([r, c]) => { M[r][c] ^= 1; });
          const rbad = M.map((r, i) => (r.reduce((a, b) => a ^ b, 0) !== rp[i])), cbad = [0, 1, 2, 3].map(c => (M.reduce((a, r) => a ^ r[c], 0) !== cp[c]));
          for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
            const par = r === 4 || c === 4, v = r === 4 && c === 4 ? '' : r === 4 ? cp[c] : c === 4 ? rp[r] : M[r][c];
            if (r === 4 && c === 4) continue;
            const fl = flips.some(([a, b]) => a === r && b === c), lit = !par && (rbad[r] || cbad[c]);
            rect(g, x0 + c * 22, y0 + r * 22, 20, 20, fl ? 'fill:var(--bad-soft);stroke:var(--bad)' : par ? 'fill:var(--def-soft);stroke:var(--def)' : lit ? 'fill:var(--ok-soft);stroke:var(--ok)' : 'fill:var(--panel);stroke:var(--rule-hard)');
            txt(g, x0 + c * 22 + 10, y0 + r * 22 + 14, String(v), 'n-small', { 'text-anchor': 'middle' });
          }
          return rbad.some(Boolean) || cbad.some(Boolean);
        }
        grid(10, 36, [[1, 2]], 'ONE ERROR');
        grid(196, 36, [[0, 0], [0, 2], [2, 0], [2, 2]], 'FOUR AT CORNERS');
        txt(g, 64, 170, 'row 2, column 3 fail', 'n-tiny', { 'text-anchor': 'middle' }); txt(g, 64, 182, '→ flip that bit back', 'n-tiny', { 'text-anchor': 'middle' });
        txt(g, 250, 170, 'every parity still right', 'n-tiny', { 'text-anchor': 'middle', style: 'fill:var(--bad)' }); txt(g, 250, 182, '→ accepted, wrong', 'n-tiny', { 'text-anchor': 'middle', style: 'fill:var(--bad)' }); } }
  ];
  function renderErr(i) { clear(eG); ES[i].draw(eG); $('#errv-count').innerHTML = ES[i].count; $('#errv-key').innerHTML = keyHTML(ES[i].key); }
  renderErr(0);
  Path.scrolly($('#err-scrolly'), i => renderErr(i));

  /* ======================================================
     2. Error lab
     ====================================================== */
  const GEN = '10011', ELcrc = crcOf(SENT, GEN), ELpar = parity(SENT), ELcs = checksum([SENT.slice(0, 8), SENT.slice(8)], 8);
  let elFlip = new Set();
  const PRE = { clear: [], one: [5], two: [3, 10], bill: [2, 8, 9], burst: [4, 5, 6, 7], crcmiss: [6, 9, 10], csmiss: [6, 14] };
  function elModel(flips) {
    const rx = SENT.split('').map((b, i) => flips.indexOf(i) >= 0 ? (b === '1' ? '0' : '1') : b).join('');
    const fl = flips.slice().sort((a, b) => a - b);
    return {
      rx, amount: parseInt(rx, 2), n: fl.length, len: fl.length ? fl[fl.length - 1] - fl[0] + 1 : 0,
      parity: parity(rx) !== ELpar, crc: mod2div(rx + ELcrc, GEN).rem !== '0000',
      cs: onesSum([rx.slice(0, 8), rx.slice(8), ELcs], 8) !== 255
    };
  }
  window.L8.elModel = elModel;
  window.L8.ELsent = { data: SENT, parity: ELpar, crc: ELcrc, checksum: ELcs };
  const ELB = $('#el-bits');
  ELB.innerHTML = SENT.split('').map((b, i) => '<button class="bit sm' + (i === 8 ? ' gap' : '') + '" type="button" data-i="' + i + '" aria-label="Bit ' + (i + 1) + '">' + b + '</button>').join('');
  function renderEL() {
    const m = elModel([...elFlip]);
    $$('#el-bits button').forEach((b, i) => { b.textContent = m.rx[i]; b.classList.toggle('bad', elFlip.has(i)); b.setAttribute('aria-pressed', elFlip.has(i) ? 'true' : 'false'); });
    $('#el-amt').textContent = '₹' + fmtN(m.amount);
    $('#el-n').textContent = m.n; $('#el-len').textContent = m.len;
    const row = (nm, sent, caught, how) => '<span class="nm">' + nm + '</span><span class="st ' + (!m.n ? 'idle' : caught ? 'ok' : 'bad') + '" data-chk="' + nm.split(' ')[0].toLowerCase() + '">' + (!m.n ? 'no error' : caught ? 'caught' : 'missed') + '</span><small>' + sent + ' · ' + how + '</small>';
    $('#el-chk').innerHTML = row('Parity (even)', 'parity bit sent: ' + ELpar, m.parity, 'received data has ' + m.rx.split('').filter(c => c === '1').length + ' ones')
      + row('CRC with G = 10011', 'CRC sent: ' + ELcrc, m.crc, 'receiver remainder ' + mod2div(m.rx + ELcrc, GEN).rem)
      + row('Checksum (two 8-bit words)', 'checksum sent: ' + ELcs, m.cs, 'receiver sum ' + bin(onesSum([m.rx.slice(0, 8), m.rx.slice(8), ELcs], 8), 8));
    const I = $('#el-insight');
    if (!m.n) I.innerHTML = 'No bit flipped: all three checks pass. Tap bits or pick a pattern.';
    else {
      const miss = [m.parity ? null : 'parity', m.crc ? null : 'CRC', m.cs ? null : 'checksum'].filter(Boolean);
      let why = '';
      if (!m.parity) why += ' Parity misses any even number of flips.';
      if (!m.crc) why += ' This error pattern is a multiple of the generator 10011, so it divides evenly: CRC\'s blind spot.';
      if (!m.cs) why += ' One word went up by exactly what the other went down, so the sum did not change.';
      if (m.n === 1) why += ' Every one of these checks catches a single-bit error.';
      else if (m.crc && m.len <= 4) why += ' A burst of length ' + m.len + ' ≤ 4 is always caught by a 4-bit CRC.';
      I.innerHTML = (miss.length ? '<span class="bad-t">Missed by ' + miss.join(' and ') + '.</span>' : '<span class="ok-t">Caught by all three.</span>') + why + (miss.length === 3 ? ' The printer would print ₹' + fmtN(m.amount) + ' without noticing.' : ' A printer using a check that caught it rejects the frame instead of printing ₹' + fmtN(m.amount) + '.');
    }
  }
  $$('#el-bits button').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.i; elFlip.has(i) ? elFlip.delete(i) : elFlip.add(i); renderEL(); }));
  $$('#el-pre button').forEach(b => b.addEventListener('click', () => { elFlip = new Set(PRE[b.dataset.p]); renderEL(); }));
  renderEL();

  /* ======================================================
     3. CRC, checksum, Hamming scene
     ====================================================== */
  const CV = $('#crcv'), cG = svg('g', {}, CV);
  const TD = '1101011011', TG = '10011', TCRC = crcOf(TD, TG), TCW = TD + TCRC;
  const ERRPOS = 3, TERR = TCW.split('').map((b, i) => i === ERRPOS ? (b === '1' ? '0' : '1') : b).join('');
  function drawDiv(g, dividend, gen, x0, y0, opts) {
    opts = opts || {};
    const cw = 8, lh = 8.6, d = mod2div(dividend, gen), r = gen.length - 1;
    mono(g, x0 - 4, y0, gen, { 'text-anchor': 'end' });
    dividend.split('').forEach((c, i) => mono(g, x0 + i * cw + 4, y0, c, { 'text-anchor': 'middle', style: 'font-size:8.5px' + (opts.flip === i ? ';fill:var(--bad);font-weight:700' : i >= dividend.length - r && opts.tail ? ';fill:var(--w2)' : '') }));
    svg('line', { x1: x0 - 2, y1: y0 - 9, x2: x0 + dividend.length * cw, y2: y0 - 9, class: 'axis' }, g);
    d.quot.split('').forEach((c, i) => mono(g, x0 + (i + r) * cw + 4, y0 - 12, c, { 'text-anchor': 'middle', style: 'font-size:8.5px;fill:var(--muted)' }));
    let y = y0;
    d.steps.forEach((s, k) => {
      y += lh;
      s.use.split('').forEach((c, j) => mono(g, x0 + (s.col + j) * cw + 4, y, c, { 'text-anchor': 'middle', style: 'font-size:8.5px;' + (s.use === gen ? 'fill:var(--w1)' : '') }));
      svg('line', { x1: x0 + s.col * cw, y1: y + 2, x2: x0 + (s.col + r + 1) * cw, y2: y + 2, style: 'stroke:var(--rule-hard);stroke-width:.6' }, g);
      y += lh;
      const last = k === d.steps.length - 1, show = last ? s.res : s.res + dividend[s.col + r + 1];
      show.split('').forEach((c, j) => mono(g, x0 + (s.col + 1 + j) * cw + 4, y, c, { 'text-anchor': 'middle', style: 'font-size:8.5px;' + (last ? 'font-weight:700;fill:var(--' + (opts.remCol || 'w2') + ')' : '') }));
    });
    return d;
  }
  const CS = [
    { count: 'G = 10011, append <b>4</b> zeros', key: [['w1', 'Blue: generator'], ['w2', 'Orange: appended zeros']], draw: g => {
        txt(g, 6, 22, 'DATA', 'floor-t'); bitRow(g, 20, 30, TD, null, 18);
        txt(g, 6, 76, 'GENERATOR G = x⁴ + x + 1', 'floor-t'); bitRow(g, 20, 84, TG, () => 'p', 18);
        txt(g, 6, 130, 'DIVIDEND: DATA + r = 4 ZEROS', 'floor-t'); bitRow(g, 20, 138, TD + '0000', i => i >= 10 ? 'r' : '', 18);
        txt(g, 180, 200, 'modulo-2: subtract = XOR, no borrows', 'n-label', { 'text-anchor': 'middle' }); } },
    { count: 'Remainder <b>' + TCRC + '</b>', key: [['w1', 'Blue: XOR with G (leading bit 1)'], ['wbase', 'Grey: XOR with 00000 (leading bit 0)'], ['w2', 'Orange: remainder, the CRC']], draw: g => {
        drawDiv(g, TD + '0000', TG, 44, 26, { tail: 1 });
        txt(g, 250, 60, 'quotient above', 'n-tiny', { 'text-anchor': 'middle' }); txt(g, 250, 72, '(not needed)', 'n-tiny', { 'text-anchor': 'middle' });
        rect(g, 210, 190, 90, 26, 'fill:var(--story-soft);stroke:var(--story)'); txt(g, 255, 208, 'CRC = ' + TCRC, 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--story)' }); } },
    { count: 'Sent: 1101011011 <b>' + TCRC + '</b>', key: [['', 'White: data'], ['w2', 'Orange: CRC in place of the zeros']], draw: g => {
        txt(g, 6, 22, 'CODEWORD TRANSMITTED', 'floor-t'); bitRow(g, 20, 30, TCW, i => i >= 10 ? 'r' : '', 22);
        txt(g, 180, 100, 'T(x) is now an exact multiple of G(x)', 'n-label', { 'text-anchor': 'middle' }); } },
    { count: 'Receiver remainder <b class="ok-t">0000</b>: accept', key: [['w1', 'Blue: XOR with G'], ['ok', 'Green: zero syndrome']], draw: g => { drawDiv(g, TCW, TG, 44, 26, { remCol: 'ok' }); rect(g, 210, 190, 90, 26, 'fill:var(--ok-soft);stroke:var(--ok)'); txt(g, 255, 208, 'accept', 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--ok)' }); } },
    { count: 'One bit flipped. Remainder: <b>?</b>', key: [['bad', 'Red: the flipped bit']], draw: g => {
        txt(g, 6, 22, 'RECEIVED', 'floor-t'); bitRow(g, 20, 30, TERR, i => i === ERRPOS ? 'bad' : i >= 10 ? 'r' : '', 22);
        txt(g, 180, 120, '?', 'qmark', { 'text-anchor': 'middle' }); } },
    { count: 'Remainder <b class="bad-t">' + mod2div(TERR, TG).rem + '</b>: reject', key: [['bad', 'Red: flipped bit and non-zero syndrome'], ['w1', 'Blue: XOR with G']], draw: g => {
        drawDiv(g, TERR, TG, 44, 26, { flip: ERRPOS, remCol: 'bad' });
        rect(g, 210, 190, 90, 26, 'fill:var(--bad-soft);stroke:var(--bad)'); txt(g, 255, 208, 'reject', 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--bad)' }); } },
    { count: 'Checksum = <b>01000110</b>', key: [['w1', 'Blue: data words'], ['w2', 'Orange: wrapped carry'], ['p', 'Purple: checksum, the complement']], draw: g => {
        const W = ['10110011', '10101011', '01011010'];
        txt(g, 6, 22, 'SENDER: ONE\'S COMPLEMENT SUM', 'floor-t');
        W.forEach((w, j) => bitRow(g, 120, 30 + j * 22, w));
        txt(g, 104, 88, '+', 'n-label');
        svg('line', { class: 'axis', x1: 96, y1: 98, x2: 264, y2: 98 }, g);
        bitRow(g, 102, 104, '110111000', i => i === 0 ? 'r' : ''); txt(g, 276, 118, 'sum 440', 'n-tiny');
        bitRow(g, 120, 128, '00000001', i => i === 7 ? 'r' : ''); txt(g, 276, 142, 'wrap carry', 'n-tiny');
        svg('line', { class: 'axis', x1: 96, y1: 150, x2: 264, y2: 150 }, g);
        bitRow(g, 120, 156, bin(onesSum(W, 8), 8)); txt(g, 276, 170, 'wrapped sum', 'n-tiny');
        bitRow(g, 120, 188, checksum(W, 8), () => 'p'); txt(g, 276, 202, 'complement', 'n-tiny');
        txt(g, 20, 202, 'checksum', 'n-small'); } },
    { count: 'Receiver: sum <b>11111111</b>, complement <b class="ok-t">0</b>', key: [['w1', 'Blue: data words'], ['p', 'Purple: checksum'], ['ok', 'Green: all 1s, accept']], draw: g => {
        const W = ['10110011', '10101011', '01011010', '01000110'];
        txt(g, 6, 22, 'RECEIVER ADDS ALL FOUR', 'floor-t');
        W.forEach((w, j) => bitRow(g, 120, 30 + j * 22, w, () => j === 3 ? 'p' : ''));
        svg('line', { class: 'axis', x1: 96, y1: 122, x2: 264, y2: 122 }, g);
        bitRow(g, 120, 128, bin(onesSum(W, 8), 8), () => 'ok'); txt(g, 276, 142, 'wrapped sum', 'n-tiny');
        bitRow(g, 120, 156, bin(~onesSum(W, 8) & 255, 8), () => 'ok'); txt(g, 276, 170, 'complement', 'n-tiny');
        txt(g, 180, 214, 'all zeros: accept. Internet checksum: 16-bit words', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: 'Syndrome 110 = <b>6</b>: flip bit 6 back', key: [['p', 'Purple: parity bits at 1, 2, 4'], ['bad', 'Red: error at position 6'], ['w1', 'Dots: positions each parity bit covers']], draw: g => {
        const cw = hamEncode('1011'), rx = cw.split('').map((b, i) => i === 5 ? (b === '1' ? '0' : '1') : b).join(''), dec = hamDecode(rx);
        for (let i = 0; i < 7; i++) {
          const x = 90 + i * 34, pos = i + 1, isP = pos === 1 || pos === 2 || pos === 4;
          txt(g, x + 15, 24, String(pos), 'n-small', { 'text-anchor': 'middle' }); txt(g, x + 15, 36, bin(pos, 3), 'n-tiny', { 'text-anchor': 'middle' });
          rect(g, x, 42, 30, 20, isP ? 'fill:var(--def-soft);stroke:var(--def)' : 'fill:var(--panel);stroke:var(--rule-hard)'); txt(g, x + 15, 56, cw[i], 'n-small', { 'text-anchor': 'middle' });
          [1, 2, 4].forEach((p, r) => { if (pos & p) svg('circle', { cx: x + 15, cy: 84 + r * 18, r: 4, style: 'fill:var(--w' + (r + 1) + ')' }, g); });
          rect(g, x, 150, 30, 20, i === 5 ? 'fill:var(--bad-soft);stroke:var(--bad)' : 'fill:var(--panel);stroke:var(--rule-hard)'); txt(g, x + 15, 164, rx[i], 'n-small', { 'text-anchor': 'middle' });
        }
        txt(g, 6, 56, 'sent', 'n-small'); [['p1', 0], ['p2', 1], ['p4', 2]].forEach(([n, r]) => txt(g, 6, 88 + r * 18, n + ' covers', 'n-tiny'));
        txt(g, 6, 164, 'received', 'n-small');
        txt(g, 180, 200, 'checks p4 p2 p1 = ' + dec.synBits + ' = ' + dec.syn + ' → corrected ' + dec.fixed, 'n-small', { 'text-anchor': 'middle' });
        txt(g, 180, 220, 'data handed up: ' + dec.data, 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--ok)' }); } }
  ];
  function renderCRC(i) { clear(cG); CS[i].draw(cG); $('#crcv-count').innerHTML = CS[i].count; $('#crcv-key').innerHTML = keyHTML(CS[i].key); }
  renderCRC(0);
  Path.scrolly($('#crc-scrolly'), i => renderCRC(i));

  /* ======================================================
     4. Hamming lab
     ====================================================== */
  let hmData = '1011', hmFlip = new Set();
  $('#hm-data').innerHTML = [0, 1, 2, 3].map(i => '<button class="bit" type="button" data-i="' + i + '" aria-label="Data bit d' + (i + 1) + '"></button>').join('');
  $('#hm-code').innerHTML = [0, 1, 2, 3, 4, 5, 6].map(i => '<button class="bit" type="button" data-i="' + i + '" aria-label="Codeword position ' + (i + 1) + '"></button>').join('');
  $('#hm-fix').innerHTML = [0, 1, 2, 3, 4, 5, 6].map(() => '<span class="bit"></span>').join('');
  function renderHam() {
    const cw = hamEncode(hmData), rx = cw.split('').map((b, i) => hmFlip.has(i) ? (b === '1' ? '0' : '1') : b).join(''), dec = hamDecode(rx);
    $$('#hm-data button').forEach((b, i) => { b.textContent = hmData[i]; });
    $$('#hm-code button').forEach((b, i) => { b.textContent = rx[i]; b.className = 'bit' + (hmFlip.has(i) ? ' bad' : [0, 1, 3].indexOf(i) >= 0 ? ' p' : ''); b.setAttribute('aria-pressed', hmFlip.has(i) ? 'true' : 'false'); });
    $$('#hm-fix .bit').forEach((b, i) => { b.textContent = dec.fixed[i]; b.className = 'bit' + (dec.syn === i + 1 ? ' r' : ''); });
    $('#hm-syn').textContent = dec.synBits; $('#hm-pos').textContent = dec.syn ? 'position ' + dec.syn : 'none'; $('#hm-out').textContent = dec.data;
    const V = $('#hm-verdict'), ok = dec.data === hmData, n = hmFlip.size;
    V.className = 'verdict ' + (ok ? 'ok' : 'bad');
    V.dataset.state = !n ? 'clean' : ok ? 'fixed' : 'wrong';
    V.textContent = !n ? 'Codeword ' + cw + ' arrived intact: all checks pass.'
      : ok ? (n === 1 ? 'One error at position ' + dec.syn + ': the syndrome ' + dec.synBits + ' points straight at it, and the receiver flips it back.' : 'The errors cancelled out in the data bits; the data is right by luck.')
      : n === 2 ? 'Two errors: the syndrome ' + dec.synBits + ' points to position ' + (dec.syn || 'none') + ', an innocent bit. The receiver "corrects" it and hands up ' + dec.data + ' instead of ' + hmData + '. dmin = 3 corrects only one error.'
      : n + ' errors: the receiver hands up ' + dec.data + ' instead of ' + hmData + '.';
  }
  $$('#hm-data button').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.i, a = hmData.split(''); a[i] = a[i] === '1' ? '0' : '1'; hmData = a.join(''); hmFlip.clear(); renderHam(); }));
  $$('#hm-code button').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.i; hmFlip.has(i) ? hmFlip.delete(i) : hmFlip.add(i); renderHam(); }));
  renderHam();

  /* ======================================================
     5. Protocol scene and ARQ lab: shared timeline
     ====================================================== */
  function drawTimeline(g, sim, o) {
    o = o || {};
    const xs = o.xs || 70, xr = o.xr || 290, y0 = o.y0 || 34, h = o.h || 196, P = sim.P;
    const tmax = Math.max(sim.end, 1) + 1, sc = Math.min(12, h / tmax), Y = t => y0 + t * sc, m = o.mod || 0;
    const lab = i => String(m ? i % m : i);
    txt(g, xs, 16, 'Sender', 'n-label', { 'text-anchor': 'middle' }); txt(g, xr, 16, 'Receiver', 'n-label', { 'text-anchor': 'middle' });
    svg('line', { class: 'axis', x1: xs, y1: y0 - 6, x2: xs, y2: y0 + h }, g); svg('line', { class: 'axis', x1: xr, y1: y0 - 6, x2: xr, y2: y0 + h }, g);
    sim.sends.forEach(s => {
      const t1 = s.t + 1 + P, col = s.re ? 'w2' : 'w1';
      if (s.lost) {
        const xm = (xs + xr) / 2, ym = (Y(s.t) + Y(t1)) / 2;
        svg('line', { x1: xs, y1: Y(s.t), x2: xm, y2: ym, class: 'link dead', style: 'stroke-width:2' }, g);
        txt(g, xm + 4, ym + 4, '✕', 'n-label', { style: 'fill:var(--bad)' });
      } else {
        const grey = s.kind === 'disc' || s.kind === 'dup';
        svg('line', { x1: xs, y1: Y(s.t), x2: xr, y2: Y(t1), style: 'stroke-width:2;stroke:var(--' + (grey ? 'wbase' : col) + ')' + (grey ? ';stroke-dasharray:4 3' : '') }, g);
        if (grey) txt(g, xr + 4, Y(t1) + 3, o.q && s.kind === 'dup' ? '?' : s.kind === 'dup' ? 'duplicate' : 'discard', 'n-tiny');
        if (s.kind === 'buf') txt(g, xr + 4, Y(t1) + 3, 'buffered', 'n-tiny');
      }
      txt(g, xs - 4, Y(s.t) + 3, (s.timeout ? '⏱ ' : '') + 'F' + lab(s.i), 'n-tiny', { 'text-anchor': 'end', style: s.re ? 'fill:var(--w2)' : '' });
    });
    if (!o.noAck) sim.acks.forEach(a => {
      if (a.lost) {
        const xm = (xs + xr) / 2, ym = (Y(a.t0) + Y(a.t1)) / 2;
        svg('line', { x1: xr, y1: Y(a.t0), x2: xm, y2: ym, style: 'stroke-width:1.4;stroke:var(--bad);stroke-dasharray:3 3' }, g);
        txt(g, xm - 12, ym + 4, '✕', 'n-label', { style: 'fill:var(--bad)' });
      } else svg('line', { x1: xr, y1: Y(a.t0), x2: xs, y2: Y(a.t1), style: 'stroke-width:1.4;stroke:var(--w3);stroke-dasharray:5 3' }, g);
      if (!o.noAckLab) txt(g, xr + 4, Y(a.t0) + 11, 'A' + lab(a.n), 'n-tiny', { style: 'fill:var(--w3)' });
    });
    return sc;
  }
  const TLKEY = [['w1', 'Blue: frame'], ['w2', 'Orange: resent copy'], ['w3', 'Purple dashed: ACK', 1], ['bad', 'Red ✕: lost'], ['wbase', 'Grey dashed: discarded', 1]];
  function fields(g, y, parts, title) {
    txt(g, 6, y - 8, title, 'floor-t');
    let x = 6; const tot = parts.reduce((a, p) => a + p[2], 0), sc = 348 / tot;
    parts.forEach(([n, sub, w, c]) => {
      rect(g, x, y, w * sc - 2, 34, c ? 'fill:var(--' + c + '-soft);stroke:var(--' + c + ')' : 'fill:var(--panel);stroke:var(--rule-hard)');
      txt(g, x + (w * sc - 2) / 2, y + 15, n, 'n-small', { 'text-anchor': 'middle' }); txt(g, x + (w * sc - 2) / 2, y + 28, sub, 'n-tiny', { 'text-anchor': 'middle' });
      x += w * sc;
    });
  }
  const AS = [
    { count: 'Simplest: no ACKs, no timers', key: [['w1', 'Blue: frame'], ['', 'Noiseless link, receiver always ready']], draw: g => {
        const sim = { sends: [0, 1, 2, 3].map(i => ({ i, t: i * 2, re: false, lost: false, kind: 'ok' })), acks: [], end: 12, P: 2 };
        drawTimeline(g, sim, { noAck: 1 }); } },
    { count: 'Stop-and-Wait: one frame, then <b>wait</b>', key: TLKEY.slice(0, 1).concat([TLKEY[2], ['', 'A1 = "send frame 1 next"']]), draw: g => drawTimeline(g, arqSim('sw', 1, 3, -1), { mod: 2 }) },
    { count: 'Frame 1 lost: <b>timeout</b>, resend', key: TLKEY.slice(0, 4), draw: g => drawTimeline(g, arqSim('sw', 1, 3, 1), { mod: 2 }) },
    { count: 'ACK lost, frame 1 resent: receiver does <b>?</b>', key: TLKEY, draw: g => drawTimeline(g, arqSim('sw', 1, 3, -1, 2, 1), { mod: 2, q: 1 }) },
    { count: 'Duplicate <b>discarded</b>, ACK resent', key: TLKEY, draw: g => drawTimeline(g, arqSim('sw', 1, 3, -1, 2, 1), { mod: 2 }) },
    { count: 'Utilisation ≈ 1000 / 20,000 = <b>5%</b>', key: [['w1', 'Blue: the one frame in flight'], ['wbase', 'Grey: capacity of the pipe, unused']], draw: g => {
        txt(g, 6, 22, 'PIPE: 1 Mbps × 20 ms = 20,000 BITS', 'floor-t');
        rect(g, 10, 32, 340, 30, 'fill:var(--panel-2);stroke:var(--wbase)'); rect(g, 10, 32, 17, 30, 'fill:var(--w1)');
        txt(g, 30, 52, '1000-bit frame', 'n-tiny');
        txt(g, 6, 98, 'ONE ROUND TRIP', 'floor-t');
        rect(g, 10, 108, 340 / 21, 22, 'fill:var(--w1)'); rect(g, 10 + 340 / 21, 108, 340 * 20 / 21, 22, 'fill:var(--panel-2);stroke:var(--rule-hard)');
        txt(g, 30, 123, 'Tf = 1 ms', 'n-tiny'); txt(g, 200, 123, 'waiting: RTT = 20 ms', 'n-tiny', { 'text-anchor': 'middle' });
        txt(g, 180, 170, 'U = Tf / (Tf + RTT) = 1 / 21 ≈ 4.8%', 'n-label', { 'text-anchor': 'middle' });
        txt(g, 180, 194, 'fill the pipe: about 20 frames in flight', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: 'Go-Back-N, W = 3: lost F1, resend <b>1, 2, 3</b>', key: TLKEY, draw: g => drawTimeline(g, arqSim('gbn', 3, 6, 1), { mod: 4 }) },
    { count: 'm = 3: largest Go-Back-N window <b>?</b>', key: TLKEY, draw: g => { drawTimeline(g, arqSim('gbn', 3, 6, 1), { mod: 4 }); txt(g, 180, 120, '?', 'qmark', { 'text-anchor': 'middle' }); } },
    { count: 'Selective Repeat: resend <b>only F1</b>', key: [TLKEY[0], TLKEY[1], TLKEY[2], TLKEY[3], ['', 'buffered: kept until the gap is filled']], draw: g => drawTimeline(g, arqSim('sr', 2, 6, 1), { mod: 4 }) },
    { count: 'Piggybacking: ACK rides on <b>data</b>', key: [['w1', 'Blue: A to B, data + ACK'], ['w4', 'Pink: B to A, data + ACK']], draw: g => {
        txt(g, 70, 16, 'Station A', 'n-label', { 'text-anchor': 'middle' }); txt(g, 290, 16, 'Station B', 'n-label', { 'text-anchor': 'middle' });
        svg('line', { class: 'axis', x1: 70, y1: 28, x2: 70, y2: 230 }, g); svg('line', { class: 'axis', x1: 290, y1: 28, x2: 290, y2: 230 }, g);
        [[0, 40, 'seq 0, ack 0'], [1, 80, 'seq 0, ack 1'], [0, 120, 'seq 1, ack 1'], [1, 160, 'seq 1, ack 2']].forEach(([dir, y, l]) => {
          const a = dir ? 290 : 70, b = dir ? 70 : 290;
          svg('line', { x1: a, y1: y, x2: b, y2: y + 34, style: 'stroke-width:2;stroke:var(--' + (dir ? 'w4' : 'w1') + ')' }, g);
          txt(g, 180, y + 13, l, 'n-tiny', { 'text-anchor': 'middle' });
        });
        txt(g, 180, 222, 'no separate ACK frames needed', 'n-small', { 'text-anchor': 'middle' }); } },
    { count: 'HDLC: <b>I, S, U</b> frames', key: [['w1', 'Blue: flags 01111110'], ['w3', 'Purple: control field, decides the frame type']], draw: g => {
        fields(g, 30, [['Flag', '01111110', 2, 'signal'], ['Address', '8+ bits', 2], ['Control', '8 or 16', 2, 'def'], ['Information', 'user data', 4], ['FCS', 'CRC 16/32', 2], ['Flag', '01111110', 2, 'signal']], 'HDLC FRAME (BIT-ORIENTED, BIT STUFFING)');
        [['I-frame', 'data + piggybacked ACK'], ['S-frame', 'RR, RNR, REJ, SREJ'], ['U-frame', 'link setup, teardown']].forEach(([n, s], j) => {
          rect(g, 6 + j * 118, 92, 112, 40, 'fill:var(--def-soft);stroke:var(--w3)'); txt(g, 62 + j * 118, 108, n, 'n-label', { 'text-anchor': 'middle' }); txt(g, 62 + j * 118, 124, s, 'n-tiny', { 'text-anchor': 'middle' });
        });
        txt(g, 6, 160, 'MODES', 'floor-t');
        txt(g, 10, 180, 'NRM: a primary station polls secondaries', 'n-small'); txt(g, 10, 200, 'ABM: combined stations, either may start', 'n-small'); } },
    { count: 'PPP: <b>7E FF 03</b>, then LCP, PAP/CHAP, NCP', key: [['w1', 'Blue: flags 0x7E'], ['w2', 'Orange: link phases']], draw: g => {
        fields(g, 30, [['Flag', '7E', 2, 'signal'], ['Addr', 'FF', 2], ['Ctrl', '03', 2], ['Protocol', '1-2 bytes', 3], ['Payload', 'data', 4], ['FCS', '2-4 bytes', 3], ['Flag', '7E', 2, 'signal']], 'PPP FRAME (BYTE-ORIENTED, ESCAPE 7D)');
        txt(g, 6, 98, 'LINK PHASES', 'floor-t');
        [['Establish', 'LCP'], ['Authenticate', 'PAP / CHAP'], ['Network', 'NCP: IPCP'], ['Open', 'data'], ['Terminate', 'LCP']].forEach(([n, s], j) => {
          rect(g, 6 + j * 70, 106, 64, 40, 'fill:var(--story-soft);stroke:var(--w2)'); txt(g, 38 + j * 70, 122, n, 'n-tiny', { 'text-anchor': 'middle', style: 'font-weight:700' }); txt(g, 38 + j * 70, 136, s, 'n-tiny', { 'text-anchor': 'middle' });
        });
        txt(g, 180, 184, 'no flow control, no retransmission:', 'n-small', { 'text-anchor': 'middle' }); txt(g, 180, 202, 'bad frames are simply dropped', 'n-small', { 'text-anchor': 'middle' }); } }
  ];
  const AV = $('#arqv'), aG = svg('g', {}, AV);
  function renderARQ(i) { clear(aG); AS[i].draw(aG); $('#arqv-count').innerHTML = AS[i].count; $('#arqv-key').innerHTML = keyHTML(AS[i].key); }
  renderARQ(0);
  Path.scrolly($('#arq-scrolly'), i => renderARQ(i));

  /* ARQ lab */
  let aqP = 'gbn', aqM = 2, aqL = 1, aqB = 1e6;
  const aqSvg = $('#aq-svg'), aqG = svg('g', {}, aqSvg);
  const winOf = (p, m) => p === 'sw' ? 1 : p === 'gbn' ? Math.pow(2, m) - 1 : Math.pow(2, m - 1);
  function utilModel(W, frameBits, rttS, b) {
    const tf = frameBits / b, bdp = b * rttS;
    return { tf, bdp, u: Math.min(1, W * tf / (tf + rttS)), approx: Math.min(1, W * frameBits / bdp), need: Math.ceil((tf + rttS) / tf) };
  }
  window.L8.winOf = winOf; window.L8.utilModel = utilModel;
  function renderAQ() {
    $('#aq-mf').hidden = aqP === 'sw';
    const W = winOf(aqP, aqM), sim = arqSim(aqP, W, 6, aqL), mod = aqP === 'sw' ? 2 : Math.pow(2, aqM);
    clear(aqG);
    drawTimeline(aqG, sim, { y0: 34, h: 256, mod, noAckLab: sim.acks.length > 10 });
    $('#aq-key').innerHTML = keyHTML(TLKEY.concat(aqP === 'sr' ? [['', 'buffered: kept until the gap is filled']] : []));
    $('#aq-w').textContent = W; $('#aq-sent').textContent = sim.total; $('#aq-re').textContent = sim.resent; $('#aq-t').textContent = sim.end + ' frame times';
    const I = $('#aq-insight');
    I.dataset.total = sim.total;
    const nm = { sw: 'Stop-and-Wait', gbn: 'Go-Back-N', sr: 'Selective Repeat' }[aqP];
    I.innerHTML = aqL < 0 ? nm + ' with W = ' + W + ' sends the 6 frames with no resends in ' + sim.end + ' frame times.'
      : nm + ' resent <b>' + sim.resent + '</b> frame' + (sim.resent === 1 ? '' : 's') + ' after frame ' + aqL + ' was lost. '
        + (aqP === 'gbn' ? 'The receiver threw away every frame after the gap, so the sender went back and resent them all.' : aqP === 'sr' ? 'Frames after the gap were buffered, so only the lost one went again.' : 'With one frame outstanding, only that frame is ever resent, but the link idles while it waits.');
    renderUtil();
  }
  function renderUtil() {
    const f = +$('#aq-f').value, r = +$('#aq-r').value / 1000, W = winOf(aqP, aqM), m = utilModel(W, f, r, aqB);
    $('#aq-fv').textContent = fmtN(f) + ' bits'; $('#aq-rv').textContent = fmtN(r * 1000) + ' ms';
    $('#aq-bdp').textContent = fmtN(m.bdp) + ' bits';
    $('#aq-u').innerHTML = fmtN(m.u * 100, 2) + '% <small>W = ' + W + '; ≈ W × frame ÷ BDP = ' + fmtN(m.approx * 100, 2) + '%</small>';
    $('#aq-need').textContent = m.need + ' frames';
  }
  seg($('#aq-p'), v => { aqP = v; renderAQ(); });
  const pickM = seg($('#aq-m'), v => { aqM = +v; renderAQ(); });
  const pickL = seg($('#aq-l'), v => { aqL = +v; renderAQ(); });
  const pickB = seg($('#aq-b'), v => { aqB = +v; renderUtil(); });
  ['#aq-f', '#aq-r'].forEach(s => $(s).addEventListener('input', renderUtil));
  pickM('2'); pickL('1'); pickB('1e6');
  $('#aq-p button[data-v="gbn"]').click();
})();
