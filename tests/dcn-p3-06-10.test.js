/* Tests for DCN practicals 3.6 to 3.10 (scope dcn-p3-06-10).
   Run from /home/user/pwtest:
     NODE_PATH=/home/user/pwtest/node_modules node <ROOT>/tests/dcn-p3-06-10.test.js
   1. Loads each page in jsdom, clicks every scroll step, guess, lab control and
      answer box, and checks the text and classes that should result.
   2. Compiles each C program (into a temporary folder) and checks that the
      page's JavaScript core gives exactly the same results as the C program
      on many random inputs. Needs gcc. */
const { JSDOM } = require('jsdom');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..') + '/';
const PR = 'dcn/practicals/unit-3/';
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log('  FAIL:', msg); } };
const PLANNED = [/unit-2\/lecture-1[126]\.html$/];

function load(rel) {
  const html = fs.readFileSync(ROOT + rel + 'index.html', 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/' + rel + 'index.html' });
  const w = dom.window;
  const errors = [];
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 10, height: 10 });
  w.addEventListener('error', e => errors.push(e.message));
  w.console.error = (...a) => errors.push(a.join(' '));
  for (const f of ['assets/js/core.js', 'assets/js/path.js', rel + 'page.js']) {
    try { w.eval(fs.readFileSync(ROOT + f, 'utf8')); } catch (e) { errors.push(f + ': ' + e.message); }
  }
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  const d = w.document;
  const $ = (s, r) => (r || d).querySelector(s);
  const $$ = (s, r) => Array.from((r || d).querySelectorAll(s));
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const change = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  return { w, d, $, $$, click, type, change, errors, rel };
}

/* checks every page shares */
function common(P, name, codeId) {
  const { d, $, $$, click } = P;
  ok($$('h1').length === 1, name + ': exactly one h1');
  const parts = $$('section.part.tp[data-label]');
  { const want = /^3\.[78]$|p07|p08/.test(name) ? 12 : 13; ok(parts.length === want, name + ': ' + want + ' stages (' + parts.length + ')'); }
  // moved to the private teacher area (Dec 20, 2026): ok($$('#flow-table tr').length >= parts.length, name + ': teacher flow table has a row per stage');
  // moved to the private teacher area (Dec 20, 2026): ok($$('.tnote').length >= parts.length - 1, name + ': teacher notes in every stage');
  ok($$('.lpath a').length === parts.length, name + ': learning path has one link per stage');
  $$('.lpath a').forEach(a => ok(d.getElementById(a.getAttribute('href').slice(1)), name + ': lpath target ' + a.getAttribute('href')));
  const kc = $$('.kcard');
  ok(kc.length === 6, name + ': 6 key word cards');
  kc.forEach(k => { click(k); ok(k.getAttribute('aria-pressed') === 'true' || k.classList.contains('flip') || k.classList.contains('on'), name + ': card flips'); });
  const defs = $$('.defn');
  ok(defs.length >= 3, name + ': at least 3 definition boxes');
  defs.forEach(df => { const n = $$('.check', df).length; ok(n >= 2 && n <= 3, name + ': definition ' + df.dataset.term + ' has 2 or 3 checks'); });
  $$('.reveal').forEach(b => { click(b); const a = b.nextElementSibling; ok(a && a.classList.contains('show'), name + ': reveal opens'); });
  const viva = $$('#s-viva .qitem');
  ok(viva.length >= 8 && viva.length <= 12, name + ': 8 to 12 viva questions (' + viva.length + ')');
  const gs = $$('.guess');
  ok(gs.length >= 3, name + ': at least 3 guess cards (' + gs.length + ')');
  gs.forEach(g => {
    const r = $('.gopts button[data-right="1"]', g);
    ok(!!r, name + ': guess has a right answer');
    click(r);
    ok(r.classList.contains('right') && $('.gfb', g).classList.contains('show'), name + ': guess shows feedback');
  });
  $$('.wex[data-reveal]').forEach(wx => {
    const b = $('.btn', wx), items = $$('li', wx);
    for (let i = 1; i < items.length; i++) click(b);
    ok(items.every(li => !li.classList.contains('hidden')), name + ': watch-me example reveals every step');
  });
  $$('.ans-in').forEach(a => {
    const inp = $('input', a);
    P.type(inp, 'zzz');
    click($('button.check', a));
    ok($('.fb', a).classList.contains('no'), name + ': answer box rejects a wrong answer');
    a.dataset.ans.split('|').forEach(v => {
      P.type(inp, v.toUpperCase());
      click($('button.check', a));
      ok($('.fb', a).classList.contains('ok'), name + ': answer box accepts ' + v);
    });
  });
  $$('button[data-hint]').forEach(b => { click(b); ok(d.getElementById(b.dataset.hint).classList.contains('show') || d.getElementById(b.dataset.hint).style.display !== 'none', name + ': hint opens'); });
  ok($('#' + codeId) && $('#' + codeId).textContent.includes('int main'), name + ': C source shown');
  ok($$('pre.code.out').length >= 3, name + ': at least three real runs shown');
  const dl = $('a[download]');
  ok(dl && fs.existsSync(path.resolve(ROOT, P.rel, dl.getAttribute('href'))), name + ': C file to download exists');
  $$('button[data-copy]').forEach(b => { click(b); ok(/Copied|Select and copy|Copy/.test(b.textContent), name + ': copy button reacts'); });
  $$('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|#|mailto:)/.test(h)) return;
    const target = path.resolve(ROOT, P.rel, h.split('#')[0]);
    ok(fs.existsSync(target) || PLANNED.some(re => re.test(target)), name + ': link target exists or is planned ' + h);
  });
  const txt = d.body.textContent;
  ok(!/[–—]/.test(txt), name + ': no em or en dashes in the text');
  ok(P.errors.length === 0, name + ': no script errors ' + P.errors.join(' | '));
}

function scene(P, name, scrollyId, countId, keyId, nSteps) {
  const steps = P.$$('#' + scrollyId + ' .step');
  ok(steps.length === nSteps, name + ': scene has ' + nSteps + ' steps (' + steps.length + ')');
  const counts = [];
  steps.forEach((s, i) => {
    P.click(s.querySelector('.scard'));
    counts.push(P.$('#' + countId).textContent);
    ok(P.$('#' + countId).textContent.length > 0, name + ': scene step ' + (i + 1) + ' has a caption');
  });
  const next = P.$('#' + scrollyId + ' [data-s=next]');
  P.click(steps[0].querySelector('.scard'));
  P.click(next);
  ok(P.$('#' + countId).textContent === counts[1], name + ': next button moves the scene on');
  ok(P.errors.length === 0, name + ': scene runs without errors ' + P.errors.join(' | '));
  return counts;
}

function runStepper(P, host) {
  const next = P.$('[data-a=next]', host);
  let guard = 0;
  while (next && !next.disabled && guard++ < 400) P.click(next);
  return guard;
}

/* ---------- C programs ---------- */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dcn-p3-06-10-test-'));
function cc(folder, name) {
  const exe = path.join(TMP, name);
  const r = spawnSync('gcc', ['-Wall', '-Wextra', '-std=c99', ROOT + PR + folder + '/' + name + '.c', '-o', exe, '-lm'], { encoding: 'utf8' });
  ok(r.status === 0 && !r.stderr.trim(), name + '.c compiles with no warnings ' + r.stderr);
  return lines => spawnSync(exe, [], { input: lines.join('\n') + '\n', encoding: 'utf8' }).stdout;
}
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/* ================= 3.6 ALOHA ================= */
(function () {
  const name = '3.6';
  const P = load(PR + 'p06-aloha/');
  const { $, $$, click, type } = P;
  scene(P, name, 'al-scrolly', 'al-scene-count', 'al-scene-key', 12);
  ok($('#al-k').textContent === '20' && $('#al-sp').textContent === '3 / 20' && $('#al-ss').textContent === '10 / 20', name + ': default run 20 frames, 3 and 10 successes');
  ok($('#al-lp').textContent === '0.1295' && $('#al-ls').textContent === '0.3620', name + ': long run at G = 1, seed 7');
  ok($('#al-fp').textContent === '0.1353' && $('#al-fs').textContent === '0.3679', name + ': formulas at G = 1');
  ok($$('#al-tl rect').length > 0, name + ': timeline drawn');
  type($('#al-g'), '0.5');
  ok($('#al-lp').textContent === '0.2010' && $('#al-ls').textContent === '0.3180', name + ': long run at G = 0.5 (' + $('#al-lp').textContent + ')');
  type($('#al-g'), '2');
  ok($('#al-lp').textContent === '0.0380' && $('#al-ls').textContent === '0.2875', name + ': long run at G = 2');
  ok($('#al-cmd').textContent.startsWith('2, '), name + ': C command follows the slider');
  click($('#al-mode button[data-v="slotted"]'));
  click($('#al-t button[data-v="12"]'));
  ok(Number($('#al-k').textContent) === 24, name + ': T = 12 at G = 2 gives 24 frames');
  const before = $('#al-sp').textContent + $('#al-ss').textContent + $('#al-seed').value;
  click($('#al-new'));
  ok($('#al-seed').value !== before.slice(-1) && P.errors.length === 0, name + ': new seed redraws');
  click($('#al-sweep'));
  ok($('#al-sweep-out').textContent.length > 0, name + ': sweep fills its table');
  common(P, name, 'code-aloha');

  /* JS core against C */
  const C = cc('p06-aloha', 'aloha');
  const A = P.w.AlohaCore;
  const r = rnd(606);
  const cases = [[1, 20, 7], [0.5, 2000, 7], [1, 2000, 7], [2, 2000, 7]];
  for (let i = 0; i < 50; i++) cases.push([Math.round((0.05 + r() * 4) * 100) / 100, [5, 12, 20, 50, 300, 2000][Math.floor(r() * 6)], 1 + Math.floor(r() * 2147483645)]);
  cases.forEach(([G, T, seed]) => {
    const out = C([String(G), String(T), String(seed)]);
    const j = A.run(G, T, seed);
    const mp = /Pure ALOHA\s*:\s*(\d+)/.exec(out), ms = /Slotted ALOHA\s*:\s*(\d+)/.exec(out);
    ok(mp && +mp[1] === j.succPure && ms && +ms[1] === j.succSlot, name + ': JS = C for G ' + G + ' T ' + T + ' seed ' + seed);
    if (j.k <= 40) {
      const rows = [...out.matchAll(/^\s*\d+\s+([A-E])\s+(\d+\.\d\d)\s+(success|COLLISION)\s+(\d+)/gm)].map(m => m[1] + m[2] + m[3] + m[4]).join();
      const js = j.frames.map(f => 'ABCDE'[f.station] + A.fmtT(f.start) + (f.okPure ? 'success' : 'COLLISION') + f.slot).join();
      ok(rows === js, name + ': JS frame list = C for seed ' + seed);
    }
  });
})();

/* ================= 3.7 bitmap ================= */
(function () {
  const name = '3.7';
  const P = load(PR + 'p07-bitmap/');
  const { $, $$, click, type } = P;
  scene(P, name, 'bm-scrolly', 'bm-scene-count', 'bm-scene-key', 12);
  const ro = () => ['cycles', 'frames', 'time', 'over', 'eff'].map(k => $('#bm-' + k).textContent).join(' ');
  ok(ro() === '2 4 32 16 0.5000', name + ': default example readouts ' + ro());
  ok($('#bm-low').textContent === '0.3333' && $('#bm-high').textContent === '0.8000', name + ': formulas');
  const n = runStepper(P, $('#bm-player'));
  ok(n > 3 && P.errors.length === 0, name + ': stepper runs to the end (' + n + ' steps)');
  click($('#bm-pre button[data-p="all"]'));
  ok(ro() === '1 8 40 8 0.8000', name + ': all stations ready ' + ro());
  click($('#bm-pre button[data-p="one"]'));
  ok($('#bm-eff').textContent === '0.3333', name + ': one station 0.3333');
  click($('#bm-pre button[data-p="none"]'));
  ok($('#bm-frames').textContent === '0', name + ': nobody ready');
  click($$('#bm-st button.stn')[2]);
  ok($('#bm-frames').textContent === '1', name + ': tapping station 2 adds a frame');
  type($('#bm-n'), '16'); type($('#bm-d'), '8');
  ok($('#bm-cmd').textContent.startsWith('16, 8,'), name + ': C command follows N and d');
  ok($$('#bm-st button.stn').length === 16, name + ': 16 station buttons');
  common(P, name, 'code-bitmap');

  const C = cc('p07-bitmap', 'bitmap');
  const B = P.w.BitmapCore;
  const r = rnd(707);
  for (let i = 0; i < 60; i++) {
    const N = 2 + Math.floor(r() * 15), d = 1 + Math.floor(r() * 50);
    const q = Array.from({ length: N }, () => [0, 0, 0, 1, 1, 2, 3, 9][Math.floor(r() * 8)]);
    const out = C([String(N), String(d), q.join(' ')]);
    const j = B.run(N, d, q);
    const cs = [...out.matchAll(/Station\s+(\d+) sends a frame in slots (\d+) to (\d+)/g)].map(m => m.slice(1).join('-')).join();
    const js = j.cycles.flatMap(c => c.sends.map(s => [s.st, s.from, s.to].join('-'))).join();
    ok(cs === js, name + ': JS = C frame slots for N ' + N + ' d ' + d + ' q ' + q.join(''));
    if (j.frames) {
      const e = /Efficiency\s*:\s*([\d.]+)/.exec(out);
      ok(e && e[1] === j.eff.toFixed(4), name + ': JS = C efficiency');
    }
  }
})();

/* ================= 3.8 binary countdown ================= */
(function () {
  const name = '3.8';
  const P = load(PR + 'p08-binary-countdown/');
  const { $, $$, click, type } = P;
  scene(P, name, 'bc-scrolly', 'bc-scene-count', 'bc-scene-key', 11);
  ok($('#bc-win').textContent === '1010' && $('#bc-eff').textContent === '0.9615', name + ': default winner 1010, efficiency 0.9615');
  ok($('#bc-order').textContent.includes('1010 (10), 1001 (9), 0100 (4), 0010 (2)'), name + ': order of sending');
  runStepper(P, $('#bc-player'));
  ok($$('#bc-table tr.win').length >= 1, name + ': stepper reaches a winner row');
  ok(P.errors.length === 0, name + ': stepper without errors');
  type($('#bc-in'), '0012 0100');
  ok($('#bc-err').textContent.length > 0 && $('#bc-err').style.display !== 'none', name + ': bad input explained');
  type($('#bc-in'), '0010 0100 1001 1010');
  const pre = $$('#bc-pre button');
  ok(pre.length >= 2, name + ': presets');
  pre.forEach(b => { click(b); ok($('#bc-win').textContent.length > 0, name + ': preset ' + b.textContent + ' gives a winner'); });
  click($('#bc-b button[data-v="3"]'));
  type($('#bc-in'), '001 011 101 110');
  ok($('#bc-win').textContent === '110', name + ': 3-bit example winner 110');
  type($('#bc-d'), '20');
  ok($('#bc-eff').textContent === '0.8696', name + ': 3-bit efficiency 20/23');
  click($('#bc-b button[data-v="5"]'));
  type($('#bc-in'), '01101 01110 01011 00111');
  type($('#bc-d'), '100');
  ok($('#bc-win').textContent === '01110' && $('#bc-eff').textContent === '0.9524', name + ': 5-bit example');
  common(P, name, 'code-bcd');

  const C = cc('p08-binary-countdown', 'binary_countdown');
  const K = P.w.CountdownCore;
  const r = rnd(808);
  for (let i = 0; i < 60; i++) {
    const b = 1 + Math.floor(r() * 8), n = 1 + Math.floor(r() * Math.min(16, 2 ** b));
    const pool = Array.from({ length: 2 ** b }, (_, k) => k);
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    const addrs = pool.slice(0, n), d = 1 + Math.floor(r() * 1000);
    const out = C([String(b), String(n), addrs.map(a => K.toBin(a, b)).join(' '), String(d)]);
    const m = /Order of sending: ([\d ]+)/.exec(out);
    const j = K.run(addrs, b, d);
    ok(m && m[1].trim() === j.order.join(' '), name + ': JS = C order for b ' + b + ' ' + addrs.join(','));
    const e = /= ([\d.]+)\s*$/.exec(out.trim());
    ok(e && e[1] === j.eff.toFixed(4), name + ': JS = C efficiency');
  }
})();

/* ================= 3.9 Dijkstra ================= */
(function () {
  const name = '3.9';
  const P = load(PR + 'p09-shortest-path/');
  const { $, $$, click, type, change } = P;
  scene(P, name, 'dj-scrolly', 'dj-scene-count', 'dj-scene-key', 9);
  const fin = () => $$('#dj-final tr').map(tr => $$('td', tr).map(td => td.textContent).join(' ')).join(' | ');
  ok(fin().startsWith('A 0 A | B 2 A → B | C 3 A → B → C | D 4'), name + ': default final table ' + fin());
  runStepper(P, $('#dj-player'));
  ok($('#dj-player .caption').textContent.length > 0 && P.errors.length === 0, name + ': stepper runs to Done');
  change($('#dj-a'), '1'); change($('#dj-b'), '2'); type($('#dj-w'), '4');
  click($('#dj-set'));
  ok(fin().includes('C 5') && fin().includes('D 6') && fin().includes('E 7'), name + ': B-C = 4 gives C 5, D 6, E 7 (' + fin() + ')');
  ok($('#dj-msg').textContent.includes('B-C'), name + ': message names the link with a hyphen');
  change($('#dj-a'), '3'); change($('#dj-b'), '4');
  click($('#dj-del'));
  ok(fin().includes('E 8') || fin().includes('E 6'), name + ': removing D-E changes E (' + fin() + ')');
  click($('#dj-pre button[data-v="meera"]'));
  ok(fin().includes('E · Pune 8 A → D → E') && fin().includes('F · Rajkot 9 A → B → C → F'), name + ": Meera's graph E 8, F 9 (" + fin() + ')');
  change($('#dj-src'), '3');
  ok(fin().includes('D · Mumbai 0 D') && fin().includes('A · Surat 5 D → A'), name + ': changing the source to D reruns (' + fin() + ')');
  click($('#dj-pre button[data-v="own"]'));
  ok($('#dj-msg').textContent.length > 0 || fin().length > 0, name + ': own graph starts');
  common(P, name, 'code-dj');

  const C = cc('p09-shortest-path', 'dijkstra');
  const D = P.w.DijkstraCore;
  const r = rnd(909);
  for (let i = 0; i < 80; i++) {
    const n = 2 + Math.floor(r() * 9);
    const edges = [];
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (r() < 0.4) edges.push([a, b, 1 + Math.floor(r() * 20)]);
    if (!edges.length) edges.push([0, 1, 1]);
    const src = Math.floor(r() * n);
    const L = x => String.fromCharCode(65 + x);
    const out = C([String(n), String(edges.length)].concat(edges.map(e => L(e[0]) + ' ' + L(e[1]) + ' ' + e[2]), [L(src)]));
    const tail = out.split('Router  Cost  Path')[1] || '';
    const rows = [...tail.matchAll(/^\s+([A-J])\s+(\d+|inf)\s+(.*)$/gm)].map(m => m[1] + ':' + m[2] + ':' + (m[3].includes('not reachable') ? '-' : m[3].trim()));
    const j = D.dijkstra(n, edges, src);
    const js = j.dist.map((x, v) => L(v) + ':' + (x === Infinity || x >= 1e9 ? 'inf' : x) + ':' + (j.paths[v] ? j.paths[v].join(' -> ') : '-'));
    ok(rows.join() === js.join(), name + ': JS = C costs and paths, n ' + n + ' src ' + L(src) + '\n   C ' + rows.join() + '\n  JS ' + js.join());
  }
})();

/* ================= 3.10 encryption ================= */
(function () {
  const name = '3.10';
  const P = load(PR + 'p10-encryption/');
  const { $, $$, click, type } = P;
  const counts = scene(P, name, 'en-scrolly', 'en-scene-count', 'en-scene-key', 11);
  ok(counts[1] === 'Caesar, shift 3' && counts[10] === 'Modern ciphers', name + ': scene captions');
  P.click(P.$$('#en-scrolly .step')[1].querySelector('.scard'));
  ok($('#en-scene').textContent.includes('Vhqg whq vduhhv wr Ghokl'.toUpperCase()), name + ': scene shows the Caesar ciphertext');
  P.click(P.$$('#en-scrolly .step')[7].querySelector('.scard'));
  ok($('#en-scene').textContent.includes('00011000'), name + ': scene XOR row S xor K');
  ok($('#en-out').textContent === 'Vhqg whq vduhhv wr Ghokl', name + ': default Caesar output');
  ok(/Best guess: shift 3, the real key/.test($('#en-break').textContent), name + ': breaker finds 3');
  ok($$('#en-break tr.best').length === 1, name + ': best shift row marked');
  ok($$('#en-fa .fb1').length === 26, name + ': 26 frequency bars');
  click($('#en-dir button[data-v="dec"]'));
  ok($('#en-text').value === 'Vhqg whq vduhhv wr Ghokl' && $('#en-out').textContent === 'Send ten sarees to Delhi', name + ': Decrypt swaps and undoes');
  click($('#en-dir button[data-v="enc"]'));
  type($('#en-text'), 'Send silk'); type($('#en-k'), '7');
  ok($('#en-out').textContent === 'Zluk zpsr' && /shift 17/.test($('#en-break').textContent), name + ': short text fools the breaker (shift 17)');
  type($('#en-text'), 'Send silk to Delhi by Monday');
  ok(/Best guess: shift 7, the real key/.test($('#en-break').textContent), name + ': longer text breaks (shift 7)');
  click($('#en-mode button[data-v="sub"]'));
  type($('#en-text'), 'Send ten sarees to Delhi');
  ok($('#en-out').textContent === 'Pakr qak pzoaap ql Raidf', name + ': ZEBRAS substitution');
  ok(/A \(5\), P \(3\), K \(2\)/.test($('#en-break').textContent), name + ': top cipher letters A, P, K');
  type($('#en-kw'), '123');
  ok($('#en-err').style.display !== 'none', name + ': keyword without letters explained');
  type($('#en-kw'), 'ABC');
  ok($('#en-out').textContent === 'Send ten sarees to Delhi' && /26 letters map to themselves/.test($('#en-extra').textContent), name + ': keyword ABC is the identity');
  click($('#en-mode button[data-v="xor"]'));
  type($('#en-text'), 'SEND 10');
  ok($('#en-out').textContent === '18 00 17 0F 65 68 7B', name + ': XOR hex');
  ok($$('#en-extra table.xt tr').length === 4, name + ': XOR bit table');
  click($('#en-dir button[data-v="dec"]'));
  ok($('#en-out').textContent === 'SEND 10', name + ': XOR decrypt');
  type($('#en-text'), '18 0G');
  ok($('#en-err').style.display !== 'none', name + ': bad hex explained');
  type($('#en-xk'), '');
  ok($('#en-err').style.display !== 'none', name + ': empty key explained');
  common(P, name, 'code-en');

  const C = cc('p10-encryption', 'encrypt');
  const E = P.w.CipherCore;
  const r = rnd(1010);
  const words = 'meera sends ten silk sarees to the delhi branch every monday before the evening train cotton order Surat Pune'.split(' ');
  for (let i = 0; i < 50; i++) {
    let msg = Array.from({ length: 1 + Math.floor(r() * 10) }, () => words[Math.floor(r() * words.length)]).join(' ');
    if (r() < 0.5) msg = msg.toUpperCase() + ' 42!';
    const k = 1 + Math.floor(r() * 25);
    let out = C(['1', msg, String(k)]);
    const c = E.caesar(msg, k);
    ok(out.includes('Ciphertext: ' + c + '\n'), name + ': JS = C Caesar k ' + k);
    ok(out.includes(E.topLetters(c, 3).map(t => ' ' + t[0] + '(' + t[1] + ')').join('') + '\n'), name + ': JS = C top letters');
    const kw = Array.from({ length: 1 + Math.floor(r() * 8) }, () => E.A[Math.floor(r() * 26)]).join('');
    out = C(['2', msg, kw]);
    ok(out.includes('Cipher alphabet: ' + E.keyAlphabet(kw) + '\n') && out.includes('Ciphertext: ' + E.substitute(msg, E.A, E.keyAlphabet(kw)) + '\n'), name + ': JS = C substitution ' + kw);
    const key = Array.from({ length: 1 + Math.floor(r() * 6) }, () => String.fromCharCode(33 + Math.floor(r() * 94))).join('');
    out = C(['3', msg, key]);
    ok(out.includes('Ciphertext hex : ' + E.toHex(E.xor(E.bytes(msg), key)) + '\n'), name + ': JS = C XOR key ' + key);
    out = C(['4', c]);
    const m = /Best guess: shift (\d+)/.exec(out);
    ok(m && +m[1] === E.breakCaesar(c).best, name + ': JS = C breaker');
  }
})();

fs.rmSync(TMP, { recursive: true, force: true });
console.log(passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
