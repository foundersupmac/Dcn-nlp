/* Tests for Advanced NLP 484P Unit 2 practicals 2.1 to 2.5 (scope nlp-p2a): explainer pages, viva files and notebooks.
   Run: cd /home/user/pwtest && NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/nlp-p2a.test.js [2.1 2.2 ...] */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log('  FAIL:', msg); } };
const near = (a, b, tol) => Math.abs(a - b) <= (tol || 1e-9) * Math.max(1, Math.abs(b));

const NB = { '2.1': '2.1-dataset-prep.ipynb', '2.2': '2.2-trainer-finetune.ipynb', '2.3': '2.3-evaluation-metrics.ipynb', '2.4': '2.4-lora-peft.ipynb', '2.5': '2.5-full-vs-peft.ipynb' };
const COLAB = 'https://colab.research.google.com/github/foundersupmac/Dcn-nlp/blob/main/nlp/notebooks/';

const PLANNED = new Set(['index.html', 'dcn/index.html', 'dcn/practicals/index.html', 'nlp/index.html', 'nlp/practicals/index.html', 'notes/index.html', 'question-banks/index.html']);
for (let i = 1; i <= 16; i++) PLANNED.add('nlp/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');
for (let i = 1; i <= 7; i++) PLANNED.add('nlp/practicals/unit-1/p1-' + i + '/index.html');
for (let i = 1; i <= 9; i++) PLANNED.add('nlp/practicals/unit-2/p2-' + i + '/index.html');
['1.1-hf-ecosystem', '1.2-tokenization', '1.3-text-classification', '1.4-ner', '1.5-question-answering', '1.6-text-generation', '1.7-inspecting-outputs',
  '2.1-dataset-prep', '2.2-trainer-finetune', '2.3-evaluation-metrics', '2.4-lora-peft', '2.5-full-vs-peft', '2.6-prompting-and-apis', '2.7-slm-quantization', '2.8-deploy-gradio', '2.9-mini-project']
  .forEach(f => PLANNED.add('nlp/notebooks/' + f + '.ipynb'));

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
const slide = (w, el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
const txt = (d, id) => d.getElementById(id).textContent;

function generic(P, num) {
  const { w, d, errors, html, rel, dir } = P;
  ok(errors.length === 0, rel + ' script errors: ' + errors.join(' | ').slice(0, 800));
  ok(d.querySelectorAll('h1').length === 1, rel + ' has one h1');
  const js = fs.readFileSync(ROOT + dir + '/page.js', 'utf8');
  [['HTML', html], ['JS', js]].forEach(([k, s]) => {
    ok(!/gradient/i.test(s), rel + ' no gradient in ' + k);
    ok(!/[\u2013\u2014]/.test(s), rel + ' no long dashes in ' + k);
    ok(!/#[0-9a-fA-F]{3,6}\b(?![^<]*<\/a>)/.test(s.replace(/&#x?[0-9a-fA-F]+;/g, '').replace(/href="[^"]*"/g, '')), rel + ' no hard-coded hex colours in ' + k);
    ok(!/rgba?\(/.test(s), rel + ' no rgb colours in ' + k);
    ok(!/\b(glow|blur\()/i.test(s), rel + ' no glow in ' + k);
  });
  ok(d.querySelector('.topbar'), rel + ' top bar built');
  ok(d.querySelector('.eyebrow').textContent.includes('Practical ' + num), rel + ' eyebrow names the practical');
  const parts = [...d.querySelectorAll('section.part.tp')];
  ok(parts.length >= 12, rel + ' has ' + parts.length + ' stages');
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote'), rel + ' teacher note in ' + p.id));
  // moved to the private teacher area (Dec 20, 2026): ok(d.querySelector('#flow-table table'), rel + ' flow table built');
  let mins = 0; parts.forEach(p => { mins += +(p.querySelector('.part-num').textContent.match(/(\d+) min/) || [0, 0])[1]; });
  ok(mins === 120, rel + ' stage minutes add to 120, got ' + mins);
  ['s-story', 's-map', 's-theory', 's-scene', 's-play', 's-cells', 's-output', 's-errors', 's-viva', 's-record', 's-next'].forEach(id => ok(d.getElementById(id), rel + ' has stage ' + id));
  // Colab button and Codespaces note
  const colab = [...d.querySelectorAll('a.btn')].filter(a => a.textContent.trim() === 'Open in Colab');
  ok(colab.length >= 1 && colab.every(a => a.getAttribute('href') === COLAB + NB[num]), rel + ' Open in Colab link');
  ok(/Run in Codespaces/.test(d.body.textContent) && /SMALL = True/.test(d.body.textContent), rel + ' Codespaces note');
  // lecture links
  ok([...d.querySelectorAll('a[href]')].some(a => /unit-2\/lecture-1[123]\.html$/.test(a.getAttribute('href'))), rel + ' links a Unit 2 lecture');
  // scroll scenes
  d.querySelectorAll('.scrolly').forEach(sc => {
    const steps = [...sc.querySelectorAll('.step')];
    ok(steps.length >= 6, rel + ' ' + sc.id + ' has >= 6 steps');
    const count = sc.querySelector('.count');
    const seen = new Set();
    const order = steps.map((_, i) => i).concat(steps.map((_, i) => steps.length - 1 - i));
    order.forEach(i => {
      click(w, steps[i].querySelector('.scard'));
      ok(steps[i].classList.contains('on'), rel + ' step ' + i + ' active');
      ok(count.innerHTML.trim().length > 0, rel + ' step ' + i + ' count text');
      ok(sc.querySelector('.wkey').innerHTML.trim().length > 0, rel + ' step ' + i + ' colour key');
      ok(sc.querySelector('svg').childNodes.length > 0, rel + ' step ' + i + ' svg drawn');
      seen.add(count.innerHTML + '|' + sc.querySelector('.wkey').innerHTML + '|' + sc.querySelector('svg').innerHTML.length);
    });
    ok(seen.size >= Math.min(steps.length, 6), rel + ' ' + sc.id + ' steps change the figure (' + seen.size + ' states)');
    click(w, sc.querySelector('[data-s="next"]')); click(w, sc.querySelector('[data-s="prev"]'));
  });
  // guesses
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
  ok(d.querySelectorAll('.ans').length === d.querySelectorAll('.ans.show').length, rel + ' all reveal answers open');
  ok(d.querySelectorAll('.defn').length >= 3, rel + ' >= 3 definition boxes');
  d.querySelectorAll('.defn').forEach(df => { const n = df.querySelectorAll('.check').length; ok(n >= 2 && n <= 3, rel + ' defn ' + df.id + ' has 2 or 3 checks'); });
  ok(d.querySelector('.trap'), rel + ' has a traps box');
  const viva = d.querySelectorAll('.viva .eq');
  ok(viva.length >= 8 && viva.length <= 12, rel + ' viva count ' + viva.length);
  // worked examples
  d.querySelectorAll('.wex[data-reveal]').forEach(wx => { const b = wx.querySelector('.btn'); for (let i = 0; i < 6; i++) click(w, b); });
  ok(d.querySelectorAll('.ans-in').length >= 4, rel + ' at least 4 answer boxes');
  d.querySelectorAll('.ans-in').forEach(a => {
    const first = a.dataset.ans.split('|')[0];
    const inp = a.querySelector('input');
    inp.value = 'zzz'; click(w, a.querySelector('button.check'));
    ok(a.querySelector('.fb').classList.contains('no'), rel + ' ans-in rejects junk');
    inp.value = first; click(w, a.querySelector('button.check'));
    ok(a.querySelector('.fb').classList.contains('ok'), rel + ' ans-in accepts "' + first + '"');
  });
  d.querySelectorAll('.linkbtn[data-hint]').forEach(b => { click(w, b); ok(d.getElementById(b.dataset.hint).classList.contains('show'), rel + ' hint opens'); });
  // copy buttons
  d.querySelectorAll('[data-copy]').forEach(b => { ok(d.getElementById(b.dataset.copy), rel + ' copy target ' + b.dataset.copy); click(w, b); });
  // walk-through: code in the page equals code in the notebook
  const nb = JSON.parse(fs.readFileSync(ROOT + 'nlp/notebooks/' + NB[num], 'utf8'));
  const codes = nb.cells.filter(c => c.cell_type === 'code').map(c => c.source.join(''));
  const shown = [...d.querySelectorAll('#s-cells pre.code')].map(p => p.textContent);
  ok(shown.length >= 8, rel + ' walk-through shows ' + shown.length + ' cells');
  shown.forEach((s, i) => ok(codes.includes(s), rel + ' walk-through cell ' + (i + 1) + ' matches the notebook'));
  // annotated outputs
  d.querySelectorAll('.anno').forEach(a => {
    const l = a.querySelectorAll('.al');
    ok(l.length >= 5, rel + ' anno has lines');
    click(w, l[l.length - 1]);
    ok(a.querySelector('.anote').textContent.length > 20 && l[l.length - 1].classList.contains('on'), rel + ' anno note shows');
  });
  // cell ticks
  d.querySelectorAll('ol.proc').forEach(ol => {
    const cs = [...ol.querySelectorAll('.tick input')];
    cs.forEach(c => { c.checked = true; c.dispatchEvent(new w.Event('change', { bubbles: true })); });
    const out = d.getElementById(ol.dataset.count);
    ok(out && out.textContent.startsWith(cs.length + ' of ' + cs.length + ' cells run') && out.classList.contains('ok'), rel + ' tick counter ' + (out && out.textContent));
  });
  // practical map
  const pm = d.querySelector('.pmap');
  ok(pm && /Practical .* this practical/.test(pm.querySelector('.ucard').textContent), rel + ' practical map shows this practical');
  const other = pm && [...pm.querySelectorAll('.unode')].find(n => !n.classList.contains('here'));
  if (other) { click(w, other); ok(/Open practical/.test(pm.querySelector('.ucard').textContent), rel + ' map node click'); }
  // links
  [...d.querySelectorAll('a[href]')].forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:|#)/.test(h)) { if (h.startsWith('#')) ok(h === '#' || d.getElementById(h.slice(1)), rel + ' anchor ' + h); return; }
    const target = path.normalize(path.join(dir, h.split('#')[0]));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ' link ' + h + ' -> ' + target);
  });
  [...d.querySelectorAll('.unode[data-href]')].forEach(n => {
    const target = path.normalize(path.join(dir, n.dataset.href));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ' map link ' + target);
  });
  const ids = [...d.querySelectorAll('[id]')].map(e => e.id);
  ok(new Set(ids).size === ids.length, rel + ' unique ids');
  // every colour key entry uses a theme variable
  [...d.querySelectorAll('.wkey i')].forEach(i => ok(/^--c:var\(--[a-z0-9-]+\)$/.test(i.getAttribute('style')), rel + ' key colour is a theme variable'));
  // viva md
  const md = ROOT + 'question-banks/src/viva/nlp/' + num + '.md';
  ok(fs.existsSync(md), rel + ' viva md ' + num);
  if (fs.existsSync(md)) {
    const t = fs.readFileSync(md, 'utf8');
    ok((t.match(/^\*\*Q\d+\.\*\*/gm) || []).length === viva.length, rel + ' viva md count matches');
    ok((t.match(/^::: answer$/gm) || []).length === viva.length && (t.match(/^:::$/gm) || []).length === viva.length && t.startsWith('# ' + num + ' · '), rel + ' viva md format');
    ok(!/[\u2013\u2014]/.test(t) && !/<[a-z]/.test(t), rel + ' viva md has no long dashes or HTML');
    // same questions as the page
    const qs = [...t.matchAll(/^\*\*Q\d+\.\*\* (.*)$/gm)].map(m => m[1].replace(/`/g, '').replace(/\*\*/g, ''));
    [...viva].forEach((eq, i) => ok(qs[i] === eq.querySelector('p').textContent, rel + ' viva Q' + (i + 1) + ' matches md'));
  }
}

const SPECIFIC = {};
SPECIFIC['2.1'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  // model
  let r = PG.split(20, false, false); ok(r.nVal === 4 && r.posVal === 4 && r.posTrain === 6, 'split no shuffle 20%');
  r = PG.split(50, false, false); ok(r.posVal === 10 && r.posTrain === 0, 'split no shuffle 50%');
  r = PG.split(20, true, true); ok(r.nVal === 4 && r.posVal === 2, 'split stratified 20%');
  r = PG.split(25, true, true); ok(r.nVal === 5 && r.posVal === 2 && r.val.length === 5, 'split stratified 25%: 3 neg 2 pos');
  r = PG.split(15, false, true); ok(r.shuffle === true, 'stratify forces shuffle');
  for (let p = 10; p <= 50; p += 5) { const q = PG.split(p, true, false); ok(q.val.length + q.train.length === 20 && q.nVal === Math.ceil(20 * p / 100), 'shuffle split sizes ' + p); }
  let pd = PG.pad([12, 30, 7, 19], 128, true); ok(pd.width === 30 && pd.pads === 52 && pd.lost === 0 && near(pd.eff, 68 / 120), 'pad dyn 128');
  pd = PG.pad([12, 30, 7, 19], 128, false); ok(pd.pads === 444 && near(pd.eff, 68 / 512), 'pad max 128');
  pd = PG.pad([12, 30, 7, 19], 16, true); ok(pd.lost === 17 && pd.pads === 13 && pd.real === 51, 'pad dyn 16');
  // UI
  PG.labSplit(20, false, false);
  ok(txt(d, 'sp-nv') === '4' && txt(d, 'sp-pvv') === '4 of 4' && d.getElementById('sp-verdict').classList.contains('bad'), 'split lab: no shuffle is red');
  PG.labSplit(20, true, true);
  ok(txt(d, 'sp-pvv') === '2 of 4' && d.getElementById('sp-verdict').classList.contains('ok'), 'split lab: stratified is green');
  ok(d.querySelectorAll('#sp-svg rect').length === 20, 'split lab draws 20 reviews');
  click(w, d.querySelector('#sp-shuf button[data-v="0"]'));
  ok(d.querySelector('#sp-strat button[data-v="0"]').getAttribute('aria-pressed') === 'true', 'no shuffle switches stratify off');
  click(w, d.querySelector('#sp-strat button[data-v="1"]'));
  ok(d.querySelector('#sp-shuf button[data-v="1"]').getAttribute('aria-pressed') === 'true', 'stratify switches shuffle on');
  slide(w, d.getElementById('sp-p'), 25); ok(txt(d, 'sp-nv') === '5' && txt(d, 'sp-pvv') === '2 of 5' && txt(d, 'sp-pv') === '25%', 'split slider 25%');
  PG.labPad('dyn', 128); ok(txt(d, 'pd-shape') === '4 × 30' && txt(d, 'pd-pads') === '52' && txt(d, 'pd-eff') === '56.7%' && d.getElementById('pd-verdict').classList.contains('ok'), 'pad lab dyn 128');
  PG.labPad('max', 128); ok(txt(d, 'pd-shape') === '4 × 128' && txt(d, 'pd-pads') === '444' && txt(d, 'pd-eff') === '13.3%' && d.getElementById('pd-verdict').classList.contains('wait'), 'pad lab max 128');
  click(w, d.querySelector('#pd-mode button[data-v="dyn"]'));
  slide(w, d.getElementById('pd-m'), 16); ok(txt(d, 'pd-lost') === '17' && txt(d, 'pd-pads') === '13' && d.getElementById('pd-verdict').classList.contains('bad'), 'pad lab 16 loses 17');
  ok(d.querySelectorAll('#pd-svg .lost').length === 2, 'two rows marked as cut');
};

SPECIFIC['2.2'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  ok(PG.EMB === 23835648 && PG.LAYER === 7087872 && PG.ENCODER === 66362880, 'DistilBERT encoder counts');
  ok(PG.head(2) === 592130 && PG.total(2) === 66955010 && PG.head(3) === 592899 && PG.total(3) === 66955779, 'head and total counts');
  let p = PG.plan(1600, 16, 2, 0.1); ok(p.spe === 100 && p.T === 200 && p.w === 20, 'plan 1600/16/2');
  p = PG.plan(4000, 32, 3, 0.1); ok(p.spe === 125 && p.T === 375 && p.w === 37, 'plan 4000/32/3');
  p = PG.plan(480, 16, 1, 0.1); ok(p.T === 30 && p.w === 3, 'plan SMALL');
  ok(near(PG.lr(10, 200, 20, 2e-5), 1e-5) && near(PG.lr(20, 200, 20, 2e-5), 2e-5) && near(PG.lr(110, 200, 20, 2e-5), 1e-5) && PG.lr(200, 200, 20, 2e-5) === 0, 'linear schedule');
  ok(near(PG.lr(206, 375, 37, 1), (375 - 206) / 338) && Math.abs(PG.lr(206, 375, 37, 1) - 0.5) < 0.002, 'half rate near step 206');
  const s = PG.softmax([-1.2, 0.8]); ok(Math.abs(s[1] - 0.881) < 5e-4 && Math.abs(-Math.log(s[1]) - 0.127) < 5e-4, 'softmax and loss');
  ok(PG.sci(1e-5) === '1.00 × 10⁻⁵' && PG.sci(2e-5) === '2.00 × 10⁻⁵' && PG.sci(0) === '0', 'sci format');
  // UI
  let r = PG.labPlan(1600, 16, 2, 0.1, 110, 'full');
  ok(txt(d, 'tr-spe') === '100' && txt(d, 'tr-tot') === '200' && txt(d, 'tr-wu') === '20' && txt(d, 'tr-lr') === '1.00 × 10⁻⁵', 'plan lab default');
  ok(txt(d, 'tr-tw') === '66,955,010' && txt(d, 'tr-ts') === '100%' && d.getElementById('tr-verdict').classList.contains('ok'), 'plan lab full fine-tuning');
  r = PG.labPlan(1600, 16, 2, 0.1, 110, 'head');
  ok(txt(d, 'tr-tw') === '592,130' && txt(d, 'tr-ts') === '0.884%', 'plan lab head only');
  r = PG.labPlan(1600, 16, 2, 0, 0, 'full');
  ok(txt(d, 'tr-wu') === '0' && d.getElementById('tr-verdict').classList.contains('wait'), 'plan lab no warmup is amber');
  r = PG.labPlan(200, 32, 1, 0.1, 3, 'full');
  ok(txt(d, 'tr-tot') === '7' && d.getElementById('tr-verdict').classList.contains('wait'), 'plan lab too few steps');
  r = PG.labPlan(1600, 16, 2, 0.1, 500, 'full');
  ok(txt(d, 'tr-sv') === '200' && txt(d, 'tr-lr') === '0', 'step clamps to T');
  ok(d.querySelectorAll('#tr-svg circle').length === 1 && d.querySelectorAll('#tr-key i').length === 3, 'plan lab draws one dot and a key');
  click(w, d.querySelector('#tr-b button[data-v="32"]'));
  ok(txt(d, 'tr-spe') === '50' && txt(d, 'tr-tot') === '100' && txt(d, 'tr-wu') === '10', 'batch 32 halves the steps');
  click(w, d.querySelector('#tr-what button[data-v="head"]'));
  ok(txt(d, 'tr-tw') === '592,130', 'head button');
};

SPECIFIC['2.3'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  let m = PG.metrics(40, 10, 5, 45);
  ok(m.acc === 0.85 && m.p === 0.8 && near(m.r, 40 / 45) && near(m.f1, 80 / 95), 'metrics: Meera detector');
  m = PG.metrics(0, 0, 5, 95); ok(m.acc === 0.95 && m.p === null && m.r === 0 && m.f1 === 0, 'metrics: lazy model');
  ok(PG.f3(null) === 'undefined (0 / 0)' && PG.f3(0.8) === '0.800', 'f3 format');
  let t = PG.thr(0.5); ok(t.tp === 4 && t.fp === 2 && t.fn === 1 && t.tn === 3 && near(t.p, 2 / 3) && t.r === 0.8, 'threshold 0.5');
  t = PG.thr(0.75); ok(t.tp === 2 && t.fp === 1 && t.fn === 3 && near(t.p, 2 / 3) && t.r === 0.4, 'threshold 0.75');
  t = PG.thr(1); ok(t.tp === 0 && t.fp === 0 && t.p === null && t.r === 0, 'threshold 1 flags nothing');
  t = PG.thr(0); ok(t.r === 1 && t.p === 0.5, 'threshold 0 flags all');
  const gold = [['B-PER', 'I-PER', 'O', 'O', 'B-PROD', 'I-PROD', 'O', 'B-LOC'], ['O', 'O', 'B-PER', 'I-PER', 'O', 'B-LOC']];
  const pred = [['B-PER', 'I-PER', 'O', 'O', 'B-PROD', 'O', 'O', 'B-LOC'], ['O', 'O', 'B-PER', 'I-PER', 'O', 'B-PER']];
  const s = PG.seqScore(gold, pred);
  ok(s.gold === 5 && s.pred === 5 && s.hit === 3 && near(s.f1, 0.6) && near(s.acc, 12 / 14), 'seqeval example');
  ok(PG.entities(['O', 'I-LOC', 'I-LOC', 'B-PER', 'I-LOC']).length === 3, 'I- after O starts an entity');
  const ref = 'the saree arrived late and torn', cand = 'saree arrived torn and late';
  ok(near(PG.rougeN(cand, ref, 1).f, 10 / 11) && near(PG.rougeN(cand, ref, 2).f, 2 / 9) && near(PG.rougeL(cand, ref).f, 6 / 11), 'ROUGE example');
  let b = PG.bleu(cand, ref, 4); ok(b.bleu === 0 && near(b.bp, Math.exp(-0.2)) && b.ps.join() === '1,0.25,0,0', 'BLEU-4 example');
  b = PG.bleu(cand, ref, 2); ok(Math.abs(b.bleu - 0.409) < 5e-4, 'BLEU-2 example');
  ok(near(PG.ppl([0.5, 0.25, 0.125, 0.5]).ppl, Math.pow(2, 1.75)) && near(PG.ppl([0.25, 0.25]).ppl, 4), 'perplexity');
  // confusion-matrix lab
  PG.labPreset('meera');
  ok(txt(d, 'cm-n') === '100' && txt(d, 'cm-acc') === '0.850' && txt(d, 'cm-p') === '0.800' && txt(d, 'cm-r') === '0.889' && txt(d, 'cm-f1') === '0.842', 'cm lab: Meera preset');
  ok(d.getElementById('cm-verdict').classList.contains('ok'), 'cm lab: Meera is green');
  ok(d.querySelectorAll('#cm-svg .cmc.ok').length === 2 && d.querySelectorAll('#cm-svg .cmc.bad').length === 2, 'cm lab: two green and two red cells');
  click(w, d.querySelector('#cm-pre button[data-v="lazy"]'));
  ok(txt(d, 'cm-acc') === '0.950' && txt(d, 'cm-r') === '0.000' && txt(d, 'cm-p') === 'undefined (0 / 0)' && d.getElementById('cm-verdict').classList.contains('bad'), 'cm lab: lazy preset is red');
  click(w, d.querySelector('#cm-pre button[data-v="eager"]'));
  ok(txt(d, 'cm-p') === '0.600' && txt(d, 'cm-r') === '1.000' && d.getElementById('cm-verdict').classList.contains('wait'), 'cm lab: eager preset');
  click(w, d.querySelector('#cm-pre button[data-v="strict"]'));
  ok(txt(d, 'cm-p') === '0.952' && txt(d, 'cm-r') === '0.444', 'cm lab: strict preset');
  slide(w, d.getElementById('cm-tp'), 27); slide(w, d.getElementById('cm-fp'), 9); slide(w, d.getElementById('cm-fn'), 3); slide(w, d.getElementById('cm-tn'), 161);
  ok(txt(d, 'cm-n') === '200' && txt(d, 'cm-p') === '0.750' && txt(d, 'cm-r') === '0.900' && txt(d, 'cm-f1') === '0.818', 'cm lab: typed counts (Example 2)');
  ok(d.querySelector('#cm-pre button[aria-pressed="true"]') === null, 'typing clears the preset');
  PG.labCM(0, 0, 0, 0); ok(d.getElementById('cm-verdict').classList.contains('wait') && txt(d, 'cm-acc') === 'undefined (0 / 0)', 'cm lab: all zero');
  // threshold lab
  let r = PG.labThr(0.5);
  ok(txt(d, 'th-tv') === '0.50' && txt(d, 'th-tp') === '4' && txt(d, 'th-fp') === '2' && txt(d, 'th-p') === '0.667' && txt(d, 'th-r') === '0.800', 'threshold lab 0.5');
  ok(d.querySelectorAll('#th-svg .cmd.bad').length === 3 && d.querySelectorAll('#th-list tr.bad').length === 3, 'threshold lab 0.5: three wrong decisions');
  slide(w, d.getElementById('th-t'), 0.75);
  ok(txt(d, 'th-r') === '0.400' && txt(d, 'th-p') === '0.667' && txt(d, 'th-fn') === '3', 'threshold slider 0.75');
  slide(w, d.getElementById('th-t'), 0.3);
  ok(txt(d, 'th-r') === '1.000' && d.getElementById('th-verdict').classList.contains('wait'), 'threshold 0.3 catches all');
  slide(w, d.getElementById('th-t'), 1);
  ok(d.getElementById('th-verdict').classList.contains('bad') && txt(d, 'th-p') === 'undefined (0 / 0)', 'threshold 1 is red');
  ok(d.querySelectorAll('#th-list tr').length === 10 && d.querySelectorAll('#th-key i').length === 4, 'threshold lab table and key');
};

SPECIFIC['2.4'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  const c = n => n.toLocaleString('en-US');
  ok(PG.perMatrix(8, 768, 768) === 12288 && PG.perMatrix(16, 768, 768) === 24576 && PG.perMatrix(8, 768, 3072) === 30720, 'r × (d + k)');
  ok(PG.lora(8, PG.SETS.qv) === 147456 && PG.lora(16, PG.SETS.qkvo) === 589824 && PG.lora(32, PG.SETS.qv) === 589824, 'LoRA totals');
  ok(PG.lora(8, PG.SETS.all) === 663552 && PG.lora(1, PG.SETS.qv) === 18432, 'all linear and r = 1');
  let p = PG.plan(8, 'qv', 'both');
  ok(p.trainable === 739586 && p.all === 67694596 && p.share.toFixed(4) === '1.0925', 'Example 1 counts and share');
  ok(p.full === 1071280160 && p.mem === 279653416 && p.file === 2958344, 'memory and file bytes');
  ok(PG.plan(8, 'qv', 'cls').trainable === 148994 && PG.plan(16, 'qkvo', 'both').trainable === 1181954, 'classifier only; Example 2');
  ok(PG.plan(16, 'qv', 'both').lora === 2 * PG.plan(8, 'qv', 'both').lora, 'doubling r doubles the LoRA count');
  let m = PG.merge(2, [1, 1]);
  ok(PG.mat(m.BA) === '[[0.5, 1], [0.25, 0.5]]' && PG.mat(m.Wp) === '[[2, 2], [0.5, 2]]' && PG.vec(m.two) === '[4, 2.5]' && PG.vec(m.one) === '[4, 2.5]', 'toy merge');
  m = PG.merge(0, [3, 5]); ok(PG.vec(m.one) === '[3, 5]' && PG.mat(m.Wp) === '[[1, 0], [0, 1]]', 'scale 0 leaves W');
  ok(PG.num(-1) === '−1' && PG.num(0.25) === '0.25', 'number format');
  // scroll scene: numbers in the count line and the figure
  const sc = d.getElementById('lora'), steps = [...sc.querySelectorAll('.step')], seen = {};
  steps.forEach((s, i) => { click(w, s.querySelector('.scard')); seen[i] = txt(d, 'lora-count') + ' ' + d.getElementById('lora-svg').textContent; });
  ok(steps.length === 12, 'scene has 12 steps');
  ok(seen[0].includes(c(PG.BASE)), 'scene: full fine-tuning count');
  ok(seen[4].includes('12,288') && seen[4].includes('6,144') && seen[4].includes('2.1%'), 'scene: one matrix');
  ok(seen[7].includes(c(PG.lora(8, PG.SETS.qv))), 'scene: all LoRA weights');
  ok(seen[8].includes(c(p.trainable)) && seen[8].includes(c(p.all)) && seen[8].includes(p.share.toFixed(4)) && seen[8].includes(c(PG.HEAD)), 'scene: trainable and PEFT count');
  ok(seen[9].includes((p.full / 1e9).toFixed(2) + ' GB') && seen[9].includes((p.mem / 1e9).toFixed(2) + ' GB'), 'scene: memory');
  ok(seen[10].includes(c(p.file)) && seen[10].includes((p.file / 1e6).toFixed(2) + ' MB') && seen[10].includes((PG.BASE * 4 / 1e6).toFixed(1) + ' MB'), 'scene: file sizes');
  ok(seen[11].includes(c(PG.BASE)), 'scene: merged count');
  ok(d.querySelectorAll('#lora-svg .stripB.zero').length === 0 && (click(w, steps[5].querySelector('.scard')), d.querySelectorAll('#lora-svg .stripB.zero').length === 1), 'scene: B dashed at the start');
  // LoRA calculator
  PG.labLora(8, 'qv', 'both');
  ok(txt(d, 'lo-lora') === '147,456' && txt(d, 'lo-train') === '739,586' && txt(d, 'lo-share') === '1.0925%' && txt(d, 'lo-mem') === '0.28 GB' && txt(d, 'lo-file') === '2.96 MB', 'lora lab default');
  ok(d.getElementById('lo-verdict').classList.contains('ok'), 'lora lab default is green');
  click(w, d.querySelector('#lo-r button[data-v="16"]')); click(w, d.querySelector('#lo-t button[data-v="qkvo"]'));
  ok(txt(d, 'lo-lora') === '589,824' && txt(d, 'lo-train') === '1,181,954', 'lora lab Example 2');
  click(w, d.querySelector('#lo-r button[data-v="32"]')); click(w, d.querySelector('#lo-t button[data-v="qv"]'));
  ok(txt(d, 'lo-lora') === '589,824', 'r 32 on q, v equals r 16 on four');
  click(w, d.querySelector('#lo-r button[data-v="64"]')); click(w, d.querySelector('#lo-t button[data-v="all"]'));
  ok(txt(d, 'lo-lora') === '5,308,416' && txt(d, 'lo-train') === '5,900,546' && d.getElementById('lo-verdict').classList.contains('wait'), 'r 64 on all linear is amber');
  PG.labLora(8, 'qv', 'cls');
  ok(txt(d, 'lo-train') === '148,994' && d.getElementById('lo-verdict').classList.contains('bad'), 'classifier only is red');
  ok(d.querySelector('#lo-h button[data-v="cls"]').getAttribute('aria-pressed') === 'true', 'lora lab buttons follow');
  ok(d.querySelectorAll('#lo-key i').length === 2 && d.querySelectorAll('#lo-svg rect').length === 8, 'lora lab bars and key');
  // merge checker
  PG.labMerge(2, [1, 1]);
  ok(txt(d, 'mg-w') === '[[2, 2], [0.5, 2]]' && txt(d, 'mg-one') === '[4, 2.5]' && txt(d, 'mg-two').endsWith('= [4, 2.5]') && d.getElementById('mg-verdict').classList.contains('ok'), 'merge lab default');
  click(w, d.querySelector('#mg-x button[data-v="2,-1"]'));
  ok(txt(d, 'mg-one') === '[2, −1]' && txt(d, 'mg-two').includes('× 0 ×'), 'merge lab: A x = 0 for [2, -1]');
  click(w, d.querySelector('#mg-s button[data-v="0"]'));
  ok(txt(d, 'mg-w') === '[[1, 0], [0, 1]]' && txt(d, 'mg-verdict').includes('scale 0'), 'merge lab scale 0');
  click(w, d.querySelector('#mg-s button[data-v="4"]')); click(w, d.querySelector('#mg-x button[data-v="0,1"]'));
  ok(txt(d, 'mg-w') === '[[3, 4], [1, 3]]' && txt(d, 'mg-one') === '[4, 3]', 'merge lab scale 4');
};

SPECIFIC['2.5'] = P => {
  const { w, d } = P, PG = w.PracticalPage;
  const D = PG.plans('distil', 4);
  ok(D.full.trainable === 66955010 && D.lora.trainable === 739586 && D.head.trainable === 592130, 'trainable for three methods');
  ok(D.full.mem === 1071280160 && D.lora.mem === 279653416 && D.head.mem === 274925600, 'memory by the rule');
  ok(D.full.file === 267820040 && D.lora.file === 2958344 && D.head.file === 2368520, 'file per task');
  ok(PG.plan('distil', 'lora', 2).mem === 145743396, 'LoRA with fp16 frozen weights');
  ok(PG.plan('base', 'full').mem === 1751740448 && PG.plan('base', 'lora').trainable === 296450 && PG.plan('base', 'lora').mem === 442678312, 'BERT-base');
  ok(PG.loraCount('dec7', 8) === 4194304 && PG.plan('dec7', 'lora', 2).mem === 13214302244 && PG.plan('dec7', 'lora', 4).mem === 26361364520, '7 B-class LoRA');
  ok(PG.plans('dec7', 2).lora.fits && !PG.plans('dec7', 4).lora.fits && !PG.plans('dec7', 2).full.fits && PG.plans('base', 4).full.fits, 'fits a T4');
  ok(PG.disk('distil', 'full', 10) === 2678200400 && PG.disk('distil', 'lora', 10) === 297403480 && PG.disk('distil', 'head', 10) === 291505240, 'disk for ten tasks');
  let r = PG.check(2.6, 1.7, 0.5, 0.886, 0.878, 0.804);
  ok(r.ok && near(r.save, 900 / 26) && near(r.gap, 0.8, 1e-6) && near(r.xf, 2.6 - 1.07128016), 'results checker values');
  ok(PG.advice(r)[0] === 'ok' && PG.advice(PG.check(3, 2, 1, 0.9, 0.88, 0.8))[0] === 'wait' && PG.advice(PG.check(3, 2, 1, 0.9, 0.8, 0.8))[0] === 'bad', 'advice levels');
  ok(PG.advice(PG.check(2, 2.5, 1, 0.9, 0.9, 0.8))[0] === 'bad' && PG.advice(PG.check(2, NaN, 1, 0.9, 0.9, 0.8))[0] === 'wait', 'advice: memory slip and missing value');
  // scroll scene
  const sc = d.getElementById('cmp'), steps = [...sc.querySelectorAll('.step')], seen = {};
  steps.forEach((s, i) => { click(w, s.querySelector('.scard')); seen[i] = txt(d, 'cmp-count') + ' ' + d.getElementById('cmp-svg').textContent; });
  ok(steps.length === 12, 'scene has 12 steps');
  ok(seen[1].includes('66,955,010') && seen[2].includes('592,130') && seen[3].includes('739,586'), 'scene: trainable counts');
  ok(seen[4].includes('66,955,010') && seen[4].includes('739,586') && seen[4].includes('592,130'), 'scene: trainable bars');
  ok(seen[5].includes('?') && !seen[5].includes('0.28 GB'), 'scene: memory hidden at the guess');
  ok(seen[6].includes('1.07 GB') && seen[6].includes('0.28 GB') && seen[6].includes('0.27 GB'), 'scene: memory by the rule');
  ok(seen[8].includes('267.82 MB') && seen[8].includes('2.96 MB') && seen[8].includes('2.37 MB'), 'scene: files');
  ok(seen[9].includes('2678.2 MB') && seen[9].includes('297.4 MB') && seen[9].includes('291.5 MB'), 'scene: ten tasks');
  ok(seen[10].includes('105.18 GB') && seen[10].includes('26.36 GB') && seen[10].includes('13.21 GB'), 'scene: 7 B');
  click(w, steps[7].querySelector('.scard'));
  ok(d.querySelectorAll('#cmp-svg .actbox:not(.none)').length === 12 && d.querySelectorAll('#cmp-svg .actbox.none').length === 6, 'scene: activations 6, 6 and 0');
  click(w, steps[10].querySelector('.scard'));
  ok(d.querySelectorAll('#cmp-svg rect[style*="--bad"]').length === 2 && d.querySelectorAll('#cmp-svg rect[style*="--ok"]').length === 1, 'scene: 7 B bars red, red, green');
  // method calculator
  PG.labCmp('distil', 4, 1);
  ok(txt(d, 'cp-full-tr') === '66,955,010' && txt(d, 'cp-lora-mem') === '0.28 GB' && txt(d, 'cp-head-mem') === '0.27 GB' && txt(d, 'cp-full-disk') === '267.8 MB', 'calculator default');
  ok(d.getElementById('cp-verdict').classList.contains('ok') && d.querySelectorAll('#cp-svg rect[style*="--ok"]').length === 3, 'DistilBERT: all fit, green');
  click(w, d.querySelector('#cp-n button[data-v="10"]'));
  ok(txt(d, 'cp-full-disk') === '2678.2 MB' && txt(d, 'cp-lora-disk') === '297.4 MB' && txt(d, 'cp-head-disk') === '291.5 MB' && txt(d, 'cp-n-out') === '10 tasks', 'calculator: ten tasks');
  click(w, d.querySelector('#cp-m button[data-v="base"]'));
  ok(txt(d, 'cp-full-mem') === '1.75 GB' && txt(d, 'cp-lora-tr') === '296,450' && txt(d, 'cp-lora-mem') === '0.44 GB', 'calculator: BERT-base');
  click(w, d.querySelector('#cp-m button[data-v="dec7"]'));
  ok(txt(d, 'cp-full-mem') === '105.18 GB' && txt(d, 'cp-lora-mem') === '26.36 GB' && d.getElementById('cp-verdict').classList.contains('bad') && d.querySelectorAll('#cp-svg rect[style*="--bad"]').length === 3, 'calculator: 7 B fp32 is red');
  click(w, d.querySelector('#cp-b button[data-v="2"]'));
  ok(txt(d, 'cp-lora-mem') === '13.21 GB' && txt(d, 'cp-head-mem') === '13.15 GB' && d.getElementById('cp-verdict').classList.contains('wait'), 'calculator: 7 B fp16 fits for LoRA');
  ok(d.querySelector('#cp-b button[data-v="2"]').getAttribute('aria-pressed') === 'true' && d.querySelectorAll('#cp-key i').length === 3, 'calculator buttons and key');
  // results checker
  ok(txt(d, 'rs-save') === '34.6%' && txt(d, 'rs-gap') === '0.8 points' && txt(d, 'rs-gaph') === '8.2 points' && txt(d, 'rs-xf') === '+1.53 GB' && txt(d, 'rs-xh') === '+0.23 GB', 'results checker practice values');
  ok(d.getElementById('rs-verdict').classList.contains('ok'), 'practice values: LoRA within a point');
  slide(w, d.getElementById('rs-al'), 0.85);
  ok(txt(d, 'rs-gap') === '3.6 points' && d.getElementById('rs-verdict').classList.contains('bad'), 'typing a lower LoRA accuracy');
  PG.labRes([2.4, 1.6, 0.45, 0.88, 0.865, 0.79]);
  ok(txt(d, 'rs-gap') === '1.5 points' && d.getElementById('rs-verdict').classList.contains('wait'), 'checker: small gap is amber');
  PG.labRes([1.0, 1.2, 0.3, 0.88, 0.88, 0.8]);
  ok(d.getElementById('rs-verdict').classList.contains('bad') && txt(d, 'rs-xf') === '−0.07 GB', 'checker: LoRA above full is red');
  PG.labRes(['', 1.2, 0.3, 0.88, 0.88, 0.8]);
  ok(txt(d, 'rs-save') === '?' && d.getElementById('rs-verdict').classList.contains('wait'), 'checker: empty box');
};

const want = process.argv.slice(2);
const nums = want.length ? want : Object.keys(NB);
for (const num of nums) {
  const rel = 'nlp/practicals/unit-2/p' + num.replace('.', '-') + '/index.html';
  if (!fs.existsSync(ROOT + rel)) { ok(false, 'missing ' + rel); continue; }
  const before = fails;
  const P = load(rel);
  generic(P, num);
  if (SPECIFIC[num]) { try { SPECIFIC[num](P); } catch (e) { ok(false, rel + ' specific test threw ' + (e.stack || e)); } }
  console.log((fails === before ? 'ok   ' : 'FAIL ') + rel);
}
console.log(passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
