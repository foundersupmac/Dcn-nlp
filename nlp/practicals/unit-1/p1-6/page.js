/* Practical 1.6: Text generation. Generated page script: own part first, then the common part. */
(function () {
  'use strict';
  /* ---------- model (no DOM; the verifier runs this in node) ---------- */
  const WORDS = ['silk', 'cotton', 'sarees', 'Banarasi', 'handloom', 'red', 'and', 'cheap', 'the', 'phones'];
  const LOGITS = [3.2, 2.6, 2.4, 1.9, 1.5, 1.1, 0.6, 0.2, -0.4, -1.5];   /* toy logits, sorted */
  function softmax(z) { const m = Math.max(...z), e = z.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); }
  /* temperature, then top-k (0 = off), then top-p; returns the full and the renormalised kept probabilities */
  function shape(T, k, p) {
    const full = softmax(LOGITS.map(z => z / T));
    const order = full.map((x, i) => i).sort((a, b) => full[b] - full[a]);
    const keep = new Array(full.length).fill(false);
    order.forEach((i, r) => { if (k === 0 || r < k) keep[i] = true; });
    const afterK = full.map((x, i) => keep[i] ? x : 0), sk = afterK.reduce((a, b) => a + b, 0);
    let cum = 0;
    order.forEach(i => { if (!keep[i]) return; if (cum >= p - 1e-12) keep[i] = false; else cum += afterK[i] / sk; });
    const kept = full.map((x, i) => keep[i] ? x : 0), s = kept.reduce((a, b) => a + b, 0);
    return { full, keep, probs: kept.map(x => x / s), n: keep.filter(Boolean).length };
  }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function sample(probs, n, seed) {
    const r = rng(seed), out = [];
    for (let s = 0; s < n; s++) { let u = r(), i = 0; while (i < probs.length - 1 && (u -= probs[i]) > 0) i++; while (probs[i] === 0) i--; out.push(i); }
    return out;
  }
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.P16 = { WORDS, LOGITS, softmax, shape, sample };
  if (typeof document === 'undefined' || !window.Cls) return;

  /* ---------- page ---------- */
  const { $ } = window.Cls;
  let seed = 42;
  function draw(drawn) {
    const T = +$('#g-t').value, k = +$('#g-k').value, p = +$('#g-p').value, r = shape(T, k, p);
    $('#g-tv').textContent = T.toFixed(1); $('#g-kv').textContent = k === 0 ? '0 (off)' : k; $('#g-pv').textContent = p.toFixed(2);
    $('#g-bars').innerHTML = WORDS.map((w, i) => '<div class="br' + (r.keep[i] ? '' : ' off') + (i === 0 ? ' pick' : '') + '"><b>' + w + '</b><span class="tr"><i style="--c:var(--w1);width:' + (100 * r.probs[i]).toFixed(1) + '%"></i>' +
      (r.keep[i] ? '' : '<i class="ghost" style="--c:var(--wbase);width:' + (100 * r.full[i]).toFixed(1) + '%"></i>') + '</span><span>' + (r.keep[i] ? r.probs[i].toFixed(3) : 'removed') + '</span></div>').join('');
    $('#g-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue bar: probability after renormalising, used for sampling</span><span><i class="dash" style="--c:var(--wbase)"></i>Grey dashed: removed by top-k or top-p (its probability before removal)</span>';
    $('#g-kept').textContent = r.n + ' of ' + WORDS.length; $('#g-greedy').textContent = WORDS[0]; $('#g-top').textContent = r.probs[0].toFixed(3);
    $('#g-seedv').textContent = 'seed ' + seed;
    const notes = [];
    if (T < 1) notes.push('T = ' + T.toFixed(1) + ' sharpens: "silk" gets ' + r.full[0].toFixed(3) + ' before cutting.');
    if (T > 1) notes.push('T = ' + T.toFixed(1) + ' flattens: even "phones" gets ' + r.full[9].toFixed(3) + ' before cutting.');
    if (k > 0) notes.push('top_k = ' + k + ' keeps the ' + k + ' most likely tokens.');
    if (p < 1) notes.push('top_p = ' + p.toFixed(2) + ' keeps tokens from the top until their total reaches ' + p.toFixed(2) + ': ' + r.n + ' tokens.');
    if (r.n === 1) notes.push('Only one token is left, so sampling gives the same word as greedy.');
    $('#g-ins').textContent = notes.length ? notes.join(' ') : 'T = 1.0 with no top-k or top-p: plain sampling from the model\'s probabilities. Every token can be drawn, even "phones".';
    const out = $('#g-out');
    if (drawn) {
      const s = sample(r.probs, 20, seed), cnt = {};
      s.forEach(i => { cnt[WORDS[i]] = (cnt[WORDS[i]] || 0) + 1; });
      out.className = 'verdict' + (s.some(i => i >= 8) ? ' bad' : ' ok');
      out.textContent = '20 draws: ' + s.map(i => WORDS[i]).join(', ') + '. Counts: ' + Object.keys(cnt).map(w => w + ' ' + cnt[w]).join(', ') + '.' + (s.some(i => i >= 8) ? ' Off-topic words ("the", "phones") were drawn: too much randomness for a description.' : ' All draws fit a saree description.');
    } else { out.className = 'verdict'; out.textContent = 'Press "Sample 20 tokens" to draw from the blue bars with seed ' + seed + '.'; }
  }
  ['#g-t', '#g-k', '#g-p'].forEach(id => $(id).addEventListener('input', () => draw(false)));
  $('#g-draw').addEventListener('click', () => draw(true));
  $('#g-seed').addEventListener('click', () => { seed = seed * 7 % 997 + 1; draw(false); });
  draw(false);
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
