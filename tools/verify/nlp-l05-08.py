"""Verify every number on Advanced NLP Unit 1 lectures 5 to 8 (scope nlp-l05-08).

1. Recomputes each worked example, answer box, exam answer and lab default with
   independent Python code, and checks that the value is shown on the page
   (and, for key results, in the lecture notes).
2. Checks every answer box: the first accepted answer equals the Python value.
3. Loads each page's JavaScript in jsdom and compares its model functions
   (window.L5 .. window.L8) with the Python versions on many cases.

Run from anywhere:  python3 tools/verify/nlp-l05-08.py [5 6 7 8]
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
U1 = os.path.join(ROOT, 'nlp', 'unit-1')
NOTES = os.path.join(ROOT, 'notes', 'src', 'nlp')
NODE_PATH = os.pathsep.join(x for x in ['/home/user/pwtest/node_modules', os.environ.get('NODE_PATH', '')] if x)
random.seed(5858)
COUNT = [0]
WANT = [int(a) for a in sys.argv[1:]] or [5, 6, 7, 8]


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


PAGES, RAW, NOTE = {}, {}, {}
for n in WANT:
    with open(os.path.join(U1, 'lecture-%02d.html' % n), encoding='utf8') as f:
        RAW[n] = f.read()
    # text shown on the page, plus the explanations an answer box shows when checked
    PAGES[n] = norm(RAW[n]) + ' | ' + ' | '.join(html.unescape(x) for x in re.findall(r'data-why="([^"]*)"', RAW[n]))
    with open(os.path.join(NOTES, 'L%02d.md' % n), encoding='utf8') as f:
        NOTE[n] = re.sub(r'\s+', ' ', f.read().replace('**', ''))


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
    with open(os.path.join(U1, 'lecture-%02d.js' % n), encoding='utf8') as fh:
        assert s in fh.read(), 'L%d script should show %r' % (n, s)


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


# ---------------------------------------------------------------- shared maths
def softmax(xs):
    m = max(xs)
    e = [math.exp(v - m) for v in xs]
    s = sum(e)
    return [v / s for v in e]


def matmul(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(len(B))) for j in range(len(B[0]))] for i in range(len(A))]


def attention_row(q, K, V):
    dk = len(K[0])
    s = [sum(a * b for a, b in zip(q, k)) for k in K]
    sc = [v / math.sqrt(dk) for v in s]
    w = softmax(sc)
    out = [sum(w[j] * V[j][d] for j in range(len(V))) for d in range(len(V[0]))]
    return s, sc, w, out


HARNESS = r"""
const {JSDOM} = require('jsdom'); const fs = require('fs');
const ROOT = %(root)r + '/';
const dom = new JSDOM(fs.readFileSync(ROOT + 'nlp/unit-1/lecture-%(n)s.html', 'utf8'), {runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/nlp/unit-1/lecture-%(n)s.html'});
const w = dom.window;
w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
for (const f of ['assets/js/core.js', 'assets/js/path.js', 'nlp/unit-1/lecture-%(n)s.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
"""


def run_js(n, script):
    tmp = tempfile.mkdtemp(prefix='nlp-l05-08-verify-')
    try:
        path = os.path.join(tmp, 'run.js')
        with open(path, 'w') as fh:
            fh.write(HARNESS % {'root': ROOT, 'n': '%02d' % n} + script)
        out = subprocess.run(['node', path], capture_output=True, text=True, env=dict(os.environ, NODE_PATH=NODE_PATH), timeout=120)
        assert out.returncode == 0, out.stderr[-2000:]
        return json.loads(out.stdout.strip().splitlines()[-1])
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ================================================================ L5
def check_l5():
    print('L5 · self-attention, cross-attention, multi-head attention')
    n = 5
    # sizes
    for d, h in [(512, 8), (768, 12), (1024, 16)]:
        print('  d_model %d, h %d: dk %d, weights %s, with biases %s' % (d, h, d // h, c(4 * d * d), c(4 * d * d + 4 * d)))
    eq(512 // 8, 64, 'dk 512/8')
    shown(n, '4 × 512 × 512 = 1,048,576')
    shown(n, '4 × 512² = 1,048,576', True)
    shown(n, '8 × 512 × 64 = 262,144 = 512 × 512')
    shown(n, '1,048,576 + 4 × 512 = 1,050,624')
    eq(4 * 512 * 512 + 4 * 512, 1050624, 'with biases')
    eq(8 * 512 * 64, 262144, 'eight heads of WQ')
    shown(n, '4 × 768² = 2,359,296', True)
    eq(4 * 768 ** 2, 2359296, 'BERT-base weights')
    shown(n, '12 × 128² = 196,608', True)
    eq(12 * 128 ** 2, 196608, 'BERT-base attention weights for 128 tokens')
    shown(n, '4 × 1024² = 4 × 1,048,576 = 4,194,304', '4 × 1024² = 4,194,304')
    eq(4 * 1024 ** 2, 4194304, '1024-wide weights')
    eq(16 * 128 * 128, 262144, '16 heads x 128^2')
    shown(n, '16 heads × 128 × 128 = 16 × 16,384 = 262,144')
    eq(10 * 10, 100, '10-token grid')
    shown(n, '10 × 10 = 100')
    eq(5 * 4, 20, 'cross grid')
    shown(n, '5 × 4 = 20', True)
    shown(n, '8 × 20 = 160')
    eq(768 / 12, 64, 'BERT dk')
    eq(768 / 5, 153.6, 'refused split')
    # Example 4: one head by hand
    X = [[1, 0], [0, 1], [1, 1]]
    WQ, WK, WV = [[1, 1], [0, 1]], [[1, 0], [1, 1]], [[1, 0], [0, 2]]
    Q, K, V = matmul(X, WQ), matmul(X, WK), matmul(X, WV)
    eq(Q, [[1, 1], [0, 1], [1, 2]], 'Q')
    eq(K, [[1, 0], [1, 1], [2, 1]], 'K')
    eq(V, [[1, 0], [0, 2], [1, 2]], 'V')
    shown(n, 'Q = XWQ = [[1, 1], [0, 1], [1, 2]]')
    shown(n, 'K = XWK = [[1, 0], [1, 1], [2, 1]]')
    shown(n, 'V = XWV = [[1, 0], [0, 2], [1, 2]]')
    s, sc, w, out = attention_row(Q[2], K, V)
    print('  Example 4: scores %s, scaled %s, weights %s, output %s' % (s, [f(v, 3) for v in sc], [f(v, 3) for v in w], [f(v, 3) for v in out]))
    eq(s, [1, 3, 4], 'scores of torn')
    shown(n, '[%s, %s, %s]' % tuple(f(v, 3) for v in sc), True)
    ex = [math.exp(v) for v in sc]
    shown(n, 'e^0.707 = %s, e^2.121 = %s, e^2.828 = %s; sum %s' % (f(ex[0], 3), f(ex[1], 3), f(ex[2], 2), f(sum(ex), 2)))  # exact exponents, printed rounded
    shown(n, 'Weights [%s, %s, %s]' % tuple(f(v, 3) for v in w))
    shown(n, '[%s, %s]' % tuple(f(v, 3) for v in out), True)
    # Example 5
    w5 = softmax([2, 1, 0])
    o5 = [w5[0] + w5[2], w5[1] + w5[2]]
    print('  Example 5: weights %s, output %s' % ([f(v, 3) for v in w5], [f(v, 3) for v in o5]))
    shown(n, '[%s, %s, %s]' % tuple(f(v, 3) for v in w5), True)
    shown(n, '[%s, %s]' % tuple(f(v, 3) for v in o5), True)
    shown(n, 'sum %s' % f(math.e ** 2 + math.e + 1, 3))
    shown(n, '7.389 / 11.107 = %s' % f(w5[0], 3))
    # answer boxes in page order
    answers_count(n, 10)
    answer(n, 0, '64', 'BERT dk')
    answer(n, 1, '2359296', 'BERT weights')
    answer(n, 2, '64', '1024/16')
    answer(n, 3, '4194304', '1024 weights')
    answer(n, 4, '262144', 'attention weights 16 x 128^2')
    answer(n, 5, f(w5[0], 2), 'first softmax weight')
    answer(n, 6, f(o5[0], 2), 'first output number')
    answer(n, 7, '20', 'cross weights per head')
    answer(n, 8, '160', 'cross weights all heads')
    answer(n, 9, 'm', 'output rows')
    # head explorer: designed scores, strong target 3, nine words
    strong = math.exp(3) / (math.exp(3) + 8)
    print('  head explorer: strong weight %.4f, uniform %.4f' % (strong, 1 / 9))
    # JS cross-checks
    cases = []
    for _ in range(60):
        nt = random.randint(1, 5)
        dm = random.randint(1, 4)
        dk = random.randint(1, 4)
        X = [[random.randint(-3, 3) for _ in range(dm)] for _ in range(nt)]
        Ws = [[[random.randint(-2, 2) for _ in range(dk)] for _ in range(dm)] for _ in range(3)]
        cases.append([X] + Ws)
    sizes = [[random.choice([256, 512, 768, 1024, 4096]), random.choice([1, 2, 5, 8, 12, 16, 32]), random.randint(1, 512)] for _ in range(100)]
    res = run_js(5, 'console.log(JSON.stringify({sa: %s.map(c => { const r = w.L5.selfAttn(...c); return r.rows.map(x => [x.w, x.out]); }), sz: %s.map(c => w.L5.sizeModel(...c)), hw: [0,1,2,3,4,5,6,7].map(h => [0,1,2,3,4,5,6,7,8].map(q => w.L5.headWeights(h, q))) }));' % (json.dumps(cases), json.dumps(sizes)))
    for (X, A, B, C), rows in zip(cases, res['sa']):
        Q, K, V = matmul(X, A), matmul(X, B), matmul(X, C)
        for qi, (wj, oj) in enumerate(rows):
            _, _, w_, o_ = attention_row(Q[qi], K, V)
            for a, b in zip(wj, w_):
                close(a, b, 'L5 JS self-attention weight')
            for a, b in zip(oj, o_):
                close(a, b, 'L5 JS self-attention output')
    for (d, h, nt), m in zip(sizes, res['sz']):
        close(m['dk'], d / h, 'L5 JS dk')
        eq(m['whole'], d % h == 0, 'L5 JS whole dk')
        eq(m['p'], 4 * d * d, 'L5 JS weights')
        eq(m['pb'], 4 * d * d + 4 * d, 'L5 JS weights with bias')
        eq(m['aw'], h * nt * nt, 'L5 JS attention weights')
    hw = res['hw']
    close(hw[2][8][1], strong, 'L5 head 3 torn to blouse')
    close(hw[0][8][7], strong, 'L5 head 1 torn to was')
    close(hw[5][3][0], 1 / 9, 'L5 broad head uniform')
    close(hw[4][2][1], strong, 'L5 reference head that to blouse')
    for h in range(8):
        for q in range(9):
            close(sum(hw[h][q]), 1.0, 'L5 head %d query %d sums to 1' % (h, q))
    in_js(n, 'about 0.11 on every word')
    in_js(n, '1/9 ≈ 0.111')
    close(1 / 9, 0.111, 'uniform weight shown as 0.111', tol=1e-3)


# ================================================================ L6
def pe_py(pos, d):
    v = [0.0] * d
    for i in range(d // 2):
        a = pos / 10000 ** (2 * i / d)
        v[2 * i] = math.sin(a)
        v[2 * i + 1] = math.cos(a)
    return v


def self_attn_id(X):
    dk = len(X[0])
    out = []
    for q in X:
        w = softmax([sum(a * b for a, b in zip(q, k)) / math.sqrt(dk) for k in X])
        out.append([sum(w[j] * X[j][c] for j in range(len(X))) for c in range(dk)])
    return out


EMB6 = {'dog': [1, 0], 'bites': [0, 1], 'man': [1, 1]}


def order_py(words, with_pos):
    X = [[EMB6[w][0] + math.sin(p), EMB6[w][1] + math.cos(p)] if with_pos else list(EMB6[w]) for p, w in enumerate(words)]
    return X, self_attn_id(X)


def mask_py(kind, m, n, off):
    rows = n if kind == 'enc' else m
    cols = m if kind == 'dec' else n
    allowed = blocked = cheat = 0
    for i in range(rows):
        for j in range(cols):
            fut = kind == 'dec' and j > i
            if not fut:
                allowed += 1
            elif off:
                cheat += 1
                allowed += 1
            else:
                blocked += 1
    return dict(rows=rows, cols=cols, allowed=allowed, blocked=blocked, cheat=cheat, total=rows * cols)


def f4m(x):
    """four decimals with a true minus sign, as the page prints"""
    return ('%.4f' % x).replace('-', '−')


def check_l6():
    print('L6 · Transformer encoder-decoder, positional encoding')
    n = 6
    # PE values
    p1 = pe_py(1, 4)
    print('  PE(1), d = 4:', [f(v, 4) for v in p1])
    shown(n, 'PE(1) = [%s, %s, %s, %s]' % tuple(f(v, 4) for v in p1), True)
    shown(n, 'sin(1) ≈ %s' % f(math.sin(1), 4))
    shown(n, 'cos(1) ≈ %s' % f(math.cos(1), 4))
    shown(n, 'sin(1/100) = %s' % f(math.sin(0.01), 4))
    shown(n, '(%s)' % f(math.cos(0.01), 5))
    shown(n, 'PE(2, 0) = sin 2 = %s' % f(math.sin(2), 4), 'sin 2 = %s' % f(math.sin(2), 4))
    shown(n, 'PE(2, 1) = cos 2 = %s' % f4m(math.cos(2)), 'cos 2 = %s' % f4m(math.cos(2)))
    shown(n, 'sin 0.02 = %s' % f(math.sin(0.02), 4))
    dv = 10000 ** (2 / 512)
    print('  d = 512, i = 1: divisor %.6f, angle %.4f, sin %.4f' % (dv, 10 / dv, math.sin(10 / dv)))
    shown(n, '= %s.' % f(dv, 4))
    shown(n, 'e^%s = %s' % (f(math.log(10000) / 256, 5), f(dv, 4)))
    shown(n, 'ln 10000 = %s' % f(math.log(10000), 4))
    shown(n, '10 / %s = %s radians; sin %s = %s' % (f(dv, 5), f(10 / dv, 4), f(10 / dv, 4), f4m(math.sin(10 / dv))), 'sin 9.6466 = −0.2200')
    shown(n, 'rounded divisor 1.0366 you get %s and %s' % (f(10 / 1.0366, 4), f4m(math.sin(10 / 1.0366))), True)
    eq(f(math.sin(10 / 1.0366), 2), f(math.sin(10 / dv), 2), 'rounded divisor gives the same two-decimal answer')
    shown(n, 'sin 1° = %s' % f(math.sin(math.radians(1)), 4))
    shown(n, 'sin 2° = %s' % f(math.sin(math.radians(2)), 4))
    # word order example
    X1, o1 = order_py(['dog', 'bites', 'man'], False)
    X2, o2 = order_py(['man', 'bites', 'dog'], False)
    eq([f(v, 3) for v in o1[0]], [f(v, 3) for v in o2[2]], 'dog identical without positions')
    close(o1[0][0], o2[2][0], 'dog identical exactly')
    shown(n, '[%s, %s]' % tuple(f(v, 3) for v in o1[0]), True)
    w_dog = softmax([1 / math.sqrt(2), 0, 1 / math.sqrt(2)])
    COUNT[0] += 1
    assert '[%s, %s, %s]' % tuple(f(v, 3) for v in w_dog) in NOTE[n], 'L6 notes should show the dog weights'
    Xp1, op1 = order_py(['dog', 'bites', 'man'], True)
    Xp2, op2 = order_py(['man', 'bites', 'dog'], True)
    print('  dog with positions: %s and %s' % ([f(v, 3) for v in op1[0]], [f(v, 3) for v in op2[2]]))
    shown(n, 'at position 2 it becomes [%s, %s]' % (f(Xp2[2][0], 3), f4m(Xp2[2][1])[:-1]), '[%s, %s]' % (f(Xp2[2][0], 3), f4m(Xp2[2][1])[:-1]))
    eq(f4m(Xp2[2][1])[:-1], '−0.416', 'dog at 2, second number to 3 places')
    eq(f(Xp2[2][1], 3), '-0.416', 'rounding check')
    shown(n, '[%s, %s]' % tuple(f(v, 3) for v in op1[0]), True)
    shown(n, '[%s, %s]' % tuple(f(v, 3) for v in op2[2]), True)
    # learned tables and counts
    eq(512 * 768, 393216, 'BERT position table')
    shown(n, '512 × 768 = 393,216', True)
    eq(1024 * 768, 786432, 'GPT-2 position table')
    shown(n, '1024 × 768 = 786,432', True)
    eq(5 * 6 // 2, 15, 'mask 5 allowed')
    shown(n, '1 + 2 + 3 + 4 + 5 = 15 = 5 × 6 / 2')
    eq(6 * 7 // 2, 21, 'mask 6 allowed')
    eq(36 - 21, 15, 'mask 6 blocked')
    shown(n, '36 − 21 = 15 = 6 × 5 / 2')
    eq(4 * 5 // 2, 10, 'mask 4 allowed')
    shown(n, '4 × 5 / 2 = 10')
    eq(6 * 1 + 6 * 2, 18, 'attention blocks')
    eq(18 * 8, 144, 'heads')
    eq(18 * 4 * 512 ** 2, 18874368, 'attention weights')
    shown(n, '18 × 1,048,576 = 18,874,368', True)
    shown(n, '18 blocks × 8 heads = 144')
    # answer boxes
    answers_count(n, 10)
    answer(n, 0, f(math.sin(2), 4), 'sin 2')
    answer(n, 1, f(math.cos(2), 4), 'cos 2')
    answer(n, 2, f(math.sin(0.02), 2), 'sin 0.02')
    answer(n, 3, f(dv, 4), 'divisor')
    answer(n, 4, f(math.sin(10 / dv), 2), 'PE(10, 2)')
    answer(n, 5, '21', 'allowed')
    answer(n, 6, '15', 'blocked')
    answer(n, 7, '18', 'blocks')
    answer(n, 8, '144', 'heads')
    answer(n, 9, '18874368', 'weights')
    # waves lab defaults: d = 16, pos = 1, k = 3
    a, b, z, o = pe_py(1, 16), pe_py(4, 16), pe_py(3, 16), pe_py(0, 16)
    d1 = sum(x * y for x, y in zip(a, b))
    d0 = sum(x * y for x, y in zip(o, z))
    close(d1, d0, 'relative position: PE(1).PE(4) = PE(0).PE(3)')
    close(d1, sum(math.cos(3 / 10000 ** (2 * i / 16)) for i in range(8)), 'dot product = sum of cosines')
    print('  waves lab default dot %.4f, self %.4f' % (d1, sum(x * x for x in a)))
    # JS cross-checks
    pes = [[random.randint(0, 600), random.choice([2, 4, 8, 16, 64, 512])] for _ in range(80)]
    masks = [[random.choice(['enc', 'dec', 'cross']), random.randint(1, 9), random.randint(1, 9), random.random() < 0.5] for _ in range(80)]
    res = run_js(6, 'console.log(JSON.stringify({pe: %s.map(c => w.L6.pe(...c)), mk: %s.map(c => { const r = w.L6.maskModel(...c); return {rows: r.rows, cols: r.cols, allowed: r.allowed, blocked: r.blocked, cheat: r.cheat, total: r.total}; }), od: [["dog","bites","man"],["man","bites","dog"]].map(s => [w.L6.orderDemo(s, false).out, w.L6.orderDemo(s, true).out]) }));' % (json.dumps(pes), json.dumps(masks)))
    for (pos, d), v in zip(pes, res['pe']):
        for a_, b_ in zip(v, pe_py(pos, d)):
            close(a_, b_, 'L6 JS PE(%d, d=%d)' % (pos, d))
    for c_, r in zip(masks, res['mk']):
        want = mask_py(*c_)
        for k_ in want:
            eq(r[k_], want[k_], 'L6 JS mask %s %s' % (c_, k_))
    for (s_, (o_np, o_p)) in zip([['dog', 'bites', 'man'], ['man', 'bites', 'dog']], res['od']):
        for got, want in zip(o_np + o_p, order_py(s_, False)[1] + order_py(s_, True)[1]):
            for a_, b_ in zip(got, want):
                close(a_, b_, 'L6 JS order demo')


# ================================================================ L7
EPS7 = 1e-5
W1_7 = [[1, -1, 0, 0, 1, 0, -1, 0], [0, 1, 1, 0, -1, 0, 0, 1], [0, 0, -1, 1, 0, 1, 0, 1], [1, 0, 0, -1, 0, 1, 1, 0]]
B1_7 = [0.5, 0, 0.5, 0, 0, 0, 0, -0.5]
TO_7 = [0, 1, 2, 3, 1, 0, 3, 2]


def ln_py(v, g=None, b=None, eps=EPS7):
    m = sum(v) / len(v)
    var = sum((x - m) ** 2 for x in v) / len(v)
    sd = math.sqrt(var + eps)
    return [(g[i] if g else 1) * (x - m) / sd + (b[i] if b else 0) for i, x in enumerate(v)], m, var


def gelu_tanh(x):
    return 0.5 * x * (1 + math.tanh(math.sqrt(2 / math.pi) * (x + 0.044715 * x ** 3)))


def gelu_exact(x):
    return x * 0.5 * (1 + math.erf(x / math.sqrt(2)))


def phi(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def ffn_py(v, act):
    fn = gelu_tanh if act == 'gelu' else (lambda t: max(0.0, t))
    # W2 as a full 8 x 4 matrix, built from TO_7, so the check does not reuse the page's shortcut
    W2 = [[0.5 if k == TO_7[j] else 0.0 for k in range(4)] for j in range(8)]
    h = [sum(v[i] * W1_7[i][j] for i in range(4)) + B1_7[j] for j in range(8)]
    r = [fn(t) for t in h]
    f = [sum(r[j] * W2[j][k] for j in range(8)) for k in range(4)]
    return h, r, f


def block_py(x, a, res, norm, act):
    s1 = [p + q for p, q in zip(x, a)] if res else list(a)
    n1 = list(s1) if norm == 'none' else ln_py(s1)[0]
    h, r, f = ffn_py(n1, act)
    if norm == 'post':
        s2 = [p + q for p, q in zip(n1, f)] if res else list(f)
        out = ln_py(s2)[0]
    else:
        s2 = [p + q for p, q in zip(s1, f)] if res else list(f)
        out = list(s2)
    return dict(s1=s1, n1=n1, h=h, r=r, f=f, s2=s2, out=out)


def v3(v):
    return '[' + ', '.join(('%.3f' % (0 if abs(x) < 5e-4 else x)).replace('-', '−') for x in v) + ']'


def check_l7():
    print('L7 · feed-forward networks, residual connections, layer normalization')
    n = 7
    # FFN parameter counts
    ffn512 = 512 * 2048 + 2048 + 2048 * 512 + 512
    eq(ffn512, 2099712, 'FFN 512/2048')
    shown(n, '512 × 2048 + 2048 + 2048 × 512 + 512 = 2,099,712', True)
    shown(n, '512 × 2048 = 1,048,576')
    ffn768 = 768 * 3072 + 3072 + 3072 * 768 + 768
    eq(768 * 3072, 2359296, 'BERT W1')
    eq(ffn768, 4722432, 'FFN 768/3072')
    shown(n, '768 × 3072 + 3072 + 3072 × 768 + 768 = 2,359,296 + 3,072 + 2,359,296 + 768 = 4,722,432', '4,722,432')
    att = 4 * 512 * 512 + 4 * 512
    eq(att, 1050624, 'attention with biases (L5)')
    lnp = 2 * (512 + 512)
    layer = att + ffn512 + lnp
    eq(layer, 3152384, 'encoder layer')
    shown(n, '1,050,624 + 2,099,712 + 2,048 = 3,152,384', True)
    share = ffn512 / layer
    print('  FFN share of one encoder layer: %.4f' % share)
    eq(round(share * 100), 67, 'FFN share whole percent')
    eq('%.3f' % share, '0.666', 'FFN share to 3 places')
    shown(n, '2,099,712 / 3,152,384 = 0.666')
    eq(512 + 512, 1024, 'one layer norm')
    shown(n, '512 for γ + 512 for β = 1,024')
    # layer norm examples
    y, m, var = ln_py([2, 4, 6, 8], eps=0)
    eq((m, var), (5, 5), 'LN [2,4,6,8] mean and variance')
    shown(n, v3(y), True)
    shown(n, 'σ = √5 = %s' % f(math.sqrt(5), 3))
    y5, m5, var5 = ln_py([1, 2, 3, 6], eps=0)
    eq((m5, var5), (3, 3.5), 'LN [1,2,3,6] mean and variance')
    shown(n, v3(y5), True)
    shown(n, '(6 − 3)/√3.5 = 3/%s = %s' % (f(math.sqrt(3.5), 3), f(y5[3], 3)))
    shown(n, '√3.5 ≈ %s' % f(math.sqrt(3.5), 3))
    y6, m6, var6 = ln_py([3, 3, 5, 5], [2] * 4, [1] * 4, eps=0)
    eq([round(t, 9) for t in y6], [-1, -1, 3, 3], 'LN with gamma 2, beta 1')
    shown(n, 'Output [−1, −1, 3, 3]', '[−1, −1, 3, 3]')
    d10 = ln_py([20, 40, 60, 80], eps=0)[0]
    for a_, b_ in zip(d10, y):
        close(a_, b_, 'layer norm ignores scale')
    eq(f(2 * math.sqrt(5) / math.sqrt(1), 3), '4.472', 'aside')
    eq(f(math.sqrt(20 / 3), 3), '2.582', 'sample sd of [2,4,6,8] (trap)')
    shown(n, 'σ becomes 2.582')
    # activations
    eq(f(phi(-1), 4), '0.1587', 'Phi(-1)')
    eq(f(phi(1), 4), '0.8413', 'Phi(1)')
    eq(f(phi(2), 4), '0.9772', 'Phi(2)')
    shown(n, 'Φ(−1) = 0.1587 and Φ(2) = 0.9772', True)
    shown(n, '1 × 0.8413 = 0.8413')
    eq(f(-1 * 0.1587, 4), '-0.1587', 'GELU(-1) from the table')
    close(gelu_exact(-1), -0.1587, 'GELU(-1) exact', tol=1e-4)
    eq(f(2 * 0.9772, 4), '1.9544', 'GELU(2) from the table')
    close(gelu_exact(2), 1.9545, 'GELU(2) exact', tol=1e-4)
    shown(n, '2 × 0.9772 = 1.9544', True)
    shown(n, 'GELU(−1) = −0.1587', True)
    print('  GELU exact vs tanh: -1 %.5f %.5f, 1 %.5f %.5f, 2 %.5f %.5f' % (gelu_exact(-1), gelu_tanh(-1), gelu_exact(1), gelu_tanh(1), gelu_exact(2), gelu_tanh(2)))
    for t in [i / 10 for i in range(-60, 61)]:
        close(gelu_tanh(t), gelu_exact(t), 'tanh approximation of GELU is close at %.1f' % t, tol=2e-3)
    eq([max(0, t) for t in [-2, 0.5, 3, -0.1]], [0, 0.5, 3, 0], 'ReLU example')
    shown(n, '[0, 0.5, 3, 0]')
    eq([a + b for a, b in zip([1, 0, 2], [0.5, -0.5, 0])], [1.5, -0.5, 2], 'residual example')
    shown(n, '[1.5, −0.5, 2]')
    # deep stacks
    eq(0.5 ** 12, 0.000244140625, '0.5^12')
    shown(n, '0.5¹² ≈ 0.000244', True)
    shown(n, '0.5¹² = 1/4096 ≈ 0.000244')
    eq(2 ** 12, 4096, 'paths')
    shown(n, '2¹² = 4,096', True)
    eq(2 ** 3, 8, 'three-block paths')
    close(math.sqrt(2) ** 12, 64, '(sqrt 2)^12')
    shown(n, '(√2)¹² = 2⁶ = 64', True)
    eq(f(0.9 ** 50, 3), '0.005', 'L3 recall')
    eq(f(0.9 ** 12, 2), '0.28', '0.9^12')
    eq(f(0.9 ** 48, 3), '0.006', '0.9^48')
    shown(n, 'g = 0.9 with L = 12 (0.28, fine), then L = 48 (0.006, vanished)')
    eq(round(1.5 ** 12), 130, '1.5^12')
    COUNT[0] += 1
    assert '1.5¹² ≈ 130' in NOTE[n], 'L7 notes 1.5^12'
    shown(n, '0.9⁵⁰ ≈ 0.005')
    # the scene's block, every number
    B = block_py([1, 3, 2, 2], [1, 1, 4, 6], True, 'post', 'relu')
    for k in ['n1', 'h', 'f', 's2', 'out']:
        print('  scene %s = %s' % (k, v3(B[k])))
    eq(B['s1'], [2, 4, 6, 8], 'x + a')
    shown(n, 'x + a = [2, 4, 6, 8]')
    shown(n, 'Hidden: ' + v3(B['h']))
    eq(sum(1 for t in B['h'] if t < 0), 4, 'four negative hidden numbers')
    shown(n, 'FFN = ' + v3(B['f']))
    shown(n, '%s + %s = %s' % (v3(B['n1']), v3(B['f']), v3(B['s2'])))
    shown(n, 'output ' + v3(B['out']))
    shown(n, '[2, 4, 6, 8] → [−1.342, −0.447, 0.447, 1.342]', True)
    st = B['out']
    close(sum(st) / 4, 0, 'block output mean 0', tol=1e-9)
    # the scaled preset gives the same post-norm output
    Bb = block_py([10, 30, 20, 20], [10, 10, 40, 60], True, 'post', 'relu')
    for a_, b_ in zip(Bb['out'], B['out']):
        close(a_, b_, 'ten times larger preset gives the same output', tol=1e-6)
    # answer boxes
    answers_count(n, 13)
    for i, want in enumerate([c(768 * 3072).replace(',', ''), str(ffn768), str(lnp), str(layer), str(round(share * 100)),
                              f(m5, 0), f(var5, 1), f(y5[3], 2), f(math.sqrt(var6), 0), f(y6[0], 0), f(y6[2], 0),
                              f(-0.1587, 4), f(2 * 0.9772, 2)]):
        answer(n, i, want, 'L7 box')
    # JS cross-checks
    vecs = [[random.randint(-20, 20) / 4 for _ in range(4)] for _ in range(60)] + [[0, 0, 0, 0], [5, 5, 5, 5]]
    opts = [[random.choice([True, False]), random.choice(['post', 'pre', 'none']), random.choice(['relu', 'gelu'])] for _ in range(60)]
    pairs = [[random.choice(vecs), random.choice(vecs)] + o for o in opts]
    stacks = [[random.randint(1, 48), random.randint(1, 15) / 10] for _ in range(40)]
    gel = [i / 7 for i in range(-40, 41)]
    res = run_js(7, 'console.log(JSON.stringify({ln: %s.map(v => w.L7.ln(v).out), bl: %s.map(c => w.L7.block(c[0], c[1], {res: c[2], norm: c[3], act: c[4]})), st: %s.map(c => w.L7.stack(...c)), ge: %s.map(x => w.L7.gelu(x)), pv: ["1, 3, 2, 2", "−1 2 3 4", "1,2,3", "a,b,c,d"].map(s => w.L7.parseVec(s)), out: w.document.getElementById("bl-out").textContent, mean: w.document.getElementById("bl-mean").textContent, plain: w.document.getElementById("dp-plain").textContent, grow: w.document.getElementById("dp-grow").textContent, paths: w.document.getElementById("dp-paths").textContent}));' % (json.dumps(vecs), json.dumps(pairs), json.dumps(stacks), json.dumps(gel)))
    for v, got in zip(vecs, res['ln']):
        for a_, b_ in zip(got, ln_py(v)[0]):
            close(a_, b_, 'L7 JS layer norm %s' % v)
    for (x, a, r_, nm, act), got in zip(pairs, res['bl']):
        want = block_py(x, a, r_, nm, act)
        for k in want:
            for a_, b_ in zip(got[k], want[k]):
                close(a_, b_, 'L7 JS block %s %s %s %s' % (r_, nm, act, k))
    for (L, g), got in zip(stacks, res['st']):
        close(got['plain'], g ** L, 'L7 JS plain gradient')
        eq(got['paths'], 2 ** L, 'L7 JS paths')
        close(got['spread'], math.sqrt(2) ** L, 'L7 JS spread')
        for k in range(1, L + 1):
            close(got['grads'][k - 1], g ** (L - k + 1), 'L7 JS gradient at block %d' % k)
            close(got['grow'][k - 1], math.sqrt(2) ** k, 'L7 JS growth at block %d' % k)
    for x, got in zip(gel, res['ge']):
        close(got, gelu_tanh(x), 'L7 JS GELU %.3f' % x)
    eq(res['pv'], [[1, 3, 2, 2], [-1, 2, 3, 4], None, None], 'L7 JS parse')
    eq(res['out'], 'Output = ' + v3(B['out']), 'L7 lab default output')
    eq(res['mean'], '0.000', 'L7 lab default mean')
    eq(res['plain'], '2.44 × 10⁻⁴', 'L7 stack lab default gradient')
    eq(res['grow'], '64', 'L7 stack lab default spread')
    eq(res['paths'], '4,096', 'L7 stack lab default paths')

# ================================================================ L8
def bpe_py(corpus, k):
    """Plain BPE: words as character lists plus '_', merge the most frequent pair; ties go to the pair seen first."""
    words = [(list(w) + ['_'], fq) for w, fq in corpus]
    rules = []
    for _ in range(k):
        counts, order = {}, []
        for toks, fq in words:
            for i in range(len(toks) - 1):
                p = (toks[i], toks[i + 1])
                if p not in counts:
                    counts[p] = 0
                    order.append(p)
                counts[p] += fq
        if not order:
            break
        best = order[0]
        for p in order:
            if counts[p] > counts[best]:
                best = p
        rules.append((best[0], best[1], counts[best]))
        words = [(merge_py(toks, best[0], best[1]), fq) for toks, fq in words]
    return words, rules


def merge_py(toks, a, b):
    out, i = [], 0
    while i < len(toks):
        if i + 1 < len(toks) and toks[i] == a and toks[i + 1] == b:
            out.append(a + b)
            i += 2
        else:
            out.append(toks[i])
            i += 1
    return out


def seg_py(word, rules):
    toks = list(word) + ['_']
    for a, b, _ in rules:
        toks = merge_py(toks, a, b)
    return toks


def pairs_py(words):
    d = {}
    for toks, fq in words:
        for i in range(len(toks) - 1):
            d[toks[i] + '+' + toks[i + 1]] = d.get(toks[i] + '+' + toks[i + 1], 0) + fq
    return d


def mlm_py(n):
    """BERT's split, rounded half up to whole tokens."""
    chosen = math.floor(0.15 * n + 0.5 + 1e-9)
    mask = math.floor(0.8 * chosen + 0.5 + 1e-9)
    rnd = math.floor(0.1 * chosen + 0.5 + 1e-9)
    return chosen, mask, rnd, chosen - mask - rnd


def check_l8():
    print('L8 · BPE, WordPiece, SentencePiece, MLM, CLM')
    n = 8
    LECT = [('saree', 5), ('sari', 4), ('sarees', 2), ('share', 3)]
    base = len(set(ch for w, _ in LECT for ch in w) | {'_'})
    eq(base, 7, 'starting symbols')
    shown(n, 'starts with 7 symbols (s, a, r, e, i, h, _)')
    # characters versus words
    eq(200 ** 2, 40000, '200 squared')
    eq(40 ** 2, 1600, '40 squared')
    eq(40000 // 1600, 25, 'character cost ratio')
    shown(n, '200² = 40,000 cells instead of 40² = 1,600 , 25 times more')
    in_notes(n, '200² = 40,000 cells against 40² = 1,600, which is 25 times more')
    # first counts
    w0, _ = bpe_py(LECT, 0)
    p0 = pairs_py(w0)
    for k_, v in [('a+r', 14), ('s+a', 11), ('r+e', 10), ('e+_', 8), ('e+e', 7)]:
        eq(p0[k_], v, 'first count ' + k_)
    eq(max(p0.values()), 14, 'top first count')
    eq(sorted(p0.values(), reverse=True)[1], 11, 'second first count')
    shown(n, 'a+r 14, s+a 11, r+e 10, e+_ 8')
    shown(n, 'a+r = 5 + 4 + 2 + 3 = 14, s+a = 5 + 4 + 2 = 11, r+e = 5 + 2 + 3 = 10, e+_ = 5 + 3 = 8, e+e = 5 + 2 = 7', notes='a+r = 5 + 4 + 2 + 3 = 14; s+a = 5 + 4 + 2 = 11; r+e = 5 + 2 + 3 = 10; e+_ = 5 + 3 = 8; e+e = 5 + 2 = 7')
    # merges
    w4, r4 = bpe_py(LECT, 4)
    eq([(a + b, cnt) for a, b, cnt in r4], [('ar', 14), ('sar', 11), ('e_', 8), ('sare', 7)], 'four merges')
    w2, r2 = bpe_py(LECT, 2)
    p2 = pairs_py(w2)
    eq((p2['sar+e'], p2['e+_'], p2['e+e'], p2['sar+i'], p2['i+_']), (7, 8, 7, 4, 4), 'counts after merge 2')
    shown(n, 'Recount: e+_ = 5 + 3 = 8, sar+e = 5 + 2 = 7, e+e = 7, sar+i = 4, i+_ = 4', notes='Recount after merge 2: e+_ = 8, sar+e = 7, e+e = 7, sar+i = 4, i+_ = 4')
    w1, _ = bpe_py(LECT, 1)
    p1 = pairs_py(w1)
    eq((p1['s+ar'], p1['ar+e'], p1['e+_']), (11, 10, 8), 'counts after merge 1')
    shown(n, 'Recount: s+ar 11, ar+e 10, e+_ 8')
    eq(p2['ar+e'], 3, 'ar+e after merge 2 (share only)')
    shown(n, 'after merge 2 the pair ar+e is left with only 3, from share')
    w3, _ = bpe_py(LECT, 3)
    p3 = pairs_py(w3)
    eq(p3['e+e'], 2, 'e+e after merge 3')
    eq(p3['sar+e'], 7, 'sar+e after merge 3')
    eq([' '.join(t) for t, _ in w2], ['sar e e _', 'sar i _', 'sar e e s _', 's h ar e _'], 'corpus after 2 merges')
    shown(n, 'sar e e _ (×5), sar i _ (×4), sar e e s _ (×2), s h ar e _ (×3)', True)
    eq([' '.join(t) for t, _ in w4], ['sare e_', 'sar i _', 'sare e s _', 's h ar e_'], 'corpus after 4 merges')
    shown(n, 'sare e_ (×5), sar i _ (×4), sare e s _ (×2), s h ar e_ (×3)', True)
    eq(base + 2, 9, 'vocabulary after 2')
    eq(base + 4, 11, 'vocabulary after 4')
    eq(base + 5, 12, 'vocabulary after 5')
    shown(n, 'Vocabulary 7 + 2 = 9 symbols')
    shown(n, '7 letters + 4 merges = 11 symbols')
    shown(n, '7 + 5 = 12')
    w5, r5 = bpe_py(LECT, 5)
    eq(r5[4][:2] + (r5[4][2],), ('sare', 'e_', 5), 'merge 5 is sare + e_')
    # new words
    sg1, sg2 = seg_py('sareeee', r4), seg_py('saari', r4)
    eq(sg1, ['sare', 'e', 'e', 'e_'], 'sareeee')
    eq(sg2, ['s', 'a', 'ar', 'i', '_'], 'saari')
    shown(n, 'sare e e e_', True)
    shown(n, 's a ar i _', True)
    # WordPiece counts and scores (no end mark, ## inside words)
    wp = {}
    wpp = {}
    for w, fq in LECT:
        toks = [w[0]] + ['##' + ch for ch in w[1:]]
        for t in toks:
            wp[t] = wp.get(t, 0) + fq
        for i in range(len(toks) - 1):
            wpp[(toks[i], toks[i + 1])] = wpp.get((toks[i], toks[i + 1]), 0) + fq
    eq((wp['##r'], wp['##e'], wp['##s']), (14, 17, 2), 'WordPiece symbol counts')
    eq((wpp[('##r', '##e')], wpp[('##e', '##s')]), (10, 2), 'WordPiece pair counts')
    s_re, s_es = 10 / (14 * 17), 2 / (17 * 2)
    eq(f(s_re, 3), '0.042', 'score ##r ##e')
    eq(f(s_es, 3), '0.059', 'score ##e ##s')
    shown(n, '10/(14 × 17) = 0.042')
    shown(n, '2/(17 × 2) = 0.059')
    shown(n, '10 / (14 × 17) = 10 / 238 = 0.042', True)
    shown(n, '2 / (17 × 2) = 1/17 = 0.059', notes='2 / (17 × 2) = 2 / 34 = 0.059')
    # unigram
    eq(f(0.1 * 0.2, 2), '0.02', 'unigram split')
    shown(n, '0.1 × 0.2 = 0.02, more than 0.01', notes='0.1 × 0.2 = 0.02, which beats 0.01')
    # MLM counts
    for N, want in [(200, (30, 24, 3, 3)), (1000, (150, 120, 15, 15)), (400, (60, 48, 6, 6)), (128, (19, 15, 2, 2))]:
        eq(mlm_py(N), want, 'MLM split of %d' % N)
    shown(n, '0.15 × 200 = 30 chosen; 0.8 × 30 = 24 become [MASK], 3 random, 3 unchanged')
    in_notes(n, 'In 200 tokens: 0.15 × 200 = 30 chosen; 24 [MASK], 3 random, 3 unchanged')
    shown(n, '0.15 × 400 = 60 chosen; 0.8 × 60 = 48 [MASK]')
    shown(n, '0.15 × 1000 = 150')
    shown(n, '0.8 × 150 = 120')
    eq(200 - 30, 170, 'positions with no loss')
    shown(n, 'the other 170 give no loss', notes='the other 170 give no loss')
    eq(round(0.8 * 200), 160, 'the trap number')
    shown(n, '24 of 200 become [MASK], not 160')
    # CLM
    eq(128 - 1, 127, 'CLM 128')
    eq(9 - 1, 8, 'CLM 9 tokens')
    eq(f(0.15 * 128, 1), '19.2', 'MLM 128')
    shown(n, '0.15 × 128 = 19.2, about 19', notes='0.15 × 128 = 19.2, about 19')
    l1, l2 = -math.log(0.62), -math.log(0.05)
    eq(f(l1, 3), '0.478', 'loss 0.62')
    eq(f(l2, 3), '2.996', 'loss 0.05')
    shown(n, '−ln 0.62 = 0.478', True)
    shown(n, '−ln 0.05 = 2.996', True)
    # answer boxes
    answers_count(n, 12)
    for i, want in enumerate(['e_', str(p3['sar+e']), str(len(sg1)), str(len(sg2)), f(s_re, 3), f(s_es, 3),
                              str(mlm_py(1000)[0]), str(mlm_py(1000)[1]), str(mlm_py(1000)[2]), '127', str(mlm_py(128)[0]), f(l1, 3)]):
        answer(n, i, want, 'L8 box')
    # JS cross-checks
    alpha = 'aeirsnt'
    corpora = []
    for _ in range(40):
        ws = {}
        for _ in range(random.randint(1, 6)):
            ws[''.join(random.choice(alpha) for _ in range(random.randint(1, 7)))] = random.randint(1, 9)
        corpora.append([[w, fq] for w, fq in ws.items()])
    corpora.append([list(x) for x in LECT])
    jobs = [[cp, random.randint(0, 12), ''.join(random.choice(alpha) for _ in range(random.randint(1, 8)))] for cp in corpora]
    lens = list(range(10, 2001, 10)) + [128, 9]
    res = run_js(8, 'console.log(JSON.stringify({b: %s.map(j => { const r = w.L8.bpeTrain(j[0], j[1]); return {words: r.words.map(x => x.toks.join(" ")), rules: r.rules.map(p => [p.a, p.b, p.count]), seg: w.L8.segment(j[2], r.rules).join(" ")}; }), m: %s.map(x => w.L8.mlmCounts(x)), pc: w.L8.parseCorpus("Saree:5 sari:4, saree:1 bad:x share"), base: w.L8.baseSymbols(w.L8.LECT), wp: [w.L8.wpScore(10, 14, 17), w.L8.wpScore(2, 17, 2)], nll: [w.L8.nll(0.62), w.L8.nll(0.05)], vocab: w.document.getElementById("bp-vocab").textContent, step: w.document.getElementById("bp-step").textContent, tokens: w.document.getElementById("bp-tokens").textContent, seg: w.document.getElementById("bp-seg").dataset.toks, ch: w.document.getElementById("tw-ch").textContent, mk: w.document.getElementById("tw-mk").textContent, rs: w.document.getElementById("tw-rs").textContent, clm: w.document.getElementById("tw-clm").textContent, after4: (() => { for (let i = 0; i < 4; i++) w.document.getElementById("bp-merge").click(); return [w.document.getElementById("bp-vocab").textContent, w.document.getElementById("bp-tokens").textContent, w.document.getElementById("bp-seg").dataset.toks]; })()}));' % (json.dumps(jobs), json.dumps(lens)))
    for (cp, k, nw), got in zip(jobs, res['b']):
        words, rules = bpe_py([tuple(x) for x in cp], k)
        eq(got['words'], [' '.join(t) for t, _ in words], 'L8 JS BPE words %s k=%d' % (cp, k))
        eq(got['rules'], [list(r_) for r_ in rules], 'L8 JS BPE rules %s k=%d' % (cp, k))
        eq(got['seg'], ' '.join(seg_py(nw, rules)), 'L8 JS segment %s' % nw)
    for N, got in zip(lens, res['m']):
        ch, mk, rd, sm = mlm_py(N)
        eq([got['chosen'], got['mask'], got['random'], got['same'], got['clm']], [ch, mk, rd, sm, N - 1], 'L8 JS MLM counts %d' % N)
    eq(res['pc'], [['saree', 6], ['sari', 4], ['share', 1]], 'L8 JS parse corpus')
    eq(res['base'], 7, 'L8 JS starting symbols')
    close(res['wp'][0], s_re, 'L8 JS WordPiece 1')
    close(res['wp'][1], s_es, 'L8 JS WordPiece 2')
    close(res['nll'][0], l1, 'L8 JS loss 1')
    close(res['nll'][1], l2, 'L8 JS loss 2')
    tok0 = sum(len(t) * fq for t, fq in w0)
    tok4 = sum(len(t) * fq for t, fq in w4)
    eq((res['step'], res['vocab'], res['tokens'], res['seg']), ('0', '7', str(tok0), ' '.join(list('sareeee') + ['_'])), 'L8 BPE lab default')
    eq(res['after4'], ['11', str(tok4), 'sare e e e_'], 'L8 BPE lab after 4 merges')
    print('  lecture corpus tokens: %d at start, %d after 4 merges' % (tok0, tok4))
    eq((res['ch'], res['mk'], res['rs'], res['clm']), ('30', '24', '3 / 3', '199'), 'L8 masking counter default')


CHECKS = {5: check_l5, 6: check_l6, 7: check_l7, 8: check_l8}
for k in WANT:
    if k in CHECKS:
        CHECKS[k]()
print('All %d checks passed.' % COUNT[0])
