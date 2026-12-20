/* Practical 1.5: Question answering. Generated page script: own part first, then the common part. */
(function () {
  'use strict';
  /* ---------- model (no DOM; the verifier runs this in node) ---------- */
  const TOK = ['Refunds', 'go', 'back', 'to', 'the', 'same', 'UPI', 'ID', 'within', '5', 'working', 'days', '.'];
  const S = [0.5, -1.0, -1.5, -2.0, -0.5, -1.5, 0.2, -1.5, 2.0, 3.4, -0.5, -1.5, -3.0];   /* toy start logits */
  const E = [-1.0, -2.0, -1.0, -2.5, -2.0, -1.5, -0.5, 0.8, -2.0, 0.9, 0.6, 3.6, -1.0];  /* toy end logits */
  function softmax(z) { const m = Math.max(...z), e = z.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); }
  const PS = softmax(S), PE = softmax(E);
  function spans(maxLen) {
    const out = [];
    for (let i = 0; i < TOK.length; i++) for (let j = i; j < Math.min(i + maxLen, TOK.length); j++) out.push({ i, j, score: PS[i] * PE[j] });
    return out.sort((a, b) => b.score - a.score);
  }
  function text(i, j) { return TOK.slice(i, j + 1).join(' ').replace(' .', '.'); }
  /* windows of L context tokens with overlap S over N tokens */
  function windows(N, L, St) {
    const step = L - St, w = [[0, Math.min(L, N)]];
    while (w[w.length - 1][1] < N) { const a = w[w.length - 1][0] + step; w.push([a, Math.min(a + L, N)]); }
    return w;
  }
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.P15 = { TOK, S, E, PS, PE, softmax, spans, text, windows };
  if (typeof document === 'undefined' || !window.Cls) return;

  /* ---------- page ---------- */
  const { $, seg } = window.Cls;
  let st = null, en = null, maxLen = 15;
  const H = 44, top = Math.max(...PS, ...PE);
  function drawSpan() {
    const best = spans(maxLen)[0];
    $('#sp-toks').innerHTML = TOK.map((t, k) => {
      const inside = st !== null && en !== null && k >= st && k <= en;
      return '<button type="button" data-k="' + k + '" class="' + (inside ? 'inspan ' : '') + (k === st ? 'st ' : '') + (k === en ? 'en' : '') + '" aria-label="' + t + ', p_start ' + PS[k].toFixed(3) + ', p_end ' + PE[k].toFixed(3) + '">' +
        '<span class="bp"><i style="--c:var(--w1);height:' + Math.max(1, H * PS[k] / top).toFixed(1) + 'px"></i><i style="--c:var(--w2);height:' + Math.max(1, H * PE[k] / top).toFixed(1) + 'px"></i></span>' + t + '</button>';
    }).join('');
    $('#sp-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue bar and ring: p_start, the start you picked</span><span><i style="--c:var(--w2)"></i>Orange bar and ring: p_end, the end you picked</span><span><i style="--c:var(--w3)"></i>Purple border: tokens inside your span</span>';
    $('#sp-best').textContent = '"' + text(best.i, best.j) + '" ' + best.score.toFixed(4);
    const v = $('#sp-verdict');
    if (st === null) { v.className = 'verdict'; v.textContent = 'Tap the token where the answer starts.'; $('#sp-ans').textContent = 'none'; $('#sp-score').textContent = '-'; }
    else if (en === null) { v.className = 'verdict'; v.textContent = 'Start: "' + TOK[st] + '" (p_start ' + PS[st].toFixed(4) + '). Now tap the token where it ends.'; $('#sp-ans').textContent = TOK[st] + ' ...'; $('#sp-score').textContent = '-'; }
    else if (en < st) { v.className = 'verdict bad'; v.textContent = 'The end is before the start. Spans need j ≥ i, so this one is never tried. Tap again.'; $('#sp-ans').textContent = 'not allowed'; $('#sp-score').textContent = '-'; }
    else {
      const sc = PS[st] * PE[en], len = en - st + 1;
      $('#sp-ans').textContent = '"' + text(st, en) + '"';
      $('#sp-score').textContent = PS[st].toFixed(4) + ' × ' + PE[en].toFixed(4) + ' = ' + sc.toFixed(4);
      if (len > maxLen) { v.className = 'verdict bad'; v.textContent = 'Your span has ' + len + ' tokens, more than max_answer_len = ' + maxLen + ', so it is never tried.'; }
      else if (st === best.i && en === best.j) { v.className = 'verdict ok'; v.textContent = 'This is the best span: no other allowed pair has a larger product.'; }
      else { v.className = 'verdict bad'; v.textContent = 'Allowed, but not the best: "' + text(best.i, best.j) + '" scores ' + best.score.toFixed(4) + ', which is ' + (best.score / sc).toFixed(1) + ' times yours.'; }
    }
    $('#sp-top').innerHTML = '<thead><tr><th>Rank</th><th>Span (top_k = 3)</th><th>p_start × p_end</th></tr></thead><tbody>' +
      spans(maxLen).slice(0, 3).map((s, r) => '<tr><td>' + (r + 1) + '</td><td>' + text(s.i, s.j) + '</td><td>' + PS[s.i].toFixed(4) + ' × ' + PE[s.j].toFixed(4) + ' = ' + s.score.toFixed(4) + '</td></tr>').join('') + '</tbody>';
  }
  $('#sp-toks').addEventListener('click', e => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const k = +b.dataset.k;
    if (st === null || en !== null) { st = k; en = null; } else en = k;
    if (en !== null && en < st) { drawSpan(); st = null; en = null; return; }
    drawSpan();
  });
  $('#sp-clear').addEventListener('click', () => { st = null; en = null; drawSpan(); });
  seg($('#sp-max'), v => { maxLen = +v; drawSpan(); })('15');

  let L = 120;
  function drawWin() {
    const N = +$('#w-n').value, St = +$('#w-s').value, w = windows(N, L, St);
    $('#w-nv').textContent = N; $('#w-sv').textContent = St;
    $('#w-bars').innerHTML = w.map((x, k) => '<div class="row" aria-label="window ' + (k + 1) + ': tokens ' + x[0] + ' to ' + x[1] + '"><i style="--c:var(--w' + (k % 2 ? 2 : 1) + ');left:' + (100 * x[0] / N).toFixed(2) + '%;width:' + (100 * (x[1] - x[0]) / N).toFixed(2) + '%"></i></div>').join('');
    $('#w-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue: windows 1, 3, 5, ...</span><span><i style="--c:var(--w2)"></i>Orange: windows 2, 4, 6, ...</span><span><i style="--c:var(--wbase)"></i>Grey frame: the whole context of N tokens</span>';
    const twice = w.slice(1).reduce((a, x, k) => a + Math.max(0, w[k][1] - x[0]), 0);
    $('#w-out').textContent = w.length; $('#w-step').textContent = (L - St) + ' tokens'; $('#w-twice').textContent = twice;
    $('#w-ins').textContent = N <= L ? 'The whole context fits in one window.' :
      'Windows start at ' + w.map(x => x[0]).join(', ') + '. Formula: 1 + ⌈(' + N + ' − ' + L + ') ÷ ' + (L - St) + '⌉ = ' + w.length + '.' + (St === 0 ? ' No overlap: an answer that crosses a cut is split.' : '');
  }
  seg($('#w-l'), v => { L = +v; drawWin(); })('120');
  ['#w-n', '#w-s'].forEach(id => $(id).addEventListener('input', drawWin));
  drawSpan(); drawWin();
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
