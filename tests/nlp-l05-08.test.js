/* Tests for Advanced NLP Unit 1 lectures 5 to 8 (scope nlp-l05-08).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/nlp-l05-08.test.js [5 6 7 8 notes]
   Loads each page in jsdom, clicks every scroll step, guess, reveal and lab control,
   types the right answer into every answer box, and checks the numbers the labs show. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } };

const PLANNED = (() => {
  const s = new Set(['index.html', 'nlp/index.html', 'nlp/practicals/index.html', 'notes/index.html', 'question-banks/index.html']);
  for (let i = 1; i <= 16; i++) s.add('nlp/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');
  for (let i = 1; i <= 7; i++) s.add('nlp/practicals/unit-1/p1-' + i + '/index.html');
  for (let i = 1; i <= 9; i++) s.add('nlp/practicals/unit-2/p2-' + i + '/index.html');
  return s;
})();
const COLAB = new Set(['1.1-hf-ecosystem.ipynb', '1.2-tokenization.ipynb', '1.3-text-classification.ipynb', '1.4-ner.ipynb', '1.5-question-answering.ipynb', '1.6-text-generation.ipynb', '1.7-inspecting-outputs.ipynb']);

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
const has = (d, sel, s, msg) => { const t = txt(d, sel); ok(t !== null && t.indexOf(s) >= 0, msg + ': ' + sel + ' should contain "' + s + '", got "' + (t || '').slice(0, 160) + '"'); };
const pick = (w, d, seg, v) => click(w, d.querySelector(seg + ' button[data-v="' + v + '"]'));

function stepCount(P, scene, i) {
  const s = P.d.getElementById(scene);
  click(P.w, s.querySelectorAll('.step')[i].querySelector('.scard'));
  return s.querySelector('.count').textContent;
}

function generic(P, n) {
  const { w, d, html, js, rel } = P;
  ok(d.querySelectorAll('h1').length === 1, rel + ': exactly one h1');
  [html, js].forEach((src, k) => {
    const what = k ? 'script' : 'page';
    /* the word gradient is NLP subject matter (vanishing gradients); only CSS gradients are banned */
    ok(!/(linear|radial|conic|repeating-[a-z]+)-gradient|drop-shadow|box-shadow|text-shadow/i.test(src), rel + ' ' + what + ': no CSS gradient or glow');
    ok(!/[–—]/.test(src), rel + ' ' + what + ': no en or em dash');
    ok(!/(fill|stroke|color|background)\s*:\s*#|'#[0-9a-f]{3,6}'|rgba?\(/i.test(src), rel + ' ' + what + ': no hard-coded colours');
    /* GPT, BERT and T5 are the subject matter here; only the assistant's own name or maker is banned */
    ok(!/\b(claude|anthropic|chatgpt|gemini)\b/i.test(src), rel + ' ' + what + ': no assistant names');
    ok(!/[\u{1F300}-\u{1FAFF}]/u.test(src), rel + ' ' + what + ': no emoji');
  });
  ok(/Advanced NLP · DSC-M-AIML-484/.test(txt(d, 'footer.foot') || ''), rel + ': footer names the subject');
  const stages = d.querySelectorAll('section.part.tp[data-label]');
  ok(stages.length >= 9, rel + ': at least 9 stages, got ' + stages.length);
  // moved to the private teacher area (Dec 20, 2026): stages.forEach(s => ok(s.querySelector('.tnote'), rel + ': teacher note in stage ' + s.id));
  // moved to the private teacher area (Dec 20, 2026): ok(d.querySelectorAll('#flow-table tr').length === stages.length, rel + ': flow table has one row per stage');
  const mins = [...stages].map(s => +(s.querySelector('.part-num').textContent.match(/(\d+) min/) || [0, 0])[1]).reduce((a, b) => a + b, 0);
  ok(mins >= 55 && mins <= 62, rel + ': stage minutes add to 55 to 62 (' + mins + ')');
  const lp = [...d.querySelectorAll('.lpath a')].map(a => a.getAttribute('href').slice(1));
  ok(lp.length === stages.length && lp.every((id, i) => stages[i].id === id), rel + ': learning path matches the stages');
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
  const labs = [...d.querySelectorAll('.lab:not(.flow)')];
  ok(labs.length >= 1, rel + ': at least one lab');
  labs.forEach(lab => {
    const prev = lab.previousElementSibling;
    ok(prev && prev.classList.contains('guess'), rel + ': lab ' + lab.id + ' starts with a guess card');
    ok(lab.querySelector('.wkey') || lab.querySelector('.verdict') || lab.querySelector('.insight'), rel + ': lab ' + lab.id + ' explains what it shows');
  });
  [...d.querySelectorAll('.guess')].forEach((g, i) => {
    const r = g.querySelector('.gopts button[data-right="1"]');
    ok(r && g.querySelectorAll('.gopts button[data-right="1"]').length === 1, rel + ': guess ' + (g.id || i) + ' has exactly one right option');
    const wrong = [...g.querySelectorAll('.gopts button')].find(b => !b.dataset.right);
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
  d.querySelectorAll('.linkbtn[data-hint]').forEach(b => { click(w, b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), rel + ': hint ' + b.dataset.hint + ' opens'); });
  ok(d.querySelectorAll('.wex').length >= 6, rel + ': at least 6 worked examples');
  d.querySelectorAll('.wex[data-reveal]').forEach(wx => {
    const lis = wx.querySelectorAll('li'), b = wx.querySelector('.btn');
    for (let k = 1; k < lis.length; k++) click(w, b);
    ok([...lis].every(li => !li.classList.contains('hidden')), rel + ': worked example reveals every step');
  });
  [...d.querySelectorAll('.reveal')].forEach(b => click(w, b));
  ok([...d.querySelectorAll('.check .ans, .eq .ans')].every(a => a.classList.contains('show')), rel + ': every reveal answer opens');
  const defs = [...d.querySelectorAll('.defn')];
  ok(defs.length >= 8, rel + ': at least 8 definition boxes');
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
  const refs = d.getElementById('s-next').textContent;
  ok(/SLP3|Speech and Language Processing/.test(refs) && /Hugging Face/.test(refs), rel + ': reads SLP3 and the Hugging Face course');
  /* links */
  const here = path.posix.dirname(rel);
  let colab = 0;
  d.querySelectorAll('a[href], [data-href]').forEach(a => {
    const h = a.getAttribute('href') || a.dataset.href;
    if (/^https:\/\/colab\.research\.google\.com\//.test(h)) {
      colab++;
      const m = h.match(/^https:\/\/colab\.research\.google\.com\/github\/foundersupmac\/Dcn-nlp\/blob\/main\/nlp\/notebooks\/(.+)$/);
      ok(m && COLAB.has(m[1]), rel + ': Colab link uses a planned notebook name: ' + h);
      return;
    }
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.posix.normalize(path.posix.join(here, h.split('#')[0]));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ': link target exists or is planned: ' + target);
  });
  ok(colab >= 1, rel + ': links its Colab practical');
  d.querySelectorAll('a[href^="#"]').forEach(a => { const id = a.getAttribute('href').slice(1); if (id) ok(d.getElementById(id), rel + ': in-page link #' + id); });
  ok(P.errors.length === 0, rel + ': no script errors ' + JSON.stringify(P.errors).slice(0, 400));
}

function testL5() {
  const P = load('nlp/unit-1/lecture-05.html'), { w, d } = P;
  generic(P, 5);
  ok(/4 × 4/.test(stepCount(P, 'sa-scrolly', 2)), 'L5 self-attention grid 4 × 4');
  ok(/20/.test(stepCount(P, 'sa-scrolly', 6)), 'L5 cross-attention grid has 20 weights');
  ok(/1,048,576/.test(stepCount(P, 'mh-scrolly', 7)), 'L5 multi-head weight count');
  ok(/64/.test(stepCount(P, 'mh-scrolly', 1)), 'L5 head size 64');
  /* self and cross grids: every row sums to 1 */
  [w.L5.SELF, w.L5.CROSS].forEach((M, k) => M.forEach((r, i) => ok(Math.abs(r.reduce((a, b) => a + b, 0) - 1) < 1e-9, 'L5 grid ' + k + ' row ' + i + ' sums to 1')));
  /* head explorer */
  has(d, '#hx-top', 'blouse', 'L5 head 3 on "torn" finds blouse');
  has(d, '#hx-w', '0.715', 'L5 head 3 weight');
  has(d, '#hx-sum', '1.000', 'L5 weights add to 1');
  ok(d.getElementById('hx-svg').querySelectorAll('line').length >= 1, 'L5 head explorer draws lines');
  pick(w, d, '#hx-head', '0'); has(d, '#hx-top', 'was', 'L5 head 1 on "torn" looks at the word before');
  pick(w, d, '#hx-head', '5'); has(d, '#hx-w', '0.111', 'L5 broad head is uniform');
  pick(w, d, '#hx-head', '4'); pick(w, d, '#hx-q', '2'); has(d, '#hx-top', 'blouse', 'L5 reference head: that to blouse');
  pick(w, d, '#hx-head', 'all'); pick(w, d, '#hx-q', '8');
  ok(d.querySelectorAll('#hx-svg line').length === 8, 'L5 all heads draws 8 lines');
  ok(d.querySelectorAll('#hx-bars .wr').length === 8, 'L5 all heads lists 8 heads');
  for (let h = 0; h < 8; h++) for (let q = 0; q < 9; q++) { const s = w.L5.headWeights(h, q).reduce((a, b) => a + b, 0); ok(Math.abs(s - 1) < 1e-9, 'L5 head ' + h + ' query ' + q + ' sums to 1'); }
  /* size lab */
  has(d, '#sz-dk', '64', 'L5 size lab default dk');
  has(d, '#sz-p', '1,048,576', 'L5 size lab default weights');
  has(d, '#sz-pb', '1,050,624', 'L5 size lab with biases');
  has(d, '#sz-aw', '800', 'L5 size lab 8 heads, 10 tokens');
  ok(d.querySelectorAll('#sz-bar span').length === 8, 'L5 size lab bar has 8 heads');
  pick(w, d, '#sz-h', '16'); has(d, '#sz-p', '1,048,576', 'L5 size lab 16 heads, same weights'); has(d, '#sz-dk', '32', 'L5 size lab 16 heads dk');
  pick(w, d, '#sz-d', '768'); pick(w, d, '#sz-h', '12'); setVal(w, d.querySelector('#sz-n'), 128);
  has(d, '#sz-p', '2,359,296', 'L5 size lab BERT-base weights'); has(d, '#sz-aw', '196,608', 'L5 size lab BERT-base attention weights');
  ok(d.getElementById('sz-verdict').classList.contains('ok'), 'L5 size lab 768 / 12 works');
  pick(w, d, '#sz-h', '5'); ok(d.getElementById('sz-verdict').classList.contains('bad'), 'L5 size lab 768 / 5 is refused');
  has(d, '#sz-dk', '153.6', 'L5 size lab shows the fraction');
}

function testL6() {
  const P = load('nlp/unit-1/lecture-06.html'), { w, d } = P;
  generic(P, 6);
  /* architecture scene */
  ok(/blocked/.test(stepCount(P, 'arch-scrolly', 6)), 'L6 mask step names blocked cells');
  ok(/torn/.test(stepCount(P, 'arch-scrolly', 9)), 'L6 softmax step names "torn"');
  ok(d.querySelectorAll('#arch rect.blk').length === 16, 'L6 architecture has 16 blocks');
  stepCount(P, 'arch-scrolly', 0);
  click(w, d.querySelector('#arch rect.blk[data-b="d-crs"]'));
  ok(d.getElementById('arch-scrolly').querySelectorAll('.step')[8].classList.contains('on'), 'L6 tapping cross-attention jumps to its card');
  ok(/Q from decoder/.test(d.getElementById('arch-count').textContent), 'L6 cross-attention count text');
  click(w, d.querySelector('#arch rect.blk[data-b="e-pe"]'));
  ok(d.getElementById('arch-scrolly').querySelectorAll('.step')[1].classList.contains('on'), 'L6 tapping positional encoding jumps to its card');
  ok(d.querySelectorAll('#arch rect.blk.on').length === 4, 'L6 embedding step highlights 4 blocks');
  /* word order scene */
  ok(/0\.802, 0\.599/.test(stepCount(P, 'pos-scrolly', 2)), 'L6 order lost: same output');
  ok(d.querySelector('#pos-key').textContent.indexOf('Red') >= 0, 'L6 order lost is keyed red (wrong)');
  ok(/1\.290, 1\.032/.test(stepCount(P, 'pos-scrolly', 3)) && /1\.696, 0\.060/.test(d.getElementById('pos-count').textContent), 'L6 order kept with positions');
  ok(d.querySelector('#pos-key').textContent.indexOf('Green') >= 0, 'L6 order kept is keyed green (right)');
  ok(/0\.8415/.test(stepCount(P, 'pos-scrolly', 7)) && /0\.5403/.test(d.getElementById('pos-count').textContent), 'L6 PE(1) values');
  ok(/393,216/.test(stepCount(P, 'pos-scrolly', 8)), 'L6 learned table size');
  /* waves lab */
  has(d, '#pw-vec', '0.8415, 0.5403', 'L6 waves lab PE(1)');
  has(d, '#pw-self', '8.0000', 'L6 waves lab self dot d = 16');
  ok(txt(d, '#pw-dot') === txt(d, '#pw-dot0'), 'L6 waves lab dot depends only on the gap');
  has(d, '#pw-dot', '5.5431', 'L6 waves lab default dot');
  ok(d.querySelectorAll('#pw-svg rect').length === 51 * 16 + 2, 'L6 waves lab draws 51 × 16 cells and 2 outlines');
  [[20, 3], [37, 9], [50, 20], [0, 0]].forEach(([p, k]) => {
    setVal(w, d.getElementById('pw-pos'), p); setVal(w, d.getElementById('pw-k'), k);
    ok(txt(d, '#pw-dot') === txt(d, '#pw-dot0'), 'L6 waves lab pos ' + p + ' gap ' + k + ': equal dots');
    has(d, '#pw-posv', String(p), 'L6 waves lab pos readout');
  });
  pick(w, d, '#pw-d', '64'); has(d, '#pw-self', '32.0000', 'L6 waves lab self dot d = 64');
  pick(w, d, '#pw-d', '8'); has(d, '#pw-self', '4.0000', 'L6 waves lab self dot d = 8');
  ok(d.querySelectorAll('#pw-svg rect').length === 51 * 8 + 2, 'L6 waves lab redraws for d = 8');
  /* mask lab */
  has(d, '#mk-allow', '15', 'L6 mask lab default allowed');
  has(d, '#mk-block', '10', 'L6 mask lab default blocked');
  ok(d.getElementById('mk-verdict').classList.contains('ok'), 'L6 mask lab masked is right');
  setVal(w, d.getElementById('mk-m'), 6); has(d, '#mk-allow', '21', 'L6 mask lab m = 6 allowed'); has(d, '#mk-block', '15', 'L6 mask lab m = 6 blocked');
  const off = d.getElementById('mk-off'); off.checked = true; off.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(d.getElementById('mk-verdict').classList.contains('bad'), 'L6 mask lab without mask is wrong');
  ok(d.querySelectorAll('#mk-svg rect[data-st="cheat"]').length === 15, 'L6 mask lab shows 15 cheating cells');
  has(d, '#mk-key', 'Red', 'L6 mask lab key names the red cells');
  off.checked = false; off.dispatchEvent(new w.Event('change', { bubbles: true }));
  pick(w, d, '#mk-type', 'enc'); setVal(w, d.getElementById('mk-n'), 4);
  has(d, '#mk-allow', '16', 'L6 mask lab encoder 4 × 4'); has(d, '#mk-block', '0', 'L6 mask lab encoder nothing blocked');
  ok(d.getElementById('mk-m').disabled && d.getElementById('mk-off').disabled, 'L6 mask lab encoder disables m and the mask toggle');
  pick(w, d, '#mk-type', 'cross'); setVal(w, d.getElementById('mk-m'), 5);
  has(d, '#mk-grid', '5 × 4', 'L6 mask lab cross grid'); has(d, '#mk-allow', '20', 'L6 mask lab cross allowed');
  ok(P.errors.length === 0, 'L6: no script errors after the labs ' + JSON.stringify(P.errors).slice(0, 300));
}

function testL7() {
  const P = load('nlp/unit-1/lecture-07.html'), { w, d } = P;
  generic(P, 7);
  /* block scene */
  ok(/\[2, 4, 6, 8\]/.test(stepCount(P, 'blk-scrolly', 2)), 'L7 residual step shows x + a');
  ok(/−1\.342, −0\.447, 0\.447, 1\.342/.test(stepCount(P, 'blk-scrolly', 4)), 'L7 norm step values');
  ok(/4 of 8/.test(stepCount(P, 'blk-scrolly', 6)), 'L7 ReLU step');
  ok([...d.querySelectorAll('#blk rect')].filter(r => /--wbase/.test(r.getAttribute('style') || '')).length === 4, 'L7 ReLU step draws 4 grey bars');
  ok(/1\.144, 0\.447, 0\.000, 1\.342/.test(stepCount(P, 'blk-scrolly', 7)), 'L7 FFN output');
  ok(/−0\.809, −0\.638, −0\.249, 1\.696/.test(stepCount(P, 'blk-scrolly', 9)), 'L7 block output');
  ok(/same weights/.test(stepCount(P, 'blk-scrolly', 10)), 'L7 position-wise step');
  /* deep scene */
  ok(/0\.000244/.test(stepCount(P, 'deep-scrolly', 1)), 'L7 plain stack gradient');
  ok(d.querySelector('#deep-key').textContent.indexOf('Red') >= 0, 'L7 vanished gradient keyed red');
  ok(/1 \+ F′/.test(stepCount(P, 'deep-scrolly', 3)), 'L7 skip road');
  ok(d.querySelector('#deep-key').textContent.indexOf('Green') >= 0, 'L7 direct path keyed green');
  ok(/4,096/.test(stepCount(P, 'deep-scrolly', 4)), 'L7 number of paths');
  ok(d.querySelectorAll('#deep circle').length === 24, 'L7 path picture has 8 rows of 3 dots');
  ok(/64×/.test(stepCount(P, 'deep-scrolly', 5)), 'L7 growth without norm');
  ok(/row/.test(stepCount(P, 'deep-scrolly', 8)), 'L7 batch vs layer norm');
  ok(/x \+ F\(LN\(x\)\)/.test(stepCount(P, 'deep-scrolly', 9)), 'L7 pre-norm formula');
  /* block lab */
  const out = () => txt(d, '#bl-out'), verdict = () => d.getElementById('bl-verdict');
  has(d, '#bl-out', '[−0.809, −0.638, −0.249, 1.696]', 'L7 block lab default output');
  has(d, '#bl-mean', '0.000', 'L7 block lab mean'); has(d, '#bl-sd', '1.000', 'L7 block lab spread');
  ok(verdict().classList.contains('ok'), 'L7 block lab default is right');
  ok(d.querySelectorAll('#bl-svg text').length >= 7 + 6 * 4 + 8, 'L7 block lab draws 7 rows of numbers');
  pick(w, d, '#bl-res', 'off'); ok(verdict().classList.contains('bad'), 'L7 block lab residual off is wrong');
  pick(w, d, '#bl-pre', 'zero'); ok(verdict().classList.contains('bad') && /Lost/.test(verdict().textContent), 'L7 block lab zeros without residual: lost');
  has(d, '#bl-svg', '0.000', 'L7 block lab zero row');
  pick(w, d, '#bl-res', 'on'); ok(verdict().classList.contains('ok'), 'L7 block lab zeros with residual: kept');
  pick(w, d, '#bl-pre', 'riya'); const riya = out();
  pick(w, d, '#bl-pre', 'big'); ok(out() === riya, 'L7 block lab ten times larger gives the same post-norm output');
  pick(w, d, '#bl-norm', 'none'); ok(verdict().classList.contains('bad'), 'L7 block lab no norm on large numbers is wrong');
  ok(d.querySelectorAll('#bl-svg rect').length > 0 && [...d.querySelectorAll('#bl-svg rect')].some(r => /--bad/.test(r.getAttribute('style') || '')), 'L7 block lab large values drawn red');
  pick(w, d, '#bl-pre', 'riya'); pick(w, d, '#bl-norm', 'pre');
  has(d, '#bl-out', '[3.144, 4.447, 6.000, 9.342]', 'L7 block lab pre-norm output'); ok(verdict().classList.contains('ok'), 'L7 block lab pre-norm explained');
  pick(w, d, '#bl-norm', 'post'); pick(w, d, '#bl-act', 'gelu');
  ok(out() !== riya, 'L7 block lab GELU changes the output');
  ok(!/ReLU/.test(txt(d, '#bl-key')), 'L7 block lab key drops the ReLU entry for GELU');
  pick(w, d, '#bl-act', 'relu'); ok(out() === riya, 'L7 block lab back to ReLU');
  setVal(w, d.getElementById('bl-x'), '1, 2'); ok(verdict().classList.contains('bad') && /four numbers/.test(verdict().textContent), 'L7 block lab rejects bad input');
  setVal(w, d.getElementById('bl-x'), '1, 3, 2, 2'); ok(out() === riya, 'L7 block lab typed input');
  /* stack lab */
  const dv = () => d.getElementById('dp-verdict');
  has(d, '#dp-plain', '2.44 × 10⁻⁴', 'L7 stack lab default'); has(d, '#dp-paths', '4,096', 'L7 stack lab paths'); has(d, '#dp-grow', '64', 'L7 stack lab spread');
  ok(dv().dataset.state === 'vanished' && dv().classList.contains('bad'), 'L7 stack lab default vanished');
  ok(d.querySelectorAll('#dp-svg rect').length === 24, 'L7 stack lab 12 blocks × 2 bars');
  setVal(w, d.getElementById('dp-g'), 0.9); has(d, '#dp-plain', '0.282', 'L7 stack lab g 0.9'); ok(dv().dataset.state === 'fine' && dv().classList.contains('ok'), 'L7 stack lab g 0.9 fine');
  setVal(w, d.getElementById('dp-L'), 48); has(d, '#dp-plain', '6.36 × 10⁻³', 'L7 stack lab 48 blocks'); ok(dv().dataset.state === 'vanished', 'L7 stack lab 48 blocks vanished');
  ok(d.querySelectorAll('#dp-svg rect').length === 96, 'L7 stack lab 48 blocks × 2 bars');
  setVal(w, d.getElementById('dp-L'), 12); setVal(w, d.getElementById('dp-g'), 1.5); has(d, '#dp-plain', '130', 'L7 stack lab g 1.5'); ok(dv().dataset.state === 'exploded', 'L7 stack lab exploded');
  setVal(w, d.getElementById('dp-L'), 1); setVal(w, d.getElementById('dp-g'), 0.5); has(d, '#dp-paths', '2', 'L7 stack lab one block');
  ok(P.errors.length === 0, 'L7: no script errors after the labs ' + JSON.stringify(P.errors).slice(0, 300));
}

function testL8() {
  const P = load('nlp/unit-1/lecture-08.html'), { w, d } = P;
  generic(P, 8);
  /* tokenization scene */
  ok(/\[UNK\]/.test(stepCount(P, 'tok-scrolly', 0)), 'L8 OOV step');
  ok([...d.querySelectorAll('#tok rect')].filter(r => /--bad/.test(r.getAttribute('style') || '')).length === 3, 'L8 three OOV words drawn red');
  ok(d.querySelector('#tok-key').textContent.indexOf('Red') >= 0 && d.querySelector('#tok-key').textContent.indexOf('Green') >= 0, 'L8 OOV key: red wrong, green known');
  ok(/25×/.test(stepCount(P, 'tok-scrolly', 1)), 'L8 character cost');
  ok(/a\+r 14/.test(stepCount(P, 'tok-scrolly', 3)), 'L8 first pair counts');
  ok(d.querySelectorAll('#tok rect').length === 6 + 5 + 7 + 6, 'L8 corpus drawn as 24 character chips');
  ok(/sar/.test(stepCount(P, 'tok-scrolly', 5)) && /2\. s \+ ar → sar/.test(d.getElementById('tok').textContent), 'L8 merges 1 and 2');
  ok(/sare/.test(stepCount(P, 'tok-scrolly', 6)) && /7 \+ 4 = 11/.test(d.getElementById('tok').textContent), 'L8 merges 1 to 4 and vocabulary 11');
  ok(/sare e e e_/.test(stepCount(P, 'tok-scrolly', 7)), 'L8 new word cut');
  ok(/0\.059/.test(stepCount(P, 'tok-scrolly', 9)) && /0\.042/.test(d.getElementById('tok').textContent), 'L8 WordPiece scores');
  ok(/▁/.test(stepCount(P, 'tok-scrolly', 10)) && /▁mari/.test(d.getElementById('tok').textContent), 'L8 SentencePiece pieces');
  /* language-model scene */
  ok(/torn/.test(stepCount(P, 'lm-scrolly', 1)) && /0\.62/.test(d.getElementById('lm').textContent), 'L8 CLM step');
  ok(/8/.test(stepCount(P, 'lm-scrolly', 2)) && d.querySelectorAll('#lm rect.cellbg').length === 72, 'L8 causal triangle 8 × 9');
  ok(/0\.478/.test(stepCount(P, 'lm-scrolly', 3)) && /2\.996/.test(d.getElementById('lm').textContent), 'L8 losses');
  ok(d.querySelector('#lm-key').textContent.indexOf('Red') >= 0, 'L8 high loss keyed red');
  ok(/both sides/.test(stepCount(P, 'lm-scrolly', 5)), 'L8 MLM step');
  stepCount(P, 'lm-scrolly', 6);
  const kinds = k => d.querySelectorAll('#lm rect[data-k="' + k + '"]').length;
  ok(kinds('mask') === 24 && kinds('rand') === 3 && kinds('same') === 3 && kinds('none') === 170, 'L8 200-token grid: 24 [MASK], 3 random, 3 same, 170 not chosen');
  ok(/BERT/.test(stepCount(P, 'lm-scrolly', 8)), 'L8 model families');
  ok(/127/.test(stepCount(P, 'lm-scrolly', 9)) && /19/.test(d.getElementById('lm').textContent), 'L8 trade-off');
  /* BPE lab */
  const chips = sel => [...d.querySelectorAll(sel + ' .chip')].map(c => c.textContent);
  has(d, '#bp-step', '0', 'L8 BPE lab starts at 0 merges'); has(d, '#bp-vocab', '7', 'L8 BPE lab starts at 7 symbols'); has(d, '#bp-tokens', '82', 'L8 BPE lab 82 tokens');
  ok(chips('#bp-words').length === 24, 'L8 BPE lab 24 chips');
  ok(/a \+ r → ar/.test(txt(d, '#bp-insight')), 'L8 BPE lab announces the next merge');
  ok(/a \+ r: 14/.test(txt(d, '#bp-pairs')), 'L8 BPE lab pair list');
  const merge = d.getElementById('bp-merge');
  click(w, merge);
  ok(chips('#bp-words').filter(c => c === 'ar').length === 4 && d.querySelectorAll('#bp-words .chip.new').length === 4, 'L8 BPE lab merge 1 marks ar');
  click(w, merge); click(w, merge); click(w, merge);
  has(d, '#bp-step', '4', 'L8 BPE lab 4 merges'); has(d, '#bp-vocab', '11', 'L8 BPE lab vocabulary 11'); has(d, '#bp-tokens', '42', 'L8 BPE lab 42 tokens');
  ok(/sar \+ e → sare \(7\)/.test(txt(d, '#bp-rules')), 'L8 BPE lab rule 4');
  ok(chips('#bp-seg').join(' ') === 'sare e e e_', 'L8 BPE lab cuts sareeee');
  setVal(w, d.getElementById('bp-new'), 'saari'); ok(chips('#bp-seg').join(' ') === 's a ar i _', 'L8 BPE lab cuts saari');
  for (let k = 0; k < 20; k++) click(w, merge);
  ok(merge.disabled && /nothing left/.test(txt(d, '#bp-insight')), 'L8 BPE lab stops when every word is one token');
  has(d, '#bp-tokens', '14', 'L8 BPE lab one token per word');
  click(w, d.getElementById('bp-reset')); has(d, '#bp-step', '0', 'L8 BPE lab reset');
  pick(w, d, '#bp-pre', 'refund'); ok(/refund/.test(d.getElementById('bp-text').value) && txt(d, '#bp-step') === '0', 'L8 BPE lab refund preset');
  click(w, merge); ok(txt(d, '#bp-step') === '1', 'L8 BPE lab refund merge');
  setVal(w, d.getElementById('bp-text'), '  '); ok(/Type at least one word/.test(txt(d, '#bp-words')), 'L8 BPE lab empty corpus message');
  pick(w, d, '#bp-pre', 'customer'); ok(chips('#bp-words').length > 0, 'L8 BPE lab customer preset');
  /* two-model lab */
  const row = () => [...d.querySelectorAll('#tw-row button')];
  ok(row().length === 9, 'L8 two-model lab 9 words');
  has(d, '#tw-left', '6', 'L8 BERT left'); has(d, '#tw-right', '2', 'L8 BERT right'); has(d, '#tw-input', '[MASK]', 'L8 BERT input has [MASK]');
  ok(row().filter(b => b.classList.contains('see')).length === 8, 'L8 BERT sees 8 words');
  pick(w, d, '#tw-model', 'gpt');
  has(d, '#tw-right', '0', 'L8 GPT right'); ok(row().filter(b => b.classList.contains('hid')).length === 2, 'L8 GPT hides 2 words');
  ok(txt(d, '#tw-input') === 'the blouse that came with the', 'L8 GPT input is the left side');
  click(w, row()[8]); has(d, '#tw-left', '8', 'L8 GPT last word'); has(d, '#tw-insight', '0.478', 'L8 GPT loss for torn');
  click(w, row()[0]); has(d, '#tw-input', 'start of text', 'L8 GPT at the start');
  pick(w, d, '#tw-model', 'bert'); has(d, '#tw-right', '8', 'L8 BERT first word');
  has(d, '#tw-ch', '30', 'L8 counter chosen'); has(d, '#tw-mk', '24', 'L8 counter mask'); has(d, '#tw-rs', '3 / 3', 'L8 counter random'); has(d, '#tw-clm', '199', 'L8 counter CLM');
  setVal(w, d.getElementById('tw-n'), 1000); has(d, '#tw-ch', '150', 'L8 counter 1000'); has(d, '#tw-mk', '120', 'L8 counter 1000 mask'); has(d, '#tw-rs', '15 / 15', 'L8 counter 1000 random');
  ok(P.errors.length === 0, 'L8: no script errors after the labs ' + JSON.stringify(P.errors).slice(0, 300));
}

function testNotes() {
  const heads = ['## In one minute', '## Key ideas', '## Definitions', '## Formulas', '## Worked examples', '## Diagrams to draw', '## Exam points', '## Read more'];
  [5, 6, 7, 8].forEach(n => {
    const f = ROOT + 'notes/src/nlp/L0' + n + '.md';
    ok(fs.existsSync(f), 'notes L0' + n + ' exist');
    if (!fs.existsSync(f)) return;
    const s = fs.readFileSync(f, 'utf8');
    ok(new RegExp('^# L' + n + ' · ').test(s), 'notes L0' + n + ' title line');
    heads.forEach(h => ok(s.indexOf(h) >= 0, 'notes L0' + n + ' has "' + h + '"'));
    ok(!/[–—]/.test(s), 'notes L0' + n + ': no en or em dash');
    /* tokens such as <s> must sit in code spans so they are not read as HTML */
    ok(!/<[a-z\/][^>]*>/i.test(s.replace(/`[^`]*`/g, '')), 'notes L0' + n + ': no raw HTML');
    ok(!/\$[^$\s]/.test(s), 'notes L0' + n + ': no LaTeX');
    ok(!/\b(claude|anthropic)\b/i.test(s), 'notes L0' + n + ': no assistant named');
    const words = s.split(/\s+/).filter(x => /\w/.test(x)).length;
    ok(words >= 1500 && words <= 2500, 'notes L0' + n + ': 1,500 to 2,500 words (' + words + ')');
  });
}

const SEL = process.argv.slice(2);
const want = k => !SEL.length || SEL.includes(k);
const TESTS = [['5', 'L5', testL5]];
if (typeof testL6 === 'function') TESTS.push(['6', 'L6', testL6]);
if (typeof testL7 === 'function') TESTS.push(['7', 'L7', testL7]);
if (typeof testL8 === 'function') TESTS.push(['8', 'L8', testL8]);
if (typeof testNotes === 'function') TESTS.push(['notes', 'notes', testNotes]);
TESTS.filter(t => want(t[0])).forEach(([, n, f]) => {
  const before = fails;
  try { f(); } catch (e) { fails++; console.log('  FAIL: ' + n + ' threw ' + e.stack); }
  console.log(n + ': ' + (fails === before ? 'ok' : (fails - before) + ' failures'));
});
console.log(passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
