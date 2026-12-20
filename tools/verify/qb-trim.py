"""Check the shorter question banks (Dec 19): every question in
private/question-banks/src/<bank>.md is copied word for word, with its answer,
from the full bank in private/question-banks/full-dec18/ (whose numericals the
qb-*.py scripts recompute), and the counts and contents tables add up."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PRIV = os.path.join(os.path.dirname(os.path.dirname(ROOT)), 'private', 'question-banks')
TARGET = {'A': 10, 'B': 9, 'C': 7, 'D': 10, 'E': 5, 'F': 4, 'G': 4}
QRE = re.compile(r'^\*\*([A-G])(\d+)\.\*\* ', re.M)
n = 0
def blocks(text):
    ms = list(QRE.finditer(text)); out = {}
    for i, m in enumerate(ms):
        end = ms[i + 1].start() if i + 1 < len(ms) else len(text)
        b = text[m.end():end]
        b = re.split(r'\n## ', b)[0].strip()
        out[m.group(1) + m.group(2)] = b
    return out
for bank in ('dcn-u1', 'dcn-u2', 'nlp-u1', 'nlp-u2'):
    full = blocks(open(os.path.join(PRIV, 'full-dec18', bank + '.md'), encoding='utf8').read())
    text = open(os.path.join(PRIV, 'src', bank + '.md'), encoding='utf8').read()
    short = blocks(text)
    fullset = set(full.values())
    for qid, b in short.items():
        assert b in fullset, (bank, qid, 'not copied exactly'); n += 1
    for s, k in TARGET.items():
        ids = [q for q in short if q[0] == s]
        assert ids == [f'{s}{i}' for i in range(1, k + 1)], (bank, s, ids); n += 1
    assert len(short) == 49 and text.count('::: answer') == 49; n += 1
    assert '| Total | | 49 |' in text; n += 1
    d = [b for q, b in short.items() if q[0] == 'D']
    assert sum('[direct]' in b for b in d) == 8; n += 1
print(f'All {n} checks passed: 4 banks of 49 questions, 98 per subject.')
