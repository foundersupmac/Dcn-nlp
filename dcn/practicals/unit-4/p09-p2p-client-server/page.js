/* Practical guide page script. Uses Cls (core.js) and Path (path.js). */
(function () {
  'use strict';
  const { svg, $, $$, seg } = window.Cls;

  /* ---------- copy buttons for command blocks ---------- */
  function copyText(t, done) {
    const fall = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        done(!!ok);
      } catch (e) { done(false); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => done(true), fall);
    else fall();
  }
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
    const src = document.getElementById(b.dataset.copy);
    if (!src) return;
    copyText(src.textContent, ok => {
      b.classList.toggle('done', ok);
      b.textContent = ok ? 'Copied' : 'Select and copy';
      setTimeout(() => { b.classList.remove('done'); b.textContent = 'Copy'; }, 1800);
    });
  }));

  /* ---------- annotated outputs: tap a line to read what it means ---------- */
  $$('.anno').forEach(a => {
    const note = $('.anote', a);
    const lines = $$('.al', a);
    const pick = l => {
      lines.forEach(x => x.classList.toggle('on', x === l));
      note.innerHTML = '<b>' + l.textContent.trim().replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])).slice(0, 60) + '</b><br>' + l.dataset.note;
    };
    lines.forEach(l => {
      l.addEventListener('click', () => pick(l));
      l.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(l); } });
    });
  });

  /* ---------- operating-system tabs ---------- */
  $$('.ostabs').forEach(t => {
    const grp = t.dataset.group;
    const panels = $$('[data-os][data-group="' + grp + '"]');
    const pick = seg(t, v => panels.forEach(p => { p.hidden = p.dataset.os !== v; }));
    pick($('button', t).dataset.v);
  });

  /* ---------- procedure ticks: students tick each step as they finish it ---------- */
  $$('ol.proc .tick input').forEach(c => c.addEventListener('change', () => {
    const li = c.closest('li');
    li.classList.toggle('ticked', c.checked);
    const ol = c.closest('ol.proc');
    const out = ol && ol.dataset.count && document.getElementById(ol.dataset.count);
    if (out) {
      const all = $$('.tick input', ol), n = all.filter(x => x.checked).length;
      out.textContent = n + ' of ' + all.length + ' steps done';
      out.className = 'msg ' + (n === all.length ? 'ok' : '');
    }
  }));

  /* ---------- practical map: label the stops as practicals, not lectures ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    $$('.pmap').forEach(m => {
      const card = $('.ucard', m);
      const ns = $$('.unode', m);
      const show = n => {
        card.innerHTML = '<span class="tag">Practical ' + n.dataset.n + (n.classList.contains('here') ? ' · this practical' : '') + '</span><br><b>' +
          n.dataset.story + '</b><br>' + (n.classList.contains('here') ? '<span class="dim">You are on this page.</span>' : '<a href="' + n.dataset.href + '">Open practical ' + n.dataset.n + '</a>');
      };
      ns.forEach(n => n.addEventListener('click', () => show(n)));
      show($('.unode.here', m) || ns[0]);
    });
  });

  const PG = {};
  /* ===== 4.9 P2P and client-server: who-serves-whom scene, failure lab, distribution lab ===== */
  const SV = $('#ps-svg');
  const P = { c1: [66, 54], c2: [294, 54], c3: [66, 206], st: [294, 206], sw: [180, 130] };
  const NAME = { c1: 'Counter 1', c2: 'Counter 2', c3: 'Counter 3', st: 'Stock PC' };
  /* physical cables */
  ['c1', 'c2', 'c3', 'st'].forEach(k => svg('line', { class: 'link wb', x1: P.sw[0], y1: P.sw[1], x2: P[k][0], y2: P[k][1], style: 'stroke-width:2;opacity:.45' }, SV));
  const sw = svg('g', {}, SV);
  svg('rect', { class: 'n-body', x: P.sw[0] - 26, y: P.sw[1] - 12, width: 52, height: 24, rx: 7 }, sw);
  svg('text', { class: 'n-small', x: P.sw[0], y: P.sw[1] + 4, 'text-anchor': 'middle' }, sw).textContent = 'switch';
  /* flows: curved paths, offset so request and data do not overlap; diagonals bend away from the switch */
  const flows = {};
  const ORDER = ['c1', 'c2', 'c3', 'st'];
  const BEND = { 'c2c3': -70, 'c1st': -70, 'c1c3': 0, 'c1c2': 0, 'c2st': 0, 'c3st': 0 };
  function flow(id, a, b, cls, off) {
    const [p, q] = ORDER.indexOf(a) < ORDER.indexOf(b) ? [a, b] : [b, a];
    const [x1, y1] = P[p], [x2, y2] = P[q];
    const L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
    const bend = BEND[p + q] || 0;
    const sh = 44 / L;
    const s1 = [x1 + (x2 - x1) * sh + nx * off, y1 + (y2 - y1) * sh + ny * off];
    const s2 = [x2 - (x2 - x1) * sh + nx * off, y2 - (y2 - y1) * sh + ny * off];
    const c = [(x1 + x2) / 2 + nx * (bend + off), (y1 + y2) / 2 + ny * (bend + off)];
    const [from, to] = p === a ? [s1, s2] : [s2, s1];
    const r = v => Math.round(v * 10) / 10;
    const d = 'M' + r(from[0]) + ' ' + r(from[1]) + ' Q' + r(c[0]) + ' ' + r(c[1]) + ' ' + r(to[0]) + ' ' + r(to[1]);
    flows[id] = svg('path', { class: 'link ' + cls, d, 'data-k': id }, SV);
  }
  const pairs = [['c2', 'c1'], ['c3', 'c2'], ['c1', 'st'], ['c2', 'st'], ['c3', 'st']];
  /* requests on one side of the pair, data on the other */
  pairs.forEach(([a, b]) => { flow('q-' + a + b, a, b, 'w1', 5); flow('r-' + b + a, b, a, 'w2', -5); });
  /* swarm: peers exchange pieces */
  [['c1', 'c2'], ['c2', 'c3'], ['c3', 'c1']].forEach(([a, b]) => flow('x-' + a + b, a, b, 'w3', 0));
  flow('seed', 'st', 'c1', 'w2', -12);
  /* PCs */
  const nodes = {};
  ['c1', 'c2', 'c3', 'st'].forEach(k => {
    const g = svg('g', {}, SV);
    svg('rect', { class: 'n-body', x: P[k][0] - 46, y: P[k][1] - 17, width: 92, height: 34, rx: 9 }, g);
    svg('text', { class: 'n-label', x: P[k][0], y: P[k][1] - 2, 'text-anchor': 'middle', style: 'font-size:10px' }, g).textContent = NAME[k];
    const sub = svg('text', { class: 'n-small', x: P[k][0], y: P[k][1] + 11, 'text-anchor': 'middle' }, g);
    nodes[k] = { g, sub };
  });
  const tag = (x, y, anchor) => svg('text', { class: 'svgtag', x, y, 'text-anchor': anchor || 'middle' }, SV);
  const tags = { c1: tag(66, 30), c2: tag(294, 30), c3: tag(66, 238), st: tag(294, 238), mid: tag(180, 256) };
  const K = {
    lan: [['wbase', 'Grey: cables to the switch (never change)']],
    p2p: [['w1', 'Blue: request'], ['w2', 'Orange: file coming back'], ['wbase', 'Grey: cables']],
    off: [['w1', 'Blue: request'], ['w2', 'Orange: file coming back'], ['bad', 'Red dashed: request fails, peer is off', 1]],
    cs: [['w1', 'Blue: HTTP request to the server'], ['w2', 'Orange: page coming back']],
    load: [['w1', 'Blue: 30 requests'], ['w2', 'Orange: 30 copies leave one link'], ['bad', 'Red: server overloaded']],
    swarm: [['w2', 'Orange: server sends pieces once'], ['w3', 'Purple: peers swap pieces']],
    mix: [['w1', 'Blue: requests'], ['w2', 'Orange: data back'], ['ok', 'Green: working plan']]
  };
  const S = [
    { key: K.lan, count: 'Roles: <b>none yet</b>' },
    { flows: ['q-c2c1', 'r-c1c2'], role: { c1: 'server', c2: 'client' }, tags: { c1: 'shares Bills' }, key: K.p2p, count: 'Servers: <b>1</b> (Counter 1)' },
    { flows: ['q-c2c1', 'r-c1c2', 'q-c3c2', 'r-c2c3'], role: { c1: 'server', c2: 'client+server', c3: 'client' }, tags: { c1: 'shares Bills', c2: 'shares Returns' }, key: K.p2p, count: 'Counter 2 is: <b>both</b>' },
    { flows: ['q-c3c2', 'r-c2c3'], on: ['c1'], role: { c1: 'going off?', c2: 'client+server', c3: 'client' }, tags: { c1: 'shares Bills', c2: 'shares Returns' }, key: K.p2p, count: 'Bills reachable: <b>?</b>' },
    { flows: ['q-c3c2', 'r-c2c3'], dead: ['q-c2c1'], off: ['c1'], role: { c1: 'OFF', c2: 'client+server', c3: 'client' }, tags: { c1: 'Bills unreachable', c2: 'shares Returns' }, key: K.off, count: 'Bills: <b style="color:var(--bad)">lost</b> · Returns: <b style="color:var(--ok)">fine</b>' },
    { flows: ['q-c1st', 'r-stc1', 'q-c2st', 'r-stc2', 'q-c3st', 'r-stc3'], role: { c1: 'client', c2: 'client', c3: 'client', st: 'web server' }, on: ['st'], tags: { st: 'price list' }, key: K.cs, count: 'Servers: <b>1</b> · clients: <b>3</b>' },
    { flows: ['q-c1st', 'r-stc1', 'q-c2st', 'r-stc2', 'q-c3st', 'r-stc3'], role: { c1: '.11 : 50422', c2: '.12 : 50431', c3: '.13 : 50440', st: '.20 : 8000' }, on: ['st'], tags: { st: 'listens on 8000', mid: 'to 192.168.10.20:8000' }, key: K.cs, count: 'Server socket: <b>192.168.10.20:8000</b>' },
    { flows: ['q-c1st', 'q-c2st', 'q-c3st'], role: { c1: '10 phones', c2: '10 phones', c3: '10 tablets', st: 'web server' }, on: ['st'], tags: { st: '50 MB catalogue' }, key: K.cs, count: 'Limit: <b>?</b>' },
    { flows: ['q-c1st', 'r-stc1', 'q-c2st', 'r-stc2', 'q-c3st', 'r-stc3'], bad: ['st'], role: { c1: '10 phones', c2: '10 phones', c3: '10 tablets', st: 'overloaded' }, tags: { st: '30 copies, 20 Mbps', mid: '30 × 400 / 20 = 600 s' }, key: K.load, count: 'Time: <b style="color:var(--bad)">600 s</b>' },
    { flows: ['seed', 'x-c1c2', 'x-c2c3', 'x-c3c1'], role: { c1: 'peer', c2: 'peer', c3: 'peer', st: 'seed' }, tags: { st: 'sends pieces once', mid: 'every peer uploads too' }, key: K.swarm, count: 'Upload capacity: <b>grows</b>' },
    { flows: ['q-c2c1', 'r-c1c2', 'q-c1st', 'r-stc1', 'q-c2st', 'r-stc2', 'q-c3st', 'r-stc3'], good2: ['st', 'c1', 'c2', 'c3'], role: { c1: 'peer', c2: 'peer', c3: 'peer', st: 'server' }, tags: { c1: 'shares Bills', st: 'price list' }, key: K.mix, count: 'Meera: <b style="color:var(--ok)">both models</b>' }
  ];
  const keyEl = $('#ps-key');
  function render(i) {
    const st = S[i] || S[0];
    Object.entries(flows).forEach(([k, l]) => {
      const vis = (st.flows || []).includes(k) || (st.dead || []).includes(k);
      l.style.display = vis ? '' : 'none';
      l.classList.toggle('hot', (st.flows || []).includes(k));
      l.classList.toggle('dead', (st.dead || []).includes(k));
    });
    Object.entries(nodes).forEach(([k, n]) => {
      n.g.classList.toggle('n-on', (st.on || []).includes(k));
      n.g.classList.toggle('n-off', (st.off || []).includes(k));
      n.g.classList.toggle('n-bad', (st.bad || []).includes(k));
      n.g.classList.toggle('n-good', (st.good2 || []).includes(k));
      n.g.classList.toggle('n-dim', (st.off || []).includes(k));
      n.sub.textContent = (st.role || {})[k] || '';
    });
    Object.entries(tags).forEach(([k, t]) => { t.textContent = (st.tags || {})[k] || ''; });
    $('#ps-count').innerHTML = st.count;
    keyEl.innerHTML = (st.key || []).map(([c, t, d]) => '<span><i' + (d ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
  }
  render(0);
  Path.scrolly($('#ps-scrolly'), i => render(i));

  /* ---------- what still works ---------- */
  const TASKS = [
    ['Counter 2 opens Bills (shared by Counter 1)', ['c2', 'c1']],
    ['Counter 3 opens Returns (shared by Counter 2)', ['c3', 'c2']],
    ['Counter 1 opens the price list (Stock PC server)', ['c1', 'st']],
    ['Counter 2 opens the price list (Stock PC server)', ['c2', 'st']],
    ['Counter 3 opens the price list (Stock PC server)', ['c3', 'st']]
  ];
  const offSet = new Set();
  const offBtns = $$('#off-pcs button');
  function drawOff() {
    offBtns.forEach(b => { b.setAttribute('aria-pressed', offSet.has(b.dataset.v) ? 'true' : 'false'); b.textContent = NAME[b.dataset.v] + (offSet.has(b.dataset.v) ? ': off' : ''); });
    let fails = 0;
    $('#off-tasks').innerHTML = TASKS.map(([t, need]) => {
      const okk = need.every(k => !offSet.has(k));
      if (!okk) fails++;
      return '<li class="' + (okk ? 'done' : 'failt') + '" style="' + (okk ? '' : 'background:var(--bad-soft);border-color:var(--bad)') + '">' + (okk ? '<span class="hl-ok">Works:</span> ' : '<span class="hl-bad">Fails:</span> ') + t + '</li>';
    }).join('');
    const msg = offSet.size === 0 ? 'All PCs on: all <b>5</b> tasks work. Switch one off.'
      : offSet.has('st') ? '<b>' + fails + '</b> of 5 tasks fail. With the server off, <b>every</b> client loses the price list at once: a single point of failure.'
      : '<b>' + fails + '</b> of 5 tasks fail. A peer that is off takes away only its <b>own</b> share (and its own use of others).';
    $('#off-insight').innerHTML = msg;
    PG.offFails = fails;
  }
  offBtns.forEach(b => b.addEventListener('click', () => { const k = b.dataset.v; if (offSet.has(k)) offSet.delete(k); else offSet.add(k); drawOff(); }));
  drawOff();

  /* ---------- distribution time lab ---------- */
  function dist(N, Fmb, us, u, d) {
    const F = Fmb * 8;
    const cs = Math.max(N * F / us, F / d);
    const p2p = Math.max(F / us, F / d, N * F / (us + N * u));
    return { cs, p2p, F };
  }
  PG.dist = dist;
  const fmt = s => s >= 100 ? Math.round(s) + ' s' : (Math.round(s * 10) / 10) + ' s';
  PG.fmt = fmt;
  const ids = ['n', 'f', 'us', 'u', 'd'];
  function drawDist() {
    const v = {};
    ids.forEach(k => { v[k] = +$('#ds-' + k).value; $('#ds-' + k + 'v').textContent = v[k]; });
    const r = dist(v.n, v.f, v.us, v.u, v.d);
    const max = Math.max(r.cs, r.p2p);
    $('#ds-bcs').style.width = Math.max(2, r.cs / max * 100) + '%';
    $('#ds-bp2p').style.width = Math.max(2, r.p2p / max * 100) + '%';
    $('#ds-cs').textContent = fmt(r.cs);
    $('#ds-p2p').textContent = fmt(r.p2p);
    const ratio = r.cs / r.p2p;
    let why;
    if (r.cs === r.F / v.d) why = 'Client-server is limited by the slowest <b>download</b> here, not by the server.';
    else why = 'Client-server is limited by the <b>server upload</b>: N × F / u(s) = ' + v.n + ' × ' + r.F + ' / ' + v.us + '.';
    $('#ds-insight').innerHTML = 'F = ' + v.f + ' MB = <b>' + r.F + ' Mbit</b>. ' + why + ' ' +
      (ratio > 1.05 ? 'Peer-to-peer is <b>' + (Math.round(ratio * 10) / 10) + ' times</b> faster, because ' + v.n + ' peers add ' + (v.n * v.u) + ' Mbps of upload.'
        : (v.u === 0 ? 'With peer upload 0, peers add nothing: P2P is no faster.' : 'Here the two models take about the same time.'));
  }
  ids.forEach(k => $('#ds-' + k).addEventListener('input', drawDist));
  drawDist();

  window.PracticalPage = PG;
})();
