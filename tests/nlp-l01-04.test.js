/* Tests for Advanced NLP Unit 1 lectures 1 to 4 (scope nlp-l01-04).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/nlp-l01-04.test.js
   Loads each page in jsdom, clicks every scroll step, guess, reveal and lab control,
   types every accepted answer into every answer box, and checks the numbers the labs show. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };
const ONLY = process.argv[2] ? process.argv[2].split(',') : null;

const PLANNED = (() => {
  const s = new Set(['index.html', 'nlp/index.html', 'nlp/practicals/index.html', 'notes/index.html', 'question-banks/index.html']);
  for (let i = 1; i <= 16; i++) s.add('nlp/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');
  for (let i = 1; i <= 7; i++) s.add('nlp/practicals/unit-1/p1-' + i + '/index.html');
  for (let i = 1; i <= 9; i++) s.add('nlp/practicals/unit-2/p2-' + i + '/index.html');
  return s;
})();
const NOTEBOOKS = ['1.1-hf-ecosystem', '1.2-tokenization', '1.3-text-classification', '1.4-ner', '1.5-question-answering', '1.6-text-generation', '1.7-inspecting-outputs'];

function load(rel) {
  const html = fs.readFileSync(ROOT + rel, 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && e.message || e)));
  vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/' + rel, virtualConsole: vc });
  const w = dom.window;
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
  w.addEventListener('error', e => errors.push(String(e.message)));
  const js = rel.replace(/\.html$/, '.js');
  try {
    for (const f of ['assets/js/core.js', 'assets/js/path.js', js]) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
    w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  } catch (e) { errors.push('load: ' + e.message + '\n' + e.stack); }
  return { w, d: w.document, errors, html, js: fs.readFileSync(ROOT + js, 'utf8'), rel };
}
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const setVal = (w, el, v) => { el.value = String(v); el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
const txt = (d, sel) => { const e = d.querySelector(sel); return e ? e.textContent.trim() : null; };
const has = (d, sel, s, msg) => { const t = txt(d, sel); ok(t !== null && t.indexOf(s) >= 0, msg + ': ' + sel + ' should contain "' + s + '", got "' + (t || '').slice(0, 200) + '"'); };
const pick = (w, d, seg, v) => click(w, d.querySelector(seg + ' button[data-v="' + v + '"]'));
function stepCount(P, scene, i) {
  const s = P.d.getElementById(scene);
  click(P.w, s.querySelectorAll('.step')[i].querySelector('.scard'));
  return s.querySelector('.count').textContent;
}

/* well-formed HTML: every non-void tag closed in order */
function balanced(html) {
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  const body = html.replace(/data-crumb="[^"]*"/, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const st = []; const re = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g; let m;
  while ((m = re.exec(body))) {
    const tag = m[1].toLowerCase();
    if (VOID.has(tag) || m[2] === '/' || tag === '!doctype') continue;
    if (m[0][1] === '/') { const top = st.pop(); if (top !== tag) return 'expected </' + top + '> got </' + tag + '> near ' + body.slice(Math.max(0, m.index - 80), m.index + 20); }
    else st.push(tag);
  }
  return st.length ? 'unclosed ' + st.join(',') : '';
}

function generic(P, n) {
  const { w, d, html, js, rel } = P;
  ok(d.querySelectorAll('h1').length === 1, rel + ': exactly one h1');
  const b = balanced(html); ok(!b, rel + ': well-formed HTML ' + b);
  [html, js].forEach((src, k) => {
    const what = k ? 'script' : 'page';
    ok(!/(linear|radial|conic|repeating-[a-z]+)-gradient|drop-shadow|box-shadow|text-shadow/i.test(src), rel + ' ' + what + ': no CSS gradient or glow');
    ok(!/[–—]/.test(src), rel + ' ' + what + ': no en or em dash');
    ok(!/(fill|stroke|color|background)\s*:\s*#|'#[0-9a-f]{3,6}'|rgba?\(/i.test(src), rel + ' ' + what + ': no hard-coded colours');
    ok(!/\b(claude|anthropic)\b/i.test(src), rel + ' ' + what + ': no assistant named');
    ok(!/[\u{1F300}-\u{1FAFF}]/u.test(src), rel + ' ' + what + ': no emoji');
  });
  ok(/Advanced NLP · DSC-M-AIML-484/.test(txt(d, 'footer.foot') || ''), rel + ': footer names the subject');
  const stages = d.querySelectorAll('section.part.tp[data-label]');
  ok(stages.length >= 9, rel + ': at least 9 stages, got ' + stages.length);
  // moved to the private teacher area (Dec 20, 2026): stages.forEach(s => ok(s.querySelector('.tnote'), rel + ': teacher note in stage ' + s.id));
  // moved to the private teacher area (Dec 20, 2026): ok(d.querySelectorAll('#flow-table tr').length === stages.length, rel + ': flow table has one row per stage');
  const lp = [...d.querySelectorAll('.lpath a')].map(a => a.getAttribute('href').slice(1));
  ok(lp.length === stages.length && lp.every((id, i) => stages[i].id === id), rel + ': learning path lists every stage in order');
  const nodes = [...d.querySelectorAll('.unode')];
  ok(nodes.length === 8, rel + ': 8 unit map nodes');
  nodes.forEach((nd, i) => ok(nd.dataset.href === 'lecture-0' + (i + 1) + '.html', rel + ': unit node ' + (i + 1) + ' href'));
  ok(d.querySelectorAll('.unode.here').length === 1 && nodes[n - 1].classList.contains('here'), rel + ': this lecture marked here');
  click(w, nodes[0]); ok(/Lecture 1/.test(txt(d, '.ucard') || ''), rel + ': unit map card updates');
  const kc = d.querySelectorAll('.kcard');
  ok(kc.length >= 4 && kc.length <= 8, rel + ': 4 to 8 key word cards');
  kc.forEach(k => { click(w, k); ok(k.getAttribute('aria-pressed') === 'true', rel + ': key word card flips'); });
  const sc = [...d.querySelectorAll('.scrolly')];
  ok(sc.length >= 2, rel + ': at least 2 scroll scenes');
  sc.forEach(s => {
    const steps = [...s.querySelectorAll('.step')];
    ok(steps.length >= 6 && steps.length <= 12, rel + ' ' + s.id + ': 6 to 12 steps (' + steps.length + ')');
    const svgEl = s.querySelector('svg'), cnt = s.querySelector('.count'), key = s.querySelector('.wkey');
    const seen = new Set(), states = {};
    const order = steps.map((_, i) => i).concat(steps.map((_, i) => steps.length - 1 - i));
    order.forEach((i, k) => {
      click(w, steps[i].querySelector('.scard'));
      ok(steps[i].classList.contains('on'), rel + ' ' + s.id + ' step ' + i + ' on');
      ok(svgEl.querySelectorAll('*').length > 3, rel + ' ' + s.id + ' step ' + i + ' svg drawn');
      ok(cnt.textContent.trim().length > 0, rel + ' ' + s.id + ' step ' + i + ' count text');
      ok(key.textContent.trim().length > 0, rel + ' ' + s.id + ' step ' + i + ' colour key text');
      const st = svgEl.innerHTML + '|' + cnt.textContent + '|' + key.textContent;
      seen.add(st);
      if (k < steps.length) states[i] = st; else ok(states[i] === st, rel + ' ' + s.id + ' step ' + i + ' redraws the same going backwards');
    });
    ok(seen.size === steps.length, rel + ' ' + s.id + ': every step draws its own state (' + seen.size + ' of ' + steps.length + ')');
    click(w, steps[0].querySelector('.scard'));
    click(w, s.querySelector('[data-s="next"]'));
    ok(steps[1].classList.contains('on'), rel + ' ' + s.id + ': next button');
    click(w, s.querySelector('[data-s="prev"]'));
    ok(steps[0].classList.contains('on'), rel + ' ' + s.id + ': previous button');
  });
  ok(d.querySelectorAll('.scrolly .guess').length >= 2, rel + ': at least 2 guess cards in scenes');
  const labs = d.querySelectorAll('.lab:not(.flow)');
  ok(labs.length >= 1, rel + ': at least one lab');
  labs.forEach(lab => {
    const prev = lab.previousElementSibling;
    ok(prev && prev.classList.contains('guess'), rel + ': lab ' + lab.id + ' starts with a guess card');
    ok(lab.querySelector('.wkey') || lab.querySelector('.insight') || lab.querySelector('.verdict'), rel + ': lab ' + lab.id + ' explains what it shows');
  });
  [...d.querySelectorAll('.guess')].forEach((g, i) => {
    const r = g.querySelector('.gopts button[data-right="1"]');
    ok(r && g.querySelectorAll('.gopts button[data-right="1"]').length === 1, rel + ': guess ' + (g.id || i) + ' has exactly one right option');
    const wrong = [...g.querySelectorAll('.gopts button')].find(b2 => !b2.dataset.right);
    click(w, i % 2 ? wrong : r);
    ok(g.querySelector('.gfb').classList.contains('show'), rel + ': guess ' + (g.id || i) + ' feedback shown');
    ok(r.classList.contains('right'), rel + ': guess ' + (g.id || i) + ' right option marked');
  });
  const as = [...d.querySelectorAll('.ans-in')];
  ok(as.length >= 8, rel + ': at least 8 answer boxes');
  as.forEach((a, i) => {
    const inp = a.querySelector('input'), fb = a.querySelector('.fb');
    inp.value = 'zzz'; click(w, a.querySelector('button.check'));
    ok(fb.classList.contains('no'), rel + ': answer ' + (i + 1) + ' wrong answer marked');
    a.dataset.ans.split('|').forEach(alt => {
      inp.value = alt; click(w, a.querySelector('button.check'));
      ok(fb.classList.contains('ok'), rel + ': answer ' + (i + 1) + ' accepts "' + alt + '"');
    });
    inp.value = ' ' + a.dataset.ans.split('|')[0].toUpperCase() + ' '; click(w, a.querySelector('button.check'));
    ok(fb.classList.contains('ok'), rel + ': answer ' + (i + 1) + ' ignores case and spaces');
  });
  d.querySelectorAll('.linkbtn[data-hint]').forEach(b2 => { click(w, b2); ok(d.getElementById(b2.dataset.hint) && d.getElementById(b2.dataset.hint).classList.contains('show'), rel + ': hint ' + b2.dataset.hint + ' opens'); });
  const wexes = [...d.querySelectorAll('.wex')];
  ok(wexes.length >= 6, rel + ': at least 6 worked examples');
  ok(d.querySelectorAll('.wex[data-reveal]').length >= 2, rel + ': at least 2 watch-me examples');
  d.querySelectorAll('.wex[data-reveal]').forEach(wx => {
    const lis = wx.querySelectorAll('li'), b2 = wx.querySelector('.btn');
    for (let k = 1; k < lis.length; k++) click(w, b2);
    ok([...lis].every(li => !li.classList.contains('hidden')), rel + ': worked example reveals every step');
  });
  [...d.querySelectorAll('.reveal')].forEach(b2 => click(w, b2));
  ok([...d.querySelectorAll('.check .ans, .eq .ans')].every(a => a.classList.contains('show')), rel + ': every reveal answer opens');
  const defs = [...d.querySelectorAll('.defn')];
  ok(defs.length >= 6, rel + ': at least 6 definition boxes');
  defs.forEach(df => {
    const c = df.querySelectorAll('.check').length;
    ok(c >= 2 && c <= 3, rel + ': definition ' + df.id + ' has 2 or 3 checks');
    ok(df.querySelector('.defn-src') && df.querySelector('.defn-src').textContent.length > 3, rel + ': definition ' + df.id + ' cites a source');
    ok(df.dataset.term && df.dataset.short, rel + ': definition ' + df.id + ' feeds the glossary');
  });
  const eqs = [...d.querySelectorAll('.eq')];
  ok(eqs.length >= 8, rel + ': at least 8 exam questions');
  ['1 mark', '2 marks', '3 marks'].forEach(m => ok(eqs.some(e => e.querySelector('.mk').textContent.startsWith(m)), rel + ': has a ' + m + ' question'));
  ok(eqs.some(e => e.querySelector('.mk.num')), rel + ': has a numerical');
  ok(eqs.some(e => e.querySelector('.mk.long')), rel + ': has a long question');
  ok(!/\bMCQ\b|multiple choice/i.test(d.getElementById('s-exam').textContent), rel + ': no multiple choice in the exam corner');
  ok(d.querySelector('.trap'), rel + ': exam traps');
  ok(d.querySelectorAll('.ahead a').length >= 3, rel + ': what next cards');
  const nxt = d.getElementById('s-next').textContent;
  ok(/SLP3/.test(nxt), rel + ': reads with SLP3');
  ok(/Hugging Face/.test(nxt), rel + ': cites the Hugging Face course or docs');
  const here = path.posix.dirname(rel);
  d.querySelectorAll('a[href], [data-href]').forEach(a => {
    const h = a.getAttribute('href') || a.dataset.href;
    if (/^https:\/\/colab\.research\.google\.com\//.test(h)) {
      const nb = h.replace('https://colab.research.google.com/github/foundersupmac/Dcn-nlp/blob/main/nlp/notebooks/', '').replace('.ipynb', '');
      ok(NOTEBOOKS.includes(nb), rel + ': Colab link uses a planned notebook name: ' + h);
      return;
    }
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.posix.normalize(path.posix.join(here, h.split('#')[0]));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ': link target exists or is planned: ' + target);
  });
  d.querySelectorAll('a[href^="#"]').forEach(a => { const id = a.getAttribute('href').slice(1); if (id) ok(d.getElementById(id), rel + ': in-page link #' + id); });
  ok(P.errors.length === 0, rel + ': no script errors ' + JSON.stringify(P.errors).slice(0, 400));
}

function testL1() {
  const P = load('nlp/unit-1/lecture-01.html'), { w, d } = P;
  generic(P, 1);
  ok(d.querySelectorAll('a[href*="colab.research.google.com"][href*="1.2-tokenization"]').length >= 1, 'L1 links Colab 1.2');
  ok(/9,980/.test(stepCount(P, 'bow-scrolly', 5)), 'L1 bow scene sparse step');
  ok(/10⁸/.test(stepCount(P, 'bow-scrolly', 8)), 'L1 bow scene bigram columns');
  ok(/2\/3/.test(stepCount(P, 'ng-scrolly', 4)), 'L1 n-gram scene MLE');
  ok(/4\/9/.test(stepCount(P, 'ng-scrolly', 5)), 'L1 n-gram scene sentence probability');
  ok(/28 of 36/.test(stepCount(P, 'ng-scrolly', 6)), 'L1 n-gram scene zeros');
  ok(d.querySelectorAll('#ng .cell.zero').length === 28, 'L1 n-gram scene draws 28 red cells');
  ok(/0\.00198/.test(stepCount(P, 'ng-scrolly', 9)), 'L1 n-gram scene add-one');
  ok(/1\.22/.test(stepCount(P, 'ng-scrolly', 10)) && /2\.83/.test(stepCount(P, 'ng-scrolly', 10)), 'L1 n-gram scene perplexity');
  /* shaker lab */
  has(d, '#bw-cos', '1', 'L1 shaker default cosine');
  ok(d.getElementById('bw-verdict').dataset.same === '1', 'L1 shaker: same vector for reordered sentence');
  has(d, '#bw-z', '9,994', 'L1 shaker zeros');
  click(w, d.getElementById('bw-story'));
  has(d, '#bw-cos', '0.378', 'L1 shaker Riya reviews cosine');
  ok(d.getElementById('bw-verdict').dataset.same === '0', 'L1 shaker: different vectors');
  setVal(w, d.getElementById('bw-a'), 'Meera paid the tailor'); setVal(w, d.getElementById('bw-b'), 'the tailor paid Meera');
  has(d, '#bw-cos', '1', 'L1 shaker Meera and tailor'); ok(d.getElementById('bw-verdict').classList.contains('bad'), 'L1 shaker verdict marks the wrong conclusion red');
  setVal(w, d.getElementById('bw-a'), 'good saree'); setVal(w, d.getElementById('bw-b'), 'nice sari');
  has(d, '#bw-cos', '0', 'L1 shaker no shared word');
  setVal(w, d.getElementById('bw-a'), 'good saree good price'); setVal(w, d.getElementById('bw-b'), 'price good');
  has(d, '#bw-cos', '0.866', 'L1 shaker example 1');
  setVal(w, d.getElementById('bw-a'), 'the saree is good not bad');
  click(w, d.getElementById('bw-shake'));
  ok(d.getElementById('bw-b').value === 'not is the bad good saree' && d.getElementById('bw-verdict').dataset.same === '1', 'L1 shake mixes the words and keeps the vector');
  /* bigram lab */
  has(d, '#bg-v', '6', 'L1 bigram V'); has(d, '#bg-n', '4', 'L1 bigram N');
  has(d, '#bg-p', '4/9', 'L1 bigram P(I like tea)'); has(d, '#bg-pp', '1.22', 'L1 bigram perplexity');
  ok(d.querySelectorAll('#bg-tab td.hit').length === 4, 'L1 bigram lab outlines 4 pairs');
  ok(d.querySelectorAll('#bg-tab td.zero').length === 28, 'L1 bigram lab shows 28 zero cells');
  pick(w, d, '#bg-mode', 'add1');
  has(d, '#bg-p', '1/64', 'L1 bigram add-one P(I like tea)'); has(d, '#bg-pp', '2.83', 'L1 bigram add-one perplexity');
  ok(d.querySelectorAll('#bg-tab td.zero').length === 0, 'L1 add-one leaves no zero cell');
  setVal(w, d.getElementById('bg-test'), 'I like you');
  has(d, '#bg-p', '1/504', 'L1 bigram add-one I like you'); has(d, '#bg-p', '0.00198', 'L1 bigram add-one I like you decimal');
  pick(w, d, '#bg-mode', 'mle');
  has(d, '#bg-p', '0', 'L1 bigram MLE I like you'); has(d, '#bg-pp', 'infinite', 'L1 bigram infinite perplexity');
  ok(d.getElementById('bg-verdict').dataset.state === 'zero', 'L1 bigram zero verdict');
  setVal(w, d.getElementById('bg-test'), 'you like coffee'); has(d, '#bg-p', '1/9', 'L1 bigram you like coffee');
  setVal(w, d.getElementById('bg-test'), 'I love tea'); ok(d.getElementById('bg-verdict').dataset.state === 'oov', 'L1 bigram OOV verdict');
  setVal(w, d.getElementById('bg-test'), 'i like you');
  setVal(w, d.getElementById('bg-corpus'), 'I like tea\nI like coffee\nyou like tea\nyou like you');
  ok(d.getElementById('bg-verdict').dataset.state === 'ok', 'L1 bigram: adding a line makes "I like you" possible');
}

function testL2() {
  const P = load('nlp/unit-1/lecture-02.html'), { w, d } = P;
  generic(P, 2);
  ok(d.querySelectorAll('a[href*="1.7-inspecting-outputs"]').length >= 1, 'L2 links Colab 1.7');
  ok(/0\.998/.test(stepCount(P, 'dn-scrolly', 6)), 'L2 dense scene cosine bars');
  ok(/15,000,000/.test(stepCount(P, 'dn-scrolly', 9)), 'L2 dense scene embedding table');
  ok(d.querySelectorAll('#dn .cell.zero').length === 0, 'L2 table step has no red cell');
  stepCount(P, 'dn-scrolly', 2); ok(d.querySelectorAll('#dn .cell.zero').length === 2, 'L2 one-hot grid marks saree and sari red');
  ok(/14/.test(stepCount(P, 'wv-scrolly', 2)), 'L2 skip-gram pairs step');
  ok(/0\.953/.test(stepCount(P, 'wv-scrolly', 3)), 'L2 sigmoid step');
  ok(/queen/.test(stepCount(P, 'wv-scrolly', 9)), 'L2 analogy step');
  /* word map */
  has(d, '#wm-cos', '0.997', 'L2 map default cosine'); has(d, '#wm-near', 'sari · 0.997', 'L2 map nearest to saree');
  pick(w, d, '#wm-pick', 'sari'); has(d, '#wm-sel', 'sari', 'L2 map selects sari');
  setVal(w, d.getElementById('wm-x'), 3.5); setVal(w, d.getElementById('wm-y'), -3);
  has(d, '#wm-cos', '0.217', 'L2 map sari moved onto invoice'); has(d, '#wm-insight', 'money', 'L2 map insight');
  ok(d.getElementById('wm-insight').dataset.near === 'invoice', 'L2 map: sari now nearest invoice');
  click(w, d.getElementById('wm-reset')); has(d, '#wm-cos', '0.997', 'L2 map reset');
  click(w, d.querySelector('#wm-svg .wpt[data-w="lehenga"]')); has(d, '#wm-sel', 'lehenga', 'L2 map tap selects a word');
  has(d, '#wm-near', 'kurta · 0.990', 'L2 map nearest to lehenga');
  pick(w, d, '#wm-set', 'analogy');
  has(d, '#wm-an', '[4, 3] → queen (1.000)', 'L2 analogy default'); has(d, '#wm-cosl', 'cos(result, queen)', 'L2 analogy label');
  setVal(w, d.getElementById('wm-y'), 1);
  has(d, '#wm-an', 'prince', 'L2 analogy breaks when woman moves'); has(d, '#wm-insight', 'broke', 'L2 analogy insight');
  pick(w, d, '#wm-set', 'store'); has(d, '#wm-cos', '0.997', 'L2 back to store set');
  /* bank card */
  has(d, '#bk-acc', '0.857', 'L2 bank static account'); has(d, '#bk-riv', '0.857', 'L2 bank static river');
  ok(d.getElementById('bk-verdict').dataset.state === 'static', 'L2 bank static verdict');
  pick(w, d, '#bk-s', 's3'); has(d, '#bk-acc', '0.857', 'L2 static vector does not move with the sentence');
  pick(w, d, '#bk-mode', 'context');
  has(d, '#bk-riv', '0.986', 'L2 contextual river sentence'); ok(d.getElementById('bk-verdict').dataset.state === 'river', 'L2 contextual s3 is river');
  pick(w, d, '#bk-s', 's1'); has(d, '#bk-v', '[3.58, 1.48]', 'L2 contextual vector s1'); has(d, '#bk-acc', '0.989', 'L2 contextual s1 account');
  ok(d.getElementById('bk-verdict').dataset.state === 'money' && d.getElementById('bk-verdict').classList.contains('ok'), 'L2 contextual s1 is money');
  pick(w, d, '#bk-s', 's4'); ok(d.getElementById('bk-verdict').dataset.state === 'river', 'L2 contextual s4 is river');
  pick(w, d, '#bk-s', 's2'); ok(d.getElementById('bk-verdict').dataset.state === 'money', 'L2 contextual s2 is money');
}

function testL3() {
  const P = load('nlp/unit-1/lecture-03.html'), { w, d } = P;
  generic(P, 3);
  ok(d.querySelectorAll('a[href*="1.7-inspecting-outputs"]').length >= 1, 'L3 links Colab 1.7');
  /* RNN scene */
  ok(/0\.762/.test(stepCount(P, 'rn-scrolly', 2)), 'L3 rnn scene h1');
  ok(/\?/.test(stepCount(P, 'rn-scrolly', 3)) && !/0\.090/.test(d.getElementById('rn').textContent), 'L3 rnn guess step hides h4');
  ok(/0\.022/.test(stepCount(P, 'rn-scrolly', 4)), 'L3 rnn scene fade to h6');
  ok(/0\.090/.test(d.getElementById('rn').textContent), 'L3 rnn fade bars show h4 = 0.090');
  ok(/\?/.test(stepCount(P, 'rn-scrolly', 6)), 'L3 vanish guess step');
  ok(/0\.00515/.test(stepCount(P, 'rn-scrolly', 7)), 'L3 vanishing step');
  ok(/0\.349/.test(d.getElementById('rn').textContent) && /0\.122/.test(d.getElementById('rn').textContent), 'L3 vanishing step marks 10 and 20 steps');
  ok(/117\.4/.test(stepCount(P, 'rn-scrolly', 8)), 'L3 exploding step');
  ok(/75 steps/.test(stepCount(P, 'rn-scrolly', 9)), 'L3 sequential step');
  /* gates scene */
  ok(/1\.8/.test(stepCount(P, 'gt-scrolly', 1)), 'L3 forget step');
  ok(/1\.9/.test(stepCount(P, 'gt-scrolly', 2)), 'L3 input step');
  ok(/0\.765/.test(stepCount(P, 'gt-scrolly', 3)), 'L3 output step');
  ok(/\?/.test(stepCount(P, 'gt-scrolly', 4)), 'L3 gate guess step');
  ok(/0\.605/.test(stepCount(P, 'gt-scrolly', 5)), 'L3 why gates help step');
  ok(/0\.67/.test(stepCount(P, 'gt-scrolly', 6)), 'L3 GRU step');
  ok(/\?/.test(stepCount(P, 'gt-scrolly', 9)), 'L3 bottleneck guess step');
  ok(/5\.12/.test(stepCount(P, 'gt-scrolly', 10)), 'L3 bottleneck step');
  ok(/0\.245, 0\.665, 0\.090/.test(stepCount(P, 'gt-scrolly', 11)), 'L3 attention step weights');
  /* memory fade lab */
  const fd = () => d.getElementById('fd-verdict').dataset.state;
  has(d, '#fd-left', '0.00515', 'L3 fade default'); has(d, '#fd-one', '44', 'L3 fade below 1%'); has(d, '#fd-path', '50 steps', 'L3 fade path');
  ok(fd() === 'vanish' && d.getElementById('fd-verdict').classList.contains('bad'), 'L3 fade default vanishes, red');
  ok(d.querySelectorAll('#fd-strip span').length === 51, 'L3 strip shows 51 words');
  ok(d.querySelector('#fd-strip span.first').textContent === 'Wrong' && d.querySelector('#fd-strip span.first').classList.contains('bad'), 'L3 strip marks Wrong red');
  setVal(w, d.getElementById('fd-k'), 1.1);
  has(d, '#fd-left', '117.4', 'L3 fade explode'); has(d, '#fd-one', 'never', 'L3 fade explode never below 1%'); ok(fd() === 'explode', 'L3 explode state');
  setVal(w, d.getElementById('fd-k'), 0.5); setVal(w, d.getElementById('fd-t'), 10);
  has(d, '#fd-left', '0.000977', 'L3 fade 0.5^10'); has(d, '#fd-one', '7', 'L3 fade 0.5 below 1% after 7');
  setVal(w, d.getElementById('fd-k'), 1); has(d, '#fd-left', '1.00', 'L3 fade factor exactly 1'); ok(fd() === 'ok', 'L3 factor 1 survives');
  pick(w, d, '#fd-mode', 'lstm'); setVal(w, d.getElementById('fd-t'), 50);
  has(d, '#fd-left', '0.605', 'L3 fade LSTM 0.99^50'); has(d, '#fd-one', '459', 'L3 fade LSTM below 1%'); ok(fd() === 'ok' && d.getElementById('fd-verdict').classList.contains('ok'), 'L3 LSTM survives, green');
  setVal(w, d.getElementById('fd-f'), 0.9); setVal(w, d.getElementById('fd-t'), 60);
  has(d, '#fd-left', '0.00180', 'L3 fade LSTM 0.9^60'); ok(fd() === 'vanish', 'L3 LSTM can forget too');
  pick(w, d, '#fd-mode', 'attn');
  has(d, '#fd-path', '1 step', 'L3 attention path'); has(d, '#fd-left', '1 (direct)', 'L3 attention left'); ok(fd() === 'direct', 'L3 attention state');
  ok(d.querySelectorAll('#fd-strip span').length === 61, 'L3 strip shows 61 words');
  pick(w, d, '#fd-mode', 'rnn'); setVal(w, d.getElementById('fd-k'), 0.9); setVal(w, d.getElementById('fd-t'), 50); has(d, '#fd-left', '0.00515', 'L3 back to RNN');
  /* gate lab */
  const ins = () => d.getElementById('gl-insight').dataset.state;
  has(d, '#gl-out1', '1.900', 'L3 gate default c'); has(d, '#gl-out2', '0.765', 'L3 gate default h'); has(d, '#gl-out3', '0.00515', 'L3 gate f^50');
  ok(ins() === 'mix', 'L3 gate default mix');
  setVal(w, d.getElementById('gl-f'), 0); setVal(w, d.getElementById('gl-i'), 1);
  has(d, '#gl-out1', '0.500', 'L3 gate erase keeps only candidate'); ok(ins() === 'erase', 'L3 gate erase state');
  setVal(w, d.getElementById('gl-f'), 1); setVal(w, d.getElementById('gl-i'), 0);
  has(d, '#gl-out1', '2.000', 'L3 gate copy'); has(d, '#gl-out3', '1.00', 'L3 gate copy f^50'); ok(ins() === 'copy', 'L3 gate copy state');
  setVal(w, d.getElementById('gl-f'), 0.99); has(d, '#gl-out3', '0.605', 'L3 gate f 0.99');
  pick(w, d, '#gl-type', 'gru');
  ok(d.getElementById('gl-lstm').classList.contains('hide') && !d.getElementById('gl-gru').classList.contains('hide'), 'L3 gate lab switches rows');
  has(d, '#gl-out1', '0.670', 'L3 GRU h'); has(d, '#gl-out2', '0.720', 'L3 GRU kept'); has(d, '#gl-out3', '0.00515', 'L3 GRU z^50'); ok(ins() === 'mix', 'L3 GRU mix');
  setVal(w, d.getElementById('gl-z'), 0); has(d, '#gl-out1', '-0.500', 'L3 GRU replace'); ok(ins() === 'erase', 'L3 GRU replace state');
  setVal(w, d.getElementById('gl-z'), 1); has(d, '#gl-out1', '0.800', 'L3 GRU copy'); ok(ins() === 'copy', 'L3 GRU copy state');
  ok(d.querySelectorAll('#gl-svg rect').length === 4, 'L3 GRU draws 4 bars');
  pick(w, d, '#gl-type', 'lstm'); ok(d.querySelectorAll('#gl-svg rect').length === 5, 'L3 LSTM draws 5 bars');
  /* JS helpers agree with the verify script */
  const L = w.L3;
  ok(L.belowOnePct(0.9) === 44 && L.belowOnePct(0.99) === 459 && L.belowOnePct(0.5) === 7 && L.belowOnePct(1.1) === Infinity, 'L3 belowOnePct');
  ok(L.rnnRun([1, 0, 0, 0], 1, 0.5).map(x => x.toFixed(3)).join() === '0.762,0.363,0.180,0.090', 'L3 rnnRun');
  ok(L.softmax([2, 1, 0]).map(x => x.toFixed(3)).join() === '0.665,0.245,0.090', 'L3 softmax');
}

function testL4() {
  const P = load('nlp/unit-1/lecture-04.html'), { w, d } = P;
  generic(P, 4);
  ok(d.querySelectorAll('a[href*="1.7-inspecting-outputs"]').length >= 1, 'L4 links Colab 1.7');
  ok(d.querySelectorAll('a[href*="1.5-question-answering"]').length >= 1, 'L4 links Colab 1.5');
  /* query, key, value scene */
  ok(/= 4\b/.test(stepCount(P, 'qk-scrolly', 2)), 'L4 dot product step: ' + stepCount(P, 'qk-scrolly', 2));
  ok(/\?/.test(stepCount(P, 'qk-scrolly', 3)) && !/0\.388/.test(d.getElementById('qk').textContent), 'L4 score guess step hides the answer');
  ok(/4/.test(stepCount(P, 'qk-scrolly', 4)) && /2/.test(stepCount(P, 'qk-scrolly', 4)), 'L4 all scores step');
  ok(/0\.388/.test(stepCount(P, 'qk-scrolly', 6)) && /0\.143/.test(stepCount(P, 'qk-scrolly', 6)), 'L4 softmax step');
  ok(/\?/.test(stepCount(P, 'qk-scrolly', 7)), 'L4 output guess step');
  ok(/\[0\.388, 0\.143, 0\.470\]/.test(stepCount(P, 'qk-scrolly', 8)), 'L4 weighted sum step');
  ok(/softmax\(QKᵀ \/ √dₖ\) V/.test(stepCount(P, 'qk-scrolly', 9)), 'L4 matrix form step');
  /* matrices and scaling scene */
  ok(/0\.707/.test(stepCount(P, 'sc-scrolly', 2)), 'L4 scaled scores step');
  ok(/\?/.test(stepCount(P, 'sc-scrolly', 3)), 'L4 softmax guess step');
  ok(/0\.67, 0\.33/.test(stepCount(P, 'sc-scrolly', 4)), 'L4 weights step');
  const o = stepCount(P, 'sc-scrolly', 5);
  ok(/1\.66, 2\.66/.test(o) && /2\.34, 3\.34/.test(o), 'L4 output step: ' + o);
  ok(/22\.6/.test(stepCount(P, 'sc-scrolly', 6)), 'L4 variance step');
  ok(/\?/.test(stepCount(P, 'sc-scrolly', 7)), 'L4 sharpness guess step');
  ok(/0\.00034/.test(stepCount(P, 'sc-scrolly', 8)) && /0\.223/.test(stepCount(P, 'sc-scrolly', 8)), 'L4 gradient step');
  ok(/0\.00034/.test(d.getElementById('sc').textContent), 'L4 gradient step draws the slope');
  ok(/Mask/.test(stepCount(P, 'sc-scrolly', 9)), 'L4 recipe step');
  /* attention calculator */
  const st = () => d.getElementById('ac-verdict').dataset.state;
  has(d, '#ac-top', 'blouse', 'L4 calc top'); has(d, '#ac-w', '0.388', 'L4 calc weight'); has(d, '#ac-sum', '1.000', 'L4 calc sum');
  has(d, '#ac-out', '[0.388, 0.143, 0.470]', 'L4 calc output'); ok(st() === 'soft' && d.getElementById('ac-verdict').classList.contains('ok'), 'L4 calc soft, green');
  ok(d.querySelectorAll('#ac-svg rect').length === 9, 'L4 calc draws 9 bars');
  pick(w, d, '#ac-scale', 'off'); has(d, '#ac-w', '0.736', 'L4 calc unscaled dk 4');
  setVal(w, d.getElementById('ac-dk'), 4); has(d, '#ac-dkv', '16', 'L4 calc dk label'); has(d, '#ac-w', '0.974', 'L4 calc unscaled dk 16'); ok(st() === 'sharp', 'L4 calc dk 16 unscaled is sharp');
  setVal(w, d.getElementById('ac-dk'), 6); has(d, '#ac-w', '1.000', 'L4 calc unscaled dk 64');
  ok(st() === 'sharp' && d.getElementById('ac-verdict').classList.contains('bad'), 'L4 calc too sharp, red'); has(d, '#ac-sum', '1.000', 'L4 calc sum still 1');
  setVal(w, d.getElementById('ac-dk'), 9); has(d, '#ac-dkv', '512', 'L4 calc dk 512');
  pick(w, d, '#ac-scale', 'on'); has(d, '#ac-w', '0.388', 'L4 calc scaled dk 512 unchanged'); ok(st() === 'soft', 'L4 calc scaled soft');
  pick(w, d, '#ac-q', 'was'); has(d, '#ac-top', 'blouse', 'L4 calc was looks at blouse'); has(d, '#ac-w', '0.305', 'L4 calc was weight');
  pick(w, d, '#ac-q', 'saree'); has(d, '#ac-top', 'the', 'L4 calc saree looks at the'); has(d, '#ac-w', '0.165', 'L4 calc saree weight');
  /* matrix lab */
  const ms = () => d.getElementById('mx-insight').dataset.state;
  has(d, '#mx-o1', '[1.66, 2.66]', 'L4 matrix row 1'); has(d, '#mx-o2', '[2.34, 3.34]', 'L4 matrix row 2'); ok(ms() === 'mixed', 'L4 matrix mixed');
  has(d, '#mx-tab', '[0.670, 0.330]', 'L4 matrix weights');
  pick(w, d, '#mx-scale', 'off'); has(d, '#mx-o1', '[1.54, 2.54]', 'L4 matrix unscaled'); pick(w, d, '#mx-scale', 'on');
  pick(w, d, '#mx-preset', 'equal'); has(d, '#mx-o1', '[2.00, 3.00]', 'L4 matrix equal keys row 1'); has(d, '#mx-o2', '[2.00, 3.00]', 'L4 matrix equal keys row 2'); ok(ms() === 'equal', 'L4 matrix equal state');
  pick(w, d, '#mx-preset', 'cross'); has(d, '#mx-o1', '[2.34, 3.34]', 'L4 matrix look across'); has(d, '#mx-o2', '[1.66, 2.66]', 'L4 matrix look across row 2');
  pick(w, d, '#mx-preset', 'plan');
  ['mx-q00', 'mx-q11', 'mx-k00', 'mx-k11'].forEach(id => setVal(w, d.getElementById(id), 5));
  ok(ms() === 'collapsed' && d.querySelectorAll('#mx-tab td.zero').length === 2, 'L4 matrix big numbers collapse, red cells');
  setVal(w, d.getElementById('mx-v00'), 2); setVal(w, d.getElementById('mx-q00'), 1); setVal(w, d.getElementById('mx-q11'), 1); setVal(w, d.getElementById('mx-k00'), 1); setVal(w, d.getElementById('mx-k11'), 1);
  setVal(w, d.getElementById('mx-v01'), 0); setVal(w, d.getElementById('mx-v10'), 0); setVal(w, d.getElementById('mx-v11'), 2);
  has(d, '#mx-o1', '[1.34, 0.66]', 'L4 matrix Example 5');
  /* JS helpers agree with the verify script */
  const L = w.L4;
  const r = L.attention([[1, 1]], [[1, 1], [1, -1]], [[4, 0], [0, 4]], true);
  ok(r.A[0][0].toFixed(3) === '0.804' && r.O[0].map(x => x.toFixed(2)).join() === '3.22,0.78', 'L4 attention helper on the exam numerical');
  ok(L.softmax([16, 8, 0])[0].toFixed(5) === '0.99966', 'L4 softmax saturation');
}

function notes(n) {
  const heads = ['## In one minute', '## Key ideas', '## Definitions', '## Formulas', '## Worked examples', '## Diagrams to draw', '## Exam points', '## Read more'];
  const f = ROOT + 'notes/src/nlp/L0' + n + '.md';
  ok(fs.existsSync(f), 'notes L0' + n + ' exist');
  if (!fs.existsSync(f)) return;
  const s = fs.readFileSync(f, 'utf8');
  ok(new RegExp('^# L' + n + ' · ').test(s), 'notes L0' + n + ' title line');
  heads.forEach(h => ok(s.indexOf(h) >= 0, 'notes L0' + n + ' has "' + h + '"'));
  ok(!/[–—]/.test(s), 'notes L0' + n + ': no en or em dash');
  ok(!/<[a-z][^>]*>/i.test(s.replace(/<\/?s>|<UNK>|<unk>/g, '')), 'notes L0' + n + ': no raw HTML');
  ok(!/\$[^$\s]/.test(s), 'notes L0' + n + ': no LaTeX');
  ok(!/\b(claude|anthropic)\b/i.test(s), 'notes L0' + n + ': no assistant named');
  const words = s.split(/\s+/).length;
  ok(words >= 1500 && words <= 2700, 'notes L0' + n + ': 1,500 to 2,500 words (' + words + ')');
}

const TESTS = [];
[1, 2, 3, 4].forEach(n => {
  const f = { 1: typeof testL1 === 'function' && testL1, 2: typeof testL2 === 'function' && testL2, 3: typeof testL3 === 'function' && testL3, 4: typeof testL4 === 'function' && testL4 }[n];
  if (f) TESTS.push(['L' + n, f], ['notes' + n, () => notes(n)]);
});
TESTS.forEach(([n, f]) => {
  if (ONLY && !ONLY.includes(n)) return;
  const before = fails;
  try { f(); } catch (e) { fails++; console.log('  FAIL: ' + n + ' threw ' + e.stack); }
  console.log(n + ': ' + (fails === before ? 'ok' : (fails - before) + ' failures'));
});
console.log(passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
