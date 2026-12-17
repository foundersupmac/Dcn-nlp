/* Practical 4.3: interfacing with the Ethernet card */
(function () {
  'use strict';
  function parseMac(s) {
    const raw = String(s || '').trim();
    const h = raw.replace(/[\s:.\-]/g, '').toUpperCase();
    if (/[^0-9A-F]/.test(h)) return { ok: false, msg: 'Only the hex digits 0 to 9 and A to F are allowed, with optional - : or . between them.' };
    if (h.length !== 12) return { ok: false, msg: 'A MAC address has 12 hex digits; this has ' + h.length + '.' };
    const by = h.match(/../g);
    const b0 = parseInt(by[0], 16);
    const ig = b0 & 1, ul = (b0 >> 1) & 1;
    const kind = h === 'FFFFFFFFFFFF' ? 'broadcast' : (ig ? 'multicast' : 'unicast');
    return {
      ok: true, hex: h, bytes: by, oui: by.slice(0, 3).join('-'), dev: by.slice(3).join('-'), ig, ul, kind,
      b0bits: b0.toString(2).padStart(8, '0'),
      hyphen: by.join('-'), colon: by.join(':').toLowerCase(), dot: (h.slice(0, 4) + '.' + h.slice(4, 8) + '.' + h.slice(8)).toLowerCase()
    };
  }
  window.P43 = { parseMac };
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

  /* ---------- MAC reader ---------- */
  const mi = $('#mac-in'), mo = $('#mac-out');
  function showMac() {
    const r = parseMac(mi.value);
    if (!r.ok) { mo.innerHTML = '<div class="msg bad">Not a valid MAC address. ' + r.msg + '</div>'; return; }
    const bits = r.b0bits.split('').map((b, i) => '<span' + (i === 7 ? ' class="ig" title="I/G bit"' : i === 6 ? ' class="ul" title="U/L bit"' : '') + '>' + b + '</span>').join('');
    mo.innerHTML =
      '<div class="msg ok">Valid MAC address: 48 bits, a <b>' + r.kind + '</b> address.</div>' +
      '<div class="macsplit"><span class="o">' + r.oui + '</span>-<span class="d">' + r.dev + '</span></div>' +
      '<div class="wkey"><span><i style="--c:var(--w1)"></i>OUI: maker (first 3 bytes)</span><span><i style="--c:var(--w2)"></i>Device part: numbered by the maker</span></div>' +
      '<p style="margin:10px 0 0">First byte <b>' + r.bytes[0] + '</b> in binary:</p><div class="macbits">' + bits + '</div>' +
      '<dl class="readout">' +
      '<div><dt>I/G bit (blue box)</dt><dd>' + r.ig + '</dd></div>' +
      '<div><dt>Means</dt><dd style="font-size:1rem">' + (r.kind === 'broadcast' ? 'broadcast: every station' : r.ig ? 'group: multicast' : 'individual: unicast') + '</dd></div>' +
      '<div><dt>U/L bit (orange box)</dt><dd>' + r.ul + '</dd></div>' +
      '<div><dt>Means</dt><dd style="font-size:1rem">' + (r.ul ? 'locally administered (set by software)' : 'universal (set by the maker)') + '</dd></div>' +
      '</dl>' +
      '<div class="insight">Windows writes <b>' + r.hyphen + '</b>, Linux writes <b>' + r.colon + '</b>, Cisco switches write <b>' + r.dot + '</b>. All three are the same address.</div>';
  }
  mi.addEventListener('input', showMac);
  $$('.presets .tbtn').forEach(b => b.addEventListener('click', () => { mi.value = b.dataset.mac; showMac(); }));
  showMac();

  /* ---------- scroll scene: frames at the NIC ---------- */
  const SV = $('#nicsv');
  svg('rect', { class: 'floor', x: 6, y: 4, width: 348, height: 242, rx: 14 }, SV);
  const os = svg('g', { 'data-k': 'os' }, SV);
  svg('rect', { class: 'n-body', x: 100, y: 10, width: 160, height: 42, rx: 8 }, os);
  svg('text', { class: 'n-label', x: 180, y: 24, 'text-anchor': 'middle' }, os).textContent = 'Operating system';
  const nic = svg('g', { 'data-k': 'nic' }, SV);
  svg('rect', { class: 'n-body', x: 80, y: 84, width: 200, height: 68, rx: 8 }, nic);
  svg('text', { class: 'n-label', x: 180, y: 98, 'text-anchor': 'middle' }, nic).textContent = 'NIC of PC 07';
  svg('text', { class: 'n-small', x: 180, y: 111, 'text-anchor': 'middle' }, nic).textContent = 'my MAC 00-00-5E-00-53-1A';
  svg('line', { class: 'link wb', x1: 180, y1: 152, x2: 180, y2: 222, 'data-k': 'cable' }, SV);
  const swg = svg('g', { 'data-k': 'sw' }, SV);
  svg('rect', { class: 'n-body', x: 130, y: 222, width: 100, height: 20, rx: 6 }, swg);
  svg('text', { class: 'n-label', x: 180, y: 236, 'text-anchor': 'middle' }, swg).textContent = 'Switch';
  const fr = svg('g', { class: 'frm', 'data-k': 'frame' }, SV);
  const SEG = [['fs-pre', 14, 'P'], ['fs-dst', 38, ''], ['fs-src', 38, ''], ['fs-typ', 14, ''], ['fs-dat', 44, 'data'], ['fs-fcs', 18, 'FCS']];
  let x = 0;
  SEG.forEach(([c, w, t]) => { svg('rect', { class: c, x, y: 0, width: w, height: 16, rx: 2 }, fr); if (t) svg('text', { class: 'fseg', x: x + w / 2, y: 11.5, 'text-anchor': 'middle' }, fr).textContent = t; x += w; });
  const ftxt = svg('text', { class: 'ftxt', x: 0, y: -5 }, fr);
  const verdict = svg('text', { class: 'verdict', x: 318, y: 124, 'text-anchor': 'middle' }, SV);
  const linkT = svg('text', { class: 'n-small', x: 196, y: 190, 'data-k': 'linkt' }, SV);
  const POS = { wire: [98, 180], nic: [98, 126], os: [98, 32], drop: [176, 182] };
  const KEYF = [['wbase', 'Preamble'], ['w1', 'Destination MAC'], ['w2', 'Source MAC'], ['w3', 'Type'], ['w5', 'FCS (CRC-32)']];
  const S = [
    { f: null, on: ['nic'], key: [['wbase', 'Cable from the switch']], c: 'MAC <b>00-00-5E-00-53-1A</b>' },
    { f: 'wire', to: '00-00-5E-00-53-22', key: KEYF, c: 'Frame on the cable' },
    { f: 'wire', to: '00-00-5E-00-53-22', key: KEYF, c: '6 + 6 + 2 + data + 4 bytes' },
    { f: 'nic', to: '00-00-5E-00-53-22', on: ['nic'], v: ['?', ''], key: KEYF, c: 'For 53-22, I am 53-1A: <b>?</b>' },
    { f: 'drop', to: '00-00-5E-00-53-22', v: ['DROP', 'no'], fade: true, key: KEYF.concat([['bad', 'Red DROP: frame not for this NIC']]), c: 'Not mine: <b style="color:var(--bad)">dropped</b>' },
    { f: 'os', to: '00-00-5E-00-53-1A', on: ['os'], v: ['KEEP', 'ok'], key: KEYF.concat([['ok', 'Green KEEP: frame passed up to the OS']]), c: 'Mine, FCS good: <b style="color:var(--ok)">kept</b>' },
    { f: 'os', to: 'FF-FF-FF-FF-FF-FF', on: ['os'], v: ['KEEP', 'ok'], key: KEYF.concat([['ok', 'Green KEEP: broadcast kept by every NIC']]), c: 'Broadcast: <b style="color:var(--ok)">kept</b>' },
    { f: 'nic', to: '00-00-5E-00-53-1A', bad: true, on: ['nic'], v: ['?', ''], key: KEYF.concat([['bad', 'Red FCS: CRC does not match']]), c: 'Mine, but FCS wrong: <b>?</b>' },
    { f: 'drop', to: '00-00-5E-00-53-1A', bad: true, fade: true, v: ['DROP', 'no'], key: KEYF.concat([['bad', 'Red: dropped, receive error counted']]), c: 'Bad FCS: <b style="color:var(--bad)">dropped</b>, rx errors +1' },
    { f: null, link: true, on: ['nic'], key: [['ok', 'Green cable: link up, 1000 Mb/s full duplex']], c: 'Link detected: <b style="color:var(--ok)">yes</b>' }
  ];
  function render(i) {
    const st = S[i];
    /* set every attribute on every step, so moving back redraws the same picture */
    fr.setAttribute('style', (st.f ? '' : 'display:none;') + 'opacity:' + (st.fade ? '.45' : '1'));
    const p = POS[st.f] || [0, 0];
    fr.setAttribute('transform', 'translate(' + p[0] + ' ' + p[1] + ')');
    ftxt.textContent = st.f ? 'to ' + st.to : '';
    fr.classList.toggle('bad', !!st.bad);
    [os, nic].forEach(g => g.classList.toggle('n-on', (st.on || []).includes(g.getAttribute('data-k'))));
    verdict.textContent = st.v ? st.v[0] : '';
    verdict.setAttribute('class', 'verdict ' + (st.v ? st.v[1] : ''));
    const cab = SV.querySelector('[data-k="cable"]');
    cab.classList.toggle('good', !!st.link);
    linkT.textContent = st.link ? 'link up · 1000Mb/s · Full' : '';
    $('#nic-count').innerHTML = st.c;
    $('#nic-key').innerHTML = st.key.map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
  }
  render(0);
  Path.scrolly($('#nic-scrolly'), i => render(i));
  window.P43.render = render; window.P43.steps = S.length;

  document.addEventListener('DOMContentLoaded', () => U4.init());
})();
