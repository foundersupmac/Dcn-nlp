/* Tests for DCN practicals 3.11 to 3.17 (scope dcn-p3-11-17).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/dcn-p3-11-17.test.js
   Loads every page in jsdom, drives every scroll step, guess, lab control and answer box, and checks the results. */
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
const PR = ROOT + 'dcn/practicals/unit-3/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

function load(folder) {
  const html = fs.readFileSync(PR + folder + '/index.html', 'utf8');
  const errors = [];
  const vc = new (require('jsdom').VirtualConsole)();
  vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/dcn/practicals/unit-3/' + folder + '/index.html', virtualConsole: vc });
  const w = dom.window;
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
  w.onerror = (m) => { errors.push(String(m)); };
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.eval(fs.readFileSync(PR + folder + '/page.js', 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  const d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const setVal = (el, v, ev) => { el.value = v; el.dispatchEvent(new w.Event(ev || 'input', { bubbles: true })); };
  return { w, d, $, $$, click, setVal, errors };
}

/* checks every page needs */
function common(P, name) {
  const { d, $, $$, click, errors } = P;
  ok(errors.length === 0, name + ': script errors: ' + errors.join(' | '));
  ok($$('h1').length === 1, name + ': exactly one h1');
  ok($('.topbar') !== null, name + ': top bar built');
  ok($('#flow-table table') !== null, name + ': teacher flow table built');
  const parts = $$('section.part.tp');
  ok(parts.length >= 8, name + ': at least 8 stages (' + parts.length + ')');
  parts.forEach(p => ok(p.querySelector('.tnote') !== null, name + ': teacher note in ' + p.id));
  ok($$('.kcard').length >= 4, name + ': key word cards');
  $$('.kcard').forEach(k => { click(k); ok(k.getAttribute('aria-pressed') === 'true', name + ': kcard flips'); });
  ok($$('.defn').length >= 3, name + ': definition boxes');
  $$('.defn').forEach(df => ok(df.querySelectorAll('.check').length >= 2, name + ': 2+ checks in ' + df.id));
  const gs = $$('.guess');
  ok(gs.length >= 2, name + ': at least two guess cards');
  gs.forEach(g => { const r = g.querySelector('[data-right="1"]'); ok(!!r, name + ': guess has right answer ' + g.id); if (r) { click(r); ok(g.querySelector('.gfb').classList.contains('show') && /right/.test(g.querySelector('.gfb').textContent), name + ': guess feedback ' + g.id); } });
  $$('.reveal').forEach(b => { click(b); });
  ok($$('.ans.show').length === $$('.reveal').length, name + ': every reveal opens its answer');
  const viva = $$('#s-viva .eq');
  ok(viva.length >= 8 && viva.length <= 12, name + ': 8 to 12 viva questions (' + viva.length + ')');
  $$('.ans-in').forEach(a => {
    const inp = a.querySelector('input'); inp.value = a.dataset.ans.split('|')[0]; click(a.querySelector('button.check'));
    ok(a.querySelector('.fb').classList.contains('ok'), name + ': answer box accepts its answer ' + a.dataset.ans);
  });
  $$('.wex[data-reveal]').forEach(wx => { const b = wx.querySelector('.btn'); const n = wx.querySelectorAll('li').length; for (let i = 1; i < n; i++) click(b); ok(wx.querySelectorAll('li.hidden').length === 0, name + ': watch-me example reveals all steps'); });
  $$('.linkbtn[data-hint]').forEach(b => { click(b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), name + ': hint opens'); });
  $$('[data-copy]').forEach(b => { click(b); ok(/Cop|Select/.test(b.textContent), name + ': copy button reacts'); });
  ok($('#rec-text') && $('#rec-text').textContent.length > 200, name + ': record template');
  /* links inside the site */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.resolve(PR + name, h.split('#')[0]);
    const planned = /lecture-(0[1-9]|1[0-6])\.html$/.test(target) || /practicals\/unit-3\/p(0[1-9]|1[0-7])-[a-z0-9-]+\/index\.html$/.test(target) || /dcn\/(practicals\/)?index\.html$/.test(target) || target === ROOT + 'index.html';
    ok(fs.existsSync(target) || planned, name + ': link target exists or is planned: ' + h);
  });
  /* scroll scenes: every step redraws, both directions */
  $$('.scrolly').forEach(sc => {
    const steps = [...sc.querySelectorAll('.step')];
    ok(steps.length >= 6 && steps.length <= 12, name + ': scene ' + sc.id + ' has 6 to 12 steps (' + steps.length + ')');
    const seen = [];
    const norm = h => h.replace(/ class=""/g, '').replace(/ style=""/g, '').length;
    steps.forEach((s, i) => { click(s.querySelector('.scard')); seen.push(sc.querySelector('.count').innerHTML + '|' + norm(sc.querySelector('svg').innerHTML)); ok(s.classList.contains('on'), name + ': step ' + i + ' active'); ok(sc.querySelector('.count').innerHTML.length > 0, name + ': step count text'); });
    for (let i = steps.length - 1; i >= 0; i--) { click(steps[i].querySelector('.scard')); ok(sc.querySelector('.count').innerHTML + '|' + norm(sc.querySelector('svg').innerHTML) === seen[i], name + ': step ' + i + ' redraws the same going back'); }
    ok(new Set(seen).size >= Math.min(steps.length - 2, 5), name + ': scene ' + sc.id + ' changes between steps');
  });
}

/* ---------- 3.11 RS-232C and UART ---------- */
(function () {
  const name = 'p11-rs232-uart';
  const P = load(name);
  common(P, name);
  const { $, $$, click, setVal, w } = P;
  const core = w.P311;
  /* frame logic */
  ok(core.frame(0x41, 8, 'N', 1).map(c => c.b).join('') === '0100000101', '3.11: A 8N1 = 0 10000010 1');
  ok(core.frame(0x41, 8, 'E', 1).map(c => c.b).join('') === '01000001001', '3.11: A 8E1 parity 0');
  ok(core.frame(0x4D, 7, 'E', 1).map(c => c.b).join('') === '0101100101', '3.11: M 7E1');
  ok(core.frame(0x43, 8, 'O', 2).map(c => c.b).join('') === '011000010011', '3.11: C 8O2 parity 0');
  const t = core.timing(19200, 8, 'O', 2);
  ok(t.n === 12 && t.cps === 1600, '3.11: 8O2 at 19200');
  /* lab */
  const segb = (id, v) => click($('#' + id + ' [data-v="' + v + '"]'));
  ok($('#fr-n').textContent === '10' && $('#fr-cps').textContent === '960' && $('#fr-eff').textContent === '80%', '3.11 lab: default 8N1 9600 readouts');
  segb('fr-p', 'E'); ok($('#fr-n').textContent === '11', '3.11 lab: even parity adds a bit');
  ok($('#fr-bits').textContent === '0 1 0 0 0 0 0 1 0 0 1', '3.11 lab: A 8E1 bits');
  segb('fr-d', '7'); segb('fr-s', '2'); setVal($('#fr-baud'), '1200', 'change');
  ok($('#fr-n').textContent === '11' && $('#fr-tf').textContent === '9.167 ms', '3.11 lab: 7E2 at 1200 frame time ' + $('#fr-tf').textContent);
  segb('fr-d', '5'); setVal($('#fr-ch'), 'a');
  ok(/Bits lost/.test($('#fr-insight').textContent), '3.11 lab: warns when bits are lost');
  segb('fr-v', 'volt'); ok(/12 V/.test($('#fr-svg').textContent), '3.11 lab: voltage view');
  segb('fr-d', '8'); segb('fr-p', 'N'); segb('fr-s', '1'); setVal($('#fr-ch'), 'A'); setVal($('#fr-baud'), '115200', 'change');
  ok($('#fr-tb').textContent === '8.7 µs', '3.11 lab: bit time at 115200 ' + $('#fr-tb').textContent);
  /* pins */
  const pins = $$('#db9 g.tap');
  ok(pins.length === 9, '3.11: nine pins');
  click(pins[2]); ok(/Pin 3 · TxD/.test($('#pin-card').textContent), '3.11: pin 3 is TxD');
  click(pins[4]); ok(/GND/.test($('#pin-card').textContent), '3.11: pin 5 is GND');
  /* voltage */
  setVal($('#volt'), '7'); ok(/logic 0/.test($('#volt-out').textContent), '3.11: +7 V is space');
  setVal($('#volt'), '1'); ok(/Undefined/.test($('#volt-out').textContent), '3.11: +1 V undefined');
  setVal($('#volt'), '-12'); ok(/logic 1/.test($('#volt-out').textContent), '3.11: -12 V is mark');
  /* null modem */
  click($('#nm-mode [data-v="bad"]')); ok(/Nothing arrives/.test($('#nm-out').textContent) && $$('#nm-svg path.dead').length === 2, '3.11: straight PC-PC fails');
  click($('#nm-mode [data-v="nmfull"]')); ok($$('#nm-svg path.link').length === 9, '3.11: full null modem 9 wires');
  ok(/DSR/.test($('#nm-key').textContent), '3.11: null modem key updates');
})();

/* ---------- 3.12 serial transfer ---------- */
(function () {
  const name = 'p12-serial-transfer';
  const P = load(name);
  common(P, name);
  const { $, $$, click, setVal } = P;
  ok(fs.existsSync(PR + name + '/serial_xfer.c'), '3.12: C file present');
  ok(/MATCH, transfer correct/.test($('#s-check').textContent), '3.12: actual run output shown');
  ok($('#code-c').textContent === fs.readFileSync(PR + name + '/serial_xfer.c', 'utf8'), '3.12: code block equals the C file');
  /* simulator */
  ok($('#x-verdict').classList.contains('ok'), '3.12 sim: equal baud works');
  ok(/MATCH/.test($('#x-out-b').textContent) && /'O'/.test($('#x-out-b').textContent), '3.12 sim: receiver prints bytes and MATCH');
  click($('#x-rx [data-v="4800"]'));
  ok($('#x-verdict').classList.contains('bad') && /wrong bits/.test($('#x-verdict').textContent), '3.12 sim: baud mismatch fails');
  ok($$('#x-svg line.dead').length + $$('#x-svg line.good').length >= 1, '3.12 sim: stop samples drawn');
  click($('#x-rx [data-v="9600"]')); click($('#x-cab [data-v="straight"]'));
  ok(/No data for 5 seconds/.test($('#x-out-b').textContent) && $('#x-verdict').classList.contains('bad'), '3.12 sim: straight cable gives nothing');
  click($('#x-cab [data-v="null"]')); setVal($('#x-msg'), 'OK', 'change');
  ok(/0x9A/.test($('#x-out-a').textContent), '3.12 sim: checksum of OK is 0x9A');
  click($('#x-tx [data-v="19200"]')); click($('#x-rx [data-v="19200"]')); ok($('#x-verdict').classList.contains('ok'), '3.12 sim: 19200 both works');
  /* set-up tabs */
  click($('#su-mode [data-v="w"]'));
  ok($('#su-w').style.display === '' && $('#su-a').style.display === 'none', '3.12: set-up tabs switch');
  ok(/com0com/.test($('#su-w').textContent), '3.12: Windows pane mentions com0com');
})();

/* ---------- 3.13 network commands ---------- */
(function () {
  const name = 'p13-network-commands';
  const P = load(name);
  common(P, name);
  const { $, $$, click, w: win } = P;
  const core = win.P313;
  /* sample stats are self-consistent */
  const st = core.stats([24.3, 23.1, 25.8, 23.2]);
  ok(Math.abs(st.avg - 24.1) < 1e-9 && st.mdev.toFixed(3) === '1.089', '3.13: Linux ping mdev 1.089');
  ok(core.stats([24, 23, 26, 23]).avg === 24, '3.13: Windows ping average 24');
  ok(core.loss(20, 17) === 15 && core.hops(128, 116) === 12, '3.13: loss and hop numericals');
  /* only private or documentation addresses in samples */
  const allText = JSON.stringify(core.CMDS);
  const ips = allText.match(/\b\d{1,3}(\.\d{1,3}){3}\b/g) || [];
  const allowed = ip => /^(192\.168\.|10\.|127\.|198\.51\.100\.|203\.0\.113\.|192\.0\.2\.|0\.0\.0\.0|224\.0\.0\.|255\.255\.255\.)/.test(ip);
  ok(ips.length > 20 && ips.every(allowed), '3.13: sample addresses are private or documentation only (' + ips.filter(i => !allowed(i)).join(',') + ')');
  const macs = allText.match(/\b([0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi) || [];
  ok(macs.every(m => /^00[:-]00[:-]5e[:-]00[:-]53|^ff[:-]ff|^00[:-]00[:-]00|^01[:-]00[:-]5e/i.test(m)), '3.13: MACs from the documentation block');
  ok(!/—|–/.test(allText), '3.13: no long dashes in samples');
  /* explorer: every command, every line */
  const keys = $$('#cmd-pick button').map(b => b.dataset.v);
  ok(keys.length === 7, '3.13: 7 commands in the picker');
  let lines = 0, explained = 0;
  keys.forEach(k => {
    click($('#cmd-pick [data-v="' + k + '"]'));
    ok($('#cmd-what').textContent.length > 60, '3.13 explorer ' + k + ': description shown');
    ok($$('#term-win button.ln').length >= 2 && $$('#term-lin button.ln').length >= 2, '3.13 explorer ' + k + ': both outputs drawn');
    ok(/sample output/i.test($('#term-win').textContent), '3.13 explorer ' + k + ': marked as sample');
    $$('#term-win button.ln, #term-lin button.ln').forEach(b => {
      click(b); lines++;
      if ($('#cmd-line').textContent.length > 20 && b.classList.contains('on')) explained++;
    });
  });
  ok(lines > 80 && explained === lines, '3.13 explorer: all ' + lines + ' lines tap and explain');
  click($('#cmd-pick [data-v="trace"]'));
  click($('#term-win button.ln[data-i="-1"]'));
  ok(/-d/.test($('#cmd-line').textContent), '3.13 explorer: command line shows options');
  /* troubleshooting tree: reach every leaf */
  const leafs = { 'DNS': ['Yes', 'Yes', 'Yes', 'No'], 'Beyond the router': ['Yes', 'Yes', 'No'], 'local network': ['Yes', 'No'], 'No address from DHCP': ['No'], 'network works': ['Yes', 'Yes', 'Yes', 'Yes'] };
  Object.entries(leafs).forEach(([want, path]) => {
    click($('#tree [data-n="__reset"]'));
    path.forEach(a => { const b = $$('#tree .opts button').find(x => x.textContent.startsWith(a)); click(b); });
    ok($('#tree .msg') && $('#tree .msg').textContent.includes(want), '3.13 tree: reaches "' + want + '"');
  });
  ok($('#tree .msg').classList.contains('ok'), '3.13 tree: healthy leaf is green');
  /* checklist */
  const cks = $$('.cklist input');
  cks.slice(0, 3).forEach(c => { c.checked = true; c.dispatchEvent(new win.Event('change')); });
  ok($('#ck-count').textContent === '3 of 8 done' && cks[0].closest('li').classList.contains('done'), '3.13 checklist counts');
  /* scene captions fit the 360-wide figure */
  $$('#trace text.tlab').forEach(t => ok(t.textContent.length <= 62, '3.13 scene caption fits: ' + t.textContent.slice(0, 30)));
})();

/* ---------- 3.14 IP details ---------- */
(function () {
  const name = 'p14-ip-details';
  const P = load(name);
  common(P, name);
  const { $, $$, click, setVal } = P;
  ok(fs.existsSync(PR + name + '/ip_details.c'), '3.14: C file present');
  ok($('#code-c').textContent === fs.readFileSync(PR + name + '/ip_details.c', 'utf8'), '3.14: code block equals the C file');
  const chk = $('#s-check').textContent;
  ok(/Network address: 205\.16\.37\.32/.test(chk) && /Usable hosts   : 14/.test(chk), '3.14: actual output for the /28 example');
  ok(/192\.168\.10\.127/.test(chk) && /4094/.test(chk) && /not a valid IPv4 address/.test(chk), '3.14: actual outputs for other cases');
  const row = k => { const r = $$('#ip-table tr').find(t => t.querySelector('th').textContent === k); return r ? r.querySelector('td').textContent : ''; };
  /* start state */
  ok($('#ip-pre').value === '26' && row('Network address') === '192.168.10.64' && row('Broadcast') === '192.168.10.127', '3.14 lab: starts at 192.168.10.77/26');
  ok($$('#ip-bits .bit.nb').length === 26 && $$('#ip-bits .bit.hb').length === 6, '3.14 lab: 26 network bits, 6 host bits coloured');
  setVal($('#ip-pre'), '24');
  ok(row('Usable hosts').startsWith('254') && $$('#ip-bits .bit.nb').length === 24, '3.14 lab: slider to /24 gives 254 hosts');
  click($('#ip-ex [data-v="205.16.37.39/28"]'));
  ok(row('First host') === '205.16.37.33' && row('Last host') === '205.16.37.46' && row('Class').startsWith('C'), '3.14 lab: example button /28');
  click($('#ip-ex [data-v="10.1.2.3"]'));
  click($('#ip-mode [data-v="classful"]'));
  ok(/classful default/.test(row('Subnet mask')) && $('#ip-pre').disabled, '3.14 lab: classful mode uses /8 for class A');
  ok(row('Usable hosts').startsWith('1,67,77,214'), '3.14 lab: Indian digit grouping for 16777214');
  click($('#ip-ex [data-v="192.168.10.64/26"]'));
  ok($('#ip-msg').classList.contains('bad') && /network address itself/.test($('#ip-msg').textContent), '3.14 lab: warns that .64 is the network address');
  ok(!$('#ip-pre').disabled, '3.14 lab: typing a prefix switches back to prefix mode');
  setVal($('#ip-in'), '192.168.1.300');
  ok($('#ip-msg').classList.contains('bad') && /not a valid/.test($('#ip-msg').textContent) && $('#ip-table').innerHTML === '', '3.14 lab: bad address rejected');
  setVal($('#ip-in'), '192.168.10.77 255.255.255.224');
  ok($('#ip-pre').value === '27' && row('Network address') === '192.168.10.64' && row('Broadcast') === '192.168.10.95', '3.14 lab: typed mask sets /27');
  setVal($('#ip-in'), '224.0.0.5'); click($('#ip-mode [data-v="classful"]'));
  ok(/no classful mask/.test($('#ip-msg').textContent), '3.14 lab: class D has no classful mask');
  click($('#ip-mode [data-v="prefix"]'));
  ok($('#ip-table').innerHTML !== '', '3.14 lab: class D works with a prefix');
})();

/* ---------- 3.15 Linux install ---------- */
(function () {
  const name = 'p15-linux-install';
  const P = load(name);
  common(P, name);
  const { $, $$, click, w: win } = P;
  /* mock screens: each step draws a window with a title, most have something highlighted */
  const sc = $('#mock-scrolly');
  const steps = [...sc.querySelectorAll('.step')];
  let titles = new Set(), hot = 0;
  steps.forEach(s => {
    click(s.querySelector('.scard'));
    titles.add($('#mock text.n-label').textContent);
    if (/What to click/.test($('#mock-key').textContent)) hot++;
    $$('#mock text').forEach(t => ok(t.textContent.length <= 60, '3.15 mock text short enough: ' + t.textContent.slice(0, 20)));
  });
  ok(titles.size >= 9, '3.15 mock: distinct screens (' + titles.size + ')');
  ok(hot >= 7, '3.15 mock: most screens show what to click (' + hot + ')');
  /* network modes */
  const reach = () => $$('#net-table td.yes, #net-table td.no').map(t => t.className === 'yes' ? 1 : 0).join('');
  click($('#net-mode [data-v="nat"]'));
  ok(reach() === '1000' && /10\.0\.2\.15/.test($('#net-out').textContent), '3.15 net: NAT reaches internet only');
  ok($$('#net-svg line.good').length === 2 && $$('#net-svg line.dead').length === 2, '3.15 net: NAT lines coloured');
  click($('#net-mode [data-v="bridged"]'));
  ok(reach() === '1111' && $$('#net-svg line.dead').length === 0, '3.15 net: bridged reaches everything');
  click($('#net-mode [data-v="hostonly"]'));
  ok(reach() === '0001' && /192\.168\.56\./.test($('#net-out').textContent), '3.15 net: host-only reaches host only');
  ok(/192\.168\.56\.1/.test($('#net-svg').textContent), '3.15 net: host-only host address shown');
  /* problem finder */
  const fx = $$('#fix-list button');
  ok(fx.length >= 6, '3.15 fix: problems listed');
  fx.forEach(b => { click(b); ok(b.getAttribute('aria-pressed') === 'true' && $('#fix-out').querySelector('b') !== null, '3.15 fix: ' + b.textContent); });
  /* checklist */
  const cks = $$('.cklist input');
  cks.forEach(c => { c.checked = true; c.dispatchEvent(new win.Event('change')); });
  ok($('#ck-count').textContent === '8 of 8 done', '3.15 checklist complete');
  ok(!/\b\d+(\.\d+)? ?GB (of )?(RAM|memory) (is|are) (required|needed)/i.test($('main').textContent), '3.15: no hard system requirement stated');
})();

/* ---------- 3.16 Wireshark ---------- */
(function () {
  const name = 'p16-wireshark';
  const P = load(name);
  common(P, name);
  const { $, $$, click, setVal, w: win } = P;
  const core = win.P316;
  ok(core.CAP.length === 9, '3.16: nine frames');
  /* checksums recomputed here from the page's own bytes */
  const csum = b => { let s = 0; for (let i = 0; i < b.length; i += 2) s += (b[i] << 8) + (b[i + 1] || 0); while (s >> 16) s = (s & 0xffff) + (s >> 16); return s; };
  core.CAP.forEach(r => {
    const b = r.hex.match(/../g).map(x => parseInt(x, 16));
    const ip = b.slice(14, 34);
    ok(csum(ip) === 0xffff, '3.16 frame ' + r.no + ': IP header checksum verifies');
    const tot = (ip[2] << 8) + ip[3];
    const l4 = b.slice(34, 14 + tot);
    const pseudo = ip.slice(12, 20).concat([0, ip[9], l4.length >> 8, l4.length & 255]);
    ok(csum(pseudo.concat(l4)) === 0xffff, '3.16 frame ' + r.no + ': ' + (ip[9] === 6 ? 'TCP' : 'UDP') + ' checksum verifies');
    ok(r.len === b.length, '3.16 frame ' + r.no + ': length column matches bytes');
    const covered = new Set(); r.fields.forEach(f => { for (let k = f[1]; k < f[1] + f[2]; k++) covered.add(k); });
    ok(covered.size === b.length && Math.max(...covered) === b.length - 1, '3.16 frame ' + r.no + ': fields cover every byte exactly');
  });
  /* the three panes */
  ok($$('#ws-list tr[data-no]').length === 9, '3.16 list: 9 rows');
  $$('#ws-list tr[data-no]').forEach(tr => {
    click(tr);
    const no = +tr.dataset.no, r = core.CAP[no - 1];
    ok(tr.classList.contains('sel') && $$('#ws-hex span[data-o]').length === r.len, '3.16 list: frame ' + no + ' selected, hex has every byte');
    const flds = $$('#ws-tree button.fld');
    ok(flds.length === r.fields.length, '3.16 tree: frame ' + no + ' all fields listed');
    flds.forEach((b, i) => {
      click(b);
      const on = $$('#ws-hex span.on').map(s => +s.dataset.o);
      const f = r.fields[i];
      ok(on.length === f[2] && on[0] === f[1] && b.classList.contains('on'), '3.16 tree: field "' + f[3] + '" of frame ' + no + ' lights its bytes');
    });
  });
  click($('#ws-list tr[data-no="6"]'));
  click($('#ws-hex span[data-o="54"]'));
  ok(/Request line/.test($('#ws-info').textContent) && /GET \/ HTTP\/1\.1/.test($('#ws-info').textContent), '3.16 hex: tapping byte 54 of frame 6 selects the request line');
  ok($$('#ws-tree .lyr').length === 5, '3.16 tree: frame 6 shows Frame, Ethernet, IP, TCP, HTTP');
  click($('#ws-list tr[data-no="7"]'));
  ok($$('#ws-hex .hx.wbase').length === 6, '3.16 hex: frame 7 has 6 padding bytes');
  /* display filter bar */
  const df = (f, want) => { setVal($('#df-in'), f); return $('#df-in').classList.contains(want); };
  ok(df('tcp.flags.syn == 1 and tcp.flags.ack == 0', 'df-ok') && $$('#ws-list tr[data-no]').length === 1 && $$('#df-list tbody tr').length === 1, '3.16 filter: only the first SYN');
  ok(df('dns', 'df-ok') && $$('#ws-list tr[data-no]').length === 2, '3.16 filter: dns gives 2');
  ok(df('tcp port 80', 'df-bad') && $('#df-out').classList.contains('bad'), '3.16 filter: capture syntax is red');
  ok(df('ip.addr == 192.168.1.0/24', 'df-ok') && $$('#ws-list tr[data-no]').length === 9, '3.16 filter: subnet match');
  ok(df('', 'df-ok') === false && $$('#ws-list tr[data-no]').length === 9 && !$('#df-in').classList.contains('df-bad'), '3.16 filter: empty shows all, neutral colour');
  $$('#df-ex button').forEach(b => { click(b); ok($('#df-out').textContent.length > 10, '3.16 filter example: ' + b.textContent); });
  const expect = { 'tcp.len > 0': '6,8', 'ip.src == 203.0.113.10': '4,7,8', 'http': '6,8', '!dns': '3,4,5,6,7,8,9', 'ip.ttl == 56': '4,7,8', 'http.request.method == "GET"': '6', 'frame.len < 61': '5,7,9' };
  Object.entries(expect).forEach(([f, w]) => ok(core.filter(f).join(',') === w, '3.16 filter result ' + f));
  /* pcap download */
  let blobSize = 0;
  win.URL.createObjectURL = b => { blobSize = b.size; return 'blob:x'; };
  win.URL.revokeObjectURL = () => {};
  click($('#pcap-dl'));
  const want = 24 + core.CAP.reduce((a, r) => a + 16 + r.len, 0);
  ok(blobSize === want && /Saved/.test($('#pcap-msg').textContent), '3.16 pcap: file size ' + blobSize + ' = ' + want);
  /* ladder labels stay inside the figure */
  $$('#ladder-scrolly .step').forEach(s => { click(s.querySelector('.scard')); $$('#ladder text').forEach(t => ok(t.textContent.length <= 34, '3.16 ladder label short: ' + t.textContent)); });
})();

/* ---------- 3.17 Packet Tracer ---------- */
(function () {
  const name = 'p17-packet-tracer';
  const P = load(name);
  common(P, name);
  const { $, $$, click, setVal, w: win } = P;
  const core = win.P317;
  core.CASES.forEach(c => ok(core.cableFor(c.a, c.b, c.port) === c.want, '3.17: cable rule agrees for ' + c.a + '-' + c.b + ' ' + c.port));
  /* interface tour */
  const areas = $$('#pt-ui g.tap');
  ok(areas.length === 7, '3.17 tour: seven areas');
  areas.forEach(g => { click(g); ok(g.classList.contains('n-on') && $('#pt-ui-out').textContent.length > 60, '3.17 tour: ' + g.dataset.k + ' explained'); });
  ok($('#pt-ui-count').textContent === 'Seen 7 of 7 areas', '3.17 tour: counts areas');
  /* cable game: play every case, right then wrong */
  ok($('#cg-next').disabled, '3.17 game: next disabled before an answer');
  core.CASES.forEach((c, i) => {
    ok($('#cg-q').textContent.includes('Case ' + (i + 1)), '3.17 game: case ' + (i + 1) + ' shown');
    const wrong = i % 2 === 1;
    click($('#cg-opts [data-v="' + (wrong ? (c.want === 'cross' ? 'straight' : 'cross') : c.want) + '"]'));
    ok($('#cg-msg').classList.contains(wrong ? 'bad' : 'ok'), '3.17 game: case ' + (i + 1) + (wrong ? ' wrong answer is red' : ' right answer is green'));
    ok($$('#cg-svg line.' + (wrong ? 'dead' : 'good')).length === 1, '3.17 game: cable drawn ' + (wrong ? 'red' : 'green'));
    if (i === core.CASES.length - 1) ok($('#cg-score').textContent === 'Score: 4 / 8', '3.17 game: score 4 of 8');
    click($('#cg-next'));
  });
  ok($('#cg-q').textContent.includes('Case 1') && $('#cg-score').textContent === 'Score: 0 / 8', '3.17 game: restarts');
  click($('#cg-opts [data-v="auto"]'));
  ok(/Automatic would work/.test($('#cg-msg').textContent), '3.17 game: Automatic is explained, not accepted');
  /* set-up checker */
  ok($('#cfg-msg').classList.contains('ok') && /Reply from 192\.168\.1\.2: bytes=32 time<1ms TTL=128/.test($('#cfg-out').textContent), '3.17 cfg: default set-up replies');
  setVal($('#cfg-ip'), '192.168.2.2');
  ok(/Request timed out/.test($('#cfg-out').textContent) && $('#cfg-msg').classList.contains('bad'), '3.17 cfg: other network times out');
  ok(/192\.168\.2\.2 \/ 255\.255\.255\.0/.test($('#cfg-svg').textContent), '3.17 cfg: drawing shows PC1 setting');
  setVal($('#cfg-ip'), '192.168.1.1');
  ok(/same address/.test($('#cfg-msg').textContent), '3.17 cfg: duplicate address');
  setVal($('#cfg-ip'), '192.168.1.2'); setVal($('#cfg-mask'), '255.0.255.0');
  ok(/mask is not valid/.test($('#cfg-msg').textContent), '3.17 cfg: bad mask');
  setVal($('#cfg-mask'), '255.255.255.0');
  click($('#cfg-cable [data-v="cross"]'));
  ok(/cross-over/.test($('#cfg-msg').textContent) && $$('#cfg-svg line.dead').length === 1, '3.17 cfg: cross-over cable fails, link red');
  click($('#cfg-cable [data-v="straight"]'));
  ok($('#cfg-msg').classList.contains('ok') && $$('#cfg-svg line.dead').length === 0, '3.17 cfg: back to working');
  /* scene: event list grows to 8, ARP before ICMP */
  const steps = $$('#sim-scrolly .step');
  click(steps[7].querySelector('.scard'));
  const txt = $('#sim').textContent;
  ok(/ICMP/.test(txt) && /Fa0\/2: PC1/.test(txt), '3.17 scene: echo reply step shows ICMP and full MAC table');
  click(steps[2].querySelector('.scard'));
  ok(/ARP/.test($('#sim').textContent) && !/Fa0\/2: PC1/.test($('#sim').textContent), '3.17 scene: ARP step, switch knows only PC0');
  /* checklist */
  const cks = $$('.cklist input');
  cks[0].checked = true; cks[0].dispatchEvent(new win.Event('change'));
  ok($('#ck-count').textContent === '1 of 8 done', '3.17 checklist counts');
})();

console.log((fails ? 'FAILED ' : 'OK ') + passes + ' checks passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
