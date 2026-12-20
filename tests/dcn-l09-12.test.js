/* Tests for DCN Unit 2 lectures 9 to 12 (scope dcn-l09-12).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/dcn-l09-12.test.js
   Loads each page in jsdom, clicks every scroll step, guess, reveal and lab control,
   types the right answer into every answer box, and checks the lab numbers
   against independent reference code written here. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

const PLANNED = (() => {
  const s = new Set(['index.html', 'dcn/index.html', 'dcn/practicals/index.html', 'nlp/index.html', 'nlp/practicals/index.html', 'notes/index.html', 'question-banks/index.html']);
  for (let i = 1; i <= 16; i++) s.add('dcn/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');
  ['p01-char-stuffing', 'p02-bit-stuffing', 'p03-parity', 'p04-crc', 'p05-checksum', 'p06-aloha', 'p07-bitmap', 'p08-binary-countdown', 'p09-shortest-path', 'p10-encryption', 'p11-rs232-uart', 'p12-serial-transfer', 'p13-network-commands', 'p14-ip-details', 'p15-linux-install', 'p16-wireshark', 'p17-packet-tracer']
    .forEach(p => s.add('dcn/practicals/unit-3/' + p + '/index.html'));
  ['p01-components', 'p02-wiring-diagram', 'p03-nic', 'p04-cables', 'p05-lan', 'p06-lan-protocols', 'p07-troubleshooting', 'p08-drivers', 'p09-p2p-client-server', 'p10-proxy', 'p11-pt-config', 'p12-pt-communication', 'p13-wireshark-monitoring']
    .forEach(p => s.add('dcn/practicals/unit-4/' + p + '/index.html'));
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
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({});
  w.addEventListener('error', e => errors.push(String(e.message)));
  const js = rel.replace(/\.html$/, '.js');
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', js]) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push('load: ' + e.message + '\n' + e.stack); }
  return { w, d: w.document, errors, html, rel };
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const setVal = (w, el, v) => { el.value = String(v); el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
const txt = (d, sel) => { const e = d.querySelector(sel); return e ? e.textContent.trim() : null; };

function generic(P, nScenesMin) {
  const { w, d, html, rel } = P;
  /* structure */
  ok(d.querySelectorAll('h1').length === 1, rel + ': exactly one h1');
  ok(!/gradient/i.test(html), rel + ': no gradient');
  ok(!/[–—]/.test(html), rel + ': no en or em dash');
  const stages = d.querySelectorAll('section.part.tp[data-label]');
  ok(stages.length >= 9, rel + ': at least 9 stages, got ' + stages.length);
  // moved to the private teacher area (Dec 20, 2026): stages.forEach(s => ok(s.querySelector('.tnote'), rel + ': teacher note in stage ' + s.id));
  // moved to the private teacher area (Dec 20, 2026): ok(d.querySelectorAll('#flow-table tr').length === stages.length, rel + ': flow table built');
  /* unit map: all eight lectures of unit 2 */
  const nodes = [...d.querySelectorAll('.unode')];
  ok(nodes.length === 8, rel + ': 8 unit map nodes');
  nodes.forEach((n, i) => ok(n.dataset.href === 'lecture-' + String(9 + i).padStart(2, '0') + '.html', rel + ': unit node ' + (9 + i) + ' href'));
  ok(d.querySelectorAll('.unode.here').length === 1, rel + ': one node marked here');
  click(w, nodes[7]); ok(/Lecture 16/.test(txt(d, '.ucard')), rel + ': unit map card updates');
  /* key words */
  const kc = d.querySelectorAll('.kcard');
  ok(kc.length >= 4 && kc.length <= 8, rel + ': 4 to 8 key word cards');
  kc.forEach(k => { click(w, k); ok(k.getAttribute('aria-pressed') === 'true', rel + ': kcard flips'); });
  /* scroll scenes */
  const sc = [...d.querySelectorAll('.scrolly')];
  ok(sc.length >= nScenesMin, rel + ': scroll scenes >= ' + nScenesMin);
  sc.forEach(s => {
    const steps = [...s.querySelectorAll('.step')];
    ok(steps.length >= 6 && steps.length <= 12, rel + ' ' + s.id + ': 6 to 12 steps (' + steps.length + ')');
    const svgEl = s.querySelector('svg'), cnt = s.querySelector('.count');
    const seen = new Set();
    const order = steps.map((_, i) => i).concat(steps.map((_, i) => steps.length - 1 - i));
    order.forEach(i => {
      click(w, steps[i].querySelector('.scard'));
      ok(steps[i].classList.contains('on'), rel + ' ' + s.id + ' step ' + i + ' on');
      ok(svgEl.childNodes.length > 0, rel + ' ' + s.id + ' step ' + i + ' svg drawn');
      ok(cnt.textContent.trim().length > 0, rel + ' ' + s.id + ' step ' + i + ' count text');
      seen.add(svgEl.innerHTML.length + '|' + cnt.textContent);
    });
    ok(seen.size >= steps.length - 1, rel + ' ' + s.id + ': steps draw different states (' + seen.size + ')');
    /* next and previous buttons */
    click(w, steps[0].querySelector('.scard'));
    click(w, s.querySelector('[data-s="next"]'));
    ok(steps[1].classList.contains('on'), rel + ' ' + s.id + ': next button');
    click(w, s.querySelector('[data-s="prev"]'));
    ok(steps[0].classList.contains('on'), rel + ' ' + s.id + ': prev button');
    ok(s.querySelector('.wkey'), rel + ' ' + s.id + ': colour key present');
  });
  /* guesses */
  const gs = [...d.querySelectorAll('.guess')];
  ok(gs.length >= 3, rel + ': at least 3 guess cards');
  gs.forEach((g, i) => {
    const r = g.querySelector('.gopts button[data-right="1"]');
    ok(r, rel + ': guess ' + i + ' has a right option');
    const wrong = [...g.querySelectorAll('.gopts button')].find(b => !b.dataset.right);
    click(w, i % 2 ? wrong : r);
    ok(g.querySelector('.gfb').classList.contains('show'), rel + ': guess ' + i + ' feedback shown');
    ok(r.classList.contains('right'), rel + ': guess ' + i + ' right option marked');
  });
  /* answer boxes */
  const as = [...d.querySelectorAll('.ans-in')];
  ok(as.length >= 5, rel + ': at least 5 answer boxes');
  as.forEach((a, i) => {
    const inp = a.querySelector('input'), fb = a.querySelector('.fb');
    inp.value = 'zzz'; click(w, a.querySelector('button.check'));
    ok(fb.classList.contains('no'), rel + ': ans ' + i + ' wrong answer marked');
    inp.value = a.dataset.ans.split('|')[0]; click(w, a.querySelector('button.check'));
    ok(fb.classList.contains('ok'), rel + ': ans ' + i + ' right answer accepted (' + a.dataset.ans + ')');
  });
  d.querySelectorAll('.linkbtn[data-hint]').forEach(b => { click(w, b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), rel + ': hint opens'); });
  d.querySelectorAll('.wex[data-reveal]').forEach(wx => {
    const lis = wx.querySelectorAll('li'), b = wx.querySelector('.btn');
    for (let k = 1; k < lis.length; k++) click(w, b);
    ok([...lis].every(li => !li.classList.contains('hidden')), rel + ': worked example reveals all steps');
  });
  /* reveals */
  const rv = [...d.querySelectorAll('.reveal')];
  rv.forEach(b => { click(w, b); });
  ok(rv.length > 0 && [...d.querySelectorAll('.check .ans, .eq .ans')].every(a => a.classList.contains('show')), rel + ': all reveal answers open');
  /* definitions and exam */
  const defs = [...d.querySelectorAll('.defn')];
  ok(defs.length >= 4, rel + ': at least 4 definitions');
  defs.forEach(df => { const n = df.querySelectorAll('.check').length; ok(n >= 2 && n <= 3, rel + ': defn ' + df.id + ' has 2 or 3 checks'); ok(df.querySelector('.defn-src').textContent.length > 3, rel + ': defn source'); });
  const eqs = [...d.querySelectorAll('.eq')];
  ok(eqs.length >= 8, rel + ': at least 8 exam questions');
  ['1 mark', '2 marks', '3 marks'].forEach(m => ok(eqs.some(e => e.querySelector('.mk').textContent.startsWith(m)), rel + ': has ' + m));
  ok(eqs.some(e => e.querySelector('.mk.num')), rel + ': has a numerical');
  ok(eqs.some(e => e.querySelector('.mk.long')), rel + ': has a long question');
  ok(d.querySelector('.trap'), rel + ': exam traps');
  ok(d.querySelector('.lab'), rel + ': has a lab');
  /* links */
  const here = path.posix.dirname(rel);
  d.querySelectorAll('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.posix.normalize(path.posix.join(here, h.split('#')[0]));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ': link target exists or planned: ' + target);
  });
  d.querySelectorAll('.unode').forEach(n => { const t = path.posix.join(here, n.dataset.href); ok(PLANNED.has(t), rel + ': unit node planned ' + t); });
}

/* ---------------- Lecture 9 ---------------- */
function testL9() {
  const P = load('dcn/unit-2/lecture-09.html');
  const { w, d } = P;
  generic(P, 2);
  /* ALOHA simulator: compare with an independent count */
  const L9 = w.L9;
  ok(L9 && typeof L9.runAloha === 'function', 'L9 exposes runAloha');
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function refCount(G, type, span, seed) {
    const r = rng(seed); const st = []; let t = 0;
    for (;;) { t += -Math.log(1 - r()) / G; if (t >= span) break; st.push(type === 'slotted' ? Math.ceil(t) : t); }
    let good = 0;
    if (type === 'slotted') { const m = new Map(); st.forEach(s => m.set(s, (m.get(s) || 0) + 1)); m.forEach(v => { if (v === 1) good++; }); }
    else st.forEach((s, i) => { const a = i ? s - st[i - 1] : Infinity, b = i < st.length - 1 ? st[i + 1] - s : Infinity; if (a >= 1 && b >= 1) good++; });
    return good;
  }
  for (const type of ['pure', 'slotted']) for (const G of [0.25, 0.5, 1, 2]) for (const seed of [3, 11, 99]) {
    const r = L9.runAloha(G, type, 2000, seed);
    ok(r.good === refCount(G, type, 2000, seed), 'L9 runAloha matches reference ' + type + ' G=' + G + ' seed=' + seed);
  }
  /* long runs agree with the formulas */
  for (const type of ['pure', 'slotted']) for (const G of [0.5, 1, 2]) {
    const S = L9.runAloha(G, type, 50000, 5).good / 50000, F = type === 'pure' ? G * Math.exp(-2 * G) : G * Math.exp(-G);
    ok(Math.abs(S - F) < 0.01, 'L9 long run S close to formula ' + type + ' G=' + G + ' (' + S.toFixed(3) + ' vs ' + F.toFixed(3) + ')');
  }
  /* lab controls */
  const g = d.querySelector('#al-g');
  setVal(w, g, 1); ok(txt(d, '#al-sf') === '0.135', 'L9 pure formula at G=1 shows 0.135 (' + txt(d, '#al-sf') + ')');
  setVal(w, g, 0.5); ok(txt(d, '#al-sf') === '0.184', 'L9 pure at G=0.5 shows 0.184');
  ok(/best load/.test(txt(d, '#al-insight')), 'L9 insight says best load at 0.5');
  click(w, d.querySelector('#al-type button[data-v="slotted"]'));
  ok(txt(d, '#al-sf') === '0.303', 'L9 slotted at G=0.5 shows 0.303 (' + txt(d, '#al-sf') + ')');
  setVal(w, g, 1); ok(txt(d, '#al-sf') === '0.368', 'L9 slotted at G=1 shows 0.368');
  setVal(w, g, 2.5); ok(/past the peak/.test(txt(d, '#al-insight')), 'L9 insight past peak');
  const before = d.querySelector('#al-tl').innerHTML;
  click(w, d.querySelector('#al-run'));
  ok(d.querySelector('#al-tl').innerHTML !== before, 'L9 new run redraws timeline');
  ok(+txt(d, '#al-okn') <= +txt(d, '#al-sent'), 'L9 got through <= sent');
  /* CSMA/CD lab */
  const len = d.querySelector('#cd-len');
  setVal(w, len, 2500);
  ok(txt(d, '#cd-tp') === '12.5 µs' && txt(d, '#cd-bits') === '250 bits', 'L9 CD 10 Mbps 2500 m gives 250 bits (' + txt(d, '#cd-bits') + ')');
  ok(d.querySelector('#cd-msg').classList.contains('ok'), 'L9 CD message ok at 250 bits');
  click(w, d.querySelector('#cd-rate button[data-v="100"]')); setVal(w, len, 2000);
  ok(txt(d, '#cd-bits') === '2,000 bits' && txt(d, '#cd-bytes') === '250 B', 'L9 CD 100 Mbps 2 km gives 2000 bits, 250 B (' + txt(d, '#cd-bits') + ', ' + txt(d, '#cd-bytes') + ')');
  ok(d.querySelector('#cd-msg').classList.contains('bad'), 'L9 CD message bad at 2000 bits');
  click(w, d.querySelector('#cd-rate button[data-v="1000"]')); setVal(w, len, 100);
  ok(txt(d, '#cd-bits') === '1,000 bits', 'L9 CD 1 Gbps 100 m gives 1000 bits (' + txt(d, '#cd-bits') + ')');
  return P;
}


/* ---------------- Lecture 10 ---------------- */
function testL10() {
  const P = load('dcn/unit-2/lecture-10.html');
  const { w, d } = P;
  generic(P, 3);
  const X = w.L10;
  const W4 = [[1, 1, 1, 1], [1, -1, 1, -1], [1, 1, -1, -1], [1, -1, -1, 1]];
  /* orthogonality */
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) ok(W4[i].reduce((s, v, c) => s + v * W4[j][c], 0) === (i === j ? 4 : 0), 'L10 Walsh orthogonal ' + i + j);
  ok(JSON.stringify(X.W4) === JSON.stringify(W4), 'L10 page uses the standard W4');
  /* all 81 combinations of 0, 1, silent */
  const vals = [-1, 1, 0];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) for (let e = 0; e < 3; e++) {
    const dv = [vals[a], vals[b], vals[c], vals[e]];
    const ref = [0, 1, 2, 3].map(k => dv.reduce((s, v, i) => s + v * W4[i][k], 0));
    const ch = X.cdmaChannel(dv);
    ok(JSON.stringify(ch) === JSON.stringify(ref), 'L10 channel ' + dv);
    for (let i = 0; i < 4; i++) ok(X.cdmaDecode(ch, i) === dv[i], 'L10 decode ' + dv + ' station ' + i);
  }
  ok(JSON.stringify(X.cdmaChannel([-1, 1, 0, 1])) === '[1,-3,-1,-1]', 'L10 plan example channel [1,-3,-1,-1]');
  ok(JSON.stringify(X.cdmaChannel([1, -1, 1, 0])) === '[1,3,-1,1]', 'L10 example 2 channel [1,3,-1,1]');
  /* mixer UI */
  ok(/bit 1/.test(d.querySelector('#cm-out').textContent) && /Listening to B/.test(d.querySelector('#cm-out').textContent), 'L10 mixer default decodes B as bit 1');
  d.querySelectorAll('#cm-pick .seg').forEach(sg => click(w, sg.querySelector('button[data-v="1"]')));
  const sums = [...d.querySelectorAll('#cm-grid .c.sum')].map(e => e.textContent).join(' ');
  ok(sums === '+4 0 0 0', 'L10 mixer all ones gives +4 0 0 0 (' + sums + ')');
  click(w, d.querySelectorAll('#cm-pick .seg')[2].querySelector('button[data-v="s"]'));
  click(w, d.querySelector('#cm-rx button[data-v="2"]'));
  ok(/silent/.test(d.querySelector('#cm-out').textContent), 'L10 mixer silent C decodes as silent');
  /* countdown against an independent reference: highest address wins */
  const rngs = [[2, 4, 9, 10], [5, 6, 3, 8], [0], [15, 0], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0], [7, 11, 13]];
  rngs.forEach(r => {
    ok(X.countdown(r).winner === Math.max(...r), 'L10 countdown winner of ' + r);
    ok(X.fullOrder(r).join() === r.slice().sort((a, b) => b - a).join(), 'L10 countdown full order of ' + r);
  });
  ok(X.countdown([2, 4, 9, 10]).ors.join('') === '1010', 'L10 OR pattern for plan example is 1010');
  ok(X.countdown([5, 6, 3, 8]).winner === 8 && X.countdown([5, 6, 3]).winner === 6, 'L10 example 4 winners 1000 then 0110');
  /* arena UI */
  const inp = d.querySelector('#ar-in');
  ok(txt(d, '#ar-order') === '2, 4, 9, 10' && txt(d, '#ar-bits') === '16', 'L10 bitmap default order and 16 bits');
  click(w, d.querySelector('#ar-mode button[data-v="count"]'));
  ok(txt(d, '#ar-order') === '10, 9, 4, 2' && txt(d, '#ar-bits') === '16', 'L10 countdown order 10, 9, 4, 2 and 16 bits (' + txt(d, '#ar-order') + ')');
  ok(d.querySelector('#ar-view td.win') && d.querySelectorAll('#ar-view td.out').length === 3, 'L10 countdown table marks 3 drop-outs and a winner');
  setVal(w, inp, '15, 0, 99');
  ok(txt(d, '#ar-bits') === '8' && /Ignored: 99/.test(d.querySelector('#ar-view').textContent), 'L10 countdown 2 stations = 8 bits, 99 ignored');
  setVal(w, inp, '');
  ok(/at least one/.test(d.querySelector('#ar-view').textContent), 'L10 empty input message');
  /* device ladder */
  const want = { passive: [0, '1'], repeater: [1, '1'], hub: [1, '1'], bridge: [2, '2'], switch: [2, '4'], router: [3, '2'], gateway: [5, '2'] };
  d.querySelectorAll('#dl-btns button').forEach(b => {
    click(w, b);
    const on = d.querySelectorAll('#dl-stack div.on').length;
    ok(on === want[b.dataset.v][0] && txt(d, '#dl-cd') === want[b.dataset.v][1], 'L10 device ' + b.dataset.v + ' layers ' + on + ' cd ' + txt(d, '#dl-cd'));
    ok(d.querySelector('#dl-sv').childNodes.length > 5 && d.querySelector('#dl-key').textContent.length > 5, 'L10 device picture and key for ' + b.dataset.v);
  });
  return P;
}

function testL11() {
  const P = load('dcn/unit-2/lecture-11.html');
  const { w, d } = P;
  generic(P, 3);
  const X = w.L11;
  /* delay against an independent reference: (n + 1)(tr + pg + pr) + n qu, in ms */
  const ref = (L, R, km, n, pr, qu) => { const tr = 1000 * L / R, pg = 1000 * (km * 1e3) / 2e8; return (n + 1) * (tr + pg + pr) + n * qu; };
  [[10000, 1e6, 2000, 2, 1, 2], [12000, 1e9, 300, 0, 0, 0], [1000, 64000, 0, 5, 0.5, 20], [100000, 1e7, 5000, 6, 5, 0], [8000, 1e6, 1, 1, 0, 3]].forEach(a => {
    ok(Math.abs(X.totalDelay(...a).total - ref(...a)) < 1e-9, 'L11 delay ' + a + ' = ' + ref(...a));
  });
  ok(Math.abs(X.totalDelay(10000, 1e6, 2000, 2, 1, 2).total - 67) < 1e-9, 'L11 plan delay example is 67 ms');
  /* throughput = minimum */
  [[200, 100, 150], [200, 300, 150], [10, 500, 10], [500, 500, 490]].forEach(r => { const t = X.throughput(r); ok(t.t === Math.min(...r) && r[t.bn] === t.t, 'L11 throughput ' + r); });
  /* fragmentation: properties and the worked examples */
  const fr = (tot, h, mtu, df) => X.fragment(tot, h, mtu, df);
  for (const [tot, h, mtu] of [[4000, 20, 1420], [2400, 20, 1500], [65535, 60, 576], [1500, 20, 1500], [5000, 24, 1006], [3000, 40, 576], [21, 20, 576]]) {
    const r = fr(tot, h, mtu, false), F = r.frags;
    ok(F && F.reduce((s, f) => s + f.data, 0) === tot - h, 'L11 fragments of ' + tot + '/' + mtu + ' cover all data');
    ok(F.every(f => f.tl <= Math.max(mtu, 0) && f.tl === f.data + h), 'L11 fragments fit MTU ' + tot + '/' + mtu);
    ok(F.every((f, i) => f.offset * 8 === f.first && (i === F.length - 1 ? f.mf === 0 : f.mf === 1 && f.data % 8 === 0)), 'L11 offsets and M flags ' + tot + '/' + mtu);
    ok(F.every((f, i) => i === 0 || f.first === F[i - 1].last + 1), 'L11 fragments contiguous ' + tot + '/' + mtu);
  }
  const e1 = fr(4000, 20, 1420, false).frags;
  ok(e1.map(f => f.tl).join() === '1420,1420,1200' && e1.map(f => f.offset).join() === '0,175,350' && e1.map(f => f.mf).join() === '1,1,0', 'L11 4000 over MTU 1420 gives 1420/1420/1200, offsets 0/175/350');
  const e2 = fr(2400, 20, 1500, false).frags;
  ok(e2.map(f => f.data).join() === '1480,900' && e2[1].offset === 185, 'L11 2400 over 1500 gives 1480 and 900, offset 185');
  ok(fr(4000, 20, 1420, true).dropped === true, 'L11 D flag drops the datagram');
  ok(!!fr(10, 20, 1420, false).error && !!fr(70000, 20, 1420, false).error, 'L11 bad total lengths rejected');
  ok(fr(4000, 24, 1420, false).frags[0].data === 1392, 'L11 24-byte header gives 1392 data bytes');
  /* checksum against the well-known example header 4500 0073 0000 4000 4011 b861 c0a8 0001 c0a8 00c7 */
  const known = X.parseHex('45 00 00 73 00 00 40 00 40 11 b8 61 c0 a8 00 01 c0 a8 00 c7');
  ok(X.checksum(known) === 0xb861 && X.decode(known).ok, 'L11 checksum of the textbook example is 0xB861');
  const o = X.decode(X.PRE.orig), f2 = X.decode(X.PRE.frag2), bd = X.decode(X.PRE.bad);
  ok(o.ver === 4 && o.hlen === 5 && o.tl === 4000 && o.id === 7101 && o.ttl === 64 && o.pr === 6 && o.src === '14.24.74.10' && o.dst === '14.24.74.200' && o.ok, 'L11 original header decodes');
  ok(f2.tl === 1420 && f2.M === 1 && f2.offset === 175 && f2.id === 7101 && f2.ok, 'L11 fragment 2 header decodes');
  ok(!bd.ok, 'L11 damaged header fails the checksum');
  /* UI: delay */
  ok(txt(d, '#dl-tot') === '67 ms' && txt(d, '#dl-tr') === '10 ms' && txt(d, '#dl-pg') === '10 ms', 'L11 delay lab default 10/10/67 ms (' + txt(d, '#dl-tot') + ')');
  click(w, d.querySelector('#dl-R button[data-v="1000000000"]'));
  setVal(w, d.querySelector('#dl-L'), 12000); setVal(w, d.querySelector('#dl-d'), 300); setVal(w, d.querySelector('#dl-n'), 0); setVal(w, d.querySelector('#dl-pr'), 0); setVal(w, d.querySelector('#dl-qu'), 0);
  ok(txt(d, '#dl-tr') === '12 µs' && txt(d, '#dl-pg') === '1.5 ms' && /propagation/.test(txt(d, '#dl-insight')), 'L11 fibre guess: 12 µs vs 1.5 ms (' + txt(d, '#dl-tr') + ', ' + txt(d, '#dl-pg') + ')');
  ok(d.querySelector('#dl-sv').childNodes.length > 4 && d.querySelector('#dl-key').textContent.length > 10, 'L11 delay picture and key drawn');
  /* UI: pipes */
  ok(txt(d, '#tp-out') === '100 kbps' && txt(d, '#tp-bn') === 'link 2' && txt(d, '#tp-time') === '80 s (1 min 20 s)', 'L11 pipes default 100 kbps, 80 s (' + txt(d, '#tp-out') + ' ' + txt(d, '#tp-bn') + ' ' + txt(d, '#tp-time') + ')');
  setVal(w, d.querySelector('#tp-2'), 300);
  ok(txt(d, '#tp-out') === '150 kbps' && txt(d, '#tp-bn') === 'link 3' && txt(d, '#tp-time') === '53.3 s', 'L11 pipes upgrade gives 150 kbps, 53.3 s (' + txt(d, '#tp-time') + ')');
  click(w, d.querySelector('#tp-f button[data-v="10"]'));
  ok(/^533\.3 s \(8 min 53 s\)$/.test(txt(d, '#tp-time')), 'L11 pipes 10 MB time ' + txt(d, '#tp-time'));
  /* UI: fragmenter */
  const rows = () => [...d.querySelectorAll('#fg-table tr')].slice(1).map(r => [...r.children].map(c => c.textContent));
  ok(rows().map(r => r[1] + '/' + r[4] + '/' + r[5]).join(' ') === '1420/0/1 1420/175/1 1200/350/0', 'L11 fragmenter default table');
  setVal(w, d.querySelector('#fg-h'), 24);
  ok(rows()[0][2] === '1392', 'L11 fragmenter header 24 gives 1392');
  setVal(w, d.querySelector('#fg-h'), 20); setVal(w, d.querySelector('#fg-tot'), 2400); click(w, d.querySelector('#fg-mtu button[data-v="1500"]'));
  ok(rows().map(r => r[2] + '/' + r[4]).join(' ') === '1480/0 900/185', 'L11 fragmenter 2400 over 1500');
  const df = d.querySelector('#fg-df'); df.checked = true; df.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(/ICMP/.test(txt(d, '#fg-msg')) && d.querySelector('#fg-msg').classList.contains('bad'), 'L11 fragmenter D flag message');
  df.checked = false; df.dispatchEvent(new w.Event('change', { bubbles: true }));
  setVal(w, d.querySelector('#fg-tot'), 'abc');
  ok(/whole number/.test(txt(d, '#fg-msg')), 'L11 fragmenter rejects bad input');
  setVal(w, d.querySelector('#fg-tot'), 1000);
  ok(rows().length === 1 && /not fragmented/.test(txt(d, '#fg-msg')), 'L11 fragmenter small datagram not fragmented');
  /* UI: header decoder */
  ok(txt(d, '#hd-ck') === 'correct' && txt(d, '#hd-data') === '3980' && /4000/.test(txt(d, '#hd-val')), 'L11 decoder default');
  const want = { ver: 'VER 4, HLEN 5', id: '0x1BBD = 7101', ff: 'D 0, M 0, offset 0', ttl: '64', pr: '6 = TCP', src: '14.24.74.10', dst: '14.24.74.200' };
  Object.keys(want).forEach(k => { click(w, d.querySelector('#hd-f button[data-v="' + k + '"]')); ok(txt(d, '#hd-val') === want[k] && d.querySelectorAll('#hd-grid span.on').length > 0, 'L11 decoder field ' + k + ' = ' + txt(d, '#hd-val')); });
  click(w, d.querySelector('#hd-ex button[data-v="frag2"]')); click(w, d.querySelector('#hd-f button[data-v="ff"]'));
  ok(txt(d, '#hd-val') === 'D 0, M 1, offset 175' && txt(d, '#hd-data') === '1400', 'L11 decoder fragment 2');
  click(w, d.querySelector('#hd-ex button[data-v="bad"]'));
  ok(txt(d, '#hd-ck') === 'wrong', 'L11 decoder damaged header');
  setVal(w, d.querySelector('#hd-in'), '45 00');
  ok(/exactly 20 bytes/.test(txt(d, '#hd-out')), 'L11 decoder short input message');
  return P;
}

function testL12() {
  const P = load('dcn/unit-2/lecture-12.html');
  const { w, d } = P;
  generic(P, 3);
  const X = w.L12;
  /* independent reference using BigInt */
  const toBig = s => s.split('.').reduce((a, b) => (a << 8n) + BigInt(b), 0n);
  const fromBig = v => [24n, 16n, 8n, 0n].map(k => String((v >> k) & 255n)).join('.');
  const refBlock = (ip, n) => { const m = n === 0 ? 0n : ((1n << 32n) - 1n) ^ ((1n << BigInt(32 - n)) - 1n); const a = toBig(ip); const f = a & m; const l = f | (((1n << 32n) - 1n) ^ m); return [fromBig(f), fromBig(l), Number(l - f + 1n), fromBig(m)]; };
  let seed = 7; const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % k; };
  for (let t = 0; t < 300; t++) {
    const ip = [rnd(256), rnd(256), rnd(256), rnd(256)].join('.'), n = rnd(33);
    const b = X.block(X.ipToInt(ip), n), r = refBlock(ip, n);
    ok(X.intToIp(X.ipToInt(ip)) === ip, 'L12 round trip ' + ip);
    ok(X.intToIp(b.first) === r[0] && X.intToIp(b.last) === r[1] && b.N === r[2] && X.intToIp(b.mask) === r[3], 'L12 block ' + ip + '/' + n);
  }
  const ex = X.block(X.ipToInt('205.16.37.39'), 28);
  ok(X.intToIp(ex.first) === '205.16.37.32' && X.intToIp(ex.last) === '205.16.37.47' && ex.N === 16 && X.intToIp(ex.mask) === '255.255.255.240', 'L12 plan example 205.16.37.39/28');
  const e4 = X.block(X.ipToInt('167.199.170.82'), 27);
  ok(X.intToIp(e4.first) === '167.199.170.64' && X.intToIp(e4.last) === '167.199.170.95' && e4.N === 32, 'L12 example 167.199.170.82/27');
  [['0.0.0.1', 'A'], ['127.255.255.255', 'A'], ['128.0.0.0', 'B'], ['191.1.1.1', 'B'], ['192.0.0.0', 'C'], ['205.16.37.39', 'C'], ['223.9.9.9', 'C'], ['224.0.0.1', 'D'], ['239.1.1.1', 'D'], ['240.0.0.0', 'E'], ['255.255.255.255', 'E'], ['172.20.5.9', 'B'], ['14.23.120.8', 'A'], ['252.5.15.111', 'E']]
    .forEach(([ip, c]) => ok(X.classOf(X.ipToInt(ip)) === c, 'L12 class of ' + ip));
  ok(X.ipToInt('256.1.1.1') === null && X.ipToInt('1.2.3') === null && X.ipToInt('a.b.c.d') === null, 'L12 bad addresses rejected');
  /* planner */
  const pl = X.plan('14.24.74.0/24', [120, 60, 10], false);
  ok(pl.order.map(p => X.intToIp(p.first) + '/' + p.n).join(' ') === '14.24.74.0/25 14.24.74.128/26 14.24.74.192/28' && pl.free === 48, 'L12 branch plan /25 /26 /28, 48 free');
  const p4 = X.plan('192.168.10.0/24', [64, 64, 64, 64], false);
  ok(p4.order.map(p => X.intToIp(p.first) + '/' + p.n).join(' ') === '192.168.10.0/26 192.168.10.64/26 192.168.10.128/26 192.168.10.192/26' && p4.free === 0, 'L12 four equal /26 subnets');
  ok(X.plan('14.24.74.0/24', [118, 58, 8], true).order.map(p => p.n).join() === '25,26,28', 'L12 hosts plus 2 gives same prefixes');
  ok(X.plan('14.24.74.0/24', [100, 50, 25, 10], false).order.map(p => p.n).join() === '25,26,27,28', 'L12 homework sizes fit');
  ok(!!X.plan('14.24.74.0/24', [120, 120, 10], false).error && !!X.plan('14.24.74/24', [1], false).error && !!X.plan('14.24.74.0/24', [0], false).error, 'L12 planner errors');
  /* planner: every block aligned and disjoint, random needs */
  for (let t = 0; t < 60; t++) {
    const needs = Array.from({ length: 1 + rnd(5) }, () => 1 + rnd(70));
    const r = X.plan('10.0.0.0/24', needs, false);
    if (r.error) { ok(needs.reduce((a, x) => a + 2 ** Math.ceil(Math.log2(x)), 0) > 256, 'L12 planner error only when it cannot fit ' + needs); continue; }
    ok(r.order.every(p => p.first % p.size === 0 && p.size >= p.need && p.size < 2 * p.need + 1), 'L12 planner aligned sizes ' + needs);
    ok(r.order.every((p, i) => i === 0 || p.first === r.order[i - 1].last + 1), 'L12 planner contiguous ' + needs);
  }
  /* longest prefix match against a brute-force reference */
  const tbl = [['14.24.74.192', 28, 'm2'], ['14.24.74.128', 26, 'm1'], ['14.24.74.0', 24, 'm0'], ['0.0.0.0', 0, 'm3']];
  const refLpm = ip => { let best = null; tbl.forEach(([a, n, f]) => { if (refBlock(ip, n)[0] === a && (!best || n > best[0])) best = [n, f]; }); return best[1]; };
  const want = { '14.24.74.200': 'm2', '14.24.74.150': 'm1', '14.24.74.20': 'm0', '14.24.74.240': 'm0', '8.8.8.8': 'm3', '14.24.74.195': 'm2', '14.24.74.127': 'm0', '14.24.74.208': 'm0' };
  X.PACKETS.forEach(ip => ok(X.lpm(X.ipToInt(ip)).ifc === want[ip] && refLpm(ip) === want[ip], 'L12 forward ' + ip + ' → ' + want[ip]));
  for (let t = 0; t < 200; t++) { const ip = (rnd(2) ? '14.24.74.' + rnd(256) : [rnd(256), rnd(256), rnd(256), rnd(256)].join('.')); ok(X.lpm(X.ipToInt(ip)).ifc === refLpm(ip), 'L12 lpm random ' + ip); }
  /* UI: dissector */
  ok(txt(d, '#ds-first') === '205.16.37.32' && txt(d, '#ds-last') === '205.16.37.47' && txt(d, '#ds-count') === '16' && txt(d, '#ds-hosts') === '14' && txt(d, '#ds-mask') === '255.255.255.240' && txt(d, '#ds-class') === 'C', 'L12 dissector default');
  ok(d.querySelectorAll('#ds-bits .oct span.p').length === 28 && d.querySelectorAll('#ds-bits .oct span.h').length === 4, 'L12 dissector colours 28 prefix bits');
  setVal(w, d.querySelector('#ds-n'), 30);
  ok(txt(d, '#ds-hosts') === '2' && txt(d, '#ds-count') === '4', 'L12 /30 has 2 hosts');
  setVal(w, d.querySelector('#ds-n'), 0);
  ok(txt(d, '#ds-count') === '4,294,967,296' && txt(d, '#ds-first') === '0.0.0.0', 'L12 /0 is the whole space');
  setVal(w, d.querySelector('#ds-ip'), '300.1.1.1');
  ok(txt(d, '#ds-first') === 'none' && /four numbers/.test(txt(d, '#ds-insight')), 'L12 dissector rejects bad address');
  /* UI: planner */
  const prow = () => [...d.querySelectorAll('#sp-table tr')].slice(1).map(r => r.children[1].textContent).join(' ');
  ok(prow() === '14.24.74.0/25 14.24.74.128/26 14.24.74.192/28' && /Free: 14.24.74.208 to 14.24.74.255 \(48\)/.test(txt(d, '#sp-msg')), 'L12 planner default');
  setVal(w, d.querySelector('#sp-need'), '120, 120, 10');
  ok(d.querySelector('#sp-msg').classList.contains('bad'), 'L12 planner no-fit message');
  setVal(w, d.querySelector('#sp-blk'), '192.168.10.0/24'); setVal(w, d.querySelector('#sp-need'), '64, 64, 64, 64');
  ok(prow() === '192.168.10.0/26 192.168.10.64/26 192.168.10.128/26 192.168.10.192/26', 'L12 planner equal subnets');
  /* UI: forwarding game */
  ok(txt(d, '#fg-pkt') === '14.24.74.200', 'L12 game first packet');
  click(w, d.querySelector('#fg-if button[data-v="m2"]'));
  ok(d.querySelector('#fg-fb').classList.contains('ok') && txt(d, '#fg-score') === 'Score: 1 of 1' && d.querySelectorAll('#fg-tab tr.win').length === 1, 'L12 game right answer');
  click(w, d.querySelector('#fg-next')); click(w, d.querySelector('#fg-if button[data-v="m0"]'));
  ok(d.querySelector('#fg-fb').classList.contains('bad') && /m1/.test(txt(d, '#fg-fb')) && txt(d, '#fg-score') === 'Score: 1 of 2', 'L12 game wrong answer explained');
  ok(/exit m2/.test(txt(d, '#fg-ownout')), 'L12 own destination .195 → m2');
  setVal(w, d.querySelector('#fg-own'), '8.8.8.8');
  ok(/exit m3/.test(txt(d, '#fg-ownout')), 'L12 own destination 8.8.8.8 → m3');
  return P;
}

const pages = [['L9', testL9]];
if (typeof testL10 === 'function') pages.push(['L10', testL10]);
if (typeof testL11 === 'function') pages.push(['L11', testL11]);
if (typeof testL12 === 'function') pages.push(['L12', testL12]);
for (const [name, fn] of pages) {
  const before = fails;
  let P;
  try { P = fn(); } catch (e) { fails++; console.log('  FAIL: ' + name + ' threw ' + e.stack); }
  if (P) { ok(P.errors.length === 0, name + ': no script errors ' + JSON.stringify(P.errors)); }
  console.log(name + ': ' + (fails === before ? 'all checks passed' : (fails - before) + ' failures'));
}
console.log('Total: ' + passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
