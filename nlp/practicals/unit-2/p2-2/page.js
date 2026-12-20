/* Practical 2.2: fine-tuning with the Trainer API.
   Model: steps per epoch, warmup and the linear schedule of Transformers; DistilBERT parameter counts.
   Page: the training-loop scroll scene and the training-plan calculator. Uses Cls and Path. */
(function () {
  'use strict';

  /* =================== the model (no DOM; the verifier loads this file in node) =================== */
  const D = 768, V = 30522, P = 512, FF = 3072, L = 6;
  const linear = (i, o) => i * o + o;
  const EMB = V * D + P * D + 2 * D;                         /* word + position embeddings + LayerNorm */
  const LAYER = 4 * linear(D, D) + 2 * D + linear(D, FF) + linear(FF, D) + 2 * D;
  const ENCODER = EMB + L * LAYER;                           /* 66,362,880 */
  const head = k => linear(D, D) + linear(D, k);              /* pre_classifier + classifier */
  const total = k => ENCODER + head(k);

  function plan(rows, batch, epochs, share) {
    const spe = Math.ceil(rows / batch), T = spe * epochs;
    return { spe, T, w: Math.floor(share * T) };
  }
  /* get_linear_schedule_with_warmup: the rate used at optimizer step s (from 0) */
  function lr(s, T, w, peak) {
    if (s < w) return peak * s / Math.max(1, w);
    return peak * Math.max(0, T - s) / Math.max(1, T - w);
  }
  const softmax = z => { const m = Math.max.apply(null, z), e = z.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); };
  const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  function sci(x) {
    if (x === 0) return '0';
    const [m, e] = x.toExponential(2).split('e');
    return m + ' × 10' + String(+e).split('').map(c => SUP[c]).join('');
  }

  const core = { D, EMB, LAYER, ENCODER, head, total, plan, lr, softmax, sci };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined' || !window.Cls) return;

  /* =================== page parts shared by the 2.x practical pages =================== */
  const { svg, $, $$, seg } = window.Cls;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const keyHTML = list => list.map(k => '<span><i' + (k[2] ? ' class="dash"' : '') + ' style="--c:var(--' + k[0] + ')"></i>' + k[1] + '</span>').join('');

  /* copy buttons */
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
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
    const src = document.getElementById(b.dataset.copy);
    if (!src) return;
    copyText(src.textContent, ok => {
      b.classList.toggle('done', ok);
      b.textContent = ok ? 'Copied' : 'Select and copy';
      setTimeout(() => { b.classList.remove('done'); b.textContent = 'Copy'; }, 1800);
    });
  }));

  /* annotated outputs */
  $$('.anno').forEach(a => {
    const note = $('.anote', a);
    const ls = $$('.al', a);
    const pick = l => {
      ls.forEach(x => x.classList.toggle('on', x === l));
      note.innerHTML = '<b>' + esc(l.textContent.trim()).slice(0, 70) + '</b><br>' + l.dataset.note;
    };
    ls.forEach(l => {
      l.addEventListener('click', () => pick(l));
      l.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(l); } });
    });
  });

  /* cell ticks */
  $$('ol.proc .tick input').forEach(c => c.addEventListener('change', () => {
    const li = c.closest('li');
    li.classList.toggle('ticked', c.checked);
    const ol = c.closest('ol.proc');
    const out = ol && ol.dataset.count && document.getElementById(ol.dataset.count);
    if (out) {
      const all = $$('.tick input', ol), n = all.filter(x => x.checked).length;
      out.textContent = n + ' of ' + all.length + ' cells run' + (n === all.length ? ': notebook complete' : '');
      out.className = 'msg ' + (n === all.length ? 'ok' : '');
    }
  }));

  /* practical map */
  document.addEventListener('DOMContentLoaded', () => {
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
  });

  /* flow scene: boxes joined by arrows; each step lights some boxes and writes a caption */
  function flowScene(id, F) {
    const S = document.getElementById(id + '-svg');
    if (!S) return null;
    const G = svg('g', {}, S);
    const draw = i => {
      const st = F.steps[i] || F.steps[0];
      while (G.firstChild) G.removeChild(G.firstChild);
      F.edges.forEach(e => {
        const a = F.nodes[e[0]], b = F.nodes[e[1]];
        const hot = (st.hot || []).find(h => h[0] === e[0] && h[1] === e[1]);
        const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2;
        const p = Math.abs(y1 - y2) < 1 ? (b.x >= a.x ? 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 : 'M' + a.x + ' ' + y1 + ' L' + (b.x + b.w) + ' ' + y2) :
          (b.x <= a.x || Math.abs(b.x - a.x) < 1 ? 'M' + (a.x + a.w / 2) + ' ' + (a.y + a.h) + ' L' + (a.x + a.w / 2) + ' ' + (a.y + a.h + 9) + ' L' + (b.x + b.w / 2) + ' ' + (a.y + a.h + 9) + ' L' + (b.x + b.w / 2) + ' ' + b.y :
            'M' + x1 + ' ' + y1 + ' L' + (x1 + 6) + ' ' + y1 + ' L' + (x1 + 6) + ' ' + y2 + ' L' + x2 + ' ' + y2);
        svg('path', { d: p, class: 'link ' + (hot ? hot[2] : 'wb') + (hot && hot[3] ? ' dead' : '') }, G);
      });
      Object.keys(F.nodes).forEach(k => {
        const n = F.nodes[k];
        const cls = (st.good || []).includes(k) ? 'good' : (st.bad || []).includes(k) ? 'bad' : (st.on || []).includes(k) ? 'on' : ((st.on || []).length ? 'dim' : '');
        const g = svg('g', { class: 'fn ' + cls }, G);
        svg('rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: 8 }, g);
        const t = svg('text', { x: n.x + n.w / 2, y: n.y + (n.s ? 15 : n.h / 2 + 4), 'text-anchor': 'middle' }, g); t.textContent = n.t;
        if (n.s) { const s2 = svg('text', { x: n.x + n.w / 2, y: n.y + 28, 'text-anchor': 'middle', class: 's' }, g); s2.textContent = (st.sub && st.sub[k]) || n.s; }
      });
      (st.cap || []).forEach((c, j) => { const t = svg('text', { x: 8, y: 182 + j * 14, class: j ? 'capm' : 'cap' }, G); t.textContent = c; });
      if (st.extra) st.extra(G);
      document.getElementById(id + '-count').innerHTML = st.count;
      document.getElementById(id + '-key').innerHTML = keyHTML(st.key);
    };
    draw(0);
    Path.scrolly(document.getElementById(id), draw);
    return draw;
  }

  const PG = Object.assign({}, core);
  const comma = n => n.toLocaleString('en-US');
  const T = (G, x, y, t, cls, extra) => { const e = svg('text', Object.assign({ x, y, class: cls || 'lbl' }, extra || {}), G); e.textContent = t; return e; };
  const bar = (G, x, y, w, h, c) => svg('rect', { x, y, width: Math.max(0, w), height: h, rx: 2, style: 'fill:var(--' + c + ')' }, G);

  /* ---------- scroll scene: the training loop ---------- */
  const K = {
    now: ['signal', 'Blue box and arrow: the part of the loop running now'],
    rest: ['wbase', 'Grey: the other parts of the loop'],
    ok: ['ok', 'Green box: the result we keep'],
    neg: ['w2', 'Orange: NEGATIVE class'],
    pos: ['w1', 'Blue bar: POSITIVE class (the true class here)']
  };
  const probBars = (p, la) => G => {
    bar(G, 60, 146, 260 * p[0], 9, 'w2'); bar(G, 60, 158, 260 * p[1], 9, 'w1');
    T(G, 8, 154, 'NEG', 'lblm'); T(G, 8, 166, 'POS', 'lblm');
    T(G, 64 + 260 * p[0], 154, la[0], 'lblm'); T(G, 64 + 260 * p[1], 166, la[1], 'lblm');
  };
  const tent = G => {
    const X = s => 40 + 300 * s / 200, Y = v => 172 - 26 * v;
    svg('path', { d: 'M' + X(0) + ' ' + Y(0) + ' L' + X(20) + ' ' + Y(1), class: 'wuline' }, G);
    svg('path', { d: 'M' + X(20) + ' ' + Y(1) + ' L' + X(200) + ' ' + Y(0), class: 'lrline' }, G);
    T(G, 8, 150, 'peak', 'lblm'); T(G, X(20), 143, 'step 20', 'lblm', { 'text-anchor': 'middle' }); T(G, X(200), 168, '200', 'lblm', { 'text-anchor': 'end' });
  };
  const FLOW = {
    nodes: {
      batch: { x: 8, y: 20, w: 76, h: 38, t: 'Batch', s: '16 reviews' },
      fwd: { x: 93, y: 20, w: 76, h: 38, t: 'Forward', s: '2 logits each' },
      loss: { x: 178, y: 20, w: 76, h: 38, t: 'Loss', s: 'cross-entropy' },
      back: { x: 263, y: 20, w: 89, h: 38, t: 'Backward', s: 'slopes' },
      opt: { x: 263, y: 96, w: 89, h: 38, t: 'AdamW step', s: 'move weights' },
      sched: { x: 178, y: 96, w: 76, h: 38, t: 'LR schedule', s: 'warmup, decay' },
      ev: { x: 93, y: 96, w: 76, h: 38, t: 'Evaluate', s: 'each epoch' },
      save: { x: 8, y: 96, w: 76, h: 38, t: 'Keep best', s: 'checkpoint' }
    },
    edges: [['batch', 'fwd'], ['fwd', 'loss'], ['loss', 'back'], ['back', 'opt'], ['opt', 'sched'], ['sched', 'ev'], ['ev', 'save']],
    steps: [
      { on: [], cap: ['trainer.train(): the same loop, once per batch', '200 batches = 2 epochs of 1,600 reviews'], count: 'One loop, run <b>200</b> times', key: [['wbase', 'Grey boxes: the parts of the loop'], ['wbase', 'Grey lines: the order they run in']] },
      { on: ['batch'], sub: { batch: '16 × L ids' }, cap: ['collator: input_ids, attention_mask, labels', 'L = longest review in this batch (at most 256)'], count: 'Batch tensor <b>16 × L</b>', key: [K.now, ['w1', 'Blue: real tokens'], ['wbase', 'Grey: padding']],
        extra: G => { [9, 14, 6, 16, 11, 7].forEach((l, r) => { bar(G, 8, 142 + r * 5, 20 * l, 3.5, 'w1'); bar(G, 8 + 20 * l, 142 + r * 5, 20 * (16 - l), 3.5, 'wbase'); }); } },
      { on: ['fwd'], hot: [['batch', 'fwd', 'w1']], cap: ['DistilBERT -> [CLS] vector -> pre_classifier -> classifier', 'one positive review: logits [-1.2, 0.8]'], count: 'Logits <b>[−1.2, 0.8]</b>', key: [K.now, K.neg, K.pos],
        extra: G => { bar(G, 190, 146, 0, 9, 'w2'); bar(G, 190 - 1.2 * 60, 146, 1.2 * 60, 9, 'w2'); bar(G, 190, 158, 0.8 * 60, 9, 'w1'); svg('line', { x1: 190, y1: 142, x2: 190, y2: 170, class: 'axis' }, G); T(G, 8, 154, 'NEG  -1.2', 'lblm'); T(G, 8, 166, 'POS   0.8', 'lblm'); } },
      { on: ['loss'], sub: { loss: 'untrained' }, cap: ['random head: p(NEG) = p(POS) = 0.5', 'loss = -ln 0.5 = ln 2 = 0.693'], count: 'Untrained: loss ≈ <b>0.693</b>', key: [K.now, K.neg, K.pos], extra: probBars([0.5, 0.5], ['0.50', '0.50']) },
      { on: ['loss'], hot: [['fwd', 'loss', 'w1']], cap: ['softmax([-1.2, 0.8]) = [0.119, 0.881]', 'true class POSITIVE: loss = -ln 0.881 = 0.127'], count: 'Loss <b>0.127</b>', key: [K.now, K.neg, K.pos], extra: probBars([0.119, 0.881], ['0.119', '0.881']) },
      { on: ['back'], hot: [['loss', 'back', 'w1']], cap: ['loss.backward(): one slope per weight', 'full fine-tuning: all 66,955,010 weights'], count: 'Slopes for <b>66,955,010</b> weights', key: [K.now, K.rest] },
      { on: ['opt'], hot: [['back', 'opt', 'w1']], cap: ['w <- w - rate x (Adam-scaled slope) - decay x w', '100 steps per epoch: ceil(1600 / 16)'], count: 'Step <b>1</b> of 200', key: [K.now, K.rest] },
      { on: ['sched'], hot: [['opt', 'sched', 'w1']], cap: ['warmup 20 steps: 0 -> 2e-5', 'then a straight line down to 0 at step 200'], count: 'Peak <b>2 × 10⁻⁵</b> at step 20', key: [K.now, ['w2', 'Orange: warmup, rate rising'], ['w1', 'Blue line: linear decay to 0']], extra: tent },
      { on: ['ev'], good: ['ev'], hot: [['sched', 'ev', 'w1']], cap: ['end of epoch: validation, no slopes', 'compute_metrics -> accuracy, F1'], count: 'Accuracy about <b>0.5 → 0.88</b>', key: [K.ok, ['wbase', 'Grey bar: before training (about 0.5)'], ['w1', 'Blue bar: after 2 epochs (about 0.88)']],
        extra: G => { bar(G, 60, 146, 260 * 0.5, 9, 'wbase'); bar(G, 60, 158, 260 * 0.88, 9, 'w1'); T(G, 8, 154, 'before', 'lblm'); T(G, 8, 166, 'after', 'lblm'); } },
      { on: ['save'], good: ['save'], hot: [['ev', 'save', 'w1']], cap: ['save_strategy="epoch", load_best_model_at_end=True', 'metric_for_best_model="accuracy"'], count: 'Best epoch <b>loaded</b>, ready to test', key: [K.ok, K.rest] }
    ]
  };
  flowScene('loop', FLOW);

  /* ---------- lab: training plan ---------- */
  const LB = $('#lab-plan');
  if (LB) {
    const st = { rows: 1600, batch: 16, epochs: 2, share: 0.1, step: 110, what: 'full' };
    const S = $('#tr-svg'), PEAK = 2e-5;
    const draw = () => {
      const p = plan(st.rows, st.batch, st.epochs, st.share);
      const sl = $('#tr-s');
      sl.max = p.T;
      if (st.step > p.T) st.step = p.T;
      sl.value = st.step;
      const r = lr(st.step, p.T, p.w, PEAK);
      while (S.firstChild) S.removeChild(S.firstChild);
      const X = s => 44 + 300 * s / p.T, Y = v => 122 - 96 * v / PEAK;
      svg('line', { x1: 44, y1: 122, x2: 348, y2: 122, class: 'axis' }, S);
      svg('line', { x1: 44, y1: 20, x2: 44, y2: 122, class: 'axis' }, S);
      if (p.w > 0) svg('path', { d: 'M' + X(0) + ' ' + Y(0) + ' L' + X(p.w) + ' ' + Y(PEAK), class: 'wuline' }, S);
      svg('path', { d: 'M' + X(p.w) + ' ' + Y(lr(p.w, p.T, p.w, PEAK)) + ' L' + X(p.T) + ' ' + Y(0), class: 'lrline' }, S);
      svg('circle', { cx: X(st.step), cy: Y(r), r: 5, class: 'dot' }, S);
      T(S, 40, 26, '2e-5', 'lblm', { 'text-anchor': 'end' }); T(S, 40, 124, '0', 'lblm', { 'text-anchor': 'end' });
      T(S, 44, 138, '0', 'lblm', { 'text-anchor': 'middle' }); T(S, 344, 138, String(p.T), 'lblm', { 'text-anchor': 'end' });
      T(S, 196, 146, 'optimizer step', 'lblm', { 'text-anchor': 'middle' });
      if (p.w > 0) T(S, X(p.w), 16, 'end of warmup: ' + p.w, 'lblm', { 'text-anchor': p.w / p.T < 0.5 ? 'start' : 'end' });
      $('#tr-key').innerHTML = keyHTML([['w2', 'Orange: warmup, the rate rises'], ['w1', 'Blue: linear decay to 0'], ['story', 'Orange dot: the step you chose']]);
      $('#tr-nv').textContent = st.rows;
      $('#tr-sv').textContent = st.step;
      $('#tr-spe').textContent = p.spe;
      $('#tr-tot').textContent = p.T;
      $('#tr-wu').textContent = p.w;
      $('#tr-lr').textContent = sci(r);
      const tw = st.what === 'full' ? total(2) : head(2);
      $('#tr-tw').textContent = comma(tw);
      $('#tr-ts').textContent = st.what === 'full' ? '100%' : (100 * tw / total(2)).toFixed(3) + '%';
      const v = $('#tr-verdict');
      if (p.T < 50) { v.className = 'verdict wait'; v.textContent = 'Only ' + p.T + ' steps: the new head may not settle. Use more rows or more epochs.'; }
      else if (p.w === 0) { v.className = 'verdict wait'; v.textContent = 'No warmup: the very first steps use the full rate while the head is still random.'; }
      else { v.className = 'verdict ok'; v.textContent = p.T + ' steps, of which ' + p.w + ' warm up. The rate peaks at step ' + p.w + ' and reaches 0 at step ' + p.T + '.'; }
      return { plan: p, rate: r, trainable: tw };
    };
    $('#tr-n').addEventListener('input', () => { st.rows = +$('#tr-n').value; draw(); });
    $('#tr-s').addEventListener('input', () => { st.step = +$('#tr-s').value; draw(); });
    const pb = seg($('#tr-b'), v => { st.batch = +v; draw(); });
    const pe = seg($('#tr-e'), v => { st.epochs = +v; draw(); });
    const pw = seg($('#tr-w'), v => { st.share = +v; draw(); });
    const pwh = seg($('#tr-what'), v => { st.what = v; draw(); });
    pb('16'); pe('2'); pw('0.1'); pwh('full');
    PG.labPlan = (rows, batch, epochs, share, step, what) => {
      st.rows = rows; $('#tr-n').value = rows; st.step = step;
      pb(String(batch)); pe(String(epochs)); pw(String(share)); pwh(what);
      st.step = step; return draw();
    };
  }

  window.PracticalPage = PG;
})();
