#!/usr/bin/env python3
"""Verify the numbers and program outputs shown in the new stages of practicals 3.1 to 3.5
(scope c-pt-a: "Run the program" and "Part 2 · Packet Tracer").

1. Compiles every C program with gcc -Wall -Wextra -std=c99 and fails on any warning.
2. Runs each program the way Code::Blocks does (no arguments, answers typed at the
   prompts, through a pseudo-terminal so the typed answers echo) and checks that every
   line drawn in a console picture on the page appears in the real output.
3. Recomputes the facts the new stages state: CRC-32 generator bits and degree, the
   32-bit remainder and syndromes, the IPv4 header checksums b861, 0000, fffe, b76c,
   the parity results, the preamble and SFD bit counts.
4. Parses every picture JSON on the five pages.
Temporary files go in /tmp/c-pt-a-verify/.  Run:  python3 tools/verify/c-pt-a.py
"""
import json, os, pty, re, select, subprocess, sys, time, html

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')) + '/'
U3 = ROOT + 'dcn/practicals/unit-3/'
TMP = '/tmp/c-pt-a-verify/'
os.makedirs(TMP, exist_ok=True)
PAGES = {'3.1': ('p01-char-stuffing', 'char_stuffing'), '3.2': ('p02-bit-stuffing', 'bit_stuffing'),
         '3.3': ('p03-parity', 'parity'), '3.4': ('p04-crc', 'crc'), '3.5': ('p05-checksum', 'checksum')}
fails = 0
def check(cond, msg):
    global fails
    print(('  ok   ' if cond else '  FAIL ') + msg)
    if not cond:
        fails += 1

def run(exe, inputs):
    pid, fd = pty.fork()
    if pid == 0:
        os.execv(exe, [exe])
    out = b''
    def drain(t=0.25):
        nonlocal out
        end = time.time() + t
        while time.time() < end:
            r, _, _ = select.select([fd], [], [], 0.05)
            if r:
                try:
                    d = os.read(fd, 65536)
                except OSError:
                    return
                if not d:
                    return
                out += d
    drain()
    for s in inputs:
        os.write(fd, (s + '\n').encode())
        drain()
    drain(0.4)
    os.waitpid(pid, 0)
    return out.decode().replace('\r\n', '\n').replace('\r', '')

print('1. Compile with warnings on')
for num, (d, exe) in PAGES.items():
    r = subprocess.run(['gcc', '-Wall', '-Wextra', '-std=c99', U3 + d + '/' + exe + '.c', '-o', TMP + exe], capture_output=True, text=True)
    check(r.returncode == 0 and r.stderr.strip() == '', num + ' ' + exe + '.c compiles with no warnings')

print('2. Console pictures match real runs')
RUNS = {
    'char_stuffing': [['Silk~Red}5'], ['~~~']],
    'bit_stuffing': [['0111111111110'], ['0112']],
    'parity': [['1', 'even', '1100101', '-'], ['1', 'even', '11002'], ['1', 'even', '1100101', '1100111'], ['1', 'even', '1100101', '11001100']],
    'crc': [['1001', '1011', '1001110'], ['1021', '1011'],
            ['11000001', '100000100110000010001110110110111', '1100000101011001010010111000110100101110'],
            ['11000001', '100000100110000010001110110110111', '1100000101011001010010111000110100101111']],
    'checksum': [['10', '4500', '0073', '0000', '4000', '4011', '0000', 'c0a8', '0001', 'c0a8', '00c7'], ['2', '4500', 'xyz'],
                 ['10', '4500', '0073', '0000', '4000', '4011', 'b861', 'c0a8', '0001', 'c0a8', '00c7'],
                 ['10', '4500', '0073', '0000', '4000', '4011', 'b861', 'c0a8', '0001', 'c0a8', '00c8']],
}
outs = {exe: [run(TMP + exe, ins) for ins in runs] for exe, runs in RUNS.items()}
codeblocks_added = ('Process returned', 'Press any key', '')
for num, (d, exe) in PAGES.items():
    h = open(U3 + d + '/index.html', encoding='utf-8').read()
    allout = '\n'.join(outs[exe])
    figs = re.findall(r'<figure class="shot"><script type="application/json">(.*?)</script>', h)
    n = 0
    for j in figs:
        o = json.loads(j.replace('<\\/', '</'))
        if o.get('kind') != 'term' or 'DCN-Lab' not in o.get('title', ''):
            continue
        for l in o['lines']:
            if isinstance(l, dict) and 'c' in l:
                txt = l.get('p', '') + l['c']
            elif isinstance(l, dict):
                txt = l['v']
            else:
                txt = l
            if txt.strip() == '...' or txt.startswith(codeblocks_added[:2]) or txt == '':
                continue
            n += 1
            if txt not in allout:
                check(False, num + ' console line not in real output: ' + repr(txt))
    check(n > 10, num + ' console pictures: %d lines all found in real runs' % n)
    # the line-by-line table
    run_sec = h[h.index('id="s-run"'):h.index('id="s-output"')]
    rows = re.findall(r'<tr><td><code>(.*?)</code></td>', run_sec)
    for r in rows:
        t = html.unescape(r)
        if t.startswith('Process returned'):
            continue
        check(t in allout, num + ' table line found in real output: ' + t[:60])

print('3. Facts and numbers stated in the new stages')
# CRC-32 generator
terms = [32, 26, 23, 22, 16, 12, 11, 10, 8, 7, 5, 4, 2, 1, 0]
gen = ''.join('1' if i in terms else '0' for i in range(32, -1, -1))
check(gen == '100000100110000010001110110110111', 'CRC-32 generator bits from the polynomial')
check(len(gen) == 33 and len(gen) - 1 == 32, 'CRC-32 generator has 33 bits, so the remainder (FCS) has 32 bits = 4 bytes')
check(int(gen, 2) == 0x104C11DB7, 'CRC-32 generator = 0x104C11DB7 (0x04C11DB7 without the top bit)')
def mod2(a, g):
    a = list(a)
    for i in range(len(a) - len(g) + 1):
        if a[i] == '1':
            for k in range(len(g)):
                a[i + k] = '1' if a[i + k] != g[k] else '0'
    return ''.join(a[-(len(g) - 1):])
rem = mod2('11000001' + '0' * 32, gen)
check(rem == '01011001010010111000110100101110', 'remainder of 11000001 by CRC-32 = ' + rem)
check('11000001' + rem == '1100000101011001010010111000110100101110', 'codeword = dataword + remainder')
check(mod2('1100000101011001010010111000110100101110', gen) == '0' * 32, 'syndrome of the clean codeword is 32 zeros')
check(mod2('1100000101011001010010111000110100101111', gen) == '0' * 31 + '1', 'syndrome with the last bit flipped is ...0001')
check('Remainder (CRC)     : 01011001010010111000110100101110' in outs['crc'][2], 'C program gives the same 32-bit remainder')
check('Syndrome            : 00000000000000000000000000000001' in outs['crc'][3] and 'Error detected' in outs['crc'][3], 'C program detects the flipped bit')
check(mod2('1001000', '1011') == '110', 'Forouzan example: CRC of 1001 by 1011 is 110')
# Internet checksum
def csum(words):
    s = 0
    for w in words:
        s += int(w, 16)
        s = (s & 0xffff) + (s >> 16)
    return s, (~s) & 0xffff
H = ['4500', '0073', '0000', '4000', '4011', '0000', 'c0a8', '0001', 'c0a8', '00c7']
check(csum(H) == (0x479e, 0xb861), 'IPv4 header: sum 479e, checksum b861')
H2 = H[:5] + ['b861'] + H[6:]
check(csum(H2) == (0xffff, 0x0000), 'header with b861 included: sum ffff, checksum 0000')
check(csum(H2[:9] + ['00c8']) == (0x0001, 0xfffe), 'last word 00c8: sum 0001, checksum fffe')
check(csum(['4500', '003c', '0001', '0000', '8001', '0000', 'c0a8', '0101', 'c0a8', '0102'])[1] == 0xb76c, 'example header from PT values: checksum b76c')
check(int('003c', 16) == 60 and int('80', 16) == 128 and int('c0', 16) == 192 and int('a8', 16) == 168 and int('c7', 16) == 199, 'hex conversions quoted (60, 128, 192.168, 199)')
check(int('40', 16) == 64 and int('11', 16) == 17 and int('0073', 16) == 115, 'header fields: TTL 64, protocol 17 (UDP), total length 115')
check('Checksum        : 0000' in outs['checksum'][2] and 'Checksum        : fffe' in outs['checksum'][3], 'C program gives 0000 and fffe')
# Parity
def ones(s): return s.count('1')
check(ones('1100101') == 4 and ones('11001010') == 4, 'parity: 1100101 has four 1s, even parity bit 0')
check(ones('1100111') == 5, 'parity: 1100111 has five 1s, caught')
check(ones('11001100') == 4 and sum(a != b for a, b in zip('11001010', '11001100')) == 2, 'parity: 11001100 differs in 2 bits and still has four 1s, missed')
check('Parity correct. No error detected.' in outs['parity'][3], 'C program misses the 2-bit error')
# Bit stuffing example
check('011111011111010' in outs['bit_stuffing'][0] and 'stuffed 0s added: 2' in outs['bit_stuffing'][0], 'bit stuffing of 0111111111110 gives 15 bits with two 0s')
# Byte stuffing
check('~Silk}~Red}}5~  (14 bytes' in outs['char_stuffing'][0], 'byte stuffing of Silk~Red}5 gives 14 bytes')
check('~}~}~}~~  (8 bytes' in outs['char_stuffing'][1], '~~~ gives 8 bytes')
# Preamble
check(7 * 8 + 8 == 64, 'preamble 7 bytes + SFD 1 byte = 64 bits')
pre = '10101010' * 7 + '10101011'
check(len(pre) == 64 and pre.find('11') == 62 and pre.endswith('1011'), 'the first 11 in preamble+SFD is at its very end (bits 63 and 64)')
check(int('7E', 16) == 0b01111110 and int('7D', 16) == 0b01111101, 'PPP flag 0x7E = 01111110, escape 0x7D')
# missing bracket line numbers
for num, (d, exe) in PAGES.items():
    lines = open(U3 + d + '/' + exe + '.c').read().split('\n')
    if lines[-1] == '':
        lines = lines[:-1]
    cut = TMP + exe + '-cut.c'
    open(cut, 'w').write('\n'.join(lines[:-1]) + '\n')
    r = subprocess.run(['gcc', '-std=c99', '-c', cut, '-o', '/dev/null'], capture_output=True, text=True)
    m = re.search(r':(\d+):\d+: error: expected declaration or statement at end of input', r.stderr)
    h = open(U3 + d + '/index.html', encoding='utf-8').read()
    check(m is not None and ('statement at end of input</b> for line ' + m.group(1) + ',') in h, num + ' missing-bracket error line ' + (m.group(1) if m else '?') + ' matches the page')
    check(('about ' + str(len(lines)) + ' lines') in h, num + ' page says the program is about %d lines' % len(lines))

print('4. Picture JSON')
for num, (d, exe) in PAGES.items():
    h = open(U3 + d + '/index.html', encoding='utf-8').read()
    figs = re.findall(r'<figure class="shot"><script type="application/json">(.*?)</script>', h)
    bad = 0
    for j in figs:
        try:
            json.loads(j.replace('<\\/', '</'))
        except Exception:
            bad += 1
    check(bad == 0 and len(figs) > 40, num + ' %d pictures, all JSON valid' % len(figs))

print('FAILED: %d' % fails if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
