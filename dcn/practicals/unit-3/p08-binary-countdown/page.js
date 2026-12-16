/* DCN Practical 3.8 · Binary countdown
   The core follows binary_countdown.c: bits are sent most significant first,
   the channel ORs them, and a station that sent 0 but hears 1 drops out. */
(function () {
  'use strict';

  /* ---------- core ---------- */
  const toBin = (v, b) => v.toString(2).padStart(b, '0');
  function parse(str, b) {
    const parts = String(str).trim().split(/[\s,]+/).filter(Boolean);
    if (!parts.length) return { error: 'Type at least one address.' };
    const out = [];
    for (const p of parts) {
      if (!/^[01]+$/.test(p)) return { error: '"' + p + '" is not binary. Use only 0 and 1.' };
      if (p.length !== b) return { error: '"' + p + '" has ' + p.length + ' bits; every address needs ' + b + ' bits.' };
      const v = parseInt(p, 2);
      if (out.includes(v)) return { error: 'Address ' + p + ' appears twice. Addresses must be different.' };
      out.push(v);
    }
    if (out.length > 16) return { error: 'At most 16 stations.' };
    return { addrs: out };
  }
  /* one arbitration among the stations in `who` (indexes into addrs) */
  function arbitrate(addrs, b, who) {
    const inn = who.slice();
    const rows = [];
    for (let j = 0; j < b; j++) {
      const shift = b - 1 - j;
      const sent = addrs.map((a, i) => inn.includes(i) ? (a >> shift) & 1 : null);
      const or = sent.some(x => x === 1) ? 1 : 0;
      const drops = inn.filter(i => or === 1 && ((addrs[i] >> shift) & 1) === 0);
      rows.push({ bit: j + 1, value: 1 << shift, sent, or, drops: drops.slice(), inBefore: inn.slice() });
      drops.forEach(i => inn.splice(inn.indexOf(i), 1));
    }
    return { rows, winner: inn[0] };
  }
  function run(addrs, b, d) {
    let waiting = addrs.map((_, i) => i);
    const rounds = [];
    while (waiting.length) {
      const r = arbitrate(addrs, b, waiting);
      r.contenders = waiting.slice();
      rounds.push(r);
      waiting = waiting.filter(i => i !== r.winner);
    }
    return { addrs, b, d, rounds, order: rounds.map(r => addrs[r.winner]), eff: d / (d + b) };
  }
  window.CountdownCore = { run, arbitrate, parse, toBin };

  if (typeof document === 'undefined') return;
  const { $, $$ } = window.Cls;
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

  /* ---------- the arbitration table ----------
     shows round r after `upto` bit times (0..b); winner marked when upto === b */
  function tableHTML(res, r, upto) {
    const R = res.rounds[r], b = res.b;
    let h = '<table class="t bct"><thead><tr><th>Station</th>';
    for (let j = 1; j <= b; j++) h += '<th class="' + (j === upto ? 'now' : '') + '">Bit ' + j + '<br><small>' + (1 << (b - j)) + 's</small></th>';
    h += '<th>Status</th></tr></thead><tbody>';
    R.contenders.forEach(i => {
      const bits = toBin(res.addrs[i], b);
      let droppedAt = 0;
      R.rows.forEach(row => { if (row.drops.includes(i)) droppedAt = row.bit; });
      const out = droppedAt && droppedAt <= upto;
      const won = upto === b && i === R.winner;
      h += '<tr class="' + (out ? 'out' : won ? 'win' : '') + '"><td>' + bits + ' <small>(' + res.addrs[i] + ')</small></td>';
      for (let j = 1; j <= b; j++) {
        let cls = j === upto ? 'now' : '';
        let v;
        if (j > upto) { v = bits[j - 1]; cls += ' later'; }
        else if (droppedAt && j > droppedAt) { v = '·'; cls += ' gone'; }
        else { v = bits[j - 1]; if (j === droppedAt) cls += ' drop'; }
        h += '<td class="' + cls.trim() + '">' + v + '</td>';
      }
      h += '<td>' + (out ? 'dropped out at bit ' + droppedAt : won ? 'wins, sends its frame' : 'still in') + '</td></tr>';
    });
    h += '<tr class="orrow"><td>Channel (OR)</td>';
    for (let j = 1; j <= b; j++) h += '<td class="' + (j === upto ? 'now' : j > upto ? 'later' : '') + '">' + (j <= upto ? R.rows[j - 1].or : '') + '</td>';
    h += '<td></td></tr></tbody></table>';
    return h;
  }
  const KEY = [['signal', 'Blue column: the bit being sent now'], ['bad', 'Red: lost this round, dropped out'], ['ok', 'Green: the winner, highest address']];

  /* ---------- scroll scene ---------- */
  const SC = $('#bc-scene');
  if (SC) {
    const P = parse('0010 0100 1001 1010', 4);
    const res = run(P.addrs, 4, 100);
    const S = [
      { r: 0, u: 0, c: 'Four stations want the channel' },
      { r: 0, u: 0, c: 'Bit 1: who drops out?' },
      { r: 0, u: 1, c: 'Bit 1: channel hears <b>1</b>; 0010 and 0100 drop out' },
      { r: 0, u: 2, c: 'Bit 2: both send 0, channel <b>0</b>, nobody drops' },
      { r: 0, u: 2, c: 'Who wins?' },
      { r: 0, u: 3, c: 'Bit 3: channel <b>1</b>; 1001 drops out' },
      { r: 0, u: 4, c: 'Winner <b style="color:var(--ok)">1010</b> (10)' },
      { r: 1, u: 4, c: 'Round 2: <b>1001</b> (9) wins' },
      { r: 2, u: 4, c: 'Round 3: <b>0100</b> (4) wins' },
      { r: 3, u: 4, c: 'Order: <b>10, 9, 4, 2</b>' },
      { r: 0, u: 4, c: 'Overhead: <b>4 bits</b> per frame' }
    ];
    const draw = i => {
      const s = S[i];
      SC.innerHTML = tableHTML(res, s.r, s.u);
      $('#bc-scene-key').innerHTML = keyHTML(KEY);
      $('#bc-scene-count').innerHTML = s.c;
    };
    draw(0);
    Path.scrolly($('#bc-scrolly'), i => draw(i));
  }

  /* ---------- the lab ---------- */
  const lab = $('#lab-bc');
  if (!lab) return;
  const inp = $('#bc-in'), err = $('#bc-err'), chips = $('#bc-chips'), dIn = $('#bc-d');
  let b = 4, stepper = null;

  function drawChips(sel) {
    let h = '';
    for (let v = 0; v < (1 << b); v++) {
      const on = sel.includes(v);
      h += '<button type="button" class="achip' + (on ? ' on' : '') + '" data-v="' + v + '" aria-pressed="' + on + '">' + toBin(v, b) + '<small>' + v + '</small></button>';
    }
    chips.innerHTML = h;
    $$('button', chips).forEach(btn => btn.addEventListener('click', () => {
      const v = +btn.dataset.v;
      const P = parse(inp.value, b);
      let cur = P.addrs || [];
      cur = cur.includes(v) ? cur.filter(x => x !== v) : cur.concat([v]).slice(-16);
      inp.value = cur.map(x => toBin(x, b)).join(' ');
      rebuild();
    }));
  }

  function rebuild() {
    const d = +dIn.value;
    $('#bc-dv').textContent = d;
    const P = parse(inp.value, b);
    drawChips(P.addrs || []);
    if (P.error) {
      err.style.display = 'block'; err.textContent = P.error;
      $('#bc-table').innerHTML = '';
      return;
    }
    err.style.display = 'none';
    const res = run(P.addrs, b, d);
    $('#bc-order').textContent = res.order.map(v => toBin(v, b) + ' (' + v + ')').join(', ');
    $('#bc-win').textContent = toBin(res.order[0], b);
    $('#bc-eff').textContent = res.eff.toFixed(4);
    $('#bc-bits').textContent = b;
    $('#bc-cmd').textContent = b + ', ' + P.addrs.length + ', ' + P.addrs.map(v => toBin(v, b)).join(' ') + ', ' + d;
    const steps = [];
    res.rounds.forEach((R, r) => {
      steps.push({ r, u: 0, caption: '<b>Round ' + (r + 1) + '.</b> Contenders: ' + R.contenders.map(i => toBin(res.addrs[i], b)).join(', ') + '. They will send their addresses one bit at a time, starting with the leftmost (most significant) bit.' });
      R.rows.forEach(row => {
        const sent = R.contenders.filter(i => row.inBefore.includes(i)).map(i => toBin(res.addrs[i], b) + ' sends ' + row.sent[i]).join(', ');
        steps.push({ r, u: row.bit, caption: '<b>Bit ' + row.bit + '</b> (worth ' + row.value + '): ' + sent + '. The channel ORs them: <b>' + row.or + '</b>. ' +
          (row.drops.length ? 'Sent 0 but heard 1, so these drop out: <b style="color:var(--bad)">' + row.drops.map(i => toBin(res.addrs[i], b)).join(', ') + '</b>.' : (row.or ? 'Everyone still in sent 1, so nobody drops.' : 'Everyone still in sent 0, so nobody drops.')) });
      });
      steps.push({ r, u: b, caption: '<b style="color:var(--ok)">Round ' + (r + 1) + ' winner: ' + toBin(res.addrs[R.winner], b) + ' (' + res.addrs[R.winner] + ')</b>, the highest address among the contenders. It sends its frame' +
        (r < res.rounds.length - 1 ? '; the others try again in round ' + (r + 2) + '.' : '. Every station has now sent: the order was ' + res.order.join(', ') + '.') });
    });
    const render = (i, s) => { $('#bc-table').innerHTML = tableHTML(res, s.r, s.u); $('#bc-round').textContent = 'Round ' + (s.r + 1) + ' of ' + res.rounds.length; };
    if (!stepper) stepper = new Cls.Stepper($('#bc-player'), { steps, render });
    else stepper.setSteps(steps, render);
    $('#bc-key').innerHTML = keyHTML(KEY);
    $('#bc-insight').innerHTML = 'Winner of round 1: <b>' + toBin(res.order[0], b) + '</b>, simply the largest number. Each frame costs ' + b + ' bits of arbitration, so efficiency = ' + d + ' / (' + d + ' + ' + b + ') = <b>' + res.eff.toFixed(4) + '</b>. ' +
      (P.addrs.length > 1 ? 'Notice that the lowest address, ' + toBin(Math.min(...P.addrs), b) + ', always goes last.' : 'With one station there is no contest at all.');
  }
  Cls.seg($('#bc-b'), v => {
    const old = parse(inp.value, b).addrs || [];
    const nb = +v;
    /* keep addresses that still fit, re-written with the new width */
    const keep = old.filter(x => x < (1 << nb));
    b = nb;
    inp.value = (keep.length ? keep : [1, (1 << nb) - 1]).map(x => toBin(x, b)).join(' ');
    rebuild();
  });
  $$('#bc-b button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === '4' ? 'true' : 'false'));
  inp.addEventListener('input', rebuild);
  dIn.addEventListener('input', rebuild);
  $$('#bc-pre button').forEach(x => x.addEventListener('click', () => {
    const p = x.dataset.p.split('|');
    b = +p[0];
    $$('#bc-b button').forEach(y => y.setAttribute('aria-pressed', y.dataset.v === p[0] ? 'true' : 'false'));
    inp.value = p[1];
    rebuild();
  }));
  rebuild();
})();
