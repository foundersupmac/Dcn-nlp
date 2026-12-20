/* Practical 1.4: Named entity recognition. Generated page script: own part first, then the common part. */
(function () {
  'use strict';
  /* ---------- model (no DOM; the verifier runs this in node) ---------- */
  /* a possible WordPiece split of the sample order, the model's tags (toy scores), and the tags also accepted as right */
  const TOK = ['Riya', 'Pat', '##el', 'from', 'Ah', '##med', '##abad', 'ordered', 'a', 'Pat', '##ola', 'saree', 'from', 'Meera', 'Sa', '##rees', 'on', 'Flip', '##kart', '.'];
  const GOLD = ['B-PER', 'I-PER', 'I-PER', 'O', 'B-LOC', 'I-LOC', 'I-LOC', 'O', 'O', 'B-MISC', 'I-MISC', 'O', 'O', 'B-ORG', 'I-ORG', 'I-ORG', 'O', 'B-ORG', 'I-ORG', 'O'];
  const ALSO = { 9: ['O'], 10: ['O'] };
  const SCORE = [0.998, 0.995, 0.990, 0.999, 0.997, 0.993, 0.991, 0.999, 0.999, 0.61, 0.55, 0.998, 0.999, 0.94, 0.92, 0.90, 0.999, 0.985, 0.982, 0.999];
  function join(toks) { return toks.reduce((s, t) => t.startsWith('##') ? s + t.slice(2) : (s ? s + ' ' + t : t), ''); }
  /* "simple" aggregation: a B- tag, or an I- tag of a new type, opens an entity; a matching I- extends it; O closes it */
  function group(toks, tags, scores) {
    const out = []; let cur = null;
    tags.forEach((tag, i) => {
      const [bio, typ] = tag === 'O' ? ['O', ''] : tag.split('-');
      if (bio === 'B' || (bio === 'I' && (!cur || cur.type !== typ))) { if (cur) out.push(cur); cur = { type: typ, toks: [toks[i]], scores: [scores[i]] }; }
      else if (bio === 'I') { cur.toks.push(toks[i]); cur.scores.push(scores[i]); }
      else { if (cur) out.push(cur); cur = null; }
    });
    if (cur) out.push(cur);
    return out.map(e => ({ type: e.type, word: join(e.toks), score: e.scores.reduce((a, b) => a + b, 0) / e.scores.length, n: e.toks.length }));
  }
  /* positions where an I- tag does not follow B- or I- of the same type */
  function badBio(tags) {
    const bad = [];
    tags.forEach((t, i) => {
      if (!t.startsWith('I-')) return;
      const prev = i ? tags[i - 1] : 'O';
      if (prev === 'O' || prev.slice(2) !== t.slice(2)) bad.push(i);
    });
    return bad;
  }
  function isRight(i, tag) { return tag === GOLD[i] || (ALSO[i] || []).includes(tag); }
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.P14 = { TOK, GOLD, SCORE, ALSO, group, badBio, isRight, join };
  if (typeof document === 'undefined' || !window.Cls) return;

  /* ---------- page ---------- */
  const { $, seg } = window.Cls;
  const COL = { PER: 'var(--w1)', LOC: 'var(--w2)', ORG: 'var(--w3)', MISC: 'var(--w4)' };
  let brush = 'B-PER', tags = TOK.map(() => 'O'), checked = false, agg = 'simple';
  function typeOf(t) { return t === 'O' ? 'O' : t.slice(2); }
  function draw() {
    const bad = badBio(tags);
    $('#ner-toks').innerHTML = TOK.map((t, i) => '<button type="button" data-i="' + i + '" class="t' + typeOf(tags[i]) +
      (checked ? (isRight(i, tags[i]) ? ' right' : ' wrong') : '') + (bad.includes(i) ? ' badbio' : '') + '" aria-label="' + t + ' tagged ' + tags[i] + '">' + t + '<small>' + tags[i] + '</small></button>').join('');
    $('#ner-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue: PER, a person</span><span><i style="--c:var(--w2)"></i>Orange: LOC, a place</span><span><i style="--c:var(--w3)"></i>Purple: ORG, an organisation</span><span><i style="--c:var(--w4)"></i>Pink: MISC, another name</span><span><i class="dash" style="--c:var(--wbase)"></i>Grey dashed: O, outside</span>' +
      (checked ? '<span><i style="--c:var(--ok)"></i>Green glow: tag right</span><span><i style="--c:var(--bad)"></i>Red glow: tag wrong</span>' : '');
    const v = $('#ner-verdict');
    if (bad.length) { v.className = 'verdict bad'; v.textContent = 'BIO rule broken at token ' + bad.map(i => '"' + TOK[i] + '"').join(', ') + ': an I- tag must follow B- or I- of the same type.'; }
    else if (checked) {
      const n = tags.filter((t, i) => isRight(i, t)).length;
      v.className = 'verdict ' + (n === TOK.length ? 'ok' : 'bad');
      v.textContent = n + ' of ' + TOK.length + ' tokens right.' + (n === TOK.length ? ' All tags match the model.' : ' Fix the tokens with a red glow.');
    } else { v.className = 'verdict'; v.textContent = 'Tap a tag, then tap tokens. ' + tags.filter(t => t !== 'O').length + ' tokens tagged so far.'; }
    const ents = agg === 'simple' ? group(TOK, tags, SCORE) : null;
    $('#ner-ents').innerHTML = agg === 'simple' ?
      '<thead><tr><th>entity_group</th><th>word</th><th>tokens</th><th>score (mean)</th></tr></thead><tbody>' +
        (ents.length ? ents.map(e => '<tr><td style="color:' + COL[e.type] + ';font-weight:700">' + e.type + '</td><td>' + e.word + '</td><td>' + e.n + '</td><td>' + e.score.toFixed(4) + '</td></tr>').join('') : '<tr><td colspan="4">No entities: every token is O.</td></tr>') + '</tbody>' :
      '<thead><tr><th>entity</th><th>word</th><th>score</th></tr></thead><tbody>' +
        (tags.some(t => t !== 'O') ? tags.map((t, i) => t === 'O' ? '' : '<tr><td style="color:' + COL[typeOf(t)] + ';font-weight:700">' + t + '</td><td>' + TOK[i] + '</td><td>' + SCORE[i].toFixed(3) + '</td></tr>').join('') : '<tr><td colspan="3">No rows: tokens tagged O are left out.</td></tr>') + '</tbody>';
  }
  seg($('#ner-tag'), v => { brush = v; })('B-PER');
  $('#ner-toks').addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; tags[+b.dataset.i] = brush; draw(); });
  $('#ner-check').addEventListener('click', () => { checked = true; draw(); });
  $('#ner-gold').addEventListener('click', () => { tags = GOLD.slice(); checked = true; draw(); });
  $('#ner-clear').addEventListener('click', () => { tags = TOK.map(() => 'O'); checked = false; draw(); });
  seg($('#ner-agg'), v => { agg = v; draw(); })('simple');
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
