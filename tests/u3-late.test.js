/* Tests for practicals 3.11, 3.12, 3.13 and 3.14 after the Dec 18 beginner rework (scope u3-late).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/u3-late.test.js
   Loads each page in jsdom with core.js, path.js, steps.js and page.js, then checks the step guides,
   every picture, the C code blocks, links, and that the older interactive parts still work. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
const PR = ROOT + 'dcn/practicals/unit-3/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

function load(folder) {
  const html = fs.readFileSync(PR + folder + '/index.html', 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/dcn/practicals/unit-3/' + folder + '/index.html', virtualConsole: vc });
  const w = dom.window;
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
  w.onerror = m => { errors.push(String(m)); };
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', 'assets/js/steps.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.eval(fs.readFileSync(PR + folder + '/page.js', 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  const d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  return { w, d, $, $$, click, setVal, errors, html };
}

/* checks for every page */
function common(P, name, want) {
  const { w, d, $, $$, click, errors, html } = P;
  ok(errors.length === 0, name + ': script errors: ' + errors.join(' | '));
  ok($$('h1').length === 1, name + ': exactly one h1');
  ok($('.topbar') !== null, name + ': top bar built');
  // moved to the private teacher area (Dec 20, 2026): ok($('#flow-table table') !== null, name + ': teacher flow table built');
  ok(/steps\.css\?v=2/.test(html) && /steps\.js\?v=1/.test(html), name + ': steps.css and steps.js loaded');
  /* stages */
  const parts = $$('section.part.tp');
  ok(parts.length === want.stages, name + ': ' + want.stages + ' stages (' + parts.length + ')');
  const nums = parts.map(p => +(/Stage (\d+)/.exec(p.querySelector('.part-num').textContent) || [0, 0])[1]);
  ok(nums.every((n, i) => n === i + 1), name + ': stage numbers in order: ' + nums.join(','));
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote') !== null, name + ': teacher note in ' + p.id));
  want.ids.forEach(id => ok(d.getElementById(id), name + ': id present: ' + id));
  const ids = $$('[id]').map(e => e.id);
  ok(new Set(ids).size === ids.length, name + ': every id unique (' + ids.filter((x, i) => ids.indexOf(x) !== i).join(',') + ')');
  $$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), name + ': lpath target exists: ' + a.getAttribute('href')));
  ok($$('.lpath a').length === parts.length, name + ': one lpath link per stage');
  /* text rules */
  ok(!/gradient/i.test(html), name + ': no gradient');
  ok(!/[\u2014\u2013]/.test(html), name + ': no em or en dashes');
  ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), name + ': no emoji');
  /* key words, definitions, guesses, reveals, answer boxes */
  $$('.kcard').forEach(k => { click(k); ok(k.getAttribute('aria-pressed') === 'true', name + ': kcard flips'); });
  ok($$('.defn').length >= 4, name + ': definition boxes');
  $$('.defn').forEach(df => ok(df.querySelectorAll('.check').length >= 2, name + ': 2+ checks in ' + df.id));
  $$('.guess').forEach(g => { const r = g.querySelector('[data-right="1"]'); ok(!!r, name + ': guess has right answer ' + g.id); if (r) { click(r); ok(g.querySelector('.gfb').classList.contains('show'), name + ': guess feedback ' + g.id); } });
  $$('.reveal').forEach(b => click(b));
  ok($$('.ans.show').length === $$('.reveal').length, name + ': every reveal opens its answer');
  const viva = $$('#s-viva .eq');
  ok(viva.length >= 8 && viva.length <= 12, name + ': 8 to 12 viva questions (' + viva.length + ')');
  $$('.ans-in').forEach(a => {
    const inp = a.querySelector('input'); inp.value = a.dataset.ans.split('|')[0]; click(a.querySelector('button.check'));
    ok(a.querySelector('.fb').classList.contains('ok'), name + ': answer box accepts ' + a.dataset.ans);
  });
  $$('.wex[data-reveal]').forEach(wx => { const b = wx.querySelector('.btn'); const n = wx.querySelectorAll('li').length; for (let i = 1; i < n; i++) click(b); ok(wx.querySelectorAll('li.hidden').length === 0, name + ': watch-me example reveals all steps'); });
  ok($('#rec-text') && $('#rec-text').textContent.length > 200, name + ': record template');
  /* step guides */
  const lists = $$('ol.howto');
  ok(lists.length >= want.lists, name + ': at least ' + want.lists + ' step lists (' + lists.length + ')');
  const keys = lists.map(o => o.dataset.key);
  ok(keys.every(Boolean) && new Set(keys).size === keys.length, name + ': every data-key present and unique');
  let nSteps = 0, nPics = 0;
  lists.forEach(ol => {
    const lis = [...ol.children].filter(li => li.tagName === 'LI');
    ok(lis.length >= 3 && lis.length <= 20, name + ' ' + ol.dataset.key + ': 3 to 20 steps (' + lis.length + ')');
    lis.forEach((li, i) => {
      nSteps++;
      const tag = name + ' ' + ol.dataset.key + ' step ' + (i + 1);
      ok(li.querySelectorAll(':scope > .do').length === 1, tag + ': one .do');
      ok(li.querySelector(':scope > .see'), tag + ': has .see');
      ok(li.querySelector(':scope > .why'), tag + ': has .why');
      ok(li.querySelector('.st-done input'), tag + ': has a done tick');
      if (li.querySelector('figure.shot')) nPics++;
      const doTxt = li.querySelector('.do').textContent;
      ok(!/Automatic/.test(doTxt), tag + ': never tells students to use the Automatic cable');
    });
    const head = ol.previousElementSibling;
    ok(head && head.classList.contains('howto-head'), name + ' ' + ol.dataset.key + ': progress bar added');
  });
  ok(nPics / nSteps >= 0.5, name + ': pictures on most steps: ' + nPics + ' of ' + nSteps);
  {
    const ol = lists[0];
    const cb = ol.querySelector('li .st-done input');
    cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
    ok(/^1 of \d+ steps done$/.test(ol.previousElementSibling.querySelector('.howto-count').textContent), name + ': ticking a step counts it');
  }
  /* pictures */
  const shots = $$('figure.shot');
  shots.forEach((f, i) => {
    let j = null; try { j = JSON.parse(f.querySelector('script[type="application/json"]').textContent); } catch (e) { j = null; }
    ok(j !== null, name + ': picture ' + i + ' JSON parses');
    ok(f.querySelector('figcaption') && !/^\s*Drawing, simplified/.test(f.querySelector('figcaption').textContent), name + ': picture ' + i + ' caption has no doubled label (CSS adds it)');
    if (!j) return;
    if (j.models) ok(j.models.indexOf('Automatic') < 0, name + ': picture ' + i + ' does not show the Automatic cable');
    const t = j.kind === 'topo' ? j : j.topo;
    if (t && t.nodes) {
      t.nodes.forEach(n => ok(n.x >= 25 && n.x <= (t.w || 360) - 25 && n.y >= 25 && n.y <= (t.h || 200) - 25, name + ': picture ' + i + ': ' + n.id + ' inside the frame'));
      for (let a = 0; a < t.nodes.length; a++) for (let b = a + 1; b < t.nodes.length; b++) ok(Math.hypot(t.nodes[a].x - t.nodes[b].x, t.nodes[a].y - t.nodes[b].y) >= 70, name + ': picture ' + i + ': ' + t.nodes[a].id + ' and ' + t.nodes[b].id + ' 70 apart');
      (t.links || []).forEach(l => ok(t.nodes.some(n => n.id === l.a) && t.nodes.some(n => n.id === l.b), name + ': picture ' + i + ': link ends exist'));
    }
  });
  ok($$('.shot-in').length === shots.length, name + ': every picture drawn: ' + $$('.shot-in').length + ' of ' + shots.length);
  ok(!/could not be drawn/.test(d.body.textContent), name + ': no picture failed to draw');
  ok($$('pre.type .cpy').length === $$('pre.type').length, name + ': copy button on every Type this block');
  /* links inside the site */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:)/.test(h)) return;
    if (h[0] === '#') { ok(d.getElementById(h.slice(1)), name + ': in-page link target ' + h); return; }
    const [file, hash] = h.split('#');
    let target = path.resolve(PR + name, file);
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
    const planned = /lecture-(0[1-9]|1[0-6])\.html$/.test(target) || /dcn\/(practicals\/)?index\.html$/.test(target) || target === ROOT + 'index.html';
    ok(fs.existsSync(target) || planned, name + ': link target exists or is planned: ' + h);
    const plannedAnchor = /p15-linux-install\/#s-(vbox|ubuntu)$|p16-wireshark\/#s-install$/.test(h); /* BUILD-GUIDE 13.7, another builder's page */
    if (hash && !plannedAnchor && fs.existsSync(target) && target.endsWith('.html')) ok(fs.readFileSync(target, 'utf8').indexOf('id="' + hash + '"') >= 0, name + ': anchor exists: ' + h);
  });
  /* scroll scenes still work both ways */
  $$('.scrolly').forEach(sc => {
    const steps = [...sc.querySelectorAll('.step')];
    const seen = [];
    const norm = h => h.replace(/ class=""/g, '').replace(/ style=""/g, '').length;
    steps.forEach((s, i) => { click(s.querySelector('.scard')); seen.push(sc.querySelector('.count').innerHTML + '|' + norm(sc.querySelector('svg').innerHTML)); ok(s.classList.contains('on'), name + ': scene step ' + i + ' active'); });
    for (let i = steps.length - 1; i >= 0; i--) { click(steps[i].querySelector('.scard')); ok(sc.querySelector('.count').innerHTML + '|' + norm(sc.querySelector('svg').innerHTML) === seen[i], name + ': scene step ' + i + ' redraws going back'); }
  });
  return { lists, shots };
}
const pageText = P => P.d.body.textContent.replace(/\s+/g, ' ');
const sectionText = (P, id) => (P.d.getElementById(id) || { textContent: '' }).textContent.replace(/\s+/g, ' ');
const jsonOf = f => JSON.parse(f.querySelector('script[type="application/json"]').textContent);
const codeText = P => P.$$('pre.type code').map(c => c.textContent).join('\n');

/* ---------- 3.11 RS-232C and UART ---------- */
(function () {
  const name = 'p11-rs232-uart';
  const P = load(name);
  common(P, name, { stages: 13, lists: 6, ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-play', 's-solve', 's-pins', 's-null', 's-pt', 's-lab', 's-viva', 's-record', 's-next', 'd-console', 'g-console'] });
  const { $, $$, click, setVal, w } = P;
  const pt = sectionText(P, 's-pt');
  ok(/p17-packet-tracer\/#s-install/.test($('#s-pt').innerHTML), '3.11: PT stage links to 3.17 install');
  ['RS 232', 'Console', 'Terminal', 'Bits Per Second', 'Data Bits', 'Parity', 'Stop Bits', 'Flow Control', '9600', 'Router#', '104.17 µs', '960'].forEach(t => ok(pt.includes(t), '3.11 PT stage mentions ' + t));
  ok(['pt11-place', 'pt11-cable', 'pt11-term', 'pt11-talk', 'pt11-wrong', 'p11-devmgr'].every(k => $('ol.howto[data-key="' + k + '"]')), '3.11: all six step lists present');
  /* the Terminal box in the pictures always shows 9600 8 None 1 None except the wrong-speed step */
  const termShots = $$('#s-pt figure.shot').map(jsonOf).filter(j => j.kind === 'win' && j.body && j.body.some(r => r.field === 'Bits Per Second'));
  ok(termShots.length >= 7, '3.11: Terminal Configuration drawn on several steps (' + termShots.length + ')');
  termShots.forEach(j => {
    const v = {}; j.body.forEach(r => { if (r.field) v[r.field] = r.v; });
    ok((v['Bits Per Second'] === '9600' || v['Bits Per Second'] === '2400') && v['Data Bits'] === '8' && v['Parity'] === 'None' && v['Stop Bits'] === '1' && v['Flow Control'] === 'None', '3.11: Terminal drawing values ' + JSON.stringify(v));
  });
  /* the frame of A at 8N1 shown on the page */
  ok($$('#s-pt .frow .fc').map(c => c.firstChild.textContent).join('') === '0100000101', '3.11: frame of A is 0 10000010 1');
  ok($$('#s-pt .frow .fc.da').length === 8 && $$('#s-pt .frow .fc.st').length === 1 && $$('#s-pt .frow .fc.sp').length === 1, '3.11: frame cells 1 + 8 + 1');
  /* the console cable is drawn as kind console, never straight */
  const cab = $$('#s-pt figure.shot').map(jsonOf).map(j => (j.kind === 'topo' ? j : j.topo || {}).links || []).flat();
  ok(cab.length >= 2 && cab.every(l => l.kind === 'console'), '3.11: every PT cable drawn is a console cable');
  /* older interactive parts still work */
  const core = w.P311;
  ok(core.frame(0x41, 8, 'N', 1).map(c => c.b).join('') === '0100000101', '3.11: frame logic A 8N1');
  ok($('#fr-n').textContent === '10' && $('#fr-cps').textContent === '960', '3.11 lab: default 8N1 9600 readouts match the PT table');
  const pins = $$('#db9 .pinc');
  ok(pins.length === 9, '3.11: nine pins');
  click(pins[2]); ok(/TxD/.test($('#pin-card').textContent), '3.11: pin 3 is TxD');
  setVal($('#volt'), '7'); ok(/logic 0/.test($('#volt-out').textContent), '3.11: +7 V is space');
  click($('#nm-mode [data-v="nm3"]')); ok(/A sends/.test($('#nm-key').textContent), '3.11: null modem still works');
  ok(/9600/.test($('#rec-text').textContent) && /Packet Tracer/.test($('#rec-text').textContent), '3.11: record book has the PT part');
})();

/* ---------- 3.12 serial transfer ---------- */
(function () {
  const name = 'p12-serial-transfer';
  const P = load(name);
  common(P, name, { stages: 14, lists: 5, ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-play', 's-setup', 's-code', 's-run', 's-check', 's-pt', 's-solve', 's-viva', 's-record', 's-next', 'code-c', 'out-test', 'out-noise'] });
  const { $, $$, click } = P;
  const C = fs.readFileSync(PR + name + '/serial_xfer.c', 'utf8');
  ok($('#code-c').textContent === C, '3.12: code block equals the C file');
  ok(/test "<message>" \[noise\]/.test(C) && /VMIN\] = 0/.test(C), '3.12: C file has test mode and VMIN 0');
  const typed = codeText(P);
  ok(typed.includes('socat -d -d pty,raw,echo=0 pty,raw,echo=0'), '3.12: socat command in a Type this block');
  ok(typed.includes('sudo apt install socat'), '3.12: socat install command');
  ok(typed.includes('gcc -Wall -Wextra -std=c99 serial_xfer.c -o serial_xfer'), '3.12: compile command');
  ok(typed.includes('./serial_xfer test "HELLO MEERA"') && typed.includes('./serial_xfer test "HELLO MEERA" noise'), '3.12: both test-mode commands');
  ok(/\.\/serial_xfer recv \/dev\/pts\/4 9600/.test(typed) && /\.\/serial_xfer send \/dev\/pts\/3 "HELLO MEERA" 9600/.test(typed), '3.12: recv and send on the two socat ports');
  const run = sectionText(P, 's-run');
  ok(/termios\.h does not exist in Windows C compilers/.test(run), '3.12: says plainly why Linux is needed');
  ok(/p15-linux-install\/#s-ubuntu/.test($('#s-run').innerHTML) && /start-here\/#gcc-ubuntu/.test($('#s-run').innerHTML), '3.12: links to 3.15 Ubuntu and Start here gcc');
  ok(['p12-get', 'p12-test', 'p12-noise', 'p12-socat', 'p12-pt'].every(k => $('ol.howto[data-key="' + k + '"]')), '3.12: all five step lists');
  /* actual outputs on the page */
  const t = $('#out-test').textContent, n = $('#out-noise').textContent;
  ok(/MATCH, transfer correct/.test(t) && /\n0$/.test(t), '3.12: test-mode output with MATCH and exit 0');
  ok(/byte 3 became 'M'  0x4D/.test(n) && /computed 0xFF : MISMATCH/.test(n) && /\n2$/.test(n), '3.12: noise output with MISMATCH and exit 2');
  ok(/MATCH, transfer correct/.test($('#s-check').textContent), '3.12: send and receive output kept');
  ok(/9600/.test(sectionText(P, 's-pt')) && /RS 232/.test(sectionText(P, 's-pt')) && /cfsetispeed/.test(sectionText(P, 's-pt')), '3.12: PT part matches settings to open_port');
  ok(/p17-packet-tracer\/#s-install/.test($('#s-pt').innerHTML), '3.12: PT part links to 3.17 install');
  /* older simulator still works */
  click($('#x-tx [data-v="9600"]')); click($('#x-rx [data-v="9600"]'));
  ok($('#x-verdict').classList.contains('ok'), '3.12 sim: equal baud works');
  click($('#su-mode [data-v="w"]'));
  ok(/termios\.h does not exist/.test($('#su-w').textContent), '3.12: Windows pane says termios.h is missing on Windows');
})();

/* ---------- 3.13 network commands ---------- */
(function () {
  const name = 'p13-network-commands';
  const P = load(name);
  common(P, name, { stages: 14, lists: 10, ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-explore', 's-table', 's-pt-build', 's-pt-cmd', 's-lab', 's-tree', 's-solve', 's-viva', 's-record', 's-next', 'g-ttl127', 'g-169'] });
  const { $, $$, click, w: win } = P;
  ['p13-place', 'p13-cables', 'p13-router', 'p13-server', 'p13-pcs', 'p13-ping', 'p13-ipconfig', 'p13-dns', 'p13-fault', 'p13-win'].forEach(k => ok($('ol.howto[data-key="' + k + '"]'), '3.13: step list ' + k));
  /* the PT network: two PCs, a switch, a router, a server; cross-over only router to server */
  const full = jsonOf($('#s-pt-build > figure.shot'));
  const types = full.nodes.map(n => n.type).sort().join(',');
  ok(types === 'pc,pc,router,server,switch', '3.13: PT network has two PCs, switch, router, server (' + types + ')');
  ok(full.links.filter(l => l.kind === 'cross').length === 1 && full.links.find(l => l.kind === 'cross').b === 'Server0', '3.13: cross-over only router to server');
  /* every PT command appears in a step's action, and its output picture exists */
  const doText = $$('#s-pt-cmd .do').map(e => e.textContent).join('\n');
  ['ping 192.168.1.11', 'ping 192.168.2.10', 'ipconfig', 'ipconfig /all', 'tracert 192.168.2.10', 'arp -a', 'nslookup shop.local', 'ping shop.local', 'netstat'].forEach(c => ok(doText.includes(c), '3.13 PT: step runs ' + c));
  const terms = $$('#s-pt-cmd figure.shot').map(jsonOf).filter(j => j.kind === 'term');
  ok(terms.length >= 8, '3.13 PT: terminal pictures (' + terms.length + ')');
  const tt = JSON.stringify(terms);
  ok(tt.includes('TTL=128') && tt.includes('TTL=127'), '3.13 PT: TTL 128 on the LAN and 127 across the router');
  ok(tt.includes('1   0 ms      0 ms      0 ms      192.168.1.1') && tt.includes('2   0 ms      0 ms      0 ms      192.168.2.10'), '3.13 PT: tracert shows router then server');
  const arpPic = terms.find(j => j.lines[0].c === 'arp -a');
  ok(arpPic && !JSON.stringify(arpPic).includes('192.168.2.10'), '3.13 PT: arp -a does not list the server');
  /* router commands */
  const typed = codeText(P);
  ['enable', 'configure terminal', 'interface GigabitEthernet0/0', 'ip address 192.168.1.1 255.255.255.0', 'interface GigabitEthernet0/1', 'ip address 192.168.2.1 255.255.255.0', 'no shutdown', 'copy running-config startup-config'].forEach(c => ok(typed.includes(c), '3.13: router command ' + c));
  ok($('#s-pt-build').innerHTML.includes('p17-packet-tracer/#s-install'), '3.13: links to 3.17 install');
  ok($('#s-lab').innerHTML.includes('start-here/#cmd'), '3.13: real Windows part links to Start here: cmd');
  ok(sectionText(P, 's-lab').includes('Packet Tracer') && sectionText(P, 's-lab').includes('/?'), '3.13: notes that PT supports only some options');
  /* older parts still work */
  const core = win.P313;
  ok(core.stats([24, 23, 26, 23]).avg === 24 && core.hops(128, 116) === 12, '3.13: numericals helper');
  click($('#cmd-pick [data-v="trace"]'));
  ok($$('#term-win button.ln').length >= 2, '3.13 explorer still draws');
  click($('#tree [data-n="__reset"]'));
  ['Yes', 'Yes', 'Yes', 'No'].forEach(a => { const b = $$('#tree .opts button').find(x => x.textContent.startsWith(a)); click(b); });
  ok($('#tree .msg') && $('#tree .msg').textContent.includes('DNS'), '3.13 tree: reaches DNS');
  const cks = $$('.cklist input');
  cks.slice(0, 3).forEach(c => { c.checked = true; c.dispatchEvent(new win.Event('change')); });
  ok($('#ck-count').textContent === '3 of 8 done', '3.13 checklist still counts');
})();

/* ---------- 3.14 IP details ---------- */
(function () {
  const name = 'p14-ip-details';
  const P = load(name);
  common(P, name, { stages: 13, lists: 5, ids: ['s-aim', 's-words', 's-theory', 's-scene', 's-play', 's-code', 's-run', 's-check', 's-pt', 's-solve', 's-viva', 's-record', 's-next', 'code-c'] });
  const { $, $$, click, setVal } = P;
  ok($('#code-c').textContent === fs.readFileSync(PR + name + '/ip_details.c', 'utf8'), '3.14: code block equals the C file');
  ['p14-cb', 'p14-gcc', 'p14-pt-build', 'p14-pt-addr', 'p14-pt-bad'].forEach(k => ok($('ol.howto[data-key="' + k + '"]'), '3.14: step list ' + k));
  const runHtml = $('#s-run').innerHTML;
  ok(runHtml.includes('start-here/#codeblocks') && runHtml.includes('start-here/#first-c'), '3.14: links to Code::Blocks install and first C program');
  ok(sectionText(P, 's-run').includes('192.168.10.77/26') && sectionText(P, 's-run').includes('F9'), '3.14: Code::Blocks steps run the worked example with F9');
  /* the run picture matches the real program output */
  const outPic = $$('#s-run figure.shot').map(jsonOf).find(j => j.kind === 'term' && JSON.stringify(j).includes('Usable hosts   : 62'));
  ok(!!outPic, '3.14: Code::Blocks output picture present');
  const realOut = $('#s-check').textContent;
  if (outPic) outPic.lines.slice(1, 12).forEach(l => { const v = typeof l === 'string' ? l : l.v; ok(realOut.includes(v), '3.14: output line also in the actual run: ' + v); });
  /* PT part: first and last host, mask /26, network and broadcast refused */
  const pt = sectionText(P, 's-pt');
  ['192.168.10.65', '192.168.10.126', '255.255.255.192', '192.168.10.64', '192.168.10.127'].forEach(a => ok(pt.includes(a), '3.14 PT mentions ' + a));
  ok($('#s-pt').innerHTML.includes('p17-packet-tracer/#s-install'), '3.14 PT links to 3.17 install');
  const bad = $$('ol.howto[data-key="p14-pt-bad"] > li');
  ok(bad[0].textContent.includes('192.168.10.64') && bad[0].querySelector('.fix') && /error message box/.test(bad[0].querySelector('.see').textContent), '3.14 PT: network address step describes an error box with a fix');
  ok(bad[2].textContent.includes('192.168.10.127') && bad[2].querySelector('.fix'), '3.14 PT: broadcast address step with a fix');
  /* the subnet in the PT part agrees with the dissector on the page */
  const row = k => { const r = $$('#ip-table tr').find(t => t.querySelector('th').textContent === k); return r ? r.querySelector('td').textContent : ''; };
  setVal($('#ip-in'), '192.168.10.77/26');
  ok(row('Network address') === '192.168.10.64' && row('Broadcast') === '192.168.10.127' && row('First host') === '192.168.10.65' && row('Last host') === '192.168.10.126', '3.14: dissector agrees with the PT addresses');
  click($('#ip-ex [data-v="205.16.37.39/28"]'));
  ok(row('First host') === '205.16.37.33', '3.14 lab still works');
  ok($('#rec-text').textContent.includes('192.168.10.65'), '3.14: record book has the PT part');
})();

console.log((fails ? 'FAILED ' : 'OK ') + passes + ' passed, ' + fails + ' failed');
process.exitCode = fails ? 1 : 0;
