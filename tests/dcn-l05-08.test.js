/* Tests for DCN Unit 1 lectures 5 to 8 (scope dcn-l05-08).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/dcn-l05-08.test.js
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
  ['p01-char-stuffing', 'p02-bit-stuffing', 'p03-parity', 'p04-crc', 'p05-checksum'].forEach(p => s.add('dcn/practicals/unit-3/' + p + '/index.html'));
  ['p01-components', 'p04-cables'].forEach(p => s.add('dcn/practicals/unit-4/' + p + '/index.html'));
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

function testL5() {
  const P = load('dcn/unit-1/lecture-05.html'), { w, d } = P;
  generic(P, 5, 3);
  ok(/2 of 8/.test(stepCount(P, 'imp-scrolly', 5)), 'L5 impairment scene shows 2 bit errors');
  ok(/34,881/.test(stepCount(P, 'cap-scrolly', 4)), 'L5 capacity scene shows 34,881');
  ok(/200,000/.test(stepCount(P, 'perf-scrolly', 7)), 'L5 performance scene shows 200,000');
  /* capacity lab */
  has(d, '#cp-sh', '34.88 kbps', 'L5 capacity lab Shannon default');
  has(d, '#cp-ny', '12 kbps', 'L5 capacity lab Nyquist default');
  has(d, '#cp-verdict', 'Possible', 'L5 capacity lab verdict');
  pick(w, d, '#cp-l', '256'); has(d, '#cp-verdict', 'Not possible', 'L5 capacity lab, 256 levels');
  setVal(w, d.querySelector('#cp-snr'), 0); has(d, '#cp-sh', '3 kbps', 'L5 capacity lab, SNR 0 dB');
  /* latency lab */
  has(d, '#lt-p', '50 ms', 'L5 latency lab propagation');
  has(d, '#lt-t', '20 µs', 'L5 latency lab transmission');
  has(d, '#lt-l', '51.02 ms', 'L5 latency lab total with 1 ms processing');
  has(d, '#lt-bdp', '50,000,000 bits', 'L5 latency lab BDP');
  pick(w, d, '#lt-msg', '5000000'); pick(w, d, '#lt-bw', '1e6');
  has(d, '#lt-t', '40 s', 'L5 latency lab, 5 MB at 1 Mbps');
  /* noisy channel lab */
  has(d, '#nz-err', '0 of 64', 'L5 noisy lab clean');
  setVal(w, d.querySelector('#nz-noise'), 50); has(d, '#nz-err', '2 of 64', 'L5 noisy lab, 50% noise');
  setVal(w, d.querySelector('#nz-loss'), 20); setVal(w, d.querySelector('#nz-noise'), 10); has(d, '#nz-err', '10 of 64', 'L5 noisy lab, 20 dB loss');
}

function testL6() {
  const P = load('dcn/unit-1/lecture-06.html'), { w, d } = P;
  generic(P, 6, 3);
  ok(/1\.25 Mbps/.test(stepCount(P, 'mux-scrolly', 9)), 'L6 mux scene link rate');
  ok(/1 of 8/.test(stepCount(P, 'ss-scrolly', 3)), 'L6 FHSS jammer hits one hop');
  ok(/41\.8/.test(stepCount(P, 'med-scrolly', 6)), 'L6 media scene critical angle');
  has(d, '#mx-read', '1.25 Mbps', 'L6 sync TDM link rate');
  has(d, '#mx-read', '250,000', 'L6 sync TDM frames per second');
  pick(w, d, '#mx-mode', 'fdm'); has(d, '#mx-read', '430 kHz', 'L6 FDM default bandwidth');
  setVal(w, d.querySelector('#mx-g'), 0); has(d, '#mx-read', '400 kHz', 'L6 FDM without guard bands');
  click(w, d.querySelector('#mx-users button[data-u="3"]')); has(d, '#mx-insight', 'CCTV', 'L6 FDM idle band named');
  pick(w, d, '#mx-mode', 'stat'); has(d, '#mx-read', '2.25 Mbps', 'L6 statistical TDM with 3 users');
  pick(w, d, '#mx-mode', 'sync'); has(d, '#mx-read', '25%', 'L6 sync TDM empty slots with CCTV idle');
  ok(d.getElementById('mx-ffields').hidden && !d.getElementById('mx-tfields').hidden, 'L6 TDM fields shown, FDM fields hidden');
  /* DSSS lab */
  const chips = d.querySelectorAll('#ds-tx button');
  ok(chips.length === 22, 'L6 DSSS lab sends 22 chips for 2 bits');
  for (let j = 0; j < 3; j++) click(w, chips[j]);
  ok(!/wrong/.test(txt(d, '#ds-rx')), 'L6 DSSS survives 3 flipped chips');
  for (let j = 3; j < 6; j++) click(w, chips[j]);
  ok(/wrong/.test(txt(d, '#ds-rx')), 'L6 DSSS fails with 6 of 11 chips flipped');
  /* fibre lab */
  has(d, '#fb-c', '41.8°', 'L6 fibre lab glass to air');
  has(d, '#fb-verdict', 'Refraction', 'L6 fibre lab at 30 degrees');
  setVal(w, d.querySelector('#fb-a'), 60); has(d, '#fb-verdict', 'Total internal reflection', 'L6 fibre lab at 60 degrees');
  pick(w, d, '#fb-pair', '1.48,1.46'); has(d, '#fb-c', '80.6°', 'L6 fibre lab core and cladding');
}

function testL7() {
  const P = load('dcn/unit-1/lecture-07.html'), { w, d } = P;
  generic(P, 7, 2);
  ok(/188 ms/.test(stepCount(P, 'sw-scrolly', 10)), 'L7 switching scene delay comparison');
  ok(/every later frame wrong/.test(stepCount(P, 'dll-scrolly', 4)), 'L7 damaged count step');
  ok(/011111011111010/.test(stepCount(P, 'dll-scrolly', 9)), 'L7 bit stuffing step');
  /* switching race */
  has(d, '#rc-c', '188 ms', 'L7 race circuit'); has(d, '#rc-g', '91 ms', 'L7 race datagram'); has(d, '#rc-v', '191 ms', 'L7 race virtual circuit');
  ok(d.getElementById('rc-insight').dataset.winner === 'datagram', 'L7 race: datagram wins by default');
  setVal(w, d.querySelector('#rc-s'), 2);
  has(d, '#rc-c', '90 ms', 'L7 race circuit with 2 ms setup');
  ok(d.getElementById('rc-insight').dataset.winner === 'circuit', 'L7 race: circuit wins with 2 ms setup');
  setVal(w, d.querySelector('#rc-s'), 3);
  ok(d.getElementById('rc-insight').dataset.winner === 'tie', 'L7 race: tie when s equals (k - 1)p/b');
  setVal(w, d.querySelector('#rc-s'), 100); pick(w, d, '#rc-p', '12000'); setVal(w, d.querySelector('#rc-k'), 10);
  has(d, '#rc-g', '208 ms', 'L7 race datagram with 10 hops and big packets');
  ok(d.getElementById('rc-insight').dataset.winner === 'circuit', 'L7 race: circuit wins with 10 hops and big packets');
  pick(w, d, '#rc-b', '1e7'); has(d, '#rc-c', '128 ms', 'L7 race at 10 Mbps');
  ok(d.querySelectorAll('#rc-cb span').length === 3 && d.querySelectorAll('#rc-vb span').length === 4, 'L7 race bars split into parts');
  /* stuffing machine */
  const V = () => d.getElementById('st-verdict');
  ok(V().dataset.added === '2' && V().classList.contains('ok'), 'L7 byte stuffing default adds 2 ESC');
  setVal(w, d.querySelector('#st-bytes'), 'FLAG ESC FLAG');
  ok(V().dataset.added === '3' && /8-byte frame/.test(V().textContent), 'L7 byte stuffing FLAG ESC FLAG');
  ok(txt(d, '#st-out') === 'FLAGESCFLAGESCESCESCFLAGFLAG', 'L7 byte frame on the wire');
  ok(d.getElementById('st-bitf').hidden && !d.getElementById('st-bytef').hidden, 'L7 byte mode shows the byte field only');
  pick(w, d, '#st-mode', 'bit');
  ok(!d.getElementById('st-bitf').hidden && d.getElementById('st-bytef').hidden, 'L7 bit mode shows the bit field only');
  ok(txt(d, '#st-out') === '01111110' + '011111011111010' + '01111110', 'L7 bit frame on the wire');
  ok(txt(d, '#st-back') === '0111111111110' && V().classList.contains('ok'), 'L7 receiver gets the bits back');
  ok(d.querySelectorAll('#st-out .bit.r').length === 2, 'L7 two stuffed bits marked');
  setVal(w, d.querySelector('#st-bits'), '01111110');
  ok(V().dataset.added === '1' && /six 1s/.test(V().textContent), 'L7 flag pattern inside data');
  setVal(w, d.querySelector('#st-bits'), '0102');
  ok(/only 0s and 1s/.test(V().textContent) && V().classList.contains('bad'), 'L7 invalid bits rejected');
}

function testL8() {
  const P = load('dcn/unit-1/lecture-08.html'), { w, d } = P;
  generic(P, 8, 3);
  ok(/burst length 8/.test(stepCount(P, 'err-scrolly', 0)), 'L8 error scene burst length');
  ok(/Remainder 1110/.test(stepCount(P, 'crc-scrolly', 1)), 'L8 CRC remainder step');
  ok(/0000/.test(stepCount(P, 'crc-scrolly', 3)), 'L8 CRC receiver zero');
  ok(/reject/.test(stepCount(P, 'crc-scrolly', 5)), 'L8 CRC receiver rejects');
  ok(/01000110/.test(stepCount(P, 'crc-scrolly', 6)), 'L8 checksum step');
  ok(/= 6/.test(stepCount(P, 'crc-scrolly', 8)), 'L8 Hamming syndrome step');
  ok(/1, 2, 3/.test(stepCount(P, 'arq-scrolly', 6)), 'L8 Go-Back-N step');
  ok(/only F1/.test(stepCount(P, 'arq-scrolly', 8)), 'L8 Selective Repeat step');
  /* error lab */
  const st = () => [...d.querySelectorAll('#el-chk .st')].map(e => e.textContent).join(',');
  const pre = p => click(w, d.querySelector('#el-pre button[data-p="' + p + '"]'));
  ok(st() === 'no error,no error,no error', 'L8 error lab starts clean');
  pre('two'); ok(st() === 'missed,caught,caught', 'L8 two flips: parity misses');
  pre('bill'); ok(st() === 'caught,caught,caught' && txt(d, '#el-amt') === '₹9,250' && txt(d, '#el-len') === '8', 'L8 the bill error');
  pre('burst'); ok(st() === 'missed,caught,caught' && txt(d, '#el-len') === '4', 'L8 burst of 4');
  pre('crcmiss'); ok(st().split(',')[1] === 'missed', 'L8 CRC blind spot');
  pre('csmiss'); ok(st().split(',')[2] === 'missed' && st().split(',')[1] === 'caught', 'L8 checksum blind spot');
  pre('clear');
  const bits = d.querySelectorAll('#el-bits button');
  ok(bits.length === 16, 'L8 error lab has 16 data bits');
  click(w, bits[0]); ok(txt(d, '#el-amt') === '₹34,018' && st() === 'caught,caught,caught', 'L8 tapping the first bit');
  ok(bits[0].classList.contains('bad') && bits[0].getAttribute('aria-pressed') === 'true', 'L8 flipped bit marked');
  click(w, bits[0]); ok(txt(d, '#el-amt') === '₹1,250', 'L8 tapping again restores the bit');
  /* Hamming lab */
  const code = () => [...d.querySelectorAll('#hm-code button')].map(b => b.textContent).join('');
  const state = () => d.getElementById('hm-verdict').dataset.state;
  ok(code() === '0110011' && state() === 'clean', 'L8 Hamming lab default codeword');
  click(w, d.querySelectorAll('#hm-code button')[5]);
  ok(txt(d, '#hm-syn') === '110' && txt(d, '#hm-out') === '1011' && state() === 'fixed', 'L8 Hamming lab corrects bit 6');
  ok(d.querySelectorAll('#hm-fix .bit.r').length === 1, 'L8 Hamming lab marks the corrected bit');
  click(w, d.querySelectorAll('#hm-code button')[1]);
  ok(state() === 'wrong' && txt(d, '#hm-out') === '1001', 'L8 Hamming lab miscorrects two errors');
  click(w, d.querySelectorAll('#hm-data button')[0]);
  ok(code() === '1000011' && state() === 'clean', 'L8 Hamming lab new data 0011 clears the errors');
  for (let i = 0; i < 7; i++) {
    const b = d.querySelectorAll('#hm-code button')[i];
    click(w, b); ok(txt(d, '#hm-pos') === 'position ' + (i + 1) && state() === 'fixed', 'L8 Hamming lab finds position ' + (i + 1)); click(w, b);
  }
  /* ARQ lab */
  const aq = () => [txt(d, '#aq-w'), txt(d, '#aq-sent'), txt(d, '#aq-re')].join('/');
  ok(aq() === '3/9/3', 'L8 ARQ lab default Go-Back-N');
  pick(w, d, '#aq-p', 'sw'); ok(aq() === '1/7/1' && d.getElementById('aq-mf').hidden, 'L8 ARQ lab Stop-and-Wait');
  has(d, '#aq-u', '4.76%', 'L8 Stop-and-Wait utilisation');
  has(d, '#aq-bdp', '20,000 bits', 'L8 BDP'); has(d, '#aq-need', '21 frames', 'L8 window to fill the pipe');
  setVal(w, d.querySelector('#aq-r'), 100); has(d, '#aq-u', '0.99%', 'L8 utilisation with 100 ms round trip');
  setVal(w, d.querySelector('#aq-r'), 20);
  pick(w, d, '#aq-p', 'sr'); ok(aq() === '2/7/1' && !d.getElementById('aq-mf').hidden, 'L8 ARQ lab Selective Repeat');
  has(d, '#aq-u', '9.52%', 'L8 Selective Repeat utilisation');
  pick(w, d, '#aq-p', 'gbn'); pick(w, d, '#aq-m', '3'); ok(aq().startsWith('7/'), 'L8 Go-Back-N window 7 for m = 3');
  pick(w, d, '#aq-l', '-1'); ok(/\/6\/0$/.test(aq()), 'L8 no loss, no resends');
  pick(w, d, '#aq-l', '3'); ok(Number(txt(d, '#aq-re')) >= 1, 'L8 losing frame 3 causes resends');
  pick(w, d, '#aq-b', '1e7'); ok(/20,000/.test(txt(d, '#aq-bdp')) === false && /200,000 bits/.test(txt(d, '#aq-bdp')), 'L8 BDP at 10 Mbps');
  ok(d.querySelectorAll('#aq-svg line').length > 10, 'L8 ARQ timeline drawn');
  ok(d.getElementById('aq-key').textContent.length > 10, 'L8 ARQ timeline colour key');
}

function testNotes() {
  const heads = ['## In one minute', '## Key ideas', '## Definitions', '## Formulas', '## Worked examples', '## Diagrams to draw', '## Exam points', '## Read more'];
  [5, 6, 7, 8].forEach(n => {
    const f = ROOT + 'notes/src/dcn/L0' + n + '.md';
    ok(fs.existsSync(f), 'notes L0' + n + ' exist');
    const s = fs.readFileSync(f, 'utf8');
    heads.forEach(h => ok(s.indexOf(h) >= 0, 'notes L0' + n + ' has "' + h + '"'));
    ok(!/[–—]/.test(s), 'notes L0' + n + ': no en or em dash');
    ok(!/\b(claude|gpt|gemini|llama|anthropic|openai)\b/i.test(s), 'notes L0' + n + ': no model names');
    ok(s.split(/\s+/).length > 1500, 'notes L0' + n + ': full length');
  });
}

[['L5', testL5], ['L6', testL6], ['L7', testL7], ['L8', testL8], ['notes', testNotes]].forEach(([n, f]) => {
  const before = fails;
  try { f(); } catch (e) { fails++; console.log('  FAIL: ' + n + ' threw ' + e.stack); }
  console.log(n + ': ' + (fails === before ? 'ok' : (fails - before) + ' failures'));
});
console.log(passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
