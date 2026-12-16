/* L13 Routing: intro scene, Dijkstra scene, distance vector scene,
   multicast copies lab, Dijkstra stepper lab, count-to-infinity lab */
(function () {
  const { svg, $, $$, seg, Stepper } = window.Cls;

  /* ---------- the five-router map ---------- */
  const NODES = { A: [40, 190, 'Surat'], B: [118, 92, 'Bharuch'], C: [196, 190, 'Vadodara'], D: [262, 82, 'Anand'], E: [330, 168, 'Ahmedabad'] };
  const NAMES = Object.keys(NODES);
  const BASE = [['A', 'B', 2], ['A', 'C', 5], ['B', 'C', 1], ['B', 'D', 4], ['C', 'D', 1], ['C', 'E', 3], ['D', 'E', 1]];
  const ek = (u, v) => (u < v ? u + v : v + u);
  const fmt = v => (v === Infinity ? '∞' : String(v));

  function makeMap(SV, nodes, edges) {
    const E = {}, N = {};
    edges.forEach(([u, v, c]) => {
      const a = nodes[u], b = nodes[v], k = ek(u, v);
      const ln = svg('line', { class: 'link', x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, SV);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      const bg = svg('circle', { class: 'costbg', cx: mx, cy: my, r: 9 }, SV);
      const ct = svg('text', { class: 'cost', x: mx, y: my + 3.5, 'text-anchor': 'middle' }, SV);
      ct.textContent = c;
      const tg = svg('text', { class: 'etag', x: mx + nx * 19, y: my + ny * 19 + 4, 'text-anchor': 'middle' }, SV);
      E[k] = { ln, bg, ct, tg, c };
    });
    Object.keys(nodes).forEach(n => {
      const [x, y, city] = nodes[n];
      const g = svg('g', { 'data-n': n }, SV);
      svg('circle', { class: 'n-body', cx: x, cy: y, r: 16 }, g);
      const t = svg('text', { class: 'n-label', x: x, y: y + 4, 'text-anchor': 'middle', style: 'font-weight:700;font-size:13px' }, g);
      t.textContent = n;
      if (city) { const c = svg('text', { class: 'n-small', x: x, y: y + 29, 'text-anchor': 'middle' }, g); c.textContent = city; }
      const tag = svg('text', { class: 'ntag', x: x, y: y - 22, 'text-anchor': 'middle' }, g);
      N[n] = { g, tag };
    });
    function render(st) {
      st = st || {};
      Object.keys(E).forEach(k => {
        const cls = (st.cls && st.cls[k]) || '';
        E[k].ln.setAttribute('class', 'link ' + cls.replace('faint', 'n-dim'));
        E[k].tg.textContent = (st.etag && st.etag[k] !== undefined) ? st.etag[k] : '';
        const faint = cls.indexOf('faint') >= 0;
        E[k].bg.classList.toggle('n-dim', faint); E[k].ct.classList.toggle('n-dim', faint);
      });
      Object.keys(N).forEach(n => {
        const s = (st.node && st.node[n]) || '';
        N[n].g.setAttribute('class', s ? 'n-' + s : '');
        N[n].tag.textContent = (st.ntag && st.ntag[n] !== undefined) ? st.ntag[n] : '';
      });
    }
    function setCosts(list) { list.forEach(([u, v, c]) => { const e = E[ek(u, v)]; e.c = c; e.ct.textContent = c; }); }
    return { render, setCosts, N, E };
  }

  /* ---------- Dijkstra with a full trace (ties go to the earlier name) ---------- */
  function dijkstra(edges, src, names) {
    const adj = {}; names.forEach(n => { adj[n] = {}; });
    edges.forEach(([u, v, c]) => { adj[u][v] = c; adj[v][u] = c; });
    const d = {}, via = {};
    names.forEach(n => { d[n] = Infinity; via[n] = null; });
    d[src] = 0;
    const fixed = [];
    const snap = (cur, changed) => ({ fixed: fixed.slice(), d: Object.assign({}, d), via: Object.assign({}, via), cur, changed });
    const trace = [snap(null, [])];
    while (fixed.length < names.length) {
      let u = null;
      names.forEach(n => { if (!fixed.includes(n) && (u === null || d[n] < d[u])) u = n; });
      fixed.push(u);
      const changed = [];
      Object.keys(adj[u]).sort().forEach(v => {
        if (!fixed.includes(v) && d[u] + adj[u][v] < d[v]) { d[v] = d[u] + adj[u][v]; via[v] = u; changed.push(v); }
      });
      trace.push(snap(u, changed));
    }
    return trace;
  }
  const nextHop = (via, src, dst) => { let x = dst; while (via[x] && via[x] !== src) x = via[x]; return via[x] === src ? x : '-'; };

  function dijState(t, src, extra) {
    const st = { cls: {}, node: {}, ntag: {} };
    NAMES.forEach(n => {
      st.ntag[n] = fmt(t.d[n]);
      if (t.fixed.includes(n)) st.node[n] = 'good';
      if (n === t.cur) st.node[n] = 'on';
      if (t.via[n] && t.fixed.includes(n)) st.cls[ek(n, t.via[n])] = 'good';
    });
    if (t.cur) t.changed.forEach(v => { st.cls[ek(t.cur, v)] = 'hot'; });
    return Object.assign(st, extra || {});
  }
  function dijTable(t, names) {
    const cell = n => {
      const c = t.fixed.includes(n) ? 'fx' : (t.changed.includes(n) ? 'ch' : '');
      return '<td class="' + c + '">' + fmt(t.d[n]) + '</td>';
    };
    return '<table class="mtab"><tr><th>Router</th>' + names.map(n => '<th>' + n + '</th>').join('') + '</tr>' +
      '<tr><th>Cost</th>' + names.map(cell).join('') + '</tr>' +
      '<tr><th>Via</th>' + names.map(n => '<td>' + (t.via[n] || '-') + '</td>').join('') + '</tr></table>';
  }
  const keyHTML = list => (list || []).map(([c, t, dash]) => c
    ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
    : '<span><b>' + t + '</b></span>').join('');

  /* ---------- flooding per hop (no duplicate check) ---------- */
  function floodHops(edges, src, hops) {
    const adj = {}; NAMES.forEach(n => { adj[n] = []; });
    edges.forEach(([u, v]) => { adj[u].push(v); adj[v].push(u); });
    let copies = [[src, null]];
    const out = [];
    for (let h = 1; h <= hops; h++) {
      const per = {}; const next = [];
      copies.forEach(([n, from]) => adj[n].forEach(m => { if (m !== from) { next.push([m, n]); per[ek(n, m)] = (per[ek(n, m)] || 0) + 1; } }));
      out.push({ total: next.length, per });
      copies = next;
    }
    return out;
  }

  /* ================= Scene 1: what routing is ================= */
  const map1 = makeMap($('#net1'), NODES, BASE);
  const fl = floodHops(BASE, 'A', 3);
  const tagOf = per => { const o = {}; Object.keys(per).forEach(k => { o[k] = '×' + per[k]; }); return o; };
  const clsOf = (per, c) => { const o = {}; Object.keys(per).forEach(k => { o[k] = c; }); return o; };
  const hop12cls = Object.assign({}, clsOf(fl[1].per, 'w3'), clsOf(fl[0].per, 'w2'));
  const hop12tag = {}; Object.keys(fl[1].per).forEach(k => { hop12tag[k] = 'h2 ×' + fl[1].per[k]; });
  Object.keys(fl[0].per).forEach(k => { hop12tag[k] = (hop12tag[k] ? hop12tag[k] + ' ' : '') + 'h1 ×' + fl[0].per[k]; });
  const BEST = { AB: 'good', BC: 'good', CD: 'good', DE: 'good' };
  const TWO = { AC: 'w2', CE: 'w2', AB: 'w3', BD: 'w3', DE: 'w3' };
  const S1 = [
    { st: {}, key: [['wbase', 'Grey line: a link; the number on it is its cost']], count: 'Routers <b>5</b> · links <b>7</b>' },
    { st: { cls: TWO }, key: [['w2', 'Orange: path A-C-E, cost 8'], ['w3', 'Purple: path A-B-D-E, cost 7']], count: 'Two paths: <b>8</b> and <b>7</b>' },
    { st: { cls: TWO, node: { A: 'on', E: 'on' } }, key: [['w2', 'Orange: A-C-E, cost 8'], ['w3', 'Purple: A-B-D-E, cost 7']], count: 'Cheapest A to E: <b>?</b>' },
    { st: { cls: BEST, node: { A: 'on', E: 'on' }, ntag: { A: '0', E: '5' } }, key: [['ok', 'Green: the least-cost path A-B-C-D-E, cost 5']], count: 'Least cost A to E: <b style="color:var(--ok)">5</b>' },
    { st: { cls: { AB: 'good', BC: 'good', CD: 'hot', DE: 'hot' }, node: { C: 'on', E: 'on' }, ntag: { C: '2 to E' } }, key: [['ok', 'Green: start of the best path A to E'], ['signal', 'Blue: its part C-D-E, also the best path C to E (cost 2)']], count: 'Optimality: piece of best = best' },
    { st: { cls: { AB: 'w1', BC: 'w1', CD: 'w1', DE: 'w1', AC: 'faint', BD: 'faint', CE: 'faint' }, node: { C: 'on' }, ntag: { A: '3', B: '1', C: '0', D: '1', E: '2' } }, key: [['w1', 'Blue: sink tree, the best path from each router to C'], ['', 'Number above a router: its cost to C']], count: 'Sink tree to <b>C</b>' },
    { st: { cls: hop12cls, etag: hop12tag, node: { A: 'on' } }, key: [['w2', 'Orange: hop 1, ' + fl[0].total + ' copies'], ['w3', 'Purple: hop 2, ' + fl[1].total + ' copies'], ['', 'h1 ×1 means one copy on that link at hop 1']], count: 'Copies so far: <b>' + (fl[0].total + fl[1].total) + '</b>' },
    { st: { cls: hop12cls, etag: hop12tag, node: { A: 'on' } }, key: [['w2', 'Orange: hop 1, ' + fl[0].total + ' copies'], ['w3', 'Purple: hop 2, ' + fl[1].total + ' copies']], count: 'With hop 3 the total is <b>?</b>' },
    { st: { cls: clsOf(fl[2].per, 'w4'), etag: tagOf(fl[2].per), node: { A: 'on' } }, key: [['w4', 'Pink: hop 3, ' + fl[2].total + ' copies (count on each link)'], ['', 'Total: ' + fl[0].total + ' + ' + fl[1].total + ' + ' + fl[2].total + ' = ' + (fl[0].total + fl[1].total + fl[2].total)]], count: 'Transmissions: <b>' + (fl[0].total + fl[1].total + fl[2].total) + '</b>' },
    { st: { cls: { AB: 'w1', AC: 'w1', BC: 'w1', BD: 'w1', CD: 'w1', CE: 'w1', DE: 'w1' } }, key: [['w1', 'Blue: links whose cost an adaptive algorithm keeps measuring']], count: 'Static or adaptive?' }
  ];
  Path.scrolly($('#intro-scrolly'), i => {
    const s = S1[i] || S1[0];
    map1.render(s.st);
    $('#net1-key').innerHTML = keyHTML(s.key);
    $('#net1-count').innerHTML = s.count;
  });

  /* ================= Scene 2: Dijkstra from A ================= */
  const map2 = makeMap($('#net2'), NODES, BASE);
  const TR = dijkstra(BASE, 'A', NAMES);
  const dkey = [['ok', 'Green: fixed router, and the tree link that reached it'], ['signal', 'Blue: links just checked from the router being fixed']];
  /* scene step -> trace index */
  const S2 = [
    { t: 0, count: 'Fixed: <b>none</b>' },
    { t: 1, count: 'Fixed: <b>A</b>' },
    { t: 1, count: 'Next to fix: <b>?</b>' },
    { t: 2, count: 'Fixed: <b>A B</b>' },
    { t: 3, count: 'Fixed: <b>A B C</b>' },
    { t: 3, count: 'E final cost: <b>?</b>' },
    { t: 4, count: 'Fixed: <b>A B C D</b>' },
    { t: 5, count: 'Done: <b style="color:var(--ok)">B 2 · C 3 · D 4 · E 5</b>' },
    { lsp: true, count: 'C floods its LSP' }
  ];
  Path.scrolly($('#dij-scrolly'), i => {
    const s = S2[i] || S2[0];
    if (s.lsp) {
      map2.render({ cls: { AC: 'w1', BC: 'w1', CD: 'w1', CE: 'w1', AB: 'faint', BD: 'faint', DE: 'faint' }, node: { C: 'on' }, ntag: { C: 'LSP' }, etag: { AC: 'A 5', BC: 'B 1', CD: 'D 1', CE: 'E 3' } });
      $('#dij-tab').innerHTML = '<table class="mtab"><tr><th>LSP from</th><th>Seq</th><th>Age</th><th>Neighbours and costs</th></tr><tr><td>C</td><td>7</td><td>60</td><td>A 5 · B 1 · D 1 · E 3</td></tr></table>';
      $('#net2-key').innerHTML = keyHTML([['w1', "Blue: C's own links, the only facts C puts in its LSP"]]);
    } else {
      const t = TR[s.t];
      const done = s.t === TR.length - 1;
      map2.render(dijState(t, 'A'));
      $('#dij-tab').innerHTML = dijTable(t, NAMES);
      $('#net2-key').innerHTML = keyHTML(done ? [['ok', 'Green: the shortest path tree from A']] : dkey.concat([['', 'Orange cell: cost just lowered']]));
    }
    $('#net2-count').innerHTML = s.count;
  });

  /* ================= Distance vector on a line ================= */
  /* rows[0] = costs to A of B..E before the break; each next row is one exchange */
  function dvRounds(mode, INF, maxr) {
    let d = [0, 1, 2, 3, 4];
    let via = [null, 0, 1, 2, 3];
    const rows = [d.slice(1)];
    for (let r = 0; r < (maxr || 200); r++) {
      const nd = d.slice(), nv = via.slice();
      for (let i = 1; i <= 4; i++) {
        let best = INF, bv = null;
        [i - 1, i + 1].forEach(j => {
          if (j < 1 || j > 4) return; /* j = 0 is A, whose link to B is broken */
          if (mode === 'split' && via[j] === i) return;
          const c = Math.min(INF, 1 + d[j]);
          if (c < best) { best = c; bv = j; }
        });
        nd[i] = best; nv[i] = best < INF ? bv : null;
      }
      d = nd; via = nv;
      rows.push(d.slice(1));
      if (d.slice(1).every(x => x >= INF)) break;
    }
    return rows;
  }
  const LN = { A: [40, 48, ''], B: [112, 48, ''], C: [185, 48, ''], D: [258, 48, ''], E: [330, 48, ''] };
  const LE = [['A', 'B', 1], ['B', 'C', 1], ['C', 'D', 1], ['D', 'E', 1]];
  const SV3 = $('#net3');
  const map3 = makeMap(SV3, LN, LE);
  const big = {};
  ['A', 'B', 'C', 'D', 'E'].forEach(n => {
    big[n] = svg('text', { class: 'ntag', x: LN[n][0], y: 104, 'text-anchor': 'middle', style: 'font-size:18px' }, SV3);
  });
  svg('text', { class: 'n-small', x: 6, y: 124 }, SV3).textContent = 'Big number: cost to reach A';
  const show = (vals, st) => {
    map3.render(st);
    ['A', 'B', 'C', 'D', 'E'].forEach((n, i) => { big[n].textContent = vals[i]; });
  };
  const rowsTable = (rows, labels, INF) => {
    let h = '<table class="mtab"><tr><th>Exchange</th><th>B</th><th>C</th><th>D</th><th>E</th></tr>';
    rows.forEach((r, i) => {
      const prev = rows[i - 1];
      h += '<tr><th>' + labels[i] + '</th>' + r.map((v, j) => {
        const c = v >= INF ? 'bad' : (prev && prev[j] !== v ? 'ch' : '');
        return '<td class="' + c + '">' + (v >= INF ? '∞' : v) + '</td>';
      }).join('') + '</tr>';
    });
    return h + '</table>';
  };
  const PLAIN = dvRounds('plain', 16), SPLIT = dvRounds('split', 16);
  const I = Infinity;
  const brokenSt = extra => Object.assign({ cls: { AB: 'dead', BC: 'w1', CD: 'w1', DE: 'w1' }, node: { A: 'off' } }, extra || {});
  const S3 = [
    { vals: ['', '∞', '∞', '∞', '∞'], st: { node: { A: 'dim' } }, tab: rowsTable([[I, I, I, I]], ['start'], 16), key: [['wbase', 'Grey: link of cost 1'], ['', 'A is switched off']], count: 'Everyone: <b>∞</b>' },
    { vals: ['0', '1', '∞', '∞', '∞'], st: { cls: { AB: 'hot' }, node: { A: 'on', B: 'on' } }, tab: rowsTable([[I, I, I, I], [1, I, I, I]], ['start', '1'], 16), key: [['signal', 'Blue: a vector being sent']], count: 'Exchange <b>1</b>: B = 1' },
    { vals: ['0', '1', '2', '3', '4'], st: { cls: { AB: 'w1', BC: 'w1', CD: 'w1', DE: 'w1' } }, tab: rowsTable([[1, I, I, I], [1, 2, I, I], [1, 2, 3, I], [1, 2, 3, 4]], ['1', '2', '3', '4'], 16), key: [['w1', 'Blue: vectors passed one hop per exchange']], count: 'Good news: <b>4</b> exchanges' },
    { vals: ['0', '1', '2', '3', '4'], st: { cls: { AB: 'hot', BC: 'hot' }, node: { B: 'on' }, etag: { AB: 'A says 0', BC: 'C says 2' } }, tab: rowsTable([[1, 2, 3, 4]], ['now'], 16), key: [['signal', "Blue: the two vectors B compares"]], count: 'B: min(1+0, 1+2) = <b>1</b>' },
    { vals: ['', '?', '2', '3', '4'], st: brokenSt({ node: { A: 'off', B: 'on' } }), tab: rowsTable([[1, 2, 3, 4]], ['before'], 16), key: [['bad', 'Red dashed: the broken A-B link', 1], ['w1', 'Blue: links still working']], count: 'Link A-B breaks: B = <b>?</b>' },
    { vals: ['', '3', '2', '3', '4'], st: brokenSt({ etag: { BC: 'C says 2' }, node: { A: 'off', B: 'on' } }), tab: rowsTable(PLAIN.slice(0, 2), ['before', '1'], 16), key: [['bad', 'Red dashed: broken link', 1], ['', 'Orange cell: a cost that just changed']], count: 'Exchange 1: <b>3 2 3 4</b>' },
    { vals: ['', '5', '6', '5', '6'], st: brokenSt(), tab: rowsTable(PLAIN.slice(0, 5), ['before', '1', '2', '3', '4'], 16), key: [['bad', 'Red dashed: broken link', 1], ['', 'Costs climb by 2 every two exchanges']], count: 'Exchange 4: <b>5 6 5 6</b>' },
    { vals: ['', '∞', '∞', '∞', '∞'], st: brokenSt(), tab: rowsTable(PLAIN.slice(-4), [PLAIN.length - 4, PLAIN.length - 3, PLAIN.length - 2, PLAIN.length - 1].map(String), 16), key: [['bad', 'Red dashed: broken link; red cell = 16 = ∞ (unreachable)', 1]], count: 'All ∞ after <b>' + (PLAIN.length - 1) + '</b> exchanges' },
    { vals: ['', '∞', '∞', '∞', '∞'], st: brokenSt(), tab: rowsTable(SPLIT, SPLIT.map((_, i) => i ? String(i) : 'before'), 16), key: [['bad', 'Red dashed: broken link', 1], ['w1', 'Blue: links that now carry the bad news']], count: 'Split horizon: <b>' + (SPLIT.length - 1) + '</b> exchanges' }
  ];
  Path.scrolly($('#dv-scrolly'), i => {
    const s = S3[i] || S3[0];
    show(s.vals, s.st);
    $('#dv-tab').innerHTML = s.tab;
    $('#net3-key').innerHTML = keyHTML(s.key);
    $('#net3-count').innerHTML = s.count;
  });

  /* ================= Lab: multicast copies ================= */
  const MN = { S: [36, 110, 'Surat (source)'], R1: [120, 52, 'Bharuch'], R2: [206, 52, 'Vadodara'], R3: [300, 52, 'Ahmedabad'], R4: [120, 166, 'Mumbai'], R5: [222, 166, 'Pune'] };
  const PARENT = { R1: 'S', R2: 'R1', R3: 'R2', R4: 'S', R5: 'R4' };
  const ME = [['S', 'R1'], ['R1', 'R2'], ['R2', 'R3'], ['S', 'R4'], ['R4', 'R5']];
  const SVM = $('#mc-svg');
  const mE = {}, mN = {};
  const mk = (u, v) => u + '-' + v;
  ME.forEach(([u, v]) => {
    const a = MN[u], b = MN[v];
    const ln = svg('line', { class: 'link', x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, SVM);
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const bg = svg('circle', { class: 'costbg', cx: mx, cy: my, r: 10 }, SVM);
    const t = svg('text', { class: 'cost', x: mx, y: my + 3.5, 'text-anchor': 'middle' }, SVM);
    mE[mk(u, v)] = { ln, bg, t };
  });
  Object.keys(MN).forEach(n => {
    const [x, y, nm] = MN[n];
    const g = svg('g', { class: n === 'S' ? '' : 'node-btn', 'data-r': n }, SVM);
    svg('rect', { class: 'n-body', x: x - 18, y: y - 13, width: 36, height: 26, rx: 8 }, g);
    svg('text', { class: 'n-label', x: x, y: y + 4, 'text-anchor': 'middle' }, g).textContent = n;
    svg('text', { class: 'n-small', x: x, y: y + 26, 'text-anchor': 'middle' }, g).textContent = nm;
    mN[n] = g;
    if (n !== 'S') {
      g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
      g.setAttribute('aria-label', 'Toggle group membership of ' + nm);
      g.addEventListener('click', () => toggleMember(n));
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMember(n); } });
    }
  });
  const pathTo = r => { const p = []; let x = r; while (PARENT[x]) { p.push(mk(PARENT[x], x)); x = PARENT[x]; } return p; };
  function mcCount(mode, members) {
    const per = {}; ME.forEach(([u, v]) => { per[mk(u, v)] = 0; });
    if (mode === 'broad') { Object.keys(per).forEach(k => { per[k] = 1; }); }
    else members.forEach(m => pathTo(m).forEach(k => { per[k] = mode === 'uni' ? per[k] + 1 : 1; }));
    const total = Object.values(per).reduce((a, b) => a + b, 0);
    const max = Math.max.apply(null, Object.values(per));
    const waste = mode === 'broad' ? Object.keys(PARENT).filter(r => !members.includes(r)).length : 0;
    return { per, total, max, waste };
  }
  let mcMode = 'multi';
  const members = () => $$('#mc-members button').filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.r);
  function toggleMember(r) {
    const b = $('#mc-members button[data-r="' + r + '"]');
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    drawMc();
  }
  function drawMc() {
    const ms = members();
    const r = mcCount(mcMode, ms);
    Object.keys(mE).forEach(k => {
      const n = r.per[k];
      let c = 'link';
      if (n > 1) c += ' w2'; else if (n === 1) c += (mcMode === 'broad' && !ms.some(m => pathTo(m).includes(k)) ? ' w4' : ' w1');
      mE[k].ln.setAttribute('class', c);
      mE[k].t.textContent = n;
      mE[k].bg.classList.toggle('n-dim', n === 0); mE[k].t.classList.toggle('n-dim', n === 0);
    });
    Object.keys(mN).forEach(n => mN[n].setAttribute('class', (n === 'S' ? '' : (ms.includes(n) ? 'n-on node-btn' : 'node-btn'))));
    $('#mc-total').textContent = r.total;
    $('#mc-max').textContent = r.max;
    $('#mc-waste').textContent = r.waste;
    const k = [];
    if (mcMode === 'uni') k.push(['w1', 'Blue: one copy on the link'], ['w2', 'Orange: the same bytes sent more than once on one link']);
    if (mcMode === 'multi') k.push(['w1', 'Blue: tree link, exactly one copy']);
    if (mcMode === 'broad') k.push(['w1', 'Blue: copy needed by a member'], ['w4', 'Pink: copy sent only to non-members']);
    k.push(['signal', 'Blue-ringed router: group member (tap to change)']);
    $('#mc-key').innerHTML = keyHTML(k);
    const u = mcCount('uni', ms).total, m = mcCount('multi', ms).total, b = mcCount('broad', ms).total;
    $('#mc-insight').innerHTML = ms.length === 0
      ? 'No members: multicast and unicast send <b>nothing</b>; broadcast still sends <b>' + b + '</b> copies.'
      : 'With <b>' + ms.length + '</b> member' + (ms.length > 1 ? 's' : '') + ': multiple unicast <b>' + u + '</b>, multicast <b>' + m + '</b>, broadcast <b>' + b + '</b> link transmissions.' +
        (u === m ? ' Here multicast saves nothing, because no link is shared.' : ' Multicast saves <b>' + (u - m) + '</b> transmissions over unicast.');
  }
  const mcPick = seg($('#mc-mode'), v => { mcMode = v; drawMc(); });
  $$('#mc-members button').forEach(b => b.addEventListener('click', () => toggleMember(b.dataset.r)));
  mcPick('multi');

  /* ================= Lab: Dijkstra stepper ================= */
  const lab = $('#lab-dij');
  const mapL = makeMap($('#dl-svg'), NODES, BASE);
  const costs = BASE.map(e => e.slice());
  const grid = $('#dl-costs');
  costs.forEach((e, i) => {
    const f = document.createElement('div');
    f.className = 'field';
    f.innerHTML = '<label for="dl-c' + i + '">' + e[0] + '-' + e[1] + '</label><input id="dl-c' + i + '" data-i="' + i + '" inputmode="numeric" value="' + e[2] + '" aria-label="Cost of link ' + e[0] + '-' + e[1] + '">';
    grid.appendChild(f);
  });
  let src = 'A', trace = dijkstra(costs, src, NAMES);
  const capFor = (t, i) => {
    if (i === 0) return 'Start: source <b>' + src + '</b> has cost 0; every other router is ∞.';
    const ch = t.changed.map(v => v + ' becomes ' + t.d[v] + ' via ' + t.cur).join('; ');
    return 'Round ' + i + ': fix <b>' + t.cur + '</b> at cost <b>' + t.d[t.cur] + '</b>. ' + (ch ? 'Updated: ' + ch + '.' : 'No neighbour got cheaper.');
  };
  const stepsFrom = tr => tr.map((t, i) => ({ caption: capFor(t, i), t }));
  const renderLab = (i, s) => {
    const t = s.t;
    mapL.render(dijState(t, src));
    $('#dl-tab').innerHTML = dijTable(t, NAMES);
    $('#dl-key').innerHTML = keyHTML([['ok', 'Green: fixed router and its tree link'], ['signal', 'Blue: links just relaxed']]);
  };
  const stepper = new Stepper(lab, { steps: stepsFrom(trace), render: renderLab });
  function recompute() {
    trace = dijkstra(costs, src, NAMES);
    mapL.setCosts(costs);
    stepper.setSteps(stepsFrom(trace), renderLab);
    const fin = trace[trace.length - 1];
    $('#dl-insight').innerHTML = 'Final costs from <b>' + src + '</b>: ' + NAMES.filter(n => n !== src).map(n => n + ' <b>' + fin.d[n] + '</b>').join(', ') +
      '.<br>Forwarding table of ' + src + ': ' + NAMES.filter(n => n !== src).map(n => n + ' → next hop <b>' + nextHop(fin.via, src, n) + '</b>').join('; ') + '.';
  }
  $$('input', grid).forEach(inp => inp.addEventListener('input', () => {
    const v = parseInt(inp.value, 10);
    const ok = v >= 1 && v <= 9;
    inp.classList.toggle('no', !ok);
    inp.style.borderColor = ok ? '' : 'var(--bad)';
    if (!ok) return;
    costs[+inp.dataset.i][2] = v;
    recompute();
  }));
  const srcPick = seg($('#dl-src'), v => { src = v; recompute(); });
  srcPick('A');

  /* ================= Lab: count to infinity ================= */
  let ctMode = 'plain', ctN = 0, ctRows = [];
  const ctInf = () => { const v = parseInt($('#ct-inf').value, 10); return v >= 5 && v <= 64 ? v : 16; };
  function ctDraw() {
    const INF = ctInf();
    ctRows = dvRounds(ctMode, INF);
    ctN = Math.min(ctN, ctRows.length - 1);
    const rows = ctRows.slice(0, ctN + 1);
    const labels = rows.map((_, i) => (i ? String(i) : 'before'));
    $('#ct-tab').innerHTML = '<div style="max-height:260px;overflow:auto">' + rowsTable(rows, labels, INF) + '</div>';
    $('#ct-n').textContent = ctN;
    $('#ct-end').textContent = ctRows.length - 1;
    $('#ct-next').disabled = ctN >= ctRows.length - 1;
    const last = ctRows[ctN];
    $('#ct-insight').innerHTML = ctN === ctRows.length - 1
      ? 'Done: every router now shows <b>∞</b> (' + INF + ') after <b>' + ctN + '</b> exchanges' + (ctMode === 'plain' ? ', with packets looping between neighbours all that time.' : '. Split horizon stopped the loop.')
      : 'After exchange ' + ctN + ', costs to A are <b>' + last.map(v => (v >= INF ? '∞' : v)).join(' ') + '</b>. ' + (ctMode === 'plain' && ctN > 0 ? 'Every one of these is wrong: there is no path to A.' : '');
  }
  seg($('#ct-mode'), v => { ctMode = v; ctN = 0; ctDraw(); })('plain');
  $('#ct-next').addEventListener('click', () => { ctN++; ctDraw(); });
  $('#ct-all').addEventListener('click', () => { ctN = 1e9; ctDraw(); });
  $('#ct-reset').addEventListener('click', () => { ctN = 0; ctDraw(); });
  $('#ct-inf').addEventListener('input', () => { ctN = 0; ctDraw(); });

  /* expose for tests */
  window.L13 = { dijkstra, dvRounds, mcCount, floodHops, BASE, NAMES };
})();
