/* Practical 2.1: dataset preparation and preprocessing.
   Model: a 20-review split toy that follows datasets.train_test_split, and a padding toy for one batch.
   Page: the pipeline scroll scene and the two labs. Uses Cls and Path. */
(function () {
  'use strict';

  /* =================== the model (no DOM; the verifier loads this file in node) =================== */
  const N = 20;
  const LABELS = Array.from({ length: N }, (_, i) => (i < N / 2 ? 0 : 1)); /* sorted, like IMDb train */
  const LENGTHS = [12, 30, 7, 19];

  /* Park-Miller generator: exact in double precision */
  function rng(seed) {
    let s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647);
  }
  function perm(n, seed) {
    const a = Array.from({ length: n }, (_, i) => i), r = rng(seed);
    for (let i = n - 1; i > 0; i--) { const j = r() % (i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  const nValOf = pct => Math.floor((N * pct + 99) / 100); /* ceil(N * pct / 100) in integers */

  /* returns validation and train index lists and the label counts */
  function split(pct, shuffle, strat) {
    if (strat) shuffle = true;
    const nVal = nValOf(pct);
    let val = [];
    if (!shuffle) {
      val = Array.from({ length: nVal }, (_, k) => N - nVal + k);
    } else if (!strat) {
      val = perm(N, 42).slice(0, nVal);
    } else {
      const p = perm(N, 42);
      const n0count = LABELS.filter(y => y === 0).length;
      const n0 = Math.floor(nVal * n0count / N + 0.5), n1 = nVal - n0;
      val = p.filter(i => LABELS[i] === 0).slice(0, n0).concat(p.filter(i => LABELS[i] === 1).slice(0, n1));
    }
    const inVal = new Set(val);
    const order = shuffle ? perm(N, 42) : Array.from({ length: N }, (_, i) => i);
    const train = order.filter(i => !inVal.has(i));
    val = order.filter(i => inVal.has(i));
    const pos = l => l.filter(i => LABELS[i] === 1).length;
    return { shuffle, strat: !!strat, nVal, val, train, posVal: pos(val), posTrain: pos(train) };
  }

  /* one batch: truncate to M, then pad to the longest row (dyn) or to M */
  function pad(lengths, M, dyn) {
    const kept = lengths.map(L => Math.min(L, M));
    const width = dyn ? Math.max.apply(null, kept) : M;
    const real = kept.reduce((a, b) => a + b, 0);
    const pads = lengths.length * width - real;
    const lost = lengths.reduce((a, L) => a + Math.max(0, L - M), 0);
    return { kept, width, real, pads, lost, eff: real / (lengths.length * width) };
  }

  const core = { N, LABELS, LENGTHS, rng, perm, split, pad, nValOf };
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
        const p = Math.abs(y1 - y2) < 1 ? 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 :
          (b.x <= a.x ? 'M' + (a.x + a.w / 2) + ' ' + (a.y + a.h) + ' L' + (a.x + a.w / 2) + ' ' + (a.y + a.h + 9) + ' L' + (b.x + b.w / 2) + ' ' + (a.y + a.h + 9) + ' L' + (b.x + b.w / 2) + ' ' + b.y :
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
  const pct1 = x => (100 * x).toFixed(1) + '%';

  /* ---------- scroll scene: the pipeline ---------- */
  const T = (G, x, y, t, cls, extra) => { const e = svg('text', Object.assign({ x, y, class: cls || 'lbl' }, extra || {}), G); e.textContent = t; return e; };
  const bar = (G, x, y, w, h, c) => svg('rect', { x, y, width: Math.max(0, w), height: h, rx: 2, style: 'fill:var(--' + c + ')' }, G);
  const K = {
    now: ['signal', 'Blue box and arrow: the step running now'],
    rest: ['wbase', 'Grey: steps not running now'],
    ok: ['ok', 'Green box: checked and right'],
    bad: ['bad', 'Red box: a problem found here'],
    neg: ['w2', 'Orange bar: negative reviews (label 0)'],
    pos: ['w1', 'Blue bar: positive reviews (label 1)']
  };
  const twoBars = (a, b, la, lb) => G => {
    const tot = a + b;
    bar(G, 8, 148, 344 * a / tot, 12, 'w2'); bar(G, 8 + 344 * a / tot, 148, 344 * b / tot, 12, 'w1');
    T(G, 8, 172, la, 'lblm'); T(G, 352, 172, lb, 'lblm', { 'text-anchor': 'end' });
  };
  const FLOW = {
    nodes: {
      hub: { x: 8, y: 20, w: 76, h: 38, t: 'Hub', s: 'stanfordnlp/imdb' },
      load: { x: 93, y: 20, w: 76, h: 38, t: 'Load', s: 'DatasetDict' },
      look: { x: 178, y: 20, w: 76, h: 38, t: 'Look', s: 'counts, lengths' },
      clean: { x: 263, y: 20, w: 89, h: 38, t: 'Clean', s: 'tags, dups' },
      split: { x: 8, y: 96, w: 76, h: 38, t: 'Split', s: '80 / 20' },
      tok: { x: 93, y: 96, w: 76, h: 38, t: 'Tokenize', s: 'map, 256' },
      coll: { x: 178, y: 96, w: 76, h: 38, t: 'Collate', s: 'pad per batch' },
      save: { x: 263, y: 96, w: 89, h: 38, t: 'Save', s: 'save_to_disk' }
    },
    edges: [['hub', 'load'], ['load', 'look'], ['look', 'clean'], ['clean', 'split'], ['split', 'tok'], ['tok', 'coll'], ['coll', 'save']],
    steps: [
      { on: ['hub'], cap: ['train 25,000 · test 25,000 · unsupervised 50,000', 'labels: 0 = neg, 1 = pos (unsupervised: -1)'], count: 'Source: <b>100,000</b> reviews, 50,000 labelled', key: [K.now, K.rest],
        extra: twoBars(25000, 25000, 'train 25,000', 'test 25,000') },
      { on: ['load'], hot: [['hub', 'load', 'w1']], cap: ['load_dataset("stanfordnlp/imdb")', 'Arrow tables in a cache folder, read from disk'], count: 'A <b>DatasetDict</b> of 3 splits', key: [K.now, K.rest] },
      { on: ['look'], hot: [['load', 'look', 'w1']], cap: ['Counter(train labels) = {0: 12500, 1: 12500}', 'mean length a little over 200 words; many <br /> tags'], count: 'Balanced: <b>12,500 / 12,500</b>', key: [K.now, K.neg, K.pos],
        extra: twoBars(12500, 12500, 'negative 12,500', 'positive 12,500') },
      { on: ['look'], bad: ['look'], sub: { look: 'first 2,000 rows' }, cap: ['train.select(range(2000)) without shuffle', 'Counter = {0: 2000}: every row is negative'], count: 'First 2,000 rows: <b style="color:var(--bad)">0 positive</b>', key: [K.bad, K.neg, K.pos],
        extra: twoBars(2000, 0.0001, 'negative 2,000', 'positive 0') },
      { on: ['clean'], good: ['clean'], hot: [['look', 'clean', 'w1']], sub: { clean: '10 -> 7' }, cap: ['remove HTML, links, extra spaces', 'drop rows < 3 words and duplicates; keep stop words'], count: "Meera's reviews: <b>10 → 7</b>", key: [K.ok, K.neg, K.pos],
        extra: twoBars(4, 3, '4 negative', '3 positive') },
      { on: ['split'], good: ['split'], hot: [['clean', 'split', 'w1']], sub: { split: '1,600 / 400' }, cap: ['shuffle(seed=42) -> select 2,000 -> split 20%', 'stratified: both parts about half positive'], count: 'Train <b>1,600</b> · validation <b>400</b> · test 500', key: [K.ok, K.neg, K.pos],
        extra: G => { bar(G, 8, 148, 344 * 0.8, 12, 'wbase'); bar(G, 8 + 344 * 0.8, 148, 344 * 0.2, 12, 'signal'); T(G, 8, 172, 'train 1,600 (80%)', 'lblm'); T(G, 352, 172, 'validation 400', 'lblm', { 'text-anchor': 'end' }); } },
      { on: ['tok'], hot: [['split', 'tok', 'w1']], cap: ['tokenizer(text, truncation=True, max_length=256)', 'columns: label, input_ids, attention_mask'], count: 'Each row keeps <b>its own length</b> (at most 256)', key: [K.now, K.rest] },
      { on: ['coll'], hot: [['tok', 'coll', 'w1']], cap: ['DataCollatorWithPadding: pad to the longest in the batch', 'lengths 12, 30, 7, 19 -> shape 4 x 30, 52 pads'], count: 'Batch <b>4 × 30</b>, mask 0 on pads', key: [K.now, ['w1', 'Blue: real tokens'], ['wbase', 'Grey: [PAD] tokens']],
        extra: G => { LENGTHS.forEach((L, r) => { bar(G, 8, 144 + r * 7, 344 * L / 30, 5, 'w1'); bar(G, 8 + 344 * L / 30, 144 + r * 7, 344 * (30 - L) / 30, 5, 'wbase'); }); } },
      { on: ['save'], good: ['save'], hot: [['coll', 'save', 'w1']], cap: ['tokenized.save_to_disk("data/imdb_tok")', 'Practical 2.2 starts with load_from_disk'], count: 'Saved: <b>3 splits</b>, ready for 2.2', key: [K.ok, K.rest] }
    ]
  };
  flowScene('pipe', FLOW);

  /* ---------- lab: split 20 sorted reviews ---------- */
  const SL = $('#lab-split');
  if (SL) {
    const st = { pct: 20, shuf: 0, strat: 0 };
    const S = $('#sp-svg');
    let pickShuf = null, pickStrat = null;
    const draw = () => {
      const r = split(st.pct, !!st.shuf, !!st.strat);
      if (r.shuffle !== !!st.shuf) { st.shuf = 1; if (pickShuf) pickShuf('1'); return; }
      while (S.firstChild) S.removeChild(S.firstChild);
      const row = (list, y, name) => {
        T(S, 6, y + 10, name, 'lbl');
        T(S, 6, y + 22, list.length + ' rows', 'lblm');
        list.forEach((i, k) => {
          svg('rect', { x: 74 + k * 15.4, y, width: 13, height: 24, rx: 3, class: 'sq', style: 'fill:var(--' + (LABELS[i] ? 'w1' : 'w2') + ')' }, S);
          T(S, 74 + k * 15.4 + 6.5, y + 34, String(i + 1), 'lblm', { 'text-anchor': 'middle' });
        });
      };
      row(r.train, 10, 'Train');
      row(r.val, 66, 'Validation');
      $('#sp-pv').textContent = st.pct + '%';
      $('#sp-nt').textContent = r.train.length;
      $('#sp-nv').textContent = r.nVal;
      $('#sp-pt').textContent = r.posTrain + ' of ' + r.train.length;
      $('#sp-pvv').textContent = r.posVal + ' of ' + r.nVal;
      $('#sp-key').innerHTML = keyHTML([['w2', 'Orange: negative review (label 0)'], ['w1', 'Blue: positive review (label 1)'], ['wbase', 'Numbers: position in the sorted pile']]);
      const share = r.posVal / r.nVal;
      const v = $('#sp-verdict');
      if (r.posVal === 0 || r.posVal === r.nVal) {
        v.className = 'verdict bad';
        v.textContent = 'Validation has only ' + (r.posVal ? 'positive' : 'negative') + ' reviews. Its accuracy says nothing about the other label.';
      } else if (Math.abs(share - r.posTrain / r.train.length) > 0.2) {
        v.className = 'verdict bad';
        v.textContent = 'The two parts have very different label shares (' + pct1(share) + ' against ' + pct1(r.posTrain / r.train.length) + ' positive).';
      } else {
        v.className = 'verdict ok';
        v.textContent = 'Both parts hold both labels in similar shares: ' + pct1(share) + ' positive in validation, ' + pct1(r.posTrain / r.train.length) + ' in train.';
      }
      return r;
    };
    $('#sp-p').addEventListener('input', () => { st.pct = +$('#sp-p').value; draw(); });
    pickShuf = seg($('#sp-shuf'), v => { st.shuf = +v; if (!st.shuf && st.strat) { st.strat = 0; pickStrat('0'); return; } draw(); });
    pickStrat = seg($('#sp-strat'), v => { st.strat = +v; if (st.strat && !st.shuf) { st.shuf = 1; pickShuf('1'); return; } draw(); });
    pickShuf('0'); pickStrat('0');
    PG.labSplit = (pct, shuf, strat) => { $('#sp-p').value = pct; st.pct = pct; pickShuf(shuf ? '1' : '0'); pickStrat(strat ? '1' : '0'); return split(st.pct, !!st.shuf, !!st.strat); };
  }

  /* ---------- lab: pad one batch ---------- */
  const PL = $('#lab-pad');
  if (PL) {
    const st = { dyn: true, M: 128 };
    const S = $('#pd-svg');
    const draw = () => {
      const r = pad(LENGTHS, st.M, st.dyn);
      while (S.firstChild) S.removeChild(S.firstChild);
      const x0 = 84, W = 240, pitch = W / r.width;
      LENGTHS.forEach((L, i) => {
        const y = 10 + i * 26;
        T(S, 6, y + 12, 'Review ' + (i + 1), 'lbl');
        T(S, 6, y + 22, L + ' tokens', 'lblm');
        bar(S, x0, y + 2, pitch * r.kept[i], 16, 'w1');
        bar(S, x0 + pitch * r.kept[i], y + 2, pitch * (r.width - r.kept[i]), 16, 'wbase').setAttribute('opacity', '0.35');
        if (L > st.M) T(S, x0 + W + 4, y + 14, (L - st.M) + ' cut', 'lost');
      });
      $('#pd-mv').textContent = st.M;
      $('#pd-shape').textContent = '4 × ' + r.width;
      $('#pd-pads').textContent = r.pads;
      $('#pd-lost').textContent = r.lost;
      $('#pd-lost').style.color = r.lost ? 'var(--bad)' : '';
      $('#pd-eff').textContent = pct1(r.eff);
      $('#pd-key').innerHTML = keyHTML([['w1', 'Blue: real tokens'], ['wbase', 'Grey: [PAD] tokens, mask 0'], ['bad', 'Red number: tokens cut off and lost']]);
      const v = $('#pd-verdict');
      if (r.lost) { v.className = 'verdict bad'; v.textContent = r.lost + ' tokens are cut off: the model never sees the ends of those reviews.'; }
      else if (r.eff < 0.3) { v.className = 'verdict wait'; v.textContent = 'No text lost, but ' + pct1(1 - r.eff) + ' of the tensor is padding: memory and time spent on nothing.'; }
      else { v.className = 'verdict ok'; v.textContent = 'No text lost, and only ' + r.pads + ' pad tokens.'; }
      return r;
    };
    const pickMode = seg($('#pd-mode'), v => { st.dyn = v === 'dyn'; draw(); });
    $('#pd-m').addEventListener('input', () => { st.M = +$('#pd-m').value; draw(); });
    pickMode('dyn');
    PG.labPad = (mode, M) => { $('#pd-m').value = M; st.M = M; pickMode(mode); return pad(LENGTHS, st.M, st.dyn); };
  }

  window.PracticalPage = PG;
})();
