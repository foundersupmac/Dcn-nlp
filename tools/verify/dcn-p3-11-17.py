#!/usr/bin/env python3
"""Verifier for DCN practicals 3.11 to 3.17 (Unit 3):
   3.11 RS-232C and UART, 3.12 serial byte transfer, 3.13 network commands,
   3.14 IP address details, 3.15 Linux installation, 3.16 Wireshark,
   3.17 Cisco Packet Tracer.

What it checks
  1. serial_xfer.c and ip_details.c compile with gcc -Wall -Wextra -std=c99
     and no warnings.
  2. serial_xfer runs end to end on a virtual null modem (two pseudo-terminals
     joined by a relay) and prints exactly the "actual run" shown on 3.12.
  3. ip_details agrees with Python's ipaddress module on many random inputs,
     rejects bad input, and prints exactly the runs shown on 3.14. The page
     script of 3.14 is checked against ipaddress too (through node).
  4. The page scripts' teaching models are recomputed here: UART frame timing
     (3.11), the line sampler and checksum (3.12), ping statistics (3.13),
     the 3.16 capture (every IP, TCP and UDP checksum, every length, every
     sequence and acknowledgement number, field coverage, display-filter
     results) and the 3.17 cable rule and ping checker.
  5. Every number in the teaching text and every typed answer (data-ans).
  6. House rules: one h1, no em or en dashes, no gradients, no emoji,
     page styles use theme variables, sample outputs use only private or
     documentation addresses, local links exist or are planned, viva banks
     have 8 to 12 questions and match the page.

Run:  python3 tools/verify/dcn-p3-11-17.py      (exit code 0 = all passed)
Needs Python 3, gcc and node, on Linux (the serial test uses pseudo-terminals).
Scratch files go to a temporary folder.
"""
import html
import ipaddress
import json
import math
import os
import pty
import random
import re
import select
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PR = os.path.join(ROOT, 'dcn', 'practicals', 'unit-3')
VIVA = os.path.join(ROOT, 'question-banks', 'src', 'viva', 'dcn')
PAGES = {
    '3.11': 'p11-rs232-uart', '3.12': 'p12-serial-transfer', '3.13': 'p13-network-commands',
    '3.14': 'p14-ip-details', '3.15': 'p15-linux-install', '3.16': 'p16-wireshark', '3.17': 'p17-packet-tracer',
}
FAIL = []
NCHECK = [0]
TMP = tempfile.mkdtemp(prefix='dcn-p3-11-17-')


def check(ok, what):
    NCHECK[0] += 1
    if not ok:
        FAIL.append(what)
        print('  FAIL:', what)


def page_text(folder):
    return open(os.path.join(PR, folder, 'index.html'), encoding='utf-8').read()


def plain(h):
    t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', h, flags=re.S)
    t = re.sub(r'</?(span|sup|sub|b|i|code|small|a)\b[^>]*>', '', t)
    t = re.sub(r'<[^>]+>', ' ', t)
    return re.sub(r'\s+', ' ', html.unescape(t))


def has(h, s, what):
    check(s in plain(h) or s in h, '%s: "%s" not found on the page' % (what, s))


def answers(h):
    return [a.split('|')[0] for a in re.findall(r'class="ans-in" data-ans="([^"]*)"', h)]


def pres(h):
    return [html.unescape(re.sub(r'<[^>]+>', '', x)) for x in re.findall(r'<pre class="code"[^>]*><code>(.*?)</code></pre>', h, flags=re.S)]


def node(folder, expr):
    """evaluate expr with M = the page script's exported model, return JSON"""
    js = "const M=require(%s);process.stdout.write(JSON.stringify(%s));" % (json.dumps(os.path.join(PR, folder, 'page.js')), expr)
    r = subprocess.run(['node', '-e', js], capture_output=True, text=True, timeout=60)
    if r.returncode:
        check(False, 'node could not run %s: %s' % (folder, r.stderr.strip()[:300]))
        return None
    return json.loads(r.stdout)


def compile_c(folder, name):
    src = os.path.join(PR, folder, name + '.c')
    exe = os.path.join(TMP, name)
    r = subprocess.run(['gcc', '-Wall', '-Wextra', '-std=c99', src, '-o', exe], capture_output=True, text=True)
    check(r.returncode == 0 and not r.stderr.strip(), '%s.c compiles with no warnings: %s' % (name, r.stderr.strip()[:300]))
    return exe


# ------------------------------------------------------------ 3.11 RS-232C and UART
def frame_bits(code, d, parity, stop):
    bits = [0] + [(code >> i) & 1 for i in range(d)]
    ones = sum(bits[1:])
    if parity == 'E':
        bits.append(ones % 2)
    if parity == 'O':
        bits.append(1 - ones % 2)
    return bits + [1] * stop


def check_311():
    print('3.11 RS-232C and UART')
    folder = PAGES['3.11']
    h = page_text(folder)
    rng = random.Random(311)
    cases = [(ord('M'), 7, 'E', 1), (ord('A'), 8, 'E', 1), (ord('C'), 8, 'O', 2), (0x48, 8, 'N', 1)]
    cases += [(rng.randrange(2 ** d), d, rng.choice('NEO'), rng.choice([1, 2])) for d in (5, 6, 7, 8) for _ in range(15)]
    got = node(folder, '%s.map(c=>M.frame(...c).map(x=>x.b))' % json.dumps([list(c) for c in cases]))
    for c, g in zip(cases, got or []):
        check(g == frame_bits(*c), '3.11 frame %s: page %s, computed %s' % (c, g, frame_bits(*c)))
    for baud, d, p, s in [(1200, 7, 'E', 1), (9600, 8, 'N', 1), (19200, 8, 'O', 2), (115200, 8, 'N', 1)]:
        n = 1 + d + (p != 'N') + s
        t = node(folder, 'M.timing(%d,%d,"%s",%d)' % (baud, d, p, s))
        check(t and t['n'] == n and abs(t['tf'] - n / baud) < 1e-12 and abs(t['cps'] - baud / n) < 1e-9 and abs(t['eff'] - d / n) < 1e-12,
              '3.11 timing %s %d%s%d' % (baud, d, p, s))
    z = node(folder, '[-12,-3,-2,0,2,3,12,15,-15].map(M.zone)')
    check(z is not None and z[0] == z[1] == z[8] and z[5] == z[6] == z[7] and z[0] != z[6] and z[2] == z[3] == z[4] and z[3] not in (z[0], z[6]),
          '3.11 voltage zones: -3 to -15 one logic level, +3 to +15 the other, -3 to +3 undefined (%s)' % z)
    # worked examples and typed answers
    n7e1 = 1 + 7 + 1 + 1
    has(h, '%.2f ms' % (n7e1 / 1200 * 1000), '7E1 frame time at 1200 baud')
    has(h, '%d' % (1200 // n7e1), '7E1 characters per second')
    t5 = 4800 * 10 / 9600
    n8o2 = 1 + 8 + 1 + 2
    c_ones = bin(ord('C')).count('1')
    want = ['10', '%g' % t5, str(n8o2), '%d' % (19200 / n8o2), '%.1f' % (800 / n8o2), str(1 - c_ones % 2)]
    check(answers(h) == want, '3.11 typed answers: page %s, computed %s' % (answers(h), want))


# ------------------------------------------------------------ 3.12 serial transfer
def nullmodem_run(exe, msg):
    m1, s1 = pty.openpty()
    m2, s2 = pty.openpty()
    n1, n2 = os.ttyname(s1), os.ttyname(s2)
    stop = [False]

    def relay():
        while not stop[0]:
            r, _, _ = select.select([m1, m2], [], [], 0.1)
            for fd in r:
                try:
                    data = os.read(fd, 1024)
                except OSError:
                    continue
                os.write(m2 if fd == m1 else m1, data)
    t = threading.Thread(target=relay, daemon=True)
    t.start()
    rx = subprocess.Popen([exe, 'recv', n2, '9600'], stdout=subprocess.PIPE, text=True)
    time.sleep(0.5)
    tx = subprocess.run([exe, 'send', n1, msg, '9600'], capture_output=True, text=True, timeout=20)
    out, _ = rx.communicate(timeout=20)
    stop[0] = True
    t.join(2)          # the relay must stop before its descriptors are closed and reused
    for fd in (m1, s1, m2, s2):
        os.close(fd)
    return tx.stdout, out, tx.returncode, rx.returncode


def check_312():
    print('3.12 serial byte transfer')
    folder = PAGES['3.12']
    h = page_text(folder)
    exe = compile_c(folder, 'serial_xfer')
    snd, rcv, rc1, rc2 = nullmodem_run(exe, 'HELLO MEERA')
    check(rc1 == 0 and rc2 == 0, '3.12 serial_xfer: both ends exit 0 on the virtual null modem')
    msg = b'HELLO MEERA'
    cs = sum(msg) % 256
    check('MATCH, transfer correct' in rcv and ('0x%02X' % cs) in rcv, '3.12 serial_xfer: receiver checksum 0x%02X matches' % cs)
    norm = lambda s: re.sub(r'/dev/pts/\d+', '/dev/pts/N', s)
    page_runs = norm('\n'.join(pres(h)))
    for line in (snd + rcv).split('\n'):
        if line.strip():
            check(norm(line) in page_runs, '3.12 actual run: line "%s" is not on the page' % line)
    check(cs == 0xFE, '3.12 checksum of HELLO MEERA is 0xFE')
    frames = len(msg) + 2
    has(h, '%d frames' % frames, '3.12 frame count')
    has(h, '%.2f ms' % (frames * 10 / 9600 * 1000), '3.12 line time')
    # the sampler model: equal baud is perfect, mismatched baud damages bytes
    rng = random.Random(312)
    for _ in range(40):
        data = [rng.randrange(256) for _ in range(rng.randint(1, 12))]
        r = node(folder, 'M.receive(%s,9600,9600).map(x=>[x.byte,x.ferr])' % json.dumps(data))
        check(r == [[b, False] for b in data], '3.12 sampler: equal baud recovers %s' % data)
    bad = node(folder, 'M.receive(%s,9600,4800).map(x=>x.byte)' % json.dumps(list(b'HELLO')))
    check(bad is not None and bad != list(b'HELLO'), '3.12 sampler: receiver at half speed gets other bytes')
    check(node(folder, 'M.checksum([0x4f,0x4b])') == 0x9A, '3.12 checksum("OK") = 0x9A')
    # numbers in the text
    has(h, '%.3f s' % (1024 * 10 / 9600), '1 KB at 9600 baud')
    has(h, '%.4f s' % (1024 * 10 / 115200), '1 KB at 115200 baud')
    has(h, '%d bytes/s' % (9600 * 8 / 10 / 8), 'useful bytes per second at 9600')
    want = ['%g' % (600 * 10 / 2400), '%x' % ((0x4F + 0x4B) % 256), '4', '%.2f' % (4 * 10 / 9600 * 1000)]
    check(answers(h) == want, '3.12 typed answers: page %s, computed %s' % (answers(h), want))


# ------------------------------------------------------------ 3.13 network commands
ALLOWED = [ipaddress.ip_network(n) for n in ('192.168.0.0/16', '10.0.0.0/8', '127.0.0.0/8', '198.51.100.0/24', '203.0.113.0/24',
                                             '192.0.2.0/24', '0.0.0.0/32', '224.0.0.0/24', '255.255.255.255/32', '169.254.0.0/16', '172.16.0.0/12')]


def ip_ok(s):
    try:
        a = ipaddress.ip_address(s)
    except ValueError:
        return True          # not an address (for example a version number)
    try:
        ipaddress.ip_network('0.0.0.0/' + s)
        return True          # a subnet mask such as 255.255.255.0
    except ValueError:
        pass
    return any(a in n for n in ALLOWED)


def check_313():
    print('3.13 network commands')
    folder = PAGES['3.13']
    h = page_text(folder)
    cmds = node(folder, 'M.CMDS')
    text = json.dumps(cmds)
    ips = re.findall(r'(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?![\d.])', text)
    check(len(ips) > 20, '3.13 sample outputs hold addresses')
    for ip in set(ips):
        check(ip_ok(ip), '3.13 sample address %s is private or for documentation' % ip)
    for m in set(re.findall(r'\b(?:[0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}\b', text)):
        check(re.match(r'(?i)00[:-]00[:-]5e[:-]00[:-]53|ff[:-]ff|00[:-]00[:-]00|01[:-]00[:-]5e', m), '3.13 MAC %s is from the documentation block or special' % m)
    for v6 in re.findall(r'\b[0-9a-f]{0,4}::?[0-9a-f:]*[0-9a-f]+\b', text):
        if '::' in v6:
            check(ipaddress.ip_address(v6) in ipaddress.ip_network('2001:db8::/32'), '3.13 IPv6 %s is a documentation address' % v6)
    # ping statistics shown in the samples
    t = [24.3, 23.1, 25.8, 23.2]
    avg = sum(t) / 4
    mdev = math.sqrt(sum(x * x for x in t) / 4 - avg * avg)
    check('rtt min/avg/max/mdev = %.3f/%.3f/%.3f/%.3f ms' % (min(t), avg, max(t), mdev) in text, '3.13 Linux ping summary line agrees with its four times')
    tw = [24, 23, 26, 23]
    check('Minimum = %dms, Maximum = %dms, Average = %dms' % (min(tw), max(tw), sum(tw) // 4) in text and sum(tw) % 4 == 0, '3.13 Windows ping summary agrees')
    check(64 - 8 == 56 and 'TTL=56' in text, '3.13 ping TTL 56 = 64 minus 8 routers, tracert shows 9 hops')
    check(len(re.findall(r'^\s*\d+ .*ms', '\n'.join(l[0] for l in cmds['trace']['win'][1]), flags=re.M)) == 8, '3.13 tracert answers on 8 of 9 hops')
    has(h, '%.3f' % mdev, '3.13 worked mdev')
    has(h, '581.995', '3.13 mean of squares')
    st = node(folder, 'M.stats([24.3,23.1,25.8,23.2])')
    check(st and abs(st['mdev'] - mdev) < 1e-9 and abs(st['avg'] - avg) < 1e-9, '3.13 page model stats')
    want = ['%g' % ((20 - 17) / 20 * 100), str(128 - 116), str(128 - 116 + 1), '%g' % ((4 + 5 + 3 + 8) / 4)]
    check(answers(h) == want, '3.13 typed answers: page %s, computed %s' % (answers(h), want))


# ------------------------------------------------------------ 3.14 IP details
def py_details(addr, prefix):
    n = ipaddress.ip_network('%s/%d' % (addr, prefix), strict=False)
    if prefix == 32:
        first = last = n.network_address
        hosts = 1
    elif prefix == 31:
        first, last, hosts = n.network_address, n.broadcast_address, 2
    else:
        first, last, hosts = n.network_address + 1, n.broadcast_address - 1, n.num_addresses - 2
    return str(n.netmask), str(n.network_address), str(n.broadcast_address), str(first), str(last), hosts


def cls_of(a):
    f = int(a.split('.')[0])
    return 'A' if f < 128 else 'B' if f < 192 else 'C' if f < 224 else 'D' if f < 240 else 'E'


def c_fields(out):
    get = lambda k: (re.search(r'^%s\s*: (\S+)' % k, out, flags=re.M) or [None, None])[1]
    hosts = re.search(r'^Usable hosts\s*: (\d+)', out, flags=re.M)
    return get('Subnet mask'), get('Network address'), get('Broadcast'), get('First host'), get('Last host'), int(hosts.group(1)) if hosts else None


def check_314():
    print('3.14 IP address details')
    folder = PAGES['3.14']
    h = page_text(folder)
    exe = compile_c(folder, 'ip_details')
    rng = random.Random(314)
    cases = [('205.16.37.39', 28), ('192.168.10.77', 26), ('172.20.5.9', 20), ('10.1.2.3', 8), ('0.0.0.0', 0), ('255.255.255.255', 32), ('10.0.0.1', 31)]
    cases += [('.'.join(str(rng.randrange(256)) for _ in range(4)), rng.randint(0, 32)) for _ in range(300)]
    js_in = [['%s/%d' % c] for c in cases]
    js = node(folder, '%s.map(c=>{const d=M.details(c[0]);return [M.dotted(d.mask),M.dotted(d.net),M.dotted(d.bcast),M.dotted(d.first),M.dotted(d.last),d.hosts,d.cls]})' % json.dumps(js_in))
    for (a, p), j in zip(cases, js or []):
        want = py_details(a, p)
        out = subprocess.run([exe, '%s/%d' % (a, p)], capture_output=True, text=True).stdout
        check(c_fields(out) == want, '3.14 C %s/%d: %s, ipaddress %s' % (a, p, c_fields(out), want))
        check(tuple(j[:6]) == want and j[6] == cls_of(a), '3.14 page model %s/%d: %s, ipaddress %s' % (a, p, j, want))
        check(re.search(r'^Class\s*: %s' % cls_of(a), out, flags=re.M), '3.14 C class of %s' % a)
    # mask form and classful form
    for a in ('192.168.10.77', '172.20.5.9', '10.9.8.7'):
        for p in (8, 16, 22, 24, 26, 30):
            mask = str(ipaddress.ip_network('0.0.0.0/%d' % p).netmask)
            out = subprocess.run([exe, a, mask], capture_output=True, text=True).stdout
            check(c_fields(out) == py_details(a, p), '3.14 C with mask %s %s' % (a, mask))
        c = cls_of(a)
        out = subprocess.run([exe, a], capture_output=True, text=True).stdout
        check(c_fields(out) == py_details(a, {'A': 8, 'B': 16, 'C': 24}[c]) and 'classful default' in out, '3.14 C classful %s' % a)
    for bad in (['300.1.1.1'], ['1.2.3'], ['1.2.3.4/33'], ['1.2.3.4', '255.0.255.0'], ['1.2.3.4x'], ['1.2.3.4/']):
        out = subprocess.run([exe] + bad, capture_output=True, text=True)
        check(out.stdout.startswith('Error') and out.returncode == 1, '3.14 C rejects %s' % bad)
        jb = node(folder, 'M.details(%s).error||null' % json.dumps(' '.join(bad)))
        check(bool(jb), '3.14 page model rejects %s' % bad)
    # actual runs on the page are what the program prints today
    page_runs = pres(h)
    for blk in page_runs:
        m = re.match(r'\$ \./ip_details(.*)\n', blk)
        if not m:
            continue
        args = m.group(1).split()
        if args:
            out = subprocess.run([exe] + args, capture_output=True, text=True).stdout.rstrip()
            check(blk.split('\n', 1)[1] == out, '3.14 actual run %s matches the program today' % args)
        else:
            typed = blk.split('\n')[1].split(': ', 1)[1]
            out = subprocess.run([exe], input=typed + '\n', capture_output=True, text=True).stdout.rstrip()
            check(blk.split('\n', 1)[1] == out.replace(': Address', ': %s\nAddress' % typed, 1), '3.14 actual run with typed input matches')
    # worked examples and typed answers
    n27 = py_details('205.16.37.39', 27)
    n20 = py_details('172.20.5.9', 20)
    want = [n27[2].split('.')[-1], str(n27[5]), n20[0].split('.')[2], n20[1], n20[2], str(n20[5])]
    check(answers(h) == want, '3.14 typed answers: page %s, computed %s' % (answers(h), want))
    has(h, '192.168.10.127', '3.14 worked broadcast')
    check(py_details('192.168.10.77', 26)[5] == 62 and py_details('192.168.10.77', 24)[5] == 254, '3.14 /26 gives 62 hosts, /24 gives 254')


# ------------------------------------------------------------ 3.15 Linux installation
def check_315():
    print('3.15 Linux installation')
    folder = PAGES['3.15']
    h = page_text(folder)
    n = ipaddress.ip_interface('10.0.2.15/24').network
    has(h, 'brd %s' % n.broadcast_address, '3.15 NAT broadcast in sample')
    check(ipaddress.ip_address('10.0.2.2') in n, '3.15 NAT gateway inside the VM network')
    t = [25.1, 24.7, 24.9]
    avg = sum(t) / 3
    mdev = math.sqrt(sum(x * x for x in t) / 3 - avg * avg)
    has(h, 'rtt min/avg/max/mdev = %.3f/%.3f/%.3f/%.3f ms' % (min(t), avg, max(t), mdev), '3.15 sample ping summary')
    ho = ipaddress.ip_interface('192.168.56.101/24').network
    check(ipaddress.ip_address('192.168.56.1') in ho, '3.15 host-only host and VM share a network')
    modes = node(folder, 'M.MODES')
    want = {'nat': [1, 0, 0, 0], 'bridged': [1, 1, 1, 1], 'hostonly': [0, 0, 0, 1]}
    for k, v in want.items():
        r = modes[k]['reach']
        check([int(r[x]) for x in ('internet', 'labpc', 'fromlab', 'host')] == v, '3.15 reachability for %s' % k)
    want = [str(4 * 1024), str(ho.network_address), 'yes']
    check(answers(h) == want, '3.15 typed answers: page %s, computed %s' % (answers(h), want))
    has(h, '%d' % (2 ** 8 - 2), '3.15 usable hosts in /24')


# ------------------------------------------------------------ 3.16 Wireshark
def csum16(b):
    if len(b) % 2:
        b += b'\0'
    s = sum(struct.unpack('!%dH' % (len(b) // 2), b))
    while s >> 16:
        s = (s & 0xFFFF) + (s >> 16)
    return s


def check_316():
    print('3.16 Wireshark capture')
    folder = PAGES['3.16']
    h = page_text(folder)
    cap = node(folder, 'M.CAP')
    check(cap is not None and len(cap) == 9, '3.16 nine frames')
    tcp_state = {}
    for r in cap or []:
        raw = bytes.fromhex(r['hex'])
        ip = raw[14:34]
        check(raw[12:14] == b'\x08\x00' and ip[0] == 0x45, 'frame %d: IPv4 in Ethernet, 20-byte header' % r['no'])
        check(csum16(ip) == 0xFFFF, 'frame %d: IP header checksum' % r['no'])
        tot = struct.unpack('!H', ip[2:4])[0]
        l4 = raw[34:14 + tot]
        pseudo = ip[12:20] + struct.pack('!BBH', 0, ip[9], len(l4))
        check(csum16(pseudo + l4) == 0xFFFF, 'frame %d: %s checksum' % (r['no'], 'TCP' if ip[9] == 6 else 'UDP'))
        check(len(raw) == r['len'] and len(raw) >= 14 + tot and all(x == 0 for x in raw[14 + tot:]), 'frame %d: length and padding' % r['no'])
        check(raw[14 + tot:] == b'' or len(raw) == 60, 'frame %d: padding only up to the 60-byte minimum' % r['no'])
        cov = sorted(k for f in r['fields'] for k in range(f[1], f[1] + f[2]))
        check(cov == list(range(len(raw))), 'frame %d: fields cover every byte once' % r['no'])
        for a in (r['src'], r['dst']):
            check(ip_ok(a), 'frame %d: address %s is private or for documentation' % (r['no'], a))
        check(all(re.match(r'00:00:5e:00:53', m) for m in (r['pf']['eth.src'], r['pf']['eth.dst'])), 'frame %d: documentation MACs' % r['no'])
        if ip[9] == 17:
            check(struct.unpack('!H', l4[4:6])[0] == len(l4), 'frame %d: UDP length' % r['no'])
            name = l4[20:33]
            check(name == b'\x07example\x03com\x00', 'frame %d: DNS name encoding' % r['no'])
        else:
            sp, dp, seq, ack, off = struct.unpack('!HHIIH', l4[:14])
            hl = (off >> 12) * 4
            data = l4[hl:]
            key = (sp, dp)
            fl = off & 0x1FF
            if fl & 2:
                tcp_state[key] = seq
            check(r['pf']['tcp.len'] == len(data), 'frame %d: TCP payload length' % r['no'])
            if key in tcp_state and (dp, sp) in tcp_state and fl & 0x10:
                check('Ack=%d' % (ack - tcp_state[(dp, sp)]) in r['info'] or r['proto'] == 'HTTP', 'frame %d: relative Ack in the Info column' % r['no'])
            if data:
                check(r['proto'] == 'HTTP', 'frame %d: data frame shown as HTTP' % r['no'])
    if cap:
        sizes = {r['no']: r['len'] for r in cap}
        check(sizes[3] == 14 + 20 + 32 and sizes[6] == 14 + 20 + 20 + 109 and sizes[8] == 14 + 20 + 20 + 146, '3.16 frame sizes 66, 163, 200')
        check(cap[6]['pf']['ip.len'] == 40 and cap[6]['len'] == 60, '3.16 frame 7: IP length 40, frame 60 with padding')
        check(cap[6]['pf']['tcp.ack'] == 110 and cap[8]['pf']['tcp.ack'] == 147, '3.16 Ack 110 and 147')
        check(cap[8]['pf']['tcp.window_size'] == 501 * 128, '3.16 scaled window 64128')
        body = bytes.fromhex(cap[7]['hex'])[54:].split(b'\r\n\r\n', 1)
        cl = int(re.search(rb'Content-Length: (\d+)', body[0]).group(1))
        check(cl == len(body[1]), '3.16 Content-Length equals the body length')
        # display filters on the page model
        F = {'dns': [1, 2], 'tcp.flags.syn == 1': [3, 4], 'tcp.flags.syn == 1 and tcp.flags.ack == 0': [3], 'http.request.method == "GET"': [6],
             'ip.src == 203.0.113.10': [4, 7, 8], 'tcp.len > 0': [6, 8], 'frame.len < 61': [5, 7, 9], 'ip.ttl == 56': [4, 7, 8], '!dns': list(range(3, 10)),
             'ip.addr == 192.168.1.0/24': list(range(1, 10)), 'udp.port == 53 or tcp.port == 80': list(range(1, 10)), 'eth.dst == 00:00:5e:00:53:01': [1, 3, 5, 6, 9]}
        got = node(folder, '%s.map(f=>M.filter(f))' % json.dumps(list(F)))
        for (f, w), g in zip(F.items(), got or []):
            # independent evaluation for the simple single comparisons
            check(g == w, '3.16 filter %s: page %s, expected %s' % (f, g, w))
        bad = node(folder, '%s.map(f=>{try{M.filter(f);return 0}catch(e){return 1}})' % json.dumps(['tcp port 80', 'tcp.prot == 80', 'ip.ttl == "x"', 'ip.addr == 300.1.1.1', '(dns', 'tcp ==']))
        check(bad == [1] * 6, '3.16 invalid filters are rejected')
        # the typed answers come straight from the capture
        want = [str(cap[7]['len'] - 54), str(cap[6]['pf']['ip.len']), str(1 + cap[7]['pf']['tcp.len']), str(501 * 128)]
        check(answers(h) == want, '3.16 typed answers: page %s, computed %s' % (answers(h), want))
        pc = 24 + sum(16 + r['len'] for r in cap)
        check(pc == 24 + 9 * 16 + sum(sizes.values()), '3.16 pcap size %d' % pc)


# ------------------------------------------------------------ 3.17 Packet Tracer
def check_317():
    print('3.17 Packet Tracer')
    folder = PAGES['3.17']
    m = node(folder, '{cases:M.CASES,rule:M.CASES.map(c=>M.cableFor(c.a,c.b,c.port))}')
    grp = {'PC': 0, 'Laptop': 0, 'Server': 0, 'Router': 0, 'Switch': 1, 'Hub': 1}
    for c, r in zip(m['cases'], m['rule']):
        want = 'console' if 'Console' in c['port'] else 'serial' if 'Serial' in c['port'] else ('cross' if grp[c['a']] == grp[c['b']] else 'straight')
        check(c['want'] == want == r, '3.17 cable %s to %s: %s' % (c['a'], c['b'], want))
    rng = random.Random(317)
    pc0 = ipaddress.ip_interface('192.168.1.1/24')
    cases = [('192.168.1.2', 24), ('192.168.2.2', 24), ('192.168.1.200', 25), ('192.168.1.1', 24), ('192.168.1.255', 24), ('192.168.1.2', 16)]
    cases += [('192.168.%d.%d' % (rng.choice([1, 1, 1, 2]), rng.randrange(256)), rng.randint(16, 30)) for _ in range(80)]
    masks = [str(ipaddress.ip_network('0.0.0.0/%d' % p).netmask) for _, p in cases]
    got = node(folder, '%s.map(c=>M.ping(c[0],c[1],"straight").ok)' % json.dumps([[a, mk] for (a, _), mk in zip(cases, masks)]))
    for (a, p), g in zip(cases, got or []):
        pc1 = ipaddress.ip_interface('%s/%d' % (a, p))
        want = (pc1.ip in pc0.network and pc0.ip in pc1.network and pc1.ip != pc0.ip
                and pc1.ip not in (pc0.network.network_address, pc0.network.broadcast_address))
        check(g == want, '3.17 ping checker %s/%d: page %s, expected %s' % (a, p, g, want))
    check(node(folder, '["cross","console"].map(c=>M.ping("192.168.1.2","255.255.255.0",c).ok)') == [False, False], '3.17 wrong cables fail')


# ------------------------------------------------------------ house rules
def check_house():
    print('House rules')
    for pid, folder in PAGES.items():
        h = page_text(folder)
        check(len(re.findall(r'<h1[ >]', h)) == 1, '%s: exactly one h1' % pid)
        check('—' not in h and '–' not in h, '%s: no em or en dashes' % pid)
        check('gradient' not in h.lower(), '%s: no gradients' % pid)
        js = open(os.path.join(PR, folder, 'page.js'), encoding='utf-8').read()
        check('—' not in js and '–' not in js and 'gradient' not in js.lower(), '%s: page.js has no dashes or gradients' % pid)
        check(not re.search(r'#[0-9a-fA-F]{6}\b|rgba?\(', js), '%s: page.js uses theme variables only' % pid)
        for st in re.findall(r'<style>(.*?)</style>', h, flags=re.S):
            check(not re.search(r'#[0-9a-fA-F]{3,6}\b|rgba?\(', st), '%s: page style uses theme variables only' % pid)
        check(not re.search(r'[\U0001F300-\U0001FAFF☀-⛿]', h + js), '%s: no emoji' % pid)
        for href in set(re.findall(r'href="([^"#:]+\.html)', h)):
            target = os.path.normpath(os.path.join(PR, folder, href))
            planned = re.search(r'dcn/unit-[12]/lecture-(0[1-9]|1[0-6])\.html$', target)
            check(os.path.exists(target) or planned, '%s: link %s exists or is planned' % (pid, href))
        for href in re.findall(r'href="#([^"]+)"', h):
            check('id="%s"' % href in h, '%s: anchor #%s exists' % (pid, href))
        md = open(os.path.join(VIVA, pid + '.md'), encoding='utf-8').read()
        nq = len(re.findall(r'^\*\*Q\d+\.\*\*', md, flags=re.M))
        check(8 <= nq <= 12 and md.count('::: answer') == nq and md.startswith('# %s · ' % pid), '%s: viva bank has 8 to 12 questions in the right format (%d)' % (pid, nq))
        check(len(re.findall(r'<span class="mk">Viva Q\d+</span>', h)) == nq, '%s: page viva matches the bank' % pid)
        check('—' not in md and '–' not in md, '%s: viva bank has no dashes' % pid)
        for ip in set(re.findall(r'(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?![\d.])', plain(h))):
            if pid != '3.14':         # 3.14 deliberately uses classic textbook addresses such as 205.16.37.39
                check(ip_ok(ip), '%s: address %s is private, special or for documentation' % (pid, ip))
        check('Sample output' in h or pid in ('3.14',), '%s: sample outputs are labelled' % pid)


if __name__ == '__main__':
    try:
        check_311()
        check_312()
        check_313()
        check_314()
        check_315()
        check_316()
        check_317()
        check_house()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    print('%d checks, %d failed' % (NCHECK[0], len(FAIL)))
    sys.exit(1 if FAIL else 0)
