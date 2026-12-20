/* Practical 2.3: evaluation metrics.
   Model: confusion-matrix metrics, a threshold over ten scored reviews, entity-level scores (like seqeval),
   ROUGE-n, ROUGE-L, BLEU with the brevity penalty, and perplexity.
   Page: the metric-families scroll scene, the confusion-matrix calculator and the threshold slider. Uses Cls and Path. */
(function () {
  'use strict';

  /* =================== the model (no DOM; the verifier loads this file in node) =================== */
  function metrics(tp, fp, fn, tn) {
    const n = tp + fp + fn + tn;
    return {
      n,
      acc: n ? (tp + tn) / n : null,
      p: tp + fp ? tp / (tp + fp) : null,                     /* null = 0 / 0, undefined */
      r: tp + fn ? tp / (tp + fn) : null,
      f1: 2 * tp + fp + fn ? 2 * tp / (2 * tp + fp + fn) : null
    };
  }
  /* ten reviews with the model's complaint probability; y = 1 is a real complaint */
  const REVIEWS = [
    { t: 'Border torn, I want a refund', s: 0.95, y: 1 },
    { t: 'Colour faded after one wash', s: 0.85, y: 1 },
    { t: 'Delivery took three weeks', s: 0.70, y: 1 },
    { t: 'Not what the photo showed', s: 0.55, y: 1 },
    { t: 'Nice, but the blouse piece was missing', s: 0.30, y: 1 },
    { t: 'Not bad at all, love it', s: 0.80, y: 0 },
    { t: 'Arrived late but worth the wait', s: 0.60, y: 0 },
    { t: 'Okay quality for the price', s: 0.40, y: 0 },
    { t: 'Lovely Banarasi, fast delivery', s: 0.20, y: 0 },
    { t: 'Perfect gift for my mother', s: 0.05, y: 0 }
  ];
  function thr(t, rows) {
    t = Math.round(t * 100) / 100;
    const R = rows || REVIEWS;
    let tp = 0, fp = 0, fn = 0, tn = 0;
    const pred = R.map(x => {
      const f = x.s >= t ? 1 : 0;
      if (f && x.y) tp++; else if (f) fp++; else if (x.y) fn++; else tn++;
      return f;
    });
    return Object.assign({ t, tp, fp, fn, tn, pred }, metrics(tp, fp, fn, tn));
  }
  /* entities from BIO tags, the default (lenient) way: an I- tag with a new type, or after O, starts an entity */
  function entities(tags) {
    const out = [];
    let cur = null;
    tags.forEach((g, i) => {
      const pre = g === 'O' ? 'O' : g.slice(0, 1), typ = g === 'O' ? null : g.slice(2);
      if (cur && (pre !== 'I' || typ !== cur.type)) { out.push(cur); cur = null; }
      if (pre === 'B' || (pre === 'I' && !cur)) cur = { type: typ, start: i, end: i };
      else if (pre === 'I') cur.end = i;
    });
    if (cur) out.push(cur);
    return out;
  }
  function seqScore(gold, pred) {
    const key = (e, s) => s + ':' + e.type + ':' + e.start + ':' + e.end;
    const G = new Set(), P = new Set();
    let tok = 0, ok = 0;
    gold.forEach((g, s) => { entities(g).forEach(e => G.add(key(e, s))); entities(pred[s]).forEach(e => P.add(key(e, s))); g.forEach((x, i) => { tok++; if (x === pred[s][i]) ok++; }); });
    let hit = 0;
    P.forEach(k => { if (G.has(k)) hit++; });
    const p = P.size ? hit / P.size : 0, r = G.size ? hit / G.size : 0;
    return { gold: G.size, pred: P.size, hit, p, r, f1: p + r ? 2 * p * r / (p + r) : 0, acc: ok / tok, tok, ok };
  }
  const grams = (w, n) => { const m = new Map(); for (let i = 0; i + n <= w.length; i++) { const k = w.slice(i, i + n).join(' '); m.set(k, (m.get(k) || 0) + 1); } return m; };
  function overlap(c, r, n) {
    const C = grams(c, n), R = grams(r, n);
    let o = 0, tot = 0;
    C.forEach((v, k) => { o += Math.min(v, R.get(k) || 0); tot += v; });
    return { o, c: tot, r: Math.max(0, r.length - n + 1) };
  }
  const f1of = (p, r) => p + r ? 2 * p * r / (p + r) : 0;
  function rougeN(cand, ref, n) {
    const c = cand.split(' '), r = ref.split(' ');
    const v = overlap(c, r, n);
    const p = v.c ? v.o / v.c : 0, rc = v.r ? v.o / v.r : 0;
    return { o: v.o, p, r: rc, f: f1of(p, rc) };
  }
  function lcs(a, b) {
    const T = a.map(() => b.map(() => 0));
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++)
      T[i][j] = a[i] === b[j] ? (i && j ? T[i - 1][j - 1] : 0) + 1 : Math.max(i ? T[i - 1][j] : 0, j ? T[i][j - 1] : 0);
    return a.length && b.length ? T[a.length - 1][b.length - 1] : 0;
  }
  function rougeL(cand, ref) {
    const c = cand.split(' '), r = ref.split(' '), l = lcs(c, r);
    return { l, p: l / c.length, r: l / r.length, f: f1of(l / c.length, l / r.length) };
  }
  function bleu(cand, ref, maxOrder) {
    const c = cand.split(' '), r = ref.split(' ');
    const ps = [];
    for (let n = 1; n <= maxOrder; n++) { const v = overlap(c, r, n); ps.push(v.c ? v.o / v.c : 0); }
    const bp = c.length >= r.length ? 1 : Math.exp(1 - r.length / c.length);
    const geo = ps.some(p => p === 0) ? 0 : Math.exp(ps.reduce((a, p) => a + Math.log(p), 0) / maxOrder);
    return { ps, bp, bleu: bp * geo };
  }
  function ppl(probs) {
    const loss = -probs.reduce((a, p) => a + Math.log(p), 0) / probs.length;
    return { loss, ppl: Math.exp(loss) };
  }
  const f3 = x => x === null ? 'undefined (0 / 0)' : x.toFixed(3);

  const core = { metrics, REVIEWS, thr, entities, seqScore, rougeN, rougeL, lcs, bleu, ppl, f3 };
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
  const T = (G, x, y, t, cls, extra) => { const e = svg('text', Object.assign({ x, y, class: cls || 'lbl' }, extra || {}), G); e.textContent = t; return e; };
  const bar = (G, x, y, w, h, c) => svg('rect', { x, y, width: Math.max(0, w), height: h, rx: 2, style: 'fill:var(--' + c + ')' }, G);

  /* 2 x 2 confusion matrix: green cells are right answers, red cells are errors */
  function grid(G, x, y, w, h, v, labels) {
    const cells = [['TP', v[0], 'ok', 0, 0], ['FN', v[1], 'bad', 1, 0], ['FP', v[2], 'bad', 0, 1], ['TN', v[3], 'ok', 1, 1]];
    cells.forEach(c => {
      const cx = x + c[3] * w, cy = y + c[4] * h;
      svg('rect', { x: cx, y: cy, width: w - 2, height: h - 2, rx: 4, class: 'cmc ' + c[2] }, G);
      T(G, cx + (w - 2) / 2, cy + h / 2 + 2, c[0] + ' ' + c[1], 'lbl', { 'text-anchor': 'middle' });
    });
    if (labels) {
      T(G, x - 4, y + h / 2 + 2, 'true +', 'lblm', { 'text-anchor': 'end' });
      T(G, x - 4, y + 1.5 * h + 2, 'true -', 'lblm', { 'text-anchor': 'end' });
      T(G, x + w / 2, y - 5, 'flag +', 'lblm', { 'text-anchor': 'middle' });
      T(G, x + 1.5 * w, y - 5, 'flag -', 'lblm', { 'text-anchor': 'middle' });
    }
  }

  /* ---------- scroll scene: four families of metrics ---------- */
  const K = {
    now: ['signal', 'Blue box: the part working now'],
    rest: ['wbase', 'Grey: not used at this step'],
    ok: ['ok', 'Green: right answers (or a match)'],
    bad: ['bad', 'Red: errors (or no match)']
  };
  const chips = (G, words, good, y) => {
    let x = 8;
    words.forEach((w, i) => {
      const wd = 6 * w.length + 8;
      svg('rect', { x, y, width: wd, height: 14, rx: 4, class: 'cmc ' + (good[i] ? 'ok' : 'bad') }, G);
      T(G, x + wd / 2, y + 10.5, w, 'lblm', { 'text-anchor': 'middle' });
      x += wd + 4;
    });
  };
  const FLOW = {
    nodes: {
      gold: { x: 8, y: 20, w: 84, h: 38, t: 'Reference', s: 'gold labels' },
      pred: { x: 8, y: 92, w: 84, h: 38, t: 'Model output', s: 'predictions' },
      cmp: { x: 106, y: 56, w: 84, h: 38, t: 'Compare', s: 'match rule' },
      cls: { x: 212, y: 4, w: 140, h: 34, t: 'Classification', s: 'P, R, F1' },
      ner: { x: 212, y: 44, w: 140, h: 34, t: 'NER spans', s: 'seqeval F1' },
      ngram: { x: 212, y: 84, w: 140, h: 34, t: 'Generated text', s: 'ROUGE, BLEU' },
      ppl: { x: 212, y: 124, w: 140, h: 34, t: 'Language model', s: 'perplexity' }
    },
    edges: [['gold', 'cmp'], ['pred', 'cmp'], ['cmp', 'cls'], ['cmp', 'ner'], ['cmp', 'ngram'], ['cmp', 'ppl']],
    steps: [
      { on: [], cap: ['every metric compares model output with something', 'the task decides what counts as a match'], count: 'Four <b>families</b> of metrics', key: [['wbase', 'Grey boxes: the parts of an evaluation'], ['wbase', 'Grey lines: what feeds what']] },
      { on: ['gold', 'pred', 'cmp', 'cls'], sub: { cmp: 'one review' }, hot: [['gold', 'cmp', 'w1'], ['pred', 'cmp', 'w1'], ['cmp', 'cls', 'w1']],
        cap: ['100 reviews: TP 40, FN 5, FP 10, TN 45', 'precision 40/50 = 0.8, recall 40/45 = 0.889, F1 = 0.842'], count: 'Accuracy <b>0.85</b>, F1 <b>0.842</b>', key: [K.now, K.ok, K.bad],
        extra: G => grid(G, 8, 134, 50, 20, [40, 5, 10, 45], false) },
      { on: ['cls'], cap: ['5 of 100 reviews are complaints', 'a lazy model always says "no complaint"'], count: 'Accuracy <b>?</b>', key: [K.now, K.rest],
        extra: G => grid(G, 8, 134, 50, 20, ['?', '?', '?', '?'], false) },
      { on: ['cls'], bad: ['cls'], sub: { cls: 'recall 0' }, cap: ['lazy model: TP 0, FN 5, FP 0, TN 95', 'accuracy 0.95, yet recall 0: every complaint is missed'], count: 'Accuracy <b>0.95</b>, recall <b>0</b>', key: [K.bad, K.ok],
        extra: G => grid(G, 8, 134, 50, 20, [0, 5, 0, 95], false) },
      { on: ['cls'], sub: { cls: 'threshold' }, cap: ['10 scored reviews: threshold 0.5 -> 0.75', 'recall 0.8 -> 0.4; precision 0.667 -> 0.667'], count: 'Recall <b>0.8 → 0.4</b>', key: [K.now, ['ok', 'Green dot: right decision at 0.75'], ['bad', 'Red dot: wrong decision at 0.75'], ['signal', 'Blue line: the threshold, 0.75']],
        extra: G => {
          const X = s => 12 + 180 * s;
          svg('line', { x1: X(0), y1: 156, x2: X(1), y2: 156, class: 'axis' }, G);
          REVIEWS.forEach(r => { const right = (r.s >= 0.75 ? 1 : 0) === r.y; svg(r.y ? 'circle' : 'rect', r.y ? { cx: X(r.s), cy: 150, r: 4, class: 'cmd ' + (right ? 'ok' : 'bad') } : { x: X(r.s) - 4, y: 158, width: 8, height: 8, class: 'cmd ' + (right ? 'ok' : 'bad') }, G); });
          svg('line', { x1: X(0.75), y1: 140, x2: X(0.75), y2: 172, class: 'thl' }, G);
        } },
      { on: ['gold', 'pred', 'cmp', 'ner'], sub: { cmp: 'whole entity' }, hot: [['gold', 'cmp', 'w1'], ['pred', 'cmp', 'w1'], ['cmp', 'ner', 'w1']],
        cap: ['gold 5 entities, predicted 5, exact matches 3', 'P = R = F1 = 0.6, but tag accuracy 12/14 = 0.857'], count: 'Entity F1 <b>0.6</b>, tag accuracy <b>0.857</b>', key: [K.now, ['ok', 'Green: entity matched'], ['bad', 'Red: span or type wrong']],
        extra: G => { chips(G, ['Priya Shah', 'Banarasi', 'Surat'], [1, 0, 1], 140); chips(G, ['Ravi Kumar', 'Ahmedabad'], [1, 0], 158); } },
      { on: ['gold', 'pred', 'cmp', 'ngram'], sub: { gold: 'reference', pred: 'candidate', cmp: 'n-gram overlap' }, hot: [['gold', 'cmp', 'w1'], ['pred', 'cmp', 'w1'], ['cmp', 'ngram', 'w1']],
        cap: ['ref: the saree arrived late and torn', 'cand: saree arrived torn and late -> R1 0.909, R2 0.222'], count: 'ROUGE-1 <b>0.909</b>, ROUGE-L <b>0.545</b>', key: [K.now, ['ok', 'Green: candidate word in the reference'], ['bad', 'Red: reference word the candidate missed']],
        extra: G => { chips(G, ['saree', 'arrived', 'torn', 'and', 'late'], [1, 1, 1, 1, 1], 140); chips(G, ['the'], [0], 158); } },
      { on: ['ngram'], sub: { ngram: 'BLEU' }, cap: ['clipped precisions 1, 0.25, 0, 0; BP = e^(1 - 6/5) = 0.8187', 'BLEU-4 = 0 (one zero kills the product); BLEU-2 = 0.409'], count: 'BLEU-4 <b>0</b>, BLEU-2 <b>0.409</b>', key: [K.now, ['w1', 'Blue bars: n-gram precision for n = 1 to 4']],
        extra: G => { [1, 0.25, 0, 0].forEach((p, i) => { bar(G, 30, 140 + i * 9, 150 * p, 7, 'w1'); T(G, 8, 147 + i * 9, 'p' + (i + 1), 'lblm'); }); } },
      { on: ['pred', 'cmp', 'ppl'], sub: { pred: 'token probabilities', cmp: 'no labels needed' }, hot: [['pred', 'cmp', 'w1'], ['cmp', 'ppl', 'w1']],
        cap: ['p = 0.5, 0.25, 0.125, 0.5 -> mean loss (7/4) ln 2 = 1.213', 'perplexity = e^1.213 = 2^(7/4) = 3.364'], count: 'Perplexity <b>3.364</b>', key: [K.now, ['w2', 'Orange bars: probability of each true next token']],
        extra: G => { [0.5, 0.25, 0.125, 0.5].forEach((p, i) => { bar(G, 30, 140 + i * 9, 150 * p, 7, 'w2'); T(G, 8, 147 + i * 9, 't' + (i + 1), 'lblm'); }); } },
      { on: ['cls', 'ner', 'ngram', 'ppl'], good: ['cls', 'ner', 'ngram', 'ppl'], cap: ['sentiment: F1 (macro if classes differ in size); NER: seqeval', 'summary: ROUGE; translation: BLEU; LM: perplexity'], count: 'Pick the metric that fits the <b>task</b>', key: [K.ok, K.rest] }
    ]
  };
  flowScene('fam', FLOW);

  /* ---------- lab 1: confusion-matrix calculator ---------- */
  const PRESET = { meera: [40, 10, 5, 45], lazy: [0, 0, 5, 95], eager: [45, 30, 0, 25], strict: [20, 1, 25, 54] };
  const LC = $('#lab-cm');
  if (LC) {
    const S = $('#cm-svg');
    const ids = ['cm-tp', 'cm-fp', 'cm-fn', 'cm-tn'];
    const get = () => ids.map(i => Math.max(0, Math.floor(+$('#' + i).value || 0)));
    const draw = () => {
      const [tp, fp, fn, tn] = get();
      const m = metrics(tp, fp, fn, tn);
      while (S.firstChild) S.removeChild(S.firstChild);
      grid(S, 50, 26, 50, 40, [tp, fn, fp, tn], true);
      [['accuracy', m.acc], ['precision', m.p], ['recall', m.r], ['F1', m.f1]].forEach((b, i) => {
        const y = 22 + i * 22;
        T(S, 160, y + 8, b[0], 'lblm');
        svg('rect', { x: 216, y, width: 132, height: 10, rx: 2, class: 'track' }, S);
        bar(S, 216, y, 132 * (b[1] || 0), 10, 'w1');
        T(S, 216, y + 20, f3(b[1]), 'lblm');
      });
      $('#cm-key').innerHTML = keyHTML([['ok', 'Green cells: right answers (TP, TN)'], ['bad', 'Red cells: errors (FN missed, FP false alarm)'], ['w1', 'Blue bars: the four metrics, 0 to 1']]);
      $('#cm-n').textContent = m.n;
      $('#cm-acc').textContent = f3(m.acc);
      $('#cm-p').textContent = f3(m.p);
      $('#cm-r').textContent = f3(m.r);
      $('#cm-f1').textContent = f3(m.f1);
      const v = $('#cm-verdict');
      if (!m.n) { v.className = 'verdict wait'; v.textContent = 'Enter some counts.'; }
      else if (tp + fn > 0 && tp === 0) { v.className = 'verdict bad'; v.textContent = 'Accuracy ' + f3(m.acc) + ' hides the problem: recall is 0, so every complaint is missed.'; }
      else if (m.f1 !== null && m.f1 >= 0.8) { v.className = 'verdict ok'; v.textContent = 'Balanced: F1 ' + f3(m.f1) + ', with precision and recall both reported.'; }
      else if (m.p !== null && m.r !== null && Math.abs(m.p - m.r) >= 0.3) { v.className = 'verdict wait'; v.textContent = (m.p > m.r ? 'Careful but misses many complaints' : 'Catches most complaints but raises many false alarms') + ': precision ' + f3(m.p) + ', recall ' + f3(m.r) + '.'; }
      else { v.className = 'verdict wait'; v.textContent = 'F1 ' + f3(m.f1) + ': room to improve.'; }
      return m;
    };
    ids.forEach(i => $('#' + i).addEventListener('input', () => { pre(''); draw(); }));
    const set = v => { ids.forEach((i, k) => { $('#' + i).value = v[k]; }); return draw(); };
    const pre = seg($('#cm-pre'), v => { if (PRESET[v]) set(PRESET[v]); });
    pre('meera');
    PG.labCM = (tp, fp, fn, tn) => { pre(''); return set([tp, fp, fn, tn]); };
    PG.labPreset = k => { pre(k); return draw(); };
  }

  /* ---------- lab 2: threshold slider ---------- */
  const LT = $('#lab-th');
  if (LT) {
    const S = $('#th-svg');
    const list = $('#th-list');
    const draw = () => {
      const t = +$('#th-t').value;
      const r = thr(t);
      $('#th-tv').textContent = r.t.toFixed(2);
      while (S.firstChild) S.removeChild(S.firstChild);
      const X = s => 20 + 320 * s;
      svg('line', { x1: X(0), y1: 60, x2: X(1), y2: 60, class: 'axis' }, S);
      [0, 0.25, 0.5, 0.75, 1].forEach(s => T(S, X(s), 104, String(s), 'lblm', { 'text-anchor': 'middle' }));
      T(S, 20, 14, 'complaints (circles)', 'lblm'); T(S, 20, 98, 'not complaints (squares)', 'lblm');
      svg('rect', { x: X(r.t), y: 20, width: X(1) - X(r.t), height: 70, class: 'flag' }, S);
      REVIEWS.forEach((x, i) => {
        const right = r.pred[i] === x.y, c = 'cmd ' + (right ? 'ok' : 'bad');
        if (x.y) svg('circle', { cx: X(x.s), cy: 40, r: 6, class: c }, S);
        else svg('rect', { x: X(x.s) - 6, y: 70, width: 12, height: 12, class: c }, S);
      });
      svg('line', { x1: X(r.t), y1: 20, x2: X(r.t), y2: 90, class: 'thl' }, S);
      T(S, X(r.t) + 4, 30, 'flag', 'lblm');
      $('#th-key').innerHTML = keyHTML([['ok', 'Green: the decision is right'], ['bad', 'Red: the decision is wrong'], ['signal', 'Blue line: the threshold; shaded side is flagged'], ['wbase', 'Circle: a real complaint; square: not a complaint']]);
      ['tp', 'fp', 'fn', 'tn'].forEach(k => { $('#th-' + k).textContent = r[k]; });
      $('#th-p').textContent = f3(r.p); $('#th-r').textContent = f3(r.r); $('#th-f1').textContent = f3(r.f1); $('#th-acc').textContent = f3(r.acc);
      list.innerHTML = REVIEWS.map((x, i) => '<tr class="' + (r.pred[i] === x.y ? 'ok' : 'bad') + '"><td>' + esc(x.t) + '</td><td class="mono">' + x.s.toFixed(2) + '</td><td>' + (x.y ? 'complaint' : 'fine') + '</td><td>' + (r.pred[i] ? 'flag' : 'leave') + '</td></tr>').join('');
      const v = $('#th-verdict');
      if (r.r === 1) { v.className = 'verdict wait'; v.textContent = 'Every complaint caught, but ' + r.fp + ' false alarm' + (r.fp === 1 ? '' : 's') + ': precision ' + f3(r.p) + '.'; }
      else if (r.p === null) { v.className = 'verdict bad'; v.textContent = 'Nothing is flagged: recall 0, every complaint missed.'; }
      else if (r.fp === 0) { v.className = 'verdict wait'; v.textContent = 'No false alarms, but ' + r.fn + ' complaint' + (r.fn === 1 ? '' : 's') + ' missed: recall ' + f3(r.r) + '.'; }
      else { v.className = r.f1 >= 0.7 ? 'verdict ok' : 'verdict wait'; v.textContent = 'Precision ' + f3(r.p) + ', recall ' + f3(r.r) + ', F1 ' + f3(r.f1) + '.'; }
      return r;
    };
    $('#th-t').addEventListener('input', draw);
    draw();
    PG.labThr = t => { $('#th-t').value = t; return draw(); };
  }

  window.PracticalPage = PG;
})();
