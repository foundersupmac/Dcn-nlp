/* Practical 1.2: Tokenization and encoding in practice. Generated page script: own part first, then the common part. */
(function () {
  'use strict';
  /* ---------- toy tokenizers (no DOM; the verifier runs this in node) ---------- */
  const az = 'abcdefghijklmnopqrstuvwxyz0123456789'.split('');
  const WP = new Set(['saree', 'sar', '##ee', '##ees', 'shop', 'accepts', 'accept', '##s', 'upi', 'payments', 'payment', 'pay', '##ment', 'is', 'so', 'soo', '##oo', '##o', 'nice', 'meera', 'bahut', 'sun', '##dar', 'hai', 'delivery', 'deliver', '##ed', 'delivered', 'bhi', 'fast', 'thi', 'the', 'and', 'not', 'paid', 'by', 'but', 'order', 'still', 'confirmed', 'please', 'check', 'thank', 'you', 'silk', 'surat', 'late', 'torn', 'my', 'refund', "'", '.', ',', '!', '?']
    .concat(az, az.map(c => '##' + c)));
  const BPE = new Set(['Me', 'era', "'s", 'Ġsaree', 'Ġsar', 'sare', 'ee', 'Ġshop', 'Ġaccepts', 'ĠUP', 'I', 'Ġpayments', 'Ġpay', 'ments', 'Ġis', 'Ġso', 'oo', 'ooo', 'Ġnice', 'Ġbah', 'ut', 'Ġsund', 'ar', 'Ġhai', 'Ġdelivery', 'Ġdelivered', 'Ġbh', 'i', 'Ġfast', 'Ġth', 'Sar', 'Ġthe', 'Ġorder', 'Ġnot', 'Ġby', 'Ġbut', 'Ġstill', 'Ġconfirmed', 'Ġplease', 'Ġcheck', 'Thank', 'Ġyou', 'Paid', 'Ġsilk', 'ĠSurat', '.', ',', '!']);
  const SP = new Set(['▁Meera', "'", 's', '▁saree', '▁sar', 'ee', 'eee', 'e', '▁shop', '▁accept', '▁UPI', '▁payment', '▁is', '▁so', 'oo', 'ooo', '▁nice', '▁Sar', '▁bahut', '▁sundar', '▁hai', ',', '▁delivery', '▁deliver', 'ed', '▁bhi', '▁fast', '▁thi', '▁the', '▁order', '▁not', '▁Paid', '▁by', '▁but', '▁still', '▁confirmed', '▁please', '▁check', '▁Thank', '▁you', '!', '.', '▁',
    '▁मेरी', '▁साड़ी', '▁अभी', '▁तक', '▁नहीं', '▁आई', '▁મારી', '▁સાડી', '▁ફ', 'ાટી', '▁ગઈ']);
  const PRESETS = ["Meera's saree shop accepts UPI payments.", 'sareeeee is soooo nice', 'Saree bahut sundar hai, delivery bhi fast thi', 'मेरी साड़ी अभी तक नहीं आई', 'મારી સાડી ફાટી ગઈ'];
  const BATCH = ['Saree delivered.', 'Paid by UPI but the order is still not confirmed, please check.', 'Thank you!'];

  /* greedy longest match over code points; pre is the prefix for pieces after the first */
  function longest(word, has, pre) {
    const cs = Array.from(word), out = [];
    let i = 0;
    while (i < cs.length) {
      let j = cs.length, got = null;
      for (; j > i; j--) {
        const s = (i > 0 ? pre : '') + cs.slice(i, j).join('');
        if (has(s)) { got = s; break; }
      }
      if (got === null) return null;
      out.push(got); i = j;
    }
    return out;
  }
  /* WordPiece: lower case, split on spaces and punctuation, [UNK] for a word that cannot be built */
  function wordpiece(text) {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean).flatMap(w => w.match(/[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}\s]/gu) || []);
    const out = [];
    words.forEach(w => { const p = longest(w, s => WP.has(s), '##'); if (p) p.forEach(x => out.push(x)); else out.push('[UNK]'); });
    return out;
  }
  /* Byte-level BPE (toy): GPT-2 style pre-split, Ġ for a leading space, unknown characters become their UTF-8 bytes */
  function utf8(ch) {
    const c = ch.codePointAt(0);
    const b = c < 0x80 ? [c] : c < 0x800 ? [0xC0 | (c >> 6), 0x80 | (c & 63)] :
      c < 0x10000 ? [0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)] :
      [0xF0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)];
    return b.map(x => '<' + x.toString(16).toUpperCase().padStart(2, '0') + '>');
  }
  function bytebpe(text) {
    const parts = text.match(/'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+/gu) || [];
    const out = [];
    parts.forEach(p => {
      const w = p.replace(/^ /, 'Ġ');
      const cs = Array.from(w);
      let i = 0;
      while (i < cs.length) {
        let j = cs.length, got = null;
        for (; j > i; j--) { const s = cs.slice(i, j).join(''); if (BPE.has(s) || (j - i === 1 && /^[\x21-\x7e]$/.test(s))) { got = s; break; } }
        if (got === null) {
          if (cs[i] === 'Ġ') { got = 'Ġ'; j = i + 1; out.push(got); i = j; continue; }
          utf8(cs[i]).forEach(b => out.push(b)); i++; continue;
        }
        out.push(got); i = j;
      }
    });
    return out;
  }
  /* SentencePiece (toy): ▁ before each word, single characters as fallback */
  function sentencepiece(text) {
    const out = [];
    text.split(/\s+/).filter(Boolean).forEach(w => {
      const p = longest('▁' + w, s => SP.has(s) || Array.from(s).length === 1, '');
      p.forEach(x => out.push(x));
    });
    return out;
  }
  const SPECIAL = [['[CLS]', '[SEP]'], null, ['<s>', '</s>']];
  function encodeAll(text, special) {
    return [wordpiece(text), bytebpe(text), sentencepiece(text)].map((t, k) => (special && SPECIAL[k]) ? [SPECIAL[k][0]].concat(t, [SPECIAL[k][1]]) : t);
  }
  /* batch builder: returns rows of tokens, masks and an error flag, like tokenizer(batch, padding, truncation, max_length, return_tensors="pt") */
  function buildBatch(texts, padding, trunc, maxLen) {
    const rows = texts.map(t => {
      let body = wordpiece(t), cut = 0;
      if (trunc && body.length + 2 > maxLen) { cut = body.length + 2 - maxLen; body = body.slice(0, maxLen - 2); }
      return { toks: ['[CLS]'].concat(body, ['[SEP]']), cut };
    });
    const lens = rows.map(r => r.toks.length);
    let target = null;
    if (padding === 'longest') target = Math.max.apply(null, lens);
    if (padding === 'max_length') target = maxLen;
    rows.forEach(r => { r.real = r.toks.length; while (target !== null && r.toks.length < target) r.toks.push('[PAD]'); r.mask = r.toks.map(x => x === '[PAD]' ? 0 : 1); });
    const out = rows.map(r => r.toks.length);
    const okShape = out.every(n => n === out[0]);
    return { rows, ok: okShape, shape: okShape ? [rows.length, out[0]] : null, lens: out,
      real: rows.reduce((a, r) => a + r.real, 0), pads: rows.reduce((a, r) => a + r.mask.filter(x => x === 0).length, 0), cut: rows.reduce((a, r) => a + r.cut, 0) };
  }
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.P12 = { wordpiece, bytebpe, sentencepiece, encodeAll, buildBatch, PRESETS, BATCH, WP: Array.from(WP), BPE: Array.from(BPE), SP: Array.from(SP) };
  if (typeof document === 'undefined' || !window.Cls) return;

  /* ---------- page ---------- */
  const { $, seg } = window.Cls;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NAMES = ['WordPiece (BERT style)', 'Byte-level BPE (GPT-2 style)', 'SentencePiece (XLM-R style)'];
  let special = true, text = PRESETS[0];
  function cls(t, k, i) {
    if (['[CLS]', '[SEP]', '<s>', '</s>'].includes(t)) return 'sp';
    if (t === '[UNK]') return 'unk';
    if (/^<[0-9A-F]{2}>$/.test(t)) return 'by';
    if (k === 0) return t.startsWith('##') ? 'ct' : 'st';
    if (k === 1) return (t.startsWith('Ġ') || i === 0) ? 'st' : 'ct';
    return t.startsWith('▁') ? 'st' : 'ct';
  }
  function showTok() {
    const enc = encodeAll(text, special);
    const words = text.split(/\s+/).filter(Boolean).length || 1;
    $('#tok-out').innerHTML = enc.map((t, k) => '<div class="tokrow"><h4>' + NAMES[k] + ' · ' + t.length + ' tokens</h4>' +
      (t.length ? t.map((x, i) => '<span class="tk ' + cls(x, k, special && k !== 1 ? i - 1 : i) + '">' + esc(x) + '</span>').join('') : '<span class="dim">Type a message.</span>') + '</div>').join('');
    enc.forEach((t, k) => { $('#tok-n' + k).textContent = t.length + ' (' + (t.length / words).toFixed(1) + ' per word)'; });
    const unk = enc[0].includes('[UNK]'), bytes = enc[1].filter(x => /^<[0-9A-F]{2}>$/.test(x)).length;
    $('#tok-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue: a piece that starts a word</span><span><i style="--c:var(--w2)"></i>Orange: a piece that continues a word</span>' +
      (special ? '<span><i style="--c:var(--w3)"></i>Purple: special tokens added by the tokenizer</span>' : '') +
      (bytes ? '<span><i class="dash" style="--c:var(--wbase)"></i>Grey dashed: one raw UTF-8 byte</span>' : '') +
      (unk ? '<span><i style="--c:var(--bad)"></i>Red: [UNK], the word is lost</span>' : '');
    $('#tok-ins').innerHTML = unk ? 'WordPiece could not build a word from its vocabulary, so the <b>whole word</b> became <b>[UNK]</b>: the model sees nothing of it.' :
      bytes ? 'Byte-level BPE never fails, but here it spent <b>' + bytes + '</b> tokens on raw bytes (3 bytes for each Hindi or Gujarati letter in UTF-8). SentencePiece, trained on Indian languages, needs far fewer.' :
      'All three can write this message. Compare the counts: the tokenizer with the fewest tokens per word knows this kind of text best.';
  }
  seg($('#tok-pick'), v => { text = PRESETS[+v]; $('#tok-in').value = text; showTok(); })('0');
  $('#tok-in').addEventListener('input', e => { text = e.target.value; showTok(); });
  seg($('#tok-sp'), v => { special = v === 'on'; showTok(); })('on');

  let pad = 'longest', trunc = true, maxLen = 8;
  function showBatch() {
    const b = buildBatch(BATCH, pad, trunc, maxLen);
    $('#b-maxv').textContent = maxLen;
    $('#b-out').innerHTML = b.rows.map((r, k) => {
      const full = ['[CLS]'].concat(wordpiece(BATCH[k]), ['[SEP]']);
      const lost = r.cut ? full.slice(maxLen - 1, maxLen - 1 + r.cut) : [];
      return '<div class="brow"><div>' + r.toks.map(x => '<span class="tk ' + (x === '[PAD]' ? 'pad' : ['[CLS]', '[SEP]'].includes(x) ? 'sp' : 'st') + '">' + esc(x) + '</span>').join('') +
        lost.map(x => '<span class="tk cut">' + esc(x) + '</span>').join('') + '</div><div class="mask">mask ' + r.mask.map(m => '<b class="' + (m ? '' : 'z') + '">' + m + '</b>').join('') + '</div></div>';
    }).join('');
    $('#b-key').innerHTML = '<span><i style="--c:var(--w1)"></i>Blue: real tokens (mask 1)</span><span><i style="--c:var(--w3)"></i>Purple: [CLS] and [SEP] (mask 1)</span>' +
      (b.pads ? '<span><i class="dash" style="--c:var(--wbase)"></i>Grey dashed: [PAD] (mask 0)</span>' : '') + (b.cut ? '<span><i style="--c:var(--bad)"></i>Red, struck out: tokens cut by truncation</span>' : '');
    $('#b-shape').textContent = b.ok ? '(' + b.shape.join(', ') + ')' : 'none';
    $('#b-real').textContent = b.real;
    $('#b-pads').textContent = b.pads;
    $('#b-cut').textContent = b.cut;
    const v = $('#b-verdict');
    v.className = 'verdict ' + (b.ok ? 'ok' : 'bad');
    v.innerHTML = b.ok ? 'One tensor of shape (' + b.shape.join(', ') + '). ' + (b.pads ? b.pads + ' of its ' + (b.shape[0] * b.shape[1]) + ' places are pads.' : 'No pads were needed.') :
      'ValueError: rows have lengths ' + b.lens.join(', ') + ', so they cannot make one tensor. ' + (pad === 'false' ? 'Turn padding on.' : 'Turn truncation on, so long rows are cut to max_length.');
  }
  seg($('#b-pad'), v => { pad = v; showBatch(); })('longest');
  seg($('#b-tr'), v => { trunc = v === '1'; showBatch(); })('1');
  $('#b-max').addEventListener('input', e => { maxLen = +e.target.value; showBatch(); });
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
