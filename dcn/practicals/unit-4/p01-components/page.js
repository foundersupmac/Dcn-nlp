/* Practical 4.1: identification of network components */
(function () {
  'use strict';
  const C = [
    { id: 'rj45p', name: 'RJ-45 plug', also: '8P8C modular plug', spot: 'Clear plastic body, 8 gold contacts in a row, one spring clip underneath. Wider than a phone plug.', use: 'Crimped on both ends of every twisted-pair patch cord.', layer: 'Physical (layer 1)', mix: 'rj45j' },
    { id: 'rj45j', name: 'RJ-45 jack', also: 'socket, keystone jack', spot: 'Square socket with 8 thin spring wires inside and a notch at the bottom for the clip.', use: 'On the NIC, the switch, the I/O box and the patch panel: wherever a plug goes in.', layer: 'Physical (layer 1)', mix: 'rj45p' },
    { id: 'bnc', name: 'BNC connector', also: 'Bayonet Neill-Concelman', spot: 'Round metal barrel with a bayonet slot, a turning ring and a centre pin.', use: 'Coaxial cable: old thin Ethernet (with T-pieces and terminators), CCTV cameras, lab instruments.', layer: 'Physical (layer 1)', mix: 'coax' },
    { id: 'iobox', name: 'I/O box', also: 'information outlet, wall socket', spot: 'A faceplate on the wall or trunking with one or two RJ-45 jacks and a label.', use: 'Where the fixed cable ends near a desk; the PC patch cord plugs in here.', layer: 'Physical (layer 1)', mix: 'patch' },
    { id: 'coax', name: 'Coaxial cable', also: 'coax, RG-58, RG-59', spot: 'Round, stiff cable. Cut end shows a copper core, white insulator, metal braid and jacket.', use: 'Cable TV and CCTV today; thin Ethernet in old labs.', layer: 'Physical (layer 1)', mix: 'utp' },
    { id: 'tp', name: 'Twisted pair', also: 'one pair', spot: 'Two insulated copper wires twisted round each other, one coloured, one white with a stripe.', use: 'The basic unit of LAN and telephone cable; noise cancels between the two wires.', layer: 'Physical (layer 1)', mix: 'coax' },
    { id: 'utp', name: 'UTP cable', also: 'unshielded twisted pair, Cat5e, Cat6', spot: 'Jacket with four twisted pairs inside (orange, green, blue, brown) and no metal shield.', use: 'Almost all LAN cabling: patch cords and wall runs.', layer: 'Physical (layer 1)', mix: 'stp' },
    { id: 'stp', name: 'STP cable', also: 'shielded twisted pair, FTP', spot: 'Four pairs wrapped in metal foil or braid, often with a bare drain wire.', use: 'Noisy places: near motors, lifts, power cables, factory floors.', layer: 'Physical (layer 1)', mix: 'utp' },
    { id: 'nic', name: 'NIC', also: 'network interface card, Ethernet card, LAN card', spot: 'A card with gold edge fingers and a metal bracket carrying an RJ-45 jack and two small lights. Often a chip on the motherboard instead.', use: 'Connects one computer to the network; holds the 48-bit MAC address.', layer: 'Physical and data link (layers 1 and 2)', mix: 'switch' },
    { id: 'hub', name: 'Hub', also: 'multiport repeater', spot: 'Box of RJ-45 ports labelled HUB; often one shared collision light.', use: 'Repeats every signal to every other port. Replaced by switches.', layer: 'Physical (layer 1)', mix: 'switch' },
    { id: 'switch', name: 'Switch', also: 'Ethernet switch', spot: 'Box of RJ-45 ports labelled SWITCH, with a link or speed light for each port.', use: 'Centre of the lab star; forwards each frame only to the port of its destination MAC.', layer: 'Data link (layer 2)', mix: 'hub' },
    { id: 'router', name: 'Router', also: 'gateway', spot: 'One WAN (internet) port set apart from the LAN ports; Wi-Fi models have antennas.', use: 'Joins the lab LAN to other networks and the ISP, forwarding packets by IP address.', layer: 'Network (layer 3)', mix: 'switch' },
    { id: 'patch', name: 'Patch panel', also: 'rack panel', spot: 'A long strip of numbered RJ-45 jacks with screw holes in the ears, fixed in the rack. No lights, no power.', use: 'Where the fixed cables from the wall sockets end in the rack.', layer: 'None (passive)', mix: 'switch' }
  ];
  window.P41 = { C };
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

  /* ---------- pictures (viewBox 0 0 160 100) ---------- */
  const R = (p, x, y, w, h, c, rx) => svg('rect', { x, y, width: w, height: h, rx: rx || 0, class: c }, p);
  const T = (p, x, y, t, c, a) => { const e = svg('text', { x, y, class: c || 'cp-t', 'text-anchor': a || 'middle' }, p); e.textContent = t; return e; };
  const L = (p, x1, y1, x2, y2, c, st) => { const e = svg('line', { x1, y1, x2, y2, class: c || 'cp-ln' }, p); if (st) e.setAttribute('style', st); return e; };
  const P = (p, d, c, st) => { const e = svg('path', { d, class: c || 'wire' }, p); if (st) e.setAttribute('style', st); return e; };
  const twist = (x0, x1, y, a, ph) => { let d = ''; for (let x = x0; x <= x1; x += 2) d += (x === x0 ? 'M' : 'L') + x + ' ' + (y + a * Math.sin((x - x0) / 5 + ph)).toFixed(1) + ' '; return d; };
  const pairDraw = (g, x0, x1, y, col) => {
    P(g, twist(x0, x1, y, 3, 0), 'wire', 'stroke:var(--ink);stroke-width:4.2');
    P(g, twist(x0, x1, y, 3, 0), 'wire', 'stroke:var(--cw-w);stroke-width:2.8');
    P(g, twist(x0, x1, y, 3, 0), 'wire', 'stroke:' + col + ';stroke-width:2.8;stroke-dasharray:2 4');
    P(g, twist(x0, x1, y, 3, Math.PI), 'wire', 'stroke:' + col + ';stroke-width:3');
  };
  const PAIRS = ['var(--w2)', 'var(--cw-g)', 'var(--w1)', 'var(--w5)'];
  const DRAW = {
    rj45p(g) {
      R(g, 2, 38, 50, 24, 'cp-j', 3);
      R(g, 50, 20, 92, 60, 'cp-m', 6);
      for (let i = 0; i < 8; i++) { L(g, 56, 25 + i * 7, 118, 25 + i * 7, 'cp-ln'); R(g, 120, 23 + i * 7, 18, 3.6, 'cp-g', 1); }
      T(g, 96, 94, '8 contacts, clip below');
    },
    rj45j(g) {
      R(g, 36, 8, 88, 80, 'cp-m', 8);
      R(g, 50, 26, 60, 40, 'cp-d', 3);
      R(g, 70, 64, 20, 12, 'cp-d', 2);
      for (let i = 0; i < 8; i++) L(g, 55 + i * 7, 28, 55 + i * 7, 42, '', 'stroke:var(--w2);stroke-width:2');
      svg('circle', { cx: 46, cy: 17, r: 4, class: 'cp-led' }, g); svg('circle', { cx: 114, cy: 17, r: 4, class: 'cp-amb' }, g);
      T(g, 80, 97, '8 springs, clip notch');
    },
    bnc(g) {
      R(g, 2, 40, 46, 20, 'cp-k', 3);
      R(g, 48, 37, 26, 26, 'cp-m', 2);
      R(g, 74, 30, 28, 40, 'cp-m', 3);
      R(g, 102, 24, 36, 52, 'cp-m', 4);
      for (let x = 106; x < 136; x += 5) L(g, x, 26, x, 74, 'cp-ln');
      P(g, 'M116 24 L116 40 L128 40', '', 'fill:none;stroke:var(--ink);stroke-width:3');
      R(g, 138, 46, 16, 8, 'cp-g', 2);
      T(g, 80, 92, 'push in, quarter turn');
    },
    iobox(g) {
      R(g, 40, 6, 80, 88, 'cp-b', 8);
      svg('circle', { cx: 80, cy: 14, r: 3, class: 'cp-m' }, g); svg('circle', { cx: 80, cy: 86, r: 3, class: 'cp-m' }, g);
      R(g, 52, 26, 24, 22, 'cp-m', 3); R(g, 56, 30, 16, 12, 'cp-d', 1);
      R(g, 84, 26, 24, 22, 'cp-m', 3); R(g, 88, 30, 16, 12, 'cp-d', 1);
      R(g, 54, 58, 52, 14, 'cp-m', 2); T(g, 80, 68, 'LAB-07', 'cp-T');
    },
    coax(g) {
      R(g, 2, 28, 62, 44, 'cp-k', 5);
      R(g, 64, 33, 28, 34, 'cp-m', 2);
      for (let x = 64; x < 92; x += 5) { L(g, x, 33, x + 5, 67, 'cp-ln'); L(g, x + 5, 33, x, 67, 'cp-ln'); }
      R(g, 92, 40, 30, 20, 'cp-b', 2);
      R(g, 122, 47, 34, 6, 'cp-g', 2);
      T(g, 32, 20, 'jacket'); T(g, 78, 80, 'shield'); T(g, 107, 34, 'insulator'); T(g, 139, 66, 'core');
    },
    tp(g) { pairDraw(g, 8, 152, 50, 'var(--w2)'); T(g, 80, 86, 'two wires, twisted'); },
    utp(g) {
      R(g, 2, 26, 68, 52, 'cp-j', 6);
      PAIRS.forEach((c, i) => pairDraw(g, 70, 152, 33 + i * 12.5, c));
      T(g, 36, 92, 'jacket'); T(g, 112, 92, '4 pairs, no shield');
    },
    stp(g) {
      R(g, 2, 26, 60, 52, 'cp-j', 6);
      R(g, 62, 22, 26, 60, 'cp-sh', 3);
      PAIRS.forEach((c, i) => pairDraw(g, 88, 152, 33 + i * 12.5, c));
      L(g, 62, 84, 150, 84, '', 'stroke:var(--wbase);stroke-width:1.6');
      T(g, 75, 16, 'foil shield'); T(g, 112, 96, 'drain wire');
    },
    nic(g) {
      R(g, 14, 20, 112, 54, 'cp-m', 3);
      for (let i = 0; i < 12; i++) R(g, 30 + i * 7, 74, 4.5, 9, 'cp-g', 1);
      R(g, 44, 32, 26, 26, 'cp-d', 2);
      R(g, 80, 30, 38, 14, 'cp-b', 2); T(g, 99, 40, 'MAC', 'cp-T');
      R(g, 128, 6, 14, 88, 'cp-m', 2);
      R(g, 130, 40, 10, 14, 'cp-d', 1);
      svg('circle', { cx: 135, cy: 33, r: 2.6, class: 'cp-led' }, g); svg('circle', { cx: 135, cy: 61, r: 2.6, class: 'cp-amb' }, g);
      T(g, 64, 96, 'edge fingers, bracket');
    },
    hub(g) {
      R(g, 4, 24, 152, 52, 'cp-b', 5);
      T(g, 12, 38, 'HUB', 'cp-T', 'start');
      for (let i = 0; i < 8; i++) R(g, 40 + i * 14, 50, 10, 10, 'cp-d', 1);
      svg('circle', { cx: 140, cy: 34, r: 3.5, class: 'cp-amb' }, g); T(g, 128, 37, 'COL', 'cp-t', 'end');
      T(g, 80, 92, 'shared collision light');
    },
    switch(g) {
      R(g, 4, 20, 152, 60, 'cp-b', 5);
      T(g, 12, 33, 'SWITCH', 'cp-T', 'start');
      for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) {
        R(g, 40 + i * 14, 40 + r * 20, 10, 10, 'cp-d', 1);
        svg('circle', { cx: 45 + i * 14, cy: 37 + r * 20 - (r ? 0 : 0), r: 1.6, class: 'cp-led' }, g);
      }
      T(g, 80, 94, 'a light per port');
    },
    router(g) {
      R(g, 14, 40, 132, 40, 'cp-b', 6);
      L(g, 34, 40, 26, 6, '', 'stroke:var(--ink);stroke-width:3;stroke-linecap:round');
      L(g, 126, 40, 134, 6, '', 'stroke:var(--ink);stroke-width:3;stroke-linecap:round');
      T(g, 22, 54, 'ROUTER', 'cp-T', 'start');
      R(g, 28, 60, 12, 11, 'cp-j', 1); T(g, 34, 90, 'WAN');
      for (let i = 0; i < 4; i++) R(g, 62 + i * 18, 60, 12, 11, 'cp-d', 1);
      T(g, 101, 90, 'LAN 1 to 4');
    },
    patch(g) {
      R(g, 2, 34, 156, 30, 'cp-b', 2);
      svg('circle', { cx: 8, cy: 49, r: 2.5, class: 'cp-m' }, g); svg('circle', { cx: 152, cy: 49, r: 2.5, class: 'cp-m' }, g);
      for (let i = 0; i < 12; i++) { R(g, 16 + i * 11.4, 40, 8, 8, 'cp-d', 1); T(g, 20 + i * 11.4, 58, String(i + 1)); }
      T(g, 80, 84, 'numbered jacks, no power');
    }
  };
  /* colour key for each picture: every colour on a drawing is named */
  const PK = { o: ['w2', 'Orange pair'], g: ['cw-g', 'Green pair'], b: ['w1', 'Blue pair'], n: ['w5', 'Brown pair'] };
  const KEYS = {
    rj45p: [['w1', 'Blue: the cable jacket'], ['w2', 'Orange: the 8 gold contacts']],
    rj45j: [['w2', 'Orange: the 8 spring contacts, and the activity light'], ['ok', 'Green light: link is up']],
    bnc: [['wbase', 'Grey: the coax cable'], ['w2', 'Orange: the centre pin']],
    iobox: [['ink', 'Dark squares: RJ-45 jacks'], ['wbase', 'Label strip with the socket number']],
    coax: [['wbase', 'Grey: outer jacket'], ['ink', 'Criss-cross lines: metal braid shield'], ['w2', 'Orange: copper core']],
    tp: [['w2', 'Orange: the solid orange wire'], ['cw-w', 'White with orange stripes: its white-orange partner']],
    utp: [['w1', 'Blue: the cable jacket'], PK.o, PK.g, PK.b, PK.n, ['cw-w', 'White with a stripe: the partner wire in each pair']],
    stp: [['w1', 'Blue: the cable jacket'], ['wbase', 'Grey dashes: foil shield and bare drain wire'], PK.o, PK.g, PK.b, PK.n],
    nic: [['w2', 'Orange: gold edge fingers, and the activity light'], ['ok', 'Green light: link is up']],
    hub: [['w2', 'Orange light: COL, a collision on the shared ports']],
    switch: [['ok', 'Green light over each port: that port has a link']],
    router: [['w1', 'Blue: the WAN (internet) port'], ['ink', 'Dark: the LAN ports']],
    patch: [['ink', 'Dark squares: numbered jacks, one per wall socket']]
  };
  const keyHtml = id => '<div class="wkey">' + (KEYS[id] || []).map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('') + '</div>';
  const pic = (host, id, label) => {
    host.innerHTML = '';
    const s = svg('svg', { viewBox: '0 0 160 100', role: 'img', 'aria-label': label || 'Picture of a network part' }, host);
    DRAW[id](svg('g', {}, s));
    return s;
  };

  /* ---------- learn mode ---------- */
  const grid = $('#cgrid'), info = $('#cinfo');
  const seen = new Set();
  const updSeen = () => { $('#seen-n').textContent = 'Identified ' + seen.size + ' of ' + C.length; };
  const showInfo = c => {
    info.innerHTML = '<div><div class="pv"></div>' + keyHtml(c.id) + '</div><div><h3>' + c.name + '</h3><dl><dt>Also called</dt><dd>' + c.also + '</dd><dt>How to spot it</dt><dd>' + c.spot + '</dd><dt>Where it is used</dt><dd>' + c.use + '</dd><dt>OSI layer</dt><dd>' + c.layer + '</dd></dl></div>';
    pic(info.querySelector('.pv'), c.id, c.name);
  };
  C.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'comp'; b.dataset.id = c.id; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<span class="pv"></span><span class="nm">Tap to identify</span>';
    pic(b.querySelector('.pv'), c.id, 'Unknown part');
    b.addEventListener('click', () => {
      seen.add(c.id);
      b.classList.add('seen');
      b.querySelector('.nm').textContent = c.name;
      $$('.comp', grid).forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      showInfo(c);
      updSeen();
    });
    grid.appendChild(b);
  });
  info.innerHTML = '<p class="dim" style="margin:0">Tap any picture above. Its name, how to spot it, where it is used and its layer appear here.</p>';
  updSeen();

  /* ---------- quiz mode ---------- */
  const ROUNDS = 10;
  const Q = { order: [], i: 0, score: 0, answered: false };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const byId = id => C.find(c => c.id === id);
  const optionsFor = c => {
    const others = shuffle(C.filter(x => x.id !== c.id && x.id !== c.mix));
    return shuffle([c, byId(c.mix), others[0], others[1]]);
  };
  const qStart = () => { Q.order = shuffle(C.slice()).slice(0, ROUNDS); Q.i = 0; Q.score = 0; qShow(); };
  const qShow = () => {
    const c = Q.order[Q.i];
    Q.answered = false;
    $('#q-score').textContent = 'Part ' + (Q.i + 1) + ' of ' + ROUNDS + ' · score ' + Q.score;
    const pv = $('#q-pic'); pv.dataset.id = c.id; pic(pv, c.id, 'Which part is this?');
    const fb = $('#q-fb'); fb.hidden = true; fb.className = 'msg';
    const box = $('#q-opts'); box.innerHTML = '';
    optionsFor(c).forEach(o => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = o.name; b.dataset.id = o.id;
      b.addEventListener('click', () => qAnswer(b, o, c));
      box.appendChild(b);
    });
    $('#q-next').disabled = true;
    $('#q-next').textContent = Q.i === ROUNDS - 1 ? 'See my score' : 'Next part';
  };
  const qAnswer = (b, o, c) => {
    if (Q.answered) return;
    Q.answered = true;
    const right = o.id === c.id;
    if (right) Q.score++;
    $$('#q-opts button').forEach(x => { if (x.dataset.id === c.id) x.classList.add('right'); });
    if (!right) b.classList.add('wrong');
    const fb = $('#q-fb'); fb.hidden = false;
    fb.className = 'msg ' + (right ? 'ok' : 'bad');
    fb.textContent = (right ? 'Right. ' : 'Not quite: this is the ' + c.name + '. ') + c.spot;
    $('#q-score').textContent = 'Part ' + (Q.i + 1) + ' of ' + ROUNDS + ' · score ' + Q.score;
    $('#q-next').disabled = false;
  };
  $('#q-next').addEventListener('click', () => {
    if (Q.i < ROUNDS - 1) { Q.i++; qShow(); return; }
    const fb = $('#q-fb'); fb.hidden = false;
    const good = Q.score >= 8;
    fb.className = 'msg ' + (good ? 'ok' : 'bad');
    fb.textContent = 'Final score: ' + Q.score + ' out of ' + ROUNDS + '. ' + (good ? 'Ready for the real parts.' : 'Go back to Learn mode for the parts you missed, then try again.');
    $('#q-next').disabled = true;
  });
  $('#q-again').addEventListener('click', qStart);
  const setMode = v => { $('#learn-pane').hidden = v !== 'learn'; $('#quiz-pane').hidden = v !== 'quiz'; if (v === 'quiz') qStart(); };
  Cls.seg($('#idmode'), setMode)('learn');
  window.P41.quiz = Q;

  /* ---------- scroll scene: one cable path ---------- */
  const SV = $('#pathsv');
  svg('rect', { class: 'floor', x: 6, y: 6, width: 348, height: 248, rx: 14 }, SV);
  const ft = svg('text', { class: 'floor-t', x: 18, y: 24 }, SV); ft.textContent = 'LAB · SIDE VIEW';
  const main = svg('g', { 'data-k': 'main' }, SV);
  svg('line', { class: 'sc-wall', x1: 150, y1: 34, x2: 150, y2: 246 }, main);
  svg('text', { class: 'sc-t', x: 146, y: 46, 'text-anchor': 'end' }, main).textContent = 'wall';
  svg('rect', { class: 'sc-rack', x: 236, y: 40, width: 108, height: 170, rx: 6 }, main);
  svg('text', { class: 'sc-t', x: 290, y: 224, 'text-anchor': 'middle' }, main).textContent = 'network rack';
  const ln = (k, d, w) => { const e = svg('path', { d, class: 'link ' + w, 'data-k': k }, main); return e; };
  const dev = (k, x, y, w, h, label) => {
    const g = svg('g', { class: 'sc-dev', 'data-k': k }, main);
    svg('rect', { class: 'n-body', x, y, width: w, height: h, rx: 7 }, g);
    const t = svg('text', { class: 'n-label', x: x + w / 2, y: y + h / 2 + 4, 'text-anchor': 'middle', style: 'font-size:9.5px' }, g); t.textContent = label;
    return g;
  };
  ln('cord1', 'M70 214 C 95 232, 110 232, 134 214', 'w1');
  ln('hcab', 'M146 204 L 160 204 L 160 100 L 244 100', 'w2');
  ln('others', 'M246 158 L 220 158 M246 166 L 220 166 M246 174 L 220 174', 'wb');
  ln('cord2', 'M300 114 L 300 148', 'w3');
  ln('up', 'M334 162 C 350 140, 350 82, 334 60', 'w4');
  ln('wan', 'M270 48 L 270 30 L 228 30', 'wb');
  const wanEl = main.querySelector('[data-k="wan"]'); wanEl.style.strokeDasharray = '5 5';
  dev('pc', 18, 150, 52, 80, 'PC 07');
  const nic = svg('g', { 'data-k': 'nic' }, main);
  svg('rect', { class: 'n-body', x: 58, y: 204, width: 12, height: 12, rx: 2 }, nic);
  svg('text', { class: 'sc-t', x: 44, y: 244, 'text-anchor': 'middle' }, nic).textContent = 'NIC port';
  const plugs = svg('g', { 'data-k': 'plugs' }, main);
  [[72, 214], [132, 214]].forEach(p => svg('rect', { class: 'sc-plug', x: p[0] - 4, y: p[1] - 4, width: 8, height: 8, rx: 1.5 }, plugs));
  dev('io', 132, 196, 16, 22, '');
  svg('text', { class: 'sc-t', x: 120, y: 190, 'text-anchor': 'middle', 'data-k': 'iot' }, main).textContent = 'I/O box';
  dev('rt', 246, 48, 88, 22, 'Router');
  dev('panel', 246, 92, 88, 22, 'Patch panel');
  dev('sw', 246, 148, 88, 30, 'Switch');
  const cloud = svg('g', { 'data-k': 'cloud' }, main);
  svg('ellipse', { class: 'n-body', cx: 200, cy: 30, rx: 28, ry: 13 }, cloud);
  svg('text', { class: 'n-label', x: 200, y: 34, 'text-anchor': 'middle', style: 'font-size:9px' }, cloud).textContent = 'ISP';
  const q = svg('text', { class: 'qmark', x: 104, y: 200, 'text-anchor': 'middle', 'data-k': 'q' }, main); q.textContent = '?';
  const q2 = svg('text', { class: 'qmark', x: 290, y: 78, 'text-anchor': 'middle', 'data-k': 'q2' }, main); q2.textContent = '?';
  /* old coax bus */
  const bus = svg('g', { 'data-k': 'bus' }, SV);
  svg('path', { class: 'link wb', d: 'M30 170 L330 170' }, bus);
  [70, 140, 210, 280].forEach((x, i) => {
    svg('path', { class: 'link w2', d: 'M' + x + ' 170 L' + x + ' 128' }, bus);
    svg('rect', { class: 'n-body', x: x - 26, y: 96, width: 52, height: 32, rx: 7 }, bus);
    svg('text', { class: 'n-label', x, y: 116, 'text-anchor': 'middle', style: 'font-size:9.5px' }, bus).textContent = 'PC ' + (i + 1);
    svg('path', { d: 'M' + (x - 9) + ' 170 L' + (x + 9) + ' 170 M' + x + ' 170 L' + x + ' 160', style: 'stroke:var(--ink);stroke-width:5;stroke-linecap:round' }, bus);
  });
  [30, 330].forEach(x => svg('rect', { x: x - 7, y: 163, width: 14, height: 14, rx: 2, style: 'fill:var(--ink)' }, bus));
  svg('text', { class: 'sc-t', x: 30, y: 194, 'text-anchor': 'middle' }, bus).textContent = 'terminator';
  svg('text', { class: 'sc-t', x: 330, y: 194, 'text-anchor': 'middle' }, bus).textContent = 'terminator';
  svg('text', { class: 'sc-t', x: 175, y: 214, 'text-anchor': 'middle' }, bus).textContent = 'one coax backbone, BNC T at each PC';

  const K = {
    c1: ['w1', 'Patch cord: PC to I/O box, RJ-45 plug at each end'],
    h: ['w2', 'Horizontal cable: I/O box to patch panel, inside the wall'],
    c2: ['w3', 'Patch cord: patch panel to switch'],
    oth: ['wbase', 'Cables from the other nine lab PCs'],
    up: ['w4', 'Uplink: switch to router'],
    wan: ['wbase', 'ISP line out to the internet', 1],
    bb: ['wbase', 'Coax backbone shared by every PC'],
    drop: ['w2', 'Drop from the BNC T-connector to each PC'],
    ok: ['ok', 'Green: the working path from PC 07 to the internet']
  };
  const BASE = ['pc', 'nic'];
  const S = [
    { vis: BASE, on: ['nic'], key: [], count: 'Part <b>1</b> of 9: the NIC' },
    { vis: BASE.concat(['q']), on: ['nic'], key: [], count: 'Plug name: <b>?</b> guess first' },
    { vis: BASE.concat(['cord1', 'plugs']), hot: ['cord1'], key: [K.c1], count: 'Part <b>2</b>: patch cord' },
    { vis: BASE.concat(['cord1', 'plugs', 'io', 'iot']), on: ['io'], key: [K.c1], count: 'Part <b>3</b>: I/O box' },
    { vis: BASE.concat(['cord1', 'plugs', 'io', 'iot', 'hcab']), hot: ['hcab'], key: [K.c1, K.h], count: 'Part <b>4</b>: horizontal cable, at most <b>90 m</b>' },
    { vis: BASE.concat(['cord1', 'plugs', 'io', 'iot', 'hcab', 'panel']), on: ['panel'], key: [K.c1, K.h], count: 'Part <b>5</b>: patch panel' },
    { vis: BASE.concat(['cord1', 'plugs', 'io', 'iot', 'hcab', 'panel', 'cord2', 'sw', 'others']), on: ['sw'], hot: ['cord2'], key: [K.c1, K.h, K.c2, K.oth], count: 'Parts <b>6</b> and <b>7</b>: patch cord, switch' },
    { vis: BASE.concat(['cord1', 'plugs', 'io', 'iot', 'hcab', 'panel', 'cord2', 'sw', 'others', 'q2']), key: [K.c1, K.h, K.c2, K.oth], count: 'Out of the lab: <b>?</b> guess first' },
    { vis: BASE.concat(['cord1', 'plugs', 'io', 'iot', 'hcab', 'panel', 'cord2', 'sw', 'others', 'up', 'rt', 'wan', 'cloud']), on: ['rt'], hot: ['up'], key: [K.c1, K.h, K.c2, K.up, K.wan], count: 'Parts <b>8</b> and <b>9</b>: uplink, router' },
    { bus: true, key: [K.bb, K.drop], count: 'Old lab: <b>1</b> coax, <b>2</b> terminators' },
    { vis: BASE.concat(['cord1', 'plugs', 'io', 'iot', 'hcab', 'panel', 'cord2', 'sw', 'others', 'up', 'rt', 'wan', 'cloud']), good: ['cord1', 'hcab', 'cord2', 'up'], good2: ['pc', 'io', 'panel', 'sw', 'rt'], key: [K.ok, K.oth], count: 'PC 07 to internet: <b style="color:var(--ok)">9 parts</b>' }
  ];
  const keyEl = $('#path-key');
  const all = $$('[data-k]', main);
  function render(i) {
    const st = S[i];
    main.style.display = st.bus ? 'none' : '';
    bus.style.display = st.bus ? '' : 'none';
    all.forEach(e => {
      const k = e.getAttribute('data-k');
      e.style.display = (st.vis || []).includes(k) ? '' : 'none';
      e.classList.toggle('n-on', (st.on || []).includes(k));
      e.classList.toggle('hot', (st.hot || []).includes(k));
      e.classList.toggle('good', (st.good || []).includes(k));
      e.classList.toggle('n-good', (st.good2 || []).includes(k));
    });
    $('#path-count').innerHTML = st.count;
    keyEl.innerHTML = st.key.map(([c, t, d]) => '<span><i' + (d ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
  }
  render(0);
  Path.scrolly($('#path-scrolly'), i => render(i));
  window.P41.render = render; window.P41.steps = S.length;
  document.addEventListener('DOMContentLoaded', () => U4.init());
})();
