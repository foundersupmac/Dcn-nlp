/* DCN Lecture 5: impairment scene, noisy channel lab, capacity scene and lab, performance scene, latency lab */
(function () {
  const { svg, $, $$, seg } = window.Cls;

  /* ---------- small helpers ---------- */
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = (n, seed) => { const r = rng(seed), out = []; for (let i = 0; i < n; i++) { const u = Math.max(1e-9, r()), v = r(); out.push(Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)); } return out; };
  const clear = g => { while (g.firstChild) g.removeChild(g.firstChild); };
  const txt = (g, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), g); t.textContent = s; return t; };
  const keyHTML = key => (key || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');
  const fmtN = (x, d) => Number(x.toFixed(d === undefined ? 0 : d)).toLocaleString('en-US');
  const fmtBps = x => x >= 1e6 ? fmtN(x / 1e6, 2) + ' Mbps' : x >= 1e3 ? fmtN(x / 1e3, 2) + ' kbps' : fmtN(x, 0) + ' bps';
  const fmtT = s => s >= 1 ? fmtN(s, 2) + ' s' : s >= 1e-3 ? fmtN(s * 1e3, 2) + ' ms' : fmtN(s * 1e6, 2) + ' µs';
  const fmtHz = x => x >= 1e6 ? fmtN(x / 1e6, 0) + ' MHz' : x >= 1e3 ? fmtN(x / 1e3, 0) + ' kHz' : fmtN(x, 0) + ' Hz';
  window.L5 = { fmtBps, fmtT };

  /* ======================================================
     1. Impairment scene
     ====================================================== */
  const IMP = $('#imp');
  const BITS = [1, 0, 1, 1, 0, 0, 1, 0];
  const SPB = 40, NS = BITS.length * SPB; /* 320 samples, 1 px each */
  const clean = []; BITS.forEach(b => { for (let i = 0; i < SPB; i++) clean.push(b ? 1 : -1); });
  const NOISE = gauss(NS, 40);
  /* distortion: shift the phase of each harmonic by a different amount and soften high ones */
  const distCache = {};
  function distorted(amount) {
    if (!amount) return clean.slice();
    if (distCache[amount]) return distCache[amount];
    const re = [], im = [];
    for (let k = 0; k < NS / 2; k++) {
      let a = 0, b = 0;
      for (let n = 0; n < NS; n++) { const w = 2 * Math.PI * k * n / NS; a += clean[n] * Math.cos(w); b -= clean[n] * Math.sin(w); }
      re.push(a); im.push(b);
    }
    const out = new Array(NS).fill(0);
    for (let k = 0; k < NS / 2; k++) {
      const g = Math.exp(-amount * k / 18), ph = -amount * 0.045 * k * k;
      const c = Math.cos(ph), s = Math.sin(ph);
      const R = (re[k] * c - im[k] * s) * g, I = (re[k] * s + im[k] * c) * g;
      const f = k === 0 ? 1 : 2;
      for (let n = 0; n < NS; n++) { const w = 2 * Math.PI * k * n / NS; out[n] += f * (R * Math.cos(w) - I * Math.sin(w)) / NS; }
    }
    distCache[amount] = out;
    return out;
  }
  function received(p) {
    const d = distorted(p.dist || 0);
    return d.map((v, i) => p.att * v + (p.noise || 0) * NOISE[i]);
  }
  const wavePath = (vals, x0, yc, amp) => vals.map((v, i) => (i ? 'L' : 'M') + (x0 + i) + ' ' + (yc - Math.max(-1.6, Math.min(1.6, v)) * amp).toFixed(1)).join(' ');
  /* decoded bits, read at the middle of each bit time */
  const decode = vals => BITS.map((_, i) => vals[i * SPB + SPB / 2] > 0 ? 1 : 0);

  const impG = svg('g', {}, IMP);
  const IMPS = [
    { p: { att: 1 }, count: 'Received = sent: <b>perfect</b> (never in real life)', key: [['w1', 'Blue: signal as sent'], ['w2', 'Orange: signal as received']] },
    { p: { att: 0.45 }, amp: true, count: 'Attenuation: power falls to <b>about one fifth</b>', key: [['w1', 'Blue: signal as sent'], ['w2', 'Orange: weaker signal received']] },
    { p: { att: 0.7 }, mw: true, count: '10 mW to 5 mW: <b>? dB</b>', key: [['w1', 'Blue: 10 mW sent'], ['w2', 'Orange: 5 mW received']] },
    { p: { att: 0.7 }, mw: true, db: true, count: '10 log₁₀(5/10) = <b>−3 dB</b>', key: [['w1', 'Blue: 10 mW sent'], ['w2', 'Orange: 5 mW received'], ['', 'Along a path: −3 + 7 − 3 = +1 dB']] },
    { p: { att: 0.45, dist: 1 }, count: 'Distortion: the <b>shape</b> changes', key: [['w1', 'Blue: signal as sent'], ['w2', 'Orange: weaker and reshaped']] },
    { p: { att: 0.45, dist: 1, noise: 0.25 }, dec: true, count: 'Noise added: bits read wrong: <b class="bad-t">?</b>', key: [['w2', 'Orange: weak, reshaped, noisy'], ['ok', 'Green: bit read right'], ['bad', 'Red: bit read wrong']] },
    { p: { att: 0.45, dist: 1, noise: 0.25 }, dec: true, snr: true, count: 'SNR = signal power / noise power', key: [['w2', 'Orange: received signal'], ['ok', 'Green: bit read right'], ['bad', 'Red: bit read wrong']] },
    { p: { att: 0.45, dist: 1, noise: 0.25 }, dec: true, snr2: true, count: '10 mW over 1 µW: SNR = 10,000 = <b>? dB</b>', key: [['w2', 'Orange: received signal'], ['ok', 'Green: bit read right'], ['bad', 'Red: bit read wrong']] },
    { p: { att: 0.9, dist: 0.25, noise: 0.05 }, dec: true, fixed: true, count: 'After the fixes: <b class="ok-t">8 of 8</b> bits right', key: [['w1', 'Blue: signal as sent'], ['w2', 'Orange: received after the fixes'], ['ok', 'Green: every bit read right']] }
  ];
  function renderImp(i) {
    const st = IMPS[i];
    clear(impG);
    const X0 = 20;
    txt(impG, X0, 18, 'SENT BY THE FAR COUNTER', 'floor-t');
    svg('line', { class: 'axis', x1: X0, y1: 58, x2: X0 + NS, y2: 58 }, impG);
    svg('path', { class: 'sig', d: wavePath(clean, X0, 58, 24), style: 'stroke:var(--w1)' }, impG);
    BITS.forEach((b, j) => txt(impG, X0 + j * SPB + SPB / 2, 98, String(b), 'n-label', { 'text-anchor': 'middle' }));
    /* cable */
    svg('line', { class: 'link wb', x1: X0, y1: 116, x2: X0 + NS, y2: 116 }, impG);
    if (!st.db) txt(impG, 180, 112, '90 m cable', 'n-small', { 'text-anchor': 'middle' });
    if (st.amp) {
      const a = svg('g', {}, impG);
      svg('rect', { class: 'n-body', x: 230, y: 104, width: 64, height: 24, rx: 6 }, a);
      txt(a, 262, 120, 'repeater', 'n-small', { 'text-anchor': 'middle' });
    }
    if (st.db) {
      [['−3 dB', 70], ['+7 dB', 180], ['−3 dB', 290]].forEach(([t, x], j) => {
        const g = svg('g', {}, impG);
        svg('rect', { class: 'n-body', x: x - 26, y: 104, width: 52, height: 24, rx: 6 }, g);
        txt(g, x, 120, t, 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--' + (j === 1 ? 'ok' : 'bad') + ')' });
      });
    }
    if (st.mw) { txt(impG, X0 + NS, 18, '10 mW', 'n-label', { 'text-anchor': 'end' }); }
    const r = received(st.p);
    txt(impG, X0, 140, 'RECEIVED AT THE SERVER', 'floor-t');
    svg('line', { class: 'axis', x1: X0, y1: 184, x2: X0 + NS, y2: 184 }, impG);
    svg('line', { class: 'thr', x1: X0, y1: 184, x2: X0 + NS, y2: 184 }, impG);
    svg('path', { class: 'sig', d: wavePath(r, X0, 184, 24), style: 'stroke:var(--w2)' }, impG);
    if (st.mw) txt(impG, X0 + NS, 140, '5 mW', 'n-label', { 'text-anchor': 'end' });
    if (st.dec) {
      const d = decode(r);
      let bad = 0;
      d.forEach((b, j) => {
        const ok = b === BITS[j]; if (!ok) bad++;
        const g = svg('g', {}, impG);
        svg('rect', { x: X0 + j * SPB + 8, y: 218, width: SPB - 16, height: 22, rx: 6, style: 'fill:var(--' + (ok ? 'ok' : 'bad') + '-soft);stroke:var(--' + (ok ? 'ok' : 'bad') + ')' }, g);
        txt(g, X0 + j * SPB + SPB / 2, 234, String(b), 'n-label', { 'text-anchor': 'middle', style: 'fill:var(--' + (ok ? 'ok' : 'bad') + ')' });
      });
      IMP.dataset.bad = bad;
    } else {
      IMP.dataset.bad = '';
      if (st.p.att < 1 && !st.mw) txt(impG, 180, 234, 'weaker: ' + Math.round(st.p.att * st.p.att * 100) + '% of the power', 'n-small', { 'text-anchor': 'middle' });
    }
    if (st.snr || st.snr2) txt(impG, X0 + NS, 140, st.snr2 ? 'SNR = 10⁴ = ? dB' : 'SNR = Ps / Pn', 'n-label', { 'text-anchor': 'end' });
    let c = st.count;
    if (st.dec && !st.fixed && !st.snr2) c = 'Noise added: bits read wrong: <b class="bad-t">' + IMP.dataset.bad + '</b> of 8';
    if (st.snr) c = 'SNR = Ps / Pn · wrong bits: <b class="bad-t">' + IMP.dataset.bad + '</b>';
    $('#imp-count').innerHTML = c;
    $('#imp-key').innerHTML = keyHTML(st.key);
  }
  renderImp(0);
  Path.scrolly($('#imp-scrolly'), i => renderImp(i));

  /* ======================================================
     2. Noisy channel lab
     ====================================================== */
  const NB = 64, NSPB = 20;
  const nbits = (() => { const r = rng(42), b = []; for (let i = 0; i < NB; i++) b.push(r() < 0.5 ? 1 : 0); return b; })();
  const nnoise = gauss(NB * NSPB, 99);
  const WV = $('#nz-wave'), EY = $('#nz-eye');
  const wvG = svg('g', {}, WV), eyG = svg('g', {}, EY);
  function noisyModel(loss, noisePct) {
    const A = Math.pow(10, -loss / 20), sigma = noisePct / 100;
    const sig = [];
    nbits.forEach(b => { for (let i = 0; i < NSPB; i++) sig.push(b ? A : -A); });
    const rx = sig.map((v, i) => v + sigma * nnoise[i]);
    const dec = nbits.map((_, i) => rx[i * NSPB + NSPB / 2] > 0 ? 1 : 0);
    const errs = dec.reduce((s, b, i) => s + (b !== nbits[i] ? 1 : 0), 0);
    const snrDb = sigma > 0 ? 20 * Math.log10(A / sigma) : Infinity;
    return { A, sigma, rx, dec, errs, snrDb, ps: A * A };
  }
  window.L5.noisyModel = noisyModel;
  function renderNoise() {
    const loss = +$('#nz-loss').value, np = +$('#nz-noise').value;
    $('#nz-lossv').textContent = loss; $('#nz-noisev').textContent = np;
    const m = noisyModel(loss, np);
    clear(wvG); clear(eyG);
    /* first 16 bits */
    const sc = 30, yc = 56, x0 = 0;
    svg('line', { class: 'thr', x1: 0, y1: yc, x2: 320, y2: yc }, wvG);
    const pts = m.rx.slice(0, 16 * NSPB).map((v, i) => (i ? 'L' : 'M') + (x0 + i).toFixed(0) + ' ' + (yc - Math.max(-1.7, Math.min(1.7, v)) * sc).toFixed(1));
    svg('path', { class: 'sig', d: pts.join(' '), style: 'stroke:var(--w1);stroke-width:1.6' }, wvG);
    for (let j = 0; j < 16; j++) {
      const ok = m.dec[j] === nbits[j];
      svg('rect', { x: j * NSPB + 2, y: 104, width: NSPB - 4, height: 20, rx: 4, style: 'fill:var(--' + (ok ? 'ok' : 'bad') + '-soft);stroke:var(--' + (ok ? 'ok' : 'bad') + ')' }, wvG);
      txt(wvG, j * NSPB + NSPB / 2, 118, String(m.dec[j]), 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--' + (ok ? 'ok' : 'bad') + ')' });
    }
    /* eye diagram: overlay every 2-bit window */
    const ey = 60, esc = 30;
    svg('line', { class: 'thr', x1: 0, y1: ey, x2: 160, y2: ey }, eyG);
    let d = '';
    for (let w = 0; w + 2 * NSPB <= m.rx.length; w += NSPB) {
      for (let i = 0; i < 2 * NSPB; i++) {
        const v = Math.max(-1.7, Math.min(1.7, m.rx[w + i]));
        d += (i ? 'L' : 'M') + (i * 4).toFixed(0) + ' ' + (ey - v * esc).toFixed(1) + ' ';
      }
    }
    svg('path', { class: 'sig', d, style: 'stroke:var(--w1);stroke-width:.8;opacity:.45' }, eyG);
    txt(eyG, 80, 124, 'eye diagram', 'n-small', { 'text-anchor': 'middle' });
    $('#nz-ps').textContent = fmtN(m.ps, 3) + ' × sent';
    $('#nz-snr').textContent = isFinite(m.snrDb) ? fmtN(m.snrDb, 1) + ' dB' : 'no noise';
    const ee = $('#nz-err'); ee.textContent = m.errs + ' of 64'; ee.style.color = m.errs ? 'var(--bad)' : 'var(--ok)';
    let ins;
    if (!isFinite(m.snrDb)) ins = 'No noise at all: even a weak signal is read perfectly. Loss on its own causes <b>no</b> errors here, but it makes any noise relatively bigger.';
    else if (m.errs === 0 && m.snrDb >= 14) ins = 'SNR is <b>' + fmtN(m.snrDb, 1) + ' dB</b>: the eye is wide open and every bit is read right.';
    else if (m.errs === 0) ins = 'SNR is <b>' + fmtN(m.snrDb, 1) + ' dB</b>: the eye is closing, but this time no bit crossed the line. Push a little more.';
    else ins = 'SNR is only <b>' + fmtN(m.snrDb, 1) + ' dB</b>: the eye is closing and <b>' + m.errs + '</b> bits were read wrong. A repeater before the noise, or a cleaner cable, would help.';
    $('#nz-insight').innerHTML = ins;
  }
  ['#nz-loss', '#nz-noise'].forEach(s => $(s).addEventListener('input', renderNoise));
  renderNoise();

  /* ======================================================
     3. Capacity scene (Nyquist and Shannon)
     ====================================================== */
  const CV = $('#capv');
  const cvG = svg('g', {}, CV);
  const SYM = [3, 1, 0, 2, 1, 3, 2, 0, 1, 2];
  const CS = [
    { L: 2, bars: [['Nyquist', null, 'w1'], ['Shannon', null, 'w2']], count: 'Two limits: <b>Nyquist</b> and <b>Shannon</b>', key: [['w3', 'Purple: the signal, 2 levels'], ['w1', 'Blue: Nyquist (noiseless)'], ['w2', 'Orange: Shannon (noisy)']] },
    { L: 2, bars: [['Nyquist L=2', 6000, 'w1']], count: 'B = 3000 Hz, L = 2: <b>6000 bps</b>', key: [['w3', 'Purple: signal with 2 levels'], ['w1', 'Blue: Nyquist bit rate']] },
    { L: 4, bars: [['Nyquist L=2', 6000, 'w1'], ['Nyquist L=4', null, 'w1']], count: 'B = 3000 Hz, L = 4: <b>?</b>', key: [['w3', 'Purple: signal with 4 levels'], ['w1', 'Blue: Nyquist bit rate']] },
    { L: 16, noise: true, bars: [['Nyquist L=4', 12000, 'w1'], ['Nyquist L=16', 24000, 'w1']], count: '16 levels: <b class="bad-t">noise blurs them</b>', key: [['w3', 'Purple: signal with 16 levels'], ['bad', 'Red band: noise wider than the gap'], ['w1', 'Blue: Nyquist promises']] },
    { L: 4, noise: true, bars: [['Nyquist L=4', 12000, 'w1'], ['Shannon', 34881, 'w2']], count: 'Shannon: 3000 × log₂ 3163 ≈ <b>34,881 bps</b>', key: [['w3', 'Purple: signal with 4 levels'], ['signal', 'Blue band: noise smaller than the gap'], ['w2', 'Orange: Shannon capacity']] },
    { L: 4, noise: true, big: true, bars: [['Shannon, SNR ≈ 0', null, 'w2']], count: 'SNR almost 0: C = <b>?</b>', key: [['bad', 'Red band: noise as strong as the signal'], ['w2', 'Orange: Shannon capacity']] },
    { L: 4, noise: true, bars: [['B, SNR 1023', 30000, 'w2'], ['2B, SNR 1023', 60000, 'w2'], ['B, SNR 2047', 33000, 'w2']], count: 'Double B: <b>× 2</b> · double SNR: <b>+1 bit/Hz</b>', key: [['w2', 'Orange: Shannon capacity, B = 3000 Hz']] },
    { L: 4, noise: true, bars: [['Shannon limit', 6e6, 'w2'], ['Chosen, L = 4', 4e6, 'w1']], count: 'B = 1 MHz, SNR 63: C = <b>6 Mbps</b>, use <b>4 Mbps</b>, L = <b>4</b>', key: [['w2', 'Orange: Shannon ceiling'], ['w1', 'Blue: Nyquist rate we choose']] }
  ];
  function renderCap(i) {
    const st = CS[i];
    clear(cvG);
    /* signal panel */
    const x0 = 14, x1 = 190, yT = 34, yB = 186;
    txt(cvG, x0, 20, 'SIGNAL · ' + st.L + ' LEVELS', 'floor-t');
    const lv = k => yB - (yB - yT) * k / (st.L - 1);
    const gap = (yB - yT) / (st.L - 1);
    const band = st.big ? 60 : 9;
    for (let k = 0; k < st.L; k++) {
      if (st.noise) svg('rect', { x: x0, y: lv(k) - band, width: x1 - x0, height: 2 * band, style: 'fill:var(--' + (2 * band > gap ? 'bad' : 'signal') + '-soft)' }, cvG);
      svg('line', { class: 'thr', x1: x0, y1: lv(k), x2: x1, y2: lv(k) }, cvG);
    }
    const w = (x1 - x0) / SYM.length;
    let d = '';
    SYM.forEach((s, j) => { const y = lv(Math.round(s * (st.L - 1) / 3)); d += (j ? 'L' : 'M') + (x0 + j * w).toFixed(1) + ' ' + y.toFixed(1) + ' L' + (x0 + (j + 1) * w).toFixed(1) + ' ' + y.toFixed(1) + ' '; });
    svg('path', { class: 'sig', d, style: 'stroke:var(--w3)' }, cvG);
    txt(cvG, (x0 + x1) / 2, 206, 'log₂ ' + st.L + ' = ' + Math.log2(st.L) + ' bits per level', 'n-small', { 'text-anchor': 'middle' });
    /* bars */
    const bx = 206, bw = 140;
    txt(cvG, bx, 20, 'BITS PER SECOND', 'floor-t');
    const mx = Math.max(1, ...st.bars.map(b => b[1] || 0));
    st.bars.forEach((b, j) => {
      const y = 34 + j * 52;
      txt(cvG, bx, y + 10, b[0], 'n-small');
      svg('rect', { x: bx, y: y + 16, width: bw, height: 18, rx: 6, style: 'fill:var(--panel-2);stroke:var(--rule)' }, cvG);
      if (b[1] !== null) svg('rect', { x: bx, y: y + 16, width: Math.max(3, bw * b[1] / mx), height: 18, rx: 6, style: 'fill:var(--' + b[2] + ')' }, cvG);
      txt(cvG, bx + bw, y + 48, b[1] === null ? '?' : fmtBps(b[1]), 'n-label', { 'text-anchor': 'end' });
    });
    $('#capv-count').innerHTML = st.count;
    $('#capv-key').innerHTML = keyHTML(st.key);
  }
  renderCap(0);
  Path.scrolly($('#cap-scrolly'), i => renderCap(i));

  /* ======================================================
     4. Capacity lab
     ====================================================== */
  const BW = [100, 200, 300, 500, 1000, 2000, 3000, 4000, 5000, 8000, 1e4, 2e4, 3e4, 4e4, 5e4, 1e5, 2e5, 3e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7];
  let capL = 4;
  function capModel(B, L, snrDb) {
    const snr = Math.pow(10, snrDb / 10);
    const ny = 2 * B * Math.log2(L);
    const sh = B * Math.log2(1 + snr);
    const lev = Math.sqrt(1 + snr);
    return { snr, ny, sh, lev, ok: ny <= sh + 1e-9 };
  }
  window.L5.capModel = capModel;
  function renderCapLab() {
    const B = BW[+$('#cp-b').value], sd = +$('#cp-snr').value;
    $('#cp-bv').textContent = fmtHz(B); $('#cp-snrv').textContent = sd + ' dB';
    const m = capModel(B, capL, sd);
    const mx = Math.max(m.ny, m.sh, 1);
    $('#cp-nb').style.width = Math.max(1, m.ny / mx * 100) + '%';
    $('#cp-sb').style.width = Math.max(1, m.sh / mx * 100) + '%';
    $('#cp-nb').style.background = m.ok ? 'var(--w1)' : 'var(--bad)';
    $('#cp-nv').textContent = fmtBps(m.ny).replace(' ', ' ');
    $('#cp-sv').textContent = fmtBps(m.sh).replace(' ', ' ');
    $('#cp-ratio').textContent = fmtN(m.snr, m.snr < 10 ? 2 : 0);
    $('#cp-ny').textContent = fmtBps(m.ny);
    $('#cp-sh').textContent = fmtBps(m.sh);
    const p2 = Math.pow(2, Math.floor(Math.log2(m.lev)));
    $('#cp-lev').innerHTML = fmtN(m.lev, 1) + ' <small>use ' + Math.max(2, p2) + '</small>';
    const v = $('#cp-verdict');
    v.className = 'verdict ' + (m.ok ? 'ok' : 'bad');
    v.innerHTML = m.ok
      ? 'Possible in theory: ' + capL + ' levels give ' + fmtBps(m.ny) + ', below the Shannon limit of ' + fmtBps(m.sh) + '.'
      : 'Not possible: ' + capL + ' levels ask for ' + fmtBps(m.ny) + ', but the noise allows at most ' + fmtBps(m.sh) + '. Use fewer levels.';
  }
  const pickL = seg($('#cp-l'), v => { capL = +v; renderCapLab(); });
  ['#cp-b', '#cp-snr'].forEach(s => $(s).addEventListener('input', renderCapLab));
  pickL('4');

  /* ======================================================
     5. Performance scene
     ====================================================== */
  const PF = $('#perf');
  const pfG = svg('g', {}, PF);
  const PS = [
    { count: 'Bandwidth: <b>Hz</b> or <b>bps</b>', key: [['wbase', 'Grey: the link'], ['w1', 'Blue: a range of frequencies (Hz)'], ['w2', 'Orange: bits per second']] },
    { count: 'Bandwidth <b>10 Mbps</b> · throughput <b>2 Mbps</b>', key: [['wbase', 'Grey: link capacity, 10 Mbps'], ['w1', 'Blue: what actually gets through']] },
    { lat: [1, 1, 1, 1], count: 'Latency = <b>4 parts</b>', key: [['w1', 'Propagation'], ['w2', 'Transmission'], ['w3', 'Queuing'], ['w5', 'Processing']] },
    { lat: [50, 0, 0, 0], bit: 0.6, count: 'Propagation: <b>50 ms</b>', key: [['w1', 'Blue: one bit travelling, 50 ms'], ['wbase', 'Grey: 12,000 km of cable']] },
    { lat: [50, 0.02, 0, 0], block: true, count: 'Transmission: <b>0.02 ms</b> · propagation <b>50 ms</b>', key: [['w1', 'Propagation 50 ms'], ['w2', 'Transmission 0.02 ms (a sliver)']] },
    { lat: null, block: true, big: true, count: '5 MB on 1 Mbps: which part wins? <b>?</b>', key: [['w2', 'Orange: a 5 MB photo being pushed onto the link']] },
    { lat: [50, 0.02, 30, 1], router: true, count: 'Queuing <b>varies</b> with load', key: [['w1', 'Propagation'], ['w2', 'Transmission'], ['w3', 'Queuing in the router'], ['w5', 'Processing']] },
    { bdp: true, count: 'Bits in flight: <b>200,000</b>', key: [['w2', 'Orange: bits already on the wire'], ['wbase', 'Grey: a 10 Mbps, 20 ms link']] },
    { jitter: true, count: 'Delays 40, 50, 75, 80 ms: <b>jitter</b>', key: [['w1', 'Blue: sent every 20 ms'], ['w2', 'Orange: arrival, uneven gaps']] }
  ];
  const LC = ['w1', 'w2', 'w3', 'w5'], LN = ['Propagation', 'Transmission', 'Queuing', 'Processing'];
  function renderPerf(i) {
    const st = PS[i];
    clear(pfG);
    const host = (x, label) => { const g = svg('g', {}, pfG); svg('rect', { class: 'n-body', x, y: 30, width: 58, height: 30, rx: 8 }, g); txt(g, x + 29, 49, label, 'n-label', { 'text-anchor': 'middle' }); };
    if (!st.jitter) {
      host(8, 'Meera'); host(294, 'Supplier');
      svg('line', { class: 'link wb', x1: 66, y1: 45, x2: 294, y2: 45 }, pfG);
    }
    if (i === 0) {
      txt(pfG, 180, 36, 'one link', 'n-small', { 'text-anchor': 'middle' });
      svg('rect', { x: 70, y: 84, width: 100, height: 40, rx: 6, style: 'fill:var(--signal-soft);stroke:var(--w1)' }, pfG);
      txt(pfG, 120, 108, '300 to 3300 Hz', 'n-small', { 'text-anchor': 'middle' });
      txt(pfG, 120, 142, 'bandwidth in Hz', 'n-label', { 'text-anchor': 'middle' });
      for (let k = 0; k < 8; k++) svg('rect', { x: 200 + k * 14, y: 96, width: 10, height: 16, rx: 2, style: 'fill:var(--w2)' }, pfG);
      txt(pfG, 254, 142, 'bandwidth in bps', 'n-label', { 'text-anchor': 'middle' });
    }
    if (i === 1) {
      svg('rect', { x: 40, y: 90, width: 280, height: 22, rx: 6, style: 'fill:var(--panel-2);stroke:var(--wbase)' }, pfG);
      txt(pfG, 40, 84, 'Bandwidth 10 Mbps', 'n-small');
      svg('rect', { x: 40, y: 130, width: 56, height: 22, rx: 6, style: 'fill:var(--w1)' }, pfG);
      txt(pfG, 40, 124, 'Throughput 2 Mbps = 12,000 × 10,000 bits / 60 s', 'n-small');
    }
    if (st.bit !== undefined) {
      svg('circle', { cx: 66 + 228 * st.bit, cy: 45, r: 7, style: 'fill:var(--w1)' }, pfG);
      txt(pfG, 180, 80, '12,000 km ÷ 2.4 × 10⁸ m/s = 50 ms', 'n-label', { 'text-anchor': 'middle' });
    }
    if (st.block) {
      svg('rect', { x: 66, y: 37, width: st.big ? 200 : 8, height: 16, rx: 3, style: 'fill:var(--w2)' }, pfG);
      txt(pfG, 180, 80, st.big ? '5 MB = 40,000,000 bits on 1 Mbps' : '20,000 bits ÷ 10⁹ bps = 0.02 ms', 'n-label', { 'text-anchor': 'middle' });
    }
    if (st.router) {
      svg('rect', { class: 'n-body', x: 152, y: 30, width: 56, height: 30, rx: 8 }, pfG);
      txt(pfG, 180, 49, 'Router', 'n-label', { 'text-anchor': 'middle' });
      for (let k = 0; k < 5; k++) svg('rect', { x: 150 - k * 14, y: 68, width: 10, height: 12, rx: 2, style: 'fill:var(--w3)' }, pfG);
      txt(pfG, 180, 100, 'packets waiting in the queue', 'n-small', { 'text-anchor': 'middle' });
    }
    if (st.bdp) {
      for (let k = 0; k < 20; k++) svg('rect', { x: 70 + k * 11, y: 39, width: 8, height: 12, rx: 2, style: 'fill:var(--w2)' }, pfG);
      txt(pfG, 180, 84, '10⁷ bps × 0.02 s = 200,000 bits fill the link', 'n-label', { 'text-anchor': 'middle' });
      txt(pfG, 180, 104, 'bandwidth = width of the pipe, delay = its length', 'n-small', { 'text-anchor': 'middle' });
    }
    if (st.jitter) {
      txt(pfG, 10, 30, 'SENT', 'floor-t'); txt(pfG, 10, 150, 'ARRIVED', 'floor-t');
      const sent = [0, 20, 40, 60], delay = [40, 50, 75, 80];
      svg('line', { class: 'axis', x1: 40, y1: 44, x2: 350, y2: 44 }, pfG);
      svg('line', { class: 'axis', x1: 40, y1: 164, x2: 350, y2: 164 }, pfG);
      sent.forEach((t, k) => {
        const xs = 50 + t * 2, xa = 50 + (t + delay[k]) * 2;
        svg('line', { class: 'link', x1: xs, y1: 50, x2: xa, y2: 156, style: 'stroke-dasharray:3 4' }, pfG);
        svg('rect', { x: xs - 6, y: 36, width: 12, height: 16, rx: 3, style: 'fill:var(--w1)' }, pfG);
        svg('rect', { x: xa - 6, y: 156, width: 12, height: 16, rx: 3, style: 'fill:var(--w2)' }, pfG);
        txt(pfG, xa, 190, delay[k] + ' ms', 'n-small', { 'text-anchor': 'middle' });
      });
      txt(pfG, 180, 212, 'same 20 ms gaps sent, uneven gaps received', 'n-small', { 'text-anchor': 'middle' });
    }
    /* latency bar */
    if (st.lat !== undefined) {
      const y = 170, x0 = 20, W = 320;
      txt(pfG, x0, y - 8, 'LATENCY', 'floor-t');
      svg('rect', { x: x0, y, width: W, height: 22, rx: 6, style: 'fill:var(--panel-2);stroke:var(--rule)' }, pfG);
      if (st.lat) {
        const tot = st.lat.reduce((a, b) => a + b, 0);
        let x = x0;
        st.lat.forEach((v, k) => {
          if (!v) return;
          const w = Math.max(2, W * v / tot);
          svg('rect', { x, y, width: w, height: 22, style: 'fill:var(--' + LC[k] + ')' }, pfG);
          if (w > 60) txt(pfG, x + w / 2, y + 15, LN[k], 'n-small', { 'text-anchor': 'middle', style: 'fill:var(--panel)' });
          x += w;
        });
      } else txt(pfG, x0 + W / 2, y + 15, '?', 'n-label', { 'text-anchor': 'middle' });
    }
    $('#perf-count').innerHTML = st.count;
    $('#perf-key').innerHTML = keyHTML(st.key);
  }
  renderPerf(0);
  Path.scrolly($('#perf-scrolly'), i => renderPerf(i));

  /* ======================================================
     6. Latency lab
     ====================================================== */
  let ltMsg = 2500, ltBw = 1e9;
  const SPEED = 2.4e8, PROC = 1e-3;
  function latModel(bytes, bw, km, qms) {
    const prop = km * 1000 / SPEED, trans = bytes * 8 / bw, queue = qms / 1000;
    const total = prop + trans + queue + PROC;
    return { prop, trans, queue, proc: PROC, total, bdp: bw * prop, bits: bytes * 8 };
  }
  window.L5.latModel = latModel;
  function renderLat() {
    const km = +$('#lt-d').value, q = +$('#lt-q').value;
    $('#lt-dv').textContent = fmtN(km) + ' km'; $('#lt-qv').textContent = q + ' ms';
    const m = latModel(ltMsg, ltBw, km, q);
    const parts = [m.prop, m.trans, m.queue, m.proc];
    ['#lt-b1', '#lt-b2', '#lt-b3', '#lt-b4'].forEach((s, k) => { $(s).style.width = (parts[k] / m.total * 100) + '%'; });
    $('#lt-p').textContent = fmtT(m.prop);
    $('#lt-t').textContent = fmtT(m.trans);
    $('#lt-l').textContent = fmtT(m.total);
    $('#lt-bdp').textContent = fmtN(m.bdp) + ' bits';
    const big = parts.indexOf(Math.max(...parts));
    $('#lt-insight').innerHTML = '<b>' + LN[big] + '</b> is the biggest part (' + Math.round(parts[big] / m.total * 100) + '% of the latency). ' +
      (m.bits > m.bdp ? 'The message (' + fmtN(m.bits) + ' bits) is bigger than the bits that fit on the link (' + fmtN(m.bdp) + '), so pushing it out takes longer than one trip.'
        : 'The message (' + fmtN(m.bits) + ' bits) is smaller than the bits that fit on the link (' + fmtN(m.bdp) + '), so it is all on the wire before the first bit arrives.');
  }
  const pickMsg = seg($('#lt-msg'), v => { ltMsg = +v; renderLat(); });
  const pickBw = seg($('#lt-bw'), v => { ltBw = +v; renderLat(); });
  ['#lt-d', '#lt-q'].forEach(s => $(s).addEventListener('input', renderLat));
  pickMsg('2500'); pickBw('1e9');
})();
