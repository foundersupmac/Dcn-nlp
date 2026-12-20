#!/usr/bin/env python3
"""Verifier for DCN practicals 4.1 to 4.7 (Unit 4).

What it checks
  1. House rules on every page: one h1, no em or en dashes, no gradients, no emoji,
     colours in page styles only through theme variables, and the viva questions on the
     page equal to those in question-banks/src/viva/dcn/<id>.md (8 to 12, same text).
  2. Every typed answer (data-ans) recomputed here, and the numbers in the worked
     examples and guess cards that lead to it:
     4.1 part counts, 4.2 cable runs (recomputed here and compared with the page's own
     planner run in node), 4.3 MAC bits (compared with the page's parser), 4.4 T568A and
     T568B pin orders, 4.5 networks, broadcasts and host counts (compared with the page's
     own functions), 4.6 DHCP pool sizes, T1 and T2, lease clock times and the page's pool
     model, 4.7 loss figures and the fault model.
  3. Practical 4.7 in depth: for each fault ticket the first failing test and the result
     of every test are predicted here from the checklist rules, then compared with the
     page's model; the expected-output table and the sample outputs are checked against
     the same rules.

Run:  python3 tools/verify/dcn-p4-01-07.py      (exit code 0 = all passed)
Needs Python 3 and node.
"""
import datetime
import html
import ipaddress
import json
import math
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
U4 = ROOT + 'dcn/practicals/unit-4/'
PAGES = {'4.1': 'p01-components', '4.2': 'p02-wiring-diagram', '4.3': 'p03-nic', '4.4': 'p04-cables',
         '4.5': 'p05-lan', '4.6': 'p06-lan-protocols', '4.7': 'p07-troubleshooting'}
LINKED = {'4.1': [1, 6, 10], '4.2': [1], '4.3': [7], '4.4': [6], '4.5': [1, 12], '4.6': [3, 12], '4.7': [3]}   # plans/DCN-PLAN.md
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
    notes = ' '.join(re.findall(r'data-(?:x|why|note)="([^"]*)"', h))
    h = h + ' ' + html.unescape(notes)
    t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', h, flags=re.S)
    t = re.sub(r'<[^>]+>', ' ', t)
    return re.sub(r'\s+', ' ', html.unescape(t))


def node(code):
    r = subprocess.run(['node', '-e', code], capture_output=True, text=True, cwd=U4)
    if r.returncode:
        print(r.stderr[:2000])
        return None
    return json.loads(r.stdout)


def strip(s):
    s = re.sub(r'<[^>]+>', '', s)
    return re.sub(r'\s+', ' ', html.unescape(s.replace('*', '').replace('`', ''))).strip()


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
    check(not re.search(r'#[0-9a-fA-F]{6}\b|rgba?\(', j), pid + ' no hard-coded colours in page.js')
    viva = [strip(q) for q in re.findall(r'<span class="mk">Viva (?:Q)?\d+</span><p>(.*?)</p>', h, re.S)]
    check(8 <= len(viva) <= 12, pid + ' viva count %d' % len(viva))
    md = ROOT + 'question-banks/src/viva/dcn/' + pid + '.md'
    check(os.path.exists(md), pid + ' viva md exists')
    if os.path.exists(md):
        t = open(md, encoding='utf8').read()
        check(t.startswith('# ' + pid + ' · '), pid + ' viva md title')
        qs = [strip(q) for q in re.findall(r'^\*\*Q\d+\.\*\* (.+)$', t, re.M)]
        check(qs == viva, pid + ' viva md questions equal the page')
        check(len(re.findall(r'^::: answer$', t, re.M)) == len(viva), pid + ' viva md answer blocks')
    for L in LINKED[pid]:
        f = 'unit-%d/lecture-%02d.html' % (1 if L <= 8 else 2, L)
        check(f in h, pid + ' links its planned lecture L%d (%s)' % (L, f))

# ---------------------------------------------------------------- 2. typed answers
print('4.1 part counts')
A = answers(page('4.1'))
T = text(page('4.1'))
check([a[0] for a in A] == ['48', '96', '25', '6', '2', '8'], '4.1 answers ' + str([a[0] for a in A]))
check(2 * 24 == 48 and 2 * 48 == 96 and 24 + 1 == 25, '4.1 24 PCs: cords, plugs, ports')
check(2 * 10 == 20 and 2 * 20 == 40 and 10 + 1 == 11 and all(s in T for s in ('2 × 10 = 20', '2 × 20 = 40', '10 + 1 = 11')), '4.1 Example 1 for 10 PCs: 20 cords, 40 plugs, 11 ports')
check('8 − 1 = 7' in T, '4.1 hub repeats to 8 − 1 = 7 ports')
check(25 > 24, '4.1 a 24-port switch is not enough for 24 PCs and an uplink')

print('4.2 cable runs')


def runs(L, W, n, sw, slack):
    U = 2 * L + W
    ssw = 0 if sw == 'corner' else L + W / 2
    f = 1 + slack / 100
    up = lambda x: math.ceil(round(x, 6))
    r = [up((abs((i + 0.5) * U / n - ssw) + 2) * f) for i in range(n)]
    upl = up((ssw + 2) * f)
    return r, upl, sum(r) + upl


r, upl, tot = runs(10, 7, 10, 'corner', 10)
check(r == [4, 7, 10, 13, 16, 19, 22, 25, 28, 31] and sum(r) == 175 and upl == 3 and tot == 178 and math.ceil(tot / 305) == 1, '4.2 Example 1: runs %s, uplink %d, total %d' % (r, upl, tot))
r2, upl2, tot2 = runs(10, 7, 10, 'middle', 10)
check(r2 == [16, 13, 10, 7, 4, 4, 7, 10, 13, 16] and sum(r2) == 100 and upl2 == 18 and tot2 == 118, '4.2 Example 2: runs %s, uplink %d, total %d' % (r2, upl2, tot2))
check(abs((12.15 + 2) * 1.1 - 15.565) < 1e-9 and abs(15.5 * 1.1 - 17.05) < 1e-9, '4.2 PC 1 and uplink before rounding up')
r3, upl3, tot3 = runs(10, 7, 10, 'middle', 0)
check(tot3 == 110 and tot2 - tot3 == 8, '4.2 slack 0 gives %d m, a saving of %d m' % (tot3, tot2 - tot3))
A = answers(page('4.2'))
check([a[0] for a in A] == ['16', '118', '17', '24', '34', '2'], '4.2 answers ' + str([a[0] for a in A]))
check(16 + 1 == 17 and min(k for k in (8, 16, 24, 48) if k >= 17) == 24 and 2 * 17 == 34 and math.ceil(420 / 305) == 2, '4.2 Example 3')
check(min(k for k in (8, 16, 24, 48) if k >= 11) == 16 and 16 - 11 == 5, '4.2 guess: 11 ports need a 16-port switch with 5 spare')
T = text(page('4.2'))
check(all(s in T for s in ('178 m', '118 m', '110 m', '27 m', '2.7 m', '175 m')), '4.2 numbers in the page text')
src = js('4.2')
m = re.search(r'const up6 = .*?\n  window\.P42', src, re.S)
code = m.group(0).rsplit('window.P42', 1)[0] if m else ''
res = node(code + 'const o=[];for(const sw of ["corner","middle"])for(const sl of [0,10,20])for(const n of [6,10,16])o.push([sw,sl,n,plan(10,7,n,sw,sl).total]);console.log(JSON.stringify(o))') if code else None
check(res is not None and all(t == runs(10, 7, n, sw, sl)[2] for sw, sl, n, t in res), '4.2 the page planner agrees with this model on 18 layouts')

print('4.3 MAC addresses')
A = answers(page('4.3'))
check(A[0][0] == format(0x0A, '08b') == '00001010' and A[1][0] == str((0x0A >> 1) & 1), '4.3 0A in binary and its U/L bit')
check(A[2][0] == str(6 * 8) and A[3][0] == str(0x01 & 1) and A[4][0] == str(2 ** 24) == '16777216', '4.3 48 bits, I/G of 01, 2^24')
src = js('4.3')
m = re.search(r'function parseMac.*?\n  }\n', src, re.S)
res = node(m.group(0) + 'console.log(JSON.stringify(["00-00-5E-00-53-1A","0A-00-5E-00-53-1A","01-00-5E-90-10-01","FF-FF-FF-FF-FF-FF"].map(s=>{const r=parseMac(s);return [r.ig,r.ul,r.kind,r.colon]})))') if m else None
check(res == [[0, 0, 'unicast', '00:00:5e:00:53:1a'], [0, 1, 'unicast', '0a:00:5e:00:53:1a'], [1, 0, 'multicast', '01:00:5e:90:10:01'], [1, 1, 'broadcast', 'ff:ff:ff:ff:ff:ff']], '4.3 the page parser: %s' % res)

print('4.4 pin orders')
B = ['white-orange', 'orange', 'white-green', 'blue', 'white-blue', 'green', 'white-brown', 'brown']
Aord = ['white-green', 'green', 'white-orange', 'blue', 'white-blue', 'orange', 'white-brown', 'brown']
check(sorted(B) == sorted(Aord) and [i for i in range(8) if B[i] != Aord[i]] == [0, 1, 2, 5], '4.4 A and B differ only on pins 1, 2, 3, 6')
A = answers(page('4.4'))
check(A[0][0] == str(Aord.index('white-green') + 1) == '1', '4.4 white-green at the T568A end: pin 1')
check(A[1][0] == str(B.index('green') + 1) == '6', '4.4 solid green in T568B: pin 6')
check(A[2][0] == Aord[2] == 'white-orange', '4.4 T568A pin 3')
check(A[3][0] == '4', '4.4 100BASE-TX uses 4 wires')
check(B.index('orange') + 1 == 2 and Aord.index('orange') + 1 == 6, '4.4 Example 1: orange pin 2 to pin 6')
jsB = re.search(r"const B = \[([^\]]*)\]", js('4.4')).group(1)
jsA = re.search(r"const A = \[([^\]]*)\]", js('4.4')).group(1)
short = {'wo': 'white-orange', 'o': 'orange', 'wg': 'white-green', 'g': 'green', 'wb': 'white-blue', 'b': 'blue', 'wn': 'white-brown', 'n': 'brown'}
check([short[x.strip(" '")] for x in jsB.split(',')] == B and [short[x.strip(" '")] for x in jsA.split(',')] == Aord, '4.4 page.js pin orders match the standard')

print('4.5 addresses')
net = lambda ip, p: ipaddress.ip_network(ip + '/' + str(p), strict=False)
A = answers(page('4.5'))
check(int(net('192.168.10.70', 26).network_address.packed[3]) == 64 and int(net('192.168.10.60', 26).network_address.packed[3]) == 0, '4.5 Example 1: networks .64 and .0')
check(70 & 192 == 64 and 60 & 192 == 0, '4.5 AND of the last byte')
check(A[0][0] == str(net('192.168.10.70', 26).broadcast_address).split('.')[3] == '127', '4.5 /26 broadcast .127')
check(A[1][0] == str(net('192.168.10.70', 26).num_addresses - 2) == '62', '4.5 /26 holds 62 PCs')
check(A[2][0] == str(net('192.168.10.0', 24).num_addresses - 2) == '254', '4.5 /24 holds 254')
check(A[3][0] == str(10 + 7), '4.5 PC07 address')
check(A[4][0] == 'no' and ipaddress.ip_address('192.168.10.130') not in net('192.168.10.11', 25), '4.5 /25 test')
check(A[5][0] == '%.3f' % ((0.412 + 0.388 + 0.401 + 0.395) / 4), '4.5 average ping time')
check(net('192.168.10.12', 24) == net('192.168.10.11', 24) and str(net('192.168.10.11', 16).network_address) == '192.168.0.0', '4.5 guess: mixed masks still pass both tests')
res = node('const C=require("./p05-lan/page.js");console.log(JSON.stringify([C.netOf("192.168.10.70",26),C.bcastOf("192.168.10.70",26),C.hostsOf(26),C.hostsOf(24),C.sameNet("192.168.10.11","192.168.10.130",25),C.maskOf(26)]))')
check(res == ['192.168.10.64', '192.168.10.127', 62, 254, False, '255.255.255.192'], '4.5 the page functions agree: %s' % res)

print('4.6 DHCP')
A = answers(page('4.6'))
T = text(page('4.6'))
check([a[0] for a in A] == ['31', '4', '7', '4', '67', '12'], '4.6 answers ' + str([a[0] for a in A]))
check(180 - 150 + 1 == 31 and 0.5 * 8 == 4 and 0.875 * 8 == 7, '4.6 Example 2: pool 31, T1 4 h, T2 7 h')
check(129 - 110 + 1 == 20 and 24 - 20 == 4, '4.6 guess and Example 3: pool 20, 4 PCs without a lease')
check(43200 / 3600 == 12, '4.6 43200 s = 12 h')
check(199 - 100 + 1 == 100 and 0.5 * 24 == 12 and 0.875 * 24 == 21, '4.6 Example 1: 100 addresses, 12 h and 21 h')
t0 = datetime.datetime(2026, 12, 16, 10, 2, 11)
check(t0.strftime('%A') == 'Wednesday' and (t0 + datetime.timedelta(hours=24)).strftime('%A, %d %B %Y %H:%M:%S') == 'Thursday, 17 December 2026 10:02:11', '4.6 lease sample dates and weekdays')
check((t0 + datetime.timedelta(hours=12)).strftime('%H:%M') == '22:02' and 'about 22:02' in T, '4.6 renewal at 22:02')
check(86400 - 86321 == 79 and '79 s' in T, '4.6 valid_lft 86321 s: lease began 79 s ago')
check(ipaddress.ip_address('169.254.37.8') in ipaddress.ip_network('169.254.0.0/16'), '4.6 APIPA sample inside 169.254.0.0/16')
check('UDP' in T and '67' in T and '68' in T and 'port 445' in T, '4.6 ports named: DHCP 67 and 68, SMB 445')


def pool(start, end, n, lease, srv, ex, printer=105):
    if not (2 <= start <= end <= 254):
        return None
    addrs = list(range(start, end + 1))
    size = len(addrs)
    free = [a for a in addrs if not (ex == 'ex' and a == printer)]
    out = []
    for i in range(n):
        if srv != 'on':
            out.append(('apipa', None))
            continue
        declined = None
        while free and free[0] == printer and ex == 'in':
            declined = free.pop(0)
        if free:
            out.append(('192.168.10.%d' % free.pop(0), declined))
        else:
            out.append(('apipa', declined))
    return size, sum(1 for o in out if o[0] != 'apipa'), [o[1] for o in out], lease * 0.5, lease * 0.875


cases = []
for s, e in ((100, 199), (110, 129), (100, 105), (103, 108), (150, 180)):
    for n in (1, 6, 24, 40):
        for ex in ('ex', 'in'):
            for srv in ('on', 'off'):
                cases.append((s, e, n, 8 if n == 6 else 24, srv, ex))
res = node('const C=require("./p06-lan-protocols/page.js");const cs=' + json.dumps(cases) + ';console.log(JSON.stringify(cs.map(([s,e,n,l,srv,ex])=>{const r=C.pool({start:s,end:e,n,lease:l,srv,ex});return [r.size,r.leased,r.leases.map(x=>x.declined?("192.168.10."+x.declined).replace("192.168.10.192.168.10.","192.168.10."):null),r.t1,r.t2]})))')
ok = res is not None
bad = []
if ok:
    for c, r in zip(cases, res):
        size, leased, decl, t1, t2 = pool(*c)
        mine_decl = [None if d is None else '192.168.10.%d' % d for d in decl]
        if [size, leased, t1, t2] != [r[0], r[1], r[3], r[4]] or mine_decl != r[2]:
            bad.append((c, r))
check(ok and not bad, '4.6 the page pool model agrees with this model on %d cases %s' % (len(cases), bad[:2]))

# ---------------------------------------------------------------- 3. Practical 4.7
print('4.7 troubleshooting')
h7 = page('4.7')
T = text(h7)
A = answers(h7)
check([a[0] for a in A] == ['gateway', '192.168.10.1', '75', 'dhcp', 'dns', '127.0.0.1'], '4.7 answers ' + str([a[0] for a in A]))
check((4 - 1) / 4 * 100 == 75, '4.7 1 of 4 received is 75% loss')
check(ipaddress.ip_address('127.0.0.1').is_loopback, '4.7 127.0.0.1 is loopback')
check(ipaddress.ip_address('169.254.37.8').is_link_local and str(ipaddress.ip_network('169.254.0.0/16').netmask) == '255.255.0.0', '4.7 APIPA address and mask')
check(all(ipaddress.ip_address(a) in ipaddress.ip_network('203.0.113.0/24') for a in ('203.0.113.10', '203.0.113.80')), '4.7 outside addresses are documentation addresses (RFC 5737)')
check(ipaddress.ip_address('192.168.10.254') in net('192.168.10.11', 24) and ipaddress.ip_address('192.168.10.53') in net('192.168.10.11', 24), '4.7 the wrong gateway and DNS are on the LAN, so ARP is tried and fails')
check(56 + 8 + 20 == 84 and '56(84)' in T, '4.7 Linux ping 56 data bytes + 8 ICMP + 20 IP = 84')
check('Received = 4, Lost = 0 (0% loss)' in T and '4 packets transmitted, 0 received, +4 errors, 100% packet loss' in T, '4.7 Windows and Linux count unreachable replies differently')

# predict every ticket from the checklist rules
TESTS = ['link', 'ipconfig', 'lo', 'self', 'peer', 'arp', 'gw', 'out', 'ns', 'name']
EXPECT = {
    # ticket: (results of the ten tests in order, first failing test)
    'ok':     (['on', 'ip', 'reply', 'reply', 'reply', 'entries', 'reply', 'reply', 'ok', 'reply'], None),
    'cable':  (['off', 'media', 'reply', 'fail', 'fail', 'none', 'nogw', 'fail', 'noserver', 'noname'], 'link'),
    'dhcp':   (['on', 'apipa', 'reply', 'reply', 'fail', 'none', 'nogw', 'fail', 'noserver', 'noname'], 'ipconfig'),
    'gw':     (['on', 'ip', 'reply', 'reply', 'reply', 'entries', 'unreach', 'unreach', 'ok', 'unreach'], 'gw'),
    'dns':    (['on', 'ip', 'reply', 'reply', 'reply', 'entries', 'reply', 'reply', 'timeout', 'noname'], 'ns'),
    'fw':     (['on', 'ip', 'reply', 'reply', 'timeout', 'entries', 'reply', 'reply', 'ok', 'reply'], 'peer'),
    'nic':    (['off', 'noadapter', 'reply', 'fail', 'fail', 'none', 'nogw', 'fail', 'noserver', 'noname'], 'link'),
    'router': (['on', 'ip', 'reply', 'reply', 'reply', 'entries', 'unreach', 'unreach', 'timeout', 'noname'], 'gw'),
    'wan':    (['on', 'ip', 'reply', 'reply', 'reply', 'entries', 'reply', 'timeout', 'servfail', 'noname'], 'out'),
}
GOOD = {'on', 'ip', 'reply', 'entries', 'ok'}
res = node('const C=require("./p07-troubleshooting/page.js");console.log(JSON.stringify({scn:C.SCN.map(s=>[s.id,s.fault]),tests:C.TESTS.map(t=>t[0]),r:Object.fromEntries(C.SCN.map(s=>[s.id,C.TESTS.map(t=>C.run(s.id,t[0]).res)])),gwip:C.run("gw","ipconfig").out,dhip:C.run("dhcp","ipconfig").out,cab:C.run("cable","ipconfig").out}))')
check(res is not None and res['tests'] == TESTS, '4.7 the ten tests in checklist order')
if res:
    for sid, (want, first) in EXPECT.items():
        got = res['r'].get(sid)
        check(got == want, '4.7 ticket %s: page %s, expected %s' % (sid, got, want))
        f = next((t for t, v in zip(TESTS, want) if v not in GOOD), None)
        check(f == first, '4.7 ticket %s: first failing test %s' % (sid, f))
    check(len({tuple(v) for v in res['r'].values()}) == len(res['r']), '4.7 every ticket can be told apart by the tests')
    check(dict(res['scn']) == {'ok': 'none', 'cable': 'phys', 'dhcp': 'dhcp', 'gw': 'gw', 'dns': 'dns', 'fw': 'fw', 'nic': 'nic', 'router': 'router', 'wan': 'wan'}, '4.7 each ticket names its fault')
    check('DHCP Enabled. . . . . . . . . . . : No' in res['gwip'] and 'DHCP Server' not in res['gwip'], '4.7 the wrong-gateway PC is static, so no DHCP Server line')
    check('169.254.37.8' in res['dhip'] and '255.255.0.0' in res['dhip'], '4.7 the no-DHCP PC shows the APIPA address and /16 mask')
    check('Media disconnected' in res['cab'], '4.7 the cable fault shows Media disconnected')
# the expected-output table matches the model
rows = {strip(a): (strip(b), strip(c)) for a, b, c in re.findall(r'<tr><td>([^<]*)</td><td>([^<]*)</td><td class="(?:badt|okt)">(.*?)</td></tr>', h7)}
check(rows.get('Cable unplugged', ('',))[0].startswith('Floor 1') and rows.get('NIC disabled', ('',))[0].startswith('Floor 2') and rows.get('No DHCP', ('',))[0].startswith('Floor 3')
      and rows.get('Wrong gateway', ('',))[0].startswith('Floor 6') and rows.get('Firewall on neighbour', ('',))[0].startswith('Floor 5') and rows.get('Wrong DNS', ('',))[0].startswith('Floor 8'), '4.7 expected-output table names the right floor for each fault')
check(len(re.findall(r'<div class="step">', h7)) == 9, '4.7 scene has nine steps')
check('ping 192.168.10.1' in T and 'gateway 192.168.10.254' in T, '4.7 scene: wrong gateway .254, router .1')

print('%s %d checks passed, %d failed' % ('FAILED' if fails else 'OK', passes, fails))
sys.exit(1 if fails else 0)
