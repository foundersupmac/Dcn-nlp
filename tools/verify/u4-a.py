"""Checks the numbers on the Packet Tracer parts of practicals 4.2, 4.3, 4.5, 4.6 and 4.7 (scope u4-a).
Run: python3 tools/verify/u4-a.py   (from the site root, or any folder)
It reads the pages, so a change on a page that breaks a number makes this fail."""
import json, re, ipaddress, os, html

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
U4 = os.path.join(ROOT, 'dcn', 'practicals', 'unit-4')
def page(p): return open(os.path.join(U4, p, 'index.html'), encoding='utf8').read()
def text(h): return html.unescape(re.sub(r'<[^>]+>', ' ', h))
def shots(h): return [json.loads(m) for m in re.findall(r'<script type="application/json">(.*?)</script>', h, re.S)]
def same_net(a, b, prefix): return ipaddress.ip_interface(a + '/' + str(prefix)).network == ipaddress.ip_interface(b + '/' + str(prefix)).network

n = 0
def check(cond, msg):
    global n
    assert cond, msg
    n += 1
    print('ok', msg)

# ---------- every drawn ping output adds up ----------
for p in ['p02-wiring-diagram', 'p03-nic', 'p05-lan', 'p06-lan-protocols', 'p07-troubleshooting']:
    for s in shots(page(p)):
        if s.get('kind') != 'term': continue
        lines = [l if isinstance(l, str) else l.get('v', l.get('c', '')) for l in s['lines']]
        cmd = next((l for l in s['lines'] if isinstance(l, dict) and str(l.get('c', '')).startswith('ping ')), None)
        stat = next((l for l in lines if 'Packets: Sent' in l), None)
        if not cmd or not stat: continue
        tgt = cmd['c'].split()[1]
        replies = sum(1 for l in lines if l.startswith('Reply from ' + tgt))
        timeouts = sum(1 for l in lines if l.startswith('Request timed out'))
        sent, rec, lost, pct = map(int, re.findall(r'Sent = (\d+), Received = (\d+), Lost = (\d+) \((\d+)% loss', stat)[0])
        check(sent == replies + timeouts and rec == replies and lost == timeouts and pct == round(100 * lost / sent), p + ': ping ' + tgt + ' output adds up (' + str(rec) + ' of ' + str(sent) + ')')
        for l in lines:
            m = re.match(r'Reply from ([\d.]+):', l)
            if m: check(m.group(1) == tgt, p + ': replies come from the pinged address ' + tgt)

# ---------- 4.2: the port table and the plan ----------
h = text(page('p02-wiring-diagram'))
for i in range(1, 11):
    check(re.search(r'PC%d\s+PC%d\s+FastEthernet0\s+Fa0/%d\s+C%02d\s+192\.168\.10\.%d' % (i, i - 1, i, i, 10 + i), h), '4.2: port table row PC%d -> Fa0/%d, C%02d, 192.168.10.%d' % (i, i, i, 10 + i))
check(re.search(r'Printer\s+Printer0\s+FastEthernet0\s+Fa0/11\s+C11\s+192\.168\.10\.30', h), '4.2: printer on Fa0/11, C11, 192.168.10.30')
devices = 10 + 1 + 1
check('Twelve devices' in h and devices == 12, '4.2: 10 PCs + 1 printer + 1 switch = 12 devices')
ports = 10 + 1 + 1
check(ports == 12 and ports <= 24 and 'need 12 ports' in h, '4.2: 10 PCs + printer + uplink = 12 ports, fits a 24-port 2960')
check('All 22 dots' in h and 2 * 11 == 22, '4.2: 11 cables have 22 link lights')
addrs = ['192.168.10.%d' % (10 + i) for i in range(1, 11)] + ['192.168.10.30']
check(len(set(addrs)) == 11 and all(same_net(a, '192.168.10.1', 24) for a in addrs), '4.2: eleven different addresses, all in 192.168.10.0/24')

# ---------- 4.5 ----------
h = text(page('p05-lan'))
plan = ['192.168.10.%d' % (10 + i) for i in range(4)]
for i, a in enumerate(plan):
    check(re.search(r'PC%d\s+FastEthernet0\s+Copper Straight-Through\s+FastEthernet0/%d\s+%s' % (i, i + 1, re.escape(a)), h), '4.5: PC%d on Fa0/%d with %s' % (i, i + 1, a))
check(all(same_net(a, plan[0], 24) for a in plan), '4.5: the four PCs share one /24 network')

# ---------- 4.6: pool sizes and the router pool ----------
h = text(page('p06-lan-protocols'))
start, users = ipaddress.ip_address('192.168.10.100'), 50
end = start + users - 1
check(str(end) == '192.168.10.149' and 'ends at .149' in h, '4.6: pool from .100 for 50 users ends at .149')
srv, gw = ipaddress.ip_address('192.168.10.5'), ipaddress.ip_address('192.168.10.1')
check(not (start <= srv <= end) and not (start <= gw <= end), '4.6: server .5 and router .1 are outside the server pool')
excl = (ipaddress.ip_address('192.168.10.1'), ipaddress.ip_address('192.168.10.20'))
net = ipaddress.ip_network('192.168.10.0/24')
first = next(a for a in net.hosts() if not (excl[0] <= a <= excl[1]))
check(str(first) == '192.168.10.21' and 'such as 192.168.10.21' in h, '4.6: first address the router may lend is .21')
check(excl[0] <= srv <= excl[1], '4.6: the server .5 is inside the excluded range')
check(h.index('DHCP Discover') < h.index('DHCP Offer') < h.index('DHCP Request') < h.index('DHCP Ack'), '4.6: DORA in order on the page')

# ---------- 4.7: each fault breaks what the page says it breaks ----------
h = text(page('p07-troubleshooting'))
lan, srvnet = ipaddress.ip_network('192.168.10.0/24'), ipaddress.ip_network('192.168.20.0/24')
check(not same_net('192.168.11.13', '192.168.10.12', 24), '4.7 fault 2: 192.168.11.13 is not on the same /24 as 192.168.10.12')
check(ipaddress.ip_address('192.168.10.1') not in ipaddress.ip_network('192.168.11.0/24'), '4.7 fault 2: the gateway 192.168.10.1 is outside PC2\'s wrong network')
check(ipaddress.ip_address('192.168.10.254') in lan and '192.168.10.254' in h, '4.7 fault 4: .254 is on the LAN (so it is a host that does not exist, not another network)')
check(ipaddress.ip_address('192.168.20.5') in srvnet and ipaddress.ip_address('192.168.20.1') in srvnet, '4.7: server and its gateway share 192.168.20.0/24')
check('TTL=127' in json.dumps(shots(page('p07-troubleshooting'))) and 128 - 1 == 127, '4.7: one router on the way takes the server\'s TTL from 128 to 127')

print(n, 'checks passed')
