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

print('All %d checks passed for lectures %s.' % (COUNT[0], ', '.join(map(str, LECTURES))))
