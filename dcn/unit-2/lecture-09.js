/* L9 Random access: ALOHA scene, CSMA scene, ALOHA simulator, CSMA/CD minimum frame lab */
(function () {
  const { svg, $, seg } = window.Cls;
  const clr = el => { while (el.firstChild) el.removeChild(el.firstChild); };
  const T = (p, x, y, s, cls, anchor) => { const t = svg('text', { class: 'tx ' + (cls || ''), x, y, 'text-anchor': anchor || 'middle' }, p); t.textContent = s; return t; };
  const R = (p, x, y, w, h, cls, rx) => svg('rect', { class: cls, x, y, width: Math.max(0, w), height: h, rx: rx == null ? 4 : rx }, p);
  const L = (p, x1, y1, x2, y2, cls) => svg('line', { class: cls, x1, y1, x2, y2 }, p);
  const P = (p, pts, cls) => svg('polygon', { class: cls, points: pts.map(q => q.join(',')).join(' ') }, p);
  const keyHTML = items => (items || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');

  /* ====================== ALOHA scroll scene ====================== */
  const A = $('#al-sv');
  const LANES = { A: 50, B: 90, C: 130, D: 170 };
  const TF = 56;           /* one frame time in px */
  const AX = 204;
  function base(withLanes) {
    clr(A);
    if (withLanes) {
      Object.keys(LANES).forEach(k => {
        T(A, 22, LANES[k] + 4, 'Phone ' + k, 'm');
        L(A, 44, LANES[k] + 12, 352, LANES[k] + 12, 'tl-ax');
      });
      L(A, 44, AX, 352, AX, 'tl-ax');
      T(A, 330, AX + 14, 'time →', 'm');
    }
  }
  const frame = (lane, x, cls, lab) => {
    const y = LANES[lane] - 11;
    R(A, x, y, TF, 22, 'fr ' + cls, 4);
    if (lab) T(A, x + TF / 2, y + 15, lab, '');
  };
  /* throughput curve inside the scene */
  function curves(mark) {
    clr(A);
    const X = g => 50 + g * 95, Y = s => 200 - s * 420;
    L(A, 50, 200, 340, 200, 'tl-ax'); L(A, 50, 200, 50, 28, 'tl-ax');
    [0, 0.5, 1, 1.5, 2, 2.5, 3].forEach(g => { T(A, X(g), 214, String(g), 'm'); });
    [0.1, 0.2, 0.3, 0.4].forEach(s => { L(A, 46, Y(s), 340, Y(s), 'tl-grid'); T(A, 40, Y(s) + 3, s.toFixed(1), 'm', 'end'); });
    T(A, 196, 232, 'load G (frames per frame time)', 'm');
    T(A, 14, 24, 'S', 'm', 'start');
    if (mark === 'q') { T(A, 196, 120, '?', 'big st'); return; }
    const path = f => { let d = ''; for (let g = 0; g <= 3.0001; g += 0.05) d += (d ? 'L' : 'M') + X(g).toFixed(1) + ',' + Y(f(g)).toFixed(1); return d; };
    svg('path', { class: 'crv c1', d: path(g => g * Math.exp(-2 * g)) }, A);
    svg('path', { class: 'crv c2', d: path(g => g * Math.exp(-g)) }, A);
    if (mark === 'max') {
      svg('circle', { class: 'dotm c1', cx: X(0.5), cy: Y(0.184), r: 5 }, A); svg('circle', { class: 'dotm c2', cx: X(1), cy: Y(0.368), r: 5 }, A);
      T(A, X(1.45), Y(0.125), 'slotted max: 0.368 at G = 1', 'st', 'start'); T(A, X(1.45), Y(0.095), 'pure max: 0.184 at G = 0.5', 'sig', 'start');
    } else {
      L(A, X(1), 200, X(1), 34, 'tl-grid');
      svg('circle', { class: 'dotm c1', cx: X(1), cy: Y(0.135), r: 5 }, A); svg('circle', { class: 'dotm c2', cx: X(1), cy: Y(0.368), r: 5 }, A);
      T(A, X(1.45), Y(0.125), 'slotted: 0.368, 368 frames/s', 'st', 'start'); T(A, X(1.45), Y(0.095), 'pure: 0.135, 135 frames/s', 'sig', 'start');
    }
  }
  const KA = {
    lanes: [['', 'Each row is one phone. Time runs to the right.']],
    ok: [['ok', 'Green: frame delivered, ACK came back']],
    col: [['bad', 'Red: frames lost in a collision']],
    q: [['w1', "A's frame"]],
    vt: [['story', 'Orange zone: vulnerable time, 2 × Tfr', 1], ['w2', 'B starts just before t: hits the start', 1], ['w3', 'C starts just before A ends: hits the end', 1]],
    bo: [['bad', 'Red: first tries collide'], ['ok', 'Green: retries after random waits succeed']],
    sl: [['wbase', 'Grey dashes: slot edges', 1], ['ok', 'Green: alone in its slot'], ['bad', 'Red: C and D chose the same slot'], ['story', 'Vulnerable time: one slot', 1]],
    cv: [['w1', 'Blue: pure, S = G e^(−2G)'], ['w2', 'Orange: slotted, S = G e^(−G)']]
  };
  const SA = [
    () => { base(true); return ['Frames sent: <b>0</b>', KA.lanes]; },
    () => { base(true); frame('A', 80, 'ok', 'A'); T(A, 108, LANES.A - 16, 'ACK ✓', 'ok'); return ['Phone A: <b style="color:var(--ok)">delivered</b>', KA.ok]; },
    () => { base(true); R(A, 112, 30, 24, 170, 'vz', 2); frame('A', 80, 'bad', 'A'); frame('B', 112, 'bad', 'B'); T(A, 124, 24, 'overlap', 'bad');
      return ['Collision: <b style="color:var(--bad)">2</b> frames lost', KA.col]; },
    () => { base(true); frame('A', 150, 'c1', 'A'); T(A, 178, 30, '?', 'big st'); L(A, 150, AX - 4, 150, AX + 4, 'tl-ax'); T(A, 150, AX + 14, 't', 'm');
      return ['Danger window: <b>?</b>', KA.q]; },
    () => { base(true); R(A, 150 - TF, 32, 2 * TF, 168, 'vz', 2); frame('A', 150, 'c1', 'A'); frame('B', 150 - TF + 8, 'ghost c2', 'B'); frame('C', 150 + TF - 8, 'ghost c3', 'C');
      [[150 - TF, 't − Tfr'], [150, 't'], [150 + TF, 't + Tfr']].forEach(([x, s]) => { L(A, x, AX - 4, x, AX + 4, 'tl-ax'); T(A, x, AX + 14, s, 'm'); });
      T(A, 150, 26, '2 × Tfr', 'st'); return ['Vulnerable time: <b>2 Tfr</b>', KA.vt]; },
    () => { base(true); frame('A', 60, 'bad', 'A'); frame('B', 84, 'bad', 'B');
      frame('A', 170, 'ok', 'A'); frame('B', 250, 'ok', 'B');
      T(A, 150, LANES.A - 16, 'R = 0: resend now', 'm'); T(A, 232, LANES.B - 16, 'R = 1: wait one TB', 'm');
      return ['After 1st collision: R from <b>0 to 1</b>', KA.bo]; },
    () => { base(true); for (let x = 44; x <= 352; x += TF) L(A, x, 34, x, AX, 'tl-grid');
      R(A, 100, 32, TF, 168, 'vz', 2);
      frame('A', 44, 'ok', 'A'); frame('B', 100, 'ok', 'B'); frame('C', 212, 'bad', 'C'); frame('D', 212, 'bad', 'D');
      return ['Slotted: vulnerable time <b>Tfr</b>', KA.sl]; },
    () => { curves('q'); return ['Best slotted S: <b>?</b>', []]; },
    () => { curves('max'); return ['Max: <b>18.4%</b> and <b>36.8%</b>', KA.cv]; },
    () => { curves('g1'); return ['At G = 1: <b>135</b> and <b>368</b> frames/s', KA.cv]; }
  ];
  Path.scrolly($('#aloha-scrolly'), i => {
    const [c, k] = (SA[i] || SA[0])();
    $('#al-count').innerHTML = c; $('#al-svkey').innerHTML = keyHTML(k);
  });

  /* ====================== CSMA scroll scene ====================== */
  const C = $('#cs-sv');
  const XA = 40, XD = 320, V = 3.5;        /* px of cable per px of time */
  const ST = { A: 40, B: 130, C: 230, D: 320 };
  function bus() {
    clr(C);
    L(C, 30, 34, 330, 34, 'link wb');
    Object.keys(ST).forEach(k => { R(C, ST[k] - 13, 12, 26, 18, 'stn', 5); T(C, ST[k], 25, k, ''); L(C, ST[k], 42, ST[k], 246, 'tl-grid'); });
    T(C, 14, 70, 'time', 'm', 'start'); T(C, 14, 82, '↓', 'm', 'start');
  }
  /* signal band of a frame sent at x0 from time t0 lasting dur (y in px) */
  function band(x0, t0, dur, cls) {
    const tL = (x0 - XA) / V, tR = (XD - x0) / V;
    P(C, [[x0, t0], [XD, t0 + tR], [XD, t0 + tR + dur], [x0, t0 + dur], [XA, t0 + tL + dur], [XA, t0 + tL]], 'sb ' + cls);
  }
  const dot = (x, y, cls) => svg('circle', { class: 'dotm ' + cls, cx: x, cy: y, r: 5 }, C);
  function timeline(title) {
    clr(C);
    T(C, 12, 24, title, 'sig', 'start');
    T(C, 30, 64, 'Line', 'm', 'start'); L(C, 70, 72, 350, 72, 'tl-ax');
    T(C, 30, 124, 'X', 'm', 'start'); L(C, 70, 132, 350, 132, 'tl-ax');
    T(C, 30, 184, 'Y', 'm', 'start'); L(C, 70, 192, 350, 192, 'tl-ax');
    R(C, 70, 54, 90, 18, 'fr', 3); T(C, 115, 67, 'busy', 'm');
    L(C, 70, 236, 350, 236, 'tl-ax'); T(C, 330, 248, 'time →', 'm');
  }
  const ready = (row, x, s) => { const y = row === 'X' ? 132 : 192; L(C, x, y - 14, x, y + 2, 'arrow'); T(C, x, y + 14, s || 'ready', 'm'); };
  const KC = {
    a: [['w1', "A's signal spreading along the cable"], ['', 'Time runs down']],
    b: [['w1', "A's signal"], ['signal', 'B senses: busy, so it waits']],
    vt: [['w1', "A's signal"], ['w4', "D's signal"], ['bad', 'Red dot: the frames collide'], ['story', 'Vulnerable time: Tp', 1]],
    p1: [['wbase', 'Grey: line busy with someone else'], ['bad', 'Red: X and Y collide']],
    np: [['wbase', 'Grey: line busy'], ['ok', 'Green: sent alone'], ['muted', 'Dashed: line idle, time wasted', 1]],
    pp: [['wbase', 'Grey: line busy'], ['wbase', 'Thin dashes: slots', 1], ['ok', 'Green: X sent in slot 2']],
    cd: [['w1', "A's signal"], ['w4', "D's signal"], ['bad', 'Red: jamming signal']],
    q: [['w1', "A's short frame"], ['w4', "D's frame"]],
    mf: [['w1', "A's frame, long enough"], ['w4', "D's frame"], ['ok', 'Green: A hears the collision while still sending']],
    ca: [['wbase', 'Grey: line busy'], ['story', 'Orange: IFS and random backoff slots', 1], ['w1', 'Data frame'], ['ok', 'Green: ACK, delivered']],
    hs: [['signal', 'Dashed circles: radio range', 1], ['w1', 'RTS and data from A'], ['w2', 'CTS from B, heard by A and C'], ['w3', "C's NAV: stays quiet"]]
  };
  const SC = [
    () => { bus(); band(XA, 60, 100, 'c1'); T(C, 60, 56, 'A starts', 'sig', 'start'); return ['Line at A: <b>busy</b>', KC.a]; },
    () => { bus(); band(XA, 60, 100, 'c1'); dot(ST.B, 110, 'c1'); T(C, ST.B + 8, 114, 'B senses: busy, waits', 'sig', 'start'); return ['B: <b>waits</b>', KC.b]; },
    () => { bus(); band(XA, 60, 100, 'c1'); band(XD, 100, 100, 'c4'); svg('circle', { cx: 250, cy: 120, r: 7, class: 'fr bad' }, C); T(C, 250, 108, 'collision', 'bad');
      R(C, 343, 60, 10, 80, 'vz', 2); T(C, 338, 154, 'Tp', 'st', 'start'); T(C, XD - 6, 96, 'D senses idle', 'm', 'end');
      return ['Vulnerable time: <b>Tp</b>', KC.vt]; },
    () => { timeline('1-persistent'); ready('X', 100); ready('Y', 130); R(C, 160, 54, 60, 18, 'fr bad', 3); R(C, 160, 120, 60, 18, 'fr bad', 3); R(C, 160, 180, 60, 18, 'fr bad', 3);
      T(C, 190, 50, 'both send the moment it is idle', 'bad'); return ['1-persistent: send <b>at once</b>', KC.p1]; },
    () => { timeline('Nonpersistent'); ready('X', 100); ready('Y', 130);
      svg('rect', { x: 160, y: 54, width: 22, height: 18, class: 'idle', style: 'fill:none;stroke:var(--muted);stroke-dasharray:3 3' }, C);
      R(C, 182, 54, 60, 18, 'fr ok', 3); R(C, 182, 120, 60, 18, 'fr ok', 3); T(C, 130, 112, 'busy: wait random', 'm');
      T(C, 214, 172, 'busy again: wait', 'm'); R(C, 262, 54, 60, 18, 'fr ok', 3); R(C, 262, 180, 60, 18, 'fr ok', 3);
      return ['Nonpersistent: <b>fewer</b> collisions, idle gaps', KC.np]; },
    () => { timeline('p-persistent (p = 0.5)'); ready('X', 100); ready('Y', 130);
      for (let x = 160; x <= 340; x += 30) L(C, x, 44, x, 200, 'tl-grid');
      T(C, 175, 112, 'wait', 'm'); T(C, 205, 112, 'send', 'ok'); R(C, 190, 54, 60, 18, 'fr ok', 3); R(C, 190, 120, 60, 18, 'fr ok', 3);
      T(C, 175, 172, 'wait', 'm'); T(C, 205, 172, 'wait', 'm'); T(C, 224, 172, 'busy: back off', 'm', 'start');
      return ['p-persistent: send with probability <b>p</b>', KC.pp]; },
    () => { bus(); band(XA, 60, 120, 'c1'); band(XD, 100, 40, 'c4'); band(XA, 180, 5, 'jam'); band(XD, 140, 5, 'jam');
      T(C, XD - 6, 132, 'D detects at Tp, jams', 'bad', 'end'); T(C, XA + 6, 172, 'A detects later, jams', 'bad', 'start');
      return ['CSMA/CD: <b>stop and jam</b>', KC.cd]; },
    () => { bus(); band(XA, 60, 30, 'c1'); band(XD, 135, 30, 'c4'); T(C, XA + 6, 100, 'A finished', 'sig', 'start'); T(C, 70, 222, '? news arrives', 'st', 'start');
      return ['Does A know? <b>?</b>', KC.q]; },
    () => { bus(); band(XA, 60, 162, 'c1'); band(XD, 138, 4, 'c4');
      svg('circle', { cx: XA, cy: 218, r: 6, class: 'fr ok' }, C);
      R(C, 343, 60, 8, 80, 'vz', 2); R(C, 343, 140, 8, 80, 'vz', 2); T(C, 340, 104, 'Tp', 'st', 'end'); T(C, 340, 184, 'Tp', 'st', 'end');
      T(C, XA + 12, 240, 'A still sending: hears it', 'ok', 'start');
      return ['Min frame = 2 Tp × rate = <b>512 bits</b>', KC.mf]; },
    () => { clr(C); T(C, 12, 24, 'CSMA/CA in Wi-Fi', 'sig', 'start');
      L(C, 20, 120, 350, 120, 'tl-ax'); R(C, 20, 96, 80, 24, 'fr', 3); T(C, 60, 112, 'busy', 'm');
      R(C, 100, 96, 30, 24, 'vz', 2); T(C, 115, 90, 'IFS', 'st');
      for (let i = 0; i < 4; i++) { R(C, 130 + i * 16, 96, 16, 24, 'vz', 0); T(C, 138 + i * 16, 112, String(4 - i), 'st'); }
      T(C, 162, 140, 'random backoff slots', 'st');
      R(C, 194, 96, 90, 24, 'fr c1', 3); T(C, 239, 112, 'DATA', 'sig');
      T(C, 292, 90, 'SIFS', 'm'); R(C, 300, 96, 44, 24, 'fr ok', 3); T(C, 322, 112, 'ACK', 'ok');
      T(C, 180, 190, 'No ACK? Double the window and try again.', 'm');
      return ['CSMA/CA: <b>IFS, wait, send, ACK</b>', KC.ca]; },
    () => { clr(C);
      [70, 290].forEach(x => svg('circle', { cx: x, cy: 62, r: 112, class: 'range' }, C));
      [[70, 'Phone A'], [180, 'Router B'], [290, 'Phone C']].forEach(([x, s]) => { R(C, x - 32, 50, 64, 24, 'stn', 6); T(C, x, 66, s, ''); });
      L(C, 104, 56, 146, 56, 'link w1'); T(C, 125, 46, 'RTS', 'sig');
      L(C, 146, 70, 104, 70, 'link w2'); L(C, 214, 70, 256, 70, 'link w2'); T(C, 235, 88, 'CTS', 'st');
      T(C, 180, 128, 'A and C cannot hear each other', 'm');
      L(C, 30, 196, 340, 196, 'tl-ax'); T(C, 20, 192, 'A', 'm'); R(C, 30, 182, 26, 14, 'fr c1', 2); T(C, 43, 193, 'RTS', '');
      R(C, 106, 182, 120, 14, 'fr c1', 2); T(C, 166, 193, 'DATA', '');
      L(C, 30, 220, 340, 220, 'tl-ax'); T(C, 20, 216, 'B', 'm'); R(C, 64, 206, 32, 14, 'fr c2', 2); T(C, 80, 217, 'CTS', ''); R(C, 234, 206, 34, 14, 'fr ok', 2); T(C, 251, 217, 'ACK', '');
      L(C, 30, 244, 340, 244, 'tl-ax'); T(C, 20, 240, 'C', 'm'); R(C, 98, 230, 172, 14, 'fr c3', 2); T(C, 184, 241, 'NAV: C keeps quiet', '');
      return ['Hidden station solved by <b>RTS/CTS</b>', KC.hs]; }
  ];
  Path.scrolly($('#csma-scrolly'), i => {
    const [c, k] = (SC[i] || SC[0])();
    $('#cs-count').innerHTML = c; $('#cs-key').innerHTML = keyHTML(k);
  });

  /* ====================== ALOHA simulator ====================== */
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /* frames as start times in frame-time units; Tfr = 1 */
  function runAloha(G, type, span, seed) {
    const r = rng(seed), starts = [];
    let t = 0;
    for (;;) { t += -Math.log(1 - r()) / G; if (t >= span) break; starts.push(type === 'slotted' ? Math.ceil(t) : t); }
    const ok = starts.map((s, i) => {
      if (type === 'slotted') return starts[i - 1] !== s && starts[i + 1] !== s;
      const prev = i > 0 ? starts[i - 1] : -Infinity, next = i < starts.length - 1 ? starts[i + 1] : Infinity;
      return s - prev >= 1 && next - s >= 1;
    });
    return { starts, ok, good: ok.filter(Boolean).length };
  }
  const sFormula = (G, type) => type === 'slotted' ? G * Math.exp(-G) : G * Math.exp(-2 * G);
  window.L9 = { runAloha, sFormula };   /* for the automatic tests */

  let type = 'pure', seed = 7;
  const gIn = $('#al-g'), tl = $('#al-tl'), cv = $('#al-curve');
  function drawTimeline(res) {
    clr(tl);
    const X = t => 20 + t * 16.5;
    L(tl, 20, 106, 350, 106, 'tl-ax'); T(tl, 340, 118, '20 Tfr', 'm');
    if (type === 'slotted') for (let s = 0; s <= 20; s++) L(tl, X(s), 6, X(s), 106, 'tl-grid');
    const laneEnd = [];
    res.starts.forEach((s, i) => {
      if (s >= 20) return;
      let ln = laneEnd.findIndex(e => e <= s + 1e-9);
      if (ln < 0) { ln = laneEnd.length; laneEnd.push(0); }
      laneEnd[ln] = s + 1;
      const y = 8 + Math.min(ln, 5) * 16;
      R(tl, X(s), y, 16.5, 13, 'fr ' + (res.ok[i] ? 'ok' : 'bad'), 2);
    });
  }
  function drawCurve(G, sLong) {
    clr(cv);
    const X = g => 46 + g * 100, Y = s => 160 - s * 350;
    L(cv, 46, 160, 346, 160, 'tl-ax'); L(cv, 46, 160, 46, 12, 'tl-ax');
    [0, 0.5, 1, 1.5, 2, 2.5, 3].forEach(g => T(cv, X(g), 174, String(g), 'm'));
    [0.1, 0.2, 0.3, 0.4].forEach(s => { L(cv, 42, Y(s), 346, Y(s), 'tl-grid'); T(cv, 38, Y(s) + 3, s.toFixed(1), 'm', 'end'); });
    T(cv, 196, 188, 'load G', 'm'); T(cv, 10, 14, 'S', 'm', 'start');
    const path = f => { let d = ''; for (let g = 0; g <= 3.0001; g += 0.05) d += (d ? 'L' : 'M') + X(g).toFixed(1) + ',' + Y(f(g)).toFixed(1); return d; };
    const p1 = svg('path', { class: 'crv c1', d: path(g => sFormula(g, 'pure')) }, cv);
    const p2 = svg('path', { class: 'crv c2', d: path(g => sFormula(g, 'slotted')) }, cv);
    (type === 'pure' ? p2 : p1).style.opacity = '.35';
    L(cv, X(G), 160, X(G), 14, 'tl-grid');
    svg('circle', { class: 'dotm ' + (type === 'pure' ? 'c1' : 'c2'), cx: X(G), cy: Y(sFormula(G, type)), r: 6 }, cv);
    svg('circle', { cx: X(G), cy: Y(sLong), r: 9, style: 'fill:none;stroke:var(--ink);stroke-width:1.6' }, cv);
  }
  function aloha() {
    const G = +gIn.value;
    $('#al-gv').textContent = G.toFixed(2);
    const shown = runAloha(G, type, 20, seed);
    const long = runAloha(G, type, 10000, seed + 1000);
    const sLong = long.good / 10000, sF = sFormula(G, type);
    const nShown = shown.starts.filter(s => s < 20).length;
    const okShown = shown.ok.filter((o, i) => o && shown.starts[i] < 20).length;
    drawTimeline(shown);
    $('#al-tkey').innerHTML = keyHTML([['ok', 'Green: got through'], ['bad', 'Red: lost in a collision']].concat(type === 'slotted' ? [['wbase', 'Dashes: slot edges', 1]] : []));
    $('#al-ckey').innerHTML = keyHTML([['w1', 'Pure'], ['w2', 'Slotted'], ['', 'Filled dot: formula · ring: long-run count']]);
    $('#al-sent').textContent = nShown;
    $('#al-okn').textContent = okShown;
    $('#al-slong').textContent = sLong.toFixed(3);
    $('#al-sf').textContent = sF.toFixed(3);
    $('#al-seed').textContent = 'Run number ' + (seed - 6);
    drawCurve(G, sLong);
    const best = type === 'pure' ? 0.5 : 1;
    const per = Math.round(sF / G * 100);
    let tail;
    if (Math.abs(G - best) < 0.06) tail = ' This is the <b>best load</b> for ' + type + ' ALOHA.';
    else if (G > best) tail = ' The load is <b>past the peak</b>: more frames now mean more collisions and less throughput.';
    else tail = ' The channel is <b>under-used</b>: it sits idle much of the time.';
    $('#al-insight').innerHTML = 'At G = <b>' + G.toFixed(2) + '</b>, ' + type + ' ALOHA delivers S = <b>' + sF.toFixed(3) + '</b>, that is <b>' + (sF * 100).toFixed(1) + '%</b> of the channel. Only about <b>' + per + '</b> of every 100 frames sent get through.' + tail;
  }
  const pickType = seg($('#al-type'), v => { type = v; aloha(); });
  gIn.addEventListener('input', aloha);
  $('#al-run').addEventListener('click', () => { seed++; aloha(); });
  pickType('pure');

  /* ====================== CSMA/CD minimum frame lab ====================== */
  let rate = 10;
  const lenIn = $('#cd-len');
  const fmt = (x, d) => (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('en-IN', { maximumFractionDigits: d });
  function cd() {
    const len = +lenIn.value;
    $('#cd-lenv').textContent = len;
    const tp = len / 200;                 /* µs, at 2 × 10^8 m/s */
    const bits = 2 * tp * rate;           /* µs × Mbps = bits */
    $('#cd-tp').textContent = fmt(tp, 2) + ' µs';
    $('#cd-rt').textContent = fmt(2 * tp, 2) + ' µs';
    $('#cd-bits').textContent = fmt(bits, 1) + ' bits';
    $('#cd-bytes').textContent = fmt(bits / 8, 2) + ' B';
    const m = $('#cd-msg');
    if (bits <= 512) { m.className = 'msg ok'; m.textContent = 'A 64-byte (512-bit) frame is long enough here: every collision is heard while the frame is still being sent.'; }
    else { m.className = 'msg bad'; m.textContent = 'A 64-byte frame is too short here: it would end before news of a collision returns. Use shorter cables or larger frames.'; }
  }
  const pickRate = seg($('#cd-rate'), v => { rate = +v; cd(); });
  lenIn.addEventListener('input', cd);
  pickRate('10');
})();
