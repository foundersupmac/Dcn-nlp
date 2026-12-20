/* Tests for DCN Unit 1 lectures 1 to 4 (scope dcn-l01-04).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/dcn-l01-04.test.js
   Loads each page in jsdom, clicks every scroll step, guess, reveal and lab control,
   types the right answer into every answer box, and checks the numbers the labs show. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

const PLANNED = (() => {
  const s = new Set(['index.html', 'dcn/index.html', 'dcn/practicals/index.html']);
  for (let i = 1; i <= 16; i++) s.add('dcn/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');
  ['p01-char-stuffing', 'p02-bit-stuffing', 'p03-parity', 'p04-crc', 'p05-checksum', 'p13-network-commands', 'p16-wireshark'].forEach(p => s.add('dcn/practicals/unit-3/' + p + '/index.html'));
  ['p01-components', 'p02-wiring-diagram', 'p04-cables', 'p05-lan', 'p13-wireshark-monitoring'].forEach(p => s.add('dcn/practicals/unit-4/' + p + '/index.html'));
  return s;
})();

function load(rel) {
  const html = fs.readFileSync(ROOT + rel, 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && e.message || e)));
  vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/' + rel, virtualConsole: vc });
  const w = dom.window;
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
  w.addEventListener('error', e => errors.push(String(e.message)));
  const js = rel.replace(/\.html$/, '.js');
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', js]) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push('load: ' + e.message + '\n' + e.stack); }
  return { w, d: w.document, errors, html, js: fs.readFileSync(ROOT + js, 'utf8'), rel };
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const setVal = (w, el, v) => { el.value = String(v); el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
const txt = (d, sel) => { const e = d.querySelector(sel); return e ? e.textContent.trim() : null; };
const has = (d, sel, s, msg) => { const t = txt(d, sel); ok(t !== null && t.indexOf(s) >= 0, msg + ': ' + sel + ' should contain "' + s + '", got "' + (t || '').slice(0, 160) + '"'); };
const pick = (w, d, seg, v) => click(w, d.querySelector(seg + ' button[data-v="' + v + '"]'));

/* step text after clicking step i of a scene */
function stepCount(P, scene, i) {
  const s = P.d.getElementById(scene);
  click(P.w, s.querySelectorAll('.step')[i].querySelector('.scard'));
  return s.querySelector('.count').textContent;
}

function generic(P, n, nScenesMin) {
  const { w, d, html, js, rel } = P;
  ok(d.querySelectorAll('h1').length === 1, rel + ': exactly one h1');
  [html, js].forEach((src, k) => {
    const what = k ? 'script' : 'page';
    ok(!/gradient|drop-shadow|box-shadow/i.test(src), rel + ' ' + what + ': no gradient or glow');
    ok(!/[–—]/.test(src), rel + ' ' + what + ': no en or em dash');
    ok(!/(fill|stroke|color|background)\s*:\s*#|'#[0-9a-f]{3,6}'|rgba?\(/i.test(src), rel + ' ' + what + ': no hard-coded colours');
    ok(!/\b(claude|gpt|gemini|llama|anthropic|openai)\b/i.test(src), rel + ' ' + what + ': no model names');
    ok(!/[\u{1F300}-\u{1FAFF}]/u.test(src), rel + ' ' + what + ': no emoji');
  });
  const stages = d.querySelectorAll('section.part.tp[data-label]');
  ok(stages.length >= 9, rel + ': at least 9 stages, got ' + stages.length);
  // moved to the private teacher area (Dec 20, 2026): stages.forEach(s => ok(s.querySelector('.tnote'), rel + ': teacher note in stage ' + s.id));
  // moved to the private teacher area (Dec 20, 2026): ok(d.querySelectorAll('#flow-table tr').length === stages.length, rel + ': flow table has one row per stage');
  /* unit map: eight lectures of unit 1 */
  const nodes = [...d.querySelectorAll('.unode')];
  ok(nodes.length === 8, rel + ': 8 unit map nodes');
  nodes.forEach((nd, i) => ok(nd.dataset.href === 'lecture-0' + (i + 1) + '.html', rel + ': unit node ' + (i + 1) + ' href'));
  ok(d.querySelectorAll('.unode.here').length === 1 && nodes[n - 1].classList.contains('here'), rel + ': this lecture marked here');
  click(w, nodes[0]); ok(/Lecture 1/.test(txt(d, '.ucard') || ''), rel + ': unit map card updates');
  /* key words */
  const kc = d.querySelectorAll('.kcard');
  ok(kc.length >= 4 && kc.length <= 8, rel + ': 4 to 8 key word cards');
  kc.forEach(k => { click(w, k); ok(k.getAttribute('aria-pressed') === 'true', rel + ': key word card flips'); });
  /* scroll scenes */
  const sc = [...d.querySelectorAll('.scrolly')];
  ok(sc.length >= nScenesMin, rel + ': at least ' + nScenesMin + ' scroll scenes');
  sc.forEach(s => {
    const steps = [...s.querySelectorAll('.step')];
    ok(steps.length >= 6 && steps.length <= 12, rel + ' ' + s.id + ': 6 to 12 steps (' + steps.length + ')');
    const svgEl = s.querySelector('svg'), cnt = s.querySelector('.count'), key = s.querySelector('.wkey');
    const seen = new Set(), states = {};
    const order = steps.map((_, i) => i).concat(steps.map((_, i) => steps.length - 1 - i));
    order.forEach((i, k) => {
      click(w, steps[i].querySelector('.scard'));
      ok(steps[i].classList.contains('on'), rel + ' ' + s.id + ' step ' + i + ' on');
      ok(svgEl.querySelectorAll('*').length > 3, rel + ' ' + s.id + ' step ' + i + ' svg drawn');
      ok(cnt.textContent.trim().length > 0, rel + ' ' + s.id + ' step ' + i + ' count text');
      ok(key.textContent.trim().length > 0, rel + ' ' + s.id + ' step ' + i + ' colour key text');
      const st = svgEl.innerHTML + '|' + cnt.textContent + '|' + key.textContent;
      seen.add(st);
      if (k < steps.length) states[i] = st; else ok(states[i] === st, rel + ' ' + s.id + ' step ' + i + ' redraws the same going backwards');
    });
    ok(seen.size === steps.length, rel + ' ' + s.id + ': every step draws its own state (' + seen.size + ' of ' + steps.length + ')');
    click(w, steps[0].querySelector('.scard'));
    click(w, s.querySelector('[data-s="next"]'));
    ok(steps[1].classList.contains('on'), rel + ' ' + s.id + ': next button');
    click(w, s.querySelector('[data-s="prev"]'));
    ok(steps[0].classList.contains('on'), rel + ' ' + s.id + ': previous button');
  });
  /* guesses: at least two inside scenes, every lab opens with one */
  ok(d.querySelectorAll('.scrolly .guess').length >= 2, rel + ': at least 2 guess cards in scenes');
  d.querySelectorAll('.lab:not(.flow)').forEach(lab => {
    const prev = lab.previousElementSibling;
    ok(prev && prev.classList.contains('guess'), rel + ': lab ' + lab.id + ' starts with a guess card');
  });
  [...d.querySelectorAll('.guess')].forEach((g, i) => {
    const r = g.querySelector('.gopts button[data-right="1"]');
    ok(r && g.querySelectorAll('.gopts button[data-right="1"]').length === 1, rel + ': guess ' + (g.id || i) + ' has exactly one right option');
    const wrong = [...g.querySelectorAll('.gopts button')].find(b => !b.dataset.right);
    click(w, i % 2 ? wrong : r);
    ok(g.querySelector('.gfb').classList.contains('show'), rel + ': guess ' + (g.id || i) + ' feedback shown');
    ok(r.classList.contains('right'), rel + ': guess ' + (g.id || i) + ' right option marked');
  });
  /* answer boxes, hints, worked examples */
  const as = [...d.querySelectorAll('.ans-in')];
  ok(as.length >= 8, rel + ': at least 8 answer boxes');
  as.forEach((a, i) => {
    const inp = a.querySelector('input'), fb = a.querySelector('.fb');
    inp.value = 'zzz'; click(w, a.querySelector('button.check'));
    ok(fb.classList.contains('no'), rel + ': answer ' + (i + 1) + ' wrong answer marked');
    a.dataset.ans.split('|').forEach(alt => {
      inp.value = alt; click(w, a.querySelector('button.check'));
      ok(fb.classList.contains('ok'), rel + ': answer ' + (i + 1) + ' accepts "' + alt + '"');
    });
    inp.value = ' ' + a.dataset.ans.split('|')[0].toUpperCase() + ' '; click(w, a.querySelector('button.check'));
    ok(fb.classList.contains('ok'), rel + ': answer ' + (i + 1) + ' ignores case and spaces');
  });
  d.querySelectorAll('.linkbtn[data-hint]').forEach(b => { click(w, b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), rel + ': hint ' + b.dataset.hint + ' opens'); });
  const wexes = [...d.querySelectorAll('.wex')];
  ok(wexes.length >= 6, rel + ': at least 6 worked examples');
  d.querySelectorAll('.wex[data-reveal]').forEach(wx => {
    const lis = wx.querySelectorAll('li'), b = wx.querySelector('.btn');
    for (let k = 1; k < lis.length; k++) click(w, b);
    ok([...lis].every(li => !li.classList.contains('hidden')), rel + ': worked example reveals every step');
  });
  /* reveals, definitions, exam */
  [...d.querySelectorAll('.reveal')].forEach(b => click(w, b));
  ok([...d.querySelectorAll('.check .ans, .eq .ans')].every(a => a.classList.contains('show')), rel + ': every reveal answer opens');
  const defs = [...d.querySelectorAll('.defn')];
  ok(defs.length >= 8, rel + ': at least 8 definition boxes');
  defs.forEach(df => {
    const c = df.querySelectorAll('.check').length;
    ok(c >= 2 && c <= 3, rel + ': definition ' + df.id + ' has 2 or 3 checks');
    ok(df.querySelector('.defn-src') && df.querySelector('.defn-src').textContent.length > 3, rel + ': definition ' + df.id + ' cites a source');
    ok(df.dataset.term && df.dataset.short, rel + ': definition ' + df.id + ' feeds the glossary');
  });
  const eqs = [...d.querySelectorAll('.eq')];
  ok(eqs.length >= 8, rel + ': at least 8 exam questions');
  ['1 mark', '2 marks', '3 marks'].forEach(m => ok(eqs.some(e => e.querySelector('.mk').textContent.startsWith(m)), rel + ': has a ' + m + ' question'));
  ok(eqs.some(e => e.querySelector('.mk.num')), rel + ': has a numerical');
  ok(eqs.some(e => e.querySelector('.mk.long')), rel + ': has a long question');
  ok(!/\bMCQ\b|multiple choice/i.test(d.getElementById('s-exam').textContent), rel + ': no multiple choice in the exam corner');
  ok(d.querySelector('.trap'), rel + ': exam traps');
  ok(d.querySelectorAll('.ahead a, a.ahead, .ahead').length >= 3, rel + ': what next cards');
  /* links */
  const here = path.posix.dirname(rel);
  d.querySelectorAll('a[href], [data-href]').forEach(a => {
    const h = a.getAttribute('href') || a.dataset.href;
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.posix.normalize(path.posix.join(here, h.split('#')[0]));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ': link target exists or is planned: ' + target);
  });
  d.querySelectorAll('a[href^="#"]').forEach(a => { const id = a.getAttribute('href').slice(1); if (id) ok(d.getElementById(id), rel + ': in-page link #' + id); });
  ok(P.errors.length === 0, rel + ': no script errors ' + JSON.stringify(P.errors).slice(0, 400));
}


function testL1() {
  const P = load('dcn/unit-1/lecture-01.html');
  generic(P, 1, 3);
}
function testL2() {
  const P = load('dcn/unit-1/lecture-02.html');
  generic(P, 2, 3);
}
function testL3() {
  const P = load('dcn/unit-1/lecture-03.html');
  generic(P, 3, 2);
}

function testL4() {
  const P = load('dcn/unit-1/lecture-04.html');
  generic(P, 4, 2);
  const { w, d } = P;
  /* scenes: key steps */
  ok(/\?/.test(stepCount(P, 'ana-scrolly', 3)), 'L4 mains guess step asks');
  ok(/20 ms/.test(stepCount(P, 'ana-scrolly', 5)), 'L4 frequency step shows 20 ms');
  ok(/4000 Hz/.test(stepCount(P, 'ana-scrolly', 11)), 'L4 bandwidth step shows 4000 Hz');
  ok(/3/.test(stepCount(P, 'dig-scrolly', 3)) && /log₂8/.test(stepCount(P, 'dig-scrolly', 3)), 'L4 eight levels step');
  ok(d.querySelectorAll('#dig-svg rect.pad').length === 1, 'L4 eight-level step shows one padding bit');
  ok(/500 kHz/.test(stepCount(P, 'dig-scrolly', 9)), 'L4 N/2 step');
  /* sine lab */
  has(d, '#sn-T', '1 ms', 'L4 sine default period');
  has(d, '#sn-l', '300 km', 'L4 sine default wavelength');
  has(d, '#sn-rad', '0 rad', 'L4 sine default phase');
  has(d, '#sn-bw', 'one frequency', 'L4 sine default bandwidth');
  const sa = d.getElementById('sn-a'), sf = d.getElementById('sn-f'), sp = d.getElementById('sn-p');
  setVal(w, sf, 2); has(d, '#sn-T', '0.5 ms', 'L4 2 kHz period'); has(d, '#sn-l', '150 km', 'L4 2 kHz wavelength');
  setVal(w, sf, 4); has(d, '#sn-T', '0.25 ms', 'L4 4 kHz period'); has(d, '#sn-l', '75 km', 'L4 4 kHz wavelength');
  setVal(w, sf, 1.5); has(d, '#sn-T', '0.667 ms', 'L4 1.5 kHz period');
  setVal(w, sp, 90); has(d, '#sn-rad', '1.571 rad', 'L4 90 degrees'); has(d, '#sn-pv', '90', 'L4 phase label');
  setVal(w, sp, 180); has(d, '#sn-rad', '3.142 rad', 'L4 180 degrees');
  setVal(w, sf, 1); pick(w, d, '#sn-mix', '5'); has(d, '#sn-bw', '4 kHz', 'L4 f, 3f, 5f bandwidth');
  has(d, '#sn-key', 'Purple: 5f', 'L4 key names 5f');
  ok(d.querySelectorAll('#sn-svg circle').length === 3, 'L4 three spikes');
  setVal(w, sf, 2); pick(w, d, '#sn-mix', '3'); has(d, '#sn-bw', '4 kHz', 'L4 f, 3f bandwidth at 2 kHz');
  ok(d.querySelectorAll('#sn-svg circle').length === 2, 'L4 two spikes');
  pick(w, d, '#sn-mix', '1');
  ok(d.querySelectorAll('#sn-svg circle').length === 1, 'L4 one spike');
  const msg = d.getElementById('sn-msg');
  click(w, d.getElementById('sn-tgt'));
  ok(/Target: period 0.5 ms/.test(msg.textContent) && !msg.classList.contains('ok'), 'L4 first target shown, not yet matched');
  has(d, '#sn-key', 'target wave', 'L4 key names the target');
  setVal(w, sa, 2); setVal(w, sf, 2); setVal(w, sp, 0);
  ok(msg.classList.contains('ok') && /Matched/.test(msg.textContent), 'L4 target matched turns green');
  setVal(w, sa, 2.5); ok(!msg.classList.contains('ok'), 'L4 target unmatched again');
  click(w, d.getElementById('sn-tgt')); setVal(w, sa, 4); setVal(w, sf, 0.5); setVal(w, sp, 90);
  ok(msg.classList.contains('ok'), 'L4 second target matched');
  pick(w, d, '#sn-mix', '3'); ok(!msg.classList.contains('ok'), 'L4 target needs one sine wave');
  pick(w, d, '#sn-mix', '1');
  click(w, d.getElementById('sn-tgt')); setVal(w, sa, 5); setVal(w, sf, 4); setVal(w, sp, 180);
  ok(msg.classList.contains('ok'), 'L4 third target matched');
  /* digital builder */
  const R = id => txt(d, '#' + id);
  ok(R('dg-r') === '1' && R('dg-e') === '12' && R('dg-pad') === '0', 'L4 builder defaults ' + [R('dg-r'), R('dg-e'), R('dg-pad')]);
  ok(R('dg-bd') === '0.167 μs' && R('dg-s') === '6 M' && R('dg-b') === '3 MHz', 'L4 builder default timing ' + [R('dg-bd'), R('dg-s'), R('dg-b')]);
  pick(w, d, '#dg-l', '4'); ok(R('dg-r') === '2' && R('dg-e') === '6', 'L4 four levels: 6 elements');
  ok(R('dg-s') === '3 M' && R('dg-b') === '1.5 MHz', 'L4 four levels timing');
  pick(w, d, '#dg-l', '8'); ok(R('dg-r') === '3' && R('dg-e') === '4' && R('dg-pad') === '0', 'L4 eight levels: 4 elements');
  ok(R('dg-s') === '2 M' && R('dg-b') === '1 MHz', 'L4 eight levels timing');
  const bi = d.getElementById('dg-bits');
  setVal(w, bi, '1011001011101'); ok(R('dg-pad') === '2' && R('dg-e') === '5', 'L4 13 bits, 8 levels: 2 padding bits, 5 elements');
  ok(d.querySelectorAll('#dg-svg rect.pad').length === 2, 'L4 padding bits drawn');
  ok(/2 padding 0s are added/.test(txt(d, '#dg-msg')), 'L4 padding message');
  setVal(w, d.getElementById('dg-n'), 12); pick(w, d, '#dg-l', '4');
  ok(R('dg-bd') === '0.083 μs' && R('dg-s') === '6 M' && R('dg-b') === '3 MHz', 'L4 12 Mbps, four levels ' + [R('dg-bd'), R('dg-s'), R('dg-b')]);
  ok(R('dg-pad') === '1' && R('dg-e') === '7', 'L4 13 bits, 4 levels: 1 padding bit');
  setVal(w, bi, '10a1');
  ok(d.getElementById('dg-msg').classList.contains('bad') && R('dg-e') === 'none', 'L4 bad input is red');
  has(d, '#dg-key', 'Red', 'L4 key explains red');
  setVal(w, bi, '1'.repeat(25)); ok(d.getElementById('dg-msg').classList.contains('bad'), 'L4 more than 24 bits refused');
  setVal(w, bi, '0110'); pick(w, d, '#dg-l', '2');
  ok(d.getElementById('dg-msg').classList.contains('ok') && R('dg-e') === '4', 'L4 back to a good input');
  /* models */
  const m = w.L4.levelModel('10110010', 4);
  ok(JSON.stringify(m.vals) === '[2,3,0,2]', 'L4 levelModel values');
  ok(w.L4.sineModel(3, 1, 0).lambdaM === 300000, 'L4 sineModel wavelength');
}

[['L1', testL1], ['L2', testL2], ['L3', testL3], ['L4', testL4]].forEach(([n, f]) => {
  const before = fails;
  try { f(); } catch (e) { fails++; console.log('  FAIL: ' + n + ' threw ' + e.stack); }
  console.log(n + ': ' + (fails === before ? 'ok' : (fails - before) + ' failures'));
});
console.log(passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
