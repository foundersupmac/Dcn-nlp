/* Tests for Advanced NLP 484P Unit 1 practical pages 1.1 to 1.7.
   Run: cd /home/user/pwtest && NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/nlp-p1.test.js */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..') + '/';
let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log('  FAIL:', msg); } };
const near = (a, b, tol) => Math.abs(a - b) <= (tol || 1e-6);

const NB = ['1.1-hf-ecosystem', '1.2-tokenization', '1.3-text-classification', '1.4-ner', '1.5-question-answering', '1.6-text-generation', '1.7-inspecting-outputs'];
const COLAB = 'https://colab.research.google.com/github/foundersupmac/Dcn-nlp/blob/main/nlp/notebooks/';
const PLANNED = new Set(['index.html', 'dcn/index.html', 'dcn/practicals/index.html', 'nlp/index.html', 'nlp/practicals/index.html', 'notes/index.html', 'question-banks/index.html']);
for (let i = 1; i <= 16; i++) PLANNED.add('nlp/unit-' + (i <= 8 ? 1 : 2) + '/lecture-' + String(i).padStart(2, '0') + '.html');
for (let i = 1; i <= 7; i++) PLANNED.add('nlp/practicals/unit-1/p1-' + i + '/index.html');
for (let i = 1; i <= 9; i++) PLANNED.add('nlp/practicals/unit-2/p2-' + i + '/index.html');
NB.forEach(n => PLANNED.add('nlp/notebooks/' + n + '.ipynb'));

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
const setVal = (w, el, v) => { el.value = String(v); el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
const txt = (d, s) => (d.querySelector(s) || { textContent: '' }).textContent;

function generic(P, i) {
  const { w, d, errors, html, rel, dir } = P;
  ok(errors.length === 0, rel + ' script errors: ' + errors.join(' | ').slice(0, 800));
  ok(d.querySelectorAll('h1').length === 1, rel + ' has one h1');
  const js = fs.readFileSync(ROOT + dir + '/page.js', 'utf8');
  [['HTML', html], ['JS', js]].forEach(([k, s]) => {
    ok(!/gradient/i.test(s), rel + ' no gradient in ' + k);
    ok(!/[\u2013\u2014]/.test(s), rel + ' no long dashes in ' + k);
  });
  const style = (html.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1];
  ok(!/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/.test(style), rel + ' style block uses only theme variables');
  ok(d.querySelector('.topbar'), rel + ' top bar built');
  const parts = [...d.querySelectorAll('section.part.tp')];
  ok(parts.length === 12, rel + ' has 12 stages (' + parts.length + ')');
  // moved to the private teacher area (Dec 20, 2026): parts.forEach(p => ok(p.querySelector('.tnote'), rel + ' teacher note in ' + p.id));
  // moved to the private teacher area (Dec 20, 2026): ok(d.querySelector('#flow-table table'), rel + ' flow table built');
  // Colab link
  const want = COLAB + NB[i] + '.ipynb';
  const cb = d.querySelector('#colab-btn');
  ok(cb && cb.getAttribute('href') === want, rel + ' Colab button link');
  [...d.querySelectorAll('a[href*="colab.research.google.com"]')].forEach(a => ok(a.getAttribute('href') === want, rel + ' every Colab link correct: ' + a.getAttribute('href')));
  ok(/Codespaces/.test(d.body.textContent), rel + ' Codespaces note');
  // guesses
  const gs = [...d.querySelectorAll('.guess')];
  ok(gs.length >= 2, rel + ' at least two guess cards');
  gs.forEach(g => {
    const r = g.querySelector('[data-right="1"]');
    ok(r, rel + ' guess has a right option');
    click(w, r);
    ok(g.querySelector('.gfb').classList.contains('show') && /right/.test(g.querySelector('.gfb').textContent), rel + ' guess feedback shows');
  });
  // key words
  const kc = [...d.querySelectorAll('.kcard')];
  ok(kc.length >= 6 && kc.length <= 8, rel + ' 6 to 8 key words');
  kc.forEach(k => { click(w, k); ok(k.getAttribute('aria-pressed') === 'true', rel + ' kcard flips'); });
  // definitions with 2 or 3 checks
  const defs = [...d.querySelectorAll('.defn')];
  ok(defs.length >= 2, rel + ' definition boxes');
  defs.forEach(df => { const n = df.querySelectorAll('.check').length; ok(n >= 2 && n <= 3, rel + ' defn ' + df.id + ' has 2 or 3 checks'); });
  // reveals
  [...d.querySelectorAll('button.reveal')].forEach(b => { click(w, b); });
  // viva count
  const viva = d.querySelectorAll('.exam.viva .eq').length;
  ok(viva >= 8 && viva <= 12, rel + ' 8 to 12 viva questions (' + viva + ')');
  // map
  ok(d.querySelectorAll('.pmap .unode').length === 7, rel + ' practical map has 7 stops');
  ok(/this practical/.test(txt(d, '.pmap .ucard')), rel + ' map card shows this practical');
  const other = [...d.querySelectorAll('.pmap .unode')].find(n => !n.classList.contains('here'));
  click(w, other); ok(/Open practical/.test(txt(d, '.pmap .ucard')), rel + ' map card changes on tap');
  // annotated outputs
  [...d.querySelectorAll('.anno')].forEach(a => { const l = a.querySelector('.al'); click(w, l); ok(l.classList.contains('on') && a.querySelector('.anote').textContent.length > 20, rel + ' anno line shows note'); });
  ok(d.querySelectorAll('.anno').length >= 1, rel + ' expected output annotated');
  // copy buttons and cell ticks
  const cps = [...d.querySelectorAll('[data-copy]')];
  ok(cps.length >= 5, rel + ' copy buttons on cells');
  cps.forEach(b => ok(d.getElementById(b.dataset.copy), rel + ' copy target ' + b.dataset.copy));
  const ticks = [...d.querySelectorAll('.cellw .tick input')];
  ticks.forEach(t => { t.checked = true; t.dispatchEvent(new w.Event('change', { bubbles: true })); });
  ok(/^(\d+) of \1 tasks run$/.test(txt(d, '#cells-done')) && d.getElementById('cells-done').classList.contains('ok'), rel + ' ticking all cells turns the counter green');
  // code on page equals the notebook code
  const nb = JSON.parse(fs.readFileSync(ROOT + 'nlp/notebooks/' + NB[i] + '.ipynb', 'utf8'));
  const codes = nb.cells.filter(c => c.cell_type === 'code').map(c => c.source.join(''));
  [...d.querySelectorAll('.cellw pre.code')].forEach((pre, k) => ok(codes.includes(pre.textContent), rel + ' task ' + (k + 1) + ' code matches a notebook cell'));
  // links
  [...d.querySelectorAll('a[href]')].forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.normalize(path.join(dir, h.split('#')[0]));
    ok(fs.existsSync(ROOT + target) || PLANNED.has(target), rel + ' link ' + h + ' -> ' + target);
  });
  // lecture link present
  ok(d.querySelector('a[href*="lecture-"]'), rel + ' links to a lecture');
  // viva markdown matches page count
  const vm = fs.readFileSync(ROOT + 'question-banks/src/viva/nlp/1.' + (i + 1) + '.md', 'utf8');
  ok((vm.match(/^\*\*Q\d+\.\*\*/gm) || []).length === viva, rel + ' viva md has the same questions');
  ok((vm.match(/^::: answer$/gm) || []).length === viva && (vm.match(/^:::$/gm) || []).length === viva, rel + ' viva md answer blocks');
  ok(!/<[a-z]/.test(vm), rel + ' viva md has no HTML');
}

/* ---------- page-specific checks ---------- */
const SPEC = {};

SPEC['p1-1'] = ({ w, d }) => {
  const pick = v => click(w, d.querySelector('#cfg-pick [data-v="' + v + '"]'));
  const want = { 'bert-base-uncased': '108.8 M', 'distilbert-base-uncased': '66.3 M', gpt2: '124.3 M', distilgpt2: '81.9 M', 't5-small': '60.5 M' };
  ok(txt(d, '#cfg-est') === '66.3 M', 'p1-1 starts on DistilBERT 66.3 M');
  Object.entries(want).forEach(([k, v]) => {
    pick(k);
    ok(txt(d, '#cfg-est') === v, 'p1-1 estimate ' + k + ' = ' + v + ' (got ' + txt(d, '#cfg-est') + ')');
    ok(d.querySelectorAll('#cfg-tab tbody tr').length === 6, 'p1-1 config table rows ' + k);
    ok(d.querySelectorAll('#cfg-key span').length === 3, 'p1-1 colour key ' + k);
  });
  pick('t5-small'); ok(/Encoder-decoder/.test(txt(d, '#cfg-fam')) && /relative/.test(txt(d, '#cfg-key')), 'p1-1 t5 family and key');
  pick('gpt2'); ok(/Decoder-only/.test(txt(d, '#cfg-fam')), 'p1-1 gpt2 family');
  const M = w.P11;
  ok(M.estimate(M.MODELS.gpt2).total === 124318464, 'p1-1 gpt2 exact estimate');
  ['sent', 'ner', 'qa', 'mask', 'gen', 'tr'].forEach(k => {
    click(w, d.querySelector('#task-pick [data-v="' + k + '"]'));
    ok(d.querySelector('#task-pick [data-v="' + k + '"]').getAttribute('aria-pressed') === 'true', 'p1-1 task chip pressed ' + k);
    ok(txt(d, '#task-card').includes(M.TASKS[k][2]), 'p1-1 task card shows model ' + k);
  });
  click(w, d.querySelector('#task-pick [data-v="tr"]'));
  ok(/Encoder-decoder/.test(txt(d, '#task-card')), 'p1-1 translate is encoder-decoder');
};


SPEC['p1-2'] = ({ w, d }) => {
  ok(txt(d, '#b-shape') === '(3, 8)' && txt(d, '#b-pads') === '6' && txt(d, '#b-cut') === '8', 'p1-2 default batch (3, 8), 6 pads, 8 cut: ' + txt(d, '#b-shape') + ' ' + txt(d, '#b-pads') + ' ' + txt(d, '#b-cut'));
  ok(d.querySelector('#b-verdict').classList.contains('ok'), 'p1-2 default verdict green');
  ok(d.querySelectorAll('#b-out .tk.cut').length === 8, 'p1-2 struck-out tokens shown');
  click(w, d.querySelector('#b-pad [data-v="false"]'));
  ok(d.querySelector('#b-verdict').classList.contains('bad') && /ValueError/.test(txt(d, '#b-verdict')), 'p1-2 no padding gives red error');
  click(w, d.querySelector('#b-pad [data-v="max_length"]'));
  click(w, d.querySelector('#b-tr [data-v="0"]'));
  setVal(w, d.querySelector('#b-max'), 12);
  ok(d.querySelector('#b-verdict').classList.contains('bad') && /Turn truncation on/.test(txt(d, '#b-verdict')), 'p1-2 max_length without truncation fails');
  setVal(w, d.querySelector('#b-max'), 16);
  ok(txt(d, '#b-shape') === '(3, 16)' && txt(d, '#b-pads') === '22', 'p1-2 max_length 16 gives (3, 16) and 22 pads');
  ok(/Grey dashed/.test(txt(d, '#b-key')), 'p1-2 batch key shows pads');
  click(w, d.querySelector('#tok-pick [data-v="3"]'));
  ok(txt(d, '#tok-n1').startsWith('65 ') && txt(d, '#tok-n2').startsWith('8 '), 'p1-2 Hindi counts with specials: ' + txt(d, '#tok-n1') + ' / ' + txt(d, '#tok-n2'));
  ok(/raw UTF-8 byte/.test(txt(d, '#tok-key')) && /\[UNK\]/.test(txt(d, '#tok-key')), 'p1-2 key explains bytes and UNK');
  click(w, d.querySelector('#tok-sp [data-v="off"]'));
  ok(txt(d, '#tok-n2').startsWith('6 '), 'p1-2 specials off');
  click(w, d.querySelector('#tok-pick [data-v="1"]'));
  ok(txt(d, '#tok-n0').startsWith('7 ') && d.querySelectorAll('#tok-out .tk.ct').length > 0, 'p1-2 long spelling has continuation pieces');
  const inp = d.querySelector('#tok-in'); setVal(w, inp, 'silk saree');
  ok(txt(d, '#tok-n0').startsWith('2 '), 'p1-2 typed text tokenised');
};


SPEC['p1-3'] = ({ w, d }) => {
  ok(txt(d, '#z-out') === 'POSITIVE 0.988' && txt(d, '#z-diff') === '4.4', 'p1-3 softmax starts at the guess: ' + txt(d, '#z-out'));
  click(w, d.querySelector('#z-add'));
  ok(txt(d, '#z-out') === 'POSITIVE 0.988' && /did not move/.test(txt(d, '#z-ins')), 'p1-3 adding 3 keeps the probability');
  setVal(w, d.querySelector('#z0'), 1); setVal(w, d.querySelector('#z1'), 1);
  ok(/0\.500/.test(txt(d, '#z-out')) && /cannot decide/.test(txt(d, '#z-ins')), 'p1-3 equal logits give 0.5');
  setVal(w, d.querySelector('#z0'), 2); setVal(w, d.querySelector('#z1'), -1);
  ok(txt(d, '#z-out') === 'NEGATIVE 0.953', 'p1-3 negative wins: ' + txt(d, '#z-out'));
  click(w, d.querySelector('#z-reset'));
  ok(txt(d, '#z-out') === 'POSITIVE 0.988', 'p1-3 reset');
  const v = () => d.querySelector('#zs-verdict');
  ok(v().classList.contains('ok') && /payment/.test(txt(d, '#zs-bars .pick')) && /0\.931/.test(txt(d, '#zs-bars')), 'p1-3 zero-shot message 1 payment 0.931');
  click(w, d.querySelector('#zs-multi [data-v="1"]'));
  ok(/0\.996/.test(txt(d, '#zs-bars')), 'p1-3 multi_label payment 0.996');
  click(w, d.querySelector('#zs-multi [data-v="0"]'));
  click(w, d.querySelector('#zs-msg [data-v="3"]'));
  ok(v().classList.contains('bad') && /not among the candidates/.test(txt(d, '#zs-verdict')) && /0\.681/.test(txt(d, '#zs-bars')), 'p1-3 IRCTC without ticket label is wrong (red)');
  click(w, d.querySelector('#zs-labs [data-v="ticket"]'));
  ok(v().classList.contains('ok') && /0\.910/.test(txt(d, '#zs-bars')), 'p1-3 ticking train ticket fixes it');
  ['delivery', 'payment', 'quality', 'size', 'ticket'].forEach(k => click(w, d.querySelector('#zs-labs [data-v="' + k + '"]')));
  ok(v().classList.contains('bad') && /at least one/.test(txt(d, '#zs-verdict')), 'p1-3 no labels gives an error');
  click(w, d.querySelector('#zs-labs [data-v="size"]'));
  click(w, d.querySelector('#zs-msg [data-v="2"]'));
  ok(v().classList.contains('ok') && d.querySelectorAll('#zs-key span').length === 1, 'p1-3 one label, key updates');
};

SPEC['p1-4'] = ({ w, d }) => {
  const toks = () => [...d.querySelectorAll('#ner-toks button')];
  const v = () => d.querySelector('#ner-verdict');
  ok(toks().length === 20 && /0 tokens tagged/.test(txt(d, '#ner-verdict')), 'p1-4 20 tokens, none tagged');
  ok(/No entities/.test(txt(d, '#ner-ents')), 'p1-4 empty table');
  click(w, d.querySelector('#ner-tag [data-v="I-LOC"]'));
  click(w, toks()[4]);
  ok(v().classList.contains('bad') && /BIO rule broken/.test(txt(d, '#ner-verdict')) && toks()[4].classList.contains('badbio'), 'p1-4 stray I-LOC is red');
  click(w, d.querySelector('#ner-tag [data-v="B-LOC"]'));
  click(w, toks()[4]);
  click(w, d.querySelector('#ner-tag [data-v="I-LOC"]'));
  click(w, toks()[5]); click(w, toks()[6]);
  ok(/LOC/.test(txt(d, '#ner-ents')) && /Ahmedabad/.test(txt(d, '#ner-ents')) && /0\.9937/.test(txt(d, '#ner-ents')), 'p1-4 Ahmedabad grouped with mean 0.9937: ' + txt(d, '#ner-ents'));
  click(w, d.querySelector('#ner-check'));
  ok(v().classList.contains('bad'), 'p1-4 check is red: ' + txt(d, '#ner-verdict'));
  ok(toks()[4].classList.contains('right') && toks()[0].classList.contains('wrong'), 'p1-4 right is green, wrong is red');
  ok(/^12 of 20/.test(txt(d, '#ner-verdict')), 'p1-4 12 of 20: 3 LOC + 7 O + Patola O accepted');
  click(w, d.querySelector('#ner-gold'));
  ok(v().classList.contains('ok') && /20 of 20/.test(txt(d, '#ner-verdict')), 'p1-4 gold is all right');
  ok(d.querySelectorAll('#ner-ents tbody tr').length === 5, 'p1-4 simple gives 5 entities');
  ok(/Riya Patel/.test(txt(d, '#ner-ents')) && /Meera Sarees/.test(txt(d, '#ner-ents')) && /Flipkart/.test(txt(d, '#ner-ents')) && /Patola/.test(txt(d, '#ner-ents')), 'p1-4 entity words rebuilt');
  click(w, d.querySelector('#ner-agg [data-v="none"]'));
  ok(d.querySelectorAll('#ner-ents tbody tr').length === 13, 'p1-4 none gives 13 token rows');
  click(w, d.querySelector('#ner-agg [data-v="simple"]'));
  click(w, d.querySelector('#ner-clear'));
  ok(/0 tokens tagged/.test(txt(d, '#ner-verdict')), 'p1-4 clear');
  ok(d.querySelectorAll('#ner-key span').length === 5, 'p1-4 key has 5 colours before checking');
};

SPEC['p1-5'] = ({ w, d }) => {
  const toks = () => [...d.querySelectorAll('#sp-toks button')];
  const v = () => d.querySelector('#sp-verdict');
  ok(toks().length === 13 && /Tap the token/.test(txt(d, '#sp-verdict')), 'p1-5 13 tokens, start prompt');
  ok(txt(d, '#sp-best') === '"5 working days" 0.5617', 'p1-5 best span 0.5617: ' + txt(d, '#sp-best'));
  click(w, toks()[11]); click(w, toks()[9]);
  ok(v().classList.contains('bad') && /end is before the start/.test(txt(d, '#sp-verdict')), 'p1-5 end before start is red');
  click(w, toks()[8]); click(w, toks()[11]);
  ok(v().classList.contains('bad') && /not the best/.test(txt(d, '#sp-verdict')) && /0\.1385/.test(txt(d, '#sp-score')), 'p1-5 "within 5 working days" allowed but not best: ' + txt(d, '#sp-score'));
  click(w, toks()[9]); click(w, toks()[11]);
  ok(v().classList.contains('ok') && txt(d, '#sp-score') === '0.6988 × 0.8039 = 0.5617', 'p1-5 best span is green: ' + txt(d, '#sp-score'));
  ok(toks()[9].classList.contains('st') && toks()[11].classList.contains('en') && toks()[10].classList.contains('inspan'), 'p1-5 rings and span marks');
  ok(d.querySelectorAll('#sp-top tbody tr').length === 3 && /within 5 working days/.test(txt(d, '#sp-top')), 'p1-5 top 3 table');
  click(w, d.querySelector('#sp-max [data-v="2"]'));
  ok(v().classList.contains('bad') && /more than max_answer_len = 2/.test(txt(d, '#sp-verdict')) && txt(d, '#sp-best') === '"5" 0.0378', 'p1-5 max_answer_len 2 cuts the answer: ' + txt(d, '#sp-best'));
  click(w, d.querySelector('#sp-max [data-v="15"]'));
  click(w, d.querySelector('#sp-clear'));
  ok(/Tap the token/.test(txt(d, '#sp-verdict')), 'p1-5 clear');
  ok(txt(d, '#w-out') === '4' && txt(d, '#w-step') === '80 tokens' && /0, 80, 160, 240/.test(txt(d, '#w-ins')), 'p1-5 windows default = guess (4)');
  ok(d.querySelectorAll('#w-bars .row').length === 4 && txt(d, '#w-twice') === '120', 'p1-5 4 bars, 120 tokens read twice: ' + txt(d, '#w-twice'));
  setVal(w, d.querySelector('#w-s'), 0);
  ok(txt(d, '#w-out') === '3' && /No overlap/.test(txt(d, '#w-ins')), 'p1-5 no overlap gives 3 windows');
  setVal(w, d.querySelector('#w-n'), 100);
  ok(txt(d, '#w-out') === '1' && /fits in one window/.test(txt(d, '#w-ins')), 'p1-5 short context one window');
  click(w, d.querySelector('#w-l [data-v="80"]'));
  setVal(w, d.querySelector('#w-s'), 60); setVal(w, d.querySelector('#w-n'), 600);
  ok(txt(d, '#w-out') === '27', 'p1-5 N 600, L 80, S 60 gives 1 + 520 ÷ 20 = 27 windows: ' + txt(d, '#w-out'));
};

SPEC['p1-6'] = ({ w, d }) => {
  const M = w.P16;
  ok(txt(d, '#g-kept') === '10 of 10' && txt(d, '#g-top') === '0.365' && txt(d, '#g-greedy') === 'silk', 'p1-6 default T 1, no cut: 10 kept, silk 0.365: ' + txt(d, '#g-kept') + ' ' + txt(d, '#g-top'));
  ok(/Press "Sample 20 tokens"/.test(txt(d, '#g-out')) && /plain sampling/.test(txt(d, '#g-ins')), 'p1-6 start prompt and insight');
  ok(d.querySelectorAll('#g-bars .br').length === 10 && d.querySelectorAll('#g-bars .br.off').length === 0, 'p1-6 ten bars, none removed');
  setVal(w, d.querySelector('#g-t'), 0.5);
  ok(txt(d, '#g-top') === '0.612' && txt(d, '#g-tv') === '0.5' && /sharpens/.test(txt(d, '#g-ins')), 'p1-6 T 0.5 gives silk 0.612: ' + txt(d, '#g-top'));
  setVal(w, d.querySelector('#g-t'), 2);
  ok(/flattens/.test(txt(d, '#g-ins')) && txt(d, '#g-top') === '0.224', 'p1-6 T 2 flattens, silk 0.224: ' + txt(d, '#g-top'));
  setVal(w, d.querySelector('#g-t'), 1); setVal(w, d.querySelector('#g-p'), 0.9);
  ok(txt(d, '#g-kept') === '6 of 10' && d.querySelectorAll('#g-bars .br.off').length === 4 && /removed/.test(txt(d, '#g-bars')), 'p1-6 top_p 0.9 keeps 6: ' + txt(d, '#g-kept'));
  ok(/Grey dashed/.test(txt(d, '#g-key')), 'p1-6 key explains removed tokens');
  const r = M.shape(1, 0, 0.9);
  ok(near(r.probs.reduce((a, b) => a + b, 0), 1, 1e-12) && near(txt(d, '#g-top') * 1, r.probs[0], 0.0006), 'p1-6 kept probabilities renormalised');
  setVal(w, d.querySelector('#g-p'), 1); setVal(w, d.querySelector('#g-k'), 1);
  ok(txt(d, '#g-kept') === '1 of 10' && txt(d, '#g-top') === '1.000' && /Only one token/.test(txt(d, '#g-ins')) && txt(d, '#g-kv') === '1', 'p1-6 top_k 1 is greedy');
  click(w, d.querySelector('#g-draw'));
  ok(d.querySelector('#g-out').classList.contains('ok') && /silk 20/.test(txt(d, '#g-out')), 'p1-6 top_k 1 draws silk 20 times (green)');
  setVal(w, d.querySelector('#g-k'), 0); setVal(w, d.querySelector('#g-t'), 2);
  click(w, d.querySelector('#g-draw'));
  const s = M.sample(M.shape(2, 0, 1).probs, 20, 42), off = s.some(i => i >= 8);
  ok(/^20 draws: /.test(txt(d, '#g-out')) && d.querySelector('#g-out').classList.contains(off ? 'bad' : 'ok') && txt(d, '#g-out').includes(s.map(i => M.WORDS[i]).join(', ')), 'p1-6 sample at T 2 matches P16.sample with seed 42, colour by off-topic words');
  const sv = txt(d, '#g-seedv');
  click(w, d.querySelector('#g-seed'));
  ok(txt(d, '#g-seedv') !== sv && /Press/.test(txt(d, '#g-out')), 'p1-6 new seed changes the seed and clears the draws');
  setVal(w, d.querySelector('#g-k'), 3); setVal(w, d.querySelector('#g-t'), 1);
  const s2 = M.sample(M.shape(1, 3, 1).probs, 500, 9);
  ok(s2.every(i => i < 3), 'p1-6 top_k 3 never samples a removed token');
};

SPEC['p1-7'] = ({ w, d }) => {
  const M = w.P17;
  ok(txt(d, '#s-logits') === '(1, 11, 30522)' && txt(d, '#s-hs') === '7 × (1, 11, 768)' && txt(d, '#s-att') === '6 × (1, 12, 11, 11)' && txt(d, '#s-w') === '8,712', 'p1-7 DistilBERT shapes for 11 tokens: ' + txt(d, '#s-hs') + ' ' + txt(d, '#s-w'));
  ok(d.querySelectorAll('#s-stack i').length === 7 && d.querySelectorAll('#s-stack i.emb').length === 1 && /dk = 768 ÷ 12 = 64/.test(txt(d, '#s-ins')), 'p1-7 seven hidden-state boxes, one embedding box');
  click(w, d.querySelector('#s-m [data-v="bert"]'));
  ok(txt(d, '#s-hs') === '13 × (1, 11, 768)' && txt(d, '#s-att') === '12 × (1, 12, 11, 11)' && txt(d, '#s-w') === '17,424' && d.querySelectorAll('#s-stack i').length === 13, 'p1-7 BERT-base shapes');
  setVal(w, d.querySelector('#s-t'), 40);
  ok(txt(d, '#s-w') === '230,400' && txt(d, '#s-logits') === '(1, 40, 30522)' && txt(d, '#s-tv') === '40', 'p1-7 BERT 40 tokens: 230,400 weights');
  click(w, d.querySelector('#s-m [data-v="distilbert"]')); setVal(w, d.querySelector('#s-t'), 11);
  // head explorer
  ok(d.querySelectorAll('#h-map .cell').length === 121 && d.querySelectorAll('#h-map .cell.q').length === 11, 'p1-7 heat map 11 × 11 with the query row outlined');
  ok(txt(d, '#h-top') === 'blouse 0.769' && txt(d, '#h-sum') === '1.000', 'p1-7 default: torn looks at blouse 0.769: ' + txt(d, '#h-top'));
  ok(/blouse/.test(txt(d, '#h-bars .pick')) && d.querySelectorAll('#h-bars .br').length === 11, 'p1-7 row bars, blouse picked');
  ok(/What is it about/.test(txt(d, '#h-key')) && /torn/.test(txt(d, '#h-key')), 'p1-7 key names head and query');
  const want = { 0: 'was 0.937', 1: '[SEP] 0.823', 3: '[SEP] 0.937' };
  Object.entries(want).forEach(([h, v]) => {
    click(w, d.querySelector('#h-pick [data-v="' + h + '"]'));
    ok(txt(d, '#h-top') === v && txt(d, '#h-sum') === '1.000', 'p1-7 head ' + h + ' row of torn: ' + v + ' (got ' + txt(d, '#h-top') + ')');
    ok(d.querySelector('#h-map .cell').getAttribute('style').includes('var(--w' + (+h + 1) + ')'), 'p1-7 head ' + h + ' has its own colour');
  });
  click(w, d.querySelector('#h-pick [data-v="0"]'));
  click(w, d.querySelector('#h-q [data-q="0"]'));
  ok(txt(d, '#h-top') === '[CLS] 0.937' && d.querySelector('#h-q [data-q="0"]').getAttribute('aria-pressed') === 'true', 'p1-7 [CLS] row of previous-token head looks at itself');
  for (let h = 0; h < 4; h++) M.weights(h).forEach((r, i) => ok(near(r.reduce((a, b) => a + b, 0), 1, 1e-12), 'p1-7 head ' + h + ' row ' + i + ' sums to 1'));
  // calculator
  ok(txt(d, '#c-wr') === '[[0.67, 0.33], [0.33, 0.67]]' && txt(d, '#c-or') === '[[1.66, 2.66], [2.34, 3.34]]', 'p1-7 calculator default = Lecture 4 example: ' + txt(d, '#c-wr') + ' ' + txt(d, '#c-or'));
  click(w, d.querySelector('#c-scale [data-v="off"]'));
  ok(txt(d, '#c-wr') === '[[0.73, 0.27], [0.27, 0.73]]' && txt(d, '#c-or') === '[[1.54, 2.54], [2.46, 3.46]]' && /sharper/.test(txt(d, '#c-ins')), 'p1-7 scaling off: 0.73 and 1.54: ' + txt(d, '#c-wr') + ' ' + txt(d, '#c-or'));
  click(w, d.querySelector('#c-scale [data-v="on"]'));
  setVal(w, d.querySelector('#c-q00'), 2); setVal(w, d.querySelector('#c-q11'), 2);
  ok(txt(d, '#c-wr') === '[[0.80, 0.20], [0.20, 0.80]]', 'p1-7 Q = 2I gives 0.80: ' + txt(d, '#c-wr'));
  setVal(w, d.querySelector('#c-q01'), 2);
  ok(txt(d, '#c-wr').startsWith('[[0.50, 0.50]'), 'p1-7 equal scores give 0.50 each: ' + txt(d, '#c-wr'));
  click(w, d.querySelector('#c-reset'));
  ok(txt(d, '#c-wr') === '[[0.67, 0.33], [0.33, 0.67]]' && d.querySelector('#c-scale [data-v="on"]').getAttribute('aria-pressed') === 'true', 'p1-7 reset back to the example');
  ok(d.querySelectorAll('#c-tab tbody tr').length === 2, 'p1-7 calculator table');
};

/* ---------- run ---------- */
for (let i = 0; i < 7; i++) {
  const folder = 'p1-' + (i + 1);
  const rel = 'nlp/practicals/unit-1/' + folder + '/index.html';
  if (!fs.existsSync(ROOT + rel)) { ok(false, rel + ' missing'); continue; }
  const P = load(rel);
  const before = fails;
  generic(P, i);
  if (SPEC[folder]) { try { SPEC[folder](P); } catch (e) { ok(false, folder + ' spec threw ' + (e.stack || e)); } }
  console.log((fails === before ? 'ok   ' : 'FAIL ') + rel);
}
console.log('\n' + passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
