"""Verify every number on DCN Unit 1 lectures 5 to 8 (scope dcn-l05-08).

1. Recomputes each worked example, answer box, exam answer and lab default
   with independent Python code, and checks that the value is shown on the
   page (and, for key results, in the lecture notes).
2. Checks every answer box: the first accepted answer equals the Python value.
3. Loads each page's JavaScript in jsdom and compares its model functions
   (window.L5 .. window.L8) with the Python versions on many random cases.

Run from anywhere:  python3 tools/verify/dcn-l05-08.py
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
U1 = os.path.join(ROOT, 'dcn', 'unit-1')
NOTES = os.path.join(ROOT, 'notes', 'src', 'dcn')
NODE_PATH = os.pathsep.join(x for x in ['/home/user/pwtest/node_modules', os.environ.get('NODE_PATH', '')] if x)
random.seed(5080)
COUNT = [0]


def eq(got, want, msg):
    COUNT[0] += 1
    assert got == want, '%s: got %r, expected %r' % (msg, got, want)


def close(got, want, msg, tol=1e-9):
    COUNT[0] += 1
    assert abs(got - want) <= tol * max(1.0, abs(want)), '%s: got %r, expected %r' % (msg, got, want)


def norm(s):
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s))


PAGES, RAW, NOTE = {}, {}, {}
for n in (5, 6, 7, 8):
    with open(os.path.join(U1, 'lecture-%02d.html' % n), encoding='utf8') as f:
        RAW[n] = f.read()
    PAGES[n] = norm(RAW[n])
    with open(os.path.join(NOTES, 'L%02d.md' % n), encoding='utf8') as f:
        NOTE[n] = re.sub(r'\s+', ' ', f.read().replace('**', ''))


def shown(n, s, notes=False):
    COUNT[0] += 1
    assert s in PAGES[n], 'L%d page should show %r' % (n, s)
    if notes:
        COUNT[0] += 1
        assert s in NOTE[n], 'L%d notes should show %r' % (n, s)


ANSWERS = {n: re.findall(r'data-ans="([^"]*)"', RAW[n]) for n in PAGES}


def answer(n, idx, want, msg):
    """The idx-th answer box on page n must accept `want` as its first answer."""
    first = html.unescape(ANSWERS[n][idx]).split('|')[0]
    eq(first, want, 'L%d answer box %d (%s)' % (n, idx + 1, msg))


def fmt_in(x):
    """Thousands separators, as the pages print with toLocaleString('en-US')."""
    return '{:,}'.format(int(x))


# ---------------------------------------------------------------- independent models
def db(p2, p1):
    return 10 * math.log10(p2 / p1)


def nyquist(B, L):
    return 2 * B * math.log2(L)


def shannon(B, snr):
    return B * math.log2(1 + snr)


def crc_rem(bits, gen):
    """Integer GF(2) long division, independent of the pages' XOR-list method."""
    r = len(gen) - 1
    a, g = int(bits, 2), int(gen, 2)
    for shift in range(len(bits) - len(gen), -1, -1):
        if a >> (shift + r) & 1:
            a ^= g << shift
    return format(a, '0%db' % r)


def crc(data, gen):
    return crc_rem(data + '0' * (len(gen) - 1), gen)


def ones_sum(words, m):
    """Add everything first, then fold the carries (pages wrap after each word)."""
    total = sum(int(w, 2) for w in words)
    while total >> m:
        total = (total & ((1 << m) - 1)) + (total >> m)
    return total


def checksum(words, m):
    return format(~ones_sum(words, m) & ((1 << m) - 1), '0%db' % m)


def hamming_encode(d):
    """Positions 1..7, data at 3, 5, 6, 7, even parity at 1, 2, 4 (Tanenbaum)."""
    c = {3: int(d[0]), 5: int(d[1]), 6: int(d[2]), 7: int(d[3])}
    for p in (1, 2, 4):
        c[p] = sum(c[i] for i in (3, 5, 6, 7) if i & p) % 2
    return ''.join(str(c[i]) for i in range(1, 8))


def hamming_syndrome(code):
    s = 0
    for i, b in enumerate(code, 1):
        if b == '1':
            s ^= i
    return s


def hdist(a, b):
    return sum(x != y for x, y in zip(a, b))


def bit_stuff(bits):
    return re.sub('11111', '111110', bits)


def bit_unstuff(bits):
    return bits.replace('111110', '11111')


def byte_stuff(tokens):
    out = []
    for t in tokens:
        if t in ('FLAG', 'ESC'):
            out.append('ESC')
        out.append(t)
    return out


def char_count(bytes_):
    frames, i = [], 0
    while i < len(bytes_):
        frames.append(bytes_[i])
        i += max(1, bytes_[i])
    return frames


# ================================================================= Lecture 5
print('Lecture 5')
eq(round(db(5, 10)), -3, 'cable halves the power')
eq(round(db(5, 10)) + 7 - 3, 1, 'example 1 total')
shown(5, '−3 + 7 − 3 = +1 dB')
r = 10 ** (-1.5 / 10)
answer(5, 0, '%.2f' % r, 'P2/2 ratio')
answer(5, 1, '%.2f' % (2 * r), 'P2 in mW')
answer(5, 2, '%d' % round(10e-3 / 1e-6), 'SNR ratio')
answer(5, 3, '%d' % round(db(10e-3, 1e-6)), 'SNR dB')
C = shannon(3000, 3162)
eq(fmt_in(round(C)), '34,881', 'Shannon capacity of the phone line')
shown(5, '34,881 bps', notes=True)
eq('%.3f' % math.log2(3163), '11.627', 'log2 3163')
eq(round(10 * math.log10(3162)), 35, 'SNR 3162 in dB')
answer(5, 4, '%.3f' % (265000 / (2 * 20000)), 'log2 L for 265 kbps')
L = 2 ** math.ceil(265000 / 40000)
answer(5, 5, str(L), 'levels for 265 kbps')
answer(5, 6, '%d' % (shannon(1e6, 63) / 1e6), 'Shannon 1 MHz SNR 63')
answer(5, 7, '%d' % (2 ** (4e6 / (2 * 1e6))), 'levels at 4 Mbps')
prop, trans = 12000e3 / 2.4e8, 2500 * 8 / 1e9
eq(prop, 0.05, 'propagation 12,000 km')
close(trans, 2e-5, 'transmission 2.5 KB at 1 Gbps')
shown(5, '50.02 ms', notes=True)
answer(5, 8, '%d' % (5e6 * 8 / 1e6), 'photo transmission time')
answer(5, 9, '%d' % (12000 * 10000 / 60 / 1e6), 'throughput')
answer(5, 10, '%d' % (100e6 * 0.01), 'BDP 100 Mbps 10 ms')
eq(round(db(0.5, 1)) + 10 - 2, 5, 'exam gain')
shown(5, '+5 dB')
eq('%.2f' % 10 ** 0.5, '3.16', 'power ratio of 5 dB')
eq(nyquist(3000, 2), 6000, 'Nyquist 2 levels')
eq(nyquist(3000, 4), 12000, 'Nyquist 4 levels')
shown(5, '12,000 bps')
eq(round(10e6 * 0.02), 200000, 'BDP 10 Mbps 20 ms')
shown(5, '200,000 bits')

# ================================================================= Lecture 6
print('Lecture 6')
eq(5 * 100 + 4 * 10, 540, 'FDM five channels')
shown(6, '540 kHz', notes=True)
answer(6, 0, '9', 'guard bands between 10 channels')
answer(6, 1, '%g' % (10 * 4 + 9 * 0.5), 'FDM ten voice channels')
eq(4 * 1 + 1, 5, 'sync TDM frame bits')
eq(5 * 250000, 1250000, 'sync TDM link rate')
shown(6, '1.25 Mbps', notes=True)
close(1 / 250000, 4e-6, 'frame duration')
close(1 / 1.25e6, 0.8e-6, 'bit duration')
answer(6, 2, '4', 'TDM link rate 4 x 1 kbps')
answer(6, 3, '%g' % (1 / 4), 'slot duration ms')
answer(6, 4, '1', 'frame duration ms')
answer(6, 5, '%g' % (10 * 100e3 / 1e6), 'sync TDM 10 x 100 kbps')
answer(6, 6, '%d' % ((10 - 4) / 10 * 100), 'empty slots percentage')
answer(6, 7, '%d' % (2 * 11), 'chip rate')
answer(6, 8, '%d' % math.log2(64), 'PN bits for 64 hops')
eq('%.1f' % math.degrees(math.asin(1 / 1.5)), '41.8', 'glass to air critical angle')
shown(6, '41.8°', notes=True)
eq('%.3f' % (1.46 / 1.48), '0.986', 'sin of fibre critical angle')
answer(6, 9, '%.3f' % (1.46 / 1.48), 'sin theta c')
answer(6, 10, '%.1f' % math.degrees(math.asin(1.46 / 1.48)), 'fibre critical angle')
eq('%.1f' % math.degrees(math.asin(1 / 1.33)), '48.8', 'water to air critical angle')

# ================================================================= Lecture 7
print('Lecture 7')


def delays(x, b, k, d, s, p):
    trans, prop, sf = x / b, k * d, (k - 1) * min(p, x) / b
    return s + trans + prop, trans + sf + prop, s + trans + sf + prop


c, g, v = delays(80000, 1e6, 4, 0.002, 0.1, 1000)
eq((round(c * 1000), round(g * 1000), round(v * 1000)), (188, 91, 191), 'switching race defaults')
shown(7, '188 ms', notes=True)
shown(7, '91 ms', notes=True)
c2 = delays(80000, 1e6, 4, 0.002, 0.002, 1000)[0]
answer(7, 0, str(round(c2 * 1000)), 'circuit with 2 ms setup')
answer(7, 1, 'circuit', 'circuit now faster')
answer(7, 2, '%d' % (1000 / 1e6 * 1000), 'one packet time')
answer(7, 3, '%d' % round((3 * 1000 / 1e6 + 3 * 0.002) * 1000), 'one packet over 3 links')
eq(bit_stuff('0111111111110'), '011111011111010', 'bit stuffing example')
shown(7, '011111011111010', notes=True)
eq(byte_stuff(['FLAG', 'ESC', 'FLAG']), ['ESC', 'FLAG', 'ESC', 'ESC', 'ESC', 'FLAG'], 'byte stuffing example')
answer(7, 4, '6', 'stuffed bytes')
answer(7, 5, '8', 'frame bytes with flags')
answer(7, 6, bit_stuff('01111110'), 'stuff the flag pattern')
eq(bit_stuff('11111111111'), '1111101111101', 'eleven 1s stuffed')
answer(7, 7, bit_unstuff('1111101111101'), 'destuff')
cc = [5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 8, 0, 1, 2, 3, 4, 5, 6]
answer(7, 8, str(len(char_count(cc))), 'number of frames')
answer(7, 9, str(char_count(cc)[2] - 1), 'data bytes in frame 3')
eq(char_count(cc + [8, 7, 8, 9, 0, 1, 2, 3]), [5, 5, 8, 8], 'Tanenbaum count example')
bad = cc + [8, 7, 8, 9, 0, 1, 2, 3]
bad[5] = 7
eq(char_count(bad), [5, 7, 1, 2, 4, 7], 'damaged count resynchronises wrongly')
eq(' '.join(byte_stuff(['A', 'FLAG', 'ESC', 'B'])), 'A ESC FLAG ESC ESC B', 'exam byte stuffing')
shown(7, 'A ESC FLAG ESC ESC B')
eq(bit_stuff('11111111'), '111110111', 'defn check: stuff 11111111')

# ================================================================= Lecture 8
print('Lecture 8')
eq(format(1250, '016b'), '0000010011100010', '1250 in binary')
eq(format(9250, '016b'), '0010010000100010', '9250 in binary')
diff = [i for i, (a, b) in enumerate(zip(format(1250, '016b'), format(9250, '016b'))) if a != b]
eq(diff, [2, 8, 9], 'changed bit positions of the bill')
eq(diff[-1] - diff[0] + 1, 8, 'burst length of the bill')
shown(8, 'burst error of length 8')
eq(crc('1101011011', '10011'), '1110', 'Tanenbaum CRC')
eq(crc_rem('11010110111110', '10011'), '0000', 'receiver remainder')
shown(8, '11010110111110', notes=True)
eq(crc('1001', '1011'), '110', 'Forouzan CRC')
answer(8, 0, crc('1001', '1011'), 'CRC remainder')
answer(8, 1, '1001' + crc('1001', '1011'), 'CRC codeword')
eq(checksum(['10110011', '10101011', '01011010'], 8), '01000110', 'checksum of three words')
eq(ones_sum(['10110011', '10101011', '01011010', '01000110'], 8), 255, 'receiver sum all 1s')
shown(8, '01000110', notes=True)
answer(8, 2, format(ones_sum(['11001100', '10101010'], 8), '08b'), 'wrapped sum')
answer(8, 3, checksum(['11001100', '10101010'], 8), 'checksum of two words')
eq(hamming_encode('1011'), '0110011', 'Hamming codeword for 1011')
shown(8, '0110011', notes=True)
rx = '0110001'
eq(hamming_syndrome(rx), 6, 'syndrome of error at bit 6')
answer(8, 4, '4', 'dmin to detect 3')
answer(8, 5, '5', 'dmin to correct 2')
eq(2 + 3 + 1, 6, 'dmin to correct 2 and detect 3 together')
answer(8, 6, str(hdist('10101', '11110')), 'Hamming distance')
answer(8, 7, str((7 - 1) // 2), 'errors corrected with dmin 7')
bdp = 1e6 * 0.02
eq(bdp, 20000, 'BDP for Stop-and-Wait')
eq('%.2f' % (100 * 1e-3 / (1e-3 + 0.02)), '4.76', 'exact Stop-and-Wait utilisation')
eq(1000 / bdp, 0.05, 'Forouzan utilisation')
shown(8, '4.76%', notes=True)
answer(8, 8, str(2 ** 3 - 1), 'Go-Back-N window m=3')
answer(8, 9, str(2 ** 2), 'Selective Repeat window m=3')
answer(8, 10, '3', 'GBN resends')
answer(8, 11, '1', 'SR resends')
eq(2 ** 7 - 2 ** 4, 112, 'invalid words of (7,4)')
eq(min(r for r in range(1, 10) if 2 ** r >= 7 + r + 1), 4, 'check bits for 7 data bits')
eq(sum(map(int, '1101001')) % 2, 0, 'even parity of 1101001')
BILL = format(1250, '016b')
eq(crc(BILL, '10011'), '1100', 'CRC of the bill')
eq(checksum([BILL[:8], BILL[8:]], 8), '00011001', 'checksum of the bill')
eq(sum(map(int, BILL)) % 2, 1, 'parity bit of the bill')

# ---------------------------------------------------------------- answer box counts
for n, k in ((5, 11), (6, 11), (7, 10), (8, 12)):
    eq(len(ANSWERS[n]), k, 'L%d number of answer boxes' % n)


# ================================================================= JS cross-checks
def run_js(n, script):
    tmp = tempfile.mkdtemp(prefix='dcn-l05-08-verify-')
    try:
        path = os.path.join(tmp, 'run.js')
        with open(path, 'w') as f:
            f.write(HARNESS % {'root': ROOT, 'n': '%02d' % n} + script)
        out = subprocess.run(['node', path], capture_output=True, text=True, env=dict(os.environ, NODE_PATH=NODE_PATH), timeout=120)
        assert out.returncode == 0, out.stderr[-2000:]
        return json.loads(out.stdout.strip().splitlines()[-1])
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


HARNESS = r"""
const {JSDOM} = require('jsdom'); const fs = require('fs');
const ROOT = %(root)r + '/';
const dom = new JSDOM(fs.readFileSync(ROOT + 'dcn/unit-1/lecture-%(n)s.html', 'utf8'), {runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://x/dcn/unit-1/lecture-%(n)s.html'});
const w = dom.window;
w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
w.scrollTo = () => {}; w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 0, height: 0 });
for (const f of ['assets/js/core.js', 'assets/js/path.js', 'dcn/unit-1/lecture-%(n)s.js']) w.eval(fs.readFileSync(ROOT + f, 'utf8'));
w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
"""

print('JavaScript cross-checks')
# L5
cases5 = [[random.choice([300, 1000, 3000, 8000, 1e6]), random.choice([2, 4, 8, 16, 256]), random.randint(0, 60)] for _ in range(150)]
lat5 = [[random.choice([2500, 1e5, 5e6, 1e8]), random.choice([1e6, 1e7, 1e8, 1e9]), random.randint(1, 40000), random.randint(0, 200)] for _ in range(150)]
res = run_js(5, 'console.log(JSON.stringify({cap: %s.map(c => { const m = w.L5.capModel(...c); return [m.ny, m.sh, m.ok]; }), lat: %s.map(c => { const m = w.L5.latModel(...c); return [m.prop, m.trans, m.total, m.bdp]; }), noisy: [[0,10],[0,40],[0,50],[10,20],[10,30],[20,10],[0,100]].map(c => w.L5.noisyModel(...c).errs)}));' % (json.dumps(cases5), json.dumps(lat5)))
for (B, L, sd), (ny, sh, ok) in zip(cases5, res['cap']):
    close(ny, nyquist(B, L), 'L5 Nyquist %r' % [B, L])
    close(sh, shannon(B, 10 ** (sd / 10)), 'L5 Shannon %r' % [B, sd], 1e-9)
    eq(ok, nyquist(B, L) <= shannon(B, 10 ** (sd / 10)) + 1e-9, 'L5 verdict %r' % [B, L, sd])
for (by, bw, km, q), (p, t, tot, bd) in zip(lat5, res['lat']):
    close(p, km * 1000 / 2.4e8, 'L5 propagation')
    close(t, by * 8 / bw, 'L5 transmission')
    close(tot, km * 1000 / 2.4e8 + by * 8 / bw + q / 1000 + 0.001, 'L5 latency (1 ms processing)')
    close(bd, bw * km * 1000 / 2.4e8, 'L5 BDP')
eq(res['noisy'][0], 0, 'L5 noisy lab clean at 20 dB')
COUNT[0] += 1
assert res['noisy'] == sorted(res['noisy'][:3]) + res['noisy'][3:] and res['noisy'][-1] > 0, 'L5 noisy lab errors grow with noise %r' % res['noisy']

# L6
mux6 = []
for _ in range(120):
    act = [random.randint(0, 1) for _ in range(4)]
    mux6.append([random.choice(['fdm', 'sync', 'stat']), act, {'B': random.randint(4, 200), 'G': random.randint(0, 50), 'r': random.randint(1, 1000), 'k': random.choice([1, 2, 8]), 'f': random.randint(0, 1)}])
fib6 = [[random.choice([1.5, 1.33, 1.48]), random.choice([1.0, 1.46]), random.uniform(0, 89)] for _ in range(100)]
fib6 = [c for c in fib6 if c[1] < c[0]]
ds6 = [[[random.randint(0, 1) for _ in range(random.randint(1, 4))], [random.random() < 0.25 for _ in range(44)]] for _ in range(80)]
res = run_js(6, 'console.log(JSON.stringify({mux: %s.map(c => w.L6.muxModel(...c)), fib: %s.map(c => w.L6.fibreModel(...c)), ds: %s.map(c => w.L6.dsssDecode(...c).res.map(r => r.dec))}));' % (json.dumps(mux6), json.dumps(fib6), json.dumps(ds6)))
for (mode, act, p), m in zip(mux6, res['mux']):
    a = sum(act)
    if mode == 'fdm':
        close(m['total'], 4 * p['B'] + 3 * p['G'], 'L6 FDM total')
        close(m['idle'], (4 - a) * p['B'], 'L6 FDM idle')
    elif mode == 'sync':
        fr = p['r'] * 1000 / p['k']
        close(m['frameBits'], 4 * p['k'] + p['f'], 'L6 TDM frame bits')
        close(m['link'], (4 * p['k'] + p['f']) * fr, 'L6 TDM link rate')
        close(m['emptyPct'], (4 - a) * 25, 'L6 TDM empty slots')
    else:
        close(m['link'], a * p['r'] * 1000 * (p['k'] + 2) / p['k'], 'L6 stat TDM link rate')
for (n1, n2, deg), m in zip(fib6, res['fib']):
    close(m['crit'], math.degrees(math.asin(n2 / n1)), 'L6 critical angle')
    eq(m['tir'], n1 * math.sin(math.radians(deg)) / n2 > 1, 'L6 total internal reflection %r' % [n1, n2, deg])
BARKER = [1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0]
for (bits, flips), dec in zip(ds6, res['ds']):
    want = []
    for k, b in enumerate(bits):
        chips = [(c ^ b) ^ int(flips[k * 11 + j]) for j, c in enumerate(BARKER)]
        agree = sum(1 for j in range(11) if chips[j] != BARKER[j])  # chips that say "1"
        want.append(1 if agree >= 6 else 0)
    eq(dec, want, 'L6 DSSS majority decode')

# L7
del7 = [[random.randint(1, 200) * 8000, random.choice([1e6, 1e7]), random.randint(1, 10), random.randint(0, 20) / 1000, random.randint(0, 300) / 1000, random.choice([1000, 8000, 12000])] for _ in range(150)]
bits7 = [''.join(random.choice('01') if random.random() < 0.5 else '1' for _ in range(random.randint(1, 48))) for _ in range(200)]
tok7 = [[random.choice(['A', 'B', 'FLAG', 'ESC', 'x7']) for _ in range(random.randint(0, 12))] for _ in range(200)]
res = run_js(7, 'console.log(JSON.stringify({d: %s.map(c => w.L7.delays(...c)), b: %s.map(s => { const st = w.L7.bitStuff(s); return [st.out, w.L7.bitUnstuff(st.out).data]; }), t: %s.map(t => { const st = w.L7.byteStuff(t); return [st.out, w.L7.byteUnstuff(st.out).data]; }), cc: w.L7.charCount(%s).map(f => f[2])}));' % (json.dumps(del7), json.dumps(bits7), json.dumps(tok7), json.dumps(bad)))
for c_, m in zip(del7, res['d']):
    cw, gw, vw = delays(*c_)
    close(m['circuit'], cw, 'L7 circuit delay')
    close(m['dgram'], gw, 'L7 datagram delay')
    close(m['vc'], vw, 'L7 virtual-circuit delay')
for s, (out, back) in zip(bits7, res['b']):
    eq(out, bit_stuff(s), 'L7 bit stuffing %s' % s)
    eq(back, s, 'L7 bit destuffing %s' % s)
    COUNT[0] += 1
    assert '111111' not in out, 'stuffed data must not hold six 1s'
for t, (out, back) in zip(tok7, res['t']):
    eq(out, byte_stuff(t), 'L7 byte stuffing %r' % t)
    eq(back, t, 'L7 byte destuffing %r' % t)
eq(res['cc'], char_count(bad), 'L7 damaged character count')

# L8
crc8 = [(''.join(random.choice('01') for _ in range(random.randint(4, 24))), random.choice(['10011', '1011', '1101', '100000111', '11000000000000101'])) for _ in range(200)]
cs8 = [[''.join(random.choice('01') for _ in range(8)) for _ in range(random.randint(1, 6))] for _ in range(200)]
ham8 = [format(d, '04b') for d in range(16)]
el8 = [sorted(random.sample(range(16), random.randint(0, 5))) for _ in range(200)]
res = run_js(8, '''console.log(JSON.stringify({
  crc: %s.map(c => w.L8.crcOf(c[0], c[1])),
  cs: %s.map(ws => w.L8.checksum(ws, 8)),
  ham: %s.map(d => { const c = w.L8.hamEncode(d); return [c, [0,1,2,3,4,5,6].map(i => { const r = c.split('').map((b, j) => j === i ? (b === '1' ? '0' : '1') : b).join(''); const x = w.L8.hamDecode(r); return [x.syn, x.data]; })]; }),
  el: %s.map(f => { const m = w.L8.elModel(f); return [m.amount, m.parity, m.crc, m.cs, m.len]; }),
  sent: w.L8.ELsent,
  arq: [['sw',1,6,1],['gbn',3,6,1],['sr',2,6,1],['gbn',3,6,-1],['sw',1,3,-1,2,1]].map(c => { const s = w.L8.arqSim(...c); return [s.total, s.resent]; }),
  util: [['sw',2],['gbn',2],['sr',2],['gbn',3],['sr',3]].map(([p, m]) => { const W = w.L8.winOf(p, m); const u = w.L8.utilModel(W, 1000, 0.02, 1e6); return [W, u.u, u.bdp, u.need]; })
}));''' % (json.dumps([list(c) for c in crc8]), json.dumps(cs8), json.dumps(ham8), json.dumps(el8)))
for (d, g_), got in zip(crc8, res['crc']):
    eq(got, crc(d, g_), 'L8 CRC %s / %s' % (d, g_))
for ws, got in zip(cs8, res['cs']):
    eq(got, checksum(ws, 8), 'L8 checksum %r' % ws)
for d, (code, singles) in zip(ham8, res['ham']):
    eq(code, hamming_encode(d), 'L8 Hamming encode %s' % d)
    for i, (syn, data) in enumerate(singles):
        eq(syn, i + 1, 'L8 Hamming syndrome %s bit %d' % (d, i + 1))
        eq(data, d, 'L8 Hamming correction %s bit %d' % (d, i + 1))
eq(res['sent'], {'data': BILL, 'parity': 1, 'crc': crc(BILL, '10011'), 'checksum': checksum([BILL[:8], BILL[8:]], 8)}, 'L8 error lab check bits')
for flips, (amount, par, crc_c, cs_c, ln) in zip(el8, res['el']):
    rxb = ''.join(('1' if b == '0' else '0') if i in flips else b for i, b in enumerate(BILL))
    eq(amount, int(rxb, 2), 'L8 error lab amount')
    eq(par, sum(map(int, rxb)) % 2 != 1, 'L8 parity verdict %r' % flips)
    eq(crc_c, crc_rem(rxb + crc(BILL, '10011'), '10011') != '0000', 'L8 CRC verdict %r' % flips)
    eq(cs_c, ones_sum([rxb[:8], rxb[8:], checksum([BILL[:8], BILL[8:]], 8)], 8) != 255, 'L8 checksum verdict %r' % flips)
    eq(ln, flips[-1] - flips[0] + 1 if flips else 0, 'L8 burst length')
    if flips and flips[-1] - flips[0] + 1 <= 4:
        eq(crc_c, True, 'CRC-4 catches every burst of length <= 4 %r' % flips)
eq(res['arq'], [[7, 1], [9, 3], [7, 1], [6, 0], [4, 1]], 'L8 ARQ timelines (sent in all, resent)')
for (p, m), (W, u, bd, need) in zip([['sw', 2], ['gbn', 2], ['sr', 2], ['gbn', 3], ['sr', 3]], res['util']):
    wantW = {'sw': 1, 'gbn': 2 ** m - 1, 'sr': 2 ** (m - 1)}[p]
    eq(W, wantW, 'L8 window %s m=%d' % (p, m))
    close(u, min(1, wantW * 1e-3 / (1e-3 + 0.02)), 'L8 utilisation %s' % p)
    close(bd, 20000, 'L8 BDP')
    eq(need, 21, 'L8 frames to fill the pipe')

print('All %d checks passed.' % COUNT[0])
