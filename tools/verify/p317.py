"""Verify the facts and numbers on practical 3.17 (Packet Tracer), scope p317.
Independent Spanning Tree (IEEE 802.1D) calculation for the ring and mesh of four 2960 switches,
the full-mesh link counts, every picture's JSON, and the viva file against the page.
Run: python3 tools/verify/p317.py"""
import json, os, re, itertools

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')) + '/'
PAGE = ROOT + 'dcn/practicals/unit-3/p17-packet-tracer/index.html'
VIVA = ROOT + 'question-banks/src/viva/dcn/3.17.md'
html = open(PAGE, encoding='utf8').read()

# ---------- Spanning Tree, written separately from page.js ----------
RING = [(0, 23, 1, 24), (1, 23, 2, 24), (2, 23, 3, 24), (3, 23, 0, 24)]
MESH = RING + [(0, 22, 2, 22), (1, 22, 3, 22)]
COST = 19  # FastEthernet, short-mode STP cost

def stp(links, down=()):
    up = [l for i, l in enumerate(links) if i not in down]
    adj = {s: [] for s in range(4)}
    for a, pa, b, pb in up:
        adj[a].append((b, pa, pb)); adj[b].append((a, pb, pa))
    # groups and roots (lowest bridge ID per group)
    root_of, seen = {}, set()
    for s in range(4):
        if s in seen: continue
        grp, todo = {s}, [s]
        while todo:
            x = todo.pop()
            for y, _, _ in adj[x]:
                if y not in grp: grp.add(y); todo.append(y)
        seen |= grp
        for g in grp: root_of[g] = min(grp)
    # root path cost by breadth-first search (all links cost the same)
    cost = {}
    for r in set(root_of.values()):
        cost[r] = 0; frontier = [r]
        while frontier:
            nxt = []
            for x in frontier:
                for y, _, _ in adj[x]:
                    if y not in cost: cost[y] = cost[x] + COST; nxt.append(y)
            frontier = nxt
    # root port: lowest (cost via neighbour, neighbour bridge ID, neighbour port, own port)
    rp = {}
    for s in range(4):
        if root_of[s] == s: continue
        rp[s] = min(((cost[y] + COST, y, theirs, mine) for y, mine, theirs in adj[s]))[3]
    roles = {}
    for a, pa, b, pb in up:
        a_des = (cost[a], a, pa) < (cost[b], b, pb)
        for s, p, des in ((a, pa, a_des), (b, pb, not a_des)):
            roles[(s, p)] = 'Desg' if des else ('Root' if rp.get(s) == p else 'Altn')
    blocked = sorted('Switch%d Fa0/%d' % k for k, v in roles.items() if v == 'Altn')
    carrying = sum(1 for a, pa, b, pb in up if roles[(a, pa)] != 'Altn' and roles[(b, pb)] != 'Altn')
    return sorted(set(root_of.values())), cost, blocked, carrying

def check(name, got, want):
    assert got == want, '%s: got %r, want %r' % (name, got, want)
    print('ok  %-48s %s' % (name, got))

r = stp(RING)
check('ring: root', r[0], [0])
check('ring: root path costs', [r[1][s] for s in range(4)], [0, 19, 38, 19])
check('ring: blocked port (page drawing, explorer)', r[2], ['Switch2 Fa0/23'])
check('ring: links carrying traffic', r[3], 3)
m = stp(MESH)
check('mesh: blocked ends', m[2], sorted(['Switch2 Fa0/24', 'Switch3 Fa0/24', 'Switch3 Fa0/22']))
check('mesh: links carrying traffic', m[3], 3)
check('ring with Switch0-Switch1 shut: blocked', stp(RING, {0})[2], [])
check('ring with Switch0-Switch1 shut: costs', [stp(RING, {0})[1][s] for s in range(4)], [0, 57, 38, 19])
check('ring with the blocked link shut: blocked', stp(RING, {2})[2], [])
check('ring cut twice: groups', stp(RING, {0, 2})[0], [0, 1])
check('mesh without Switch0-Switch2: blocked', stp(MESH, {4})[2], sorted(['Switch2 Fa0/23', 'Switch3 Fa0/22']))
# every subset of shut links: a connected group of k switches uses k - 1 links
for k in range(len(MESH) + 1):
    for down in itertools.combinations(range(len(MESH)), k):
        roots, cost, blocked, carrying = stp(MESH, set(down))
        assert carrying == 4 - len(roots), down
        assert len(MESH) - len(down) - carrying == len(blocked), down
print('ok  all 64 shut-link patterns of the mesh: carrying = switches - groups')

# ---------- full mesh numbers ----------
mesh_links = lambda n: n * (n - 1) // 2
check('full mesh of 4: links', mesh_links(4), 6)
check('full mesh of 10: links', mesh_links(10), 45)
check('full mesh of 10: blocked links (45 - 9)', mesh_links(10) - 9, 36)
assert '4 × 3 / 2 = 6' in html and '10 × 9 / 2 = 45' in html and '36 links are blocked' in html

# ---------- the pictures on the page ----------
shots = re.findall(r'<figure class="shot"><script type="application/json">(.*?)</script>', html, re.S)
for i, s in enumerate(shots):
    j = json.loads(s)
    t = j if j.get('kind') == 'topo' else j.get('topo')
    if j.get('models'): assert 'Automatic' not in j['models'], i
print('ok  %d pictures parse as JSON, none shows the Automatic cable' % len(shots))
# the mesh and ring drawings agree with the calculation
def amber(t):
    out = []
    for l in t['links']:
        if l.get('la') == 'block': out.append(l['a'] + ' ' + l['pa'])
        if l.get('lb') == 'block': out.append(l['b'] + ' ' + l['pb'])
    return sorted(out)
topos = [json.loads(s) for s in shots]
topos = [j for j in topos if j.get('kind') == 'topo']
mesh_fig = [j for j in topos if sum(1 for l in j['links'] if l['kind'] == 'cross') == 6]
ring_fig = [j for j in topos if sum(1 for l in j['links'] if l['kind'] == 'cross') == 4 and not any(l.get('cut') for l in j['links'])]
check('mesh drawing amber ends', amber(mesh_fig[0]), m[2])
check('ring drawing amber end', amber(ring_fig[0]), r[2])

# ---------- the sample show spanning-tree on the page ----------
assert 'Fa0/23           Altn BLK 19        128.23   P2p' in html and 'Cost        38' in html
print('ok  sample show spanning-tree matches Switch2 (cost 38, Fa0/23 Altn BLK)')

# ---------- viva file = page ----------
page_q = re.findall(r'<span class="mk">Viva Q\d+</span><p>(.*?)</p>', html)
md = open(VIVA, encoding='utf8').read()
md_q = re.findall(r'^\*\*Q\d+\.\*\* (.+)$', md, re.M)
check('viva questions on page', len(page_q), 12)
assert page_q == md_q, 'viva file differs from page'
assert md.count('::: answer') == 12
print('ok  viva file matches the page')
print('ALL CHECKS PASSED')
