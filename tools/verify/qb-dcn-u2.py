"""Verify the DCN Unit 2 question bank (question-banks/src/dcn-u2.md).

1. Structure: section counts A25 B20 C15 D20 E10 F8 G8, numbering, a lecture
   tag on every question, an answer block after every question, [direct] or
   [multi-step] on every numerical with at least 80% [direct], the contents
   tables agree with the questions, no dashes, no raw HTML, no MCQ.
2. Numericals: every numerical (Section D and every [num] question) is
   recomputed here in Python and the stated final answer is asserted.

Run from anywhere:  python3 tools/verify/qb-dcn-u2.py
Needs only python3. Writes nothing."""
import ipaddress
import math
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(os.path.dirname(os.path.dirname(ROOT)), 'private', 'question-banks', 'full-dec18', 'dcn-u2.md')  # full bank with answers, kept outside the repo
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
    'Random access': r'ALOHA|CSMA',
    'Controlled access': r'controlled access|token|polling|bit-map|binary countdown',
    'Channelization': r'channelization|CDMA|FDMA|TDMA',
    'Connecting devices': r'connecting devices|hub|switch|repeater|gateway',
    'Network layer introduction': r'routing and forwarding|MTU',
    'Network layer services': r'services of the network layer',
    'Packet switching': r'packet switching',
    'Network layer performance': r'network-layer performance|delay|throughput',
    'IPv4 addressing': r'classful|classless|block|mask',
    'Forwarding of IP packet': r'forwarding table|longest prefix|[Ff]orward packets',
    'Introduction of unicast routing': r'optimality|sink tree',
    'Unicast routing algorithms': r'distance vector|link state|Dijkstra',
    'Introduction of multicast routing': r'multicast',
    'Services provided to the upper layers': r'services does the transport layer provide',
    'Transport service primitives': r'primitives',
    'Addressing (transport)': r'TSAP|addressing in the transport layer',
    'Connection establishment': r'connection establishment|handshake',
    'Connection release': r'connection release|two-army',
    'Flow control': r'flow control',
    'Multiplexing': r'multiplexing',
    'Electronic mail': r'electronic mail|SMTP|POP3',
    'World Wide Web: architectural': r'architecture of the World Wide Web|URL',
    'HTTP': r'HTTP',
    'FTP': r'FTP',
    'SMTP': r'SMTP',
}
stems = '\n'.join(Q[q]['stem'] for q in order)
for phrase, pat in SYLLABUS.items():
    ok(re.search(pat, stems, re.I), 'syllabus phrase not asked: ' + phrase)

# ---------------------------------------------------------------- numericals
checked = set()


def done(*ids):
    checked.update(ids)


# D1 ALOHA frame time and load
tfr = 500 / 100e3
ok(abs(tfr - 0.005) < 1e-12, 'D1 Tfr')
says('D1', 'Tfr = %g ms' % (tfr * 1e3), 'vulnerable time %g ms (pure)' % (2 * tfr * 1e3),
     '%g ms (slotted)' % (tfr * 1e3), 'G = %g' % (100 * tfr))
done('D1')

# D2 pure ALOHA
tfr = 200 / 200e3
G = 500 * tfr
S = G * math.exp(-2 * G)
says('D2', 'G = %g' % G, 'S = %s' % r(S, 3), 'about %d frames/s' % round(S / tfr))
body_says('D2', '92')
ok(round(500 * S) == 92, 'D2 wrong shortcut value is 92')
done('D2')

# D3 slotted ALOHA
tfr = 1000 / 2e6
G = 1000 * tfr
S = G * math.exp(-G)
says('D3', 'G = %g' % G, 'S = %s' % r(S, 3), 'about %d frames/s' % round(S / tfr))
done('D3')

# D4 CSMA/CD minimum frame
bits = round(2 * 25.6e-6 * 10e6)
says('D4', '%d bits = %d bytes' % (bits, bits // 8))
done('D4')

# D5
tp = 400 / 2e8
bits = round(2 * tp * 1e9)
says('D5', 'Tp = %g µs' % (tp * 1e6), '%d bits = %d bytes' % (bits, bits // 8),
     'R from 0 to %d' % (2 ** 4 - 1))
done('D5')

# CDMA helpers
W4 = {'A': [1, 1, 1, 1], 'B': [1, -1, 1, -1], 'C': [1, 1, -1, -1], 'D': [1, -1, -1, 1]}


def walsh(n):
    w = [[1]]
    while len(w) < n:
        w = [row + row for row in w] + [row + [-x for x in row] for row in w]
    return w


ok(walsh(4) == [W4[k] for k in 'ABCD'], 'W4 rows match the convention')


def decode(ch):
    out = {}
    for k, code in W4.items():
        v = sum(a * b for a, b in zip(ch, code)) / 4
        out[k] = {1: '1', -1: '0', 0: 'silent'}[v]
    return out


dec = decode([1, 3, -1, 1])
says('D6', 'A sent %s' % dec['A'], 'B sent %s' % dec['B'], 'C sent %s' % dec['C'],
     'D was %s' % dec['D'])
ok(dec == {'A': '1', 'B': '0', 'C': '1', 'D': 'silent'}, 'D6 decode')
done('D6')

# D7 binary countdown and bit-map
N, d = 64, 500
ov = int(math.log2(N))
says('D7', 'binary countdown %d bits, %s%%' % (ov, r(100 * d / (d + ov), 1)),
     'bit-map %s%% at low load and %s%% at high load' % (r(100 * d / (d + N), 1), r(100 * d / (d + 1), 1)))
done('D7')

# D8 throughput
bits = 5 * 10 ** 6 * 8
says('D8', 'throughput %d Mbps' % min(10, 4, 8), '%g s' % (bits / (min(10, 4, 8) * 1e6)),
     '%g s after the upgrade' % (bits / (min(10, 12, 8) * 1e6)))
done('D8')


# D9 end-to-end delay
def e2e(L, R, dist, s, n, pr, qu):
    return (n + 1) * (L / R + dist / s + pr) + n * qu


dly = e2e(8000, 2e6, 1e6, 2e8, 3, 0.5e-3, 1e-3)
says('D9', 'end-to-end delay = %g ms' % round(dly * 1e3, 6))
done('D9')


# fragmentation
def frags(total, hdr, mtu):
    data = total - hdr
    per = (mtu - hdr) // 8 * 8
    out, off = [], 0
    while data > 0:
        take = min(per, data)
        data -= take
        out.append((take + hdr, off // 8, 1 if data > 0 else 0))
        off += take
    return out


fr = frags(3000, 20, 1000)
ok(len(fr) == 4, 'D10 four fragments')
says('D10', *['(%d bytes, offset %d, M = %d)' % f for f in fr])
done('D10')


# IPv4 blocks
def block(addr):
    net = ipaddress.ip_interface(addr).network
    return net, str(net.netmask), str(net.network_address), str(net.broadcast_address), net.num_addresses


net, mask, first, last, n = block('190.87.140.202/29')
says('D11', 'mask %s' % mask, 'first %s' % first, 'last %s' % last, '%d addresses' % n, '%d hosts' % (n - 2))
done('D11')
net, mask, first, last, n = block('172.16.45.14/20')
says('D12', 'mask %s' % mask, 'first %s' % first, 'last %s' % last, '%s addresses' % n)
done('D12')

subs = list(ipaddress.ip_network('200.10.20.0/24').subnets(prefixlen_diff=3))
ok(len(subs) == 8, 'D13 eight subnets')
s0 = subs[0]
says('D13', '/%d' % s0.prefixlen, 'mask %s' % s0.netmask,
     '%d addresses (%d hosts)' % (s0.num_addresses, s0.num_addresses - 2),
     *['%s to %s' % (s.network_address, s.broadcast_address) for s in (subs[0], subs[1], subs[7])])
done('D13')


def lpm(table, dest):
    best = None
    for prefix, iface in table:
        nw = ipaddress.ip_network(prefix)
        if ipaddress.ip_address(dest) in nw and (best is None or nw.prefixlen > best[0]):
            best = (nw.prefixlen, iface)
    return best[1]


T14 = [('60.20.10.64/26', 'm2'), ('60.20.10.0/24', 'm1'), ('60.20.8.0/22', 'm0'), ('0.0.0.0/0', 'm3')]
says('D14', *['%s → %s' % (a, lpm(T14, a)) for a in ('60.20.10.70', '60.20.10.5', '60.20.9.200', '60.20.12.1')])
done('D14')


# D15 Bellman-Ford step
def bf(links, reports):
    best = min(links, key=lambda v: (links[v] + reports[v], v))
    return links[best] + reports[best], best


cost, via = bf({'A': 3, 'B': 6, 'C': 2}, {'A': 7, 'B': 2, 'C': 9})
cost2, via2 = bf({'A': 3, 'B': 10, 'C': 2}, {'A': 7, 'B': 2, 'C': 9})
says('D15', 'cost %d via %s' % (cost, via), 'cost %d via %s' % (cost2, via2))
done('D15')


# TCP handshake
def hs(x, y, nbytes):
    return dict(syn=x, synack=(y, x + 1), ack=(x + 1, y + 1), data=(x + 1, x + nbytes), sack=x + 1 + nbytes)


h = hs(5200, 9000, 300)
says('D16', 'SYN seq %d' % h['syn'], 'SYN+ACK seq %d, ack %d' % h['synack'],
     'ACK seq %d, ack %d' % h['ack'], 'data seq %d, bytes %d to %d' % (h['data'][0], *h['data']),
     'server ack %d' % h['sack'])
done('D16')

# D17 windows
says('D17', *['GBN %d, SR %d' % (2 ** m - 1, 2 ** (m - 1)) for m in (4, 5, 7)])
done('D17')

# D18 utilisation
tt = 2000 / 4e6
a = 5e-3 / tt
says('D18', 'a = %g' % a, 'window %d for 100%%' % (1 + 2 * a),
     'stop-and-wait %s%%' % r(100 / (1 + 2 * a), 1), 'W = 5 gives %s%%' % r(100 * 5 / (1 + 2 * a), 1))
done('D18')

# D19 receiver window
rw = 16000 - 6000
says('D19', 'rwnd = %s bytes' % c(rw), 'at most %g Mbps' % (rw * 8 / 0.05 / 1e6))
done('D19')


# HTTP timing
def http(n, k=None):
    return dict(nonp=2 * (n + 1), pers=n + 2, pipe=3 if n else 2,
                par=(2 + 2 * math.ceil(n / k)) if k else None)


hh = http(6)
says('D20', '(a) %d RTT = %d ms' % (hh['nonp'], hh['nonp'] * 30), '(b) %d RTT = %d ms' % (hh['pers'], hh['pers'] * 30),
     '(c) %d RTT = %d ms' % (hh['pipe'], hh['pipe'] * 30))
done('D20')


# E3 binary countdown
def countdown(stations):
    alive = list(stations)
    width = len(stations[0])
    for i in range(width):
        orbit = max(s[i] for s in alive)
        alive = [s for s in alive if s[i] == orbit]
    assert len(alive) == 1
    return alive[0]


st = ['0110', '0011', '0101', '0100']
w1 = countdown(st)
w2 = countdown([s for s in st if s != w1])
ok(w1 == max(st) and w2 == max(s for s in st if s != w1), 'E3 highest address wins')
says('E3', 'round 1 winner %s (station %d)' % (w1, int(w1, 2)), 'round 2 winner %s (station %d)' % (w2, int(w2, 2)))
done('E3')

# E4 worked example inside the answer
ok(round(e2e(10000, 1e6, 2e6, 2e8, 2, 1e-3, 2e-3) * 1e3, 6) == 67, 'E4 example 67 ms')
body_says('E4', '67 ms')

# E8 UDP header
hexs = 'C350 0035 0024 6B1A'.split()
sp, dp, ln = int(hexs[0], 16), int(hexs[1], 16), int(hexs[2], 16)
ok(sp >= 49152 and dp < 1024, 'E8 ephemeral source, well-known destination')
says('E8', 'source port %d' % sp, 'destination port %d' % dp, 'length %d bytes' % ln, 'data %d bytes' % (ln - 8))
done('E8')


# E9 GBN vs SR, burst model
def resend(window, lost):
    gbn = window - lost
    return gbn, 1


g, s = resend(5, 1)
says('E9', 'Go-Back-N resends %d frames (%d transmissions)' % (g, 5 + g),
     'Selective Repeat resends %d frame (%d transmissions)' % (s, 5 + s))
done('E9')

# F1 CDMA encode then decode
bitsF1 = {'A': 1, 'B': 1, 'C': -1, 'D': -1}
ch = [sum(bitsF1[k] * W4[k][i] for k in 'ABCD') for i in range(4)]
dec = decode(ch)
says('F1', 'channel [%s]' % ', '.join(str(x) for x in ch),
     'A %s, B %s, C %s, D %s' % (dec['A'], dec['B'], dec['C'], dec['D']))
done('F1')

# F3 classful waste and a /27 block
unused = 65536 - 2000
net, mask, first, last, n = block('167.199.170.82/27')
says('F3', '(a) %s addresses unused' % c(unused), '(b) %d addresses, %s to %s' % (n, first, last))
body_says('F3', '%s%%' % r(100 * unused / 65536, 1))
done('F3')


# F4 / C11 count to infinity in the line A-B-C-D-E after A-B fails
def dv_line(split_horizon):
    names = ['B', 'C', 'D', 'E']
    cost = {'B': 1, 'C': 2, 'D': 3, 'E': 4}
    hop = {'B': 'A', 'C': 'B', 'D': 'C', 'E': 'D'}
    nbrs = {'B': ['C'], 'C': ['B', 'D'], 'D': ['C', 'E'], 'E': ['D']}   # A-B is down
    rows = []
    for _ in range(100):
        new, newhop = {}, {}
        for x in names:
            best = None
            for v in nbrs[x]:
                adv = 16 if (split_horizon and hop[v] == x) else cost[v]
                val = min(16, 1 + adv)
                if best is None or val < best[0] or (val == best[0] and v == hop[x]):
                    best = (val, v)
            new[x], newhop[x] = best
        cost, hop = new, newhop
        rows.append(tuple(cost[x] for x in names))
        if all(v == 16 for v in rows[-1]):
            return rows
    raise AssertionError('no convergence')


plain = dv_line(False)
sh = dv_line(True)
says('F4', 'after exchanges 1 to 4 the costs (B, C, D, E) are ' + ', '.join('(%d, %d, %d, %d)' % t for t in plain[:4]),
     '%d exchanges until all show 16' % len(plain), 'with split horizon only %d exchanges' % len(sh))
body_says('F4', ', '.join('(%d, %d, %d, %d)' % t for t in sh))
for t in plain[:4]:
    body_says('F4', '| %d | %d | %d | %d |' % t)
body_says('C11', 'after %d exchanges instead of %d' % (len(sh), len(plain)))
done('F4')

# F7 HTTP with parallel connections
hh = http(4, 2)
says('F7', 'non-persistent %d ms' % (hh['nonp'] * 20), '2 parallel %d ms' % (hh['par'] * 20),
     'persistent %d ms' % (hh['pers'] * 20), 'pipelined %d ms' % (hh['pipe'] * 20))
done('F7')

# F8 FTP ports and connections
says('F8', 'PORT gives port %d' % (78 * 256 + 32), 'the 227 reply gives port %d' % (195 * 256 + 80),
     '%d TCP connections' % (1 + 2 + 3 + 1))
done('F8')

# G1 ALOHA at 250 frames/s
tfr = 200 / 200e3
G = 250 * tfr
Sp, Ss = G * math.exp(-2 * G), G * math.exp(-G)
says('G1', 'pure ALOHA about %d frames/s (S = %s)' % (round(Sp / tfr), r(Sp, 3)),
     'slotted ALOHA about %d frames/s (S = %s)' % (round(Ss / tfr), r(Ss, 3)))
done('G1')

# G2 CSMA/CD at 100 Mbps, 2 km
tp = 2000 / 2e8
bits = round(2 * tp * 100e6)
says('G2', 'Tp = %g µs' % (tp * 1e6), 'minimum frame %d bits = %d bytes' % (bits, bits // 8))
done('G2')

# G4 fragmentation and HLEN
fr = frags(4000, 20, 1420)
says('G4', *['(%d bytes, offset %d, M = %d)' % f for f in fr],
     'carries %d bytes of data' % (0x54 - 5 * 4))
done('G4')


# G5 VLSM, largest first, plus forwarding
def vlsm(base, needs):
    nw = ipaddress.ip_network(base)
    cur = int(nw.network_address)
    out = []
    for name, hosts in sorted(needs, key=lambda t: -t[1]):
        size = 1 << math.ceil(math.log2(hosts + 2))
        assert cur % size == 0
        sub = ipaddress.ip_network((cur, 32 - int(math.log2(size))))
        out.append((name, sub))
        cur += size
    return out, cur


plan, nxt = vlsm('210.45.88.0/24', [('Head office', 100), ('Branch 1', 50), ('Branch 2', 25)])
tbl = [(str(plan[2][1]), 'm2'), (str(plan[1][1]), 'm1'), ('210.45.88.0/24', 'm0'), ('0.0.0.0/0', 'm3')]
says('G5', *['%s (.%d to .%d)' % (s, int(s.network_address) & 255, int(s.broadcast_address) & 255) for _, s in plan],
     'free .%d to .255' % (nxt & 255),
     *['%s → %s' % (a, lpm(tbl, a)) for a in ('210.45.88.200', '210.45.88.150', '210.45.88.230')])
done('G5')


# G6 Dijkstra, ties alphabetical
def dijkstra(edges, src):
    g = {}
    for e, w in edges.items():
        u, v = e.split('-')
        g.setdefault(u, {})[v] = w
        g.setdefault(v, {})[u] = w
    dist = {n: math.inf for n in g}
    prev = {n: None for n in g}
    dist[src] = 0
    fixed = []
    while len(fixed) < len(g):
        u = min((n for n in g if n not in fixed), key=lambda n: (dist[n], n))
        fixed.append(u)
        for v, w in g[u].items():
            if v not in fixed and dist[u] + w < dist[v]:
                dist[v], prev[v] = dist[u] + w, u
    return dist, prev, fixed


def first_hop(prev, src, n):
    while prev[n] != src:
        n = prev[n]
    return n


E6 = {'A-B': 4, 'A-C': 2, 'B-C': 1, 'B-D': 5, 'C-D': 8, 'C-E': 10, 'D-E': 2, 'D-F': 6, 'E-F': 2}
dist, prev, fixed = dijkstra(E6, 'A')
says('G6', *['%s %d (via %s)' % (n, dist[n], prev[n]) for n in 'BCDEF'])
ok(all(first_hop(prev, 'A', n) == 'C' for n in 'BCDEF'), 'G6 next hop C for all')
body_says('G6', *['| %s | %d | %s |' % (n, dist[n], first_hop(prev, 'A', n)) for n in 'BCDEF'])
ok(fixed == ['A', 'C', 'B', 'D', 'E', 'F'], 'G6 fixing order')
done('G6')

# G7 handshake
h = hs(8000, 15000, 200)
says('G7', 'SYN seq %d' % h['syn'], 'SYN+ACK seq %d, ack %d' % h['synack'], 'ACK seq %d, ack %d' % h['ack'],
     'ack %d' % h['sack'])
body_says('G7', 'bytes %d to %d' % h['data'])
done('G7')

# numbers stated inside short answers
body_says('A2', '0.184')
ok(round(1 / (2 * math.e), 3) == 0.184, 'A2')
body_says('A22', c(round(1e6 * 0.02)) + ' bits')
body_says('C15', '4/3')

# every numerical must have been recomputed
for q in numericals:
    ok(q in checked, '%s is a numerical but was not recomputed' % q)

print('qb-dcn-u2: %d questions (%s); %d numericals recomputed; %d checks passed.' % (
    len(order), ' '.join('%s%d' % (s, TARGET[s]) for s in TARGET), len(checked), COUNT[0]))
print('D split: %d direct, %d multi-step.' % (len(direct), len(multi)))
