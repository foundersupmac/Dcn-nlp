/* Tests for DCN Unit 4 practicals 4.1 to 4.7 (scope dcn-p4-01-07).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/dcn-p4-01-07.test.js
   Loads every page in jsdom, drives every scroll step, guess, lab control and answer box, and checks the results. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
const PR = ROOT + 'dcn/practicals/unit-4/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };
const ONLY = process.argv[2] || '';

const U4 = ['p01-components', 'p02-wiring-diagram', 'p03-nic', 'p04-cables', 'p05-lan', 'p06-lan-protocols', 'p07-troubleshooting', 'p08-drivers', 'p09-p2p-client-server', 'p10-proxy', 'p11-pt-config', 'p12-pt-communication', 'p13-wireshark-monitoring'];
const U3 = ['p01-char-stuffing', 'p02-bit-stuffing', 'p03-parity', 'p04-crc', 'p05-checksum', 'p06-aloha', 'p07-bitmap', 'p08-binary-countdown', 'p09-shortest-path', 'p10-encryption', 'p11-rs232-uart', 'p12-serial-transfer', 'p13-network-commands', 'p14-ip-details', 'p15-linux-install', 'p16-wireshark', 'p17-packet-tracer'];
const PLANNED = new Set(['index.html', 'dcn/index.html', 'dcn/practicals/index.html', 'nlp/index.html', 'nlp/practicals/index.html', 'notes/index.html', 'question-banks/index.html']);
for (let i = 1; i <= 16; i++) PLANNED.add('dcn/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');
U4.forEach(p => PLANNED.add('dcn/practicals/unit-4/' + p + '/index.html'));
U3.forEach(p => PLANNED.add('dcn/practicals/unit-3/' + p + '/index.html'));

function load(folder) {
  const html = fs.readFileSync(PR + folder + '/index.html', 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/dcn/practicals/unit-4/' + folder + '/index.html', virtualConsole: vc });
  const w = dom.window;
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 10, height: 10 });
  w.document.execCommand = () => true;
  w.onerror = m => { errors.push(String(m)); };
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.eval(fs.readFileSync(PR + folder + '/page.js', 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  const d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const setVal = (el, v, ev) => { el.value = v; el.dispatchEvent(new w.Event(ev || 'input', { bubbles: true })); };
  return { w, d, $, $$, click, setVal, errors, html };
}

/* the same viva questions on the page and in the question-bank file */
function vivaMatch(P, name, id) {
  const md = fs.readFileSync(ROOT + 'question-banks/src/viva/dcn/' + id + '.md', 'utf8');
  ok(md.startsWith('# ' + id + ' · '), name + ': viva file heading');
  const qs = [...md.matchAll(/^\*\*Q(\d+)\.\*\* (.+)$/gm)].map(m => m[2]);
  const ans = (md.match(/^::: answer$/gm) || []).length;
  const page = P.$$('#s-viva .eq > p').map(p => p.textContent.trim());
  ok(qs.length === page.length && ans === qs.length, name + ': viva file has ' + qs.length + ' questions and ' + ans + ' answers; page has ' + page.length);
  const strip = s => s.replace(/[*`]/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  qs.forEach((q, i) => ok(page[i] && strip(q) === strip(page[i]), name + ': viva Q' + (i + 1) + ' matches the page: "' + strip(q) + '" vs "' + (page[i] || '') + '"'));
  ok(!/[–—]/.test(md), name + ': no long dashes in viva file');
}

/* checks every page needs */
function common(P, name) {
  const { d, $, $$, click, errors, html } = P;
  ok(errors.length === 0, name + ': script errors: ' + errors.join(' | ').slice(0, 800));
  ok($$('h1').length === 1, name + ': exactly one h1');
  ok($('.topbar') !== null, name + ': top bar built');
  // moved to the private teacher area (Dec 20, 2026): ok($('#flow-table table') !== null, name + ': teacher flow table built');
  const js = fs.readFileSync(PR + name + '/page.js', 'utf8');
  ok(!/gradient/i.test(html + js), name + ': no gradient');
  ok(!/[–—]/.test(html + js), name + ': no en or em dashes');
  ok(!/#[0-9a-fA-F]{3,8}\b(?![^<]*>)/.test(html.split('<style>')[1].split('</style>')[0]) , name + ': no hard-coded hex colours in page style');
  ok(!/#[0-9a-fA-F]{6}\b|rgb\(/.test(js), name + ': no hard-coded colours in JS');
  const parts = $$('section.part.tp');
  ok(parts.length >= 10, name + ': at least 10 stages (' + parts.length + ')');
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote') !== null, name + ': teacher note in ' + p.id));
  ['s-aim', 's-theory', 's-lab', 's-check', 's-viva', 's-record', 's-next'].forEach(id => ok($('#' + id), name + ': has stage ' + id));
  ok(/Safety|safety/.test($('main').textContent), name + ': has safety notes');
  ok(/Read more|References/.test($('#s-next').textContent), name + ': has references');
  ok($$('.wkey').length >= 1, name + ': has a colour key');
  ok($$('.kcard').length >= 4, name + ': key word cards');
  $$('.kcard').forEach(k => { click(k); ok(k.getAttribute('aria-pressed') === 'true', name + ': kcard flips'); });
  ok($$('.defn').length >= 3, name + ': at least 3 definition boxes (' + $$('.defn').length + ')');
  $$('.defn').forEach(df => ok(df.querySelectorAll('.check').length >= 2, name + ': 2+ checks in ' + df.id));
  const gs = $$('.guess');
  ok(gs.length >= 2, name + ': at least two guess cards');
  gs.forEach(g => { const r = g.querySelector('[data-right="1"]'); ok(!!r, name + ': guess has right answer ' + g.id); if (r) { click(r); ok(g.querySelector('.gfb').classList.contains('show') && /right/i.test(g.querySelector('.gfb').textContent), name + ': guess feedback ' + g.id); } });
  $$('.reveal').forEach(b => { click(b); });
  ok($$('.ans.show').length === $$('.reveal').length, name + ': every reveal opens its answer');
  const viva = $$('#s-viva .eq');
  ok(viva.length >= 8 && viva.length <= 12, name + ': 8 to 12 viva questions (' + viva.length + ')');
  $$('.ans-in').forEach(a => {
    const inp = a.querySelector('input'); inp.value = a.dataset.ans.split('|')[0]; click(a.querySelector('button.check'));
    ok(a.querySelector('.fb').classList.contains('ok'), name + ': answer box accepts its answer ' + a.dataset.ans);
    inp.value = 'zzz'; click(a.querySelector('button.check'));
    ok(a.querySelector('.fb').classList.contains('no'), name + ': answer box rejects a wrong answer');
  });
  $$('.wex[data-reveal]').forEach(wx => { const b = wx.querySelector('.btn'); const n = wx.querySelectorAll('li').length; for (let i = 1; i < n; i++) click(b); ok(wx.querySelectorAll('li.hidden').length === 0, name + ': watch-me example reveals all steps'); });
  $$('.linkbtn[data-hint]').forEach(b => { click(b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), name + ': hint opens'); });
  ok($('#rec-text') && $('#rec-text').textContent.length > 200, name + ': record template');
  /* lab checklist with progress bar */
  $$('ol.chk').forEach(ol => {
    const ticks = [...ol.querySelectorAll('input.tick')];
    ticks.forEach(t => { t.checked = true; t.dispatchEvent(new P.w.Event('change')); });
    const bar = $('.chkbar[data-for="' + ol.id + '"] .n');
    ok(bar && /procedure complete/.test(bar.textContent), name + ': checklist completes (' + (bar && bar.textContent) + ')');
    ok(ticks.every(t => t.closest('li').classList.contains('done')), name + ': ticked steps turn green');
  });
  /* copy buttons above command blocks */
  $$('.cmdbar .tbtn').forEach(b => { click(b); });
  /* Windows / Linux tabs */
  $$('.ostabs').forEach(t => { [...t.querySelectorAll('button')].forEach(b => { click(b); const on = $$('.osp.on[data-group="' + t.dataset.group + '"]'); ok(on.length === 1 && on[0].dataset.os === b.dataset.v, name + ': OS tab ' + b.dataset.v + ' shows its pane'); }); });
  /* tap-to-explain outputs */
  $$('.outx').forEach(o => { const l = o.querySelector('.ln'); if (l) { click(l); ok(l.classList.contains('on') && o.querySelector('.xbox').textContent.length > 10, name + ': output line explains itself'); } });
  /* practical map */
  const nodes = $$('.pmap .unode');
  ok(nodes.length === 13, name + ': unit 4 map has 13 stops');
  if (nodes.length) { click(nodes[nodes.length - 1]); ok(/4\.13/.test($('.pmap .ucard').textContent), name + ': map card updates'); }
  /* links inside the site */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.resolve(PR + name, h.split('#')[0]);
    const rel = path.relative(ROOT, target);
    ok(fs.existsSync(target) || PLANNED.has(rel), name + ': link target exists or is planned: ' + h);
  });
  nodes.forEach(n => { const rel = path.relative(ROOT, path.resolve(PR + name, n.dataset.href)); ok(PLANNED.has(rel), name + ': map link planned ' + n.dataset.href); });
  /* scroll scenes: every step redraws, both directions */
  $$('.scrolly').forEach(sc => {
    const steps = [...sc.querySelectorAll('.step')];
    ok(steps.length >= 6 && steps.length <= 12, name + ': scene ' + sc.id + ' has 6 to 12 steps (' + steps.length + ')');
    const seen = [];
    const norm = h => h.replace(/ class=""/g, '').replace(/ style=""/g, '');
    const snap = () => sc.querySelector('.count').innerHTML + '|' + norm(sc.querySelector('svg').innerHTML) + '|' + sc.querySelector('.wkey').innerHTML;
    steps.forEach((s, i) => { click(s.querySelector('.scard')); seen.push(snap()); ok(s.classList.contains('on'), name + ': step ' + i + ' active'); ok(sc.querySelector('.count').innerHTML.length > 0, name + ': step count text'); });
    for (let i = steps.length - 1; i >= 0; i--) { click(steps[i].querySelector('.scard')); ok(snap() === seen[i], name + ': ' + sc.id + ' step ' + i + ' redraws the same going back'); }
    ok(new Set(seen).size >= Math.min(steps.length - 1, 6), name + ': scene ' + sc.id + ' changes between steps (' + new Set(seen).size + ')');
    ok(seen.some(s => /<span><i/.test(s.split('|')[2])), name + ': scene ' + sc.id + ' has a colour key');
  });
}

const want = n => !ONLY || n.indexOf(ONLY) >= 0;

/* ---------- 4.1 components ---------- */
if (want('p01')) (function () {
  const name = 'p01-components';
  const P = load(name);
  common(P, name); vivaMatch(P, name, '4.1');
  const { $, $$, click, w } = P;
  const C = w.P41.C;
  ok(C.length === 13, '4.1: 13 components');
  ['RJ-45 plug', 'RJ-45 jack', 'BNC connector', 'I/O box', 'Coaxial cable', 'Twisted pair', 'UTP cable', 'STP cable', 'NIC', 'Hub', 'Switch'].forEach(n => ok(C.some(c => c.name === n), '4.1: syllabus part present: ' + n));
  const tiles = $$('#cgrid .comp');
  ok(tiles.length === 13, '4.1: 13 picture tiles');
  tiles.forEach(t => { click(t); });
  ok(/13 of 13/.test($('#seen-n').textContent), '4.1: all parts identified count ' + $('#seen-n').textContent);
  click(tiles[0]); ok(/RJ-45 plug/.test($('#cinfo').textContent) && $('#cinfo svg'), '4.1: info card shows name and picture');
  /* quiz */
  click($('#idmode [data-v="quiz"]'));
  ok(!$('#quiz-pane').hidden && $('#learn-pane').hidden, '4.1: quiz mode shows');
  let right = 0;
  for (let r = 0; r < 10; r++) {
    const id = $('#q-pic').dataset.id;
    const opts = $$('#q-opts button');
    ok(opts.length === 4 && opts.some(b => b.dataset.id === id), '4.1 quiz: 4 options with the right one, round ' + r);
    const pick = r === 3 ? opts.find(b => b.dataset.id !== id) : opts.find(b => b.dataset.id === id);
    click(pick);
    if (r === 3) ok($('#q-fb').classList.contains('bad') && pick.classList.contains('wrong'), '4.1 quiz: wrong answer goes red');
    else { right++; ok($('#q-fb').classList.contains('ok'), '4.1 quiz: right answer goes green'); }
    click($('#q-next'));
  }
  ok(/Final score: 9 out of 10/.test($('#q-fb').textContent), '4.1 quiz: final score ' + $('#q-fb').textContent);
  /* scene key mentions colours */
  const steps = $$('#path-scrolly .step');
  click(steps[4].querySelector('.scard'));
  ok(/Horizontal cable/.test($('#path-key').textContent) && /90 m/.test($('#path-count').textContent), '4.1 scene: horizontal cable step');
  click(steps[9].querySelector('.scard'));
  ok(/terminator|Coax/i.test($('#path-key').textContent + $('#path-count').textContent), '4.1 scene: coax bus step');
})();

/* ---------- 4.2 wiring diagram ---------- */
if (want('p02')) (function () {
  const name = 'p02-wiring-diagram';
  const P = load(name);
  common(P, name); vivaMatch(P, name, '4.2');
  const { $, $$, click, setVal, w } = P;
  const plan = w.P42.plan;
  const a = plan(10, 7, 10, 'corner', 10), b = plan(10, 7, 10, 'back', 10), c = plan(10, 7, 10, 'back', 0);
  ok(a.total === 178 && a.runs.map(r => r.len).join(',') === '4,7,10,13,16,19,22,25,28,31' && a.up === 3, '4.2: corner plan 178 m');
  ok(b.total === 118 && b.up === 18 && b.longest === 18, '4.2: back plan 118 m');
  ok(c.total === 110, '4.2: zero slack 110 m');
  ok(a.ports === 11 && a.size === 16 && a.plugs === 22 && a.boxes === 1, '4.2: ports, size, plugs, boxes');
  ok(plan(10, 7, 16, 'back', 10).size === 24, '4.2: 16 PCs need 24 ports');
  /* planner UI */
  click($('#pl-sw [data-v="corner"]'));
  ok(/178/.test($('#r-total').textContent) && /16/.test($('#r-size').textContent), '4.2 planner: corner total ' + $('#r-total').textContent);
  click($('#pl-sw [data-v="back"]'));
  ok(/118/.test($('#r-total').textContent), '4.2 planner: back total ' + $('#r-total').textContent);
  setVal($('#pl-s'), '0'); ok(/110/.test($('#r-total').textContent), '4.2 planner: zero slack');
  setVal($('#pl-L'), '40'); setVal($('#pl-W'), '20'); setVal($('#pl-n'), '40'); click($('#pl-sw [data-v="corner"]')); setVal($('#pl-s'), '30');
  ok($$('#pl-tab td.bad').length > 0 || $$('#plsv .run.too').length > 0, '4.2 planner: long runs flagged red');
  ok($$('#pl-tab tr').length === 41, '4.2 planner: table has a row per run');
  /* drawing exercise */
  const pcs = $$('#drsv .dpc'), ports = $$('#drsv .dport');
  ok(pcs.length === 10 && ports.length >= 16, '4.2 draw: 10 PCs and 16 ports');
  click(pcs[0]); click(ports[0]);
  ok(pcs[0].classList.contains('done') && $$('#dr-tab tr').length >= 1, '4.2 draw: first cable drawn');
  click(pcs[1]); click(ports[0]);
  ok($('#dr-msg').classList.contains('bad'), '4.2 draw: used port gives red message');
  click($('#dr-auto'));
  ok($$('#drsv .dpc.done').length === 10, '4.2 draw: fill in connects all');
  click($('#dr-reset'));
  ok($$('#drsv .dpc.done').length === 0, '4.2 draw: reset');
})();

/* ---------- 4.3 NIC ---------- */
if (want('p03')) (function () {
  const name = 'p03-nic';
  const P = load(name);
  common(P, name); vivaMatch(P, name, '4.3');
  const { $, $$, click, setVal } = P;
  const out = () => $('#mac-out').textContent;
  setVal($('#mac-in'), '00-00-5E-00-53-1A');
  ok(/unicast/i.test(out()) && /universal/i.test(out()), '4.3 MAC reader: lab PC unicast universal: ' + out().slice(0, 200));
  setVal($('#mac-in'), '0a:00:5e:00:53:1a');
  ok(/local/i.test(out()), '4.3 MAC reader: local bit');
  setVal($('#mac-in'), 'ffff.ffff.ffff');
  ok(/broadcast/i.test(out()), '4.3 MAC reader: broadcast');
  setVal($('#mac-in'), '01005e901001');
  ok(/multicast/i.test(out()), '4.3 MAC reader: multicast');
  setVal($('#mac-in'), '00-00-5E-00-53');
  ok($('#mac-out .msg.bad') || /12 hex/i.test(out()), '4.3 MAC reader: too short is red');
  $$('#lab-mac .presets .tbtn').forEach(b => click(b));
  const lines = $$('.outx .ln');
  ok(lines.length > 30, '4.3: many explained output lines');
})();

/* ---------- 4.4 cables ---------- */
if (want('p04')) (function () {
  const name = 'p04-cables';
  const P = load(name);
  common(P, name); vivaMatch(P, name, '4.4');
  const { $, $$, click, w } = P;
  ok($$('#ctab-b tr').length === 8, '4.4: colour table has 8 rows');
  ok(/white-orange/.test($$('#ctab-b tr')[0].children[2].textContent) && /white-green/.test($$('#ctab-b tr')[0].children[1].textContent), '4.4: pin 1 is wO in B, wG in A');
  ok(/green/.test($$('#ctab-b tr')[5].children[2].textContent) && /orange/.test($$('#ctab-b tr')[5].children[1].textContent), '4.4: pin 6 is G in B, O in A');
  click($('#pm-seg [data-v="cross"]')); ok(/Orange pair/.test($('#pm-key').textContent), '4.4: crossover key');
  click($('#pm-seg [data-v="straight"]')); ok(/same pin/.test($('#pm-key').textContent), '4.4: straight key');
  /* game */
  const B = ['wo', 'o', 'wg', 'b', 'wb', 'g', 'wn', 'n'], A = ['wg', 'g', 'wo', 'b', 'wb', 'o', 'wn', 'n'];
  const play = (order) => {
    click($('#g-clear'));
    order.forEach((id, i) => { const wbtn = $('#g-pal [data-w="' + id + '"]'); click(wbtn); click($$('#g-slots .slot')[i]); });
    click($('#g-check'));
  };
  click($('#g-mode [data-v="B"]')); play(B);
  ok($('#g-msg').classList.contains('ok') && $$('#g-slots .right').length === 8, '4.4 game: T568B 8 of 8 green: ' + $('#g-msg').textContent);
  click($('#g-mode [data-v="A"]')); play(B);
  ok($('#g-msg').classList.contains('bad') && $$('#g-slots .wrong').length === 4, '4.4 game: B order fails A with 4 red: ' + $('#g-msg').textContent);
  play(A); ok($('#g-msg').classList.contains('ok'), '4.4 game: T568A right');
  click($('#g-mode [data-v="X"]')); play(A); ok($('#g-msg').classList.contains('ok'), '4.4 game: crossover far end is A');
  click($('#g-show')); ok($$('#g-slots .slot').every(s => !/empty/.test(s.textContent)), '4.4 game: show answer fills pins');
  /* tester */
  const run = v => { $('#t-cable').value = v; $('#t-cable').dispatchEvent(new w.Event('change', { bubbles: true })); for (let k = 0; k < 8; k++) click($('#t-step')); };
  run('straight'); ok($('#t-msg').classList.contains('ok') && /1→1, 2→2, 3→3, 4→4, 5→5, 6→6, 7→7, 8→8/.test($('#t-log').textContent), '4.4 tester: straight passes');
  run('cross'); ok($('#t-msg').classList.contains('ok') && /1→3, 2→6, 3→1, 4→4, 5→5, 6→2, 7→7, 8→8/.test($('#t-log').textContent), '4.4 tester: crossover passes');
  run('open'); ok($('#t-msg').classList.contains('bad') && /7→none/.test($('#t-log').textContent), '4.4 tester: open wire fails');
  $('#t-cable').dispatchEvent(new w.Event('change', { bubbles: true })); for (let k = 0; k < 7; k++) click($('#t-step'));
  ok($$('#t-rem .led.miss').length === 1, '4.4 tester: missing pin 7 shows red on the remote');
  run('swap'); ok($('#t-msg').classList.contains('bad'), '4.4 tester: swap fails');
  run('short'); ok($('#t-msg').classList.contains('bad'), '4.4 tester: short fails');
  /* crimp scene: wire colours keyed */
  const steps = $$('#crimp-scrolly .step');
  click(steps[3].querySelector('.scard'));
  ok(/orange/i.test($('#cr-key').textContent) && /green/i.test($('#cr-key').textContent), '4.4 scene: wire key names colours');
})();

if (want('p05')) (function () {
  const name = 'p05-lan';
  const P = load(name);
  common(P, name); vivaMatch(P, name, '4.5');
  const { $, $$, click, setVal, w } = P;
  const C = require(PR + name + '/page.js');
  ok(C.hostsOf(24) === 254 && C.hostsOf(26) === 62 && C.hostsOf(25) === 126, '4.5 core: host counts');
  ok(C.netOf('192.168.10.70', 26) === '192.168.10.64' && C.bcastOf('192.168.10.70', 26) === '192.168.10.127', '4.5 core: /26 block');
  ok(!C.sameNet('192.168.10.70', '192.168.10.60', 26) && !C.sameNet('192.168.10.11', '192.168.10.130', 25) && C.sameNet('192.168.10.11', '192.168.10.200', 24), '4.5 core: same-network test');
  ok(!C.checkHost('192.168.10.255', 24).ok && !C.checkHost('192.168.10.0', 24).ok && C.checkHost('192.168.10.11', 24).ok && !C.checkHost('192.168.10.256', 24).ok, '4.5 core: host address check');
  /* builder */
  const pingIt = (s, d) => { $('#b-src').value = String(s); $('#b-dst').value = String(d); click($('#b-ping')); return $('#b-out').textContent; };
  const pc = i => click($('#b-pc [data-v="' + i + '"]'));
  let o = pingIt(0, 2);
  ok(/Reply from 192\.168\.10\.13: bytes=32 time<1ms TTL=128/.test(o) && /Received = 4, Lost = 0/.test(o) && $('#b-msg').classList.contains('ok'), '4.5 builder: default LAN replies');
  ok($$('#buildsv .link.good').length === 2, '4.5 builder: green path PC1 to PC3');
  o = pingIt(0, 'x');
  ok(/Reply from 192\.168\.10\.11: Destination host unreachable\./.test(o) && /Received = 4/.test(o) && $('#b-msg').classList.contains('bad'), '4.5 builder: no PC gives host unreachable');
  pc(2); click($('#b-cab [data-v="out"]'));
  ok($$('#buildsv .link.dead').length === 1 && $$('#buildsv .led-off').length === 1, '4.5 builder: unplugged cable shown red');
  o = pingIt(0, 2); ok(/Destination host unreachable/.test(o), '4.5 builder: unplugged target gives host unreachable');
  o = pingIt(2, 0); ok(/General failure/.test(o), '4.5 builder: own cable out gives general failure');
  click($('#b-cab [data-v="in"]')); click($('#b-fw [data-v="block"]'));
  o = pingIt(0, 2); ok(/Request timed out\./.test(o) && /Received = 0, Lost = 4 \(100% loss\)/.test(o) && /firewall/.test($('#b-msg').textContent), '4.5 builder: firewall gives timed out');
  click($('#b-fw [data-v="allow"]'));
  $('#b-mask').value = '25'; $('#b-mask').dispatchEvent(new w.Event('change', { bubbles: true })); setVal($('#b-ip'), '192.168.10.200');
  o = pingIt(0, 2); ok(/Request timed out/.test(o) && /mask \/25/.test($('#b-msg').textContent), '4.5 builder: lopsided mask times out');
  o = pingIt(2, 0); ok(/General failure/.test(o), '4.5 builder: and the other way is general failure');
  click($('#b-reset')); pc(1); setVal($('#b-ip'), '192.168.11.12');
  o = pingIt(0, 1); ok(/General failure/.test(o) && /192\.168\.11\.0/.test($('#b-msg').textContent), '4.5 builder: different network');
  setVal($('#b-ip'), '192.168.10.11'); o = pingIt(0, 2); ok(/conflict/.test($('#b-msg').textContent), '4.5 builder: duplicate address');
  setVal($('#b-ip'), '192.168.10.255'); ok(/broadcast address/.test($('#b-msg').textContent) && $$('#buildsv .badip').length === 1, '4.5 builder: broadcast address refused and shown red');
  click($('#b-reset')); o = pingIt(1, 1); ok(/Reply from 192\.168\.10\.12/.test(o), '4.5 builder: ping own address');
  ok(/192\.168\.10\.12\/24/.test($('#buildsv').textContent), '4.5 builder: reset restores addresses');
  /* scene */
  const st = $$('#lan-scrolly .step');
  click(st[4].querySelector('.scard')); ok($$('#lansv .ml1').length === 4 && /broadcast/.test($('#lan-key').textContent), '4.5 scene: ARP request on all four links');
  click(st[5].querySelector('.scard')); ok($$('#lansv .ml2').length === 2, '4.5 scene: ARP reply on two links');
  click(st[8].querySelector('.scard')); ok($$('#lansv .badip').length === 1, '4.5 scene: wrong address red');
})();

if (want('p06')) (function () {
  const name = 'p06-lan-protocols';
  const P = load(name);
  common(P, name); vivaMatch(P, name, '4.6');
  const { $, $$, click, setVal } = P;
  const C = require(PR + name + '/page.js');
  let r = C.pool({ start: 110, end: 129, n: 24, lease: 24, srv: 'on', ex: 'ex' });
  ok(r.size === 20 && r.leased === 20 && r.noLease === 4 && r.leases[23].apipa && /^169\.254\./.test(r.leases[23].ip), '4.6 core: pool .110 to .129 with 24 PCs leaves 4 without a lease');
  r = C.pool({ start: 100, end: 199, n: 10, lease: 24, srv: 'on', ex: 'ex' });
  ok(r.size === 100 && r.usable === 99 && r.leases[5].ip === '192.168.10.106' && !r.leases.some(l => l.declined), '4.6 core: printer excluded, PC 6 gets .106');
  r = C.pool({ start: 100, end: 199, n: 10, lease: 24, srv: 'on', ex: 'in' });
  ok(r.leases[5].declined === '192.168.10.105' && r.leases[5].ip === '192.168.10.106' && r.leases.filter(l => l.declined).length === 1, '4.6 core: printer left in pool, PC 6 declines .105');
  r = C.pool({ start: 100, end: 105, n: 6, lease: 8, srv: 'on', ex: 'in' });
  ok(r.leased === 5 && r.noLease === 1 && r.t1 === 4 && r.t2 === 7, '4.6 core: small pool with the printer inside, T1 4 h, T2 7 h');
  r = C.pool({ start: 100, end: 199, n: 5, lease: 24, srv: 'off', ex: 'ex' });
  ok(r.leased === 0 && r.leases.every(l => l.apipa), '4.6 core: server off gives only 169.254');
  ok(C.pool({ start: 150, end: 120, n: 3, lease: 24, srv: 'on', ex: 'ex' }).err.length > 0 && C.pool({ start: 1, end: 120, n: 3, lease: 24, srv: 'on', ex: 'ex' }).err.length > 0, '4.6 core: bad pools refused');
  const ap = new Set();
  for (let i = 1; i <= 40; i++) {
    const a = C.apipaOf(i).split('.').map(Number);
    ok(a[0] === 169 && a[1] === 254 && a[2] >= 1 && a[2] <= 254 && a[3] >= 1 && a[3] <= 254, '4.6 core: link-local address in range ' + C.apipaOf(i));
    ap.add(C.apipaOf(i));
  }
  ok(ap.size === 40, '4.6 core: link-local addresses differ');
  /* pool lab */
  const dd = () => $$('#d-out dd').map(x => x.textContent);
  ok(dd().join(',') === '100,99,10,0,12 h,21 h' && $('#d-msg').classList.contains('ok') && /skipped/.test($('#d-msg').textContent), '4.6 lab: default readouts ' + dd().join(','));
  ok($$('#d-list li').length === 10 && $$('#d-list li.apipa').length === 0, '4.6 lab: ten green tiles');
  setVal($('#d-start'), '110'); setVal($('#d-end'), '129'); setVal($('#d-n'), '24');
  ok(dd()[0] === '20' && dd()[3] === '4' && $$('#d-list li.apipa').length === 4 && $('#d-msg').classList.contains('bad') && /Red tile/.test($('#d-key').textContent), '4.6 lab: guess case, 4 red tiles');
  setVal($('#d-start'), '100'); setVal($('#d-end'), '199'); setVal($('#d-n'), '10');
  click($('#d-ex [data-v="in"]'));
  ok($$('#d-list li.decl').length === 1 && /Decline/.test($('#d-msg').textContent) && /PC 6/.test($('#d-msg').textContent), '4.6 lab: printer in pool gives a Decline');
  click($('#d-ex [data-v="ex"]'));
  click($('#d-srv [data-v="off"]'));
  ok($$('#d-list li.apipa').length === 10 && /No DHCP server/.test($('#d-msg').textContent), '4.6 lab: server off');
  click($('#d-srv [data-v="on"]'));
  setVal($('#d-lease'), '8'); ok(dd()[4] === '4 h' && dd()[5] === '7 h', '4.6 lab: 8 h lease gives T1 4 h and T2 7 h');
  setVal($('#d-start'), '150'); setVal($('#d-end'), '120'); ok($('#d-msg').classList.contains('bad') && /starts after/.test($('#d-msg').textContent), '4.6 lab: reversed pool refused');
  setVal($('#d-start'), '100'); setVal($('#d-end'), '199');
  /* protocol explorer */
  [['boot', 3, /DHCP/], ['ping', 3, /ICMP echo/], ['share', 4, /445/], ['name', 3, /DNS query/]].forEach(([v, n, re]) => {
    click($('#p-act [data-v="' + v + '"]'));
    ok($$('#p-rows tr').length === n && re.test($('#p-rows').textContent) && $$('#p-key span').length >= 2, '4.6 explorer: ' + v);
  });
  /* scene */
  const st = $$('#dhcp-scrolly .step');
  click(st[2].querySelector('.scard')); ok($$('#dhsv .ml1').length === 3 && /broadcast/.test($('#dh-key').textContent), '4.6 scene: Discover on all three links');
  click(st[3].querySelector('.scard')); ok($$('#dhsv .ml2').length === 2 && !$$('#dhsv .ml1').length, '4.6 scene: Offer on two links');
  click(st[5].querySelector('.scard')); ok($$('#dhsv .goodip').length === 1 && /192\.168\.10\.101/.test($('#dhsv').textContent), '4.6 scene: Ack gives the green address');
  click(st[7].querySelector('.scard')); ok($$('#dhsv .ml3').length === 2 && $$('#dhsv .ml4').length === 2, '4.6 scene: renewal is unicast');
  click(st[9].querySelector('.scard')); ok($$('#dhsv .badip').length === 1 && $$('#dhsv .n-bad').length === 1 && /169\.254/.test($('#dh-count').textContent), '4.6 scene: APIPA in red');
})();
if (want('p07')) (function () {
  const name = 'p07-troubleshooting';
  const P = load(name);
  common(P, name); vivaMatch(P, name, '4.7');
  const { $, $$, click, setVal } = P;
  const C = require(PR + name + '/page.js');
  /* core: every ticket's tests behave as the checklist says */
  const res = (id, t) => C.run(id, t).res;
  ok(C.TESTS.every(t => C.run('ok', t[0]).ok), '4.7 core: on the healthy network every test passes');
  ok(res('cable', 'link') === 'off' && res('cable', 'ipconfig') === 'media' && res('cable', 'lo') === 'reply' && res('cable', 'peer') === 'fail', '4.7 core: cable fault: light off, Media disconnected, loopback still works');
  ok(res('nic', 'link') === 'off' && res('nic', 'ipconfig') === 'noadapter', '4.7 core: disabled NIC: no adapter listed');
  ok(res('dhcp', 'ipconfig') === 'apipa' && /169\.254\.37\.8/.test(C.run('dhcp', 'ipconfig').out) && res('dhcp', 'peer') === 'fail' && res('dhcp', 'gw') === 'nogw', '4.7 core: no DHCP gives 169.254 and no gateway');
  ok(res('gw', 'peer') === 'reply' && res('gw', 'gw') === 'unreach' && res('gw', 'out') === 'unreach' && res('gw', 'ns') === 'ok' && /DHCP Enabled[ .]*: No/.test(C.run('gw', 'ipconfig').out), '4.7 core: wrong gateway: LAN works, gateway unreachable, static settings');
  ok(/Received = 4, Lost = 0 \(0% loss\)/.test(C.run('gw', 'gw').out) && /Reply from 192\.168\.10\.11: Destination host unreachable/.test(C.run('gw', 'gw').out), '4.7 core: Windows counts host unreachable as received');
  ok(res('dns', 'out') === 'reply' && res('dns', 'ns') === 'timeout' && res('dns', 'name') === 'noname', '4.7 core: wrong DNS: outside IP works, names fail');
  ok(res('fw', 'peer') === 'timeout' && res('fw', 'arp') === 'entries' && res('fw', 'out') === 'reply', '4.7 core: firewall: ping times out but ARP has the MAC');
  ok(res('router', 'peer') === 'reply' && res('router', 'gw') === 'unreach' && res('router', 'ns') === 'timeout', '4.7 core: router off: LAN works, gateway unreachable');
  ok(res('wan', 'gw') === 'reply' && res('wan', 'out') === 'timeout' && res('wan', 'ns') === 'servfail', '4.7 core: internet line down: gateway answers, outside times out');
  /* each scenario has a different set of results, so the tests can tell every fault apart */
  const sig = C.SCN.map(s => C.TESTS.map(t => C.run(s.id, t[0]).res).join(','));
  ok(new Set(sig).size === C.SCN.length, '4.7 core: every ticket gives a different set of test results');
  ok(C.SCN.every(s => C.DIAG.some(d => d[0] === s.fault)), '4.7 core: every fault can be named');
  /* lab */
  const L = P.w.P47.lab;
  ok($('#fx-scn').options.length === C.SCN.length && $$('#fx-tests button').length === 10 && $$('#fx-diag button').length === 9, '4.7 lab: tickets, ten tests and nine diagnoses');
  ok(/cleaner/.test($('#fx-say').textContent) && /grey/i.test($('#fx-key').textContent), '4.7 lab: opens on Ticket 1 with a grey key');
  click($('#fx-tests [data-t="link"]'));
  ok(/OFF/.test($('#fx-out').textContent) && $('#fxsv line.dead') !== null && $('#fx-tests [data-t="link"]').classList.contains('done-bad'), '4.7 lab: link test on Ticket 1 shows the light off, a red link, a red button');
  ok(/Red dashes/.test($('#fx-key').textContent), '4.7 lab: key names the red dashes');
  click($('#fx-tests [data-t="lo"]'));
  ok($('#fx-tests [data-t="lo"]').classList.contains('done-ok') && /Reply from 127\.0\.0\.1/.test($('#fx-out').textContent), '4.7 lab: loopback still replies');
  click($('#fx-diag [data-d="dns"]'));
  ok($('#fx-msg').classList.contains('bad') && $('#fx-diag [data-d="dns"]').classList.contains('wrong'), '4.7 lab: a wrong diagnosis is red');
  click($('#fx-diag [data-d="phys"]'));
  ok($('#fx-msg').classList.contains('ok') && /after 2 tests/.test($('#fx-msg').textContent) && $('#fx-diag [data-d="phys"]').classList.contains('right'), '4.7 lab: the right diagnosis is green and counts the tests');
  setVal($('#fx-scn'), 'gw', 'change');
  ok(/websites|website/.test($('#fx-say').textContent) && $$('#fx-tests .done-ok, #fx-tests .done-bad').length === 0 && $('#fx-msg').textContent === '', '4.7 lab: changing ticket resets');
  ['link', 'ipconfig', 'peer', 'gw'].forEach(t => click($('#fx-tests [data-t="' + t + '"]')));
  const cls = k => $$('#fxsv line')[k].getAttribute('class');
  ok(cls(0) === 'link good' && cls(1) === 'link good' && cls(2) === 'link dead' && cls(3) === 'link wb', '4.7 lab: wrong gateway: LAN links green, router link red, internet grey');
  ok(/Destination host unreachable/.test($('#fx-out').textContent) && $('#fx-n').textContent === '4 tests run', '4.7 lab: output and counter');
  click($('#fx-tests [data-t="out"]')); click($('#fx-tests [data-t="ns"]'));
  ok(cls(2) === 'link good' && cls(3) === 'link good', '4.7 lab: a working DNS lookup through the router proves the router links');
  click($('#fx-diag [data-d="gw"]'));
  ok($('#fx-msg').classList.contains('ok') && /192\.168\.10\.1/.test($('#fx-msg').textContent), '4.7 lab: gateway fault named, fix given');
  L.reset('fw'); L.run('peer');
  ok($$('#fxsv line')[1].getAttribute('class') === 'link dead' && $$('#fxsv line')[0].getAttribute('class') === 'link wb', '4.7 lab: timeout to the neighbour suspects only its own link');
  L.run('arp'); ok(/192\.168\.10\.12/.test($('#fx-out').textContent), '4.7 lab: arp -a lists the neighbour');
  L.reset('dhcp'); L.run('ipconfig');
  ok(/169\.254\.37\.8/.test($('#fx-out').textContent) && $('#fxsv text.badip') !== null, '4.7 lab: APIPA address shown in red on the drawing');
  L.run('peer');
  ok($$('#fxsv line.dead').length === 0, '4.7 lab: a send that cannot even start blames no link');
  /* scene */
  const sc = $('#ts-scrolly'), steps = $$('#ts-scrolly .step');
  ok(steps.length === P.w.P47.steps, '4.7 scene: one card per drawn step');
  click(steps[6].querySelector('.scard'));
  ok(/unreachable/.test($('#ts-count').textContent) && $$('#tssv line')[2].getAttribute('class') === 'link dead', '4.7 scene: step 7 shows the router link red');
  click(steps[7].querySelector('.scard'));
  ok($('#tssv text.badip') && /wrong/.test($('#tssv text.badip').textContent), '4.7 scene: step 8 marks the wrong setting in red');
  click(steps[8].querySelector('.scard'));
  ok($$('#tssv line.good').length === 4 && $('#tssv text.goodip') !== null, '4.7 scene: last step all green');
})();
console.log((fails ? 'FAILED ' : 'OK ') + passes + ' checks passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
