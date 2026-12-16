"""Verify every number on DCN Unit 2 lectures 9 to 12 (scope dcn-l09-12).

1. Recomputes each worked example, answer box, exam answer, scroll-scene
   value and lab default with independent Python code, and checks that the
   value is shown on the page and, where the notes use it, in the notes.
2. Checks every answer box: the first accepted answer equals the Python value.
3. Checks the IPv4 models (blocks, subnet plans, longest prefix match,
   fragmentation, header checksum) on random cases against brute force.

Run from anywhere:  python3 tools/verify/dcn-l09-12.py
Needs only python3. Writes nothing."""
import html
import ipaddress
import math
import os
import random
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U2 = os.path.join(ROOT, 'dcn', 'unit-2')
NOTES = os.path.join(ROOT, 'notes', 'src', 'dcn')
random.seed(912)
COUNT = [0]


def eq(got, want, msg):
    COUNT[0] += 1
    assert got == want, '%s: got %r, expected %r' % (msg, got, want)


def norm(s):
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s))


RAW, PAGE, JS, NOTE = {}, {}, {}, {}
for n in (9, 10, 11, 12):
    with open(os.path.join(U2, 'lecture-%02d.html' % n), encoding='utf8') as f:
        RAW[n] = f.read()
    PAGE[n] = norm(RAW[n])
    with open(os.path.join(U2, 'lecture-%02d.js' % n), encoding='utf8') as f:
        JS[n] = f.read()
    with open(os.path.join(NOTES, 'L%02d.md' % n), encoding='utf8') as f:
        NOTE[n] = re.sub(r'\s+', ' ', f.read().replace('**', ''))


def shown(n, s, notes=False, js=False):
    COUNT[0] += 1
    where = JS[n] if js else PAGE[n]
    assert s in where, 'L%d %s should show %r' % (n, 'script' if js else 'page', s)
    if notes:
        COUNT[0] += 1
        assert s in NOTE[n], 'L%d notes should show %r' % (n, s)


def note(n, s):
    COUNT[0] += 1
    assert s in NOTE[n], 'L%d notes should show %r' % (n, s)


def answers(n):
    return [a.split('|')[0] for a in re.findall(r'data-ans="([^"]*)"', RAW[n])]


def r3(x):
    return '%.3f' % x


def r1(x):
    return '%.1f' % x


# ---------------------------------------------------------------- L9 ALOHA, CSMA
def pure(G):
    return G * math.exp(-2 * G)


def slotted(G):
    return G * math.exp(-G)


def l9():
    tfr = 200 / 200_000                        # s
    eq(tfr, 0.001, 'L9 Tfr')
    shown(9, 'Tfr = 200 bits ÷ 200,000 bps = 0.001 s = 1 ms')
    G = 1000 * tfr
    eq(G, 1.0, 'L9 G at 1000 frames/s')
    eq(r3(pure(1)), '0.135', 'pure S at G = 1')
    eq(r3(slotted(1)), '0.368', 'slotted S at G = 1')
    eq(round(pure(1) / tfr), 135, 'pure frames/s at G = 1')
    eq(round(slotted(1) / tfr), 368, 'slotted frames/s at G = 1')
    for s in ('1 × e^(−2) = 0.135', '1000 × 0.135 ≈ 135 per second', '1000 × 0.368 ≈ 368 per second'):
        shown(9, s, notes=True)
    shown(9, 'slotted: 0.368, 368 frames/s', js=True)
    shown(9, 'pure: 0.135, 135 frames/s', js=True)
    # maxima
    gs = [i / 10000 for i in range(1, 40000)]
    gp = max(gs, key=pure)
    gsl = max(gs, key=slotted)
    eq(round(gp, 3), 0.5, 'pure maximum at G = 0.5')
    eq(round(gsl, 3), 1.0, 'slotted maximum at G = 1')
    eq(r3(1 / (2 * math.e)), '0.184', 'pure max 1/(2e)')
    eq(r3(1 / math.e), '0.368', 'slotted max 1/e')
    shown(9, '1/e ≈ 0.368 (36.8%)')
    note(9, '1/(2e) ≈ 0.184')
    # 500 frames/s: G = 0.5; frames per second = S / Tfr
    eq(round(pure(0.5) / tfr), 184, 'pure at 500 frames/s')
    eq(round(500 * math.exp(-1)), 184, 'pure at 500 frames/s via survival')
    eq(round(slotted(0.5) / tfr), 303, 'slotted at 500 frames/s')
    eq(r3(slotted(0.5)), '0.303', 'slotted S at G = 0.5')
    eq(round(pure(0.25) / tfr), 152, 'pure at 250 frames/s')
    eq(r3(pure(0.25)), '0.152', 'pure S at G = 0.25')
    eq(round(slotted(0.25) / tfr), 195, 'slotted at 250 frames/s')
    eq(r3(slotted(0.25)), '0.195', 'slotted S at G = 0.25')
    shown(9, 'about 0.184 × 1000 = 184 frames/s (the maximum)')
    shown(9, '0.25 e^(−0.5) = 0.152, about 152 frames/s')
    shown(9, 'gives pure 152 frames/s and slotted 195 frames/s')
    note(9, 'pure 184, slotted 303 frames/s. At 250 frames/s: pure 152, slotted 195 frames/s')
    eq(r3(0.4 * 0 + 400 * 0.002), '0.800', 'G for 400 frames/s at 2 ms')
    shown(9, 'G = 400 × 0.002 = 0.8')
    # CSMA/CD minimum frame
    tp = 25.6e-6
    bits = 2 * tp * 10e6
    eq(round(bits), 512, 'Ethernet minimum frame bits')
    eq(round(bits) // 8, 64, 'Ethernet minimum frame bytes')
    eq(round(2 * 25.6, 1), 51.2, '2 Tp')
    shown(9, '512 bits = 64 bytes', notes=True)
    shown(9, '51.2 µs')
    # Example 4: 100 Mbps, 2 km, 2e8
    tp2 = 2000 / 2e8
    eq(round(tp2 * 1e6, 6), 10.0, 'Tp 2 km')
    b2 = 2 * tp2 * 100e6
    eq(round(b2), 2000, 'min frame 100 Mbps 2 km')
    eq(round(b2) // 8, 250, 'min frame bytes')
    eq(2 ** 3 - 1, 7, 'backoff range after 3rd collision')
    note(9, 'Tp = 10 µs; minimum frame 2000 bits = 250 bytes; R from 0 to 7')
    # answer boxes in order
    eq(answers(9), ['0.5', '184', '303', '10', '2000', '250', '7'], 'L9 answer boxes')


# ---------------------------------------------------------------- L10 CDMA, countdown
W4 = {'A': [1, 1, 1, 1], 'B': [1, -1, 1, -1], 'C': [1, 1, -1, -1], 'D': [1, -1, -1, 1]}


def walsh(n):
    w = [[1]]
    while len(w) < n:
        w = [r + r for r in w] + [r + [-x for x in r] for r in w]
    return w


def cdma(data):
    ch = [0, 0, 0, 0]
    for k, d in data.items():
        for i in range(4):
            ch[i] += d * W4[k][i]
    return ch


def decode(ch, k):
    return sum(a * b for a, b in zip(ch, W4[k])) // 4


def countdown(stations, bits=4):
    alive = list(stations)
    for b in range(bits):
        orv = max(int(s[b]) for s in alive)
        alive = [s for s in alive if int(s[b]) == orv]
    return alive[0]


def l10():
    eq(walsh(4), [W4[k] for k in 'ABCD'], 'Walsh W4')
    w8 = walsh(8)
    for i in range(8):
        for j in range(8):
            eq(sum(a * b for a, b in zip(w8[i], w8[j])), 8 if i == j else 0, 'W8 orthogonal')
    ch = cdma({'A': -1, 'B': 1, 'C': 0, 'D': 1})
    eq(ch, [1, -3, -1, -1], 'L10 Ex1 channel')
    eq([decode(ch, k) for k in 'ABCD'], [-1, 1, 0, 1], 'L10 Ex1 decode')
    shown(10, '[1, −3, −1, −1]', notes=True)
    ch2 = cdma({'A': 1, 'B': -1, 'C': 1, 'D': 0})
    eq(ch2, [1, 3, -1, 1], 'L10 Ex2 channel')
    eq(decode(ch2, 'B'), -1, 'L10 Ex2 B')
    eq(decode(ch2, 'D'), 0, 'L10 Ex2 D')
    shown(10, '[1, 3, −1, 1]', notes=True)
    eq(countdown(['0010', '0100', '1001', '1010']), '1010', 'countdown winner')
    eq(int('1010', 2), 10, 'winner decimal')
    shown(10, 'Station 1010 (decimal 10)', notes=True)
    r1s = ['0101', '0110', '0011', '1000']
    w1 = countdown(r1s)
    w2 = countdown([s for s in r1s if s != w1])
    eq((w1, w2), ('1000', '0110'), 'countdown two rounds')
    eff = 1000 / (1000 + math.log2(16))
    eq(r1(eff * 100), '99.6', 'binary countdown efficiency')
    note(10, '1000 ÷ 1004 = 0.996')
    note(10, 'Efficiency 99.6%')
    eq(answers(10), ['3', '-1', '0', '1000', '0110', '99.6'], 'L10 answer boxes')
    eq(ch2[1], 3, 'second chip')


# ---------------------------------------------------------------- L11 network layer
def total_delay(L, R, d_km, n, pr_ms, qu_ms, s=2e8):
    tr = L / R * 1000
    pg = d_km * 1000 / s * 1000
    return tr, pg, (n + 1) * (tr + pg + pr_ms) + n * qu_ms


def fragment(total, hlen, mtu, df=False):
    data = total - hlen
    if total <= mtu:
        return [(total, 0, 0)]
    if df:
        return None
    per = (mtu - hlen) // 8 * 8
    out, off = [], 0
    while off < data:
        size = min(per, data - off)
        last = off + size >= data
        out.append((size + hlen, off // 8, 0 if last else 1))
        off += size
    return out


def checksum(hdr):
    words = [(hdr[i] << 8) + hdr[i + 1] for i in range(0, len(hdr), 2)]
    s = sum(w for i, w in enumerate(words) if i != 5)
    while s >> 16:
        s = (s & 0xFFFF) + (s >> 16)
    return (~s) & 0xFFFF


def l11():
    tr, pg, tot = total_delay(10_000, 1e6, 2000, 2, 1, 2)
    eq((round(tr, 9), round(pg, 9), round(tot, 9)), (10.0, 10.0, 67.0), 'L11 Ex2 delay')
    eq(round((2 + 1) * (tr + pg + 1)), 63, 'L11 63 part')
    shown(11, '67 ms', notes=True)
    shown(11, '10 ms', notes=True)
    note(11, '(2 + 1)(10 + 10 + 1) + 2 × 2 = 63 + 4 = 67 ms')
    eq(round(tr + pg + 1 + 2), 23, 'one router hop 23 ms')
    shown(11, '23 ms', js=True)
    note(11, 'a router hop takes 23 ms')
    # fibre: 12,000 bits, 1 Gbps, 300 km
    tr2 = 12_000 / 1e9
    pg2 = 300_000 / 2e8
    eq(round(tr2 * 1e6, 6), 12.0, 'fibre tr µs')
    eq(round(pg2 * 1e3, 6), 1.5, 'fibre pg ms')
    eq(round(pg2 / tr2), 125, 'pg over tr')
    shown(11, '12 µs', notes=True)
    shown(11, '1.5 ms', notes=True)
    # throughput
    eq(min(200, 100, 150), 100, 'bottleneck')
    eq(8 * 10 ** 6 / 100_000, 80.0, 'file time')
    eq(min(200, 300, 150), 150, 'after upgrade')
    eq(r1(8e6 / 150e3), '53.3', 'time after upgrade')
    eq(r1(8 * 10 * 10 ** 6 / 150e3), '533.3', '10 MB time')
    for s in ('8,000,000 bits', '80 s', '53.3 s', '100 kbps'):
        shown(11, s, notes=True)
    eq(1e6 * 0.010, 10_000, 'delay × bandwidth')
    shown(11, '10,000 bits', notes=True)
    # fragmentation
    f = fragment(4000, 20, 1420)
    eq(f, [(1420, 0, 1), (1420, 175, 1), (1200, 350, 0)], 'L11 Ex3 fragments')
    eq(4000 - 20, 3980, 'data')
    eq(1400 + 1400 + 1180, 3980, 'split')
    for s in ('3980', '1400', '1180', '175', '350', '1200', '2800', '3979'):
        shown(11, s, notes=True)
    eq(fragment(4000, 24, 1420)[0][0] - 24, 1392, '24-byte header gives 1392')
    shown(11, '1392', notes=True)
    g = fragment(2400, 20, 1500)
    eq([x[0] - 20 for x in g], [1480, 900], 'L11 Ex4 data')
    eq(g[1][1], 185, 'offset 185')
    eq(100 * 8, 800, 'offset 100 first byte')
    eq(0x0028, 40, '0x0028')
    eq(0x0028 - 5 * 4, 20, 'data from HLEN 5')
    eq((5 * 4, 15 * 4, 8 * 4), (20, 60, 32), 'HLEN values')
    eq(2 ** 16 - 1, 65535, 'max total length')
    eq(2 ** 13 * 8, 2 ** 16, 'offset range')
    shown(11, '65,535', notes=True)
    eq(185 * 8, 1480, 'offset 185 bytes')
    eq(185 * 8 + 900 - 1, 2379, 'last byte of 900-byte fragment')
    shown(11, '2379')
    eq(fragment(4000, 20, 1420, df=True), None, 'DF drop')
    eq(answers(11), ['10', '67', '900', '185', '800', '20'], 'L11 answer boxes')
    # checksum of a known header
    hdr = bytes.fromhex('450000730000400040110000c0a80001c0a800c7')
    eq(checksum(hdr), 0xB861, 'known checksum')
    # random fragmentation properties
    for _ in range(500):
        hl = random.choice([20, 24, 28, 40, 60])
        mtu = random.choice([576, 1006, 1420, 1500])
        tot = random.randint(hl + 1, 9000)
        fr = fragment(tot, hl, mtu)
        eq(sum(t - hl for t, _, _ in fr), tot - hl, 'data conserved')
        COUNT[0] += 1
        assert all(t <= mtu for t, _, _ in fr) or len(fr) == 1, 'fragment fits MTU'
        pos = 0
        for t, o, m in fr:
            eq(o * 8, pos, 'offset continuity')
            pos += t - hl
        eq(fr[-1][2], 0, 'last M = 0')


# ---------------------------------------------------------------- L12 IPv4
def block(ip, n):
    net = ipaddress.ip_network('%s/%d' % (ip, n), strict=False)
    return str(net.network_address), str(net.broadcast_address), net.num_addresses, str(net.netmask)


def cls(ip):
    b = int(ip.split('.')[0])
    return 'A' if b < 128 else 'B' if b < 192 else 'C' if b < 224 else 'D' if b < 240 else 'E'


TABLE = [('14.24.74.192', 28, 'm2'), ('14.24.74.128', 26, 'm1'), ('14.24.74.0', 24, 'm0'), ('0.0.0.0', 0, 'm3')]


def lpm(ip):
    a = ipaddress.ip_address(ip)
    best = None
    for net, n, ifc in TABLE:
        if a in ipaddress.ip_network('%s/%d' % (net, n)):
            if best is None or n > best[0]:
                best = (n, ifc)
    return best[1]


def plan(base, n, needs):
    sizes = sorted(((1 << max(0, math.ceil(math.log2(x))), i) for i, x in enumerate(needs)), reverse=True)
    start = int(ipaddress.ip_address(base))
    end = start + (1 << (32 - n))
    out, cur = [], start
    for size, i in sizes:
        cur = (cur + size - 1) // size * size
        if cur + size > end:
            return None
        out.append((str(ipaddress.ip_address(cur)), 32 - int(math.log2(size))))
        cur += size
    return out, end - cur


def l12():
    eq(2 ** 32, 4294967296, 'address space')
    shown(12, '4,294,967,296', notes=True)
    eq(block('205.16.37.39', 28), ('205.16.37.32', '205.16.37.47', 16, '255.255.255.240'), 'L12 Ex1')
    eq(format(39, '08b'), '00100111', '39 in binary')
    eq((format(32, '08b'), format(47, '08b')), ('00100000', '00101111'), '32 and 47 in binary')
    for s in ('205.16.37.32', '205.16.37.47', '255.255.255.240', '00100111'):
        shown(12, s, notes=True)
    eq([block('192.168.10.%d' % (64 * i), 26)[:2] for i in range(4)],
       [('192.168.10.0', '192.168.10.63'), ('192.168.10.64', '192.168.10.127'),
        ('192.168.10.128', '192.168.10.191'), ('192.168.10.192', '192.168.10.255')], 'four /26')
    shown(12, '255.255.255.192', notes=True)
    p = plan('14.24.74.0', 24, [120, 60, 10])
    eq(p, ([('14.24.74.0', 25), ('14.24.74.128', 26), ('14.24.74.192', 28)], 48), 'branch plan')
    eq(block('14.24.74.192', 28)[1], '14.24.74.207', 'Mumbai last')
    shown(12, '.192 to .207', notes=True)
    shown(12, '255.255.255.128', notes=True)
    for ip, want in (('14.24.74.200', 'm2'), ('14.24.74.150', 'm1'), ('14.24.74.20', 'm0'),
                     ('14.24.74.240', 'm0'), ('8.8.8.8', 'm3'), ('14.24.74.195', 'm2')):
        eq(lpm(ip), want, 'lpm ' + ip)
    eq(block('14.24.74.150', 28)[0], '14.24.74.144', '.150 /28')
    eq(block('14.24.74.20', 28)[0], '14.24.74.16', '.20 /28')
    shown(12, '14.24.74.144')
    note(12, '/28 gives .144')
    note(12, '/28 gives .16')
    eq(block('167.199.170.82', 27), ('167.199.170.64', '167.199.170.95', 32, '255.255.255.224'), 'L12 Ex4')
    shown(12, '167.199.170.82/27', notes=True)
    eq(answers(12), ['26', '192.168.10.64', '192.168.10.255', '32', '167.199.170.64', '167.199.170.95', 'm2'],
       'L12 answer boxes')
    eq(cls('129.11.11.239'), 'B', '129.11.11.239')
    eq(cls('172.20.5.9'), 'B', '172.20.5.9')
    shown(12, '129.11.11.239', notes=True)
    eq(block('0.0.0.0', 20)[3], '255.255.240.0', '/20 mask')
    shown(12, '255.255.240.0', notes=True)
    eq(block('192.168.10.70', 26)[:2], ('192.168.10.64', '192.168.10.127'), '.70/26')
    shown(12, '192.168.10.70/26', notes=True)
    eq(2 ** 3 - 2, 6, '/29 hosts')
    eq(2 ** 10, 1024, '/22 size')
    eq(32 - math.ceil(math.log2(33)), 26, '33 needs /26')
    eq(2 ** (27 - 24), 8, '/24 into /27')
    eq(2 ** 16 - 300, 65236, 'class B waste')
    eq(r1((2 ** 16 - 300) / 2 ** 16 * 100), '99.5', 'waste percent')
    shown(12, '65,236', notes=True)
    shown(12, 'unused: 65,236 (99.5%)', js=True)
    note(12, '65,236 (99.5%)')
    eq(2 ** 24, 16777216, 'class A size')
    note(12, '16,777,216')
    eq('%02X%02X%02X%02X' % (14, 24, 74, 200), '0E184AC8', 'hex address')
    note(12, '0x0E184AC8')
    eq(format(200, '08b'), '11001000', '200 binary')
    note(12, '00001110 00011000 01001010 11001000')
    eq(' '.join(format(b, '08b') for b in (14, 24, 74, 200)), '00001110 00011000 01001010 11001000', 'binary address')
    # random cases: block, lpm and plan
    for _ in range(400):
        a = random.getrandbits(32)
        n = random.randint(0, 32)
        ip = str(ipaddress.ip_address(a))
        first, last, N, mask = block(ip, n)
        m = (0xFFFFFFFF << (32 - n)) & 0xFFFFFFFF
        eq(int(ipaddress.ip_address(first)), a & m, 'AND rule')
        eq(int(ipaddress.ip_address(last)), a | (~m & 0xFFFFFFFF), 'OR rule')
        eq(N, 2 ** (32 - n), 'N rule')
    for _ in range(300):
        ip = '14.24.74.%d' % random.randint(0, 255) if random.random() < 0.8 else str(ipaddress.ip_address(random.getrandbits(32)))
        a = int(ipaddress.ip_address(ip))
        first = None
        for net, n, ifc in TABLE:                       # sorted table: first match wins
            m = (0xFFFFFFFF << (32 - n)) & 0xFFFFFFFF if n else 0
            if a & m == int(ipaddress.ip_address(net)):
                first = ifc
                break
        eq(first, lpm(ip), 'sorted first match equals longest match')
    for _ in range(200):
        needs = [random.randint(1, 100) for _ in range(random.randint(1, 4))]
        r = plan('10.0.0.0', 24, needs)
        if r is None:
            COUNT[0] += 1          # largest-first packing of powers of 2 fails only when they add up to more than the block
            assert sum(1 << math.ceil(math.log2(x)) for x in needs) > 256, 'plan failed but fits'
            continue
        eq(sum(1 << (32 - n) for _, n in r[0]) + r[1], 256, 'sizes plus free fill the block')
        for addr, n in r[0]:
            size = 1 << (32 - n)
            eq(int(ipaddress.ip_address(addr)) % size, 0, 'aligned subnet')


# ---------------------------------------------------------------- shared checks
def common():
    for n in (9, 10, 11, 12):
        for text in (RAW[n], JS[n], NOTE[n]):
            for bad in ('gradient', '—', '–'):
                COUNT[0] += 1
                assert bad not in text, 'L%d contains %r' % (n, bad)
        eq(len(re.findall(r'<h1[\s>]', RAW[n])), 1, 'L%d one h1' % n)
        eq(len(re.findall(r'class="eq"', RAW[n])) >= 8, True, 'L%d at least 8 exam questions' % n)
        eq(len(re.findall(r'class="defn"', RAW[n])) >= 5, True, 'L%d definitions' % n)
        eq(len(re.findall(r'class="gopts"', RAW[n])) >= 3, True, 'L%d guess cards' % n)
        heads = re.findall(r'^## (.+)$', open(os.path.join(NOTES, 'L%02d.md' % n), encoding='utf8').read(), re.M)
        eq(heads, ['In one minute', 'Key ideas', 'Definitions', 'Formulas', 'Worked examples',
                   'Diagrams to draw in the exam', 'Exam points', 'Read more'], 'L%d notes sections' % n)
        words = len([w for w in NOTE[n].split() if re.search(r'\w', w)])
        COUNT[0] += 1
        assert 1500 <= words <= 2500, 'L%d notes have %d words' % (n, words)


for fn in (l9, l10, l11, l12, common):
    fn()
    print('%-7s ok' % fn.__name__)
print('All %d checks passed.' % COUNT[0])
