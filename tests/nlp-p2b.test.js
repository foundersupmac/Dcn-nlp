/* Tests for Advanced NLP 484P Unit 2 practicals 2.6 to 2.9 (pages, scenes, labs, links, viva files).
   Run: cd /home/user/pwtest && NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/nlp-p2b.test.js
   The notebooks and every number on the pages are checked by tools/verify/nlp-p2b.py. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log('  FAIL:', msg); } };

const PLANNED = new Set(['index.html', 'dcn/index.html', 'dcn/practicals/index.html', 'nlp/index.html', 'nlp/practicals/index.html', 'notes/index.html', 'question-banks/index.html']);
for (let i = 1; i <= 16; i++) PLANNED.add('nlp/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');
for (let i = 1; i <= 7; i++) PLANNED.add('nlp/practicals/unit-1/p1-' + i + '/index.html');
for (let i = 1; i <= 9; i++) PLANNED.add('nlp/practicals/unit-2/p2-' + i + '/index.html');
const NB = { 6: '2.6-prompting-and-apis.ipynb', 7: '2.7-slm-quantization.ipynb', 8: '2.8-deploy-gradio.ipynb', 9: '2.9-mini-project.ipynb' };
const COLAB = 'https://colab.research.google.com/github/foundersupmac/Dcn-nlp/blob/main/nlp/notebooks/';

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
  const dir = path.dirname(rel);
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', dir + '/page.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push(String(e.stack || e)); }
  return { w, d: w.document, errors, html, rel, dir };
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const setVal = (w, el, v, ev) => { el.value = v; el.dispatchEvent(new w.Event(ev || 'input', { bubbles: true })); };
const check = (w, el, on) => { el.checked = on; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
const txt = (d, id) => d.getElementById(id).textContent;

function generic(P, n) {
  const { w, d, errors, html, rel, dir } = P;
  ok(errors.length === 0, rel + ' script errors: ' + errors.join(' | ').slice(0, 600));
  ok(d.querySelectorAll('h1').length === 1, rel + ' has one h1');
  const js = fs.readFileSync(ROOT + dir + '/page.js', 'utf8');
  for (const [name, s] of [['HTML', html], ['JS', js]]) {
    ok(!/gradient/i.test(s), rel + ' no gradient in ' + name);
    ok(!/[\u2013\u2014]/.test(s), rel + ' no long dashes in ' + name);
    ok(!/#[0-9a-fA-F]{3,6}\b(?![^<]*>)/.test(s.replace(/href="[^"]*"/g, '').replace(/#s-\w+|#[a-z][\w-]*/g, '')), rel + ' no hex colours in ' + name);
  }
  ok(d.querySelector('.topbar'), rel + ' top bar built');
  ok(/Practical 2\.\d/.test(d.querySelector('.eyebrow').textContent), rel + ' eyebrow');
  const parts = [...d.querySelectorAll('section.part.tp')];
  ok(parts.length >= 12, rel + ' has ' + parts.length + ' stages');
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote'), rel + ' teacher note in ' + p.id));
  ['s-story', 's-map', 's-words', 's-theory', 's-run', 's-walk', 's-play', 's-output', 's-errors', 's-solve', 's-viva', 's-record', 's-next'].forEach(id => ok(d.getElementById(id), rel + ' stage ' + id));
  // moved to the private teacher area (Dec 20, 2026): ok(d.querySelector('#flow-table table'), rel + ' flow table built');
  ok(d.querySelectorAll('.lpath a').length === parts.length, rel + ' path rail lists every stage');
  // Colab button and Codespaces note
  const colab = [...d.querySelectorAll('a')].filter(a => a.getAttribute('href') === COLAB + NB[n]);
  ok(colab.length >= 2 && colab.some(a => /Open in Colab/.test(a.textContent)), rel + ' Open in Colab button with the right link');
  ok(/Codespaces/.test(d.getElementById('s-run').textContent), rel + ' Codespaces note');
  ok(fs.existsSync(ROOT + 'nlp/notebooks/' + NB[n]), rel + ' notebook file exists');
  // theory links to lectures
  ok(d.querySelectorAll('#s-theory a[href*="unit-2/lecture-"], .facts a[href*="unit-2/lecture-"]').length >= 1, rel + ' links to lectures');
  // scroll scene
  d.querySelectorAll('.scrolly').forEach(sc => {
    const steps = [...sc.querySelectorAll('.step')];
    ok(steps.length >= 6, rel + ' ' + sc.id + ' has >= 6 steps');
    const count = sc.querySelector('.count');
    const seen = new Set();
    const order = steps.map((_, i) => i).concat(steps.map((_, i) => steps.length - 1 - i));
    order.forEach(i => {
      click(w, steps[i].querySelector('.scard'));
      ok(steps[i].classList.contains('on'), rel + ' step ' + i + ' active');
      ok(count.textContent.trim().length > 0, rel + ' step ' + i + ' count text');
      const svg = sc.querySelector('svg');
      ok(svg.querySelectorAll('.nbcell.now').length === 1, rel + ' step ' + i + ' one current cell');
      ok(svg.querySelectorAll('.nbcell.done').length === i, rel + ' step ' + i + ' done cells = ' + i);
      seen.add(svg.innerHTML + '|' + sc.querySelector('.wkey').innerHTML);
    });
    ok(seen.size === steps.length, rel + ' ' + sc.id + ' every step draws its own state (' + seen.size + ')');
    ok(sc.querySelector('.wkey').querySelectorAll('span').length >= 3, rel + ' scene colour key');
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
  ok(d.querySelectorAll('.kcard').length >= 6, rel + ' >= 6 key words');
  d.querySelectorAll('.reveal').forEach(b => click(w, b));
  const ansN = d.querySelectorAll('.ans').length, shown = d.querySelectorAll('.ans.show').length;
  ok(ansN === shown, rel + ' all reveal answers open (' + shown + '/' + ansN + ')');
  ok(d.querySelectorAll('.defn').length >= 3, rel + ' >= 3 definition boxes');
  d.querySelectorAll('.defn').forEach(df => { const k = df.querySelectorAll('.check').length; ok(k >= 2 && k <= 3, rel + ' defn ' + df.id + ' has 2 or 3 checks'); });
  const viva = d.querySelectorAll('.viva .eq');
  ok(viva.length >= 8 && viva.length <= 12, rel + ' viva count ' + viva.length);
  d.querySelectorAll('.wex[data-reveal]').forEach(wx => { const b = wx.querySelector('.btn'); for (let i = 0; i < 12 && !/Start again/.test(b.textContent); i++) click(w, b); ok(wx.querySelectorAll('li.hidden').length === 0 && /Start again/.test(b.textContent), rel + ' worked example reveals every step'); });
  d.querySelectorAll('.ans-in').forEach(a => {
    const first = a.dataset.ans.split('|')[0];
    a.querySelector('input').value = first; click(w, a.querySelector('button.check'));
    ok(a.querySelector('.fb').classList.contains('ok'), rel + ' ans-in accepts "' + first + '"');
  });
  d.querySelectorAll('.linkbtn[data-hint]').forEach(b => { click(w, b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), rel + ' hint opens'); });
  d.querySelectorAll('[data-copy]').forEach(b => { ok(d.getElementById(b.dataset.copy), rel + ' copy target ' + b.dataset.copy); click(w, b); });
  d.querySelectorAll('.anno').forEach(a => {
    const l = a.querySelectorAll('.al');
    ok(l.length > 0, rel + ' anno has lines');
    click(w, l[l.length - 1]);
    ok(l[l.length - 1].classList.contains('on') && a.querySelector('.anote').textContent.length > 20, rel + ' anno note shows');
  });
  d.querySelectorAll('ol.proc').forEach(ol => {
    const cs = [...ol.querySelectorAll('.tick input')];
    cs.forEach(c => check(w, c, true));
    const out = ol.dataset.count && d.getElementById(ol.dataset.count);
    if (out) ok(out.textContent === cs.length + ' of ' + cs.length + ' steps done' && out.classList.contains('ok'), rel + ' tick counter ' + out.textContent);
  });
  const pm = d.querySelector('.pmap');
  ok(pm && /Practical 2\.\d · this practical/.test(pm.querySelector('.ucard').textContent), rel + ' practical map shows this practical');
  ok(pm && pm.querySelectorAll('.unode').length === 9, rel + ' practical map has the nine Unit 2 practicals');
  const other = pm && [...pm.querySelectorAll('.unode')].find(x => !x.classList.contains('here'));
  if (other) { click(w, other); ok(/Open practical/.test(pm.querySelector('.ucard').textContent), rel + ' map node click'); }
  [...d.querySelectorAll('a[href]')].forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:|#)/.test(h)) { if (h.startsWith('#')) ok(h === '#' || d.getElementById(h.slice(1)), rel + ' anchor ' + h); return; }
    const target = path.normalize(path.join(dir, h.split('#')[0]));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ' link ' + h + ' -> ' + target);
  });
  [...d.querySelectorAll('.unode[data-href]')].forEach(x => {
    const target = path.normalize(path.join(dir, x.dataset.href));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ' map link ' + target);
  });
  const ids = [...d.querySelectorAll('[id]')].map(e => e.id);
  ok(new Set(ids).size === ids.length, rel + ' unique ids');
  // viva md matches the page
  const md = ROOT + 'question-banks/src/viva/nlp/2.' + n + '.md';
  ok(fs.existsSync(md), rel + ' viva md 2.' + n);
  if (fs.existsSync(md)) {
    const t = fs.readFileSync(md, 'utf8');
    ok((t.match(/^\*\*Q\d+\.\*\*/gm) || []).length === viva.length, rel + ' viva md count matches');
    ok((t.match(/^::: answer$/gm) || []).length === viva.length && t.startsWith('# 2.' + n + ' · '), rel + ' viva md format');
    ok(!/[\u2013\u2014]/.test(t), rel + ' viva md has no long dashes');
  }
}

const SPECIFIC = {};

SPECIFIC[6] = ({ w, d }) => {
  const M = w.P26;
  // model checks
  let r = M.build('answer', { ctx: false, rule: false }, 3);
  ok(r.pattern === 'Ungrounded' && r.cls === 'bad', 'ungrounded Dubai is red');
  r = M.build('answer', { ctx: true, rule: false }, 3);
  ok(r.pattern === 'Grounded' && r.cls === 'bad', 'grounded without rule, Dubai is red');
  r = M.build('answer', { ctx: true, rule: true }, 3);
  ok(r.pattern === 'Grounded + rule' && r.cls === 'ok', 'grounded with rule, Dubai is green');
  r = M.build('answer', { ctx: true, rule: false }, 0);
  ok(r.cls === 'ok', 'grounded in-policy question is green');
  r = M.build('sort', { ex: false, rule: false }, 0);
  ok(r.pattern === 'Zero-shot' && r.cls === 'bad', 'zero-shot without rule red');
  r = M.build('sort', { ex: true, rule: true }, 0);
  ok(r.pattern === 'Few-shot' && r.cls === 'ok', 'few-shot green');
  ok(M.tokens('abcd') === 1 && M.tokens('abcde') === 2 && M.tokens(M.POLICY) === 111 && M.POLICY.length === 444, 'token rule and policy length');
  ok(Math.abs(M.cost(3000, 420, 60, 10, 30) - 18) < 1e-9 && M.rupees(18) === '₹18.00', 'cost 18.00');
  ok(M.WALK.every(s => s.out.every(l => l.length <= 37) && s.t.length <= 15), 'scene text fits the panel');
  ok(M.WALK.length === d.querySelectorAll('#walk-scrolly .step').length, 'scene data matches steps');
  // UI: default is answer + Dubai + nothing on
  ok(txt(d, 'pp-pattern') === 'Ungrounded' && d.getElementById('pp-predict').classList.contains('bad'), 'UI default ungrounded red');
  const tog = k => d.querySelector('#pp-parts input[data-k="' + k + '"]');
  check(w, tog('ctx'), true);
  ok(txt(d, 'pp-pattern') === 'Grounded' && d.getElementById('pp-predict').classList.contains('bad'), 'UI grounded red');
  check(w, tog('rule'), true);
  ok(txt(d, 'pp-pattern') === 'Grounded + rule' && d.getElementById('pp-predict').classList.contains('ok'), 'UI grounded+rule green');
  const full = M.build('answer', { ctx: true, rule: true }, 3);
  ok(txt(d, 'pp-tok') === String(full.total), 'UI tokens ' + txt(d, 'pp-tok'));
  ok(txt(d, 'pp-cost') === M.rupees(M.cost(3000, full.total, 60, 10, 30)), 'UI cost ' + txt(d, 'pp-cost'));
  ok(d.querySelectorAll('#pp-prompt .pblock').length === 4 && d.querySelectorAll('#pp-key span').length === 6, 'UI four coloured blocks and key');
  setVal(w, d.getElementById('pp-n'), '0');
  ok(txt(d, 'pp-cost') === '₹0.00', 'UI zero calls zero cost');
  setVal(w, d.getElementById('pp-n'), '3000');
  setVal(w, d.getElementById('pp-q'), '0', 'change');
  ok(d.getElementById('pp-predict').classList.contains('ok'), 'UI in-policy question green');
  click(w, d.querySelector('#pp-job button[data-v="sort"]'));
  ok(txt(d, 'pp-pattern') === 'Zero-shot' && d.querySelectorAll('#pp-parts input').length === 4, 'UI sort job zero-shot');
  check(w, tog('ex'), true);
  ok(txt(d, 'pp-pattern') === 'Few-shot' && d.getElementById('pp-predict').classList.contains('ok'), 'UI few-shot green');
  ok(/Few-shot examples<\/b> is \d+ of \d+ input tokens/.test(d.getElementById('pp-insight').innerHTML), 'UI insight share');
};

SPECIFIC[7] = ({ w, d }) => {
  const M = w.P27;
  const near = (a, b, e) => Math.abs(a - b) < (e || 1e-9);
  ok(near(M.weightsGB(7e9, 'fp16'), 14) && near(M.weightsGB(7e9, 'int8'), 7) && near(M.weightsGB(7e9, 'q4'), 3.5), '7B formula 14/7/3.5');
  ok(near(M.needGB(7e9, 'int8'), 8.4) && near(M.needGB(7e9, 'q4'), 4.2), '7B headroom 8.4/4.2');
  ok(M.bestFor('b7', 1) === 'q4' && M.bestFor('q05', 0) === 'fp32', 'best precision per device');
  ok(near(M.bnbGB('q05', 'q4'), 0.451325696) && near(M.bnbGB('q05', 'int8'), 0.630238976) && M.bnbGB('b7', 'q4') === null, 'bnb estimates');
  const row = [0.82, -0.41, 0.05, -1.30, 0.33, 0.97, -0.08, 0.61];
  let q = M.quantize(row, 8);
  ok(q.q.join() === '80,-40,5,-127,32,95,-8,60' && q.scale.toFixed(6) === '0.010236' && q.max.toFixed(4) === '0.0042' && q.lost === 0, '8-bit row');
  q = M.quantize(row, 4);
  ok(q.q.join() === '4,-2,0,-7,2,5,0,3' && q.max.toFixed(4) === '0.0800' && q.lost === 2, '4-bit row');
  ok(M.roundHalfEven(2.5) === 2 && M.roundHalfEven(3.5) === 4 && M.roundHalfEven(-2.5) === -2, 'round half to even');
  ok(M.parseRow('a, 1') === null && M.parseRow('0,0') === null && M.parseRow(Array(13).fill(1).join(',')) === null && M.parseRow('1, -2').length === 2, 'parseRow');
  ok(M.WALK.every(s => s.out.every(l => l.length <= 37) && s.t.length <= 15), 'scene text fits the panel');
  ok(M.WALK.length === d.querySelectorAll('#walk-scrolly .step').length, 'scene data matches steps');
  // UI memory calculator: default q05 fp16
  ok(txt(d, 'mc-w') === '0.988 GB' && txt(d, 'mc-bnb') === '0.988 GB', 'UI default memory');
  ok(d.querySelectorAll('#mc-devs .dev').length === 3 && d.querySelectorAll('#mc-devs .dev.ok').length === 3, 'UI fp16 0.5B fits all devices');
  click(w, d.querySelector('#mc-model button[data-v="b7"]'));
  click(w, d.querySelector('#mc-prec button[data-v="int8"]'));
  ok(txt(d, 'mc-need') === '8.400 GB' && d.querySelectorAll('#mc-devs .dev.bad').length === 2 && txt(d, 'mc-bnb') === 'n/a', 'UI 7B int8 fits only T4');
  click(w, d.querySelector('#mc-prec button[data-v="q4"]'));
  ok(txt(d, 'mc-need') === '4.200 GB' && d.querySelectorAll('#mc-devs .dev.ok').length === 2, 'UI 7B 4-bit fits laptop');
  click(w, d.querySelector('#mc-model button[data-v="q05"]'));
  ok(txt(d, 'mc-bnb') === '0.451 GB' && /0\.451 GB/.test(d.getElementById('mc-insight').innerHTML), 'UI bnb 4-bit estimate');
  // UI quantizer
  ok(txt(d, 'qz-scale') === '0.010236' && txt(d, 'qz-max') === '0.0042' && d.getElementById('qz-msg').classList.contains('ok'), 'UI 8-bit default green');
  ok(d.querySelectorAll('#qz-table tbody tr').length === 8 && d.querySelectorAll('#qz-svg rect.orig').length === 8, 'UI table and bars');
  click(w, d.querySelector('#qz-bits button[data-v="4"]'));
  ok(txt(d, 'qz-max') === '0.0800' && d.getElementById('qz-msg').classList.contains('bad'), 'UI 4-bit loses weights red');
  click(w, d.querySelectorAll('[data-row]')[1]);
  ok(txt(d, 'qz-max') === '0.3300', 'UI outlier 4-bit max 0.33');
  click(w, d.querySelector('#qz-bits button[data-v="8"]'));
  ok(txt(d, 'qz-mean') === '0.0088', 'UI outlier 8-bit mean');
  setVal(w, d.getElementById('qz-in'), '1, x');
  ok(d.getElementById('qz-in').classList.contains('bad') && txt(d, 'qz-scale') === '?', 'UI bad input red');
};

SPECIFIC[8] = ({ w, d }) => {
  const M = w.P28;
  const f4 = x => x.toFixed(4);
  let p = M.softmax([2.1, -1.3]);
  ok(f4(p[0]) === '0.9677' && f4(p[1]) === '0.0323', 'softmax [2.1, -1.3]');
  ok(f4(M.softmax([0.4, -0.2])[0]) === '0.6457' && f4(M.softmax([-1.0, 1.5])[0]) === '0.0759', 'softmax of the other Task 4 pairs');
  ok(Math.abs(M.softmax([5.4, 2.0])[0] - M.softmax([3.4, 0])[0]) < 1e-12, 'softmax ignores a shift of all logits');
  ok(M.decide(0.70, 0.30, 0.70) === 'complaint' && M.decide(0.3, 0.7, 0.7) === 'happy' && M.decide(0.6457, 0.3543, 0.7) === 'unsure', 'decide() like the notebook');
  ok(M.check([0.9, -0.4], 0.7, 'happy').verdict === 'bad' && M.check([0.9, -0.4], 0.8, 'happy').verdict === '' && M.check([2.9, -2.4], 0.7, 'complaint').verdict === 'ok', 'verdict colours');
  const L = M.latency([41, 38, 40, 39, 120, 42, 40, 39, 41, 40]);
  ok(L.mean === 48 && L.median === 40 && L.p95 === 120 && L.perSecond.toFixed(1) === '20.8', 'latency summary');
  ok(/\(nobody else\)$/.test(M.whoCanOpen('colab', false)) && /gradio\.live link/.test(M.whoCanOpen('laptop', true)), 'who can open');
  ok(M.WALK.every(s => s.out.every(l => l.length <= 37) && s.t.length <= 15), 'scene text fits the panel');
  ok(M.WALK.length === d.querySelectorAll('#walk-scrolly .step').length, 'scene data matches steps');
  // Lab 1: default is the happy review
  const msg = () => d.getElementById('ma-msg');
  const rev = v => click(w, d.querySelector('#ma-rev button[data-v="' + v + '"]'));
  ok(txt(d, 'ma-dec') === 'Happy customer' && msg().classList.contains('ok'), 'UI default happy, green');
  ok(d.querySelectorAll('#ma-svg .bneg').length === 1 && d.querySelectorAll('#ma-svg .bpos').length === 1 && d.querySelectorAll('#ma-svg .thline').length === 1, 'UI bars and threshold');
  rev('hing');
  ok(txt(d, 'ma-neg') === '0.7858' && txt(d, 'ma-dec') === 'Complaint' && msg().classList.contains('bad'), 'UI Hinglish at 0.70 is a wrong complaint, red');
  setVal(w, d.getElementById('ma-th'), '0.8');
  ok(txt(d, 'ma-dec') === 'Not sure' && !msg().classList.contains('bad') && !msg().classList.contains('ok'), 'UI Hinglish at 0.80 goes to a person');
  rev('plain');
  ok(txt(d, 'ma-neg') === '0.8909' && msg().classList.contains('bad'), 'UI plain sentence at 0.80 is wrong');
  setVal(w, d.getElementById('ma-th'), '0.9');
  ok(txt(d, 'ma-dec') === 'Not sure', 'UI plain sentence at 0.90 goes to a person');
  rev('mixed');
  ok(txt(d, 'ma-dec') === 'Not sure' && msg().classList.contains('ok'), 'UI mixed review, not sure is right');
  setVal(w, d.getElementById('ma-th'), '0.7');
  setVal(w, d.getElementById('ma-zn'), '2.1'); setVal(w, d.getElementById('ma-zp'), '-1.3');
  ok(txt(d, 'ma-neg') === '0.9677' && txt(d, 'ma-dec') === 'Complaint' && msg().className === 'msg' && d.querySelectorAll('#ma-rev button[aria-pressed="true"]').length === 0, 'UI own logits, neutral');
  ok(/0\.9677/.test(d.getElementById('ma-insight').innerHTML), 'UI insight');
  // Lab 2
  ok(txt(d, 'wo-out') === M.whoCanOpen('colab', false) && d.getElementById('wo-msg').classList.contains('ok'), 'UI private by default, green');
  click(w, d.querySelector('#wo-share button[data-v="true"]'));
  ok(txt(d, 'wo-out') === M.whoCanOpen('colab', true) && d.getElementById('wo-msg').classList.contains('bad') && d.querySelectorAll('#wo-svg .link.cut').length === 1, 'UI share link is red');
  ok(d.querySelectorAll('#wo-key i.dash').length === 1 && /Red dashed/.test(txt(d, 'wo-key')), 'UI key names the public link');
  click(w, d.querySelector('#wo-place button[data-v="laptop"]'));
  ok(/127\.0\.0\.1/.test(txt(d, 'wo-out')), 'UI laptop address');
  click(w, d.querySelector('#wo-share button[data-v="false"]'));
  ok(d.querySelectorAll('#wo-svg .link.off').length === 1 && /Grey dashed/.test(txt(d, 'wo-key')), 'UI no public link, grey');
};

SPECIFIC[9] = ({ w, d }) => {
  const M = w.P29;
  const f4 = x => x.toFixed(4);
  ok(M.OUT_OF === 50 && M.RUBRIC.length === 7, 'rubric of 50 marks, 7 criteria');
  const s = M.score(M.SAMPLES.draft);
  ok(s.total === 32 && s.band === 'Good' && s.missing.join() === 'Safety and fairness' && s.pct === 64, 'draft 32 of 50');
  ok(M.score(M.SAMPLES.best).total === 50 && M.score(M.SAMPLES.none).band === 'Not yet' && M.score(M.SAMPLES.good).total === 36, 'sample totals');
  ok(M.band(40) === 'Excellent' && M.band(39) === 'Good' && M.band(20) === 'Pass' && M.band(19) === 'Not yet', 'bands');
  const r = M.metrics(M.MATRICES.page);
  ok(r.acc === 0.8 && f4(r.macro) === '0.7995' && f4(r.rows[2].f1) === '0.7368' && r.rows[3].fp === 3, 'worked example metrics');
  const k = M.metrics(M.MATRICES.skew);
  ok(f4(k.acc) === '0.9091' && f4(k.macro) === '0.7353' && k.rows[3].f1 === 0, 'refund always missed');
  ok(JSON.stringify(M.split(40, 0.2, 0.1)) === '{"test":8,"val":4,"train":28}' && JSON.stringify(M.split(8, 0.2, 0.1)) === '{"test":2,"val":1,"train":5}', 'split sizes');
  ok(M.WALK.every(x => x.out.every(l => l.length <= 37) && x.t.length <= 15 && x.m), 'scene text fits the panel');
  ok(M.WALK.length === d.querySelectorAll('#walk-scrolly .step').length, 'scene data matches steps');
  ok(/Milestone M1/.test(d.getElementById('walk-svg').textContent) || /Milestone M5/.test(d.getElementById('walk-svg').textContent), 'scene shows the milestone');
  // Lab 1: rubric scorer, default is Riya's draft
  ok(d.querySelectorAll('#rs-rows .rrow').length === 7 && txt(d, 'rs-total') === '32 of 50' && txt(d, 'rs-band') === 'Good' && txt(d, 'rs-pct') === '64%', 'UI draft 32');
  ok(d.getElementById('rs-safe').classList.contains('bad') && d.getElementById('rs-msg').classList.contains('bad') && d.querySelectorAll('#rs-rows .rrow.ok').length === 5 && d.querySelectorAll('#rs-rows .rrow.basic').length === 1, 'UI colours: red missing, orange basic, green good');
  ok(/Model<\/b> \(\+3 marks\)/.test(d.getElementById('rs-insight').innerHTML), 'UI next best step');
  click(w, d.querySelector('#rs-safe .seg button[data-v="2"]'));
  ok(txt(d, 'rs-total') === '36 of 50' && d.getElementById('rs-msg').classList.contains('ok'), 'UI safety Good: 36, green');
  click(w, d.querySelector('#rs-eval .seg button[data-v="3"]'));
  ok(txt(d, 'rs-total') === '42 of 50' && txt(d, 'rs-band') === 'Excellent', 'UI 42 Excellent');
  click(w, d.querySelector('[data-sample="best"]'));
  ok(txt(d, 'rs-total') === '50 of 50' && /Nothing more/.test(d.getElementById('rs-insight').textContent), 'UI all Excellent');
  click(w, d.querySelector('[data-sample="none"]'));
  ok(txt(d, 'rs-total') === '0 of 50' && txt(d, 'rs-band') === 'Not yet' && d.querySelectorAll('#rs-rows .rrow.bad').length === 7, 'UI cleared');
  ok(d.querySelectorAll('#rs-key span').length === 3, 'UI rubric colour key');
  // Lab 2: confusion matrix
  ok(txt(d, 'cm-acc') === '0.8000' && txt(d, 'cm-macro') === '0.7995' && txt(d, 'cm-n') === '40', 'UI worked example');
  ok(d.querySelectorAll('#cm-grid input.diag').length === 4 && d.querySelectorAll('#cm-grid input.miss').length === 7 && d.getElementById('cm-msg').classList.contains('ok'), 'UI cell colours');
  ok(d.querySelectorAll('#cm-table tbody tr').length === 4, 'UI per-class table');
  click(w, d.querySelector('[data-matrix="skew"]'));
  ok(txt(d, 'cm-acc') === '0.9091' && txt(d, 'cm-macro') === '0.7353' && d.getElementById('cm-msg').classList.contains('bad') && d.querySelectorAll('#cm-table tr.zero').length === 1, 'UI refund missed, red');
  setVal(w, d.getElementById('cm-3-0'), '0'); setVal(w, d.getElementById('cm-3-3'), '5');
  ok(txt(d, 'cm-acc') === '1.0000' && txt(d, 'cm-macro') === '1.0000', 'UI typed counts');
  setVal(w, d.getElementById('cm-0-0'), 'abc');
  ok(txt(d, 'cm-n') === '15', 'UI bad cell counts as 0');
};

const WANT = process.argv.slice(2).map(Number).filter(Boolean);
for (const n of (WANT.length ? WANT : [6, 7, 8, 9])) {
  const rel = 'nlp/practicals/unit-2/p2-' + n + '/index.html';
  if (!fs.existsSync(ROOT + rel)) { ok(false, rel + ' missing'); continue; }
  const before = fails;
  const P = load(rel);
  generic(P, n);
  if (SPECIFIC[n]) SPECIFIC[n](P);
  console.log(rel + ': ' + (fails === before ? 'ok' : (fails - before) + ' failures'));
}
console.log((fails ? 'FAILED ' : 'PASSED ') + passes + ' checks, ' + fails + ' failures');
process.exit(fails ? 1 : 0);
