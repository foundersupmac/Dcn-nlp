/* Tests for practical 3.17 Packet Tracer (scope p317).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/p317.test.js
   Loads the page in jsdom with core.js, path.js, steps.js and page.js, then checks the step guides,
   every picture, every interactive part and the Spanning Tree explorer. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
const DIR = ROOT + 'dcn/practicals/unit-3/p17-packet-tracer/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

const html = fs.readFileSync(DIR + 'index.html', 'utf8');
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e)));
vc.on('error', e => errors.push(String(e)));
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/dcn/practicals/unit-3/p17-packet-tracer/index.html', virtualConsole: vc });
const w = dom.window;
w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
w.scrollTo = () => {};
w.matchMedia = () => ({ matches: false, addEventListener() {} });
w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
w.onerror = m => { errors.push(String(m)); };
try {
  for (const f of ['assets/js/core.js', 'assets/js/path.js', 'assets/js/steps.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
  w.eval(fs.readFileSync(DIR + 'page.js', 'utf8'));
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
} catch (e) { errors.push(String(e.stack || e)); }
const d = w.document;
const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const key = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
const setVal = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };

/* ---------- page basics ---------- */
ok(errors.length === 0, 'script errors: ' + errors.join(' | '));
ok($$('h1').length === 1, 'exactly one h1');
ok($('.topbar') !== null, 'top bar built');
// moved to the private teacher area (Dec 20, 2026): ok($('#flow-table table') !== null, 'teacher flow table built');
const parts = $$('section.part.tp');
ok(parts.length === 12, '12 stages (' + parts.length + ')');
// moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote') !== null, 'teacher note in ' + p.id));
const nums = parts.map(p => +(/Stage (\d+)/.exec(p.querySelector('.part-num').textContent) || [0, 0])[1]);
ok(nums.every((n, i) => n === i + 1), 'stage numbers in order: ' + nums.join(','));
['s-aim', 's-words', 's-theory', 's-install', 's-get', 's-tour', 's-cable', 's-scene', 's-build', 's-topo', 's-viva', 's-record', 's-next'].forEach(id => ok(d.getElementById(id), 'id kept or added: ' + id));
ok($('#s-get').closest('#s-install') !== null, 'old #s-get anchor sits inside the install stage');
const ids = $$('[id]').map(e => e.id);
ok(new Set(ids).size === ids.length, 'every id unique on the page');
/* lpath links point to real stages */
$$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), 'lpath target exists: ' + a.getAttribute('href')));

/* key words, definitions, guesses, reveals */
ok($$('.kcard').length === 10, 'ten key word cards');
$$('.kcard').forEach(k => { click(k); ok(k.getAttribute('aria-pressed') === 'true', 'kcard flips'); });
ok($$('.defn').length >= 7, 'definition boxes (' + $$('.defn').length + ')');
$$('.defn').forEach(df => ok(df.querySelectorAll('.check').length >= 2, '2+ checks in ' + df.id));
['d-netacad', 'd-topo', 'd-stp'].forEach(id => ok(d.getElementById(id), 'new definition ' + id));
const gs = $$('.guess');
ok(gs.length >= 4, 'guess cards (' + gs.length + ')');
gs.forEach(g => { const r = g.querySelector('[data-right="1"]'); ok(!!r, 'guess has right answer ' + g.id); if (r) { click(r); ok(g.querySelector('.gfb').classList.contains('show'), 'guess feedback ' + g.id); } });
$$('.reveal').forEach(b => click(b));
ok($$('.ans.show').length === $$('.reveal').length, 'every reveal opens its answer');

/* ---------- step guides (BUILD-GUIDE 13) ---------- */
const lists = $$('ol.howto');
ok(lists.length >= 13, 'step lists (' + lists.length + ')');
const keys = lists.map(o => o.dataset.key);
ok(keys.every(Boolean) && new Set(keys).size === keys.length, 'every data-key present and unique');
let nSteps = 0, nPics = 0;
lists.forEach(ol => {
  const lis = [...ol.children].filter(li => li.tagName === 'LI');
  ok(lis.length >= 5 && lis.length <= 20, ol.dataset.key + ': 5 to 20 steps (' + lis.length + ')');
  lis.forEach((li, i) => {
    nSteps++;
    const tag = ol.dataset.key + ' step ' + (i + 1);
    ok(li.querySelectorAll(':scope > .do').length === 1, tag + ': one .do');
    ok(li.querySelector(':scope > .see'), tag + ': has .see');
    ok(li.querySelector(':scope > .why'), tag + ': has .why');
    ok(li.querySelector('.st-done input'), tag + ': has a done tick');
    if (li.querySelector('figure.shot')) nPics++;
    const doTxt = li.querySelector('.do').textContent;
    ok(!/Automatic/.test(doTxt) || /not|never|Never/.test(doTxt), tag + ': never tells students to use the Automatic cable');
  });
  const head = ol.previousElementSibling;
  ok(head && head.classList.contains('howto-head'), ol.dataset.key + ': progress bar added');
});
ok(nPics / nSteps >= 0.45, 'pictures on many steps: ' + nPics + ' of ' + nSteps);
/* ticking a step updates the count */
{
  const ol = $('ol.howto[data-key="pt-first-a"]');
  const cb = ol.querySelector('li .st-done input');
  cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(/^1 of \d+ steps done$/.test(ol.previousElementSibling.querySelector('.howto-count').textContent), 'ticking a step counts it');
}
/* every picture parses and draws */
const shots = $$('figure.shot');
shots.forEach((f, i) => {
  const src = f.querySelector('script[type="application/json"]').textContent;
  let j = null; try { j = JSON.parse(src); } catch (e) { j = null; }
  ok(j !== null, 'picture ' + i + ' JSON parses');
  ok(f.querySelector('figcaption') && f.querySelector('figcaption').textContent.length > 5, 'picture ' + i + ' has a caption');
  if (j && j.models) ok(j.models.indexOf('Automatic') < 0, 'picture ' + i + ' does not show the Automatic cable');
});
ok($$('.shot-in').length === shots.length, 'every picture drawn: ' + $$('.shot-in').length + ' of ' + shots.length);
ok(!/could not be drawn/.test(d.body.textContent), 'no picture failed to draw');
ok($$('pre.type .cpy').length === $$('pre.type').length && $$('pre.type').length >= 10, 'copy button on every Type this block (' + $$('pre.type').length + ')');
/* pictures: device nodes keep 25 from the edges */
shots.forEach((f, i) => {
  const j = JSON.parse(f.querySelector('script').textContent);
  const t = j.kind === 'topo' ? j : j.topo;
  if (!t || !t.nodes) return;
  t.nodes.forEach(n => ok(n.x >= 25 && n.x <= (t.w || 360) - 25 && n.y >= 25 && n.y <= (t.h || 200) - 25, 'picture ' + i + ': ' + n.id + ' inside the frame'));
  const ns = t.nodes;
  for (let a = 0; a < ns.length; a++) for (let b = a + 1; b < ns.length; b++) ok(Math.hypot(ns[a].x - ns[b].x, ns[a].y - ns[b].y) >= 70, 'picture ' + i + ': ' + ns[a].id + ' and ' + ns[b].id + ' at least 70 apart');
});

/* ---------- install stage ---------- */
const inst = $('#s-install');
const it = inst.textContent;
['netacad.com', 'Sign Up', 'Resources', 'Download Packet Tracer', '64 bit', 'sudo apt install ./CiscoPacketTracer', 'I accept the agreement', 'Keep me logged in', 'Networking Academy', 'Help', 'About'].forEach(t => ok(it.includes(t), 'install stage mentions ' + t));
['pt-acct', 'pt-dl', 'pt-win', 'pt-ubu', 'pt-first'].forEach(k => ok(inst.querySelector('ol.howto[data-key="' + k + '"]'), 'install part ' + k));
const fixes = [...inst.querySelectorAll('.fix')].map(f => f.textContent);
[/Windows protected your PC/, /can't run on your PC|32-bit/, /loop/, /Windows Security Alert|firewall/i, /Spam/, /libgl1-mesa-glx/].forEach(re => ok(fixes.some(f => re.test(f)) || re.test(it), 'install fix covers ' + re));
ok(inst.querySelector('.plain .who') && /Before you start/.test(inst.querySelector('.plain .who').textContent), 'install has a Before you start box');
ok(/licence/.test(it) && /your own (decision|choice)/.test(it), 'student accepts the licence and terms themselves');

/* ---------- first network ---------- */
const bt = $('#s-build').textContent;
['FastEthernet0/1', 'FastEthernet0/2', 'Copper Straight-Through', '192.168.1.1', '192.168.1.2', '255.255.255.0', 'ping 192.168.1.2', 'Edit Filters', 'ARP', 'ICMP', 'Capture / Forward', 'Inbound PDU Details', 'Save As', '.pkt'].forEach(t => ok(bt.includes(t), 'first network mentions ' + t));
ok(!$('.cklist'), 'old checklist replaced by the step lists');

/* ---------- interface tour ---------- */
const core = w.P317;
core.CASES.forEach(c => ok(core.cableFor(c.a, c.b, c.port) === c.want, 'cable rule ' + c.a + '-' + c.b + ' ' + c.port));
const areas = $$('#pt-ui g.tap');
ok(areas.length === 7, 'tour: seven areas');
areas.forEach(g => { click(g); ok(g.classList.contains('n-on') && $('#pt-ui-out').textContent.length > 60, 'tour: ' + g.dataset.k + ' explained'); });
ok($('#pt-ui-count').textContent === 'Seen 7 of 7 areas', 'tour: counts areas');

/* ---------- cable game ---------- */
ok($('#cg-next').disabled, 'game: next disabled before an answer');
core.CASES.forEach((c, i) => {
  const wrong = i % 2 === 1;
  click($('#cg-opts [data-v="' + (wrong ? (c.want === 'cross' ? 'straight' : 'cross') : c.want) + '"]'));
  ok($('#cg-msg').classList.contains(wrong ? 'bad' : 'ok'), 'game: case ' + (i + 1) + (wrong ? ' wrong is red' : ' right is green'));
  if (i === core.CASES.length - 1) ok($('#cg-score').textContent === 'Score: 4 / 8', 'game: score 4 of 8');
  click($('#cg-next'));
});
click($('#cg-opts [data-v="auto"]'));
ok(/Automatic would work/.test($('#cg-msg').textContent), 'game: Automatic explained, not accepted');

/* ---------- set-up checker ---------- */
ok($('#cfg-msg').classList.contains('ok') && /Reply from 192\.168\.1\.2/.test($('#cfg-out').textContent), 'cfg: default replies');
setVal($('#cfg-ip'), '192.168.2.2');
ok(/Request timed out/.test($('#cfg-out').textContent) && $('#cfg-msg').classList.contains('bad'), 'cfg: other network times out');
setVal($('#cfg-ip'), '192.168.1.1');
ok(/same address/.test($('#cfg-msg').textContent), 'cfg: duplicate address');
setVal($('#cfg-ip'), '192.168.1.255');
ok(/broadcast/.test($('#cfg-msg').textContent), 'cfg: broadcast address refused');
setVal($('#cfg-ip'), '192.168.1.2'); setVal($('#cfg-mask'), '255.0.255.0');
ok(/mask is not valid/.test($('#cfg-msg').textContent), 'cfg: bad mask');
setVal($('#cfg-mask'), '255.255.255.0');
click($('#cfg-cable [data-v="cross"]'));
ok(/cross-over/.test($('#cfg-msg').textContent) && $$('#cfg-svg line.dead').length === 1, 'cfg: cross-over fails, link red');
click($('#cfg-cable [data-v="straight"]'));
ok($('#cfg-msg').classList.contains('ok'), 'cfg: back to working');

/* ---------- simulation scene ---------- */
const steps = $$('#sim-scrolly .step');
click(steps[7].querySelector('.scard'));
ok(/ICMP/.test($('#sim').textContent) && /Fa0\/2: PC1/.test($('#sim').textContent), 'scene: echo reply step');
click(steps[2].querySelector('.scard'));
ok(/ARP/.test($('#sim').textContent) && !/Fa0\/2: PC1/.test($('#sim').textContent), 'scene: back to ARP step redraws');

/* ---------- Spanning Tree core ---------- */
const R = core.stp(4, core.RING);
ok(R.roots.join() === '0' && R.cost.join() === '0,19,38,19', 'stp ring: root Switch0, costs 0,19,38,19');
ok(R.blocked.join() === 'Switch2 Fa0/23' && R.carrying === 3, 'stp ring: Switch2 Fa0/23 blocked, 3 of 4 links carry');
const M = core.stp(4, core.MESH);
ok(M.blocked.join() === 'Switch2 Fa0/24,Switch3 Fa0/24,Switch3 Fa0/22' && M.carrying === 3, 'stp mesh: three blocked ends, 3 links carry');
const R0 = core.stp(4, core.RING, [0]);
ok(R0.blocked.length === 0 && R0.carrying === 3 && R0.cost.join() === '0,57,38,19', 'stp ring cut S0-S1: heals, nothing blocked');
const Rbl = core.stp(4, core.RING, [2]);
ok(Rbl.blocked.length === 0 && Rbl.cost.join() === '0,19,38,19', 'stp ring cut at the blocked link: no change in paths');
const R2 = core.stp(4, core.RING, [0, 2]);
ok(R2.roots.join() === '0,1' && R2.blocked.length === 0, 'stp ring cut twice: two groups, two roots');
const M4 = core.stp(4, core.MESH, [4]);
ok(M4.blocked.join() === 'Switch2 Fa0/23,Switch3 Fa0/22', 'stp mesh without S0-S2 diagonal: two blocked');
ok(/Fa0\/23\s+Altn BLK/.test(core.showStp(R, 2)) && /Fa0\/24\s+Root FWD/.test(core.showStp(R, 2)) && /Cost\s+38/.test(core.showStp(R, 2)), 'show spanning-tree on Switch2');
ok(/This bridge is the root/.test(core.showStp(R, 0)) && !/BLK/.test(core.showStp(R, 0)), 'show spanning-tree on the root');
/* random check: in any connected result, carrying links = switches - 1 */
for (let t = 0; t < 200; t++) {
  const L = core.MESH, down = [];
  L.forEach((_, i) => { if (Math.random() < 0.35) down.push(i); });
  const r = core.stp(4, L, down);
  ok(r.carrying === 4 - r.roots.length, 'stp random: links carrying = switches - groups (down ' + down.join(',') + ')');
  ok(r.up - r.carrying === r.blocked.length, 'stp random: every unused up link has one blocked end');
}

/* ---------- Spanning Tree explorer ---------- */
const amber = () => $$('#stp-svg circle.li-block').length, red = () => $$('#stp-svg circle.li-down').length;
ok($('#stp-topo [data-v="ring"]').getAttribute('aria-pressed') === 'true', 'explorer starts on the ring');
ok($$('#stp-svg g.stp-l').length === 4 && amber() === 1, 'explorer ring: 4 links, 1 amber end');
ok(/Switch2 Fa0\/23/.test($('#stp-out').textContent) && /3 of 4/.test($('#stp-out').textContent) && $('#stp-out').classList.contains('ok'), 'explorer ring readout');
ok(/Switch2#show spanning-tree/.test($('#stp-show').textContent) && /Altn BLK/.test($('#stp-show').textContent), 'explorer shows Switch2 output first');
ok(/Amber/.test($('#stp-key').textContent) && /Cross-Over/.test($('#stp-key').textContent), 'explorer colour key');
click($$('#stp-svg g.stp-l')[0]);
ok(amber() === 0 && red() === 2 && $$('#stp-svg path.cut').length === 1, 'explorer: shut Switch0-Switch1, amber turns green, link red');
ok(/No port is blocked/.test($('#stp-out').textContent) && /1 shut down/.test($('#stp-out').textContent), 'explorer readout after shutdown');
ok(/Red/.test($('#stp-key').textContent), 'explorer key explains red');
key($$('#stp-svg g.stp-l')[2], 'Enter');
ok(/2 groups/.test($('#stp-out').textContent) && $('#stp-out').classList.contains('bad'), 'explorer: second cut splits the ring (keyboard)');
click($('#stp-reset'));
ok(amber() === 1 && red() === 0, 'explorer reset');
click($$('#stp-svg g.stp-s')[0]);
ok(/Switch0#show spanning-tree/.test($('#stp-show').textContent) && /This bridge is the root/.test($('#stp-show').textContent), 'explorer: tap Switch0 shows root output');
click($('#stp-topo [data-v="mesh"]'));
ok($$('#stp-svg g.stp-l').length === 6 && amber() === 3, 'explorer mesh: 6 links, 3 amber ends');
ok(/3 of 6/.test($('#stp-out').textContent), 'explorer mesh: 3 of 6 carry');
click($$('#stp-svg g.stp-s')[3]);
ok(($('#stp-show').textContent.match(/BLK/g) || []).length === 2, 'explorer mesh: Switch3 has two blocked ports');
click($$('#stp-svg g.stp-l')[4]);
ok(amber() === 2 && /5 of 6|3 of 6/.test($('#stp-out').textContent), 'explorer mesh: cut a diagonal, 2 amber ends');

/* ---------- topology lab content ---------- */
const tt = $('#s-topo').textContent;
['Bus', 'Star', 'Ring', 'Mesh', 'Tree', 'show spanning-tree', 'Altn BLK', 'shutdown', 'no shutdown', 'Token Ring', 'SONET', 'collision', 'Copper Cross-Over', 'Fast Forward Time', 'broadcast storm'].forEach(t => ok(tt.toLowerCase().includes(t.toLowerCase()), 'topology lab mentions ' + t));
['pt-topo-bus', 'pt-topo-star', 'pt-topo-ring', 'pt-topo-heal', 'pt-topo-mesh', 'pt-topo-tree'].forEach(k => ok($('#s-topo ol.howto[data-key="' + k + '"]'), 'topology part ' + k));
ok($$('#s-topo .checks .lbl').filter(l => /Question for the class/.test(l.textContent)).length === 6, 'one question per topology part');
ok($$('#s-topo figure.shot').length >= 12, 'topology pictures');
/* each topology diagram has a colour key */
$$('#s-topo > figure.shot').forEach((f, i) => ok(f.querySelector('.wkey'), 'topology diagram ' + i + ' has a colour key'));
/* mesh drawing matches the STP result */
{
  const mf = $$('#s-topo > figure.shot').map(f => JSON.parse(f.querySelector('script').textContent)).find(j => j.links && j.links.filter(l => l.kind === 'cross').length === 6);
  const blockedEnds = [];
  mf.links.forEach(l => { if (l.la === 'block') blockedEnds.push(l.a + ' ' + l.pa); if (l.lb === 'block') blockedEnds.push(l.b + ' ' + l.pb); });
  ok(blockedEnds.sort().join() === M.blocked.slice().sort().join(), 'mesh drawing amber ends match STP: ' + blockedEnds.join(','));
  const rf = $$('#s-topo > figure.shot').map(f => JSON.parse(f.querySelector('script').textContent)).find(j => j.links && j.links.filter(l => l.kind === 'cross').length === 4 && !j.links.some(l => l.cut));
  const rb = [];
  rf.links.forEach(l => { if (l.la === 'block') rb.push(l.a + ' ' + l.pa); if (l.lb === 'block') rb.push(l.b + ' ' + l.pb); });
  ok(rb.join() === R.blocked.join(), 'ring drawing amber end matches STP');
}

/* ---------- viva and record ---------- */
const viva = $$('#s-viva .eq');
ok(viva.length === 12, '12 viva questions');
const md = fs.readFileSync(ROOT + 'question-banks/src/viva/dcn/3.17.md', 'utf8');
const mdQ = [...md.matchAll(/^\*\*Q(\d+)\.\*\* (.+)$/gm)].map(m => m[2]);
ok(mdQ.length === 12 && (md.match(/^::: answer$/gm) || []).length === 12, 'viva file has 12 questions with answers');
viva.forEach((e, i) => ok(e.querySelector('p').textContent === mdQ[i], 'viva Q' + (i + 1) + ' matches the viva file'));
ok(/spanning-tree|STP|Spanning Tree/.test(viva.map(e => e.textContent).join(' ')) && /hub/.test(viva.map(e => e.textContent).join(' ')), 'viva covers STP and the hub');
const rec = $('#rec-text').textContent;
ok(rec.length > 800 && /show spanning-tree/.test(rec) && /Topology \| Devices/.test(rec) && /Version used/.test(rec), 'record template updated');

/* ---------- links ---------- */
const startHere = fs.readFileSync(ROOT + 'dcn/practicals/start-here/index.html', 'utf8');
$$('a[href]').forEach(a => {
  const h = a.getAttribute('href');
  if (/^(https?:|mailto:)/.test(h)) return;
  if (h.startsWith('#')) { ok(d.getElementById(h.slice(1)), 'anchor exists: ' + h); return; }
  const [file, frag] = h.split('#');
  const target = path.resolve(DIR, file || 'index.html');
  const full = fs.existsSync(target) && fs.statSync(target).isDirectory() ? target + '/index.html' : target;
  ok(fs.existsSync(full), 'link target exists: ' + h);
  if (frag && /start-here/.test(file)) ok(startHere.includes('id="' + frag + '"'), 'start-here anchor exists: ' + frag);
});

/* ---------- text rules ---------- */
const src = html + fs.readFileSync(DIR + 'page.js', 'utf8') + md;
ok(!/gradient/i.test(src), 'no gradients');
ok(!/[\u2013\u2014]/.test(src), 'no en or em dashes');
ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src), 'no emoji');

console.log((fails ? 'FAILED ' : 'OK ') + passes + ' checks passed, ' + fails + ' failed');
process.exitCode = fails ? 1 : 0;
