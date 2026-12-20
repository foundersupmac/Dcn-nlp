/* Practical 3.12: serial byte transfer. Byte-journey scene, two-PC simulator with baud mismatch, set-up tabs, copy. */
(function () {
  'use strict';

  /* ---------- pure logic (also used by tools/verify) ----------
     Time is counted in integer ticks of 1/614400 s, so bit edges and sample
     instants never fall on exactly the same tick for 4800, 9600 and 19200 baud. */
  const TICKS = 614400;
  const core = {
    bitTicks: baud => TICKS / baud,
    /* sender line: 2 idle bits, 8N1 frames back to back, 2 idle bits */
    lineBits(bytes) {
      const bits = [1, 1];
      bytes.forEach(b => { bits.push(0); for (let i = 0; i < 8; i++) bits.push((b >> i) & 1); bits.push(1); });
      bits.push(1, 1);
      return bits;
    },
    /* receiver model: hunt for a 1-to-0 edge, detect it one sixteenth of a bit late,
       check the start bit in its middle, sample 8 data bits and the stop bit in their middles */
    receive(bytes, txBaud, rxBaud) {
      const bits = core.lineBits(bytes);
      const Ts = core.bitTicks(txBaud), Tr = core.bitTicks(rxBaud);
      const level = t => { const i = Math.floor(t / Ts); return i < bits.length ? bits[i] : 1; };
      const out = [];
      let t = 0;
      for (;;) {
        let i = Math.floor(t / Ts) + 1;
        while (i < bits.length && !(bits[i - 1] === 1 && bits[i] === 0)) i++;
        if (i >= bits.length) break;
        const te = i * Ts + Tr / 16;
        const s0 = te + Tr / 2;
        if (level(s0) === 1) { t = s0; continue; }
        let b = 0;
        const samples = [s0];
        for (let k = 0; k < 8; k++) { const s = te + Tr / 2 + (k + 1) * Tr; samples.push(s); b |= level(s) << k; }
        const sStop = te + Tr / 2 + 9 * Tr;
        samples.push(sStop);
        const ferr = level(sStop) === 0;
        out.push({ byte: b, ferr, edge: i * Ts, samples });
        t = sStop;
      }
      return out;
    },
    checksum: bytes => bytes.reduce((s, b) => (s + b) % 256, 0),
    /* what the C receiver does with the bytes read(): bytes with a framing error read as 0x00 */
    program(received) {
      const vals = received.map(r => r.ferr ? 0 : r.byte);
      const k = vals.indexOf(4);
      if (k < 0) return { eot: false, msg: vals, n: vals.length };
      if (k + 1 >= vals.length) return { eot: true, msg: vals.slice(0, k), n: k, sum: null };
      return { eot: true, msg: vals.slice(0, k), n: k, theirs: vals[k + 1], sum: core.checksum(vals.slice(0, k)) };
    }
  };
  if (typeof module !== 'undefined') module.exports = core;
  if (typeof document === 'undefined') return;
  window.P312 = core;

  const { svg, $, $$, seg } = window.Cls;
  const hex = b => '0x' + b.toString(16).toUpperCase().padStart(2, '0');
  const chr = b => b >= 32 && b < 127 ? String.fromCharCode(b) : '.';
  const bin = b => b.toString(2).padStart(8, '0');

  /* ---------- scene: the journey of one byte ---------- */
  const T = $('#trip');
  if (T) {
    const box = (k, x, y, w, h, label) => {
      const g = svg('g', { 'data-k': k }, T);
      svg('rect', { class: 'n-body', x, y, width: w, height: h, rx: 8 }, g);
      svg('text', { class: 'n-label', x: x + w / 2, y: y + h / 2 + 4, 'text-anchor': 'middle' }, g).textContent = label;
      return g;
    };
    const ln = (k, d, w) => svg('path', { class: 'link ' + w, d, 'data-k': k }, T);
    svg('text', { class: 'tlab', x: 80, y: 14, 'text-anchor': 'middle' }, T).textContent = 'PC A (send)';
    svg('text', { class: 'tlab', x: 280, y: 14, 'text-anchor': 'middle' }, T).textContent = 'PC B (recv)';
    ln('lA1', 'M80 48 L80 72', 'w3'); ln('lA2', 'M80 100 L80 124', 'w3'); ln('lA3', 'M80 152 L80 176', 'w3');
    ln('lB1', 'M280 48 L280 72', 'w3'); ln('lB2', 'M280 100 L280 124', 'w3'); ln('lB3', 'M280 152 L280 176', 'w3');
    ln('c1', 'M120 184 C180 184 180 202 240 202', 'w1');
    ln('c2', 'M120 202 C180 202 180 184 240 184', 'w2');
    ln('gnd', 'M120 216 L240 216', 'wb');
    box('progA', 20, 22, 120, 26, 'program'); box('bufA', 20, 72, 120, 28, 'kernel buffer');
    box('uartA', 20, 124, 120, 28, 'UART'); box('dbA', 20, 176, 100, 46, '');
    box('progB', 220, 22, 120, 26, 'program'); box('bufB', 220, 72, 120, 28, 'kernel buffer');
    box('uartB', 220, 124, 120, 28, 'UART'); box('dbB', 240, 176, 100, 46, '');
    [['3 TxD', 187], ['2 RxD', 205], ['5 GND', 219]].forEach(([t, y]) => {
      svg('text', { class: 'tlab', x: 116, y, 'text-anchor': 'end' }, T).textContent = t;
    });
    [['2 RxD', 187], ['3 TxD', 205], ['5 GND', 219]].forEach(([t, y]) => {
      svg('text', { class: 'tlab', x: 244, y, 'text-anchor': 'start' }, T).textContent = t;
    });
    const pk = svg('g', { 'data-k': 'pkt', class: 'mv' }, T);
    svg('rect', { class: 'pkt', x: -20, y: -10, width: 40, height: 20, rx: 6 }, pk);
    const pt = svg('text', { class: 'tval', x: 0, y: 4, 'text-anchor': 'middle' }, pk);
    const fd = svg('text', { class: 'tval', x: 180, y: 38, 'text-anchor': 'middle', 'data-k': 'fd' }, T);
    const P = { bufA: [80, 86], wire: [180, 193], uartB: [280, 138], bufB: [280, 86], progB: [280, 35], progA: [80, 35] };
    const K = {
      base: [['w1', 'A pin 3 to B pin 2: A to B data'], ['w2', 'B pin 3 to A pin 2: B to A data'], ['wbase', 'Ground, straight across'], ['w3', 'Inside each PC: program, buffer, UART']],
      sys: [['w3', 'Inside each PC: program, buffer, UART']]
    };
    const S = [
      { key: K.base, count: 'Null-modem cable: <b>3</b> wires' },
      { on: ['progA', 'progB'], fd: 'fd = 3 on both PCs', key: K.sys, count: 'open() returned fd <b>3</b>' },
      { on: ['uartA', 'uartB'], fd: 'raw, 9600, 8N1', key: K.sys, count: 'Both ports: <b>9600 8N1</b>' },
      { on: ['dbA', 'dbB'], key: K.base, count: 'A pin 3 goes to B pin <b>?</b>' },
      { on: ['progA', 'bufA'], hot: ['lA1'], pkt: 'bufA', pl: 'H', key: K.sys, count: 'In A\'s buffer: <b>0x48</b>' },
      { on: ['uartA'], hot: ['lA2', 'lA3', 'c1'], pkt: 'wire', pl: 'H', dim: ['c2'], key: [['w1', 'A pin 3 to B pin 2 carries the frame'], ['w3', 'Buffer to UART to connector']], count: 'Frame: <b>0 00010010 1</b>' },
      { on: ['uartB', 'bufB'], hot: ['lB3', 'lB2'], pkt: 'uartB', pl: 'H', key: K.sys, count: 'UART B rebuilt <b>0x48</b>' },
      { on: ['progB'], pkt: 'bufB', pl: 'H', fd: 'read() waiting...', key: K.sys, count: 'read() is <b>waiting</b>' },
      { good: ['progB'], hot: ['lB1'], pkt: 'progB', pl: 'H', fd: 'read() returned 1', key: K.sys, count: 'PC B got <b>\'H\'</b>' },
      { good: ['progA', 'progB'], pkt: 'progB', pl: 'sum', fd: 'EOT, then 0xFE', key: [['ok', 'Green: checksums match']], count: 'Checksum <b style="color:var(--ok)">MATCH</b>' }
    ];
    const keyEl = $('#trip-key');
    const render = i => {
      const st = S[i] || S[0];
      $$('[data-k]', T).forEach(e => {
        const k = e.getAttribute('data-k');
        e.classList.toggle('n-on', (st.on || []).includes(k));
        e.classList.toggle('n-good', (st.good || []).includes(k));
        e.classList.toggle('hot', (st.hot || []).includes(k));
        e.classList.toggle('n-dim', (st.dim || []).includes(k));
      });
      pk.style.display = st.pkt ? '' : 'none';
      if (!st.pkt) { pk.removeAttribute('transform'); pt.textContent = ''; }
      if (st.pkt) { pk.setAttribute('transform', 'translate(' + P[st.pkt][0] + ' ' + P[st.pkt][1] + ')'); pt.textContent = st.pl; }
      fd.textContent = st.fd || '';
      keyEl.innerHTML = st.key.map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
      $('#trip-count').innerHTML = st.count;
    };
    render(0);
    Path.scrolly($('#byte-scrolly'), i => render(i));
  }

  /* ---------- two-PC simulator ---------- */
  const XS = $('#x-svg');
  if (XS) {
    const st = { tx: 9600, rx: 9600, cab: 'null' };
    const drawLine = (bytes, rec) => {
      while (XS.firstChild) XS.removeChild(XS.firstChild);
      const bits = core.lineBits(bytes);
      const Ts = core.bitTicks(st.tx);
      const nShow = Math.min(bits.length, 2 + 20);
      const X0 = 30, X1 = 352, W = (X1 - X0) / nShow, HI = 40, LO = 92;
      const xOf = t => X0 + t / Ts * W;
      svg('text', { class: 'tlab', x: X0, y: 14 }, XS).textContent = 'Line from PC A (' + st.tx + ' baud), first two frames';
      svg('text', { class: 'tlab', x: X0 - 4, y: HI + 3, 'text-anchor': 'end' }, XS).textContent = '1';
      svg('text', { class: 'tlab', x: X0 - 4, y: LO + 3, 'text-anchor': 'end' }, XS).textContent = '0';
      let prev = null;
      for (let i = 0; i < nShow; i++) {
        const x = X0 + i * W, y = bits[i] ? HI : LO;
        const pos = i - 2, kind = i < 2 || pos >= bytes.length * 10 ? 'wb' : (pos % 10 === 0 ? 'w2' : pos % 10 === 9 ? 'w4' : 'w1');
        svg('path', { class: 'link ' + kind, d: (prev !== null && prev !== y ? 'M' + x + ' ' + prev + ' L' + x + ' ' + y : 'M' + x + ' ' + y) + ' L' + (x + W) + ' ' + y }, XS);
        prev = y;
      }
      const tEnd = nShow * Ts;
      let n = 0;
      (rec || []).forEach((r, j) => r.samples.forEach((s, k) => {
        if (s >= tEnd) return;
        const x = xOf(s);
        const isStop = k === 9;
        const cls = isStop ? (r.ferr ? 'link dead' : 'link good') : 'mark';
        svg('line', { class: cls, x1: x, y1: 26, x2: x, y2: 104, style: isStop ? 'stroke-width:2;animation:none' : '' }, XS);
        n++;
        if (k === 0) svg('text', { class: 'tlab', x, y: 120, 'text-anchor': 'middle' }, XS).textContent = 'byte ' + (j + 1);
      }));
      svg('text', { class: 'tlab', x: X0, y: 140 }, XS).textContent = rec ? 'PC B samples at ' + st.rx + ' baud: ' + n + ' sample points shown' : 'PC B receives nothing on this cable';
      svg('text', { class: 'tlab', x: X0, y: 156 }, XS).textContent = rec ? 'Stop-bit sample: green = 1 (good), red = 0 (framing error)' : 'TxD is joined to TxD';
    };
    const send = () => {
      const msg = ($('#x-msg').value || 'HELLO').slice(0, 16);
      const data = Array.from(msg).map(c => c.charCodeAt(0) & 255);
      const sum = core.checksum(data);
      const all = data.concat([4, sum]);
      $('#x-out-a').textContent = data.map((b, i) => 'Sent byte ' + String(i + 1).padStart(2) + " : '" + chr(b) + "'  " + hex(b) + '  ' + bin(b)).join('\n') + '\nSent EOT (0x04) and checksum ' + hex(sum);
      const V = $('#x-verdict');
      if (st.cab === 'straight') {
        drawLine(all, null);
        $('#x-out-b').textContent = 'Waiting for data...\nNo data for 5 seconds. Check the cable,\nthe port name and the baud rate.';
        V.className = 'msg bad';
        V.innerHTML = 'Nothing arrived. With a straight cable PC A\'s TxD (pin 3) meets PC B\'s TxD (pin 3). Use a null-modem cable.';
        $('#x-key').innerHTML = '<span><i style="--c:var(--w2)"></i>Start bit</span><span><i style="--c:var(--w1)"></i>Data bits</span><span><i style="--c:var(--w4)"></i>Stop bit</span>';
        return;
      }
      const rec = core.receive(all, st.tx, st.rx);
      drawLine(all, rec);
      const pr = core.program(rec);
      const lines = ['Waiting for data...'];
      pr.msg.forEach((b, i) => lines.push('Got  byte ' + String(i + 1).padStart(2) + " : '" + chr(b) + "'  " + hex(b) + '  ' + bin(b)));
      const ferrs = rec.filter(r => r.ferr).length;
      if (!pr.eot) lines.push('No data for 5 seconds. Check the cable,', 'the port name and the baud rate.');
      else if (pr.theirs === undefined) lines.push('EOT received but no checksum byte.');
      else lines.push('Received ' + pr.n + ' bytes', 'Checksum sent ' + hex(pr.theirs) + ', computed ' + hex(pr.sum) + ' : ' + (pr.theirs === pr.sum ? 'MATCH' : 'MISMATCH'));
      $('#x-out-b').textContent = lines.join('\n');
      const good = pr.eot && pr.theirs === pr.sum && pr.n === data.length && pr.msg.every((b, i) => b === data[i]);
      V.className = 'msg ' + (good ? 'ok' : 'bad');
      const fail = 'The transfer failed: PC A sent ' + all.length + ' frames, PC B decoded ' + rec.length + (ferrs ? ', ' + ferrs + ' with a framing error (read as 0x00)' : '') + '. ';
      V.innerHTML = good ? 'Every byte arrived unchanged and the checksum matched. Both ends use ' + st.tx + ' baud.'
        : fail + (st.tx !== st.rx ? 'PC B samples at ' + st.rx + ' baud, but each bit lasts 1/' + st.tx + ' s, so its samples land on the wrong bits.' : '');
      $('#x-key').innerHTML = '<span><i style="--c:var(--w2)"></i>Start bit</span><span><i style="--c:var(--w1)"></i>Data bits</span><span><i style="--c:var(--w4)"></i>Stop bit</span><span><i class="dash" style="--c:var(--story)"></i>PC B sampling instants</span>';
    };
    seg($('#x-tx'), v => { st.tx = +v; send(); })('9600');
    seg($('#x-rx'), v => { st.rx = +v; send(); })('9600');
    seg($('#x-cab'), v => { st.cab = v; send(); })('null');
    $('#x-send').addEventListener('click', send);
    $('#x-msg').addEventListener('change', send);
    send();
  }

  /* ---------- set-up tabs ---------- */
  const SU = $('#su-mode');
  if (SU) seg(SU, v => $$('[data-pane]').forEach(p => { p.style.display = p.dataset.pane === v ? '' : 'none'; }))('c');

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
