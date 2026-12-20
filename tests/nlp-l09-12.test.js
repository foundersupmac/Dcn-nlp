/* Tests for Advanced NLP Unit 2 lectures 9 to 12 (scope nlp-l09-12).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/nlp-l09-12.test.js [9 10 11 12 notes]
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
const COLAB = new Set(['1.1-hf-ecosystem.ipynb', '1.2-tokenization.ipynb', '1.3-text-classification.ipynb', '1.4-ner.ipynb', '1.5-question-answering.ipynb', '1.6-text-generation.ipynb', '1.7-inspecting-outputs.ipynb', '2.1-dataset-prep.ipynb', '2.2-trainer-finetune.ipynb', '2.3-evaluation-metrics.ipynb', '2.4-lora-peft.ipynb', '2.5-full-vs-peft.ipynb', '2.6-prompting-and-apis.ipynb', '2.7-slm-quantization.ipynb', '2.8-deploy-gradio.ipynb', '2.9-mini-project.ipynb']);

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
    ok(!/gradient|drop-shadow|box-shadow/i.test(src), rel + ' ' + what + ': no gradient or glow');
    ok(!/[–—]/.test(src), rel + ' ' + what + ': no en or em dash');
    ok(!/(fill|stroke|color|background)\s*:\s*#|'#[0-9a-f]{3,6}'|rgba?\(/i.test(src), rel + ' ' + what + ': no hard-coded colours');
    /* GPT, BERT and T5 are the subject matter here; only the assistant's own name or maker is banned */
    ok(!/\b(claude|anthropic|chatgpt|gemini)\b/i.test(src), rel + ' ' + what + ': no assistant names');
    ok(!/[\u{1F300}-\u{1FAFF}]/u.test(src), rel + ' ' + what + ': no emoji');
  });
  ok(/Advanced NLP · DSC-M-AIML-484 · 484T Unit 2/.test(txt(d, 'footer.foot') || ''), rel + ': footer names the subject and unit');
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
  nodes.forEach((nd, i) => ok(nd.dataset.href === 'lecture-' + String(i + 9).padStart(2, '0') + '.html', rel + ': unit node ' + (i + 9) + ' href'));
  ok(d.querySelectorAll('.unode.here').length === 1 && nodes[n - 9].classList.contains('here'), rel + ': this lecture marked here');
  click(w, nodes[0]); ok(/Lecture 9/.test(txt(d, '.ucard') || ''), rel + ': unit map card updates');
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


function testL9() {
  const P = load('nlp/unit-2/lecture-09.html'), { w, d } = P;
  generic(P, 9);
  ok(/36/.test(stepCount(P, 'sh-scrolly', 2)), 'L9 full mask 36 pairs');
  ok(/\?/.test(stepCount(P, 'sh-scrolly', 6)), 'L9 causal mask count hidden on the guess step');
  ok(/175 B/.test(stepCount(P, 'tl-scrolly', 5)), 'L9 GPT-3 size on the timeline');
  ok(/\?/.test(stepCount(P, 'tl-scrolly', 3)), 'L9 GPT-3 / GPT-2 guess step');
  [[6, false, 36], [6, true, 21], [8, false, 64], [8, true, 36], [1, true, 1]].forEach(([n, c, v]) => ok(w.L9.maskPairs(n, c) === v, 'L9 maskPairs ' + n + ' ' + c));
  /* job matcher */
  has(d, '#jb-score', '0 of 6', 'L9 job matcher starts at 0');
  click(w, d.querySelector('#jb-fam button[data-v="dec"]'));
  ok(d.getElementById('jb-verdict').classList.contains('wait'), 'L9 family before job asks for a job');
  const jobs = d.querySelectorAll('#jb-jobs button');
  click(w, jobs[0]); has(d, '#jb-job', 'Sort messages', 'L9 job chosen');
  click(w, d.querySelector('#jb-fam button[data-v="enc"]'));
  ok(d.getElementById('jb-verdict').classList.contains('ok'), 'L9 sorting with an encoder is the best fit');
  ok(jobs[0].classList.contains('right'), 'L9 job turns green');
  click(w, jobs[2]); click(w, d.querySelector('#jb-fam button[data-v="enc"]'));
  ok(d.getElementById('jb-verdict').classList.contains('bad'), 'L9 writing with an encoder is marked wrong');
  ok(jobs[2].classList.contains('wrong'), 'L9 job turns red');
  click(w, d.querySelector('#jb-fam button[data-v="dec"]'));
  ok(jobs[2].classList.contains('right'), 'L9 job can be tried again');
  ['enc', 'enc', 'dec', 'dec', 'encdec', 'encdec'].forEach((f, j) => { click(w, jobs[j]); click(w, d.querySelector('#jb-fam button[data-v="' + f + '"]')); });
  has(d, '#jb-score', '6 of 6', 'L9 all six best fits');
  ok(d.querySelectorAll('#jb-svg rect').length > 10, 'L9 job matcher draws a mask');
  /* parameter estimator */
  has(d, '#ps-blocks', '84.9 M', 'L9 BERT-base blocks');
  has(d, '#ps-emb', '23.4 M', 'L9 BERT-base embeddings');
  has(d, '#ps-total', '108.4 M', 'L9 BERT-base estimate');
  has(d, '#ps-rep', '110 M', 'L9 BERT-base reported');
  pick(w, d, '#ps-model', 'gpt2'); has(d, '#ps-total', '123.5 M', 'L9 GPT-2 small estimate'); has(d, '#ps-rep', '124 M', 'L9 GPT-2 reported');
  pick(w, d, '#ps-model', 'bert-large'); has(d, '#ps-total', '333.2 M', 'L9 BERT-large estimate');
  pick(w, d, '#ps-model', 't5-base'); has(d, '#ps-total', '222.9 M', 'L9 T5-base estimate');
  ok(d.querySelector('#ps-arch button[data-v="encdec"]').getAttribute('aria-pressed') === 'true', 'L9 preset sets the shape');
  pick(w, d, '#ps-model', 'gpt3'); has(d, '#ps-total', '174.6 B', 'L9 GPT-3 estimate'); has(d, '#ps-Lv', '96', 'L9 GPT-3 layers');
  pick(w, d, '#ps-model', 'distilbert'); has(d, '#ps-total', '65.9 M', 'L9 DistilBERT estimate');
  pick(w, d, '#ps-model', 'bert-base'); setVal(w, d.getElementById('ps-L'), 6);
  has(d, '#ps-total', '65.9 M', 'L9 six layers of BERT-base width'); has(d, '#ps-rep', 'not a named model', 'L9 changing a control leaves the preset');
  ok(d.querySelector('#ps-model button[data-v="custom"]').getAttribute('aria-pressed') === 'true', 'L9 My own is selected');
  pick(w, d, '#ps-model', 'bert-base'); pick(w, d, '#ps-model', 'custom'); has(d, '#ps-rep', 'not a named model', 'L9 My own clears the reported size');
  pick(w, d, '#ps-arch', 'encdec'); has(d, '#ps-total', '221.6 M', 'L9 encoder-decoder with V 30522');
  setVal(w, d.getElementById('ps-V'), 'abc'); has(d, '#ps-emb', 'type V', 'L9 bad vocabulary is refused');
  setVal(w, d.getElementById('ps-V'), '32,128'); has(d, '#ps-total', '222.9 M', 'L9 vocabulary with a comma');
  const e = w.L9.estimate('enc', 12, 768, 30522);
  ok(e.blocks === 84934656 && e.emb === 23440896 && e.total === 108375552, 'L9 estimate BERT-base exact');
}

function testL10() {
  const P = load('nlp/unit-2/lecture-10.html'), { w, d } = P;
  generic(P, 10);
  ok(/straight line/.test(stepCount(P, 'sc-scrolly', 3)), 'L10 log-log straight line step');
  ok(/\?/.test(stepCount(P, 'sc-scrolly', 4)) && /\?/.test(stepCount(P, 'sc-scrolly', 7)), 'L10 guess steps hide the answer');
  ok(/6N/.test(stepCount(P, 'sc-scrolly', 6)), 'L10 6N per token');
  ok(/p⁵/.test(stepCount(P, 'em-scrolly', 5)), 'L10 exact match p to the fifth');
  ok(d.querySelectorAll('#sc text').length > 0, 'L10 scene text drawn');
  stepCount(P, 'sc-scrolly', 1);
  ok(/average loss = 1\.122/.test(d.getElementById('sc').textContent), 'L10 average loss of the four tokens');
  const L = w.L10;
  ok(Math.abs(L.powerRatio(2, 0.076) - 0.94868) < 1e-4, 'L10 doubling factor');
  ok(L.compute(7e9, 140e9) === 5.88e21, 'L10 6ND');
  ok(L.zone(1.71) === 'few' && L.zone(20) === 'ok' && L.zone(2000) === 'many' && L.zone(1000) === 'ok', 'L10 zones');
  /* scaling lab defaults: the plan's 7 B on 140 B */
  has(d, '#sl-loss', '2.184', 'L10 loss of 7 B on 140 B');
  has(d, '#sl-c', '5.88 × 10²¹ FLOPs', 'L10 compute of 7 B on 140 B');
  has(d, '#sl-r', '20.0', 'L10 20 tokens per parameter');
  has(d, '#sl-alt', '7 B on 140 B: loss 2.184', 'L10 the 20 rule gives the same model');
  has(d, '#sl-nv', '7 B', 'L10 N label'); has(d, '#sl-dv', '140 B', 'L10 D label');
  ok(d.getElementById('sl-verdict').classList.contains('ok'), 'L10 balanced verdict is green');
  ok(d.querySelectorAll('#sl-svg path').length === 2 && d.querySelectorAll('#sl-svg circle').length === 1, 'L10 plot has two curves and a point');
  pick(w, d, '#sl-model', 'gpt3');
  has(d, '#sl-c', '3.15 × 10²³', 'L10 GPT-3 compute'); has(d, '#sl-r', '1.71', 'L10 GPT-3 tokens per parameter'); has(d, '#sl-loss', '2.002', 'L10 GPT-3 loss');
  ok(d.getElementById('sl-verdict').classList.contains('bad'), 'L10 GPT-3 is undertrained (red)');
  has(d, '#sl-alt', '51.2 B on 1.02 T', 'L10 GPT-3 budget at 20 tokens per parameter');
  pick(w, d, '#sl-model', 'gopher'); has(d, '#sl-c', '5.04 × 10²³', 'L10 Gopher compute'); has(d, '#sl-r', '1.07', 'L10 Gopher ratio'); has(d, '#sl-loss', '1.993', 'L10 Gopher loss');
  pick(w, d, '#sl-model', 'chinchilla'); has(d, '#sl-c', '5.88 × 10²³', 'L10 Chinchilla compute'); has(d, '#sl-loss', '1.937', 'L10 Chinchilla loss'); has(d, '#sl-dv', '1.4 T', 'L10 Chinchilla tokens');
  ok(d.getElementById('sl-verdict').classList.contains('ok'), 'L10 Chinchilla balanced');
  pick(w, d, '#sl-model', 'small'); has(d, '#sl-loss', '2.580', 'L10 1 B on 20 B loss'); has(d, '#sl-c', '1.20 × 10²⁰', 'L10 1 B on 20 B compute');
  click(w, d.getElementById('sl-2n')); has(d, '#sl-nv', '2 B', 'L10 double N'); has(d, '#sl-r', '10.0', 'L10 double N halves the ratio');
  ok(d.querySelector('#sl-model button[aria-pressed="true"]') === null, 'L10 doubling leaves the preset');
  click(w, d.getElementById('sl-2d')); has(d, '#sl-dv', '40 B', 'L10 double D');
  setVal(w, d.getElementById('sl-n'), 70); setVal(w, d.getElementById('sl-d'), 135);
  ok(d.getElementById('sl-verdict').classList.contains('bad') && /Too many tokens/.test(txt(d, '#sl-verdict')), 'L10 tiny model on huge data is red');
  setVal(w, d.getElementById('sl-n'), 120); setVal(w, d.getElementById('sl-d'), 90);
  ok(/Too few tokens/.test(txt(d, '#sl-verdict')), 'L10 huge model on tiny data is red');
  /* metric lab */
  has(d, '#mt-p', '0.500', 'L10 p at 1 B'); has(d, '#mt-e', '0.031', 'L10 exact match at 1 B');
  has(d, '#mt-nv', '1 B', 'L10 metric lab size');
  setVal(w, d.getElementById('mt-n'), 100); has(d, '#mt-p', '0.818', 'L10 p at 10 B'); has(d, '#mt-e', '0.365', 'L10 exact at 10 B');
  setVal(w, d.getElementById('mt-k'), 1); has(d, '#mt-e', '0.818', 'L10 k = 1 metrics agree'); has(d, '#mt-insight', 'nothing looks sudden', 'L10 k = 1 insight');
  setVal(w, d.getElementById('mt-k'), 10); has(d, '#mt-insight', 'The jump is in the marking', 'L10 k = 10 insight');
  pick(w, d, '#mt-metric', 'token'); has(d, '#mt-m', 'per-token 0.818', 'L10 metric switch'); has(d, '#mt-insight', 'No sudden switch', 'L10 per-token insight');
  ok(d.querySelectorAll('#mt-svg path').length === 2, 'L10 metric lab draws two curves');
}

function testL11() {
  const P = load('nlp/unit-2/lecture-11.html'), { w, d } = P;
  generic(P, 11);
  const L = w.L11;
  /* scenes */
  ok(/30 days/.test(stepCount(P, 'hl-scrolly', 0)), 'L11 scene starts with the 30-day answer');
  stepCount(P, 'hl-scrolly', 1);
  ok(/0\.38/.test(d.getElementById('hl').textContent), 'L11 next-token bars drawn');
  stepCount(P, 'hl-scrolly', 4);
  ok(/\?/.test(d.getElementById('hl').textContent) && !/extrinsic/i.test(d.getElementById('hl').textContent), 'L11 gift-wrap guess hides the answer');
  stepCount(P, 'hl-scrolly', 6);
  ok(/cut-off/.test(d.getElementById('hl').textContent), 'L11 cut-off step');
  stepCount(P, 'hl-scrolly', 3);
  ok(/contradicts line 1/.test(d.getElementById('hl').textContent), 'L11 redraws backwards to the two kinds');
  stepCount(P, 'bi-scrolly', 5);
  ok(/he 100%/.test(d.getElementById('bi').textContent) && /he 70%/.test(d.getElementById('bi').textContent), 'L11 greedy 70 to 100');
  stepCount(P, 'bi-scrolly', 6);
  ok(/he 84\.5%/.test(d.getElementById('bi').textContent) && /she 15\.5%/.test(d.getElementById('bi').textContent), 'L11 temperature step 84.5%');
  /* maths */
  ok(Math.abs(L.rate(7, 50) - 0.14) < 1e-12 && Math.abs(L.rate(2, 50) - 0.04) < 1e-12, 'L11 rates');
  ok(L.outShare(0.7, 'greedy') === 1 && L.outShare(0.3, 'greedy') === 0 && L.outShare(0.5, 'greedy') === 0.5, 'L11 greedy share');
  ok(Math.abs(L.outShare(0.7, 't1') - 0.7) < 1e-12 && Math.abs(L.outShare(0.7, 't05') - 0.49 / 0.58) < 1e-12, 'L11 temperature share');
  ok(Math.abs(L.outShare(0.6, 't05') - 0.36 / 0.52) < 1e-12, 'L11 p 0.6 at T 0.5');
  const cp = L.counts('plain'), cg = L.counts('grounded');
  ok(cp.sup === 2 && cp.con === 2 && cp.ext === 1, 'L11 plain claims 2 / 2 / 1');
  ok(cg.sup === 4 && cg.con === 0 && cg.ext === 1, 'L11 grounded claims 4 / 0 / 1');
  /* fact checker lab */
  const claims = () => d.querySelectorAll('#fc-claims .claim');
  ok(claims().length === 5, 'L11 five claims shown');
  has(d, '#fc-sup', '?', 'L11 counts hidden before marking');
  ok(d.getElementById('fc-verdict').classList.contains('wait'), 'L11 verdict waits');
  const press = (i, k) => click(w, claims()[i].querySelector('button[data-k="' + k + '"]'));
  press(0, 'sup');
  ok(claims()[0].querySelector('button[data-k="sup"]').classList.contains('wrong'), 'L11 wrong mark shows red');
  press(0, 'con');
  ok(claims()[0].classList.contains('c-con') && claims()[0].querySelector('.ev').classList.contains('show'), 'L11 right mark shows the reason');
  press(1, 'sup'); press(2, 'con'); press(3, 'sup');
  has(d, '#fc-score', '3 of 4 first time', 'L11 score');
  ok(claims()[1].classList.contains('c-sup'), 'L11 supported claim green');
  press(4, 'ext');
  ok(claims()[4].classList.contains('c-ext'), 'L11 extrinsic claim dashed red');
  has(d, '#fc-sup', '2 of 5', 'L11 plain supported'); has(d, '#fc-uns', '3 of 5', 'L11 plain unsupported');
  ok(d.getElementById('fc-verdict').classList.contains('bad'), 'L11 plain answer red');
  has(d, '#fc-verdict', '2 intrinsic, 1 extrinsic', 'L11 plain verdict kinds');
  has(d, '#fc-insight', '60%', 'L11 plain insight 60% of claims');
  pick(w, d, '#fc-mode', 'grounded');
  has(d, '#fc-sup', '?', 'L11 mode switch resets');
  click(w, d.getElementById('fc-all'));
  has(d, '#fc-sup', '4 of 5', 'L11 grounded supported'); has(d, '#fc-uns', '1 of 5', 'L11 grounded unsupported');
  has(d, '#fc-insight', '20%', 'L11 grounded insight 20%');
  ok(d.querySelectorAll('#fc-claims .c-sup').length === 4, 'L11 four green claims after show all');
  click(w, d.getElementById('fc-reset'));
  ok(d.querySelectorAll('#fc-claims .c-sup').length === 0, 'L11 reset clears marks');
  /* bias lab */
  has(d, '#am-out', '100.0%', 'L11 greedy at 70%'); has(d, '#am-100', '100 of 100', 'L11 greedy count');
  has(d, '#am-gap', '+30.0 points', 'L11 greedy gap');
  ok(d.getElementById('am-verdict').classList.contains('bad'), 'L11 amplification red');
  pick(w, d, '#am-dec', 't05'); has(d, '#am-out', '84.5%', 'L11 T 0.5 share'); has(d, '#am-insight', '0.490', 'L11 T 0.5 working'); has(d, '#am-insight', '0.580', 'L11 T 0.5 sum');
  pick(w, d, '#am-dec', 't1'); has(d, '#am-out', '70.0%', 'L11 T 1 copies data');
  ok(d.getElementById('am-verdict').classList.contains('ok'), 'L11 T 1 green');
  pick(w, d, '#am-dec', 't2'); has(d, '#am-out', '60.4%', 'L11 T 2 share');
  ok(d.getElementById('am-verdict').classList.contains('wait'), 'L11 T 2 flattened neutral');
  setVal(w, d.getElementById('am-p'), 60); pick(w, d, '#am-dec', 't05'); has(d, '#am-out', '69.2%', 'L11 p 0.6 at T 0.5');
  setVal(w, d.getElementById('am-p'), 50); pick(w, d, '#am-dec', 'greedy'); has(d, '#am-out', '50.0%', 'L11 tie');
  has(d, '#am-insight', 'tie', 'L11 tie insight');
  setVal(w, d.getElementById('am-p'), 0); has(d, '#am-out', '0.0%', 'L11 p 0');
  setVal(w, d.getElementById('am-p'), 100); pick(w, d, '#am-dec', 't2'); has(d, '#am-out', '100.0%', 'L11 p 1');
  ok(d.querySelectorAll('#am-svg rect').length >= 2, 'L11 bias lab bars');
}

function testL12() {
  const P = load('nlp/unit-2/lecture-12.html'), { w, d } = P;
  generic(P, 12);
  const L = w.L12;
  /* scenes */
  ok(/1,538/.test(stepCount(P, 'ft-scrolly', 4)), 'L12 feature extraction count 1,538');
  ok(/109,483,778/.test(stepCount(P, 'ft-scrolly', 5)), 'L12 full fine-tuning count');
  ok(/112 GB/.test(stepCount(P, 'ft-scrolly', 6)), 'L12 memory 112 GB');
  ok(/\?/.test(stepCount(P, 'ft-scrolly', 3)) && !/1,538/.test(d.getElementById('ft').textContent), 'L12 head guess hides the answer');
  ok(/\?/.test(stepCount(P, 'ft-scrolly', 7)), 'L12 middle-path guess');
  ok(/SFT/.test(stepCount(P, 'rl-scrolly', 2)), 'L12 SFT step');
  stepCount(P, 'rl-scrolly', 5);
  ok(/0\.201/.test(d.getElementById('rl').textContent), 'L12 reward loss in the scene');
  ok(/\?/.test(stepCount(P, 'rl-scrolly', 7)), 'L12 KL guess');
  /* maths */
  ok(L.head(768, 2) === 1538 && L.head(768, 4) === 3076 && L.head(1024, 4) === 4100 && L.head(768, 5) === 3845, 'L12 head counts');
  ok(L.total(L.MODELS.base) === 109482240, 'L12 BERT-base total');
  ok(L.total(L.MODELS.distil) === 66362880, 'L12 DistilBERT total');
  ok(L.total(L.MODELS.large) === 335141888, 'L12 BERT-large total');
  ok(L.total(L.MODELS.dec7) === 6573522944, 'L12 7 B-class estimate');
  ok(Math.abs(L.sigma(1.5) - 0.8175744761936437) < 1e-12 && Math.abs(L.rmLoss(1.5) - 0.20141327798275246) < 1e-12, 'L12 sigma and loss');
  ok(L.winner(0) === 'essay' && L.winner(0.12) === 'tie' && L.winner(0.13) === 'one' && L.winner(0.5) === 'one', 'L12 PPO winners');
  /* freeze map */
  const rowsOf = () => d.querySelectorAll('#fz-stack button');
  ok(rowsOf().length === 15, 'L12 BERT-base has 15 rows (embeddings, 12 layers, pooler, head)');
  has(d, '#fz-tr', '1,538', 'L12 feature extraction trainable'); has(d, '#fz-sh', '0.0014%', 'L12 share'); has(d, '#fz-mem', '0.44 GB', 'L12 FE memory');
  ok(d.getElementById('fz-verdict').classList.contains('ok'), 'L12 BERT-base fits');
  click(w, d.getElementById('fz-full'));
  has(d, '#fz-tr', '109,483,778', 'L12 full trainable'); has(d, '#fz-sh', '100.0%', 'L12 full share'); has(d, '#fz-mem', '1.75 GB', 'L12 full memory');
  has(d, '#fz-insight', 'Full fine-tuning', 'L12 full insight');
  click(w, d.getElementById('fz-top2'));
  has(d, '#fz-tr', '14,177,282', 'L12 top 2 trainable'); has(d, '#fz-sh', '12.9%', 'L12 top 2 share');
  ok(d.querySelectorAll('#fz-stack button.train').length === 3, 'L12 top 2 marks two layers and the head');
  click(w, d.getElementById('fz-fe'));
  click(w, d.querySelector('#fz-stack button[data-id="emb"]'));
  has(d, '#fz-tr', '23,838,722', 'L12 tap embeddings to train');
  ok(d.querySelector('#fz-stack button[data-id="emb"]').getAttribute('aria-pressed') === 'true', 'L12 tapped row pressed');
  click(w, d.querySelector('#fz-stack button[data-id="emb"]'));
  has(d, '#fz-tr', '1,538', 'L12 tap again to freeze');
  click(w, d.querySelector('#fz-stack button[data-id="head"]'));
  has(d, '#fz-insight', 'always trains', 'L12 head cannot be frozen'); has(d, '#fz-tr', '1,538', 'L12 head still trains');
  pick(w, d, '#fz-k', '4'); has(d, '#fz-tr', '3,076', 'L12 4-class head');
  pick(w, d, '#fz-model', 'large'); has(d, '#fz-tr', '4,100', 'L12 BERT-large 4-class head');
  ok(d.getElementById('fz-stack').classList.contains('dense') && rowsOf().length === 27, 'L12 BERT-large stack is dense');
  pick(w, d, '#fz-k', '5'); has(d, '#fz-tr', '5,125', 'L12 BERT-large 5-class head');
  pick(w, d, '#fz-model', 'distil'); pick(w, d, '#fz-k', '2'); click(w, d.getElementById('fz-full'));
  has(d, '#fz-tr', '66,364,418', 'L12 DistilBERT full');
  pick(w, d, '#fz-model', 'dec7');
  has(d, '#fz-mem', '26.3 GB', 'L12 7 B frozen memory'); ok(d.getElementById('fz-verdict').classList.contains('bad'), 'L12 7 B feature extraction red');
  has(d, '#fz-insight', 'estimates', 'L12 7 B estimate note');
  click(w, d.getElementById('fz-full')); has(d, '#fz-mem', '105.2 GB', 'L12 7 B full memory');
  ok(d.querySelectorAll('#fz-svg rect').length === 1, 'L12 memory bar drawn');
  /* RLHF lab */
  ok(d.getElementById('rl-f2').hidden && d.getElementById('rl-f3').hidden, 'L12 stage 1 hides sliders');
  ok(d.getElementById('rl-verdict').classList.contains('ok'), 'L12 stage 1 verdict');
  has(d, '#rl-r1', 'demonstrations', 'L12 stage 1 data');
  pick(w, d, '#rl-stage', '2');
  ok(!d.getElementById('rl-f2').hidden && d.getElementById('rl-f3').hidden, 'L12 stage 2 shows margin');
  has(d, '#rl-r2', '0.818', 'L12 sigma 1.5'); has(d, '#rl-r3', '0.201', 'L12 loss 1.5');
  setVal(w, d.getElementById('rl-m'), -15); has(d, '#rl-r3', '1.701', 'L12 loss at −1.5');
  ok(d.getElementById('rl-verdict').classList.contains('bad'), 'L12 wrong preference red');
  setVal(w, d.getElementById('rl-m'), 0); has(d, '#rl-r3', '0.693', 'L12 loss at 0');
  ok(d.getElementById('rl-verdict').classList.contains('wait'), 'L12 zero margin neutral');
  pick(w, d, '#rl-stage', '3');
  ok(d.querySelectorAll('#rl-table tr').length === 4, 'L12 PPO table');
  has(d, '#rl-r3', 'Flattering essay', 'L12 beta 0 essay wins'); ok(d.getElementById('rl-verdict').classList.contains('bad'), 'L12 reward hacking red');
  setVal(w, d.getElementById('rl-b'), 12); has(d, '#rl-r3', 'tie', 'L12 tie at 0.12'); has(d, '#rl-r1', '1.88', 'L12 one-line at 0.12');
  setVal(w, d.getElementById('rl-b'), 20); has(d, '#rl-r3', 'One-line reply', 'L12 one-line wins at 0.2');
  ok(d.getElementById('rl-verdict').classList.contains('ok'), 'L12 one-line green');
  has(d, '#rl-insight', 'β = 0.12', 'L12 crossover insight');
  ok(d.querySelector('#rl-table tr.win.good') !== null, 'L12 winning row green');
}

function testNotes() {
  const heads = ['## In one minute', '## Key ideas', '## Definitions', '## Formulas', '## Worked examples', '## Diagrams to draw', '## Exam points', '## Read more'];
  [9, 10, 11, 12].forEach(n => {
    const nn = (n < 10 ? '0' : '') + n;
    const f = ROOT + 'notes/src/nlp/L' + nn + '.md';
    ok(fs.existsSync(f), 'notes L' + nn + ' exist');
    if (!fs.existsSync(f)) return;
    const s = fs.readFileSync(f, 'utf8');
    ok(new RegExp('^# L' + n + ' · ').test(s), 'notes L' + nn + ' title line');
    ok(/^\*Unit 2 · Syllabus: /m.test(s), 'notes L' + nn + ' unit line');
    heads.forEach(h => ok(s.indexOf(h) >= 0, 'notes L' + nn + ' has "' + h + '"'));
    ok(!/[–—]/.test(s), 'notes L' + nn + ': no en or em dash');
    ok(!/<[a-z\/][^>]*>/i.test(s.replace(/`[^`]*`/g, '')), 'notes L' + nn + ': no raw HTML');
    ok(!/\$[^$\s]/.test(s), 'notes L' + nn + ': no LaTeX');
    ok(!/\b(claude|anthropic|chatgpt|gemini)\b/i.test(s), 'notes L' + nn + ': no assistant named');
    ok(!/gradient/i.test(s), 'notes L' + nn + ': no gradient wording');
    /* a pandoc superscript needs two carets with no space between them */
    ok(!/\^[^\s^]+\^/.test(s), 'notes L' + nn + ': no accidental superscript');
    const words = s.split(/\s+/).filter(x => /\w/.test(x)).length;
    ok(words >= 1500 && words <= 2500, 'notes L' + nn + ': 1,500 to 2,500 words (' + words + ')');
  });
}

const SEL = process.argv.slice(2);
const want = k => !SEL.length || SEL.includes(k);
const TESTS = [];
if (typeof testL9 === 'function') TESTS.push(['9', 'L9', testL9]);
if (typeof testL10 === 'function') TESTS.push(['10', 'L10', testL10]);
if (typeof testL11 === 'function') TESTS.push(['11', 'L11', testL11]);
if (typeof testL12 === 'function') TESTS.push(['12', 'L12', testL12]);
if (typeof testNotes === 'function') TESTS.push(['notes', 'notes', testNotes]);
TESTS.filter(t => want(t[0])).forEach(([, n, f]) => {
  const before = fails;
  try { f(); } catch (e) { fails++; console.log('  FAIL: ' + n + ' threw ' + e.stack); }
  console.log(n + ': ' + (fails === before ? 'ok' : (fails - before) + ' failures'));
});
console.log(passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
