/* CRC by modulo-2 long division, step by step.
   Shared by the browser page and the Node test (tests/test_crc.js).
   Bits are strings of '0' and '1', most significant bit first. */
(function (root) {
  'use strict';

  function isBits(s) { return typeof s === 'string' && /^[01]+$/.test(s); }

  function xor(a, b) {
    let out = '';
    for (let i = 0; i < a.length; i++) out += a[i] === b[i] ? '0' : '1';
    return out;
  }

  /* Long division of `dividend` by `divisor` (generator).
     Forouzan's method: look at the leftmost bit of the current window;
     if it is 1, XOR with the divisor; if 0, XOR with all zeros.
     Returns every step so the page can draw it. */
  function divide(dividend, divisor) {
    const r = divisor.length - 1;
    const zeros = '0'.repeat(r + 1);
    const steps = [];
    let win = dividend.slice(0, r + 1);
    let remainder = '';
    let quotient = '';
    for (let i = 0; i + r < dividend.length; i++) {
      const lead = win[0];
      const used = lead === '1' ? divisor : zeros;
      const x = xor(win, used);
      quotient += lead;
      const rest = x.slice(1);
      const nextIndex = i + r + 1;
      const brought = nextIndex < dividend.length ? dividend[nextIndex] : null;
      steps.push({ i: i, win: win, lead: lead, used: used, x: x, rest: rest, brought: brought });
      if (brought !== null) win = rest + brought; else remainder = rest;
    }
    return { steps: steps, remainder: remainder, quotient: quotient };
  }

  /* Sender: append r zeros, divide, put the remainder in place of the zeros. */
  function encode(data, gen) {
    validate(data, gen);
    const r = gen.length - 1;
    const augmented = data + '0'.repeat(r);
    const d = divide(augmented, gen);
    return { r: r, augmented: augmented, remainder: d.remainder, quotient: d.quotient, codeword: data + d.remainder, steps: d.steps };
  }

  /* Receiver: divide the received word; a syndrome of all zeros means "accept". */
  function check(received, gen) {
    if (!isBits(received)) throw new Error('Received word must contain only 0 and 1.');
    if (received.length < gen.length) throw new Error('Received word is shorter than the generator.');
    const d = divide(received, gen);
    const ok = /^0+$/.test(d.remainder);
    return { syndrome: d.remainder, ok: ok, steps: d.steps, quotient: d.quotient };
  }

  function validate(data, gen) {
    if (!isBits(data)) throw new Error('Dataword must contain only 0 and 1.');
    if (!isBits(gen)) throw new Error('Generator must contain only 0 and 1.');
    if (gen.length < 2) throw new Error('Generator needs at least 2 bits (degree 1 or more).');
    if (gen[0] !== '1') throw new Error('Generator must start with 1 (its highest power).');
  }

  /* 1011 -> "x³ + x + 1" */
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  function sup(n) { return String(n).split('').map(c => SUP[c]).join(''); }
  function toPoly(bits) {
    const terms = [];
    const n = bits.length - 1;
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] !== '1') continue;
      const p = n - i;
      terms.push(p === 0 ? '1' : p === 1 ? 'x' : 'x' + sup(p));
    }
    return terms.length ? terms.join(' + ') : '0';
  }

  /* "x^3 + x + 1" or "x3+x+1" -> "1011" */
  function fromPoly(text) {
    const t = text.replace(/\s+/g, '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + m.split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join(''));
    if (!t) throw new Error('Empty polynomial.');
    const powers = new Set();
    t.split('+').forEach(term => {
      if (term === '1') powers.add(0);
      else if (term === 'x') powers.add(1);
      else {
        const m = term.match(/^x\^?(\d+)$/);
        if (!m) throw new Error('Cannot read the term "' + term + '".');
        powers.add(+m[1]);
      }
    });
    const max = Math.max(...powers);
    let bits = '';
    for (let p = max; p >= 0; p--) bits += powers.has(p) ? '1' : '0';
    return bits;
  }

  const api = { isBits, xor, divide, encode, check, toPoly, fromPoly, validate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CRC = api;
})(this);
