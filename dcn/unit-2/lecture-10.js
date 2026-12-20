/* L10 Controlled access, channelization, connecting devices */
(function () {
  const { svg, $, $$, seg } = window.Cls;
  const clr = el => { while (el.firstChild) el.removeChild(el.firstChild); };
  const T = (p, x, y, s, cls, anchor) => { const t = svg('text', { class: 'tx ' + (cls || ''), x, y, 'text-anchor': anchor || 'middle' }, p); t.textContent = s; return t; };
  const R = (p, x, y, w, h, cls, rx) => svg('rect', { class: cls, x, y, width: Math.max(0, w), height: h, rx: rx == null ? 4 : rx }, p);
  const L = (p, x1, y1, x2, y2, cls) => svg('line', { class: cls, x1, y1, x2, y2 }, p);
  const keyHTML = items => (items || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  /* arrow with a head, for message ladders */
  function arrow(p, x1, y1, x2, y2, cls, lab, labCls) {
    L(p, x1, y1, x2, y2, 'link ' + cls);
    const a = Math.atan2(y2 - y1, x2 - x1), h = 7;
    svg('polygon', { class: 'tok', style: 'fill:var(--' + (cls === 'w1' ? 'w1' : cls === 'w2' ? 'w2' : 'ink') + ')', points: [[x2, y2], [x2 - h * Math.cos(a - 0.4), y2 - h * Math.sin(a - 0.4)], [x2 - h * Math.cos(a + 0.4), y2 - h * Math.sin(a + 0.4)]].map(q => q.join(',')).join(' ') }, p);
    if (lab) T(p, (x1 + x2) / 2, (y1 + y2) / 2 - 4, lab, labCls || '');
  }
  const fmtV = v => v > 0 ? '+' + v : String(v).replace('-', '−');

  /* ====================== scene 1: taking turns ====================== */
  const U = $('#tu-sv');
  const SX = [50, 115, 180, 245, 310];
  function line(on, off) {
    clr(U);
    L(U, 20, 74, 340, 74, 'link wb');
    SX.forEach((x, i) => {
      L(U, x, 56, x, 74, 'tl-ax');
      R(U, x - 24, 30, 48, 26, 'stn' + ((on || []).includes(i + 1) ? ' on' : '') + ((off || []).includes(i + 1) ? ' off' : ''), 6);
      T(U, x, 47, 'S' + (i + 1), '');
    });
  }
  /* a reservation interval drawn at x0 on the time row */
  function resv(x0, bits, y) {
    bits.forEach((b, i) => { R(U, x0 + i * 13, y, 13, 22, b ? 'fr sel' : 'fr', 1); T(U, x0 + i * 13 + 6.5, y + 15, String(b), b ? 'sig' : 'm'); });
    let x = x0 + bits.length * 13 + 4;
    bits.forEach((b, i) => { if (b) { R(U, x, y, 30, 22, 'fr c' + (i + 1), 3); T(U, x + 15, y + 15, String(i + 1), 'c' + Math.min(i + 1, 4)); x += 32; } });
    return x;
  }
  function ladder(cols) {
    clr(U);
    cols.forEach(([x, s]) => { T(U, x, 22, s, x === 60 ? 'sig' : ''); L(U, x, 30, x, 232, 'tl-ax'); });
  }
  function ring(holder, dead, mon) {
    clr(U);
    const P = SX.map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return [180 + 86 * Math.cos(a), 128 + 86 * Math.sin(a)]; });
    P.forEach((p, i) => { const q = P[(i + 1) % 5]; const k = 0.2; arrow(U, p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[0] + (q[0] - p[0]) * (1 - k), p[1] + (q[1] - p[1]) * (1 - k), 'w2'); });
    P.forEach((p, i) => {
      R(U, p[0] - 20, p[1] - 13, 40, 26, 'stn' + (holder === i + 1 ? ' on' : '') + (dead === i + 1 ? ' off' : ''), 6);
      T(U, p[0], p[1] + 4, 'S' + (i + 1), '');
    });
    if (holder) { const p = P[holder - 1]; svg('circle', { class: 'tok', cx: p[0] + 22, cy: p[1] - 14, r: 8 }, U); T(U, p[0] + 22, p[1] - 11, 'T', ''); }
    if (mon) { const p = P[mon - 1]; T(U, p[0], p[1] - 18, 'monitor', 'st'); }
    T(U, 180, 132, 'logical ring', 'm');
    return P;
  }
  const KU = {
    line: [['wbase', 'Shared line'], ['', 'Each box is one station']],
    res: [['signal', 'Blue minislot: this station booked a turn'], ['w1', 'Data frames follow in booked order']],
    poll: [['w2', 'Control frames: POLL, SEL, NAK, ACK'], ['w1', 'Data'], ['', 'Time runs down']],
    tok: [['w2', 'Token path round the logical ring'], ['signal', 'Holder of the token may send']],
    dead: [['w2', 'Token path'], ['bad', 'S3 crashed while holding the token']],
    bm: [['signal', 'Blue slot: station has a frame'], ['w1', 'Frames sent in numerical order']],
    bc: [['bad', 'Red: station drops out at this bit'], ['ok', 'Green: winner'], ['signal', 'Blue: OR of the bits on the channel']]
  };
  const SU = [
    () => { line(); return ['Rule: <b>ask first</b>', KU.line]; },
    () => { line([1, 3, 4]); T(U, 20, 132, 'interval 1', 'm', 'start'); resv(20, [1, 0, 1, 1, 0], 140); L(U, 20, 172, 340, 172, 'tl-ax'); T(U, 330, 186, 'time →', 'm');
      return ['Reserved: <b>1, 3, 4</b>', KU.res]; },
    () => { line([2, 5]); T(U, 20, 132, 'interval 1', 'm', 'start'); const x = resv(20, [1, 0, 1, 1, 0], 140); T(U, x + 8, 132, 'interval 2', 'm', 'start');
      [0, 1, 0, 0, 1].forEach((b, i) => { R(U, x + 8 + i * 13, 140, 13, 22, b ? 'fr sel' : 'fr', 1); T(U, x + 14.5 + i * 13, 155, String(b), b ? 'sig' : 'm'); });
      T(U, x + 100, 156, '?', 'big st'); L(U, 20, 172, 340, 172, 'tl-ax'); return ['Frames next: <b>?</b>', KU.res]; },
    () => { line([2, 5]); T(U, 20, 132, 'interval 1', 'm', 'start'); const x = resv(20, [1, 0, 1, 1, 0], 140); T(U, x + 8, 132, 'interval 2', 'm', 'start'); resv(x + 8, [0, 1, 0, 0, 1], 140);
      L(U, 20, 172, 340, 172, 'tl-ax'); return ['Frames in interval 2: <b>2</b>', KU.res]; },
    () => { ladder([[60, 'Primary'], [150, 'S1'], [235, 'S2'], [320, 'S3']]);
      arrow(U, 60, 44, 150, 64, 'w2', 'POLL', 'st'); arrow(U, 150, 72, 60, 92, 'w2', 'NAK', 'st');
      arrow(U, 60, 108, 235, 128, 'w2', 'POLL', 'st'); arrow(U, 235, 140, 60, 168, 'w1', 'DATA', 'sig'); arrow(U, 60, 180, 235, 200, 'w2', 'ACK', 'st');
      return ['Poll: S1 <b>NAK</b>, S2 <b>data</b>', KU.poll]; },
    () => { ladder([[60, 'Primary'], [150, 'S1'], [235, 'S2'], [320, 'S3']]);
      arrow(U, 60, 44, 320, 70, 'w2', 'SEL', 'st'); arrow(U, 320, 80, 60, 106, 'w2', 'ACK', 'st');
      arrow(U, 60, 120, 320, 150, 'w1', 'DATA', 'sig'); arrow(U, 320, 162, 60, 188, 'w2', 'ACK', 'st');
      return ['Select: data <b>to</b> S3', KU.poll]; },
    () => { const P = ring(2); T(U, P[1][0] + 4, P[1][1] + 28, 'sends now', 'sig'); return ['Token at <b>S2</b>, only S2 sends', KU.tok]; },
    () => { ring(0, 3); const p = [180 + 86 * Math.cos(-Math.PI / 2 + 4 * Math.PI / 5), 128 + 86 * Math.sin(-Math.PI / 2 + 4 * Math.PI / 5)]; T(U, p[0], p[1] + 30, 'token lost?', 'bad'); return ['Token: <b>?</b>', KU.dead]; },
    () => { ring(1, 3, 1); T(U, 180, 230, 'holding time limit · monitor · priorities', 'm'); return ['Monitor makes a <b>new token</b>', KU.tok]; },
    () => { clr(U); T(U, 20, 40, 'contention slots (8 stations)', 'm', 'start');
      for (let i = 0; i < 8; i++) { const b = [1, 3, 7].includes(i); R(U, 20 + i * 24, 50, 24, 28, b ? 'fr sel' : 'fr', 2); T(U, 32 + i * 24, 69, b ? '1' : '0', b ? 'sig' : 'm'); T(U, 32 + i * 24, 92, String(i), 'm'); }
      T(U, 20, 130, 'then frames, in order', 'm', 'start');
      [1, 3, 7].forEach((s, k) => { R(U, 20 + k * 80, 140, 74, 30, 'fr c' + (k + 1), 4); T(U, 57 + k * 80, 159, 'station ' + s, 'c' + (k + 1)); });
      T(U, 20, 210, 'overhead: 8 bits per contention period', 'st', 'start');
      return ['Order: <b>1, 3, 7</b>', KU.bm]; },
    () => { clr(U); const st = ['0010', '0100', '1001', '1010'];
      T(U, 60, 30, 'station', 'm'); for (let b = 0; b < 4; b++) T(U, 140 + b * 50, 30, 'bit ' + (b + 1), 'm');
      const out = { '0010': 0, '0100': 0, '1001': 2 };
      st.forEach((s, r) => {
        const y = 40 + r * 34; const win = s === '1010';
        T(U, 60, y + 20, s, win ? 'ok' : '');
        for (let b = 0; b < 4; b++) {
          const gone = out[s] !== undefined && b > out[s], drop = out[s] === b;
          R(U, 120 + b * 50, y, 40, 28, 'fr' + (drop ? ' bad' : win ? ' ok' : ''), 3);
          T(U, 140 + b * 50, y + 19, gone ? '' : s[b], drop ? 'bad' : win ? 'ok' : '');
        }
      });
      T(U, 60, 194, 'OR on line', 'sig'); ['1', '0', '1', '0'].forEach((v, b) => { R(U, 120 + b * 50, 178, 40, 26, 'fr sel', 3); T(U, 140 + b * 50, 196, v, 'sig'); });
      T(U, 180, 228, 'highest address wins in log₂N = 4 bit times', 'm');
      return ['Winner: <b style="color:var(--ok)">1010</b>', KU.bc]; }
  ];
  Path.scrolly($('#turn-scrolly'), i => { const [c, k] = (SU[i] || SU[0])(); $('#tu-count').innerHTML = c; $('#tu-key').innerHTML = keyHTML(k); });

  /* ====================== scene 2: channelization ====================== */
  const H = $('#ch-sv');
  const W4 = [[1, 1, 1, 1], [1, -1, 1, -1], [1, 1, -1, -1], [1, -1, -1, 1]];
  const NM = ['A', 'B', 'C', 'D'];
  const DATA = [-1, 1, 0, 1];
  const CH = [0, 1, 2, 3].map(c => DATA.reduce((s, d, i) => s + d * W4[i][c], 0));
  function axes(f) {
    clr(H);
    L(H, 50, 206, 344, 206, 'tl-ax'); L(H, 50, 206, 50, 24, 'tl-ax');
    T(H, 330, 222, 'time →', 'm'); T(H, 18, 30, 'freq', 'm', 'start'); T(H, 26, 42, '↑', 'm', 'start');
    if (f) T(H, 196, 18, f, 'sig');
  }
  function cells(x, y, vals, cls, w) {
    vals.forEach((v, i) => { R(H, x + i * (w || 34), y, (w || 34) - 4, 22, 'fr ' + (cls || ''), 3); T(H, x + i * (w || 34) + ((w || 34) - 4) / 2, y + 15, fmtV(v), ''); });
  }
  const KH = {
    st: [['w1', 'A Surat'], ['w2', 'B Ahmedabad'], ['w3', 'C Mumbai'], ['w4', 'D website']],
    sum: [['signal', 'Channel: the sum of all four products']],
    dec: [['ok', 'Green: data recovered'], ['', 'Divide each inner product by 4']]
  };
  const SH = [
    () => { axes('FDMA: one band each, all the time'); for (let i = 0; i < 4; i++) { const y = 34 + i * 43; R(H, 52, y, 290, 35, 'band c' + (i + 1), 2); T(H, 196, y + 22, NM[i] + ': own band', 'c' + (i + 1)); if (i < 3) T(H, 330, y + 41, 'guard', 'm', 'end'); }
      return ['FDMA: split by <b>frequency</b>', KH.st]; },
    () => { axes('TDMA: whole band, own time slot'); for (let k = 0; k < 12; k++) { const i = k % 4; R(H, 54 + k * 24, 30, 21, 172, 'band c' + (i + 1), 2); T(H, 64.5 + k * 24, 120, NM[i], 'c' + (i + 1)); }
      return ['TDMA: split by <b>time</b>', KH.st]; },
    () => { axes('CDMA: whole band, all the time, own code'); for (let i = 0; i < 4; i++) R(H, 52 + i * 3, 30 + i * 3, 288 - i * 6, 172 - i * 6, 'band c' + (i + 1), 4);
      T(H, 196, 112, 'A + B + C + D together', ''); T(H, 196, 130, 'told apart by their codes', 'm'); return ['CDMA: split by <b>code</b>', KH.st]; },
    () => { clr(H); T(H, 20, 30, 'W₁ = [ +1 ]', 'sig', 'start');
      T(H, 20, 62, 'W₂ =', 'sig', 'start'); cells(70, 46, [1, 1], 'sel'); cells(70, 72, [1, -1], 'sel');
      T(H, 20, 124, 'W₄ =', 'sig', 'start'); W4.forEach((r, i) => { cells(70, 104 + i * 26, r, 'c' + (i + 1)); T(H, 214, 119 + i * 26, 'station ' + NM[i], 'c' + (i + 1), 'start'); });
      T(H, 200, 62, 'W₂ₙ = [Wₙ  Wₙ; Wₙ  −Wₙ]', 'm', 'start');
      return ['Walsh table: <b>W₄</b>', KH.st]; },
    () => { clr(H); T(H, 20, 50, 'A', 'c1', 'start'); cells(50, 34, W4[0], 'c1'); T(H, 20, 86, 'B', 'c2', 'start'); cells(50, 70, W4[1], 'c2');
      T(H, 20, 122, 'A×B', 'm', 'start'); T(H, 120, 122, '?', 'big st'); return ['A · B = <b>?</b>', KH.st]; },
    () => { clr(H); T(H, 20, 50, 'A', 'c1', 'start'); cells(50, 34, W4[0], 'c1'); T(H, 20, 86, 'B', 'c2', 'start'); cells(50, 70, W4[1], 'c2');
      T(H, 20, 122, 'A×B', 'm', 'start'); cells(50, 106, [1, -1, 1, -1], 'sel'); T(H, 196, 122, 'sum = 0', 'ok', 'start');
      T(H, 20, 168, 'A×A', 'm', 'start'); cells(50, 152, [1, 1, 1, 1], 'sel'); T(H, 196, 168, 'sum = 4 = N', 'sig', 'start');
      T(H, 20, 214, 'bit 1 → +1   bit 0 → −1   silent → 0', 'st', 'start');
      return ['Different codes: <b>0</b> · same code: <b>N</b>', KH.st]; },
    () => { clr(H); T(H, 20, 22, 'data × code = what each station sends', 'm', 'start');
      W4.forEach((r, i) => { const y = 34 + i * 40; T(H, 20, y + 15, NM[i] + ' ' + (DATA[i] === 0 ? '(silent) 0' : fmtV(DATA[i])), 'c' + (i + 1), 'start'); cells(130, y, r.map(v => v * DATA[i]), 'c' + (i + 1)); });
      return ['Encode: <b>data × code</b>', KH.st]; },
    () => { clr(H); const base = 120, sc = 22; L(H, 40, base, 340, base, 'tl-ax'); T(H, 20, 30, 'channel signal, chip by chip', 'm', 'start');
      CH.forEach((v, c) => { const x = 70 + c * 70; R(H, x, v > 0 ? base - v * sc : base, 44, Math.abs(v) * sc, 'fr sel', 2); T(H, x + 22, v > 0 ? base - v * sc - 6 : base + Math.abs(v) * sc + 14, fmtV(v), 'sig'); T(H, x + 22, 222, 'chip ' + (c + 1), 'm'); });
      return ['Channel: <b>[1, −3, −1, −1]</b>', KH.sum]; },
    () => { clr(H); T(H, 20, 50, 'channel', 'sig', 'start'); cells(90, 34, CH, 'sel'); T(H, 20, 86, 'C code', 'c3', 'start'); cells(90, 70, W4[2], 'c3');
      T(H, 20, 122, 'product', 'm', 'start'); T(H, 160, 124, '?', 'big st'); return ['Decode C: <b>?</b>', KH.sum]; },
    () => { clr(H); T(H, 20, 22, 'channel', 'sig', 'start'); cells(90, 8, CH, 'sel');
      W4.forEach((r, i) => { const y = 46 + i * 44; const p = CH.map((v, c) => v * r[c]); const s = p.reduce((a, b) => a + b, 0);
        T(H, 20, y + 15, NM[i] + ' ×code', 'c' + (i + 1), 'start'); cells(90, y, p, 'c' + (i + 1), 30);
        T(H, 214, y + 15, '= ' + fmtV(s) + ' ÷ 4 = ' + fmtV(s / 4), '', 'start');
        T(H, 214, y + 30, s / 4 === 0 ? 'silent' : 'bit ' + (s > 0 ? 1 : 0), 'ok', 'start'); });
      return ['Decoded: A <b>0</b>, B <b>1</b>, C <b>silent</b>, D <b>1</b>', KH.dec]; }
  ];
  Path.scrolly($('#chan-scrolly'), i => { const [c, k] = (SH[i] || SH[0])(); $('#ch-count').innerHTML = c; $('#ch-key').innerHTML = keyHTML(k); });

  /* ====================== scene 3: connecting devices ====================== */
  const D = $('#dv-sv');
  const PC = { 1: [50, 50], 2: [310, 50], 3: [310, 190], 4: [50, 190] };
  function pcs(on, off, list) {
    (list || [1, 2, 3, 4]).forEach(k => { const [x, y] = PC[k]; R(D, x - 26, y - 14, 52, 28, 'stn' + ((on || []).includes(k) ? ' on' : '') + ((off || []).includes(k) ? ' off' : ''), 6); T(D, x, y + 4, 'PC' + k, ''); });
  }
  function star(name, hot, cut, on) {
    clr(D);
    [1, 2, 3, 4].forEach(k => {
      const [x, y] = PC[k]; const cls = 'link ' + ((cut || []).includes(k) ? 'cut' : (hot || []).includes(k) ? 'hot' : '');
      L(D, x, y, 180, 120, cls);
      T(D, 180 + (x - 180) * 0.28, 120 + (y - 120) * 0.28 + (y < 120 ? -2 : 10), String(k), 'm');
    });
    R(D, 140, 104, 80, 32, 'stn on', 8); T(D, 180, 124, name, 'sig');
    pcs(on);
  }
  function table(rows) {
    R(D, 125, 8, 110, 18 + rows.length * 16, 'fr', 4); T(D, 180, 21, 'port · address', 'm');
    rows.forEach((r, i) => T(D, 180, 37 + i * 16, r, 'sig'));
  }
  function wave(x0, y, w, noisy) {
    let d = 'M' + x0 + ',' + y;
    for (let i = 0; i <= 24; i++) { const x = x0 + i * w / 24; const b = (Math.floor(i / 3) % 2) ? -10 : 10; const n = noisy ? (Math.sin(i * 7.3) * 5) * 0.8 : 0; d += 'L' + x.toFixed(1) + ',' + (y - (noisy ? b * 0.45 : b) + n).toFixed(1); }
    svg('path', { d, class: 'link ' + (noisy ? 'w2' : 'w1') }, D);
  }
  const KD = {
    rep: [['w2', 'Orange: weak, noisy signal'], ['w1', 'Blue: regenerated clean bits']],
    hub: [['signal', 'Moving dashes: the frame is on this cable', 1], ['muted', 'Grey: idle cable']],
    col: [['bad', 'Red: frames collide everywhere', 1], ['rule-hard', 'Dashed box: one collision domain', 1]],
    sw: [['signal', 'Moving dashes: frame copies', 1], ['muted', 'Grey: idle cable']],
    loop: [['w1', 'Active link'], ['rule-hard', 'Blocked spare link (spanning tree)', 1]],
    rt: [['signal', 'Moving dashes: path of the packet', 1], ['muted', 'Grey: idle cable'], ['w3', 'Router link between the LANs']],
    gw: [['w1', 'Network using protocol suite X'], ['w2', 'Network using protocol suite Y']]
  };
  function twoLANs(dev, hot) {
    clr(D);
    R(D, 10, 22, 130, 196, 'fr', 10); T(D, 75, 38, 'Surat LAN', 'm'); R(D, 220, 22, 130, 196, 'fr', 10); T(D, 285, 38, 'Mumbai LAN', 'm');
    const SWL = [75, 120], SWR = [285, 120];
    [[1, [40, 70]], [4, [40, 180]]].forEach(([k, p]) => { PC[k] = p; L(D, p[0], p[1], SWL[0], SWL[1], 'link ' + ((hot || []).includes('l' + k) ? 'hot' : '')); });
    [[2, [320, 70]], [3, [320, 180]]].forEach(([k, p]) => { PC[k] = p; L(D, p[0], p[1], SWR[0], SWR[1], 'link ' + ((hot || []).includes('l' + k) ? 'hot' : '')); });
    L(D, SWL[0], SWL[1], 180, 120, 'link ' + ((hot || []).includes('r') ? 'hot' : 'w3')); L(D, 180, 120, SWR[0], SWR[1], 'link ' + ((hot || []).includes('r') ? 'hot' : 'w3'));
    R(D, SWL[0] - 22, SWL[1] - 11, 44, 22, 'stn', 5); T(D, SWL[0], SWL[1] + 4, 'switch', 'm');
    R(D, SWR[0] - 22, SWR[1] - 11, 44, 22, 'stn', 5); T(D, SWR[0], SWR[1] + 4, 'switch', 'm');
    R(D, 150, 104, 60, 32, 'stn on', 8); T(D, 180, 124, dev, 'sig');
    pcs([1, 3]);
    PC[1] = [50, 50]; PC[2] = [310, 50]; PC[3] = [310, 190]; PC[4] = [50, 190];
  }
  const SD = [
    () => { clr(D); R(D, 20, 104, 52, 28, 'stn', 6); T(D, 46, 122, 'PC1', ''); R(D, 288, 104, 52, 28, 'stn', 6); T(D, 314, 122, 'PC3', '');
      R(D, 150, 102, 60, 32, 'stn on', 8); T(D, 180, 122, 'repeater', 'sig');
      wave(76, 118, 70, true); wave(214, 118, 70, false);
      T(D, 110, 92, 'weak, noisy', 'st'); T(D, 250, 92, 'clean again', 'sig'); T(D, 180, 180, 'layer 1 only: every bit passes', 'm');
      return ['Repeater: <b>regenerates</b> bits', KD.rep]; },
    () => { star('hub', [1, 2, 3, 4], [], [1, 3]); T(D, 180, 230, 'PC1 → PC3, but every port gets a copy', 'm'); return ['Hub: copies to <b>every</b> port', KD.hub]; },
    () => { star('hub', [1, 2, 3, 4], [], [1, 2, 4]); T(D, 180, 96, '?', 'big st'); return ['PC1, PC2, PC4 all sending: <b>?</b>', KD.hub]; },
    () => { star('hub', [], [1, 2, 3, 4], []); svg('rect', { x: 14, y: 26, width: 332, height: 192, rx: 14, class: 'tl-grid', style: 'fill:none' }, D); T(D, 180, 232, 'one collision domain', 'bad');
      return ['Collision domains: <b>1</b>', KD.col]; },
    () => { star('switch', [1, 2, 3, 4], [], [1, 3]); table(['1 · PC1']); T(D, 180, 232, 'PC3 unknown: flood to all other ports', 'm');
      return ['Table: <b>1</b> entry, frame flooded', KD.sw]; },
    () => { star('switch', [3, 1], [], [1, 3]); table(['1 · PC1', '3 · PC3']); T(D, 180, 232, 'PC3 → PC1: forwarded to port 1 only', 'm');
      return ['Filtering: port <b>1</b> only', KD.sw]; },
    () => { clr(D); R(D, 80, 104, 60, 32, 'stn on', 8); T(D, 110, 124, 'switch 1', 'sig'); R(D, 220, 104, 60, 32, 'stn on', 8); T(D, 250, 124, 'switch 2', 'sig');
      L(D, 140, 112, 220, 112, 'link w1'); L(D, 140, 130, 220, 130, 'tl-grid'); T(D, 180, 150, 'blocked spare', 'm'); T(D, 180, 104, 'active', 'sig');
      [[30, 60, 80, 112], [30, 180, 80, 130], [330, 60, 280, 112], [330, 180, 280, 130]].forEach(([a, b, c, e], i) => { L(D, a, b, c, e, 'link w1'); R(D, a - 20, b - 12, 40, 24, 'stn', 5); T(D, a, b + 4, 'PC' + (i + 1), ''); });
      T(D, 180, 226, 'spanning tree keeps one loop-free path', 'm');
      return ['No loops: <b>spanning tree</b>', KD.loop]; },
    () => { twoLANs('router', ['l1', 'r', 'l3']); T(D, 180, 236, 'reads IP address, picks the next hop', 'm'); return ['Router joins <b>2</b> networks', KD.rt]; },
    () => { clr(D); R(D, 10, 22, 120, 196, 'fr c1', 10); T(D, 70, 40, 'suite X', 'c1'); R(D, 230, 22, 120, 196, 'fr c2', 10); T(D, 290, 40, 'suite Y', 'c2');
      ['Application', 'Transport', 'Network', 'Data link', 'Physical'].forEach((s, i) => { R(D, 142, 52 + i * 30, 76, 26, 'fr sel', 4); T(D, 180, 69 + i * 30, s, 'sig'); });
      T(D, 180, 40, 'gateway', 'sig'); L(D, 130, 120, 142, 120, 'link w1'); L(D, 218, 120, 230, 120, 'link w2');
      T(D, 70, 120, 'mail format X', 'c1'); T(D, 290, 120, 'mail format Y', 'c2'); T(D, 180, 226, 'translates the whole message', 'm');
      return ['Gateway: <b>all five layers</b>', KD.gw]; }
  ];
  Path.scrolly($('#dev-scrolly'), i => { const [c, k] = (SD[i] || SD[0])(); $('#dv-count').innerHTML = c; $('#dv-key').innerHTML = keyHTML(k); });

  /* ====================== lab: CDMA mixer ====================== */
  const sendV = ['0', '1', '1', '1'];
  let rx = 1;
  const val = v => v === '1' ? 1 : v === '0' ? -1 : 0;
  function cdmaChannel(vals) { return [0, 1, 2, 3].map(c => vals.reduce((s, d, i) => s + d * W4[i][c], 0)); }
  function cdmaDecode(ch, i) { return ch.reduce((s, v, c) => s + v * W4[i][c], 0) / 4; }
  window.L10 = { cdmaChannel, cdmaDecode, W4 };
  function mixer() {
    const d = sendV.map(val), ch = cdmaChannel(d);
    let h = '<span class="h"></span>' + [1, 2, 3, 4].map(c => '<span class="h" style="text-align:center">chip ' + c + '</span>').join('');
    d.forEach((v, i) => {
      h += '<span class="lab' + (i + 1) + '">' + NM[i] + ' ' + (sendV[i] === 's' ? 'silent' : fmtV(v)) + '</span>' + W4[i].map(c => '<span class="c">' + fmtV(c * v) + '</span>').join('');
    });
    h += '<span><b>Channel</b></span>' + ch.map(v => '<span class="c sum">' + fmtV(v) + '</span>').join('');
    $('#cm-grid').innerHTML = h;
    const terms = ch.map((v, c) => '(' + fmtV(v) + ')(' + fmtV(W4[rx][c]) + ')').join(' + ');
    const s = ch.reduce((a, v, c) => a + v * W4[rx][c], 0), r = s / 4;
    const res = r === 0 ? 'station ' + NM[rx] + ' was <b>silent</b>' : NM[rx] + ' sent <b>bit ' + (r > 0 ? 1 : 0) + '</b>';
    $('#cm-out').innerHTML = 'Listening to <b>' + NM[rx] + '</b> with code [' + W4[rx].map(fmtV).join(' ') + ']: ' + terms + ' = <b>' + fmtV(s) + '</b>; ÷ 4 = <b>' + fmtV(r) + '</b>, so ' + res + '.';
  }
  $$('#cm-pick .seg').forEach(sg => { const i = +sg.dataset.st; seg(sg, v => { sendV[i] = v; mixer(); })(sendV[i]); });
  seg($('#cm-rx'), v => { rx = +v; mixer(); })('1');

  /* ====================== lab: bitmap vs binary countdown ====================== */
  let mode = 'bitmap';
  const bin4 = n => n.toString(2).padStart(4, '0');
  function parseReady(s) {
    const parts = s.split(/[\s,]+/).filter(Boolean);
    const bad = parts.filter(p => !/^\d+$/.test(p) || +p > 15);
    return { ready: [...new Set(parts.filter(p => /^\d+$/.test(p) && +p <= 15).map(Number))], bad };
  }
  /* one countdown round: returns rows of {addr, dropAt} and the winner */
  function countdown(ready) {
    let alive = ready.slice(); const drops = {}; const ors = [];
    for (let b = 3; b >= 0; b--) {
      const or = alive.some(a => (a >> b) & 1) ? 1 : 0; ors.push(or);
      if (or) alive.forEach(a => { if (!((a >> b) & 1)) drops[a] = 3 - b; });
      alive = alive.filter(a => drops[a] === undefined);
    }
    return { winner: alive[0], drops, ors };
  }
  function fullOrder(ready) { const left = ready.slice(), order = []; while (left.length) { const w = countdown(left).winner; order.push(w); left.splice(left.indexOf(w), 1); } return order; }
  window.L10.countdown = countdown; window.L10.fullOrder = fullOrder;
  function arena() {
    const { ready, bad } = parseReady($('#ar-in').value);
    const v = $('#ar-view');
    if (!ready.length) { v.innerHTML = '<div class="msg bad">Type at least one station number from 0 to 15.</div>'; $('#ar-order').textContent = 'none'; $('#ar-bits').textContent = '0'; $('#ar-insight').textContent = ''; return; }
    const warn = bad.length ? '<div class="msg bad">Ignored: ' + bad.join(', ') + ' (stations are 0 to 15).</div>' : '';
    const k = ready.length;
    if (mode === 'bitmap') {
      v.innerHTML = warn + '<div class="slots">' + Array.from({ length: 16 }, (_, i) => '<span class="' + (ready.includes(i) ? 'set' : '') + '">' + (ready.includes(i) ? 1 : 0) + '<small>' + i + '</small></span>').join('') + '</div>';
      $('#ar-order').textContent = ready.slice().sort((a, b) => a - b).join(', ');
      $('#ar-bits').textContent = '16';
    } else {
      const r = countdown(ready);
      let h = warn + '<table class="arb"><tr><th>station</th><th>bit 1</th><th>bit 2</th><th>bit 3</th><th>bit 4</th></tr>';
      ready.forEach(a => { const s = bin4(a); h += '<tr><td' + (a === r.winner ? ' class="win"' : '') + '>' + s + ' (' + a + ')</td>' + [0, 1, 2, 3].map(b => { const dr = r.drops[a]; const gone = dr !== undefined && b > dr; return '<td class="' + (dr === b ? 'out' : a === r.winner ? 'win' : '') + '">' + (gone ? '' : s[b]) + '</td>'; }).join('') + '</tr>'; });
      h += '<tr><td><b>OR on line</b></td>' + r.ors.map(o => '<td class="or">' + o + '</td>').join('') + '</tr></table>';
      v.innerHTML = h;
      $('#ar-order').textContent = fullOrder(ready).join(', ');
      $('#ar-bits').textContent = String(4 * k);
    }
    const bmBits = 16, bcBits = 4 * k;
    $('#ar-insight').innerHTML = '<b>' + k + '</b> station' + (k > 1 ? 's' : '') + ' ready. Bitmap spends <b>' + bmBits + '</b> bits for the whole round; binary countdown spends 4 bits per frame, <b>' + bcBits + '</b> in all. ' +
      (bcBits < bmBits ? 'Countdown is cheaper here.' : bcBits === bmBits ? 'They cost the same here.' : 'Bitmap is cheaper here, because almost everyone is ready.') +
      ' Bitmap sends in ascending order; countdown always favours the highest address.';
  }
  window.L10.parseReady = parseReady;
  seg($('#ar-mode'), v => { mode = v; arena(); })('bitmap');
  $('#ar-in').addEventListener('input', arena);

  /* ====================== lab: device ladder ====================== */
  const DEV = {
    passive: { L: [], reads: 'Nothing', cd: '1', star: 1, out: 'A <b>passive hub</b> is only a connector. It sits below the physical layer: it joins wires and does nothing to the signal.' },
    repeater: { L: [1], reads: 'Bits', cd: '1', star: 1, out: 'A <b>repeater</b> works at the physical layer. It regenerates the bits so a LAN can be longer, but it never looks at addresses. Every frame goes everywhere.' },
    hub: { L: [1], reads: 'Bits', cd: '1', star: 1, out: 'An <b>active hub</b> is a multiport repeater. PC1 talks to PC3, but PC2 and PC4 receive a copy too. All four share one collision domain.' },
    bridge: { L: [1, 2], reads: 'MAC addresses', cd: '2', bridge: 1, out: 'A <b>bridge</b> joins two segments and reads MAC addresses. PC3 is on the far side, so the frame crosses; frames between PC1 and PC4 would stay on their own side.' },
    switch: { L: [1, 2], reads: 'MAC addresses', cd: '4', sw: 1, out: 'A <b>switch</b> is a many-port bridge. It has learned where PC3 is, so the frame goes only out of port 3. Each port is its own collision domain.' },
    router: { L: [1, 2, 3], reads: 'IP addresses', cd: '2', rt: 1, out: 'A <b>router</b> joins two different networks. It reads the IP address, picks the next hop, rewrites the MAC addresses, and keeps LAN broadcasts on their own side.' },
    gateway: { L: [1, 2, 3, 4, 5], reads: 'Whole message', cd: '2', rt: 1, out: 'A <b>gateway</b> works at all layers. It joins networks with different protocol suites and translates each message, for example between two mail formats.' }
  };
  const DL = $('#dl-sv');
  function drawDev(k) {
    const d = DEV[k];
    clr(DL);
    const P = { 1: [36, 28], 2: [264, 28], 3: [264, 142], 4: [36, 142] };
    const box = (x, y, w, s, cls) => { R(DL, x - w / 2, y - 13, w, 26, 'stn' + (cls ? ' ' + cls : ''), 6); T(DL, x, y + 4, s, cls === 'on' ? 'sig' : ''); };
    let hot = [], key;
    if (d.star) { hot = [1, 2, 3, 4]; [1, 2, 3, 4].forEach(i => L(DL, P[i][0], P[i][1], 150, 85, 'link ' + (hot.includes(i) ? 'hot' : 'w1'))); box(150, 85, 74, k === 'passive' ? 'passive hub' : k, 'on'); key = [['signal', 'Moving dashes: the frame reaches this PC', 1]]; }
    else if (d.sw) { hot = [1, 3]; [1, 2, 3, 4].forEach(i => L(DL, P[i][0], P[i][1], 150, 85, 'link ' + (hot.includes(i) ? 'hot' : ''))); box(150, 85, 64, 'switch', 'on'); key = [['signal', 'Moving dashes: path of the frame', 1], ['muted', 'Grey: cable the frame never touches']]; }
    else if (d.bridge) {
      hot = [1, 4, 2, 3];
      L(DL, 20, 85, 112, 85, 'link hot'); L(DL, 188, 85, 280, 85, 'link hot');
      [1, 4].forEach(i => L(DL, P[i][0], P[i][1], P[i][0], 85, 'link hot')); [2, 3].forEach(i => L(DL, P[i][0], P[i][1], P[i][0], 85, 'link hot'));
      box(150, 85, 64, 'bridge', 'on'); T(DL, 70, 108, 'segment 1', 'm'); T(DL, 232, 108, 'segment 2', 'm');
      key = [['signal', 'Moving dashes: segments the frame crosses', 1]];
    } else {
      hot = [1, 3];
      L(DL, P[1][0], P[1][1], 70, 85, 'link hot'); L(DL, P[4][0], P[4][1], 70, 85, 'link'); L(DL, 70, 85, 150, 85, 'link hot'); L(DL, 150, 85, 230, 85, 'link hot');
      L(DL, 230, 85, P[2][0], P[2][1], 'link'); L(DL, 230, 85, P[3][0], P[3][1], 'link hot');
      box(70, 85, 40, 'sw'); box(230, 85, 40, 'sw'); box(150, 85, 66, k, 'on'); T(DL, 50, 166, 'network 1', 'm'); T(DL, 250, 166, 'network 2', 'm');
      key = [['signal', 'Moving dashes: path of the packet', 1], ['muted', 'Grey: not used']];
    }
    [1, 2, 3, 4].forEach(i => box(P[i][0], P[i][1], 46, 'PC' + i, i === 1 || i === 3 ? 'on' : ''));
    $$('#dl-stack div').forEach(e => e.classList.toggle('on', d.L.includes(+e.dataset.l)));
    $('#dl-key').innerHTML = keyHTML(key);
    $('#dl-reads').textContent = d.reads;
    $('#dl-cd').textContent = d.cd;
    $('#dl-out').innerHTML = d.out + ' Works at: <b>' + (d.L.length ? 'layer' + (d.L.length > 1 ? 's 1 to ' + d.L.length : ' 1') : 'below layer 1') + '</b>.';
  }
  window.L10.DEV = DEV;
  const devBtns = $$('#dl-btns button');
  devBtns.forEach(b => b.addEventListener('click', () => { devBtns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); drawDev(b.dataset.v); }));
  devBtns[2].click();
})();
