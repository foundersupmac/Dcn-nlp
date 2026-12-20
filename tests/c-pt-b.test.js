/* Tests for scope c-pt-b: practicals 3.6 to 3.10, the new "Run the program" stage
   (Code::Blocks and gcc beginner steps) and Part 2 in Packet Tracer for 3.6, 3.9 and 3.10.
   Run from /home/user/pwtest:
     NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/c-pt-b.test.js
   Loads each page in jsdom with core.js, path.js, steps.js and page.js, checks every step list
   and picture, the older interactive parts, links and text rules, and compiles each C program
   (needs gcc) to check that the outputs drawn in the step pictures are real. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..') + '/';
const U3 = ROOT + 'dcn/practicals/unit-3/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'c-pt-b-test-'));
const START = fs.readFileSync(ROOT + 'dcn/practicals/start-here/index.html', 'utf8');
const P17 = fs.readFileSync(U3 + 'p17-packet-tracer/index.html', 'utf8');
const PLANNED = [/unit-2\/lecture-1[126]\.html$/];

const PAGES = [
  { dir: 'p06-aloha', id: '3.6', c: 'aloha', pt: true, stages: 13, code: 'code-aloha',
    input: '1\n20\n7\n', want: ['20 frames sent', 'Pure ALOHA    :        3       0.1500', 'Slotted ALOHA :       10       0.5000'] },
  { dir: 'p07-bitmap', id: '3.7', c: 'bitmap', pt: false, stages: 12, code: 'code-bitmap',
    input: '8\n4\n0 2 0 1 0 0 0 1\n', want: ['bitmap: 0 1 0 1 0 0 0 1', 'Efficiency     : 0.5000'] },
  { dir: 'p08-binary-countdown', id: '3.8', c: 'binary_countdown', pt: false, stages: 12, code: 'code-bcd',
    input: '4\n4\n0010 0100 1001 1010\n100\n', want: ['Order of sending: 10 9 4 2', '0.9615'] },
  { dir: 'p09-shortest-path', id: '3.9', c: 'dijkstra', pt: true, stages: 13, code: 'code-dj',
    input: '5\n7\nA B 2\nA C 5\nB C 1\nB D 4\nC D 1\nC E 3\nD E 1\nA\n', want: ['  E     5     A -> B -> C -> D -> E'] },
  { dir: 'p10-encryption', id: '3.10', c: 'encrypt', pt: true, stages: 13, code: 'code-en',
    input: '1\nSend ten sarees to Delhi\n3\n', want: ['Ciphertext: Vhqg whq vduhhv wr Ghokl', 'Decrypted : Send ten sarees to Delhi'] },
];

function load(dir) {
  const html = fs.readFileSync(U3 + dir + '/index.html', 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/dcn/practicals/unit-3/' + dir + '/index.html', virtualConsole: vc });
  const w = dom.window;
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 10, height: 10 });
  w.onerror = m => { errors.push(String(m)); };
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', 'assets/js/steps.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.eval(fs.readFileSync(U3 + dir + '/page.js', 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  return { html, w, d: w.document, errors };
}

function compile(name, dir) {
  const exe = path.join(TMP, name);
  const r = spawnSync('gcc', ['-Wall', '-Wextra', '-std=c99', U3 + dir + '/' + name + '.c', '-o', exe, '-lm'], { encoding: 'utf8' });
  ok(r.status === 0 && !r.stderr.trim(), name + '.c compiles with no warnings ' + r.stderr);
  return input => spawnSync(exe, [], { input, encoding: 'utf8' }).stdout;
}

let allSteps = 0, allPics = 0;
for (const P of PAGES) {
  const { html, w, d, errors } = load(P.dir);
  const n = P.id + ': ';
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };

  /* ---------- page basics ---------- */
  ok(errors.length === 0, n + 'no script errors: ' + errors.join(' | '));
  ok($$('h1').length === 1, n + 'exactly one h1');
  ok(html.includes('assets/css/steps.css?v=2') && html.includes('assets/js/steps.js?v=1'), n + 'steps.css and steps.js loaded');
  const parts = $$('section.part.tp');
  ok(parts.length === P.stages, n + P.stages + ' stages (' + parts.length + ')');
  const nums = parts.map(p => +(/Stage (\d+)/.exec(p.querySelector('.part-num').textContent) || [0, 0])[1]);
  ok(nums.every((x, i) => x === i + 1), n + 'stage numbers in order: ' + nums.join(','));
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote'), n + 'teacher note in ' + p.id));
  // moved to the private teacher area (Dec 20, 2026): ok($('#flow-table table') !== null && $$('#flow-table tr').length >= parts.length, n + 'teacher flow table has a row per stage');
  const order = parts.map(p => p.id);
  ok(order.indexOf('s-run') === order.indexOf('s-prog') + 1 && order.indexOf('s-expect') === order.indexOf('s-run') + 1, n + 'Run the program sits between the program and the expected output');
  if (P.pt) ok(order.indexOf('s-pt') === order.indexOf('s-expect') + 1 && order.indexOf('s-viva') === order.indexOf('s-pt') + 1, n + 'Part 2 sits after expected output, before viva');
  else ok(!$('#s-pt'), n + 'no Packet Tracer part');
  ['s-story', 's-words', 's-scene', 's-theory', 's-sim', 's-solve', 's-prog', 's-expect', 's-viva', 's-record', 's-next'].forEach(id => ok(d.getElementById(id), n + 'old section id kept: ' + id));
  const ids = $$('[id]').map(e => e.id);
  ok(new Set(ids).size === ids.length, n + 'every id unique');
  ok($$('.lpath a').length === parts.length, n + 'learning path has one link per stage');
  $$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), n + 'lpath target exists ' + a.getAttribute('href')));

  /* ---------- older interactive parts still work ---------- */
  $$('.kcard').forEach(k => { click(k); ok(k.getAttribute('aria-pressed') === 'true' || k.classList.contains('flip') || k.classList.contains('on'), n + 'key word card flips'); });
  $$('.guess').forEach(g => { const r = g.querySelector('[data-right="1"]'); ok(!!r, n + 'guess has a right answer'); if (r) { click(r); ok(g.querySelector('.gfb').classList.contains('show'), n + 'guess feedback shows'); } });
  $$('.reveal').forEach(b => click(b));
  ok($$('.ans.show').length === $$('.reveal').length, n + 'every reveal opens its answer (' + $$('.ans.show').length + ' of ' + $$('.reveal').length + ')');
  $$('.defn').forEach(df => { const c = df.querySelectorAll('.check').length; ok(c >= 2 && c <= 3, n + 'definition ' + df.dataset.term + ' has 2 or 3 checks'); });
  $$('.ans-in').forEach(a => {
    const inp = a.querySelector('input');
    a.dataset.ans.split('|').forEach(v => { setVal(inp, v); click(a.querySelector('button.check')); ok(a.querySelector('.fb').classList.contains('ok'), n + 'answer box accepts ' + v); });
  });
  $$('.scrolly').forEach(sc => {
    const cards = [...sc.querySelectorAll('.step .scard')];
    cards.forEach(c => click(c));
    ok(sc.querySelector('.count') && sc.querySelector('.count').textContent.length > 0, n + 'scroll scene ' + sc.id + ' runs');
  });
  ok($('#' + P.code) && $('#' + P.code).textContent.includes('int main'), n + 'C source still shown');
  $$('button.copy[data-copy]').forEach(b => { click(b); ok(/Cop|Select/.test(b.textContent), n + 'program copy button reacts'); });
  ok(errors.length === 0, n + 'still no script errors after clicking: ' + errors.join(' | '));

  /* ---------- step lists ---------- */
  const lists = $$('ol.howto');
  const keys = lists.map(o => o.dataset.key);
  ok(keys.every(Boolean) && new Set(keys).size === keys.length, n + 'every data-key present and unique');
  let nSteps = 0, nPics = 0;
  lists.forEach(ol => {
    const lis = [...ol.children].filter(li => li.tagName === 'LI');
    ok(lis.length >= 5 && lis.length <= 20, n + ol.dataset.key + ': 5 to 20 steps (' + lis.length + ')');
    ok(ol.previousElementSibling && ol.previousElementSibling.classList.contains('howto-head'), n + ol.dataset.key + ': progress bar added');
    lis.forEach((li, i) => {
      nSteps++;
      const tag = n + ol.dataset.key + ' step ' + (i + 1);
      ok(li.querySelectorAll(':scope > .do').length === 1, tag + ': one .do');
      ok(li.querySelector(':scope > .see') && li.querySelector(':scope > .see').textContent.trim().length > 5, tag + ': has .see');
      ok(li.querySelector(':scope > .why') && li.querySelector(':scope > .why').textContent.trim().length > 5, tag + ': has .why');
      ok(li.querySelector('.st-done input'), tag + ': has a done tick');
      if (li.querySelector('figure.shot')) nPics++;
      const t = li.querySelector('.do').textContent;
      ok(!/Automatic/.test(t), tag + ': never tells students to use the Automatic cable');
    });
  });
  allSteps += nSteps; allPics += nPics;
  ok(nPics / nSteps >= 0.45, n + 'pictures on most steps: ' + nPics + ' of ' + nSteps);
  {
    const ol = lists[0], cb = ol.querySelector('li .st-done input');
    cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
    ok(/^1 of \d+ steps done$/.test(ol.previousElementSibling.querySelector('.howto-count').textContent), n + 'ticking a step counts it');
  }
  const shots = $$('figure.shot');
  shots.forEach((f, i) => {
    let j = null; try { j = JSON.parse(f.querySelector('script[type="application/json"]').textContent); } catch (e) { j = null; }
    ok(j !== null, n + 'picture ' + i + ' JSON parses');
    ok(f.querySelector('figcaption') && !/^\s*Drawing, simplified/.test(f.querySelector('figcaption').textContent), n + 'picture ' + i + ' caption has no doubled label (CSS adds it)');
    if (!j) return;
    if (j.models) ok(j.models.indexOf('Automatic') < 0, n + 'picture ' + i + ' does not show the Automatic cable');
    const t = j.kind === 'topo' ? j : j.topo;
    if (t && t.nodes) {
      t.nodes.forEach(nd => ok(nd.x >= 25 && nd.x <= (t.w || 360) - 25 && nd.y >= 25 && nd.y <= (t.h || 200) - 25, n + 'picture ' + i + ': ' + nd.id + ' inside the frame'));
      for (let a = 0; a < t.nodes.length; a++) for (let b = a + 1; b < t.nodes.length; b++) ok(Math.hypot(t.nodes[a].x - t.nodes[b].x, t.nodes[a].y - t.nodes[b].y) >= 70, n + 'picture ' + i + ': nodes at least 70 apart');
    }
  });
  ok($$('.shot-in').length === shots.length, n + 'every picture drawn: ' + $$('.shot-in').length + ' of ' + shots.length);
  ok(!/could not be drawn/.test(d.body.textContent), n + 'no picture failed to draw');
  ok($$('pre.type').length > 0 && $$('pre.type .cpy').length === $$('pre.type').length, n + 'copy button on every Type this block');

  /* ---------- Run the program stage ---------- */
  const run = $('#s-run');
  const rt = run.textContent;
  ok(run.querySelector('.plain .who') && /Before you start/.test(run.querySelector('.plain .who').textContent), n + 'run: Before you start box');
  ['#codeblocks', '#first-c', '#gcc-ubuntu'].forEach(a => ok(run.querySelector('a[href="../../start-here/' + a + '"]'), n + 'run: links to start-here ' + a));
  ok(run.querySelectorAll('ol.howto').length === 2, n + 'run: Windows and Ubuntu step lists');
  ['F9', 'Build and run', 'Ctrl', 'Process returned 0', '0 error(s), 0 warning(s)', 'Permission denied', 'gcc -Wall -Wextra -std=c99', P.c === 'binary_countdown' ? './bcd' : './' + P.c].forEach(t => ok(rt.includes(t), n + 'run mentions ' + t));
  ok(run.querySelector('#run-errors') && run.querySelectorAll('table.t tbody tr').length >= 6, n + 'run: table of common errors');
  ok(run.querySelectorAll('figure.shot').length >= 10, n + 'run: pictures (' + run.querySelectorAll('figure.shot').length + ')');
  ok($('#s-prog').textContent.includes('Stage 8: Run the program'), n + 'program stage points to the new run stage');

  /* the outputs drawn in the run pictures come from the real program */
  const runProg = compile(P.c, P.dir);
  const out = runProg(P.input);
  P.want.forEach(t => ok(out.includes(t), n + 'program output contains ' + t));
  const termLines = [];
  run.querySelectorAll('figure.shot script').forEach(s => {
    const j = JSON.parse(s.textContent);
    if (j.kind === 'term' && /\.exe$/.test(j.title)) j.lines.forEach(l => { const v = typeof l === 'string' ? l : (l.v != null ? l.v : null); if (v) termLines.push(v); });
  });
  const realAll = out + runProg(P.c === 'aloha' ? '0.5\n2000\n7\n' : P.c === 'bitmap' ? '8\n4\n1 1 1 1 1 1 1 1\n' : P.c === 'binary_countdown' ? '3\n4\n001 011 101 110\n20\n' : P.c === 'dijkstra' ? '4\n5\nA B 2\nA C 5\nB C 1\nB D 4\nC D 1\nA\n' : '4\nVhqg whq vduhhv wr Ghokl\n');
  const promptsOk = l => /: ?[\w .]*$/.test(l) && !/^\s/.test(l);
  termLines.forEach(l => {
    if (/^\s*\.\.\./.test(l) || /^Process returned|^Press any key/.test(l)) return;
    ok(realAll.includes(l) || (promptsOk(l) && realAll.includes(l.replace(/: [^:]*$/, ': '))), n + 'run picture line is real program output: "' + l + '"');
  });

  /* ---------- viva ---------- */
  const viva = $$('#s-viva .qitem');
  ok(viva.length >= 8 && viva.length <= 12, n + '8 to 12 viva questions (' + viva.length + ')');
  const md = fs.readFileSync(ROOT + 'question-banks/src/viva/dcn/' + P.id + '.md', 'utf8');
  const mdQ = [...md.matchAll(/^\*\*Q(\d+)\.\*\* (.+)$/gm)].map(m => m[2]);
  ok(mdQ.length === viva.length && (md.match(/^::: answer$/gm) || []).length === viva.length && (md.match(/^:::$/gm) || []).length === viva.length, n + 'viva file has the same number of questions, each with an answer');
  viva.forEach((e, i) => ok(e.querySelector('.qq').textContent === mdQ[i], n + 'viva Q' + (i + 1) + ' matches the viva file'));
  if (P.pt) ok(/Packet Tracer/.test(viva.map(e => e.textContent).join(' ')), n + 'a viva question on the Packet Tracer part');
  const rec = $('#s-record').textContent;
  ok(/Code::Blocks/.test(rec), n + 'record book names Code::Blocks');
  if (P.pt) ok(/Part 2 \(Packet Tracer\)/.test(rec), n + 'record book has the Part 2 lines');

  /* ---------- Packet Tracer parts ---------- */
  if (!P.pt) {
    ok(/no Packet Tracer part/i.test(rt) && /no (bitmap|binary countdown)/.test(rt), n + 'one sentence on why there is no Packet Tracer part');
  } else {
    const pt = $('#s-pt');
    const tt = pt.textContent;
    const types = $$('#s-pt pre.type code').map(c => c.textContent).join('\n');
    ok(pt.querySelector('a[href="../p17-packet-tracer/#s-install"]'), n + 'Part 2 links to the 3.17 install steps');
    ok(pt.querySelector('.plain .who') && [...pt.querySelectorAll('.plain .who')].some(x => /Before you start/.test(x.textContent)), n + 'Part 2 has a Before you start box');
    ok(pt.querySelector('ol.howto[data-key$="break"]') || /Break it/.test(tt), n + 'Part 2 has a break-it-and-fix-it');
    ok(/Write in your record book/.test(tt), n + 'Part 2 has record-book lines');
    ok(pt.querySelectorAll('figure.shot').length >= 10, n + 'Part 2 pictures');
    ok(pt.querySelectorAll('.fix').length >= 5, n + 'Part 2 has "if you see this instead" notes');
    if (P.id === '3.6') {
      ok(pt.querySelector('a[href="../p17-packet-tracer/#s-topo"]'), n + 'links to the 3.17 topology lab');
      ['hub', 'switch', 'collision', 'CSMA/CD', 'no ALOHA', 'Add Simple PDU', 'Capture / Forward', 'Simulation', 'Successful', 'Copper Straight-Through', 'Fast Forward Time', 'collision domain'].forEach(t => ok(tt.toLowerCase().includes(t.toLowerCase()), n + 'Part 2 mentions ' + t));
      ['pt36-hub', 'pt36-collide', 'pt36-switch', 'pt36-nocollide', 'pt36-break'].forEach(k => ok(pt.querySelector('ol.howto[data-key="' + k + '"]'), n + 'step list ' + k));
    }
    if (P.id === '3.9') {
      /* IP plan, commands and costs agree with each other and with the C graph */
      const plan = {};
      [...pt.querySelectorAll('table.t')].find(t => /OSPF cost/.test(t.textContent)).querySelectorAll('tbody tr').forEach(tr => {
        const c = [...tr.children].map(td => td.textContent);
        plan[c[0].split(' ')[0] + ' ' + c[1]] = { ip: c[3], cost: c[5] };
      });
      const want = { 'A GigabitEthernet0/1': ['10.0.12.1', '2'], 'A GigabitEthernet0/2': ['10.0.13.1', '5'], 'B GigabitEthernet0/0': ['10.0.12.2', '2'], 'B GigabitEthernet0/1': ['10.0.23.2', '1'], 'B GigabitEthernet0/2': ['10.0.24.2', '4'], 'C GigabitEthernet0/0': ['10.0.13.3', '5'], 'C GigabitEthernet0/1': ['10.0.23.3', '1'], 'C GigabitEthernet0/2': ['10.0.34.3', '1'], 'D GigabitEthernet0/1': ['10.0.24.4', '4'], 'D GigabitEthernet0/2': ['10.0.34.4', '1'], 'A GigabitEthernet0/0': ['192.168.1.1', '1 (default)'], 'D GigabitEthernet0/0': ['192.168.4.1', '1 (default)'] };
      Object.keys(want).forEach(k => ok(plan[k] && plan[k].ip === want[k][0] && plan[k].cost === want[k][1], n + 'IP plan row ' + k));
      /* each router's typed blocks: address and cost on the right interface, networks with 0.0.0.255 */
      const ipnet = ip => ip.split('.').slice(0, 3).join('.') + '.0';
      ['A', 'B', 'C', 'D'].forEach(r => {
        const ol = pt.querySelector('ol.howto[data-key="pt39-r' + r.toLowerCase() + '"]');
        ok(!!ol, n + 'router ' + r + ' step list');
        const blocks = [...ol.querySelectorAll('pre.type code')].map(c => c.textContent.split('\n'));
        ok(blocks.some(b => b.join('|') === 'enable|configure terminal|hostname ' + r), n + 'router ' + r + ' hostname block');
        const nets = new Set();
        Object.keys(plan).filter(k => k.startsWith(r + ' ')).forEach(k => {
          const ifc = k.split(' ')[1], p = plan[k];
          const b = blocks.find(b => b[0] === 'interface ' + ifc);
          ok(b && b[1] === 'ip address ' + p.ip + ' 255.255.255.0' && b.includes('no shutdown') && b[b.length - 1] === 'exit', n + 'router ' + r + ' ' + ifc + ' block');
          if (b) ok(/default/.test(p.cost) ? !b.some(l => /ospf cost/.test(l)) : b.includes('ip ospf cost ' + p.cost), n + 'router ' + r + ' ' + ifc + ' cost ' + p.cost);
          nets.add(ipnet(p.ip));
        });
        const ob = blocks.find(b => b[0] === 'router ospf 1' && b.some(l => /^network /.test(l)));
        ok(ob && ob.filter(l => /^network /.test(l)).length === 3 && ob[ob.length - 1] === 'end', n + 'router ' + r + ' OSPF network block');
        if (ob) ob.filter(l => /^network /.test(l)).forEach(l => { const m = /^network (\S+) 0\.0\.0\.255 area 0$/.exec(l); ok(m && nets.has(m[1]), n + 'router ' + r + ' network line matches its own networks: ' + l); });
        ok(blocks.some(b => b.join('|') === 'router ospf 1|router-id ' + '1234'['ABCD'.indexOf(r)].repeat(1) + '.' + '1234'['ABCD'.indexOf(r)] + '.' + '1234'['ABCD'.indexOf(r)] + '.' + '1234'['ABCD'.indexOf(r)] + '|exit'), n + 'router ' + r + ' router-id block');
      });
      /* both ends of every router link carry the same cost, and the costs are the C graph */
      const pairs = [['A', 'B', 2], ['A', 'C', 5], ['B', 'C', 1], ['B', 'D', 4], ['C', 'D', 1]];
      pairs.forEach(([a, b, c]) => {
        const net = '10.0.' + (' ABCD'.indexOf(a)) + (' ABCD'.indexOf(b)) + '.';
        const ends = Object.keys(plan).filter(k => plan[k].ip.startsWith(net));
        ok(ends.length === 2 && ends.every(k => plan[k].cost === String(c)) && ends.some(k => k[0] === a) && ends.some(k => k[0] === b), n + 'link ' + a + '-' + b + ' has cost ' + c + ' at both ends');
      });
      ['show ip route', 'tracert 192.168.4.10', 'show ip ospf neighbor', 'ping 192.168.4.10', 'show ip interface brief', 'copy running-config startup-config', 'ip ospf cost 6', 'no network 192.168.4.0 0.0.0.255 area 0'].forEach(t => ok(types.includes(t), n + 'typed command ' + t));
      ['[110/5] via 10.0.12.2', '[110/7]', '10.0.23.3', '10.0.34.4', '10.0.24.4', 'Destination host unreachable', 'Copper Cross-Over', 'wildcard', 'area 0', 'Output 5', 'Output 6', '2911'].forEach(t => ok(tt.includes(t), n + 'Part 2 mentions ' + t));
      const cab = [...pt.querySelectorAll('table.t')].find(t => /Cable table|From/.test(t.textContent) && /#/.test(t.querySelector('th').textContent));
      ok(cab && cab.querySelectorAll('tbody tr').length === 7, n + 'cable table with 7 cables');
      /* Output 5 and Output 6 on the page are the real program output */
      const o5 = runProg('4\n5\nA B 2\nA C 5\nB C 1\nB D 4\nC D 1\nA\n').split('Source router: ')[1].trim();
      const o6 = runProg('4\n5\nA B 2\nA C 5\nB C 1\nB D 4\nC D 6\nA\n').split('Source router: ')[1].trim();
      const outs = $$('#s-prog pre.code.out').map(p => p.textContent);
      ok(outs.some(t => t.includes(o5)), n + 'Output 5 is real');
      ok(outs.some(t => t.includes(o6)), n + 'Output 6 is real');
      ok(o5.includes('D     4     A -> B -> C -> D') && o6.includes('D     6     A -> B -> D'), n + 'program paths: A-B-C-D, then A-B-D');
      /* tracert in the pictures: the same routers in the same order */
      const tr = $$('#s-pt figure.shot script').map(s => JSON.parse(s.textContent)).filter(j => j.kind === 'term' && j.lines.some(l => l.c === 'tracert 192.168.4.10'));
      const hops = j => j.lines.map(l => typeof l === 'string' ? l : l.v || '').filter(l => /^\s+\d+\s/.test(l)).map(l => l.trim().split(/\s+/).pop());
      ok(tr.length === 2 && hops(tr[0]).join() === '192.168.1.1,10.0.12.2,10.0.23.3,10.0.34.4,192.168.4.10' && hops(tr[1]).join() === '192.168.1.1,10.0.12.2,10.0.24.4,192.168.4.10', n + 'tracert pictures show A,B,C,D then A,B,D');
    }
    if (P.id === '3.10') {
      ['hostname R1', 'ip domain-name dcnlab.local', 'username admin secret cisco123', 'line vty 0 4', 'login local', 'transport input telnet', 'transport input ssh', 'ip ssh version 2', 'enable secret class123'].forEach(t => ok(types.includes(t), n + 'typed command ' + t));
      ['crypto key generate rsa', '1024', 'telnet 192.168.10.1', 'ssh -l admin 192.168.10.1', 'Please define a domain-name first', 'Outbound PDU Details', 'Telnet', 'SSH', 'AES', 'Caesar', 'port 23', 'port 22'].forEach(t => ok(tt.includes(t), n + 'Part 2 mentions ' + t));
      ['pt310-build', 'pt310-telnet-set', 'pt310-telnet', 'pt310-telnet-sim', 'pt310-ssh-set', 'pt310-ssh-sim'].forEach(k => ok(pt.querySelector('ol.howto[data-key="' + k + '"]'), n + 'step list ' + k));
    }
  }

  /* ---------- links ---------- */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:)/.test(h)) return;
    if (h.startsWith('#')) { ok(d.getElementById(h.slice(1)), n + 'anchor exists ' + h); return; }
    const [file, frag] = h.split('#');
    const target = path.resolve(U3 + P.dir, file || 'index.html');
    const full = fs.existsSync(target) && fs.statSync(target).isDirectory() ? target + '/index.html' : target;
    ok(fs.existsSync(full) || PLANNED.some(re => re.test(full)), n + 'link target exists ' + h);
    if (frag && /start-here/.test(file)) ok(START.includes('id="' + frag + '"'), n + 'start-here anchor exists ' + frag);
    if (frag && /p17-packet-tracer/.test(file)) ok(P17.includes('id="' + frag + '"'), n + '3.17 anchor exists ' + frag);
  });

  /* ---------- text rules ---------- */
  const src = html + md;
  ok(!/gradient/i.test(src), n + 'no gradients');
  ok(!/[\u2013\u2014]/.test(src), n + 'no en or em dashes');
  ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src), n + 'no emoji');
  ok(!/\b(he|she|him|her|his)\b/i.test(d.querySelector('#s-run').textContent + (P.pt ? d.querySelector('#s-pt').textContent : '')), n + 'no gendered pronouns in the new stages');
}
console.log('pictures on ' + allPics + ' of ' + allSteps + ' steps');
console.log((fails ? 'FAILED ' : 'OK ') + passes + ' checks passed, ' + fails + ' failed');
process.exitCode = fails ? 1 : 0;
