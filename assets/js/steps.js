/* Beginner step guides and drawn pictures (Dec 18).
   1. <ol class="howto" data-key="..."> gets a progress bar, numbered steps and a
      "Done" tick on every step (kept in this browser).
   2. <pre class="type"> gets a Copy button.
   3. <figure class="shot"><script type="application/json">{...}</script></figure>
      is drawn from the JSON: a window, a terminal, a desktop, a Packet Tracer
      screen or a network diagram. See tools/BUILD-GUIDE.md section 13.
   Plain JS, no build step. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  };
  const tipl = t => t === false ? '' : '<span class="tipl">' + esc(t || 'Click') + '</span>';

  /* ---------- small icons for the Packet Tracer tool strip ---------- */
  const ICON = {
    select: '<path d="M4 2 L4 15 L8 11 L11 17 L13 16 L10 10 L15 10 Z" fill="currentColor"/>',
    inspect: '<circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 12 L17 17" stroke="currentColor" stroke-width="2.4"/>',
    delete: '<path d="M4 4 L14 14 M14 4 L4 14" stroke="currentColor" stroke-width="2.4"/>',
    resize: '<rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 15 L15 15 L15 10" fill="none" stroke="currentColor" stroke-width="2"/>',
    note: '<rect x="3" y="3" width="12" height="13" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 7 H12 M6 10 H12 M6 13 H10" stroke="currentColor" stroke-width="1.3"/>',
    draw: '<path d="M3 15 L13 5 L15 7 L5 17 L3 17 Z" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    pdu: '<rect x="2" y="5" width="15" height="10" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2 5 L9.5 11 L17 5" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    cpdu: '<rect x="2" y="8" width="15" height="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2 8 L9.5 2 L17 8 M2 8 L9.5 13 L17 8" fill="none" stroke="currentColor" stroke-width="1.4"/>'
  };
  const TOOLNAME = { select: 'Select', inspect: 'Inspect', delete: 'Delete', resize: 'Resize Shape', note: 'Place Note', draw: 'Draw', pdu: 'Add Simple PDU', cpdu: 'Add Complex PDU' };
  const PT_CATS = ['Network Devices', 'End Devices', 'Components', 'Connections', 'Miscellaneous', 'Multiuser'];
  const PT_SUBS = {
    'Network Devices': ['Routers', 'Switches', 'Hubs', 'Wireless Devices', 'Security', 'WAN Emulation'],
    'End Devices': ['End Devices', 'Home', 'Smart City', 'Industrial', 'Power Grid'],
    'Components': ['Boards', 'Actuators', 'Sensors'],
    'Connections': ['Connections'],
    'Miscellaneous': ['Miscellaneous'],
    'Multiuser': ['Multiuser Connection']
  };

  /* ---------- window rows ---------- */
  function hiAttr(on) { return on ? ' class="hi"' : ''; }
  function rowHTML(r) {
    if (typeof r === 'string') return '<p>' + esc(r) + '</p>';
    if (r.h != null) return '<p class="m-h">' + esc(r.h) + '</p>';
    if (r.p != null) return '<p' + (r.ok ? ' class="ok"' : r.bad ? ' class="bad"' : '') + '>' + esc(r.p) + '</p>';
    if (r.note != null) return '<p class="m-note">' + esc(r.note) + '</p>';
    if (r.field != null) return '<div class="m-field"><span>' + esc(r.field) + '</span><span><span class="in' + (r.hi ? ' hi' : '') + '">' + esc(r.v || '') + '</span>' + (r.hi ? tipl(r.tip || 'Type') : '') + '</span></div>';
    if (r.radio) return '<div class="m-row">' + r.radio.map((v, i) => '<span class="m-opt' + (r.hi === i ? ' hi' : '') + '"><span class="bx r' + (r.on === i ? ' on' : '') + '"></span>' + esc(v) + '</span>' + (r.hi === i ? tipl(r.tip) : '')).join('') + '</div>';
    if (r.check != null) return '<div class="m-row"><span class="m-opt' + (r.hi ? ' hi' : '') + '"><span class="bx' + (r.on ? ' on' : '') + '"></span>' + esc(r.check) + '</span>' + (r.hi ? tipl(r.tip) : '') + '</div>';
    if (r.btns) return '<div class="m-row' + (r.end === false ? '' : ' end') + '">' + r.btns.map((v, i) => '<span class="m-btn' + (r.def === i ? ' def' : '') + (r.hi === i ? ' hi' : '') + '">' + esc(v) + '</span>' + (r.hi === i ? tipl(r.tip) : '')).join('') + '</div>';
    if (r.tabs) return '<div class="m-tabs">' + r.tabs.map((v, i) => '<span class="' + (r.on === i ? 'on' : '') + (r.hi === i ? ' hi' : '') + '">' + esc(v) + '</span>').join('') + '</div>' + (r.hi != null ? '<div>' + tipl(r.tip ? r.tip : 'Click ' + r.tabs[r.hi]) + '</div>' : '');
    if (r.icons) return '<div class="m-icons">' + r.icons.map((v, i) => '<span' + hiAttr(r.hi === i) + '>' + esc(v) + '</span>').join('') + '</div>' + (r.hi != null ? '<div>' + tipl(r.tip ? r.tip : 'Click ' + r.icons[r.hi]) + '</div>' : '');
    if (r.list) return '<div class="m-list">' + r.list.map((v, i) => '<span class="' + (r.sel === i ? 'sel' : '') + (r.hi === i ? ' hi' : '') + '">' + esc(v) + (r.hi === i ? tipl(r.tip) : '') + '</span>').join('') + '</div>';
    if (r.term) return '<div class="m-term">' + termLines(r.term) + '</div>';
    if (r.prog != null) return '<div>' + (r.label ? '<p class="m-note" style="margin:0 0 3px">' + esc(r.label) + '</p>' : '') + '<div class="m-prog"><i style="width:' + Math.max(0, Math.min(100, +r.prog)) + '%"></i></div></div>';
    if (r.split) return '<div class="m-split">' + r.split.map(col => '<div style="display:grid;gap:6px;align-content:start">' + col.map(rowHTML).join('') + '</div>').join('') + '</div>';
    if (r.topo) return '<div>' + topoSVG(r.topo).outerHTML + '</div>';
    return '';
  }
  function termLines(lines) {
    return lines.map(l => {
      if (typeof l === 'string') return esc(l);
      if (l.c != null) {
        const s = esc(l.p == null ? 'C:\\>' : l.p) + '<span class="cmd">' + esc(l.c) + '</span>';
        return l.hi ? '<span class="ln-hi">' + s + '</span>' : s;
      }
      const cls = l.ok ? 'tok' : l.bad ? 'tbad' : '';
      let s = cls ? '<span class="' + cls + '">' + esc(l.v) + '</span>' : esc(l.v);
      return l.hi ? '<span class="ln-hi">' + s + '</span>' : s;
    }).join('\n');
  }
  function frame(title, inner, menu, hiMenu, tip) {
    let m = '';
    if (menu) m = '<div class="m-menu">' + menu.map((v, i) => '<span' + hiAttr(hiMenu === i) + '>' + esc(v) + '</span>' + (hiMenu === i ? tipl(tip) : '')).join('') + '</div>';
    return '<div class="mock"><div class="mock-tb"><span class="t">' + esc(title || '') + '</span><span class="wc"><i></i><i></i><i></i></span></div>' + m + inner + '</div>';
  }

  function drawWin(s) {
    let url = '';
    if (s.url != null) url = '<div class="m-url"><span class="m-note">&#8592; &#8594;</span><span class="in' + (s.hiUrl ? ' hi' : '') + '">' + esc(s.url) + '</span>' + (s.hiUrl ? tipl(s.tip || 'Type') : '') + '</div>';
    return frame(s.title, url + '<div class="mock-body">' + (s.body || []).map(rowHTML).join('') + '</div>', s.menu, s.hiMenu, s.tip);
  }
  function drawTerm(s) {
    return frame(s.title || 'Command Prompt', '<div class="mock-body" style="padding:6px"><div class="m-term">' + termLines(s.lines || []) + '</div></div>');
  }
  function drawDesk(s) {
    const icons = (s.icons || []).map((v, i) => '<span' + hiAttr(s.hi === i) + '>' + esc(v) + '</span>').join('');
    let panel = '';
    if (s.results) panel = '<div class="mock-body" style="border-top:1px solid var(--rule)"><p class="m-note">Best match</p><div class="m-list">' + s.results.map((v, i) => '<span class="' + (i === 0 ? 'sel' : '') + (s.hiResult === i ? ' hi' : '') + '">' + esc(v) + (s.hiResult === i ? tipl(s.tip) : '') + '</span>').join('') + '</div></div>';
    const bar = '<div class="m-taskbar"><span class="start' + (s.hiStart ? ' hi' : '') + '"><i></i><i></i><i></i><i></i></span>' + (s.hiStart ? tipl(s.tip) : '') +
      '<span class="srch' + (s.hiSearch ? ' hi' : '') + '">' + esc(s.search || 'Search') + '</span>' + (s.hiSearch ? tipl(s.tip || 'Type') : '') + '</div>';
    return '<div class="mock"><div class="m-desk">' + icons + (s.hi != null && s.icons ? tipl(s.tip || 'Double-click') : '') + '</div>' + panel + bar + '</div>';
  }
  function drawPT(s) {
    const hi = s.hi || '';
    const tools = '<div class="pt-tools">' + Object.keys(ICON).map(k => {
      const on = hi === 'tool:' + k;
      return '<span title="' + TOOLNAME[k] + '"' + (on ? ' class="hi"' : '') + '><svg viewBox="0 0 19 19" aria-hidden="true">' + ICON[k] + '</svg></span>' + (on ? '<span class="lbl"><b>' + TOOLNAME[k] + '</b></span>' + tipl(s.tip) : '');
    }).join('') + '</div>';
    const work = '<div class="pt-work">' + topoSVG(s.topo || { w: 360, h: 150, nodes: [], links: [] }).outerHTML + '</div>';
    let sim = '';
    if ((s.mode || 'realtime') === 'simulation') {
      const ev = (s.events || []).map(e => '<span>' + esc(e[0]) + '</span><span>' + esc(e.slice(1).join(' ')) + '</span>').join('');
      sim = '<div class="pt-sim"><b>Simulation Panel</b><span>Event List</span><div class="ev">' + (ev || '<span>-</span><span>empty</span>') + '</div>' +
        '<div class="m-row"><span class="m-btn' + (hi === 'sim:play' ? ' hi' : '') + '">Play</span><span class="m-btn' + (hi === 'sim:capture' ? ' hi' : '') + '">Capture / Forward</span>' + (hi.indexOf('sim:') === 0 ? tipl(s.tip) : '') + '</div>' +
        '<span class="m-btn' + (hi === 'sim:filters' ? ' hi' : '') + '" style="justify-self:start">Edit Filters</span>' + (hi === 'sim:filters' ? tipl(s.tip) : '') + '</div>';
    }
    const cat = s.cat || 'Network Devices';
    const subs = s.subs || PT_SUBS[cat] || [];
    const sub = s.sub || subs[0];
    const models = s.models || [];
    const catRow = '<div class="r">' + PT_CATS.map(c => '<span class="' + (c === cat ? 'on' : '') + (hi === 'cat:' + c ? ' hi' : '') + '">' + esc(c) + '</span>').join('') + (hi.indexOf('cat:') === 0 ? tipl(s.tip) : '') + '</div>';
    const subRow = '<div class="r">' + subs.map(c => '<span class="' + (c === sub ? 'on' : '') + (hi === 'sub:' + c ? ' hi' : '') + '">' + esc(c) + '</span>').join('') + (hi.indexOf('sub:') === 0 ? tipl(s.tip) : '') + '</div>';
    const modRow = models.length ? '<div class="r">' + models.map((m, i) => '<span class="' + (hi === 'model:' + i ? 'hi' : '') + '">' + esc(m) + '</span>').join('') + (hi.indexOf('model:') === 0 ? tipl(s.tip || 'Drag') : '') + '</div>' : '';
    const mode = s.mode || 'realtime';
    const modeBox = '<div class="pt-mode"><span class="' + (mode === 'realtime' ? 'on' : '') + (hi === 'mode:realtime' ? ' hi' : '') + '">Realtime</span><span class="' + (mode === 'simulation' ? 'on' : '') + (hi === 'mode:simulation' ? ' hi' : '') + '">Simulation</span>' + (hi.indexOf('mode:') === 0 ? tipl(s.tip) : '') + '</div>';
    const ff = s.fastforward ? '<span class="m-btn' + (hi === 'fastforward' ? ' hi' : '') + '" style="font-size:.64rem">Fast Forward Time</span>' + (hi === 'fastforward' ? tipl(s.tip) : '') : '';
    const menu = ['File', 'Edit', 'Options', 'View', 'Tools', 'Extensions', 'Window', 'Help'];
    const hiMenu = hi.indexOf('menu:') === 0 ? menu.indexOf(hi.slice(5)) : -1;
    return frame(s.title || 'Cisco Packet Tracer', tools + (sim ? '<div class="pt-side">' + work + sim + '</div>' : work) +
      '<div class="pt-bottom"><div class="pt-cats">' + catRow + subRow + modRow + '</div><div style="display:grid;gap:4px;justify-items:end">' + ff + modeBox + '</div></div>', menu, hiMenu, s.tip);
  }

  /* ---------- network diagrams ---------- */
  function sv(tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  const GLYPH = {
    pc: (x, y) => '<rect class="dv" x="' + (x - 15) + '" y="' + (y - 15) + '" width="30" height="20" rx="2"/><path class="dv" d="M' + (x - 4) + ' ' + (y + 5) + ' L' + (x - 6) + ' ' + (y + 11) + ' H' + (x + 6) + ' L' + (x + 4) + ' ' + (y + 5) + '"/>',
    laptop: (x, y) => '<rect class="dv" x="' + (x - 13) + '" y="' + (y - 14) + '" width="26" height="17" rx="2"/><path class="dv" d="M' + (x - 18) + ' ' + (y + 8) + ' L' + (x - 13) + ' ' + (y + 3) + ' H' + (x + 13) + ' L' + (x + 18) + ' ' + (y + 8) + ' Z"/>',
    server: (x, y) => '<rect class="dv" x="' + (x - 11) + '" y="' + (y - 17) + '" width="22" height="32" rx="2"/><path class="dv" d="M' + (x - 7) + ' ' + (y - 9) + ' H' + (x + 7) + ' M' + (x - 7) + ' ' + (y - 3) + ' H' + (x + 7) + ' M' + (x - 7) + ' ' + (y + 3) + ' H' + (x + 7) + '"/>',
    switch: (x, y) => '<rect class="dv" x="' + (x - 22) + '" y="' + (y - 9) + '" width="44" height="18" rx="3"/><path class="dv" d="M' + (x - 14) + ' ' + (y - 3) + ' H' + (x + 12) + ' l-4 -3 M' + (x + 14) + ' ' + (y + 3) + ' H' + (x - 12) + ' l4 3"/>',
    hub: (x, y) => '<rect class="dv" x="' + (x - 22) + '" y="' + (y - 9) + '" width="44" height="18" rx="3"/><circle cx="' + (x - 12) + '" cy="' + y + '" r="2.2" fill="currentColor"/><circle cx="' + x + '" cy="' + y + '" r="2.2" fill="currentColor"/><circle cx="' + (x + 12) + '" cy="' + y + '" r="2.2" fill="currentColor"/>',
    router: (x, y) => '<ellipse class="dv" cx="' + x + '" cy="' + y + '" rx="20" ry="12"/><path class="dv" d="M' + (x - 11) + ' ' + y + ' H' + (x + 11) + ' M' + (x + 7) + ' ' + (y - 3) + ' l4 3 l-4 3 M' + (x - 7) + ' ' + (y - 3) + ' l-4 3 l4 3"/>',
    printer: (x, y) => '<rect class="dv" x="' + (x - 16) + '" y="' + (y - 6) + '" width="32" height="14" rx="2"/><rect class="dv" x="' + (x - 9) + '" y="' + (y - 15) + '" width="18" height="9"/><rect class="dv" x="' + (x - 9) + '" y="' + (y + 8) + '" width="18" height="6"/>',
    cloud: (x, y) => '<path class="dv" d="M' + (x - 18) + ' ' + (y + 8) + ' a8 8 0 0 1 2 -15 a10 10 0 0 1 18 -3 a8 8 0 0 1 14 6 a7 7 0 0 1 -2 12 Z"/>',
    ap: (x, y) => '<rect class="dv" x="' + (x - 14) + '" y="' + (y - 4) + '" width="28" height="12" rx="3"/><path class="dv" d="M' + (x - 7) + ' ' + (y - 9) + ' a9 9 0 0 1 14 0 M' + (x - 4) + ' ' + (y - 6) + ' a5 5 0 0 1 8 0"/>',
    phone: (x, y) => '<rect class="dv" x="' + (x - 8) + '" y="' + (y - 15) + '" width="16" height="28" rx="3"/>',
    box: (x, y) => '<rect class="dv" x="' + (x - 20) + '" y="' + (y - 12) + '" width="40" height="24" rx="4"/>'
  };
  const RAD = { pc: 17, laptop: 18, server: 18, switch: 23, hub: 23, router: 21, printer: 17, cloud: 20, ap: 15, phone: 15, box: 21 };
  const WIRE_NAME = {
    straight: 'Copper Straight-Through', cross: 'Copper Cross-Over', console: 'Console (rollover)',
    serial: 'Serial DCE / DTE', fiber: 'Fibre', usb: 'USB', wireless: 'Wireless link', phone: 'Phone line'
  };
  const LIGHT_NAME = { up: 'Green light: link up', down: 'Red light: link down or wrong cable', block: 'Amber light: port held back (STP) or still starting' };

  function topoSVG(t) {
    const w = t.w || 360, h = t.h || 200;
    const svg = sv('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'topo', role: 'img', 'aria-label': t.label || 'Network diagram' });
    const nodes = {};
    (t.nodes || []).forEach(n => { nodes[n.id] = n; });
    (t.areas || []).forEach(a => {
      svg.appendChild(sv('rect', { class: 'area', x: a.x, y: a.y, width: a.w, height: a.h, rx: 10 }));
      if (a.label) svg.appendChild(sv('text', { class: 'area-l', x: a.x + 6, y: a.y + 12 }, a.label));
    });
    const used = {}, lights = {};
    (t.links || []).forEach(l => {
      const A = nodes[l.a], B = nodes[l.b];
      if (!A || !B) return;
      const kind = l.kind || 'straight';
      used[kind] = 1;
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      const ra = RAD[A.type || 'pc'] || 18, rb = RAD[B.type || 'pc'] || 18;
      const x1 = A.x + ux * ra, y1 = A.y + uy * ra, x2 = B.x - ux * rb, y2 = B.y - uy * rb;
      svg.appendChild(sv('line', { class: 'lk w-' + kind, x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1) }));
      // port names a little in from each end, pushed to one side of the wire
      const nx = -uy, ny = ux;
      if (l.pa) svg.appendChild(sv('text', { class: 'pl', x: (x1 + ux * 10 + nx * 7).toFixed(1), y: (y1 + uy * 10 + ny * 7 + 3).toFixed(1), 'text-anchor': 'middle' }, l.pa));
      if (l.pb) svg.appendChild(sv('text', { class: 'pl', x: (x2 - ux * 10 + nx * 7).toFixed(1), y: (y2 - uy * 10 + ny * 7 + 3).toFixed(1), 'text-anchor': 'middle' }, l.pb));
      const sa = l.la || l.state, sb = l.lb || l.state;
      if (sa && kind !== 'wireless') { lights[sa] = 1; svg.appendChild(sv('circle', { class: 'li-' + sa, cx: (x1 + ux * 4).toFixed(1), cy: (y1 + uy * 4).toFixed(1), r: 4 })); }
      if (sb && kind !== 'wireless') { lights[sb] = 1; svg.appendChild(sv('circle', { class: 'li-' + sb, cx: (x2 - ux * 4).toFixed(1), cy: (y2 - uy * 4).toFixed(1), r: 4 })); }
      if (l.cut) {
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        svg.appendChild(sv('path', { class: 'cut', d: 'M' + (mx - 6) + ' ' + (my - 6) + ' L' + (mx + 6) + ' ' + (my + 6) + ' M' + (mx + 6) + ' ' + (my - 6) + ' L' + (mx - 6) + ' ' + (my + 6) }));
      }
    });
    (t.nodes || []).forEach(n => {
      const g = sv('g', { 'data-id': n.id });
      g.innerHTML = (GLYPH[n.type || 'pc'] || GLYPH.box)(n.x, n.y);
      g.style.color = 'var(--ink)';
      svg.appendChild(g);
      const r = RAD[n.type || 'pc'] || 18;
      const ly = n.lpos === 'up' ? n.y - r - 6 : n.y + r + 11;
      if (n.label !== '') svg.appendChild(sv('text', { class: 'dv-l', x: n.x, y: ly }, n.label != null ? n.label : n.id));
      if (n.sub) svg.appendChild(sv('text', { class: 'dv-s', x: n.x, y: n.lpos === 'up' ? ly - 12 : ly + 11 }, n.sub));
      if (t.hi === n.id) svg.appendChild(sv('circle', { class: 'hi-ring', cx: n.x, cy: n.y, r: r + 6 }));
    });
    (t.pdus || []).forEach(p => {
      const A = nodes[p.a], B = nodes[p.b];
      if (!A || !B) return;
      const f = p.at == null ? 0.5 : p.at, x = A.x + (B.x - A.x) * f, y = A.y + (B.y - A.y) * f;
      const g = sv('g', { class: 'pdu' });
      g.innerHTML = '<rect x="' + (x - 9) + '" y="' + (y - 6) + '" width="18" height="12" rx="1"/><path d="M' + (x - 9) + ' ' + (y - 6) + ' L' + x + ' ' + (y + 1) + ' L' + (x + 9) + ' ' + (y - 6) + '"/>' +
        (p.label ? '<text x="' + x + '" y="' + (y - 9) + '" text-anchor="middle">' + esc(p.label) + '</text>' : '');
      svg.appendChild(g);
    });
    svg._used = used; svg._lights = lights;
    return svg;
  }
  function keyHTML(used, lights) {
    const parts = Object.keys(used).map(k => '<span><svg viewBox="0 0 30 10" aria-hidden="true"><line class="lk w-' + k + '" x1="2" y1="5" x2="28" y2="5"/></svg><b>' + esc(WIRE_NAME[k] || k) + '</b></span>');
    Object.keys(lights).forEach(k => parts.push('<span><svg viewBox="0 0 30 10" aria-hidden="true"><circle class="li-' + k + '" cx="15" cy="5" r="4"/></svg>' + esc(LIGHT_NAME[k] || k) + '</span>'));
    return parts.length ? '<div class="wkey" aria-label="Colour key">' + parts.join('') + '</div>' : '';
  }
  function wrapTopo(svg, key) {
    const k = key === false ? '' : keyHTML(svg._used, svg._lights);
    return '<div class="mock" style="padding:6px">' + svg.outerHTML + '</div>' + k;
  }

  /* ---------- render one figure ---------- */
  function draw(fig) {
    if (fig.dataset.drawn) return;
    const src = fig.querySelector('script[type="application/json"]');
    if (!src) return;
    let s;
    try { s = JSON.parse(src.textContent); } catch (e) { fig.insertAdjacentHTML('afterbegin', '<p class="m-note">Picture could not be drawn.</p>'); fig.dataset.drawn = 'err'; return; }
    let html = '';
    if (s.kind === 'win') html = drawWin(s);
    else if (s.kind === 'term') html = drawTerm(s);
    else if (s.kind === 'desk') html = drawDesk(s);
    else if (s.kind === 'pt') {
      html = drawPT(s);
      const svg = topoSVG(s.topo || {});
      if (s.key !== false) html += keyHTML(svg._used, svg._lights);
    } else if (s.kind === 'topo') html = wrapTopo(topoSVG(s), s.key);
    const box = document.createElement('div');
    box.className = 'shot-in';
    box.innerHTML = html;
    if (s.alt) box.setAttribute('aria-label', s.alt);
    fig.insertBefore(box, src);
    fig.dataset.drawn = '1';
  }

  /* ---------- the step lists ---------- */
  function setupList(ol, n) {
    if (ol.dataset.ready) return;
    ol.dataset.ready = '1';
    const key = 'steps:' + location.pathname + ':' + (ol.dataset.key || n);
    const items = Array.from(ol.children).filter(li => li.tagName === 'LI');
    const head = document.createElement('div');
    head.className = 'howto-head';
    head.innerHTML = '<span class="howto-count" aria-live="polite"></span><span class="howto-bar"><i></i></span><button type="button">Clear ticks</button>';
    ol.parentNode.insertBefore(head, ol);
    let saved = (store.get(key) || '').split(',').filter(Boolean);
    function paint() {
      let d = 0;
      items.forEach((li, i) => {
        const on = saved.indexOf(String(i)) >= 0;
        li.classList.toggle('done', on);
        const cb = li.querySelector('.st-done input');
        if (cb) cb.checked = on;
        if (on) d++;
      });
      head.querySelector('.howto-count').textContent = d + ' of ' + items.length + ' steps done';
      head.querySelector('.howto-bar i').style.width = (items.length ? 100 * d / items.length : 0) + '%';
    }
    items.forEach((li, i) => {
      const lab = document.createElement('label');
      lab.className = 'st-done';
      lab.innerHTML = '<input type="checkbox"> I have done this step';
      lab.querySelector('input').addEventListener('change', e => {
        saved = saved.filter(x => x !== String(i));
        if (e.target.checked) saved.push(String(i));
        store.set(key, saved.join(',') || null);
        paint();
      });
      li.appendChild(lab);
    });
    head.querySelector('button').addEventListener('click', () => { saved = []; store.set(key, null); paint(); });
    paint();
  }
  function setupCopy(pre) {
    if (pre.dataset.ready) return;
    pre.dataset.ready = '1';
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cpy'; b.textContent = 'Copy';
    b.addEventListener('click', () => {
      const code = pre.querySelector('code') || pre;
      const txt = Array.from(code.childNodes).filter(n => !(n.nodeType === 1 && n.classList.contains('c-note'))).map(n => n.textContent).join('').replace(/\n+$/, '');
      const done = () => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); };
      try { navigator.clipboard.writeText(txt).then(done, done); } catch (e) { done(); }
    });
    pre.appendChild(b);
  }
  function init(root) {
    root = root || document;
    root.querySelectorAll('figure.shot').forEach(draw);
    root.querySelectorAll('ol.howto').forEach(setupList);
    root.querySelectorAll('pre.type').forEach(setupCopy);
  }
  window.Steps = { init, draw, topoSVG, rowHTML };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
  document.addEventListener('DOMContentLoaded', () => init());
})();
