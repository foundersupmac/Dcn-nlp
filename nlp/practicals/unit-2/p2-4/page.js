/* Practical 2.4: LoRA with the PEFT library.
   Model: LoRA counts r × (d + k) for DistilBERT's matrices, the trainable count and share as PEFT prints them,
   training memory (16 bytes per trained weight, 4 per frozen), the adapter file size, and the 2 × 2 merge toy.
   Page: the LoRA scroll scene, the LoRA calculator and the merge checker. Uses Cls and Path. */
(function () {
  'use strict';

  /* =================== the model (no DOM; the verifier loads this file in node) =================== */
  const L = 6;
  const BASE = 66955010, PRE = 590592, CLS = 1538, HEAD = PRE + CLS;          /* DistilBERT with a 2-class head */
  const MATS = { q_lin: [768, 768], k_lin: [768, 768], v_lin: [768, 768], out_lin: [768, 768], lin1: [768, 3072], lin2: [3072, 768] };
  const SETS = { qv: ['q_lin', 'v_lin'], qkvo: ['q_lin', 'k_lin', 'v_lin', 'out_lin'], all: ['q_lin', 'k_lin', 'v_lin', 'out_lin', 'lin1', 'lin2'] };
  const perMatrix = (r, d, k) => r * (d + k);
  const lora = (r, targets) => L * targets.reduce((a, t) => a + perMatrix(r, MATS[t][0], MATS[t][1]), 0);
  /* head: 'both' = pre_classifier and classifier in modules_to_save; 'cls' = classifier only */
  function plan(r, set, head) {
    const lo = lora(r, SETS[set]), h = head === 'cls' ? CLS : HEAD;
    const trainable = lo + h, all = BASE + trainable;                         /* PEFT also counts the frozen original head */
    return { lora: lo, head: h, trainable, all, share: 100 * trainable / all, mem: 4 * BASE + 16 * trainable, full: 16 * BASE, file: 4 * trainable };
  }
  /* the 2 × 2 toy: W = I, A = [1, 2] (1 × 2), B = [0.5, 0.25]ᵀ (2 × 1), r = 1, scale s = α / r */
  const W0 = [[1, 0], [0, 1]], A0 = [1, 2], B0 = [0.5, 0.25];
  function merge(s, x) {
    const BA = B0.map(b => A0.map(a => b * a));
    const Wp = W0.map((row, i) => row.map((w, j) => w + s * BA[i][j]));
    const ax = A0[0] * x[0] + A0[1] * x[1];
    const wx = W0.map(row => row[0] * x[0] + row[1] * x[1]);
    const two = wx.map((v, i) => v + s * B0[i] * ax);
    const one = Wp.map(row => row[0] * x[0] + row[1] * x[1]);
    return { BA, Wp, ax, wx, two, one };
  }
  const num = v => { const t = Math.round(v * 1000) / 1000; return (t < 0 ? '−' : '') + String(Math.abs(t)); };
  const vec = v => '[' + v.map(num).join(', ') + ']';
  const mat = m => '[' + m.map(vec).join(', ') + ']';

  const core = { L, BASE, PRE, CLS, HEAD, MATS, SETS, perMatrix, lora, plan, merge, num, vec, mat };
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
  const gb = b => (b / 1e9).toFixed(2) + ' GB', mb = b => (b / 1e6).toFixed(2) + ' MB';

  /* ---------- scroll scene: LoRA inside one layer, then the whole model ---------- */
  const SC = $('#lora');
  if (SC) {
    const S = $('#lora-svg');
    const K = {
      train: ['signal', 'Blue square: weights that train (slopes and Adam)'],
      frozen: ['wbase', 'Grey square: W frozen (no slopes)'],
      A: ['w2', 'Orange strip: A, 8 × 768, trains'],
      B: ['w3', 'Purple strip: B, 768 × 8, trains'],
      Bz: ['w3', 'Dashed purple: B is all zeros at the start', 1]
    };
    const square = (cls, label) => { svg('rect', { x: 20, y: 24, width: 110, height: 110, rx: 4, class: 'wsq ' + cls }, S); T(S, 20, 148, label, 'lblm'); };
    const strips = (bz, la, lb) => {
      svg('rect', { x: 146, y: 24, width: 10, height: 110, rx: 2, class: 'stripB' + (bz ? ' zero' : '') }, S);
      svg('rect', { x: 168, y: 24, width: 110, height: 10, rx: 2, class: 'stripA' }, S);
      T(S, 164, 90, lb, 'lblm'); T(S, 168, 48, la, 'lblm');
    };
    const cap = (a, b) => { T(S, 8, 182, a, 'cap'); if (b) T(S, 8, 196, b, 'capm'); };
    const hbars = (rows, max) => rows.forEach((r, i) => {
      const y = 40 + i * 34;
      T(S, 20, y - 4, r[0], 'lblm');
      svg('rect', { x: 20, y, width: 320, height: 14, rx: 2, class: 'track' }, S);
      bar(S, 20, y, 320 * r[1] / max, 14, r[2]);
      T(S, 340, y - 4, r[3], 'lblm', { 'text-anchor': 'end' });
    });
    const STEPS = [
      () => { square('train', 'W, 768 × 768: 589,824 weights'); cap('full fine-tuning (Practical 2.2): every weight trains', 'all 66,955,010 get a slope and two Adam averages'); return ['<b>66,955,010</b> weights train', [K.train]]; },
      () => { square('frozen', 'W, 768 × 768: frozen'); cap('LoRA freezes W: requires_grad = False', 'no slope, no Adam averages, 4 bytes each'); return ['W <b>frozen</b>', [K.frozen]]; },
      () => { square('frozen', 'W frozen'); strips(false, 'A: 8 × 768', 'B'); cap('beside W: A (8 × 768) and B (768 × 8)', 'B × A is 768 × 768, but of rank at most 8'); return ['Two thin strips, <b>r = 8</b>', [K.frozen, K.A, K.B]]; },
      () => { square('frozen', 'W frozen'); strips(false, 'A: ? weights', 'B: ?'); cap('how many weights in A and B together?', 'd = k = 768, r = 8'); return ['A + B = <b>?</b>', [K.frozen, K.A, K.B]]; },
      () => { square('frozen', 'W frozen: 589,824'); strips(false, 'A: 8 × 768 = 6,144', 'B: 6,144'); cap('r × (d + k) = 8 × (768 + 768) = 12,288', '12,288 / 589,824 = 2.1% of W'); return ['<b>12,288</b> LoRA weights', [K.frozen, K.A, K.B]]; },
      () => { square('frozen', 'W frozen'); strips(true, 'A: random', 'B = 0'); cap('A random, B all zeros: B A = 0', 'first step: exactly the pre-trained model'); return ['Start: <b>ΔW = 0</b>', [K.frozen, K.A, K.Bz]]; },
      () => {
        T(S, 8, 66, 'x', 'lbl'); T(S, 8, 116, 'x', 'lbl');
        svg('path', { d: 'M20 62 L120 62', class: 'link wb' }, S); svg('rect', { x: 120, y: 48, width: 70, height: 28, rx: 6, class: 'wsq frozen' }, S); T(S, 155, 66, 'W x', 'lbl', { 'text-anchor': 'middle' });
        svg('path', { d: 'M20 112 L60 112', class: 'link w2' }, S); svg('rect', { x: 60, y: 104, width: 40, height: 16, rx: 3, class: 'stripA' }, S); T(S, 80, 98, 'A x: 8 numbers', 'lblm', { 'text-anchor': 'middle' });
        svg('path', { d: 'M100 112 L130 112', class: 'link w3' }, S); svg('rect', { x: 130, y: 96, width: 12, height: 32, rx: 2, class: 'stripB' }, S);
        svg('path', { d: 'M142 112 L200 112', class: 'link w3' }, S); T(S, 172, 108, '× 2', 'lbl', { 'text-anchor': 'middle' });
        svg('path', { d: 'M190 62 L240 62 L240 82', class: 'link wb' }, S); svg('path', { d: 'M200 112 L240 112 L240 96', class: 'link w3' }, S);
        svg('circle', { cx: 240, cy: 89, r: 8, class: 'wsq frozen' }, S); T(S, 240, 93, '+', 'lbl', { 'text-anchor': 'middle' });
        svg('path', { d: 'M248 89 L300 89', class: 'link w1' }, S); T(S, 306, 93, 'h', 'lbl');
        cap('h = W x + (α / r) B A x, with α / r = 16 / 8 = 2', 'grey path frozen; only the lower path learns');
        return ['Two paths, <b>one</b> learns', [['wbase', 'Grey line: frozen path W x'], ['w2', 'Orange: A squeezes x to 8 numbers'], ['w3', 'Purple: B expands back, times 2'], ['w1', 'Blue: the sum h']]];
      },
      () => {
        for (let i = 0; i < 6; i++) {
          const y = 22 + i * 22;
          svg('rect', { x: 60, y, width: 280, height: 16, rx: 3, class: 'wsq frozen' }, S);
          T(S, 8, y + 12, 'layer ' + (i + 1), 'lblm');
          svg('rect', { x: 90, y: y + 3, width: 40, height: 10, rx: 2, class: 'stripA' }, S); T(S, 110, y + 11, 'q', 'lblm', { 'text-anchor': 'middle' });
          svg('rect', { x: 150, y: y + 3, width: 40, height: 10, rx: 2, class: 'stripB' }, S); T(S, 170, y + 11, 'v', 'lblm', { 'text-anchor': 'middle' });
        }
        cap('target_modules = ["q_lin", "v_lin"] in 6 layers', '12 pairs × 12,288 = 147,456 LoRA weights');
        return ['<b>147,456</b> LoRA weights', [['wbase', 'Grey: frozen layer'], ['w2', 'Orange: LoRA pair on q_lin'], ['w3', 'Purple: LoRA pair on v_lin']]];
      },
      () => {
        hbars([['LoRA matrices', 147456, 'w2', '147,456'], ['head (modules_to_save)', 592130, 'w1', '592,130'], ['trainable in all', 739586, 'signal', '739,586']], 739586);
        cap('trainable 739,586 of 67,694,596 (PEFT count)', 'trainable% = 1.0925, about 1.1%');
        return ['<b>739,586</b> trainable (1.09%)', [['w2', 'Orange bar: LoRA matrices'], ['w1', 'Blue bar: the head, trained in full'], ['signal', 'Dark blue bar: all trainable weights']]];
      },
      () => {
        hbars([['full fine-tuning: 66,955,010 × 16 bytes', 1071280160, 'w1', '1.07 GB'], ['LoRA: 66,955,010 × 4 + 739,586 × 16', 279653416, 'w2', '0.28 GB']], 1071280160);
        cap('weights, slopes and Adam averages; no activations', 'activations come on top for both methods');
        return ['<b>1.07 GB → 0.28 GB</b>', [['w1', 'Blue bar: full fine-tuning'], ['w2', 'Orange bar: LoRA']]];
      },
      () => {
        hbars([['model.safetensors (full model)', 267820040, 'w1', '267.8 MB'], ['adapter_model.safetensors', 2958344, 'w2', '2.96 MB']], 267820040);
        cap('save_pretrained writes only the trained weights', '739,586 × 4 bytes = 2,958,344 bytes, about 90 times smaller');
        return ['A <b>2.96 MB</b> adapter', [['w1', 'Blue bar: the full model file'], ['w2', 'Orange bar: the adapter file']]];
      },
      () => {
        square('merged', 'W′ = W + 2 B A, 768 × 768');
        T(S, 150, 70, 'merge_and_unload()', 'lbl'); T(S, 150, 86, 'LoRA layers removed', 'lblm'); T(S, 150, 100, 'trained head copy kept', 'lblm');
        cap('a plain DistilBERT again: 66,955,010 weights', 'no extra weights and no extra time per review');
        return ['Merged: <b>66,955,010</b> weights', [['ok', 'Green square: W′, the merged matrix, works as before']]];
      }
    ];
    const draw = i => {
      while (S.firstChild) S.removeChild(S.firstChild);
      const r = (STEPS[i] || STEPS[0])();
      $('#lora-count').innerHTML = r[0];
      $('#lora-key').innerHTML = keyHTML(r[1]);
    };
    draw(0);
    Path.scrolly(SC, draw);
  }

  /* ---------- lab 1: LoRA calculator ---------- */
  const LB = $('#lab-lora');
  if (LB) {
    const st = { r: 8, set: 'qv', head: 'both' };
    const S = $('#lo-svg');
    const draw = () => {
      const p = plan(st.r, st.set, st.head);
      while (S.firstChild) S.removeChild(S.firstChild);
      const rows = [['trainable: full fine-tuning', 1, 'w1', comma(BASE)], ['trainable: LoRA', p.trainable / BASE, 'w2', comma(p.trainable)],
        ['memory: full fine-tuning', 1, 'w1', gb(p.full)], ['memory: LoRA', p.mem / p.full, 'w2', gb(p.mem)]];
      rows.forEach((r, i) => {
        const y = 16 + i * 28 + (i > 1 ? 6 : 0);
        T(S, 20, y - 3, r[0], 'lblm');
        svg('rect', { x: 20, y, width: 320, height: 12, rx: 2, class: 'track' }, S);
        bar(S, 20, y, 320 * r[1], 12, r[2]);
        T(S, 340, y - 3, r[3], 'lblm', { 'text-anchor': 'end' });
      });
      $('#lo-key').innerHTML = keyHTML([['w1', 'Blue bars: full fine-tuning'], ['w2', 'Orange bars: LoRA with your settings']]);
      $('#lo-lora').textContent = comma(p.lora);
      $('#lo-train').textContent = comma(p.trainable);
      $('#lo-share').textContent = p.share.toFixed(4) + '%';
      $('#lo-mem').textContent = gb(p.mem);
      $('#lo-file').textContent = mb(p.file);
      const v = $('#lo-verdict');
      if (st.head === 'cls') { v.className = 'verdict bad'; v.textContent = 'pre_classifier is new and random, and now it is frozen too: accuracy suffers. Put it in modules_to_save.'; }
      else if (p.share <= 2) { v.className = 'verdict ok'; v.textContent = comma(p.trainable) + ' weights train (' + p.share.toFixed(2) + '%). The adapter file is ' + mb(p.file) + '.'; }
      else { v.className = 'verdict wait'; v.textContent = 'Bigger: ' + p.share.toFixed(2) + '% train. Still ' + Math.round(BASE / p.trainable) + ' times fewer than full fine-tuning; check that accuracy really improves.'; }
      return p;
    };
    const pr = seg($('#lo-r'), v => { st.r = +v; draw(); });
    const pt = seg($('#lo-t'), v => { st.set = v; draw(); });
    const ph = seg($('#lo-h'), v => { st.head = v; draw(); });
    pr('8'); pt('qv'); ph('both');
    PG.labLora = (r, set, head) => { pr(String(r)); pt(set); ph(head); return draw(); };
  }

  /* ---------- lab 2: merge checker ---------- */
  const LM = $('#lab-merge');
  if (LM) {
    const st = { s: 2, x: [1, 1] };
    const draw = () => {
      const m = merge(st.s, st.x);
      $('#mg-w').textContent = mat(m.Wp);
      $('#mg-two').textContent = vec(m.wx) + ' + ' + num(st.s) + ' × ' + num(m.ax) + ' × [0.5, 0.25] = ' + vec(m.two);
      $('#mg-one').textContent = vec(m.one);
      const same = m.two.every((v, i) => Math.abs(v - m.one[i]) < 1e-12);
      const v = $('#mg-verdict');
      v.className = 'verdict ' + (same ? 'ok' : 'bad');
      v.textContent = same ? 'Same answer both ways: ' + vec(m.one) + (st.s === 0 ? '. With scale 0, W′ = W: the start of training.' : '. Merging changes nothing but the work done.') : 'Different answers: check the merge.';
      return m;
    };
    const ps = seg($('#mg-s'), v => { st.s = +v; draw(); });
    const px = seg($('#mg-x'), v => { st.x = v.split(',').map(Number); draw(); });
    ps('2'); px('1,1');
    PG.labMerge = (s, x) => { ps(String(s)); px(x.join(',')); return draw(); };
  }

  window.PracticalPage = PG;
})();
