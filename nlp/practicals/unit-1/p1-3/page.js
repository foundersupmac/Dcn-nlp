/* Practical 1.3: Text classification with pretrained models. Generated page script: own part first, then the common part. */
(function () {
  'use strict';
  /* ---------- model (no DOM; the verifier runs this in node) ---------- */
  function softmax(z) { const m = Math.max.apply(null, z); const e = z.map(x => Math.exp(x - m)); const s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); }
  const MSGS = [
    { text: 'Paid by UPI twice but the order is still not confirmed.', gold: 'payment',
      z: { delivery: [0.6, 0.9], payment: [3.4, -2.1], quality: [-1.5, 2.0], size: [-1.8, 2.2], ticket: [-0.4, 1.1] } },
    { text: 'The saree arrived ten days late and the box was wet.', gold: 'delivery',
      z: { delivery: [2.9, -1.6], payment: [-1.2, 1.9], quality: [0.9, 0.4], size: [-1.6, 2.1], ticket: [-0.9, 1.5] } },
    { text: 'The blouse is too tight, I need one size bigger.', gold: 'size',
      z: { delivery: [-1.4, 1.8], payment: [-1.9, 2.3], quality: [1.1, 0.2], size: [3.1, -1.9], ticket: [-2.0, 2.4] } },
    { text: 'My IRCTC refund for the cancelled Surat train has still not come.', gold: 'ticket',
      z: { delivery: [-0.6, 1.0], payment: [0.6, 0.5], quality: [-1.7, 2.1], size: [-2.1, 2.5], ticket: [3.3, -1.8] } }
  ];
  /* zero-shot scores: z[label] = [entailment, contradiction] */
  function zeroShot(msg, labels, multi) {
    if (!labels.length) return [];
    if (multi) return labels.map(l => ({ label: l, score: softmax([msg.z[l][1], msg.z[l][0]])[1] }));
    const p = softmax(labels.map(l => msg.z[l][0]));
    return labels.map((l, i) => ({ label: l, score: p[i] }));
  }
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.P13 = { softmax, zeroShot, MSGS };
  if (typeof document === 'undefined' || !window.Cls) return;

  /* ---------- page ---------- */
  const { $, $$, seg } = window.Cls;
  const f2 = x => (Math.round(x * 10) / 10).toFixed(1);
  const z0 = $('#z0'), z1 = $('#z1');
  function showSoft() {
    const a = +z0.value, b = +z1.value, p = softmax([a, b]);
    $('#z0v').textContent = f2(a); $('#z1v').textContent = f2(b);
    const win = p[1] >= p[0] ? 1 : 0;
    $('#z-bars').innerHTML = [['NEGATIVE', p[0], 'var(--w2)'], ['POSITIVE', p[1], 'var(--w1)']].map((r, i) =>
      '<div class="br' + (i === win ? ' pick' : '') + '"><b>' + r[0] + '</b><span class="tr"><i style="--c:' + r[2] + ';width:' + (100 * r[1]).toFixed(1) + '%"></i></span><span>' + r[1].toFixed(3) + '</span></div>').join('');
    $('#z-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue: p(POSITIVE)</span><span><i style="--c:var(--w2)"></i>Orange: p(NEGATIVE)</span>';
    $('#z-diff').textContent = f2(b - a);
    $('#z-out').textContent = (win ? 'POSITIVE ' : 'NEGATIVE ') + p[win].toFixed(3);
    $('#z-ins').innerHTML = Math.abs(b - a) < 0.05 ? 'Equal logits give <b>0.5 and 0.5</b>: the model cannot decide.' :
      'p(POSITIVE) = 1 ÷ (1 + e^−(' + f2(b) + ' − ' + f2(a) + ')) = <b>' + p[1].toFixed(3) + '</b>. Only the difference <b>' + f2(b - a) + '</b> matters.';
  }
  [z0, z1].forEach(s => s.addEventListener('input', showSoft));
  $('#z-add').addEventListener('click', () => {
    if (+z0.value + 3 > 8 || +z1.value + 3 > 8) { z0.value = +z0.value - 3; z1.value = +z1.value - 3; } else { z0.value = +z0.value + 3; z1.value = +z1.value + 3; }
    showSoft();
    $('#z-ins').innerHTML += ' Both logits moved by 3, and the bars did not move.';
  });
  $('#z-reset').addEventListener('click', () => { z0.value = -2.1; z1.value = 2.3; showSoft(); });
  showSoft();

  let mi = 0, multi = false;
  const ticked = new Set(['delivery', 'payment', 'quality', 'size']);
  const labBtns = $$('#zs-labs button');
  const COL = { delivery: 'var(--w1)', payment: 'var(--w2)', quality: 'var(--w3)', size: 'var(--w4)', ticket: 'var(--w5)' };
  const NAME = { delivery: 'delivery', payment: 'payment', quality: 'quality', size: 'size', ticket: 'train ticket' };
  function showZs() {
    const msg = MSGS[mi];
    labBtns.forEach(b => b.setAttribute('aria-pressed', ticked.has(b.dataset.v) ? 'true' : 'false'));
    $('#zs-text').innerHTML = 'Premise: <b>' + msg.text + '</b>';
    const labs = ['delivery', 'payment', 'quality', 'size', 'ticket'].filter(l => ticked.has(l));
    const r = zeroShot(msg, labs, multi);
    const v = $('#zs-verdict');
    if (!r.length) { $('#zs-bars').innerHTML = ''; $('#zs-key').innerHTML = ''; v.className = 'verdict bad'; v.textContent = 'ValueError: tick at least one candidate label.'; return; }
    const top = r.reduce((a, b) => b.score > a.score ? b : a);
    $('#zs-bars').innerHTML = r.map(x => '<div class="br' + (x === top ? ' pick' : '') + '"><b>' + NAME[x.label] + '</b><span class="tr"><i style="--c:' + COL[x.label] + ';width:' + (100 * x.score).toFixed(1) + '%"></i></span><span>' + x.score.toFixed(3) + '</span></div>').join('');
    $('#zs-key').innerHTML = r.map(x => '<span><i style="--c:' + COL[x.label] + '"></i>' + NAME[x.label] + ': hypothesis "This example is ' + NAME[x.label] + '."</span>').join('');
    const sum = r.reduce((a, b) => a + b.score, 0);
    const right = top.label === msg.gold;
    v.className = 'verdict ' + (right ? 'ok' : 'bad');
    v.innerHTML = (right ? 'Right: the top label, ' + NAME[top.label] + ', is the topic of this message.' :
      'Wrong: the top label is ' + NAME[top.label] + ', but the message is about ' + NAME[msg.gold] + (ticked.has(msg.gold) ? '.' : ', which is not among the candidates. A label still wins, because softmax always picks one.')) +
      ' Scores add up to ' + sum.toFixed(2) + (multi ? ' (each label alone, so they need not add to 1).' : '.');
  }
  seg($('#zs-msg'), v => { mi = +v; showZs(); })('0');
  labBtns.forEach(b => b.addEventListener('click', () => { const k = b.dataset.v; if (ticked.has(k)) ticked.delete(k); else ticked.add(k); showZs(); }));
  seg($('#zs-multi'), v => { multi = v === '1'; showZs(); })('0');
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
