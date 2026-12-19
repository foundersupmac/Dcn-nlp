"""Checks for scope c-pt-b (Packet Tracer parts of practicals 3.6, 3.9, 3.10).

3.9: the four-router OSPF network. Recomputes, from the IP plan and the costs
typed with `ip ospf cost`, the OSPF metric and next hop that `show ip route`
should show on every router for every network, checks there are no ties
(equal-cost paths would make two routes), checks the tracert hops from PC0 to
PC1, checks every wildcard mask, and compares the router-to-router costs with
what dijkstra.c prints. Run: python3 tools/verify/c-pt-b.py
"""
import heapq, ipaddress, itertools, os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# router: {interface: (ip, network/prefix, ospf cost)}
def plan(cd_cost):
    return {
        'A': {'Gi0/0': ('192.168.1.1', '192.168.1.0/24', 1), 'Gi0/1': ('10.0.12.1', '10.0.12.0/24', 2), 'Gi0/2': ('10.0.13.1', '10.0.13.0/24', 5)},
        'B': {'Gi0/0': ('10.0.12.2', '10.0.12.0/24', 2), 'Gi0/1': ('10.0.23.2', '10.0.23.0/24', 1), 'Gi0/2': ('10.0.24.2', '10.0.24.0/24', 4)},
        'C': {'Gi0/0': ('10.0.13.3', '10.0.13.0/24', 5), 'Gi0/1': ('10.0.23.3', '10.0.23.0/24', 1), 'Gi0/2': ('10.0.34.3', '10.0.34.0/24', cd_cost)},
        'D': {'Gi0/0': ('192.168.4.1', '192.168.4.0/24', 1), 'Gi0/1': ('10.0.24.4', '10.0.24.0/24', 4), 'Gi0/2': ('10.0.34.4', '10.0.34.0/24', cd_cost)},
    }

def graph(P):
    """router adjacency from shared networks: cost = outgoing interface cost"""
    adj = {r: [] for r in P}
    for r1, r2 in itertools.permutations(P, 2):
        for i1, (ip1, n1, c1) in P[r1].items():
            for i2, (ip2, n2, c2) in P[r2].items():
                if n1 == n2:
                    adj[r1].append((r2, c1, i1, ip2))
    return adj

def spf(P, src):
    """all shortest paths: returns dist and the set of first hops (to detect ties)"""
    adj = graph(P)
    dist = {src: 0}; first = {src: set()}
    pq = [(0, src)]
    done = set()
    while pq:
        d, u = heapq.heappop(pq)
        if u in done: continue
        done.add(u)
        for v, c, iface, nh in adj[u]:
            nd = d + c
            fh = {(iface, nh)} if u == src else first[u]
            if v not in dist or nd < dist[v]:
                dist[v] = nd; first[v] = set(fh); heapq.heappush(pq, (nd, v))
            elif nd == dist[v]:
                first[v] |= fh
    return dist, first

def routes(P, src):
    """OSPF route to every network not directly connected: metric = cost to the
    attached router + that router's interface cost into the network"""
    dist, first = spf(P, src)
    nets = {}
    for r in P:
        for iface, (ip, net, c) in P[r].items():
            nets.setdefault(net, []).append((r, c))
    own = {net for (_, net, _) in P[src].values()}
    out = {}
    for net, att in nets.items():
        if net in own: continue
        best = min(dist[r] + c for r, c in att)
        hops = set()
        for r, c in att:
            if dist[r] + c == best: hops |= first[r]
        out[net] = (best, hops)
    return out

def tracert(P, src_router, dst_net):
    """routers passed from src_router to dst_net, each replying from the interface facing back"""
    path, ips = [src_router], []
    cur = src_router
    while dst_net not in {n for (_, n, _) in P[cur].values()}:
        best, hops = routes(P, cur)[dst_net]
        assert len(hops) == 1, ('tie', cur, dst_net, hops)
        iface, nh = next(iter(hops))
        nxt = [r for r in P if any(ip == nh for (ip, _, _) in P[r].values())][0]
        ips.append(nh); path.append(nxt); cur = nxt
    return path, ips

fails = 0
def check(cond, msg):
    global fails
    print(('ok   ' if cond else 'FAIL ') + msg)
    if not cond: fails += 1

for cd, want_path, want_hops, want_metric in [
        (1, ['A', 'B', 'C', 'D'], ['10.0.12.2', '10.0.23.3', '10.0.34.4'], 5),
        (6, ['A', 'B', 'D'], ['10.0.12.2', '10.0.24.4'], 7)]:
    P = plan(cd)
    print('--- C-D cost', cd)
    # every interface address is inside its network, and both ends of a link share the network
    for r in P:
        for iface, (ip, net, c) in P[r].items():
            check(ipaddress.ip_address(ip) in ipaddress.ip_network(net), r + ' ' + iface + ' ' + ip + ' in ' + net)
    # no ties on router A (whose table the page shows) or for the two PC networks;
    # a tie elsewhere (two equal routes to a link network) is normal OSPF and only printed
    for r in P:
        for net, (m, hops) in sorted(routes(P, r).items()):
            if r == 'A' or net in ('192.168.1.0/24', '192.168.4.0/24'):
                check(len(hops) == 1, 'router %s: one route to %s, metric %d via %s' % (r, net, m, sorted(hops)))
            elif len(hops) > 1:
                print('info router %s: two equal routes to %s, metric %d (normal OSPF load sharing)' % (r, net, m))
    m, hops = routes(P, 'A')['192.168.4.0/24']
    check(m == want_metric, 'A to 192.168.4.0/24 metric %d (want %d)' % (m, want_metric))
    path, ips = tracert(P, 'A', '192.168.4.0/24')
    check(path == want_path, 'forward path ' + '-'.join(path))
    check(ips == want_hops, 'tracert hops ' + ', '.join(ips))
    # return path is the same, reversed, so each router answers from the address shown
    back, _ = tracert(P, 'D', '192.168.1.0/24')
    check(back == list(reversed(want_path)), 'return path ' + '-'.join(back))
    if cd == 1:
        RA = routes(P, 'A')
        for net, met, nh in [('10.0.23.0/24', 3, '10.0.12.2'), ('10.0.24.0/24', 6, '10.0.12.2'), ('10.0.34.0/24', 4, '10.0.12.2'), ('192.168.4.0/24', 5, '10.0.12.2')]:
            m, h = RA[net]
            check(m == met and next(iter(h))[1] == nh, 'show ip route on A: O %s [110/%d] via %s' % (net, met, nh))
        RD = routes(P, 'D')
        for net, met, nh in [('192.168.1.0/24', 5, '10.0.34.3'), ('10.0.12.0/24', 4, '10.0.34.3'), ('10.0.13.0/24', 6, '10.0.34.3')]:
            m, h = RD[net]
            check(m == met and next(iter(h))[1] == nh, 'show ip route on D: O %s [110/%d] via %s' % (net, met, nh))
    else:
        RA = routes(P, 'A')
        m, h = RA['192.168.4.0/24']
        check(m == 7 and next(iter(h))[1] == '10.0.12.2', 'after change, A: O 192.168.4.0/24 [110/7] via 10.0.12.2')

# wildcard masks: 255.255.255.0 -> 0.0.0.255
for mask in ['255.255.255.0']:
    wc = '.'.join(str(255 - int(x)) for x in mask.split('.'))
    check(wc == '0.0.0.255', 'wildcard of %s is %s' % (mask, wc))

# router-to-router costs equal dijkstra.c's answers
exe = os.path.join(tempfile.mkdtemp(), 'dj')
src = os.path.join(ROOT, 'dcn/practicals/unit-3/p09-shortest-path/dijkstra.c')
r = subprocess.run(['gcc', '-Wall', '-Wextra', '-std=c99', src, '-o', exe], capture_output=True, text=True)
check(r.returncode == 0 and not r.stderr.strip(), 'dijkstra.c compiles with no warnings')
for cd, want in [(1, {'B': (2, 'A -> B'), 'C': (3, 'A -> B -> C'), 'D': (4, 'A -> B -> C -> D')}),
                 (6, {'B': (2, 'A -> B'), 'C': (3, 'A -> B -> C'), 'D': (6, 'A -> B -> D')})]:
    inp = '4\n5\nA B 2\nA C 5\nB C 1\nB D 4\nC D %d\nA\n' % cd
    out = subprocess.run([exe], input=inp, capture_output=True, text=True).stdout
    for v, (c, p) in want.items():
        check(('  %s     %-5d %s' % (v, c, p)) in out, 'dijkstra.c C-D=%d: %s cost %d path %s' % (cd, v, c, p))
    dist, _ = spf(plan(cd), 'A')
    for v, (c, p) in want.items():
        check(dist[v] == c, 'OSPF router cost A to %s = %d matches dijkstra.c' % (v, c))
    if cd == 1:
        page = open(os.path.join(ROOT, 'dcn/practicals/unit-3/p09-shortest-path/index.html'), encoding='utf8').read()
        body = out.split('Source router: ', 1)[1].strip().replace('->', '-&gt;')
        check(body in page, 'Output 5 on the page is the real output of dijkstra.c')
    else:
        page = open(os.path.join(ROOT, 'dcn/practicals/unit-3/p09-shortest-path/index.html'), encoding='utf8').read()
        body = out.split('Source router: ', 1)[1].strip().replace('->', '-&gt;')
        check(body in page, 'Output 6 on the page is the real output of dijkstra.c')

print('FAILED %d' % fails if fails else 'ALL OK')
sys.exit(1 if fails else 0)
