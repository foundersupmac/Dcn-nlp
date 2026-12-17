"""Verify every number on DCN Unit 1 lectures 1 to 4 (scope dcn-l01-04).

1. Recomputes each worked example, answer box, exam answer and lab default
   with independent Python code, and checks that the value is shown on the
   page (and, for key results, in the lecture notes).
2. Checks every answer box: the first accepted answer equals the Python value.
3. Loads each page's JavaScript in jsdom and compares its model functions
   (window.L1 .. window.L4) with the Python versions on many random cases.

Run from anywhere:  python3 tools/verify/dcn-l01-04.py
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
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U1 = os.path.join(ROOT, 'dcn', 'unit-1')
NOTES = os.path.join(ROOT, 'notes', 'src', 'dcn')
NODE_PATH = os.pathsep.join(x for x in ['/home/user/pwtest/node_modules', os.environ.get('NODE_PATH', '')] if x)
random.seed(1040)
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


LECTURES = [n for n in (1, 2, 3, 4) if os.path.exists(os.path.join(U1, 'lecture-%02d.html' % n))]
PAGES, RAW, NOTE = {}, {}, {}
for n in LECTURES:
    with open(os.path.join(U1, 'lecture-%02d.html' % n), encoding='utf8') as f:
        RAW[n] = f.read()
    PAGES[n] = norm(RAW[n])
    p = os.path.join(NOTES, 'L%02d.md' % n)
    NOTE[n] = ''
    if os.path.exists(p):
        with open(p, encoding='utf8') as f:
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
    return '{:,}'.format(int(x))


def pct1(x):
    return '%.1f' % (round(x * 1000) / 10)


# ---------------------------------------------------------------- independent models
def mesh(n):
    return {'links': n * (n - 1) // 2, 'ports': n - 1, 'total': n * (n - 1)}


def topo(t, n):
    if t == 'mesh':
        return mesh(n)
    return {'star': {'links': n, 'ports': 1, 'total': 2 * n},
            'ring': {'links': n, 'ports': 2, 'total': 2 * n},
            'bus': {'links': n + 1, 'ports': 1, 'total': n}}[t]


def mesh_devices(links):
    n = 1
    while n * (n - 1) // 2 < links:
        n += 1
    assert n * (n - 1) // 2 == links
    return n


def overhead(m, layers, h):
    hdr = layers * h
    return {'hdr': hdr, 'tot': m + hdr, 'eff': m / (m + hdr), 'share': hdr / (m + hdr)}


def packets(q, co):
    """Tanenbaum's simple service: 2 packets per request-reply, plus 2 to set up and 2 to release."""
    return 2 * q + (4 if co else 0)


# ================================================================= L1
if 1 in PAGES:
    print('L1 · topologies')
    m = mesh(15)
    eq((m['links'], m['ports'], m['total']), (105, 14, 210), 'L1 full mesh of 15')
    for s in ('15 × 14 / 2 = 105', '210'):
        shown(1, s, notes=True)
    m = mesh(12)
    eq((m['links'], m['ports'], m['total']), (66, 11, 132), 'L1 mesh of 12')
    eq(m['links'] - 12, 54, 'L1 mesh 12 minus star 12')
    shown(1, '12 × 11 / 2 = 66', notes=False)
    eq(mesh_devices(21), 7, 'L1 21 links means 7 devices')
    eq(topo('ring', 9)['links'], 9, 'L1 ring of 9 cables')
    eq(topo('ring', 9)['ports'], 2, 'L1 ring ports')
    m = mesh(8)
    eq((m['links'], m['ports'], m['total']), (28, 7, 56), 'L1 lab of 8')
    eq(m['links'] - 8, 20, 'L1 lab extra cables')
    close(m['links'] / 8, 3.5, 'L1 lab ratio')
    shown(1, '8 × 7 / 2 = 28')
    shown(1, '28 / 8 = 3.5')
    eq(6 + 4 + 1, 11, 'L1 hybrid cables')
    eq(6 + 1, 7, 'L1 ports on S1')
    eq(12 - 1, 11, 'L1 broadcast receivers')
    m = mesh(20)
    eq((m['links'], m['ports'], m['total']), (190, 19, 380), 'L1 mesh of 20')
    close(m['links'] / 20, 9.5, 'L1 mesh 20 over star 20')
    shown(1, '20 × 19 / 2 = 190')
    shown(1, '9.5 times')
    m = mesh(5)
    eq((m['links'], m['ports'], m['total']), (10, 4, 20), 'L1 scene mesh of 5')
    shown(1, 'n(n − 1) / 2 = 5 × 4 / 2 = 10')
    eq(mesh(10)['links'], 45, 'L1 race at 10')
    shown(1, 'n = 10 (45 cables)')
    for i, want in enumerate(['11', '132', '54', '7', '9', '2', '9', '11', '7', '11', '4', 'MAN', 'WAN']):
        answer(1, i, want, 'L1')
    eq(len(ANSWERS[1]), 13, 'L1 number of answer boxes')
    for s in ('105 links', '66', '132', 'n = 7 devices', '3.5 times', '9.5 times', '190 cables'):
        COUNT[0] += 1
        assert s in NOTE[1], 'L1 notes should show %r' % s

# ================================================================= L2
if 2 in PAGES:
    print('L2 · header overhead and packets')
    o = overhead(1000, 4, 20)
    eq(o['tot'], 1080, 'L2 1000-byte message, 4 layers of 20')
    eq(pct1(o['eff']), '92.6', 'L2 efficiency')
    eq(pct1(o['share']), '7.4', 'L2 header share')
    shown(2, '1000 / 1080 = 0.9259 ≈ 92.6%', notes=False)
    o = overhead(500, 5, 20)
    eq((o['tot'], pct1(o['share'])), (600, '16.7'), 'L2 Tanenbaum exercise')
    o = overhead(2000, 1, 30 + 20 + 10 + 4)
    eq((o['tot'], pct1(o['eff'])), (2064, '96.9'), 'L2 three headers and a trailer')
    o = overhead(1500, 5, 20)
    eq((o['tot'], o['eff'], o['share']), (1600, 0.9375, 0.0625), 'L2 exam numerical')
    shown(2, '1500 / 1600 = 93.75%')
    shown(2, '100 / 1600 = 6.25%')
    eq(pct1(overhead(100, 4, 20)['eff']), '55.6', 'L2 100-byte message (about 56%)')
    shown(2, 'about 56%')
    eq(packets(1, True), 6, 'L2 one request with a connection')
    eq(packets(1, False), 2, 'L2 one request without')
    eq(packets(10, True), 24, 'L2 ten questions with a connection')
    eq(packets(10, False), 20, 'L2 ten questions without')
    shown(2, '2 + 20 + 2 = 24 packets')
    eq(packets(3, True), 10, 'L2 three requests')
    eq(packets(3, False), 6, 'L2 three requests connectionless')
    for i, want in enumerate(['600', '16.7', '2064', '96.9', '10', '6', 'unreliable connection', 'request-reply', 'acknowledged datagram']):
        answer(2, i, want, 'L2')
    eq(len(ANSWERS[2]), 9, 'L2 number of answer boxes')
    for s in ('1080', '92.6%', '93.75%', '24 packets', '16.7%'):
        COUNT[0] += 1
        assert s in NOTE[2], 'L2 notes should show %r' % s

# @@L3L4@@

# ================================================================= L4
def period_from_f(f):
    return 1.0 / f


def wavelength(c, f):
    return c / f


def bits_per_level(L):
    return math.log2(L)


def levels(bits, L):
    r = int(round(math.log2(L)))
    pad = (r - len(bits) % r) % r
    allb = bits + '0' * pad
    groups = [allb[i:i + r] for i in range(0, len(allb), r)]
    return {'r': r, 'pad': pad, 'elements': len(groups), 'vals': [int(g, 2) for g in groups]}


if 4 in PAGES:
    print('L4 · data and signals')
    C = 3e8
    close(period_from_f(1e3), 1e-3, 'L4 1 kHz period')
    close(1 / 1e-3, 1000, 'L4 period 1 ms gives 1000 Hz')
    shown(4, 'f = 1 / T = 1 / (1 × 10⁻³ s) = 1000 Hz = 1 kHz')
    close(wavelength(C, 1e6), 300, 'L4 1 MHz wavelength')
    shown(4, '3 × 10⁸ / 10⁶ = 300 m', notes=True)
    close(period_from_f(50), 0.02, 'L4 mains period')
    shown(4, 'T = 1 / 50 = 0.02 s = 20 ms', notes=True)
    close(230 * math.sqrt(2), 325.27, 'L4 mains peak', tol=1e-4)
    shown(4, '230 × √2 ≈ 325 V', notes=True)
    close(360 / 6, 60, 'L4 one sixth of a cycle')
    eq('%.3f' % (math.pi / 3), '1.047', 'L4 60 degrees in radians')
    shown(4, 'π/3 ≈ 1.047 rad', notes=True)
    eq('%.3f' % (math.pi / 2), '1.571', 'L4 90 degrees in radians')
    shown(4, 'π/2 ≈ 1.571 rad')
    close(wavelength(C, 2.4e9) * 100, 12.5, 'L4 Wi-Fi wavelength in cm')
    shown(4, '0.125 m = 12.5 cm', notes=True)
    close(wavelength(C, 1e8), 3, 'L4 FM 100 MHz wavelength')
    shown(4, 'λ = 3 × 10⁸ / 10⁸ = 3 m')
    eq(5000 - 1000, 4000, 'L4 bandwidth 1000 to 5000')
    shown(4, 'B = 5000 − 1000 = 4000 Hz', notes=True)
    eq(900 - 100, 800, 'L4 bandwidth five sines')
    shown(4, '900 − 100 = 800 Hz', notes=True)
    eq(60 - 20, 40, 'L4 lowest frequency')
    shown(4, '60 − 20 = 40 Hz', notes=True)
    eq(3400 - 300, 3100, 'L4 telephone band')
    shown(4, '3400 − 300 = 3100 Hz')
    for L, r in ((2, 1), (4, 2), (8, 3), (16, 4)):
        close(bits_per_level(L), r, 'L4 bits per level for %d levels' % L)
    eq('%.2f' % bits_per_level(9), '3.17', 'L4 nine levels')
    shown(4, 'log₂9 ≈ 3.17', notes=True)
    eq(24 * 80 * 8, 15360, 'L4 bits per page')
    eq(100 * 15360, 1536000, 'L4 bits per minute')
    eq(1536000 // 60, 25600, 'L4 text bit rate')
    shown(4, '1,536,000 / 60 = 25,600 bps = 25.6 kbps')
    COUNT[0] += 1
    assert '25,600 bps' in NOTE[4]
    eq(2 * 4000 * 8, 64000, 'L4 digitised voice')
    shown(4, '8000 × 8 = 64,000 bps = 64 kbps')
    hd = 1920 * 1080 * 30 * 24
    eq(hd, 1492992000, 'L4 HDTV bits per second')
    eq(round(hd / 1e9, 1), 1.5, 'L4 HDTV about 1.5 Gbps')
    shown(4, 'about 1.5 Gbps', notes=True)
    close(1 / 1e6, 1e-6, 'L4 bit interval at 1 Mbps')
    close(2e8 * 1e-9, 0.2, 'L4 bit length fibre 1 Gbps')
    shown(4, '2 × 10⁸ × 10⁻⁹ = 0.2 m', notes=True)
    close(2e8 * 1e-8, 2, 'L4 bit length copper 100 Mbps')
    shown(4, '2 × 10⁸ × 10⁻⁸ = 2 m')
    close(1 / 1e7 * 1e9, 100, 'L4 bit interval at 10 Mbps in ns')
    shown(4, '1 / 10⁷ s = 0.1 μs = 100 ns')
    for k, want in ((1, 500e3), (3, 1.5e6), (5, 2.5e6)):
        close(k * 1e6 / 2, want, 'L4 baseband %dN/2' % k)
    shown(4, 'N/2 = <b>500 kHz</b>'.replace('<b>', '').replace('</b>', ''))
    shown(4, '1.5 MHz (better), 2.5 MHz (better still)')
    eq(2 * 100, 200, 'L4 low-pass 100 kHz carries 200 kbps')
    shown(4, 'N = 2B = 2 × 100 kHz = 200 kbps')
    close(1 / 0.5e-3, 2000, 'L4 exam period 0.5 ms')
    close(wavelength(C, 2000), 150000, 'L4 exam wavelength')
    shown(4, '3 × 10⁸ / 2000 = 150,000 m = 150 km')
    eq(int(math.log2(16)) * 1000, 4000, 'L4 exam 16 levels')
    shown(4, 'Bit rate = 1000 × 4 = 4000 bps')
    COUNT[0] += 1
    assert '4000 bps' in NOTE[4] and '150 km' in NOTE[4] and '200 kbps' in NOTE[4]
    # scene B: the byte 10110010 with 2, 4 and 8 levels
    eq(levels('10110010', 2)['elements'], 8, 'L4 byte with 2 levels')
    eq(levels('10110010', 4)['vals'], [2, 3, 0, 2], 'L4 byte with 4 levels')
    eq((levels('10110010', 8)['elements'], levels('10110010', 8)['pad']), (3, 1), 'L4 byte with 8 levels')
    # guess cards and builder default
    eq(levels('101100101110', 4)['elements'], 6, 'L4 guess: 12 bits with 4 levels')
    eq(levels('1011001011101', 8)['pad'], 2, 'L4 builder: 13 bits with 8 levels need 2 padding bits')
    # answer boxes, in page order
    want4 = ['20', '60', '12.5', '4000', '40', '64000', '4', '1', '20', '500']
    for i, w in enumerate(want4):
        answer(4, i, w, 'L4')
    eq(len(ANSWERS[4]), 10, 'L4 number of answer boxes')
    # lab defaults shown in the static page
    for s_ in ('1 ms', '300 km', '0.167 μs', '3 MHz'):
        shown(4, s_)
    close(1 / 6, 0.16667, 'L4 bit interval at 6 Mbps', tol=1e-4)
    close(6 / 1 / 2, 3, 'L4 least bandwidth at 6 Mbps with 2 levels')


# ================================================================= JS cross-checks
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


def run_js(n, script):
    tmp = tempfile.mkdtemp(prefix='dcn-l01-04-verify-')
    try:
        path = os.path.join(tmp, 'run.js')
        with open(path, 'w') as f:
            f.write(HARNESS % {'root': ROOT, 'n': '%02d' % n} + script + '\nprocess.exit(0);\n')
        out = subprocess.run(['node', path], capture_output=True, text=True, env=dict(os.environ, NODE_PATH=NODE_PATH), timeout=120)
        assert out.returncode == 0, out.stderr[-2000:]
        return json.loads(out.stdout.strip().splitlines()[-1])
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


print('JavaScript cross-checks')
if 1 in PAGES:
    c1 = [[random.choice(['mesh', 'star', 'ring', 'bus']), random.randint(2, 40)] for _ in range(200)]
    res = run_js(1, 'console.log(JSON.stringify(%s.map(c => w.L1.topoModel(...c))));' % json.dumps(c1))
    for (t, n), m in zip(c1, res):
        want = topo(t, n)
        eq((m['links'], m['ports'], m['total']), (want['links'], want['ports'], want['total']), 'L1 JS topoModel %r' % [t, n])
if 2 in PAGES:
    c2 = [[random.randint(1, 5000), random.randint(1, 7), random.randint(1, 60)] for _ in range(200)]
    p2 = [[random.randint(1, 50), random.random() < 0.5] for _ in range(100)]
    res = run_js(2, 'console.log(JSON.stringify({ov: %s.map(c => w.L2.ovModel(...c)), pk: %s.map(c => w.L2.packets(...c))}));' % (json.dumps(c2), json.dumps(p2)))
    for (M, N, H), m in zip(c2, res['ov']):
        want = overhead(M, N, H)
        eq((m['hdr'], m['tot']), (want['hdr'], want['tot']), 'L2 JS overhead %r' % [M, N, H])
        close(m['eff'], want['eff'], 'L2 JS efficiency %r' % [M, N, H])
    for (q, co), k in zip(p2, res['pk']):
        eq(k, packets(q, co), 'L2 JS packets %r' % [q, co])
# @@JS34@@
if 4 in PAGES:
    s4 = [[random.choice([1, 1.5, 2, 2.5, 3, 4, 5]), random.choice([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]), random.choice(range(0, 360, 30))] for _ in range(150)]
    m4 = [[random.choice([0.5, 1, 2, 4]), random.choice([1, 3, 5])] for _ in range(60)]
    b4 = [[''.join(random.choice('01') for _ in range(random.randint(1, 24))), random.choice([2, 4, 8])] for _ in range(200)]
    r4 = [[random.randint(1, 12), random.choice([2, 4, 8])] for _ in range(100)]
    res = run_js(4, 'console.log(JSON.stringify({s: %s.map(c => w.L4.sineModel(...c)), m: %s.map(c => w.L4.compositeModel(...c)), b: %s.map(c => w.L4.levelModel(...c)), r: %s.map(c => w.L4.rateModel(...c))}));' % (json.dumps(s4), json.dumps(m4), json.dumps(b4), json.dumps(r4)))
    for (A, f, p), m in zip(s4, res['s']):
        close(m['periodMs'], 1000 * period_from_f(f * 1000), 'L4 JS period %r' % [A, f, p])
        close(m['lambdaM'], wavelength(3e8, f * 1000), 'L4 JS wavelength %r' % [A, f, p])
        close(m['rad'], p * math.pi / 180, 'L4 JS phase %r' % [A, f, p])
    for (f, mix), m in zip(m4, res['m']):
        fs = [k * f for k in range(1, mix + 1, 2)]
        for a, b in zip(m['freqs'], fs):
            close(a, b, 'L4 JS composite freqs %r' % [f, mix])
        close(m['bw'], fs[-1] - fs[0], 'L4 JS composite bandwidth %r' % [f, mix])
    for (bits, L), m in zip(b4, res['b']):
        want = levels(bits, L)
        eq((m['r'], m['pad'], m['elements'], m['vals']), (want['r'], want['pad'], want['elements'], want['vals']), 'L4 JS levelModel %r' % [bits, L])
    for (N, L), m in zip(r4, res['r']):
        r = int(math.log2(L))
        close(m['bitUs'], 1 / N, 'L4 JS bit interval %r' % [N, L])
        close(m['baudM'], N / r, 'L4 JS signal rate %r' % [N, L])
        close(m['bminMHz'], N / r / 2, 'L4 JS least bandwidth %r' % [N, L])

print('All %d checks passed for lectures %s.' % (COUNT[0], ', '.join(map(str, LECTURES))))
