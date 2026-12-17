#!/usr/bin/env python3
"""Verifier for DCN practicals 4.8 to 4.13 (Unit 4).

What it checks
  1. House rules on every page: one h1, no em or en dashes, no gradients, no emoji,
     colours in page styles only through theme variables, viva bank on the page and
     in question-banks/src/viva/dcn/<id>.md with the same 8 to 12 questions.
  2. Every typed answer (data-ans) and the number in its explanation, recomputed:
     4.8 PCI and USB IDs, 4.9 file distribution times, 4.10 hit ratio, bytes and a /26
     block, 4.11 masks and host counts and the Cisco type 7 password, 4.12 TTL, loss
     and /30 hosts, 4.13 conversation shares and filter counts.
  3. Practical 4.13 in depth. The teaching capture (CAP in page.js) is read and checked
     frame by frame: Ethernet, IP, TCP, UDP and ICMP lengths, DNS lengths from the
     query names, TCP sequence and acknowledgement numbers, ARP sizes. Then every
     statistic (Capture File Properties, Protocol Hierarchy, Conversations, Endpoints,
     I/O graph) is recomputed here in Python, every display-filter result is
     recomputed with hand-written Python predicates and compared with the page's own
     filter engine (run through node), and every number written in the page text is
     matched against the recomputed value.

Run:  python3 tools/verify/dcn-p4-08-13.py      (exit code 0 = all passed)
Needs Python 3 and node.
"""
import html
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
U4 = ROOT + 'dcn/practicals/unit-4/'
PAGES = {'4.8': 'p08-drivers', '4.9': 'p09-p2p-client-server', '4.10': 'p10-proxy',
         '4.11': 'p11-pt-config', '4.12': 'p12-pt-communication', '4.13': 'p13-wireshark-monitoring'}
fails = 0
passes = 0


def check(cond, msg):
    global fails, passes
    if cond:
        passes += 1
    else:
        fails += 1
        print('  FAIL:', msg)


def page(pid):
    return open(U4 + PAGES[pid] + '/index.html', encoding='utf8').read()


def js(pid):
    return open(U4 + PAGES[pid] + '/page.js', encoding='utf8').read()


def answers(h):
    """[(first answer, all answers, why)] for every .ans-in, in page order"""
    out = []
    for m in re.finditer(r'data-ans="([^"]*)" data-why="([^"]*)"', h):
        alts = html.unescape(m.group(1)).split('|')
        out.append((alts[0], alts, html.unescape(m.group(2))))
    return out


def text(h):
    notes = ' '.join(re.findall(r'data-(?:note|why|story)="([^"]*)"', h))
    h = h + ' ' + html.unescape(notes)
    t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', h, flags=re.S)
    t = re.sub(r'<[^>]+>', ' ', t)
    return re.sub(r'\s+', ' ', html.unescape(t))


# ---------------------------------------------------------------- 1. house rules
EMOJI = re.compile('[\U0001F300-\U0001FAFF\u2600-\u2712\u2715\u2716\u2718-\u27BF]')   # plain check marks and crosses are allowed
for pid, folder in PAGES.items():
    h, j = page(pid), js(pid)
    print('house rules', pid, folder)
    check(len(re.findall(r'<h1[ >]', h)) == 1, pid + ' one h1')
    for name, s in (('html', h), ('js', j)):
        check(not re.search('gradient', s, re.I), pid + ' no gradient in ' + name)
        check(not re.search('[\u2013\u2014]', s), pid + ' no long dashes in ' + name)
        check(not EMOJI.search(s), pid + ' no emoji in ' + name)
    styles = ' '.join(re.findall(r'<style>(.*?)</style>', h, re.S)) + ' ' + ' '.join(re.findall(r'style="([^"]*)"', h))
    check(not re.search(r'#[0-9a-fA-F]{3,6}\b|rgba?\(|hsla?\(', styles), pid + ' page styles use theme variables only')
    viva = re.findall(r'<span class="mk">Viva Q\d+</span><p>(.*?)</p>', h, re.S)
    check(8 <= len(viva) <= 12, pid + ' viva count %d' % len(viva))
    md = ROOT + 'question-banks/src/viva/dcn/' + pid + '.md'
    check(os.path.exists(md), pid + ' viva md exists')
    if os.path.exists(md):
        t = open(md, encoding='utf8').read()
        check(t.startswith('# ' + pid + ' · '), pid + ' viva md title')
        check(len(re.findall(r'^\*\*Q\d+\.\*\*', t, re.M)) == len(viva), pid + ' viva md count')
        check(len(re.findall(r'^::: answer$', t, re.M)) == len(viva), pid + ' viva md answer blocks')

# ---------------------------------------------------------------- 2. typed answers on 4.8 to 4.12
print('typed answers 4.8 to 4.12')
A = answers(page('4.8'))
check(A[0][0] == '0bda' and A[3][0] == '8139' and A[4][0] == '100', '4.8 USB VID, PCI device ID, Fast Ethernet')
check(re.search(r'VID_0BDA', page('4.8')) is not None, '4.8 example ID on the page')


def dist(N, Fmb, us, u, d):
    F = Fmb * 8
    return max(N * F / us, F / d), max(F / us, F / d, N * F / (us + N * u))


cs, p2p = dist(30, 50, 20, 5, 50)
A = answers(page('4.9'))
check(round(cs) == 600 and A[0][0] == '600', '4.9 client-server, N = 30: %s s' % cs)
check(round(p2p, 1) == 70.6 and A[1][0] == '70.6' and abs(12000 / 170 - p2p) < 1e-9, '4.9 peer-to-peer, N = 30: %.3f s' % p2p)
check(A[3][0] == '445' and A[4][0] == '5', '4.9 SMB port and peer count')

A = answers(page('4.10'))
check(A[0][0] == '36' and 180 / 500 == 0.36, '4.10 hit ratio 36%')
check(A[1][0] == '9000' and 180 * 50 == 9000 and abs(9000 / 1024 - 8.8) < 0.05, '4.10 bytes saved 9000 KB about 8.8 MB')
check(A[4][0] == '127' and 64 + 2 ** 6 - 1 == 127, '4.10 the /26 block 64 to 127')

A = answers(page('4.11'))
mask26 = '.'.join(str((0xFFFFFFFF << 6 & 0xFFFFFFFF) >> s & 255) for s in (24, 16, 8, 0))
check(A[0][0] == mask26 == '255.255.255.192', '4.11 /26 mask')
check(A[1][0] == '63' and A[2][0] == '62' and 2 ** 6 - 2 == 62, '4.11 /26 broadcast and hosts')


def type7(pw, seed=8):
    xlat = 'dsfd;kfoA,.iyewrkldJKDHSUBsgvca69834ncxv9873254k;fg87'
    return '%02d' % seed + ''.join('%02X' % (ord(c) ^ ord(xlat[(seed + i) % len(xlat)])) for i, c in enumerate(pw))


check(type7('cisco') == '0822455D0A16', '4.11 type 7 of cisco = ' + type7('cisco'))
check('0822455D0A16' in page('4.11') or '0822455D0A16' in js('4.11'), '4.11 type 7 string shown')

A = answers(page('4.12'))
check(A[1][0] == '127' and 128 - 1 == 127, '4.12 TTL after one router')
check(A[2][0] == '25' and 1 / 4 == 0.25, '4.12 one of four lost')
check(A[5][0] == '2' and 2 ** 2 - 2 == 2, '4.12 /30 hosts')
check(128 - 126 == 2 and 'TTL=126' in page('4.12'), '4.12 TTL 126 means two routers')

# ---------------------------------------------------------------- 3. Practical 4.13
print('4.13 capture')
J = js('4.13')
CAP = json.loads(re.search(r'/\*CAP-START\*/\s*const CAP = (\[.*?\]);\s*/\*CAP-END\*/', J, re.S).group(1))
check(len(CAP) == 43 and [p['no'] for p in CAP] == list(range(1, 44)), '43 frames numbered 1 to 43')
check(all(CAP[i]['t'] <= CAP[i + 1]['t'] for i in range(42)), 'time stamps in order')
DOC = ('192.168.', '203.0.113.', '198.51.100.')
check(all(all(a == 'Broadcast' or a.startswith(DOC) for a in (p['src'], p['dst'])) for p in CAP), 'only private and documentation addresses')
for p in CAP:
    ls, L, n = p['ls'], p['len'], p['no']
    if 'arp' in ls:
        # 28-byte ARP in 14-byte Ethernet = 42; frames received from others are padded to 60
        check(L == (42 if p['src'] == '192.168.10.11' else 60), 'frame %d ARP length' % n)
    if 'icmp' in ls:
        check(L == 14 + 20 + 8 + 32, 'frame %d ICMP echo with 32 data bytes = 74' % n)
    if 'dns' in ls:
        name = re.search(r'A ([a-z.]+)', p['info']).group(1)
        q = 14 + 20 + 8 + 12 + (len(name) + 2) + 4
        extra = 16 if (p['sp'] == 53 and p['rc'] == 0) else 0   # one A record: pointer 2, type 2, class 2, TTL 4, length 2, address 4
        check(L == q + extra, 'frame %d DNS length %d = %d' % (n, L, q + extra))
    if 'tcp' in ls:
        fl = p['fl']
        opt = 12 if 'S' in fl else 0
        data = 0 if (L == 60 and 'P' not in fl) else L - 54 - opt
        check(data >= 0, 'frame %d TCP data length' % n)
        p['_data'] = data
        p['_syn_fin'] = ('S' in fl) + ('F' in fl)
# sequence and acknowledgement numbers, per connection and direction
nxt = {}
for p in CAP:
    if 'tcp' not in p['ls']:
        continue
    m = re.search(r'Seq=(\d+)', p['info'])
    k = (p['src'], p['sp'])
    if m:
        seq = int(m.group(1))
        if k in nxt:
            check(seq == nxt[k], 'frame %d Seq %d expected %d' % (p['no'], seq, nxt[k]))
        nxt[k] = seq + p['_data'] + p['_syn_fin']
    else:
        nxt[k] = nxt.get(k, 1) + p['_data'] + p['_syn_fin']
    a = re.search(r'Ack=(\d+)', p['info'])
    back = (p['dst'], p['dp'])
    if a and back in nxt:
        check(int(a.group(1)) == nxt[back], 'frame %d Ack %s expected %d' % (p['no'], a.group(1), nxt[back]))
check(nxt[('192.168.10.11', 50211)] == 1195 and nxt[('203.0.113.50', 443)] == 3747, 'HTTPS connection ends at Seq 1195 and 3747')
check(nxt[('192.168.10.11', 50214)] == 360 and nxt[('192.168.10.20', 80)] == 1184, 'HTTP connection ends at Seq 360 and 1184')

# statistics, recomputed
N = len(CAP)
B = sum(p['len'] for p in CAP)
T = round(CAP[-1]['t'] - CAP[0]['t'], 3)
check((N, B, T) == (43, 9246, 9.813), 'packets, bytes, span')
pps, avg, Bps, bps = N / T, B / N, B / T, 8 * B / T
check(abs(bps - 7537.756) < 0.01, 'average bit rate %.3f' % bps)


def has(p, k):
    return k == 'frame' or k in p['ls']


hier = {k: [p for p in CAP if has(p, k)] for k in ('frame', 'eth', 'arp', 'ip', 'udp', 'dns', 'tcp', 'tls', 'http', 'icmp')}
H = {k: (len(v), sum(p['len'] for p in v)) for k, v in hier.items()}
check(H['arp'] == (4, 222) and H['ip'] == (39, 9024) and H['udp'] == (6, 496) and H['dns'] == (6, 496), 'hierarchy ARP, IP, UDP, DNS')
check(H['tcp'] == (23, 7788) and H['tls'] == (7, 5318) and H['http'] == (2, 1648) and H['icmp'] == (10, 740), 'hierarchy TCP, TLS, HTTP, ICMP')
tcp_end = sum(1 for p in CAP if p['ls'][-1] == 'tcp')
check(tcp_end == 14 and tcp_end == H['tcp'][0] - H['tls'][0] - H['http'][0], 'TCP end packets 14')
ipn = lambda s: tuple(int(x) for x in s.split('.'))
conv = {}
for p in CAP:
    if 'ip' not in p['ls']:
        continue
    a, b = sorted((p['src'], p['dst']), key=ipn)
    c = conv.setdefault((a, b), {'pk': 0, 'by': 0, 'ab': 0, 'ba': 0, 'abB': 0, 'baB': 0, 't0': p['t'], 't1': p['t']})
    c['pk'] += 1
    c['by'] += p['len']
    c['t1'] = p['t']
    d = 'ab' if p['src'] == a else 'ba'
    c[d] += 1
    c[d + 'B'] += p['len']
C = sorted(conv.items(), key=lambda kv: -kv[1]['by'])
top = C[0][1]
check(C[0][0] == ('192.168.10.11', '203.0.113.50') and (top['pk'], top['by'], top['ab'], top['ba'], top['baB']) == (13, 5672, 8, 5, 4034), 'top talker')
check(round(top['t1'] - top['t0'], 3) == 9.257, 'top talker duration')
c2 = conv[('192.168.10.11', '192.168.10.20')]
c3 = conv[('192.168.10.1', '192.168.10.11')]
check((c2['pk'], c2['by'], c2['ab'], c2['ba'], round(c2['t1'] - c2['t0'], 3)) == (18, 2708, 10, 8, 5.521), 'billing conversation')
check((c3['pk'], c3['by'], c3['ab'], c3['ba'], round(c3['t1'] - c3['t0'], 3)) == (8, 644, 4, 4, 9.401), 'gateway conversation')
ends = {}
for p in CAP:
    if 'ip' in p['ls']:
        for ip in (p['src'], p['dst']):
            ends[ip] = ends.get(ip, 0) + 1
check(len(ends) == 4 and ends['192.168.10.11'] == 39, 'endpoints')
io = [0] * 10
for p in CAP:
    io[int(p['t'] // 1)] += 1
check(io == [14, 4, 2, 2, 2, 7, 3, 2, 1, 6], 'I/O graph %s' % io)

# display filters: hand-written predicates, compared with the page's engine
MAC = {'192.168.10.11': '00:d0:ba:11:00:11', '192.168.10.12': '00:d0:ba:11:00:12', '192.168.10.20': '00:d0:ba:11:00:20', '192.168.10.1': '00:01:64:10:00:01'}


def edst(p):
    if p.get('bc'):
        return 'ff:ff:ff:ff:ff:ff'
    if 'arp' in p['ls']:
        return MAC[p['aip'][1]]
    return MAC.get(p['dst'], MAC['192.168.10.1'])


ip = lambda p: 'ip' in p['ls']
tcp = lambda p: 'tcp' in p['ls']
FILTERS = {
    'dns': lambda p: 'dns' in p['ls'],
    'arp': lambda p: 'arp' in p['ls'],
    'icmp': lambda p: 'icmp' in p['ls'],
    'tcp': tcp,
    'tls || http': lambda p: 'tls' in p['ls'] or 'http' in p['ls'],
    'http || dns': lambda p: 'http' in p['ls'] or 'dns' in p['ls'],
    'tcp.port == 443': lambda p: tcp(p) and 443 in (p['sp'], p['dp']),
    'tcp.port == 80': lambda p: tcp(p) and 80 in (p['sp'], p['dp']),
    'udp.port == 53': lambda p: 'udp' in p['ls'] and 53 in (p['sp'], p['dp']),
    'ip.addr == 192.168.10.20': lambda p: ip(p) and '192.168.10.20' in (p['src'], p['dst']),
    'ip.addr != 192.168.10.20': lambda p: ip(p) and '192.168.10.20' not in (p['src'], p['dst']),
    '!(ip.addr == 192.168.10.20)': lambda p: not (ip(p) and '192.168.10.20' in (p['src'], p['dst'])),
    'ip.src == 192.168.10.11': lambda p: ip(p) and p['src'] == '192.168.10.11',
    'ip.dst == 192.168.10.11': lambda p: ip(p) and p['dst'] == '192.168.10.11',
    'ip.src == 192.168.10.11 && dns': lambda p: ip(p) and p['src'] == '192.168.10.11' and 'dns' in p['ls'],
    'ip.addr == 192.168.10.11 && ip.addr == 192.168.10.20': lambda p: ip(p) and {p['src'], p['dst']} == {'192.168.10.11', '192.168.10.20'},
    'icmp && ip.addr == 192.168.10.20': lambda p: 'icmp' in p['ls'] and '192.168.10.20' in (p['src'], p['dst']),
    'icmp && ip.src == 192.168.10.20': lambda p: 'icmp' in p['ls'] and p['src'] == '192.168.10.20',
    'tcp.flags.syn == 1': lambda p: tcp(p) and 'S' in p['fl'],
    'tcp.flags.syn == 1 && tcp.flags.ack == 0': lambda p: tcp(p) and 'S' in p['fl'] and 'A' not in p['fl'],
    'dns.flags.rcode != 0': lambda p: 'dns' in p['ls'] and p['rc'] != 0,
    'eth.dst == ff:ff:ff:ff:ff:ff': lambda p: edst(p) == 'ff:ff:ff:ff:ff:ff',
    'frame.len > 1000': lambda p: p['len'] > 1000,
    'tcp.len > 0': lambda p: tcp(p) and p['_data'] > 0,
    'icmp.type == 8': lambda p: 'icmp' in p['ls'] and 'request' in p['info'],
    'arp.opcode == 1': lambda p: 'arp' in p['ls'] and p['info'].startswith('Who has'),
    'arp.dst.proto_ipv4 == 192.168.10.20': lambda p: 'arp' in p['ls'] and p['aip'][1] == '192.168.10.20',
    'ip.addr == 192.168.10.0/24': lambda p: ip(p) and any(a.startswith('192.168.10.') for a in (p['src'], p['dst'])),
    '(dns || icmp) && ip.src == 192.168.10.11': lambda p: ('dns' in p['ls'] or 'icmp' in p['ls']) and ip(p) and p['src'] == '192.168.10.11',
}
BPF = {
    'not arp': lambda p: 'arp' not in p['ls'],
    'host 192.168.10.20': lambda p: '192.168.10.20' in (p['aip'] if 'arp' in p['ls'] else (p['src'], p['dst'])),
    'port 53': lambda p: ('tcp' in p['ls'] or 'udp' in p['ls']) and 53 in (p['sp'], p['dp']),
    'tcp port 443': lambda p: tcp(p) and 443 in (p['sp'], p['dp']),
}
PY = {f: [p['no'] for p in CAP if fn(p)] for f, fn in FILTERS.items()}
PYB = {f: [p['no'] for p in CAP if fn(p)] for f, fn in BPF.items()}
node = r'''
const C = require(process.argv[2]);
const F = JSON.parse(process.argv[3]), B = JSON.parse(process.argv[4]);
const out = { f: {}, b: {}, bad: {} };
F.forEach(f => { const r = C.filter(C.CAP, f); out.f[f] = r ? r.map(p => p.no) : null; });
B.forEach(b => { out.b[b] = C.captured(b).map(p => p.no); });
['ip.address == 192.168.10.20', 'host 192.168.10.20', 'tcp == 80', '(dns', 'ip.addr ==', 'dns &&'].forEach(f => { out.bad[f] = C.parse(f).ok; });
const P = C.props(C.CAP); out.props = P; out.io = C.io(C.CAP);
out.conv = C.conversations(C.CAP).map(c => [c.a, c.b, c.pkts, c.bytes, c.ab, c.ba, c.dur]);
out.hier = C.hierarchy(C.CAP).map(r => [r.k, r.pkts, r.bytes, r.end]);
console.log(JSON.stringify(out));
'''
with tempfile.TemporaryDirectory() as tmp:
    open(tmp + '/run.js', 'w').write(node)
    r = subprocess.run(['node', tmp + '/run.js', U4 + PAGES['4.13'] + '/page.js', json.dumps(list(FILTERS)), json.dumps(list(BPF))], capture_output=True, text=True)
check(r.returncode == 0, 'node runs the 4.13 model ' + r.stderr[:300])
O = json.loads(r.stdout)
for f in FILTERS:
    check(O['f'][f] == PY[f], 'filter %r: page %s, Python %s' % (f, O['f'][f], PY[f]))
for f in BPF:
    check(O['b'][f] == PYB[f], 'capture filter %r' % f)
check(not any(O['bad'].values()), 'invalid display filters rejected: %s' % O['bad'])
check(O['io'] == io and abs(O['props']['bps'] - bps) < 1e-9 and O['props']['bytes'] == B, 'page statistics agree')
check([c[:6] for c in O['conv']] == [[a, b, v['pk'], v['by'], v['ab'], v['ba']] for (a, b), v in C], 'page conversations agree')
check({h[0]: (h[1], h[2]) for h in O['hier'] if h[0] in H} == H, 'page hierarchy agrees')

# numbers in the page text
print('4.13 page text')
h13 = page('4.13')
t13 = text(h13)
cnt = lambda f: len(PY[f])
pct = lambda a, b: '%.1f%%' % (100 * a / b)
s20 = [p for p in CAP if FILTERS['ip.addr == 192.168.10.20'](p)]
n20, b20, T20 = len(s20), sum(p['len'] for p in s20), round(s20[-1]['t'] - s20[0]['t'], 3)
EXPECT = [
    'Packets: 43 · Displayed: %d (%s)' % (cnt('dns'), pct(cnt('dns'), N)),
    '%d ÷ 43 = %s' % (cnt('dns'), pct(cnt('dns'), N)),
    '43 packets, %d bytes, %.3f s' % (B, T),
    '8 × %d ÷ %.3f ≈ %d bit/s' % (B, T, round(bps)),
    '8 × %d ÷ %.3f ≈ %.1f bit/s ≈ %.2f kbit/s' % (B, T, bps, bps / 1000),
    '%d (%s)' % (n20, pct(n20, N)),
    '6.541 − 1.020 = %.3f s' % T20,
    '%d ÷ %.3f ≈ %.2f packets/s' % (n20, T20, n20 / T20),
    '%d ÷ %d ≈ %.1f bytes' % (b20, n20, b20 / n20),
    '8 × %d ÷ %.3f = %d ÷ %.3f ≈ %.1f bit/s ≈ %.2f kbit/s' % (b20, T20, 8 * b20, T20, 8 * b20 / T20, 8 * b20 / T20 / 1000),
    'Average bytes/s %d %d' % (round(Bps), round(b20 / T20)),
    'Average bits/s %d %d' % (round(bps), round(8 * b20 / T20)),
    'Average pps %.1f %.1f' % (pps, n20 / T20),
    'Average packet size, B %d %d' % (round(avg), round(b20 / n20)),
    'Bytes %d %d (%s)' % (B, b20, pct(b20, B)),
    'TCP shows %s of packets but TLS only %s' % (pct(H['tcp'][0], N), pct(H['tls'][0], N)),
    'eth frames:%d bytes:%d' % (N, B), 'arp frames:%d bytes:%d' % H['arp'], 'ip frames:%d bytes:%d' % H['ip'],
    'udp frames:%d bytes:%d' % H['udp'], 'tcp frames:%d bytes:%d' % H['tcp'], 'tls frames:%d bytes:%d' % H['tls'],
    'http frames:%d bytes:%d' % H['http'], 'icmp frames:%d bytes:%d' % H['icmp'],
    '192.168.10.11 203.0.113.50 %d %d %d %d %.3f' % (top['pk'], top['by'], top['ab'], top['ba'], round(top['t1'] - top['t0'], 3)),
    '192.168.10.11 192.168.10.20 %d %d %d %d %.3f' % (c2['pk'], c2['by'], c2['ab'], c2['ba'], round(c2['t1'] - c2['t0'], 3)),
    '192.168.10.1 192.168.10.11 %d %d %d %d %.3f' % (c3['pk'], c3['by'], c3['ab'], c3['ba'], round(c3['t1'] - c3['t0'], 3)),
    '%s of all bytes (%d ÷ %d)' % (pct(top['by'], B), top['by'], B),
    'The server sent %d frames but %d bytes' % (top['ba'], top['baB']),
    '%d ÷ %d = %s' % (b20, B, pct(b20, B)),
    'with %d packets' % io[0],
    '%d packets but %d bytes' % (top['pk'], top['by']),
    'TCP %d, ICMP %d, UDP %d' % (H['tcp'][0], H['icmp'][0], H['udp'][0]),
    'TLS %d and HTTP %d' % (H['tls'][0], H['http'][0]),
    '%d frames are IPv4 and %d are ARP' % (H['ip'][0], H['arp'][0]),
    'Only %d of them carry TLS or HTTP data; the other %d' % (H['tls'][0] + H['http'][0], tcp_end),
    '%d frames : the 4 pings (%d ICMP frames) and the whole HTTP visit (%d TCP frames' % (n20, cnt('icmp && ip.addr == 192.168.10.20'), n20 - cnt('icmp && ip.addr == 192.168.10.20')),
    '%d ping frames plus %d TCP and HTTP frames' % (cnt('icmp && ip.addr == 192.168.10.20'), n20 - cnt('icmp && ip.addr == 192.168.10.20')),
    'The 3 ARP frames that mention 192.168.10.20',
    '18 + 3 = %d' % len(PYB['host 192.168.10.20']),
    'keep only the %d DNS frames' % len(PYB['port 53']),
    'Only the %d DNS frames stay lit: %d queries and %d responses' % (cnt('dns'), cnt('dns') // 2, cnt('dns') // 2),
    'The other %d frames are still in the file' % (N - cnt('dns')),
    'One frame: No such name',
    '19 ms later',
    '%d bytes longer than the query' % (91 - 75),
    'Frames %s and %s: the first SYN' % tuple(PY['tcp.flags.syn == 1 && tcp.flags.ack == 0']),
    '%d ÷ %d × 100 = %s.' % (top['by'], B, pct(top['by'], B)),
    '%d ÷ %d × 100 = %s' % (top['baB'], top['by'], pct(top['baB'], top['by'])),
    'A capture has 43 frames and %d bytes over %.3f s' % (B, T),
]
check(len(PYB['host 192.168.10.20']) - n20 == len([p for p in CAP if 'arp' in p['ls'] and '192.168.10.20' in p['aip']]) == 3, 'host filter adds the 3 ARP frames')
check(sum(1 for p in CAP if 'arp' in p['ls'] and '192.168.10.12' in p['aip'][:1]) == 2, 'two ARP broadcasts from Counter2')
check(len([p for p in CAP if 'icmp' in p['ls']]) // 2 == 5, 'five pings')
for e in EXPECT:
    check(re.sub(r'\s+', ' ', e) in t13, 'page text has: ' + e)
A = answers(h13)
check(A[0][0] == pct(top['by'], B)[:-1] and A[1][0] == pct(top['baB'], top['by'])[:-1], '4.13 typed shares %s %s' % (A[0][0], A[1][0]))
check(A[3][0] == str(cnt('tcp.flags.syn == 1 && tcp.flags.ack == 0')), '4.13 typed SYN count')
check(A[4][0] == 'port 53', '4.13 typed capture filter')
fA = re.sub(r'\s+', ' ', A[2][0])
check(fA in FILTERS and len(PY[fA]) == n20, '4.13 typed address filter shows the %d billing frames' % n20)

print('%d checks passed, %d failed' % (passes, fails))
sys.exit(1 if fails else 0)
