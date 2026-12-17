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
  /* ===== 4.10 Proxy server: request scene, Squid request simulator ===== */
  /* ---------- helpers shared by the scene and the simulator ---------- */
  const ip2n = ip => ip.split('.').reduce((a, b) => a * 256 + (+b), 0);
  const inNet = (ip, net, pre) => { const size = Math.pow(2, 32 - pre); return Math.floor(ip2n(ip) / size) === Math.floor(ip2n(net) / size); };
  PG.inNet = inNet;
  const BLOCKED = ['.facebook.com', '.instagram.com'];
  const dstMatch = (host, list) => list.some(d => host === d.slice(1) || host.endsWith(d));
  const ACLS = {
    blocked_sites: (c, h) => dstMatch(h, BLOCKED),
    localhost: c => c === '127.0.0.1',
    lab_net: c => inNet(c, '192.168.10.0', 24),
    all: () => true
  };
  const RULES = [['deny', 'blocked_sites'], ['allow', 'localhost'], ['allow', 'lab_net'], ['deny', 'all']];
  const rulesFor = swap => swap ? [RULES[2], RULES[0], RULES[1], RULES[3]] : RULES.slice();
  /* first matching http_access line decides; returns [index (0-based), action] */
  function match(client, host, swap) {
    const rs = rulesFor(swap);
    for (let i = 0; i < rs.length; i++) if (ACLS[rs[i][1]](client, host)) return [i, rs[i][0], rs];
    return [-1, 'deny', rs];
  }
  PG.match = match;

  /* ---------- the scene ---------- */
  const SV = $('#px-svg');
  const P = { a: [48, 50], b: [48, 130], g: [48, 212], px: [168, 130], ws: [312, 50], go: [312, 130], fb: [312, 212] };
  const NAME = { a: 'Phone A', b: 'Phone B', g: 'Guest', px: 'Squid proxy', ws: 'Catalogue', go: 'google.com', fb: 'facebook.com' };
  const W = { a: 76, b: 76, g: 76, px: 92, ws: 84, go: 84, fb: 84 };
  const L = {};
  const line = (id, d) => { L[id] = svg('path', { class: 'link w1', d, 'data-k': id }, SV); };
  /* direct paths (no proxy): above and through the middle */
  line('dA', 'M86 44 L270 44');
  line('dB', 'M86 126 Q178 70 270 56');
  /* phones to proxy */
  line('aP', 'M86 56 L122 118');
  line('bP', 'M86 130 L122 130');
  line('gP', 'M86 206 L122 142');
  /* proxy to the internet side */
  line('pS', 'M214 118 L270 56');
  line('pG', 'M214 130 L270 130');
  line('pF', 'M214 142 L270 206');
  const nodes = {};
  Object.keys(P).forEach(k => {
    const g = svg('g', {}, SV);
    svg('rect', { class: 'n-body', x: P[k][0] - W[k] / 2, y: P[k][1] - (k === 'px' ? 20 : 17), width: W[k], height: k === 'px' ? 40 : 34, rx: 9 }, g);
    svg('text', { class: 'n-label', x: P[k][0], y: P[k][1] - 2, 'text-anchor': 'middle', style: 'font-size:10px' }, g).textContent = NAME[k];
    const sub = svg('text', { class: 'n-small', x: P[k][0], y: P[k][1] + 11, 'text-anchor': 'middle' }, g);
    nodes[k] = { g, sub };
  });
  /* the cache drawer under the proxy */
  const cacheG = svg('g', {}, SV);
  svg('rect', { class: 'n-body', x: 126, y: 156, width: 84, height: 22, rx: 6 }, cacheG);
  const cacheT = svg('text', { class: 'n-small', x: 168, y: 171, 'text-anchor': 'middle' }, cacheG);
  const tag = (x, y) => svg('text', { class: 'svgtag', x, y, 'text-anchor': 'middle' }, SV);
  const tags = { a: tag(48, 26), b: tag(48, 162), g: tag(48, 244), px: tag(168, 102), ws: tag(312, 26), fb: tag(312, 244), mid: tag(180, 258) };
  const K = {
    direct: [['w2', 'Orange: traffic on the internet line']],
    setup: [['w1', 'Blue: browser sends requests to 192.168.10.5:3128']],
    miss: [['w1', 'Blue: request to the proxy'], ['w2', 'Orange: proxy fetches over the internet']],
    ask: [['w1', 'Blue: request to the proxy']],
    hit: [['ok', 'Green: answered from the cache'], ['wbase', 'Internet line idle']],
    deny: [['bad', 'Red: denied by the proxy (403)', 1]],
    tunnel: [['w3', 'Purple: CONNECT tunnel, encrypted bytes']],
    log: [['w1', 'Blue: every request passes the proxy'], ['ok', 'Green: 1 hit'], ['bad', 'Red: 2 denied', 1]]
  };
  const S = [
    { links: { dA: 'w2 hot', dB: 'w2 hot' }, hide: ['px'], tags: { ws: '300 KB catalogue', mid: '2 phones × 300 KB = 600 KB' }, sub: { a: 'downloads', b: 'downloads' }, key: K.direct, count: 'Internet line: <b>600 KB</b>' },
    { links: { aP: 'w1', bP: 'w1', gP: 'w1' }, on: ['px'], cache: 'cache: empty', sub: { px: '192.168.10.5', a: '.10.21', b: '.10.22', g: '.11.7' }, tags: { px: 'port 3128' }, key: K.setup, count: 'Proxy: <b>192.168.10.5:3128</b>' },
    { links: { aP: 'w1 hot', pS: 'w2 hot' }, on: ['px'], cache: 'catalogue.pdf', sub: { px: 'MISS', a: '.10.21', b: '.10.22' }, tags: { a: 'TCP_MISS/200', ws: 'sends 300 KB once' }, key: K.miss, count: 'Internet line: <b>300 KB</b>' },
    { links: { bP: 'w1 hot' }, on: ['px'], cache: 'catalogue.pdf', sub: { px: '?', b: 'same URL' }, tags: { b: 'asks for catalogue' }, key: K.ask, count: 'Served from: <b>?</b>' },
    { links: { bP: 'good hot' }, good: ['px', 'b'], cache: 'catalogue.pdf', sub: { px: 'HIT', b: 'got it in 2 ms' }, tags: { b: 'TCP_MEM_HIT/200', mid: 'internet line: 0 KB more' }, key: K.hit, count: 'Hit ratio: <b style="color:var(--ok)">1 / 2 = 50%</b>' },
    { links: { aP: 'dead' }, bad: ['px'], dim: ['fb'], cache: 'catalogue.pdf', sub: { px: 'DENIED', a: '.10.21', fb: 'never asked' }, tags: { a: '403 Forbidden', px: 'deny blocked_sites', fb: 'blocked' }, key: K.deny, count: 'Result: <b style="color:var(--bad)">TCP_DENIED/403</b>' },
    { links: { gP: 'w1 hot' }, on: ['px'], cache: 'catalogue.pdf', sub: { px: '?', g: '192.168.11.7' }, tags: { g: 'guest Wi-Fi' }, key: K.ask, count: 'Allowed: <b>?</b>' },
    { links: { gP: 'dead' }, bad: ['px', 'g'], cache: 'catalogue.pdf', sub: { px: 'DENIED', g: '192.168.11.7' }, tags: { g: 'not in lab_net', px: 'rule 4: deny all', mid: 'rules 1, 2, 3 did not match' }, key: K.deny, count: 'Matched: <b style="color:var(--bad)">rule 4</b>' },
    { links: { aP: 'w3 hot', pG: 'w3 hot' }, on: ['px'], cache: 'catalogue.pdf', sub: { px: 'TUNNEL', a: '.10.21', go: 'port 443' }, tags: { a: 'CONNECT :443', px: 'sees host only', mid: 'encrypted: nothing to cache' }, key: K.tunnel, count: 'Cache: <b>cannot store HTTPS</b>' },
    { links: { aP: 'w1', bP: 'good', gP: 'dead', pS: 'w2', pG: 'w3' }, good: ['px'], cache: 'catalogue.pdf', sub: { px: 'access.log', a: '3 lines', b: '1 line', g: '1 line' }, tags: { mid: '5 requests, 1 hit, 2 denied, 1 tunnel' }, key: K.log, count: 'Log lines: <b>5</b>' }
  ];
  const keyEl = $('#px-key');
  const keyHtml = k => (k || []).map(([c, t, d]) => '<span><i' + (d ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
  function render(i) {
    const st = S[i] || S[0];
    Object.entries(L).forEach(([k, l]) => {
      const c = (st.links || {})[k];
      l.style.display = c ? '' : 'none';
      l.setAttribute('class', 'link ' + (c || 'w1'));
    });
    Object.entries(nodes).forEach(([k, n]) => {
      n.g.style.display = (st.hide || []).includes(k) ? 'none' : '';
      n.g.classList.toggle('n-on', (st.on || []).includes(k));
      n.g.classList.toggle('n-good', (st.good || []).includes(k));
      n.g.classList.toggle('n-bad', (st.bad || []).includes(k));
      n.g.classList.toggle('n-dim', (st.dim || []).includes(k));
      n.sub.textContent = (st.sub || {})[k] || '';
    });
    cacheG.style.display = st.cache ? '' : 'none';
    cacheT.textContent = st.cache || '';
    Object.entries(tags).forEach(([k, t]) => { t.textContent = (st.tags || {})[k] || ''; });
    $('#px-count').innerHTML = st.count;
    keyEl.innerHTML = keyHtml(st.key);
  }
  render(0);
  Path.scrolly($('#px-scrolly'), i => render(i));

  /* ---------- request simulator ---------- */
  const URLS = [
    { u: 'http://192.168.10.20:8000/catalogue.pdf', host: '192.168.10.20', ip: '192.168.10.20', bytes: 307200, type: 'application/pdf' },
    { u: 'http://192.168.10.20:8000/index.html', host: '192.168.10.20', ip: '192.168.10.20', bytes: 2048, type: 'text/html' },
    { u: 'https://www.google.com/', host: 'www.google.com', ip: '142.250.183.4', https: true, bytes: 6403 },
    { u: 'http://www.facebook.com/', host: 'www.facebook.com', ip: '157.240.16.35', bytes: 58000, type: 'text/html' },
    { u: 'https://www.instagram.com/', host: 'www.instagram.com', ip: '157.240.16.174', https: true, bytes: 9000 }
  ];
  PG.URLS = URLS;
  const T0 = 1797396302; /* 16 Dec 2026, 10:15:02 IST */
  const state = { cache: new Set(), log: [], n: 0, h: 0, kb: 0 };
  PG.state = state;
  /* pure function: what happens to one request (does not change state) */
  function decide(client, ui, on, swap, cached) {
    const url = URLS[ui];
    if (!on) return { code: 'DIRECT', rule: -1 };
    const [ri, act] = match(client, url.host, swap);
    if (act === 'deny') return { code: 'TCP_DENIED/403', rule: ri, bytes: 3871 };
    if (url.https) return { code: 'TCP_TUNNEL/200', rule: ri, bytes: url.bytes };
    if (cached) return { code: 'TCP_MEM_HIT/200', rule: ri, bytes: url.bytes + 326 };
    return { code: 'TCP_MISS/200', rule: ri, bytes: url.bytes + 319 };
  }
  PG.decide = decide;
  const pad = (s, n) => (' '.repeat(n) + s).slice(-n);
  function logLine(client, url, r, k) {
    const t = (T0 + k * 6.4).toFixed(3);
    const ms = { 'TCP_MISS/200': 245, 'TCP_MEM_HIT/200': 2, 'TCP_DENIED/403': 0, 'TCP_TUNNEL/200': 6110 }[r.code];
    const method = url.https ? 'CONNECT' : 'GET';
    const target = url.https ? url.host + ':443' : url.u;
    const hier = (r.code === 'TCP_MISS/200' || r.code === 'TCP_TUNNEL/200') ? 'HIER_DIRECT/' + url.ip : 'HIER_NONE/-';
    const type = r.code === 'TCP_DENIED/403' ? 'text/html' : (url.https ? '-' : url.type);
    return t + ' ' + pad(ms, 6) + ' ' + client + ' ' + r.code + ' ' + r.bytes + ' ' + method + ' ' + target + ' - ' + hier + ' ' + type;
  }
  PG.logLine = logLine;
  /* simulator drawing */
  const SIM = $('#px-sim');
  const sl = {
    cp: svg('path', { class: 'link w1', d: 'M78 65 L136 65' }, SIM),
    pd: svg('path', { class: 'link w2', d: 'M224 65 L282 65' }, SIM),
    dd: svg('path', { class: 'link w2', d: 'M60 46 Q180 -6 300 46' }, SIM)
  };
  const sn = {};
  [['c', 40, 'Client'], ['p', 180, 'Squid'], ['d', 320, 'Web site']].forEach(([k, x, t]) => {
    const g = svg('g', {}, SIM);
    svg('rect', { class: 'n-body', x: x - 38, y: 48, width: 76, height: 34, rx: 9 }, g);
    const lab = svg('text', { class: 'n-label', x, y: 63, 'text-anchor': 'middle', style: 'font-size:10px' }, g); lab.textContent = t;
    const sub = svg('text', { class: 'n-small', x, y: 76, 'text-anchor': 'middle' }, g);
    sn[k] = { g, lab, sub };
  });
  const simTag = svg('text', { class: 'svgtag', x: 180, y: 112, 'text-anchor': 'middle' }, SIM);
  const simKey = $('#px-simkey');
  function drawSim(r, client, url) {
    const show = (k, cls) => { sl[k].style.display = cls ? '' : 'none'; if (cls) sl[k].setAttribute('class', 'link ' + cls); };
    ['c', 'p', 'd'].forEach(k => sn[k].g.classList.remove('n-good', 'n-bad', 'n-dim', 'n-on'));
    sn.c.sub.textContent = client || '';
    sn.d.sub.textContent = url ? url.host.replace(/^www\./, '').slice(0, 16) : '';
    sn.p.g.style.opacity = '';
    let key = [], t = '';
    if (!r) { show('cp', 'w1'); show('pd', 'w2'); show('dd', ''); sn.p.sub.textContent = '192.168.10.5'; key = [['w1', 'Blue: to the proxy'], ['w2', 'Orange: internet line']]; }
    else if (r.code === 'DIRECT') { show('cp', ''); show('pd', ''); show('dd', 'w2 hot'); sn.p.g.style.opacity = '.35'; sn.p.sub.textContent = 'not used'; t = 'Straight to the site: no cache, no block, no log'; key = [['w2', 'Orange: direct over the internet']]; }
    else if (r.code === 'TCP_DENIED/403') { show('cp', 'dead'); show('pd', ''); show('dd', ''); sn.p.g.classList.add('n-bad'); sn.d.g.classList.add('n-dim'); sn.p.sub.textContent = 'DENIED'; t = '403 Forbidden from the proxy itself'; key = [['bad', 'Red: denied by an http_access rule', 1]]; }
    else if (r.code === 'TCP_MEM_HIT/200') { show('cp', 'good hot'); show('pd', ''); show('dd', ''); sn.p.g.classList.add('n-good'); sn.d.g.classList.add('n-dim'); sn.p.sub.textContent = 'HIT'; t = 'From the cache: the web site is not contacted'; key = [['ok', 'Green: served from the cache']]; }
    else if (r.code === 'TCP_TUNNEL/200') { show('cp', 'w3 hot'); show('pd', 'w3 hot'); show('dd', ''); sn.p.g.classList.add('n-on'); sn.p.sub.textContent = 'TUNNEL'; t = 'CONNECT tunnel: encrypted, not cached'; key = [['w3', 'Purple: HTTPS tunnel']]; }
    else { show('cp', 'w1 hot'); show('pd', 'w2 hot'); show('dd', ''); sn.p.g.classList.add('n-on'); sn.p.sub.textContent = 'MISS'; t = 'Fetched over the internet, copy kept'; key = [['w1', 'Blue: request to the proxy'], ['w2', 'Orange: fetched over the internet']]; }
    simTag.textContent = t;
    simKey.innerHTML = keyHtml(key);
  }
  function drawRules(swap, hitIdx, act) {
    const rs = rulesFor(swap);
    $('#px-rules').innerHTML = rs.map((r, i) => {
      const txt = (i + 1) + '. http_access ' + r[0] + ' ' + r[1];
      if (i !== hitIdx) return '<span class="al0">' + txt + '</span>';
      return '<span class="' + (act === 'deny' ? 'hl-bad' : 'hl-ok') + '"><b>' + txt + '   (matched first)</b></span>';
    }).join('\n');
  }
  function readouts() {
    $('#px-n').textContent = state.n;
    $('#px-h').textContent = state.h;
    $('#px-r').textContent = state.n ? (Math.round(state.h / state.n * 1000) / 10) + '%' : '0%';
    $('#px-kb').textContent = Math.round(state.kb * 10) / 10;
    $('#px-log').textContent = state.log.length ? state.log.join('\n') : '(empty)';
  }
  function send() {
    const client = $('#px-client').value, ui = +$('#px-url').value, url = URLS[ui];
    const on = $('#px-on').checked, swap = $('#px-swap').checked;
    const r = decide(client, ui, on, swap, state.cache.has(url.u));
    drawSim(r, client, url);
    drawRules(swap, r.rule, r.code === 'TCP_DENIED/403' ? 'deny' : 'allow');
    let msg;
    if (r.code === 'DIRECT') msg = 'Proxy not in use: the browser went straight to <b>' + url.host + '</b>. Blocked sites load, nothing is cached and the proxy log stays silent.';
    else {
      state.n++;
      if (r.code === 'TCP_MEM_HIT/200') { state.h++; state.kb += url.bytes / 1024; }
      if (r.code === 'TCP_MISS/200') state.cache.add(url.u);
      state.log.push(logLine(client, url, r, state.log.length));
      const rn = 'rule ' + (r.rule + 1);
      msg = {
        'TCP_DENIED/403': '<b>TCP_DENIED/403</b>: ' + rn + ' matched first and says deny.' + (client.startsWith('192.168.11.') ? ' The guest network is not in lab_net.' : ''),
        'TCP_MISS/200': '<b>TCP_MISS/200</b>: allowed by ' + rn + '. Not in the cache, so Squid fetched it and kept a copy. Send it again for a hit.',
        'TCP_MEM_HIT/200': '<b>TCP_MEM_HIT/200</b>: allowed by ' + rn + ' and served from memory. ' + Math.round(url.bytes / 1024 * 10) / 10 + ' KB did not cross the internet line.',
        'TCP_TUNNEL/200': '<b>TCP_TUNNEL/200</b>: allowed by ' + rn + '. HTTPS goes through a CONNECT tunnel; Squid cannot cache it.'
      }[r.code];
      if (swap && r.code !== 'TCP_DENIED/403' && dstMatch(url.host, BLOCKED)) msg += ' <b>The block failed</b>: "allow lab_net" is now above "deny blocked_sites".';
    }
    const m = $('#px-msg');
    m.innerHTML = msg;
    m.className = 'msg ' + (r.code === 'TCP_DENIED/403' ? 'bad' : (r.code === 'TCP_MEM_HIT/200' ? 'ok' : ''));
    readouts();
    PG.last = r;
    return r;
  }
  PG.send = send;
  $('#px-send').addEventListener('click', send);
  $('#px-clear').addEventListener('click', () => {
    state.cache.clear(); state.log.length = 0; state.n = 0; state.h = 0; state.kb = 0;
    readouts(); drawSim(null); drawRules($('#px-swap').checked, -1);
    $('#px-msg').className = 'msg'; $('#px-msg').textContent = 'Cache and log emptied. Send a request.';
  });
  $('#px-swap').addEventListener('change', () => drawRules($('#px-swap').checked, -1));
  drawSim(null); drawRules(false, -1); readouts();

  window.PracticalPage = PG;
})();
