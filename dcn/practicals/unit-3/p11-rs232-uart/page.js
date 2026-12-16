/* Practical 3.11: RS-232C and UART. Frame timeline scene, frame lab, DB-9 pins, voltage zones, null modem. */
(function () {
  'use strict';

  /* ---------- pure logic (also used by tools/verify) ---------- */
  const core = {
    /* bits of one frame, in wire order: [{b, kind, label}] */
    frame(code, d, parity, stop) {
      const out = [{ b: 0, kind: 'start', label: 'S' }];
      let ones = 0;
      for (let i = 0; i < d; i++) { const b = (code >> i) & 1; ones += b; out.push({ b, kind: 'data', label: 'D' + i }); }
      if (parity === 'E') out.push({ b: ones % 2, kind: 'par', label: 'P' });
      if (parity === 'O') out.push({ b: 1 - ones % 2, kind: 'par', label: 'P' });
      for (let i = 0; i < stop; i++) out.push({ b: 1, kind: 'stop', label: stop > 1 ? 'Sp' + (i + 1) : 'Sp' });
      return out;
    },
    timing(baud, d, parity, stop) {
      const n = 1 + d + (parity === 'N' ? 0 : 1) + stop;
      return { n, tb: 1 / baud, tf: n / baud, cps: baud / n, eff: d / n };
    },
    zone(v) { return v <= -3 ? 'mark' : v >= 3 ? 'space' : 'undefined'; }
  };
  if (typeof module !== 'undefined') module.exports = core;
  if (typeof document === 'undefined') return;
  window.P311 = core;

  const { svg, $, $$, seg } = window.Cls;
  const KC = { idle: 'wb', start: 'w2', data: 'w1', par: 'w3', stop: 'w4' };
  const KV = { idle: 'wbase', start: 'w2', data: 'w1', par: 'w3', stop: 'w4' };
  const KN = { idle: 'Idle line (rest at 1)', start: 'Start bit (0)', data: 'Data bits, LSB first', par: 'Parity bit', stop: 'Stop bit (1)' };
  const fmtT = s => s >= 1e-3 ? (s * 1e3).toFixed(s >= 0.1 ? 1 : 3).replace(/\.?0+$/, '') + ' ms' : (s * 1e6).toFixed(1).replace(/\.0$/, '') + ' µs';

  /* draw a timeline of cells (idle + frame bits + idle) */
  function drawWave(S, cells, o) {
    o = o || {};
    while (S.firstChild) S.removeChild(S.firstChild);
    const X0 = 46, X1 = 352, W = (X1 - X0) / cells.length;
    const volt = !!o.volt;
    const HI = 62, LO = 132;
    const yOf = b => volt ? (b ? LO : HI) : (b ? HI : LO);
    svg('line', { class: 'axis', x1: X0, y1: 40, x2: X0, y2: 150 }, S);
    const lab = (y, t) => { svg('text', { class: 'tlab', x: X0 - 4, y: y + 3, 'text-anchor': 'end' }, S).textContent = t; };
    if (volt) { lab(HI, '+12 V'); lab(LO, '−12 V'); lab((HI + LO) / 2, '0 V'); svg('line', { class: 'axis', x1: X0, y1: (HI + LO) / 2, x2: X1, y2: (HI + LO) / 2, 'stroke-dasharray': '2 4' }, S); }
    else { lab(HI, '1'); lab(LO, '0'); }
    svg('text', { class: 'tlab', x: X0, y: 24 }, S).textContent = o.title || '';
    let prev = null;
    cells.forEach((c, i) => {
      const x = X0 + i * W;
      const shown = o.upto === undefined || i <= o.upto;
      svg('rect', { class: 'cell' + (o.hl !== undefined && o.hl === i ? ' hl' : ''), x: x + 0.5, y: 160, width: W - 1, height: 18, rx: 3 }, S);
      const t = svg('text', { class: 'tlab', x: x + W / 2, y: 172, 'text-anchor': 'middle' }, S);
      t.textContent = c.label;
      if (!shown) { prev = null; return; }
      const y = yOf(c.b);
      let d = 'M' + x + ' ' + y + ' L' + (x + W) + ' ' + y;
      if (prev !== null && prev !== y) d = 'M' + x + ' ' + prev + ' L' + x + ' ' + y + ' L' + (x + W) + ' ' + y;
      svg('path', { class: 'link ' + KC[c.kind], d }, S);
      if (c.kind !== 'idle') {
        const v = svg('text', { class: 'tval', x: x + W / 2, y: (volt ? (c.b ? LO : HI) : (c.b ? HI : LO)) + (c.b === (volt ? 0 : 1) ? -8 : 16), 'text-anchor': 'middle' }, S);
        v.textContent = c.b;
      }
      if (o.sample && c.kind !== 'idle') svg('line', { class: 'mark', x1: x + W / 2, y1: 44, x2: x + W / 2, y2: 152 }, S);
      prev = y;
    });
    if (o.note) svg('text', { class: 'tlab', x: X0, y: 198 }, S).textContent = o.note;
  }
  const keyHTML = kinds => kinds.map(k => '<span><i style="--c:var(--' + KV[k] + ')"></i>' + KN[k] + '</span>').join('');
  const withIdle = (fr, nb, na) => [].concat(Array(nb).fill({ b: 1, kind: 'idle', label: 'idle' }), fr, Array(na).fill({ b: 1, kind: 'idle', label: 'idle' }));

  /* ---------- scene: the letter A ---------- */
  const SV = $('#wave');
  if (SV) {
    const f8n1 = withIdle(core.frame(0x41, 8, 'N', 1), 1, 1);
    const f8e1 = withIdle(core.frame(0x41, 8, 'E', 1), 1, 1);
    const idleOnly = f8n1.map(c => ({ b: 1, kind: 'idle', label: c.label }));
    const T = 'A = 0x41, 8N1';
    const S = [
      { cells: idleOnly, o: { title: 'Line idle' }, key: ['idle'], count: 'Line idle at <b>1</b>' },
      { cells: idleOnly, o: { title: 'Waiting for a character...' }, key: ['idle'], count: 'What comes first? <b>?</b>' },
      { cells: f8n1, o: { title: T, upto: 1, hl: 1 }, key: ['idle', 'start'], count: 'Start bit: <b>0</b>' },
      { cells: f8n1, o: { title: T, upto: 9 }, key: ['idle', 'start', 'data'], count: 'Data on the wire: <b>10000010</b>' },
      { cells: f8n1, o: { title: T, upto: 9 }, key: ['idle', 'start', 'data'], count: 'Bits in one frame: <b>?</b>' },
      { cells: f8n1, o: { title: T, upto: 11, hl: 10 }, key: ['idle', 'start', 'data', 'stop'], count: '8N1 frame: <b>10</b> bits, 80%' },
      { cells: f8e1, o: { title: 'A = 0x41, 8E1 (even parity)', hl: 10 }, key: ['idle', 'start', 'data', 'par', 'stop'], count: '8E1 frame: <b>11</b> bits, parity <b>0</b>' },
      { cells: f8n1, o: { title: T + ': sample in the middle', sample: true }, key: ['idle', 'start', 'data', 'stop'], extra: 'Dotted: sampling instants', count: 'Samples: <b>10</b>, one per bit' },
      { cells: f8n1, o: { title: T + ' on the RS-232 wire', volt: true }, key: ['idle', 'start', 'data', 'stop'], count: 'Logic 1 = <b>−12 V</b>, 0 = <b>+12 V</b>' },
      { cells: withIdle(core.frame(0x41, 8, 'N', 1), 1, 1), o: { title: T + ', then rest until the next one', note: 'The next start bit may come at any time.' }, key: ['idle', 'start', 'data', 'stop'], count: 'Back to rest at <b>1</b>' }
    ];
    const key = $('#wave-key');
    const render = i => {
      const st = S[i] || S[0];
      drawWave(SV, st.cells, st.o);
      key.innerHTML = keyHTML(st.key) + (st.extra ? '<span><i class="dash" style="--c:var(--story)"></i>' + st.extra + '</span>' : '');
      $('#wave-count').innerHTML = st.count;
    };
    render(0);
    Path.scrolly($('#frame-scrolly'), i => render(i));
  }

  /* ---------- frame lab ---------- */
  const FS = $('#fr-svg');
  if (FS) {
    const st = { d: 8, p: 'N', s: 1, v: 'logic' };
    const upd = () => {
      const ch = $('#fr-ch').value || ' ';
      const code = ch.codePointAt(0);
      const baud = +$('#fr-baud').value;
      const fr = core.frame(code, st.d, st.p, st.s);
      const tm = core.timing(baud, st.d, st.p, st.s);
      drawWave(FS, withIdle(fr, 1, 1), { title: '"' + ch + '" = ' + code + ' = 0x' + code.toString(16).toUpperCase() + ', ' + st.d + st.p + st.s + ' at ' + baud + ' baud', volt: st.v === 'volt' });
      const kinds = ['idle', 'start', 'data'].concat(st.p === 'N' ? [] : ['par'], ['stop']);
      $('#fr-key').innerHTML = keyHTML(kinds);
      $('#fr-fmt').textContent = st.d + st.p + st.s;
      $('#fr-bits').textContent = fr.map(c => c.b).join(' ');
      $('#fr-n').textContent = tm.n;
      $('#fr-tb').textContent = fmtT(tm.tb);
      $('#fr-tf').textContent = fmtT(tm.tf);
      $('#fr-cps').textContent = (Math.round(tm.cps * 10) / 10).toString();
      $('#fr-eff').textContent = (tm.eff * 100).toFixed(1).replace(/\.0$/, '') + '%';
      const lim = 1 << st.d;
      let msg;
      if (code > 127) msg = '<b style="color:var(--bad)">Not an ASCII character.</b> Its code ' + code + ' needs more than 8 bits, so only the low ' + st.d + ' bits are sent.';
      else if (code >= lim) {
        const got = code & (lim - 1);
        msg = '<b style="color:var(--bad)">Bits lost.</b> "' + ch + '" needs ' + (code >= 64 ? 7 : 6) + ' bits, but the frame has only ' + st.d + ' data bits. The receiver gets code ' + got + (got >= 32 && got < 127 ? ' ("' + String.fromCharCode(got) + '")' : '') + '. Five and six bit codes are for old teleprinter alphabets, not ASCII.';
      } else {
        const ones = fr.filter(c => c.kind === 'data' && c.b).length;
        msg = 'The data bits hold <b>' + ones + '</b> ones' + (st.p === 'N' ? '. No parity bit, so a flipped bit would not be noticed.' : '. ' + (st.p === 'E' ? 'Even' : 'Odd') + ' parity bit = <b>' + fr.find(c => c.kind === 'par').b + '</b>, so the total number of 1s becomes ' + (st.p === 'E' ? 'even' : 'odd') + '.') +
          ' Each frame takes <b>' + fmtT(tm.tf) + '</b>, so at most <b>' + (Math.round(tm.cps * 10) / 10) + '</b> characters per second.';
      }
      $('#fr-insight').innerHTML = msg;
    };
    seg($('#fr-d'), v => { st.d = +v; upd(); })('8');
    seg($('#fr-p'), v => { st.p = v; upd(); })('N');
    seg($('#fr-s'), v => { st.s = +v; upd(); })('1');
    seg($('#fr-v'), v => { st.v = v; upd(); })('logic');
    $('#fr-ch').addEventListener('input', upd);
    $('#fr-baud').addEventListener('change', upd);
    upd();
  }

  /* ---------- DB-9 pins ---------- */
  const PINS = {
    1: ['DCD', 'Data Carrier Detect', 'In', 'The modem tells the PC that it hears the carrier of the far modem, so a connection exists.', 'hs'],
    2: ['RxD', 'Receive Data', 'In', 'Bits arrive here from the other device. Joined to the other side\'s TxD (directly to a modem, crossed in a null modem).', 'data'],
    3: ['TxD', 'Transmit Data', 'Out', 'The PC sends its serial frames on this pin. Idle level is mark (negative voltage).', 'data'],
    4: ['DTR', 'Data Terminal Ready', 'Out', 'The PC says "I am switched on and ready". A modem will not answer calls without it.', 'hs'],
    5: ['GND', 'Signal ground', 'None', 'The common 0 V reference. Every other pin\'s voltage is measured against this pin, so it must be connected on every cable.', 'gnd'],
    6: ['DSR', 'Data Set Ready', 'In', 'The modem (data set) says "I am switched on and ready".', 'hs'],
    7: ['RTS', 'Request To Send', 'Out', 'The PC asks to send, or (in modern flow control) says it is ready to receive. Used for hardware flow control with CTS.', 'hs'],
    8: ['CTS', 'Clear To Send', 'In', 'The modem answers RTS: go ahead and send. If CTS drops, the PC pauses. This stops buffers overflowing.', 'hs'],
    9: ['RI', 'Ring Indicator', 'In', 'The modem tells the PC that the telephone line is ringing.', 'hs']
  };
  const PC = { data: 'w1', gnd: 'wbase', hs: 'w3' };
  const DB = $('#db9');
  if (DB) {
    const pos = {};
    for (let i = 1; i <= 5; i++) pos[i] = [88 + (i - 1) * 46, 78];
    for (let i = 6; i <= 9; i++) pos[i] = [111 + (i - 6) * 46, 128];
    svg('path', { class: 'shell', d: 'M48 46 L312 46 Q324 46 321 58 L298 152 Q295 162 284 162 L76 162 Q65 162 62 152 L39 58 Q36 46 48 46 Z' }, DB);
    svg('text', { class: 'tlab', x: 180, y: 32, 'text-anchor': 'middle' }, DB).textContent = 'Male DB-9 on the PC, seen from the front';
    const circ = {};
    Object.keys(pos).forEach(n => {
      const g = svg('g', { class: 'tap', tabindex: 0, role: 'button', 'aria-label': 'Pin ' + n + ' ' + PINS[n][0], 'data-pin': n }, DB);
      circ[n] = svg('circle', { class: 'pinc', cx: pos[n][0], cy: pos[n][1], r: 13, style: 'stroke:var(--' + PC[PINS[n][4]] + ');stroke-width:3' }, g);
      svg('text', { class: 'tval', x: pos[n][0], y: pos[n][1] + 4, 'text-anchor': 'middle', style: 'pointer-events:none' }, g).textContent = n;
      svg('text', { class: 'tlab', x: pos[n][0], y: pos[n][1] + (n <= 5 ? -18 : 28), 'text-anchor': 'middle', style: 'pointer-events:none' }, g).textContent = PINS[n][0];
      const pick = () => {
        Object.values(circ).forEach(c => c.classList.remove('on'));
        circ[n].classList.add('on');
        const p = PINS[n];
        $('#pin-card').innerHTML = '<b>Pin ' + n + ' · ' + p[0] + '</b> (' + p[1] + ') · direction at the PC: <b>' + p[2] + '</b><br>' + p[3];
      };
      g.addEventListener('click', pick);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    });
    $('#db9-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Data pins (2, 3)</span><span><i style="--c:var(--wbase)"></i>Ground (5)</span><span><i style="--c:var(--w3)"></i>Handshake and status pins</span>';
  }

  /* ---------- voltage zones ---------- */
  const VS = $('#volt-svg');
  if (VS) {
    const X = v => 30 + (v + 15) / 30 * 300;
    svg('rect', { class: 'zone-ok', x: X(-15), y: 40, width: X(-3) - X(-15), height: 40 }, VS);
    svg('rect', { class: 'zone-bad', x: X(-3), y: 40, width: X(3) - X(-3), height: 40 }, VS);
    svg('rect', { class: 'zone-ok', x: X(3), y: 40, width: X(15) - X(3), height: 40, style: 'fill:var(--story-soft)' }, VS);
    [['Mark = logic 1', -9], ['?', 0], ['Space = logic 0', 9]].forEach(([t, v]) => { svg('text', { class: 'tval', x: X(v), y: 64, 'text-anchor': 'middle' }, VS).textContent = t; });
    [-15, -3, 0, 3, 15].forEach(v => {
      svg('line', { class: 'axis', x1: X(v), y1: 80, x2: X(v), y2: 88 }, VS);
      svg('text', { class: 'tlab', x: X(v), y: 100, 'text-anchor': 'middle' }, VS).textContent = (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' V';
    });
    const mk = svg('path', { class: 'link w2', d: '' }, VS);
    const vin = $('#volt');
    const show = () => {
      const v = +vin.value;
      const x = X(v);
      mk.setAttribute('d', 'M' + x + ' 30 L' + x + ' 92');
      $('#volt-v').textContent = (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' V';
      const z = core.zone(v);
      $('#volt-out').innerHTML = z === 'mark' ? 'The receiver reads <b>logic 1 (mark)</b>. This is also the idle level and the level of a stop bit. On the UART side this is a high voltage.'
        : z === 'space' ? 'The receiver reads <b>logic 0 (space)</b>, as in a start bit. On the UART side this is 0 V.'
          : '<b style="color:var(--bad)">Undefined.</b> Between −3 V and +3 V the receiver cannot be sure which bit was sent. A good driver never stays here; noise up to about 3 V does no harm to a ±12 V signal.';
    };
    vin.addEventListener('input', show);
    show();
    $('#volt-key').innerHTML = '<span><i style="--c:var(--signal)"></i>Mark: −3 to −15 V</span><span><i style="--c:var(--story)"></i>Space: +3 to +15 V</span><span><i style="--c:var(--bad)"></i>Red band: undefined</span><span><i style="--c:var(--w2)"></i>Orange line: the voltage you set</span>';
  }

  /* ---------- null modem ---------- */
  const NS = $('#nm-svg');
  if (NS) {
    const NM = ['', 'DCD', 'RxD', 'TxD', 'DTR', 'GND', 'DSR', 'RTS', 'CTS', 'RI'];
    const YL = n => 34 + (n - 1) * 23;
    const XL = 92, XR = 268;
    const MODES = {
      dce: { right: 'Modem (DCE)', wires: [[3, 3, 'w1'], [2, 2, 'w2'], [5, 5, 'wb'], [4, 4, 'w3'], [6, 6, 'w3'], [7, 7, 'w4'], [8, 8, 'w4'], [1, 1, 'w3'], [9, 9, 'w3']],
        key: [['w1', 'PC sends on 3, the modem listens on its pin 3'], ['w2', 'Modem sends on 2, the PC listens on 2'], ['wbase', 'Ground'], ['w3', 'Status lines'], ['w4', 'RTS/CTS flow control']],
        msg: '<b style="color:var(--ok)">Works.</b> A straight cable, pin n to pin n. The pin names are from the DTE side, so the modem <i>receives</i> on pin 3 and <i>sends</i> on pin 2.' },
      bad: { right: 'PC B (DTE)', wires: [[3, 3, 'bad'], [2, 2, 'bad'], [5, 5, 'wb']],
        key: [['bad', 'TxD meets TxD, RxD meets RxD', 1], ['wbase', 'Ground']],
        msg: '<b style="color:var(--bad)">Nothing arrives.</b> Both PCs transmit on pin 3, so both talk into the same wire and nobody listens. Both receive on pin 2, which nobody drives.' },
      nm3: { right: 'PC B (DTE)', wires: [[3, 2, 'w1'], [2, 3, 'w2'], [5, 5, 'wb']],
        key: [['w1', 'A sends, B receives'], ['w2', 'B sends, A receives'], ['wbase', 'Ground, straight across']],
        msg: '<b style="color:var(--ok)">Works</b> when flow control is turned off on both PCs. Three wires: TxD to RxD both ways, and ground. This is what Practical 3.12 uses.' },
      nmfull: { right: 'PC B (DTE)', wires: [[3, 2, 'w1'], [2, 3, 'w2'], [5, 5, 'wb'], [4, 6, 'w3'], [4, 1, 'w3'], [6, 4, 'w3'], [1, 4, 'w3'], [7, 8, 'w4'], [8, 7, 'w4']],
        key: [['w1', 'A sends, B receives'], ['w2', 'B sends, A receives'], ['wbase', 'Ground'], ['w3', 'DTR drives the other side\'s DSR and DCD'], ['w4', 'RTS to the other side\'s CTS']],
        msg: '<b style="color:var(--ok)">Works</b>, with hardware flow control. Each PC\'s "I am ready" (DTR) makes the other PC see "modem ready" (DSR) and "carrier" (DCD); RTS of one is CTS of the other.' }
    };
    const draw = m => {
      const M = MODES[m];
      while (NS.firstChild) NS.removeChild(NS.firstChild);
      svg('text', { class: 'tval', x: XL - 30, y: 18, 'text-anchor': 'middle' }, NS).textContent = 'PC A (DTE)';
      svg('text', { class: 'tval', x: XR + 30, y: 18, 'text-anchor': 'middle' }, NS).textContent = M.right;
      M.wires.forEach(([a, b, c]) => {
        const cls = c === 'bad' ? 'link dead' : 'link ' + c;
        svg('path', { class: cls, d: 'M' + XL + ' ' + YL(a) + ' C' + (XL + 70) + ' ' + YL(a) + ' ' + (XR - 70) + ' ' + YL(b) + ' ' + XR + ' ' + YL(b) }, NS);
      });
      for (let n = 1; n <= 9; n++) {
        [[XL, 'end', -10], [XR, 'start', 10]].forEach(([x, an, dx]) => {
          svg('circle', { class: 'pinc', cx: x, cy: YL(n), r: 5 }, NS);
          svg('text', { class: 'tlab', x: x + dx, y: YL(n) + 3, 'text-anchor': an }, NS).textContent = an === 'end' ? NM[n] + ' ' + n : n + ' ' + NM[n];
        });
      }
      $('#nm-key').innerHTML = M.key.map(([c, t, dash]) => '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
      $('#nm-out').innerHTML = M.msg;
    };
    seg($('#nm-mode'), draw)('nm3');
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
