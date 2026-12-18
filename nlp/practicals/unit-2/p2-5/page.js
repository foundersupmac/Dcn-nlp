/* Practical 2.5: full fine-tuning against PEFT.
   Model: trainable weights, training memory by the rule (16 bytes per trained weight, frozen_bytes per frozen one,
   no activations), file per task and disk for n tasks, for full fine-tuning, LoRA (r on the query and value matrices)
   and head-only training, on DistilBERT, BERT-base and a 7 B-class model; and the results checker.
   Page: the comparison scroll scene, the method calculator and the results checker. Uses Cls and Path. */
(function () {
  'use strict';

  /* =================== the model (no DOM; the verifier loads this file in node) =================== */
  const MODELS = {
    distil: { name: 'DistilBERT', L: 6, d: 768, base: 66362880, head: 592130 },          /* head: pre_classifier + classifier */
    base: { name: 'BERT-base', L: 12, d: 768, base: 109482240, head: 1538 },             /* pooler is pre-trained; head: classifier */
    dec7: { name: '7 B-class decoder', L: 32, d: 4096, base: 6573522944, head: 8194, est: true }
  };
  const METHODS = ['full', 'lora', 'head'];
  const T4 = 16e9;
  const loraCount = (key, r) => { const m = MODELS[key]; return m.L * 2 * r * (m.d + m.d); };
  /* trainable weights, training memory in bytes, file per task in bytes */
  function plan(key, method, fb, r) {
    const m = MODELS[key], R = r || 8, F = fb || 4;
    if (method === 'full') { const t = m.base + m.head; return { trainable: t, mem: 16 * t, file: 4 * t }; }
    if (method === 'head') return { trainable: m.head, mem: 16 * m.head + F * m.base, file: 4 * m.head };
    const t = loraCount(key, R) + m.head;                                        /* PEFT keeps the frozen original head too */
    return { trainable: t, mem: 16 * t + F * (m.base + m.head), file: 4 * t };
  }
  function plans(key, fb, r) { const o = {}; METHODS.forEach(k => { o[k] = plan(key, k, fb, r); o[k].fits = o[k].mem <= T4; }); return o; }
  /* disk for n tasks: full stores n whole models; LoRA and head store one shared base plus n small files */
  function disk(key, method, n) {
    const m = MODELS[key], p = plan(key, method);
    return method === 'full' ? n * p.file : 4 * (m.base + m.head) + n * p.file;
  }
  /* results checker: peak memory (GB) and test accuracy for full, LoRA and head */
  function check(pf, pl, ph, af, al, ah) {
    const ok = [pf, pl, ph, af, al, ah].every(v => typeof v === 'number' && isFinite(v) && v >= 0);
    if (!ok) return { ok: false };
    const rule = plans('distil', 4);
    return {
      ok: true,
      save: pf > 0 ? 100 * (pf - pl) / pf : null,
      gap: 100 * (af - al), gaph: 100 * (af - ah),
      xf: pf - rule.full.mem / 1e9, xl: pl - rule.lora.mem / 1e9, xh: ph - rule.head.mem / 1e9
    };
  }
  function advice(r) {
    if (!r.ok) return ['wait', 'Type all six numbers from your table.'];
    if (r.save !== null && r.save < 0) return ['bad', 'LoRA used more memory than full fine-tuning: check that the peak counter was reset before each run.'];
    if (r.gap <= 1) return ['ok', 'LoRA is within one point of full fine-tuning, with less memory and a far smaller file: LoRA is the better choice for Meera.'];
    if (r.gap <= 3) return ['wait', 'LoRA is a little behind (' + r.gap.toFixed(1) + ' points). Try r = 16 or one more epoch before you decide.'];
    return ['bad', 'LoRA is ' + r.gap.toFixed(1) + ' points behind: check its learning rate (5e-4) and that the head is in modules_to_save.'];
  }
  const gb = b => (b / 1e9).toFixed(2) + ' GB';
  const mb = b => (b / 1e6).toFixed(2) + ' MB';
  const comma = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const core = { MODELS, METHODS, T4, loraCount, plan, plans, disk, check, advice, gb, mb, comma };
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
  const NAMES = { full: 'full fine-tuning', lora: 'LoRA, r = 8 on q and v', head: 'head only' };
  const COL = { full: 'w1', lora: 'w2', head: 'w3' };

  /* ---------- scroll scene: three methods, same data ---------- */
  const SC = $('#cmp');
  if (SC) {
    const S = $('#cmp-svg');
    const D = plans('distil', 4);
    const cap = (a, b) => { T(S, 8, 182, a, 'cap'); if (b) T(S, 8, 196, b, 'capm'); };
    /* one model as six layers and a head; mode: full, lora, head or plain */
    const model = (x, label, mode, act) => {
      T(S, x, 16, label, 'lblm');
      for (let i = 0; i < 6; i++) {
        const y = 24 + i * 18;
        svg('rect', { x, y, width: 90, height: 13, rx: 3, class: 'wsq ' + (mode === 'full' ? 'train' : 'frozen') }, S);
        if (mode === 'lora') { svg('rect', { x: x + 70, y: y + 2, width: 6, height: 9, rx: 1, class: 'stripA' }, S); svg('rect', { x: x + 79, y: y + 2, width: 6, height: 9, rx: 1, class: 'stripB' }, S); }
        if (act) svg('rect', { x: x + 94, y: y + 2, width: 8, height: 9, rx: 1, class: act === 'yes' ? 'actbox' : 'actbox none' }, S);
      }
      svg('rect', { x, y: 134, width: 90, height: 13, rx: 3, class: 'wsq ' + (mode === 'plain' ? 'frozen' : 'train') }, S);
      T(S, x + 45, 144, 'head', 'lblm', { 'text-anchor': 'middle' });
    };
    const hbars = (rows, max, line) => {
      rows.forEach((r, i) => {
        const y = 30 + i * 40;
        T(S, 20, y - 5, r[0], 'lblm');
        svg('rect', { x: 20, y, width: 320, height: 16, rx: 2, class: 'track' }, S);
        bar(S, 20, y, 320 * r[1] / max, 16, r[2]);
        T(S, 340, y - 5, r[3], 'lblm', { 'text-anchor': 'end' });
      });
      if (line) {
        const x = 20 + 320 * line[0] / max;
        svg('path', { d: 'M' + x + ' 18 L' + x + ' 150', class: 'limit' }, S);
        T(S, x - 3, 160, line[1], 'lblm', { 'text-anchor': 'end' });
      }
    };
    const KEY3 = [['w1', 'Blue: full fine-tuning'], ['w2', 'Orange: LoRA'], ['w3', 'Purple: head only']];
    const STEPS = [
      () => { model(10, 'full', 'full'); model(130, 'LoRA', 'lora'); model(250, 'head only', 'head'); cap('one model, one data set, one seed: three ways to train', 'only the method and its learning rate change');
        return ['Same data, <b>three</b> methods', [['signal', 'Blue: trains'], ['wbase', 'Grey: frozen'], ['w2', 'Orange and purple strips: LoRA A and B']]]; },
      () => { model(130, 'full fine-tuning', 'full'); cap('every weight trains: ' + comma(D.full.trainable), 'learning rate 2e-5, as in Practical 2.2');
        return ['<b>' + comma(D.full.trainable) + '</b> train', [['signal', 'Blue: every layer and the head train']]]; },
      () => { model(130, 'head only', 'head'); cap('encoder frozen by hand: requires_grad = False', 'pre_classifier + classifier train: ' + comma(D.head.trainable) + ', learning rate 1e-3');
        return ['<b>' + comma(D.head.trainable) + '</b> train', [['wbase', 'Grey: frozen encoder'], ['signal', 'Blue: the head trains']]]; },
      () => { model(130, 'LoRA', 'lora'); cap('LoRA 147,456 + head 592,130 = ' + comma(D.lora.trainable), 'learning rate 5e-4, as in Practical 2.4');
        return ['<b>' + comma(D.lora.trainable) + '</b> train', [['wbase', 'Grey: frozen encoder'], ['w2', 'Strips: LoRA on q_lin and v_lin'], ['signal', 'Blue: the head trains']]]; },
      () => {
        const L = v => Math.log10(v);
        hbars(METHODS.map(k => [NAMES[k], L(D[k].trainable), COL[k], comma(D[k].trainable)]), 8);
        cap('log scale: each tenth of the bar is ten times more', 'full trains about 90 times more weights than LoRA');
        return ['<b>66.9 M</b> against <b>0.74 M</b> and <b>0.59 M</b>', KEY3];
      },
      () => {
        hbars(METHODS.map(k => [NAMES[k], k === 'full' ? 1 : 0.3, COL[k], k === 'full' ? gb(D.full.mem) : '?']), 1);
        cap('16 bytes per trained weight, 4 per frozen weight', 'LoRA and head only: which needs less?');
        return ['Memory by the rule: <b>?</b>', KEY3];
      },
      () => {
        hbars(METHODS.map(k => [NAMES[k], D[k].mem, COL[k], gb(D[k].mem)]), D.full.mem);
        cap('frozen 66.4 M weights × 4 bytes dominate both small methods', 'head only ' + comma(D.head.mem) + ' B, LoRA ' + comma(D.lora.mem) + ' B');
        return ['<b>' + gb(D.full.mem) + '</b>, <b>' + gb(D.lora.mem) + '</b>, <b>' + gb(D.head.mem) + '</b>', KEY3];
      },
      () => {
        model(10, 'full', 'full', 'yes'); model(130, 'LoRA', 'lora', 'yes'); model(250, 'head only', 'head', 'no');
        cap('the rule leaves out activations, kept for the backward pass', 'full and LoRA keep them for all 6 layers; head only keeps none');
        return ['Activations: <b>6, 6 and 0</b> layers', [['signal', 'Blue: trains'], ['wbase', 'Grey: frozen'], ['bad', 'Red box: activations stored for the backward pass'], ['wbase', 'Dashed box: none stored', 1]]];
      },
      () => {
        hbars(METHODS.map(k => [NAMES[k], D[k].file, COL[k], mb(D[k].file)]), D.full.file);
        cap('file per task = trained weights × 4 bytes', 'LoRA and head share one 267.82 MB base model');
        return ['<b>' + mb(D.full.file) + '</b> against <b>' + mb(D.lora.file) + '</b>', KEY3];
      },
      () => {
        hbars(METHODS.map(k => [NAMES[k] + ', 10 tasks', disk('distil', k, 10), COL[k], (disk('distil', k, 10) / 1e6).toFixed(1) + ' MB']), disk('distil', 'full', 10));
        cap('full: 10 × 267.82 MB; LoRA: 267.82 + 10 × 2.96 MB', 'head: 267.82 + 10 × 2.37 MB');
        return ['Ten tasks: <b>2,678.2 MB</b> against <b>297.4 MB</b>', KEY3];
      },
      () => {
        const p4 = plans('dec7', 4), p2 = plans('dec7', 2);
        const rows = [['full fine-tuning', p4.full], ['LoRA, frozen fp32', p4.lora], ['LoRA, frozen fp16', p2.lora]];
        hbars(rows.map(r => [r[0], r[1].mem, r[1].fits ? 'ok' : 'bad', gb(r[1].mem)]), p4.full.mem, [T4, '16 GB']);
        cap('7 B-class decoder (estimate), activations not counted', 'only LoRA with fp16 frozen weights fits a T4');
        return ['7 B: <b>' + gb(p4.full.mem) + '</b> → <b>' + gb(p2.lora.mem) + '</b>', [['ok', 'Green bar: fits a 16 GB T4'], ['bad', 'Red bar: does not fit'], ['wbase', 'Grey dashed line: 16 GB', 1]]];
      },
      () => {
        const box = (x, t1, t2, c) => { svg('rect', { x, y: 40, width: 104, height: 70, rx: 6, class: 'choice ' + c }, S); T(S, x + 52, 64, t1, 'lbl', { 'text-anchor': 'middle' }); T(S, x + 52, 82, t2, 'lblm', { 'text-anchor': 'middle' }); };
        box(10, 'full', 'one task, GPU to spare', 'w1'); box(128, 'LoRA', 'many tasks, small GPU', 'w2'); box(246, 'head only', 'tiny GPU, rough answer', 'w3');
        cap('measure accuracy, memory, time and disk; then choose', 'Meera: LoRA, if it is within a point of full');
        return ['Choose by <b>the table</b>', KEY3];
      }
    ];
    const draw = i => {
      while (S.firstChild) S.removeChild(S.firstChild);
      const r = (STEPS[i] || STEPS[0])();
      $('#cmp-count').innerHTML = r[0];
      $('#cmp-key').innerHTML = keyHTML(r[1]);
    };
    draw(0);
    Path.scrolly(SC, draw);
  }

  /* ---------- lab 1: method calculator ---------- */
  const LC = $('#lab-cmp');
  if (LC) {
    const st = { m: 'distil', b: 4, n: 1 };
    const S = $('#cp-svg');
    const draw = () => {
      const P = plans(st.m, st.b);
      while (S.firstChild) S.removeChild(S.firstChild);
      const max = Math.max(T4 * 1.25, P.full.mem);
      METHODS.forEach((k, i) => {
        const y = 22 + i * 34;
        T(S, 20, y - 4, NAMES[k], 'lblm');
        svg('rect', { x: 20, y, width: 320, height: 14, rx: 2, class: 'track' }, S);
        bar(S, 20, y, 320 * P[k].mem / max, 14, P[k].fits ? 'ok' : 'bad');
        T(S, 340, y - 4, gb(P[k].mem), 'lblm', { 'text-anchor': 'end' });
      });
      const x = 20 + 320 * T4 / max;
      svg('path', { d: 'M' + x + ' 10 L' + x + ' 112', class: 'limit' }, S);
      T(S, x - 3, 122, '16 GB T4', 'lblm', { 'text-anchor': 'end' });
      $('#cp-key').innerHTML = keyHTML([['ok', 'Green bar: fits a 16 GB T4 (before activations)'], ['bad', 'Red bar: does not fit'], ['wbase', 'Grey dashed line: 16 GB', 1]]);
      METHODS.forEach(k => {
        $('#cp-' + k + '-tr').textContent = comma(P[k].trainable);
        $('#cp-' + k + '-mem').textContent = gb(P[k].mem);
        $('#cp-' + k + '-disk').textContent = (disk(st.m, k, st.n) / 1e6).toFixed(1) + ' MB';
      });
      $('#cp-n-out').textContent = st.n === 1 ? '1 task' : st.n + ' tasks';
      const fits = METHODS.filter(k => P[k].fits);
      const v = $('#cp-verdict');
      if (fits.length === 3) { v.className = 'verdict ok'; v.textContent = 'All three fit a T4 by the rule. Choose by accuracy and disk: for ' + st.n + ' task' + (st.n > 1 ? 's' : '') + ', LoRA needs ' + (disk(st.m, 'lora', st.n) / 1e6).toFixed(1) + ' MB against ' + (disk(st.m, 'full', st.n) / 1e6).toFixed(1) + ' MB for full fine-tuning.'; }
      else if (fits.length) { v.className = 'verdict wait'; v.textContent = 'Full fine-tuning does not fit. LoRA fits with ' + gb(P.lora.mem) + ', before activations: keep the batch small.'; }
      else { v.className = 'verdict bad'; v.textContent = 'Nothing fits, even before activations: the frozen weights alone are too big. Store them in fp16 (or in 4 bits, Lecture 14).'; }
      return P;
    };
    const pm = seg($('#cp-m'), v => { st.m = v; draw(); });
    const pb = seg($('#cp-b'), v => { st.b = +v; draw(); });
    const pn = seg($('#cp-n'), v => { st.n = +v; draw(); });
    pm('distil'); pb('4'); pn('1');
    PG.labCmp = (m, b, n) => { pm(m); pb(String(b)); pn(String(n)); return draw(); };
  }

  /* ---------- lab 2: results checker ---------- */
  const LR = $('#lab-res');
  if (LR) {
    const ids = ['rs-pf', 'rs-pl', 'rs-ph', 'rs-af', 'rs-al', 'rs-ah'];
    const val = id => { const t = $('#' + id).value.trim(); return t === '' ? NaN : Number(t); };
    const sign = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + ' GB';
    const draw = () => {
      const r = check.apply(null, ids.map(val));
      if (r.ok) {
        $('#rs-save').textContent = r.save === null ? 'undefined' : r.save.toFixed(1) + '%';
        $('#rs-gap').textContent = r.gap.toFixed(1) + ' points';
        $('#rs-gaph').textContent = r.gaph.toFixed(1) + ' points';
        $('#rs-xf').textContent = sign(r.xf);
        $('#rs-xl').textContent = sign(r.xl);
        $('#rs-xh').textContent = sign(r.xh);
      } else ['rs-save', 'rs-gap', 'rs-gaph', 'rs-xf', 'rs-xl', 'rs-xh'].forEach(id => { $('#' + id).textContent = '?'; });
      const a = advice(r), v = $('#rs-verdict');
      v.className = 'verdict ' + a[0]; v.textContent = a[1];
      return r;
    };
    ids.forEach(id => $('#' + id).addEventListener('input', draw));
    draw();
    PG.labRes = vals => { ids.forEach((id, i) => { $('#' + id).value = vals[i]; }); return draw(); };
  }

  window.PracticalPage = PG;
})();
