/* Practical 4.4: preparation of network cables */
(function () {
  'use strict';
  /* the eight wires: n = name, c = colour variable, s = striped (white with a coloured stripe) */
  const W = {
    wo: { n: 'white-orange', c: 'var(--cw-o)', s: 1 }, o: { n: 'orange', c: 'var(--cw-o)', s: 0 },
    wg: { n: 'white-green', c: 'var(--cw-g)', s: 1 }, g: { n: 'green', c: 'var(--cw-g)', s: 0 },
    wb: { n: 'white-blue', c: 'var(--cw-b)', s: 1 }, b: { n: 'blue', c: 'var(--cw-b)', s: 0 },
    wn: { n: 'white-brown', c: 'var(--cw-n)', s: 1 }, n: { n: 'brown', c: 'var(--cw-n)', s: 0 }
  };
  /* TIA/EIA-568 orders, pin 1 to pin 8 */
  const B = ['wo', 'o', 'wg', 'b', 'wb', 'g', 'wn', 'n'];
  const A = ['wg', 'g', 'wo', 'b', 'wb', 'o', 'wn', 'n'];
  const USE = ['TX+ (send)', 'TX− (send)', 'RX+ (receive)', 'not used (gigabit: yes)', 'not used (gigabit: yes)', 'RX− (receive)', 'not used (gigabit: yes)', 'not used (gigabit: yes)'];
  /* pin at the far end reached by the wire on pin p (1-based) at the near end */
  const farPin = (near, far, p) => far.indexOf(near[p - 1]) + 1;
  /* grade a placed plug: array of 8 wire ids (or null) against a target order */
  function grade(target, placed) {
    const marks = target.map((w, i) => placed[i] === w);
    return { marks, right: marks.filter(Boolean).length, full: placed.every(Boolean) };
  }
  /* cable tester: for each main pin 1..8, the remote pins that light */
  function tester(kind) {
    const out = [];
    for (let p = 1; p <= 8; p++) {
      if (kind === 'cross') out.push([farPin(B, A, p)]);
      else if (kind === 'open' && p === 7) out.push([]);
      else if (kind === 'swap' && (p === 1 || p === 2)) out.push([3 - p]);
      else if (kind === 'short' && (p === 4 || p === 5)) out.push([4, 5]);
      else out.push([p]);
    }
    return out;
  }
  const expectFor = kind => kind === 'cross' ? tester('cross') : tester('straight');
  const VERDICT = {
    straight: [true, 'Pass: a good straight-through cable. Every pin reaches the same pin.'],
    cross: [true, 'Pass: a good crossover cable. 1 to 3, 2 to 6, 3 to 1, 6 to 2; 4, 5, 7, 8 straight.'],
    open: [false, 'Fail: open wire on pin 7. That wire did not reach the contact. Cut off the plug and redo it.'],
    swap: [false, 'Fail: pins 1 and 2 crossed. Two wires were swapped at one end. Redo that end.'],
    short: [false, 'Fail: short between pins 4 and 5. Two wires touch. Redo the plug.']
  };
  window.P44 = { W, A, B, USE, farPin, grade, tester, VERDICT };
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

  const sw = (id, sm) => { const w = W[id]; return '<span class="wsw' + (sm ? ' sm' : '') + '" style="background:' + (w.s ? 'var(--cw-w)' : w.c) + '">' + (w.s ? '<i style="background:' + w.c + '"></i>' : '') + '</span>'; };
  const PAIRKEY = [['--cw-o', 'Orange pair'], ['--cw-g', 'Green pair'], ['--cw-b', 'Blue pair'], ['--cw-n', 'Brown pair']];

  /* ---------- colour table ---------- */
  $('#ctab-b').innerHTML = B.map((_, i) => '<tr><td><b>' + (i + 1) + '</b></td><td>' + sw(A[i], 1) + W[A[i]].n + '</td><td>' + sw(B[i], 1) + W[B[i]].n + '</td><td>' + USE[i] + '</td></tr>').join('');

  /* SVG wire: outlined body, white with a dashed stripe for the striped wires */
  function wire(p, d, id, w) {
    const k = W[id];
    w = w || 5;
    svg('path', { d, class: 'cw', style: 'stroke:var(--ink);stroke-width:' + (w + 1.6) }, p);
    svg('path', { d, class: 'cw', style: 'stroke:' + (k.s ? 'var(--cw-w)' : k.c) + ';stroke-width:' + w }, p);
    if (k.s) svg('path', { d, class: 'cw', style: 'stroke:' + k.c + ';stroke-width:' + w + ';stroke-dasharray:4 5' }, p);
  }

  /* ---------- pin map: straight or crossover ---------- */
  const PM = $('#pmsv');
  function pinmap(kind) {
    PM.innerHTML = '';
    const far = kind === 'cross' ? A : B;
    svg('rect', { class: 'n-body', x: 86, y: 12, width: 30, height: 176, rx: 6 }, PM);
    svg('rect', { class: 'n-body', x: 300, y: 12, width: 30, height: 176, rx: 6 }, PM);
    const t = (x, y, s, c, a) => { const e = svg('text', { x, y, class: c, 'text-anchor': a || 'middle' }, PM); e.textContent = s; };
    t(101, 9, 'End 1: B', 'pm-s'); t(315, 9, 'End 2: ' + (kind === 'cross' ? 'A' : 'B'), 'pm-s');
    const y = p => 26 + (p - 1) * 21;
    for (let p = 1; p <= 8; p++) {
      const q = farPin(B, far, p);
      const moved = q !== p;
      const d = 'M116 ' + y(p) + ' C 208 ' + y(p) + ', 208 ' + y(q) + ', 300 ' + y(q);
      const g = svg('g', { style: 'opacity:' + (kind === 'cross' && !moved ? '.45' : '1') }, PM);
      wire(g, d, B[p - 1], 4);
      t(101, y(p) + 3, String(p), 'pm-t'); t(315, y(q) + 3, String(q), 'pm-t');
      t(80, y(p) + 3, W[B[p - 1]].n, 'pm-s', 'end');
    }
    $('#pm-key').innerHTML = (kind === 'cross'
      ? '<span><i style="--c:var(--cw-o)"></i>Orange pair: end 1 pins 1, 2 land on end 2 pins 3, 6</span><span><i style="--c:var(--cw-g)"></i>Green pair: pins 3, 6 land on 1, 2</span><span><i style="--c:var(--cw-b)"></i>Blue and</span><span><i style="--c:var(--cw-n)"></i>brown pairs go straight (pale)</span>'
      : '<span><i style="--c:var(--cw-o)"></i>Orange pair: pins 1, 2</span><span><i style="--c:var(--cw-g)"></i>Green pair: pins 3, 6</span><span><i style="--c:var(--cw-b)"></i>Blue pair: pins 4, 5</span><span><i style="--c:var(--cw-n)"></i>Brown pair: pins 7, 8</span><span>Every wire reaches the same pin.</span>');
  }
  Cls.seg($('#pm-seg'), pinmap)('straight');

  /* ---------- crimping scene ---------- */
  const CR = $('#crsv');
  const FAN = ['o', 'wo', 'wg', 'g', 'b', 'wb', 'wn', 'n'];
  const crCap = ['Cut straight across', 'Strip 2.5 cm of jacket', 'Untwist, fan out flat', 'Order: T568B, pin 1 at the top', 'Trim to how long?', 'Trimmed to 13 mm', 'Pushed into the plug', 'Look at the tip: what do you see?', 'Crimped: blades pressed down', 'Other end, then test'];
  function crimp(i, S) {
    S = S || CR;
    const main = S === CR;
    S.innerHTML = '';
    const t = (x, y, s, c, a) => { const e = svg('text', { x, y, class: c || 'pm-s', 'text-anchor': a || 'middle' }, S); e.textContent = s; return e; };
    const ys = k => 62 + k * 13;
    const jx = i === 0 ? 250 : 150;           /* where the jacket ends */
    const wx = i >= 5 ? 205 : 250;            /* where the wire ends */
    const inPlug = i >= 6;
    const key = [];
    if (i === 9) {
      /* two plugs: end 1 and end 2 */
      [[20, B, 'End 1: T568B'], [200, A, 'End 2: T568A (crossover)']].forEach(([x0, ord, lab]) => {
        svg('rect', { x: x0, y: 70, width: 70, height: 60, rx: 6, style: 'fill:var(--wbase)' }, S);
        ord.forEach((w, k) => wire(S, 'M' + (x0 + 70) + ' ' + (65 + k * 10) + ' L' + (x0 + 128) + ' ' + (65 + k * 10), w, 4));
        svg('rect', { class: 'n-body', x: x0 + 58, y: 54, width: 76, height: 92, rx: 4, style: 'fill:none' }, S);
        t(x0 + 70, 170, lab, 'pm-t');
      });
      t(180, 196, 'straight cable: T568B at both ends', 'pm-s');
      key.push(['--wbase', 'Grey: outer jacket'], ['--cw-o', 'Orange and'], ['--cw-g', 'green pairs swap places at end 2'], ['--ink', 'Outline: RJ-45 plug']);
    } else {
      svg('rect', { x: 10, y: 52, width: jx - 10, height: 112, rx: 8, style: 'fill:var(--wbase)' }, S);
      t((10 + jx) / 2, 112, 'jacket', 'pm-s').setAttribute('style', 'fill:var(--panel)');
      key.push(['--wbase', 'Grey: outer jacket']);
      if (i === 0) {
        svg('line', { x1: 250, y1: 40, x2: 250, y2: 176, style: 'stroke:var(--signal);stroke-width:2;stroke-dasharray:5 4' }, S);
        t(250, 34, 'square cut', 'pm-t');
        key.push(['--signal', 'Blue dashed: where to cut']);
      } else if (i === 1) {
        const pairs = [['wo', 'o'], ['wg', 'g'], ['wb', 'b'], ['wn', 'n']];
        pairs.forEach(([s, c], k) => {
          const y0 = 72 + k * 24; let d1 = '', d2 = '';
          for (let x = 150; x <= 250; x += 2) { const a = 5 * Math.sin((x - 150) / 6); d1 += (x === 150 ? 'M' : 'L') + x + ' ' + (y0 + a).toFixed(1) + ' '; d2 += (x === 150 ? 'M' : 'L') + x + ' ' + (y0 - a).toFixed(1) + ' '; }
          wire(S, d1, s, 3.4); wire(S, d2, c, 3.4);
        });
        t(200, 46, '2.5 cm stripped', 'pm-t');
        PAIRKEY.forEach(([c, n]) => key.push([c, n + ' (twisted)']));
      } else {
        const ord = i === 2 ? FAN : B;
        ord.forEach((w, k) => {
          const yb = i === 2 ? 62 + k * 15 - 8 : ys(k);
          wire(S, 'M' + jx + ' ' + (i === 2 ? 108 : ys(k)) + ' L' + (jx + 20) + ' ' + yb + ' L' + wx + ' ' + yb, w, 5);
          if (i >= 3) t(wx + 12, yb + 3, String(k + 1), 'pm-t', 'start');
        });
        if (i >= 3) PAIRKEY.forEach(([c, n]) => key.push([c, n]));
        if (i === 3) t(wx + 12, 46, 'pin', 'pm-s', 'start');
        if (i === 4) {
          svg('line', { x1: 205, y1: 40, x2: 205, y2: 176, style: 'stroke:var(--signal);stroke-width:2;stroke-dasharray:5 4' }, S);
          t(205, 34, 'trim line: ?', 'pm-t');
          key.push(['--signal', 'Blue dashed: trim line']);
        }
        if (i === 5) {
          svg('line', { x1: 150, y1: 172, x2: 205, y2: 172, style: 'stroke:var(--signal);stroke-width:2' }, S);
          t(178, 186, '13 mm', 'pm-t');
          key.push(['--signal', 'Blue: 13 mm of untwisted wire']);
        }
        if (inPlug) {
          /* plug outline: back of plug overlaps the jacket by 10 mm worth */
          svg('rect', { class: 'n-body', x: 132, y: 48, width: 84, height: 120, rx: 6, style: 'fill:none' }, S);
          for (let k = 0; k < 8; k++) svg('rect', { x: 196, y: (i === 8 ? ys(k) - 3 : ys(k) - 8), width: 6, height: 5, style: 'fill:var(--w3)' }, S);
          t(174, 40, i === 8 ? 'crimped plug' : 'RJ-45 plug', 'pm-t');
          key.push(['--ink', 'Outline: RJ-45 plug'], ['--w3', 'Purple: the 8 blades' + (i === 8 ? ', now pressed into the wires' : ', still up')]);
        }
        if (i === 7) {
          /* front view of the tip */
          svg('rect', { class: 'n-body', x: 250, y: 70, width: 92, height: 60, rx: 6 }, S);
          t(296, 64, 'front view', 'pm-s');
          B.forEach((w, k) => { const c = W[w]; svg('circle', { cx: 260 + k * 10.5, cy: 100, r: 4.2, style: 'stroke:var(--ink);stroke-width:1;fill:' + (c.s ? 'var(--cw-w)' : c.c) }, S); });
          t(296, 124, '8 ends at the tip?', 'pm-s');
        }
      }
    }
    if (!main) return;
    $('#cr-key').innerHTML = key.map(([c, s]) => '<span><i style="--c:var(' + c + ')"></i>' + s + '</span>').join('');
    $('#cr-count').innerHTML = (i + 1) + ' / 10 · ' + crCap[i];
  }
  crimp(0);
  Path.scrolly($('#crimp-scrolly'), i => crimp(i));
  window.P44.crimp = crimp;
  /* small copies of the scene in the beginner step list (Dec 18) */
  $$('svg.crmini').forEach(s => crimp(+s.dataset.cr, s));
  /* small cable-tester drawings for the step list: main unit lamps 1 to 8, remote unit lamps that light */
  function testerMini(S, kind) {
    S.innerHTML = '';
    const t = (x, y, s, c) => { const e = svg('text', { x, y, class: c || 'pm-t', 'text-anchor': 'middle' }, S); e.textContent = s; return e; };
    const res = kind === 'off' ? null : tester(kind);
    const lx = (x0, p) => x0 + 14 + (p - 1) * 13.2;
    svg('path', { d: 'M130 52 C 170 66, 190 66, 230 52', class: 'cw', style: 'stroke:var(--signal);stroke-width:3' }, S);
    [[10, 'Main unit', 'm'], [230, 'Remote unit', 'r']].forEach(([x0, label, k]) => {
      svg('rect', { class: 'n-body', x: x0, y: 24, width: 120, height: 52, rx: 8 }, S);
      t(x0 + 60, 16, label, 'pm-s');
      for (let p = 1; p <= 8; p++) {
        const lit = !!res && (k === 'm' || res.some(r => r.indexOf(p) >= 0));
        const missing = !!res && k === 'r' && !lit;
        svg('circle', { cx: lx(x0, p), cy: 42, r: 4.5, style: 'stroke-width:1.4;stroke:' + (missing ? 'var(--bad)' : 'var(--ink)') + ';fill:' + (lit ? 'var(--ok)' : 'var(--panel-2)') }, S);
        t(lx(x0, p), 64, String(p));
      }
    });
    t(180, 98, res ? 'main to remote: ' + res.map((r, i) => (i + 1) + '\u2192' + (r.length ? r.join('+') : 'none')).join('  ') : 'switched off: no lamps lit', 'pm-s');
  }
  $$('svg.tmini').forEach(s => testerMini(s, s.dataset.t) );

  /* ---------- colour-order game ---------- */
  const G = { mode: 'B', placed: Array(8).fill(null), pick: null, shown: false, perfect: 0, tries: 0 };
  const TARGET = { B, A, X: A };
  const TASK = {
    B: 'Build a T568B plug. This is both ends of a straight cable.',
    A: 'Build a T568A plug.',
    X: 'The near end of a crossover is T568B. Build the far end.'
  };
  const slots = $('#g-slots'), pal = $('#g-pal'), msg = $('#g-msg');
  for (let p = 0; p < 8; p++) {
    const s = document.createElement('button');
    s.type = 'button'; s.className = 'slot'; s.dataset.p = p;
    s.setAttribute('aria-label', 'Pin ' + (p + 1));
    slots.appendChild(s);
  }
  const shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  function drawSlots(marks) {
    $$('.slot', slots).forEach((s, p) => {
      const w = G.placed[p];
      s.className = 'slot' + (marks ? (marks[p] ? ' right' : ' wrong') : '');
      s.innerHTML = '<span class="pn">' + (p + 1) + '</span>' + (w ? sw(w) : '<span class="wsw" style="opacity:.15;background:var(--rule-hard)"></span>') + '<span class="nm">' + (w ? W[w].n.replace('-', '-<br>') : 'empty') + '</span>';
    });
  }
  function drawPal() {
    pal.innerHTML = '';
    G.order.forEach(id => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'wbtn' + (G.placed.includes(id) ? ' used' : ''); b.dataset.w = id; b.draggable = true;
      b.setAttribute('aria-pressed', G.pick === id ? 'true' : 'false');
      b.innerHTML = sw(id) + W[id].n;
      pal.appendChild(b);
    });
  }
  function newRound() {
    G.placed = Array(8).fill(null); G.pick = null; G.shown = false;
    G.order = shuffle(Object.keys(W));
    $('#g-task').textContent = TASK[G.mode];
    drawSlots(); drawPal();
    msg.className = 'msg'; msg.textContent = 'Tap a wire to pick it up.';
  }
  function place(id, p) {
    const old = G.placed.indexOf(id);
    if (old >= 0) G.placed[old] = null;
    G.placed[p] = id; G.pick = null;
    drawSlots(); drawPal();
    const n = G.placed.filter(Boolean).length;
    msg.className = 'msg'; msg.textContent = W[id].n + ' on pin ' + (p + 1) + '. ' + n + ' of 8 placed.';
  }
  pal.addEventListener('click', e => {
    const b = e.target.closest('.wbtn'); if (!b) return;
    G.pick = G.pick === b.dataset.w ? null : b.dataset.w;
    drawPal();
    msg.className = 'msg'; msg.textContent = G.pick ? 'Holding ' + W[G.pick].n + '. Now tap a pin.' : 'Tap a wire to pick it up.';
  });
  slots.addEventListener('click', e => {
    const s = e.target.closest('.slot'); if (!s) return;
    const p = +s.dataset.p;
    if (G.pick) place(G.pick, p);
    else if (G.placed[p]) { const w = G.placed[p]; G.placed[p] = null; drawSlots(); drawPal(); msg.className = 'msg'; msg.textContent = W[w].n + ' taken off pin ' + (p + 1) + '.'; }
    else { msg.className = 'msg'; msg.textContent = 'Pick a wire first, then tap the pin.'; }
  });
  pal.addEventListener('dragstart', e => { const b = e.target.closest('.wbtn'); if (b && e.dataTransfer) e.dataTransfer.setData('text/plain', b.dataset.w); });
  slots.addEventListener('dragover', e => { const s = e.target.closest('.slot'); if (s) { e.preventDefault(); s.classList.add('over'); } });
  slots.addEventListener('dragleave', e => { const s = e.target.closest('.slot'); if (s) s.classList.remove('over'); });
  slots.addEventListener('drop', e => { const s = e.target.closest('.slot'); if (!s || !e.dataTransfer) return; e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (W[id]) place(id, +s.dataset.p); });
  $('#g-check').addEventListener('click', () => {
    const r = grade(TARGET[G.mode], G.placed);
    if (!r.full) { drawSlots(); msg.className = 'msg bad'; msg.textContent = 'Place all 8 wires first: ' + G.placed.filter(Boolean).length + ' of 8 placed.'; return; }
    drawSlots(r.marks);
    G.tries++;
    if (r.right === 8) {
      if (!G.shown) G.perfect++;
      msg.className = 'msg ok'; msg.textContent = '8 out of 8 right.' + (G.shown ? ' (You used the answer button, so this round does not count.)' : ' Well done. Switch the target or press Clear for a new round.');
    } else {
      const wrong = r.marks.map((m, i) => m ? 0 : i + 1).filter(Boolean);
      msg.className = 'msg bad'; msg.textContent = r.right + ' out of 8 right. Red pins are wrong: ' + wrong.join(', ') + '. Tap a red pin to take its wire off and try again.';
    }
    $('#g-score').textContent = 'Perfect rounds: ' + G.perfect + ' · checks: ' + G.tries;
  });
  $('#g-clear').addEventListener('click', newRound);
  $('#g-show').addEventListener('click', () => {
    G.placed = TARGET[G.mode].slice(); G.shown = true; G.pick = null;
    drawSlots(G.placed.map(() => true)); drawPal();
    msg.className = 'msg'; msg.textContent = 'This is the answer. Read it pin by pin, then press Clear and build it yourself.';
  });
  Cls.seg($('#g-mode'), v => { G.mode = v; newRound(); })('B');
  window.P44.game = G;

  /* ---------- cable tester ---------- */
  const T = { kind: 'straight', pin: 0, timer: null, map: tester('straight') };
  const leds = (host, lit, cls) => { host.innerHTML = ''; for (let p = 1; p <= 8; p++) { const s = document.createElement('span'); s.className = 'led' + (cls[p] ? ' ' + cls[p] : ''); s.textContent = p; host.appendChild(s); } };
  function tShow() {
    const main = {}, rem = {};
    const log = [];
    const exp = expectFor(T.kind);
    if (T.pin > 0) {
      const p = T.pin, got = T.map[p - 1], want = exp[p - 1];
      main[p] = 'tx';
      if (!got.length) rem[want[0]] = 'miss';
      got.forEach(q => { rem[q] = want.includes(q) && got.length === 1 ? 'on' : 'bad'; });
      log.push('Main ' + p + ' → remote ' + (got.length ? got.join(' and ') : 'nothing') + (got.length === 1 && got[0] === want[0] ? '  right' : '  wrong (expected ' + want[0] + ')'));
    }
    leds($('#t-main'), 0, main); leds($('#t-rem'), 0, rem);
    if (T.pin === 8) log.push('Whole sequence: ' + T.map.map((g, k) => (k + 1) + '→' + (g.length ? g.join('+') : 'none')).join(', '));
    $('#t-log').innerHTML = T.pin ? log.join('<br>') : 'Press Run test, or Next pin to go one pin at a time.';
    const m = $('#t-msg');
    if (T.pin === 8) {
      const v = VERDICT[T.kind];
      m.hidden = false; m.className = 'msg ' + (v[0] ? 'ok' : 'bad'); m.textContent = v[1];
    } else m.hidden = true;
  }
  const tStop = () => { if (T.timer) clearInterval(T.timer); T.timer = null; };
  function tNext() { T.pin = T.pin >= 8 ? 1 : T.pin + 1; tShow(); if (T.pin === 8) tStop(); }
  $('#t-cable').addEventListener('change', e => { tStop(); T.kind = e.target.value; T.map = tester(T.kind); T.pin = 0; tShow(); });
  $('#t-step').addEventListener('click', () => { tStop(); tNext(); });
  $('#t-run').addEventListener('click', () => {
    tStop(); T.pin = 0;
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm) { T.pin = 7; tNext(); return; }
    tNext(); T.timer = setInterval(tNext, 600);
  });
  tShow();
  window.P44.tester_ui = T;

  document.addEventListener('DOMContentLoaded', () => U4.init());
})();
