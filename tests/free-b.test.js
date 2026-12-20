/* Tests for the Wireshark practicals 3.16 and 4.13 (scope free-b).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/free-b.test.js
   Loads each page in jsdom with core.js, path.js, steps.js and page.js, then checks the beginner step
   guides (BUILD-GUIDE 13), every picture, links and anchors, the viva files, and the interactive parts. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

function load(rel) {
  const html = fs.readFileSync(ROOT + rel, 'utf8');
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
  w.onerror = m => { errors.push(String(m)); };
  const dir = path.dirname(rel);
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', 'assets/js/steps.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.eval(fs.readFileSync(ROOT + dir + '/page.js', 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  const d = w.document;
  return { w, d, html, rel, dir, errors, $: s => d.querySelector(s), $$: s => [...d.querySelectorAll(s)], click: el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) };
}
const anchorCache = {};
function anchorsOf(file) {
  if (!anchorCache[file]) anchorCache[file] = new Set([...fs.readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  return anchorCache[file];
}

function common(P, nStages) {
  const { w, d, html, rel, dir, errors, $, $$, click } = P;
  const name = rel.split('/').slice(-2)[0];
  ok(errors.length === 0, name + ': script errors: ' + errors.join(' | ').slice(0, 800));
  ok($$('h1').length === 1, name + ': exactly one h1');
  // moved to the private teacher area (Dec 20, 2026): ok($('.topbar') && $('#flow-table table'), name + ': top bar and flow table built');
  const js = fs.readFileSync(ROOT + dir + '/page.js', 'utf8');
  [['html', html], ['page.js', js]].forEach(([k, t]) => {
    ok(!/gradient/i.test(t), name + ' ' + k + ': no gradient');
    ok(!/[\u2013\u2014]/.test(t), name + ' ' + k + ': no en or em dashes');
    ok(!/\p{Extended_Pictographic}/u.test(t), name + ' ' + k + ': no emoji');
  });
  ok(/assets\/css\/steps\.css/.test(html) && /assets\/js\/steps\.js/.test(html), name + ': loads steps.css and steps.js');
  /* stages */
  const parts = $$('section.part.tp');
  ok(parts.length === nStages, name + ': ' + nStages + ' stages (' + parts.length + ')');
  const nums = parts.map(p => +(/Stage (\d+) · \d+ min/.exec(p.querySelector('.part-num').textContent) || [0, 0])[1]);
  ok(nums.every((n, i) => n === i + 1), name + ': stage labels in order ' + nums.join(','));
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote'), name + ': teacher note in ' + p.id));
  const ids = $$('[id]').map(e => e.id);
  ok(new Set(ids).size === ids.length, name + ': every id unique');
  $$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), name + ': lpath target ' + a.getAttribute('href')));
  /* old interactive basics still work */
  $$('.kcard').forEach(k => { click(k); ok(k.getAttribute('aria-pressed') === 'true', name + ': key card flips'); });
  $$('.guess').forEach(g => { const r = g.querySelector('[data-right="1"]'); ok(r, name + ': guess has a right option'); if (r) { click(r); ok(g.querySelector('.gfb').classList.contains('show'), name + ': guess feedback ' + g.id); } });
  $$('.defn').forEach(df => { const n = df.querySelectorAll('.check').length; ok(n >= 2 && n <= 3, name + ': defn ' + df.id + ' has 2 or 3 checks'); });
  $$('.reveal').forEach(b => click(b));
  ok($$('.ans.show').length === $$('.reveal').length, name + ': every reveal opens');
  $$('.ans-in').forEach(a => { a.querySelector('input').value = a.dataset.ans.split('|')[0]; click(a.querySelector('button.check')); ok(a.querySelector('.fb').classList.contains('ok'), name + ': answer box accepts ' + a.dataset.ans); });
  $$('.linkbtn[data-hint]').forEach(b => { click(b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), name + ': hint opens'); });
  $$('.scrolly').forEach(sc => {
    const steps = [...sc.querySelectorAll('.step')];
    steps.concat(steps.slice().reverse()).forEach(s => { click(s.querySelector('.scard')); ok(s.classList.contains('on') && sc.querySelector('.count').innerHTML.length > 0, name + ': scene step works'); });
  });
  /* step guides */
  const lists = $$('ol.howto');
  const keys = lists.map(o => o.dataset.key);
  ok(keys.every(Boolean) && new Set(keys).size === keys.length, name + ': every data-key present and unique');
  let nSteps = 0, nPics = 0;
  lists.forEach(ol => {
    const lis = [...ol.children].filter(li => li.tagName === 'LI');
    ok(lis.length >= 5 && lis.length <= 20, name + ' ' + ol.dataset.key + ': 5 to 20 steps (' + lis.length + ')');
    ok(ol.previousElementSibling && ol.previousElementSibling.classList.contains('howto-head'), name + ' ' + ol.dataset.key + ': progress bar added');
    lis.forEach((li, i) => {
      nSteps++;
      const tag = name + ' ' + ol.dataset.key + ' step ' + (i + 1);
      ok(li.querySelectorAll(':scope > .do').length === 1, tag + ': one .do');
      ok(li.querySelector(':scope > .do').textContent.trim().length > 5, tag + ': .do has words');
      ok(li.querySelector(':scope > .see') && li.querySelector(':scope > .see').textContent.trim().length > 5, tag + ': has .see');
      ok(li.querySelector(':scope > .why') && li.querySelector(':scope > .why').textContent.trim().length > 10, tag + ': has .why');
      ok(li.querySelector('.st-done input'), tag + ': has a done tick');
      ok(!li.querySelector(':scope > p:empty'), tag + ': no empty paragraph (pre inside p)');
      if (li.querySelector('figure.shot')) nPics++;
    });
  });
  ok(nPics / nSteps >= 0.4, name + ': pictures on many steps: ' + nPics + ' of ' + nSteps);
  {
    const ol = lists[0], cb = ol.querySelector('li .st-done input');
    cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
    ok(/^1 of \d+ steps done$/.test(ol.previousElementSibling.querySelector('.howto-count').textContent), name + ': ticking a step counts it');
  }
  /* pictures */
  const shots = $$('figure.shot');
  shots.forEach((f, i) => {
    let j = null; try { j = JSON.parse(f.querySelector('script[type="application/json"]').textContent); } catch (e) {}
    ok(j !== null, name + ': picture ' + i + ' JSON parses');
    ok(f.querySelector('figcaption') && f.querySelector('figcaption').textContent.trim().length > 5, name + ': picture ' + i + ' has a caption');
    const t = j && (j.kind === 'topo' ? j : j.topo);
    if (t && t.nodes) {
      t.nodes.forEach(n => ok(n.x >= 25 && n.x <= (t.w || 360) - 25 && n.y >= 25 && n.y <= (t.h || 200) - 25, name + ': picture ' + i + ' node ' + n.id + ' inside'));
      for (let a = 0; a < t.nodes.length; a++) for (let b = a + 1; b < t.nodes.length; b++) ok(Math.hypot(t.nodes[a].x - t.nodes[b].x, t.nodes[a].y - t.nodes[b].y) >= 70, name + ': picture ' + i + ' nodes 70 apart');
    }
  });
  ok($$('.shot-in').length === shots.length, name + ': every picture drawn ' + $$('.shot-in').length + ' of ' + shots.length);
  ok(!/could not be drawn/.test(d.body.textContent), name + ': no picture failed');
  ok($$('pre.type').length > 0 && $$('pre.type .cpy').length === $$('pre.type').length, name + ': copy button on every Type this block');
  /* links and anchors */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:)/.test(h)) return;
    if (h.startsWith('#')) { ok(d.getElementById(h.slice(1)), name + ': anchor ' + h); return; }
    const [p, frag] = h.split('#');
    let target = path.resolve(ROOT + dir, p);
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
    ok(fs.existsSync(target), name + ': link target exists ' + h);
    if (frag && fs.existsSync(target)) ok(anchorsOf(target).has(frag), name + ': anchor exists on target ' + h);
  });
  return { lists, shots };
}

function vivaMatches(P, file) {
  const md = fs.readFileSync(ROOT + 'question-banks/src/viva/dcn/' + file, 'utf8');
  const qs = [...md.matchAll(/^\*\*Q(\d+)\.\*\* (.+)$/gm)].map(m => m[2].replace(/`/g, ''));
  const ans = (md.match(/^::: answer$/gm) || []).length;
  const page = P.$$('#s-viva .eq > p').map(p => p.textContent.trim());
  ok(qs.length >= 8 && qs.length <= 12 && qs.length === page.length && ans === qs.length, file + ': 8 to 12 questions, each with an answer, same count as page');
  qs.forEach((q, i) => ok(page[i] === q, file + ': Q' + (i + 1) + ' matches the page'));
}

/* ======================= 3.16 ======================= */
{
  const P = load('dcn/practicals/unit-3/p16-wireshark/index.html');
  const { w, d, $, $$, click } = P;
  common(P, 13);
  vivaMatches(P, '3.16.md');
  ['s-aim', 's-words', 's-theory', 's-ptwarm', 's-scene', 's-capture', 's-filter', 's-install', 's-lab', 's-solve', 's-viva', 's-record', 's-next'].forEach((id, i) => ok($$('section.part.tp')[i].id === id, '3.16: stage ' + (i + 1) + ' is ' + id));
  ['ws-pt', 'ws-dl', 'ws-win', 'ws-ubu', 'ws-check', 'ws-cap-a', 'ws-cap-b', 'ws-cap-c', 'ws-cap-d', 'ws-cap-e', 'ws-cap-f', 'ws-cap-g'].forEach(k => ok($('ol.howto[data-key="' + k + '"]'), '3.16: step list ' + k));
  /* warm-up */
  const pt = $('#s-ptwarm');
  ok(pt.querySelector('a[href="../p17-packet-tracer/#s-install"]'), '3.16: warm-up links to 3.17 install');
  ['Simulation', 'Edit Filters', 'ARP', 'ICMP', 'Capture / Forward', 'PDU Information', 'Inbound PDU Details', 'Realtime'].forEach(t => ok(pt.textContent.includes(t), '3.16 warm-up mentions ' + t));
  ok(pt.querySelector('table') && /slow|click/i.test(pt.querySelector('table').textContent), '3.16: warm-up compares Packet Tracer and Wireshark');
  /* install */
  const ins = $('#s-install'), it = ins.textContent;
  ['wireshark.org', 'Download', 'Stable Release', 'Windows x64 Installer', 'Noted', 'Install Npcap', 'USBPcap', 'I Agree', 'Administrators only', 'sudo apt install wireshark', 'non-superusers', 'Yes', 'sudo usermod -aG wireshark $USER', 'Log Out', 'groups', 'dpkg-reconfigure wireshark-common', 'About Wireshark', 'Npcap version'].forEach(t => ok(it.includes(t), '3.16 install mentions ' + t));
  ok(ins.querySelector('.plain .who') && /Before you start/.test(ins.querySelector('.plain .who').textContent), '3.16 install: Before you start box');
  ok($('#d-npcap') && $('#d-npcap').closest('#s-install'), '3.16 install: Npcap definition');
  const ifx = [...ins.querySelectorAll('.fix')].map(f => f.textContent).join(' | ');
  [/Windows protected your PC/, /32-bit/, /hidden behind|taskbar/, /chose No/, /not in the list/, /Reboot/].forEach(re => ok(re.test(ifx), '3.16 install fix covers ' + re));
  ok(/your own choice/.test(it), '3.16 install: the student accepts the Npcap licence themselves');
  /* first capture */
  const lab = $('#s-lab'), lt = lab.textContent;
  ['moving', 'blue shark-fin', 'Capturing from', 'red square', 'ipconfig', 'ping 192.168.1.1', 'example.com', 'packet list', 'packet details', 'packet bytes',
   'dns', 'tcp.port == 443', 'icmp', 'ip.addr == 192.168.1.10', 'green', 'red', 'yellow', 'tcp port 443', 'Echo (ping) request', 'Echo (ping) reply', 'Type: 8', 'Type: 0', 'Response time',
   'tcp.flags.syn == 1 && tcp.flags.ack == 0', 'Conversation Filter', '[SYN]', '[SYN, ACK]', '[ACK]', 'tcp.stream', 'Save As', '3.16-yourname', '.pcapng'].forEach(t => ok(lt.includes(t), '3.16 capture mentions ' + t));
  ok(lab.querySelector('a[href="#s-install"]'), '3.16 capture: Before you start links to the install stage');
  ok(/own PC/.test(lab.querySelector('.trap').textContent) && /permission/.test(lab.querySelector('.trap').textContent), '3.16 capture: privacy rule');
  ok($$('#s-lab p.tip').filter(p => /^Record book/.test(p.textContent)).length >= 5, '3.16 capture: record-book lines');
  // moved to the private teacher area (Dec 20, 2026): ok(/Say this to the class/.test(lab.querySelector('.tnote').textContent), '3.16 capture: teacher note says what to say');
  ok(/QUIC/.test(lt), '3.16 capture: fix for no SYN rows (QUIC)');
  /* record book follows the new steps */
  ok(/Conversation Filter/.test($('#rec-text').textContent) && /3\.16-yourname\.pcapng/.test($('#rec-text').textContent), '3.16 record book updated');
  /* the annotated capture and filter bar still work */
  const core = w.P316;
  ok(core && core.CAP.length === 9, '3.16: nine frames');
  ok($$('#ws-list tr[data-no]').length === 9, '3.16: list has 9 rows');
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  setVal($('#df-in'), 'dns'); ok($('#df-in').classList.contains('df-ok') && $$('#ws-list tr[data-no]').length === 2, '3.16 filter dns: green, 2 rows');
  setVal($('#df-in'), 'tcp port 443'); ok($('#df-in').classList.contains('df-bad'), '3.16 filter tcp port 443: red (as the steps say)');
  setVal($('#df-in'), 'tcp.port == 443'); ok($('#df-in').classList.contains('df-ok'), '3.16 filter tcp.port == 443: green (as the steps say)');
  setVal($('#df-in'), 'tcp.flags.syn == 1 && tcp.flags.ack == 0'); ok($('#df-in').classList.contains('df-ok') && $$('#ws-list tr[data-no]').length === 1, '3.16 filter SYN only with &&: 1 row');
  setVal($('#df-in'), '');
  let blob = 0; w.URL.createObjectURL = b => { blob = b.size; return 'blob:x'; }; w.URL.revokeObjectURL = () => {};
  click($('#pcap-dl'));
  ok(blob === 24 + core.CAP.reduce((a, r) => a + 16 + r.len, 0), '3.16: sample pcap still downloads');
}

/* ======================= 4.13 ======================= */
{
  const P = load('dcn/practicals/unit-4/p13-wireshark-monitoring/index.html');
  const { w, d, $, $$, click } = P;
  common(P, 12);
  vivaMatches(P, '4.13.md');
  ['mon-a', 'mon-b', 'mon-c', 'mon-d', 'mon-e', 'mon-f', 'mon-g', 'mon-h', 'mon-lx'].forEach(k => ok($('#s-proc ol.howto[data-key="' + k + '"]'), '4.13: step list ' + k));
  const pr = $('#s-proc'), t = pr.textContent;
  ok(pr.querySelector('a[href="../../unit-3/p16-wireshark/#s-install"]'), '4.13: links to the 3.16 install steps');
  ['Statistics', 'Protocol Hierarchy', 'Percent Packets', 'Conversations', 'IPv4', 'Bytes', 'Endpoints', 'Tx Packets', 'busiest host', 'I/O Graphs', 'Interval', '1 sec',
   'Analyze', 'Expert Information', 'Error', 'Warning', 'Note', 'Chat', 'tcp.analysis.retransmission', 'tcp.analysis.flags', 'dns.time', 'Apply as Column', 'dns.time > 0.1',
   'host 192.168.10.20', 'Capture Options', 'capinfos', 'io,phs', 'conv,ip', 'io,stat,1'].forEach(s => ok(t.includes(s), '4.13 procedure mentions ' + s));
  ok($('#d-expert') && $('#d-retx'), '4.13: Expert Information and retransmission definitions');
  ok(!$('ol.proc') && !$('.ostabs'), '4.13: old thin step lists replaced');
  ok($$('#s-proc p.tip').filter(p => /^Record book/.test(p.textContent)).length >= 8, '4.13: record-book lines in the steps');
  // moved to the private teacher area (Dec 20, 2026): ok(/Say this to the class/.test(pr.querySelector('.tnote').textContent), '4.13: teacher note says what to say');
  ['Busiest host other than your own PC', 'Expert Information', 'Retransmissions', 'Slowest DNS answer'].forEach(s => ok($('table.rec').textContent.includes(s), '4.13 record table row: ' + s));
  /* numbers in the step pictures agree with the page's own capture */
  const PG = w.PracticalPage;
  const H = {}; PG.hierarchy(PG.CAP).forEach(r => { H[r.name] = r; });
  const pics = $$('#s-proc figure.shot').map(f => f.querySelector('script').textContent).join('\n');
  Object.values(H).forEach(r => ok(pics.includes(r.name + '   ' + r.pct.toFixed(1) + '%   ' + r.pkts), '4.13 picture hierarchy row ' + r.name + ' ' + r.pct.toFixed(1) + '% ' + r.pkts));
  PG.conversations(PG.CAP).forEach(c => ok(pics.includes(c.a + ' · ' + c.b + ' · ' + c.pkts + ' · ' + c.bytes), '4.13 picture conversation ' + c.a + ' ' + c.b));
  PG.endpoints(PG.CAP).forEach(e => ok(pics.includes(e.ip + ' · ' + e.pkts + ' · ' + e.bytes + ' · ' + e.tx + ' · ' + e.rx), '4.13 picture endpoint ' + e.ip));
  ok(pics.includes('Packets per 1 s:  ' + PG.io(PG.CAP).join('  ')), '4.13 picture I/O numbers match io()');
  const top = PG.conversations(PG.CAP)[0], tot = PG.props(PG.CAP).bytes;
  ok(t.includes((100 * top.bytes / tot).toFixed(1) + '%') && t.includes(top.bytes + ' ÷ ' + tot), '4.13 top-talker share in the steps: ' + (100 * top.bytes / tot).toFixed(1));
  const ends = PG.endpoints(PG.CAP).filter(e => e.ip !== '192.168.10.11');
  ok(/203\.0\.113\.50/.test(t) && ends[0].ip === '203.0.113.50' && t.includes(ends[0].bytes + ' bytes'), '4.13 busiest other host is ' + ends[0].ip);
  const busiest = PG.CAP.filter(p => /retrans/i.test(p.info)).length;
  ok(busiest === 0 && /teaching capture has <b>0<\/b>|teaching capture has 0/.test(pr.innerHTML), '4.13: the page capture has 0 retransmissions, as the steps say');
  const dns = PG.CAP.filter(p => p.ls.includes('dns'));
  const times = [];
  for (let i = 0; i + 1 < dns.length; i += 2) times.push(Math.round((dns[i + 1].t - dns[i].t) * 1000) / 1000);
  ok(times.join(',') === '0.019,0.026,0.028', '4.13 DNS times from the capture: ' + times.join(','));
  ok(PG.filter(PG.CAP, 'tcp').length === 23 && t.includes('23 in this page'), '4.13: TCP count 23 as the steps say');
  ok(PG.io(PG.CAP)[0] === 14 && t.includes('14 packets'), '4.13: busiest second 14 packets as the steps say');
  /* the old interactive lab still works */
  const df = $('#ws-df');
  df.value = 'dns'; click($('#ws-apply'));
  ok($('#ws-status').textContent === 'Packets: 43 · Displayed: 6 (14.0%)', '4.13 lab: dns filter still works');
}

console.log(passes + ' checks passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
