"""Verify every number on DCN Unit 2 lectures 13 to 16 (scope dcn-l13-16).

1. Independent Python versions of Dijkstra, flooding with a hop counter,
   distance vector exchanges (count to infinity, split horizon), multicast
   link counts, TCP handshake numbers, UDP header decoding, the sliding
   window burst model (Go-Back-N and Selective Repeat), utilisation,
   HTTP round trips and base64.
2. Asserts for every worked example, exam answer and default lab readout,
   and checks that each number appears on the page or in the notes.
3. Loads each page's JavaScript in jsdom (through node) and checks the
   page's own functions (window.L13 to window.L16) against the Python
   versions on fixed and random cases.

Run from anywhere:  python3 tools/verify/dcn-l13-16.py
Needs python3 and node with jsdom (NODE_PATH=/home/user/pwtest/node_modules
is set automatically). Writes only to a temporary folder in /tmp."""
import base64
import html
import json
import math
import os
import random
import re
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
U2 = os.path.join(ROOT, 'dcn', 'unit-2')
NOTES = os.path.join(ROOT, 'notes', 'src', 'dcn')
TMP = tempfile.mkdtemp(prefix='dcn-l13-16-verify-')
random.seed(131416)
COUNT = [0]


def eq(got, want, msg):
    COUNT[0] += 1
    assert got == want, '%s: got %r, expected %r' % (msg, got, want)
    print('  ok  %-58s %s' % (msg, want))


def true(cond, msg):
    COUNT[0] += 1
    assert cond, msg


TEXT, NOTE = {}, {}
for n in (13, 14, 15, 16):
    raw = open(os.path.join(U2, 'lecture-%d.html' % n), encoding='utf-8').read()
    t = re.sub(r'<[^>]+>', ' ', raw)
    t += ' ' + ' '.join(re.findall(r'data-(?:ans|why)="([^"]*)"', raw))
    TEXT[n] = re.sub(r'\s+', ' ', html.unescape(t))
    NOTE[n] = re.sub(r'\s+', ' ', open(os.path.join(NOTES, 'L%d.md' % n), encoding='utf-8').read().replace('**', ''))


def on_page(n, *items):
    for s in items:
        true(s in TEXT[n], 'L%d page: "%s" should appear' % (n, s))


def in_notes(n, *items):
    for s in items:
        true(s in NOTE[n], 'L%d notes: "%s" should appear' % (n, s))


# ---------------------------------------------------------------- L13
print('L13 routing')
BASE = [('A', 'B', 2), ('A', 'C', 5), ('B', 'C', 1), ('B', 'D', 4), ('C', 'D', 1), ('C', 'E', 3), ('D', 'E', 1)]


def dijkstra(edges, src):
    names = sorted({u for e in edges for u in e[:2]})
    adj = {n: {} for n in names}
    for u, v, c in edges:
        adj[u][v] = c
        adj[v][u] = c
    d = {n: math.inf for n in names}
    via = {n: None for n in names}
    d[src] = 0
    fixed = []
    while len(fixed) < len(names):
        u = min((n for n in names if n not in fixed), key=lambda n: (d[n], n))
        fixed.append(u)
        for v in sorted(adj[u]):
            if v not in fixed and d[u] + adj[u][v] < d[v]:
                d[v] = d[u] + adj[u][v]
                via[v] = u
    return d, via, fixed


d, via, order = dijkstra(BASE, 'A')
eq([d[x] for x in 'BCDE'], [2, 3, 4, 5], 'Dijkstra from A: B C D E')
eq([via[x] for x in 'BCDE'], ['A', 'B', 'C', 'D'], 'Dijkstra from A: via')
eq(order, list('ABCDE'), 'Dijkstra fix order')
eq((5 + 3, 2 + 4 + 1, 2 + 1 + 1 + 1), (8, 7, 5), 'path costs A-C-E, A-B-D-E, A-B-C-D-E')
on_page(13, 'A-C-E = 5 + 3 = 8', '2 + 4 + 1 = 7', '2 + 1 + 1 + 1 = 5', 'B 2, C 3, D 4, E 5')
in_notes(13, 'B 2, C 3 via B, D 4 via C, E 5 via D')
d, via, _ = dijkstra(BASE, 'C')
eq([d[x] for x in 'ABDE'], [3, 1, 1, 2], 'sink tree to C (costs)')
d, via, _ = dijkstra([(u, v, 4 if (u, v) == ('B', 'C') else c) for u, v, c in BASE], 'A')
eq(d['E'], 7, 'B-C raised to 4: E costs 7')

P_EDGES = [('P', 'Q', 2), ('P', 'S', 1), ('P', 'R', 5), ('Q', 'S', 2), ('Q', 'R', 3), ('S', 'R', 3),
           ('S', 'T', 1), ('R', 'T', 1), ('R', 'U', 5), ('T', 'U', 2)]
d, via, order = dijkstra(P_EDGES, 'P')
eq([(x, d[x], via[x]) for x in 'QSTRU'], [('Q', 2, 'P'), ('S', 1, 'P'), ('T', 2, 'S'), ('R', 3, 'T'), ('U', 4, 'T')], 'exam Dijkstra from P')
eq(order[:4], ['P', 'S', 'Q', 'T'], 'exam Dijkstra order (Q before T on a tie)')
in_notes(13, 'Q 2, S 1, T 2 via S, R 3 via T, U 4 via T')


def flood(edges, src, hops):
    adj = {}
    for u, v, _ in edges:
        adj.setdefault(u, []).append(v)
        adj.setdefault(v, []).append(u)
    frontier = [(src, None)]
    per = []
    for _ in range(hops):
        nxt = []
        for node, came in frontier:
            for v in adj[node]:
                if v != came:
                    nxt.append((v, node))
        per.append(len(nxt))
        frontier = nxt
    return per


per = flood(BASE, 'A', 4)
eq(per[:3], [2, 5, 10], 'flooding per hop')
eq(sum(per[:3]), 17, 'flooding total with hop counter 3')
eq(per[3], 16, 'a fourth hop adds')
on_page(13, '2 + 5 + 10 = 17', '16 more')


def flood_once(edges, src):
    adj = {}
    for u, v, _ in edges:
        adj.setdefault(u, []).append(v)
        adj.setdefault(v, []).append(u)
    seen, total, q = {src}, 0, [(src, None)]
    while q:
        node, came = q.pop(0)
        for v in adj[node]:
            if v == came:
                continue
            total += 1
            if v not in seen:
                seen.add(v)
                q.append((v, node))
    return total


eq(flood_once(BASE, 'A'), 10, 'flooding with sequence numbers (each forwards once)')
on_page(13, 'only 10 transmissions')


def dv_rounds(mode, INF):
    d = [0, 1, 2, 3, 4]
    via = [None, 0, 1, 2, 3]
    rows = [d[1:]]
    for _ in range(200):
        nd, nv = d[:], via[:]
        for i in range(1, 5):
            best, bv = INF, None
            for j in (i - 1, i + 1):
                if j < 1 or j > 4:
                    continue
                if mode == 'split' and via[j] == i:
                    continue
                c = min(INF, 1 + d[j])
                if c < best:
                    best, bv = c, j
            nd[i], nv[i] = best, (bv if best < INF else None)
        d, via = nd, nv
        rows.append(d[1:])
        if all(x >= INF for x in d[1:]):
            break
    return rows


rows = dv_rounds('plain', 16)
eq(rows[1:5], [[3, 2, 3, 4], [3, 4, 3, 4], [5, 4, 5, 4], [5, 6, 5, 6]], 'count to infinity first exchanges')
eq(len(rows) - 1, 15, 'exchanges until all 16 (plain)')
eq(len(dv_rounds('split', 16)) - 1, 4, 'exchanges until all 16 (split horizon)')
eq(len(dv_rounds('plain', 32)) - 1, 31, 'plain with infinity 32')
eq(len(dv_rounds('split', 32)) - 1, 4, 'split with infinity 32')
on_page(13, '15 exchanges', 'after 4 exchanges')

eq(min(2 + 7, 5 + 1, 1 + 8), 6, 'DV example: X to Q (via B)')
eq(min(2 + 3, 5 + 6, 1 + 2), 3, 'DV example: X to R (via C)')
eq(min(4 + 3, 1 + 9, 3 + 5), 7, 'exam DV: Y to Z via J')
eq(min(4 + 3, 1 + 4, 3 + 5), 5, 'exam DV: after K reports 4, via K')
on_page(13, '720', '53', '25', '49')
eq((30 + 23, 10 + 8 + 7, 30 + (20 - 1)), (53, 25, 49), 'hierarchical table sizes')
in_notes(13, '30 + 23 = 53', '10 + 8 + 7 = 25', '30 + 19 = 49')

# multicast tree S-R1-R2-R3, S-R4-R5; members R2, R3, R4
PARENT = {'R1': 'S', 'R2': 'R1', 'R3': 'R2', 'R4': 'S', 'R5': 'R4'}


def path_links(r):
    out = []
    while r != 'S':
        out.append((PARENT[r], r))
        r = PARENT[r]
    return out


def mc(mode, members):
    per = {(p, c): 0 for c, p in PARENT.items()}
    if mode == 'broad':
        per = {k: 1 for k in per}
    else:
        for m in members:
            for k in path_links(m):
                per[k] = per[k] + 1 if mode == 'uni' else 1
    return sum(per.values()), max(per.values())


M = ['R2', 'R3', 'R4']
eq(mc('uni', M)[0], 6, 'multiple unicast transmissions')
eq(mc('multi', M)[0], 4, 'multicast transmissions')
eq(mc('broad', M)[0], 5, 'broadcast transmissions')
on_page(13, 'compared with 6 for multiple unicast', '224.0.0.0/4')

# ---------------------------------------------------------------- L14
print('L14 transport')
M32 = 2 ** 32


def convo(x, y, n, m):
    a = lambda v, k: (v + k) % M32
    rows = [('SYN', x, None), ('SYN+ACK', y, a(x, 1)), ('ACK', a(x, 1), a(y, 1))]
    if n:
        rows.append(('PSH+ACK', a(x, 1), a(y, 1)))
    if m:
        rows.append(('PSH+ACK', a(y, 1), a(x, 1 + n)))
        rows.append(('ACK', a(x, 1 + n), a(y, 1 + m)))
    elif n:
        rows.append(('ACK', a(y, 1), a(x, 1 + n)))
    return rows


r = convo(8000, 15000, 0, 0)
eq(r, [('SYN', 8000, None), ('SYN+ACK', 15000, 8001), ('ACK', 8001, 15001)], 'handshake 8000 / 15000')
on_page(14, 'seq 15000, ack 8001', 'seq 8001, ack 15001')
r = convo(8000, 15000, 200, 0)
eq(r[-1], ('ACK', 15001, 8201), '200-byte order acknowledged')
on_page(14, 'ack 8201', '8001 to 8200')
r = convo(2400, 7600, 500, 0)
eq(r[:4], [('SYN', 2400, None), ('SYN+ACK', 7600, 2401), ('ACK', 2401, 7601), ('PSH+ACK', 2401, 7601)], 'exam handshake 2400 / 7600')
eq(r[4][2], 2901, 'exam: server acks 2901')
in_notes(14, 'seq 7600, ack 2401', 'ack 2901')
eq(convo(M32 - 1, 5, 10, 0)[1][2], 0, 'sequence numbers wrap mod 2^32')


def udp(h):
    h = h.replace(' ', '')
    f = [int(h[i:i + 4], 16) for i in range(0, 16, 4)]
    return f[0], f[1], f[2], f[2] - 8


eq(udp('CB84000D001C001C'), (52100, 13, 28, 20), 'UDP decode lab default')
eq(udp('04D2 0035 002C 1A2B'), (1234, 53, 44, 36), 'UDP decode example 2')
on_page(14, '1234', '53', '36')
in_notes(14, '52100', '= 36 bytes')
eq((4001 + 1200 - 1, 4001 + 1200, 8 * 4 - 20), (5200, 5201, 12), 'seq range, ack, option bytes')
wrap = M32 * 8 / 1e9
eq(round(wrap, 2), 34.36, 'wrap time on 1 Gbps (s)')
eq(65535 - 8 - 20, 65507, 'max UDP data in IPv4')
on_page(14, '65,507')
in_notes(14, '34.4 seconds', '65,507')

# ---------------------------------------------------------------- L15
print('L15 flow control')


def simulate(proto, N, W, lost):
    acked = [False] * N
    lost_once = {lost} if 0 <= lost < N else set()
    base = total = 0
    rounds = []
    while base < N:
        row, gap = [], False
        for i in range(base, min(base + W, N)):
            if proto == 'SR' and acked[i]:
                continue
            total += 1
            if i in lost_once:
                lost_once.discard(i)
                row.append((i, 'lost'))
                gap = True
                continue
            if gap:
                if proto == 'GBN':
                    row.append((i, 'disc'))
                else:
                    acked[i] = True
                    row.append((i, 'buf'))
            else:
                acked[i] = True
                row.append((i, 'ok'))
        rounds.append(row)
        while base < N and acked[base]:
            base += 1
    return total, total - N, rounds


eq(simulate('GBN', 10, 4, 5)[:2], (13, 3), 'GBN N10 W4 lost 5')
eq(simulate('SR', 10, 4, 5)[:2], (11, 1), 'SR N10 W4 lost 5')
eq(simulate('GBN', 7, 7, 2)[:2], (12, 5), 'GBN N7 W7 lost 2')
eq(simulate('SR', 7, 7, 2)[:2], (8, 1), 'SR N7 W7 lost 2')
eq(simulate('GBN', 10, 4, -1)[:2], (10, 0), 'no loss: N transmissions')
on_page(15, '4 + 4 + 4 + 1 = 13', '4 + 4 + 2 + 1 = 11', '5 frames', '12 transmissions in all', '8 in all')
in_notes(15, '4 + 4 + 4 + 1 = 13 transmissions', '4 + 4 + 2 + 1 = 11 transmissions', '7 + 5 = 12', '7 + 1 = 8')

lim = lambda m: (2 ** m - 1, 2 ** (m - 1))
eq(lim(3), (7, 4), 'window limits m = 3')
eq(lim(4), (15, 8), 'window limits m = 4')
eq(lim(5), (31, 16), 'window limits m = 5')
eq(lim(6), (63, 32), 'window limits m = 6')
on_page(15, 'GBN 63', 'SR 32', 'GBN 2⁵ − 1 = 31; SR 2⁴ = 16')


def util(Bmbps, rtt_ms, bits, W):
    tt = bits / (Bmbps * 1000)
    a = (rtt_ms / 2) / tt
    need = 1 + 2 * a
    U = min(1, W / need)
    return tt, a, need, U, U * Bmbps, Bmbps * 1e6 * rtt_ms / 1000


tt, a, need, U, thr, bdp = util(1, 20, 1000, 7)
eq((tt, a, need), (1.0, 10.0, 21.0), 'utilisation lab default: Tt, a, 1 + 2a')
eq(round(U * 100, 1), 33.3, 'utilisation W = 7 (%)')
eq(round(thr, 3), 0.333, 'throughput (Mbps)')
eq(bdp, 20000.0, 'bandwidth-delay product (bits)')
eq(round(100 / 21, 1), 4.8, 'stop-and-wait utilisation (%)')
on_page(15, '1 / 21 ≈ 4.8%', '7 / 21 ≈ 33%', '20,000 bits', '1 + 2a = 21', '33.3%')
tt, a, need, U, thr, bdp = util(2, 40, 2000, 15)
eq((a, need, round(U * 100, 1)), (20.0, 41.0, 36.6), 'example 2: a, 1 + 2a, U')
eq(math.ceil(math.log2(21 + 1)), 5, 'bits for a GBN window of 21')
thr = 65535 * 8 / 0.1 / 1e6
eq(round(thr, 2), 5.24, '65,535-byte window, 100 ms RTT (Mbps)')
eq(8000 - 3000, 5000, 'rwnd example')
eq(5000 - 1000, 4000, 'rwnd scene')
eq(min(4000, 3000), 3000, 'min(rwnd, cwnd)')
one = 8 * 1024 * 8 / 0.1
eq((round(one / 1000), round(4 * one / 1e6, 2)), (655, 2.62), 'downward multiplexing kbps and Mbps')
on_page(15, '655 kbps', '2.62 Mbps', '5.24', 'rwnd = 8000 − 3000 = 5000')
in_notes(15, '15 / 41 ≈ 36.6%', '5,242,800 bit/s', '7 / 21 ≈ 33.3%')

# ---------------------------------------------------------------- L16
print('L16 application layer')


def rtts(n, k):
    return 2 * (n + 1), 2 + 2 * math.ceil(n / max(1, k)), 2 + n, 3 if n > 0 else 2


eq(rtts(10, 5), (22, 6, 12, 3), 'page with 10 images: np, parallel 5, persistent, pipelined')
eq(rtts(0, 5), (2, 2, 2, 2), 'page with no images')
eq([x * 50 for x in rtts(5, 1)[::2]], [600, 350], 'example 2 times (ms)')
eq([x * 40 for x in rtts(8, 1)], [720, 720, 400, 120], 'exam times (ms) with RTT 40')
on_page(16, '11 × 2 = 22 RTT', '2 + 10 = 12 RTT', '2 + 1 = 3 RTT', '2 + 4 = 6', '720 ms', '400 ms', '120 ms', '600 ms', '350 ms')
for s, want in (('Meera', 'TWVlcmE='), ('Hi', 'SGk='), ('Mee', 'TWVl')):
    eq(base64.b64encode(s.encode()).decode(), want, 'base64 of %s' % s)
eq(base64.b64encode(bytes.fromhex('FFD8FFE000104A46494600010100')).decode()[:18], '/9j/4AAQSkZJRgABAQ', 'base64 start of a JPEG')
eq(3000000 // 3 * 4, 4000000, 'base64 size of 3,000,000 bytes')
eq(600 * 4 // 3, 800, 'base64 size of 600 KB')
on_page(16, 'SGk=', '4,000,000', '800 KB')
true('/9j/4AAQSkZJRgABAQ' in open(os.path.join(U2, 'lecture-16.js'), encoding='utf-8').read(), 'JPEG base64 in the MIME scene')
eq((195 * 256 + 80, 39 * 256 + 16), (50000, 10000), 'FTP PORT and PASV port numbers')
eq(1 + 3, 4, 'FTP session: 1 control + 3 data')
in_notes(16, 'SGk=', 'TWVlcmE=', '50000', '10000', '4 TCP connections')

# ---------------------------------------------------------------- JS cross-check
print('JavaScript cross-check')
CASES = []
for _ in range(40):
    proto = random.choice(['GBN', 'SR'])
    N = random.randint(4, 20)
    m = random.randint(2, 5)
    W = random.randint(1, 2 ** m - 1 if proto == 'GBN' else 2 ** (m - 1))
    CASES.append([proto, N, W, random.randint(-1, N - 1)])
UT = [[random.randint(1, 100), random.randint(1, 300), random.choice(range(500, 12001, 500)), random.randint(1, 128)] for _ in range(30)]
B64 = ['', 'a', 'ab', 'abc', 'Meera', 'Hi', 'नमस्ते', 'Saree ₹4500', 'x' * 31]
RT = [[random.randint(0, 30), random.randint(1, 10)] for _ in range(20)]
GRAPHS = []
for _ in range(15):
    GRAPHS.append([[u, v, random.randint(1, 9)] for u, v, _c in BASE])
js = r"""
const {JSDOM}=require('jsdom');const fs=require('fs');const ROOT=process.argv[2];const C=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
function load(p){const html=fs.readFileSync(ROOT+'/dcn/unit-2/'+p+'.html','utf8');
 const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'https://x/dcn/unit-2/'+p+'.html'});const w=dom.window;
 w.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};w.scrollTo=()=>{};w.matchMedia=()=>({matches:false,addEventListener(){}});w.SVGElement.prototype.getBBox=()=>({});
 for(const f of ['assets/js/core.js','assets/js/path.js','dcn/unit-2/'+p+'.js'])w.eval(fs.readFileSync(ROOT+'/'+f,'utf8'));
 w.document.dispatchEvent(new w.Event('DOMContentLoaded'));return w;}
const out={};
const w13=load('lecture-13');
out.dij=C.graphs.map(g=>{const t=w13.L13.dijkstra(g,'A',['A','B','C','D','E']);const last=t[t.length-1];return ['B','C','D','E'].map(n=>last.d[n]);});
out.dv=[w13.L13.dvRounds('plain',16).length-1,w13.L13.dvRounds('split',16).length-1];
const w15=load('lecture-15');
out.sim=C.sim.map(c=>{const r=w15.L15.simulate(c[0],c[1],c[2],c[3]);return [r.total,r.resent];});
out.util=C.ut.map(c=>{const r=w15.L15.util(c[0],c[1],c[2],c[3]);return [r.need,r.U];});
const w16=load('lecture-16');
out.b64=C.b64.map(s=>w16.L16.b64(w16.L16.utf8(s)));
out.rt=C.rt.map(c=>{const r=w16.L16.rtts(c[0],c[1]);return [r.np,r.par,r.p,r.pp];});
console.log(JSON.stringify(out));
"""
jsf = os.path.join(TMP, 'x.js')
cf = os.path.join(TMP, 'cases.json')
open(jsf, 'w').write(js)
json.dump({'graphs': GRAPHS, 'sim': CASES, 'ut': UT, 'b64': B64, 'rt': RT}, open(cf, 'w'))
env = dict(os.environ, NODE_PATH=':'.join(x for x in (os.environ.get('NODE_PATH', ''), '/home/user/pwtest/node_modules') if x))
res = subprocess.run(['node', jsf, ROOT, cf], capture_output=True, text=True, env=env, cwd=TMP)
assert res.returncode == 0, res.stderr
out = json.loads(res.stdout.strip().splitlines()[-1])
for g, got in zip(GRAPHS, out['dij']):
    d, _, _ = dijkstra([tuple(e) for e in g], 'A')
    true(got == [d[x] for x in 'BCDE'], 'JS Dijkstra differs on %r' % g)
eq(out['dv'], [15, 4], 'JS count to infinity / split horizon')
for c, got in zip(CASES, out['sim']):
    true(got == list(simulate(*c)[:2]), 'JS simulate differs on %r: %r' % (c, got))
for c, got in zip(UT, out['util']):
    _, _, need, U, _, _ = util(*c)
    true(abs(got[0] - need) < 1e-9 and abs(got[1] - U) < 1e-12, 'JS util differs on %r' % c)
for s, got in zip(B64, out['b64']):
    true(got == base64.b64encode(s.encode()).decode(), 'JS base64 differs on %r' % s)
for c, got in zip(RT, out['rt']):
    true(got == list(rtts(*c)), 'JS rtts differs on %r' % c)
print('  ok  JS matches Python on %d Dijkstra, %d window, %d utilisation, %d base64, %d RTT cases'
      % (len(GRAPHS), len(CASES), len(UT), len(B64), len(RT)))

print('\nAll %d checks passed.' % COUNT[0])
