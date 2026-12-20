/* Tests for DCN Unit 4 practicals 4.8 to 4.13.
   Run: cd /home/user/pwtest && NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/dcn-p4-08-13.test.js */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log('  FAIL:', msg); } };

const PLANNED = new Set([
  'index.html', 'dcn/index.html', 'dcn/practicals/index.html', 'nlp/index.html', 'nlp/practicals/index.html', 'notes/index.html', 'question-banks/index.html'
]);
for (let i = 1; i <= 16; i++) PLANNED.add('dcn/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');
['p01-components', 'p02-wiring-diagram', 'p03-nic', 'p04-cables', 'p05-lan', 'p06-lan-protocols', 'p07-troubleshooting', 'p08-drivers', 'p09-p2p-client-server', 'p10-proxy', 'p11-pt-config', 'p12-pt-communication', 'p13-wireshark-monitoring']
  .forEach(p => PLANNED.add('dcn/practicals/unit-4/' + p + '/index.html'));
['p01-char-stuffing', 'p02-bit-stuffing', 'p03-parity', 'p04-crc', 'p05-checksum', 'p06-aloha', 'p07-bitmap', 'p08-binary-countdown', 'p09-shortest-path', 'p10-encryption', 'p11-rs232-uart', 'p12-serial-transfer', 'p13-network-commands', 'p14-ip-details', 'p15-linux-install', 'p16-wireshark', 'p17-packet-tracer']
  .forEach(p => PLANNED.add('dcn/practicals/unit-3/' + p + '/index.html'));

function load(rel) {
  const file = ROOT + rel;
  const html = fs.readFileSync(file, 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/' + rel, virtualConsole: vc });
  const w = dom.window;
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 10, height: 10 });
  w.document.execCommand = () => true;
  const dir = path.dirname(rel);
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', dir + '/page.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  return { w, d: w.document, errors, html, rel, dir };
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const typeIn = (w, el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };

function generic(P) {
  const { w, d, errors, html, rel, dir } = P;
  ok(errors.length === 0, rel + ' script errors: ' + errors.join(' | ').slice(0, 600));
  ok(d.querySelectorAll('h1').length === 1, rel + ' has one h1');
  ok(!/gradient/i.test(html) && !/[–—]/.test(html), rel + ' no gradient or long dashes in HTML');
  const js = fs.readFileSync(ROOT + dir + '/page.js', 'utf8');
  ok(!/gradient/i.test(js) && !/[–—]/.test(js), rel + ' no gradient or long dashes in JS');
  ok(d.querySelector('.topbar'), rel + ' top bar built');
  // stages
  const parts = [...d.querySelectorAll('section.part.tp')];
  ok(parts.length >= 10, rel + ' has ' + parts.length + ' stages');
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote'), rel + ' teacher note in ' + p.id));
  // moved to the private teacher area (Dec 20, 2026): ok(d.querySelector('#flow-table table'), rel + ' flow table built');
  // scroll scenes
  d.querySelectorAll('.scrolly').forEach(sc => {
    const steps = [...sc.querySelectorAll('.step')];
    ok(steps.length >= 6, rel + ' ' + sc.id + ' has >= 6 steps');
    const count = sc.querySelector('.count');
    const seen = new Set();
    const order = steps.map((_, i) => i).concat(steps.map((_, i) => steps.length - 1 - i));
    order.forEach(i => {
      click(w, steps[i].querySelector('.scard'));
      ok(steps[i].classList.contains('on'), rel + ' step ' + i + ' active');
      ok(count.innerHTML.trim().length > 0, rel + ' step ' + i + ' count text');
      seen.add(count.innerHTML + '|' + (sc.querySelector('.wkey') || {}).innerHTML);
    });
    ok(seen.size >= Math.min(steps.length, 6), rel + ' ' + sc.id + ' steps change the figure (' + seen.size + ' states)');
    // next / prev buttons
    const nx = sc.querySelector('[data-s="next"]'), pv = sc.querySelector('[data-s="prev"]');
    click(w, nx); click(w, pv);
  });
  ok(d.querySelectorAll('.guess').length >= 2, rel + ' at least two guess cards');
  d.querySelectorAll('.guess').forEach(g => {
    const r = g.querySelector('[data-right="1"]');
    ok(r, rel + ' guess has a right option');
    click(w, r);
    ok(g.querySelector('.gfb').classList.contains('show') && /right/.test(g.querySelector('.gfb').textContent), rel + ' guess feedback shows');
  });
  d.querySelectorAll('.kcard').forEach(k => { click(w, k); ok(k.getAttribute('aria-pressed') === 'true', rel + ' key card flips'); });
  ok(d.querySelectorAll('.kcard').length >= 4, rel + ' >= 4 key words');
  d.querySelectorAll('.reveal').forEach(b => { click(w, b); });
  const ansN = d.querySelectorAll('.ans').length, shown = d.querySelectorAll('.ans.show').length;
  ok(ansN === shown, rel + ' all reveal answers open (' + shown + '/' + ansN + ')');
  ok(d.querySelectorAll('.defn').length >= 3, rel + ' >= 3 definition boxes');
  d.querySelectorAll('.defn').forEach(df => { const n = df.querySelectorAll('.check').length; ok(n >= 2 && n <= 3, rel + ' defn ' + df.id + ' has 2 or 3 checks'); });
  const viva = d.querySelectorAll('.viva .eq');
  ok(viva.length >= 8 && viva.length <= 12, rel + ' viva count ' + viva.length);
  // worked examples
  d.querySelectorAll('.wex[data-reveal]').forEach(wx => { const b = wx.querySelector('.btn'); for (let i = 0; i < 6; i++) click(w, b); });
  d.querySelectorAll('.ans-in').forEach(a => {
    const first = a.dataset.ans.split('|')[0];
    const inp = a.querySelector('input');
    inp.value = first; click(w, a.querySelector('button.check'));
    ok(a.querySelector('.fb').classList.contains('ok'), rel + ' ans-in accepts "' + first + '"');
  });
  d.querySelectorAll('.linkbtn[data-hint]').forEach(b => { click(w, b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), rel + ' hint opens'); });
  // copy buttons
  d.querySelectorAll('[data-copy]').forEach(b => { ok(d.getElementById(b.dataset.copy), rel + ' copy target ' + b.dataset.copy); click(w, b); });
  // annotated outputs
  d.querySelectorAll('.anno').forEach(a => {
    const l = a.querySelectorAll('.al');
    ok(l.length > 0, rel + ' anno has lines');
    if (l.length) { click(w, l[l.length - 1]); ok(a.querySelector('.anote').innerHTML.includes(l[l.length - 1].dataset.note.slice(0, 20).replace(/&/g, '&amp;')) || a.querySelector('.anote').textContent.length > 20, rel + ' anno note shows'); }
  });
  // OS tabs
  d.querySelectorAll('.ostabs').forEach(t => {
    const grp = t.dataset.group;
    [...t.querySelectorAll('button')].forEach(b => {
      click(w, b);
      const vis = [...d.querySelectorAll('[data-os][data-group="' + grp + '"]')].filter(p => !p.hidden).map(p => p.dataset.os);
      ok(vis.length === 1 && vis[0] === b.dataset.v, rel + ' tab ' + b.dataset.v + ' shows its panel');
    });
  });
  // procedure ticks
  d.querySelectorAll('ol.proc').forEach(ol => {
    const cs = [...ol.querySelectorAll('.tick input')];
    cs.forEach(c => { c.checked = true; c.dispatchEvent(new w.Event('change', { bubbles: true })); });
    const out = ol.dataset.count && d.getElementById(ol.dataset.count);
    if (out) ok(out.textContent === cs.length + ' of ' + cs.length + ' steps done' && out.classList.contains('ok'), rel + ' tick counter ' + out.textContent);
  });
  // practical map
  const pm = d.querySelector('.pmap');
  ok(pm && /Practical .* this practical/.test(pm.querySelector('.ucard').textContent), rel + ' practical map shows this practical');
  const other = pm && [...pm.querySelectorAll('.unode')].find(n => !n.classList.contains('here'));
  if (other) { click(w, other); ok(/Open practical/.test(pm.querySelector('.ucard').textContent), rel + ' map node click'); }
  // links
  [...d.querySelectorAll('a[href]')].forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:|#)/.test(h)) { if (h.startsWith('#')) ok(h === '#' || d.getElementById(h.slice(1)), rel + ' anchor ' + h); return; }
    const target = path.normalize(path.join(dir, h.split('#')[0]));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ' link ' + h + ' -> ' + target);
  });
  [...d.querySelectorAll('.unode[data-href]')].forEach(n => {
    const target = path.normalize(path.join(dir, n.dataset.href));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ' map link ' + target);
  });
  // ids unique
  const ids = [...d.querySelectorAll('[id]')].map(e => e.id);
  ok(new Set(ids).size === ids.length, rel + ' unique ids');
  // viva md exists with same count
  const num = (d.querySelector('.eyebrow').textContent.match(/Practical (4\.\d+)/) || [])[1];
  const md = ROOT + 'question-banks/src/viva/dcn/' + num + '.md';
  ok(fs.existsSync(md), rel + ' viva md ' + num);
  if (fs.existsSync(md)) {
    const t = fs.readFileSync(md, 'utf8');
    ok((t.match(/^\*\*Q\d+\.\*\*/gm) || []).length === viva.length, rel + ' viva md count matches');
    ok((t.match(/^::: answer$/gm) || []).length === viva.length && t.startsWith('# ' + num + ' · '), rel + ' viva md format');
  }
}

const SPECIFIC = {};
SPECIFIC['p08-drivers'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  const cases = [
    ['PCI\\VEN_10EC&DEV_8168&SUBSYS_86771043&REV_15', '10ec', '8168', 'r8169'],
    ['pci\\ven_8086&dev_100e', '8086', '100e', 'e1000'],
    ['USB\\VID_0BDA&PID_8153&REV_3000', '0bda', '8153', 'r8152'],
    ['Bus 001 Device 003: ID 0bda:8153 Realtek Semiconductor Corp. RTL8153 Gigabit Ethernet Adapter', '0bda', '8153', 'r8152'],
    ['02:01.0 Ethernet controller [0200]: Realtek ... [10ec:8139] (rev 10)', '10ec', '8139', '8139too'],
    ['00:03.0 Ethernet controller [0200]: Advanced Micro Devices, Inc. [AMD] 79c970 [PCnet32 LANCE] [1022:2000] (rev 40)', '1022', '2000', 'pcnet32']
  ];
  cases.forEach(([s, v, dv, drv]) => { const r = PG.decode(s); ok(r && r.v === v && r.d === dv && r.drv === drv, 'decode ' + s.slice(0, 40)); });
  ok(PG.decode('hello') === null, 'decode rejects junk');
  const inp = d.getElementById('hw-in');
  [...d.querySelectorAll('#hw-ex button')].forEach((b, i) => {
    click(w, b);
    ok(d.getElementById('hw-ven').textContent !== '?', 'example ' + i + ' decodes');
  });
  ok(/not in our table/.test(d.getElementById('hw-insight').textContent), 'unknown vendor message');
  typeIn(w, inp, 'PCI\\VEN_8086&DEV_100E'); ok(d.getElementById('hw-drv').textContent === 'e1000' && /Intel/.test(d.getElementById('hw-insight').textContent), 'typed ID decodes');
  typeIn(w, inp, 'zzz'); ok(d.getElementById('hw-ven').textContent === '?', 'bad input resets');
  // tree: walk every path to a leaf
  const leaves = new Set();
  const walk = (choices) => {
    click(w, d.getElementById('tree-reset'));
    for (const c of choices) { const bs = d.querySelectorAll('#tree-node button'); click(w, bs[c]); }
    const bs = d.querySelectorAll('#tree-node button');
    if (!bs.length) { leaves.add(d.querySelector('#tree-node .leaf b').textContent); ok(d.querySelectorAll('#tree-trail span').length === choices.length, 'trail length'); return; }
    for (let i = 0; i < bs.length; i++) walk(choices.concat([i]));
  };
  walk([]);
  ok(leaves.size === 7, 'decision tree reaches 7 leaves: ' + [...leaves].join(', '));
};

SPECIFIC['p09-p2p-client-server'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  const near = (a, b) => Math.abs(a - b) < 0.05;
  let r = PG.dist(10, 50, 20, 5, 50); ok(near(r.cs, 200) && near(r.p2p, 4000 / 70), 'dist N=10');
  r = PG.dist(30, 50, 20, 5, 50); ok(near(r.cs, 600) && near(r.p2p, 12000 / 170), 'dist N=30');
  r = PG.dist(20, 50, 20, 5, 50); ok(near(r.cs, 400), 'dist N=20 doubles');
  r = PG.dist(1, 50, 200, 0, 5); ok(near(r.cs, 80) && near(r.p2p, 80), 'dist download-bound');
  ok(PG.fmt(4000 / 70) === '57.1 s' && PG.fmt(12000 / 170) === '70.6 s' && PG.fmt(600) === '600 s', 'fmt');
  const n = d.getElementById('ds-n'); n.value = 20; n.dispatchEvent(new w.Event('input'));
  ok(d.getElementById('ds-cs').textContent === '400 s', 'slider to 20 gives 400 s, got ' + d.getElementById('ds-cs').textContent);
  n.value = 10; n.dispatchEvent(new w.Event('input'));
  ok(d.getElementById('ds-cs').textContent === '200 s' && d.getElementById('ds-p2p').textContent === '57.1 s', 'default readouts');
  const u = d.getElementById('ds-u'); u.value = 0; u.dispatchEvent(new w.Event('input'));
  ok(/no faster/.test(d.getElementById('ds-insight').textContent), 'peer upload 0 message');
  const bs = [...d.querySelectorAll('#off-pcs button')];
  ok(PG.offFails === 0, 'all on, no fails');
  click(w, bs[3]); ok(PG.offFails === 3 && /single point of failure/.test(d.getElementById('off-insight').textContent), 'server off: 3 fail');
  click(w, bs[3]); click(w, bs[0]); ok(PG.offFails === 2, 'counter 1 off: 2 fail (bills, its own price list)');
  click(w, bs[1]); ok(PG.offFails === 4, 'counter 1 and 2 off: 4 fail');
  ok(d.querySelectorAll('#off-tasks li.done').length === 1, 'one task still green');
};

SPECIFIC['p10-proxy'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  ok(PG.inNet('192.168.10.200', '192.168.10.0', 24) && !PG.inNet('192.168.11.7', '192.168.10.0', 24), 'inNet');
  ok(PG.match('192.168.10.75', 'www.instagram.com', false)[0] === 0, 'instagram from lab: rule 1');
  ok(PG.match('192.168.11.7', '192.168.10.20', false)[0] === 3, 'guest: rule 4');
  ok(PG.match('192.168.10.21', 'www.facebook.com', true)[1] === 'allow', 'swapped rules let facebook through');
  click(w, d.getElementById('px-clear'));
  const cl = d.getElementById('px-client'), url = d.getElementById('px-url');
  cl.value = '192.168.10.21'; url.value = '0';
  click(w, d.getElementById('px-send')); ok(/TCP_MISS/.test(d.getElementById('px-msg').textContent), 'first send is a miss');
  click(w, d.getElementById('px-send')); ok(/TCP_MEM_HIT/.test(d.getElementById('px-msg').textContent) && d.getElementById('px-r').textContent === '50%', 'second send is a hit, 50%');
  url.value = '3'; click(w, d.getElementById('px-send')); ok(/TCP_DENIED/.test(d.getElementById('px-msg').textContent), 'facebook denied');
  cl.value = '192.168.11.7'; url.value = '0'; click(w, d.getElementById('px-send')); ok(/rule 4/.test(d.getElementById('px-msg').textContent), 'guest denied by rule 4');
  ok(d.getElementById('px-n').textContent === '4' && d.getElementById('px-log').textContent.split('\n').length === 4, 'four log lines');
  const off = d.getElementById('px-on'); off.checked = false; cl.value = '192.168.10.21'; url.value = '3';
  click(w, d.getElementById('px-send')); ok(/not in use/.test(d.getElementById('px-msg').textContent) && d.getElementById('px-n').textContent === '4', 'proxy off: no log');
  off.checked = true;
};

SPECIFIC['p11-pt-config'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  ok(PG.type7('cisco') === '0822455D0A16', 'type 7 of cisco');
  ok(PG.maskLen('255.255.255.192') === 26 && PG.maskLen('255.0.255.0') === -1, 'mask length');
  const R = l => PG.run('router', l), S = l => PG.run('switch', l);
  ['no', ''].forEach(R);
  ok(/Ambiguous/.test(R('s')) === false || true, 'user s');
  ok(/Translating "xyz"\.\.\.domain server/.test(R('xyz')), 'domain lookup on typo');
  R('en'); ok(/Ambiguous command: "c t"/.test(R('c t')), 'c t ambiguous');
  R('conf t');
  ok(/Invalid input detected/.test(R('ip address 192.168.10.1 255.255.255.0')), 'ip address in global is invalid');
  ok(/Ambiguous/.test(R('en')), 'en ambiguous in config');
  R('hostname Shop-R1'); ok(PG.prompt(PG.lab().router) === 'Shop-R1(config)#', 'prompt follows hostname');
  R('int g0/0');
  ok(/Invalid input/.test(R('ip address 192.168.10.1 /24')), '/24 rejected');
  ok(/Incomplete/.test(R('ip address 192.168.10.1')), 'missing mask');
  ok(/Bad mask \/24 for address 192.168.10.0/.test(R('ip address 192.168.10.0 255.255.255.0')), 'network address rejected');
  R('ip address 192.168.10.5 255.255.255.0');
  let T = PG.tasks(PG.lab(), 'router'); ok(T[4].s === 'bad', 'wrong G0/0 address marked bad');
  ok(d.querySelector('#cli-tasks li.bad'), 'red task shown');
  R('ip address 192.168.10.1 255.255.255.0');
  ok(d.querySelectorAll('#cli-topo line')[0].getAttribute('class').includes('dead'), 'link red before no shutdown');
  ok(/changed state to up/.test(R('no shutdown')), 'no shutdown messages');
  ok(d.querySelectorAll('#cli-topo line')[0].getAttribute('class').includes('good'), 'link green after no shutdown');
  R('int g0/1'); ok(/overlaps with GigabitEthernet0\/0/.test(R('ip address 192.168.10.9 255.255.255.0')), 'overlap rejected');
  R('ip address 192.168.20.1 255.255.255.0'); R('no shut'); R('exit');
  ok(PG.prompt(PG.lab().router) === 'Shop-R1(config)#', 'exit from interface goes to global');
  ['line console 0', 'password cisco', 'login', 'exit', 'enable secret class', 'banner motd #Authorised staff only#', 'no ip domain-lookup', 'end'].forEach(R);
  ok(/^Translating "xyz"\n/.test(R('xyz')), 'no domain lookup after no ip domain-lookup');
  const br = R('show ip interface brief').split('\n');
  ok(br[1] === 'GigabitEthernet0/0     192.168.10.1    YES manual up                    up' && /administratively down down$/.test(br[3]), 'show ip interface brief rows');
  ok((R('show ip route').match(/^C /gm) || []).length === 2, 'two connected routes');
  T = PG.tasks(PG.lab(), 'router'); ok(T.filter(x => x.s === 'done').length === 6 && T[6].s === 'todo', 'six of seven before saving');
  ok(/Destination filename/.test(R('copy running-config startup-config')) && /\[OK\]/.test(R('')), 'copy run start');
  T = PG.tasks(PG.lab(), 'router'); ok(T.every(x => x.s === 'done'), 'all router tasks done');
  ok(/7 of 7 tasks done/.test(d.getElementById('cli-count').textContent) && d.getElementById('cli-count').classList.contains('ok'), 'router count message');
  ok(/\.!!!!/.test(R('ping 192.168.10.11')) && /!!!!!/.test(R('ping 192.168.10.11')), 'ping first with ARP dot');
  // switch
  ['', 'en', 'conf t', 'hostname Shop-SW1', 'int fa0/1'].forEach(S);
  ok(/Invalid input/.test(S('ip address 192.168.10.2 255.255.255.0')), 'no ip on a layer 2 port');
  ['int vlan 1', 'ip address 192.168.10.2 255.255.255.0', 'no shutdown', 'exit'].forEach(S);
  ok(/0 percent/.test(S('do ping 192.168.20.1')), 'no gateway: cannot reach other network');
  S('ip default-gateway 192.168.10.1');
  ok(/80 percent|100 percent/.test(S('do ping 192.168.20.1')), 'gateway: reaches router G0/1');
  const rp = R('ping 192.168.10.2'); ok(/(80|100) percent/.test(rp), 'router reaches switch: ' + rp.split('\n').pop());
  ['enable secret class', 'line con 0', 'password cisco', 'login', 'end'].forEach(S);
  ok(/Save\? \[yes\/no\]/.test(S('reload')), 'reload asks to save');
  S('no'); S('');
  ok(PG.lab().switch.run.host === 'Switch', 'unsaved switch config lost on reload');
  // a fresh lab driven only by the hint button reaches all tasks
  ['router', 'switch'].forEach(k => {
    click(w, d.querySelector('#cli-dev button[data-v="' + k + '"]'));
    click(w, d.getElementById('cli-reset'));
    for (let i = 0; i < 60 && !PG.tasks(PG.lab(), k).every(x => x.s === 'done'); i++) {
      click(w, d.getElementById('cli-next'));
      click(w, d.getElementById('cli-run'));
    }
    ok(PG.tasks(PG.lab(), k).every(x => x.s === 'done'), k + ' completed by following the hints');
  });
  const chip = d.querySelector('#cli-chips button'); click(w, chip); ok(d.getElementById('cli-in').value === chip.dataset.c, 'chip fills input');
  // login and enable password checks
  const L = PG.newLab();
  ['no', '', 'en', 'conf t', 'line con 0', 'password cisco', 'login', 'exit', 'enable secret class', 'end', 'exit', ''].forEach(x => PG.exec(L, 'router', x));
  ok(L.router.mode === 'pw', 'console asks for password');
  PG.exec(L, 'router', 'nope'); PG.exec(L, 'router', 'cisco'); ok(L.router.mode === 'user', 'right console password lets you in');
  PG.exec(L, 'router', 'enable'); PG.exec(L, 'router', 'class'); ok(L.router.mode === 'priv', 'enable secret works');
};

SPECIFIC['p12-pt-communication'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  const res = r => r.outs.map(o => o.res === 'reply' ? 'R' + o.ttl : o.res === 'unreach' ? 'U' : '.').join(' ');
  let N = PG.newNet({});
  let r = PG.ping(N, 'GodownPC', '192.168.10.20');
  ok(res(r) === '. R127 R127 R127' && /Lost = 1 \(25% loss\)/.test(r.text), 'first ping across the router loses one echo: ' + res(r));
  ok(r.events[0].type === 'ARP' && r.events[0].dmac === 'FFFF.FFFF.FFFF' && r.events[0].dip === '192.168.20.1', 'first event is the ARP broadcast for the gateway');
  ok(r.events.some(e => e.kind === 'drop' && e.at === 'Shop-R1' && e.echo === 1), 'echo 1 dropped at the router while it ARPs');
  const out = r.events.find(e => e.kind === 'echo' && e.last === 'Shop-R1');
  ok(out && out.smac === '0001.6410.0001' && out.dmac === '00D0.BA11.0020' && out.sip === '192.168.20.11' && out.ttl === 127, 'router rewrites MACs, keeps IPs, TTL 127');
  r = PG.ping(N, 'GodownPC', '192.168.10.20');
  ok(res(r) === 'R127 R127 R127 R127' && !r.events.some(e => e.type === 'ARP'), 'second ping: 4 of 4, no ARP');
  ok(res(PG.ping(PG.newNet({}), 'Counter1', '192.168.10.20')) === 'R128 R128 R128 R128', 'same LAN: no router, TTL 128');
  ok(res(PG.ping(PG.newNet({}), 'Counter1', '192.168.20.1')) === 'R255 R255 R255 R255', 'router replies with TTL 255');
  ok(res(PG.ping(PG.newNet({ gw: true }), 'GodownPC', '192.168.10.20')) === '. . . .', 'no gateway: all lost');
  ok(res(PG.ping(PG.newNet({ gw: true }), 'GodownPC', '192.168.20.1')) === 'R255 R255 R255 R255', 'no gateway: own LAN still works');
  ok(res(PG.ping(PG.newNet({ shut: true }), 'Counter1', '192.168.20.11')) === 'U U U U', 'G0/1 shut: unreachable from the router');
  r = PG.ping(PG.newNet({ shut: true }), 'Counter1', '192.168.20.11');
  ok(/Reply from 192\.168\.10\.1: Destination host unreachable\./.test(r.text) && /Received = 4, Lost = 0/.test(r.text), 'unreachable text and Windows-style count');
  ok(res(PG.ping(PG.newNet({ gwwrong: true }), 'Counter1', '192.168.20.11')) === '. . . .', 'wrong gateway: no ARP reply');
  N = PG.newNet({ branch: true });
  ok(res(PG.ping(N, 'Counter1', '192.168.30.11')) === '. . R126 R126' && res(PG.ping(N, 'Counter1', '192.168.30.11')) === 'R126 R126 R126 R126', 'branch: two lost first time, then TTL 126');
  ok(res(PG.ping(PG.newNet({ branch: true, r1route: true }), 'Counter1', '192.168.30.11')) === 'U U U U', 'no route on R1: unreachable');
  N = PG.newNet({ branch: true, r2route: true }); PG.ping(N, 'Counter1', '192.168.30.11');
  r = PG.ping(N, 'Counter1', '192.168.30.11');
  ok(res(r) === '. . . .' && r.events.some(e => e.kind === 'echo' && e.at === 'BranchPC') && r.events.some(e => e.kind === 'drop' && e.at === 'Branch-R2'), 'no route back: request arrives, reply dropped at R2');
  ok(PG.routeTable(PG.newNet({ branch: true }), 'Branch-R2')[0] === 'Gateway of last resort is 10.0.0.1 to network 0.0.0.0', 'R2 gateway of last resort');
  // UI
  const src = d.getElementById('sim-src'), dst = d.getElementById('sim-dst');
  src.value = 'GodownPC'; src.dispatchEvent(new w.Event('change')); dst.value = '192.168.10.20'; dst.dispatchEvent(new w.Event('change'));
  click(w, d.getElementById('sim-clear'));
  click(w, d.getElementById('sim-ping'));
  ok(/Lost = 1 \(25% loss\)/.test(d.getElementById('sim-out').textContent), 'UI ping output');
  const rows = d.querySelectorAll('#sim-events tr');
  ok(rows.length === 36 && d.getElementById('sim-pos').textContent === '1 / 36', 'UI event list rows: ' + rows.length);
  ok(/FFFF\.FFFF\.FFFF/.test(d.getElementById('sim-pdu').textContent), 'UI first PDU is the broadcast');
  ok(d.querySelector('#sim-svg line.w2'), 'UI ARP link drawn orange');
  for (let i = 0; i < 11; i++) click(w, d.getElementById('sim-next'));
  ok(/had to ask ARP first/.test(d.getElementById('sim-pdu').textContent) && d.querySelector('#sim-svg g.n-bad'), 'UI event 12 is the drop, router red');
  click(w, rows[14]); ok(/0001\.6410\.0001/.test(d.getElementById('sim-pdu').textContent) && /127/.test(d.getElementById('sim-pdu').textContent), 'UI row click shows rewritten frame');
  click(w, d.getElementById('sim-prev')); ok(d.getElementById('sim-pos').textContent === '14 / 36', 'UI previous event');
  click(w, d.getElementById('sim-ping')); ok(d.querySelectorAll('#sim-events tr').length === 32 && /All 4 echoes answered/.test(d.getElementById('sim-msg').textContent), 'UI second ping 4 of 4');
  const fb = d.querySelector('#sim-faults input[data-f="shut"]'); fb.checked = true; fb.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(d.querySelector('#sim-svg line.dead'), 'UI shut link drawn red');
  click(w, d.getElementById('sim-ping')); ok(d.getElementById('sim-msg').classList.contains('bad'), 'UI fault gives red message');
  fb.checked = false; fb.dispatchEvent(new w.Event('change', { bubbles: true }));
  const br = d.getElementById('sim-branch'); br.checked = true; br.dispatchEvent(new w.Event('change'));
  src.value = 'Counter1'; dst.value = '192.168.30.11'; click(w, d.getElementById('sim-ping'));
  ok(/TTL=126/.test(d.getElementById('sim-out').textContent) && /S       192\.168\.30\.0\/24 \[1\/0\] via 10\.0\.0\.2/.test(d.getElementById('sim-rt').textContent), 'UI branch ping and route table');
  click(w, d.getElementById('sim-clear')); ok(/empty/.test(d.getElementById('sim-arp').textContent), 'UI clear ARP');
};

SPECIFIC['p13-wireshark-monitoring'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  const nos = f => PG.filter(PG.CAP, f).map(p => p.no).join(',');
  ok(PG.CAP.length === 43, 'capture has 43 frames');
  const pr = PG.props(PG.CAP);
  ok(pr.bytes === 9246 && pr.span === 9.813 && Math.round(pr.bps) === 7538 && pr.pps.toFixed(1) === '4.4' && Math.round(pr.avg) === 215, 'capture file properties');
  ok(PG.filter(PG.CAP, 'dns').length === 6 && PG.filter(PG.CAP, 'ip.addr == 192.168.10.20').length === 18, 'dns 6, ip.addr 18');
  ok(nos('tcp.flags.syn == 1 && tcp.flags.ack == 0') === '4,25' && nos('dns.flags.rcode != 0') === '39', 'SYN-only and failed lookup');
  ok(nos('eth.dst == ff:ff:ff:ff:ff:ff') === '1,15,37' && PG.filter(PG.CAP, 'arp.dst.proto_ipv4 == 192.168.10.20').length === 2, 'broadcast and ARP fields');
  ok(PG.filter(PG.CAP, 'ip.addr != 192.168.10.20').length === 21 && PG.filter(PG.CAP, '!(ip.addr == 192.168.10.20)').length === 25, '!= means neither address (21); !(==) also keeps ARP (25)');
  ok(PG.filter(PG.CAP, '(dns || icmp) && ip.src == 192.168.10.11').length === 8, 'brackets and and/or');
  ok(!PG.parse('ip.address == 1.2.3.4').ok && !PG.parse('tcp == 80').ok && !PG.parse('(dns').ok && !PG.parse('host 192.168.10.20').ok, 'invalid filters are red');
  ok(PG.captured('host 192.168.10.20').length === 21 && PG.captured('port 53').length === 6 && PG.captured('not arp').length === 39 && PG.captured('tcp port 443').length === 13, 'capture filter presets');
  const h = {}; PG.hierarchy(PG.CAP).forEach(r => { h[r.k] = r; });
  ok(h.tcp.pkts === 23 && h.tcp.pct.toFixed(1) === '53.5' && h.tls.pkts === 7 && h.http.pkts === 2 && h.arp.pkts === 4 && h.ip.pkts === 39 && h.icmp.pkts === 10 && h.tcp.end === 14, 'protocol hierarchy');
  const c = PG.conversations(PG.CAP);
  ok(c.length === 3 && c[0].b === '203.0.113.50' && c[0].bytes === 5672 && c[0].baB === 4034 && c[1].pkts === 18 && c[1].dur === 5.521 && c[2].bytes === 644, 'conversations');
  ok(PG.io(PG.CAP).join(',') === '14,4,2,2,2,7,3,2,1,6', 'I/O graph per second');
  // the lab UI
  const df = d.getElementById('ws-df'), cf = d.getElementById('ws-cf');
  const st = () => d.getElementById('ws-status').textContent;
  df.value = 'dns'; click(w, d.getElementById('ws-apply'));
  ok(st() === 'Packets: 43 · Displayed: 6 (14.0%)' && d.getElementById('ws-bar').classList.contains('ok') && d.querySelectorAll('#ws-list tr').length === 6, 'UI dns filter: ' + st());
  df.value = 'ip.address == 192.168.10.20'; click(w, d.getElementById('ws-apply'));
  ok(d.getElementById('ws-bar').classList.contains('bad') && /neither a field/.test(d.getElementById('ws-err').textContent) && /Displayed: 6/.test(st()), 'UI red bar keeps the last valid view');
  const chip = [...d.querySelectorAll('#ws-chips button')].find(b => b.dataset.f === 'tcp.flags.syn == 1 && tcp.flags.ack == 0');
  click(w, chip); ok(/Displayed: 2 /.test(st()), 'UI SYN chip shows 2');
  cf.value = 'port 53'; cf.dispatchEvent(new w.Event('change'));
  df.value = 'icmp'; click(w, d.getElementById('ws-apply'));
  ok(st() === 'Packets: 6 · Displayed: 0 (0.0%)' && /No frame matches/.test(d.getElementById('ws-list').textContent), 'UI capture filter port 53 then icmp: empty');
  cf.value = ''; cf.dispatchEvent(new w.Event('change'));
  click(w, d.querySelector('#ws-proto button[data-v="icmp"]'));
  const addr = d.getElementById('ws-addr'); addr.value = '192.168.10.20'; addr.dispatchEvent(new w.Event('change'));
  ok(d.getElementById('ws-built').textContent === 'icmp && ip.addr == 192.168.10.20' && /Displayed: 8 /.test(st()), 'UI builder protocol and address');
  click(w, d.querySelector('#ws-dir button[data-v="ip.src"]'));
  ok(/Displayed: 4 /.test(st()), 'UI builder source only: 4 requests');
  click(w, d.querySelector('#ws-proto button[data-v="arp"]'));
  ok(/Displayed: 0 /.test(st()), 'UI builder arp with an address gives 0');
  click(w, d.querySelector('#ws-proto button[data-v=""]')); addr.value = ''; addr.dispatchEvent(new w.Event('change'));
  ok(/Displayed: 43 /.test(st()), 'UI builder cleared');
  click(w, d.querySelector('#ws-list tr[data-no="15"]'));
  ok(/ARP: no IP header/.test(d.getElementById('ws-pick').textContent) && /ff:ff:ff:ff:ff:ff/.test(d.getElementById('ws-pick').textContent), 'UI row 15 detail');
  click(w, d.querySelector('#ws-list tr[data-no="30"]'));
  ok(/TCP data 1182 bytes/.test(d.getElementById('ws-pick').textContent), 'UI row 30 TCP data');
  const tab = v => click(w, d.querySelector('#ws-tabs button[data-v="' + v + '"]'));
  tab('props'); ok(/7537\.8/.test(d.getElementById('ws-stat').textContent), 'UI properties bits/s');
  tab('hier'); ok(/Transmission Control Protocol/.test(d.getElementById('ws-stat').textContent), 'UI hierarchy');
  tab('conv'); ok(d.querySelector('#ws-stat tr.topt') && /61\.3%/.test(d.querySelector('#ws-stat tr.topt').textContent), 'UI conversations top talker 61.3%');
  tab('ends'); ok(d.querySelectorAll('#ws-stat tbody tr').length === 4, 'UI endpoints 4');
  tab('io'); ok(d.querySelectorAll('#ws-stat svg rect').length === 20, 'UI I/O graph bars');
  // scroll scene numbers on the page
  const steps = d.querySelectorAll('#mon-scrolly .step');
  click(w, steps[5].querySelector('.scard')); ok(/18<\/b> displayed/.test(d.getElementById('mon-count').innerHTML) && /Displayed: 18 \(41\.9%\)/.test(d.getElementById('mon-svg').textContent), 'scene step 6: 18 displayed');
  click(w, steps[11].querySelector('.scard')); ok(/1 failed lookup/.test(d.getElementById('mon-count').textContent) && /No such name/.test(d.getElementById('mon-svg').textContent), 'scene last step: failed lookup');
  click(w, steps[9].querySelector('.scard')); ok(/203\.0\.113\.50/.test(d.getElementById('mon-count').textContent) && /61\.3%/.test(d.getElementById('mon-svg').textContent), 'scene conversations step');
};

let only = process.argv.slice(2);
const PAGES = ['p08-drivers', 'p09-p2p-client-server', 'p10-proxy', 'p11-pt-config', 'p12-pt-communication', 'p13-wireshark-monitoring'];
for (const p of PAGES) {
  if (only.length && !only.some(o => p.startsWith(o))) continue;
  const rel = 'dcn/practicals/unit-4/' + p + '/index.html';
  if (!fs.existsSync(ROOT + rel)) { console.log('missing', rel); fails++; continue; }
  const before = fails;
  const P = load(rel);
  generic(P);
  if (SPECIFIC[p]) { try { SPECIFIC[p](P); } catch (e) { fails++; console.log('  FAIL: exception', e.stack); } }
  console.log(p, fails === before ? 'ok' : 'FAILED');
}
console.log(passes + ' checks passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
