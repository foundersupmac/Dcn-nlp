/* Tests for DCN Unit 2 lectures 13 to 16 (scope dcn-l13-16).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/dcn-l13-16.test.js
   Loads each page in jsdom, clicks every scroll step, guess, reveal, hint and
   lab control, types the right answer into every answer box, and checks the
   lab numbers against independent reference code written here. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

const PLANNED = (() => {
  const s = new Set(['index.html', 'dcn/index.html', 'dcn/practicals/index.html', 'nlp/index.html', 'notes/index.html']);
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
  return { w, d: w.document, errors, html, rel, js: fs.readFileSync(ROOT + js, 'utf8') };
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const setVal = (w, el, v) => { el.value = String(v); el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
const txt = (d, sel) => { const e = d.querySelector(sel); return e ? e.textContent.trim() : null; };

function generic(P, nScenesMin, nLabsMin) {
  const { w, d, html, rel, js } = P;
  ok(d.querySelectorAll('h1').length === 1, rel + ': exactly one h1');
  ok(!/gradient/i.test(html + js), rel + ': no gradient');
  ok(!/[–—]/.test(html + js), rel + ': no en or em dash');
  ok(!/[\u{1F300}-\u{1FAFF}]/u.test(html + js), rel + ': no emoji');
  const stages = d.querySelectorAll('section.part.tp[data-label]');
  ok(stages.length >= 9, rel + ': at least 9 stages, got ' + stages.length);
  // moved to the private teacher area (Dec 20, 2026): stages.forEach(s => ok(s.querySelector('.tnote') || s.id === 's-next', rel + ': teacher note in stage ' + s.id));
  // moved to the private teacher area (Dec 20, 2026): ok(d.querySelectorAll('#flow-table tr').length >= stages.length, rel + ': flow table built');
  ['s-story', 's-map', 's-words', 's-play', 's-solve', 's-check', 's-exam', 's-next'].forEach(id => ok(d.getElementById(id), rel + ': stage ' + id));
  /* unit map */
  const nodes = [...d.querySelectorAll('.unode')];
  ok(nodes.length === 8, rel + ': 8 unit map nodes');
  nodes.forEach((n, i) => ok(n.dataset.href === 'lecture-' + String(9 + i).padStart(2, '0') + '.html', rel + ': unit node ' + (9 + i) + ' href'));
  ok(d.querySelectorAll('.unode.here').length === 1, rel + ': one node marked here');
  click(w, nodes[0]); ok(/Lecture 9/.test(txt(d, '.ucard')), rel + ': unit map card updates');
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
    const svgEl = s.querySelector('svg'), cnt = s.querySelector('.count'), key = s.querySelector('.wkey');
    const seen = new Set();
    const order = steps.map((_, i) => i).concat(steps.map((_, i) => steps.length - 1 - i));
    order.forEach(i => {
      click(w, steps[i].querySelector('.scard'));
      ok(steps[i].classList.contains('on'), rel + ' ' + s.id + ' step ' + i + ' on');
      ok(svgEl.querySelectorAll('*').length > 3, rel + ' ' + s.id + ' step ' + i + ' svg drawn');
      ok(cnt.textContent.trim().length > 0, rel + ' ' + s.id + ' step ' + i + ' count text');
      ok(key && key.textContent.trim().length > 0, rel + ' ' + s.id + ' step ' + i + ' colour key text');
      seen.add(svgEl.innerHTML + '|' + cnt.textContent);
    });
    ok(seen.size >= steps.length - 1, rel + ' ' + s.id + ': steps draw different states (' + seen.size + ')');
    click(w, steps[0].querySelector('.scard'));
    click(w, s.querySelector('[data-s="next"]'));
    ok(steps[1].classList.contains('on'), rel + ' ' + s.id + ': next button');
    click(w, s.querySelector('[data-s="prev"]'));
    ok(steps[0].classList.contains('on'), rel + ' ' + s.id + ': prev button');
  });
  /* guesses */
  const gs = [...d.querySelectorAll('.guess')];
  ok(gs.length >= 3, rel + ': at least 3 guess cards');
  ok(d.querySelector('#s-play .guess'), rel + ': Play stage starts with a guess');
  gs.forEach((g, i) => {
    const r = g.querySelectorAll('.gopts button[data-right="1"]');
    ok(r.length === 1, rel + ': guess ' + (g.id || i) + ' has one right option');
    const wrong = [...g.querySelectorAll('.gopts button')].find(b => !b.dataset.right);
    click(w, i % 2 ? wrong : r[0]);
    ok(g.querySelector('.gfb').classList.contains('show'), rel + ': guess ' + (g.id || i) + ' feedback shown');
    ok(r[0].classList.contains('right'), rel + ': guess ' + (g.id || i) + ' right option marked');
  });
  /* answer boxes */
  const as = [...d.querySelectorAll('.ans-in')];
  ok(as.length >= 5, rel + ': at least 5 answer boxes');
  as.forEach((a, i) => {
    const inp = a.querySelector('input'), fb = a.querySelector('.fb');
    inp.value = 'zzz'; click(w, a.querySelector('button.check'));
    ok(fb.classList.contains('no'), rel + ': ans ' + i + ' wrong answer marked');
    inp.value = a.dataset.ans.split('|')[0]; click(w, a.querySelector('button.check'));
    ok(fb.classList.contains('ok') && /^Right/.test(fb.textContent), rel + ': ans ' + i + ' right answer accepted (' + a.dataset.ans + ')');
  });
  d.querySelectorAll('.linkbtn[data-hint]').forEach(b => { click(w, b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), rel + ': hint opens'); });
  d.querySelectorAll('.wex[data-reveal]').forEach(wx => {
    const lis = wx.querySelectorAll('li'), b = wx.querySelector('.btn');
    for (let k = 1; k < lis.length; k++) click(w, b);
    ok([...lis].every(li => !li.classList.contains('hidden')), rel + ': worked example reveals all steps');
  });
  ok(d.querySelectorAll('.wex').length >= 3, rel + ': three worked examples');
  const rv = [...d.querySelectorAll('.reveal')];
  rv.forEach(b => click(w, b));
  ok(rv.length > 0 && [...d.querySelectorAll('.check .ans, .eq .ans')].every(a => a.classList.contains('show')), rel + ': all reveal answers open');
  /* definitions and exam */
  const defs = [...d.querySelectorAll('.defn')];
  ok(defs.length >= 6, rel + ': at least 6 definitions');
  defs.forEach(df => { const n = df.querySelectorAll('.check').length; ok(n >= 2 && n <= 3, rel + ': defn ' + df.id + ' has 2 or 3 checks'); ok(df.querySelector('.defn-src').textContent.length > 3, rel + ': defn source'); });
  const eqs = [...d.querySelectorAll('.eq')];
  ok(eqs.length >= 8, rel + ': at least 8 exam questions');
  ['1 mark', '2 marks', '3 marks'].forEach(m => ok(eqs.some(e => e.querySelector('.mk').textContent.startsWith(m)), rel + ': has ' + m));
  ok(eqs.some(e => e.querySelector('.mk.num')), rel + ': has a numerical');
  ok(eqs.some(e => /^(5|6|7) marks/.test(e.querySelector('.mk').textContent)), rel + ': has a 5, 6 or 7 mark question');
  ok(d.querySelector('.trap'), rel + ': exam traps');
  ok(d.querySelectorAll('.lab').length >= nLabsMin + 1, rel + ': labs (plus the flow box) >= ' + nLabsMin);
  /* links */
  const here = path.posix.dirname(rel);
  d.querySelectorAll('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.posix.normalize(path.posix.join(here, h.split('#')[0]));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ': link target exists or planned: ' + target);
  });
  d.querySelectorAll('.unode').forEach(n => ok(PLANNED.has(path.posix.join(here, n.dataset.href)), rel + ': unit node planned'));
  /* every id referenced in the page JS exists */
  const ids = new Set([...js.matchAll(/\$\('#([A-Za-z0-9_-]*[A-Za-z0-9])['\s]/g)].map(m => m[1]));
  ids.forEach(id => ok(d.getElementById(id), rel + ': element #' + id + ' used by the JS exists'));
}

/* ---------------- reference code ---------------- */
function refDijkstra(edges, src) {
  const names = [...new Set(edges.flatMap(e => [e[0], e[1]]))].sort();
  const adj = {}; names.forEach(n => { adj[n] = {}; });
  edges.forEach(([u, v, c]) => { adj[u][v] = c; adj[v][u] = c; });
  const dd = {}; names.forEach(n => { dd[n] = Infinity; }); dd[src] = 0;
  const done = new Set();
  while (done.size < names.length) {
    const u = names.filter(n => !done.has(n)).sort((a, b) => dd[a] - dd[b] || (a < b ? -1 : 1))[0];
    done.add(u);
    Object.keys(adj[u]).forEach(v => { if (!done.has(v) && dd[u] + adj[u][v] < dd[v]) dd[v] = dd[u] + adj[u][v]; });
  }
  return dd;
}
function refSim(proto, N, W, lost) {
  const acked = Array(N).fill(false); let pending = lost >= 0 && lost < N ? lost : -1;
  let base = 0, total = 0, rounds = 0;
  while (base < N) {
    let gap = false; rounds++;
    for (let i = base; i < Math.min(base + W, N); i++) {
      if (proto === 'SR' && acked[i]) continue;
      total++;
      if (i === pending) { pending = -1; gap = true; continue; }
      if (!gap || proto === 'SR') acked[i] = true;
    }
    while (base < N && acked[base]) base++;
  }
  return { total, rounds };
}

/* ---------------- Lecture 13 ---------------- */
function testL13() {
  const P = load('dcn/unit-2/lecture-13.html');
  const { w, d } = P;
  generic(P, 3, 3);
  const base = [['A', 'B', 2], ['A', 'C', 5], ['B', 'C', 1], ['B', 'D', 4], ['C', 'D', 1], ['C', 'E', 3], ['D', 'E', 1]];
  /* Dijkstra lab: every source, then changed costs */
  const lab = d.querySelector('#lab-dij');
  const checkLab = (edges, src) => {
    const want = refDijkstra(edges, src);
    const ins = txt(d, '#dl-insight');
    Object.keys(want).filter(n => n !== src).forEach(n => ok(ins.includes(n + ' ' + want[n]), 'L13 Dijkstra lab from ' + src + ': ' + n + ' = ' + want[n] + ' in "' + ins.slice(0, 90) + '"'));
  };
  ['A', 'B', 'C', 'D', 'E'].forEach(s => { click(w, d.querySelector('#dl-src button[data-v="' + s + '"]')); checkLab(base, s); });
  click(w, d.querySelector('#dl-src button[data-v="A"]'));
  const edges = base.map(e => e.slice());
  [[2, 4], [6, 7], [0, 9]].forEach(([i, v]) => { edges[i][2] = v; setVal(w, d.querySelector('#dl-c' + i), v); checkLab(edges, 'A'); });
  const cap0 = txt(lab, '.caption');
  for (let k = 0; k < 6; k++) click(w, lab.querySelector('.controls [data-a="next"]'));
  ok(txt(lab, '.caption') !== cap0 && /Round 5/.test(txt(lab, '.caption')), 'L13 Dijkstra stepper reaches round 5');
  ok(d.querySelector('#dl-tab').textContent.length > 10, 'L13 Dijkstra table drawn');
  setVal(w, d.querySelector('#dl-c1'), 0);
  ok(d.querySelector('#dl-c1').classList.contains('no'), 'L13 cost 0 is rejected');
  click(w, lab.querySelector('.controls [data-a="reset"]'));
  ok(/Start/.test(txt(lab, '.caption')), 'L13 stepper reset');
  /* multicast lab */
  const mode = v => click(w, d.querySelector('#mc-mode button[data-v="' + v + '"]'));
  mode('uni'); ok(txt(d, '#mc-total') === '6', 'L13 multicast: unicast 6, got ' + txt(d, '#mc-total'));
  mode('multi'); ok(txt(d, '#mc-total') === '4', 'L13 multicast: multicast 4');
  mode('broad'); ok(txt(d, '#mc-total') === '5' && txt(d, '#mc-waste') === '2', 'L13 multicast: broadcast 5, 2 non-members');
  mode('multi');
  click(w, d.querySelector('#mc-members button[data-r="R5"]'));
  ok(txt(d, '#mc-total') === '5', 'L13 multicast: adding R5 makes 5');
  mode('uni'); ok(txt(d, '#mc-total') === '8', 'L13 unicast with R2 R3 R4 R5 = 8, got ' + txt(d, '#mc-total'));
  /* count to infinity lab */
  const ctMode = v => click(w, d.querySelector('#ct-mode button[data-v="' + v + '"]'));
  ctMode('plain'); ok(txt(d, '#ct-end') === '15', 'L13 count to infinity: 15 exchanges');
  click(w, d.querySelector('#ct-next')); ok(txt(d, '#ct-n') === '1' && /3 2 3 4/.test(txt(d, '#ct-insight')), 'L13 first exchange 3 2 3 4');
  click(w, d.querySelector('#ct-all')); ok(txt(d, '#ct-n') === '15' && d.querySelector('#ct-next').disabled, 'L13 run all');
  click(w, d.querySelector('#ct-reset')); ok(txt(d, '#ct-n') === '0', 'L13 reset');
  ctMode('split'); ok(txt(d, '#ct-end') === '4', 'L13 split horizon: 4');
  ctMode('plain'); setVal(w, d.querySelector('#ct-inf'), 32); ok(txt(d, '#ct-end') === '31', 'L13 infinity 32: 31 exchanges');
  return P;
}

/* ---------------- Lecture 14 ---------------- */
function testL14() {
  const P = load('dcn/unit-2/lecture-14.html');
  const { w, d } = P;
  generic(P, 3, 3);
  /* demultiplexing */
  const want = ['c1', 'c2', 'c3', 'l443', 'l25', null];
  d.querySelectorAll('#dm-pick button').forEach((b, i) => {
    click(w, b);
    const hit = d.querySelector('#dm-socks .hit');
    ok((hit ? hit.dataset.id : null) === want[i], 'L14 demux segment ' + i + ' goes to ' + want[i]);
    ok(txt(d, '#dm-msg').length > 10, 'L14 demux message ' + i);
  });
  /* header explorer */
  ['udp', 'tcp'].forEach(v => {
    click(w, d.querySelector('#hdr-pick button[data-v="' + v + '"]'));
    const fields = d.querySelectorAll('#hdr-grid button');
    ok(fields.length >= (v === 'udp' ? 4 : 10), 'L14 header ' + v + ' fields ' + fields.length);
    fields.forEach(f => { click(w, f); ok(txt(d, '#hdr-exp').length > 10, 'L14 header field explained'); });
  });
  /* handshake lab against reference */
  const add = (a, b) => (a + b) % 4294967296;
  const rows = () => [...d.querySelectorAll('#hs-rows tr')].map(r => [...r.children].map(c => c.textContent.trim()));
  [[8000, 15000, 200, 300], [2400, 7600, 500, 0], [4294967290, 100, 50, 0], [1, 2, 0, 0]].forEach(([x, y, n, m]) => {
    setVal(w, d.querySelector('#hs-x'), x); setVal(w, d.querySelector('#hs-y'), y); setVal(w, d.querySelector('#hs-n'), n); setVal(w, d.querySelector('#hs-m'), m);
    const r = rows();
    ok(r[0][3] === String(x) && r[1][3] === String(y) && r[1][4] === String(add(x, 1)) && r[2][4] === String(add(y, 1)), 'L14 handshake rows for ' + x + '/' + y);
    const fin = r[r.length - 3];
    ok(fin[2] === 'FIN+ACK' && fin[3] === String(add(x, 1 + n)) && fin[4] === String(add(y, 1 + m)), 'L14 FIN numbers for ' + [x, y, n, m]);
    ok(r[r.length - 1][4] === String(add(y, 2 + m)), 'L14 last ACK for ' + [x, y, n, m]);
  });
  /* UDP decoder */
  const udp = (hex, sp, dp, len, data) => { setVal(w, d.querySelector('#udp-hex'), hex); ok(txt(d, '#u-sp') === String(sp) && txt(d, '#u-dp') === String(dp) && txt(d, '#u-len') === String(len) && txt(d, '#u-data') === String(data), 'L14 UDP ' + hex); };
  udp('CB84000D001C001C', 52100, 13, 28, 20);
  udp('04D2 0035 002C 1A2B', 1234, 53, 44, 36);
  setVal(w, d.querySelector('#udp-hex'), 'XYZ');
  ok(d.querySelector('#u-msg').classList.contains('bad'), 'L14 UDP bad hex flagged');
  [[5, '20 bytes'], [8, '12 bytes are options'], [15, '60 bytes']].forEach(([v, s]) => { setVal(w, d.querySelector('#hlen'), v); ok(txt(d, '#hlen-msg').includes(s), 'L14 HLEN ' + v); });
  setVal(w, d.querySelector('#hlen'), 3); ok(d.querySelector('#hlen-msg').classList.contains('bad'), 'L14 HLEN 3 flagged');
  return P;
}

/* ---------------- Lecture 15 ---------------- */
function testL15() {
  const P = load('dcn/unit-2/lecture-15.html');
  const { w, d } = P;
  generic(P, 3, 2);
  const proto = v => click(w, d.querySelector('#sw-proto button[data-v="' + v + '"]'));
  const set = (m, W, N, l) => { setVal(w, d.querySelector('#sw-m'), m); setVal(w, d.querySelector('#sw-w'), W); setVal(w, d.querySelector('#sw-n'), N); setVal(w, d.querySelector('#sw-l'), l); };
  proto('GBN'); set(3, 4, 10, 5);
  ok(txt(d, '#sw-tot') === '13' && txt(d, '#sw-re') === '3' && txt(d, '#sw-lim') === '7', 'L15 GBN default 13 / 3 / 7');
  ok(d.querySelectorAll('#sw-grid .swrow').length === 4 && d.querySelectorAll('#sw-grid .swc.disc').length === 2 && d.querySelectorAll('#sw-grid .swc.lost').length === 1, 'L15 GBN grid');
  proto('SR');
  ok(txt(d, '#sw-tot') === '11' && txt(d, '#sw-lim') === '4' && d.querySelectorAll('#sw-grid .swc.buf').length === 2, 'L15 SR 11, limit 4, 2 kept');
  set(3, 7, 7, 2); ok(d.querySelector('#sw-msg').classList.contains('bad'), 'L15 SR window 7 with 3 bits flagged');
  proto('GBN'); ok(txt(d, '#sw-tot') === '12' && !d.querySelector('#sw-msg').classList.contains('bad'), 'L15 GBN 7 frames window 7 lost 2 = 12');
  set(3, 8, 10, 2); ok(d.querySelector('#sw-msg').classList.contains('bad'), 'L15 GBN window 8 flagged');
  set(4, 8, 10, 2); ok(!d.querySelector('#sw-msg').classList.contains('bad') && txt(d, '#sw-lim') === '15', 'L15 4 bits allows 8');
  set(3, 4, 5, 19); ok(+d.querySelector('#sw-l').value <= 4, 'L15 lost frame clamped to N - 1');
  for (let k = 0; k < 40; k++) {
    const pr = k % 2 ? 'SR' : 'GBN', m = 2 + (k % 4), N = 4 + (k * 7) % 17;
    const lim = pr === 'GBN' ? 2 ** m - 1 : 2 ** (m - 1), W = 1 + (k * 5) % lim, l = ((k * 3) % (N + 1)) - 1;
    proto(pr); set(m, W, N, l);
    const r = refSim(pr, N, W, l);
    ok(txt(d, '#sw-tot') === String(r.total) && d.querySelectorAll('#sw-grid .swrow').length === r.rounds, 'L15 simulator case ' + [pr, m, W, N, l]);
  }
  /* utilisation */
  const u = (B, R, L, W) => { setVal(w, d.querySelector('#u-b'), B); setVal(w, d.querySelector('#u-r'), R); setVal(w, d.querySelector('#u-l'), L); setVal(w, d.querySelector('#u-w'), W); };
  u(1, 20, 1000, 7); ok(txt(d, '#u-need') === '21' && txt(d, '#u-u') === '33.3%' && txt(d, '#u-tt') === '1 ms', 'L15 utilisation default');
  ok(/20,000 bits/.test(txt(d, '#u-insight')), 'L15 BDP in insight');
  u(2, 40, 2000, 15); ok(txt(d, '#u-need') === '41' && txt(d, '#u-u') === '36.6%', 'L15 utilisation example 2');
  u(1, 20, 1000, 21); ok(txt(d, '#u-u') === '100%' && d.querySelector('#u-bar').style.width === '100%', 'L15 full utilisation');
  u(1, 20, 1000, 1); ok(txt(d, '#u-u') === '4.8%', 'L15 stop-and-wait 4.8%');
  return P;
}

/* ---------------- Lecture 16 ---------------- */
function testL16() {
  const P = load('dcn/unit-2/lecture-16.html');
  const { w, d } = P;
  generic(P, 3, 3);
  ['req', 'res', 'cond'].forEach(v => {
    click(w, d.querySelector('#insp-pick button[data-v="' + v + '"]'));
    const lines = d.querySelectorAll('#insp-lines button');
    ok(lines.length >= 6, 'L16 inspector ' + v + ' lines');
    lines.forEach(b => { click(w, b); ok(b.getAttribute('aria-pressed') === 'true' && txt(d, '#insp-exp').length > 10, 'L16 inspector line explained'); });
  });
  const ref = (n, k) => [2 * (n + 1), 2 + 2 * Math.ceil(n / k), 2 + n, n > 0 ? 3 : 2];
  [[10, 5, 50], [0, 3, 20], [5, 1, 50], [8, 4, 40], [30, 10, 300]].forEach(([n, k, R]) => {
    setVal(w, d.querySelector('#rt-n'), n); setVal(w, d.querySelector('#rt-k'), k); setVal(w, d.querySelector('#rt-r'), R);
    const got = ['np', 'par', 'p', 'pp'].map(id => parseInt(txt(d, '#rv-' + id), 10));
    ok(JSON.stringify(got) === JSON.stringify(ref(n, k)), 'L16 RTT lab ' + [n, k] + ': ' + got);
    ok(txt(d, '#rt-insight').includes((ref(n, k)[0] * R) + ' ms'), 'L16 RTT ms for ' + [n, k, R]);
    ok(d.querySelector('#rb-np').style.width === '100%', 'L16 longest bar full');
  });
  const b64 = s => Buffer.from(s, 'utf8').toString('base64');
  ['Meera', 'Hi', 'a', 'abc', 'नमस्ते', 'Silk saree ₹4500', ''].forEach(s => {
    setVal(w, d.querySelector('#b64-in'), s);
    ok(s ? txt(d, '#b64-out') === b64(s) : /type/.test(txt(d, '#b64-out')), 'L16 base64 of "' + s + '"');
    ok(txt(d, '#b64-nin') === String(Buffer.byteLength(s)) && txt(d, '#b64-nout') === String(b64(s).length), 'L16 base64 counts for "' + s + '"');
  });
  setVal(w, d.querySelector('#b64-in'), 'Mee');
  ok(/010011010110010101100101/.test(txt(d, '#b64-bits').replace(/\s/g, '').replace(/[^01]/g, '').slice(0, 24)) || /01001101/.test(txt(d, '#b64-bits')), 'L16 bit table shows bytes');
  ok(/TWVl/.test(txt(d, '#b64-bits').replace(/[^A-Za-z]/g, '')), 'L16 bit table characters T W V l');
  return P;
}

const pages = [['L13', testL13], ['L14', testL14], ['L15', testL15], ['L16', testL16]];
for (const [name, fn] of pages) {
  const before = fails;
  let P;
  try { P = fn(); } catch (e) { fails++; console.log('  FAIL: ' + name + ' threw ' + e.stack); }
  if (P) ok(P.errors.length === 0, name + ': no script errors ' + JSON.stringify(P.errors));
  console.log(name + ': ' + (fails === before ? 'all checks passed' : (fails - before) + ' failures'));
}
/* notes */
for (const n of [13, 14, 15, 16]) {
  const md = fs.readFileSync(ROOT + 'notes/src/dcn/L' + n + '.md', 'utf8');
  ['## In one minute', '## Key ideas', '## Definitions', '## Formulas', '## Worked examples', '## Diagrams to draw in the exam', '## Exam points', '## Read more']
    .forEach(h => ok(md.includes('\n' + h + '\n'), 'L' + n + ' notes: section ' + h));
  ok(md.startsWith('# L' + n + ' · '), 'L' + n + ' notes: title');
  ok(!/[–—]/.test(md) && !/<\/?[a-z][^>]*>/i.test(md) && !/\\\(|\$\$/.test(md), 'L' + n + ' notes: no dashes, HTML or LaTeX');
  const words = (md.match(/[A-Za-z]{2,}/g) || []).length;
  ok(words >= 1500 && words <= 2500, 'L' + n + ' notes: 1,500 to 2,500 words (' + words + ')');
}
console.log('Total: ' + passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
