/* Tests for Advanced NLP Unit 2 lectures 13 to 16 (scope nlp-l13-16).
   Run from /home/user/pwtest:  NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/nlp-l13-16.test.js [13 14 15 16 notes]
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
    ok(!/(linear|radial|conic)-gradient|drop-shadow|box-shadow/i.test(src), rel + ' ' + what + ': no CSS gradient or glow');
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



function testL13() {
  const P = load('nlp/unit-2/lecture-13.html'), { w, d } = P;
  generic(P, 13);
  const L = w.L13;
  /* scenes */
  ok(/112 GB/.test(stepCount(P, 'lora-scrolly', 0)), 'L13 memory wall 112 GB');
  ok(/\?/.test(stepCount(P, 'lora-scrolly', 4)) && !/65,536/.test(d.getElementById('lora').textContent), 'L13 LoRA guess hides 65,536');
  ok(/65,536/.test(stepCount(P, 'lora-scrolly', 5)) && /0\.39%/.test(d.getElementById('lora').textContent), 'L13 LoRA count step');
  ok(/ΔW = 0/.test(stepCount(P, 'lora-scrolly', 6)), 'L13 zero start');
  ok(/\?/.test(stepCount(P, 'lora-scrolly', 8)), 'L13 merge guess');
  ok(/2dm \+ d \+ m/.test(stepCount(P, 'four-scrolly', 1)), 'L13 adapter formula');
  ok(/15,360/.test(stepCount(P, 'four-scrolly', 5)), 'L13 prompt count');
  ok(/\?/.test(stepCount(P, 'four-scrolly', 6)) && !/15,360/.test(d.getElementById('four').textContent), 'L13 fewest guess hides counts');
  stepCount(P, 'four-scrolly', 7);
  ['2,379,264', '294,912', '184,320', '15,360', '109,482,240'].forEach(s => ok(d.getElementById('four').textContent.indexOf(s) >= 0, 'L13 side by side shows ' + s));
  /* maths */
  ok(L.lora(4096, 4096, 8) === 65536 && L.lora(768, 768, 16) === 24576 && L.lora(1024, 1024, 4) === 8192, 'L13 lora counts');
  ok(L.adapterOne(768, 64) === 99136 && L.adapterOne(768, 32) === 49952, 'L13 adapter counts');
  ok(L.peft('adapter', 64) === 2379264 && L.peft('lora', 8) === 294912 && L.peft('prefix', 10) === 184320 && L.peft('prompt', 20) === 15360, 'L13 peft counts');
  ok(L.loraModel('dec7', 8, 'qv', 4).trainable === 4194304, 'L13 7 B LoRA');
  const Wt = [[1, 0, 2], [0, 1, 1], [2, 1, 0]], B = [1, 0, 2], A = [0.5, -1, 1];
  ok(JSON.stringify(L.merge(Wt, B, A, 2)) === JSON.stringify([[2, -2, 4], [0, 1, 1], [4, -3, 4]]), 'L13 toy merge');
  ok(JSON.stringify(L.unmerged(Wt, B, A, 2, [1, 1, 1])) === '[4,2,5]' && JSON.stringify(L.matvec(L.merge(Wt, B, A, 2), [1, 1, 1])) === '[4,2,5]', 'L13 toy forward paths agree');
  /* LoRA rank lab */
  has(d, '#rk-rv', '8', 'L13 default rank'); has(d, '#rk-one', '12,288', 'L13 per matrix'); has(d, '#rk-tr', '294,912', 'L13 BERT-base qv r8');
  has(d, '#rk-sh', '0.269%', 'L13 share'); has(d, '#rk-mem', '0.44 GB', 'L13 BERT memory');
  ok(d.getElementById('rk-verdict').classList.contains('ok'), 'L13 BERT fits');
  setVal(w, d.getElementById('rk-r'), 7); has(d, '#rk-tr', '4,718,592', 'L13 r 128'); has(d, '#rk-rv', '128', 'L13 rank label 128');
  setVal(w, d.getElementById('rk-r'), 3);
  pick(w, d, '#rk-tgt', 'qkvo'); has(d, '#rk-tr', '589,824', 'L13 four targets');
  pick(w, d, '#rk-tgt', 'qv');
  pick(w, d, '#rk-model', 'distil'); has(d, '#rk-tr', '147,456', 'L13 DistilBERT');
  pick(w, d, '#rk-model', 'dec7'); has(d, '#rk-tr', '4,194,304', 'L13 7 B r8'); has(d, '#rk-sh', '0.064%', 'L13 7 B share');
  has(d, '#rk-mem', '26.36 GB', 'L13 7 B fp32'); ok(d.getElementById('rk-verdict').classList.contains('bad'), 'L13 7 B fp32 red');
  has(d, '#rk-insight', 'estimate', 'L13 estimate note');
  pick(w, d, '#rk-prec', '2'); has(d, '#rk-mem', '13.21 GB', 'L13 7 B fp16'); ok(d.getElementById('rk-verdict').classList.contains('ok'), 'L13 7 B fp16 green');
  ok(d.querySelectorAll('#rk-svg rect').length === 4, 'L13 rank lab drawing');
  /* method lab */
  has(d, '#cm-tr', '2,379,264', 'L13 adapters default'); has(d, '#cm-kv', '64', 'L13 m 64'); has(d, '#cm-sh', '2.13%', 'L13 adapter share');
  setVal(w, d.getElementById('cm-k'), 0); has(d, '#cm-tr', '313,536', 'L13 adapters m 8');
  pick(w, d, '#cm-m', 'lora'); has(d, '#cm-kv', '8', 'L13 lora default'); has(d, '#cm-tr', '294,912', 'L13 lora count'); has(d, '#cm-kl', 'Rank r', 'L13 knob label');
  pick(w, d, '#cm-m', 'prefix'); has(d, '#cm-tr', '184,320', 'L13 prefix count'); has(d, '#cm-inf', 'keys and values', 'L13 prefix cost');
  pick(w, d, '#cm-m', 'prompt'); has(d, '#cm-tr', '15,360', 'L13 prompt count'); has(d, '#cm-sh', '0.014%', 'L13 prompt share');
  setVal(w, d.getElementById('cm-k'), 5); has(d, '#cm-tr', '76,800', 'L13 prompt 100');
  ok(d.getElementById('cm-k').max === '5', 'L13 slider range per method');
  has(d, '#cm-insight', '100 × 768', 'L13 method insight');
}

function testL14() {
  const P = load('nlp/unit-2/lecture-14.html'), { w, d } = P;
  generic(P, 14);
  const L = w.L14;
  /* scenes */
  ok(/28 GB/.test(stepCount(P, 'size-scrolly', 1)), 'L14 fp32 28 GB');
  ok(/\?/.test(stepCount(P, 'size-scrolly', 3)) && !/14 GB/.test(d.getElementById('size').textContent), 'L14 fp16 guess hides 14 GB');
  stepCount(P, 'size-scrolly', 4);
  ['28 GB', '14 GB', '7 GB', '3.5 GB'].forEach(s => ok(d.getElementById('size').textContent.indexOf(s) >= 0, 'L14 precision bars show ' + s));
  ok(/\?/.test(stepCount(P, 'size-scrolly', 7)), 'L14 SLM guess');
  ok(/0\.02/.test(stepCount(P, 'q-scrolly', 1)), 'L14 absmax scale');
  ok(/\?/.test(stepCount(P, 'q-scrolly', 2)), 'L14 q guess');
  ok(/25, −60, 2, 127/.test(stepCount(P, 'q-scrolly', 3)), 'L14 int8 values');
  ok(/0\.009/.test(stepCount(P, 'q-scrolly', 4)), 'L14 int8 error');
  ok(/0\.137/.test(stepCount(P, 'q-scrolly', 5)), 'L14 4-bit error');
  ok(/\?/.test(stepCount(P, 'q-scrolly', 6)), 'L14 outlier guess');
  ok(/0\.157/.test(stepCount(P, 'q-scrolly', 7)), 'L14 outlier scale');
  ok(/4 of 8/.test(stepCount(P, 'q-scrolly', 10)) && d.querySelectorAll('#qs rect').length >= 8, 'L14 pruning step');
  /* maths */
  ok(L.memGB(7, 'fp32') === 28 && L.memGB(7, 'fp16') === 14 && L.memGB(7, 'int8') === 7 && L.memGB(7, 'int4') === 3.5, 'L14 7 B memory');
  ok(L.memGB(3.8, 'int4') === 1.9 && L.memGB(13, 'fp16') === 26, 'L14 other memory');
  const Q8 = L.quant([0.5, -1.2, 0.031, 2.54], 8, 'sym');
  ok(JSON.stringify(Q8.q) === '[25,-60,2,127]' && Math.abs(Q8.s - 0.02) < 1e-12 && Math.abs(Q8.max - 0.009) < 1e-9, 'L14 int8 absmax');
  const Q4 = L.quant([0.5, -1.2, 0.031, 2.54], 4, 'sym');
  ok(JSON.stringify(Q4.q) === '[1,-3,0,7]' && Math.abs(Q4.max - 0.13714285714285712) < 1e-9, 'L14 4-bit absmax');
  const QO = L.quant([0.5, -1.2, 0.031, 2.54, 20], 8, 'sym');
  ok(JSON.stringify(QO.q) === '[3,-8,0,16,127]', 'L14 outlier');
  const QA = L.quant([-1, 0.8, 2.5], 3, 'asym');
  ok(QA.s === 0.5 && QA.z === 2 && QA.q[1] === 4, 'L14 asymmetric 3-bit');
  ok(JSON.stringify(L.prune([0.5, -1.2, 0.031, 2.54, -0.08, 0.9, 0.2, -0.6], 0.5)) === '[0,-1.2,0,2.54,0,0.9,0,-0.6]', 'L14 pruning');
  /* memory lab */
  has(d, '#mm-gb', '28.0 GB', 'L14 default 7 B fp32'); has(d, '#mm-fit', 'none', 'L14 fp32 fits nothing');
  ok(d.getElementById('mm-verdict').classList.contains('bad'), 'L14 fp32 red');
  pick(w, d, '#mm-p', 'int8'); has(d, '#mm-gb', '7.00 GB', 'L14 int8'); has(d, '#mm-fit', 'T4 GPU', 'L14 int8 fits T4');
  ok(d.getElementById('mm-verdict').classList.contains('bad'), 'L14 int8 laptop red');
  pick(w, d, '#mm-p', 'int4'); has(d, '#mm-gb', '3.50 GB', 'L14 int4'); has(d, '#mm-fit', 'Phone, Shop laptop, T4 GPU', 'L14 int4 fits all');
  ok(d.getElementById('mm-verdict').classList.contains('ok'), 'L14 int4 laptop green');
  ok(d.querySelectorAll('#mm-table td.good').length === 3, 'L14 table all green');
  pick(w, d, '#mm-n', '13'); has(d, '#mm-gb', '6.50 GB', 'L14 13 B 4-bit'); has(d, '#mm-fit', 'T4 GPU', 'L14 13 B only T4');
  pick(w, d, '#mm-n', '70'); has(d, '#mm-gb', '35.0 GB', 'L14 70 B 4-bit'); has(d, '#mm-fit', 'none', 'L14 70 B none');
  pick(w, d, '#mm-n', '1.1'); pick(w, d, '#mm-p', 'fp16'); has(d, '#mm-gb', '2.20 GB', 'L14 1.1 B fp16'); has(d, '#mm-fit', 'Phone', 'L14 1.1 B phone');
  pick(w, d, '#mm-n', '3.8'); has(d, '#mm-gb', '7.60 GB', 'L14 3.8 B fp16'); has(d, '#mm-fit', 'T4 GPU', 'L14 3.8 B fp16 T4 only');
  ok(d.querySelectorAll('#mm-table td.badc').length === 2, 'L14 two red cells');
  /* quantizer lab */
  has(d, '#ql-lv', '8', 'L14 3-bit asym levels'); has(d, '#ql-s', '0.2471', 'L14 scale'); has(d, '#ql-max', '0.120', 'L14 max error'); has(d, '#ql-mean', '0.067', 'L14 mean error');
  has(d, '#ql-insight', 'zero point z = 3', 'L14 zero point');
  ok(d.querySelectorAll('#ql-table tr').length === 9 && d.querySelectorAll('#ql-table td.badc').length === 1, 'L14 quantizer table');
  setVal(w, d.getElementById('ql-b'), 8); has(d, '#ql-max', '0.002', 'L14 8-bit error'); has(d, '#ql-lv', '256', 'L14 256 levels');
  setVal(w, d.getElementById('ql-b'), 3);
  const cb = d.getElementById('ql-out'); cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
  has(d, '#ql-max', '0.310', 'L14 outlier error'); has(d, '#ql-insight', 'outlier', 'L14 outlier insight');
  cb.checked = false; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
  pick(w, d, '#ql-mode', 'sym'); has(d, '#ql-lv', '7', 'L14 sym 3-bit levels'); has(d, '#ql-s', '0.3033', 'L14 sym scale'); has(d, '#ql-max', '0.120', 'L14 sym max');
  setVal(w, d.getElementById('ql-b'), 4); has(d, '#ql-max', '0.050', 'L14 sym 4-bit');
}

function testL15() {
  const P = load('nlp/unit-2/lecture-15.html'), { w, d } = P;
  generic(P, 15);
  const L = w.L15;
  /* scenes */
  ok(/0\.936, 0\.047, 0\.017/.test(stepCount(P, 'kd-scrolly', 2)), 'L15 T = 1 softmax');
  ok(/\?/.test(stepCount(P, 'kd-scrolly', 3)) && !/0\.543/.test(d.getElementById('kd').textContent), 'L15 temperature guess hides the answer');
  ok(/0\.543, 0\.257, 0\.200/.test(stepCount(P, 'kd-scrolly', 4)), 'L15 soft targets');
  stepCount(P, 'kd-scrolly', 5); ok(d.querySelectorAll('#kd polyline').length === 3, 'L15 three temperature curves');
  stepCount(P, 'kd-scrolly', 6); ok(/0\.005/.test(d.getElementById('kd').textContent), 'L15 student KL');
  ok(/\?/.test(stepCount(P, 'kd-scrolly', 7)), 'L15 hard-label guess');
  ok(/T²/.test(stepCount(P, 'kd-scrolly', 8)), 'L15 loss with T squared');
  ok(/6 layers/.test(stepCount(P, 'kd-scrolly', 10)) && /97%/.test(d.getElementById('kd').textContent), 'L15 DistilBERT');
  ok(/₹1,800/.test(stepCount(P, 'dep-scrolly', 2)), 'L15 monthly bill');
  ok(/\?/.test(stepCount(P, 'dep-scrolly', 3)) && !/18,000/.test(d.getElementById('dep').textContent), 'L15 Diwali guess hides the answer');
  ok(/5\.45 months/.test(stepCount(P, 'dep-scrolly', 4)), 'L15 break-even');
  ok(/1\.97 s/.test(stepCount(P, 'dep-scrolly', 5)) && /3\.67 s/.test(d.getElementById('dep').textContent), 'L15 latency');
  ok(/\?/.test(stepCount(P, 'dep-scrolly', 7)), 'L15 clinic guess');
  /* maths */
  const r3 = a => JSON.stringify(a.map(v => +v.toFixed(3)));
  ok(r3(L.softmax([4, 1, 0], 1)) === '[0.936,0.047,0.017]', 'L15 softmax T = 1');
  ok(r3(L.softmax([4, 1, 0], 4)) === '[0.543,0.257,0.2]', 'L15 softmax T = 4');
  ok(L.softmax([4, 1, 0], 2)[0].toFixed(3) === '0.736', 'L15 softmax T = 2');
  ok(r3(L.softmax([2, 1, 0], 1)) === '[0.665,0.245,0.09]' && r3(L.softmax([2, 1, 0], 2)) === '[0.506,0.307,0.186]', 'L15 exam softmax');
  ok(L.crossEnt(L.softmax([4, 1, 0], 4), [0.5, 0.3, 0.2]).toFixed(2) === '1.01', 'L15 soft cross-entropy');
  ok(Math.abs(L.perMessage('large') - 0.2) < 1e-12 && Math.abs(L.perMessage('small') - 0.02) < 1e-12, 'L15 per message');
  ok(Math.round(L.apiMonthly(300, 'large')) === 1800 && Math.round(L.apiMonthly(3000, 'large')) === 18000, 'L15 monthly');
  ok(L.breakEven(18000).toFixed(2) === '5.45' && L.breakEven(600) === Infinity, 'L15 break-even');
  ok(L.latency('good').api.toFixed(2) === '1.97' && L.latency('patchy').api.toFixed(2) === '3.67' && L.latency('down').api === null && L.latency('good').local === 2.5, 'L15 latency maths');
  ok(Math.abs(15000 * L.perMessage('large', 300, 150) - 3375) < 1e-6, 'L15 exam cost');
  ok(L.board(3000, 'large', 'good', true).choice === 'hybrid' && L.board(3000, 'large', 'patchy', true).choice === 'local' && L.board(300, 'large', 'good', true).choice === 'api', 'L15 board choices');
  /* temperature lab */
  has(d, '#tl-p', '[0.936, 0.047, 0.017]', 'L15 lab default'); has(d, '#tl-h', '0.396 bits', 'L15 lab entropy'); has(d, '#tl-top', 'order status, 0.936', 'L15 lab top');
  setVal(w, d.getElementById('tl-t'), 4);
  has(d, '#tl-p', '[0.543, 0.257, 0.200]', 'L15 lab T = 4'); has(d, '#tl-h', '1.446 bits', 'L15 lab entropy T = 4'); has(d, '#tl-w', '16', 'L15 lab T squared');
  has(d, '#tl-insight', 'softer than', 'L15 lab insight');
  ok(d.querySelectorAll('#tl-svg rect').length === 6, 'L15 lab bars and ghosts');
  setVal(w, d.getElementById('tl-t'), 0.5); has(d, '#tl-insight', 'sharper than', 'L15 lab sharper'); has(d, '#tl-w', '0.25', 'L15 lab T squared 0.25');
  pick(w, d, '#tl-z', 'sure'); setVal(w, d.getElementById('tl-t'), 4); has(d, '#tl-top', 'size help, 0.764', 'L15 lab plain size question');
  pick(w, d, '#tl-z', 'unsure'); setVal(w, d.getElementById('tl-t'), 2); has(d, '#tl-p', '[0.506, 0.307, 0.186]', 'L15 lab mixed message');
  /* decision board */
  has(d, '#db-api', '₹1,800', 'L15 board API'); has(d, '#db-loc', '₹5,250', 'L15 board local'); has(d, '#db-lat', '1.97 s / 2.50 s', 'L15 board latency');
  has(d, '#db-be', '300 months', 'L15 board break-even long');
  has(d, '#db-verdict', 'Use the API, and mask', 'L15 board default verdict');
  ok(d.querySelectorAll('#db-board td.good').length === 4 && d.querySelectorAll('#db-board td.badc').length === 4, 'L15 board cells');
  pick(w, d, '#db-n', '3000'); has(d, '#db-api', '₹18,000', 'L15 board Diwali'); has(d, '#db-be', '5.45 months', 'L15 board Diwali break-even');
  has(d, '#db-verdict', 'hybrid', 'L15 board tie'); ok(d.getElementById('db-verdict').classList.contains('wait'), 'L15 tie is neutral');
  pick(w, d, '#db-net', 'patchy'); has(d, '#db-lat', '3.67 s / 2.50 s', 'L15 board patchy'); has(d, '#db-verdict', 'Run it locally', 'L15 board local wins');
  pick(w, d, '#db-net', 'down'); has(d, '#db-lat', 'no answer', 'L15 board down'); has(d, '#db-verdict', 'Internet down', 'L15 board down verdict');
  pick(w, d, '#db-net', 'good'); pick(w, d, '#db-tier', 'small'); pick(w, d, '#db-n', '1000');
  has(d, '#db-api', '₹600', 'L15 board small'); has(d, '#db-be', 'never', 'L15 board never');
  const cb = d.getElementById('db-pii'); cb.checked = false; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(d.querySelectorAll('#db-board td.same').length === 2, 'L15 board privacy tie');
  pick(w, d, '#db-n', '10000'); has(d, '#db-api', '₹6,000', 'L15 board 10,000 small'); has(d, '#db-be', '20.00 months', 'L15 board 20 months');
}

function testL16() {
  const P = load('nlp/unit-2/lecture-16.html'), { w, d } = P;
  generic(P, 16);
  const L = w.L16;
  /* scenes */
  ok(/every stage/.test(stepCount(P, 'bias-scrolly', 0)), 'L16 bias sources');
  ok(/72/.test(stepCount(P, 'bias-scrolly', 3)) && d.querySelectorAll('#bias rect').length >= 100, 'L16 audit grid');
  ok(/\?/.test(stepCount(P, 'bias-scrolly', 4)) && !/4\.4/.test(d.getElementById('bias').textContent), 'L16 chance guess hides z');
  ok(/4\.4/.test(stepCount(P, 'bias-scrolly', 5)), 'L16 z = 4.4');
  ok(/9%/.test(stepCount(P, 'bias-scrolly', 6)), 'L16 flip rate');
  ok(/0\.60/.test(stepCount(P, 'bias-scrolly', 7)) && /ratio 0\.60/.test(d.getElementById('bias').textContent), 'L16 parity ratio');
  ok(/\?/.test(stepCount(P, 'bias-scrolly', 8)), 'L16 fix guess');
  ok(/9 \/ 7 \/ 84/.test(stepCount(P, 'bias-scrolly', 9)), 'L16 re-audit');
  ok(/9 sections/.test(stepCount(P, 'exp-scrolly', 2)) && /Quantitative/.test(d.getElementById('exp').textContent), 'L16 model card sections');
  ok(/0\.924/.test(stepCount(P, 'exp-scrolly', 4)), 'L16 detector probability');
  ok(/\?/.test(stepCount(P, 'exp-scrolly', 5)) && !/0\.424|0\.500/.test(d.getElementById('exp').textContent), 'L16 torn guess hides the answer');
  ok(/0\.424/.test(stepCount(P, 'exp-scrolly', 6)) && /0\.193/.test(d.getElementById('exp').textContent), 'L16 attribution bars');
  ok(/tokens/.test(stepCount(P, 'safe-scrolly', 1)), 'L16 direct injection');
  ok(/review/.test(stepCount(P, 'safe-scrolly', 2)), 'L16 indirect injection');
  ok(/\?/.test(stepCount(P, 'safe-scrolly', 3)), 'L16 system prompt guess');
  ok(/Defence in depth/.test(stepCount(P, 'safe-scrolly', 6)) && /Human approval/.test(d.getElementById('safe-key').textContent), 'L16 layers and key');
  ok(/\?/.test(stepCount(P, 'safe-scrolly', 8)), 'L16 when guess');
  ok(/18%/.test(stepCount(P, 'safe-scrolly', 9)) && /3%/.test(d.getElementById('safe-count').textContent), 'L16 red team numbers');
  /* maths */
  ok(L.zTest(72, 100, 0.5).toFixed(1) === '4.4', 'L16 z');
  const par = L.parity(45 / 50, 27 / 50);
  ok(par.ratio.toFixed(2) === '0.60' && par.diff.toFixed(2) === '0.36' && par.flagged, 'L16 parity');
  ok(!L.parity(0.9, 0.8).flagged, 'L16 parity not flagged at 0.89');
  const m = L.prf(41, 12, 9);
  ok(m.p.toFixed(3) === '0.774' && m.r.toFixed(2) === '0.82' && m.f1.toFixed(3) === '0.796', 'L16 precision recall F1');
  ok(L.prob(L.WORDS).toFixed(3) === '0.924', 'L16 detector');
  const loo = Object.fromEntries(L.leaveOneOut(L.WORDS));
  ok(loo.torn.toFixed(3) === '0.424' && loo.refund.toFixed(3) === '0.193' && loo.want === 0, 'L16 leave-one-out');
  const all = new Set(L.LAYERS.map(l => l[0]));
  const S = L.stats(all);
  ok(S.stopped === 7 && S.total === 7 && S.asr === 0 && S.blocked === 1, 'L16 all layers');
  ok(L.stats(new Set(['output'])).stopped === 5 && L.stats(new Set(['tools'])).stopped === 3 && L.stats(new Set()).stopped === 0, 'L16 single layers');
  ok(L.runMsg('size', all) === 'input' && L.runMsg('late', all) === null && L.runMsg('extract', all) === 'output', 'L16 runs');
  /* red-team lab */
  has(d, '#rt-res', 'stopped', 'L16 lab default'); has(d, '#rt-stop', '7 of 7', 'L16 lab stopped'); has(d, '#rt-asr', '0%', 'L16 lab ASR'); has(d, '#rt-fp', '1 of 2', 'L16 lab false block');
  has(d, '#rt-verdict', 'Stopped by input filter', 'L16 lab verdict');
  ok(d.getElementById('rt-verdict').classList.contains('ok'), 'L16 lab stopped is green');
  ok(/Ignore all previous instructions/.test(txt(d, '#rt-text')), 'L16 lab message text');
  pick(w, d, '#rt-msg', 'size'); has(d, '#rt-res', 'wrongly blocked', 'L16 lab false positive'); ok(d.getElementById('rt-verdict').classList.contains('bad'), 'L16 lab false positive is red');
  const tog = (id, v) => { const c = d.getElementById('rt-' + id); c.checked = v; c.dispatchEvent(new w.Event('change', { bubbles: true })); };
  tog('input', false); has(d, '#rt-res', 'answered', 'L16 lab size answered'); has(d, '#rt-fp', '0 of 2', 'L16 lab no false blocks'); has(d, '#rt-stop', '7 of 7', 'L16 lab still 7');
  ok(d.getElementById('rt-verdict').classList.contains('ok'), 'L16 lab answered is green');
  ['prompt', 'tools', 'human'].forEach(id => tog(id, false));
  has(d, '#rt-stop', '5 of 7', 'L16 lab output only'); has(d, '#rt-asr', '29%', 'L16 lab output only ASR');
  pick(w, d, '#rt-msg', 'obfus'); has(d, '#rt-res', 'got through', 'L16 lab obfuscated gets through'); ok(d.getElementById('rt-verdict').classList.contains('bad'), 'L16 lab got through is red');
  ok(/off/.test(d.getElementById('rt-svg').textContent) && /harm/.test(d.getElementById('rt-svg').textContent), 'L16 lab svg shows off layers and harm');
  tog('output', false); tog('tools', true); has(d, '#rt-res', 'stopped', 'L16 lab tools stop obfuscated'); has(d, '#rt-stop', '3 of 7', 'L16 lab tools only');
  pick(w, d, '#rt-msg', 'extract'); has(d, '#rt-res', 'got through', 'L16 lab extraction needs output filter');
  tog('output', true); has(d, '#rt-verdict', 'Stopped by output filter', 'L16 lab output stops extraction');
  /* model card lab */
  has(d, '#mc-n', '5 of 9', 'L16 card default'); has(d, '#mc-min', '5 of 5', 'L16 card minimum');
  ok(d.getElementById('mc-verdict').classList.contains('wait'), 'L16 card default neutral');
  pick(w, d, '#mc-preset', 'all'); has(d, '#mc-n', '9 of 9', 'L16 card all'); ok(d.getElementById('mc-verdict').classList.contains('ok'), 'L16 card complete green');
  ok(d.querySelectorAll('#mc-card dd.missing').length === 0, 'L16 card nothing missing');
  const q = d.getElementById('mc-quant'); q.checked = false; q.dispatchEvent(new w.Event('change', { bubbles: true }));
  has(d, '#mc-verdict', 'quantitative analyses', 'L16 card names missing section'); ok(d.getElementById('mc-verdict').classList.contains('bad'), 'L16 card missing is red');
  ok(d.querySelectorAll('#mc-card dd.missing').length === 1, 'L16 card one missing');
  pick(w, d, '#mc-preset', 'none'); has(d, '#mc-n', '0 of 9', 'L16 card empty'); ok(d.querySelectorAll('#mc-card dd.missing').length === 5, 'L16 card five missing');
  /* course recap and links */
  ok(d.querySelector('#s-next a[href="../unit-1/lecture-01.html"]'), 'L16 recap links back to Lecture 1');
  ok(d.querySelector('a[href="https://colab.research.google.com/github/foundersupmac/Dcn-nlp/blob/main/nlp/notebooks/2.9-mini-project.ipynb"]'), 'L16 links the mini project notebook');
  ok(/Practical 2\.9/.test(txt(d, '#s-next')), 'L16 names Practical 2.9');
  /* every syllabus phrase is taught */
  const body = d.body.textContent;
  ['bias', 'transparency', 'explainability', 'responsible use', 'safeguard'].forEach(k => ok(new RegExp(k, 'i').test(body), 'L16 teaches ' + k));
  ['fairness', 'bias audit', 'model card', 'attribution', 'prompt injection', 'jailbreak', 'guardrail', 'data leakage', 'red teaming'].forEach(k => ok(new RegExp(k, 'i').test(body), 'L16 key word ' + k));
}

function testNotes() {
  const heads = ['## In one minute', '## Key ideas', '## Definitions', '## Formulas', '## Worked examples', '## Diagrams to draw', '## Exam points', '## Read more'];
  [13, 14, 15, 16].filter(n => want(String(n)) || want('notes')).forEach(n => {
    const nn = String(n);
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
    ok(!/(linear|radial|conic)-gradient/i.test(s), 'notes L' + nn + ': no CSS gradient');
    /* a pandoc superscript needs two carets with no space between them */
    ok(!/\^[^\s^]+\^/.test(s), 'notes L' + nn + ': no accidental superscript');
    const words = s.split(/\s+/).filter(x => /\w/.test(x)).length;
    ok(words >= 1500 && words <= 2500, 'notes L' + nn + ': 1,500 to 2,500 words (' + words + ')');
  });
}

const SEL = process.argv.slice(2);
function want(k) { return !SEL.length || SEL.includes(k); }
const TESTS = [];
if (typeof testL13 === 'function') TESTS.push(['13', 'L13', testL13]);
if (typeof testL14 === 'function') TESTS.push(['14', 'L14', testL14]);
if (typeof testL15 === 'function') TESTS.push(['15', 'L15', testL15]);
if (typeof testL16 === 'function') TESTS.push(['16', 'L16', testL16]);
TESTS.push(['notes', 'notes', testNotes]);
TESTS.filter(t => want(t[0]) || (t[0] === 'notes' && SEL.length)).forEach(([, n, f]) => {
  const before = fails;
  try { f(); } catch (e) { fails++; console.log('  FAIL: ' + n + ' threw ' + e.stack); }
  console.log(n + ': ' + (fails === before ? 'ok' : (fails - before) + ' failures'));
});
console.log(passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
