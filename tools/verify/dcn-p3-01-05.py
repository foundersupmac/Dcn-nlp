"""Verify every number on DCN practical pages 3.1 to 3.5 (scope dcn-p3-01-05).

1. Independent Python versions of byte stuffing, bit stuffing, parity,
   two-dimensional parity, CRC (integer GF(2) division) and the
   one's complement checksum (written with the add-then-fold method,
   not the wrap-after-each-word method the pages use).
2. Asserts for every worked example, table entry and viva number, and
   checks that the number appears on the page.
3. Re-runs every program output embedded in the pages and compares it
   with a fresh run of the C program (so the pages show real output).
4. Cross-checks the JavaScript logic (page.js, crc-core.js) and the C
   programs against the Python versions on many random cases.

Run from anywhere:  python3 tools/verify/dcn-p3-01-05.py
Needs python3, node and gcc. Writes only to a temporary folder in /tmp."""
import html
import json
import os
import random
import re
import shlex
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U3 = os.path.join(ROOT, 'dcn', 'practicals', 'unit-3')
DIRS = {'3.1': 'p01-char-stuffing', '3.2': 'p02-bit-stuffing', '3.3': 'p03-parity', '3.4': 'p04-crc', '3.5': 'p05-checksum'}
CFILES = {'3.1': 'char_stuffing.c', '3.2': 'bit_stuffing.c', '3.3': 'parity.c', '3.4': 'crc.c', '3.5': 'checksum.c'}
TMP = tempfile.mkdtemp(prefix='dcn-p3-verify-')
random.seed(42203)
COUNT = [0]


def eq(got, want, msg):
    COUNT[0] += 1
    assert got == want, '%s: got %r, expected %r' % (msg, got, want)


def true(cond, msg):
    COUNT[0] += 1
    assert cond, msg


TEXT = {}
RAW = {}
for pid, d in DIRS.items():
    raw = open(os.path.join(U3, d, 'index.html'), encoding='utf-8').read()
    RAW[pid] = raw
    t = re.sub(r'<[^>]+>', ' ', raw)
    t += ' ' + ' '.join(re.findall(r'data-(?:ans|why)="([^"]*)"', raw))   # answers live in attributes
    TEXT[pid] = re.sub(r'\s+', ' ', html.unescape(t))


def on_page(pid, *items):
    for s in items:
        true(s in TEXT[pid], '%s: "%s" should appear on the page' % (pid, s))


# ---------------------------------------------------------------- 3.1
def char_stuff(data, F='~', E='}'):
    return F + ''.join((E + c) if c in (F, E) else c for c in data) + F


def char_destuff(frame, F='~', E='}'):
    """Returns (status, data, bytes left after the closing FLAG)."""
    if not frame or frame[0] != F:
        return ('noopen', '', 0)
    out, i = [], 1
    while i < len(frame):
        c = frame[i]
        if c == E:
            if i + 1 >= len(frame):
                return ('badesc', ''.join(out), 0)
            out.append(frame[i + 1])
            i += 2
        elif c == F:
            return ('ok', ''.join(out), len(frame) - i - 1)
        else:
            out.append(c)
            i += 1
    return ('noclose', ''.join(out), 0)


eq(char_stuff('Silk~Red}5'), '~Silk}~Red}}5~', '3.1 story frame')
eq(len(char_stuff('Silk~Red}5')), 14, '3.1 story frame length')
eq(round(100 * (14 - 10) / 10), 40, '3.1 story overhead percent')
eq(char_stuff('Hi~}'), '~Hi}~}}~', '3.1 Hi~}')
eq(char_stuff('~~~'), '~}~}~}~~', '3.1 ~~~')
eq(char_stuff('A#B/C', '#', '/'), '#A/#B//C#', '3.1 custom flag and esc')
eq(char_destuff('~ab}}c}~d~'), ('ok', 'ab}c~d', 0), '3.1 destuff exercise')
eq(char_destuff('~Silk~Red}5~'), ('ok', 'Silk', 6), '3.1 forgotten stuffing')
eq(len(char_stuff('~' * 12)), 26, '3.1 worst case 12 bytes')
for n in range(0, 30):
    eq(len(char_stuff('}' * n)), 2 * n + 2, '3.1 worst case 2n+2')
on_page('3.1', '~Silk}~Red}}5~', '~Hi}~}}~', '#A/#B//C#', 'ab}c~d', '2n + 2')


# ---------------------------------------------------------------- 3.2
FLAG = '01111110'


def bit_stuff(data):
    out, run = [], 0
    for b in data:
        out.append(b)
        run = run + 1 if b == '1' else 0
        if run == 5:
            out.append('0')
            run = 0
    return ''.join(out)


def bit_receive(frame):
    if not frame.startswith(FLAG):
        return ('noopen', '')
    close = frame.find(FLAG, 8)
    if close < 0:
        return ('noclose', '')
    inner, out, run, i = frame[8:close], [], 0, 0
    while i < len(inner):
        b = inner[i]
        if run == 5:
            if b == '1':
                return ('six', ''.join(out))
            run, i = 0, i + 1
            continue
        out.append(b)
        run = run + 1 if b == '1' else 0
        i += 1
    return ('ok', ''.join(out))


eq(bit_stuff('0111111111110'), '011111011111010', '3.2 textbook')
eq(len(FLAG + bit_stuff('0111111111110') + FLAG), 31, '3.2 textbook frame')
eq(bit_stuff('1111111111'), '111110111110', '3.2 ten 1s')
eq(bit_stuff('01111110'), '011111010', '3.2 flag as data')
eq(bit_stuff('111110'), '1111100', '3.2 111110')
eq(bit_stuff('1010101'), '1010101', '3.2 nothing to stuff')
eq(len(bit_stuff('1' * 20)), 24, '3.2 twenty 1s')
eq(len(FLAG + bit_stuff('1' * 20) + FLAG), 40, '3.2 twenty 1s frame')
for n in range(0, 41):
    eq(len(bit_stuff('1' * n)), n + n // 5, '3.2 worst case n + n/5')
eq(bit_receive('0111111001111111111101001111110'), ('six', '011111'), '3.2 noisy stuffed 0')
eq(bit_receive(FLAG + '1011111101' + FLAG)[1], '1', '3.2 false flag cut')
eq(bit_receive(FLAG + '110111110011111010' + FLAG), ('ok', '1101111101111110'), '3.2 destuff exercise')
eq(bit_receive(FLAG + '1111101111100' + FLAG), ('ok', '11111111110'), '3.2 destuff exercise 2')
on_page('3.2', '011111011111010', '01111110', '1111100')


# ---------------------------------------------------------------- 3.3
def pbit(data, even=True):
    p = data.count('1') & 1
    return str(p if even else 1 - p)


def grid(rows):
    blk = [r + pbit(r) for r in rows]
    cols = [''.join(r[c] for r in blk) for c in range(len(blk[0]))]
    return blk + [''.join(pbit(c) for c in cols)]


def check_grid(blk):
    br = [i for i, r in enumerate(blk) if r.count('1') % 2]
    bc = [c for c in range(len(blk[0])) if sum(r[c] == '1' for r in blk) % 2]
    if not br and not bc:
        return ('clean', br, bc)
    if len(br) == 1 and len(bc) == 1:
        return ('fixed', br, bc)
    return ('detected', br, bc)


def flip(s, i):
    return s[:i] + ('0' if s[i] == '1' else '1') + s[i + 1:]


eq(pbit('1100101'), '0', '3.3 even 1100101')
eq(pbit('1100101', False), '1', '3.3 odd 1100101')
eq(pbit('1011011'), '1', '3.3 even 1011011')
eq(pbit('1011011', False), '0', '3.3 odd 1011011')
eq('10010111'.count('1'), 5, '3.3 received 10010111')
eq('11101010'.count('1'), 5, '3.3 scene one flip')
eq('11111010'.count('1'), 6, '3.3 scene two flips')
eq(format(ord('A'), '07b'), '1000001', '3.3 ASCII A')
eq(pbit('1000001', False), '1', '3.3 odd parity of A')
ROWS2 = ['1100111', '1011101', '0111001', '0101001']
G2 = grid(ROWS2)
eq(G2, ['11001111', '10111011', '01110010', '01010011', '01010101'], '3.3 scene grid')
eq(sum(len(r) for r in G2), 40, '3.3 bits sent for 4 x 7')
bad = list(G2)
bad[1] = flip(bad[1], 2)
eq(check_grid(bad), ('fixed', [1], [2]), '3.3 one flip row 2 column 3')
bad[1] = flip(bad[1], 4)
eq(check_grid(bad), ('detected', [], [2, 4]), '3.3 two flips in a row')
SILK = [format(ord(c), '07b') for c in 'SILK']
eq(grid(SILK), ['10100110', '10010011', '10011001', '10010110', '00111010'], '3.3 SILK block')
EX3 = grid(['1011', '0110', '1100'])
eq(EX3, ['10111', '01100', '11000', '00011'], '3.3 example 3 block')
e3 = list(EX3)
e3[2] = flip(e3[2], 1)
eq(e3[2], '10000', '3.3 example 3 received row')
eq(check_grid(e3), ('fixed', [2], [1]), '3.3 example 3 locate')
rect = list(G2)
for r, c in [(0, 0), (0, 1), (2, 0), (2, 1)]:
    rect[r] = flip(rect[r], c)
eq(check_grid(rect)[0], 'clean', '3.3 rectangle missed')
on_page('3.3', '11001010', '11001011', '10010111', '0101010 | 1', '00011', 'Failed columns : 3 5')


# ---------------------------------------------------------------- 3.4
def gf2_mod(a, g):
    gl = g.bit_length()
    while a.bit_length() >= gl:
        a ^= g << (a.bit_length() - gl)
    return a


def crc(data, gen):
    r = len(gen) - 1
    return format(gf2_mod(int(data, 2) << r, int(gen, 2)), '0%db' % r)


def syndrome(word, gen):
    return format(gf2_mod(int(word, 2), int(gen, 2)), '0%db' % (len(gen) - 1))


for d, g, rem in [('1001', '1011', '110'), ('1101011011', '10011', '1110'), ('100100', '1101', '001'),
                  ('110101', '101', '11'), ('10110', '1001', '100'), ('11010011101100', '1011', '100'), ('0011', '1011', '101')]:
    eq(crc(d, g), rem, '3.4 CRC of %s / %s' % (d, g))
    on_page('3.4', d + rem)
for w, s in [('1001110', '000'), ('1000110', '011'), ('1001111', '001'), ('0010110', '000')]:
    eq(syndrome(w, '1011'), s, '3.4 syndrome of ' + w)
eq(int('1011000', 2) ^ int('1001110', 2), int('0010110', 2), '3.4 missed pattern equals generator shifted')
eq(sum(syndrome(flip('1001110', i), '1011') != '000' for i in range(7)), 7, '3.4 all 7 single flips caught')
on_page('3.4', '1001000', 'x⁸ + x² + x + 1', 'x¹⁶ + x¹² + x⁵ + 1', '10011')
STD = {'x⁸ + x² + x + 1': (0x07, 8), 'x¹⁰ + x⁹ + x⁵ + x⁴ + x + 1': (0x233, 10), 'x¹⁶ + x¹² + x⁵ + 1': (0x1021, 16),
       'x³² + x²⁶ + x²³ + x²² + x¹⁶ + x¹² + x¹¹ + x¹⁰ + x⁸ + x⁷ + x⁵ + x⁴ + x² + x + 1': (0x04C11DB7, 32)}
SUP = str.maketrans('0123456789', '⁰¹²³⁴⁵⁶⁷⁸⁹')
for poly, (h, deg) in STD.items():
    powers = [deg] + [p for p in range(deg - 1, -1, -1) if (h >> p) & 1]
    eq(' + '.join('1' if p == 0 else 'x' if p == 1 else 'x' + str(p).translate(SUP) for p in powers), poly, '3.4 standard generator')
    on_page('3.4', poly)
# bursts of length <= r are always caught with 1011 (r = 3)
for n in range(4, 20):
    code = '1' * n
    for L in range(1, 4):
        for start in range(0, n - L + 1):
            for inner in range(2 ** max(L - 2, 0)):
                pat = ['0'] * n
                pat[start] = pat[start + L - 1] = '1'
                for k in range(L - 2):
                    pat[start + 1 + k] = '1' if (inner >> k) & 1 else '0'
                word = format(int(code, 2) ^ int(''.join(pat), 2), '0%db' % n)
                true(gf2_mod(int(word, 2) ^ int(code, 2), 0b1011) != 0, '3.4 burst of length <= r caught')


# ---------------------------------------------------------------- 3.5
def cks_fold(words, bits):
    """Add everything first, then fold the carries back in (RFC 1071 style)."""
    m = (1 << bits) - 1
    s = sum(words)
    while s >> bits:
        s = (s & m) + (s >> bits)
    return s, (~s) & m


B = lambda v: format(v, '08b')
T = [0b10110011, 0b10101011, 0b01011010]
s, c = cks_fold(T, 8)
eq((B(s), B(c)), ('10111001', '01000110'), '3.5 textbook')
eq(B((0b10110011 + 0b10101011) & 0xff) + '+carry', '01011110+carry', '3.5 textbook first add')
eq(B(cks_fold(T[:2], 8)[0]), '01011111', '3.5 after the first wrap')
eq(B(cks_fold(T + [c], 8)[0]), '11111111', '3.5 receiver all 1s')
eq(B(cks_fold([0b10110111] + T[1:] + [c], 8)[0]), '00000100', '3.5 one flip')
eq(B(cks_fold([T[1], T[0], T[2], c], 8)[0]), '11111111', '3.5 swap missed')
eq(B(cks_fold([T[0] ^ 4, T[1], T[2], c ^ 4], 8)[0]), '11111111', '3.5 cancelling flips missed')
E2 = [0b11001100, 0b10101010, 0b11110000]
eq(B(cks_fold(E2[:2], 8)[0]), '01110111', '3.5 example 2 first wrap')
eq(tuple(map(B, cks_fold(E2, 8))), ('01101000', '10010111'), '3.5 example 2')
eq(B(cks_fold([0b11001101, 0b10101010, 0b11110000, 0b10010111], 8)[0]), '00000001', '3.5 example 3 receiver')
eq(tuple(map(B, cks_fold([0xff, 0x01], 8))), ('00000001', '11111110'), '3.5 11111111 + 00000001')
IP = [0x4500, 0x0073, 0x0000, 0x4000, 0x4011, 0x0000, 0xc0a8, 0x0001, 0xc0a8, 0x00c7]
eq(tuple('%04x' % v for v in cks_fold(IP, 16)), ('479e', 'b861'), '3.5 IPv4 header')
IPr = IP[:5] + [0xb861] + IP[6:]
eq(cks_fold(IPr, 16)[0], 0xffff, '3.5 IPv4 header receiver')
eq('%04x' % cks_fold(IPr[:9] + [0x00c8], 16)[0], '0001', '3.5 damaged header receiver')
eq(tuple('%04x' % v for v in cks_fold([0xffff, 0x0001], 16)), ('0001', 'fffe'), '3.5 ffff + 0001')
text = 'Silk saree'
tw = [(ord(text[i]) << 8) | (ord(text[i + 1]) if i + 1 < len(text) else 0) for i in range(0, len(text), 2)]
eq(' '.join('%04x' % w for w in tw), '5369 6c6b 2073 6172 6565', '3.5 text words')
eq(tuple('%04x' % v for v in cks_fold(tw, 16)), ('a71f', '58e0'), '3.5 Silk saree')
eq('%04x' % cks_fold([0x00ab], 16)[1], 'ff54', '3.5 one word ab')
eq((0x73, 0x11, 0xc7), (115, 17, 199), '3.5 IPv4 header fields')
on_page('3.5', '01000110', '10111001', '10010111', '01101000', 'b861', '479e', '58e0', 'a71f', 'fffe', '00000001')


# ---------------------------------------------------------------- embedded outputs are real
EXE = {}
for pid, cf in CFILES.items():
    exe = os.path.join(TMP, cf[:-2])
    r = subprocess.run(['gcc', '-Wall', '-Wextra', '-std=c99', os.path.join(U3, DIRS[pid], cf), '-o', exe], capture_output=True, text=True)
    eq((r.returncode, r.stderr.strip()), (0, ''), pid + ' compiles with no warnings')
    EXE[pid] = exe
    runs = re.findall(r'<pre class="code"><code><span class="c">\$ (.*?)</span>\n(.*?)</code></pre>', RAW[pid], re.S)
    true(len(runs) >= 3, pid + ' shows at least 3 real runs')
    for cmd, out in runs:
        args = shlex.split(html.unescape(cmd))[1:]
        fresh = subprocess.run([exe] + args, capture_output=True, text=True, timeout=10).stdout.rstrip('\n')
        eq(html.unescape(out), fresh, pid + ' output of ' + html.unescape(cmd))


def run(pid, *args):
    return subprocess.run([EXE[pid]] + list(args), capture_output=True, text=True, timeout=10).stdout


def field(out, name):
    for line in out.splitlines():
        if line.startswith(name):
            return line.split(':', 1)[1][1:]
    return None


def node(script):
    r = subprocess.run(['node', '-e', script], capture_output=True, text=True, check=True, cwd=U3)
    return json.loads(r.stdout)


N = 250

# ---- 3.1 random: sender and receiver, JS and C against Python
ALPH = 'ab~}#/xy'
cases = []
for _ in range(N):
    F, E = random.choice([('~', '}'), ('#', '/')])
    d = ''.join(random.choice(ALPH) for _ in range(random.randint(1, 14)))
    cases.append((d, F, E))
rx = []
for _ in range(N):
    fr = ''.join(random.choice('~}ab') for _ in range(random.randint(1, 12)))
    rx.append(fr)
js = node('const A=require("./%s/page.js");const c=%s,r=%s;console.log(JSON.stringify([c.map(([d,F,E])=>A.stuff(d,F,E).text),c.map(([d,F,E])=>{const x=A.destuff(A.stuff(d,F,E).text,F,E);return x.data}),r.map(f=>{const x=A.destuff(f,"~","}");return [x.status,x.data,x.left||0]})]))'
          % (DIRS['3.1'], json.dumps(cases), json.dumps(rx)))
for (d, F, E), f1, d1 in zip(cases, js[0], js[1]):
    eq(f1, char_stuff(d, F, E), '3.1 JS stuff ' + d)
    eq(d1, d, '3.1 JS round trip ' + d)
for fr, got in zip(rx, js[2]):
    st, data, left = char_destuff(fr)
    eq(got[0], st, '3.1 JS receiver status ' + fr)
    if st == 'ok':
        eq((got[1], got[2]), (data, left), '3.1 JS receiver data ' + fr)
for d, F, E in cases[:120]:
    out = run('3.1', d, F, E)
    eq(field(out, 'Frame sent').rsplit('  (', 1)[0], char_stuff(d, F, E), '3.1 C stuff ' + d)
    eq(field(out, 'Data delivered'), d, '3.1 C round trip ' + d)
CMSG = {'noopen': 'no opening FLAG', 'noclose': 'no closing FLAG', 'badesc': 'ends after ESC'}
for fr in rx[:150]:
    out = run('3.1', '-r', fr)
    st, data, left = char_destuff(fr)
    if st == 'ok':
        eq(field(out, 'Data delivered'), data, '3.1 C receiver ' + fr)
        true(('left over' in out) == (left > 0), '3.1 C leftover warning ' + fr)
    else:
        true(CMSG[st] in out, '3.1 C receiver error %s on %s' % (st, fr))

# ---- 3.2 random
datas = [''.join(random.choice('1110') for _ in range(random.randint(0, 30))) for _ in range(N)]
frames = []
for d in datas:
    fr = list(FLAG + bit_stuff(d) + FLAG)
    for _ in range(random.randint(0, 2)):
        i = random.randrange(len(fr))
        fr[i] = '0' if fr[i] == '1' else '1'
    frames.append(''.join(fr))
js = node('const B=require("./%s/page.js");const d=%s,f=%s;console.log(JSON.stringify([d.map(x=>B.stuff(x).out),f.map(x=>{const r=B.receive(x);return [r.status,r.data]})]))'
          % (DIRS['3.2'], json.dumps(datas), json.dumps(frames)))
for d, got in zip(datas, js[0]):
    eq(got, bit_stuff(d), '3.2 JS stuff ' + d)
for fr, got in zip(frames, js[1]):
    want = bit_receive(fr)
    eq(got[0], want[0], '3.2 JS receiver status ' + fr)
    if want[0] == 'ok':
        eq(got[1], want[1], '3.2 JS receiver data ' + fr)
BMSG = {'noopen': 'no opening flag', 'noclose': 'no closing flag', 'six': 'six 1s'}
for d in [x for x in datas if x][:100]:
    out = run('3.2', d)
    eq(field(out, 'Stuffed data').split('  (')[0], bit_stuff(d), '3.2 C stuff ' + d)
    eq(field(out, 'Data delivered').split('  (')[0], d, '3.2 C round trip ' + d)
for fr in frames[:150]:
    out = run('3.2', '-r', fr)
    want = bit_receive(fr)
    if want[0] == 'ok':
        eq(field(out, 'Data delivered').split('  (')[0], want[1], '3.2 C receiver ' + fr)
    else:
        true(BMSG[want[0]] in out, '3.2 C receiver %s on %s' % (want[0], fr))

# ---- 3.3 random
pc = [(''.join(random.choice('01') for _ in range(random.randint(1, 16))), random.random() < 0.5) for _ in range(N)]
gc = []
for _ in range(N):
    k, m = random.randint(1, 6), random.randint(1, 8)
    rows = [''.join(random.choice('01') for _ in range(m)) for _ in range(k)]
    fl = list({(random.randrange(k + 1), random.randrange(m + 1)) for _ in range(random.randint(0, 4))})
    gc.append((rows, fl))
js = node('const P=require("./%s/page.js");const p=%s,g=%s;console.log(JSON.stringify([p.map(([d,e])=>P.parityBit(d,e)),g.map(([rows,fl])=>{const b=P.grid(rows);fl.forEach(([r,c])=>{b[r]=b[r].slice(0,c)+(b[r][c]==="1"?"0":"1")+b[r].slice(c+1)});const x=P.checkGrid(b);return [P.grid(rows),x.verdict,x.badRows,x.badCols]})]))'
          % (DIRS['3.3'], json.dumps(pc), json.dumps(gc)))
for (d, e), got in zip(pc, js[0]):
    eq(got, pbit(d, e), '3.3 JS parity ' + d)
for (rows, fl), got in zip(gc, js[1]):
    blk = grid(rows)
    eq(got[0], blk, '3.3 JS grid')
    b2 = list(blk)
    for r, c in fl:
        b2[r] = flip(b2[r], c)
    v, br, bc = check_grid(b2)
    eq((got[1], got[2], got[3]), (v, br, bc), '3.3 JS check grid')
for d, e in pc[:120]:
    out = run('3.3', 'even' if e else 'odd', d)
    eq(field(out, 'Parity bit'), pbit(d, e), '3.3 C parity ' + d)
    w = d + pbit(d, e)
    i = random.randrange(len(w))
    out = run('3.3', 'even' if e else 'odd', d, flip(w, i))
    true('Parity wrong' in out, '3.3 C detects one flip in ' + w)
for rows, fl in gc[:150]:
    args = ['grid'] + rows
    for r, c in fl:
        args += ['flip', str(r + 1), str(c + 1)]
    out = run('3.3', *args)
    blk = grid(rows)
    b2 = list(blk)
    for r, c in fl:
        b2[r] = flip(b2[r], c)
    v, br, bc = check_grid(b2)
    eq(field(out, 'Failed rows'), ' '.join(str(x + 1) for x in br) or 'none', '3.3 C failed rows')
    eq(field(out, 'Failed columns'), ' '.join(str(x + 1) for x in bc) or 'none', '3.3 C failed columns')
    word = {'clean': 'No error detected', 'fixed': 'Corrected', 'detected': 'cannot be located'}[v]
    true(word in out, '3.3 C verdict ' + v)
    if v == 'fixed':
        tail = out.split('Corrected block :')[1]
        got = [ln.split(':')[1].replace(' | ', '').strip() for ln in tail.strip().splitlines()]
        fixed = list(b2)
        fixed[br[0]] = flip(fixed[br[0]], bc[0])
        eq(got, fixed, '3.3 C corrected block')

# ---- 3.4 random (crc-core.js and crc.c; tools/verify_crc.py runs its own 306 cases too)
cc = []
for _ in range(N):
    g = '1' + ''.join(random.choice('01') for _ in range(random.randint(1, 8)))
    d = ''.join(random.choice('01') for _ in range(random.randint(1, 24)))
    cc.append((d, g))
rc = []
for d, g in cc:
    w = list(d + crc(d, g))
    for _ in range(random.randint(0, 3)):
        i = random.randrange(len(w))
        w[i] = '0' if w[i] == '1' else '1'
    rc.append((''.join(w), g))
js = node('const C=require("./%s/crc-core.js");const a=%s,b=%s;console.log(JSON.stringify([a.map(([d,g])=>C.encode(d,g).remainder),b.map(([w,g])=>C.check(w,g).syndrome)]))'
          % (DIRS['3.4'], json.dumps(cc), json.dumps(rc)))
for (d, g), got in zip(cc, js[0]):
    eq(got, crc(d, g), '3.4 JS CRC %s / %s' % (d, g))
for (w, g), got in zip(rc, js[1]):
    eq(got, syndrome(w, g), '3.4 JS syndrome %s / %s' % (w, g))
for (w, g) in rc[:150]:
    out = run('3.4', w[:len(w) - len(g) + 1], g, w)
    eq(field(out, 'Syndrome'), syndrome(w, g), '3.4 C syndrome %s / %s' % (w, g))

# ---- 3.5 random
ck = []
for _ in range(N):
    bits = random.choice([8, 16])
    ck.append((bits, [random.randrange(1 << bits) for _ in range(random.randint(1, 10 if bits == 16 else 6))]))
texts = [''.join(chr(random.randrange(32, 127)) for _ in range(random.randint(1, 20))) for _ in range(60)]
js = node('const K=require("./%s/page.js");const a=%s,t=%s;console.log(JSON.stringify([a.map(([b,w])=>{const c=K.checksum(w,b);return [c.sum,c.cks,K.receive(w.concat([c.cks]),b).ok]}),t.map(x=>K.textWords(x))]))'
          % (DIRS['3.5'], json.dumps(ck), json.dumps(texts)))
for (bits, w), got in zip(ck, js[0]):
    s, c = cks_fold(w, bits)
    eq(got, [s, c, True], '3.5 JS checksum %d-bit %s' % (bits, w))
for t, got in zip(texts, js[1]):
    eq(got, [(ord(t[i]) << 8) | (ord(t[i + 1]) if i + 1 < len(t) else 0) for i in range(0, len(t), 2)], '3.5 JS text words ' + t)
for bits, w in ck[:150]:
    if bits == 8:
        out = run('3.5', '-8', *[format(v, '08b') for v in w])
        eq(field(out, 'Checksum').split()[0], format(cks_fold(w, 8)[1], '08b'), '3.5 C 8-bit checksum')
    else:
        out = run('3.5', *['%x' % v for v in w])
        eq(field(out, 'Checksum').split()[0], '%04x' % cks_fold(w, 16)[1], '3.5 C 16-bit checksum')
    true('No error detected' in out, '3.5 C receiver accepts its own checksum')
    # one flipped bit is always detected
    j, b = random.randrange(len(w)), random.randrange(bits)
    sent = w + [cks_fold(w, bits)[1]]
    sent[j] ^= 1 << b
    if bits == 8:
        out = run('3.5', '-8r', *[format(v, '08b') for v in sent])
    else:
        out = run('3.5', '-r', *['%x' % v for v in sent])
    true('Error detected' in out, '3.5 C receiver detects a single flip')
for t in texts[:40]:
    out = run('3.5', '-t', t)
    eq(field(out, 'Checksum').split()[0], '%04x' % cks_fold([(ord(t[i]) << 8) | (ord(t[i + 1]) if i + 1 < len(t) else 0) for i in range(0, len(t), 2)], 16)[1], '3.5 C text checksum ' + t)

shutil.rmtree(TMP, ignore_errors=True)
print('ALL CHECKS PASSED: %d checks on practicals 3.1 to 3.5' % COUNT[0])
