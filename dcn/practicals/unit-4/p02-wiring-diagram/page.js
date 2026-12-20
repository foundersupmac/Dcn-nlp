/* Practical 4.2: wiring diagram for a lab of 10 systems */
(function () {
  'use strict';
  /* ---------- the cable maths (same model as tools/verify/dcn-p4-01-07.py) ---------- */
  const up6 = x => Math.ceil(+x.toFixed(6));
  function plan(L, W, n, sw, slack) {
    const U = 2 * L + W;
    const ssw = sw === 'corner' ? 0 : L + W / 2;
    const f = 1 + slack / 100;
    const runs = [];
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * U / n;
      const wall = s <= L ? 'left' : (s <= L + W ? 'back' : 'right');
      runs.push({ pc: i + 1, wall, s, len: up6((Math.abs(s - ssw) + 2) * f) });
    }
    const upl = up6((ssw + 2) * f);
    const ports = n + 1;
    const size = [8, 16, 24, 48].find(k => k >= ports) || null;
    const total = runs.reduce((a, r) => a + r.len, 0) + upl;
    return { L, W, n, sw, slack, U, ssw, spacing: U / n, runs, up: upl, total, ports, size, plugs: 2 * (n + 1), boxes: Math.ceil(total / 305), longest: Math.max(upl, ...runs.map(r => r.len)) };
  }
  window.P42 = { plan };
  if (!window.Cls || typeof document === 'undefined') return;
  const { svg, $, $$ } = window.Cls;

  /* ---------- shared helpers for the Unit 4 practical guides ---------- */
  const U4 = {
    /* copy button above every command block */
    copies() {
      document.querySelectorAll('pre.code.cmd').forEach(pre => {
        if (pre.dataset.cw) return;
        pre.dataset.cw = '1';
        const bar = document.createElement('div');
        bar.className = 'cmdbar';
        bar.innerHTML = '<button class="tbtn" type="button">Copy</button>';
        pre.parentNode.insertBefore(bar, pre);
        const b = bar.firstChild;
        b.addEventListener('click', () => {
          const txt = pre.textContent;
          const done = ok => { b.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { b.textContent = 'Copy'; }, 1600); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done(true), () => done(false));
          else {
            try { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); const r = document.execCommand && document.execCommand('copy'); t.remove(); done(!!r); } catch (e) { done(false); }
          }
        });
      });
    },
    /* practical map: Unit 4 track */
    pmap() {
      document.querySelectorAll('.pmap').forEach(m => {
        const card = m.querySelector('.ucard');
        const ns = Array.from(m.querySelectorAll('.unode'));
        const show = n => {
          ns.forEach(x => x.setAttribute('aria-pressed', x === n ? 'true' : 'false'));
          card.innerHTML = '<span class="tag">Practical ' + n.dataset.n + (n.classList.contains('here') ? ' · this page' : '') + '</span><br><b>' + n.dataset.topic + '</b>' +
            (n.classList.contains('here') ? '' : '<br><a href="' + n.dataset.href + '">Open practical ' + n.dataset.n + '</a>');
        };
        ns.forEach(n => n.addEventListener('click', () => show(n)));
        const here = m.querySelector('.unode.here') || ns[0];
        show(here);
        const tr = m.querySelector('.utrack');
        if (tr && here) tr.scrollLeft = Math.max(0, here.offsetLeft - tr.clientWidth / 2 + 37);
      });
    },
    /* tap a line of a sample output to see what it means */
    outx() {
      document.querySelectorAll('.outx').forEach(o => {
        const box = o.querySelector('.xbox');
        const lines = Array.from(o.querySelectorAll('.ln'));
        lines.forEach(l => {
          l.setAttribute('tabindex', '0');
          l.setAttribute('role', 'button');
          const pick = () => {
            lines.forEach(x => x.classList.toggle('on', x === l));
            box.innerHTML = '<b>' + (l.dataset.h || 'This line') + ':</b> ' + l.dataset.x;
          };
          l.addEventListener('click', pick);
          l.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
        });
      });
    },
    /* tick-off lab procedure with a progress bar */
    checklists() {
      document.querySelectorAll('ol.chk').forEach(ol => {
        const bar = document.querySelector('.chkbar[data-for="' + ol.id + '"]');
        const items = Array.from(ol.children);
        const upd = () => {
          const n = items.filter(li => li.querySelector('input.tick').checked).length;
          items.forEach(li => li.classList.toggle('done', li.querySelector('input.tick').checked));
          if (bar) {
            bar.querySelector('.fill').style.width = (n / items.length * 100) + '%';
            bar.querySelector('.n').textContent = n + ' / ' + items.length + ' steps done' + (n === items.length ? ': procedure complete' : '');
          }
        };
        items.forEach(li => li.querySelector('input.tick').addEventListener('change', upd));
        upd();
      });
    },
    /* Windows / Linux switch */
    ostabs() {
      document.querySelectorAll('.ostabs').forEach(t => {
        const grp = t.dataset.group;
        const panes = Array.from(document.querySelectorAll('.osp[data-group="' + grp + '"]'));
        Cls.seg(t, v => panes.forEach(p => p.classList.toggle('on', p.dataset.os === v)))(t.querySelector('button').dataset.v);
      });
    },
    init() { this.copies(); this.pmap(); this.outx(); this.checklists(); this.ostabs(); }
  };

  const pad = n => (n < 10 ? '0' : '') + n;
  const WALLC = { left: 'c1', back: 'c2', right: 'c3' };

  /* ---------- draw a plan into an svg ---------- */
  function drawPlan(S, p, o) {
    o = o || {};
    S.innerHTML = '';
    const k = Math.min(300 / p.W, 250 / p.L);
    const x0 = 34 + (300 - p.W * k) / 2, yB = 30, xR = x0 + p.W * k, yF = yB + p.L * k;
    const L = p.L, W = p.W;
    const pt = (s, e) => {
      if (s <= L) return [x0 + e, Math.max(yB + e, yF - s * k)];
      if (s <= L + W) return [Math.min(xR - e, Math.max(x0 + e, x0 + (s - L) * k)), yB + e];
      return [xR - e, Math.max(yB + e, yB + (s - L - W) * k)];
    };
    const route = (a, b, e) => {
      const lo = Math.min(a, b), hi = Math.max(a, b);
      const ss = [a];
      [L, L + W].forEach(c => { if (c > lo && c < hi) ss.push(c); });
      if (a > b) ss.splice(1, ss.length - 1, ...ss.slice(1).reverse());
      ss.push(b);
      return ss.map(s => pt(s, e));
    };
    svg('rect', { class: 'room', x: x0, y: yB, width: W * k, height: L * k }, S);
    svg('text', { class: 'dim-t', x: (x0 + xR) / 2, y: yB - 8, 'text-anchor': 'middle' }, S).textContent = 'W = ' + W + ' m (back wall)';
    const lt = svg('text', { class: 'dim-t', x: x0 - 10, y: (yB + yF) / 2, 'text-anchor': 'middle', transform: 'rotate(-90 ' + (x0 - 10) + ' ' + ((yB + yF) / 2) + ')' }, S);
    lt.textContent = 'L = ' + L + ' m';
    svg('text', { class: 'dim-t', x: (x0 + xR) / 2, y: yF + 14, 'text-anchor': 'middle' }, S).textContent = 'front wall: door, teacher desk, router';
    if (o.empty) return;
    const lab = o.labels && p.n <= 16;
    const pcPt = s => pt(s, 26);
    /* runs */
    const show = o.groups || [];
    if (o.sw) {
      p.runs.forEach((r, i) => {
        const c = WALLC[r.wall];
        if (!show.includes(c)) return;
        const e = 5 + (i % 8) * 2.4;
        const pts = route(p.ssw, r.s, e);
        pts.push(pcPt(r.s));
        const cls = 'run ' + c + (r.len > 90 ? ' too' : '') + (o.hl === i ? ' hl' : (o.hl !== undefined && o.hl !== null ? ' ghost' : ''));
        svg('polyline', { class: cls, points: pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '), 'data-run': i }, S);
      });
      if (show.includes('c4')) {
        const e = 3;
        const pts = route(p.ssw, 0, e);
        pts.push([x0 + e, yF - 3], [x0 + 52, yF - 3]);
        const cls = 'run c4' + (p.up > 90 ? ' too' : '') + (o.hl === 'up' ? ' hl' : (o.hl !== undefined && o.hl !== null ? ' ghost' : ''));
        svg('polyline', { class: cls, points: pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ') }, S);
      }
    }
    /* PCs */
    const placed = [];
    if (o.pcs) p.runs.forEach((r, i) => {
      const [x, y] = pcPt(r.s);
      const w = p.n > 20 ? 10 : 16, h = p.n > 20 ? 8 : 11;
      svg('rect', { class: 'pc-b', x: x - w / 2, y: y - h / 2, width: w, height: h, rx: 2 }, S);
      if (p.n <= 20) svg('text', { class: 'pc-t', x, y: y + 3, 'text-anchor': 'middle' }, S).textContent = r.pc;
      if (lab && o.sw && show.includes(WALLC[r.wall])) {
        let [lx, ly] = pt(r.s, 44);
        while (placed.some(q => Math.abs(q[0] - lx) < 16 && Math.abs(q[1] - ly) < 8)) ly += 9;
        placed.push([lx, ly]);
        svg('text', { class: 'lbl-t', x: lx, y: ly + 2.5, 'text-anchor': 'middle' }, S).textContent = 'C' + pad(r.pc);
      }
    });
    /* router and switch */
    svg('rect', { class: 'pc-b', x: x0 + 52, y: yF - 13, width: 38, height: 11, rx: 3 }, S);
    svg('text', { class: 'pc-t', x: x0 + 71, y: yF - 5, 'text-anchor': 'middle' }, S).textContent = 'Router';
    if (o.sw) {
      const [sx, sy] = pt(p.ssw, 0);
      const bx = Math.min(Math.max(sx - 14, x0 + 2), xR - 30), by = p.sw === 'corner' ? yF - 16 : sy + 2;
      svg('rect', { class: 'sw-b', x: bx, y: by, width: 28, height: 14, rx: 3 }, S);
      svg('text', { class: 'sw-t', x: bx + 14, y: by + 10, 'text-anchor': 'middle' }, S).textContent = 'SW';
      if (o.q) svg('text', { class: 'qmark', x: (x0 + xR) / 2, y: (yB + yF) / 2 + 18, 'text-anchor': 'middle' }, S).textContent = '?';
    }
  }
  const keyHtml = (groups, p) => {
    const t = { c1: ['w1', 'Runs along the left wall'], c2: ['w2', 'Runs along the back wall'], c3: ['w3', 'Runs along the right wall'], c4: ['w4', 'Uplink: switch to router'] };
    let h = groups.map(g => '<span><i style="--c:var(--' + t[g][0] + ')"></i>' + t[g][1] + '</span>').join('');
    if (p && p.longest > 90) h += '<span><i class="dash" style="--c:var(--bad)"></i>Red: run over 90 m, not allowed</span>';
    return h;
  };

  /* ---------- scroll scene ---------- */
  const SC = $('#scsv');
  const A = plan(10, 7, 10, 'corner', 10), B = plan(10, 7, 10, 'back', 10);
  const sumWall = (p, walls) => p.runs.filter(r => walls.includes(r.wall)).reduce((a, r) => a + r.len, 0);
  const ST = [
    { p: A, o: { empty: true }, g: [], c: () => 'Room <b>10 m × 7 m</b>' },
    { p: A, o: { pcs: true }, g: [], c: () => '<b>10</b> PCs, <b>2.7 m</b> of wall each' },
    { p: A, o: { pcs: true, sw: true }, g: ['c1'], c: () => 'Left-wall runs: <b>' + sumWall(A, ['left']) + ' m</b>' },
    { p: A, o: { pcs: true, sw: true }, g: ['c1', 'c2'], c: () => 'Runs so far: <b>' + sumWall(A, ['left', 'back']) + ' m</b>' },
    { p: A, o: { pcs: true, sw: true }, g: ['c1', 'c2', 'c3'], c: () => 'Ten runs: <b>' + sumWall(A, ['left', 'back', 'right']) + ' m</b> + uplink ' + A.up + ' m = <b>' + A.total + ' m</b>' },
    { p: A, o: { pcs: true, sw: true, q: true }, g: ['c1', 'c2', 'c3'], c: () => 'Switch at the back: total <b>?</b>' },
    { p: B, o: { pcs: true, sw: true }, g: ['c1', 'c2', 'c3'], c: () => 'Ten runs: <b>' + sumWall(B, ['left', 'back', 'right']) + ' m</b> (was ' + sumWall(A, ['left', 'back', 'right']) + ' m)' },
    { p: B, o: { pcs: true, sw: true, labels: true }, g: ['c1', 'c2', 'c3', 'c4'], c: () => 'With uplink ' + B.up + ' m: <b>' + B.total + ' m</b>, labels C01 to C11' },
    { p: B, o: { pcs: true, sw: true, labels: true }, g: ['c1', 'c2', 'c3', 'c4'], c: () => 'Ports needed: <b>' + B.ports + '</b>, switch size <b>?</b>' },
    { p: B, o: { pcs: true, sw: true, labels: true }, g: ['c1', 'c2', 'c3', 'c4'], c: () => 'Longest run <b style="color:var(--ok)">' + B.longest + ' m</b> ≤ 90 m' },
    { p: B, o: { pcs: true, sw: true, labels: true }, g: ['c1', 'c2', 'c3', 'c4'], c: () => '<b>' + B.total + ' m</b> · <b>' + B.plugs + '</b> plugs · <b>' + B.size + '</b>-port switch' }
  ];
  function scene(i) {
    const st = ST[i];
    drawPlan(SC, st.p, Object.assign({ groups: st.g }, st.o));
    $('#sc-count').innerHTML = st.c();
    $('#sc-key').innerHTML = keyHtml(st.g, st.p);
  }
  scene(0);
  Path.scrolly($('#plan-scrolly'), i => scene(i));
  window.P42.scene = scene; window.P42.steps = ST.length;

  /* ---------- planner ---------- */
  const PS = $('#plsv');
  let swPos = 'corner', hl = null, cur = null;
  const inp = id => +$('#' + id).value;
  function runPlanner() {
    const p = plan(inp('pl-L'), inp('pl-W'), inp('pl-n'), swPos, inp('pl-s'));
    cur = p;
    $('#pl-Lv').textContent = p.L; $('#pl-Wv').textContent = p.W; $('#pl-nv').textContent = p.n; $('#pl-sv').textContent = p.slack;
    const groups = ['c1', 'c2', 'c3', 'c4'];
    drawPlan(PS, p, { pcs: true, sw: true, labels: true, groups, hl });
    $('#pl-key').innerHTML = keyHtml(groups, p);
    $('#r-cab').textContent = p.n + 1;
    $('#r-ports').textContent = p.ports;
    $('#r-size').textContent = p.size ? p.size + '-port' : 'two switches';
    $('#r-total').textContent = p.total + ' m';
    $('#r-long').textContent = p.longest + ' m';
    $('#r-long').style.color = p.longest > 90 ? 'var(--bad)' : '';
    $('#r-plugs').textContent = p.plugs;
    const other = plan(p.L, p.W, p.n, swPos === 'corner' ? 'back' : 'corner', p.slack);
    let msg;
    if (p.spacing < 1.2) msg = '<b style="color:var(--bad)">Too crowded:</b> only ' + p.spacing.toFixed(2) + ' m of wall per PC. A desk needs about 1.2 m. Use a bigger room or fewer PCs.';
    else if (p.longest > 90) msg = '<b style="color:var(--bad)">Too long:</b> the longest run is ' + p.longest + ' m. With patch cords it would pass the 100 m limit. Move the switch to the back wall or add a second switch.';
    else msg = '<b>' + p.total + ' m</b> of cable, ' + p.boxes + ' box' + (p.boxes > 1 ? 'es' : '') + ' of 305 m. The ' + (swPos === 'corner' ? 'middle of the back wall' : 'front corner') + ' would need <b>' + other.total + ' m</b> (' + (other.total < p.total ? (p.total - other.total) + ' m less' : (other.total - p.total) + ' m more') + '). Each PC has ' + p.spacing.toFixed(1) + ' m of wall.';
    $('#pl-insight').innerHTML = msg;
    const rows = p.runs.map((r, i) => '<tr data-i="' + i + '"' + (hl === i ? ' style="outline:2px solid var(--signal)"' : '') + '><td>C' + pad(r.pc) + '</td><td>SW port ' + r.pc + '</td><td>PC ' + r.pc + '</td><td>' + r.wall + '</td><td' + (r.len > 90 ? ' class="bad"' : '') + '>' + r.len + ' m</td></tr>');
    rows.push('<tr data-i="up"' + (hl === 'up' ? ' style="outline:2px solid var(--signal)"' : '') + '><td>C' + pad(p.n + 1) + '</td><td>SW port ' + (p.n + 1) + '</td><td>Router</td><td>uplink</td><td' + (p.up > 90 ? ' class="bad"' : '') + '>' + p.up + ' m</td></tr>');
    $('#pl-tab').innerHTML = rows.join('');
    $$('#pl-tab tr').forEach(tr => tr.addEventListener('click', () => {
      const v = tr.dataset.i === 'up' ? 'up' : +tr.dataset.i;
      hl = hl === v ? null : v;
      runPlanner();
    }));
  }
  ['pl-L', 'pl-W', 'pl-n', 'pl-s'].forEach(id => $('#' + id).addEventListener('input', () => { hl = null; runPlanner(); }));
  Cls.seg($('#pl-sw'), v => { swPos = v; hl = null; runPlanner(); })('corner');
  window.P42.planner = () => cur;

  /* ---------- drawing exercise ---------- */
  const DS = $('#drsv');
  const DP = { sel: null, map: {} };
  const portXY = j => [108 + ((j - 1) % 8) * 19 + 7, 112 + Math.floor((j - 1) / 8) * 16 + 5];
  const pcXY = i => i <= 5 ? [20, 16 + (i - 1) * 46] : [296, 16 + (i - 6) * 46];
  const linesG = svg('g', {}, DS);
  svg('rect', { class: 'sw-b', x: 98, y: 98, width: 164, height: 50, rx: 6 }, DS);
  svg('text', { class: 'sw-t', x: 180, y: 92, 'text-anchor': 'middle' }, DS).textContent = '16-PORT SWITCH';
  for (let j = 1; j <= 16; j++) {
    const [x, y] = portXY(j);
    const g = svg('g', { class: 'dport', 'data-p': j, role: 'button', tabindex: '0', 'aria-label': 'Switch port ' + j }, DS);
    svg('rect', { x: x - 7, y: y - 5, width: 14, height: 10, rx: 1.5 }, g);
    svg('text', { x, y: j <= 8 ? y - 7 : y + 13, 'text-anchor': 'middle' }, g).textContent = j;
  }
  svg('rect', { class: 'pc-b', x: 160, y: 206, width: 40, height: 22, rx: 4 }, DS);
  svg('text', { class: 'pc-t', x: 180, y: 220, 'text-anchor': 'middle' }, DS).textContent = 'Router';
  const up16 = portXY(16);
  svg('path', { class: 'link w4', d: 'M' + up16[0] + ' ' + (up16[1] + 5) + ' C ' + up16[0] + ' 190, 190 180, 185 206' }, DS);
  DS.querySelector('[data-p="16"]').classList.add('used');
  for (let i = 1; i <= 10; i++) {
    const [x, y] = pcXY(i);
    const g = svg('g', { class: 'dpc', 'data-pc': i, role: 'button', tabindex: '0', 'aria-label': 'PC ' + i }, DS);
    svg('rect', { x, y, width: 44, height: 24, rx: 4 }, g);
    svg('text', { x: x + 22, y: y + 15, 'text-anchor': 'middle' }, g).textContent = 'PC-' + pad(i);
  }
  const dmsg = (t, cls) => { const m = $('#dr-msg'); m.className = 'msg' + (cls ? ' ' + cls : ''); m.textContent = t; };
  function drawLines() {
    linesG.innerHTML = '';
    Object.keys(DP.map).forEach(i => {
      i = +i;
      const [px, py] = pcXY(i), [qx, qy] = portXY(DP.map[i]);
      const sx = i <= 5 ? px + 44 : px, sy = py + 12;
      const top = DP.map[i] <= 8;
      const ey = top ? qy - 5 : qy + 5;
      svg('path', { class: 'link ' + (i <= 5 ? 'w1' : 'w2'), d: 'M' + sx + ' ' + sy + ' C ' + (sx + (i <= 5 ? 40 : -40)) + ' ' + sy + ', ' + qx + ' ' + (top ? ey - 40 : ey + 40) + ', ' + qx + ' ' + ey }, linesG);
    });
    $$('.dpc', DS).forEach(g => { const i = +g.dataset.pc; g.classList.toggle('done', DP.map[i] !== undefined); g.classList.toggle('sel', DP.sel === i); });
    $$('.dport', DS).forEach(g => { const j = +g.dataset.p; g.classList.remove('bad'); g.classList.toggle('used', j === 16 || Object.values(DP.map).includes(j)); });
    const ids = Object.keys(DP.map).map(Number).sort((a, b) => a - b);
    $('#dr-tab').innerHTML = ids.map(i => '<tr><td>C' + pad(i) + '</td><td>PC-' + pad(i) + '</td><td>SW port ' + DP.map[i] + '</td></tr>').join('') + '<tr><td>C11</td><td>SW port 16</td><td>Router (uplink)</td></tr>';
    if (ids.length === 10) dmsg('All 10 PCs patched: 11 of 16 ports used (10 PCs and the uplink), 5 spare. Copy this table into your record book.', 'ok');
  }
  function pickPC(i) { DP.sel = i; drawLines(); dmsg('PC-' + pad(i) + ' selected. Now tap a free switch port.'); }
  function pickPort(j) {
    if (DP.sel === null) { dmsg('Tap a PC first, then a port.', 'bad'); return; }
    const owner = Object.keys(DP.map).find(i => DP.map[i] === j && +i !== DP.sel);
    if (j === 16 || owner) {
      drawLines();
      DS.querySelector('[data-p="' + j + '"]').classList.add('bad');
      dmsg('Port ' + j + ' is already used by ' + (j === 16 ? 'the uplink to the router' : 'PC-' + pad(+owner)) + '. One port takes one cable. Pick a free port.', 'bad');
      return;
    }
    DP.map[DP.sel] = j;
    const done = DP.sel; DP.sel = null; drawLines();
    if (Object.keys(DP.map).length < 10) dmsg('Cable C' + pad(done) + ' drawn: PC-' + pad(done) + ' to port ' + j + '. Tap the next PC.', 'ok');
  }
  $$('.dpc', DS).forEach(g => { const f = () => pickPC(+g.dataset.pc); g.addEventListener('click', f); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } }); });
  $$('.dport', DS).forEach(g => { const f = () => pickPort(+g.dataset.p); g.addEventListener('click', f); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } }); });
  $('#dr-reset').addEventListener('click', () => { DP.sel = null; DP.map = {}; drawLines(); dmsg('Tap PC 1 to start.'); });
  $('#dr-auto').addEventListener('click', () => { DP.sel = null; for (let i = 1; i <= 10; i++) DP.map[i] = i; drawLines(); });
  drawLines();
  window.P42.draw = DP;

  document.addEventListener('DOMContentLoaded', () => U4.init());
})();
