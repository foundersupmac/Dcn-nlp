#!/usr/bin/env python3
"""Recompute every number on Advanced NLP lectures 1 to 4 (pages and notes).

Each case prints the value, asserts it, and checks that the text shown on the
page (and in the notes) is really there. Run:  python3 tools/verify/nlp-l01-04.py
"""
import math
import os
from fractions import Fraction as F

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PAGES = {n: open(os.path.join(ROOT, 'nlp', 'unit-1', 'lecture-%02d.html' % n), encoding='utf8').read()
         for n in range(1, 5) if os.path.exists(os.path.join(ROOT, 'nlp', 'unit-1', 'lecture-%02d.html' % n))}
JS = {n: open(os.path.join(ROOT, 'nlp', 'unit-1', 'lecture-%02d.js' % n), encoding='utf8').read()
      for n in range(1, 5) if os.path.exists(os.path.join(ROOT, 'nlp', 'unit-1', 'lecture-%02d.js' % n))}
NOTES = {n: open(os.path.join(ROOT, 'notes', 'src', 'nlp', 'L%02d.md' % n), encoding='utf8').read()
         for n in range(1, 5) if os.path.exists(os.path.join(ROOT, 'notes', 'src', 'nlp', 'L%02d.md' % n))}
count = 0


def case(name, value, expect, tol=None):
    global count
    if tol is None:
        good = value == expect
    else:
        good = abs(value - expect) <= tol
    print('%-58s %-22s expect %s' % (name, value, expect))
    assert good, name
    count += 1


def shown(n, *texts, notes=True):
    """Each text must appear on page n (html or js) and, if notes exist and notes=True, in the notes."""
    global count
    src = PAGES.get(n, '') + JS.get(n, '')
    for t in texts:
        assert t in src, 'L%d page should show %r' % (n, t)
        if notes and n in NOTES:
            assert t in NOTES[n], 'L%d notes should show %r' % (n, t)
        count += 1


def r(x, d):
    return round(x + 1e-12, d)


# ---------------------------------------------------------------- L1
def bigram_model(sents):
    c1, c2, types = {}, {}, []
    for s in sents:
        t = s.lower().split()
        for w in t:
            if w not in types:
                types.append(w)
        seq = ['<s>'] + t + ['</s>']
        for a, b in zip(seq, seq[1:]):
            c1[a] = c1.get(a, 0) + 1
            c2[(a, b)] = c2.get((a, b), 0) + 1
    return c1, c2, types


def p_bigram(c1, c2, V, a, b, add1):
    c = c2.get((a, b), 0)
    return F(c + 1, c1.get(a, 0) + V) if add1 else F(c, c1.get(a, 0))


def sent_p(c1, c2, V, s, add1):
    seq = ['<s>'] + s.lower().split() + ['</s>']
    p = F(1)
    for a, b in zip(seq, seq[1:]):
        p *= p_bigram(c1, c2, V, a, b, add1)
    return p, len(seq) - 1


def cos(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


def lecture1():
    print('\n== L1 Why counting words is not enough')
    corpus = ['I like tea', 'I like coffee', 'you like tea']
    c1, c2, types = bigram_model(corpus)
    V = len(types) + 1
    case('V = word types + </s>', V, 6)
    case('P(like | I)', p_bigram(c1, c2, V, 'i', 'like', False), F(1))
    case('P(tea | like)', p_bigram(c1, c2, V, 'like', 'tea', False), F(2, 3))
    case('P(coffee | like)', p_bigram(c1, c2, V, 'like', 'coffee', False), F(1, 3))
    case('P(I | <s>)', p_bigram(c1, c2, V, '<s>', 'i', False), F(2, 3))
    p, n = sent_p(c1, c2, V, 'I like tea', False)
    case('P(<s> I like tea </s>)', p, F(4, 9))
    case('  as decimal', r(float(p), 3), 0.444)
    case('P(<s> you like tea </s>)', sent_p(c1, c2, V, 'you like tea', False)[0], F(2, 9))
    case('P(<s> you like coffee </s>)', sent_p(c1, c2, V, 'you like coffee', False)[0], F(1, 9))
    case('P(<s> I like coffee </s>)', sent_p(c1, c2, V, 'I like coffee', False)[0], F(2, 9))
    case('four sentences sum to 1', F(4, 9) + F(2, 9) + F(2, 9) + F(1, 9), F(1))
    case('P(I like you), MLE', sent_p(c1, c2, V, 'I like you', False)[0], F(0))
    rows = ['<s>'] + types
    cols = types + ['</s>']
    zeros = sum(1 for a in rows for b in cols if c2.get((a, b), 0) == 0)
    case('zero cells in 6 x 6 table', zeros, 28)
    case('seen pairs', len(rows) * len(cols) - zeros, 8)
    case('add-one P(you | like)', p_bigram(c1, c2, V, 'like', 'you', True), F(1, 9))
    case('add-one P(tea | like)', p_bigram(c1, c2, V, 'like', 'tea', True), F(3, 9))
    case('add-one P(like | I)', p_bigram(c1, c2, V, 'i', 'like', True), F(3, 8))
    case('add-one P(</s> | you)', p_bigram(c1, c2, V, 'you', '</s>', True), F(1, 7))
    pa, _ = sent_p(c1, c2, V, 'I like you', True)
    case('add-one P(I like you)', pa, F(9, 4536))
    case('  = 1/504', pa, F(1, 504))
    case('  decimal (3 s.f.)', float('%.3g' % float(pa)), 0.00198)
    case('N for I like tea', n, 4)
    case('perplexity MLE (4/9)^(-1/4)', r(float(p) ** (-1 / 4), 2), 1.22)
    pt, _ = sent_p(c1, c2, V, 'I like tea', True)
    case('add-one P(I like tea)', pt, F(1, 64))
    case('perplexity add-one (1/64)^(-1/4)', r(float(pt) ** (-1 / 4), 2), 2.83)
    case('uniform 6-way perplexity', r(((1 / 6) ** 5) ** (-1 / 5), 6), 6.0)
    case('V = 10,000 bigrams', 10000 ** 2, 10 ** 8)
    case('V = 10,000 trigrams', 10000 ** 3, 10 ** 12)
    case('V = 5,000 bigrams', 5000 ** 2, 25000000)
    case('zeros, 20 words of 10,000', 10000 - 20, 9980)
    case('  percent', 100 * 9980 / 10000, 99.8)
    case('zeros, 25 words of 20,000', 20000 - 25, 19975)
    case('  percent', r(100 * 19975 / 20000, 3), 99.875)
    case('cos([2,1,1],[1,0,1])', r(cos([2, 1, 1], [1, 0, 1]), 3), 0.866)
    case('cos([2,1,1,1],[0,1,0,0])', r(cos([2, 1, 1, 1], [0, 1, 0, 0]), 3), 0.378)
    case('reordered sentence cosine', r(cos([1] * 6, [1] * 6), 6), 1.0)
    case('shaker default zeros (6 types)', 10000 - 6, 9994)
    shown(1, '4/9', '0.444', '2/9', '1/9', '0.00198', '1.22', '2.83', '10¹²', '0.866', '9,980', '99.8%')
    shown(1, '28 of the 36', '0.38', '19,975', '99.88', '25,000,000', '1/504', '9/4536', notes=False)


# ---------------------------------------------------------------- L2
def sig(x):
    return 1 / (1 + math.exp(-x))


def lecture2():
    print('\n== L2 Words as points in space: embeddings')
    case('cos([2,1,0],[1,1,1]) = 3/sqrt(15)', r(cos([2, 1, 0], [1, 1, 1]), 3), 0.775)
    case('  exact form', r(3 / math.sqrt(15), 6), r(cos([2, 1, 0], [1, 1, 1]), 6))
    co = {'saree': [4, 3, 3, 0, 0], 'sari': [3, 2, 2, 0, 0], 'lehenga': [1, 4, 2, 0, 0], 'invoice': [0, 0, 0, 3, 4]}
    case('co-occurrence cos(saree, sari)', r(cos(co['saree'], co['sari']), 3), 0.998)
    case('co-occurrence saree . lehenga', sum(a * b for a, b in zip(co['saree'], co['lehenga'])), 22)
    case('co-occurrence cos(saree, lehenga)', r(cos(co['saree'], co['lehenga']), 3), 0.823)
    case('co-occurrence cos(saree, invoice)', cos(co['saree'], co['invoice']), 0.0)
    case('|saree|^2 = 34, |lehenga|^2 = 21', (sum(x * x for x in co['saree']), sum(x * x for x in co['lehenga'])), (34, 21))
    case('one-hot cosine', cos([1, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0]), 0.0)
    case('cos([3,4],[4,3])', r(cos([3, 4], [4, 3]), 2), 0.96)
    store = {'saree': [4, 3], 'sari': [4.2, 2.7], 'lehenga': [3, 4], 'kurta': [2.4, 4.4],
             'invoice': [3.5, -3], 'payment': [4.2, -2.2], 'refund': [2.2, -3.8]}
    case('map cos(saree, sari)', r(cos(store['saree'], store['sari']), 3), 0.997)
    case('map cos(saree, invoice)', r(cos(store['saree'], store['invoice']), 3), 0.217)
    case('map nearest to lehenga is kurta', r(cos(store['lehenga'], store['kurta']), 3), 0.99)
    an = {'man': [1, 1], 'woman': [1, 3], 'king': [4, 1], 'queen': [4, 3], 'prince': [3.5, 1.2]}
    res = [an['king'][k] - an['man'][k] + an['woman'][k] for k in range(2)]
    case('king - man + woman', res, [4, 3])
    case('cos(result, queen)', r(cos(res, an['queen']), 3), 1.0)
    case('|prince|', r(math.sqrt(3.5 ** 2 + 1.2 ** 2), 3), 3.7)
    case('cos(result, prince)', r(cos(res, an['prince']), 3), 0.951)
    res2 = [an['king'][k] - an['man'][k] + [1, 1][k] for k in range(2)]
    best = max((w for w in an if w not in ('king', 'man', 'woman')), key=lambda w: cos(res2, an[w]))
    case('woman moved to [1,1]: nearest', best, 'prince')
    case('embedding table 50,000 x 300', 50000 * 300, 15000000)
    case('one-hot / embedding length', r(50000 / 300, 2), 166.67)

    def pairs(n, win):
        return sum(1 for i in range(n) for j in range(n) if i != j and abs(i - j) <= win)
    case('skip-gram pairs, 5 words, window 2', pairs(5, 2), 14)
    case('skip-gram pairs, 5 words, window 1', pairs(5, 1), 8)
    case('sigma(3)', r(sig(3), 3), 0.953)
    case('sigma(1)', r(sig(1), 3), 0.731)
    case('sigma(0)', sig(0), 0.5)
    loss = -math.log(sig(3)) - math.log(sig(1))
    case('-ln sigma(3)', r(-math.log(sig(3)), 3), 0.049)
    case('-ln sigma(1)', r(-math.log(sig(1)), 3), 0.313)
    case('skip-gram loss', r(loss, 3), 0.362)
    case('w.c for [2,1],[1,1]', 2 * 1 + 1 * 1, 3)
    case('log 4 (GloVe cell)', r(math.log(4), 3), 1.386)
    st = [2.6, 2.6]
    case('static bank vs account', r(cos(st, [4, 1]), 3), 0.857)
    case('static bank vs river', r(cos(st, [1, 4]), 3), 0.857)

    def ctx(ws):
        m = [sum(v[k] for v in ws) / len(ws) for k in range(2)]
        return [0.3 * st[k] + 0.7 * m[k] for k in range(2)]
    v1 = ctx([[4, 1]])
    case('contextual bank, s1', [r(x, 2) for x in v1], [3.58, 1.48])
    case('  cos with account', r(cos(v1, [4, 1]), 3), 0.989)
    v3 = ctx([[1.2, 4.2]])
    case('contextual bank, s3 cos with river', r(cos(v3, [1, 4]), 3), 0.986)
    shown(2, '0.775', '0.998', '0.823', '0.997', '0.217', '15,000,000', '14', '0.953', '0.362', '0.857', '[4, 3]')
    shown(2, '0.951', '166.67', '1.386', '0.731', '0.96', notes=False)



# ---------------------------------------------------------------- L3
def below_one_pct(k):
    n = 1
    while k ** n >= 0.01:
        n += 1
    return n


def softmax(xs):
    e = [math.exp(x) for x in xs]
    t = sum(e)
    return [v / t for v in e]


def lecture3():
    print('\n== L3 Reading in order: RNNs, LSTMs, GRUs, and why attention')
    h, hs = 0.0, []
    for x in [1, 0, 0, 0, 0, 0]:
        h = math.tanh(1 * x + 0.5 * h)
        hs.append(h)
    case('h1 = tanh(1)', r(hs[0], 3), 0.762)
    case('h2 = tanh(0.381)', r(hs[1], 3), 0.363)
    case('0.5 x h1 shown as 0.381', r(0.5 * hs[0], 3), 0.381)
    case('h3', r(hs[2], 3), 0.180)
    case('0.5 x h2 shown as 0.182', r(0.5 * hs[1], 3), 0.182)
    case('h4', r(hs[3], 3), 0.090)
    case('h5', r(hs[4], 3), 0.045)
    case('h6', r(hs[5], 3), 0.022)
    case('0.9^10', r(0.9 ** 10, 3), 0.349)
    case('0.9^20', r(0.9 ** 20, 3), 0.122)
    case('0.9^50 (3 s.f.)', float('%.3g' % 0.9 ** 50), 0.00515)
    case('0.9^50 about 0.005', r(0.9 ** 50, 3), 0.005)
    case('steps until below 1% at 0.9', below_one_pct(0.9), 44)
    case('ln 0.01 / ln 0.9', r(math.log(0.01) / math.log(0.9), 1), 43.7)
    case('steps until below 1% at 0.5', below_one_pct(0.5), 7)
    case('steps until below 1% at 0.99 (lab)', below_one_pct(0.99), 459)
    case('1.1^10', r(1.1 ** 10, 3), 2.594)
    case('1.1^50', r(1.1 ** 50, 1), 117.4)
    case('0.99^50', r(0.99 ** 50, 3), 0.605)
    case('0.9^60 (lab, 3 s.f.)', float('%.3g' % 0.9 ** 60), 0.0018)
    case('0.5^10 = 1/1024', F(1, 2) ** 10, F(1, 1024))
    case('0.5^10 decimal', float('%.3g' % 0.5 ** 10), 0.000977)
    g = [30, 40]
    n = math.sqrt(sum(x * x for x in g))
    case('|g|', n, 50.0)
    case('clipped g', [x * 5 / n for x in g], [3.0, 4.0])
    c = 0.9 * 2 + 0.2 * 0.5
    case('LSTM kept f c', r(0.9 * 2, 6), 1.8)
    case('LSTM c', r(c, 6), 1.9)
    case('tanh(1.9)', r(math.tanh(1.9), 3), 0.956)
    case('LSTM h = 0.8 tanh(1.9)', r(0.8 * math.tanh(c), 3), 0.765)
    case('LSTM f=0, i=1, g=0.5 (lab erase)', 0 * 2 + 1 * 0.5, 0.5)
    case('GRU kept', r(0.9 * 0.8, 6), 0.72)
    case('GRU added', r(0.1 * -0.5, 6), -0.05)
    case('GRU h', r(0.9 * 0.8 + 0.1 * -0.5, 6), 0.67)
    blk = 128 * (128 + 100) + 128
    case('128 x 228', 128 * 228, 29184)
    case('one block', blk, 29312)
    case('LSTM weights', 4 * blk, 117248)
    case('GRU weights', 3 * blk, 87936)
    case('512 / 10', 512 / 10, 51.2)
    case('512 / 100', 512 / 100, 5.12)
    case('100 x 512', 100 * 512, 51200)
    w = softmax([2, 1, 0])
    case('softmax [2,1,0]', [r(x, 3) for x in w], [0.665, 0.245, 0.090])
    case('e^2 + e + 1', r(math.exp(2) + math.e + 1, 3), 11.107)
    case('e^2', r(math.exp(2), 3), 7.389)
    ctx = [w[0] * 1 + w[1] * 0 + w[2] * 1, w[0] * 0 + w[1] * 1 + w[2] * 1]
    case('context', [r(x, 3) for x in ctx], [0.755, 0.335])
    w2 = softmax([1, 2, 0])
    case('softmax [1,2,0] (scene)', [r(x, 3) for x in w2], [0.245, 0.665, 0.090])
    shown(3, '0.762', '0.363', '0.180', '0.090', '0.349', '0.122', '0.00515', '117.4', '0.605', '1.9', '0.956', '0.765',
          '0.67', '29,312', '117,248', '87,936', '5.12', '51.2', '0.665', '0.245', '0.755', '0.335', '44', '[3, 4]', '0.000977')
    shown(3, '0.045', '0.022', '2.594', '51,200', '11.107', '7.389', '43.7', notes=True)
    assert '0.0018' in NOTES[3]  # the lab computes 0.00180 live (checked in the jsdom test)
    shown(3, '0.381', '0.182', notes=False)



# ---------------------------------------------------------------- L4
def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def attention(Q, K, V, scale=True):
    dk = len(K[0])
    A = [softmax([dot(q, k) / (math.sqrt(dk) if scale else 1) for k in K]) for q in Q]
    O = [[sum(a[j] * V[j][c] for j in range(len(V))) for c in range(len(V[0]))] for a in A]
    return A, O


TOY_WORDS = ['the', 'blouse', 'that', 'came', 'with', 'the', 'saree', 'was', 'torn']
TOY_KEYS = {'the': [0, 0, 1, 0], 'blouse': [1, 1, 0, 0], 'that': [0, 0, 1, 0.5], 'came': [0, 0.5, 0, 1],
            'with': [0, 0, 1, 0], 'saree': [1, 0, 0, 0], 'was': [0, 0.5, 0.5, 1], 'torn': [0.5, 0, 0, 1]}
TOY_Q = {'torn': [2, 2, 0, 0], 'was': [1, 2, 0, 0], 'saree': [0, 0, 2, 0]}


def toy(qw, dk=4, scale=True):
    """Same rule as lecture-04.js: raw score = q . k x sqrt(dk / 4), divided by sqrt(dk) when scaled."""
    raw = [dot(TOY_Q[qw], TOY_KEYS[w]) * math.sqrt(dk / 4) for w in TOY_WORDS]
    return softmax([x / math.sqrt(dk) if scale else x for x in raw])


def lecture4():
    print('\n== L4 Scaled dot-product attention')
    # toy sentence, query "torn"
    raw = [dot(TOY_Q['torn'], TOY_KEYS[w]) for w in TOY_WORDS]
    case('torn raw scores', raw, [0, 4, 0, 1, 0, 0, 2, 1, 1])
    case('e^2, e^1, e^0.5', [r(math.exp(x), 3) for x in (2, 1, 0.5)], [7.389, 2.718, 1.649])
    case('softmax sum', r(sum(math.exp(x / 2) for x in raw), 3), 19.054)
    w = toy('torn')
    case('torn weights', [r(x, 3) for x in w], [0.052, 0.388, 0.052, 0.087, 0.052, 0.052, 0.143, 0.087, 0.087])
    vals = [[1, 0, 0] if x == 'blouse' else [0, 1, 0] if x == 'saree' else [0, 0, 1] for x in TOY_WORDS]
    out = [sum(w[j] * vals[j][c] for j in range(9)) for c in range(3)]
    case('torn output', [r(x, 3) for x in out], [0.388, 0.143, 0.470])
    case('rounded parts add to 1.001', r(0.388 + 0.143 + 0.470, 3), 1.001)
    case('torn unscaled dk 4', r(max(toy('torn', 4, False)), 3), 0.736)
    case('torn unscaled dk 16', r(max(toy('torn', 16, False)), 3), 0.974)
    case('torn unscaled dk 64', r(max(toy('torn', 64, False)), 3), 1.000)
    case('torn scaled dk 512 unchanged', r(max(toy('torn', 512)), 3), 0.388)
    ww = toy('was')
    case('was: top word blouse', TOY_WORDS[ww.index(max(ww))], 'blouse')
    case('was: blouse weight (homework)', r(max(ww), 3), 0.305)
    ws = toy('saree')
    case('saree: top weight', r(max(ws), 3), 0.165)
    # plan's matrix example
    I2 = [[1, 0], [0, 1]]
    V = [[1, 2], [3, 4]]
    A, O = attention(I2, I2, V)
    case('1/sqrt 2', r(1 / math.sqrt(2), 3), 0.707)
    case('sqrt 2', r(math.sqrt(2), 3), 1.414)
    case('e^0.707', r(math.exp(1 / math.sqrt(2)), 3), 2.028)
    case('row sum', r(math.exp(1 / math.sqrt(2)) + 1, 3), 3.028)
    case('plan weights', [[r(x, 2) for x in a] for a in A], [[0.67, 0.33], [0.33, 0.67]])
    case('plan outputs', [[r(x, 2) for x in o] for o in O], [[1.66, 2.66], [2.34, 3.34]])
    case('plan outputs with 2-decimal weights', [r(0.67 * 1 + 0.33 * 3, 2), r(0.67 * 2 + 0.33 * 4, 2)], [1.66, 2.66])
    _, O5 = attention(I2, I2, [[2, 0], [0, 2]])
    case('Ex5 V = 2I', [r(x, 2) for x in O5[0]], [1.34, 0.66])
    _, Ou = attention(I2, I2, V, scale=False)
    case('matrix lab not scaled', [r(x, 2) for x in Ou[0]], [1.54, 2.54])
    Ae, Oe = attention(I2, [[1, 1], [1, 1]], V)
    case('equal keys', [[r(x, 2) for x in o] for o in Oe], [[2.0, 3.0], [2.0, 3.0]])
    Ac, Oc = attention([[0, 1], [1, 0]], I2, V)
    case('look across weights', [[r(x, 2) for x in a] for a in Ac], [[0.33, 0.67], [0.67, 0.33]])
    case('look across outputs', [[r(x, 2) for x in o] for o in Oc], [[2.34, 3.34], [1.66, 2.66]])
    A5, _ = attention([[5, 0], [0, 5]], [[5, 0], [0, 5]], V)
    case('Q = K = 5I collapses', r(A5[0][0], 3), 1.000)
    case('Q = K = 5I smallest weight below 0.01', A5[0][1] < 0.01, True)
    # Example 1
    A1, O1 = attention([[1, 1]], [[2, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1]])
    case('Ex1 e^1.414', r(math.exp(math.sqrt(2)), 3), 4.113)
    case('Ex1 sum', r(2 * math.exp(math.sqrt(2)) + math.exp(1 / math.sqrt(2)), 3), 10.255)
    case('Ex1 weights', [r(x, 3) for x in A1[0]], [0.401, 0.198, 0.401])
    case('Ex1 output', [r(x, 3) for x in O1[0]], [0.802, 0.599])
    # Example 2
    case('Ex2 score k2', dot([1, 2], [1, 1]), 3)
    A2, _ = attention([[1, 2]], [[1, 0], [1, 1]], [[0], [0]])
    case('Ex2 weight k2', r(A2[0][1], 3), 0.804)
    case('Ex2 scaled scores', [r(1 / math.sqrt(2), 3), r(3 / math.sqrt(2), 3)], [0.707, 2.121])
    case('4.113 / 5.113', r(4.113 / 5.113, 3), 0.804)
    # Example 3 (page) / 4 (notes)
    w3 = softmax([3 / 2, 1 / 2])
    case('scores [3,1] dk 4', r(w3[0], 3), 0.731)
    case('output', [r(10 * w3[0], 2), r(10 * w3[1], 2)], [7.31, 2.69])
    case('wrong division by dk', r(softmax([0.75, 0.25])[0], 3), 0.622)
    # Example 6 (page)
    _, O6 = attention([[1, 1]], I2, V)
    case('Ex6 equal scores output', r(O6[0][0], 2), 2.0)
    A6, _ = attention([[2, 0]], I2, V)
    case('Ex6 unequal', r(A6[0][0], 3), 0.804)
    case('5.113', r(math.exp(math.sqrt(2)) + 1, 3), 5.113)
    # Example 7 (page) / 5 (notes): saturation
    p = softmax([16, 8, 0])
    case('unscaled p1', r(p[0], 5), 0.99966)
    case('unscaled p2', r(p[1], 5), 0.00034)
    case('unscaled p3', float('%.1g' % p[2]), 1e-7)
    case('slope unscaled', r(p[0] * (1 - p[0]), 5), 0.00034)
    q = softmax([2, 1, 0])
    case('scaled weights', [r(x, 3) for x in q], [0.665, 0.245, 0.090])
    case('slope scaled', r(q[0] * (1 - q[0]), 3), 0.223)
    case('slope ratio above 600', (q[0] * (1 - q[0])) / (p[0] * (1 - p[0])) > 600, True)
    case('slope 0.665 x 0.335', r(0.665 * 0.335, 3), 0.223)
    # sizes
    case('sqrt 4, 64, 512', [math.sqrt(4), math.sqrt(64), r(math.sqrt(512), 1)], [2, 8, 22.6])
    case('100 x 100', 100 * 100, 10000)
    case('512 x 512', 512 * 512, 262144)
    case('[6, 2] dk 16', r(softmax([6 / 4, 2 / 4])[0], 3), 0.731)
    # exam numerical
    Ax, Ox = attention([[1, 1]], [[1, 1], [1, -1]], [[4, 0], [0, 4]])
    case('exam weights', [r(x, 3) for x in Ax[0]], [0.804, 0.196])
    case('exam output', [r(x, 2) for x in Ox[0]], [3.22, 0.78])
    # page and notes
    shown(4, '0.388', '0.143', '0.087', '0.052', '[0.388, 0.143, 0.470]', '19.054', '0.736', '7.389', '2.718', '1.649',
          '[0.802, 0.599]', '[0.401, 0.198, 0.401]', '10.255', '4.113', '2.028', '3.028', '0.804', '[1.66, 2.66]',
          '[2.34, 3.34]', '0.731', '0.622', '0.99966', '0.00034', '0.223', '[0.665, 0.245, 0.090]', '22.6',
          '0.305', '0.707', '1.414', '2.121')
    shown(4, '[0.67, 0.33]', '[0.33, 0.67]', '1.001', notes=True)
    shown(4, '[3.22, 0.78]', '0.196', '5.113', '[7.31, 2.69]', '[1.34, 0.66]', '10,000', '262,144', notes=False)
    for t in ('[7.31, 2.69]', '[1.34, 0.66]', '10,000', '262,144', '0.622'):
        assert t in NOTES[4], 'L4 notes should show %r' % t


if __name__ == '__main__':
    lecture1()
    for fn in ('lecture2', 'lecture3', 'lecture4'):
        if fn in globals():
            globals()[fn]()
    print('\nAll %d checks passed.' % count)
