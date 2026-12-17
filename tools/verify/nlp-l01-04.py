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


if __name__ == '__main__':
    lecture1()
    for fn in ('lecture2', 'lecture3', 'lecture4'):
        if fn in globals():
            globals()[fn]()
    print('\nAll %d checks passed.' % count)
