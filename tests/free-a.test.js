/* Tests for scope free-a: beginner step guides in practicals 3.15 (VirtualBox and Ubuntu), 4.8 (drivers) and 4.10 (Squid).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/free-a.test.js
   Loads each page in jsdom with core.js, path.js, steps.js and page.js, then checks the step guides,
   every picture, the stage order, links, the viva files and the facts each guide must teach. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

function load(rel) {
  const html = fs.readFileSync(ROOT + rel + 'index.html', 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/' + rel + 'index.html', virtualConsole: vc });
  const w = dom.window;
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
  w.document.execCommand = () => true;
  w.onerror = m => { errors.push(String(m)); };
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', 'assets/js/steps.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.eval(fs.readFileSync(ROOT + rel + 'page.js', 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  const d = w.document;
  return { w, d, html, rel, errors, $: s => d.querySelector(s), $$: s => [...d.querySelectorAll(s)] };
}

function checkPage(P, opt) {
  const { w, d, html, rel, errors, $, $$ } = P;
  const tag = opt.name;
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok(errors.length === 0, tag + ': script errors: ' + errors.join(' | ').slice(0, 500));
  ok($$('h1').length === 1, tag + ': one h1');
  ok(/steps\.css\?v=2/.test(html) && /steps\.js\?v=1/.test(html), tag + ': loads steps.css and steps.js');
  ok(!/gradient/i.test(html), tag + ': no gradient');
  ok(!/[\u2013\u2014]/.test(html), tag + ': no en or em dashes');
  ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), tag + ': no emoji');
  /* stages in order, teacher notes */
  const parts = $$('section.part.tp');
  ok(parts.length === opt.stages, tag + ': ' + opt.stages + ' stages (' + parts.length + ')');
  const nums = parts.map(p => +(/Stage (\d+)/.exec(p.querySelector('.part-num').textContent) || [0, 0])[1]);
  ok(nums.every((n, i) => n === i + 1), tag + ': stage numbers in order: ' + nums.join(','));
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote'), tag + ': teacher note in ' + p.id));
  opt.ids.forEach(id => ok(d.getElementById(id), tag + ': id present: ' + id));
  const ids = $$('[id]').map(e => e.id);
  ok(new Set(ids).size === ids.length, tag + ': every id unique');
  $$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), tag + ': lpath target ' + a.getAttribute('href')));
  // moved to the private teacher area (Dec 20, 2026): ok($('#flow-table table'), tag + ': teacher flow table built');
  /* step lists */
  const lists = $$('ol.howto');
  ok(lists.length >= opt.minLists, tag + ': step lists (' + lists.length + ')');
  const keys = lists.map(o => o.dataset.key);
  ok(keys.every(Boolean) && new Set(keys).size === keys.length, tag + ': data-key present and unique');
  let nSteps = 0, nPics = 0;
  lists.forEach(ol => {
    const lis = [...ol.children].filter(li => li.tagName === 'LI');
    ok(lis.length >= 4 && lis.length <= 20, tag + ' ' + ol.dataset.key + ': 4 to 20 steps (' + lis.length + ')');
    lis.forEach((li, i) => {
      nSteps++;
      const t = tag + ' ' + ol.dataset.key + ' step ' + (i + 1);
      ok(li.querySelectorAll(':scope > .do').length === 1, t + ': one .do');
      ok(li.querySelector(':scope > .see'), t + ': has .see');
      ok(li.querySelector(':scope > .why'), t + ': has .why');
      ok(li.querySelector('.st-done input'), t + ': done tick added');
      li.querySelectorAll('pre.type').forEach(pre => ok(pre.querySelector('code') && pre.querySelector('.cpy'), t + ': Type this block has code and Copy'));
      if (li.querySelector('figure.shot')) nPics++;
    });
    ok(ol.previousElementSibling && ol.previousElementSibling.classList.contains('howto-head'), tag + ' ' + ol.dataset.key + ': progress bar');
  });
  ok(nPics / nSteps >= 0.5, tag + ': pictures on most steps: ' + nPics + ' of ' + nSteps);
  /* ticking counts */
  const first = lists[0];
  const cb = first.querySelector('.st-done input');
  cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(/^1 of \d+ steps done$/.test(first.previousElementSibling.querySelector('.howto-count').textContent), tag + ': ticking a step counts it');
  first.previousElementSibling.querySelector('button').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok(/^0 of \d+ steps done$/.test(first.previousElementSibling.querySelector('.howto-count').textContent), tag + ': Clear ticks resets');
  /* pictures */
  const shots = $$('figure.shot');
  shots.forEach((f, i) => {
    let j = null; try { j = JSON.parse(f.querySelector('script[type="application/json"]').textContent); } catch (e) { j = null; }
    ok(j !== null, tag + ': picture ' + i + ' JSON parses');
    ok(j && ['win', 'term', 'desk', 'topo', 'pt'].includes(j.kind), tag + ': picture ' + i + ' has a known kind');
    ok(f.querySelector('figcaption') && f.querySelector('figcaption').textContent.length > 5, tag + ': picture ' + i + ' caption');
  });
  ok($$('.shot-in').length === shots.length, tag + ': every picture drawn ' + $$('.shot-in').length + ' of ' + shots.length);
  ok(!/could not be drawn/.test(d.body.textContent), tag + ': no picture failed');
  ok($$('.shot-in .hi, .shot-in .ln-hi').length >= Math.floor(shots.length * 0.6), tag + ': most pictures ring what to look at');
  /* Before you start box at the top of each hands-on stage */
  opt.hands.forEach(id => {
    const sec = d.getElementById(id);
    const b = sec && [...sec.querySelectorAll('.plain .who')].find(x => /Before you start/.test(x.textContent));
    ok(b, tag + ': Before you start box in ' + id);
    // moved to the private teacher area (Dec 20, 2026): ok(sec && sec.querySelector('.tnote .who') && /Say this to the class/.test(sec.querySelector('.tnote .who').textContent), tag + ': Say this to the class note in ' + id);
  });
  /* guesses, reveals, defns still work */
  $$('.guess').forEach(g => { const r = g.querySelector('[data-right="1"]'); if (r) { click(r); ok(g.querySelector('.gfb').classList.contains('show'), tag + ': guess feedback ' + g.id); } });
  $$('.reveal').forEach(b => click(b));
  ok($$('.ans.show').length === $$('.reveal').length, tag + ': every reveal opens');
  $$('.defn').forEach(df => { const n = df.querySelectorAll('.check').length; ok(n >= 2 && n <= 3, tag + ': 2 or 3 checks in ' + df.id); });
  /* internal links */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:)/.test(h)) return;
    if (h.startsWith('#')) { ok(d.getElementById(h.slice(1)), tag + ': anchor ' + h); return; }
    const [file, hash] = h.split('#');
    const target = path.normalize(path.join(ROOT + rel, file));
    const exists = fs.existsSync(target) || (fs.existsSync(target + '/index.html'));
    const planned = /lecture-(0[1-9]|1[0-6])\.html$/.test(target) || /\/index\.html$/.test(target) && /practicals\/unit-[34]\/p\d\d-/.test(target);
    ok(exists || planned, tag + ': link ' + h);
    if (hash && exists && fs.statSync(target).isFile()) {
      const other = fs.readFileSync(target, 'utf8');
      ok(other.includes('id="' + hash + '"'), tag + ': link target anchor ' + h);
    }
  });
  /* viva file matches page */
  const num = (/Practical (\d\.\d+)/.exec($('.eyebrow').textContent) || [])[1];
  const md = ROOT + 'question-banks/src/viva/dcn/' + num + '.md';
  ok(fs.existsSync(md), tag + ': viva md ' + num);
  const viva = $$('#s-viva .eq');
  if (fs.existsSync(md)) {
    const t = fs.readFileSync(md, 'utf8');
    ok((t.match(/^\*\*Q\d+\.\*\*/gm) || []).length === viva.length, tag + ': viva md count matches page (' + viva.length + ')');
    ok((t.match(/^::: answer$/gm) || []).length === viva.length && (t.match(/^:::$/gm) || []).length === viva.length, tag + ': viva md fences');
    viva.forEach((q, i) => {
      const words = q.querySelector('p').textContent.replace(/\s+/g, ' ').trim().slice(0, 40);
      ok(t.replace(/[`*]/g, '').includes(words), tag + ': viva Q' + (i + 1) + ' same on page and md');
    });
  }
  return { click };
}

/* ---------- 3.15 ---------- */
{
  const P = load('dcn/practicals/unit-3/p15-linux-install/');
  checkPage(P, { name: '3.15', stages: 13, minLists: 10, hands: ['s-vbox', 's-ubuntu'],
    ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-vbox', 's-ubuntu', 's-net', 's-check', 's-fix', 's-solve', 's-viva', 's-record', 's-next', 'd-vtx', 'mock-scrolly', 'net-lab', 'fix'] });
  const { $, $$, d } = P;
  const vb = $('#s-vbox').textContent, ub = $('#s-ubuntu').textContent;
  ['Installed RAM', 'free of', 'Ctrl', 'Performance', 'Virtualization: Enabled', 'VT-x', 'SVM', 'UEFI Firmware Settings', 'F10', 'Do not change anything else'.slice(0, 0) + 'Change only', 'Exit without saving',
    'virtualbox.org', 'Windows hosts', 'Warning: Network Interfaces', 'Visual C++', 'x64', 'Custom Setup', 'VirtualBox Manager']
    .forEach(s => ok(vb.includes(s), '3.15 s-vbox teaches: ' + s));
  ['ubuntu.com', 'LTS', '.iso', 'ubuntu-lab', 'Skip Unattended Installation', '4096', 'Processors', '25', 'Pre-allocate', 'Try or Install Ubuntu', 'English (US)',
    'Use wired connection', 'Install Ubuntu', 'Erase disk and install Ubuntu', 'VBOX HARDDISK', 'Your username', 'Kolkata', 'Restart now', 'remove the installation medium',
    'Ctrl', 'ip a', 'ping -c 4 google.com', '10.0.2.15', '0% packet loss', 'Power Off']
    .forEach(s => ok(ub.includes(s), '3.15 s-ubuntu teaches: ' + s));
  ok($$('#s-ubuntu pre.type code').map(c => c.textContent).join('|') === 'ip a|ping -c 4 google.com', '3.15: the two commands are copyable');
  /* order: VirtualBox before Ubuntu, both after the overview scene and before network modes */
  const order = $$('section.part.tp').map(s => s.id);
  ok(order.indexOf('s-scene') < order.indexOf('s-vbox') && order.indexOf('s-vbox') < order.indexOf('s-ubuntu') && order.indexOf('s-ubuntu') < order.indexOf('s-net'), '3.15: stage order scene, vbox, ubuntu, net');
  /* erase disk step warns to check it is the virtual disk */
  const erase = $$('#s-ubuntu ol.howto li').find(li => /Erase disk and install Ubuntu/.test(li.querySelector('.do').textContent));
  ok(erase && erase.querySelector('.fix') && /stop/i.test(erase.querySelector('.fix').textContent), '3.15: erase step has a stop warning');
  /* the old interactive parts still work */
  const click = el => el.dispatchEvent(new P.w.MouseEvent('click', { bubbles: true }));
  click($('#net-mode [data-v="bridged"]'));
  ok(/Bridged/.test($('#net-out').textContent), '3.15: network modes lab still works');
  const steps = $$('#mock-scrolly .step');
  click(steps[3].querySelector('.scard'));
  ok(/memory/.test($('#mock-count').textContent), '3.15: mock scene still works');
  ok(/ubuntu-lab/.test($('#rec-text').textContent) && /Virtualization: Enabled/.test($('#rec-text').textContent), '3.15: record template updated');
  ok(!/\b\d+(\.\d+)? ?GB (of )?(RAM|memory) (is|are) (required|needed)/i.test($('main').textContent), '3.15: no hard system requirement sentence');
}

/* ---------- 4.8 ---------- */
{
  const P = load('dcn/practicals/unit-4/p08-drivers/');
  checkPage(P, { name: '4.8', stages: 13, minLists: 5, hands: ['s-hands'],
    ids: ['s-story', 's-map', 's-words', 's-theory', 's-scene', 's-play', 's-hands', 's-proc', 's-output', 's-solve', 's-viva', 's-record', 's-next', 'lab-hwid', 'lab-tree'] });
  const { $, $$ } = P;
  const t = $('#s-hands').textContent;
  ['Win', 'Device Manager', 'Network adapters', 'Properties', 'Driver', 'Driver Provider', 'Driver Version', 'Update Driver', 'Search automatically for drivers',
    'Roll Back Driver', 'Disable device', 'Enable device', 'yellow', 'down arrow', 'Code 28', 'Powered Off', 'Settings', 'Network', 'Advanced', 'Adapter Type',
    'Intel PRO/1000 MT Desktop (82540EM)', 'Paravirtualized Network (virtio-net)', 'lspci -k', 'ethtool -i', 'e1000', 'virtio_net', 'virtio-pci', 'permission']
    .forEach(s => ok(t.includes(s), '4.8 s-hands teaches: ' + s));
  ok($$('#s-hands a[href*="p15-linux-install/#s-ubuntu"]').length >= 1 && $$('#s-hands a[href*="p15-linux-install/#s-vbox"]').length >= 1, '4.8: links to 3.15 install stages');
  const safety = [...$('#s-hands').querySelectorAll('.trap')].map(x => x.textContent).join(' ');
  ok(/lab PC/.test(safety) && /permission/.test(safety), '4.8: safety box warns about lab PCs');
  /* virtio before/after commands copyable */
  const cmds = $$('#s-hands pre.type code').map(c => c.textContent);
  ok(cmds.filter(c => c === 'lspci -k | grep -A 3 Ethernet').length === 2 && cmds.filter(c => c === 'ethtool -i enp0s3').length === 2, '4.8: lspci and ethtool run before and after the swap');
  /* old parts still work */
  const PG = P.w.PracticalPage;
  ok(PG && PG.decode('pci\\ven_8086&dev_100e').drv === 'e1000', '4.8: decoder still works');
  ok(/Going further/.test($('#s-proc .part-tag').textContent), '4.8: old procedure kept as Going further');
}

/* ---------- 4.10 ---------- */
{
  const P = load('dcn/practicals/unit-4/p10-proxy/');
  checkPage(P, { name: '4.10', stages: 13, minLists: 6, hands: ['s-hands'],
    ids: ['s-story', 's-map', 's-words', 's-theory', 's-scene', 's-play', 's-hands', 's-proc', 's-output', 's-solve', 's-viva', 's-record', 's-next', 'lab-px', 'd-local'] });
  const { $, $$, w } = P;
  const sec = $('#s-hands'), t = sec.textContent;
  ['sudo apt install squid', 'systemctl status squid', '3128', '127.0.0.1', 'Manual proxy configuration', 'Also use this proxy for HTTPS', 'sudo tail -f /var/log/squid/access.log',
    'TCP_MISS/200', 'TCP_TUNNEL/200', 'TCP_DENIED/403', 'dstdomain', 'http_access deny blocked_sites', 'http_access allow localhost', 'http_access deny all',
    'sudo squid -k parse', 'sudo systemctl restart squid', 'Access Denied', 'open proxy', 'first rule that matches', 'squid.conf.orig', 'Use system proxy settings']
    .forEach(s => ok(t.includes(s), '4.10 s-hands teaches: ' + s));
  ok($$('#s-hands a[href="../../unit-3/p15-linux-install/#s-ubuntu"]').length >= 1, '4.10: links to 3.15 #s-ubuntu');
  /* rule order: the new acl and deny are typed before the first http_access rule, and the acl comes first */
  const codes = $$('#s-hands ol[data-key="sq-block"] pre.type code').map(c => c.textContent);
  const ia = codes.indexOf('acl blocked_sites dstdomain .neverssl.com .facebook.com'), id = codes.indexOf('http_access deny blocked_sites');
  ok(ia >= 0 && id > ia, '4.10: acl line typed before the deny line');
  const search = $$('#s-hands ol[data-key="sq-block"] li').find(li => /Ctrl/.test(li.querySelector('.do').textContent) === false && /deny !Safe_ports/.test(li.querySelector('.do').textContent));
  ok(search, '4.10: search finds the first http_access rule');
  const pic = $$('#s-hands ol[data-key="sq-block"] figure.shot').map(f => JSON.parse(f.querySelector('script').textContent)).find(j => j.lines && j.lines.some(l => l.v === 'http_access deny blocked_sites'));
  ok(pic, '4.10: picture of the edited file');
  if (pic) {
    const L = pic.lines.map(l => typeof l === 'string' ? l : (l.v || l.c));
    ok(L.indexOf('acl blocked_sites dstdomain .neverssl.com .facebook.com') < L.indexOf('http_access deny blocked_sites') && L.indexOf('http_access deny blocked_sites') < L.indexOf('http_access deny !Safe_ports'), '4.10: picture shows acl, deny, then the old first rule');
  }
  const why = [...sec.querySelectorAll('.plain')].map(p => p.textContent).join(' ');
  ok(/after/.test(why) && /allow localhost/.test(why) && /never be reached/.test(why), '4.10: explains why the deny must come before allow localhost');
  /* default rules sample: allow localhost comes before deny all */
  const def = $$('#s-hands ol[data-key="sq-read"] figure.shot').map(f => JSON.parse(f.querySelector('script').textContent)).find(j => j.lines && j.lines.length > 5);
  const DL = def.lines.map(l => typeof l === 'string' ? l : (l.v || l.c));
  ok(DL.indexOf('http_access allow localhost') > 0 && DL.indexOf('http_access allow localhost') < DL.indexOf('http_access deny all') && DL[DL.length - 1] === 'http_access deny all', '4.10: default rules sample in the right order');
  /* log field table: ten fields, time matches the sample timestamp */
  const rows = $$('#s-hands table.t')[1].querySelectorAll('tbody tr');
  ok(rows.length === 10, '4.10: ten log fields explained');
  const ts = 1797655815.482;
  const ist = new Date((ts + 5.5 * 3600) * 1000).toISOString();
  ok(ist.startsWith('2026-12-19T10:20:15'), '4.10: sample time is 19 Dec 2026 10:20:15 IST (' + ist + ')');
  ok(/19 Dec 2026, 10:20:15 IST/.test(rows[0].textContent), '4.10: time field text');
  /* undo restores the backup */
  ok($$('#s-hands ol[data-key="sq-undo"] pre.type code').some(c => c.textContent === 'sudo cp /etc/squid/squid.conf.orig /etc/squid/squid.conf'), '4.10: undo restores the saved copy');
  /* simulator still works */
  const PG = w.PracticalPage;
  ok(PG.match('192.168.10.75', 'www.instagram.com', false)[0] === 0, '4.10: simulator rule logic still works');
  ok(/Going further/.test($('#s-proc .part-tag').textContent), '4.10: old procedure kept as Going further');
  ok(/Stage 8/.test($('#s-solve').textContent), '4.10: solve example points to Stage 8');
}

console.log(passes + ' checks passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
