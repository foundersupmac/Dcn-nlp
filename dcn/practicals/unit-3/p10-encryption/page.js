/* DCN Practical 3.10 · String encryption and decryption
   Caesar, keyword substitution, XOR with a repeating key, and frequency
   analysis. The core follows encrypt.c, so both give the same output. */
(function () {
  'use strict';
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  /* English letter frequencies in percent, A to Z (same table as encrypt.c) */
  const EN = [8.167, 1.492, 2.782, 4.253, 12.702, 2.228, 2.015, 6.094, 6.966, 0.153, 0.772, 4.025, 2.406,
    6.749, 7.507, 1.929, 0.095, 5.987, 6.327, 9.056, 2.758, 0.978, 2.360, 0.150, 1.974, 0.074];

  /* ---------- core ---------- */
  const isU = c => c >= 'A' && c <= 'Z', isL = c => c >= 'a' && c <= 'z';
  function caesar(s, k) {
    k = ((k % 26) + 26) % 26;
    let o = '';
    for (const c of s) {
      if (isU(c)) o += A[(c.charCodeAt(0) - 65 + k) % 26];
      else if (isL(c)) o += A[(c.charCodeAt(0) - 97 + k) % 26].toLowerCase();
      else o += c;
    }
    return o;
  }
  function keyAlphabet(word) {
    const used = new Set();
    let key = '';
    for (const c of String(word).toUpperCase()) if (isU(c) && !used.has(c)) { used.add(c); key += c; }
    if (!key) return null;
    for (const c of A) if (!used.has(c)) key += c;
    return key;
  }
  function substitute(s, from, to) {
    let o = '';
    for (const c of s) {
      if (isU(c)) o += to[from.indexOf(c)];
      else if (isL(c)) o += to[from.indexOf(c.toUpperCase())].toLowerCase();
      else o += c;
    }
    return o;
  }
  const bytes = s => Array.from(s, c => c.charCodeAt(0) & 255);
  function xor(data, key) {
    const k = bytes(key);
    if (!k.length) return null;
    return data.map((b, i) => b ^ k[i % k.length]);
  }
  const toHex = arr => arr.map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  function parseHex(s) {
    const t = String(s).trim();
    if (!t) return [];
    const parts = t.split(/[\s,]+/);
    if (parts.some(p => !/^[0-9a-fA-F]{1,2}$/.test(p))) return null;
    return parts.map(p => parseInt(p, 16));
  }
  function counts(s) {
    const c = Array(26).fill(0);
    let total = 0;
    for (const ch of s) { const u = ch.toUpperCase(); if (isU(u)) { c[u.charCodeAt(0) - 65]++; total++; } }
    return { c, total };
  }
  function topLetters(s, n) {
    const { c } = counts(s), cnt = c.slice(), out = [];
    for (let j = 0; j < (n || 3); j++) {
      let best = -1;
      for (let i = 0; i < 26; i++) if (cnt[i] > 0 && (best < 0 || cnt[i] > cnt[best])) best = i;
      if (best < 0) break;
      out.push([A[best], cnt[best]]); cnt[best] = -1;
    }
    return out;
  }
  function chi(s) {
    const { c, total } = counts(s);
    if (!total) return 0;
    let x = 0;
    for (let i = 0; i < 26; i++) { const e = EN[i] / 100 * total; x += (c[i] - e) * (c[i] - e) / e; }
    return x;
  }
  function breakCaesar(cipher) {
    const rows = [];
    let best = 1, bestChi = 0;
    for (let k = 1; k <= 25; k++) {
      const p = caesar(cipher, 26 - k), x = chi(p);
      rows.push({ k, chi: x, text: p });
      if (k === 1 || x < bestChi) { bestChi = x; best = k; }
    }
    return { rows, best, text: caesar(cipher, 26 - best) };
  }
  window.CipherCore = { caesar, keyAlphabet, substitute, xor, toHex, parseHex, counts, topLetters, chi, breakCaesar, bytes, EN, A };

  if (typeof document === 'undefined') return;
  const { $, $$ } = window.Cls;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const keyHTML = items => items.map(([c, t, dash]) => '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');

  /* copy buttons */
  $$('button.copy[data-copy]').forEach(b => b.addEventListener('click', () => {
    const src = document.getElementById(b.dataset.copy);
    const txt = src ? src.textContent : '';
    const done = ok => { b.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { b.textContent = 'Copy'; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), () => done(false));
    else {
      const r = document.createRange(); r.selectNodeContents(src);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      done(ok);
    }
  }));

  /* ---------- pieces drawn in HTML ---------- */
  function strip(from, to, used) {
    let h = '<div class="astrip"><div class="arow"><span class="lb">plain</span>';
    for (let i = 0; i < 26; i++) h += '<span class="' + (used && used.has(from[i]) ? 'u' : '') + '">' + from[i] + '</span>';
    h += '</div><div class="arow c"><span class="lb">cipher</span>';
    for (let i = 0; i < 26; i++) h += '<span class="' + (used && used.has(from[i]) ? 'u' : '') + (to[i] === from[i] ? ' same' : '') + '">' + to[i] + '</span>';
    return h + '</div></div>';
  }
  function bars(s, o) {
    const { c, total } = counts(s);
    o = o || {};
    const order = o.sorted ? [...Array(26).keys()].sort((a, b) => c[b] - c[a] || a - b) : [...Array(26).keys()];
    const enOrder = [...Array(26).keys()].sort((a, b) => EN[b] - EN[a]);
    const mx = Math.max(13, ...c.map(x => total ? x / total * 100 : 0));
    let h = '<div class="fbars' + (o.small ? ' small' : '') + '" role="img" aria-label="Letter frequencies">';
    order.forEach((i, r) => {
      const p = total ? c[i] / total * 100 : 0;
      const ei = o.sorted ? enOrder[r] : i;
      h += '<div class="fb1"><div class="bb"><i class="en" style="height:' + (EN[ei] / mx * 100).toFixed(1) + '%" title="English ' + A[ei] + ' ' + EN[ei] + '%"></i>' +
        '<i class="tx" style="height:' + (p / mx * 100).toFixed(1) + '%" title="' + A[i] + ' ' + p.toFixed(1) + '%"></i></div><span>' + A[i] + (o.sorted ? '<small>' + A[ei] + '</small>' : '') + '</span></div>';
    });
    return h + '</div>';
  }
  const BARKEY = sorted => keyHTML([['w1', sorted ? 'Blue: English letters, most common first (E, T, A, O ...)' : 'Blue: normal English frequency'],
    ['w2', sorted ? 'Orange: letters of your text, most common first' : 'Orange: frequency in this text']]);

  /* ---------- scroll scene ---------- */
  const SC = $('#en-scene');
  if (SC) {
    const P = 'SEND TEN SAREES TO DELHI';
    const KA = keyAlphabet('ZEBRAS');
    const LONG = 'MEERA SENDS THE ORDER FOR TEN SILK SAREES AND TWENTY COTTON SAREES TO THE DELHI BRANCH EVERY MONDAY BEFORE THE EVENING TRAIN LEAVES THE STATION';
    const line = (l, t, cls) => '<div class="mline"><span class="lb">' + l + '</span><code class="' + (cls || '') + '">' + esc(t) + '</code></div>';
    const used = new Set(P.replace(/[^A-Z]/g, ''));
    const S = [
      () => line('plain', P) + '<p class="dim sm">Meera\'s order, readable by anyone on the path.</p>',
      () => strip(A, caesar(A, 3), used) + line('plain', P) + line('cipher', caesar(P, 3), 'c'),
      () => strip(A, caesar(A, 3), used) + line('cipher', 'VHQG', 'c') + line('plain', '????'),
      () => '<div class="brute">' + [1, 2, 3, 4, 5, 6].map(k => '<div class="' + (k === 3 ? 'hit' : '') + '">shift ' + k + ': ' + esc(caesar(caesar(P, 3), 26 - k)) + '</div>').join('') + '<div class="dim">… only 25 shifts to try</div></div>',
      () => strip(A, KA, used) + line('plain', P) + line('cipher', substitute(P, A, KA), 'c'),
      () => strip(A, KA, used) + '<p class="sm"><b>How many keys?</b></p>',
      () => bars(substitute(LONG, A, KA), { sorted: true, small: true }) + '<p class="dim sm">Cipher text of a longer order, letters sorted by count.</p>',
      () => '<div class="xgrid">' + xorRows('SEND', 'KEY') + '</div>',
      () => '<div class="xgrid">' + xorRows('SEND', 'KEY', true) + '</div>',
      () => '<div class="xgrid">' + knownRows('SEND', 'KEY') + '</div>',
      () => line('cipher', 'AES-128: 10 rounds of substitution and mixing, 2¹²⁸ keys', 'c') + '<p class="dim sm">Used inside HTTPS (TLS), Wi-Fi WPA2 and UPI apps.</p>'
    ];
    const KEYS = [
      [], [['w2', 'Orange letters: the cipher alphabet, shifted by 3']], [['w2', 'Orange: cipher alphabet, shift 3']], [['ok', 'Green: the shift that gives English']],
      [['w2', 'Orange: the ZEBRAS key alphabet']], [['w2', 'Orange: key alphabet']], null,
      [['w1', 'Blue: message bits'], ['w2', 'Orange: key bits'], ['w3', 'Purple: XOR result']],
      [['w3', 'Purple: cipher bits'], ['w2', 'Orange: key bits'], ['w1', 'Blue: message again']],
      [['w3', 'Purple: cipher'], ['w1', 'Blue: known plain text'], ['w2', 'Orange: the key falls out']], []
    ];
    const C = ['Plain text', 'Caesar, shift 3', 'Decrypt it', 'Try every shift', 'Keyword alphabet ZEBRAS', 'Count the keys', 'Frequencies survive', 'XOR with KEY', 'XOR again', 'Known plain text', 'Modern ciphers'];
    const draw = i => {
      SC.innerHTML = S[i]();
      $('#en-scene-key').innerHTML = KEYS[i] === null ? BARKEY(true) : keyHTML(KEYS[i]);
      $('#en-scene-count').innerHTML = C[i];
    };
    draw(0);
    Path.scrolly($('#en-scrolly'), i => draw(i));
  }
  function bin8(b) { return b.toString(2).padStart(8, '0'); }
  function xorRows(m, k, back) {
    const mb = bytes(m), c = xor(mb, k), kb = bytes(k);
    let h = '<table class="t xt"><thead><tr><th></th>' + mb.map((_, i) => '<th>' + esc(m[i]) + '</th>').join('') + '</tr></thead><tbody>';
    if (!back) {
      h += '<tr class="m"><td>message</td>' + mb.map(b => '<td>' + bin8(b) + '</td>').join('') + '</tr>';
      h += '<tr class="k"><td>key</td>' + mb.map((_, i) => '<td>' + bin8(kb[i % kb.length]) + '</td>').join('') + '</tr>';
      h += '<tr class="x"><td>XOR</td>' + c.map(b => '<td>' + bin8(b) + '<br><small>' + toHex([b]) + '</small></td>').join('') + '</tr>';
    } else {
      h += '<tr class="x"><td>cipher</td>' + c.map(b => '<td>' + bin8(b) + '</td>').join('') + '</tr>';
      h += '<tr class="k"><td>key</td>' + mb.map((_, i) => '<td>' + bin8(kb[i % kb.length]) + '</td>').join('') + '</tr>';
      h += '<tr class="m"><td>XOR</td>' + mb.map((b, i) => '<td>' + bin8(b) + '<br><small>' + esc(m[i]) + '</small></td>').join('') + '</tr>';
    }
    return h + '</tbody></table>';
  }
  function knownRows(m, k) {
    const mb = bytes(m), c = xor(mb, k);
    let h = '<table class="t xt"><tbody>';
    h += '<tr class="x"><td>cipher</td>' + c.map(b => '<td>' + toHex([b]) + '</td>').join('') + '</tr>';
    h += '<tr class="m"><td>guessed plain</td>' + mb.map((_, i) => '<td>' + esc(m[i]) + '</td>').join('') + '</tr>';
    h += '<tr class="k"><td>XOR = key</td>' + c.map((b, i) => '<td>' + esc(String.fromCharCode(b ^ mb[i])) + '</td>').join('') + '</tr>';
    return h + '</tbody></table>';
  }

  /* ---------- the lab ---------- */
  const lab = $('#lab-en');
  if (!lab) return;
  const tIn = $('#en-text'), kSl = $('#en-k'), kw = $('#en-kw'), xk = $('#en-xk'), out = $('#en-out'), err = $('#en-err');
  let mode = 'caesar', dir = 'enc';

  function update() {
    $('#en-kv').textContent = kSl.value;
    $$('.kfield').forEach(f => { f.style.display = f.dataset.m === mode ? '' : 'none'; });
    $('#en-in-label').textContent = mode === 'xor' && dir === 'dec' ? 'Ciphertext as hex bytes (for example 18 00 17 0F)' : dir === 'enc' ? 'Message (plaintext)' : 'Ciphertext';
    err.style.display = 'none';
    const s = tIn.value;
    let res = '', extra = '', cipherText = '';
    if (mode === 'caesar') {
      const k = +kSl.value;
      res = dir === 'enc' ? caesar(s, k) : caesar(s, 26 - k);
      cipherText = dir === 'enc' ? res : s;
      extra = strip(A, caesar(A, k), new Set(s.toUpperCase().replace(/[^A-Z]/g, '')));
      $('#en-cmd').textContent = '1, ' + s + ', ' + (dir === 'enc' ? k : 26 - k);
    } else if (mode === 'sub') {
      const KA = keyAlphabet(kw.value);
      if (!KA) { err.textContent = 'The keyword needs at least one letter.'; err.style.display = 'block'; out.textContent = ''; return; }
      res = dir === 'enc' ? substitute(s, A, KA) : substitute(s, KA, A);
      cipherText = dir === 'enc' ? res : s;
      const same = [...A].filter((c, i) => KA[i] === c);
      extra = strip(A, KA, new Set(s.toUpperCase().replace(/[^A-Z]/g, ''))) + '<p class="dim sm">Key alphabet: <code>' + KA + '</code>' + (same.length ? '. ' + same.length + ' letter' + (same.length > 1 ? 's' : '') + ' map to themselves (' + same.join(', ') + '): a weak key.' : '') + '</p>';
      $('#en-cmd').textContent = '2, ' + (dir === 'enc' ? s : '(type the plaintext)') + ', ' + kw.value;
    } else {
      if (!xk.value) { err.textContent = 'The key cannot be empty.'; err.style.display = 'block'; out.textContent = ''; return; }
      if (dir === 'enc') {
        const c = xor(bytes(s), xk.value);
        res = toHex(c);
        cipherText = '';
        extra = '<div class="xgrid">' + xorTable(s, xk.value) + '</div>';
      } else {
        const h = parseHex(s);
        if (!h) { err.textContent = 'Type hex bytes such as 18 00 17 0F, separated by spaces.'; err.style.display = 'block'; out.textContent = ''; return; }
        res = String.fromCharCode(...xor(h, xk.value));
        extra = '<p class="dim sm">XOR with the same key undoes XOR: (m ⊕ k) ⊕ k = m.</p>';
      }
      $('#en-cmd').textContent = '3, ' + (dir === 'enc' ? s : '(type the plaintext)') + ', ' + xk.value;
    }
    out.textContent = res;
    $('#en-extra').innerHTML = extra;
    /* frequency analysis of the ciphertext */
    const fa = $('#en-fa');
    if (mode === 'xor') {
      const c = dir === 'enc' ? xor(bytes(s), xk.value) : (parseHex(s) || []);
      const kl = xk.value.length;
      fa.innerHTML = '<p>XOR output is bytes, not letters, so a letter count does not apply directly. The weakness is the <b>repeating key</b>: bytes ' + kl + ' places apart were XORed with the same key byte. ' +
        (c.length > kl ? 'Here byte 1 and byte ' + (kl + 1) + ' both used key byte <code>' + toHex([xk.value.charCodeAt(0) & 255]) + '</code>.' : '') +
        ' If an attacker can guess any ' + kl + ' plaintext characters (for example the start "Dear"), cipher ⊕ plain gives the key at once.</p>';
      $('#en-fa-key').innerHTML = '';
      $('#en-break').innerHTML = '';
    } else {
      fa.innerHTML = bars(cipherText, { sorted: mode === 'sub' });
      $('#en-fa-key').innerHTML = BARKEY(mode === 'sub');
      const top = topLetters(cipherText, 3);
      let br = '';
      if (mode === 'caesar') {
        const B = breakCaesar(cipherText);
        const rows = B.rows.slice().sort((a, b) => a.chi - b.chi).slice(0, 5);
        br = '<p><b>Break it:</b> try all 25 shifts and score each against English (chi-square, lower is more English). Best 5:</p><div class="tablewrap"><table class="t" style="min-width:0"><thead><tr><th>Shift</th><th>Score</th><th>Decryption</th></tr></thead><tbody>' +
          rows.map(r => '<tr class="' + (r.k === B.best ? 'best' : '') + '"><td>' + r.k + '</td><td>' + r.chi.toFixed(1) + '</td><td>' + esc(r.text.slice(0, 40)) + '</td></tr>').join('') + '</tbody></table></div>' +
          '<p>Best guess: <b class="' + (dir === 'enc' && B.best === +kSl.value ? 'okc' : '') + '">shift ' + B.best + '</b>' + (dir === 'enc' ? (B.best === +kSl.value ? ', the real key. Broken without knowing it.' : '. The real key is ' + kSl.value + ': this text is too short for counting to work. Type a longer sentence.') : '.') + '</p>';
      } else {
        br = '<p>Most common cipher letters: <b>' + top.map(t => t[0] + ' (' + t[1] + ')').join(', ') + '</b>. In English the most common are E, T, A. ' +
          'An attacker guesses that the top cipher letter stands for E, then works out short words like THE and AND.</p>';
      }
      $('#en-break').innerHTML = br;
    }
    $('#en-insight').innerHTML = mode === 'caesar' ? 'Caesar has only <b>25</b> useful keys, so a computer, or a patient student, tries them all.'
      : mode === 'sub' ? 'A keyword alphabet is one of 26! ≈ 4 × 10²⁶ possible keys, far too many to try. But every plain E still becomes the same cipher letter, so the <b>shape</b> of the frequency bars stays the same, and counting breaks it.'
        : 'XOR with a key as long as the message, truly random and never reused, is the one-time pad and cannot be broken. A short repeating key like this one is weak.';
  }
  function xorTable(m, k) {
    const mb = bytes(m).slice(0, 8), c = xor(mb, k), kb = bytes(k);
    let h = '<table class="t xt"><thead><tr><th></th>' + mb.map((b) => '<th>' + esc(String.fromCharCode(b)) + '</th>').join('') + '</tr></thead><tbody>';
    h += '<tr class="m"><td>message</td>' + mb.map(b => '<td>' + bin8(b) + '</td>').join('') + '</tr>';
    h += '<tr class="k"><td>key</td>' + mb.map((_, i) => '<td>' + bin8(kb[i % kb.length]) + '</td>').join('') + '</tr>';
    h += '<tr class="x"><td>XOR</td>' + c.map(b => '<td>' + bin8(b) + '<br><small>' + toHex([b]) + '</small></td>').join('') + '</tr>';
    return h + '</tbody></table>' + (bytes(m).length > 8 ? '<p class="dim sm">First 8 bytes shown.</p>' : '');
  }
  const pickDir = Cls.seg($('#en-dir'), v => {
    if (v !== dir) {
      /* swap: put the current output in the input box so the student can undo it */
      const o = out.textContent;
      dir = v;
      if (o) tIn.value = o;
    }
    update();
  });
  const pickMode = Cls.seg($('#en-mode'), v => {
    mode = v;
    /* a new cipher starts from Encrypt with a readable message */
    if (/^[0-9A-Fa-f]{2}( [0-9A-Fa-f]{2})+$/.test(tIn.value.trim())) tIn.value = 'Send ten sarees to Delhi';
    dir = 'enc';
    pickDir('enc');
  });
  pickMode('caesar');
  [tIn, kSl, kw, xk].forEach(e => e.addEventListener('input', update));
})();
