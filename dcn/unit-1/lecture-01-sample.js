/* L1 Part 5 sample: topology scroll scene + cable race */
(function () {
  const { svg, $, $$ } = window.Cls;
  const SV = $('#shop');
  const NAMES = ['Counter 1', 'Counter 2', 'Counter 3', 'Tablet', 'Printer'];
  const N = 5, CX = 180, CY = 136, R = 88;
  const PENT = NAMES.map((_, i) => {
    const a = -Math.PI / 2 + i * 2 * Math.PI / N;
    return [Math.round(CX + R * Math.cos(a)), Math.round(CY + R * Math.sin(a))];
  });
  const BUS = NAMES.map((_, i) => [44 + i * 68, 84]);
  const BUS_Y = 196;

  /* ---------- draw the shop once ---------- */
  svg('rect', { class: 'floor', x: 8, y: 8, width: 344, height: 244, rx: 16 }, SV);
  svg('text', { class: 'floor-t', x: 20, y: 26 }, SV).textContent = "MEERA'S SHOP · SURAT";

  const line = (k, a, b, w) => {
    const l = svg('line', { class: 'link ' + w, x1: a[0], y1: a[1], x2: b[0], y2: b[1], 'data-k': k }, SV);
    l.style.setProperty('--len', Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    return l;
  };
  const meshKeys = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { meshKeys.push('m' + i + j); line('m' + i + j, PENT[i], PENT[j], 'w' + (i + 1)); }
  const starKeys = PENT.map((p, i) => { line('s' + i, [CX, CY], p, 'w1'); return 's' + i; });
  const ringKeys = PENT.map((p, i) => { line('r' + i, p, PENT[(i + 1) % N], 'w1'); return 'r' + i; });
  const busKeys = ['bb'];
  line('bb', [18, BUS_Y], [342, BUS_Y], 'wb');
  BUS.forEach((p, i) => { line('b' + i, [p[0], p[1] + 15], [p[0], BUS_Y], 'w1'); busKeys.push('b' + i); });

  /* switch in the middle */
  const hub = svg('g', { 'data-k': 'hub' }, SV);
  svg('rect', { class: 'n-body', x: CX - 26, y: CY - 14, width: 52, height: 28, rx: 8 }, hub);
  svg('text', { class: 'n-label', x: CX, y: CY + 4, 'text-anchor': 'middle' }, hub).textContent = 'Switch';
  const hx = svg('g', { 'data-k': 'hubx' }, SV);
  svg('line', { class: 'hubx', x1: CX - 14, y1: CY - 14, x2: CX + 14, y2: CY + 14 }, hx);
  svg('line', { class: 'hubx', x1: CX + 14, y1: CY - 14, x2: CX - 14, y2: CY + 14 }, hx);

  const q = svg('text', { class: 'qmark', x: CX, y: CY + 18, 'text-anchor': 'middle', 'data-k': 'q' }, SV);
  q.textContent = '?';

  /* devices */
  const devs = NAMES.map((nm, i) => {
    const g = svg('g', { class: 'dev', 'data-k': 'd' + i }, SV);
    svg('rect', { class: 'n-body', x: -32, y: -15, width: 64, height: 30, rx: 9 }, g);
    svg('text', { class: 'n-label', x: 0, y: 4, 'text-anchor': 'middle', style: 'font-size:10px' }, g).textContent = nm;
    return g;
  });
  /* port badge on Counter 1 */
  const pb = svg('g', { 'data-k': 'pb' }, SV);
  svg('circle', { class: 'portb', cx: PENT[0][0] + 38, cy: PENT[0][1] - 14, r: 13 }, pb);
  svg('text', { class: 'portt', x: PENT[0][0] + 38, y: PENT[0][1] - 10, 'text-anchor': 'middle' }, pb).textContent = '4';

  const all = $$('[data-k]', SV);
  const byK = k => SV.querySelector('[data-k="' + k + '"]');

  /* ---------- scene states, one per step card ---------- */
  /* wire keys: each colour in the picture is explained right under it */
  const K = {
    mesh: [['w1', "Counter 1's cables: 4"], ['w2', 'Counter 2, new cables: 3'], ['w3', 'Counter 3, new cables: 2'], ['w4', 'Tablet to Printer: 1'], ['', '4 + 3 + 2 + 1 = 10 cables']],
    c1: [['w1', "Counter 1's 4 cables, so 4 ports on Counter 1"]],
    star: [['w1', 'Device to switch cable (one per device)']],
    fail: [['bad', 'Red: switch broken, so no cable carries data', 1]],
    bus: [['wbase', 'Backbone: one long shared cable'], ['w1', 'Drop line: device to backbone']],
    ring: [['w1', 'Neighbour to neighbour cable']],
    pick: [['w1', 'Device to switch cable'], ['ok', 'Green: working network']]
  };
  const S = [
    { show: [], count: 'Cables: <b>0</b>' },
    { show: ['q'], count: 'Cables: <b>?</b>  guess first' },
    { show: meshKeys, draw: true, key: K.mesh, count: 'Mesh · cables: <b>10</b>' },
    { show: meshKeys.concat(['pb']), hot: ['m01', 'm02', 'm03', 'm04'], on: ['d0'], dim: meshKeys.filter(k => k[1] !== '0'), key: K.c1, count: 'Ports: <b>4</b> on Counter 1 · <b>20</b> in all' },
    { show: starKeys.concat(['hub']), draw: true, key: K.star, count: 'Star · cables: <b>5</b>' },
    { show: starKeys.concat(['hub']), on: ['hub'], key: K.star, count: 'Switch fails: devices talking <b>?</b>' },
    { show: starKeys.concat(['hub', 'hubx']), dead: starKeys, off: ['hub'], dim: ['d0', 'd1', 'd2', 'd3', 'd4'], key: K.fail, count: 'Devices talking: <b style="color:var(--bad)">0</b> of 5' },
    { show: busKeys, draw: true, bus: true, key: K.bus, count: 'Bus · <b>1</b> backbone + <b>5</b> drops' },
    { show: ringKeys, draw: true, key: K.ring, count: 'Ring · cables: <b>5</b> · ports <b>2</b> each' },
    { show: starKeys.concat(['hub']), good: starKeys, good2: ['hub'], key: K.pick, count: 'Meera picks: <b style="color:var(--ok)">Star</b>' }
  ];
  const keyEl = $('#shop-key');
  const drawKey = key => {
    keyEl.innerHTML = (key || []).map(([c, t, dash]) => c
      ? '<span><i' + (dash ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>'
      : '<span><b>' + t + '</b></span>').join('');
  };

  let last = -1;
  function render(i) {
    const st = S[i] || S[0];
    const pos = st.bus ? BUS : PENT;
    devs.forEach((g, j) => { g.style.transform = 'translate(' + pos[j][0] + 'px,' + pos[j][1] + 'px)'; });
    all.forEach(e => {
      const k = e.getAttribute('data-k');
      if (/^d\d$/.test(k)) {
        e.classList.toggle('n-on', (st.on || []).includes(k));
        e.classList.toggle('n-dim', (st.dim || []).includes(k));
        return;
      }
      const vis = (st.show || []).includes(k);
      const was = e.style.display !== 'none' && e.dataset.vis === '1';
      e.style.display = vis ? '' : 'none';
      e.dataset.vis = vis ? '1' : '0';
      e.classList.toggle('hot', (st.hot || []).includes(k));
      e.classList.toggle('dead', (st.dead || []).includes(k));
      e.classList.toggle('n-dim', (st.dim || []).includes(k));
      e.classList.toggle('n-on', (st.on || []).includes(k));
      e.classList.toggle('n-off', (st.off || []).includes(k));
      e.classList.toggle('good', (st.good || []).includes(k));
      e.classList.toggle('n-good', (st.good2 || []).includes(k));
      /* draw new cables in, only when moving forward into a new layout */
      e.classList.remove('draw');
      if (vis && st.draw && !was && i > last && e.tagName === 'line') { void e.getBBox; e.classList.add('draw'); }
    });
    $('#shop-count').innerHTML = st.count;
    drawKey(st.key);
    last = i;
  }
  render(0);
  Path.scrolly($('#topo-scrolly'), i => render(i));

  /* ---------- cable race ---------- */
  const rn = $('#race-n');
  const race = () => {
    const n = +rn.value;
    $('#race-nv').textContent = n;
    const v = { mesh: n * (n - 1) / 2, star: n, ring: n, bus: n + 1 };
    const max = 20 * 19 / 2;
    for (const k in v) {
      $('#rb-' + k).style.width = Math.max(2, v[k] / max * 100) + '%';
      $('#rv-' + k).textContent = k === 'bus' ? '1+' + n : v[k];
    }
    const x = (n - 1) / 2;
    $('#race-insight').innerHTML = 'With <b>' + n + '</b> devices, a mesh needs <b>' + v.mesh + '</b> cables' +
      (x === 1 ? ', the <b>same</b> as a star.' : ': <b>' + (Number.isInteger(x) ? x : x.toFixed(1)) + ' times</b> the ' + n + ' cables of a star.') + ' Each device in the mesh needs <b>' + (n - 1) + '</b> ports.';
  };
  rn.addEventListener('input', race);
  race();
})();
