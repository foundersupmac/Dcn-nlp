"""Verify every number on Advanced NLP Unit 2 lectures 9 to 12 (scope nlp-l09-12).

1. Recomputes each worked example, answer box, exam answer and lab default with
   independent Python code, and checks that the value is shown on the page
   (and, for key results, in the lecture notes).
2. Checks every answer box: the first accepted answer equals the Python value.
3. Loads each page's JavaScript in jsdom and compares its model functions
   (window.L9 .. window.L12) with the Python versions on many cases.

Run from anywhere:  python3 tools/verify/nlp-l09-12.py [9 10 11 12]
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
random.seed(912)
COUNT = [0]
WANT = [int(a) for a in sys.argv[1:]] or [9, 10, 11, 12]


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
    tmp = tempfile.mkdtemp(prefix='nlp-l09-12-verify-')
    try:
        path = os.path.join(tmp, 'run.js')
        with open(path, 'w') as fh:
            fh.write(HARNESS % {'root': ROOT, 'n': '%02d' % n} + script)
        out = subprocess.run(['node', path], capture_output=True, text=True, env=dict(os.environ, NODE_PATH=NODE_PATH), timeout=120)
        assert out.returncode == 0, out.stderr[-2000:]
        return json.loads(out.stdout.strip().splitlines()[-1])
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ================================================================ L9
def est_py(arch, L, d, V):
    per = 28 if arch == 'encdec' else 12
    blocks = per * L * d * d
    return blocks, V * d, blocks + V * d


def bert_exact(L, d, V, P=512, types=2, ff=4):
    """Exact parameter count of a BERT model with pooler (Hugging Face BertModel)."""
    emb = V * d + P * d + types * d + 2 * d
    layer = 4 * (d * d + d) + 2 * d + (d * ff * d + ff * d) + (ff * d * d + d) + 2 * d
    return emb + L * layer + d * d + d


def check_l9():
    print('L9 · BERT, GPT and T5 families; encoder vs decoder vs encoder-decoder')
    n = 9
    d2 = 768 ** 2
    eq(d2, 589824, '768 squared')
    shown(n, 'd² = 768² = 589,824')
    # Example 1 / plan numbers: BERT-base
    b, e, t = est_py('enc', 12, 768, 30522)
    print('  BERT-base: blocks %s, embeddings %s, total %s (%s)' % (c(b), c(e), c(t), short(t)))
    eq((b, e, t), (84934656, 23440896, 108375552), 'BERT-base estimate')
    shown(n, '12 × 12 × 589,824 = 84,934,656 ≈ 84.9 M')
    shown(n, '30,522 × 768 = 23,440,896 ≈ 23.4 M')
    shown(n, '84,934,656 + 23,440,896 = 108,375,552 ≈ 108 M')
    in_notes(n, '84,934,656 + 23,440,896 = 108,375,552 ≈ 108 M')
    eq(bert_exact(12, 768, 30522), 109482240, 'BERT-base exact count')
    shown(n, '109,482,240', True)
    shown(n, 'about 84.9 M against 23.4 M')
    # Example 2: GPT-2 small
    b, e, t = est_py('dec', 12, 768, 50257)
    eq((e, t), (38597376, 123532032), 'GPT-2 small')
    shown(n, '50,257 × 768 = 38,597,376')
    shown(n, '84,934,656 + 38,597,376 = 123,532,032 ≈ 123.5 M')
    in_notes(n, '123,532,032 ≈ 123.5 M')
    # Example 3: BERT-large
    b, e, t = est_py('enc', 24, 1024, 30522)
    eq((b, e, t), (301989888, 31254528, 333244416), 'BERT-large')
    shown(n, '12 × 24 × 1,048,576 = 301,989,888')
    shown(n, '30,522 × 1024 = 31,254,528')
    shown(n, '301,989,888 + 31,254,528 = 333,244,416 ≈ 333.2 M')
    in_notes(n, '333,244,416 ≈ 333.2 M')
    # Example 4: T5-base
    enc, dec, emb = 12 * 12 * d2, 12 * 16 * d2, 32128 * 768
    eq((enc, dec, emb, enc + dec + emb), (84934656, 113246208, 24674304, 222855168), 'T5-base')
    eq(est_py('encdec', 12, 768, 32128)[2], 222855168, 'T5-base via the 28 d² per layer pair rule')
    shown(n, '12 × 16 × 589,824 = 113,246,208')
    shown(n, '32,128 × 768 = 24,674,304')
    shown(n, '84,934,656 + 113,246,208 + 24,674,304 = 222,855,168 ≈ 223 M')
    shown(n, '≈ 222.9 M', '222,855,168 ≈ 222.9 M')
    # Masks
    for k in (6, 8):
        print('  %d tokens: full %d, causal %d' % (k, k * k, k * (k + 1) // 2))
    eq(sum(range(1, 7)), 21, 'causal 6')
    shown(n, '1 + 2 + 3 + 4 + 5 + 6 = 21 = 6 × 7 / 2')
    shown(n, '6 × 6 = 36')
    eq(8 * 9 // 2, 36, 'causal 8')
    eq(64 - 36, 28, 'blocked 8')
    close(28 / 64, 0.4375, 'blocked fraction')
    shown(n, '28 / 64 = 0.4375 ≈ 44%')
    in_notes(n, '28 of 64 = 0.4375 ≈ 44%')
    # GPT-3
    b, e, t = est_py('dec', 96, 12288, 50257)
    eq((b, e, t), (173946175488, 617558016, 174563733504), 'GPT-3')
    shown(n, 'Blocks 12 × 96 × 12,288² = 173,946,175,488; embeddings 50,257 × 12,288 = 617,558,016; total 174,563,733,504 ≈ 174.6 B')
    in_notes(n, '174,563,733,504 ≈ 174.6 B')
    eq(short(e), '617.6 M', 'GPT-3 embeddings short')
    eq(short(b), '173.9 B', 'GPT-3 blocks short')
    shown(n, 'embeddings (617.6 M, the 0.4% in the insight line) almost vanish next to the blocks (173.9 B)')
    print('  GPT-3 embeddings share %.3f%%' % (100 * e / t))
    eq(f(100 * e / t, 1), '0.4', 'GPT-3 embedding share')
    in_notes(n, 'about 0.4% of the estimate')
    close(175 / 1.5, 116.6667, 'GPT-3 / GPT-2', tol=1e-5)
    shown(n, '175 / 1.5 ≈ 116.7')
    in_notes(n, '175 ÷ 1.5 ≈ 116.7')
    # DistilBERT and six layers
    eq(short(est_py('enc', 6, 768, 30522)[2]), '65.9 M', 'DistilBERT estimate')
    eq(short(est_py('encdec', 12, 768, 30522)[2]), '221.6 M', 'encoder-decoder with V 30522')
    eq(12 * 768 * 768, 7077888, 'per layer 12 d2 at 768')
    # answer boxes in page order
    answers_count(n, 10)
    answer(n, 0, '38597376', 'GPT-2 embeddings')
    answer(n, 1, f(123532032 / 1e6, 1), 'GPT-2 total')
    answer(n, 2, '301989888', 'BERT-large blocks')
    answer(n, 3, f(333244416 / 1e6, 1), 'BERT-large total')
    answer(n, 4, 'encoder-only', 'label reviews')
    answer(n, 5, 'decoder-only', 'continue text')
    answer(n, 6, 'encoder-decoder', 'translate')
    answer(n, 7, '64', 'full mask 8')
    answer(n, 8, '36', 'causal mask 8')
    answer(n, 9, f(174563733504 / 1e9, 1), 'GPT-3 total')
    # JS cross-checks
    cases = [[random.choice(['enc', 'dec', 'encdec']), random.randint(1, 96), random.choice([256, 512, 768, 1024, 2048, 4096, 12288]), random.randint(1, 260000)] for _ in range(150)]
    masks = [[random.randint(1, 600), random.random() < 0.5] for _ in range(100)]
    res = run_js(9, 'console.log(JSON.stringify({e: %s.map(c => w.L9.estimate(...c)), m: %s.map(c => w.L9.maskPairs(...c)), best: w.L9.JOB_BEST, pre: w.L9.PRESETS }));' % (json.dumps(cases), json.dumps(masks)))
    for cs, r in zip(cases, res['e']):
        bb, ee, tt = est_py(*cs)
        eq((r['blocks'], r['emb'], r['total']), (bb, ee, tt), 'L9 JS estimate %s' % cs)
    for (k, causal), r in zip(masks, res['m']):
        eq(r, k * (k + 1) // 2 if causal else k * k, 'L9 JS mask pairs')
    eq(res['best'], ['enc', 'enc', 'dec', 'dec', 'encdec', 'encdec'], 'L9 best fits')
    pre = res['pre']
    eq(pre['bert-base'][:4], ['enc', 12, 768, 30522], 'BERT-base preset')
    eq(pre['bert-large'][:4], ['enc', 24, 1024, 30522], 'BERT-large preset')
    eq(pre['distilbert'][:4], ['enc', 6, 768, 30522], 'DistilBERT preset')
    eq(pre['gpt2'][:4], ['dec', 12, 768, 50257], 'GPT-2 preset')
    eq(pre['t5-base'][:4], ['encdec', 12, 768, 32128], 'T5-base preset')
    eq(pre['gpt3'][:4], ['dec', 96, 12288, 50257], 'GPT-3 preset')


# ================================================================ L10
CHIN = (1.69, 406.4, 410.7, 0.34, 0.28)


def chin_loss(N, D):
    E, A, B, a, b = CHIN
    return E + A / N ** a + B / D ** b


def alt20_py(C):
    N = math.sqrt(C / 120)
    return N, 20 * N, chin_loss(N, 20 * N)


def zone_py(r):
    return 'few' if r < 5 else ('many' if r > 1000 else 'ok')


def ptok_py(x):
    return 1 / (1 + math.exp(-1.5 * (x - 9)))


def sci_py(x, d=2):
    e = math.floor(math.log10(x))
    m = x / 10 ** e
    if float(f(m, d)) >= 10:
        m /= 10
        e += 1
    sup = str.maketrans('-0123456789', '⁻⁰¹²³⁴⁵⁶⁷⁸⁹')
    return f(m, d) + ' × 10' + str(e).translate(sup)


def short_n(x):
    unit, u = (1e12, 'T') if x >= 1e12 else ((1e9, 'B') if x >= 1e9 else (1e6, 'M'))
    v = x / unit
    s = f(v, 0) if v >= 100 else (f(v, 1) if v >= 10 else f(v, 2))
    s = re.sub(r'\.0+$', '', s)
    s = re.sub(r'(\.\d*[1-9])0+$', r'\1', s)
    return s + ' ' + u


def check_l10():
    print('L10 · scaling laws and emergent abilities')
    n = 10
    # Example 1: 6ND for the plan's model
    C = 6 * 7 * 10 ** 9 * 140 * 10 ** 9
    eq(C, 5880 * 10 ** 18, '6ND 7B 140B')
    eq(sci_py(C), '5.88 × 10²¹', 'sci 5.88e21')
    shown(n, '6 × 7×10⁹ × 140×10⁹ = 5,880 × 10¹⁸ = 5.88 × 10²¹ FLOPs', True)
    eq(140 // 7, 20, 'ratio 20')
    secs = C / 10 ** 17
    eq(secs, 58800, 'seconds')
    eq(f(secs / 3600, 1), '16.3', 'hours')
    shown(n, '5.88 × 10²¹ / 10¹⁷ = 58,800 s ≈ 16.3 hours')
    in_notes(n, '58,800 s ≈ 16.3 hours')
    # GPT-3, Chinchilla, Gopher
    g3 = 6 * 175 * 10 ** 9 * 300 * 10 ** 9
    ch = 6 * 70 * 10 ** 9 * 1400 * 10 ** 9
    go = 6 * 280 * 10 ** 9 * 300 * 10 ** 9
    print('  compute: GPT-3 %s, Chinchilla %s, Gopher %s' % (sci_py(g3), sci_py(ch), sci_py(go)))
    eq((sci_py(g3), sci_py(ch), sci_py(go)), ('3.15 × 10²³', '5.88 × 10²³', '5.04 × 10²³'), 'big model compute')
    shown(n, '6 × 175×10⁹ × 300×10⁹ = 315,000 × 10¹⁸ = 3.15 × 10²³ FLOPs')
    shown(n, '6 × 70×10⁹ × 1.4×10¹² = 588 × 10²¹ = 5.88 × 10²³ FLOPs')
    shown(n, '6 × 280×10⁹ × 300×10⁹ = 504,000 × 10¹⁸ = 5.04 × 10²³ FLOPs')
    for s_ in ('3.15 × 10²³ FLOPs', '5.88 × 10²³ FLOPs', '5.04 × 10²³ FLOPs'):
        in_notes(n, s_)
    eq(f(300 / 175, 2), '1.71', 'GPT-3 ratio')
    eq(f(300 / 280, 2), '1.07', 'Gopher ratio')
    shown(n, '300 / 175 = 1.71', True)
    in_notes(n, '1.07 tokens per parameter')
    eq(1400 // 70, 20, 'Chinchilla ratio')
    eq(980 * 6, 5880, 'trap arithmetic')
    shown(n, '7×10⁹ × 140×10⁹ = 980 × 10¹⁸, times 6 is 5.88 × 10²¹')
    assert ch / g3 < 2 and chin_loss(70e9, 1.4e12) < chin_loss(175e9, 300e9)
    assert chin_loss(70e9, 1.4e12) < chin_loss(280e9, 300e9)
    COUNT[0] += 2
    # power law
    r2, r10, half = 2 ** -0.076, 10 ** -0.076, 2 ** (1 / 0.076)
    print('  2^-0.076 = %.4f, 10^-0.076 = %.4f, halve: x%.0f (2^%.2f)' % (r2, r10, half, 1 / 0.076))
    eq((f(r2, 3), f(r10, 3), f(1 / 0.076, 2)), ('0.949', '0.839', '13.16'), 'power law factors')
    eq(int(round(half, -1)), 9140, 'halve the loss')
    eq(f(100 * (1 - r2), 1), '5.1', 'five percent')
    shown(n, '2−0.076 = 0.949', '2^(−0.076) = 0.949')
    shown(n, '10−0.076 = 0.839', '10^(−0.076) = 0.839')
    shown(n, 'k = 21/0.076 = 213.16 ≈ 9,140')
    in_notes(n, '2^(1/0.076) = 2^13.16 ≈ 9,140')
    shown(n, 'The loss falls by about 5.1%')
    # budget to size
    for Cb, Nb in ((1.2e20, 1e9), (1.2e22, 1e10)):
        close(math.sqrt(Cb / 120), Nb, 'N from budget %g' % Cb)
        close(6 * Nb * 20 * Nb, Cb, 'check budget %g' % Cb)
    shown(n, 'N = √(1.2 × 10²² / 120) = √(10²⁰) = 10¹⁰')
    shown(n, '6 × 10⁹ × 2×10¹⁰ = 1.2 × 10²⁰')
    # exact match
    for p_, k_, want in ((0.9, 5, '0.59049'), (0.5, 5, '0.03125'), (0.8, 5, '0.32768')):
        eq(f(p_ ** k_, 5), want, 'p^k')
    shown(n, '0.9⁵ = 0.59049 ≈ 0.59')
    shown(n, '0.5⁵ = 1/32 = 0.03125 ≈ 0.03')
    shown(n, 'p = 0.8 gives 0.33')
    shown(n, '0.9⁵ = 0.590. It starts at 0.5⁵ = 0.031')
    in_notes(n, 'p = 0.8 gives 0.328')
    # losses of the four tokens and perplexity
    P4 = [0.5, 0.1, 0.9, 0.25]
    ls = [-math.log(x) for x in P4]
    eq([f(x, 3) for x in ls], ['0.693', '2.303', '0.105', '1.386'], 'token losses')
    eq(f(sum(ls) / 4, 3), '1.122', 'average loss')
    in_notes(n, 'Average 1.122 nats per token')
    shown(n, '−ln 0.5 = 0.693')
    eq(f(math.exp(2), 2), '7.39', 'perplexity of 2')
    shown(n, 'e² ≈ 7.39', True)
    # answer boxes
    answers_count(n, 9)
    answer(n, 0, '3.15e23', 'GPT-3 compute')
    answer(n, 1, f(300 / 175, 2), 'GPT-3 ratio')
    answer(n, 2, '5.88e23', 'Chinchilla compute')
    answer(n, 3, '5.04e23', 'Gopher compute')
    answer(n, 4, '20', 'Chinchilla ratio')
    answer(n, 5, '1', 'N in billions')
    answer(n, 6, '20', 'D in billions')
    answer(n, 7, f(0.9 ** 5, 2), 'exact at 0.9')
    answer(n, 8, f(0.5 ** 5, 2), 'exact at 0.5')
    eq(float('3.15e23'), float(g3), 'answer 1 value')
    eq(float('5.88e23'), float(ch), 'answer 3 value')
    eq(float('5.04e23'), float(go), 'answer 4 value')
    # scaling lab values shown by the tests
    labs = {'plan': (7e9, 140e9), 'gpt3': (175e9, 300e9), 'gopher': (280e9, 300e9), 'chinchilla': (70e9, 1.4e12), 'small': (1e9, 20e9)}
    for k_, (N_, D_) in labs.items():
        a = alt20_py(6 * N_ * D_)
        print('  lab %-10s loss %.3f, C %s, r %.2f, zone %s, 20-rule %s on %s loss %.3f' % (k_, chin_loss(N_, D_), sci_py(6 * N_ * D_), D_ / N_, zone_py(D_ / N_), short_n(a[0]), short_n(a[1]), a[2]))
    eq(f(chin_loss(7e9, 140e9), 3), '2.184', 'lab plan loss')
    eq(f(chin_loss(175e9, 300e9), 3), '2.002', 'lab GPT-3 loss')
    eq(f(chin_loss(280e9, 300e9), 3), '1.993', 'lab Gopher loss')
    eq(f(chin_loss(70e9, 1.4e12), 3), '1.937', 'lab Chinchilla loss')
    eq(f(chin_loss(1e9, 20e9), 3), '2.580', 'lab small loss')
    a = alt20_py(g3)
    eq((short_n(a[0]), short_n(a[1])), ('51.2 B', '1.02 T'), 'GPT-3 budget at 20 per parameter')
    assert a[2] < chin_loss(175e9, 300e9)
    COUNT[0] += 1
    # the red verdicts promise that the 20 rule does better: check over the whole slider grid
    bad = 0
    for vn in range(70, 121):
        for vd in range(90, 136):
            N_, D_ = 10 ** (vn / 10), 10 ** (vd / 10)
            z = zone_py(D_ / N_)
            if z != 'ok':
                COUNT[0] += 1
                if not alt20_py(6 * N_ * D_)[2] < chin_loss(N_, D_):
                    bad += 1
    eq(bad, 0, 'every red point is beaten by the 20 rule at the same compute')
    # metric lab
    eq((f(ptok_py(9), 3), f(ptok_py(9) ** 5, 3)), ('0.500', '0.031'), 'metric lab at 1 B')
    eq((f(ptok_py(10), 3), f(ptok_py(10) ** 5, 3)), ('0.818', '0.365'), 'metric lab at 10 B')
    in_js(n, '1 / (1 + Math.exp(-1.5 * (x - 9)))')
    shown(n, 'p = 1 / (1 + e−1.5(log₁₀N − 9))')
    # JS cross-checks
    cases = [[10 ** random.uniform(7, 12), 10 ** random.uniform(9, 13.5)] for _ in range(200)]
    xs = [random.uniform(7, 12) for _ in range(100)]
    res = run_js(10, 'console.log(JSON.stringify({c: %s.map(([N, D]) => [w.L10.loss(N, D), w.L10.compute(N, D), w.L10.alt20(w.L10.compute(N, D)), w.L10.zone(D / N)]), p: %s.map(x => [w.L10.pTok(x), w.L10.exact(w.L10.pTok(x), 5), w.L10.xForP(w.L10.pTok(x))]), pr: [w.L10.powerRatio(2, 0.076), w.L10.powerRatio(10, 0.076)], pre: w.L10.PRE }));' % (json.dumps(cases), json.dumps(xs)))
    for (N_, D_), (l_, c_, al, z_) in zip(cases, res['c']):
        close(l_, chin_loss(N_, D_), 'L10 JS loss')
        close(c_, 6 * N_ * D_, 'L10 JS compute')
        an, ad, all_ = alt20_py(6 * N_ * D_)
        close(al['N'], an, 'L10 JS alt N')
        close(al['D'], ad, 'L10 JS alt D')
        close(al['L'], all_, 'L10 JS alt loss')
        eq(z_, zone_py(D_ / N_), 'L10 JS zone')
    for x_, (p_, e_, xb) in zip(xs, res['p']):
        close(p_, ptok_py(x_), 'L10 JS p')
        close(e_, ptok_py(x_) ** 5, 'L10 JS exact')
        close(xb, x_, 'L10 JS inverse', tol=1e-7)
    close(res['pr'][0], r2, 'L10 JS power ratio 2')
    close(res['pr'][1], r10, 'L10 JS power ratio 10')
    eq(res['pre'], {k_: [v[0], v[1]] for k_, v in labs.items()}, 'L10 presets')


# ================================================================ L11
def share_py(p, mode):
    if mode == 'greedy':
        return 1.0 if p > 0.5 else 0.0 if p < 0.5 else 0.5
    T = {'t05': 0.5, 't1': 1.0, 't2': 2.0}[mode]
    if p <= 0:
        return 0.0
    if p >= 1:
        return 1.0
    a, b = p ** (1 / T), (1 - p) ** (1 / T)
    return a / (a + b)


def pc(x, d=1):
    return f(100 * x, d) + '%'


def check_l11():
    print('L11 · bias and hallucination')
    n = 11
    # Example 1: answer-level rates
    r1, r2 = 7 / 50, 2 / 50
    eq((pc(r1, 0), pc(r2, 0)), ('14%', '4%'), 'plain and grounded rates')
    rel = (14 - 4) / 14
    eq(pc(rel), '71.4%', 'relative fall')
    for s in ['7 / 50 = 0.14 = 14%', '2 / 50 = 0.04 = 4%', '10 / 14 = 71.4%']:
        shown(n, s)
    for s in ['7 ÷ 50 = 0.14 = 14%', '2 ÷ 50 = 0.04 = 4%', '10 ÷ 14 = 0.714 = 71.4%', '14 − 4 = 10 percentage points']:
        in_notes(n, s)
    # Example 2: claim level
    eq(pc(12 / 80, 0), '15%', 'claim-level rate')
    eq(12 - 5, 7, 'extrinsic claims')
    answer(n, 0, '15', 'claim-level rate')
    answer(n, 1, '7', 'extrinsic claims')
    shown(n, '12 / 80 = 0.15 = 15%', '12 ÷ 80 = 0.15 = 15%')
    in_notes(n, '12 − 5 = 7')
    # Example 3
    eq((pc(18 / 200, 0), pc(6 / 200, 0)), ('9%', '3%'), 'example 3 rates')
    eq(pc((0.09 - 0.03) / 0.09), '66.7%', 'example 3 relative fall')
    answer(n, 2, '9', 'example 3 plain')
    answer(n, 3, '3', 'example 3 grounded')
    answer(n, 4, '66.7', 'example 3 relative')
    shown(n, '(9 − 3) / 9 = 6 / 9 = 0.667 = 66.7%')
    in_notes(n, '(9 − 3) ÷ 9 = 6 ÷ 9 = 66.7%')
    # Example 4: decoding
    eq(share_py(0.7, 'greedy'), 1.0, 'greedy at 0.7')
    close(share_py(0.7, 't1'), 0.7, 'T 1 at 0.7')
    close(share_py(0.7, 't05'), 0.49 / 0.58, 'T 0.5 at 0.7')
    eq(f(0.7 ** 2, 2) + ' ' + f(0.3 ** 2, 2) + ' ' + f(0.7 ** 2 + 0.3 ** 2, 2), '0.49 0.09 0.58', 'squares')
    eq(f(share_py(0.7, 't05'), 3), '0.845', 'T 0.5 share 3 dp')
    eq(pc(share_py(0.7, 't05')), '84.5%', 'T 0.5 share percent')
    eq(pc(share_py(0.7, 't2')), '60.4%', 'T 2 share percent')
    shown(n, '0.49 / (0.49 + 0.09) = 0.845', '0.49 ÷ (0.49 + 0.09) = 0.49 ÷ 0.58 = 0.845 = 84.5%')
    shown(n, '0.49 / 0.58 = 0.845')
    in_notes(n, 'about 60.4%')
    # Example 5: counterfactual audit
    eq((pc(34 / 50, 0), pc(46 / 50, 0)), ('68%', '92%'), 'audit accuracies')
    eq(92 - 68, 24, 'audit gap')
    answer(n, 5, '68', 'Hinglish accuracy')
    answer(n, 6, '24', 'gap')
    shown(n, '34 / 50 = 0.68 = 68%', '34 ÷ 50 = 68%')
    shown(n, '92 − 68 = 24 percentage points', '92 − 68 = 24 percentage points')
    # Example 6
    eq(share_py(0.6, 'greedy'), 1.0, 'greedy at 0.6')
    eq((f(0.36 / 0.52, 3), pc(share_py(0.6, 't05'))), ('0.692', '69.2%'), 'T 0.5 at 0.6')
    answer(n, 7, '100', 'greedy at 0.6')
    answer(n, 8, '69.2', 'T 0.5 at 0.6')
    answers_count(n, 9)
    shown(n, '0.36 / 0.52 = 0.692 = 69.2%', '0.36 ÷ 0.52 = 0.692 = 69.2%')
    # fact checker: counts, rates and the guess card (two supported)
    res = run_js(11, 'console.log(JSON.stringify({p: w.L11.counts("plain"), g: w.L11.counts("grounded"), cl: w.L11.CLAIMS, s: [0, 0.01, 0.25, 0.49, 0.5, 0.51, 0.6, 0.7, 0.9, 1].map(p => ["greedy", "t05", "t1", "t2"].map(m => w.L11.outShare(p, m))), r: [w.L11.rate(7, 50), w.L11.rate(2, 50)] }));')
    eq(res['p'], {'sup': 2, 'con': 2, 'ext': 1}, 'plain claim counts')
    eq(res['g'], {'sup': 4, 'con': 0, 'ext': 1}, 'grounded claim counts')
    eq((pc(3 / 5, 0), pc(1 / 5, 0)), ('60%', '20%'), 'claim-level rates in the lab')
    in_notes(n, '3 ÷ 5 = 60% of claims')
    in_notes(n, '1 ÷ 5 = 20% of claims')
    shown(n, 'Two: the tag rule and the refund time')
    for mode in ('plain', 'grounded'):
        for cl in res['cl'][mode]:
            eq(cl['k'] in ('sup', 'con', 'ext'), True, 'claim kind')
            eq(cl['r'] == 0, cl['k'] == 'ext', 'extrinsic claims cite no policy line')
    sup_plain = [cl['r'] for cl in res['cl']['plain'] if cl['k'] == 'sup']
    eq(sorted(sup_plain), [2, 3], 'plain supported claims are the tag rule (2) and refund time (3)')
    for p_, row in zip([0, 0.01, 0.25, 0.49, 0.5, 0.51, 0.6, 0.7, 0.9, 1], res['s']):
        for m, v in zip(['greedy', 't05', 't1', 't2'], row):
            close(v, share_py(p_, m), 'L11 JS share p=%s %s' % (p_, m))
    close(res['r'][0], 0.14, 'L11 JS rate')
    close(res['r'][1], 0.04, 'L11 JS rate')
    # amplification never shrinks the lean for T < 1 and never grows it for T > 1
    for k in range(1, 100):
        p_ = k / 100
        COUNT[0] += 1
        assert abs(share_py(p_, 't05') - 0.5) >= abs(p_ - 0.5) - 1e-12 and abs(share_py(p_, 't2') - 0.5) <= abs(p_ - 0.5) + 1e-12
    in_js(n, 'return a / (a + b);')
    print('  rates: 7/50 = %s, 2/50 = %s, relative fall %s; claims 12/80 = %s' % (pc(r1, 0), pc(r2, 0), pc(rel), pc(12 / 80, 0)))
    for p_ in (0.6, 0.7):
        print('  data share %.1f: greedy %s, T=0.5 %s, T=1 %s, T=2 %s' % (p_, pc(share_py(p_, 'greedy')), pc(share_py(p_, 't05')), pc(share_py(p_, 't1')), pc(share_py(p_, 't2'))))
    print('  fact checker: plain %s, grounded %s' % (res['p'], res['g']))


# ================================================================ L12
def head_py(d, k):
    return d * k + k


def bert_layer(d, ff=4):
    return 4 * (d * d + d) + 2 * d + (d * ff * d + ff * d) + (ff * d * d + d) + 2 * d


def check_l12():
    print('L12 · fine-tuning, instruction tuning, RLHF')
    n = 12
    import math
    base = bert_exact(12, 768, 30522)
    eq(base, 109482240, 'BERT-base total (as in L9)')
    lay = bert_layer(768)
    eq(lay, 7087872, 'BERT-base layer')
    emb = 30522 * 768 + 512 * 768 + 2 * 768 + 2 * 768
    eq(emb, 23837184, 'BERT-base embeddings')
    eq(emb + 12 * lay + 768 * 768 + 768, base, 'BERT-base parts add up')
    # DistilBERT and BERT-large as the lab defines them
    distil = 30522 * 768 + 512 * 768 + 2 * 768 + 6 * lay
    eq(distil, 66362880, 'DistilBERT total')
    large = bert_exact(24, 1024, 30522)
    eq(large, 335141888, 'BERT-large total')
    lemb = 30522 * 1024 + 512 * 1024 + 2 * 1024 + 2 * 1024
    eq(lemb + 24 * bert_layer(1024) + 1024 * 1024 + 1024, large, 'BERT-large parts add up')
    dec = 32000 * 4096 + 32 * 12 * 4096 * 4096
    eq(dec, 6573522944, '7 B-class estimate')
    # Example 1
    h2 = head_py(768, 2)
    eq(h2, 1538, 'head 768 x 2')
    eq(base + h2, 109483778, 'full trainable')
    eq(f(100 * h2 / (base + h2), 4), '0.0014', 'feature extraction share')
    for s in ['768 × 2 + 2 = 1,538', '109,482,240 + 1,538 = 109,483,778', '1,538 / 109,483,778 = 0.0014%']:
        shown(n, s)
    in_notes(n, '768 × 2 + 2 = 1,538')
    in_notes(n, '109,482,240 + 1,538 = 109,483,778')
    in_notes(n, '1,538 ÷ 109,483,778 = 0.0014%')
    # Example 2
    eq((head_py(768, 4), head_py(1024, 4)), (3076, 4100), 'four-class heads')
    answer(n, 0, '3076', 'four-class head on BERT-base')
    answer(n, 1, '4100', 'four-class head on BERT-large')
    shown(n, '768 × 4 + 4 = 3,072 + 4 = 3,076', True)
    shown(n, '1024 × 4 + 4 = 4,096 + 4 = 4,100', True)
    # Example 3
    t2 = 2 * lay + h2
    eq(t2, 14177282, 'top 2 trainable')
    eq(f(100 * t2 / (base + h2), 1), '12.9', 'top 2 share')
    answer(n, 2, '14177282', 'top 2 trainable')
    answer(n, 3, '12.9', 'top 2 share')
    shown(n, '2 × 7,087,872 + 1,538 = 14,175,744 + 1,538 = 14,177,282', True)
    shown(n, '0.1295', True)
    # Example 4 and 5: memory
    eq(7e9 * 16 / 1e9, 112.0, '7 B full memory')
    eq(7e9 * 4 / 1e9, 28.0, '7 B frozen memory')
    eq(f(109.5e6 * 16 / 1e9, 2), '1.75', 'BERT-base memory')
    eq(f(1.3e9 * 16 / 1e9, 1), '20.8', '1.3 B memory')
    answer(n, 4, '1.75', 'BERT-base memory')
    answer(n, 5, '20.8', '1.3 B memory')
    shown(n, '7 × 10⁹ × 16 = 112 GB', '7 × 10⁹ × 16 = 112 GB')
    shown(n, '7 × 10⁹ × 4 = 28 GB', '7 × 10⁹ × 4 = 28 GB')
    shown(n, '1.3 × 10⁹ × 16 = 20.8', '1.3 × 10⁹ × 16 = 20.8 GB')
    # Example 6: reward loss and KL crossover
    sg = 1 / (1 + math.exp(-1.5))
    eq((f(math.exp(-1.5), 4), f(1 + math.exp(-1.5), 4), f(sg, 3), f(-math.log(sg), 3)), ('0.2231', '1.2231', '0.818', '0.201'), 'sigma and loss')
    eq(f(-math.log(1 / (1 + math.exp(1.5))), 3), '1.701', 'loss with the margin reversed')
    eq(f(math.log(2), 3), '0.693', 'loss at zero margin')
    beta = (2.6 - 2.0) / (6.0 - 1.0)
    close(beta, 0.12, 'crossover beta')
    eq((f(2.0 - 0.2 * 1.0, 1), f(2.6 - 0.2 * 6.0, 1)), ('1.8', '1.4'), 'objectives at beta 0.2')
    answer(n, 6, '0.818', 'sigma')
    answer(n, 7, '0.201', 'reward loss')
    answer(n, 8, '0.12', 'crossover beta')
    answers_count(n, 9)
    shown(n, 'σ(1.5) = 0.818, loss = 0.201')
    shown(n, '5β = 0.6, β = 0.12', '5β = 0.6 and β = 0.12')
    in_notes(n, '1 ÷ 1.2231 = 0.818')
    in_notes(n, 'the loss is 1.701')
    # Exam numerical: 5 classes
    eq((head_py(768, 5), base + head_py(768, 5)), (3845, 109486085), 'five-class head')
    shown(n, '768 × 5 + 5 = 3,845', True)
    shown(n, '109,482,240 + 3,845 = 109,486,085', True)
    # JS cross-checks: plan() for every model, k and preset, plus random subsets
    res = run_js(12, r'''
const L = w.L12, out = {tot: {}, plans: [], s: [], win: []};
for (const key of Object.keys(L.MODELS)) {
  const m = L.MODELS[key]; out.tot[key] = [L.total(m), m.d, m.L, m.emb, m.layer, m.pool];
  const ids = L.rows(m).map(r => r[0]);
  for (const k of [2, 4, 5]) {
    const sets = [[], ids, ['L' + m.L, 'L' + (m.L - 1)]];
    for (let t = 0; t < 20; t++) sets.push(ids.filter((_, i) => ((i * 7 + t * 13) % 5) < 2));
    for (const s of sets) { const p = L.plan(key, k, new Set(s)); out.plans.push([key, k, s, p.trainable, p.all, p.mem, p.head]); }
  }
}
for (let x = -30; x <= 30; x++) out.s.push([x / 10, L.sigma(x / 10), L.rmLoss(x / 10)]);
for (let b = 0; b <= 50; b++) out.win.push([b / 100, L.winner(b / 100)]);
console.log(JSON.stringify(out));
''')
    sizes = {'base': (12, 768, emb, lay, 768 * 768 + 768), 'distil': (6, 768, 30522 * 768 + 512 * 768 + 2 * 768, lay, 0),
             'large': (24, 1024, lemb, bert_layer(1024), 1024 * 1024 + 1024), 'dec7': (32, 4096, 32000 * 4096, 12 * 4096 * 4096, 0)}
    for key, (L_, d_, e_, l_, p_) in sizes.items():
        eq(res['tot'][key], [e_ + L_ * l_ + p_, d_, L_, e_, l_, p_], 'L12 JS model %s' % key)
    for key, k, s, tr, al, mem, hd in res['plans']:
        L_, d_, e_, l_, p_ = sizes[key]
        size = {'emb': e_, 'pool': p_}
        tb = sum(size.get(r, l_) for r in s)
        tot = e_ + L_ * l_ + p_
        eq(hd, head_py(d_, k), 'L12 JS head')
        eq(tr, tb + head_py(d_, k), 'L12 JS trainable %s' % key)
        eq(al, tot + head_py(d_, k), 'L12 JS all')
        eq(mem, 4 * (tot - tb) + 16 * (tb + head_py(d_, k)), 'L12 JS memory')
    for x, s_, l_ in res['s']:
        close(s_, 1 / (1 + math.exp(-x)), 'L12 JS sigma')
        close(l_, -math.log(1 / (1 + math.exp(-x))), 'L12 JS loss')
    for b, w_ in res['win']:
        sc = {'one': 2.0 - b * 1.0, 'essay': 2.6 - b * 6.0, 'curt': 0.8 - b * 0.5}
        best = max(sc.values())
        top = [k_ for k_, v in sc.items() if abs(v - best) < 1e-9]
        eq(w_, 'tie' if len(top) > 1 else top[0], 'L12 JS winner at beta %s' % b)
    # lab figures quoted in the notes and talking points
    eq(f((4 * 6573522944 + 16 * head_py(4096, 2)) / 1e9, 1), '26.3', '7 B-class frozen memory')
    eq(f(16 * (6573522944 + head_py(4096, 2)) / 1e9, 1), '105.2', '7 B-class full memory')
    shown(n, '26.3 GB')
    for key, (L_, d_, e_, l_, p_) in sizes.items():
        tot = e_ + L_ * l_ + p_
        print('  %-7s total %s, head k=2 %s, FE memory %.2f GB, full memory %.2f GB' % (key, c(tot), c(head_py(d_, 2)), (4 * tot + 16 * head_py(d_, 2)) / 1e9, 16 * (tot + head_py(d_, 2)) / 1e9))
    print('  reward loss at margin 1.5: sigma %s, loss %s; KL crossover beta %.2f' % (f(sg, 3), f(-math.log(sg), 3), beta))


CHECKS = {9: check_l9, 10: check_l10, 11: check_l11, 12: check_l12}
for k in WANT:
    if k in CHECKS and k in PAGES:
        CHECKS[k]()
print('All %d checks passed.' % COUNT[0])
