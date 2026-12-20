/* Tests for the Packet Tracer rework of DCN practicals 4.2, 4.3, 4.5, 4.6 and 4.7 (scope u4-a).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/u4-a.test.js [p02|p03|p05|p06|p07]
   Loads each page in jsdom with core.js, path.js, steps.js and page.js. Checks the step guides (BUILD-GUIDE 13),
   every picture, the Packet Tracer content, viva files, links and text rules. Then it runs the older
   interactive tests (tests/dcn-p4-01-07.test.js) for the same pages, so the simulators are checked too. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..') + '/';
const PR = ROOT + 'dcn/practicals/unit-4/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };
const ONLY = process.argv[2] || '';
const startHere = fs.readFileSync(ROOT + 'dcn/practicals/start-here/index.html', 'utf8');
const p317 = fs.readFileSync(ROOT + 'dcn/practicals/unit-3/p17-packet-tracer/index.html', 'utf8');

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
    for (const f of ['assets/js/core.js', 'assets/js/path.js', 'assets/js/steps.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.eval(fs.readFileSync(PR + folder + '/page.js', 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  const d = w.document;
  return { w, d, html, errors, $: s => d.querySelector(s), $$: s => [...d.querySelectorAll(s)], click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) };
}

function common(P, name, vid, cfg) {
  const { d, $, $$, w, html, errors, click } = P;
  const tag = name + ': ';
  ok(errors.length === 0, tag + 'script errors: ' + errors.join(' | ').slice(0, 600));
  ok($$('h1').length === 1, tag + 'exactly one h1');
  ok(/steps\.css\?v=2/.test(html) && /steps\.js\?v=1/.test(html), tag + 'loads steps.css and steps.js');
  // moved to the private teacher area (Dec 20, 2026): ok($('#flow-table table') !== null, tag + 'teacher flow table built');
  const parts = $$('section.part.tp');
  const nums = parts.map(p => +(/Stage (\d+)/.exec(p.querySelector('.part-num').textContent) || [0, 0])[1]);
  ok(nums.every((n, i) => n === i + 1), tag + 'stage numbers in order: ' + nums.join(','));
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote'), tag + 'teacher note in ' + p.id));
  cfg.ids.forEach(id => ok(d.getElementById(id), tag + 'stage kept or added: ' + id));
  const ids = $$('[id]').map(e => e.id);
  ok(new Set(ids).size === ids.length, tag + 'every id unique: ' + ids.filter((x, i) => ids.indexOf(x) !== i).join(','));
  $$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), tag + 'lpath target exists ' + a.getAttribute('href')));
  ok($$('.lpath a').length === parts.length, tag + 'one lpath link per stage (' + $$('.lpath a').length + ' vs ' + parts.length + ')');

  /* step lists */
  const lists = $$('ol.howto');
  ok(lists.length >= cfg.minLists, tag + 'step lists (' + lists.length + ')');
  const keys = lists.map(o => o.dataset.key);
  ok(keys.every(Boolean) && new Set(keys).size === keys.length, tag + 'every data-key present and unique');
  let nSteps = 0, nPics = 0;
  lists.forEach(ol => {
    const lis = [...ol.children].filter(li => li.tagName === 'LI');
    ok(lis.length >= 4 && lis.length <= 20, tag + ol.dataset.key + ': 4 to 20 steps (' + lis.length + ')');
    lis.forEach((li, i) => {
      nSteps++;
      const t = tag + ol.dataset.key + ' step ' + (i + 1);
      ok(li.querySelectorAll(':scope > .do').length === 1, t + ': one .do');
      ok(li.querySelector(':scope > .see') && li.querySelector(':scope > .see').textContent.trim().length > 3, t + ': has .see');
      ok(li.querySelector(':scope > .why') && li.querySelector(':scope > .why').textContent.trim().length > 10, t + ': has .why');
      ok(li.querySelector('.st-done input'), t + ': has a done tick');
      if (li.querySelector('figure.shot')) nPics++;
      const doTxt = li.querySelector('.do').textContent;
      ok(!/Automatic/.test(doTxt) || /not|never|Never/.test(doTxt), t + ': never tells students to use the Automatic cable');
    });
    ok(ol.previousElementSibling && ol.previousElementSibling.classList.contains('howto-head'), tag + ol.dataset.key + ': progress bar added');
  });
  ok(nPics / nSteps >= cfg.picShare, tag + 'pictures on many steps: ' + nPics + ' of ' + nSteps);
  if (lists.length) {
    const cb = lists[0].querySelector('li .st-done input');
    cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
    ok(/^1 of \d+ steps done$/.test(lists[0].previousElementSibling.querySelector('.howto-count').textContent), tag + 'ticking a step counts it');
  }
  /* pictures */
  const shots = $$('figure.shot');
  shots.forEach((f, i) => {
    let j = null; try { j = JSON.parse(f.querySelector('script[type="application/json"]').textContent); } catch (e) { j = null; }
    ok(j !== null, tag + 'picture ' + i + ' JSON parses');
    ok(f.querySelector('figcaption') && !/^\s*Drawing, simplified/.test(f.querySelector('figcaption').textContent), tag + 'picture ' + i + ' has a caption without a doubled label');
    if (!j) return;
    if (j.models) ok(j.models.indexOf('Automatic') < 0, tag + 'picture ' + i + ' does not show the Automatic cable');
    const t = j.kind === 'topo' ? j : j.topo;
    if (t && t.nodes) {
      t.nodes.forEach(n => ok(n.x >= 25 && n.x <= (t.w || 360) - 25 && n.y >= 25 && n.y <= (t.h || 200) - 25, tag + 'picture ' + i + ': ' + n.id + ' inside the frame'));
      for (let a = 0; a < t.nodes.length; a++) for (let b = a + 1; b < t.nodes.length; b++) {
        const A = t.nodes[a], B = t.nodes[b];
        ok(Math.hypot(A.x - B.x, A.y - B.y) >= 70, tag + 'picture ' + i + ': ' + A.id + ' and ' + B.id + ' at least 70 apart');
      }
      const idset = new Set(t.nodes.map(n => n.id));
      (t.links || []).forEach(l => ok(idset.has(l.a) && idset.has(l.b), tag + 'picture ' + i + ': link ends exist ' + l.a + '-' + l.b));
      (t.links || []).forEach(l => ok(['straight', 'cross', 'console', 'serial', 'fiber', 'usb', 'wireless', 'phone'].includes(l.kind), tag + 'picture ' + i + ': wire kind ' + l.kind));
    }
    if (j.kind === 'pt' && j.hi && /^model:/.test(j.hi)) ok(j.models && j.models[+j.hi.slice(6)], tag + 'picture ' + i + ': ringed model exists');
  });
  ok($$('.shot-in').length === shots.length, tag + 'every picture drawn: ' + $$('.shot-in').length + ' of ' + shots.length);
  ok(!/could not be drawn/.test(d.body.textContent), tag + 'no picture failed to draw');
  ok($$('pre.type .cpy').length === $$('pre.type').length, tag + 'copy button on every Type this block');
  /* the Packet Tracer stage */
  const pts = $('#s-pt');
  ok(pts && pts.querySelector('.plain .who') && /Before you start/.test(pts.querySelector('.plain .who').textContent), tag + 'Packet Tracer stage has a Before you start box');
  ok(pts && pts.querySelector('a[href="../../unit-3/p17-packet-tracer/#s-install"]'), tag + 'links to the 3.17 install steps');
  // moved to the private teacher area (Dec 20, 2026): ok(pts && pts.querySelector('.tnote') && /Say this to the class/.test(pts.textContent), tag + 'Say this to the class note');
  ok(pts && $$('#s-pt ol.howto').some(o => /break/.test(o.dataset.key)) || cfg.noBreak, tag + 'has a break-it-and-fix-it list');
  /* reveals and guesses */
  $$('.guess').forEach(g => { const r = g.querySelector('[data-right="1"]'); ok(!!r, tag + 'guess has a right answer ' + g.id); if (r && !g.dataset.done) { click(r); ok(g.querySelector('.gfb').classList.contains('show'), tag + 'guess feedback ' + g.id); } });
  $$('.reveal').forEach(b => { if (b.getAttribute('aria-expanded') !== 'true') click(b); });
  ok($$('.ans.show').length === $$('.reveal').length, tag + 'every reveal opens its answer');
  /* viva */
  const md = fs.readFileSync(ROOT + 'question-banks/src/viva/dcn/' + vid + '.md', 'utf8');
  const qs = [...md.matchAll(/^\*\*Q(\d+)\.\*\* (.+)$/gm)];
  const page = $$('#s-viva .eq > p').map(p => p.textContent.trim());
  ok(qs.length === page.length && page.length >= 8 && page.length <= 12, tag + 'viva: page ' + page.length + ', file ' + qs.length);
  ok((md.match(/^::: answer$/gm) || []).length === qs.length && (md.match(/^:::$/gm) || []).length === qs.length, tag + 'viva file: one answer per question');
  const strip = s => s.replace(/[*`]/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  qs.forEach((m, i) => { ok(+m[1] === i + 1, tag + 'viva file numbering Q' + m[1]); ok(strip(m[2]) === strip(page[i] || ''), tag + 'viva Q' + (i + 1) + ' matches the page'); });
  $$('#s-viva .mk').forEach((m, i) => ok(m.textContent === 'Viva ' + (i + 1), tag + 'viva label ' + (i + 1)));
  ok(/Packet Tracer/.test(page.join(' ')), tag + 'viva asks about Packet Tracer');
  ok(/Packet Tracer/.test($('#rec-text').textContent), tag + 'record book mentions Packet Tracer');
  /* links */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:)/.test(h)) return;
    if (h.startsWith('#')) { ok(d.getElementById(h.slice(1)), tag + 'anchor exists ' + h); return; }
    const [file, frag] = h.split('#');
    let target = path.resolve(PR + name, file || 'index.html');
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target += '/index.html';
    ok(fs.existsSync(target), tag + 'link target exists ' + h);
    if (frag && /start-here/.test(file)) ok(startHere.includes('id="' + frag + '"'), tag + 'start-here anchor ' + frag);
    if (frag && /p17-packet-tracer/.test(file)) ok(p317.includes('id="' + frag + '"'), tag + '3.17 anchor ' + frag);
    if (frag && /unit-4\/p\d\d|^\.\.\/p\d\d/.test(file) && fs.existsSync(target)) ok(fs.readFileSync(target, 'utf8').includes('id="' + frag + '"'), tag + 'anchor in other practical ' + h);
  });
  /* text rules */
  const src = html + fs.readFileSync(PR + name + '/page.js', 'utf8') + md;
  ok(!/gradient/i.test(src), tag + 'no gradients');
  ok(!/[\u2013\u2014]/.test(src), tag + 'no en or em dashes');
  ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src), tag + 'no emoji');
  ok(!/<li>\s*<\/li>/.test(html), tag + 'no empty list items');
  /* well formed: count open and close tags of the common block elements */
  ['section', 'ol', 'ul', 'li', 'figure', 'div', 'table', 'aside', 'pre', 'p'].forEach(t => {
    const o = (html.match(new RegExp('<' + t + '[\\s>]', 'g')) || []).length, c = (html.match(new RegExp('</' + t + '>', 'g')) || []).length;
    ok(o === c, tag + '<' + t + '> open ' + o + ' close ' + c);
  });
  return { md };
}

const has = (P, sel, words, tag) => { const t = P.$(sel) ? P.$(sel).textContent : ''; words.forEach(x => ok(t.includes(x), tag + ' mentions ' + x)); };
const want = n => !ONLY || n.indexOf(ONLY) >= 0;

if (want('p02')) {
  const name = 'p02-wiring-diagram', P = load(name);
  common(P, name, '4.2', { ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-play', 's-draw', 's-pt', 's-lab', 's-solve', 's-check', 's-viva', 's-record', 's-next'], minLists: 9, picShare: 0.5 });
  has(P, '#s-pt', ['2960', 'Printer', 'Place Note', 'Display Name', 'Copper Straight-Through', 'FastEthernet0/1', 'FastEthernet0/10', 'FastEthernet0/11', '192.168.10.11', '192.168.10.20', '192.168.10.30', '255.255.255.0', 'ping 192.168.10.20', 'Add Simple PDU', 'Successful', 'Save As', '4.2-yourname.pkt', 'C01', 'C11', 'Fa0/24', 'Fast Forward Time', 'Copper Cross-Over'], '4.2 PT');
  ['u42-place', 'u42-pcs', 'u42-names', 'u42-cables', 'u42-ip', 'u42-notes', 'u42-ping', 'u42-record', 'u42-break'].forEach(k => ok(P.$('#s-pt ol.howto[data-key="' + k + '"]'), '4.2: list ' + k));
  const rows = P.$$('#s-pt table.t tbody tr');
  ok(rows.length === 12, '4.2: port table has 12 rows');
  for (let i = 0; i < 10; i++) ok(rows[i].textContent.includes('Fa0/' + (i + 1)) && rows[i].textContent.includes('192.168.10.' + (11 + i)) && rows[i].textContent.includes('C' + String(i + 1).padStart(2, '0')), '4.2: port table row PC' + (i + 1));
  /* the overview picture has 10 PCs, a printer and 11 straight-through cables, all green */
  const j = JSON.parse(P.$('#s-pt > figure.shot script').textContent);
  ok(j.nodes.filter(n => n.type === 'pc').length === 10 && j.nodes.filter(n => n.type === 'printer').length === 1, '4.2: overview shows 10 PCs and a printer');
  ok(j.links.length === 11 && j.links.every(l => l.kind === 'straight' && l.state === 'up'), '4.2: overview shows 11 green straight-through cables');
}

if (want('p03')) {
  const name = 'p03-nic', P = load(name);
  common(P, name, '4.3', { ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-out', 's-play', 's-pt', 's-mypc', 's-lab', 's-solve', 's-check', 's-viva', 's-record', 's-next'], minLists: 6, picShare: 0.5 });
  has(P, '#s-pt', ['Physical', 'PT-HOST-NM-1CFE', 'PT-HOST-NM-1CGE', 'PT-HOST-NM-1W', 'power', 'Config', 'FastEthernet0', 'GigabitEthernet0', 'MAC Address', 'ipconfig /all', 'Physical Address', 'Port Status', 'Copper Cross-Over'], '4.3 PT');
  has(P, '#s-mypc', ['Device Manager', 'Network adapters', 'ipconfig /all', 'getmac', 'Physical Address', 'This device is working properly', 'Media disconnected'], '4.3 own PC');
  ok(P.$('#s-mypc a[href="../../start-here/#cmd"]'), '4.3: own-PC steps link to Start here: Command Prompt');
  ok(P.$('#s-lab ol.chk'), '4.3: real-hardware checklist kept');
}

if (want('p05')) {
  const name = 'p05-lan', P = load(name);
  common(P, name, '4.5', { ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-play', 's-pt', 's-lab', 's-solve', 's-check', 's-viva', 's-record', 's-next'], minLists: 6, picShare: 0.5 });
  has(P, '#s-pt', ['2960', 'Copper Straight-Through', 'FastEthernet0/1', 'FastEthernet0/4', '192.168.10.10', '192.168.10.13', '255.255.255.0', 'ping 192.168.10.11', 'ping 192.168.10.13', 'arp -a', 'Delete', 'Request timed out', 'red', 'Copper Cross-Over', 'Fast Forward Time', '4.5-yourname.pkt'], '4.5 PT');
  has(P, '#s-lab', ['ncpa.cpl', 'Internet Protocol Version 4 (TCP/IPv4)', 'Use the following IP address', 'Subnet mask'], '4.5 Windows steps');
  ok(P.$('#s-lab ol.howto[data-key="u45-win"]'), '4.5: Windows static address is a step list now');
  ok(P.$('#s-lab ol.chk'), '4.5: real-hardware checklist kept');
}

if (want('p06')) {
  const name = 'p06-lan-protocols', P = load(name);
  common(P, name, '4.6', { ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-play', 's-pt', 's-lab', 's-solve', 's-check', 's-viva', 's-record', 's-next'], minLists: 10, picShare: 0.45 });
  has(P, '#s-pt', ['Server', 'Services', 'DHCP', 'DNS', 'HTTP', 'FTP', 'Pool Name', 'Start IP Address', 'Maximum Number of Users', 'meera.lab', 'Web Browser', 'Simulation', 'Edit Filters', 'Discover', 'Offer', 'Request', 'Ack', 'ip dhcp pool', 'ip dhcp excluded-address', 'default-router', 'dns-server', 'show ip dhcp binding', 'no shutdown', 'ftp 192.168.10.5', 'Request IP Address'.slice(0, 7)], '4.6 PT');
  ok(P.$('#s-lab ol.howto[data-key="u46-win"]'), '4.6: Windows DHCP switch is a step list now');
  ok(P.$('#s-lab ol.chk'), '4.6: real-hardware checklist kept');
  /* the DHCP order in the simulation steps */
  const t = P.$('#s-pt').textContent;
  const at = ['Discover', 'Offer', 'Request', 'Ack'].map(x => t.indexOf('DHCP ' + x));
  ok(at.every(x => x > 0) && at.every((x, i) => i === 0 || x > at[i - 1]), '4.6: Discover, Offer, Request, Ack appear in order');
}

if (want('p07')) {
  const name = 'p07-troubleshooting', P = load(name);
  common(P, name, '4.7', { ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-play', 's-pt', 's-lab', 's-solve', 's-check', 's-viva', 's-record', 's-next'], minLists: 11, picShare: 0.45, noBreak: true });
  has(P, '#s-pt', ['2911', 'GigabitEthernet0/0', 'GigabitEthernet0/1', '192.168.10.1', '192.168.20.1', '192.168.20.5', 'no shutdown', 'copy running-config startup-config', 'show ip interface brief', 'administratively down', '192.168.10.254', '192.168.11.13', 'arp -a', 'ipconfig /all', 'Copper Cross-Over', '4.7-healthy.pkt'], '4.7 PT');
  ['f1', 'f2', 'f3', 'f4', 'f5'].forEach((f, i) => {
    ok(P.$('#pt-' + f), '4.7: fault ' + (i + 1) + ' heading');
    ok(P.$('#s-pt ol.howto[data-key="u47-' + f + '-find"]') && P.$('#s-pt ol.howto[data-key="u47-' + f + '-fix"]'), '4.7: fault ' + (i + 1) + ' has find and fix lists');
    ok(P.$('#g-pt-' + f), '4.7: fault ' + (i + 1) + ' has a name-the-fault guess');
    ok(P.$('#tb-' + f) && /For the teacher/.test(P.$('#tb-' + f).textContent), '4.7: fault ' + (i + 1) + ' has teacher build steps');
  });
  ['Wrong cable', 'Wrong network', 'Shut port', 'Wrong gateway', 'Duplicate address'].forEach(x => ok(P.$('#s-pt').textContent.includes(x), '4.7 PT names fault ' + x));
  /* the fix lists sit behind a reveal button */
  P.$$('#s-pt ol.howto[data-key$="-fix"]').forEach(o => ok(o.closest('.ans'), '4.7: ' + o.dataset.key + ' is behind a reveal'));
}

/* the older interactive tests for the same pages */
const old = ROOT + 'tests/dcn-p4-01-07.test.js';
['p02', 'p03', 'p05', 'p06', 'p07'].filter(want).forEach(p => {
  let out = '';
  try { out = execFileSync(process.execPath, [old, p], { encoding: 'utf8', env: process.env }); } catch (e) { out = String(e.stdout || '') + String(e.message); }
  const m = /(OK|FAILED) (\d+) checks passed, (\d+) failed/.exec(out);
  ok(m && m[1] === 'OK', 'older interactive test for ' + p + ': ' + (m ? m[0] : out.slice(0, 300)) + (m && m[1] !== 'OK' ? '\n' + out.split('\n').filter(l => /FAIL/.test(l)).slice(0, 10).join('\n') : ''));
});

console.log((fails ? 'FAILED ' : 'OK ') + passes + ' checks passed, ' + fails + ' failed');
process.exitCode = fails ? 1 : 0;
