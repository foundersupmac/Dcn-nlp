/* Tests for the Dec 18 rework of practicals 3.1 to 3.5 (scope c-pt-a):
   the "Run the program" beginner stage (Code::Blocks and Ubuntu gcc) and
   "Part 2 · See it in Packet Tracer".
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/c-pt-a.test.js
   Loads each page with core.js, path.js, steps.js and the page's own JS, then checks
   the stages, every step list, every picture, links, the old interactive parts that
   the new stages sit beside, and the writing rules. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

const PAGES = [
  { num: '3.1', dir: 'p01-char-stuffing', js: ['page.js'], file: 'char_stuffing.c', words: ['PREAMBLE', 'FCS'], extraLists: ['pt-break'] },
  { num: '3.2', dir: 'p02-bit-stuffing', js: ['page.js'], file: 'bit_stuffing.c', words: ['PREAMBLE', '1011'], extraLists: ['pt-break'] },
  { num: '3.3', dir: 'p03-parity', js: ['page.js'], file: 'parity.c', words: ['FCS', 'CHKSUM', 'Parity'], extraLists: ['pt-term', 'pt-break'] },
  { num: '3.4', dir: 'p04-crc', js: ['crc-core.js', 'crc-page.js'], file: 'crc.c', words: ['FCS', '100000100110000010001110110110111'], extraLists: ['pt-break'] },
  { num: '3.5', dir: 'p05-checksum', js: ['page.js'], file: 'checksum.c', words: ['CHKSUM', 'TTL', 'b861'], extraLists: ['pt-break'] }
];
const ORDER = ['s-story', 's-words', 's-theory', 's-scene', 's-sim', 's-solve', 's-code', 's-run', 's-output', 's-pt', 's-viva', 's-record', 's-next'];

function load(P) {
  const rel = 'dcn/practicals/unit-3/' + P.dir + '/';
  const html = fs.readFileSync(ROOT + rel + 'index.html', 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/' + rel + 'index.html', virtualConsole: vc });
  const w = dom.window;
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
  w.onerror = m => { errors.push(String(m)); };
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', 'assets/js/steps.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    for (const f of P.js) w.eval(fs.readFileSync(ROOT + rel + f, 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  return { w, d: w.document, html, rel, errors };
}

for (const P of PAGES) {
  const name = P.num;
  const { w, d, html, rel, errors } = load(P);
  const $ = (s, r) => (r || d).querySelector(s), $$ = (s, r) => [...(r || d).querySelectorAll(s)];
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));

  ok(errors.length === 0, name + ': no script errors ' + errors.join(' | '));
  ok($$('h1').length === 1, name + ': exactly one h1');
  ok(html.includes('assets/css/steps.css?v=2') && html.includes('assets/js/steps.js?v=1'), name + ': steps.css and steps.js loaded');

  /* stages: order, numbering, teacher notes, path */
  const parts = $$('section.part.tp');
  ok(parts.map(p => p.id).join(',') === ORDER.join(','), name + ': stage order ' + parts.map(p => p.id).join(','));
  const nums = parts.map(p => +(/Stage (\d+)/.exec($('.part-num', p).textContent) || [0, 0])[1]);
  ok(nums.every((n, i) => n === i + 1), name + ': stage numbers in order ' + nums.join(','));
  // moved to the private teacher area (Dec 20, 2026): parts.slice(0, -1).forEach(p => ok($('.tnote', p), name + ': teacher note in ' + p.id));
  ok($$('.lpath a').length === parts.length, name + ': learning path has one link per stage');
  $$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), name + ': lpath target ' + a.getAttribute('href')));
  // moved to the private teacher area (Dec 20, 2026): ok($$('#flow-table tr').length >= parts.length, name + ': flow table has a row per stage');
  const ids = $$('[id]').map(e => e.id);
  ok(new Set(ids).size === ids.length, name + ': every id unique');

  /* step lists: do, see, why on every step; unique keys; progress heads */
  const lists = $$('ol.howto');
  const keys = lists.map(l => l.dataset.key);
  ok(new Set(keys).size === keys.length, name + ': data-key unique ' + keys.join(','));
  ['run-a', 'run-b', 'run-c', 'run-d', 'run-e', 'pt-place', 'pt-cable', 'pt-ip', 'pt-simmode', 'pt-read', 'pt-save'].concat(P.extraLists)
    .forEach(k => ok(keys.includes(k), name + ': list ' + k + ' present'));
  lists.forEach(ol => {
    const items = [...ol.children].filter(li => li.tagName === 'LI');
    ok(items.length >= 3 && items.length <= 20, name + ': ' + ol.dataset.key + ' has 3 to 20 steps (' + items.length + ')');
    items.forEach((li, i) => ok($('.do', li) && $('.see', li) && $('.why', li), name + ': ' + ol.dataset.key + ' step ' + (i + 1) + ' has do, see, why'));
    ok(ol.previousElementSibling && ol.previousElementSibling.classList.contains('howto-head'), name + ': ' + ol.dataset.key + ' progress head built');
  });
  /* tick a step and see the count move */
  const first = lists[0];
  const cb = $('.st-done input', first);
  cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(/^1 of /.test(first.previousElementSibling.querySelector('.howto-count').textContent), name + ': ticking a step updates the count');
  click(first.previousElementSibling.querySelector('button'));
  ok(/^0 of /.test(first.previousElementSibling.querySelector('.howto-count').textContent), name + ': clear ticks works');

  /* pictures: every JSON parses, every figure drew */
  const figs = $$('figure.shot');
  ok(figs.length >= 40, name + ': at least 40 pictures (' + figs.length + ')');
  figs.forEach((f, i) => {
    let okj = true;
    try { JSON.parse(f.querySelector('script[type="application/json"]').textContent); } catch (e) { okj = false; }
    ok(okj, name + ': picture ' + i + ' JSON parses');
  });
  ok($$('.shot-in').length === figs.length, name + ': every picture drawn (' + $$('.shot-in').length + '/' + figs.length + ')');
  ok(!d.body.textContent.includes('could not be drawn'), name + ': no undrawn picture');
  ok(figs.every(f => $('figcaption', f)), name + ': every picture has a caption');
  /* copy buttons on type boxes */
  const pres = $$('pre.type');
  ok(pres.length >= 5, name + ': type boxes present (' + pres.length + ')');
  pres.forEach(p => ok($('.cpy', p), name + ': type box has a Copy button'));

  /* run stage content */
  const run = d.getElementById('s-run');
  ok(run.textContent.includes(P.file), name + ': run stage names ' + P.file);
  ok(/F9/.test(run.textContent) && run.textContent.includes('Empty file') && run.textContent.includes('Save file as'), name + ': run stage covers File, New, Empty file, Save file as, F9');
  ok(run.querySelector('a[href="../../start-here/#codeblocks"]') && run.querySelector('a[href="../../start-here/#first-c"]') && run.querySelector('a[href="../../start-here/#gcc-ubuntu"]'), name + ': run stage links to start-here install anchors');
  ok($$('table.t tr', run).length >= 6, name + ': output explained line by line');
  ok(run.querySelectorAll('.fix').length >= 5, name + ': common problems given');
  ok(run.querySelector('#run-ubuntu'), name + ': Ubuntu part has an anchor');
  ok($$('.m-term', run).length >= 4 || $$('.mock', run).length >= 10, name + ': Code::Blocks and console pictures drawn');

  /* Packet Tracer stage content */
  const pt = d.getElementById('s-pt');
  ok(pt.querySelector('a[href="../p17-packet-tracer/#s-install"]'), name + ': PT stage links to 3.17 install');
  ok(pt.querySelector('.plain .who') && /Before you start/.test(pt.textContent), name + ': before-you-start box');
  ok(/can and cannot show/.test(pt.textContent), name + ': honest box about what PT shows');
  ok($$('table.t', pt).length >= 1 && pt.textContent.includes('Copper Straight-Through'), name + ': cable table');
  P.words.forEach(wd => ok(pt.textContent.includes(wd), name + ': PT stage mentions ' + wd));
  ok($$('.mock .pt-tools', pt).length >= 10, name + ': Packet Tracer screens drawn (' + $$('.mock .pt-tools', pt).length + ')');
  ok($$('.wkey', pt).length >= 5, name + ': colour keys under diagrams');
  ok(/Record book/.test(pt.textContent), name + ': record-book lines');
  ok(!/Automatically Choose/i.test(pt.textContent), name + ': never recommends the automatic cable');

  /* new guess card and definition in the PT stage */
  $$('.guess', pt).forEach(g => {
    const r = $('.gopts button[data-right="1"]', g);
    ok(r, name + ': PT guess has a right answer');
    click(r);
    ok(r.classList.contains('right') && $('.gfb', g).classList.contains('show'), name + ': PT guess shows feedback');
  });
  $$('.defn', pt).forEach(df => {
    const n = $$('.check', df).length;
    ok(n >= 2 && n <= 3, name + ': PT definition has 2 or 3 checks');
  });

  /* viva: still 8 to 12, one mentions Packet Tracer */
  const viva = $$('#s-viva .eq');
  ok(viva.length >= 8 && viva.length <= 12, name + ': 8 to 12 viva questions (' + viva.length + ')');
  ok(viva.some(v => /Packet Tracer/.test(v.textContent)), name + ': a viva answer refers to Packet Tracer');
  const md = fs.readFileSync(ROOT + 'question-banks/src/viva/dcn/' + P.num + '.md', 'utf8');
  ok((md.match(/^\*\*Q\d+\.\*\*/gm) || []).length === viva.length, name + ': viva file has the same number of questions as the page');
  ok(/Packet Tracer/.test(md), name + ': viva file updated');

  /* old interactive parts still there and working */
  ok($('#src') && $('#src').textContent.includes('int main'), name + ': C source still shown');
  $$('button[data-copy]').forEach(b => { click(b); ok(/Copied|Select and copy/.test(b.textContent), name + ': old copy button reacts'); });
  ok($$('.scrolly .step').length >= 6, name + ': scroll scene still present');
  $$('.scrolly .step .scard').forEach(s => click(s));
  ok(errors.length === 0, name + ': no errors after clicking every scene step');

  /* links: internal targets exist (or are planned lectures) */
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:)/.test(h)) return;
    if (h.startsWith('#')) { ok(h === '#' || d.getElementById(h.slice(1)), name + ': anchor exists ' + h); return; }
    const [file, frag] = h.split('#');
    let target = path.resolve(ROOT, rel, file);
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
    const planned = /unit-1\/lecture-0[78]\.html$/.test(target);
    ok(fs.existsSync(target) || planned, name + ': link target exists ' + h);
    if (frag && fs.existsSync(target) && /start-here|p17-packet-tracer/.test(target)) {
      ok(fs.readFileSync(target, 'utf8').includes('id="' + frag + '"'), name + ': link fragment exists ' + h);
    }
  });

  /* writing rules */
  ok(!/gradient/i.test(html), name + ': no gradient');
  ok(!/[\u2013\u2014]/.test(html), name + ': no en or em dashes');
  ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), name + ': no emoji');
  ok(!/\b(he|she|him|her|his)\b/.test(pt.textContent + run.textContent), name + ': no gendered pronouns in new stages');
}

console.log((fails ? 'FAILED' : 'PASSED') + ': ' + passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
