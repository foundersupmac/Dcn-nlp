"""Verify the DCN Unit 1 question bank (question-banks/src/dcn-u1.md).

1. Structure: section counts A25 B20 C15 D20 E10 F8 G8, numbering, a lecture
   tag on every question, an answer block after every question, [direct] or
   [multi-step] on every numerical with at least 80% [direct], the contents
   tables agree with the questions, no dashes, no raw HTML, no MCQ.
2. Numericals: every numerical (Section D and every [num] question) is
   recomputed here in Python and the stated final answer is asserted.

Run from anywhere:  python3 tools/verify/qb-dcn-u1.py
Needs only python3. Writes nothing."""
import math
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(os.path.dirname(os.path.dirname(ROOT)), 'private', 'question-banks', 'full-dec18', 'dcn-u1.md')  # full bank with answers, kept outside the repo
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
Q = {}          # id -> dict(sec, num, stem, answer, lec, tags)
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
    Q[qid] = dict(sec=m.group(1), num=int(m.group(2)), stem=stem,
                  answer=am.group(1), lec=int(lm.group(1)),
                  tags=re.findall(r'\[([^\]]+)\]', lead))
    order.append(qid)
    ok(len(Q) == len(order), 'duplicate question id %s' % qid)


def final(qid):
    """The stated final answer line: the bold **Answer: ...** line."""
    m = re.search(r'\*\*Answer: (.*?)\*\*', Q[qid]['answer'])
    ok(m is not None, '%s has no **Answer: ...** line' % qid)
    return m.group(1)


def says(qid, *parts):
    """Each part must appear in the question's stated final answer."""
    line = final(qid)
    for p in parts:
        ok(p in line, '%s final answer should contain %r; it reads %r' % (qid, p, line))


def body_says(qid, *parts):
    """Each part must appear somewhere in the model answer (working)."""
    a = Q[qid]['answer']
    for p in parts:
        ok(p in a, '%s answer should contain %r' % (qid, p))


def c(n):
    """Whole number with thousands commas, as the bank writes them."""
    return '{:,}'.format(n)


def r(x, d):
    return '%.*f' % (d, x)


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

# contents table: questions and marks per section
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

# lecture index table: every question exactly once, in its own lecture row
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

# writing rules
ok('—' not in TEXT and '–' not in TEXT, 'no em or en dashes')
ok(not re.search(r'<[a-zA-Z/][^>]*>', TEXT), 'no raw HTML')
ok('\\frac' not in TEXT and '$' not in TEXT, 'no LaTeX')
ok(not re.search(r'which of the following|choose the correct|^\s*\(?[a-d]\)\s.*\n\s*\(?[b-d]\)\s', TEXT, re.I | re.M),
   'no multiple-choice questions')

# every syllabus phrase of the unit asked at least once (keyword in a question stem)
SYLLABUS = {
    'Uses of computer network': r'uses of computer networks',
    'Network hardware: LAN, MAN, WAN': r'LAN, MAN and WAN|network hardware',
    'Protocol hierarchies': r'protocol hierarchies',
    'Design issues for layers': r'design issues',
    'Connection-oriented and connectionless services': r'connection-oriented and connectionless',
    'OSI model': r'OSI',
    'TCP/IP model': r'TCP/IP reference model|TCP/IP model',
    'Comparison of OSI and TCP/IP model': r'OSI and TCP/IP reference models',
    'Data and signals': r'analog and digital signals|signal',
    'Periodic analog signals': r'periodic analog signals',
    'Digital signals': r'digital signals?',
    'Transmission impairment': r'transmission impairment',
    'Data rate limits': r'Nyquist|Shannon',
    'Performance': r'performance',
    'Multiplexing': r'FDM|TDM|multiplex',
    'Spread spectrum': r'spread spectrum|FHSS|DSSS',
    'Guided media': r'twisted-pair|coaxial|fibre',
    'Circuit switched networks': r'circuit switching',
    'Datagram networks': r'datagram',
    'Virtual circuit networks': r'virtual-circuit',
    'Data link layer: introduction': r'data link layer: its place',
    'Error detection and correction': r'CRC|Hamming|checksum|parity',
    'Data link control services': r'data link control services',
    'Data link layer protocols': r'data link layer protocols|Stop-and-Wait|PPP|HDLC',
}
stems = '\n'.join(Q[q]['stem'] for q in order)
for phrase, pat in SYLLABUS.items():
    ok(re.search(pat, stems, re.I), 'syllabus phrase not asked: ' + phrase)

# ---------------------------------------------------------------- numericals
checked = set()


def done(*ids):
    checked.update(ids)


def g1(x):
    """Round to one decimal place, as the bank writes it."""
    return ('%.1f' % x).replace('-', '−')


# ---- L1 topologies
def mesh(n):
    return n * (n - 1) // 2, n - 1, n * (n - 1)


links, per, tot = mesh(12)
says('D1', '%d links, %d ports per device, %d ports in all' % (links, per, tot), 'a star needs %d cables' % 12)
done('D1')
says('D2', 'mesh %d, star %d, ring %d, bus 1 backbone + %d drop lines' % (mesh(8)[0], 8, 8, 8))
done('D2')
links, per, tot = mesh(20)
says('G1', 'full mesh %d links, %d ports per device, %d ports' % (links, per, tot), 'star %d cables' % 20)
done('G1')
body_says('A4', 'n(n − 1)/2')

# ---- L2 / L3 encapsulation
sent = 1200 + 4 * 25
says('D3', '%d bytes sent' % sent, 'efficiency %s%%' % g1(100 * 1200 / sent), 'overhead %s%%' % g1(100 * 100 / sent))
done('D3')
fr = 500 + 20 + 20 + 18
says('D4', '%d-byte frame' % fr, 'efficiency %s%%' % g1(100 * 500 / fr))
done('D4')
seg = 3000 + 20
nfr = math.ceil(seg / 1000)
total = seg + nfr * (20 + 18)
says('D5', '%d frames' % nfr, '%d bytes sent' % total, 'efficiency %s%%' % g1(100 * 3000 / total))
done('D5')

# ---- L4 signals
says('D6', '%g kHz' % (1 / 0.5e-3 / 1e3), '%g m in air' % (3e8 / 2e6), '%g m in the cable' % (2e8 / 2e6))
done('D6')
says('D7', 'bandwidth %d kHz' % (7 - 1), 'lowest frequency %d kHz' % (100 - 30))
done('D7')
bpl = int(math.log2(16))
says('D8', '%d bits per level' % bpl, '%d bps' % (1000 * bpl), 'bit duration %g ms' % (1e3 / (1000 * bpl)),
     '%d levels' % 2 ** 5)
done('D8')
rate = 120 * 30 * 80 * 8 // 60
ok(120 * 30 * 80 * 8 % 60 == 0, 'D9 whole bit rate')
says('D9', '%s bps' % c(rate), 'bit duration %.2f µs' % (1e6 / rate), 'bandwidth %g kHz' % (rate / 2 / 1e3))
body_says('D9', c(120 * 30 * 80 * 8), '%s Hz' % c(rate // 2))
done('D9')
T = 1 / 250e3
says('F4', 'period %g µs' % (T * 1e6), 'phase 90°', 'wavelength %g m' % (2e8 / 250e3), 'bandwidth %d kHz' % (200 - 20))
done('F4')
n = 1e6
says('G3', '%d bits per level' % math.log2(8), '%g µs' % (1e6 / n), '%g m' % (2e8 / n),
     '%g kHz with the first harmonic' % (n / 2 / 1e3), '%g MHz up to the fifth' % (5 * n / 2 / 1e6))
done('G3')
body_says('A11', '4000 Hz')
body_says('B9', '20 ms')

# ---- L5 data rate limits and performance
says('D10', 'loss %s dB' % g1(10 * math.log10(5 / 20)), 'SNR = %d' % (2e-3 / 1e-6),
     '%s dB' % g1(10 * math.log10(2e-3 / 1e-6)))
done('D10')
cap = 4000 * math.log2(1 + 10 ** (30 / 10))
says('D11', 'C ≈ %s bps' % c(round(cap)))
body_says('D11', '%.4f' % math.log2(1001), c(4000 * 30 // 3))
done('D11')
C12 = 2e6 * math.log2(1 + 255)
L12 = 2 ** (12e6 / (2 * 2e6))
says('D12', 'limit %g Mbps' % (C12 / 1e6), '%d levels for 12 Mbps' % L12)
done('D12')
L = 2 ** (160e3 / (2 * 20e3))
snr = 2 ** (160e3 / 20e3) - 1
ok(math.isclose(math.sqrt(1 + snr), L), 'E6 L = sqrt(1 + SNR)')
says('E6', '%d levels' % L, 'SNR of at least %d (%s dB)' % (snr, g1(10 * math.log10(snr))))
done('E6')
thr = 15000 * 8000 / 60
says('F5', 'throughput %g Mbps' % (thr / 1e6), 'bandwidth-delay product %s bits' % c(round(20e6 * 0.005)))
ok(thr / 20e6 == 0.1, 'F5 one tenth')
done('F5')
prop = 6e6 / 2e8
trans = 5e6 * 8 / 100e6
lat = prop + trans + 2e-3 + 1e-3
ok(trans > prop, 'G4 transmission dominates')
says('G4', 'latency = %g ms' % round(lat * 1e3, 6), 'transmission time (%g ms) dominates' % (trans * 1e3))
done('G4')

# ---- L6 multiplexing, spread spectrum, media
says('D13', 'minimum bandwidth %d kHz = %g MHz' % (6 * 200 + 5 * 20, (6 * 200 + 5 * 20) / 1000))
done('D13')
frame = 5 * 2 + 1
frate = 100000 // 2
says('D14', '%d-bit frames' % frame, '%s frames/s' % c(frate), '%d kbps' % (frame * frate // 1000),
     'frame duration %g µs' % (1e6 / frate))
done('D14')
says('D15', '%d frequencies' % 2 ** 5, 'B_ss = %g MHz' % (2 ** 5 * 100e3 / 1e6), '%d Mcps' % 11)
done('D15')
theta = math.degrees(math.asin(1.45 / 1.50))
says('E7', 'θc ≈ %s°' % g1(theta))
body_says('E7', '%.4f' % (1.45 / 1.50))
done('E7')

BARKER = '10110111000'


def xor(a, b):
    return ''.join('1' if x != y else '0' for x, y in zip(a, b))


chips0 = xor(BARKER, '0' * 11)
chips1 = xor(BARKER, '1' * 11)
rx = '01001100111'
x = xor(rx, BARKER)
bit = '1' if x.count('1') > 5 else '0'
ok(sum(a != b for a, b in zip(rx, chips1)) == 1, 'F6 one chip in error')
says('F6', 'bit 0 → %s' % chips0, 'bit 1 → %s' % chips1, 'decode to bit %s' % bit)
body_says('F6', x)
done('F6')
fdm = 12 * 4 + 11 * 1
says('G5', '(a) %d kHz' % fdm, '(b) %d kbps, slot %.3f ms, frame %g ms' % (3, 1 / 3, 1),
     '(c) %d address bits' % math.ceil(math.log2(10)))
done('G5')


# ---- L7 switching and framing
def delays(x, b, k, d, s, p):
    circuit = s + x / b + k * d
    dgram = x / b + (k - 1) * p / b + k * d
    vc = s + x / b + (k - 1) * p / b + k * d
    return [round(v * 1e3, 6) for v in (circuit, dgram, vc)]


ci, dg, vc = delays(40000, 2e6, 5, 1e-3, 15e-3, 2000)
ok(dg < ci < vc, 'D17 order')
says('D17', 'circuit %g ms' % ci, 'datagram %g ms' % dg, 'virtual circuit %g ms' % vc, 'datagram is fastest')
done('D17')
ci, dg, vc = delays(12000, 10e6, 3, 1000e3 / 2e8, 10e-3, 12000)
says('G6', 'datagram %g ms' % dg, 'circuit %g ms' % ci, 'virtual circuit %g ms' % vc)
done('G6')


def stuff(bits):
    out, run = '', 0
    for b in bits:
        out += b
        run = run + 1 if b == '1' else 0
        if run == 5:
            out += '0'
            run = 0
    return out


def destuff(bits):
    out, run, skip = '', 0, False
    for b in bits:
        if skip:
            skip = False
            run = 0
            continue
        out += b
        run = run + 1 if b == '1' else 0
        if run == 5:
            skip = True
    return out


FLAG = '01111110'
d16 = '0111111011111110'
s16 = stuff(d16)
ok(destuff(s16) == d16 and '111111' not in s16, 'D16 stuffing round trip')
says('D16', '%s, with %d bits stuffed' % (s16, len(s16) - len(d16)), 'frame %s %s %s' % (FLAG, s16, FLAG))
done('D16')


def byte_stuff(items):
    out = []
    for it in items:
        if it in ('FLAG', 'ESC'):
            out.append('ESC')
        out.append(it)
    return out


def char_count(seq):
    frames, i = [], 0
    while i < len(seq):
        frames.append(seq[i:i + seq[i]])
        i += seq[i]
    return frames


frames = char_count([4, 1, 2, 3, 3, 7, 8, 5, 6, 6, 6, 6])
ok([len(f) - 1 for f in frames] == [3, 2, 4], 'E9 data bytes per frame')
bs = ' '.join(byte_stuff(['A', 'ESC', 'B', 'FLAG']))
s9 = stuff('11111111')
says('E9', '%d frames by count' % len(frames), 'byte-stuffed %s' % bs, 'bit-stuffed %s' % s9)
body_says('E9', ', '.join('(%s)' % ' '.join(map(str, f)) for f in frames), 'FLAG %s FLAG' % bs)
done('E9')
cc = char_count([4, 1, 2, 3, 3, 7, 8, 5, 6, 6, 6, 6])
body_says('C13', ' | '.join(' '.join(map(str, f)) for f in cc))
bad = [5, 1, 2, 3, 3, 7, 8, 5, 6, 6, 6, 6]
ok(bad[5] == 7, 'C13 damaged count makes 7 the next count')

# ---- L8 error control
def hd(a, b):
    return sum(x != y for x, y in zip(a, b))


code = ['00000', '01011', '10101', '11110']
dmin = min(hd(a, b) for i, a in enumerate(code) for b in code[i + 1:])
says('D18', 'd = %d' % hd('1011010', '1101011'), 'dmin = %d' % dmin,
     'detects up to %d errors and corrects %d' % (dmin - 1, (dmin - 1) // 2))
for i, a in enumerate(code):
    for b in code[i + 1:]:
        body_says('D18', 'd(%s, %s) = %d' % (a, b, hd(a, b)))
done('D18')
body_says('B18', 's + 1 = 3 + 1 = 4', '2t + 1 = 2 × 2 + 1 = 5')
r = next(r for r in range(1, 10) if 2 ** r >= 7 + r + 1)
body_says('B19', 'r = %d check bits' % r, '%d bits' % (7 + r))


def crc_rem(word, g):
    r = len(g) - 1
    a = list(word)
    for i in range(len(word) - r):
        if a[i] == '1':
            for j in range(len(g)):
                a[i + j] = '1' if a[i + j] != g[j] else '0'
    return ''.join(a[-r:])


def crc(data, g):
    return crc_rem(data + '0' * (len(g) - 1), g)


r19 = crc('1011001', '1101')
ok(crc_rem('1011001' + r19, '1101') == '000', 'D19 codeword divisible')
says('D19', 'CRC = %s' % r19, 'codeword %s' % ('1011001' + r19))
done('D19')
r7 = crc('100100', '1101')
cw = '100100' + r7
bad = cw[:3] + ('0' if cw[3] == '1' else '1') + cw[4:]
says('G7', 'CRC = %s' % r7, 'codeword %s' % cw, 'syndrome is %s' % crc_rem(bad, '1101'))
body_says('G7', 'Quotient 111101', bad)
ok(crc_rem(cw, '1101') == '000', 'G7 codeword divisible')
done('G7')
ok(crc('1101011011', '10011') == '1110', 'notes CRC example')


def checksum(words):
    s = sum(int(w, 2) for w in words)
    total = s
    while s > 255:
        s = (s & 255) + (s >> 8)
    return total, format(s, '08b'), format(255 - s, '08b')


tot, wrapped, ck = checksum(['11010101', '01101110', '10001111'])
ok(int(wrapped, 2) + int(ck, 2) == 255, 'D20 receiver sum all 1s')
says('D20', 'checksum %s' % ck)
body_says('D20', str(tot), wrapped)
done('D20')


def hamming74(data):
    c = [0] * 8
    c[3], c[5], c[6], c[7] = map(int, data)
    c[1] = (c[3] + c[5] + c[7]) % 2
    c[2] = (c[3] + c[6] + c[7]) % 2
    c[4] = (c[5] + c[6] + c[7]) % 2
    return ''.join(map(str, c[1:]))


def syndrome(word):
    c = [0] + list(map(int, word))
    s1 = (c[1] + c[3] + c[5] + c[7]) % 2
    s2 = (c[2] + c[3] + c[6] + c[7]) % 2
    s4 = (c[4] + c[5] + c[6] + c[7]) % 2
    return s4 * 4 + s2 * 2 + s1


cw = hamming74('1101')
rx = cw[:4] + ('0' if cw[4] == '1' else '1') + cw[5:]
syn = syndrome(rx)
says('F8', 'codeword %s' % cw, 'syndrome %s points to bit %d' % (format(syn, '03b'), syn))
body_says('F8', 'Received %s' % rx)
ok(syn == 5 and hamming74('1011') == '0110011', 'F8 syndrome and notes example')
done('F8')

tf = 1000 / 2e6
U = tf / (tf + 0.02)
says('E10', 'utilisation %s%%' % g1(100 * U), 'about %s%% by the quick estimate' % g1(100 * 1000 / (2e6 * 0.02)))
done('E10')

m = 3
gbn, sr = 2 ** m - 1, 2 ** (m - 1)
sent, lost = 7, 2
says('G8', 'windows %d (Go-Back-N) and %d (Selective Repeat)' % (gbn, sr),
     'Go-Back-N resends %d frames (%d transmissions)' % (sent - lost, sent + sent - lost),
     'Selective Repeat resends 1 frame (%d transmissions)' % (sent + 1))
done('G8')

# every numerical must have been recomputed
for q in numericals:
    ok(q in checked, '%s is a numerical but was not recomputed' % q)

print('qb-dcn-u1: %d questions (%s); %d numericals recomputed; %d checks passed.' % (
    len(order), ' '.join('%s%d' % (s, TARGET[s]) for s in TARGET), len(checked), COUNT[0]))
print('D split: %d direct, %d multi-step.' % (len(direct), len(multi)))
