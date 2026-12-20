/* Tests for DCN practicals 3.1 to 3.5 (scope dcn-p3-01-05).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/dcn-p3-01-05.test.js
   Loads each page in jsdom, clicks every scroll step, guess, lab control and
   answer box, and checks the text and classes that should result. */
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL:', msg); } };

function load(rel, extra, main) {
  const html = fs.readFileSync(ROOT + rel + 'index.html', 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/' + rel + 'index.html' });
  const w = dom.window;
  const errors = [];
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({});
  w.addEventListener('error', e => errors.push(e.message));
  w.console.error = (...a) => errors.push(a.join(' '));
  const files = ['assets/js/core.js', 'assets/js/path.js'].concat((extra || []).map(f => rel + f), [rel + (main || 'page.js')]);
  for (const f of files) {
    try { w.eval(fs.readFileSync(ROOT + f, 'utf8')); } catch (e) { errors.push(f + ': ' + e.message); }
  }
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  const d = w.document;
  const $ = (s, r) => (r || d).querySelector(s);
  const $$ = (s, r) => Array.from((r || d).querySelectorAll(s));
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const change = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  return { w, d, $, $$, click, type, change, errors };
}

/* checks every page shares */
function common(P, name) {
  const { d, $, $$, click } = P;
  ok($$('h1').length === 1, name + ': exactly one h1');
  const parts = $$('section.part.tp[data-label]');
  ok(parts.length >= 10, name + ': at least 10 stages (' + parts.length + ')');
  // moved to the private teacher area (Dec 20, 2026): ok($$('#flow-table tr').length === parts.length, name + ': teacher flow table has a row per stage');
  // moved to the private teacher area (Dec 20, 2026): ok($$('.tnote').length >= parts.length - 1, name + ': teacher notes in every stage');
  ok($('#btnTeacher') && $('#btnParts'), name + ': top bar built');
  ok($$('.lpath a').length === parts.length, name + ': learning path has one link per stage');
  $$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), name + ': lpath target ' + a.getAttribute('href')));
  /* flip cards */
  const kc = $$('.kcard');
  ok(kc.length >= 4, name + ': at least 4 key word cards');
  kc.forEach(k => { click(k); ok(k.getAttribute('aria-pressed') === 'true', name + ': card flips'); click(k); });
  /* definition boxes with 2 or 3 checks */
  const defs = $$('.defn');
  ok(defs.length >= 3, name + ': at least 3 definition boxes');
  defs.forEach(df => { const n = $$('.check', df).length; ok(n >= 2 && n <= 3, name + ': definition ' + df.dataset.term + ' has 2 or 3 checks'); });
  /* reveal buttons */
  $$('.reveal').forEach(b => { click(b); const a = b.nextElementSibling; ok(a && a.classList.contains('show'), name + ': reveal opens'); });
  /* viva count */
  const viva = $$('#s-viva .eq');
  ok(viva.length >= 8 && viva.length <= 12, name + ': 8 to 12 viva questions (' + viva.length + ')');
  /* guesses: every guess card, click the right answer */
  const gs = $$('.guess');
  ok(gs.length >= 3, name + ': at least 3 guess cards (' + gs.length + ')');
  gs.forEach(g => { const r = $('.gopts button[data-right="1"]', g); ok(!!r, name + ': guess has a right answer'); click(r); ok(r.classList.contains('right') && $('.gfb', g).classList.contains('show'), name + ': guess shows feedback'); });
  /* a wrong guess on a fresh page marks red */
  /* worked example reveal */
  $$('.wex[data-reveal]').forEach(wx => {
    const b = $('.btn', wx), items = $$('li', wx);
    for (let i = 1; i < items.length; i++) click(b);
    ok(items.every(li => !li.classList.contains('hidden')), name + ': watch-me example reveals every step');
  });
  /* type the right answer in every answer box */
  $$('.ans-in').forEach(a => {
    const inp = $('input', a);
    P.type(inp, a.dataset.ans.split('|')[0]);
    click($('button.check', a));
    ok($('.fb', a).classList.contains('ok'), name + ': answer box accepts ' + a.dataset.ans);
  });
  /* code block and copy buttons */
  ok($('#src') && $('#src').textContent.includes('int main'), name + ': C source shown');
  ok($$('pre.code').length >= 4, name + ': source, compile and at least two real runs shown');
  $$('button[data-copy]').forEach(b => { click(b); ok(/Copied|Select and copy/.test(b.textContent), name + ': copy button reacts'); });
  /* links stay inside the site and point to files that exist or are planned */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.resolve(ROOT, P.rel, h.split('#')[0]);
    const planned = /unit-1\/lecture-0[78]\.html$/.test(target);
    ok(fs.existsSync(target) || planned, name + ': link target exists ' + h);
  });
  ok(P.errors.length === 0, name + ': no script errors ' + P.errors.join(' | '));
}

/* drive a Cls.Stepper host to its last step and return the caption trail */
function runStepper(P, host) {
  const next = P.$('[data-a=next]', host);
  let guard = 0;
  while (!next.disabled && guard++ < 400) P.click(next);
  return guard;
}

/* ================= 3.1 character stuffing ================= */
(function () {
  const rel = 'dcn/practicals/unit-3/p01-char-stuffing/';
  const P = load(rel); P.rel = rel;
  const { $, $$, click, type, change } = P;
  const name = '3.1';
  /* scroll scene: each step redraws */
  const steps = $$('#cs-scrolly .step');
  ok(steps.length >= 8, name + ': scene has 8+ steps');
  const counts = [];
  steps.forEach(s => { click(s.querySelector('.scard')); counts.push($('#cs-count').textContent); ok($$('#cs-svg .cl').length > 0, name + ': scene draws cells'); ok($('#cs-key').textContent.length > 0, name + ': colour key filled'); });
  ok(counts[6].includes('14'), name + ': scene step 7 says 14 bytes');
  ok(counts[3].includes('Silk'), name + ': scene cut step');
  click(steps[3].querySelector('.scard'));
  ok($$('#cs-svg .cl.bad').length >= 6, name + ': cut bytes shown red');
  click(steps[8].querySelector('.scard'));
  ok($$('#cs-svg .cl.good').length === 10, name + ': delivered bytes shown green');
  click(steps[0].querySelector('.scard'));
  ok($$('#cs-svg .cl').length === 10, name + ': moving back redraws step 1');
  /* simulator */
  const host = $('#lab-sim');
  runStepper(P, host);
  ok($('#sim-frow').textContent === '~Silk}~Red}}5~', name + ': simulator frame ' + $('#sim-frow').textContent);
  ok($('#sim-verdict').classList.contains('ok'), name + ': verdict green for a good frame');
  ok($$('#sim-rrow .bit.yes').length === 10, name + ': delivered bytes green');
  ok($('#ro-f').textContent === '14' && $('#ro-e').textContent === '2' && $('#ro-o').textContent === '40%', name + ': readouts 14, 2, 40%');
  click($('#sim-mode button[data-v="forget"]'));
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('bad'), name + ': forgetful sender gives red verdict');
  ok($('#sim-rrow').textContent.replace(/\s/g, '') === 'Silk', name + ': forgetful sender delivers Silk');
  ok($$('#sim-frow .bit.no').length === 6, name + ': 6 left-over bytes in red');
  click($('#sim-mode button[data-v="stuff"]'));
  change($('#sim-preset'), '2');
  runStepper(P, host);
  ok($('#sim-frow').textContent === '~}~}~}~~' && $('#ro-f').textContent === '8', name + ': ~~~ gives 8 bytes');
  change($('#sim-preset'), '3');
  runStepper(P, host);
  ok($('#sim-frow').textContent === '#A/#B//C#', name + ': custom FLAG and ESC');
  type($('#sim-esc'), '#');
  ok($('#sim-err').style.display === 'block', name + ': FLAG equal to ESC shows an error');
  type($('#sim-esc'), '/');
  type($('#sim-data'), 'A}B');
  click($('#sim-mode button[data-v="forget"]'));
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('ok') && $('#sim-rrow').textContent.replace(/\s/g, '') === 'A}B', name + ': with ESC set to /, the } is plain data');
  type($('#sim-esc'), '}'); type($('#sim-flag'), '~');
  runStepper(P, host);
  ok($('#sim-rrow').textContent.replace(/\s/g, '') === 'AB', name + ': forgetful sender loses the data ESC');
  /* back button returns to the sender phase */
  click($('[data-a=reset]', host));
  ok($('#sim-phase').textContent.includes('Sender'), name + ': reset goes back to the sender');
  common(P, name);
})();


/* ================= 3.2 bit stuffing ================= */
(function () {
  const rel = 'dcn/practicals/unit-3/p02-bit-stuffing/';
  const P = load(rel); P.rel = rel;
  const { $, $$, click, type, change } = P;
  const name = '3.2';
  const txt = sel => $(sel).textContent.replace(/\s/g, '');
  const steps = $$('#bs-scrolly .step');
  ok(steps.length >= 8, name + ': scene has 8+ steps');
  const counts = [];
  steps.forEach(s => { click(s.querySelector('.scard')); counts.push($('#bs-count').textContent); ok($$('#bs-svg .cl').length > 0 && $('#bs-key').textContent.length > 0, name + ': scene draws cells and key'); });
  ok(counts[6].includes('011111011111010'), name + ': scene shows the textbook stuffing');
  click(steps[3].querySelector('.scard'));
  ok($$('#bs-svg .cl.bad').length >= 9, name + ': false flag shown red');
  click(steps[7].querySelector('.scard'));
  ok($$('#bs-svg .cl.gone').length === 2 && $$('#bs-svg .cl.good').length === 13, name + ': two stuffed 0s struck out, 13 bits green');
  click(steps[0].querySelector('.scard'));
  ok($$('#bs-svg .cl').length === 10, name + ': moving back redraws step 1');
  /* simulator */
  const host = $('#lab-sim');
  click($('[data-a=next]', host)); click($('[data-a=next]', host)); click($('[data-a=next]', host));
  ok($('#sim-run').textContent === '2', name + ': run counter shows 2 after bits 0,1,1');
  runStepper(P, host);
  ok(txt('#sim-frow') === '0111111001111101111101001111110', name + ': frame ' + txt('#sim-frow'));
  ok($('#sim-verdict').classList.contains('ok') && $$('#sim-rrow .bit.yes').length === 13, name + ': clean frame delivered green');
  ok($('#ro-s').textContent === '2' && $('#ro-f').textContent === '31', name + ': readouts 2 stuffed, 31 bits');
  /* noise on a stuffed 0 */
  click($('#sim-frow button[data-i="14"]'));
  ok($('#sim-phase').textContent.includes('wire') && $('#ro-n').textContent === '1', name + ': flip returns to the wire step');
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('bad') && /six 1s/.test($('#sim-verdict').textContent), name + ': flipped stuffed 0 gives six 1s');
  /* noise on a data bit */
  click($('#sim-clear'));
  click($('#sim-frow button[data-i="22"]'));
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('bad') && /cannot notice/.test($('#sim-verdict').textContent), name + ': flipped data bit delivered wrong');
  ok(txt('#sim-rrow') === '0111111111111', name + ': wrong data shown ' + txt('#sim-rrow'));
  /* noise on the opening flag */
  click($('#sim-clear'));
  click($('#sim-frow button[data-i="0"]'));
  runStepper(P, host);
  ok(/opening flag/.test($('#sim-verdict').textContent), name + ': damaged opening flag');
  click($('#sim-clear'));
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('ok'), name + ': remove noise gives a clean frame again');
  change($('#sim-preset'), '11111111111111111111');
  ok($('#ro-s').textContent === '4' && $('#ro-f').textContent === '40', name + ': twenty 1s give 4 stuffed, 40 bits');
  change($('#sim-preset'), '111110');
  runStepper(P, host);
  ok(txt('#sim-frow') === '01111110111110001111110', name + ': 111110 stuffed to 1111100');
  type($('#sim-data'), '10a1');
  ok($('#sim-err').style.display === 'block', name + ': non-binary input shows an error');
  type($('#sim-data'), '');
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('ok'), name + ': empty data is two flags and accepted');
  common(P, name);
})();

/* ================= 3.3 parity ================= */
(function () {
  const rel = 'dcn/practicals/unit-3/p03-parity/';
  const P = load(rel); P.rel = rel;
  const { $, $$, click, type } = P;
  const name = '3.3';
  const txt = sel => $(sel).textContent.replace(/\s/g, '');
  const steps = $$('#pa-scrolly .step');
  ok(steps.length === 12, name + ': scene has 12 steps');
  const counts = [];
  steps.forEach(s => { click(s.querySelector('.scard')); counts.push($('#pa-count').textContent); ok($$('#pa-svg .cl').length > 0 && $('#pa-key').textContent.length > 0, name + ': scene draws cells and key'); });
  ok(/4/.test(counts[0]) && /0/.test(counts[1]), name + ': scene counts four 1s and parity 0');
  click(steps[3].querySelector('.scard'));
  ok($$('#pa-svg .cl.bad').length === 1, name + ': one flipped bit shown red');
  click(steps[5].querySelector('.scard'));
  ok($$('#pa-svg .cl.bad').length === 2, name + ': two flipped bits shown red');
  click(steps[7].querySelector('.scard'));
  ok($$('#pa-svg .cl').length === 40, name + ': grid of 40 bits drawn');
  click(steps[9].querySelector('.scard'));
  ok($$('#pa-svg .cl.bad').length === 1 && /row 2, column 3/.test(counts[9].replace(/\s+/g, ' ')), name + ': error located at row 2, column 3');
  click(steps[10].querySelector('.scard'));
  ok($$('#pa-svg .cl.good').length === 1, name + ': corrected bit shown green');

  /* simulator A */
  const A = $('#lab-a');
  ok($('#a-p').textContent === '0', name + ': even parity bit of 1100101 is 0');
  runStepper(P, A);
  ok(txt('#a-wrow') === '11001010', name + ': codeword 11001010 (' + txt('#a-wrow') + ')');
  ok($('#a-verdict').classList.contains('ok') && $('#a-rx').textContent === '4 (even)', name + ': clean word accepted');
  click($('#a-wrow button[data-i="2"]'));
  ok($('#a-n').textContent === '1' && /Tap any bit/.test($('.caption', A).textContent), name + ': flip returns to the wire step');
  runStepper(P, A);
  ok($('#a-verdict').classList.contains('bad') && /detected/.test($('#a-verdict').textContent) && $('#a-rx').textContent === '5 (odd)', name + ': single error detected');
  click($('#a-wrow button[data-i="3"]'));
  runStepper(P, A);
  ok($('#a-verdict').classList.contains('bad') && /misses/.test($('#a-verdict').textContent), name + ': double error missed');
  click($('#a-clear'));
  runStepper(P, A);
  ok($('#a-verdict').classList.contains('ok'), name + ': remove noise gives a clean word');
  click($('#a-kind button[data-v="odd"]'));
  ok($('#a-p').textContent === '1', name + ': odd parity bit of 1100101 is 1');
  runStepper(P, A);
  ok(txt('#a-wrow') === '11001011' && $('#a-verdict').classList.contains('ok'), name + ': odd codeword 11001011 accepted');
  type($('#a-letter'), 'A');
  ok($('#a-data').value === '1000001' && $('#a-p').textContent === '1', name + ': letter A gives 1000001, odd parity 1');
  type($('#a-data'), '10x1');
  ok($('#a-err').style.display === 'block', name + ': non-binary input shows an error');
  type($('#a-data'), '1011011');
  click($('#a-kind button[data-v="even"]'));
  ok($('#a-p').textContent === '1', name + ': even parity bit of 1011011 is 1');

  /* simulator B */
  const B = $('#lab-b');
  ok($('#b-bits').textContent === '40', name + ': SILK sends 40 bits');
  runStepper(P, B);
  ok($('#b-verdict').classList.contains('ok') && /No error/.test($('#b-verdict').textContent), name + ': clean block accepted');
  const cellAt = (r, c) => $('#b-grid button[data-r="' + r + '"][data-c="' + c + '"]');
  ok(cellAt(4, 7) && cellAt(4, 7).textContent === '0', name + ': corner bit of SILK block is 0');
  const rowTxt = r => [0, 1, 2, 3, 4, 5, 6, 7].map(c => cellAt(r, c).textContent).join('');
  ok(rowTxt(0) === '10100110' && rowTxt(4) === '00111010', name + ': SILK rows ' + rowTxt(0) + ' / ' + rowTxt(4));
  click(cellAt(1, 2));
  ok($('#b-n').textContent === '1', name + ': one flip counted');
  runStepper(P, B);
  ok($('#b-verdict').classList.contains('ok') && /row 2, column 3/.test($('#b-verdict').textContent) && $$('#b-grid .bit.yes').length === 1, name + ': single flip located and corrected');
  ok($$('#b-grid .gm.gbad').length === 2, name + ': one odd row and one odd column marked');
  click(cellAt(1, 4));
  runStepper(P, B);
  ok($('#b-verdict').classList.contains('bad') && /asks for the data again/.test($('#b-verdict').textContent), name + ': two flips in a row detected, not located');
  click($('#b-clear'));
  [[0, 0], [0, 1], [2, 0], [2, 1]].forEach(([r, c]) => click(cellAt(r, c)));
  runStepper(P, B);
  ok($('#b-verdict').classList.contains('bad') && /cannot see/.test($('#b-verdict').textContent), name + ': rectangle of four flips missed');
  click($('#b-clear'));
  click(cellAt(4, 7));
  runStepper(P, B);
  ok($('#b-verdict').classList.contains('ok') && /row 5, column 8/.test($('#b-verdict').textContent), name + ': flipped corner bit corrected');
  click($('#b-clear'));
  click(cellAt(0, 0)); click(cellAt(2, 3));
  runStepper(P, B);
  ok($('#b-verdict').classList.contains('bad'), name + ': two flips in different rows and columns not corrected');
  type($('#b-text'), 'Hi');
  ok($('#b-bits').textContent === '24', name + ': two characters send 24 bits');
  type($('#b-text'), '');
  ok($('#b-err').style.display === 'block', name + ': empty text shows an error');
  type($('#b-text'), 'SILK');
  common(P, name);
})();

/* ================= 3.5 checksum ================= */
(function () {
  const rel = 'dcn/practicals/unit-3/p05-checksum/';
  const P = load(rel); P.rel = rel;
  const { $, $$, click, type, change } = P;
  const name = '3.5';
  const steps = $$('#ck-scrolly .step');
  ok(steps.length === 10, name + ': scene has 10 steps');
  const counts = [];
  steps.forEach(s => { click(s.querySelector('.scard')); counts.push($('#ck-count').textContent); ok($$('#ck-svg .cl').length > 0 && $('#ck-key').textContent.length > 0, name + ': scene draws cells and key'); });
  ok(counts[1].includes('101011110') && counts[2].includes('01011111') && counts[3].includes('10111001'), name + ': scene sums 101011110, 01011111, 10111001');
  ok(counts[5].includes('32') && counts[6].includes('11111111') && counts[8].includes('00000100'), name + ': scene receiver sums');
  click(steps[1].querySelector('.scard'));
  ok($$('#ck-svg .cl.es').length === 1, name + ': carry bit shown orange');
  click(steps[4].querySelector('.scard'));
  ok($$('#ck-svg .cl.pb').length === 8, name + ': checksum shown purple');
  click(steps[6].querySelector('.scard'));
  ok($$('#ck-svg .cl.good').length === 8, name + ': receiver all 1s shown green');
  click(steps[7].querySelector('.scard'));
  ok($$('#ck-svg .cl.bad').length === 1, name + ': one flipped bit shown red');

  /* simulator */
  const host = $('#lab-sim');
  const bitsOf = sel => $$(sel + ' .bit').map(b => b.textContent).join('');
  ok($('#ro-s').textContent === '10111001' && $('#ro-c').textContent === '01000110', name + ': textbook sum and checksum');
  click($('[data-a=next]', host)); click($('[data-a=next]', host));
  ok(bitsOf('#sim-sum') === '101011110' && $$('#sim-sum .bit.es').length === 1, name + ': 9-bit raw sum with an orange carry');
  click($('[data-a=next]', host));
  ok(bitsOf('#sim-sum') === '01011111', name + ': wrapped sum 01011111');
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('ok') && $('#ro-r').textContent === '11111111' && $$('#sim-sum .bit.yes').length === 8, name + ': clean words accepted, sum green');
  ok($$('#sim-words .brow').length === 4 && $$('#sim-words .bit.pb').length === 8, name + ': three words and a checksum on the wire');
  click($('#sim-words button[data-w="0"][data-b="5"]'));
  ok(/Tap any bit/.test($('.caption', host).textContent) && $('#ro-n').textContent === '1', name + ': flip returns to the wire step');
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('bad') && /Error detected/.test($('#sim-verdict').textContent) && $('#ro-r').textContent === '00000100', name + ': one flip detected, sum 00000100');
  click($('#sim-words button[data-w="3"][data-b="5"]'));
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('bad') && /cancel out/.test($('#sim-verdict').textContent), name + ': cancelling flips missed');
  click($('#sim-clear'));
  click($('#sim-swap'));
  ok($('#ro-n').textContent === '0 + swap', name + ': swap counted');
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('bad') && /Swapping words/.test($('#sim-verdict').textContent), name + ': swapped words missed');
  click($('#sim-swap'));
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('ok'), name + ': unswap gives a clean result');
  change($('#sim-preset'), '1');
  ok($('#ro-s').textContent === '01101000' && $('#ro-c').textContent === '10010111', name + ': example 2 sum and checksum');
  change($('#sim-preset'), '2');
  ok($('#ro-c').textContent === '11111110', name + ': 11111111 + 00000001 gives checksum 11111110');
  change($('#sim-preset'), '3');
  ok($('#ro-s').textContent === '479e' && $('#ro-c').textContent === 'b861' && $('#sim-mode button[data-v="16"]').getAttribute('aria-pressed') === 'true', name + ': IPv4 header checksum b861');
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('ok') && $('#ro-r').textContent === 'ffff', name + ': IPv4 header accepted');
  click($('#sim-words button[data-w="9"][data-b="15"]'));
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('bad') && $('#ro-r').textContent === 'fffe', name + ': flipped last bit of 00c7 detected');
  change($('#sim-preset'), '4');
  ok($('#ro-s').textContent === '0001' && $('#ro-c').textContent === 'fffe', name + ': ffff + 0001');
  change($('#sim-preset'), '5');
  ok($('#ro-w').textContent === '5' && $('#ro-c').textContent === '58e0', name + ': Silk saree gives 5 words, checksum 58e0');
  runStepper(P, host);
  ok($('#sim-verdict').classList.contains('ok'), name + ': text accepted');
  click($('#sim-mode button[data-v="8"]'));
  type($('#sim-data'), '1011 0101');
  ok($('#sim-err').style.display === 'block', name + ': short 8-bit word shows an error');
  click($('#sim-mode button[data-v="16"]'));
  type($('#sim-data'), 'abcde');
  ok($('#sim-err').style.display === 'block', name + ': 5 hex digits shows an error');
  type($('#sim-data'), 'ab');
  ok($('#sim-err').style.display === 'none' && $('#ro-c').textContent === 'ff54' && $('#sim-swap').disabled, name + ': one word ab gives checksum ff54, swap disabled');
  common(P, name);
})();

/* ================= 3.4 CRC ================= */
(function () {
  const rel = 'dcn/practicals/unit-3/p04-crc/';
  const P = load(rel, ['crc-core.js'], 'crc-page.js'); P.rel = rel;
  const { $, $$, click, type, change } = P;
  const name = '3.4';
  const txt = sel => $(sel).textContent.replace(/\s/g, '');
  const steps = $$('#crc-scrolly .step');
  ok(steps.length === 11, name + ': scene has 11 steps');
  const counts = [];
  steps.forEach(s => { click(s.querySelector('.scard')); counts.push($('#crc-count').textContent); ok($$('#crc-svg .cl').length > 0 && $('#crc-key').textContent.length > 0, name + ': scene draws cells and key'); });
  ok(counts[1].includes('1001000') && counts[2].includes('0010') && counts[6].includes('110') && counts[7].includes('1001110'), name + ': scene division 1001000 / 1011 gives 110');
  ok(counts[8].includes('000') && counts[10].includes('011'), name + ': scene syndromes 000 and 011');
  click(steps[1].querySelector('.scard'));
  ok($$('#crc-svg .cl.es').length === 3, name + ': three appended zeros orange');
  click(steps[6].querySelector('.scard'));
  ok($$('#crc-svg .cl.pb').length === 3, name + ': remainder purple');
  click(steps[8].querySelector('.scard'));
  ok($$('#crc-svg .cl.good').length === 3, name + ': clean syndrome green');
  click(steps[10].querySelector('.scard'));
  ok($$('#crc-svg .cl.bad').length === 3, name + ': error syndrome red');

  /* XOR playground and polynomial converter */
  ok(txt('#xc') === '0101', name + ': 1011 xor 1110 = 0101');
  click($('#xa button[data-i="1"]'));
  ok(txt('#xc') === '0001', name + ': flipping a bit of A updates the XOR');
  type($('#pb'), '10011');
  ok($('#pp').value === 'x⁴ + x + 1' && /Degree 4/.test($('#pmsg').textContent), name + ': 10011 is x⁴ + x + 1');
  type($('#pp'), 'x^8 + x^2 + x + 1');
  ok($('#pb').value === '100000111', name + ': CRC-8 polynomial to bits');
  type($('#pp'), 'y^2');
  ok($('#pmsg').classList.contains('bad'), name + ': bad polynomial shows an error');

  /* sender */
  const S = $('#lab-send'), R = $('#lab-recv');
  ok($('#ro-c').textContent === '110' && $('#ro-r').textContent === '3', name + ': default remainder 110, r = 3');
  runStepper(P, S);
  ok(txt('#scode') === '1001110' && $$('#scode .bit.pb').length === 3, name + ': codeword 1001110 with purple CRC');
  ok($$('#sgrid .xor').length === 4 && $$('#sgrid .z').length === 3 && $('#sgrid .rem.crc').textContent === '110', name + ': division grid has 4 steps and remainder 110');
  /* receiver */
  runStepper(P, R);
  ok($('#rverdict').classList.contains('ok') && /clean frame/.test($('#rverdict').textContent), name + ': clean codeword accepted, green');
  ok($('#rgrid .rem.okr') && $('#rgrid .rem.okr').textContent === '000', name + ': syndrome 000 shown green');
  click($('#rbits button[data-i="3"]'));
  runStepper(P, R);
  ok($('#rverdict').classList.contains('bad') && /011/.test($('#rverdict').textContent) && $('#rgrid .rem.badr').textContent === '011', name + ': bit 4 flipped gives syndrome 011, red');
  click($('#rbits button[data-i="0"]')); click($('#rbits button[data-i="2"]'));
  ok($('#ro-n').textContent === '3' && $('#ro-b').textContent === '4', name + ': three flips, burst length 4');
  runStepper(P, R);
  ok($('#rverdict').classList.contains('bad') && /cannot see/.test($('#rverdict').textContent), name + ': error equal to the generator is missed');
  click($('#r0'));
  runStepper(P, R);
  ok($('#rverdict').classList.contains('ok'), name + ': remove noise gives a clean frame');
  change($('#sp'), '1101011011|10011');
  ok($('#ro-c').textContent === '1110' && $('#ro-r').textContent === '4' && $('#ro-k').textContent === '10', name + ': Tanenbaum remainder 1110');
  runStepper(P, S);
  ok(txt('#scode') === '11010110111110', name + ': Tanenbaum codeword');
  for (let t = 0; t < 5; t++) {
    click($('#r1'));
    runStepper(P, R);
    ok($('#ro-n').textContent === '1' && $('#rverdict').classList.contains('bad') && /error found/.test($('#rverdict').textContent), name + ': random single flip detected');
    click($('#rburst'));
    runStepper(P, R);
    ok($('#ro-b').textContent === '4' && /error found/.test($('#rverdict').textContent), name + ': burst of r bits detected');
  }
  change($('#sp'), '0011|1011');
  ok($('#ro-c').textContent === '101', name + ': story 0011 gives CRC 101');
  type($('#sg'), '0101');
  ok($('#serr').style.display === 'block' && /start with 1/.test($('#serr').textContent), name + ': generator must start with 1');
  type($('#sg'), '1011');
  type($('#sd'), '10a');
  ok($('#serr').style.display === 'block', name + ': non-binary dataword shows an error');
  type($('#sd'), '1001');
  ok($('#serr').style.display === 'none' && $('#ro-c').textContent === '110', name + ': back to 1001');
  common(P, name);
})();

/* PAGES-BELOW */

console.log((fails ? 'FAILED ' : 'ALL PASSED ') + passes + ' checks passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
