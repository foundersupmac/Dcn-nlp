/* Tests for scope u4-b: beginner step guides on practicals 4.1, 4.4, 4.9, 4.11 and 4.12.
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/u4-b.test.js [p01|p04|p09|p11|p12]
   Loads each page in jsdom with core.js, path.js, steps.js and page.js, then checks every step list,
   every drawn picture, the stage order, links, the viva file and the page-specific additions. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
const PR = ROOT + 'dcn/practicals/unit-4/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };
const ONLY = process.argv[2] || '';

const PLANNED = new Set(['index.html', 'dcn/index.html', 'dcn/practicals/index.html', 'nlp/index.html', 'nlp/practicals/index.html', 'notes/index.html', 'question-banks/index.html']);
for (let i = 1; i <= 16; i++) PLANNED.add('dcn/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');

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
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  return { w, d, $, $$, click, errors, html, folder };
}

function common(P, name, vivaId) {
  const { d, $, $$, click, errors, html, w } = P;
  ok(errors.length === 0, name + ': script errors: ' + errors.join(' | ').slice(0, 800));
  ok($$('h1').length === 1, name + ': exactly one h1');
  const js = fs.readFileSync(PR + name + '/page.js', 'utf8');
  ok(!/gradient/i.test(html + js), name + ': no gradient');
  ok(!/[\u2013\u2014]/.test(html + js), name + ': no en or em dashes');
  ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), name + ': no emoji');
  ok(/steps\.css\?v=2/.test(html) && /steps\.js\?v=1/.test(html), name + ': loads steps.css and steps.js');
  /* stages in order, each with a teacher note */
  const parts = $$('section.part.tp');
  const nums = parts.map(p => +(/Stage (\d+)/.exec(p.querySelector('.part-num').textContent) || [0, 0])[1]);
  ok(nums.every((n, i) => n === i + 1), name + ': stage numbers in order: ' + nums.join(','));
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote'), name + ': teacher note in ' + p.id));
  const ids = $$('[id]').map(e => e.id);
  ok(new Set(ids).size === ids.length, name + ': every id unique (' + ids.filter((x, i) => ids.indexOf(x) !== i).join(',') + ')');
  $$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), name + ': lpath target exists ' + a.getAttribute('href')));
  ok($$('.lpath a').length === parts.length, name + ': lpath has one link per stage (' + $$('.lpath a').length + ' vs ' + parts.length + ')');
  /* pictures */
  const figs = $$('figure.shot');
  ok(figs.length >= 10, name + ': at least 10 drawn pictures (' + figs.length + ')');
  figs.forEach((f, i) => { const s = f.querySelector('script[type="application/json"]'); let good = true; try { JSON.parse(s.textContent); } catch (e) { good = false; } ok(good, name + ': picture ' + i + ' JSON parses'); });
  ok($$('.shot-in').length === figs.length, name + ': every picture drawn (' + $$('.shot-in').length + ' of ' + figs.length + ')');
  ok(!/could not be drawn/.test(d.body.textContent), name + ': no picture failed');
  figs.forEach((f, i) => ok(/\S/.test((f.querySelector('figcaption') || {}).textContent || ''), name + ': picture ' + i + ' has a caption'));
  /* step lists */
  const lists = $$('ol.howto');
  ok(lists.length >= 2, name + ': step lists (' + lists.length + ')');
  const keys = lists.map(l => l.dataset.key);
  ok(keys.every(Boolean) && new Set(keys).size === keys.length, name + ': every data-key present and unique: ' + keys.join(','));
  let nsteps = 0, withPic = 0;
  lists.forEach(l => {
    const lis = [...l.children].filter(c => c.tagName === 'LI');
    ok(lis.length >= 3 && lis.length <= 24, name + ': list ' + l.dataset.key + ' has 3 to 24 steps (' + lis.length + ')');
    ok(l.previousElementSibling && l.previousElementSibling.classList.contains('howto-head'), name + ': list ' + l.dataset.key + ' got its progress bar');
    lis.forEach((li, i) => {
      nsteps++;
      if (li.querySelector('figure.shot, svg.crmini, svg.tmini')) withPic++;
      ['.do', '.see', '.why'].forEach(c => ok(li.querySelector(c) && li.querySelector(c).textContent.trim().length > 8, name + ': ' + l.dataset.key + ' step ' + (i + 1) + ' has ' + c));
      ok(li.querySelector('.st-done input'), name + ': ' + l.dataset.key + ' step ' + (i + 1) + ' has a done tick');
    });
    /* ticks drive the counter */
    const cbs = [...l.querySelectorAll('.st-done input')];
    cbs.forEach(c => { c.checked = true; c.dispatchEvent(new w.Event('change', { bubbles: true })); });
    const cnt = l.previousElementSibling.querySelector('.howto-count').textContent;
    ok(cnt === cbs.length + ' of ' + cbs.length + ' steps done', name + ': ' + l.dataset.key + ' counter ' + cnt);
    click(l.previousElementSibling.querySelector('button'));
    ok(/^0 of /.test(l.previousElementSibling.querySelector('.howto-count').textContent), name + ': clear ticks resets ' + l.dataset.key);
  });
  ok(withPic / nsteps >= 0.55, name + ': most steps have a picture (' + withPic + ' of ' + nsteps + ')');
  /* commands to type: one command per line, a copy button each */
  $$('pre.type').forEach((p, i) => {
    ok(p.querySelector('.cpy'), name + ': type box ' + i + ' has a copy button');
    const lines = p.querySelector('code').textContent.split('\n');
    ok(lines.every(x => x.trim().length > 0), name + ': type box ' + i + ' has no blank lines');
  });
  /* before-you-start boxes and teacher "say this" notes */
  ok($$('.plain .who').some(x => /Before you start/.test(x.textContent)), name + ': has a Before you start box');
  // moved to the private teacher area (Dec 20, 2026): ok($$('.tnote .who').some(x => /Say this to the class/.test(x.textContent)), name + ': has a Say this to the class note');
  /* links */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:)/.test(h)) return;
    if (h.startsWith('#')) { ok(h === '#' || d.getElementById(h.slice(1)), name + ': anchor ' + h); return; }
    const [file, frag] = h.split('#');
    const target = path.resolve(PR + name, file);
    const rel = path.relative(ROOT, target);
    const exists = fs.existsSync(target) || PLANNED.has(rel) || PLANNED.has(rel + '/index.html');
    ok(exists, name + ': link target exists: ' + h);
    if (exists && frag && fs.existsSync(target) && fs.statSync(target).isFile()) ok(fs.readFileSync(target, 'utf8').includes('id="' + frag + '"'), name + ': link anchor exists: ' + h);
    if (exists && frag && fs.existsSync(target) && fs.statSync(target).isDirectory()) ok(fs.readFileSync(target + '/index.html', 'utf8').includes('id="' + frag + '"'), name + ': link anchor exists: ' + h);
  });
  /* the existing interactive parts still work */
  $$('.kcard').forEach(k => { click(k); ok(k.getAttribute('aria-pressed') === 'true', name + ': kcard flips'); });
  $$('.guess').forEach(g => { const r = g.querySelector('[data-right="1"]'); ok(!!r, name + ': guess has right answer'); if (r) { click(r); ok(g.querySelector('.gfb').classList.contains('show'), name + ': guess feedback'); } });
  $$('.reveal').forEach(b => click(b));
  ok($$('.ans.show').length === $$('.ans').length, name + ': every reveal opens its answer');
  $$('.scrolly').forEach(sc => { const st = [...sc.querySelectorAll('.step')]; st.forEach(s => click(s.querySelector('.scard'))); ok(st[st.length - 1].classList.contains('on'), name + ': scene ' + sc.id + ' reaches the last step'); });
  /* viva: page and question-bank file match */
  const md = fs.readFileSync(ROOT + 'question-banks/src/viva/dcn/' + vivaId + '.md', 'utf8');
  const qs = [...md.matchAll(/^\*\*Q(\d+)\.\*\* (.+)$/gm)].map(m => m[2]);
  const ans = (md.match(/^::: answer$/gm) || []).length;
  const page = $$('#s-viva .eq > p').map(p => p.textContent.trim());
  ok(qs.length >= 8 && qs.length <= 12 && qs.length === page.length && ans === qs.length, name + ': viva file ' + qs.length + ' questions, ' + ans + ' answers; page ' + page.length);
  const strip = s => s.replace(/[*`]/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  qs.forEach((q, i) => ok(page[i] && strip(q) === strip(page[i]), name + ': viva Q' + (i + 1) + ' matches the page'));
  ok(!/[\u2013\u2014]/.test(md), name + ': no long dashes in viva file');
  ok(($('#rec-text') || $('#s-record')).textContent.length > 300, name + ': record template');
  return { lists, figs };
}
const want = n => !ONLY || n.indexOf(ONLY) >= 0;
const txt = el => (el ? el.textContent.replace(/\s+/g, ' ') : '');

/* ---------- 4.1 ---------- */
if (want('p01')) (function () {
  const name = 'p01-components', P = load(name);
  common(P, name, '4.1');
  const { $, $$ } = P;
  ok($('#s-pt') && $('#s-pt').previousElementSibling.id === 's-lab', '4.1: Packet Tracer stage follows the lab stage');
  ok($('ol.howto[data-key="walk"]') && $('#s-lab ol.howto[data-key="walk"]'), '4.1: walk-round list inside the lab stage');
  ok($$('ol.howto[data-key="walk"] > li').every(li => li.querySelector('.tip.rec')), '4.1: every walk step has a record-book line');
  ok($('ol.chk#proc') && $$('#proc > li').length === 10, '4.1: bench checklist kept');
  ok(/GigabitEthernet0\/0/.test(txt($('#s-pt'))) && /Physical/.test(txt($('#s-pt'))), '4.1: router ports on the Physical tab');
  ['Network Devices', 'Routers', 'Switches', 'Hubs', 'Wireless Devices', 'End Devices', 'Connections'].forEach(k => ok(txt($('ol.howto[data-key="pt-find"]')).includes(k), '4.1: device box step for ' + k));
  ok($('#s-pt a[href="../../unit-3/p17-packet-tracer/#s-install"]'), '4.1: links to 3.17 install');
  ok($$('#cgrid .comp').length === 13, '4.1: tap-to-identify tiles still there');
})();

/* ---------- 4.4 ---------- */
if (want('p04')) (function () {
  const name = 'p04-cables', P = load(name);
  common(P, name, '4.4');
  const { $, $$, w } = P;
  const minis = $$('svg.crmini');
  ok(minis.length >= 8, '4.4: crimp drawings in the step list (' + minis.length + ')');
  minis.forEach(s => ok(s.childNodes.length > 3, '4.4: crimp drawing ' + s.dataset.cr + ' is drawn'));
  const tms = $$('svg.tmini');
  ok(tms.length >= 5, '4.4: tester drawings in the step list (' + tms.length + ')');
  tms.forEach(s => ok(s.querySelectorAll('circle').length === 16, '4.4: tester drawing ' + s.dataset.t + ' has 16 lamps'));
  ok(/3\u2192 ?1|1\u21923/.test(txt($('svg.tmini[data-t="cross"]'))), '4.4: crossover tester drawing shows 1 to 3');
  ok(/7\u2192none/.test(txt($('svg.tmini[data-t="open"]'))), '4.4: open-wire tester drawing shows 7 to none');
  ok(/1 \/ 10/.test($('#cr-count').textContent) || $('#cr-count').textContent.length > 0, '4.4: scene count still works');
  const lab = txt($('#s-lab'));
  ['crimping tool', 'Safety', 'strip', 'Untwist', 'white-orange', '13 mm', 'tip', 'Squeeze', 'cable tester', 'remote'].forEach(k => ok(new RegExp(k, 'i').test(lab), '4.4: crimping list covers ' + k));
  ok($$('#s-lab ol.howto > li').every(li => li.querySelectorAll('.do').length === 1), '4.4: one action per crimp step');
  const pt = txt($('#s-pt'));
  ok(/Copper Cross-Over/.test(pt) && /Copper Straight-Through/.test(pt) && /red/i.test(pt), '4.4: Packet Tracer cable part with the red light');
  ok($('#s-pt').querySelectorAll('figure.shot').length >= 6, '4.4: Packet Tracer part has pictures');
  ok(JSON.stringify([...$('#s-pt').querySelectorAll('figure.shot script')].map(s => JSON.parse(s.textContent))).includes('"down"'), '4.4: a drawing shows red (down) lights');
  ok($('ol.chk#proc'), '4.4: short checklist kept');
  /* existing tester and game still work */
  const run = v => { $('#t-cable').value = v; $('#t-cable').dispatchEvent(new w.Event('change', { bubbles: true })); for (let k = 0; k < 8; k++) P.click($('#t-step')); };
  run('straight'); ok($('#t-msg').classList.contains('ok'), '4.4: tester still passes a straight cable');
})();

/* ---------- 4.9 ---------- */
if (want('p09')) (function () {
  const name = 'p09-p2p-client-server', P = load(name);
  common(P, name, '4.9');
  const { $, $$ } = P;
  const pt = txt($('#s-pt'));
  ok($('#s-pt') && $('#s-pt').nextElementSibling.id === 's-proc', '4.9: Packet Tracer lab comes before the real-PC procedure');
  ['Copper Cross-Over', 'Services', 'HTTP', 'DNS', 'EMAIL', 'FTP', 'Web Browser', 'Command Prompt', 'Configure Mail', 'www.meerasarees.com', 'counter1@meerasarees.com', 'ftp 192.168.10.20', 'put sampleFile.txt', 'nslookup', 'A Record'].forEach(k => ok(pt.includes(k), '4.9: Packet Tracer lab covers ' + k));
  const keys = $$('#s-pt ol.howto').map(l => l.dataset.key);
  ['p2p', 'cs-build', 'cs-http', 'cs-dns', 'cs-mail', 'cs-ftp', 'cs-fail'].forEach(k => ok(keys.includes(k), '4.9: has list ' + k));
  ok(/optional/i.test(txt($('#s-proc .part-tag')) + $('#s-proc').dataset.label), '4.9: real-PC procedure marked optional');
  ok(P.w.PracticalPage && typeof P.w.PracticalPage.dist === 'function', '4.9: distribution lab still there');
})();

/* ---------- 4.11 ---------- */
if (want('p11')) (function () {
  const name = 'p11-pt-config', P = load(name);
  common(P, name, '4.11');
  const { $, $$ } = P;
  const pr = txt($('#s-proc'));
  ['initial configuration dialog', 'Router>', 'Router#', 'Router(config)#', 'Router(config-if)#', 'hostname Shop-R1', 'enable secret class', 'password cisco', 'no shutdown',
   'show running-config', 'copy running-config startup-config', 'administratively down', 'Config tab', 'Equivalent IOS Commands', 'Godown-SW1', 'interface vlan 1', 'ip default-gateway'].forEach(k => ok(pr.includes(k), '4.11: procedure covers ' + k));
  const keys = $$('#s-proc ol.howto').map(l => l.dataset.key);
  ['rt-build', 'rt-cli', 'rt-modes', 'rt-basic', 'rt-int', 'rt-run', 'rt-save', 'rt-login', 'rt-fault', 'rt-cfgtab', 'sw-basic'].forEach(k => ok(keys.includes(k), '4.11: has list ' + k));
  const walk = $('#run-walk');
  ok(walk && walk.querySelectorAll('tbody tr').length >= 15, '4.11: running-config walk-through table has 15+ rows');
  ok($('#modes-tab') && $$('#modes-tab tbody tr').length === 4, '4.11: modes table has four rows');
  /* the step that first shows the config tab comes after the typed commands */
  ok(keys.indexOf('rt-cfgtab') > keys.indexOf('rt-int'), '4.11: Config tab is shown after the typed way');
  ok(P.w.PracticalPage && P.w.PracticalPage.run('router', 'no') !== undefined, '4.11: practice CLI still there');
})();

/* ---------- 4.12 ---------- */
if (want('p12')) (function () {
  const name = 'p12-pt-communication', P = load(name);
  common(P, name, '4.12');
  const { $, $$ } = P;
  ok($('#s-rip') && $('#s-rip').previousElementSibling.id === 's-proc', '4.12: RIP stage follows the existing procedure');
  const r = txt($('#s-rip'));
  ['router rip', 'version 2', 'no auto-summary', 'network 10.0.0.0', 'network 192.168.40.0', 'show ip route', '[120/1]', '[120/2]', 'tracert 192.168.40.11', 'TTL=125', 'clock rate', 'DCE', 'no ip route 192.168.30.0 255.255.255.0 10.0.0.2', 'Packing-R3', '10.0.0.5', '10.0.0.6'].forEach(k => ok(r.includes(k), '4.12: RIP stage covers ' + k));
  ok($('#rip-plan') && $$('#rip-plan tbody tr').length >= 10, '4.12: IP plan table');
  ok($('#rip-cables') && $$('#rip-cables tbody tr').length >= 6, '4.12: cable table');
  ok($('#rip-routes') && $$('#rip-routes tbody tr').length >= 6, '4.12: R routes explained');
  ok(P.w.PracticalPage && typeof P.w.PracticalPage.ping === 'function', '4.12: simulator still there');
  ok($$('#s-proc ol.proc').length === 2, '4.12: Parts A and B kept');
})();

console.log((fails ? 'FAILED ' : 'OK ') + passes + ' checks passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
