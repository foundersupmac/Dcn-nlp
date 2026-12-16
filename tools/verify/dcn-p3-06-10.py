#!/usr/bin/env python3
"""Verifier for DCN practicals 3.6 to 3.10 (Unit 3):
   3.6 ALOHA, 3.7 bit-map protocol, 3.8 binary countdown,
   3.9 shortest path (Dijkstra), 3.10 string encryption.

What it checks
  1. Each C program compiles with gcc -Wall -Wextra -std=c99 and no warnings.
  2. Each C program agrees with an independent Python model on many random
     inputs (ALOHA seeds, bitmap queues, countdown address sets, random
     graphs, random strings and keys).
  3. Every "actual run" on a page is what the C program prints today.
  4. Every number used in the teaching text and every typed answer
     (data-ans) is recomputed here.
  5. House rules: one h1, no em or en dashes in prose, no gradients,
     local links point to files that exist or are planned, viva banks
     have 8 to 12 questions.

Run:  python3 tools/verify/dcn-p3-06-10.py      (exit code 0 = all passed)
Needs only Python 3 and gcc. Scratch files go to a temporary folder.
"""
import html
import math
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PR = os.path.join(ROOT, 'dcn', 'practicals', 'unit-3')
VIVA = os.path.join(ROOT, 'question-banks', 'src', 'viva', 'dcn')
PAGES = {
    '3.6': ('p06-aloha', 'aloha'),
    '3.7': ('p07-bitmap', 'bitmap'),
    '3.8': ('p08-binary-countdown', 'binary_countdown'),
    '3.9': ('p09-shortest-path', 'dijkstra'),
    '3.10': ('p10-encryption', 'encrypt'),
}
PLANNED = ['dcn/unit-2/lecture-16.html', 'dcn/unit-2/lecture-11.html', 'dcn/unit-2/lecture-12.html']

FAIL = []
NCHECK = [0]


def check(ok, what):
    NCHECK[0] += 1
    if not ok:
        FAIL.append(what)
        print('  FAIL:', what)


def page_text(folder):
    return open(os.path.join(PR, folder, 'index.html'), encoding='utf-8').read()


def plain(h):
    """visible text of a page, tags removed, entities decoded, spaces squeezed"""
    t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', h, flags=re.S)
    t = re.sub(r'</?(span|sup|sub|b|i|code|small|a)\b[^>]*>', '', t)
    t = re.sub(r'<[^>]+>', ' ', t)
    return re.sub(r'\s+', ' ', html.unescape(t))


def has(h, s, what):
    check(s in plain(h) or s in h, '%s: "%s" not found on the page' % (what, s))


def answers(h):
    """first accepted answer of every typed answer box, in page order"""
    return [a.split('|')[0] for a in re.findall(r'class="ans-in" data-ans="([^"]*)"', h)]


# ------------------------------------------------------------ C helpers
TMP = tempfile.mkdtemp(prefix='dcn-p3-06-10-')
exe_src = {}


def compile_c(folder, name):
    src = os.path.join(PR, folder, name + '.c')
    exe = os.path.join(TMP, name)
    exe_src[exe] = src
    r = subprocess.run(['gcc', '-Wall', '-Wextra', '-std=c99', src, '-o', exe, '-lm'],
                       capture_output=True, text=True)
    check(r.returncode == 0 and not r.stderr.strip(), '%s.c compiles with no warnings: %s' % (name, r.stderr.strip()[:300]))
    return exe


def run(exe, lines):
    r = subprocess.run([exe], input='\n'.join(lines) + '\n', capture_output=True, text=True, timeout=20)
    return r.stdout


def runs_on_page(h, exe, cases, name):
    """every output line of each sample run must appear in a pre.code.out block;
    lines that hold the program's input prompts are skipped (on the page the
    typed values are shown after each prompt)"""
    src = open(exe_src[exe], encoding='utf-8').read()
    prompts = [re.escape(p).replace('%d', r'\d+') for p in re.findall(r'"([^"\\]*: )"', src)]
    outs = '\n'.join(html.unescape(x) for x in re.findall(r'<pre class="code out">(.*?)</pre>', h, flags=re.S))
    for inp in cases:
        out = run(exe, inp)
        for line in out.split('\n'):
            if not line.strip() or any(re.search(p, line) for p in prompts):
                continue
            check(line in outs, '%s sample run %s: line "%s" is not on the page' % (name, inp, line))


# ------------------------------------------------------------ 3.6 ALOHA
FT = 100           # ticks per frame time


def aloha(G, T, seed):
    st = seed if 0 < seed < 2147483647 else 1

    def rnd():
        nonlocal st
        st = st * 16807 % 2147483647
        return st
    k = min(math.floor(G * T + 0.5), 12000)
    fr = []
    for i in range(k):
        s = rnd() % (T * FT)
        fr.append((s, i, rnd() % 5))
    fr.sort()
    rows, sp, ss = [], 0, 0
    for i, (s, _, stn) in enumerate(fr):
        slot = s // FT + 1
        okp = not ((i > 0 and s - fr[i - 1][0] < FT) or (i < k - 1 and fr[i + 1][0] - s < FT))
        oks = not ((i > 0 and fr[i - 1][0] // FT + 1 == slot) or (i < k - 1 and fr[i + 1][0] // FT + 1 == slot))
        rows.append((stn, s, okp, slot, oks))
        sp += okp
        ss += oks
    return k, rows, sp, ss


def check_aloha():
    print('3.6 ALOHA')
    folder, name = PAGES['3.6']
    h = page_text(folder)
    exe = compile_c(folder, name)
    rng = random.Random(36)
    cases = [(1, 20, 7), (0.5, 2000, 7), (1, 2000, 7), (2, 2000, 7)]
    cases += [(round(rng.uniform(0.05, 3), 2), rng.choice([5, 12, 20, 33, 100, 500, 2000]), rng.randint(1, 2 ** 31 - 2)) for _ in range(60)]
    for G, T, seed in cases:
        out = run(exe, [str(G), str(T), str(seed)])
        k, rows, sp, ss = aloha(G, T, seed)
        m = re.search(r'(\d+) frames sent', out)
        check(m and int(m.group(1)) == k, 'ALOHA G=%s T=%s seed=%s: frame count' % (G, T, seed))
        mp = re.search(r'Pure ALOHA\s*:\s*(\d+)', out)
        ms = re.search(r'Slotted ALOHA\s*:\s*(\d+)', out)
        check(mp and int(mp.group(1)) == sp and ms and int(ms.group(1)) == ss,
              'ALOHA G=%s T=%s seed=%s: C %s/%s, Python %s/%s' % (G, T, seed, mp and mp.group(1), ms and ms.group(1), sp, ss))
        check(ss >= sp, 'ALOHA: slotted successes >= pure successes (a frame alone in time is alone in its slot)')
        if k <= 40:
            got = re.findall(r'^\s*\d+\s+([A-E])\s+(\d+)\.(\d\d)\s+(success|COLLISION)\s+(\d+)\s+(success|COLLISION)', out, flags=re.M)
            want = [('ABCDE'[stn], str(s // FT), '%02d' % (s % FT), 'success' if p else 'COLLISION', str(sl), 'success' if q else 'COLLISION')
                    for stn, s, p, sl, q in rows]
            check(got == want, 'ALOHA G=%s T=%s seed=%s: frame table' % (G, T, seed))
    runs_on_page(h, exe, [['1', '20', '7'], ['0.5', '2000', '7'], ['1', '2000', '7'], ['2', '2000', '7']], '3.6')

    # numbers in the text
    pure = lambda G: G * math.exp(-2 * G)
    slot = lambda G: G * math.exp(-G)
    for G in (0.5, 1, 2):
        has(h, '%.4f' % pure(G), 'pure formula at G=%s' % G)
        has(h, '%.4f' % slot(G), 'slotted formula at G=%s' % G)
    has(h, '%.3f' % (1 / (2 * math.e)), 'pure maximum 1/(2e)')
    has(h, '%.3f' % (1 / math.e), 'slotted maximum 1/e')
    has(h, '%.1f%%' % (100 / (2 * math.e)), 'pure maximum in percent')
    has(h, '%.1f%%' % (100 / math.e), 'slotted maximum in percent')
    tfr_ms = 200 / 200000 * 1000
    check(tfr_ms == 1, 'frame time 200 bits / 200 kbps = 1 ms')
    has(h, 'Vulnerable time = 2 × 1 = 2 ms', 'pure vulnerable time 2 ms')
    has(h, '= %.3f.' % pure(1), 'example 1 throughput 0.135')
    has(h, '%d frames get through' % round(1000 * pure(1)), 'example 1 frames per second')
    has(h, '%d frames per second' % round(1000 * slot(1)), 'slotted frames per second at G = 1')
    for G, T, seed in [(0.5, 2000, 7), (1, 2000, 7), (2, 2000, 7)]:
        _, _, sp, ss = aloha(G, T, seed)
        has(h, '%.4f' % (sp / T), 'measured pure S at G=%s' % G)
        has(h, '%.4f' % (ss / T), 'measured slotted S at G=%s' % G)
    k, rows, sp, ss = aloha(1, 20, 7)
    check((rows[1][1], rows[2][1]) == (265, 276) and rows[1][3] == rows[2][3] == 3, 'sample run: frames 2 and 3 at 2.65 and 2.76, both in slot 3')
    want = ['%.3f' % pure(0.5), '%d' % round(1000 * pure(0.5)), '0.25', '%d' % round(1000 * pure(0.25)),
            '%d' % round(1000 * slot(0.25)), '%.2f' % ((276 - 265) / FT), '3']
    check(answers(h) == want, '3.6 typed answers: page %s, computed %s' % (answers(h), want))


# ------------------------------------------------------------ 3.7 bitmap
def bitmap(N, d, q):
    q = list(q)
    t, cycles = 0, []
    while any(q):
        start = t
        bits = [1 if x > 0 else 0 for x in q]
        t += N
        sends = []
        for i in range(N):
            if q[i] > 0:
                sends.append((i, t, t + d - 1))
                t += d
                q[i] -= 1
        cycles.append((start, bits, sends))
    frames = sum(len(c[2]) for c in cycles)
    return cycles, t, frames


def check_bitmap():
    print('3.7 Bit-map protocol')
    folder, name = PAGES['3.7']
    h = page_text(folder)
    exe = compile_c(folder, name)
    rng = random.Random(37)
    cases = [(8, 4, [0, 2, 0, 1, 0, 0, 0, 1]), (8, 4, [1] * 8), (8, 4, [0, 0, 0, 0, 0, 1, 0, 0]),
             (16, 8, [0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0])]
    for _ in range(80):
        N = rng.randint(2, 16)
        cases.append((N, rng.randint(1, 50), [rng.choice([0, 0, 0, 1, 1, 2, 3, 9]) for _ in range(N)]))
    for N, d, q in cases:
        out = run(exe, [str(N), str(d), ' '.join(map(str, q))])
        cycles, t, frames = bitmap(N, d, q)
        got = [(int(a), int(b), int(c)) for a, b, c in re.findall(r'Station\s+(\d+) sends a frame in slots (\d+) to (\d+)', out)]
        want = [s for c in cycles for s in c[2]]
        check(got == want, 'bitmap N=%d d=%d q=%s: frame slots' % (N, d, q))
        bm = re.findall(r'Contention slots (\d+) to (\d+), bitmap: ([01 ]+)', out)
        check([(int(a), [int(x) for x in b.split()]) for a, _, b in bm] == [(c[0], c[1]) for c in cycles],
              'bitmap N=%d d=%d q=%s: contention bitmaps' % (N, d, q))
        m = re.search(r'Time used\s*:\s*(\d+)', out)
        check((m and int(m.group(1)) == t) or (not frames and not m and 'No station' in out or not frames),
              'bitmap N=%d d=%d q=%s: total time' % (N, d, q))
        if frames:
            e = re.search(r'Efficiency\s*:\s*([\d.]+)', out)
            check(e and e.group(1) == '%.4f' % (frames * d / t), 'bitmap N=%d d=%d q=%s: efficiency' % (N, d, q))
    runs_on_page(h, exe, [[str(N), str(d), ' '.join(map(str, q))] for N, d, q in cases[:4]], '3.7')

    cy, t, fr = bitmap(8, 4, [0, 2, 0, 1, 0, 0, 0, 1])
    check((t, fr * 4, len(cy) * 8) == (32, 16, 16), 'worked example: 32 slots, 16 data, 16 overhead')
    has(h, 'efficiency = 16 / 32 = 0.5', 'worked example efficiency')
    c1 = len(cy[0][2]) * 4, 8 + len(cy[0][2]) * 4
    c2 = len(cy[1][2]) * 4, 8 + len(cy[1][2]) * 4
    has(h, 'Cycle 1 alone: %d/%d = %.1f' % (c1[0], c1[1], c1[0] / c1[1]), 'cycle 1 efficiency')
    has(h, 'cycle 2 alone: %d/%d = %.2f' % (c2[0], c2[1], c2[0] / c2[1]), 'cycle 2 efficiency')
    _, t, fr = bitmap(8, 4, [1] * 8)
    has(h, '%d / %d = %.1f = d / (d + 1)' % (fr * 4, t, fr * 4 / t), 'all busy 32 / 40')
    has(h, '4 / (8 + 4) = %.2f' % (4 / 12), 'one station 0.33')
    has(h, 'd/(d + N) = %.4f' % (4 / 12), 'low-load formula in text')
    has(h, 'd/(d + 1) = %.4f' % (4 / 5), 'high-load formula in text')
    cy, t, fr = bitmap(16, 8, [0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0])
    st9 = cy[0][2][2][1]
    want = ['%.2f' % (40 / 50), '%.3f' % (40 / 41), str(st9), str(t), '%.1f' % (fr * 8 / t)]
    check(answers(h) == want, '3.7 typed answers: page %s, computed %s' % (answers(h), want))


# ------------------------------------------------------------ 3.8 binary countdown
def arbitrate(addrs, b):
    alive = list(addrs)
    for j in range(b - 1, -1, -1):
        ch = max((a >> j) & 1 for a in alive)
        alive = [a for a in alive if (a >> j) & 1 == ch]
    return alive[0]


def countdown(addrs, b):
    left, order = list(addrs), []
    while left:
        w = arbitrate(left, b)
        order.append(w)
        left.remove(w)
    return order


def drop_bit(addrs, b, who):
    alive = list(addrs)
    for j in range(b - 1, -1, -1):
        ch = max((a >> j) & 1 for a in alive)
        if who in alive and (who >> j) & 1 != ch:
            return b - j
        alive = [a for a in alive if (a >> j) & 1 == ch]
    return None


def check_countdown():
    print('3.8 Binary countdown')
    folder, name = PAGES['3.8']
    h = page_text(folder)
    exe = compile_c(folder, name)
    rng = random.Random(38)
    cases = [(4, [2, 4, 9, 10], 100), (3, [1, 3, 5, 6], 20), (5, [13, 14, 11, 7], 100)]
    for _ in range(80):
        b = rng.randint(1, 8)
        n = rng.randint(1, min(16, 2 ** b))
        cases.append((b, rng.sample(range(2 ** b), n), rng.randint(1, 1000)))
    for b, addrs, d in cases:
        bins = [format(a, '0%db' % b) for a in addrs]
        out = run(exe, [str(b), str(len(addrs)), ' '.join(bins), str(d)])
        m = re.search(r'Order of sending: ([\d ]+)', out)
        check(m and [int(x) for x in m.group(1).split()] == countdown(addrs, b), 'countdown b=%d %s: order' % (b, bins))
        e = re.search(r'= ([\d.]+)\s*$', out.strip())
        check(e and e.group(1) == '%.4f' % (d / (d + b)), 'countdown b=%d d=%d: efficiency' % (b, d))
    runs_on_page(h, exe, [[str(b), str(len(a)), ' '.join(format(x, '0%db' % b) for x in a), str(d)] for b, a, d in cases[:3]], '3.8')

    check(countdown([2, 4, 9, 10], 4) == [10, 9, 4, 2], 'example 1 order 10 9 4 2')
    for d, b in ((100, 4), (20, 3), (100, 5)):
        has(h, '%d/(%d + %d) = %.4f' % (d, d, b, d / (d + b)), 'efficiency d=%d b=%d' % (d, b))
    has(h, '120/126 = %.3f' % (120 / 126), '64 stations, 120-bit frames')
    check(math.ceil(math.log2(64)) == 6, 'log2 64 = 6')
    has(h, 'not %.2f' % math.log2(20), 'log2 20 = 4.32')
    check(math.ceil(math.log2(20)) == 5, '20 stations need 5 bits')
    a3 = [1, 3, 5, 6]
    drop1 = sum(1 for a in a3 if drop_bit(a3, 3, a) == 1)
    a5 = [13, 14, 11, 7]
    want = [str(drop1), format(arbitrate(a3, 3), '03b'), str(arbitrate(a5, 5)), str(drop_bit(a5, 5, 11)), '%.3f' % (100 / 105)]
    check(answers(h) == want, '3.8 typed answers: page %s, computed %s' % (answers(h), want))


# ------------------------------------------------------------ 3.9 Dijkstra
INF = float('inf')


def dijkstra(n, edges, src):
    cost = [[0] * n for _ in range(n)]
    for a, b, c in edges:
        cost[a][b] = cost[b][a] = c
    dist, prev, done = [INF] * n, [-1] * n, [False] * n
    dist[src] = 0
    order = []
    while True:
        best = -1
        for v in range(n):
            if not done[v] and dist[v] < INF and (best < 0 or dist[v] < dist[best]):
                best = v
        if best < 0:
            break
        done[best] = True
        order.append(best)
        for v in range(n):
            if not done[v] and cost[best][v] and dist[best] + cost[best][v] < dist[v]:
                dist[v] = dist[best] + cost[best][v]
                prev[v] = best
    return dist, prev, order


def path(prev, src, v):
    p = [v]
    while p[-1] != src:
        p.append(prev[p[-1]])
    return p[::-1]


def check_dijkstra():
    print('3.9 Shortest path')
    folder, name = PAGES['3.9']
    h = page_text(folder)
    exe = compile_c(folder, name)
    L = lambda i: chr(65 + i)
    lab13 = [(0, 1, 2), (0, 2, 5), (1, 2, 1), (1, 3, 4), (2, 3, 1), (2, 4, 3), (3, 4, 1)]
    meera = [(0, 1, 3), (0, 3, 5), (1, 2, 2), (2, 5, 4), (1, 3, 7), (3, 4, 3), (0, 4, 9), (1, 5, 8)]
    lab13b = [(0, 1, 2), (0, 2, 5), (1, 2, 4), (1, 3, 4), (2, 3, 1), (2, 4, 3), (3, 4, 1)]
    cases = [(5, lab13, 0), (6, meera, 0), (5, lab13b, 0), (4, [(0, 1, 1), (1, 2, 2)], 0)]
    rng = random.Random(39)
    for _ in range(120):
        n = rng.randint(2, 10)
        pairs = [(a, b) for a in range(n) for b in range(a + 1, n)]
        ed = [(a, b, rng.randint(1, 20)) for a, b in rng.sample(pairs, rng.randint(1, len(pairs)))]
        cases.append((n, ed, rng.randrange(n)))
    for n, ed, src in cases:
        inp = [str(n), str(len(ed))] + ['%s %s %d' % (L(a), L(b), c) for a, b, c in ed] + [L(src)]
        out = run(exe, inp)
        dist, prev, order = dijkstra(n, ed, src)
        rows = dict((r[0], r[1:]) for r in re.findall(r'^\s+([A-J])\s+(\d+|inf)\s+(.*)$', out.split('Router  Cost  Path')[-1], flags=re.M))
        ok = len(rows) == n
        for v in range(n):
            r = rows.get(L(v))
            if r is None:
                ok = False
                continue
            if dist[v] == INF:
                ok &= r[0] == 'inf' and 'not reachable' in r[1]
            else:
                ok &= r[0] == str(dist[v]) and r[1].strip() == ' -> '.join(L(x) for x in path(prev, src, v))
        check(ok, 'Dijkstra n=%d src=%s %s: costs and paths' % (n, L(src), ed))
        fixed = re.findall(r'^\s+\d+\s+([A-J])\s', out.split('Shortest paths')[0], flags=re.M)
        check(fixed == [L(v) for v in order], 'Dijkstra n=%d src=%s: fixing order' % (n, L(src)))
    runs_on_page(h, exe, [[str(n), str(len(ed))] + ['%s %s %d' % (L(a), L(b), c) for a, b, c in ed] + [L(s)] for n, ed, s in cases[:4]], '3.9')

    d, p, o = dijkstra(5, lab13, 0)
    has(h, 'B 2, C 3 (via B), D 4 (via C), E 5 (via D)', 'Lecture 13 graph answer')
    check(d[1:] == [2, 3, 4, 5] and [L(x) for x in o] == list('ABCDE'), 'Lecture 13 graph: 2, 3, 4, 5 and order A B C D E')
    d2, p2, o2 = dijkstra(6, meera, 0)
    check(o2.index(2) < o2.index(3), "Meera's graph: C is fixed before D on the tie")
    d3, p3, _ = dijkstra(5, lab13b, 0)
    check(path(p3, 0, 3) == [0, 1, 3], 'B-C = 4: D is reached via B')
    no_de = [e for e in lab13 if e[:2] != (3, 4)]
    d4, p4, _ = dijkstra(5, no_de, 0)
    check(d4[4] == 6 and path(p4, 0, 4) == [0, 1, 2, 4], 'without D-E, E = 6 via A-B-C-E (Try these answer)')
    has(h, 'A-B-C-E with cost 6', 'Try these answer in teacher note')
    want = [str(d2[4]), str(d2[5]), str(d3[2]), str(d3[3]), str(d3[4])]
    check(answers(h) == want, '3.9 typed answers: page %s, computed %s' % (answers(h), want))
    check(d3[4] == 7, 'Guess card: E = 7 when B-C = 4')


# ------------------------------------------------------------ 3.10 encryption
A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
EN = [8.167, 1.492, 2.782, 4.253, 12.702, 2.228, 2.015, 6.094, 6.966, 0.153, 0.772, 4.025, 2.406,
      6.749, 7.507, 1.929, 0.095, 5.987, 6.327, 9.056, 2.758, 0.978, 2.360, 0.150, 1.974, 0.074]


def caesar(s, k):
    k %= 26
    o = ''
    for c in s:
        if 'A' <= c <= 'Z':
            o += A[(ord(c) - 65 + k) % 26]
        elif 'a' <= c <= 'z':
            o += A[(ord(c) - 97 + k) % 26].lower()
        else:
            o += c
    return o


def key_alpha(w):
    k = ''
    for c in w.upper():
        if 'A' <= c <= 'Z' and c not in k:
            k += c
    return (k + ''.join(c for c in A if c not in k)) if k else None


def subst(s, fr, to):
    o = ''
    for c in s:
        if 'A' <= c <= 'Z':
            o += to[fr.index(c)]
        elif 'a' <= c <= 'z':
            o += to[fr.index(c.upper())].lower()
        else:
            o += c
    return o


def chi(s):
    cnt = [0] * 26
    for c in s.upper():
        if 'A' <= c <= 'Z':
            cnt[ord(c) - 65] += 1
    tot = sum(cnt)
    if not tot:
        return 0.0
    return sum((cnt[i] - EN[i] / 100 * tot) ** 2 / (EN[i] / 100 * tot) for i in range(26))


def break_caesar(c):
    best, bc = 1, None
    for k in range(1, 26):
        x = chi(caesar(c, 26 - k))
        if bc is None or x < bc:
            best, bc = k, x
    return best


def top3(s):
    cnt = [0] * 26
    for c in s.upper():
        if 'A' <= c <= 'Z':
            cnt[ord(c) - 65] += 1
    out = []
    for _ in range(3):
        b = -1
        for i in range(26):
            if cnt[i] > 0 and (b < 0 or cnt[i] > cnt[b]):
                b = i
        if b < 0:
            break
        out.append('%s(%d)' % (A[b], cnt[b]))
        cnt[b] = -1
    return out


def check_encrypt():
    print('3.10 Encryption')
    folder, name = PAGES['3.10']
    h = page_text(folder)
    exe = compile_c(folder, name)
    rng = random.Random(310)
    words = 'meera sends ten silk sarees to the delhi branch every monday before the evening train leaves cotton order Surat Pune'.split()
    printable = [chr(c) for c in range(32, 127)]
    for _ in range(60):
        msg = ' '.join(rng.choice(words) for _ in range(rng.randint(1, 12)))
        if rng.random() < 0.5:
            msg = ''.join(c.upper() if rng.random() < 0.3 else c for c in msg) + rng.choice(['', ' 10!', ', 25 kg.'])
        k = rng.randint(1, 25)
        out = run(exe, ['1', msg, str(k)])
        c = caesar(msg, k)
        check('Ciphertext: %s\n' % c in out and 'Decrypted : %s\n' % msg in out, 'Caesar k=%d "%s"' % (k, msg))
        check('Most common letters in the ciphertext (%d letters): %s' % (sum(ch.isalpha() for ch in msg), ' '.join(top3(c))) in out,
              'Caesar top letters "%s"' % msg)
        kw = ''.join(rng.choice(A) for _ in range(rng.randint(1, 9)))
        out = run(exe, ['2', msg, kw])
        ka = key_alpha(kw)
        cs = subst(msg, A, ka)
        check('Cipher alphabet: %s\n' % ka in out and 'Ciphertext: %s\n' % cs in out and 'Decrypted : %s\n' % msg in out,
              'substitution keyword %s "%s"' % (kw, msg))
        key = ''.join(rng.choice(printable[1:]) for _ in range(rng.randint(1, 6)))
        m2 = ''.join(rng.choice(printable) for _ in range(rng.randint(1, 30))).strip() or 'x'
        out = run(exe, ['3', m2, key])
        hx = ' '.join('%02X' % (ord(a) ^ ord(key[i % len(key)])) for i, a in enumerate(m2))
        check('Ciphertext hex : %s\n' % hx in out and 'Decrypted      : %s\n' % m2 in out, 'XOR key %r "%s"' % (key, m2))
        out = run(exe, ['4', c])
        m = re.search(r'Best guess: shift (\d+)', out)
        check(m and int(m.group(1)) == break_caesar(c), 'breaker on "%s"' % c)
    runs_on_page(h, exe, [['1', 'Send ten sarees to Delhi', '3'], ['2', 'Send ten sarees to Delhi', 'ZEBRAS'],
                          ['3', 'SEND 10', 'KEY'], ['4', 'Vhqg whq vduhhv wr Ghokl'], ['4', 'Zluk zpsr']], '3.10')

    P = 'Send ten sarees to Delhi'
    has(h, caesar(P, 3), 'Caesar k=3 of the order')
    check(caesar('VHQG', 23) == 'SEND', 'VHQG decrypts to SEND')
    has(h, key_alpha('ZEBRAS'), 'ZEBRAS key alphabet')
    check(subst('SEND', A, key_alpha('ZEBRAS')) == 'PAKR', 'SEND -> PAKR')
    has(h, 'Ciphertext <b>PAKR</b>', 'PAKR in example 2')
    hx = ' '.join('%02X' % (ord(a) ^ ord('KEY'[i % 3])) for i, a in enumerate('SEND 10'))
    has(h, hx, 'XOR of SEND 10 with KEY')
    check(format(ord('S') ^ ord('K'), '08b') == '00011000' and ord('S') ^ ord('K') == 0x18, 'S xor K = 00011000 = 0x18')
    check(caesar('MEERA', 4) == 'QIIVE', 'MEERA k=4 -> QIIVE')
    has(h, 'QIIVE', 'QIIVE in example 1')
    check(math.factorial(26) == 403291461126605635584000000, '26! value')
    has(h, '26! ≈ %.2f × 10²⁶' % (math.factorial(26) / 1e26), '26! to two decimals')
    has(h, '%.1f × 10³⁸' % (2 ** 128 / 1e38), '2^128')
    check(break_caesar(caesar(P, 3)) == 3, 'breaker finds 3 on the order')
    check(caesar('Send silk', 7) == 'Zluk zpsr' and break_caesar('Zluk zpsr') == 17, 'Send silk k=7 -> Zluk zpsr, breaker says 17')
    has(h, 'picks shift 17', 'guess card answer 17')
    longer = 'Send silk to Delhi by Monday'
    check(break_caesar(caesar(longer, 7)) == 7, 'longer sentence: breaker finds 7 (Try these answer)')
    check(all(key_alpha('ZEBRAS')[i] != A[i] for i in range(26)), 'ZEBRAS maps no letter to itself')
    check(key_alpha('ABC') == A, 'keyword ABC gives the plain alphabet')
    check(int('1011', 2) ^ int('0110', 2) == int('1101', 2), '1011 xor 0110 = 1101')
    check(caesar('Y', 3) == 'B', 'Y with k = 3 is B')
    ka = key_alpha('ZEBRAS')
    want = [subst('SILK', A, ka).lower(), subst('QZWF', ka, A).lower(), '%02x' % (0x41 ^ 0x4B), chr(0x18 ^ 0x53).lower(), caesar('WHQ', 23).lower()]
    check(answers(h) == want, '3.10 typed answers: page %s, computed %s' % (answers(h), want))


# ------------------------------------------------------------ house rules
def check_house():
    print('House rules')
    for pid, (folder, name) in PAGES.items():
        h = page_text(folder)
        check(len(re.findall(r'<h1[ >]', h)) == 1, '%s: exactly one h1' % pid)
        check('—' not in h and '–' not in h, '%s: no em or en dashes' % pid)
        check('gradient' not in h.lower(), '%s: no gradients' % pid)
        js = open(os.path.join(PR, folder, 'page.js'), encoding='utf-8').read()
        check('—' not in js and '–' not in js and 'gradient' not in js.lower(), '%s: page.js has no dashes or gradients' % pid)
        check(not re.search(r'#[0-9a-fA-F]{3,6}\b|rgb\(', re.sub(r'href="[^"]*"|id="[^"]*"', '', h.split('<body')[0].split('<style>')[-1])),
              '%s: page style uses theme variables only' % pid)
        for href in set(re.findall(r'href="([^"#:]+\.html)', h)):
            target = os.path.normpath(os.path.join(PR, folder, href))
            rel = os.path.relpath(target, ROOT)
            check(os.path.exists(target) or rel in PLANNED, '%s: link %s points to a file that exists or is planned' % (pid, href))
        for href in re.findall(r'href="#([^"]+)"', h):
            check('id="%s"' % href in h, '%s: anchor #%s exists' % (pid, href))
        md = open(os.path.join(VIVA, pid + '.md'), encoding='utf-8').read()
        nq = len(re.findall(r'^\*\*Q\d+\.\*\*', md, flags=re.M))
        check(8 <= nq <= 12 and md.count('::: answer') == nq and md.startswith('# %s · ' % pid), '%s: viva bank has 8 to 12 questions in the right format (%d)' % (pid, nq))
        check(len(re.findall(r'class="qitem vq"', h)) == nq, '%s: page viva matches the bank' % pid)
        check(not re.search(r'[\U0001F300-\U0001FAFF]', h), '%s: no emoji' % pid)


if __name__ == '__main__':
    try:
        check_aloha()
        check_bitmap()
        check_countdown()
        check_dijkstra()
        check_encrypt()
        check_house()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    print('%d checks, %d failed' % (NCHECK[0], len(FAIL)))
    sys.exit(1 if FAIL else 0)
