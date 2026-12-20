"""Verify the numbers and address plans on practicals 4.4, 4.9, 4.11 and 4.12 (scope u4-b).
Run: python3 tools/verify/u4-b.py   (from ROOT or anywhere). Every check prints and asserts."""
import ipaddress as ip, os, re, html
from collections import deque

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
U4 = ROOT + 'dcn/practicals/unit-4/'
def page(p): return open(U4 + p + '/index.html', encoding='utf8').read()
def text(h): return html.unescape(re.sub(r'</?[a-zA-Z][^>]*>', ' ', h))
n = 0
def check(cond, msg):
    global n
    assert cond, msg
    n += 1
    print('ok ', msg)

# ---------- 4.4: crossover pin map ----------
B = ['wo', 'o', 'wg', 'b', 'wb', 'g', 'wn', 'n']
A = ['wg', 'g', 'wo', 'b', 'wb', 'o', 'wn', 'n']
far = [A.index(w) + 1 for w in B]
check(far == [3, 6, 1, 4, 5, 2, 7, 8], '4.4 crossover: main 1..8 lights remote ' + ' '.join(map(str, far)))
p4 = text(page('p04-cables'))
check('3 6 1 4 5 2 7 8' in p4, '4.4 page states the crossover remote order 3 6 1 4 5 2 7 8')
check('white-green, 2 green, 3 white-orange' in re.sub(r'\s+', ' ', p4), '4.4 page gives T568A order')

# ---------- 4.9: addresses ----------
p9 = text(page('p09-p2p-client-server'))
net9 = ip.ip_network('192.168.10.0/24')
hosts9 = {'Server0': '192.168.10.20', 'PC0': '192.168.10.11', 'PC1': '192.168.10.12', 'PC2': '192.168.10.13'}
for k, v in hosts9.items():
    a = ip.ip_address(v)
    check(a in net9 and a not in (net9.network_address, net9.broadcast_address), '4.9 %s %s is a usable host of %s' % (k, v, net9))
    check(v in p9, '4.9 page uses %s' % v)
check(len(set(hosts9.values())) == len(hosts9), '4.9 no duplicate addresses')
check(p9.count('DNS Server') >= 3 and '192.168.10.20' in p9, '4.9 DNS Server points to the server')

# ---------- 4.11: plan and the commands typed ----------
p11raw = page('p11-pt-config'); p11 = text(p11raw)
plan11 = {('Shop-R1', 'G0/0'): ('192.168.10.1', 24), ('Shop-R1', 'G0/1'): ('192.168.20.1', 24),
          ('Shop-SW1', 'VLAN1'): ('192.168.10.2', 24), ('Godown-SW1', 'VLAN1'): ('192.168.20.2', 24),
          ('Counter1', 'Fa0'): ('192.168.10.11', 24), ('GodownPC', 'Fa0'): ('192.168.20.11', 24)}
gw11 = {'Shop-SW1': '192.168.10.1', 'Godown-SW1': '192.168.20.1', 'Counter1': '192.168.10.1', 'GodownPC': '192.168.20.1'}
for (dev, ifc), (a, l) in plan11.items():
    i = ip.ip_interface('%s/%d' % (a, l))
    check(i.ip not in (i.network.network_address, i.network.broadcast_address), '4.11 %s %s %s is a usable host' % (dev, ifc, i))
for dev, g in gw11.items():
    a = ip.ip_interface('%s/24' % plan11[[k for k in plan11 if k[0] == dev][0]][0])
    check(ip.ip_address(g) in a.network and g in ('192.168.10.1', '192.168.20.1'), '4.11 %s gateway %s is the router port in its own network' % (dev, g))
check(ip.ip_network('192.168.10.0/24').overlaps(ip.ip_network('192.168.20.0/24')) is False, '4.11 the two router ports are in different networks')
for cmd in ['ip address 192.168.10.1 255.255.255.0', 'ip address 192.168.20.1 255.255.255.0', 'ip address 192.168.10.2 255.255.255.0', 'ip default-gateway 192.168.10.1']:
    check(cmd in p11, '4.11 page types: ' + cmd)
check('TTL=127' in p11 and 'TTL=255' in p11, '4.11 TTLs: 128 - 1 router = 127 across Shop-R1; a router itself replies 255')

# ---------- 4.12: three-router plan ----------
p12raw = page('p12-pt-communication'); p12 = re.sub(r'\s+', ' ', text(p12raw))
tab = re.search(r'<table class="t" id="rip-plan">(.*?)</table>', p12raw, re.S).group(1)
rows = [[text(c).strip() for c in re.findall(r'<td>(.*?)</td>', r, re.S)] for r in re.findall(r'<tr><td>(.*?)</td></tr>', tab, re.S)]
rows = [re.findall(r'<td>(.*?)</td>', '<td>' + r + '</td>') for r in re.findall(r'<tr><td>(.*?)</td></tr>', tab, re.S)]
check(len(rows) == 12, '4.12 IP plan has 12 rows')
ifs = {}
for dev, ifc, addr, mask, netw, gw, _ in rows:
    i = ip.ip_interface(addr + '/' + mask)
    check(str(i.network) == netw, '4.12 %s %s %s/%s is in %s' % (dev, ifc, addr, mask, netw))
    check(i.ip not in (i.network.network_address, i.network.broadcast_address), '4.12 %s %s is not the network or broadcast address' % (dev, addr))
    ifs[(dev, ifc)] = i
    if gw != 'none':
        check(ip.ip_address(gw) in i.network and any(v.ip == ip.ip_address(gw) for (d, _), v in ifs.items() if d.endswith(('R1', 'R2', 'R3'))), '4.12 %s gateway %s is a router port in its network' % (dev, gw))
addrs = [str(v.ip) for v in ifs.values()]
check(len(addrs) == len(set(addrs)), '4.12 no duplicate addresses')
links = [(('Shop-R1', 'G0/2'), ('Branch-R2', 'G0/0')), (('Branch-R2', 'G0/2'), ('Packing-R3', 'G0/0'))]
for a, b in links:
    check(ifs[a].network == ifs[b].network and ifs[a].network.prefixlen == 30, '4.12 link %s %s - %s %s share %s' % (a + b + (ifs[a].network,)))
    check(len(list(ifs[a].network.hosts())) == 2, '4.12 a /30 has exactly 2 usable addresses')
check(not ip.ip_network('10.0.0.0/30').overlaps(ip.ip_network('10.0.0.4/30')), '4.12 the two /30 links do not overlap')
# networks of each router and RIP hop counts by breadth-first search over router adjacency
rnets = {}
for (d, _), i in ifs.items():
    if d.endswith(('R1', 'R2', 'R3')):
        rnets.setdefault(d, set()).add(i.network)
adj = {r: set() for r in rnets}
for r in rnets:
    for s in rnets:
        if r != s and rnets[r] & rnets[s]:
            adj[r].add(s)
def hops(src):
    dist = {src: 0}; q = deque([src])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if v not in dist:
                dist[v] = dist[u] + 1; q.append(v)
    best = {}
    for r, d in dist.items():
        for nw in rnets[r]:
            best[nw] = min(best.get(nw, 99), d)
    return best
for src, expect in [('Shop-R1', {'10.0.0.4/30': 1, '192.168.30.0/24': 1, '192.168.40.0/24': 2}),
                    ('Packing-R3', {'10.0.0.0/30': 1, '192.168.10.0/24': 2, '192.168.20.0/24': 2, '192.168.30.0/24': 1})]:
    h = hops(src)
    for nw, m in expect.items():
        check(h[ip.ip_network(nw)] == m, '4.12 RIP metric from %s to %s is %d hop(s)' % (src, nw, m))
        assert re.search(re.escape(nw) + r' \[120/%d\]' % m, p12), nw
        check(True, '4.12 page shows %s [120/%d]' % (nw, m))
    check(sum(1 for d in h.values() if d == 0) == len(rnets[src]), '4.12 %s: its own %d networks are connected (0 hops), so RIP adds only the others' % (src, len(rnets[src])))
# next hops
check(ifs[('Branch-R2', 'G0/0')].ip == ip.ip_address('10.0.0.2') and 'via 10.0.0.2' in p12, '4.12 Shop-R1 next hop is Branch-R2 10.0.0.2')
check(ifs[('Branch-R2', 'G0/2')].ip == ip.ip_address('10.0.0.5') and 'via 10.0.0.5' in p12, '4.12 Packing-R3 next hop is Branch-R2 10.0.0.5')
# TTL and tracert
routers_on_path = 3
check(128 - routers_on_path == 125 and 'TTL=125' in p12, '4.12 TTL across three routers: 128 - 3 = 125')
trace = ['192.168.10.1', '10.0.0.2', '10.0.0.6', '192.168.40.11']
expected_trace = [str(ifs[('Shop-R1', 'G0/0')].ip), str(ifs[('Branch-R2', 'G0/0')].ip), str(ifs[('Packing-R3', 'G0/0')].ip), str(ifs[('PackingPC', 'Fa0')].ip)]
check(trace == expected_trace, '4.12 tracert hops are the router ports facing Counter1: ' + ', '.join(trace))
check(all(t in p12 for t in trace), '4.12 page lists every tracert hop')
# the network commands cover every directly connected network of each router (classful)
def classful(nw):
    a = nw.network_address
    first = int(str(a).split('.')[0])
    return ip.ip_network(str(a) + ('/8' if first < 128 else '/16' if first < 192 else '/24'), strict=False)
need = {r: sorted({str(classful(nw).network_address) for nw in nets}) for r, nets in rnets.items()}
check(need == {'Shop-R1': ['10.0.0.0', '192.168.10.0', '192.168.20.0'], 'Branch-R2': ['10.0.0.0', '192.168.30.0'], 'Packing-R3': ['10.0.0.0', '192.168.40.0']}, '4.12 RIP network commands per router: ' + str(need))
for r, nets in need.items():
    for nw in nets:
        check('network ' + nw in p12, '4.12 page types network %s (for %s)' % (nw, r))
print('All %d checks passed.' % n)
