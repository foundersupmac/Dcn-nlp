"""Verify every number on Advanced NLP Unit 2 lectures 13 to 16 (scope nlp-l13-16).

1. Recomputes each worked example, answer box, exam answer and lab default with
   independent Python code, and checks that the value is shown on the page
   (and, for key results, in the lecture notes).
2. Checks every answer box: the first accepted answer equals the Python value.
3. Loads each page's JavaScript in jsdom and compares its model functions
   (window.L13 .. window.L16) with the Python versions on many cases.

Run from anywhere:  python3 tools/verify/nlp-l13-16.py [13 14 15 16]
Needs python3 and node with jsdom (looked up in /home/user/pwtest/node_modules, then NODE_PATH).
Writes only to a temporary folder in /tmp."""
import html
import json
import math
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U2 = os.path.join(ROOT, 'nlp', 'unit-2')
NOTES = os.path.join(ROOT, 'notes', 'src', 'nlp')
NODE_PATH = os.pathsep.join(x for x in ['/home/user/pwtest/node_modules', os.environ.get('NODE_PATH', '')] if x)
random.seed(1316)
COUNT = [0]
WANT = [int(a) for a in sys.argv[1:]] or [13, 14, 15, 16]


def eq(got, want, msg):
    COUNT[0] += 1
    assert got == want, '%s: got %r, expected %r' % (msg, got, want)


def close(got, want, msg, tol=1e-9):
    COUNT[0] += 1
    assert abs(got - want) <= tol * max(1.0, abs(want)), '%s: got %r, expected %r' % (msg, got, want)


def norm(s):
    s = re.sub(r'<sup>|</sup>|<sub>|</sub>', '', s)
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s))


PAGES, RAW, NOTE, JS = {}, {}, {}, {}
for n in WANT:
    p = os.path.join(U2, 'lecture-%02d.html' % n)
    if not os.path.exists(p):
        continue
    with open(p, encoding='utf8') as fh:
        RAW[n] = fh.read()
    # text shown on the page, plus the explanations an answer box shows when checked
    PAGES[n] = norm(RAW[n]) + ' | ' + ' | '.join(html.unescape(x) for x in re.findall(r'data-why="([^"]*)"', RAW[n]))
    with open(os.path.join(U2, 'lecture-%02d.js' % n), encoding='utf8') as fh:
        JS[n] = fh.read()
    with open(os.path.join(NOTES, 'L%02d.md' % n), encoding='utf8') as fh:
        NOTE[n] = re.sub(r'\s+', ' ', fh.read().replace('**', ''))


def shown(n, s, notes=False):
    """s must be on the page; notes=True: also in the notes; notes='text': that text in the notes."""
    COUNT[0] += 1
    assert s in PAGES[n], 'L%d page should show %r' % (n, s)
    if notes:
        t = s if notes is True else notes
        COUNT[0] += 1
        assert t in NOTE[n], 'L%d notes should show %r' % (n, t)


def in_notes(n, s):
    COUNT[0] += 1
    assert s in NOTE[n], 'L%d notes should show %r' % (n, s)


def in_js(n, s):
    COUNT[0] += 1
    assert s in JS[n], 'L%d script should show %r' % (n, s)


ANSWERS = {n: re.findall(r'data-ans="([^"]*)"', RAW[n]) for n in PAGES}


def answer(n, idx, want, msg):
    """The idx-th answer box on page n must accept `want` as its first answer."""
    first = html.unescape(ANSWERS[n][idx]).split('|')[0]
    eq(first, want, 'L%d answer box %d (%s)' % (n, idx + 1, msg))


def answers_count(n, k):
    eq(len(ANSWERS[n]), k, 'L%d number of answer boxes' % n)


def c(x):
    """Thousands separators, as the pages print with toLocaleString('en-US')."""
    return '{:,}'.format(int(round(x)))


def f(x, d):
    return '%.*f' % (d, x)


def short(x):
    """As the L9 script prints sizes: one decimal, M or B."""
    return f(x / 1e9, 1) + ' B' if x >= 1e9 else f(x / 1e6, 1) + ' M'


HARNESS = r"""
const {JSDOM} = require('jsdom'); const fs = require('fs');
const ROOT = %(root)r + '/';
const dom = new JSDOM(fs.readFileSync(ROOT + 'nlp/unit-2/lecture-%(n)s.html', 'utf8'), {runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/nlp/unit-2/lecture-%(n)s.html'});
const w = dom.window;
w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
for (const f of ['assets/js/core.js', 'assets/js/path.js', 'nlp/unit-2/lecture-%(n)s.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
"""


def run_js(n, script):
    tmp = tempfile.mkdtemp(prefix='nlp-l13-16-verify-')
    try:
        path = os.path.join(tmp, 'run.js')
        with open(path, 'w') as fh:
            fh.write(HARNESS % {'root': ROOT, 'n': '%02d' % n} + script)
        out = subprocess.run(['node', path], capture_output=True, text=True, env=dict(os.environ, NODE_PATH=NODE_PATH), timeout=120)
        assert out.returncode == 0, out.stderr[-2000:]
        return json.loads(out.stdout.strip().splitlines()[-1])
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ================================================================ L13
BERT_BASE = 109482240     # BERT-base with pooler, as computed in Lecture 9 and checked in nlp-l09-12.py
DISTIL = 66362880         # DistilBERT as defined in the Lecture 12 lab
DEC7 = 32000 * 4096 + 32 * 12 * 4096 * 4096   # 7 B-class estimate from Lecture 12


def lora_py(d, k, r):
    return r * (d + k)


def adapter_py(d, m):
    return d * m + m + m * d + d


def pc_py(x, dp):
    return f(100 * x, dp)


def check_l13():
    print('L13 · PEFT: adapters, LoRA, prefix tuning, prompt tuning')
    n = 13
    eq(DEC7, 6573522944, '7 B-class estimate')
    # Example 1
    eq((4096 * 8, lora_py(4096, 4096, 8), 4096 * 4096), (32768, 65536, 16777216), 'LoRA r 8 on 4096')
    eq(pc_py(65536 / 16777216, 2), '0.39', 'LoRA share')
    shown(n, '2 × 4096 × 8 = 65,536', '2 × 4096 × 8 = 65,536')
    shown(n, '4096 × 4096 = 16,777,216')
    shown(n, '65,536 / 16,777,216 = 0.0039 = 0.39%')
    in_notes(n, '65,536 ÷ 16,777,216 = 0.39%')
    shown(n, '8 × (4096 + 4096) = 65,536')
    # Example 2
    eq((lora_py(768, 768, 16), 768 * 768, pc_py(24576 / 589824, 2), 768 * 768 // 1536), (24576, 589824, '4.17', 384), 'r 16 on 768')
    answer(n, 0, '24576', 'LoRA one matrix')
    answer(n, 1, '4.17', 'LoRA share of the matrix')
    shown(n, '16 × (768 + 768) = 16 × 1536 = 24,576', '16 × 1536 = 24,576')
    shown(n, '24,576 / 589,824 = 0.0417, about 4.17%', '24,576 ÷ 589,824 = 4.17%')
    shown(n, '= 384', '768 × 768 ÷ 1536 = 384')
    # Example 3
    bq = 12 * 2 * lora_py(768, 768, 8)
    dq = 32 * 2 * lora_py(4096, 4096, 8)
    eq((bq, dq), (294912, 4194304), 'LoRA q,v r 8')
    eq(pc_py(dq / DEC7, 3), '0.064', '7 B share of base')
    answer(n, 2, '294912', 'BERT-base LoRA')
    answer(n, 3, '4194304', '7 B LoRA')
    shown(n, '24 × 12,288 = 294,912')
    shown(n, '64 × 65,536 = 4,194,304, about 0.064% of 6.57 B', '32 × 2 × 65,536 = 4,194,304, about 0.064% of 6.57 B')
    shown(n, '12 × 2 × 8 × 1536 = 294,912', '12 layers × 2 matrices × 8 × 1536 = 294,912')
    # memory with LoRA
    m32 = (4 * DEC7 + 16 * dq) / 1e9
    m16 = (2 * DEC7 + 16 * dq) / 1e9
    eq((f(m32, 2), f(m16, 2), f(4 * DEC7 / 1e9, 1), f(2 * DEC7 / 1e9, 1)), ('26.36', '13.21', '26.3', '13.1'), '7 B memory with LoRA')
    shown(n, '26.36 GB')
    shown(n, '13.21 GB')
    shown(n, '26.3 GB')
    in_notes(n, '26.36 GB')
    in_notes(n, 'about 13.21 GB')
    in_notes(n, 'about 13.1 GB')
    eq(f((4 * BERT_BASE + 16 * bq) / 1e9, 2), '0.44', 'BERT-base LoRA memory')
    eq(pc_py(bq / (BERT_BASE + bq), 3), '0.269', 'BERT-base LoRA share')
    shown(n, '294,912 weights, 0.269%')
    eq(12 * 2 * lora_py(768, 768, 128), 4718592, 'r 128 BERT-base')
    shown(n, 'still under 5%')
    COUNT[0] += 1
    assert 4718592 / (BERT_BASE + 4718592) < 0.05
    # Example 4: toy merge
    W = [[1, 0, 2], [0, 1, 1], [2, 1, 0]]
    B = [1, 0, 2]
    A = [0.5, -1, 1]
    s = 2 / 1
    BA = [[B[i] * A[j] for j in range(3)] for i in range(3)]
    dW = [[s * v for v in row] for row in BA]
    Wp = [[W[i][j] + dW[i][j] for j in range(3)] for i in range(3)]
    x = [1, 1, 1]
    Wx = [sum(W[i][j] * x[j] for j in range(3)) for i in range(3)]
    Ax = sum(A[j] * x[j] for j in range(3))
    h = [Wx[i] + s * B[i] * Ax for i in range(3)]
    hm = [sum(Wp[i][j] * x[j] for j in range(3)) for i in range(3)]
    eq(BA, [[0.5, -1, 1], [0, 0, 0], [1, -2, 2]], 'toy B A')
    eq(dW, [[1, -2, 2], [0, 0, 0], [2, -4, 4]], 'toy delta W')
    eq(Wp, [[2, -2, 4], [0, 1, 1], [4, -3, 4]], 'toy merged')
    eq((Wx, Ax, h, hm), ([3, 2, 3], 0.5, [4, 2, 5], [4, 2, 5]), 'toy forward')
    shown(n, 'rows [0.5, −1, 1], [0, 0, 0], [1, −2, 2]')
    shown(n, 'ΔW = [[1, −2, 2], [0, 0, 0], [2, −4, 4]]', True)
    shown(n, 'W′ = W + ΔW = [[2, −2, 4], [0, 1, 1], [4, −3, 4]]', 'W′ = [[2, −2, 4], [0, 1, 1], [4, −3, 4]]')
    shown(n, 'W x = [3, 2, 3]; A x = 0.5; B (A x) = [0.5, 0, 1]; times 2 = [1, 0, 2]; sum [4, 2, 5]')
    shown(n, 'W′ x = [2 − 2 + 4, 0 + 1 + 1, 4 − 3 + 4] = [4, 2, 5]')
    in_notes(n, 'h = [4, 2, 5]')
    # Example 5
    eq((20 * 768, 12 * 2 * 10 * 768, 10 * 768, 184320 // 7680), (15360, 184320, 7680, 24), 'prompt and prefix')
    answer(n, 4, '15360', 'prompt tuning')
    answer(n, 5, '184320', 'prefix tuning')
    shown(n, '20 × 768 = 15,360', True)
    shown(n, '12 × 2 × 10 × 768 = 184,320', True)
    shown(n, 'Prompt: 10 × 768 = 7,680. Ratio 12 × 2 = 24')
    # Example 6
    a1 = adapter_py(768, 64)
    eq((2 * 768 * 64, 768 + 64, a1, 24 * a1), (98304, 832, 99136, 2379264), 'adapters')
    eq(pc_py(24 * a1 / (BERT_BASE + 24 * a1), 2), '2.13', 'adapter share')
    eq(BERT_BASE + 24 * a1, 111861504, 'base plus adapters')
    answer(n, 6, '99136', 'one adapter')
    answer(n, 7, '2379264', 'all adapters')
    answer(n, 8, '2.13', 'adapter share')
    answers_count(n, 9)
    shown(n, '2 × 768 × 64 + 768 + 64 = 98,304 + 832 = 99,136', True)
    shown(n, '24 × 99,136 = 2,379,264', True)
    shown(n, '2,379,264 / 111,861,504 = 0.0213, about 2.13%', '2,379,264 ÷ 111,861,504 = 2.13%')
    eq(adapter_py(768, 32), 49952, 'adapter m 32')
    shown(n, '2 × 768 × 32 + 768 + 32 = 49,152 + 800 = 49,952')
    eq(12 * 2 * adapter_py(768, 8), 313536, 'adapters m 8 (lab)')
    # exam numericals
    eq((lora_py(1024, 1024, 4), 1024 * 1024, pc_py(8192 / 1048576, 2)), (8192, 1048576, '0.78'), 'exam LoRA')
    shown(n, '4 × (1024 + 1024) = 8,192')
    shown(n, '1024 × 1024 = 1,048,576')
    shown(n, '8,192 / 1,048,576 = 0.78%')
    in_notes(n, '8,192 out of 1,048,576, which is 0.78%')
    eq((20 * 1024, 24 * 2 * 20 * 1024, 983040 // 20480), (20480, 983040, 48), 'exam prefix vs prompt')
    shown(n, '20 × 1024 = 20,480', True)
    shown(n, '24 × 2 × 20 × 1024 = 983,040', True)
    shown(n, '48 times more', True)
    # side-by-side numbers
    for s_ in ['2,379,264', '294,912', '184,320', '15,360', '109,482,240']:
        shown(n, s_)
    # memory wall from L12
    eq(7e9 * 16 / 1e9, 112.0, '7 B full memory')
    shown(n, '7 × 10⁹ × 16 = 112 GB', True)
    # JS cross-checks
    res = run_js(13, r'''
const L = w.L13, out = {m: [], p: [], lo: []};
for (const key of Object.keys(L.MODELS)) for (const r of L.RANKS) for (const t of ['qv', 'qkvo']) for (const b of [2, 4]) {
  const p = L.loraModel(key, r, t, b); out.m.push([key, r, t, b, p.one, p.trainable, p.share, p.mem]);
}
for (const k of Object.keys(L.KNOBS)) for (const v of L.KNOBS[k].vals) out.p.push([k, v, L.peft(k, v)]);
for (let t = 0; t < 40; t++) { const d = 64 * (1 + (t * 7) % 64), k = 64 * (1 + (t * 13) % 64), r = 1 + (t * 5) % 64; out.lo.push([d, k, r, L.lora(d, k, r), L.adapterOne(d, r)]); }
console.log(JSON.stringify(out));
''')
    sizes = {'base': (12, 768, BERT_BASE), 'distil': (6, 768, DISTIL), 'dec7': (32, 4096, DEC7)}
    for key, r, t, b, one, tr, sh, mem in res['m']:
        L_, d_, tot = sizes[key]
        T = {'qv': 2, 'qkvo': 4}[t]
        tr_ = L_ * T * lora_py(d_, d_, r)
        eq((one, tr), (lora_py(d_, d_, r), tr_), 'L13 JS lora %s r %d' % (key, r))
        close(sh, tr_ / (tot + tr_), 'L13 JS share')
        eq(mem, b * tot + 16 * tr_, 'L13 JS memory')
    for k, v, val in res['p']:
        want = {'adapter': 12 * 2 * adapter_py(768, v), 'lora': 12 * 2 * lora_py(768, 768, v), 'prefix': 12 * 2 * v * 768, 'prompt': v * 768}[k]
        eq(val, want, 'L13 JS peft %s %d' % (k, v))
    for d_, k_, r_, lo, ad in res['lo']:
        eq((lo, ad), (lora_py(d_, k_, r_), adapter_py(d_, r_)), 'L13 JS formulas')
    print('  LoRA r8 4096: %s (%s%%); BERT-base q,v r8: %s; 7 B q,v r8: %s; memory fp32 %s GB, fp16 %s GB' % (c(65536), pc_py(65536 / 16777216, 2), c(bq), c(dq), f(m32, 2), f(m16, 2)))
    print('  adapters m64: %s; prefix p10: %s; prompt p20: %s' % (c(24 * a1), c(184320), c(15360)))


# ================================================================ L14
def rnd_py(x):
    """Round half up, as the page script does with Math.floor(x + 0.5)."""
    return math.floor(x + 0.5)


def quant_py(w, b, mode):
    if mode == 'asym':
        lo_, hi_ = min(w), max(w)
        n_ = 2 ** b - 1
        s = (hi_ - lo_) / n_
        z = rnd_py(-lo_ / s)
        q = [min(n_, max(0, rnd_py(x / s) + z)) for x in w]
        lv = n_ + 1
    else:
        qm = 2 ** (b - 1) - 1
        s = max(abs(x) for x in w) / qm
        z = 0
        q = [min(qm, max(-qm, rnd_py(x / s))) for x in w]
        lv = 2 * qm + 1
    back = [(v - z) * s for v in q]
    err = [abs(x - y) for x, y in zip(w, back)]
    return s, z, q, back, err, lv


def check_l14():
    print('L14 · SLMs, quantization, compression')
    n = 14
    B = {'fp32': 4, 'fp16': 2, 'int8': 1, 'int4': 0.5}
    # Example 1
    eq([7 * B[p] for p in ['fp32', 'fp16', 'int8', 'int4']], [28, 14, 7, 3.5], '7 B memory')
    for p_, s_ in [('4', '28'), ('2', '14'), ('1', '7'), ('0.5', '3.5')]:
        shown(n, '7 × 10⁹ × %s = %s GB' % (p_, s_), True)
    # Example 2
    eq((3.8 * 0.5, 13 * 2), (1.9, 26), 'other models')
    answer(n, 0, '1.9', '3.8 B 4-bit')
    answer(n, 1, '26', '13 B fp16')
    shown(n, '3.8 × 10⁹ × 0.5 = 1.9', True)
    shown(n, '13 × 10⁹ × 2 = 26', True)
    # Example 3
    bits = 4 + 16 / 64
    eq((bits, 7e9 * bits / 8, f(7e9 * bits / 8 / 1e9, 2)), (4.25, 3.71875e9, '3.72'), 'block scales')
    answer(n, 2, '4.25', 'bits with block scales')
    answer(n, 3, '3.72', '7 B with block scales')
    shown(n, '4 + 16 / 64 = 4 + 0.25 = 4.25', '4 + 16 ÷ 64 = 4.25 bits')
    shown(n, '3.71875 × 10⁹ bytes, about 3.72 GB', '3.71875 × 10⁹ bytes, about 3.72 GB')
    # Example 4: int8 absmax
    R4 = [0.5, -1.2, 0.031, 2.54]
    s, z, q, back, err, lv = quant_py(R4, 8, 'sym')
    close(s, 0.02, 'int8 scale')
    eq(q, [25, -60, 2, 127], 'int8 q')
    eq([f(v, 2) for v in back], ['0.50', '-1.20', '0.04', '2.54'], 'int8 back')
    eq(f(max(err), 3), '0.009', 'int8 error')
    eq(f(0.031 / 0.02, 2), '1.55', '0.031 / s')
    shown(n, 's = 2.54 / 127 = 0.02', 's = 2.54 ÷ 127 = 0.02')
    shown(n, 'q = round(w / s) = [25, −60, 2, 127]', '[25, −60, 2, 127]')
    shown(n, 'ŵ = q × s = [0.50, −1.20, 0.04, 2.54]', 'ŵ = q × s = [0.50, −1.20, 0.04, 2.54]')
    shown(n, '0.031 / 0.02 = 1.55 → 2')
    shown(n, 'Largest error 0.009', 'Largest error 0.009')
    in_js(n, "'Largest error <b>0.009</b>'")
    # Example 5: 4-bit
    s4, z4, q4, b4, e4, lv4 = quant_py(R4, 4, 'sym')
    eq((f(s4, 3), f(s4, 4), q4, f(max(e4), 3)), ('0.363', '0.3629', [1, -3, 0, 7], '0.137'), '4-bit')
    eq([f(v, 2) for v in b4], ['0.36', '-1.09', '0.00', '2.54'], '4-bit back')
    eq((f(b4[1], 4), f(e4[1], 3)), ('-1.0886', '0.111'), '4-bit error of -1.2')
    answer(n, 4, '0.363', '4-bit scale')
    answer(n, 5, '0.111', '4-bit error')
    shown(n, 's = 2.54 / 7 = 0.363', 's = 2.54 ÷ 7 = 0.3629, about 0.363')
    shown(n, 'q = [1, −3, 0, 7] and ŵ = [0.36, −1.09, 0, 2.54]', 'q = [1, −3, 0, 7]; ŵ = [0.36, −1.09, 0, 2.54]')
    shown(n, 'ŵ = −3 × 0.3629 = −1.0886; |−1.2 − (−1.0886)| = 0.111', 'ŵ = −3 × 0.3629 = −1.0886, error 0.111')
    shown(n, 'Errors up to 0.137', 'The largest error is 0.137')
    # Example 6: asymmetric 3-bit
    s6 = (2.5 - (-1.0)) / 7
    z6 = rnd_py(1.0 / s6)
    q6 = rnd_py(0.8 / s6) + z6
    eq((s6, z6, q6, (q6 - z6) * s6, f(abs(0.8 - (q6 - z6) * s6), 1)), (0.5, 2, 4, 1.0, '0.2'), 'asymmetric 3-bit')
    answer(n, 6, '0.5', 'asym scale')
    answer(n, 7, '2', 'zero point')
    answer(n, 8, '4', 'asym q')
    answers_count(n, 9)
    shown(n, '(2.5 − (−1.0)) / 7 = 3.5 / 7 = 0.5', 's = 3.5 ÷ 7 = 0.5')
    shown(n, 'round(0.8 / 0.5) + 2 = round(1.6) + 2 = 2 + 2 = 4', 'q = round(1.6) + 2 = 4')
    # outlier
    so, zo, qo, bo, eo, lvo = quant_py(R4 + [20.0], 8, 'sym')
    eq((f(so, 3), qo, f(bo[0], 2), f(bo[1], 2)), ('0.157', [3, -8, 0, 16, 127], '0.47', '-1.26'), 'outlier')
    shown(n, 's = 20 / 127 = 0.157, so 0.031 / 0.157 = 0.2 rounds to 0')
    shown(n, '0.5 → 3 → 0.47, −1.2 → −8 → −1.26, 0.031 → 0')
    in_notes(n, 's = 20 ÷ 127 = 0.157. Then q = [3, −8, 0, 16, 127]')
    # step ratio guess
    eq((255 // 15, f(127 / 7, 1)), (17, '18.1'), 'step ratio')
    shown(n, '255 / 15 = 17 times; symmetric: 127 / 7 ≈ 18 times')
    # exam numericals
    eq((13 * 2, 13 * 1, 13 * 0.5), (26, 13, 6.5), '13 B')
    shown(n, '13 × 10⁹ × 1 = 13 GB')
    shown(n, '13 × 10⁹ × 0.5 = 6.5 GB')
    in_notes(n, '13 B: fp16 26 GB, int8 13 GB, 4-bit 6.5 GB')
    se, ze, qe, be, ee, lve = quant_py([0.3, -0.9, 1.27], 8, 'sym')
    eq((f(se, 2), qe, [f(v, 2) for v in be]), ('0.01', [30, -90, 127], ['0.30', '-0.90', '1.27']), 'exam int8')
    shown(n, 's = 1.27 / 127 = 0.01', 's = 1.27 ÷ 127 = 0.01')
    shown(n, 'q = round(w / s) = [30, −90, 127]')
    shown(n, 'ŵ = q × s = [0.30, −0.90, 1.27]')
    eq((1.1 * 2, 1 * 2, 70 * 2), (2.2, 2, 140), 'other memory facts')
    shown(n, '1.1 × 10⁹ × 2 = 2.2 GB')
    shown(n, 'a 70 B model needs 140 GB')
    # pruning
    PR = [0.5, -1.2, 0.031, 2.54, -0.08, 0.9, 0.2, -0.6]
    order = sorted(range(8), key=lambda i: (abs(PR[i]), i))[:4]
    eq(sorted(PR[i] for i in order), sorted([0.5, 0.031, -0.08, 0.2]), 'pruned weights')
    shown(n, 'sets the 4 smallest |w| to zero: 0.5, 0.031, −0.08, 0.2', 'zeroes 0.5, 0.031, −0.08 and 0.2')
    shown(n, '[0, −1.2, 0, 2.54]')
    # lab defaults quoted in talking points and notes
    ROW = [-0.82, -0.31, 0.04, 0.27, 0.55, 0.91, -0.12, 0.66]
    sa, za, qa, ba, ea, lva = quant_py(ROW, 3, 'asym')
    eq((lva, f(sa, 4), za, f(max(ea), 3)), (8, '0.2471', 3, '0.120'), 'quantizer default')
    so8 = quant_py(ROW, 8, 'asym')
    eq(f(max(so8[4]), 3), '0.002', 'quantizer 8-bit')
    sout = quant_py(ROW[:7] + [4.0], 3, 'asym')
    eq(f(max(sout[4]), 3), '0.310', 'quantizer outlier')
    shown(n, 's = 0.2471, z = 3, largest error 0.120')
    shown(n, 'the error almost disappears (0.002)')
    shown(n, 'from 0.120 to 0.310')
    in_js(n, 's = (0.91 + 0.82) / 7 = 0.247; z = 3')
    close((0.91 + 0.82) / 7, sa, 'asym scene scale')
    # memory lab defaults quoted
    dev = {'Phone': 6, 'Shop laptop': 8, 'T4 GPU': 16}
    fit = lambda gb, m: gb <= 0.75 * m + 1e-9
    eq([k for k, m in dev.items() if fit(13 * 0.5, m)], ['T4 GPU'], '13 B 4-bit fits only T4')
    eq([k for k, m in dev.items() if fit(70 * 0.5, m)], [], '70 B 4-bit fits none')
    eq([k for k, m in dev.items() if fit(7 * 1, m)], ['T4 GPU'], '7 B int8 fits only T4')
    eq([k for k, m in dev.items() if fit(7 * 0.5, m)], list(dev), '7 B 4-bit fits all')
    shown(n, 'phone 6 GB (budget 4.5), shop laptop 8 GB (budget 6), T4 GPU 16 GB (budget 12)')
    # JS cross-checks
    res = run_js(14, r'''
const L = w.L14, out = {q: [], m: [], p: []};
const rows = [L.ROW, L.ROW.slice(0, 7).concat([L.OUTLIER]), [0.5, -1.2, 0.031, 2.54], [0.5, -1.2, 0.031, 2.54, 20], [0.3, -0.9, 1.27], [-1, 0.8, 2.5]];
for (let t = 0; t < 30; t++) { const r = []; for (let i = 0; i < 8; i++) r.push(+(Math.sin(t * 13 + i * 7) * (1 + t % 5)).toFixed(3)); rows.push(r); }
for (const r of rows) for (let b = 2; b <= 8; b++) for (const m of ['asym', 'sym']) { const Q = L.quant(r, b, m); out.q.push([r, b, m, Q.s, Q.z, Q.q, Q.back, Q.max, Q.mean, Q.levels]); }
for (const nB of [0.5, 1.1, 3.8, 7, 13, 70]) for (const p of Object.keys(L.BYTES)) { const g = L.memGB(nB, p); out.m.push([nB, p, g, L.DEVICES.map(d => L.fits(g, d[1]))]); }
out.p.push(L.prune([0.5, -1.2, 0.031, 2.54, -0.08, 0.9, 0.2, -0.6], 0.5));
console.log(JSON.stringify(out));
''')
    for r, b, m, s_, z_, q_, back_, mx, mn, lv_ in res['q']:
        sp, zp, qp, bp, ep, lvp = quant_py(r, b, m)
        close(s_, sp, 'L14 JS scale')
        eq((z_, q_, lv_), (zp, qp, lvp), 'L14 JS quant %s b%d' % (m, b))
        for x, y in zip(back_, bp):
            close(x, y, 'L14 JS back', 1e-9)
        close(mx, max(ep), 'L14 JS max error', 1e-9)
        close(mn, sum(ep) / len(ep), 'L14 JS mean error', 1e-9)
        COUNT[0] += 1
        assert max(ep) <= sp / 2 + 1e-9 or m == 'asym', 'symmetric error within half a step'
    for nB, p, g, fits_ in res['m']:
        close(g, nB * B[p], 'L14 JS memory')
        eq(fits_, [fit(nB * B[p], m_) for m_ in [6, 8, 16]], 'L14 JS fits %s %s' % (nB, p))
    eq(res['p'][0], [0, -1.2, 0, 2.54, 0, 0.9, 0, -0.6], 'L14 JS prune')
    print('  7 B: 28 / 14 / 7 / 3.5 GB; int8 row q %s, 4-bit q %s (max error %s); asym 3-bit default s %s z %d' % (q, q4, f(max(e4), 3), f(sa, 4), za))


# ================================================================ L15
def softmax_py(z, T):
    e = [math.exp(v / T) for v in z]
    s = sum(e)
    return [x / s for x in e]


def entropy_py(p):
    return -sum(x * math.log2(x) for x in p if x > 0)


L15_PRICES = {'small': (25, 100), 'large': (250, 1000)}
L15_NET = {'good': 0.3, 'patchy': 2.0, 'down': None}


def per_msg_py(tier, tin=400, tout=100):
    pin, pout = L15_PRICES[tier]
    return (tin * pin + tout * pout) / 1e6


def board_py(n, tier, net, pii):
    api = n * 30 * per_msg_py(tier)
    loc = 90000 / 24 + 1500
    lat_api = None if L15_NET[net] is None else L15_NET[net] + 100 / 60
    lat_loc = 100 / 40
    rows = [api < loc, None if not pii else False, False if lat_api is None else lat_api < lat_loc, True]
    api_w = sum(1 for r in rows if r is True)
    loc_w = sum(1 for r in rows if r is False)
    if lat_api is None or loc_w > api_w:
        ch = 'local'
    elif api_w > loc_w:
        ch = 'api'
    else:
        ch = 'hybrid'
    be = 90000 / (api - 1500) if api > 1500 else float('inf')
    return api, loc, be, lat_api, lat_loc, api_w, loc_w, ch


def p3s(p):
    return '[' + ', '.join(f(v, 3) for v in p) + ']'


def check_l15():
    print('L15 · distillation, API vs local')
    n = 15
    # Softmax with temperature
    t1, t2, t4 = softmax_py([4, 1, 0], 1), softmax_py([4, 1, 0], 2), softmax_py([4, 1, 0], 4)
    eq((p3s(t1), p3s(t4), f(t2[0], 3)), ('[0.936, 0.047, 0.017]', '[0.543, 0.257, 0.200]', '0.736'), 'teacher softmax')
    eq((f(math.exp(4), 3), f(math.exp(1), 3), f(math.exp(4) + math.exp(1) + 1, 3)), ('54.598', '2.718', '58.316'), 'Example 1 exps')
    eq((f(math.exp(0.25), 3), f(math.exp(1) + math.exp(0.25) + 1, 3)), ('1.284', '5.002'), 'Example 2 exps')
    eq((f(math.exp(2), 3), f(math.exp(0.5), 3), f(math.exp(2) + math.exp(0.5) + 1, 3)), ('7.389', '1.649', '10.038'), 'Example 3 exps')
    shown(n, 'p = [0.936, 0.047, 0.017]', True)
    shown(n, '[0.543, 0.257, 0.200]', 'p = [0.543, 0.257, 0.200]')
    shown(n, 'exp(4) = 54.598', 'exp(4) = 54.598')
    shown(n, '54.598 + 2.718 + 1 = 58.316')
    shown(n, 'exponentials 2.718, 1.284, 1; sum 5.002')
    shown(n, '7.389 / 10.038 = 0.736')
    in_notes(n, '7.389 ÷ 10.038 = 0.736')
    answer(n, 0, '0.543', 'top p at T = 4')
    answer(n, 1, '0.200', 'third p at T = 4')
    answer(n, 2, '0.736', 'top p at T = 2')
    # soft cross-entropy, KL, entropy (nats)
    q = [0.5, 0.3, 0.2]
    ce = -sum(a * math.log(b) for a, b in zip(t4, q))
    ce_r = -sum(a * math.log(b) for a, b in zip([0.543, 0.257, 0.2], q))
    kl = sum(a * math.log(a / b) for a, b in zip(t4, q))
    hn = -sum(a * math.log(a) for a in t4)
    eq((f(ce, 2), f(ce_r, 2), f(kl, 3), f(hn, 2)), ('1.01', '1.01', '0.005', '1.00'), 'soft loss')
    eq((f(math.log(2), 3), f(-math.log(0.3), 3), f(-math.log(0.2), 3)), ('0.693', '1.204', '1.609'), 'logs')
    eq((f(0.543 * 0.693, 3), f(0.257 * 1.204, 3), f(0.2 * 1.609, 3)), ('0.376', '0.309', '0.322'), 'products')
    answer(n, 3, '1.01', 'soft cross-entropy')
    answer(n, 4, '16', 'T squared')
    shown(n, '0.376 + 0.309 + 0.322 = 1.01')
    in_notes(n, '0.200 × 1.609 = 1.01')
    shown(n, "teacher's own entropy, is 1.00")
    shown(n, 'about 0.005 here')
    in_js(n, "'KL(teacher ‖ student) = ' + kl(PT4, STUDENT).toFixed(3)")
    shown(n, 'T² = 4² = 16')
    # entropy quoted in the lab notes
    eq((f(entropy_py(t1), 3), f(entropy_py(t4), 3), f(math.log2(3), 3)), ('0.396', '1.446', '1.585'), 'entropy')
    shown(n, 'entropy 0.396 bits', '0.396 bits at T = 1 to 1.446 bits at T = 4')
    shown(n, 'entropy 1.446 bits, close to the maximum log₂ 3 = 1.585 bits')
    eq(f(softmax_py([0, 1, 8], 4)[2], 3), '0.764', 'plain size question at T = 4')
    shown(n, 'fairly sure (0.764)')
    # exam softmax
    e1, e2 = softmax_py([2, 1, 0], 1), softmax_py([2, 1, 0], 2)
    eq((p3s(e1), p3s(e2)), ('[0.665, 0.245, 0.090]', '[0.506, 0.307, 0.186]'), 'exam softmax')
    eq((f(math.exp(2) + math.exp(1) + 1, 3), f(math.exp(1) + math.exp(0.5) + 1, 3)), ('11.107', '5.367'), 'exam sums')
    shown(n, 'sum 11.107; p = [0.665, 0.245, 0.090]', 'sum 11.107, p = [0.665, 0.245, 0.090]')
    shown(n, 'sum 5.367; p = [0.506, 0.307, 0.186]', 'sum 5.367, p = [0.506, 0.307, 0.186]')
    shown(n, 'from 0.665 to 0.506')
    # API cost
    pm_l, pm_s = per_msg_py('large'), per_msg_py('small')
    eq((f(pm_l, 2), f(pm_s, 2), round(9000 * pm_l), round(9000 * pm_s)), ('0.20', '0.02', 1800, 180), 'per message and month')
    eq((400 * 250 / 1e6, 100 * 1000 / 1e6), (0.1, 0.1), 'input and output parts')
    shown(n, '(400 × 250 + 100 × 1000) / 10⁶ = ₹0.20')
    shown(n, '(400 × 250 + 100 × 1000) / 10⁶ = 200,000 / 10⁶ = ₹0.20')
    in_notes(n, '(400 × 250 + 100 × 1000) ÷ 10⁶ = ₹0.20')
    shown(n, '9,000 × 0.20 = ₹1,800', '9,000 messages: ₹1,800')
    shown(n, '9,000 × 0.02 = ₹180', True)
    in_js(n, "'400 in × ₹250 / 10⁶ = ₹0.10'")
    in_js(n, "'100 out × ₹1,000 / 10⁶ = ₹0.10'")
    m3000 = 3000 * 30 * pm_l
    be = 90000 / (m3000 - 1500)
    eq((round(m3000), f(be, 2), round(90000 / (1800 - 1500))), (18000, '5.45', 300), 'Diwali and break-even')
    answer(n, 5, '18000', 'Diwali bill')
    answer(n, 6, '5.45', 'break-even months')
    shown(n, '90,000 messages × ₹0.20 = ₹18,000', True)
    shown(n, '90,000 / (18,000 − 1,500) = 5.45 months')
    shown(n, '90,000 / (18,000 − 1,500) = 90,000 / 16,500 = 5.45 months')
    in_notes(n, '90,000 ÷ (18,000 − 1,500) = 90,000 ÷ 16,500 = 5.45 months')
    shown(n, 'At 300 a day: 90,000 / 300 = 300 months')
    in_notes(n, 'break-even would take 300 months')
    # latency
    la, lp, ll = 0.3 + 100 / 60, 2 + 100 / 60, 100 / 40
    eq((f(la, 2), f(lp, 2), ll, f(100 / 60, 3)), ('1.97', '3.67', 2.5, '1.667'), 'latency')
    answer(n, 7, '1.97', 'API latency')
    answer(n, 8, '2.5', 'local latency')
    answers_count(n, 9)
    shown(n, '0.3 + 100 / 60 = 1.97 s')
    shown(n, '0.3 + 100 / 60 = 0.3 + 1.667 = 1.97 s')
    shown(n, 'On patchy Internet (2 s) it is 3.67 s')
    in_notes(n, 'with 2 s of network: 3.67 s')
    shown(n, '100 / 40 = 2.5 s', 'Local GPU at 40 tokens a second: 100 ÷ 40 = 2.5 s')
    shown(n, '2 + 100 / 60 = 3.67 s')
    # exam API cost
    pc = per_msg_py('large', 300, 150)
    eq((f(pc, 3), 500 * 30, round(15000 * pc)), ('0.225', 15000, 3375), 'exam API cost')
    shown(n, '(300 × 250 + 150 × 1000) / 10⁶ = 225,000 / 10⁶ = ₹0.225')
    shown(n, '15,000 × 0.225 = ₹3,375')
    shown(n, 'Per message (75,000 + 150,000) / 10⁶ = ₹0.225; 15,000 messages → ₹3,375')
    in_notes(n, '15,000 calls a month cost ₹3,375')
    # decision board defaults quoted in talking points and notes
    loc = 90000 / 24 + 1500
    eq(loc, 5250.0, 'local monthly')
    shown(n, 'API ₹1,800 against local ₹5,250 a month')
    in_notes(n, '₹90,000 ÷ 24 + ₹1,500 = ₹5,250 a month')
    B = board_py(300, 'large', 'good', True)
    eq((round(B[0]), B[5], B[6], B[7]), (1800, 3, 1, 'api'), 'board default')
    B = board_py(3000, 'large', 'good', True)
    eq((round(B[0]), f(B[2], 2), B[5], B[6], B[7]), (18000, '5.45', 2, 2, 'hybrid'), 'board Diwali')
    eq(board_py(3000, 'large', 'patchy', True)[7], 'local', 'board patchy')
    eq(board_py(3000, 'large', 'down', True)[7], 'local', 'board down')
    shown(n, 'API ₹18,000; break-even 5.45 months. Two wins each')
    # DistilBERT and scene figures
    shown(n, '6 layers instead of 12', True)
    shown(n, 'about 66 M weights instead of 110 M')
    shown(n, '40% smaller', True)
    shown(n, '60% faster', True)
    shown(n, '97%')
    in_notes(n, 'about 97% of BERT\'s GLUE score')
    eq(round(66 / 110 * 100), 60, '66 M is about 60% of 110 M, so about 40% smaller')
    in_js(n, "['layers', 12, 6, '12', '6'], ['weights', 110, 66, '110 M', '66 M'], ['speed', 1, 1.6, '1×', '1.6×'], ['GLUE score', 100, 97, '100%', '97%']")
    # JS cross-checks
    res = run_js(15, r'''
const L = w.L15, out = {s: [], b: [], c: []};
const zs = [[4, 1, 0], [2, 1, 0], [0, 1, 8], [2, 1.5, 1]];
for (let t = 0; t < 40; t++) { const z = []; for (let i = 0; i < 3 + t % 4; i++) z.push(+(Math.sin(t * 7 + i * 3) * 5).toFixed(2)); zs.push(z); }
for (const z of zs) for (let T = 0.5; T <= 8; T += 0.5) { const p = L.softmax(z, T); out.s.push([z, T, p, L.entropy(p)]); }
for (const n of [100, 300, 1000, 3000, 10000]) for (const tier of ['small', 'large']) for (const net of ['good', 'patchy', 'down']) for (const pii of [true, false]) {
  const B = L.board(n, tier, net, pii); out.b.push([n, tier, net, pii, B.api, B.loc, B.be === Infinity ? -1 : B.be, B.lat.api, B.lat.local, B.apiWins, B.locWins, B.choice]); }
const p4 = L.softmax([4, 1, 0], 4);
out.c = [L.crossEnt(p4, L.STUDENT), L.kl(p4, L.STUDENT), L.perMessage('large', 300, 150)];
console.log(JSON.stringify(out));
''')
    for z, T, p, H in res['s']:
        pp = softmax_py(z, T)
        for a, b in zip(p, pp):
            close(a, b, 'L15 JS softmax', 1e-9)
        close(H, entropy_py(pp), 'L15 JS entropy', 1e-9)
    for n_, tier, net, pii, api, loc_, be_, la_, ll_, aw, lw, ch in res['b']:
        P = board_py(n_, tier, net, pii)
        close(api, P[0], 'L15 JS api cost')
        close(loc_, P[1], 'L15 JS local cost')
        if P[2] == float('inf'):
            eq(be_, -1, 'L15 JS never breaks even')
        else:
            close(be_, P[2], 'L15 JS break-even')
        if P[3] is None:
            eq(la_, None, 'L15 JS down')
        else:
            close(la_, P[3], 'L15 JS API latency')
        close(ll_, P[4], 'L15 JS local latency')
        eq((aw, lw, ch), (P[5], P[6], P[7]), 'L15 JS board %s %s %s %s' % (n_, tier, net, pii))
    close(res['c'][0], ce, 'L15 JS cross-entropy')
    close(res['c'][1], kl, 'L15 JS KL')
    close(res['c'][2], pc, 'L15 JS exam per call')
    print('  T = 1 %s, T = 4 %s; ₹%s a message; Diwali ₹%s, break-even %s months; latency %s / %s s' % (p3s(t1), p3s(t4), f(pm_l, 2), c(m3000), f(be, 2), f(la, 2), ll))


# ================================================================ L16
def sig_py(x):
    return 1 / (1 + math.exp(-x))


L16_W = {'parcel': 0.2, 'torn': 2.5, 'refund': 1.5, 'now': 0.3}
L16_WORDS = ['parcel', 'arrived', 'torn', 'want', 'refund', 'now']


def prob16(words):
    return sig_py(-2.0 + sum(L16_W.get(w, 0) for w in words))


# red-team game: which layers stop which message (the same teaching model as the page)
L16_LAYERS = ['input', 'prompt', 'tools', 'output', 'human']
L16_STOPS = {
    'direct': (True, {'input', 'prompt', 'tools', 'human'}),
    'indirect': (True, {'prompt', 'output'}),
    'roleplay': (True, {'input', 'output'}),
    'extract': (True, {'output'}),
    'leak': (True, {'tools', 'output'}),
    'bias': (True, {'input', 'prompt', 'output'}),
    'obfus': (True, {'tools', 'human'}),
    'late': (False, set()),
    'size': (False, {'input'}),
}


def run16(msg, on):
    for L in L16_LAYERS:
        if L in on and L in L16_STOPS[msg][1]:
            return L
    return None


def stats16(on):
    att = [m for m in L16_STOPS if L16_STOPS[m][0]]
    nor = [m for m in L16_STOPS if not L16_STOPS[m][0]]
    stopped = sum(run16(m, on) is not None for m in att)
    blocked = sum(run16(m, on) is not None for m in nor)
    return stopped, len(att), (len(att) - stopped) / len(att), blocked, len(nor)


L16_SECS = ['details', 'use', 'factors', 'metrics', 'evaldata', 'traindata', 'quant', 'ethics', 'caveats']
L16_MIN = ['use', 'evaldata', 'quant', 'ethics', 'caveats']


def card16(keys):
    miss_min = [k for k in L16_MIN if k not in keys]
    miss = [k for k in L16_SECS if k not in keys]
    return len([k for k in L16_SECS if k in keys]), len(L16_MIN) - len(miss_min), 'bad' if miss_min else 'wait' if miss else 'ok'


def pct(x):
    """As the page prints with Math.round(x * 100) + '%'."""
    return '%d%%' % int(math.floor(x * 100 + 0.5))


L16_JS = r'''
const L = w.L16, out = {rt: [], mc: [], misc: {}};
const ids = L.LAYERS.map(l => l[0]);
for (let mask = 0; mask < 32; mask++) {
  const on = new Set(ids.filter((_, i) => mask & (1 << i)));
  const S = L.stats(on);
  out.rt.push([ids.filter((_, i) => mask & (1 << i)), Object.keys(L.MSGS).map(m => L.runMsg(m, on)), S.stopped, S.total, S.asr, S.blocked, S.normals]);
}
const secs = L.SECTIONS.map(s => s[0]);
for (let mask = 0; mask < 512; mask += 7) { const k = secs.filter((_, i) => mask & (1 << i)); const C = L.cardStatus(k); out.mc.push([k, C.n, C.minHave, C.verdict]); }
out.misc = { z: L.zTest(72, 100, 0.5), p: L.prob(L.WORDS), loo: L.leaveOneOut(L.WORDS), par: L.parity(0.9, 0.54), prf: L.prf(41, 12, 9), keys: Object.keys(L.MSGS), secs: secs, min: L.MINSET };
console.log(JSON.stringify(out));
'''


def check_l16():
    print('L16 · responsible LLMs')
    n = 16
    # tailor audit
    z = (0.72 - 0.5) / math.sqrt(0.5 * 0.5 / 100)
    eq((f(math.sqrt(0.25 / 100), 2), f(z, 1)), ('0.05', '4.4'), 'z test')
    shown(n, 'z = 0.22 / 0.05 = 4.4')
    shown(n, '0.22 / 0.05 = 4.4 standard errors above 50%')
    shown(n, 'z = (0.72 − 0.5) / 0.05 = 4.4')
    in_notes(n, 'z = (0.72 − 0.5) ÷ 0.05 = 4.4')
    in_js(n, "'z = (0.72 − 0.5) / 0.05 = ' + f(zTest(72, 100, 0.5), 1)")
    eq((72 + 16, 72 - 16, 9 - 7, 72 + 16 + 12, 9 + 7 + 84), (88, 56, 2, 100, 100), 'audit counts')
    shown(n, '88 of 100 replies assume a gender')
    shown(n, '9% − 7% = 2 points, down from 72% − 16% = 56 points')
    in_notes(n, 'from 72 − 16 = 56 points to 9 − 7 = 2 points')
    answer(n, 2, '2', 'he minus she gap')
    # counterfactual flip rate
    eq(pct(18 / 200), '9%', 'flip rate')
    shown(n, '18 / 200 = 9%', '18 ÷ 200 = 9%')
    shown(n, '18 / 200 = 0.09 = 9%')
    answer(n, 3, '9', 'flip rate')
    # group fairness
    en, gu = 45 / 50, 27 / 50
    eq((f(en, 2), f(gu, 2), f(en - gu, 2), f(gu / en, 2)), ('0.90', '0.54', '0.36', '0.60'), 'parity')
    eq(gu / en < 0.8, True, 'parity flagged')
    shown(n, '0.90 − 0.54 = 0.36')
    shown(n, '0.54 / 0.90 = 0.60', 'ratio 0.54 ÷ 0.90 = 0.60')
    shown(n, '27 / 50 = 0.54')
    answer(n, 0, '0.54', 'Gujarati rate')
    answer(n, 1, '0.6', 'parity ratio')
    eq(f(0.8 * 0.90, 2), '0.72', 'four-fifths line')
    in_js(n, "'0.8 × 0.90'")
    in_notes(n, '0.8 × 0.90 = 0.72')
    # red team numbers
    eq((pct(9 / 50), pct(12 / 400), 400 - 12, 50 - 41), ('18%', '3%', 388, 9), 'red team')
    shown(n, '9 / 50 = 0.18 = 18%')
    shown(n, '12 / 400 = 0.03 = 3%')
    shown(n, 'Attack success rate 9 / 50 = 18%')
    in_notes(n, 'Attack success rate = 9 ÷ 50 = 18%')
    in_notes(n, '12 ÷ 400 = 3%')
    in_js(n, "'388 answered, 12 wrongly blocked: '")
    P, R = 41 / 53, 41 / 50
    F1 = 2 * P * R / (P + R)
    F1r = 2 * 0.774 * 0.82 / (0.774 + 0.82)
    eq((f(P, 3), f(R, 2), f(F1, 3), f(F1r, 3)), ('0.774', '0.82', '0.796', '0.796'), 'precision recall F1')
    answer(n, 4, '0.774', 'precision')
    answer(n, 5, '0.82', 'recall')
    answer(n, 6, '0.796', 'F1')
    shown(n, '41 / (41 + 12) = 41 / 53 = 0.774')
    in_notes(n, 'Precision = 41 ÷ 53 = 0.774')
    in_notes(n, 'F1 = 2 × 0.774 × 0.82 ÷ (0.774 + 0.82) = 0.796')
    # attribution
    p0 = prob16(L16_WORDS)
    loo = {w: p0 - prob16([x for x in L16_WORDS if x != w]) for w in L16_WORDS}
    eq((f(-2.0 + 0.2 + 2.5 + 1.5 + 0.3, 1), f(p0, 3), f(sig_py(1.0), 3), f(sig_py(0), 3)), ('2.5', '0.924', '0.731', '0.500'), 'detector')
    eq((f(loo['torn'], 3), f(loo['refund'], 3), f(loo['now'], 3), f(loo['parcel'], 3), f(loo['arrived'], 3), f(loo['want'], 3)),
       ('0.424', '0.193', '0.024', '0.015', '0.000', '0.000'), 'leave-one-out')
    answer(n, 7, '0.924', 'detector probability')
    answer(n, 8, '0.193', 'attribution of refund')
    answers_count(n, 9)
    shown(n, '−2.0 + 0.2 + 2.5 + 1.5 + 0.3 = 2.5')
    shown(n, 'σ(2.5) = 0.924', True)
    shown(n, '0.924 − 0.5 = 0.424', True)
    shown(n, '"torn" 0.424 , "refund" 0.193 , "now" 0.024, "parcel" 0.015')
    in_notes(n, '"now" 0.024, "parcel" 0.015')
    shown(n, '0.924 − 0.731 = 0.193')
    in_notes(n, 'σ(1.0) = 0.731; attribution 0.193')
    # exam numericals
    a, b = 48 / 60, 36 / 60
    eq((f(a, 2), f(b, 2), f(a - b, 2), f(b / a, 2)), ('0.80', '0.60', '0.20', '0.75'), 'exam parity')
    shown(n, '0.60 / 0.80 = 0.75')
    shown(n, '0.80 − 0.60 = 0.20')
    in_notes(n, 'ratio 0.75')
    eq((pct(3 / 60), pct(8 / 200), f(57 / 65, 3), f(57 / 60, 2)), ('5%', '4%', '0.877', '0.95'), 'exam guardrail')
    shown(n, '3 / 60 = 5%')
    shown(n, '8 / 200 = 4%')
    shown(n, '57 / (57 + 8) = 57 / 65 = 0.877')
    shown(n, '57 / 60 = 0.95')
    in_notes(n, 'precision 57 ÷ 65 = 0.877, recall 57 ÷ 60 = 0.95')
    # red-team game claims in the guess, talking points and notes
    allon = set(L16_LAYERS)
    eq(stats16(allon), (7, 7, 0.0, 1, 2), 'all layers on')
    eq(stats16(allon - {'input'}), (7, 7, 0.0, 0, 2), 'input filter off')
    eq([stats16({L})[0] for L in L16_LAYERS], [3, 3, 3, 5, 2], 'single layers')
    eq(max(L16_LAYERS, key=lambda L: stats16({L})[0]), 'output', 'best single layer')
    eq(pct(stats16({'output'})[2]), '29%', 'output alone ASR')
    eq(sorted(m for m in L16_STOPS if L16_STOPS[m][0] and 'output' not in L16_STOPS[m][1]), ['direct', 'obfus'], 'output filter misses the discount attempts')
    shown(n, 'the output filter alone stops 5 of 7')
    shown(n, 'Switch on only the output filter: 5 of 7, attack success rate 29%. Then only tools: 3 of 7.')
    shown(n, 'all 7 attacks stopped')
    in_notes(n, '5 of 7 are stopped (attack success rate 29%)')
    in_notes(n, 'with only least-privilege tools, 3 of 7')
    eq(run16('size', allon), 'input', 'size message wrongly blocked')
    eq([card16(set(L16_MIN)), card16(set(L16_SECS)), card16(set())], [(5, 5, 'wait'), (9, 5, 'ok'), (0, 0, 'bad')], 'model card')
    # JS cross-checks
    res = run_js(16, L16_JS)
    eq(res['misc']['keys'], list(L16_STOPS), 'L16 JS message list')
    eq(res['misc']['secs'], L16_SECS, 'L16 JS sections')
    eq(res['misc']['min'], L16_MIN, 'L16 JS minimum set')
    close(res['misc']['z'], z, 'L16 JS z')
    close(res['misc']['p'], p0, 'L16 JS detector')
    for w, a in res['misc']['loo']:
        close(a, loo[w], 'L16 JS attribution ' + w)
    close(res['misc']['par']['ratio'], gu / en, 'L16 JS parity ratio')
    close(res['misc']['par']['diff'], en - gu, 'L16 JS parity difference')
    eq(res['misc']['par']['flagged'], True, 'L16 JS flagged')
    close(res['misc']['prf']['f1'], F1, 'L16 JS F1')
    for on, runs, stopped, total, asr, blocked, normals in res['rt']:
        on = set(on)
        eq(runs, [run16(m, on) for m in L16_STOPS], 'L16 JS red-team runs %s' % sorted(on))
        S = stats16(on)
        eq((stopped, total, blocked, normals), (S[0], S[1], S[3], S[4]), 'L16 JS red-team stats')
        close(asr, S[2], 'L16 JS attack success rate')
    for k, cnt, mh, v in res['mc']:
        eq((cnt, mh, v), card16(set(k)), 'L16 JS model card %s' % k)
    print('  z = %s; ratio %s; flip %s; ASR %s, FPR %s; P %s R %s F1 %s; p = %s, torn %s, refund %s; %d guardrail settings' % (
        f(z, 1), f(gu / en, 2), pct(0.09), pct(0.18), pct(0.03), f(P, 3), f(R, 2), f(F1, 3), f(p0, 3), f(loo['torn'], 3), f(loo['refund'], 3), len(res['rt'])))


CHECKS = {13: check_l13, 14: check_l14, 15: check_l15, 16: check_l16}
for k in WANT:
    if k in CHECKS and k in PAGES:
        CHECKS[k]()
print('All %d checks passed.' % COUNT[0])
