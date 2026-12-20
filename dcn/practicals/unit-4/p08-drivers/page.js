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
  /* ===== 4.8 Drivers: stack scene, hardware ID decoder, decision tree ===== */
  const SV = $('#drv-svg');
  const BOX = [['app', 'Billing app', 'Application'], ['os', 'OS network stack', 'TCP / IP'], ['drv', 'Driver', 'NDIS / kernel module'], ['nic', 'NIC (new card)', 'Data link + physical'], ['cab', 'Cable to switch', 'Physical medium']];
  const BX = 12, BW = 170, BH = 34, Y0 = 16, GAP = 14;
  const by = i => Y0 + i * (BH + GAP);
  const links = [];
  for (let i = 0; i < 4; i++) {
    const l = svg('line', { class: 'link w1', x1: BX + 60, y1: by(i) + BH, x2: BX + 60, y2: by(i + 1), 'data-k': 'l' + i }, SV);
    links.push(l);
  }
  /* ID read path: NIC to OS, orange, on the right edge of the stack */
  const IX = BX + BW + 8;
  const idp = svg('path', { class: 'link w2', d: 'M' + (BX + BW) + ' ' + (by(3) + 17) + ' L' + IX + ' ' + (by(3) + 17) + ' L' + IX + ' ' + (by(1) + 17) + ' L' + (BX + BW) + ' ' + (by(1) + 17), 'data-k': 'idp', 'stroke-dasharray': '5 4' }, SV);
  const boxes = BOX.map((b, i) => {
    const g = svg('g', { 'data-k': b[0] }, SV);
    svg('rect', { class: 'n-body', x: BX, y: by(i), width: BW, height: BH, rx: 9 }, g);
    svg('text', { class: 'n-label', x: BX + 10, y: by(i) + 15 }, g).textContent = b[1];
    svg('text', { class: 'n-small', x: BX + 10, y: by(i) + 28 }, g).textContent = b[2];
    return g;
  });
  const q = svg('text', { class: 'qmark', x: BX + BW - 40, y: by(2) + 30, 'data-k': 'q', style: 'font-size:34px' }, SV);
  q.textContent = '?';
  /* packet */
  const pk = svg('rect', { class: 'pkt mv', x: -14, y: -8, width: 28, height: 16, rx: 4, 'data-k': 'pk' }, SV);
  /* Device Manager panel */
  const DX = 200, DW = 154;
  svg('rect', { class: 'n-body', x: DX, y: 16, width: DW, height: 226, rx: 10 }, SV);
  svg('text', { class: 'svgb', x: DX + 10, y: 34 }, SV).textContent = 'Device Manager';
  svg('line', { class: 'link wb', x1: DX + 8, y1: 42, x2: DX + DW - 8, y2: 42, style: 'stroke-width:1' }, SV);
  const dmHead = svg('text', { class: 'n-small', x: DX + 10, y: 60 }, SV);
  const dmRow = svg('g', { 'data-k': 'dmrow' }, SV);
  const dmBox = svg('rect', { class: 'n-body', x: DX + 6, y: 68, width: DW - 12, height: 44, rx: 8 }, dmRow);
  const dmName = svg('text', { class: 'svgt', x: DX + 12, y: 86 }, dmRow);
  const dmSub = svg('text', { class: 'n-small', x: DX + 12, y: 102 }, dmRow);
  const dmNote = [0, 1, 2, 3, 4].map(i => svg('text', { class: 'n-small', x: DX + 10, y: 132 + i * 15 }, SV));

  const KEY = {
    path: [['w1', 'Blue: path of the bill down the stack']],
    hot: [['w1', 'Blue, moving: the bill travelling'], ['ok', 'Green: delivered']],
    gap: [['w1', 'Blue: path still fine above'], ['bad', 'Red dashed: no driver, path broken', 1]],
    id: [['w2', 'Orange dashed: OS reads the card\'s IDs (no driver needed)', 1], ['bad', 'Red: driver still missing']],
    good: [['ok', 'Green: whole path working'], ['w2', 'Orange: the ID that picked the driver', 1]],
    rb: [['ok', 'Green: previous driver restored, link up again']]
  };
  const PKY = i => by(i) + BH / 2;
  const S = [
    { pk: null, dm: ['ok', 'Network adapters', 'Old onboard port', 'Working before it died'], note: ['Counter 3, before the', 'onboard port failed.'], key: KEY.path, count: 'Path: <b>5</b> parts' },
    { pk: 0.5, hot: ['l0'], on: ['app', 'os'], dm: ['ok', 'Network adapters', 'Old onboard port', ''], note: ['App to OS: bill gets', 'TCP and IP headers.'], key: KEY.hot, count: 'Bill at: <b>OS stack</b>' },
    { pk: 1.5, hot: ['l0', 'l1'], on: ['drv'], dm: ['ok', 'Network adapters', 'Old onboard port', ''], note: ['OS hands the frame to', 'the driver (NDIS on', 'Windows, netdev on', 'Linux).'], key: KEY.hot, count: 'Bill at: <b>driver</b>' },
    { pk: 4, hot: ['l0', 'l1', 'l2', 'l3'], good: ['l0', 'l1', 'l2', 'l3'], g2: ['cab'], dm: ['ok', 'Network adapters', 'Old onboard port', ''], note: ['NIC adds preamble and', 'CRC, sends signals.', 'Bill delivered.'], key: KEY.hot, count: 'Bill: <b style="color:var(--ok)">delivered</b>' },
    { pk: 1, q: 1, on: ['drv'], dim: [], dm: ['bad', 'Other devices', 'Ethernet Controller', 'No driver installed'], note: ['New card fitted.', 'Where is the bill', 'stuck?'], key: KEY.path, count: 'Bill stuck at: <b>?</b>' },
    { pk: 1, bad: ['drv'], dead: ['l1'], dim: ['nic', 'cab', 'l2', 'l3'], dm: ['bad', 'Other devices', 'Ethernet Controller', 'Code 28: no driver'], note: ['OS has no network', 'device to hand the', 'frame to. lshw says', 'UNCLAIMED.'], key: KEY.gap, count: 'Bill stuck at: <b style="color:var(--bad)">OS stack</b>' },
    { pk: null, bad: ['drv'], on: ['nic', 'os'], idp: 1, dm: ['bad', 'Other devices', 'Ethernet Controller', 'PCI\\VEN_10EC&DEV_8168'], note: ['Boot: OS scans the', 'PCI bus. The card', 'answers vendor 10EC,', 'device 8168.'], key: KEY.id, count: 'Card says: <b>10EC : 8168</b>' },
    { pk: null, bad: ['drv'], idp: 1, dm: ['bad', 'Other devices', 'Ethernet Controller', 'Looking for a driver'], note: ['Windows: INF lists', 'VEN_10EC&DEV_8168?', 'Linux: alias', '10ec:8168 -> r8169'], key: KEY.id, count: 'Match: <b>10EC:8168 → r8169</b>' },
    { pk: null, q: 1, on: ['drv'], idp: 1, dm: ['bad', 'Other devices', 'Ethernet Controller', ''], note: ['TP-Link box or', 'D-Link box, same', 'RTL8111 chip inside.', 'One driver or two?'], key: KEY.id, count: 'Drivers needed: <b>?</b>' },
    { pk: 4, hot: ['l0', 'l1', 'l2', 'l3'], good: ['l0', 'l1', 'l2', 'l3'], g2: ['drv', 'nic', 'cab'], idp: 1, dm: ['ok', 'Network adapters', 'Realtek PCIe GbE', 'Family Controller'], note: ['Driver follows the', 'chip. Adapter listed,', 'no warning.', 'Status: Up, 1 Gbps'], key: KEY.good, count: 'Drivers needed: <b style="color:var(--ok)">1</b> · bill delivered' },
    { pk: 4, hot: ['l0', 'l1', 'l2', 'l3'], good: ['l0', 'l1', 'l2', 'l3'], g2: ['drv', 'nic', 'cab'], rb: 1, dm: ['ok', 'Network adapters', 'Realtek PCIe GbE', 'Previous version'], note: ['New version: link', 'dropped (red).', 'Roll Back Driver', 'restored the old one.'], key: KEY.rb, count: 'Driver: <b style="color:var(--ok)">rolled back</b>' }
  ];
  const keyEl = $('#drv-key');
  const drawKey = key => { keyEl.innerHTML = (key || []).map(([c, t, d]) => '<span><i' + (d ? ' class="dash"' : '') + ' style="--c:var(--' + c + ')"></i>' + t + '</span>').join(''); };

  function render(i) {
    const st = S[i] || S[0];
    BOX.forEach((b, j) => {
      const g = boxes[j];
      g.classList.toggle('n-on', (st.on || []).includes(b[0]));
      g.classList.toggle('n-bad', (st.bad || []).includes(b[0]));
      g.classList.toggle('n-good', (st.g2 || []).includes(b[0]));
      g.classList.toggle('n-dim', (st.dim || []).includes(b[0]));
    });
    links.forEach((l, j) => {
      const k = 'l' + j;
      l.classList.toggle('hot', (st.hot || []).includes(k) && !(st.good || []).includes(k));
      l.classList.toggle('good', (st.good || []).includes(k));
      l.classList.toggle('dead', (st.dead || []).includes(k));
      l.classList.toggle('n-dim', (st.dim || []).includes(k));
    });
    idp.style.display = st.idp ? '' : 'none';
    q.style.display = st.q ? '' : 'none';
    boxes[2].querySelectorAll('text')[1].textContent = st.rb ? 'new version failed: old back' : BOX[2][2];
    if (st.pk === null || st.pk === undefined) pk.style.display = 'none';
    else {
      pk.style.display = '';
      const mid = st.pk % 1 !== 0;
      const y = mid ? by(Math.floor(st.pk)) + BH + GAP / 2 : PKY(Math.min(4, st.pk));
      pk.style.transform = 'translate(' + (mid ? BX + 60 : BX + BW - 24) + 'px,' + y + 'px)';
      pk.classList.toggle('n-dim', false);
    }
    const [tone, head, name, sub] = st.dm;
    dmHead.textContent = head;
    dmBox.style.fill = 'var(--' + tone + '-soft)';
    dmBox.style.stroke = 'var(--' + tone + ')';
    dmName.textContent = (tone === 'bad' ? '! ' : '✓ ') + name;
    dmSub.textContent = sub;
    dmNote.forEach((t, j) => { t.textContent = (st.note || [])[j] || ''; });
    $('#drv-count').innerHTML = st.count;
    drawKey(st.key);
  }
  render(0);
  Path.scrolly($('#drv-scrolly'), i => render(i));
  PG.drvStates = S.length;

  /* ---------- hardware ID decoder ---------- */
  /* Small table of chips met in Indian college labs. Driver names are the in-kernel Linux modules. */
  const VEND = { '8086': 'Intel', '10ec': 'Realtek', '14e4': 'Broadcom', '168c': 'Qualcomm Atheros', '1022': 'AMD', '0bda': 'Realtek (USB)', '0b95': 'ASIX', '1af4': 'Red Hat (virtio)' };
  const CHIP = {
    '8086:100e': ['82540EM Gigabit (VirtualBox default)', 'e1000', 1000],
    '8086:10d3': ['82574L Gigabit', 'e1000e', 1000],
    '10ec:8168': ['RTL8111/8168 PCIe Gigabit', 'r8169', 1000],
    '10ec:8139': ['RTL8139 Fast Ethernet', '8139too', 100],
    '10ec:8136': ['RTL8101/8102 PCIe Fast Ethernet', 'r8169', 100],
    '1022:2000': ['Am79C970/973 PCnet (VirtualBox option)', 'pcnet32', 100],
    '0bda:8153': ['RTL8153 USB 3.0 Gigabit', 'r8152', 1000],
    '0bda:8152': ['RTL8152 USB 2.0 Fast Ethernet', 'r8152', 100],
    '1af4:1000': ['virtio network device', 'virtio_net', 0]
  };
  PG.CHIP = CHIP; PG.VEND = VEND;
  function decode(s) {
    s = String(s || '').trim();
    let bus = '', v = '', d = '';
    let m = s.match(/(PCI|USB)\\(?:VEN|VID)_([0-9a-f]{4})&(?:DEV|PID)_([0-9a-f]{4})/i);
    if (m) { bus = m[1].toUpperCase(); v = m[2]; d = m[3]; }
    else if ((m = s.match(/\[([0-9a-f]{4}):([0-9a-f]{4})\]/i))) { bus = 'PCI'; v = m[1]; d = m[2]; }
    else if ((m = s.match(/\bID ([0-9a-f]{4}):([0-9a-f]{4})\b/i))) { bus = 'USB'; v = m[1]; d = m[2]; }
    if (!bus) return null;
    v = v.toLowerCase(); d = d.toLowerCase();
    const c = CHIP[v + ':' + d];
    return { bus, v, d, vendor: VEND[v] || '', chip: c ? c[0] : '', drv: c ? c[1] : '', speed: c ? c[2] : 0 };
  }
  PG.decode = decode;
  const EX = [
    'PCI\\VEN_10EC&DEV_8168&SUBSYS_86771043&REV_15',
    'PCI\\VEN_8086&DEV_100E&SUBSYS_001E8086&REV_02',
    'USB\\VID_0BDA&PID_8153&REV_3000',
    '00:03.0 Ethernet controller [0200]: Advanced Micro Devices, Inc. [AMD] 79c970 [PCnet32 LANCE] [1022:2000] (rev 40)',
    'PCI\\VEN_ABCD&DEV_1234&SUBSYS_00000000&REV_01'
  ];
  const hin = $('#hw-in');
  const showHw = () => {
    const r = decode(hin.value);
    const set = (id, t) => { $('#' + id).textContent = t; };
    const ins = $('#hw-insight');
    if (!r) {
      ['hw-bus', 'hw-ven', 'hw-dev', 'hw-drv'].forEach(id => set(id, '?'));
      ins.innerHTML = 'Paste an ID like <code>PCI\\VEN_10EC&amp;DEV_8168</code>, an <code>lspci -nn</code> line with <code>[vvvv:dddd]</code>, or an <code>lsusb</code> line with <code>ID vvvv:pppp</code>.';
      return;
    }
    set('hw-bus', r.bus); set('hw-ven', r.v.toUpperCase()); set('hw-dev', r.d.toUpperCase()); set('hw-drv', r.drv || 'look it up');
    if (r.chip) {
      ins.innerHTML = 'Vendor <b>' + r.v.toUpperCase() + '</b> is <b>' + r.vendor + '</b>. Device <b>' + r.d.toUpperCase() + '</b> is the <b>' + r.chip + '</b>' +
        (r.speed ? ' (' + (r.speed === 1000 ? '1 Gbps' : '100 Mbps') + ')' : '') + '. Linux loads <b>' + r.drv + '</b> by itself; on Windows get the ' + r.vendor.replace(' (USB)', '') + ' driver that lists ' +
        (r.bus === 'USB' ? 'VID_' + r.v.toUpperCase() + '&amp;PID_' : 'VEN_' + r.v.toUpperCase() + '&amp;DEV_') + r.d.toUpperCase() + '.';
    } else if (r.vendor) {
      ins.innerHTML = 'Vendor <b>' + r.vendor + '</b>, but this device ID is not in our small table. Search the chip maker\'s support site for <b>' + r.v.toUpperCase() + ' ' + r.d.toUpperCase() + '</b>, or the PCI ID Repository.';
    } else {
      ins.innerHTML = '<span class="hl-bad">Vendor ' + r.v.toUpperCase() + ' is not in our table.</span> Look it up in the PCI ID Repository (the list <code>lspci</code> uses), then go to that maker\'s own support site.';
    }
  };
  hin.addEventListener('input', showHw);
  const pickEx = seg($('#hw-ex'), v => { hin.value = EX[+v]; showHw(); });
  pickEx('0');

  /* ---------- decision tree ---------- */
  const T = {
    q1: { q: 'Does the card appear at all? (Device Manager shows any new device, or lspci / lsusb lists it)', a: [['Yes', 'q2'], ['No', 'hw']] },
    q2: { q: 'Is there a yellow warning sign (Windows) or no "Kernel driver in use" line / UNCLAIMED (Linux)?', a: [['Yes', 'q3'], ['No', 'q4']] },
    q3: { q: 'Do you have a driver that lists this exact hardware ID for your OS version?', a: [['Yes', 'inst'], ['No', 'get']] },
    q4: { q: 'What does ipconfig (or ip link) say about the adapter?', a: [['Media disconnected / NO-CARRIER', 'cable'], ['Connected / UP', 'q5']] },
    q5: { q: 'What IP address does the adapter have?', a: [['169.254.x.x or none', 'ip'], ['An address from the lab plan', 'q6']] },
    q6: { q: 'Did it work before a recent driver update?', a: [['Yes', 'roll'], ['No', 'up']] },
    hw: { leaf: 'broken', t: 'Hardware not detected', b: 'The OS cannot even read the IDs. Power off, reseat the card or try another slot (or USB port), check that onboard LAN is enabled in the BIOS/UEFI setup, and test the card in another PC. If it is dead there too, replace it.' },
    get: { leaf: 'fix', t: 'Get the right driver', b: 'Copy the hardware ID. Decode the vendor (Stage 6). On another PC, download the driver for your exact OS version and 64-bit from the chip maker or the PC maker. Carry it on a pen drive. On Linux, check <code>dmesg</code> for missing firmware and install <code>linux-firmware</code>.' },
    inst: { leaf: 'fix', t: 'Install it, then recheck', b: 'Windows: Update driver, Browse my computer, point to the folder with the .inf, or <code>pnputil /add-driver ... /install</code>. Linux: <code>sudo modprobe &lt;module&gt;</code>. Then check that the warning is gone or that "Kernel driver in use" appears.' },
    cable: { leaf: 'fix', t: 'Driver is fine: it is the link', b: 'The adapter exists, so the driver works. Check the cable (Practical 4.4), the switch port and the link light. Try a known-good cable and another switch port.' },
    ip: { leaf: 'fix', t: 'Driver and link are fine: it is addressing', b: '169.254.x.x means no DHCP answer. Run <code>ipconfig /renew</code> (Windows) or reconnect (Linux), or set the static address from the lab plan (Practical 4.6).' },
    roll: { leaf: 'fix', t: 'Roll the driver back', b: 'Device Manager, Properties, Driver tab, Roll Back Driver. On Linux, remove the add-on driver package or boot the previous kernel from GRUB.' },
    up: { leaf: 'fix', t: 'Not a driver problem', b: 'Driver, link and address are all fine. Ping the gateway, then a name, and follow the layer checklist in Practical 4.7 (gateway, DNS, firewall).' }
  };
  PG.T = T;
  let path = ['q1'];
  const node = $('#tree-node'), trail = $('#tree-trail');
  function drawTree() {
    const id = path[path.length - 1], n = T[id];
    trail.innerHTML = path.slice(0, -1).map((p, i) => '<span>' + (i + 1) + '. ' + T[p].pick + '</span>').join('');
    if (n.leaf) {
      node.innerHTML = '<div class="leaf ' + n.leaf + '"><span class="lt">' + (n.leaf === 'fix' ? 'Most likely fix' : 'Hardware fault') + '</span><b>' + n.t + '</b><p style="margin:6px 0 0">' + n.b + '</p></div>';
    } else {
      node.innerHTML = '<div class="tq"><p>' + n.q + '</p><div class="opts">' + n.a.map((a, i) => '<button class="btn alt" type="button" data-i="' + i + '">' + a[0] + '</button>').join('') + '</div></div>';
      $$('button', node).forEach(b => b.addEventListener('click', () => {
        const a = n.a[+b.dataset.i];
        n.pick = a[0];
        path.push(a[1]);
        drawTree();
      }));
    }
  }
  $('#tree-reset').addEventListener('click', () => { path = ['q1']; drawTree(); });
  drawTree();

  window.PracticalPage = PG;
})();
