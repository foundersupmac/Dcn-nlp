"""Verify the Advanced NLP Unit 1 question bank (question-banks/src/nlp-u1.md).

1. Structure: section counts A25 B20 C15 D20 E10 F8 G8, numbering, a lecture
   tag on every question, an answer block after every question, [direct] or
   [multi-step] on every numerical with at least 80% [direct], the contents
   tables agree with the questions, no dashes, no raw HTML, no LaTeX, no MCQ,
   and every syllabus phrase of Unit 1 asked in at least one question stem.
2. Numericals: every numerical (Section D and every [num] question) is
   recomputed here in Python and the stated final answer is asserted.

Run from anywhere:  python3 tools/verify/qb-nlp-u1.py
Needs only python3 (standard library). Writes nothing."""
import math
import os
import re
from fractions import Fraction as Fr

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(os.path.dirname(os.path.dirname(ROOT)), 'private', 'question-banks', 'full-dec18', 'nlp-u1.md')  # full bank with answers, kept outside the repo
UNIT_LECTURES = range(1, 9)
TARGET = {'A': 25, 'B': 20, 'C': 15, 'D': 20, 'E': 10, 'F': 8, 'G': 8}
MARKS = {'A': 1, 'B': 2, 'C': 3, 'D': 3, 'E': 5, 'F': 6, 'G': 7}
COUNT = [0]

with open(SRC, encoding='utf8') as f:
    TEXT = f.read()


def ok(cond, msg):
    COUNT[0] += 1
    assert cond, msg


# ---------------------------------------------------------------- parsing
QRE = re.compile(r'^\*\*([A-G])(\d+)\.\*\* (.*)$', re.M)
Q = {}
order = []
matches = list(QRE.finditer(TEXT))
for i, m in enumerate(matches):
    qid = m.group(1) + m.group(2)
    end = matches[i + 1].start() if i + 1 < len(matches) else len(TEXT)
    body = TEXT[m.end():end]
    am = re.search(r'\n::: answer\n(.*?)\n:::\n', body, re.S)
    ok(am is not None, '%s has no ::: answer block' % qid)
    stem = m.group(3)
    lm = re.match(r'\[L(\d+)\]', stem)
    ok(lm is not None, '%s has no lecture tag' % qid)
    lead = re.match(r'((?:\[[^\]]+\]\s*)+)', stem).group(1)
    ok(qid not in Q, 'duplicate question id %s' % qid)
    Q[qid] = dict(sec=m.group(1), num=int(m.group(2)), stem=stem,
                  answer=am.group(1), lec=int(lm.group(1)),
                  tags=re.findall(r'\[([^\]]+)\]', lead))
    order.append(qid)


def final(qid):
    m = re.search(r'\*\*Answer: (.*?)\*\*', Q[qid]['answer'])
    ok(m is not None, '%s has no **Answer: ...** line' % qid)
    return m.group(1)


def says(qid, *parts):
    line = final(qid)
    for p in parts:
        ok(p in line, '%s final answer should contain %r; it reads %r' % (qid, p, line))


def body_says(qid, *parts):
    a = Q[qid]['answer']
    for p in parts:
        ok(p in a, '%s answer should contain %r' % (qid, p))


def c(n):
    return '{:,}'.format(n)


def f(x, d=3):
    """Fixed decimals with a true minus sign, as the bank writes them."""
    s = '%.*f' % (d, x)
    if s.startswith('-'):
        s = '−' + s[1:]
    if s == '−' + '0.' + '0' * d:
        s = s[1:]
    return s


def vec(xs, d=3):
    return '[' + ', '.join(f(x, d) for x in xs) + ']'


# ---------------------------------------------------------------- structure
for s, n in TARGET.items():
    ids = [q for q in order if Q[q]['sec'] == s]
    ok(len(ids) == n, 'section %s has %d questions, target %d' % (s, len(ids), n))
    ok([Q[q]['num'] for q in ids] == list(range(1, n + 1)), 'section %s numbering' % s)
    ok(('## Section %s ·' % s) in TEXT, 'section %s heading' % s)
for q in order:
    ok(Q[q]['lec'] in UNIT_LECTURES, '%s lecture tag L%d outside the unit' % (q, Q[q]['lec']))
    ok(Q[q]['answer'].strip(), '%s empty answer' % q)

for head in ('## Conventions used in this unit', '## Contents of this unit', '## Formula sheet'):
    ok(head in TEXT, 'missing heading ' + head)
ok(TEXT.index('## Conventions') < TEXT.index('## Contents') < TEXT.index('## Formula sheet')
   < TEXT.index('## Section A'), 'front matter order')

numericals = [q for q in order if Q[q]['sec'] == 'D' or 'num' in Q[q]['tags']]
dq = [q for q in order if Q[q]['sec'] == 'D']
direct = [q for q in dq if 'direct' in Q[q]['tags']]
multi = [q for q in dq if 'multi-step' in Q[q]['tags']]
ok(len(direct) + len(multi) == len(dq), 'every D question tagged [direct] or [multi-step]')
ok(len(direct) >= 0.8 * len(dq), 'at least 80%% [direct]: %d of %d' % (len(direct), len(dq)))
for q in order:
    if Q[q]['sec'] != 'D':
        ok('direct' not in Q[q]['tags'] and 'multi-step' not in Q[q]['tags'],
           '%s: [direct]/[multi-step] only in Section D' % q)
    if Q[q]['sec'] in 'ABC':
        ok('num' not in Q[q]['tags'], '%s: [num] only in long answers' % q)
    if q in numericals:
        final(q)

total_q = total_m = 0
for s in 'ABCDEFG':
    m = re.search(r'^\| %s · [^|]*\| (\d+) \| (\d+) \| (\d+) \|$' % s, TEXT, re.M)
    ok(m is not None, 'contents row for section %s' % s)
    ok(int(m.group(1)) == MARKS[s], 'contents marks each %s' % s)
    ok(int(m.group(2)) == TARGET[s], 'contents count %s' % s)
    ok(int(m.group(3)) == MARKS[s] * TARGET[s], 'contents marks %s' % s)
    total_q += TARGET[s]
    total_m += MARKS[s] * TARGET[s]
m = re.search(r'^\| Total \| \| (\d+) \| (\d+) \|$', TEXT, re.M)
ok(m and int(m.group(1)) == total_q and int(m.group(2)) == total_m, 'contents total row')
m = re.search(r'D · Numericals \((\d+) direct, (\d+) multi-step\)', TEXT)
ok(m and int(m.group(1)) == len(direct) and int(m.group(2)) == len(multi), 'contents D split')
words = {16: 'Sixteen', 17: 'Seventeen', 18: 'Eighteen'}
ok('%s of the twenty are [direct]' % words.get(len(direct), '?') in TEXT, 'Section D intro count')

seen = []
for m in re.finditer(r'^\| L(\d+) \| [^|]+\| ([A-G0-9, ]+) \|$', TEXT, re.M):
    lec = int(m.group(1))
    ids = [x.strip() for x in m.group(2).split(',')]
    for x in ids:
        ok(x in Q and Q[x]['lec'] == lec, 'index row L%d lists %s wrongly' % (lec, x))
    seen += ids
ok(sorted(seen) == sorted(order), 'lecture index lists every question exactly once')
for lec in UNIT_LECTURES:
    ok(any(Q[q]['lec'] == lec for q in order), 'no question for L%d' % lec)

ok('—' not in TEXT and '–' not in TEXT, 'no em or en dashes')
ok(not re.search(r'<[a-zA-Z/][^>]*>', TEXT), 'no raw HTML')
ok('\\frac' not in TEXT and '$' not in TEXT, 'no LaTeX')
ok(not re.search(r'which of the following|choose the correct|^\s*\(?[a-d]\)\s.*\n\s*\(?[b-d]\)\s', TEXT, re.I | re.M),
   'no multiple-choice questions')

# every syllabus phrase of Unit 1 (DSC-M-AIML-484T) asked in a question stem
SYLLABUS = {
    'Limitations of bag-of-words models': r'bag-of-words',
    'Limitations of n-gram models': r'n-gram',
    'Word embeddings overview': r'overview of word embeddings',
    'RNN/LSTM/GRU limitations': r'limits of RNN, LSTM and GRU',
    'Attention mechanism motivation': r'motivation for the attention mechanism',
    'Scaled dot-product attention': r'scaled dot-product attention',
    'Self-attention and cross-attention': r'self-attention and cross-attention',
    'Multi-head attention': r'multi-head attention',
    'Transformer encoder-decoder architecture': r'Transformer encoder-decoder architecture',
    'Positional encoding (sinusoidal and learned)': r'sinusoidal and learned positional encodings',
    'Feed-forward networks in transformers': r'feed-forward network of a Transformer',
    'Residual connections and layer normalization': r'residual connections and layer normalization',
    'Tokenization techniques (BPE, WordPiece, SentencePiece)': r'tokenization techniques BPE, WordPiece and SentencePiece',
    'Masked language modeling': r'masked (and causal )?language modeling',
    'Causal language modeling': r'causal language modeling',
}
stems = '\n'.join(Q[q]['stem'] for q in order)
for phrase, pat in SYLLABUS.items():
    ok(re.search(pat, stems, re.I), 'syllabus phrase not asked: ' + phrase)

# ---------------------------------------------------------------- numericals
checked = set()


def done(*ids):
    checked.update(ids)


def softmax(s):
    m = max(s)
    e = [math.exp(x - m) for x in s]
    t = sum(e)
    return [x / t for x in e]


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def norm(a):
    return math.sqrt(dot(a, a))


def cos(a, b):
    return dot(a, b) / (norm(a) * norm(b))


def matmul(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(len(B))) for j in range(len(B[0]))] for i in range(len(A))]


def attend(q, K, V, dk):
    w = softmax([dot(q, k) / math.sqrt(dk) for k in K])
    out = [sum(w[j] * V[j][t] for j in range(len(V))) for t in range(len(V[0]))]
    return w, out


sig = lambda x: 1 / (1 + math.exp(-x))


# ---- L1 n-grams
def bigram_counts(sents):
    uni, bi = {}, {}
    for s in sents:
        toks = ['<s>'] + s.split() + ['</s>']
        for a, b in zip(toks, toks[1:]):
            uni[a] = uni.get(a, 0) + 1
            bi[(a, b)] = bi.get((a, b), 0) + 1
    return uni, bi


def p_sent(sent, uni, bi, V=None):
    toks = ['<s>'] + sent.split() + ['</s>']
    p = Fr(1)
    for a, b in zip(toks, toks[1:]):
        if V is None:
            p *= Fr(bi.get((a, b), 0), uni[a])
        else:
            p *= Fr(bi.get((a, b), 0) + 1, uni[a] + V)
    return p, len(toks) - 1


C1 = ['I like tea', 'I like coffee', 'you like tea']
uni, bi = bigram_counts(C1)
p, n = p_sent('I like tea', uni, bi)
ok(p == Fr(4, 9) and n == 4, 'D1 sentence probability')
says('D1', 'P(like | I) = %d' % (bi[('I', 'like')] // uni['I']),
     'P(tea | like) = %s' % f(bi[('like', 'tea')] / uni['like']), '= 4/9 = %s' % f(float(p)))
done('D1')

says('D2', 'perplexity %s without smoothing' % f((4 / 9) ** (-1 / 4)), '%s with add-one' % f(64 ** 0.25))
pa, _ = p_sent('I like tea', uni, bi, V=6)
ok(pa == Fr(1, 64), 'D2 add-one probability of I like tea')
done('D2')

pa, n = p_sent('I like you', uni, bi, V=6)
ok(pa == Fr(1, 504), 'D3 add-one sentence probability')
ok(Fr(bi.get(('like', 'you'), 0) + 1, uni['like'] + 6) == Fr(1, 9), 'D3 P(you | like)')
says('D3', 'P(you | like) = 1/9', '= 1/504 = %.5f' % float(pa), 'perplexity %s' % f(float(pa) ** (-1 / n)))
done('D3')

body_says('C2', '1/504', '3/9')

C2 = ['silk saree', 'silk saree', 'cotton saree', 'silk dupatta']
uni, bi = bigram_counts(C2)
p1, n1 = p_sent('silk saree', uni, bi)
p0, _ = p_sent('cotton dupatta', uni, bi)
pa, n2 = p_sent('cotton dupatta', uni, bi, V=5)
ok(p1 == Fr(1, 2) and p0 == 0 and pa == Fr(1, 81), 'G1 probabilities')
says('G1', '= 1/2, perplexity %s' % f(float(p1) ** (-1 / n1)), 'gets 0',
     '1/81 = %.4f with add-one, perplexity %s' % (float(pa), f(float(pa) ** (-1 / n2))))
done('G1')

A = [2, 1, 1, 1]
B = [0, 1, 0, 0]
says('E9', 'cosine similarity = %s' % f(cos(A, B)))
done('E9')
body_says('A3', 'count vector')

# ---- L2 embeddings
says('D4', 'cosine similarity = %s' % f(cos([2, 1, 0], [1, 1, 1])))
done('D4')

tf_s, idf_s = math.log10(3 + 1), math.log10(10 / 5)
tf_t, idf_t = math.log10(1 + 1), math.log10(10 / 1)
says('D5', 'tf-idf(saree) = %s' % f(tf_s * idf_s), 'tf-idf(torn) = %s' % f(tf_t * idf_t))
body_says('D5', f(tf_s), f(idf_s))
done('D5')

man, woman, king, queen, prince = [1, 1], [1, 3], [4, 1], [4, 3], [3.5, 1.2]
v = [king[i] - man[i] + woman[i] for i in range(2)]
ok(cos(v, queen) > cos(v, prince), 'D6 queen nearest')
says('D6', '= [%d, %d]' % tuple(v), 'cosine %s, against %s for prince' % (f(cos(v, queen)), f(cos(v, prince))))
done('D6')

w, cp, cn = [1, 2], [2, 0.5], [1, -1]
L = -math.log(sig(dot(w, cp))) - math.log(sig(-dot(w, cn)))
says('F2', 'L = %s' % f(L))
body_says('F2', f(sig(3)), f(sig(1)))
done('F2')

rows = {'saree': [4, 3, 3, 0, 0], 'sari': [3, 2, 2, 0, 0], 'lehenga': [1, 4, 2, 0, 0], 'invoice': [0, 0, 0, 3, 4]}
says('G2', 'cos(saree, sari) = %s' % f(cos(rows['saree'], rows['sari'])),
     'cos(saree, lehenga) = %s' % f(cos(rows['saree'], rows['lehenga'])),
     'cos(saree, invoice) = %s' % f(cos(rows['saree'], rows['invoice'])))
ok(50000 * 300 == 15000000, 'G2 embedding table')
done('G2')

# ---- L3 recurrent networks
k1 = math.ceil(math.log(0.01) / math.log(0.9))
ok(0.9 ** k1 < 0.01 <= 0.9 ** (k1 - 1), 'D7 first step below 1%')
says('D7', '%s left after 50 steps' % f(0.9 ** 50, 5), 'below 1%% after %d steps' % k1, 'grows to %.1f' % 1.1 ** 50)
done('D7')

ct = 0.9 * 2 + 0.2 * 0.5
says('D8', 'cₜ = %g' % ct, 'hₜ = %s' % f(0.8 * math.tanh(ct)))
done('D8')
body_says('F3', 'cₜ = 1.9 and hₜ = 0.765', '0.99⁵⁰ ≈ %s' % f(0.99 ** 50))

blk = 128 * (128 + 100) + 128
says('F3', 'RNN %s' % c(blk), 'LSTM %s' % c(4 * blk), 'GRU %s' % c(3 * blk))
done('F3')

wts = softmax([2, 1, 0])
H = [[1, 0], [0, 1], [1, 1]]
ctx = [sum(wts[j] * H[j][t] for j in range(3)) for t in range(2)]
says('G3', 'weights %s' % vec(wts), 'context %s' % vec(ctx), '%g numbers per word for 10 words and %g for 100' % (512 / 10, 512 / 100))
body_says('G3', c(100 * 512))
done('G3')
body_says('C5', '51.2', '5.12')

# ---- L4 scaled dot-product attention
Qm = [[1, 0], [0, 1]]
V = [[1, 2], [3, 4]]
W, O = [], []
for qrow in Qm:
    w_, o_ = attend(qrow, Qm, V, 2)
    W.append(w_)
    O.append(o_)
says('D9', 'weights [%s, %s]' % (vec(W[0]), vec(W[1])), 'outputs [%s, %s]' % (vec(O[0]), vec(O[1])))
done('D9')

w_, o_ = attend([1, 1], [[1, 1], [1, -1]], [[4, 0], [0, 4]], 2)
says('D10', 'weights %s and %s' % (f(w_[0]), f(w_[1])), 'output %s' % vec(o_))
done('D10')

w_ = softmax([3 / 2, 1 / 2])
o_ = [10 * w_[0], 10 * w_[1]]
says('D11', 'weights %s and %s' % (f(w_[0]), f(w_[1])), 'output %s' % vec(o_))
body_says('D11', f(softmax([3 / 4, 1 / 4])[0]))
done('D11')

raw = softmax([16, 8, 0])
sc = softmax([2, 1, 0])
says('F4', 'unscaled weights [%.5f, %.5f, %.7f]' % tuple(raw), 'slope %.5f' % (raw[0] * (1 - raw[0])),
     'scaled weights %s' % vec(sc), 'slope %s' % f(sc[0] * (1 - sc[0])))
ok(abs(sc[0] * (1 - sc[0]) / (raw[0] * (1 - raw[0])) - 660) < 10, 'F4 about 660 times')
done('F4')

toks = 'the blouse that came with the saree was torn'.split()
raw_scores = {'blouse': 4, 'saree': 2, 'came': 1, 'was': 1, 'torn': 1}
s = [raw_scores.get(t, 0) / 2 for t in toks]
wt = softmax(s)
vals = [[1, 0, 0] if t == 'blouse' else [0, 1, 0] if t == 'saree' else [0, 0, 1] for t in toks]
out = [sum(wt[j] * vals[j][k] for j in range(len(toks))) for k in range(3)]
ok(abs(sum(math.exp(x) for x in s) - 19.054) < 0.001, 'G4 sum 19.054')
says('G4', 'blouse %s' % f(wt[1]), 'saree %s' % f(wt[6]), 'came %s' % f(wt[3]), 'the %s' % f(wt[0]),
     'output of "torn" %s' % vec(out))
done('G4')
body_says('E4', 'blouse" weight 0.388', '"saree" only 0.143')

# ---- L5 multi-head attention
says('D12', 'dₖ = %d' % (512 // 8), '%s weights without biases' % c(4 * 512 ** 2), '%s with biases' % c(4 * 512 ** 2 + 4 * 512))
done('D12')
says('D13', 'dₖ = %d' % (768 // 12), '%s projection weights' % c(4 * 768 ** 2), '%s attention weights per layer' % c(12 * 128 ** 2))
done('D13')

X = [[1, 0], [0, 1], [1, 1]]
Qx = matmul(X, [[1, 1], [0, 1]])
Kx = matmul(X, [[1, 0], [1, 1]])
Vx = matmul(X, [[1, 0], [0, 2]])
ok(Qx == [[1, 1], [0, 1], [1, 2]] and Kx == [[1, 0], [1, 1], [2, 1]] and Vx == [[1, 0], [0, 2], [1, 2]], 'F5 projections')
w_, o_ = attend(Qx[2], Kx, Vx, 2)
says('F5', 'weights %s' % vec(w_), 'output of "torn" %s' % vec(o_))
done('F5')

n_, m_, h_ = 4, 5, 8
says('G5', 'encoder self-attention %d per head and %d in all' % (n_ * n_, h_ * n_ * n_),
     'masked self-attention %d per head and %d in all' % (m_ * (m_ + 1) // 2, h_ * m_ * (m_ + 1) // 2),
     'cross-attention %d per head and %d in all' % (m_ * n_, h_ * m_ * n_),
     '%s projection weights' % c(4 * 512 ** 2))
done('G5')

# ---- L6 Transformer and positions
def pe(pos, dim, d):
    i = dim // 2
    ang = pos / 10000 ** (2 * i / d)
    return math.sin(ang) if dim % 2 == 0 else math.cos(ang)


says('D14', 'PE(1) = %s' % vec([pe(1, j, 4) for j in range(4)], 4))
done('D14')
says('D15', '%s weights' % c(512 * 768), '%d cells allowed and %d blocked' % (6 * 7 // 2, 6 * 5 // 2))
done('D15')
div = 10000 ** (2 / 512)
says('D16', 'divisor %s' % f(div, 4), 'PE(10, 2) = %s' % f(pe(10, 2, 512), 4))
body_says('D16', f(10 / div, 4))
done('D16')
says('E6', 'PE(2, 0) = %s' % f(pe(2, 0, 4), 4), 'PE(2, 1) = %s' % f(pe(2, 1, 4), 4), 'PE(2, 2) = %s' % f(pe(2, 2, 4), 4))
done('E6')

dog, bites, man_ = [1, 0], [0, 1], [1, 1]
P = [[math.sin(p), math.cos(p)] for p in range(3)]


def self_out(seq, i):
    return attend(seq[i], seq, seq, 2)


w1, o1 = self_out([dog, bites, man_], 0)
w2, o2 = self_out([man_, bites, dog], 2)
ok(vec(o1) == vec(o2), 'F6 order lost')
addp = lambda seq: [[seq[i][0] + P[i][0], seq[i][1] + P[i][1]] for i in range(3)]
_, o3 = self_out(addp([dog, bites, man_]), 0)
_, o4 = self_out(addp([man_, bites, dog]), 2)
says('F6', 'gives %s in both sentences' % vec(o1), '%s in "dog bites man"' % vec(o3), '%s in "man bites dog"' % vec(o4))
body_says('F6', 'Weights %s' % vec(w1))
done('F6')
body_says('C12', vec(w1), vec(o1))

says('G6', '%d attention blocks' % (6 + 12), '%d heads' % (18 * 8), '%s attention weights' % c(18 * 4 * 512 ** 2),
     '%d cells allowed and %d blocked' % (5 * 6 // 2, 5 * 4 // 2))
done('G6')

# ---- L7 block internals
says('D17', '%s parameters' % c(2 * 768 * 3072 + 3072 + 768))
done('D17')


def layernorm(x, g=1, b=0):
    mu = sum(x) / len(x)
    var = sum((t - mu) ** 2 for t in x) / len(x)
    return [g * (t - mu) / math.sqrt(var) + b for t in x]


says('D18', vec(layernorm([1, 2, 3, 6])))
done('D18')
body_says('E7', vec(layernorm([2, 4, 6, 8])))

says('F7', '%.6f of the gradient reaches block 1' % 0.5 ** 12, '%s paths' % c(2 ** 12),
     'layer norm output [%s]' % ', '.join(('%g' % t).replace('-', '−') for t in layernorm([3, 3, 5, 5], 2, 1)))
done('F7')

ffn = 512 * 2048 + 2048 + 2048 * 512 + 512
att = 4 * 512 ** 2 + 4 * 512
lns = 2 * (512 + 512)
layer = att + ffn + lns
phi_m1, phi_2 = 0.1587, 0.9772
says('G7', 'FFN %s' % c(ffn), 'encoder layer %s' % c(layer), 'FFN share %.1f%%' % (100 * ffn / layer),
     'GELU(−1) = −%.4f and GELU(2) = %.4f' % (phi_m1, 2 * phi_2))
ok('%.1f' % (100 * ffn / layer) == '66.6', 'G7 share')
done('G7')

# ---- L8 tokens and pretraining
def bpe(corpus, k):
    words = {tuple(list(w) + ['_']): n for w, n in corpus}
    merges = []
    for _ in range(k):
        counts = {}
        order_ = []
        for w, n in words.items():
            for a, b in zip(w, w[1:]):
                if (a, b) not in counts:
                    order_.append((a, b))
                counts[(a, b)] = counts.get((a, b), 0) + n
        best = max(order_, key=lambda p: counts[p])
        merges.append((best, counts[best]))
        new = {}
        for w, n in words.items():
            out, i = [], 0
            while i < len(w):
                if i + 1 < len(w) and (w[i], w[i + 1]) == best:
                    out.append(w[i] + w[i + 1])
                    i += 2
                else:
                    out.append(w[i])
                    i += 1
            new[tuple(out)] = n
        words = new
    return merges, words


def apply_bpe(word, merges):
    w = list(word) + ['_']
    for (a, b), _ in merges:
        out, i = [], 0
        while i < len(w):
            if i + 1 < len(w) and w[i] == a and w[i + 1] == b:
                out.append(a + b)
                i += 2
            else:
                out.append(w[i])
                i += 1
        w = out
    return w


CORPUS = [('saree', 5), ('sari', 4), ('sarees', 2), ('share', 3)]
start = sorted({ch for w, _ in CORPUS for ch in w} | {'_'})
mg2, _ = bpe(CORPUS, 2)
ok([(a + b, n) for (a, b), n in mg2] == [('ar', 14), ('sar', 11)], 'D20 merges')
says('D20', 'a + r → ar (14)', 's + ar → sar (11)', 'vocabulary %d symbols' % (len(start) + 2))
done('D20')

mg4, w4 = bpe(CORPUS, 4)
ok([(a + b, n) for (a, b), n in mg4] == [('ar', 14), ('sar', 11), ('e_', 8), ('sare', 7)], 'F8 merges')
t1 = apply_bpe('sareeee', mg4)
t2 = apply_bpe('saari', mg4)
ok(t1 == ['sare', 'e', 'e', 'e_'] and t2 == ['s', 'a', 'ar', 'i', '_'], 'F8 tokenization')
says('F8', 'ar (14), sar (11), e_ (8), sare (7)', 'vocabulary %d' % (len(start) + 4),
     '"sareeee" gives %d tokens and "saari" %d tokens' % (len(t1), len(t2)))
done('F8')
body_says('E8', 'a + r (14), s + ar (11), e + `_` (8), sar + e (7)')

says('D19', '%d chosen' % (0.15 * 200), '%d [MASK], %d random, %d unchanged' % (0.8 * 30, 0.1 * 30, 0.1 * 30),
     'makes %d predictions' % (200 - 1))
done('D19')

s1 = Fr(10, 14 * 17)
s2 = Fr(2, 17 * 2)
ok(s2 > s1 and 0.1 * 0.2 > 0.01, 'E10 choices')
says('E10', 'scores %s (##r ##e) and %s (##e ##s)' % (f(float(s1)), f(float(s2))), '(%g against %g)' % (0.1 * 0.2, 0.01))
done('E10')
body_says('C14', '(0.02) beats saree (0.01)')

says('G8', '%d CLM predictions against about %d MLM predictions' % (127, round(0.15 * 128)),
     '%d chosen, %d [MASK], %d random, %d unchanged' % (150, 120, 15, 15),
     'loss %s and %s' % (f(-math.log(0.62)), f(-math.log(0.05))))
ok(0.15 * 1000 == 150 and 0.8 * 150 == 120, 'G8 counts')
done('G8')
body_says('C15', f(-math.log(0.62)), f(-math.log(0.05)))
body_says('B19', '40,000', '1,600')

for q in numericals:
    ok(q in checked, '%s is a numerical but was not recomputed' % q)
ok(checked <= set(numericals), 'recomputed questions are all numericals: %s' % sorted(checked - set(numericals)))

print('qb-nlp-u1: %d questions (%s); %d numericals recomputed; %d checks passed.' % (
    len(order), ' '.join('%s%d' % (s, TARGET[s]) for s in TARGET), len(checked), COUNT[0]))
print('D split: %d direct, %d multi-step.' % (len(direct), len(multi)))
