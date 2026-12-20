/* Practical 2.7: small language models locally, 8-bit and 4-bit inference.
   Model part (no DOM): the weights-memory formula with 20% headroom against three example devices,
   the bitsandbytes estimate for Qwen2.5-0.5B (Linear layers quantized, the rest kept 16-bit),
   and an absmax quantizer with round-half-to-even (as torch.round). The verifier calls window.P27. */
(function () {
  'use strict';

  /* =================== the model =================== */
  const MODELS = {
    q05: { name: 'Qwen2.5-0.5B', params: 494032768, lin: 357826560 },
    tl: { name: 'TinyLlama-1.1B', params: 1.1e9 },
    q15: { name: 'Qwen2.5-1.5B', params: 1.54e9 },
    b7: { name: '7B model', params: 7e9 }
  };
  const PRECS = ['fp32', 'fp16', 'int8', 'q4'];
  const PNAME = { fp32: 'fp32', fp16: 'fp16', int8: 'int8', q4: '4-bit' };
  const BYTES = { fp32: 4, fp16: 2, int8: 1, q4: 0.5 };
  const DEVICES = [
    { name: 'Phone (3 GB free)', gb: 3 },
    { name: 'Shop laptop (6 GB free)', gb: 6 },
    { name: 'Colab T4 GPU (15 GB)', gb: 15 }
  ];
  const HEAD = 1.2;
  const weightsGB = (params, prec) => params * BYTES[prec] / 1e9;
  const needGB = (params, prec) => weightsGB(params, prec) * HEAD;
  /* bitsandbytes leaves everything except Linear layers in 16-bit; only known for the 0.5B model */
  function bnbGB(key, prec) {
    const m = MODELS[key];
    if (!m.lin) return null;
    if (prec === 'fp32' || prec === 'fp16') return weightsGB(m.params, prec);
    return (m.lin * BYTES[prec] + (m.params - m.lin) * 2) / 1e9;
  }
  function fit(key, prec) {
    const need = needGB(MODELS[key].params, prec);
    return DEVICES.map(d => ({ name: d.name, gb: d.gb, fits: need <= d.gb + 1e-12 }));
  }
  /* highest precision (most bits) that fits a device, or null */
  function bestFor(key, devIndex) {
    for (const p of PRECS) if (needGB(MODELS[key].params, p) <= DEVICES[devIndex].gb + 1e-12) return p;
    return null;
  }

  function roundHalfEven(x) {
    const f = Math.floor(x), d = x - f;
    if (Math.abs(d - 0.5) < 1e-12) return f % 2 === 0 ? f : f + 1;
    return Math.round(x);
  }
  function quantize(row, bits) {
    const L = bits === 8 ? 127 : 7;
    const amax = Math.max.apply(null, row.map(Math.abs));
    const scale = amax / L;
    const q = row.map(w => roundHalfEven(w / scale) + 0);
    const back = q.map(v => v * scale);
    const err = row.map((w, i) => Math.abs(w - back[i]));
    const lost = row.filter((w, i) => w !== 0 && q[i] === 0).length;
    return { L: L, scale: scale, q: q, back: back, err: err, max: Math.max.apply(null, err), mean: err.reduce((a, b) => a + b, 0) / err.length, lost: lost };
  }
  function parseRow(text) {
    const parts = String(text).split(',').map(s => s.trim()).filter(s => s.length);
    if (!parts.length || parts.length > 12) return null;
    const v = parts.map(Number);
    if (v.some(x => !isFinite(x)) || v.every(x => x === 0)) return null;
    return v;
  }
  const gb = x => x.toFixed(3) + ' GB';

  const WALK = [
    { n: 'Task 1', t: 'Install', out: ['%pip install -q -U transformers', '  accelerate', 'GPU found -> pip install', '  bitsandbytes', 'GPU: Tesla T4'] },
    { n: 'Task 2', t: 'CONFIG', out: ['Model: Qwen/Qwen2.5-0.5B-Instruct', 'GPU: True | new tokens: 64', 'runs: 3', '(CPU: 32 tokens, 1 run)'] },
    { n: 'Task 3', t: 'Formula', out: ['model         fp16   int8  4-bit', 'Qwen2.5-0.5B 0.988  0.494  0.247', 'TinyLlama    2.200  1.100  0.550', 'a 7B model  14.000  7.000  3.500', '(exact: arithmetic only)'] },
    { n: 'Task 4', t: 'By hand', out: ['8-bit: scale = 0.010236', '  q = [80, -40, 5, -127, ...]', '  max error = 0.0042', '4-bit: scale = 0.185714', '  q = [4, -2, 0, -7, ...] 0.0800'] },
    { n: 'Task 5', t: 'fp16 base', out: ['Parameters: 494,032,768', 'fp16  memory ~990 MB', '      ~20 to 40 tokens/s', '      perplexity: your value p'] },
    { n: 'Task 6', t: '8-bit', out: ['int8 (bnb) memory ~630 MB', '      slowest of the three', '      perplexity about p', '(CPU: dynamic int8, ~half)'] },
    { n: 'Task 7', t: 'Guess first', out: ['Formula: 494,032,768 x 0.5', '       = 247 MB', 'get_memory_footprint() = ?'] },
    { n: 'Task 7', t: '4-bit NF4', out: ['4-bit nf4 memory ~450-470 MB', '  Linear: 179 MB (4-bit)', '  embedding etc: 272 MB (16-bit)', '  speed near fp16', '  perplexity a little above p'] },
    { n: 'Task 8', t: 'Table', out: ['precision  MB   x base', 'fp16      988    1.00', 'int8     ~630   ~0.64', '4-bit    ~455   ~0.46', 'Formula: 988 / 494 / 247 MB'] },
    { n: 'Task 9', t: 'Answers', out: ['PROMPT: can I return a saree', '  after 10 days? ...', 'fp16 / int8: often the same', '4-bit: may differ after a', '  few words'] },
    { n: 'Task 10', t: 'Peak memory', out: ['Weights: ~455 MB', 'peak while generating:', '  tens of MB higher', 'activations + KV cache need', '  room: keep headroom'] }
  ];

  const core = { MODELS: MODELS, PRECS: PRECS, BYTES: BYTES, DEVICES: DEVICES, HEAD: HEAD, weightsGB: weightsGB, needGB: needGB, bnbGB: bnbGB, fit: fit, bestFor: bestFor, roundHalfEven: roundHalfEven, quantize: quantize, parseRow: parseRow, gb: gb, WALK: WALK };
  window.P27 = core;
  if (typeof document === 'undefined' || !window.Cls) return;

  /* =================== shared page parts (copied into each practical's page.js) =================== */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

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

  function wireCommon() {
    const { $, $$ } = window.Cls;
    $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
      const src = document.getElementById(b.dataset.copy);
      if (!src) return;
      copyText(src.textContent, ok => {
        b.classList.toggle('done', ok);
        b.textContent = ok ? 'Copied' : 'Select and copy';
        setTimeout(() => { b.classList.remove('done'); b.textContent = 'Copy'; }, 1800);
      });
    }));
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
    $$('ol.proc .tick input').forEach(c => c.addEventListener('change', () => {
      const li = c.closest('li');
      li.classList.toggle('ticked', c.checked);
      const ol = c.closest('ol.proc');
      const out = ol && ol.dataset.count && document.getElementById(ol.dataset.count);
      if (out) {
        const all = $$('.tick input', ol), n = all.filter(x => x.checked).length;
        out.textContent = n + ' of ' + all.length + ' steps done';
        out.className = 'msg' + (n === all.length ? ' ok' : '');
      }
    }));
    $$('.pmap').forEach(m => {
      const card = $('.ucard', m);
      const ns = $$('.unode', m);
      const show = n => {
        ns.forEach(x => x.setAttribute('aria-pressed', x === n ? 'true' : 'false'));
        card.innerHTML = '<span class="tag">Practical ' + n.dataset.n + (n.classList.contains('here') ? ' · this practical' : '') + '</span><br><b>' +
          n.dataset.story + '</b><br>' + (n.classList.contains('here') ? '<span class="dim">You are on this page.</span>' : '<a href="' + n.dataset.href + '">Open practical ' + n.dataset.n + '</a>');
      };
      ns.forEach(n => n.addEventListener('click', () => show(n)));
      show($('.unode.here', m) || ns[0]);
    });
  }

  /* cell-by-cell scene: a column of notebook tasks and the output panel of the current one.
     data[i] = { n: 'Task 4' (label), t: short title, out: [lines], key: [[cssVar, text], ...] } */
  function drawNb(svgEl, keyEl, countEl, data, i) {
    const svg = window.Cls.svg;
    while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
    const n = data.length, gap = 3, h = Math.min(19, (214 - (n - 1) * gap) / n);
    data.forEach((d, j) => {
      const y = 8 + j * (h + gap);
      svg('rect', { x: 6, y: y, width: 112, height: h, rx: 4, class: 'nbcell' + (j === i ? ' now' : j < i ? ' done' : '') }, svgEl);
      const t = svg('text', { x: 12, y: y + h / 2 + 3, class: 'nbt' }, svgEl);
      t.textContent = (d.n ? d.n.replace(/^\D+/, '') : j + 1) + ' ' + d.t;
    });
    svg('rect', { x: 128, y: 8, width: 226, height: 214, rx: 8, class: 'nbo' }, svgEl);
    const head = svg('text', { x: 138, y: 28, class: 'nbot', 'font-weight': '700' }, svgEl);
    const lab = data[i].n || 'Task ' + (i + 1);
    head.textContent = lab + ' prints (approximate):';
    data[i].out.forEach((line, k) => {
      const t = svg('text', { x: 138, y: 50 + k * 17, class: 'nbot' }, svgEl);
      t.textContent = line;
    });
    const items = [['var(--signal)', 'Blue: the cell you run now'], ['var(--ok)', 'Green: cells already run without error'], ['var(--wbase)', 'Grey: cells still to run']]
      .concat(data[i].key || []);
    keyEl.innerHTML = items.map(k => '<span><i style="--c:' + k[0] + '"></i>' + k[1] + '</span>').join('');
    if (countEl) countEl.textContent = lab + ' · ' + data[i].t + ' (' + (i + 1) + ' of ' + n + ')';
  }

  /* =================== page wiring =================== */
  document.addEventListener('DOMContentLoaded', () => {
    const { $, $$, seg, svg } = window.Cls;
    wireCommon();
    const sc = $('#walk-scrolly');
    if (sc && window.Path) window.Path.scrolly(sc, i => drawNb($('#walk-svg'), $('#walk-key'), $('#walk-count'), WALK, i));

    /* memory calculator */
    const mc = { model: 'q05', prec: 'fp16' };
    function drawMem() {
      const m = MODELS[mc.model];
      const w = weightsGB(m.params, mc.prec), need = needGB(m.params, mc.prec), est = bnbGB(mc.model, mc.prec);
      $('#mc-w').textContent = gb(w);
      $('#mc-need').textContent = gb(need);
      $('#mc-bnb').textContent = est === null ? 'n/a' : gb(est);
      $('#mc-devs').innerHTML = fit(mc.model, mc.prec).map(d => {
        const span = Math.max(need, d.gb);
        return '<div class="dev ' + (d.fits ? 'ok' : 'bad') + '"><div class="top"><span>' + d.name + '</span><span>' + (d.fits ? 'fits' : 'does not fit') + ': ' + need.toFixed(3) + ' of ' + d.gb + ' GB</span></div>' +
          '<div class="dbar"><i style="width:' + (100 * w / span).toFixed(1) + '%"></i><b style="left:' + (100 * w / span).toFixed(1) + '%;width:' + (100 * (need - w) / span).toFixed(1) + '%"></b></div></div>';
      }).join('');
      const best = bestFor(mc.model, 1);
      let s = m.name + ' in ' + PNAME[mc.prec] + ': ' + m.params.toLocaleString('en-IN') + ' × ' + BYTES[mc.prec] + ' bytes = ' + gb(w) + '. ';
      s += best ? 'On the shop laptop the highest precision that fits is <b>' + PNAME[best] + '</b>. ' : 'It does not fit the shop laptop even in 4-bit. ';
      if (est !== null && (mc.prec === 'int8' || mc.prec === 'q4')) s += 'bitsandbytes leaves 136,206,208 parameters (embedding, norms, biases) in 16-bit, so the measured footprint is near <b>' + gb(est) + '</b>, not ' + gb(w) + '.';
      $('#mc-insight').innerHTML = s;
    }
    seg($('#mc-model'), v => { mc.model = v; drawMem(); })('q05');
    seg($('#mc-prec'), v => { mc.prec = v; drawMem(); })('fp16');

    /* quantizer */
    const qz = { bits: 8 };
    const inp = $('#qz-in');
    function drawQ() {
      const row = parseRow(inp.value);
      const box = $('#qz-svg'), msg = $('#qz-msg');
      while (box.firstChild) box.removeChild(box.firstChild);
      inp.classList.toggle('bad', !row);
      if (!row) {
        $('#qz-scale').textContent = $('#qz-max').textContent = $('#qz-mean').textContent = '?';
        $('#qz-table').innerHTML = '';
        msg.className = 'msg bad'; msg.textContent = 'Type 1 to 12 numbers separated by commas (not all zero).';
        return;
      }
      const r = quantize(row, qz.bits), n = row.length;
      const amax = Math.max.apply(null, row.map(Math.abs)), colW = 320 / n, mid = 68, hs = 55 / amax;
      svg('line', { x1: 24, y1: mid, x2: 352, y2: mid, class: 'axis' }, box);
      svg('line', { x1: 24, y1: 140, x2: 352, y2: 140, class: 'axis' }, box);
      const lab = svg('text', { x: 2, y: 138 }, box); lab.textContent = 'err';
      row.forEach((w, i) => {
        const x = 28 + i * colW, bw = Math.max(3, colW * 0.32);
        const h1 = w * hs, h2 = r.back[i] * hs;
        svg('rect', { x: x, y: h1 >= 0 ? mid - h1 : mid, width: bw, height: Math.abs(h1), class: 'orig' }, box);
        svg('rect', { x: x + bw + 1, y: h2 >= 0 ? mid - h2 : mid, width: bw, height: Math.abs(h2), class: 'back' }, box);
        const eh = 14 * r.err[i] / (r.scale / 2 || 1);
        svg('line', { x1: x + bw, y1: 140, x2: x + bw, y2: 140 - eh, class: 'err' }, box);
        const t = svg('text', { x: x + bw, y: 12, 'text-anchor': 'middle' }, box); t.textContent = r.q[i];
      });
      $('#qz-scale').textContent = r.scale.toFixed(6);
      $('#qz-max').textContent = r.max.toFixed(4);
      $('#qz-mean').textContent = r.mean.toFixed(4);
      $('#qz-table').innerHTML = '<thead><tr><th>w</th><th>q</th><th>q × scale</th><th>error</th></tr></thead><tbody>' +
        row.map((w, i) => '<tr><td>' + w + '</td><td>' + r.q[i] + '</td><td>' + r.back[i].toFixed(4) + '</td><td class="e">' + r.err[i].toFixed(4) + '</td></tr>').join('') + '</tbody>';
      if (r.lost) { msg.className = 'msg bad'; msg.textContent = r.lost + ' non-zero weight' + (r.lost > 1 ? 's' : '') + ' became 0 at ' + qz.bits + '-bit: lost entirely. Largest error ' + r.max.toFixed(4) + ' (half a step is ' + (r.scale / 2).toFixed(4) + ').'; }
      else { msg.className = 'msg ok'; msg.textContent = 'No weight was lost at ' + qz.bits + '-bit. Largest error ' + r.max.toFixed(4) + ', within half a step (' + (r.scale / 2).toFixed(4) + ').'; }
    }
    inp.addEventListener('input', drawQ);
    $$('[data-row]').forEach(b => b.addEventListener('click', () => { inp.value = b.dataset.row; drawQ(); }));
    seg($('#qz-bits'), v => { qz.bits = +v; drawQ(); })('8');
    window.P27.ui = { drawMem: drawMem, drawQ: drawQ };
  });
})();
