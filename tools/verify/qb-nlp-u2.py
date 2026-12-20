"""Verify the Advanced NLP Unit 2 question bank (question-banks/src/nlp-u2.md).

1. Structure: section counts A25 B20 C15 D20 E10 F8 G8, numbering, a lecture
   tag on every question, an answer block after every question, [direct] or
   [multi-step] on every numerical with at least 80% [direct], the contents
   tables agree with the questions, no dashes, no raw HTML, no LaTeX, no MCQ,
   and every syllabus phrase of Unit 2 asked in at least one question stem.
2. Numericals: every numerical (Section D and every [num] question) is
   recomputed here in Python and the stated final answer is asserted.

Run from anywhere:  python3 tools/verify/qb-nlp-u2.py
Needs only python3 (standard library). Writes nothing."""
import math
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(os.path.dirname(os.path.dirname(ROOT)), 'private', 'question-banks', 'full-dec18', 'nlp-u2.md')  # full bank with answers, kept outside the repo
UNIT_LECTURES = range(9, 17)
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


# every syllabus phrase of Unit 2 (DSC-M-AIML-484T) asked in a question stem
SYLLABUS = {
    'Evolution of transformer-based models (BERT, GPT, T5 families)': r'evolution of transformer-based models \(the BERT, GPT and T5 families\)',
    'Encoder vs decoder vs encoder-decoder architectures': r'encoder-only, decoder-only and encoder-decoder architectures',
    'Scaling laws (data, parameters, compute)': r'scaling laws \(data, parameters, compute\)',
    'Emergent abilities in LLMs': r'emergent abilit',
    'Limitations of LLMs (bias, hallucination)': r'limitations of LLMs \(bias, hallucination\)',
    'Fine-tuning approaches (full fine-tuning, feature extraction)': r'fine-tuning approaches \(full fine-tuning and feature extraction\)',
    'Instruction tuning': r'instruction tuning',
    'Overview of RLHF': r'stages of RLHF',
    'Parameter-efficient fine-tuning (adapters, LoRA, prefix tuning, prompt tuning)': r'parameter-efficient fine-tuning methods adapters, LoRA, prefix tuning and prompt tuning',
    'Small language models (SLMs) vs LLMs': r'small language models (\(SLMs\) with|versus) LLMs',
    'Quantization and model compression concepts': r'quantization and model compression concepts',
    'Distillation basics': r'basics of knowledge distillation',
    'API-based model usage vs local deployment': r'API-based model usage and local deployment',
    'Ethical and responsible LLMs': r'ethical and responsible LLMs',
    'Understanding biases in LLMs': r'understanding biases in LLMs',
    'Transparency and explainability of LLMs': r'transparency and explainability of LLMs',
    'Responsible use of LLMs': r'responsible use of LLMs',
    'Safeguarding your language model': r'safeguarding your language model',
}
stems = '\n'.join(Q[q]['stem'] for q in order)
for phrase, pat in SYLLABUS.items():
    ok(re.search(pat, stems, re.I), 'syllabus phrase not asked: ' + phrase)

# ---------------------------------------------------------------- numericals
checked = set()


def done(*ids):
    checked.update(ids)


def softmax(s, T=1):
    s = [x / T for x in s]
    m = max(s)
    e = [math.exp(x - m) for x in s]
    t = sum(e)
    return [x / t for x in e]


sig = lambda x: 1 / (1 + math.exp(-x))
SUP = str.maketrans('0123456789-', '⁰¹²³⁴⁵⁶⁷⁸⁹⁻')


def sci(x, d=2):
    e = int(math.floor(math.log10(x)))
    return '%.*f × 10%s' % (d, x / 10 ** e, str(e).translate(SUP))


def pct(x, d=1):
    return '%.*f%%' % (d, 100 * x)


def prf(tp, fp, fn):
    p = tp / (tp + fp)
    r = tp / (tp + fn)
    return p, r, 2 * p * r / (p + r)


def block(d, cross=False):
    return (16 if cross else 12) * d * d


# ---- L9 the three families
bert = 12 * block(768) + 30522 * 768
ok(bert == 108375552, 'BERT-base estimate')
says('D1', 'about %s parameters (%.1f M)' % (c(bert), bert / 1e6))
body_says('D1', '84,934,656', '23,440,896', '109,482,240')
done('D1')

n = 8
full, causal = n * n, n * (n + 1) // 2
says('D2', '%d pairs in the encoder, %d in the decoder; %d of %d (%s) blocked' % (
    full, causal, full - causal, full, pct((full - causal) / full)))
done('D2')

t5 = 12 * block(768) + 12 * block(768, True) + 32128 * 768
says('D3', 'about %s parameters (%.1f M)' % (c(t5), t5 / 1e6))
body_says('D3', '113,246,208', '24,674,304')
done('D3')

gpt3 = 12 * 96 * 12288 ** 2 + 50257 * 12288
says('F1', 'about %s parameters (%.1f B)' % (c(gpt3), gpt3 / 1e9), 'about %.1f times GPT-2' % (175 / 1.5))
body_says('F1', '173,946,175,488', '617,558,016')
done('F1')

# ---- L10 scaling
C = 6 * 7e9 * 140e9
says('D4', 'C = %s FLOPs; %d tokens per parameter' % (sci(C), 140 / 7))
done('D4')

N = math.sqrt(1.2e22 / 120)
ok(abs(N - 1e10) < 1, 'D5 N')
says('D5', 'N = %d B parameters and D = %d B tokens' % (round(N / 1e9), round(20 * N / 1e9)))
done('D5')

a, b = 10 ** -0.076, 2 ** -0.076
says('D6', 'factor %s for 10 times (a %s drop); doubling gives %s (%s lower)' % (
    f(a), pct(1 - a), f(b), pct(1 - b)))
done('D6')

losses = [-math.log(p) for p in (0.5, 0.1, 0.9, 0.25)]
says('F2', 'average loss %s; perplexity %s; exact match %s, %s and %s' % (
    f(sum(losses) / 4), f(math.exp(2)), f(0.5 ** 5), f(0.8 ** 5), f(0.9 ** 5)))
body_says('F2', ' '.join(f(x) for x in [0.5 ** 5]))
done('F2')
body_says('E2', '0.03 to 0.59')

rows = [('GPT-3', 175e9, 300e9), ('Gopher', 280e9, 300e9), ('Chinchilla', 70e9, 1.4e12)]
cs = [(nm, 6 * N_ * D_, D_ / N_) for nm, N_, D_ in rows]
says('G2', 'GPT-3 %s FLOPs and %s tokens per parameter' % (sci(cs[0][1]), '%.2f' % cs[0][2]),
     'Gopher %s and %.2f' % (sci(cs[1][1]), cs[1][2]), 'Chinchilla %s and %d' % (sci(cs[2][1]), cs[2][2]))
done('G2')

# ---- L11 limitations
says('D7', '%s and %s; a fall of %d percentage points, %s relative' % (
    '%d%%' % (100 * 7 / 50), '%d%%' % (100 * 2 / 50), 14 - 4, pct(10 / 14)))
done('D7')


def temp_share(p, T):
    a, b = p ** (1 / T), (1 - p) ** (1 / T)
    return a / (a + b)


says('D8', 'greedy 100%%, T = 1 %s, T = 0.5 %s' % (pct(temp_share(0.7, 1)), pct(temp_share(0.7, 0.5))))
done('D8')

P, R, F1 = prf(8, 4, 2)
says('D9', 'precision %s, recall %s, F1 %s' % (f(P), f(R), f(F1)))
done('D9')

says('F3', 'a gap of %d percentage points; greedy 100%% and T = 0.5 %s' % (
    round(100 * (46 - 34) / 50), pct(temp_share(0.6, 0.5))))
body_says('F3', '92%', '68%')
done('F3')

says('G3', 'claim-level rate %s; %d extrinsic claims; %s plain and %s grounded; relative fall %s' % (
    pct(12 / 80), 12 - 5, pct(18 / 200), pct(6 / 200), pct((18 - 6) / 18)))
done('G3')

# ---- L12 fine-tuning and RLHF
BERT_EXACT = 109482240
head5 = 768 * 5 + 5
says('D10', 'head %s; feature extraction %s; full fine-tuning %s' % (c(head5), c(head5), c(BERT_EXACT + head5)))
done('D10')

says('D11', 'about %d GB for full fine-tuning' % (7e9 * 16 / 1e9), 'need %d GB' % (7e9 * 4 / 1e9))
done('D11')

says('D12', 'reward loss %s' % f(-math.log(sig(2.0 - 0.5))),
     'one-line %.1f against essay %.1f' % (2.0 - 0.2 * 1.0, 2.6 - 0.2 * 6.0),
     'equal at β = %.2f' % ((2.6 - 2.0) / (6.0 - 1.0)))
done('D12')

layer = 4 * (768 * 768 + 768) + (768 * 3072 + 3072) + (3072 * 768 + 768) + 2 * 2 * 768
ok(layer == 7087872, 'BERT layer size')
head2 = 768 * 2 + 2
fullft = BERT_EXACT + head2
top2 = 2 * layer + head2
says('F4', 'head %s (%s)' % (c(head2), pct(head2 / fullft, 4)), 'top 2 layers %s (%s)' % (c(top2), pct(top2 / fullft)),
     'full %s (100%%)' % c(fullft), 'about %.2f GB' % (fullft * 16 / 1e9))
done('F4')

tp, fp, fn, tn = 40, 10, 5, 45
P, R, F1 = prf(tp, fp, fn)
ref = 'your saree will be replaced in 7 days'.split()
out = 'your saree will be replaced soon'.split()
ov = len(set(ref) & set(out))
rr, rp = ov / len(ref), ov / len(out)
says('E9', 'accuracy %s, precision %s, recall %s, F1 %s; ROUGE-1 recall %s, precision %s, F1 %s' % (
    pct((tp + tn) / 100), f(P), f(R), f(F1), f(rr), f(rp), f(2 * rr * rp / (rr + rp))))
done('E9')

says('G4', 'loss %s in the wrong order and %s for equal scores; the replies tie at β = %.2f' % (
    f(-math.log(sig(0.5 - 2.0))), f(-math.log(sig(0))), (2.6 - 2.0) / (6.0 - 1.0)))
done('G4')

# ---- L13 PEFT
lora = lambda r, d, k: r * (d + k)
says('D13', '%s trainable parameters, %s of %s' % (c(lora(8, 4096, 4096)), pct(lora(8, 4096, 4096) / 4096 ** 2, 2), c(4096 ** 2)))
done('D13')

says('D14', 'prompt tuning %s; prefix tuning %s' % (c(20 * 768), c(2 * 12 * 10 * 768)))
done('D14')

l15 = 32 * 2 * lora(16, 4096, 4096)
says('D15', '%s trainable parameters, %s of the model' % (c(l15), pct(l15 / 7e9, 2)))
done('D15')

says('E5', '%s trainable parameters, %s of the matrix' % (c(lora(4, 768, 768)), pct(lora(4, 768, 768) / 768 ** 2, 2)))
done('E5')

W0 = [[1, 0], [0, 1]]
B = [[1], [2]]
A = [[0.5, -0.5]]
BA = [[B[i][0] * A[0][j] for j in range(2)] for i in range(2)]
W = [[W0[i][j] + 2 / 1 * BA[i][j] for j in range(2)] for i in range(2)]
x = [2, 1]
y = [sum(W[i][j] * x[j] for j in range(2)) for i in range(2)]
mat = lambda M: '[' + ', '.join('[' + ', '.join(f(v, 0) for v in row) + ']' for row in M) + ']'
says('F5', 'W = %s; output %s; r = 16 trains %s parameters' % (mat(W), '[' + ', '.join(f(v, 0) for v in y) + ']', c(lora(16, 4096, 4096))))
body_says('F5', '(0.78% of 16,777,216)')
ok(abs(lora(16, 4096, 4096) / 4096 ** 2 - 0.0078) < 0.00005, 'F5 share')
done('F5')

adapter = 2 * 768 * 64 + 64 + 768
says('G5', 'adapters %s; LoRA %s; prefix tuning %s; prompt tuning %s' % (
    c(24 * adapter), c(24 * lora(8, 768, 768)), c(2 * 12 * 20 * 768), c(20 * 768)))
body_says('G5', c(adapter))
done('G5')

# ---- L14 SLMs and quantization
gb = lambda n, b: n * b / 1e9
g = lambda v: ('%g' % v)
says('D16', '%s GB, %s GB, %s GB and %s GB' % tuple(g(gb(7e9, b)) for b in (4, 2, 1, 0.5)))
done('D16')

w = [0.62, -1.27, 0.044, 0.9]
s = max(abs(v) for v in w) / 127
q = [round(v / s) for v in w]
wh = [v * s for v in q]
says('D17', 'q = [%s]; dequantized %s; largest error %s' % (
    ', '.join(f(v, 0) for v in q), vec(wh, 2), f(max(abs(a_ - b_) for a_, b_ in zip(w, wh)))))
done('D17')

s = 2 / 255
z = round(0.5 / s)
q3 = round(0.3 / s) + z
ok(round(-0.5 / s) + z == 0 and round(1.5 / s) + z == 255, 'F6 range ends')
says('F6', 's = %s, z = %d, q(0.3) = %d, dequantized %s' % (f(s, 5), z, q3, f((q3 - z) * s)),
     '4-bit memory %s GB, %s GB and %s GB' % tuple(g(gb(n_, 0.5)) for n_ in (1e9, 3e9, 7e9)))
done('F6')

says('G6', '; '.join('%d B: %s, %s and %s GB' % (n_, g(gb(n_ * 1e9, 2)), g(gb(n_ * 1e9, 1)), g(gb(n_ * 1e9, 0.5)))
                     for n_ in (1, 3, 7)))
done('G6')

# ---- L15 distillation and deployment
says('D18', 'T = 1 gives %s; T = 4 gives %s' % (vec(softmax([4, 1, 0])), vec(softmax([4, 1, 0], 4))))
done('D18')

soft = [0.543, 0.257, 0.200]
stu = [0.5, 0.3, 0.2]
ok(vec(softmax([4, 1, 0], 4)) == vec(soft), 'F7 stated targets')
says('F7', 'soft targets at T = 2 are %s; soft-target cross-entropy %s' % (
    vec(softmax([4, 1, 0], 2)), f(-sum(a_ * math.log(b_) for a_, b_ in zip(soft, stu)))))
body_says('F7', 'about %s' % f(-sum(a_ * math.log(a_) for a_ in soft)))
done('F7')

day = 300 * 400 / 1000 * 0.10 + 300 * 100 / 1000 * 0.40
says('D19', '₹%g per day and ₹%g per month' % (day, 30 * day))
done('D19')
body_says('E7', '₹720')

api = 30 * day
says('G7', 'break-even %.1f months at 300 messages a day and %.1f months at 3,000 a day' % (
    30000 / (api - 300), 30000 / (10 * api - 300)))
done('G7')

# ---- L16 responsible use
says('D20', '72%% and 18%%; a fall of %d percentage points, %s relative' % (72 - 18, pct((72 - 18) / 72)))
done('D20')
says('F8', '%s before and %s after; a fall of %.1f percentage points, %s relative' % (
    pct(6 / 40), pct(1 / 40), 100 * (6 / 40 - 1 / 40), pct((6 - 1) / 6)))
done('F8')

for q in numericals:
    ok(q in checked, '%s is a numerical but was not recomputed' % q)
ok(checked <= set(numericals), 'recomputed questions are all numericals: %s' % sorted(checked - set(numericals)))

print('qb-nlp-u2: %d questions (%s); %d numericals recomputed; %d checks passed.' % (
    len(order), ' '.join('%s%d' % (s, TARGET[s]) for s in TARGET), len(checked), COUNT[0]))
print('D split: %d direct, %d multi-step.' % (len(direct), len(multi)))
