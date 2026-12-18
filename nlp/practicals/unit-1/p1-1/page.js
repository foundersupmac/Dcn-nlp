/* Practical 1.1: Hugging Face ecosystem and loading pretrained models. Generated page script: own part first, then the common part. */
(function () {
  'use strict';
  /* ---------- model (no DOM; the verifier runs this in node) ---------- */
  const MODELS = {
    'bert-base-uncased': { fam: 'enc', L: 12, d: 768, V: 30522, P: 512, rep: 'about 110 M',
      keys: [['num_hidden_layers', 12, 'L, layers'], ['hidden_size', 768, 'd, hidden size'], ['num_attention_heads', 12, 'heads'], ['intermediate_size', 3072, 'FFN size (4d)'], ['vocab_size', 30522, 'V, vocabulary'], ['max_position_embeddings', 512, 'P, learned positions']] },
    'distilbert-base-uncased': { fam: 'enc', L: 6, d: 768, V: 30522, P: 512, rep: 'about 66 M',
      keys: [['n_layers', 6, 'L, layers'], ['dim', 768, 'd, hidden size'], ['n_heads', 12, 'heads'], ['hidden_dim', 3072, 'FFN size (4d)'], ['vocab_size', 30522, 'V, vocabulary'], ['max_position_embeddings', 512, 'P, learned positions']] },
    'gpt2': { fam: 'dec', L: 12, d: 768, V: 50257, P: 1024, rep: 'about 124 M',
      keys: [['n_layer', 12, 'L, layers'], ['n_embd', 768, 'd, hidden size'], ['n_head', 12, 'heads'], ['n_inner', 'null', 'FFN size: null means 4d = 3072'], ['vocab_size', 50257, 'V, vocabulary'], ['n_positions', 1024, 'P, learned positions']] },
    'distilgpt2': { fam: 'dec', L: 6, d: 768, V: 50257, P: 1024, rep: 'about 82 M',
      keys: [['n_layer', 6, 'L, layers'], ['n_embd', 768, 'd, hidden size'], ['n_head', 12, 'heads'], ['n_inner', 'null', 'FFN size: null means 4d = 3072'], ['vocab_size', 50257, 'V, vocabulary'], ['n_positions', 1024, 'P, learned positions']] },
    't5-small': { fam: 'encdec', Lenc: 6, Ldec: 6, d: 512, V: 32128, P: 0, rep: 'about 60 M',
      keys: [['num_layers', 6, 'encoder layers'], ['num_decoder_layers', 6, 'decoder layers'], ['d_model', 512, 'd, hidden size'], ['num_heads', 8, 'heads'], ['d_ff', 2048, 'FFN size (4d)'], ['vocab_size', 32128, 'V, vocabulary (shared)']] }
  };
  function estimate(m) {
    const d2 = m.d * m.d;
    const blocks = m.fam === 'encdec' ? m.Lenc * 12 * d2 + m.Ldec * 16 * d2 : m.L * 12 * d2;
    const emb = m.V * m.d, pos = m.P * m.d;
    return { blocks, emb, pos, total: blocks + emb + pos };
  }
  const FAM = { enc: ['Encoder-only', 'var(--w1)'], dec: ['Decoder-only', 'var(--w2)'], encdec: ['Encoder-decoder', 'var(--w3)'] };
  const TASKS = {
    sent: ['sentiment-analysis', 'enc', 'distilbert-base-uncased-finetuned-sst-2-english', 'Practical 1.3'],
    ner: ['ner (token-classification)', 'enc', 'dslim/bert-base-NER', 'Practical 1.4'],
    qa: ['question-answering', 'enc', 'distilbert-base-cased-distilled-squad', 'Practical 1.5'],
    mask: ['fill-mask', 'enc', 'distilbert-base-uncased', 'Try it yourself, exercise 1'],
    gen: ['text-generation', 'dec', 'distilgpt2', 'Practical 1.6'],
    tr: ['translation_en_to_fr', 'encdec', 't5-small', 'Task 5 of this notebook']
  };
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.P11 = { MODELS, estimate, TASKS };
  if (typeof document === 'undefined' || !window.Cls) return;

  /* ---------- page ---------- */
  const { $, seg } = window.Cls;
  const M = x => (x / 1e6).toFixed(1) + ' M';
  const num = x => x.toLocaleString('en-IN');
  function showCfg(name) {
    const m = MODELS[name], est = estimate(m);
    $('#cfg-tab').innerHTML = '<thead><tr><th>Key in config.json</th><th>Value</th><th>Meaning</th></tr></thead><tbody>' +
      m.keys.map(k => '<tr><td>' + k[0] + '</td><td>' + k[1] + '</td><td>' + k[2] + '</td></tr>').join('') + '</tbody>';
    const max = 124318464;
    const parts = [['Blocks', est.blocks, 'var(--w1)'], ['Token embeddings', est.emb, 'var(--w2)'], ['Positions', est.pos, 'var(--w3)']];
    $('#cfg-bars').innerHTML = parts.map(p => '<div class="br"><b>' + p[0] + '</b><span class="tr"><i style="--c:' + p[2] + ';width:' + (100 * p[1] / max).toFixed(1) + '%"></i></span><span>' + M(p[1]) + '</span></div>').join('');
    $('#cfg-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue: Transformer blocks, ' + (m.fam === 'encdec' ? '6 × 12d² + 6 × 16d²' : m.L + ' × 12 × ' + m.d + '²') + '</span>' +
      '<span><i style="--c:var(--w2)"></i>Orange: word embeddings, ' + num(m.V) + ' × ' + m.d + '</span>' +
      '<span><i style="--c:var(--w3)"></i>Purple: learned positions, ' + (m.P ? num(m.P) + ' × ' + m.d : 'none (T5 uses relative positions)') + '</span>';
    $('#cfg-fam').textContent = FAM[m.fam][0];
    $('#cfg-est').textContent = M(est.total);
    $('#cfg-rep').textContent = m.rep;
    const share = (100 * est.emb / est.total).toFixed(0);
    $('#cfg-ins').innerHTML = 'Estimate <b>' + num(est.total) + '</b> weights. The word embeddings are <b>' + share + '%</b> of it' +
      (m.fam === 'enc' && m.L === 6 ? ': that is why halving the layers of BERT does not halve the model.' : m.fam === 'dec' ? ': GPT-2\'s large vocabulary of 50,257 tokens costs ' + M(est.emb) + '.' : m.fam === 'encdec' ? '. T5 shares one embedding table between the encoder and the decoder.' : '.');
  }
  seg($('#cfg-pick'), showCfg)('distilbert-base-uncased');

  const tb = Array.from(document.querySelectorAll('#task-pick button'));
  function showTask(k) {
    tb.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === k ? 'true' : 'false'));
    const t = TASKS[k], f = FAM[t[1]];
    $('#task-card').innerHTML = '<span class="who">Your pick</span><p><span class="fam" style="--c:' + f[1] + '">' + f[0] + '</span></p>' +
      '<p>Pipeline task: <code>' + t[0] + '</code><br>Model in this unit: <code>' + t[2] + '</code><br>Where you run it: ' + t[3] + '</p>' +
      '<p class="small"><code>pipeline("' + t[0].split(' ')[0] + '", model="' + t[2] + '")</code></p>';
    $('#task-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue: encoder-only, reads both ways</span><span><i style="--c:var(--w2)"></i>Orange: decoder-only, writes left to right</span><span><i style="--c:var(--w3)"></i>Purple: encoder-decoder, reads then writes</span>';
  }
  tb.forEach(b => b.addEventListener('click', () => showTask(b.dataset.v)));
  showTask('sent');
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
