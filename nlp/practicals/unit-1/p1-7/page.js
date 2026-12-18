/* Practical 1.7: Inspecting model outputs and attention. Generated page script: own part first, then the common part. */
(function () {
  'use strict';
  /* ---------- model (no DOM; the verifier runs this in node) ---------- */
  const MODELS = { distilbert: { name: 'distilbert-base-uncased', L: 6, H: 12, d: 768, V: 30522 }, bert: { name: 'bert-base-uncased', L: 12, H: 12, d: 768, V: 30522 } };
  function shapes(m, T) {
    const M = MODELS[m];
    return { logits: [1, T, M.V], nHidden: M.L + 1, hidden: [1, T, M.d], nAtt: M.L, att: [1, M.H, T, T], dk: M.d / M.H, weights: M.L * M.H * T * T };
  }
  const TOK = ['[CLS]', 'the', 'blouse', 'that', 'came', 'with', 'the', 'saree', 'was', 'torn', '[SEP]'];
  const N = TOK.length, SEP = N - 1;
  /* toy head scores (made up): query index -> [[key index, score], ...] for the "what is it about?" head */
  const ABOUT = { 3: [[2, 4]], 4: [[2, 4]], 5: [[4, 3]], 7: [[2, 2]], 8: [[2, 4], [7, 2]], 9: [[2, 4], [7, 2]] };
  const HEADS = [
    { name: 'Previous token', note: 'Each token looks at the token just before it ([CLS] has none, so it looks at itself). Real BERT heads like this help keep word order.', score: (i, j) => ((i === 0 ? j === 0 : j === i - 1) ? 5 : 0) },
    { name: 'Looks at [SEP]', note: 'Every token puts most of its weight on [SEP]. Real heads often do this when they have nothing useful to look at: a "no-op" place to park attention.', score: (i, j) => (j === SEP ? 4 : j === 0 ? 1 : 0) },
    { name: 'What is it about?', note: '"was" and "torn" look at "blouse" more than at "saree": this head links the complaint to the thing that is torn. Other tokens mostly look at themselves.', score: (i, j) => { const s = ABOUT[i]; if (!s) return j === i ? 3 : 0; const f = s.find(x => x[0] === j); return f ? f[1] : 0; } },
    { name: 'Next token', note: 'Each token looks at the token just after it ([SEP] has none, so it looks at itself).', score: (i, j) => ((i === SEP ? j === SEP : j === i + 1) ? 5 : 0) },
  ];
  function softmax(z) { const m = Math.max(...z), e = z.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); }
  function scores(h) { return TOK.map((_, i) => TOK.map((_, j) => HEADS[h].score(i, j))); }
  function weights(h) { return scores(h).map(softmax); }
  const K0 = [[1, 0], [0, 1]], V0 = [[1, 2], [3, 4]];
  function attend(Q, K, V, scale) {
    const dk = K[0].length, div = scale ? Math.sqrt(dk) : 1;
    const S = Q.map(q => K.map(k => q.reduce((a, x, c) => a + x * k[c], 0) / div));
    const W = S.map(softmax);
    const O = W.map(w => V[0].map((_, c) => w.reduce((a, x, r) => a + x * V[r][c], 0)));
    return { S, W, O };
  }
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.P17 = { MODELS, shapes, TOK, HEADS, softmax, scores, weights, attend, K0, V0 };
  if (typeof document === 'undefined' || !window.Cls) return;

  /* ---------- page ---------- */
  const { $, seg } = window.Cls;
  const fmtShape = a => '(' + a.join(', ') + ')';
  const grp = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const m2 = M => '[' + M.map(r => '[' + r.map(x => x.toFixed(2)).join(', ') + ']').join(', ') + ']';

  /* shape finder */
  let model = 'distilbert';
  function drawShape() {
    const T = +$('#s-t').value, s = shapes(model, T), M = MODELS[model];
    $('#s-tv').textContent = T;
    $('#s-logits').textContent = fmtShape(s.logits);
    $('#s-hs').textContent = s.nHidden + ' × ' + fmtShape(s.hidden);
    $('#s-att').textContent = s.nAtt + ' × ' + fmtShape(s.att);
    $('#s-w').textContent = grp(s.weights);
    let boxes = '<i class="emb" style="--c:var(--w2)" title="embedding output">0</i>';
    for (let l = 1; l <= M.L; l++) boxes += '<i style="--c:var(--w1)" title="after block ' + l + '">' + l + '</i>';
    $('#s-stack').innerHTML = boxes;
    $('#s-key').innerHTML = '<span><i class="dash" style="--c:var(--w2)"></i>Orange dashed: hidden_states[0], the embedding output</span><span><i style="--c:var(--w1)"></i>Blue: hidden_states[1] to [' + M.L + '], one after each block</span>';
    $('#s-ins').textContent = M.L + ' blocks give ' + s.nHidden + ' hidden states but only ' + s.nAtt + ' attention tensors: the embedding layer has no attention. Weights: ' + M.L + ' × ' + M.H + ' × ' + T + '² = ' + grp(s.weights) + '. dk = ' + M.d + ' ÷ ' + M.H + ' = ' + s.dk + '.';
  }
  seg($('#s-m'), v => { model = v; drawShape(); })('distilbert');
  $('#s-t').addEventListener('input', drawShape);

  /* head explorer */
  let head = 2, q = 9;
  $('#h-q').innerHTML = TOK.map((t, k) => '<button type="button" data-q="' + k + '">' + t + '</button>').join('');
  function drawHead() {
    const W = weights(head), c = 'var(--w' + (head + 1) + ')', row = W[q];
    const map = $('#h-map');
    map.style.gridTemplateColumns = 'auto repeat(' + N + ', minmax(20px, 1fr))';
    let h = '<span></span>' + TOK.map(t => '<span class="hc">' + t + '</span>').join('');
    W.forEach((r, i) => {
      h += '<span class="hl' + (i === q ? ' q' : '') + '">' + TOK[i] + '</span>' +
        r.map((x, j) => '<span class="cell' + (i === q ? ' q' : '') + '" title="' + TOK[i] + ' to ' + TOK[j] + ': ' + x.toFixed(3) + '" style="background:color-mix(in srgb,' + c + ' ' + Math.round(100 * x) + '%,transparent)"></span>').join('');
    });
    map.innerHTML = h;
    [...$('#h-q').children].forEach((b, k) => b.setAttribute('aria-pressed', k === q ? 'true' : 'false'));
    $('#h-bars').innerHTML = row.map((x, j) => '<div class="br' + (x === Math.max(...row) ? ' pick' : '') + '"><b>' + TOK[j] + '</b><span class="tr"><i style="--c:' + c + ';width:' + (100 * x).toFixed(1) + '%"></i></span><span>' + x.toFixed(3) + '</span></div>').join('');
    $('#h-key').innerHTML = '<span><i style="--c:' + c + '"></i>Head "' + HEADS[head].name + '": darker cell = larger weight</span><span><i style="--c:var(--ink)"></i>Dark outline: the row of the query "' + TOK[q] + '"</span>';
    const top = row.indexOf(Math.max(...row));
    $('#h-top').textContent = TOK[top] + ' ' + row[top].toFixed(3);
    $('#h-sum').textContent = row.reduce((a, b) => a + b, 0).toFixed(3);
    $('#h-ins').textContent = HEADS[head].note + ' Row of "' + TOK[q] + '": ' + TOK[top] + ' gets ' + row[top].toFixed(3) + ' of the attention.';
  }
  seg($('#h-pick'), v => { head = +v; drawHead(); })('2');
  $('#h-q').addEventListener('click', e => { const b = e.target.closest('button[data-q]'); if (!b) return; q = +b.dataset.q; drawHead(); });

  /* attention by hand */
  let scale = true;
  const qi = ['#c-q00', '#c-q01', '#c-q10', '#c-q11'];
  function drawCalc() {
    const v = qi.map(id => { const x = parseFloat($(id).value); return isFinite(x) ? x : 0; });
    const Q = [[v[0], v[1]], [v[2], v[3]]], r = attend(Q, K0, V0, scale);
    $('#c-tab').innerHTML = '<thead><tr><th>Row</th><th>Scores' + (scale ? ' ÷ √2' : '') + '</th><th>Weights (softmax)</th><th>Output</th></tr></thead><tbody>' +
      r.S.map((s, i) => '<tr><td>' + (i + 1) + '</td><td>' + s.map(x => x.toFixed(3)).join(', ') + '</td><td>' + r.W[i].map(x => x.toFixed(2)).join(', ') + '</td><td>' + r.O[i].map(x => x.toFixed(2)).join(', ') + '</td></tr>').join('') + '</tbody>';
    $('#c-wr').textContent = m2(r.W);
    $('#c-or').textContent = m2(r.O);
    const unscaled = attend(Q, K0, V0, false).W[0][0], scaled = attend(Q, K0, V0, true).W[0][0];
    $('#c-ins').textContent = (scale ? 'With ÷ √2 the first weight of row 1 is ' + scaled.toFixed(2) + '; without it, it would be ' + unscaled.toFixed(2) + '.' :
      'Without ÷ √dk the first weight of row 1 is ' + unscaled.toFixed(2) + ' instead of ' + scaled.toFixed(2) + ': softmax is sharper. With dk = 64 the scores grow much more and one key can take almost all the weight.') +
      ' Each output row is a blend of the rows of V, mixed by the weights.';
  }
  qi.forEach(id => $(id).addEventListener('input', drawCalc));
  const scaleSeg = seg($('#c-scale'), v => { scale = v === 'on'; drawCalc(); });
  scaleSeg('on');
  $('#c-reset').addEventListener('click', () => { qi.forEach((id, k) => { $(id).value = (k === 0 || k === 3) ? '1' : '0'; }); scaleSeg('on'); });

  drawShape(); drawHead(); drawCalc();
})();

/* Common part (same in every 484P Unit 1 page): copy buttons, annotated outputs, cell ticks, practical map. */
(function () {
  'use strict';
  if (typeof document === 'undefined' || !window.Cls) return;
  const { $, $$ } = window.Cls;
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
      note.innerHTML = '<b>' + esc(l.textContent.trim()).slice(0, 70) + '</b><br>' + l.dataset.note;
    };
    lines.forEach(l => {
      l.addEventListener('click', () => pick(l));
      l.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(l); } });
    });
  });
  const cnt = document.getElementById('cells-done');
  const ticks = $$('.cellw .tick input');
  const upd = () => {
    if (!cnt) return;
    const n = ticks.filter(x => x.checked).length;
    cnt.textContent = n + ' of ' + ticks.length + ' tasks run';
    cnt.className = 'msg ' + (n === ticks.length ? 'ok' : '');
  };
  ticks.forEach(c => c.addEventListener('change', () => { c.closest('.cellw').classList.toggle('ticked', c.checked); upd(); }));
  upd();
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
})();
