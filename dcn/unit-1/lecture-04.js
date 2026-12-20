/* DCN Lecture 4: analog signals scene, digital signals scene, sine wave lab, digital signal builder.
   Uses Cls (core.js) and Path (path.js). Every scroll step clears and redraws its whole picture. */
(function () {
  const { svg, $, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, anchor, style) => {
    const t = svg('text', { x: x, y: y, class: cls || 'lb', 'text-anchor': anchor || 'start' }, g);
    if (style) t.setAttribute('style', style);
    t.textContent = s;
    return t;
  };
  const line = (g, x1, y1, x2, y2, cls) => svg('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: cls }, g);
  /* round to at most d decimals and drop trailing zeros */
  const fmt = (x, d) => {
    const p = Math.pow(10, d === undefined ? 3 : d);
    let s = String(Math.round(x * p) / p);
    if (s.indexOf('e') >= 0) s = x.toFixed(d === undefined ? 3 : d);
    return s;
  };
  /* plot fn(t) for t in [t0, t1] into the box x0..x0+w, centred on ymid, pixels per unit k */
  function plot(g, x0, ymid, w, k, fn, t0, t1, cls, n) {
    n = n || 160;
    let d = '';
    for (let i = 0; i <= n; i++) {
      const t = t0 + (t1 - t0) * i / n;
      d += (i ? ' L' : 'M') + (x0 + w * i / n).toFixed(2) + ' ' + (ymid - k * fn(t)).toFixed(2);
    }
    return svg('path', { d: d, class: cls }, g);
  }
  function axes(g, x0, ymid, w, top, bottom, xl) {
    line(g, x0, top, x0, bottom, 'ax');
    line(g, x0, ymid, x0 + w, ymid, 'ax');
    if (xl) txt(g, x0 + w, ymid + 11, xl, 'ax-t', 'end');
  }
  /* step drawing of levels: vals are level numbers, each lasting ew pixels */
  function steps(g, x0, ew, vals, yOf, cls) {
    let d = '';
    vals.forEach((v, i) => {
      const y = yOf(v).toFixed(2);
      d += (i ? ' L' : 'M') + (x0 + i * ew) + ' ' + y + ' L' + (x0 + (i + 1) * ew) + ' ' + y;
    });
    return svg('path', { d: d, class: cls }, g);
  }
  /* horizontal bracket with a label */
  function bracket(g, x1, x2, y, label, cls) {
    line(g, x1, y, x2, y, 'link ' + cls);
    line(g, x1, y - 4, x1, y + 4, 'link ' + cls);
    line(g, x2, y - 4, x2, y + 4, 'link ' + cls);
    txt(g, (x1 + x2) / 2, y - 6, label, 'lb', 'middle', 'fill:var(--' + cls + ')');
  }
  const TWO_PI = 2 * Math.PI;
  const sine = (A, f, phDeg) => t => A * Math.sin(TWO_PI * f * t + phDeg * Math.PI / 180);
  const square = (f, nh) => t => { let s = 0; for (let k = 1; k <= nh; k += 2) s += Math.sin(TWO_PI * k * f * t) / k; return s; };
  const speech = t => 0.55 * Math.sin(TWO_PI * 1.3 * t) + 0.3 * Math.sin(TWO_PI * 3.7 * t + 1) + 0.2 * Math.sin(TWO_PI * 7.1 * t + 2) + 0.12 * Math.sin(TWO_PI * 11.3 * t);

  /* ---------- models (exposed for tests and the verify script) ---------- */
  const C_AIR = 3e8;
  function sineModel(A, fkHz, phDeg) {
    const f = fkHz * 1000;
    return { periodMs: 1000 / f, lambdaM: C_AIR / f, rad: phDeg * Math.PI / 180, peak: A };
  }
  /* composite of the first m odd harmonics: 1 -> f, 3 -> f, 3f, 5 -> f, 3f, 5f */
  function compositeModel(fkHz, mix) {
    const fs = [];
    for (let k = 1; k <= mix; k += 2) fs.push(k * fkHz);
    return { freqs: fs, bw: fs[fs.length - 1] - fs[0] };
  }
  function bitsPerLevel(L) { return Math.log2(L); }
  function levelModel(bits, L) {
    const r = Math.round(Math.log2(L));
    const pad = (r - bits.length % r) % r;
    const all = bits + '0'.repeat(pad);
    const groups = [];
    for (let i = 0; i < all.length; i += r) groups.push(all.slice(i, i + r));
    return { r: r, pad: pad, elements: groups.length, groups: groups, vals: groups.map(s => parseInt(s, 2)) };
  }
  /* bit rate N in Mbps with L levels */
  function rateModel(N, L) {
    const r = Math.round(Math.log2(L));
    const S = N / r;
    return { r: r, bitUs: 1 / N, baudM: S, bminMHz: S / 2 };
  }

  /* =====================================================
     Scene A: analog signals
     ===================================================== */
  (function () {
    const S = $('#ana-svg');
    if (!S) return;
    const G = svg('g', {}, S);
    const X0 = 34, W = 310;
    const ST = [
      { v: 'data', count: '<b>Analog</b> data is continuous · <b>digital</b> data is 0s and 1s', key: [['w1', 'Blue: analog data, Meera\'s voice'], ['w2', 'Orange: digital data, the photo as bits']] },
      { v: 'signal', count: 'Analog signal: <b>any</b> value · digital: <b>few</b> levels', key: [['w1', 'Blue: analog signal, smooth, any value'], ['w2', 'Orange: digital signal, two levels only']] },
      { v: 'periodic', count: '<b>Periodic</b> repeats · <b>nonperiodic</b> does not', key: [['w1', 'Blue: periodic signal'], ['w3', 'Purple band: one cycle, one period'], ['w5', 'Brown: nonperiodic signal (speech)']] },
      { v: 'mains', count: '50 Hz mains: one cycle takes <b>?</b>', key: [['w1', 'Blue: the 50 Hz mains wave'], ['w3', 'Purple: one cycle, how long?']] },
      { v: 'amp', count: 'Peak amplitude <b>A</b>: the highest value', key: [['w1', 'Blue: a sine wave'], ['w2', 'Orange: the peak amplitude A']] },
      { v: 'freq', count: 'f = 1 / T · mains: T = <b>20 ms</b>', key: [['w1', 'Blue: frequency f, period T'], ['w2', 'Orange: frequency 2f, period T/2'], ['w3', 'Purple: one period of each']] },
      { v: 'phase', count: 'Phase: <b>90°</b> = π/2 rad = a quarter cycle', key: [['w1', 'Blue: phase 0°'], ['w3', 'Purple: phase 90°, starts at its peak']] },
      { v: 'lambda', count: 'λ = c / f · 1 MHz in air: <b>300 m</b>', key: [['w1', 'Blue: the wave along the medium (distance, not time)'], ['w3', 'Purple: one wavelength λ']] },
      { v: 'domain', count: 'Time domain and <b>frequency domain</b>', key: [['w1', 'Blue: the same sine wave, drawn two ways'], ['', 'Right: one spike at f, height A']] },
      { v: 'bw5', count: '100 to 900 Hz: bandwidth <b>?</b>', key: [['w1', 'Blue: the five frequencies in the signal'], ['w3', 'Purple: the bandwidth, how wide?']] },
      { v: 'comp', count: 'f + 3f + 5f looks like a <b>square wave</b>', key: [['w1', 'Blue: f'], ['w2', 'Orange: 3f, one third as high'], ['w3', 'Purple: 5f, one fifth as high'], ['w4', 'Pink: their sum, the composite signal']] },
      { v: 'bw', count: 'B = 5000 − 1000 = <b>4000 Hz</b>', key: [['w1', 'Blue: frequencies in the signal'], ['w3', 'Purple: bandwidth = highest − lowest']] }
    ];
    function freqAxis(y, x0, w, maxF, ticks, unit) {
      line(G, x0, y, x0 + w, y, 'ax');
      line(G, x0, y, x0, y - 70, 'ax');
      ticks.forEach(t => {
        const x = x0 + w * t / maxF;
        line(G, x, y, x, y + 3, 'ax');
        txt(G, x, y + 12, String(t), 'ax-t', 'middle');
      });
      txt(G, x0 + w, y + 22, unit, 'ax-t', 'end');
      txt(G, x0 - 4, y - 72, 'peak', 'ax-t', 'start');
    }
    const spike = (x, yb, h, cls) => { line(G, x, yb, x, yb - h, 'link ' + cls); svg('circle', { cx: x, cy: yb - h, r: 2.6, style: 'fill:var(--' + cls + ')' }, G); };
    function render(i) {
      const st = ST[i];
      clear(G);
      const v = st.v;
      if (v === 'data') {
        txt(G, 90, 18, 'ANALOG DATA: VOICE', 'side-t', 'middle');
        axes(G, 10, 110, 160, 40, 180, 'time');
        plot(G, 10, 110, 160, 55, speech, 0, 1.2, 'link w1');
        txt(G, 270, 18, 'DIGITAL DATA: PHOTO', 'side-t', 'middle');
        const bits = '10110010011011100101100111001010';
        for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
          const b = bits[r * 8 + c];
          svg('rect', { class: 'bx' + (b === '1' ? ' one' : ''), x: 200 + c * 18, y: 50 + r * 24, width: 16, height: 20, rx: 3, style: 'stroke:var(--w2)' }, G);
          txt(G, 208 + c * 18, 64 + r * 24, b, 'bt', 'middle');
        }
        txt(G, 270, 160, 'each pixel stored as bits', 'lb-s', 'middle');
        txt(G, 90, 205, 'any value, changes smoothly', 'lb-s', 'middle');
        txt(G, 270, 205, 'separate values: 0 or 1', 'lb-s', 'middle');
      } else if (v === 'signal') {
        txt(G, X0, 14, 'ANALOG SIGNAL', 'side-t');
        axes(G, X0, 62, W, 20, 104, 'time');
        plot(G, X0, 62, W, 38, t => Math.sin(TWO_PI * 2 * t) * (0.7 + 0.3 * Math.sin(TWO_PI * 0.5 * t)), 0, 2, 'link w1');
        txt(G, X0, 130, 'DIGITAL SIGNAL', 'side-t');
        axes(G, X0, 200, W, 140, 210, 'time');
        const bits = [1, 0, 1, 1, 0, 0, 1, 0];
        steps(G, X0, W / 8, bits, b => 200 - b * 46, 'link w2');
        bits.forEach((b, k) => txt(G, X0 + (k + 0.5) * W / 8, 148, String(b), 'bt', 'middle'));
        txt(G, X0 - 4, 157, '1', 'ax-t', 'end');
        txt(G, X0 - 4, 203, '0', 'ax-t', 'end');
      } else if (v === 'periodic') {
        txt(G, X0, 14, 'PERIODIC', 'side-t');
        svg('rect', { class: 'band', x: X0, y: 22, width: W / 3, height: 80, style: 'stroke:var(--w3);fill:none' }, G);
        txt(G, X0 + W / 6, 32, 'one cycle = T', 'lb', 'middle', 'fill:var(--w3)');
        axes(G, X0, 62, W, 20, 104, 'time');
        plot(G, X0, 62, W, 32, square(3, 3), 0, 1, 'link w1', 240);
        txt(G, X0, 130, 'NONPERIODIC', 'side-t');
        axes(G, X0, 180, W, 138, 222, 'time');
        plot(G, X0, 180, W, 40, speech, 0, 2, 'link w5', 240);
      } else if (v === 'mains' || v === 'freq') {
        const ask = v === 'mains';
        txt(G, X0 + W, 12, ask ? '50 Hz MAINS' : 'FREQUENCY f', 'side-t', 'end');
        axes(G, X0, 70, W, 30, 112, ask ? 'time (ms)' : 'time');
        plot(G, X0, 70, W, 38, sine(1, 50, 0), 0, 0.04, 'link w1');
        [0, 10, 20, 30, 40].forEach(ms => { const x = X0 + W * ms / 40; line(G, x, 70, x, 73, 'ax'); if (ask) txt(G, x, 124, String(ms), 'ax-t', 'middle'); });
        bracket(G, X0, X0 + W / 2, 24, ask ? 'T = ?' : 'T', 'w3');
        if (ask) {
          txt(G, X0 + W * 0.75, 190, '?', 'qmark', 'middle', 'font-size:44px');
          txt(G, X0 + W / 2, 214, '50 cycles every second', 'lb-s', 'middle');
        } else {
          txt(G, X0 + W, 138, 'FREQUENCY 2f', 'side-t', 'end');
          axes(G, X0, 190, W, 152, 228, 'time');
          plot(G, X0, 190, W, 34, sine(1, 100, 0), 0, 0.04, 'link w2');
          bracket(G, X0, X0 + W / 4, 146, 'T/2', 'w3');
          txt(G, X0 + W, 238, 'twice the frequency, half the period', 'lb-s', 'end');
        }
      } else if (v === 'amp') {
        txt(G, X0, 14, 'PEAK AMPLITUDE', 'side-t');
        axes(G, X0, 120, W, 30, 210, 'time');
        line(G, X0, 50, X0 + W, 50, 'grid-l');
        line(G, X0, 190, X0 + W, 190, 'grid-l');
        txt(G, X0 - 4, 53, '+A', 'ax-t', 'end');
        txt(G, X0 - 4, 193, '−A', 'ax-t', 'end');
        plot(G, X0, 120, W, 70, sine(1, 2, 0), 0, 1, 'link w1');
        const xp = X0 + W / 8;
        line(G, xp, 120, xp, 52, 'link w2');
        txt(G, xp + 6, 88, 'A (volts)', 'lb', 'start', 'fill:var(--w2)');
      } else if (v === 'phase') {
        txt(G, X0, 14, 'PHASE', 'side-t');
        axes(G, X0, 120, W, 30, 210, 'time');
        plot(G, X0, 120, W, 70, sine(1, 2, 0), 0, 1, 'link w1');
        plot(G, X0, 120, W, 70, sine(1, 2, 90), 0, 1, 'link w3');
        svg('circle', { cx: X0, cy: 120, r: 3.5, style: 'fill:var(--w1)' }, G);
        svg('circle', { cx: X0, cy: 50, r: 3.5, style: 'fill:var(--w3)' }, G);
        txt(G, X0 + 6, 46, '90°: at its peak at time 0', 'lb', 'start', 'fill:var(--w3)');
        txt(G, X0 + 6, 206, '0°: starts at zero, going up', 'lb', 'start', 'fill:var(--w1)');
        bracket(G, X0 + W / 2 + 20, X0 + W / 2 + 20 + W / 8, 232, 'quarter cycle = 90°', 'w3');
      } else if (v === 'lambda') {
        txt(G, X0, 14, 'ALONG THE MEDIUM', 'side-t');
        axes(G, X0, 120, W, 40, 200, 'distance');
        plot(G, X0, 120, W, 60, sine(1, 2.5, 0), 0, 1, 'link w1');
        bracket(G, X0 + W * 0.1, X0 + W * 0.5, 40, 'λ = c / f', 'w3');
        line(G, X0 + W * 0.1, 44, X0 + W * 0.1, 120, 'grid-l');
        line(G, X0 + W * 0.5, 44, X0 + W * 0.5, 120, 'grid-l');
        txt(G, X0 + W / 2, 222, '1 MHz in air: 3 × 10⁸ / 10⁶ = 300 m', 'lb', 'middle');
      } else if (v === 'domain') {
        txt(G, 92, 14, 'TIME DOMAIN', 'side-t', 'middle');
        axes(G, 12, 110, 160, 40, 180, 'time');
        plot(G, 12, 110, 160, 55, sine(1, 3, 0), 0, 1, 'link w1');
        txt(G, 270, 14, 'FREQUENCY DOMAIN', 'side-t', 'middle');
        freqAxis(180, 196, 150, 6, [0, 3, 6], 'frequency');
        spike(196 + 150 * 3 / 6, 180, 55, 'w1');
        txt(G, 196 + 75 + 6, 128, 'A at f', 'lb', 'start', 'fill:var(--w1)');
      } else if (v === 'bw5' || v === 'bw') {
        const ask = v === 'bw5';
        const fs = ask ? [100, 300, 500, 700, 900] : [1000, 2000, 3000, 4000, 5000];
        const maxF = ask ? 1000 : 6000;
        const x0 = 40, w = 300, yb = 180;
        txt(G, X0, 14, 'FREQUENCY DOMAIN', 'side-t');
        freqAxis(yb, x0, w, maxF, ask ? [0, 100, 300, 500, 700, 900] : [0, 1000, 3000, 5000], 'Hz');
        fs.forEach((f, k) => spike(x0 + w * f / maxF, yb, ask ? 70 - k * 10 : [40, 62, 70, 55, 35][k], 'w1'));
        const xa = x0 + w * fs[0] / maxF, xb = x0 + w * fs[4] / maxF;
        bracket(G, xa, xb, 40, ask ? 'B = ?' : 'B = 5000 − 1000 = 4000 Hz', 'w3');
        if (ask) txt(G, (xa + xb) / 2, 228, 'highest and lowest are the edges', 'lb-s', 'middle');
      } else if (v === 'comp') {
        txt(G, X0, 14, 'THREE SINE WAVES AND THEIR SUM', 'side-t');
        axes(G, X0, 100, W, 24, 176, 'time');
        plot(G, X0, 100, W, 55, sine(1, 2, 0), 0, 1, 'link w1');
        plot(G, X0, 100, W, 55, sine(1 / 3, 6, 0), 0, 1, 'link w2', 240);
        plot(G, X0, 100, W, 55, sine(1 / 5, 10, 0), 0, 1, 'link w3', 300);
        plot(G, X0, 100, W, 55, square(2, 5), 0, 1, 'link w4', 300);
        const yb = 230, x0 = 210, w = 130;
        line(G, x0, yb, x0 + w, yb, 'ax');
        [[1, 'w1', 36], [3, 'w2', 12], [5, 'w3', 7.2]].forEach(([k, c, h]) => { spike(x0 + w * k / 6, yb, h, c); txt(G, x0 + w * k / 6, yb - h - 5, k === 1 ? 'f' : k + 'f', 'ax-t', 'middle'); });
        txt(G, X0, 214, 'Frequency domain:', 'lb-s');
        txt(G, X0, 228, 'separate spikes (periodic)', 'lb-s');
      }
      $('#ana-count').innerHTML = st.count;
      $('#ana-key').innerHTML = keyHTML(st.key);
    }
    render(0);
    Path.scrolly($('#ana-scrolly'), i => render(i));
  })();

  /* =====================================================
     Scene B: digital signals
     ===================================================== */
  (function () {
    const S = $('#dig-svg');
    if (!S) return;
    const G = svg('g', {}, S);
    const X0 = 40, W = 300;
    const BYTE = '10110010';
    const ST = [
      { v: 'lv', L: 2, count: '2 levels: <b>1 bit</b> per level · 8 elements', key: [['w1', 'Blue: two-level signal'], ['', 'Each box above is one signal element']] },
      { v: 'lv', L: 4, count: '4 levels: <b>2 bits</b> per level · 4 elements', key: [['w2', 'Orange: four-level signal'], ['', 'Each box holds two bits']] },
      { v: 'lv', L: 8, ask: true, count: '8 levels: bits per level <b>?</b>', key: [['w3', 'Purple: eight levels, each one a different bit pattern']] },
      { v: 'lv', L: 8, count: 'log₂8 = <b>3</b> bits per level · 3 elements', key: [['w3', 'Purple: eight-level signal'], ['wbase', 'Grey dashed box: a padding bit', true]] },
      { v: 'rate', count: '1 Mbps: bit interval = <b>1 μs</b>', key: [['w1', 'Blue: the signal'], ['w3', 'Purple: one bit interval, 1 / bit rate']] },
      { v: 'len', count: '1 Gbps on fibre: bit length = <b>20 cm</b>', key: [['w1', 'Blue boxes: bits on the cable, a 1 shaded'], ['w3', 'Purple: the length of one bit']] },
      { v: 'harm', count: 'A digital signal = <b>many</b> sine waves', key: [['wbase', 'Grey dashed: the ideal digital signal', true], ['w1', 'Blue: first and third harmonics added'], ['w2', 'Orange: spikes, more and more harmonics']] },
      { v: 'base', count: 'Baseband: a <b>low-pass</b> channel from 0 Hz', key: [['signal', 'Blue box: the low-pass channel, 0 to B'], ['w2', 'Orange: harmonics of the digital signal']] },
      { v: 'base', ask: true, count: '1 Mbps baseband: least bandwidth <b>?</b>', key: [['signal', 'Blue box: the channel, how wide?'], ['w2', 'Orange: first harmonic of 0101...']] },
      { v: 'nhalf', count: 'N/2 = <b>500 kHz</b> · 3N/2 = 1.5 MHz · 5N/2 = 2.5 MHz', key: [['w1', 'Blue: first harmonic only, rough shape'], ['w2', 'Orange: up to the third, better'], ['w3', 'Purple: up to the fifth, better still']] },
      { v: 'broad', count: 'Broadband: modulation onto a <b>bandpass</b> channel', key: [['w2', 'Orange: voice band, about 300 to 3400 Hz'], ['w1', 'Blue: data band, much higher'], ['', 'Not to scale; a splitter separates the two']] }
    ];
    const bitRow = (bits, y, w0, padFrom) => {
      const bw = W / bits.length;
      for (let k = 0; k < bits.length; k++) {
        const pad = padFrom !== undefined && k >= padFrom;
        svg('rect', { class: 'bx' + (pad ? ' pad' : bits[k] === '1' ? ' one' : ''), x: w0 + k * bw + 1, y: y, width: bw - 2, height: 18, rx: 3 }, G);
        txt(G, w0 + (k + 0.5) * bw, y + 13, bits[k], 'bt', 'middle');
      }
    };
    function render(i) {
      const st = ST[i];
      clear(G);
      if (st.v === 'lv') {
        const m = levelModel(BYTE, st.L);
        const all = st.ask ? BYTE : m.groups.join('');
        bitRow(all, 8, X0, m.pad && !st.ask ? BYTE.length : undefined);
        const ew = W / m.elements;
        if (st.L > 2 && !st.ask) m.groups.forEach((g, k) => svg('rect', { class: 'bx grp', x: X0 + k * ew + 0.5, y: 6, width: ew - 1, height: 22, rx: 4 }, G));
        const top = 50, bot = 210;
        const yOf = lv => bot - (bot - top) * lv / (st.L - 1);
        for (let lv = 0; lv < st.L; lv++) {
          line(G, X0, yOf(lv), X0 + W, yOf(lv), 'grid-l');
          txt(G, X0 - 4, yOf(lv) + 3, st.L === 2 || st.ask ? String(lv) : lv.toString(2).padStart(m.r, '0'), 'ax-t', 'end');
        }
        line(G, X0, top - 6, X0, bot + 4, 'ax');
        const cls = { 2: 'w1', 4: 'w2', 8: 'w3' }[st.L];
        if (st.ask) {
          txt(G, X0 + W / 2, 140, '?', 'qmark', 'middle', 'font-size:52px');
          txt(G, X0 + W / 2, 232, '8 levels: how many bits in each?', 'lb-s', 'middle');
        } else {
          steps(G, X0, ew, m.vals, yOf, 'link ' + cls);
          txt(G, X0 + W, 232, m.elements + ' signal elements for 8 bits', 'lb-s', 'end');
        }
      } else if (st.v === 'rate') {
        bitRow(BYTE, 8, X0);
        const bits = BYTE.split('').map(Number);
        axes(G, X0, 170, W, 60, 176);
        txt(G, X0 + W, 200, 'time (μs)', 'ax-t', 'end');
        steps(G, X0, W / 8, bits, b => 170 - b * 90, 'link w1');
        for (let k = 0; k <= 8; k++) { const x = X0 + k * W / 8; line(G, x, 170, x, 174, 'ax'); txt(G, x, 186, String(k), 'ax-t', 'middle'); }
        bracket(G, X0 + 2 * W / 8, X0 + 3 * W / 8, 52, '1 μs', 'w3');
        txt(G, X0 + W / 2, 220, '10⁶ bits each second, each lasts 1 / 10⁶ s', 'lb-s', 'middle');
      } else if (st.v === 'len') {
        txt(G, X0, 30, 'FIBRE, LIGHT AT ABOUT 2 × 10⁸ m/s', 'side-t');
        line(G, X0, 110, X0 + W, 110, 'link wb');
        const bits = BYTE.split('');
        const bw = W / 8;
        bits.forEach((b, k) => {
          svg('rect', { class: 'bx' + (b === '1' ? ' one' : ''), x: X0 + k * bw + 1, y: 92, width: bw - 2, height: 36, rx: 4, style: 'stroke:var(--w1)' }, G);
          txt(G, X0 + (k + 0.5) * bw, 114, b, 'bt', 'middle');
        });
        for (let k = 0; k <= 8; k++) { const x = X0 + k * bw; line(G, x, 134, x, 139, 'ax'); if (k % 2 === 0) txt(G, x, 150, fmt(k * 0.2, 1) + ' m', 'ax-t', 'middle'); }
        bracket(G, X0, X0 + bw, 76, '0.2 m', 'w3');
        txt(G, X0 + W / 2, 190, 'bit length = speed × bit duration', 'lb', 'middle');
        txt(G, X0 + W / 2, 206, '2 × 10⁸ × 10⁻⁹ = 0.2 m', 'lb-s', 'middle');
      } else if (st.v === 'harm') {
        axes(G, X0, 90, W, 20, 160, 'time');
        steps(G, X0, W / 4, [1, -1, 1, -1], v => 90 - v * 46, 'tgt');
        plot(G, X0, 90, W, 46 * Math.PI / 4, square(2, 3), 0, 1, 'link w1', 240);
        const yb = 226, x0 = X0, w = W;
        line(G, x0, yb, x0 + w, yb, 'ax');
        for (let k = 1; k <= 11; k += 2) {
          const x = x0 + w * k / 12, h = 40 / k;
          line(G, x, yb, x, yb - h, 'link w2');
          txt(G, x, yb - h - 4, k === 1 ? 'f' : k + 'f', 'ax-t', 'middle');
        }
        txt(G, x0 + w, yb + 12, 'and on without end: infinite bandwidth', 'ax-t', 'end');
      } else if (st.v === 'base') {
        const yb = 190, x0 = X0, w = W, maxF = 3;
        line(G, x0, yb, x0 + w, yb, 'ax');
        line(G, x0, yb, x0, 60, 'ax');
        [0, 0.5, 1, 1.5, 2, 2.5, 3].forEach(t => { const x = x0 + w * t / maxF; line(G, x, yb, x, yb + 3, 'ax'); txt(G, x, yb + 13, fmt(t), 'ax-t', 'middle'); });
        txt(G, x0 + w, yb + 26, 'MHz', 'ax-t', 'end');
        const bwMHz = st.ask ? 0.5 : 1.5;
        svg('rect', { class: 'band', x: x0, y: 70, width: w * bwMHz / maxF, height: yb - 70 }, G);
        txt(G, st.ask ? x0 + w * bwMHz / maxF + 6 : x0 + 6, 84, st.ask ? 'channel: 0 to ?' : 'low-pass channel: 0 to B', 'lb', 'start', 'fill:var(--signal)');
        [0.5, 1.5, 2.5].forEach((f, k) => {
          if (st.ask && k > 0) return;
          const x = x0 + w * f / maxF, h = 70 / (2 * k + 1);
          line(G, x, yb, x, yb - h, 'link w2');
        });
        txt(G, x0 + w * 0.5 / maxF, yb - 76, 'N/2', 'ax-t', 'middle');
        if (st.ask) txt(G, x0 + w * 0.7, 140, '?', 'qmark', 'middle', 'font-size:48px');
        txt(G, x0, 30, st.ask ? 'BIT RATE N = 1 Mbps, PATTERN 0101...' : 'BASEBAND: THE DIGITAL SIGNAL AS IT IS', 'side-t');
      } else if (st.v === 'nhalf') {
        const yb = 200, x0 = X0, w = W, maxF = 3;
        line(G, x0, yb, x0 + w, yb, 'ax');
        [0, 0.5, 1.5, 2.5].forEach(t => { const x = x0 + w * t / maxF; line(G, x, yb, x, yb + 3, 'ax'); txt(G, x, yb + 13, fmt(t), 'ax-t', 'middle'); });
        txt(G, x0 + w, yb + 26, 'MHz', 'ax-t', 'end');
        [[0.5, 'w1', 'N/2 = 500 kHz', 60], [1.5, 'w2', '3N/2 = 1.5 MHz', 100], [2.5, 'w3', '5N/2 = 2.5 MHz', 140]].forEach(([f, c, lab, y]) => {
          bracket(G, x0, x0 + w * f / maxF, y, lab, c);
        });
        txt(G, x0, 30, 'LEAST BANDWIDTH FOR N = 1 Mbps', 'side-t');
      } else if (st.v === 'broad') {
        const yb = 180, x0 = X0, w = W;
        line(G, x0, yb, x0 + w, yb, 'ax');
        line(G, x0, yb, x0, 60, 'ax');
        txt(G, x0 + w, yb + 22, 'frequency (not to scale)', 'ax-t', 'end');
        svg('rect', { class: 'band', x: x0 + 6, y: 110, width: 40, height: yb - 110, style: 'stroke:var(--w2);fill:none' }, G);
        txt(G, x0 + 26, 104, 'voice', 'lb', 'middle', 'fill:var(--w2)');
        txt(G, x0 + 6, yb + 12, '0.3', 'ax-t', 'middle');
        txt(G, x0 + 46, yb + 12, '3.4 kHz', 'ax-t', 'middle');
        svg('rect', { class: 'band', x: x0 + 120, y: 80, width: 160, height: yb - 80 }, G);
        txt(G, x0 + 200, 74, 'data: bandpass channel f₁ to f₂', 'lb', 'middle', 'fill:var(--w1)');
        plot(G, x0 + 130, 140, 140, 24, t => Math.sin(TWO_PI * 9 * t) * (t < 0.5 ? 1 : 0.45), 0, 1, 'link w1', 200);
        txt(G, x0 + 120, yb + 12, 'f₁', 'ax-t', 'middle');
        txt(G, x0 + 280, yb + 12, 'f₂', 'ax-t', 'middle');
        txt(G, x0, 30, 'BROADBAND: MODULATED, NOT FROM 0 Hz', 'side-t');
        txt(G, x0 + w / 2, 228, 'one copper pair, two bands, a splitter at each end', 'lb-s', 'middle');
      }
      $('#dig-count').innerHTML = st.count;
      $('#dig-key').innerHTML = keyHTML(st.key);
    }
    render(0);
    Path.scrolly($('#dig-scrolly'), i => render(i));
  })();

  /* =====================================================
     Lab: sine wave
     ===================================================== */
  const SineLab = (function () {
    const S = $('#sn-svg');
    if (!S) return null;
    const ra = $('#sn-a'), rf = $('#sn-f'), rp = $('#sn-p');
    let mix = '1', tgt = -1;
    const TARGETS = [
      { A: 2, f: 2, p: 0, text: 'period 0.5 ms, peak 2 V, phase 0°' },
      { A: 4, f: 0.5, p: 90, text: 'period 2 ms, peak 4 V, starting at its peak (phase 90°)' },
      { A: 5, f: 4, p: 180, text: 'period 0.25 ms, peak 5 V, phase 180°' }
    ];
    const X0 = 34, W = 316, YM = 74, PPV = 8, YB = 218;
    function draw() {
      const A = +ra.value, f = +rf.value, p = +rp.value;
      clear(S);
      const m = sineModel(A, f, p), c = compositeModel(f, +mix);
      /* time domain: 0 to 2 ms, f in kHz so t in ms */
      txt(S, X0, 10, 'TIME DOMAIN (0 TO 2 ms)', 'side-t');
      axes(S, X0, YM, W, 14, 136, 'ms');
      [-5, 5].forEach(vv => { line(S, X0, YM - vv * PPV, X0 + W, YM - vv * PPV, 'grid-l'); txt(S, X0 - 4, YM - vv * PPV + 3, (vv > 0 ? '+' : '−') + '5 V', 'ax-t', 'end'); });
      [0, 0.5, 1, 1.5, 2].forEach(t => { const x = X0 + W * t / 2; line(S, x, YM, x, YM + 3, 'ax'); txt(S, x, 146, fmt(t), 'ax-t', 'middle'); });
      const fn = t => { let s = 0; c.freqs.forEach((fk, k) => { s += (A / (2 * k + 1)) * Math.sin(TWO_PI * fk * t + (k === 0 ? p * Math.PI / 180 : 0)); }); return s; };
      if (tgt >= 0) { const T = TARGETS[tgt]; plot(S, X0, YM, W, PPV, sine(T.A, T.f, T.p), 0, 2, 'tgt', 240); }
      plot(S, X0, YM, W, PPV, fn, 0, 2, 'link ' + (mix === '1' ? 'w1' : 'w4'), 320);
      /* frequency domain: 0 to 20 kHz */
      txt(S, X0, 162, 'FREQUENCY DOMAIN (kHz)', 'side-t');
      line(S, X0, YB, X0 + W, YB, 'ax');
      [0, 5, 10, 15, 20].forEach(t => { const x = X0 + W * t / 20; line(S, x, YB, x, YB + 3, 'ax'); txt(S, x, YB + 13, String(t), 'ax-t', 'middle'); });
      const cols = ['w1', 'w2', 'w3'];
      c.freqs.forEach((fk, k) => {
        const x = X0 + W * fk / 20, h = (A / (2 * k + 1)) * PPV;
        line(S, x, YB, x, YB - h, 'link ' + cols[k]);
        svg('circle', { cx: x, cy: YB - h, r: 2.6, style: 'fill:var(--' + cols[k] + ')' }, S);
      });
      if (c.freqs.length > 1) {
        const xa = X0 + W * c.freqs[0] / 20, xb = X0 + W * c.freqs[c.freqs.length - 1] / 20;
        line(S, xa, YB - 46, xb, YB - 46, 'link w5');
        line(S, xa, YB - 50, xa, YB - 42, 'link w5');
        line(S, xb, YB - 50, xb, YB - 42, 'link w5');
      }
      $('#sn-av').textContent = fmt(A);
      $('#sn-fv').textContent = fmt(f);
      $('#sn-pv').textContent = p;
      $('#sn-T').textContent = fmt(m.periodMs) + ' ms';
      $('#sn-rad').textContent = fmt(m.rad) + ' rad';
      $('#sn-l').textContent = fmt(m.lambdaM / 1000, 1) + ' km';
      $('#sn-bw').textContent = c.freqs.length > 1 ? fmt(c.bw) + ' kHz' : 'one frequency';
      const key = mix === '1' ? [['w1', 'Blue: your sine wave and its one spike']]
        : [['w4', 'Pink: the composite signal'], ['w1', 'Blue: f'], ['w2', 'Orange: 3f'], ['w3', 'Purple: 5f'], ['w5', 'Brown: bandwidth']].slice(0, mix === '3' ? 3 : 5).concat(mix === '3' ? [['w5', 'Brown: bandwidth']] : []);
      if (tgt >= 0) key.push(['wbase', 'Grey dashed: the target wave', true]);
      $('#sn-key').innerHTML = keyHTML(key);
      const msg = $('#sn-msg');
      if (tgt >= 0) {
        const T = TARGETS[tgt];
        const hit = mix === '1' && A === T.A && f === T.f && p === T.p;
        msg.className = 'msg ' + (hit ? 'ok' : 'plainmsg');
        msg.innerHTML = hit
          ? 'Matched. Period ' + fmt(1 / T.f) + ' ms means f = 1/T = ' + fmt(T.f) + ' kHz.'
          : 'Target: ' + T.text + '. Use one sine wave. Your wave: ' + fmt(A) + ' V, ' + fmt(f) + ' kHz, ' + p + '°.';
      }
      return { A: A, f: f, p: p, mix: mix };
    }
    seg($('#sn-mix'), v => { mix = v; draw(); });
    [ra, rf, rp].forEach(r => r.addEventListener('input', draw));
    $('#sn-tgt').addEventListener('click', () => { tgt = (tgt + 1) % TARGETS.length; draw(); });
    draw();
    return { draw: draw, targets: TARGETS, get target() { return tgt; } };
  })();

  /* =====================================================
     Lab: digital signal builder
     ===================================================== */
  (function () {
    const S = $('#dg-svg');
    if (!S) return;
    const inp = $('#dg-bits'), rn = $('#dg-n');
    let L = 2;
    const X0 = 40, W = 312;
    const setRead = (o) => Object.keys(o).forEach(k => { $('#' + k).textContent = o[k]; });
    function draw() {
      const bits = inp.value.replace(/\s+/g, '');
      const N = +rn.value;
      $('#dg-nv').textContent = N;
      clear(S);
      const msg = $('#dg-msg');
      if (!/^[01]+$/.test(bits) || bits.length > 24) {
        msg.className = 'msg bad';
        msg.textContent = bits.length > 24 ? 'At most 24 bits, please.' : 'Type only the digits 0 and 1 (at least one bit).';
        setRead({ 'dg-r': 'none', 'dg-e': 'none', 'dg-pad': 'none', 'dg-bd': 'none', 'dg-s': 'none', 'dg-b': 'none' });
        txt(S, 180, 90, 'Not a bit string', 'lb', 'middle', 'fill:var(--bad)');
        $('#dg-key').innerHTML = keyHTML([['bad', 'Red: the input is not a string of bits']]);
        return null;
      }
      const m = levelModel(bits, L), q = rateModel(N, L);
      const all = m.groups.join('');
      const bw = W / all.length;
      for (let k = 0; k < all.length; k++) {
        const pad = k >= bits.length;
        svg('rect', { class: 'bx' + (pad ? ' pad' : all[k] === '1' ? ' one' : ''), x: X0 + k * bw + 0.5, y: 6, width: bw - 1, height: 16, rx: 2 }, S);
        txt(S, X0 + (k + 0.5) * bw, 18, all[k], 'bt', 'middle', all.length > 16 ? 'font-size:8px' : '');
      }
      const ew = bw * m.r;
      m.groups.forEach((g, k) => svg('rect', { class: 'bx grp', x: X0 + k * ew, y: 4, width: ew, height: 20, rx: 3 }, S));
      const top = 40, bot = 150;
      const yOf = lv => bot - (bot - top) * lv / (L - 1);
      for (let lv = 0; lv < L; lv++) {
        line(S, X0, yOf(lv), X0 + W, yOf(lv), 'grid-l');
        txt(S, X0 - 4, yOf(lv) + 3, lv.toString(2).padStart(m.r, '0'), 'ax-t', 'end');
      }
      line(S, X0, top - 4, X0, bot + 4, 'ax');
      steps(S, X0, ew, m.vals, yOf, 'link w1');
      txt(S, X0 + W, 166, m.elements + ' elements, ' + m.r + ' bit' + (m.r > 1 ? 's' : '') + ' each', 'ax-t', 'end');
      $('#dg-key').innerHTML = keyHTML([['w1', 'Blue: the signal, one level per element'], ['w2', 'Orange box: the bits in one element'], ['wbase', 'Grey dashed: padding bits', true]]);
      setRead({ 'dg-r': String(m.r), 'dg-e': String(m.elements), 'dg-pad': String(m.pad), 'dg-bd': fmt(q.bitUs) + ' μs', 'dg-s': fmt(q.baudM) + ' M', 'dg-b': fmt(q.bminMHz) + ' MHz' });
      msg.className = 'msg ok';
      msg.innerHTML = bits.length + ' bits with ' + L + ' levels: log₂' + L + ' = ' + m.r + ' bit' + (m.r > 1 ? 's' : '') + ' per element, so <b>' + m.elements + '</b> elements' +
        (m.pad ? '. ' + bits.length + ' does not split evenly into groups of ' + m.r + ', so ' + m.pad + ' padding 0' + (m.pad > 1 ? 's are' : ' is') + ' added.' : '.') +
        ' At ' + N + ' Mbps that is ' + fmt(q.baudM) + ' million elements a second.';
      return { m: m, q: q };
    }
    seg($('#dg-l'), v => { L = +v; draw(); });
    inp.addEventListener('input', draw);
    rn.addEventListener('input', draw);
    draw();
  })();

  window.L4 = { sineModel: sineModel, compositeModel: compositeModel, levelModel: levelModel, rateModel: rateModel, bitsPerLevel: bitsPerLevel, fmt: fmt, sineLab: SineLab };
})();
