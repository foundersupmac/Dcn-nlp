/* DCN Practical 3.9 · Shortest path (Dijkstra)
   The core follows dijkstra.c: ties go to the earlier letter, and a distance
   changes only when the new one is strictly smaller. */
(function () {
  'use strict';
  const INF = Infinity;
  const L = i => String.fromCharCode(65 + i);

  /* ---------- core ---------- */
  /* edges: [[u, v, cost], ...] two-way; a repeated pair keeps the last cost */
  function matrix(n, edges) {
    const c = Array.from({ length: n }, () => Array(n).fill(0));
    edges.forEach(([u, v, w]) => { c[u][v] = w; c[v][u] = w; });
    return c;
  }
  function dijkstra(n, edges, src) {
    const c = matrix(n, edges);
    const dist = Array(n).fill(INF), prev = Array(n).fill(-1), done = Array(n).fill(false);
    dist[src] = 0;
    const snap = (fixed, relaxed) => ({ fixed, relaxed, dist: dist.slice(), prev: prev.slice(), done: done.slice() });
    const steps = [snap(-1, [])];
    for (let s = 1; s <= n; s++) {
      let best = -1;
      for (let v = 0; v < n; v++) if (!done[v] && dist[v] < INF && (best < 0 || dist[v] < dist[best])) best = v;
      if (best < 0) break;
      done[best] = true;
      const relaxed = [];
      for (let v = 0; v < n; v++) {
        if (!done[v] && c[best][v]) {
          const nd = dist[best] + c[best][v];
          relaxed.push({ v, old: dist[v], cand: nd, better: nd < dist[v] });
          if (nd < dist[v]) { dist[v] = nd; prev[v] = best; }
        }
      }
      steps.push(snap(best, relaxed));
    }
    const path = v => { if (dist[v] === INF) return null; const p = []; for (let x = v; x >= 0; x = prev[x]) p.unshift(L(x)); return p; };
    return { n, src, steps, dist, prev, paths: dist.map((_, v) => path(v)) };
  }
  const cell = (st, v) => st.done[v] ? '[' + st.dist[v] + ']' : st.dist[v] === INF ? 'inf' : st.dist[v] + '/' + (st.prev[v] < 0 ? '-' : L(st.prev[v]));
  window.DijkstraCore = { dijkstra, cell, matrix };

  if (typeof document === 'undefined') return;
  const { $, $$, svg } = window.Cls;
  const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); };
  const text = (p, x, y, s, cls, extra) => { const t = svg('text', Object.assign({ x, y, class: cls || 'n-small' }, extra || {}), p); t.textContent = s; return t; };
  const keyHTML = items => items.map(([c, t, dash]) => '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');

  /* copy buttons */
  $$('button.copy[data-copy]').forEach(b => b.addEventListener('click', () => {
    const src = document.getElementById(b.dataset.copy);
    const txt = src ? src.textContent : '';
    const done = ok => { b.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { b.textContent = 'Copy'; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), () => done(false));
    else {
      const r = document.createRange(); r.selectNodeContents(src);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      done(ok);
    }
  }));

  /* ---------- presets ---------- */
  const PRESETS = {
    l13: { name: 'Lecture 13 graph', n: 5, src: 0,
      pos: [[40, 130], [140, 50], [140, 210], [250, 130], [330, 220]], city: [],
      edges: [[0, 1, 2], [0, 2, 5], [1, 2, 1], [1, 3, 4], [2, 3, 1], [2, 4, 3], [3, 4, 1]] },
    meera: { name: "Meera's branches", n: 6, src: 0,
      pos: [[150, 175], [225, 105], [175, 30], [110, 255], [300, 235], [45, 55]],
      city: ['Surat', 'Vadodara', 'Ahmedabad', 'Mumbai', 'Pune', 'Rajkot'],
      edges: [[0, 1, 3], [0, 3, 5], [1, 2, 2], [2, 5, 4], [1, 3, 7], [3, 4, 3], [0, 4, 9], [1, 5, 8]] },
    own: { name: 'Draw your own', n: 6, src: 0,
      pos: [[180, 28], [305, 95], [305, 205], [180, 262], [55, 205], [55, 95]], city: [], edges: [] }
  };

  /* ---------- drawing ---------- */
  function drawGraph(host, g, st, o) {
    clear(host);
    o = o || {};
    const final = !!o.final;
    const treeE = new Set(), tentE = new Set(), relE = new Set();
    const k = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
    for (let v = 0; v < g.n; v++) if (st.prev[v] >= 0) (st.done[v] ? treeE : tentE).add(k(v, st.prev[v]));
    (st.relaxed || []).forEach(r => relE.add(k(st.fixed, r.v)));
    const c = matrix(g.n, g.edges);
    for (let a = 0; a < g.n; a++) for (let b = a + 1; b < g.n; b++) {
      if (!c[a][b]) continue;
      const kk = k(a, b), P = g.pos[a], Q = g.pos[b];
      let cls = 'link wb thin';
      if (treeE.has(kk)) cls = 'link w1 tree';
      else if (tentE.has(kk)) cls = 'link w2 tent';
      else if (relE.has(kk)) cls = 'link w3 rel';
      if (final && !treeE.has(kk)) cls += ' n-dim';
      const ln = svg('line', { class: cls, x1: P[0], y1: P[1], x2: Q[0], y2: Q[1] }, host);
      const hit = svg('line', { class: 'hit', x1: P[0], y1: P[1], x2: Q[0], y2: Q[1], 'data-a': a, 'data-b': b }, host);
      const mx = (P[0] + Q[0]) / 2, my = (P[1] + Q[1]) / 2;
      const wg = svg('g', { class: 'wlab' + (final && !treeE.has(kk) ? ' n-dim' : ''), 'data-a': a, 'data-b': b }, host);
      svg('rect', { x: mx - 11, y: my - 10, width: 22, height: 18, rx: 6 }, wg);
      text(wg, mx, my + 4, String(c[a][b]), 'n-label', { 'text-anchor': 'middle' });
      if (o.onEdge) { [hit, wg].forEach(e => e.addEventListener('click', () => o.onEdge(a, b, c[a][b]))); }
      void ln;
    }
    for (let v = 0; v < g.n; v++) {
      const [x, y] = g.pos[v];
      const cls = 'node' + (st.done[v] ? ' perm' : st.dist[v] < INF ? ' tent' : '') + (v === st.fixed ? ' n-on' : '');
      const gr = svg('g', { class: cls }, host);
      svg('circle', { class: 'n-body', cx: x, cy: y, r: 17 }, gr);
      text(gr, x, y + 5, L(v), 'n-label', { 'text-anchor': 'middle', style: 'font-size:14px;font-weight:700' });
      const dl = st.dist[v] === INF ? '∞' : String(st.dist[v]);
      const lab = svg('g', { class: 'dlab' }, gr);
      svg('rect', { x: x + 11, y: y - 27, width: 8 + dl.length * 7.5, height: 16, rx: 5 }, lab);
      text(lab, x + 15, y - 15, dl, 'n-small', { style: 'font-weight:700' });
      if (g.city && g.city[v]) text(gr, x, y + 31, g.city[v], 'n-small', { 'text-anchor': 'middle' });
    }
  }
  function tableHTML(g, res, upto) {
    let h = '<table class="t dtab"><thead><tr><th>Step</th><th>Fixed</th>';
    for (let v = 0; v < g.n; v++) h += '<th>' + L(v) + '</th>';
    h += '</tr></thead><tbody>';
    res.steps.slice(0, upto + 1).forEach((st, i) => {
      h += '<tr class="' + (i === upto ? 'cur' : '') + '"><td>' + i + '</td><td>' + (st.fixed < 0 ? '-' : L(st.fixed)) + '</td>';
      for (let v = 0; v < g.n; v++) {
        const prevSt = i ? res.steps[i - 1] : null;
        const changed = prevSt && !st.done[v] && st.dist[v] !== prevSt.dist[v];
        h += '<td class="' + (st.done[v] ? 'p' : '') + (v === st.fixed ? ' f' : '') + (changed ? ' ch' : '') + '">' + cell(st, v).replace('inf', '∞') + '</td>';
      }
      h += '</tr>';
    });
    return h + '</tbody></table>';
  }
  const KEY = (final) => final
    ? [['w1', 'Blue: the shortest path tree (answer)'], ['wbase', 'Grey, faded: links not used']]
    : [['w1', 'Blue: tree link to a permanent node'], ['w2', 'Orange dashed: best link so far to a tentative node', 1], ['w3', 'Purple: checked in this step, but no shorter'], ['wbase', 'Grey: other links']];
  const NODEKEY = '<span><b>Filled circle</b> = permanent · <b>outlined</b> = tentative · small box = distance so far</span>';

  /* ---------- scroll scene ---------- */
  const SC = $('#dj-scene');
  if (SC) {
    const g = PRESETS.l13;
    const res = dijkstra(g.n, g.edges, 0);
    /* step index into res.steps for each card (guess cards repeat a picture) */
    const S = [
      { s: 0, c: 'Start: A = 0, the rest ∞' },
      { s: 1, c: 'Fix <b>A</b>; B = 2, C = 5' },
      { s: 1, c: 'Which node is fixed next?' },
      { s: 2, c: 'Fix <b>B</b>; C drops to 3, D = 6' },
      { s: 3, c: 'Fix <b>C</b>; D = 4, E = 6' },
      { s: 3, c: 'Is D = 4 final yet?' },
      { s: 4, c: 'Fix <b>D</b>; E drops to 5' },
      { s: 5, c: 'Fix <b>E</b>: all permanent' },
      { s: 5, final: true, c: 'Tree: B 2, C 3, D 4, E 5' }
    ];
    const draw = i => {
      const s = S[i];
      drawGraph(SC, g, res.steps[s.s], { final: s.final });
      $('#dj-scene-tab').innerHTML = tableHTML(g, res, s.s);
      $('#dj-scene-key').innerHTML = keyHTML(KEY(s.final)) + NODEKEY;
      $('#dj-scene-count').innerHTML = s.c;
    };
    draw(0);
    Path.scrolly($('#dj-scrolly'), i => draw(i));
  }

  /* ---------- the lab ---------- */
  const lab = $('#lab-dj');
  if (!lab) return;
  const G = $('#dj-g'), fa = $('#dj-a'), fb = $('#dj-b'), fw = $('#dj-w'), srcSel = $('#dj-src'), msg = $('#dj-msg');
  let g = null, stepper = null;
  const copyPreset = p => ({ name: p.name, n: p.n, src: p.src, pos: p.pos, city: p.city, edges: p.edges.map(e => e.slice()) });

  function fillSelects() {
    const opts = Array.from({ length: g.n }, (_, v) => '<option value="' + v + '">' + L(v) + (g.city[v] ? ' · ' + g.city[v] : '') + '</option>').join('');
    [fa, fb, srcSel].forEach(s => { const keep = s.value; s.innerHTML = opts; if (keep !== '' && +keep < g.n) s.value = keep; });
    if (fa.value === fb.value) fb.value = String((+fa.value + 1) % g.n);
  }
  function say(t, cls) { msg.className = 'msg ' + (cls || ''); msg.innerHTML = t; msg.style.display = t ? 'block' : 'none'; }

  function rebuild() {
    const src = +srcSel.value || 0;
    g.src = src;
    const res = dijkstra(g.n, g.edges, src);
    const last = res.steps.length - 1;
    const steps = res.steps.map((st, i) => {
      let cap;
      if (i === 0) cap = 'Start at <b>' + L(src) + '</b>: its distance is 0 and every other distance is ∞. Nothing is permanent yet.';
      else {
        const rel = st.relaxed.map(r => L(r.v) + ': ' + st.dist[st.fixed] + ' + ' + matrix(g.n, g.edges)[st.fixed][r.v] + ' = ' + r.cand +
          (r.better ? (r.old === INF ? ' &lt; ∞, so ' + L(r.v) + ' becomes ' + r.cand + ' via ' + L(st.fixed) : ' &lt; ' + r.old + ', so ' + L(r.v) + ' improves to ' + r.cand) : ' is not less than ' + r.old + ', no change')).join('; ');
        cap = 'Step ' + i + ': the smallest tentative distance is <b>' + L(st.fixed) + ' = ' + st.dist[st.fixed] + '</b>, so ' + L(st.fixed) + ' becomes permanent. ' +
          (rel ? 'Check its links to tentative nodes: ' + rel + '.' : 'It has no links to tentative nodes.');
      }
      return { caption: cap, i };
    });
    const unreached = res.dist.map((d, v) => d === INF ? L(v) : null).filter(Boolean);
    steps.push({ caption: '<b>Done.</b> The blue links form the shortest path tree from ' + L(src) + '. ' +
      res.paths.map((p, v) => v === src ? null : p ? L(v) + ' = ' + res.dist[v] + ' (' + p.join(' → ') + ')' : L(v) + ' cannot be reached').filter(Boolean).join(', ') + '.', i: last, final: true });
    const render = (i, s) => {
      drawGraph(G, g, res.steps[s.i], { final: s.final, onEdge: (a, b, w) => { fa.value = a; fb.value = b; fw.value = w; say('Link ' + L(a) + '-' + L(b) + ' (cost ' + w + ') selected. Change the cost and press Set link, or press Remove link.', ''); } });
      $('#dj-tab').innerHTML = tableHTML(g, res, s.i);
      $('#dj-key').innerHTML = keyHTML(KEY(s.final)) + NODEKEY;
    };
    if (!stepper) stepper = new Cls.Stepper($('#dj-player'), { steps, render });
    else stepper.setSteps(steps, render);
    $('#dj-final').innerHTML = res.dist.map((d, v) => '<tr><td>' + L(v) + (g.city[v] ? ' · ' + g.city[v] : '') + '</td><td>' + (d === INF ? '∞' : d) + '</td><td>' + (res.paths[v] ? res.paths[v].join(' → ') : 'not reachable') + '</td></tr>').join('');
    $('#dj-cmd').textContent = g.n + ', ' + g.edges.length + ', ' + (g.edges.length ? g.edges.map(e => L(e[0]) + ' ' + L(e[1]) + ' ' + e[2]).join(', ') + ', ' : '') + L(src);
    $('#dj-insight').innerHTML = g.edges.length === 0 ? 'No links yet. Pick two routers and a cost, then press <b>Set link</b>.' :
      (unreached.length ? '<b style="color:var(--bad)">' + unreached.join(', ') + ' cannot be reached</b> from ' + L(src) + ': add a link to join ' + (unreached.length > 1 ? 'them' : 'it') + ' to the rest. ' : '') +
      'Dijkstra needed ' + (res.steps.length - 1) + ' steps: one node becomes permanent per step, and each link is checked at most once from each end.';
  }
  function load(key) {
    g = copyPreset(PRESETS[key]);
    srcSel.value = '';
    fillSelects();
    srcSel.value = String(g.src);
    say('', '');
    rebuild();
  }
  Cls.seg($('#dj-pre'), load)('l13');
  srcSel.addEventListener('change', rebuild);
  $('#dj-set').addEventListener('click', () => {
    const a = +fa.value, b = +fb.value, w = Math.round(+fw.value);
    if (a === b) return say('Pick two different routers.', 'bad');
    if (!(w >= 1 && w <= 99)) return say('The cost must be a whole number from 1 to 99.', 'bad');
    const i = g.edges.findIndex(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a));
    if (i >= 0) { const old = g.edges[i][2]; g.edges[i] = [Math.min(a, b), Math.max(a, b), w]; say('Link ' + L(a) + '-' + L(b) + ' changed from ' + old + ' to ' + w + '. The run starts again.', 'ok'); }
    else { g.edges.push([Math.min(a, b), Math.max(a, b), w]); say('Link ' + L(a) + '-' + L(b) + ' added with cost ' + w + '.', 'ok'); }
    rebuild();
  });
  $('#dj-del').addEventListener('click', () => {
    const a = +fa.value, b = +fb.value;
    const i = g.edges.findIndex(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a));
    if (i < 0) return say('There is no link ' + L(a) + '-' + L(b) + ' to remove.', 'bad');
    g.edges.splice(i, 1);
    say('Link ' + L(a) + '-' + L(b) + ' removed.', 'ok');
    rebuild();
  });
})();
