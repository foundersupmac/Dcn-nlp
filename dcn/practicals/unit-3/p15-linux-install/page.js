/* Practical 3.15: Linux installation in VirtualBox. Mock-screen walkthrough, network modes lab, problem finder, checklist. */
(function () {
  'use strict';

  /* VirtualBox network modes: who can reach whom (typical defaults, no port forwarding) */
  const MODES = {
    nat: { name: 'NAT', ip: '10.0.2.15/24', gw: '10.0.2.2', reach: { internet: true, labpc: false, fromlab: false, host: false },
      note: 'The default. VirtualBox acts as a small router inside your PC. The VM gets a private address (usually 10.0.2.15) and goes out through the host\'s connection. Nothing outside can start a connection to the VM unless you set up port forwarding.' },
    bridged: { name: 'Bridged', ip: '192.168.1.37/24', gw: '192.168.1.1', reach: { internet: true, labpc: true, fromlab: true, host: true },
      note: 'The VM joins the lab network like another PC, with its own MAC address, and gets an address from the lab\'s router (here 192.168.1.37). Best for practicals where other PCs must reach the VM. Some college and Wi-Fi networks refuse extra MAC addresses.' },
    hostonly: { name: 'Host-only', ip: '192.168.56.101/24', gw: 'none', reach: { internet: false, labpc: false, fromlab: false, host: true },
      note: 'A private network between your PC and its VMs only (usually 192.168.56.0/24, with the host at 192.168.56.1). No internet. Good for safe experiments, such as a server and client on one PC.' }
  };
  const core = {
    MODES,
    canReach: (mode, what) => MODES[mode].reach[what],
    mib: gb => gb * 1024
  };
  if (typeof module !== 'undefined') module.exports = core;
  if (typeof document === 'undefined') return;
  window.P315 = core;

  const { svg, $, $$, seg } = window.Cls;

  /* ---------- scene: install walkthrough with mock screens ---------- */
  const M = $('#mock');
  if (M) {
    const SC = [
      { title: 'Before you start', count: 'Two downloads, one setting', items: [
        ['box', 20, 40, 150, 70, 'VirtualBox installer', 'from virtualbox.org'],
        ['box', 190, 40, 150, 70, 'Ubuntu Desktop LTS', '.iso file from ubuntu.com'],
        ['box', 20, 124, 320, 40, 'Virtualization (VT-x / AMD-V) ON in BIOS/UEFI', '', true]] },
      { title: 'Oracle VirtualBox Manager', count: 'Step 1: <b>New</b>', items: [
        ['btn', 20, 40, 60, 'New', true], ['btn', 86, 40, 60, 'Settings'], ['btn', 152, 40, 60, 'Start'],
        ['text', 20, 96, 'No virtual machines yet.'], ['text', 20, 114, 'Click New to make one.']] },
      { title: 'Create Virtual Machine', count: 'Step 2: <b>name and ISO</b>', items: [
        ['field', 20, 36, 'Name', 'ubuntu-lab'], ['field', 20, 66, 'ISO Image', 'ubuntu-desktop.iso', true],
        ['field', 20, 96, 'Type', 'Linux'], ['field', 20, 126, 'Version', 'Ubuntu (64-bit)', true],
        ['check', 20, 174, 'Skip unattended installation', true]] },
      { title: 'Hardware', count: 'Step 3: <b>memory and CPUs</b>', items: [
        ['slider', 20, 52, 'Base Memory', 0.5, 'about half the host RAM', true],
        ['slider', 20, 104, 'Processors', 0.5, 'about half the host cores', true],
        ['text', 20, 150, 'Stay in the green part of each slider.']] },
      { title: 'Virtual Hard Disk', count: 'Step 4: <b>a virtual disk</b>', items: [
        ['radio', 20, 44, 'Create a virtual hard disk now', true, true], ['slider', 20, 84, 'Disk size', 0.25, '25 GB or more is comfortable', true],
        ['check', 20, 128, 'Pre-allocate full size', false], ['text', 20, 160, 'Unticked = dynamically allocated: grows as used.']] },
      { title: 'ubuntu-lab [Running]', count: 'Step 5: <b>Start</b> and boot', items: [
        ['menu', 60, 50, ['Try or Install Ubuntu', 'Ubuntu (safe graphics)', 'Test memory'], 0],
        ['text', 20, 150, 'The VM boots from the ISO, like a DVD.']] },
      { title: 'Install Ubuntu', count: 'Step 6: <b>language, keyboard, network</b>', items: [
        ['field', 20, 40, 'Language', 'English', true], ['field', 20, 72, 'Keyboard', 'English (US)', true],
        ['field', 20, 104, 'Network', 'Wired connection (NAT)'], ['btn', 270, 150, 70, 'Next']] },
      { title: 'Installation type', count: 'Step 7: <b>erase the virtual disk</b>', items: [
        ['radio', 20, 50, 'Erase disk and install Ubuntu', true, true], ['radio', 20, 80, 'Manual installation', false],
        ['text', 20, 118, 'Inside a VM, "disk" means the virtual disk file.'], ['text', 20, 134, 'Your Windows files are not touched.'], ['btn', 270, 150, 70, 'Next']] },
      { title: 'Create your account', count: 'Step 8: <b>time zone and user</b>', items: [
        ['field', 20, 40, 'Time zone', 'Kolkata', true], ['field', 20, 72, 'Your name', 'Lab Student'],
        ['field', 20, 104, 'Username', 'student', true], ['field', 20, 136, 'Password', '••••••••', true]] },
      { title: 'Installing...', count: 'Step 9: <b>install and restart</b>', items: [
        ['bar', 20, 60, 0.7], ['text', 20, 100, 'Copying files. Then: Restart now.'], ['text', 20, 118, 'If asked, remove the installation medium'], ['text', 20, 134, '(Devices > Optical Drives) and press Enter.']] },
      { title: 'Terminal', count: 'Step 10: <b>update and check</b>', items: [
        ['term', 20, 40, ['$ sudo apt update', '$ sudo apt upgrade', '$ ip addr', '    inet 10.0.2.15/24 ...', '$ ping -c 2 example.com']]] }
    ];
    const key = $('#mock-key');
    const draw = i => {
      const st = SC[i] || SC[0];
      M.innerHTML = '';
      svg('rect', { class: 'n-body', x: 6, y: 6, width: 348, height: 190, rx: 10 }, M);
      svg('line', { class: 'axis', x1: 6, y1: 28, x2: 354, y2: 28 }, M);
      [0, 1, 2].forEach(k => svg('circle', { class: 'pinc', cx: 20 + k * 12, cy: 17, r: 4 }, M));
      svg('text', { class: 'n-label', x: 180, y: 21, 'text-anchor': 'middle' }, M).textContent = st.title;
      let hot = 0;
      st.items.forEach(it => {
        const [t, x, y] = it;
        const g = svg('g', { 'data-t': t }, M);
        if (t === 'btn') {
          const r = svg('rect', { class: 'cell' + (it[5] ? ' hl' : ''), x, y, width: it[3], height: 24, rx: 6 }, g);
          if (it[5]) { r.style.stroke = 'var(--w1)'; hot++; }
          svg('text', { class: 'tval', x: x + it[3] / 2, y: y + 16, 'text-anchor': 'middle' }, g).textContent = it[4];
        } else if (t === 'text') {
          svg('text', { class: 'tlab', x, y }, g).textContent = it[3];
        } else if (t === 'field') {
          svg('text', { class: 'tlab', x, y: y + 15 }, g).textContent = it[3];
          const r = svg('rect', { class: 'cell' + (it[5] ? ' hl' : ''), x: x + 80, y, width: 230, height: 22, rx: 4 }, g);
          if (it[5]) { r.style.stroke = 'var(--w1)'; hot++; }
          svg('text', { class: 'tval', x: x + 88, y: y + 15 }, g).textContent = it[4];
        } else if (t === 'check' || t === 'radio') {
          const on = it[4];
          if (t === 'check') svg('rect', { class: 'cell' + (it[5] || on ? ' hl' : ''), x, y: y - 11, width: 14, height: 14, rx: 3 }, g);
          else svg('circle', { class: 'cell' + (on ? ' hl' : ''), cx: x + 7, cy: y - 4, r: 7 }, g);
          if (on) { svg('text', { class: 'tval', x: x + 7, y: y, 'text-anchor': 'middle' }, g).textContent = t === 'check' ? '✓' : '•'; hot++; }
          svg('text', { class: 'tval', x: x + 22, y }, g).textContent = it[3];
        } else if (t === 'slider') {
          svg('text', { class: 'tlab', x, y: y - 8 }, g).textContent = it[3];
          svg('rect', { class: 'zone-ok', x, y, width: 320 * 0.55, height: 8, rx: 4 }, g);
          svg('rect', { class: 'zone-bad', x: x + 320 * 0.55, y, width: 320 * 0.45, height: 8, rx: 4 }, g);
          const k = svg('circle', { class: 'pinc on', cx: x + 320 * it[4], cy: y + 4, r: 8 }, g);
          if (it[6]) { k.style.stroke = 'var(--w1)'; hot++; }
          svg('text', { class: 'tlab', x, y: y + 26 }, g).textContent = it[5];
        } else if (t === 'menu') {
          it[3].forEach((m, j) => {
            const r = svg('rect', { class: 'cell' + (j === it[4] ? ' hl' : ''), x, y: y + j * 28, width: 240, height: 24, rx: 4 }, g);
            if (j === it[4]) { r.style.stroke = 'var(--w1)'; hot++; }
            svg('text', { class: 'tval', x: x + 10, y: y + j * 28 + 16 }, g).textContent = m;
          });
        } else if (t === 'bar') {
          svg('rect', { class: 'cell', x, y, width: 320, height: 14, rx: 7 }, g);
          svg('rect', { class: 'zone-ok', x, y, width: 320 * it[3], height: 14, rx: 7 }, g);
        } else if (t === 'term') {
          svg('rect', { class: 'cell', x: x - 6, y: y - 4, width: 332, height: 140, rx: 6 }, g);
          it[3].forEach((l, j) => { svg('text', { class: 'tval', x, y: y + 16 + j * 22 }, g).textContent = l; });
        } else if (t === 'box') {
          const r = svg('rect', { class: 'cell' + (it[7] ? ' hl' : ''), x, y, width: it[3], height: it[4], rx: 8 }, g);
          if (it[7]) { r.style.stroke = 'var(--w1)'; hot++; }
          svg('text', { class: 'tval', x: x + it[3] / 2, y: y + (it[6] ? it[4] / 2 - 2 : it[4] / 2 + 4), 'text-anchor': 'middle' }, g).textContent = it[5];
          if (it[6]) svg('text', { class: 'tlab', x: x + it[3] / 2, y: y + it[4] / 2 + 14, 'text-anchor': 'middle' }, g).textContent = it[6];
        }
      });
      $('#mock-count').innerHTML = st.count;
      key.innerHTML = '<span><i style="--c:var(--rule-hard)"></i>Mock window, simplified</span>' +
        (hot ? '<span><i style="--c:var(--w1)"></i>What to click, pick or set</span>' : '') +
        (st.items.some(t => t[0] === 'slider' || t[0] === 'bar') ? '<span><i style="--c:var(--ok)"></i>Safe range / progress</span><span><i style="--c:var(--bad)"></i>Too much: the host slows down</span>' : '');
    };
    draw(0);
    Path.scrolly($('#mock-scrolly'), draw);
  }

  /* ---------- lab: network modes ---------- */
  const N = $('#net-svg');
  if (N) {
    const pos = { host: [30, 30, 170, 130], vm: [60, 70, 110, 46], router: [240, 40, 90, 36], lab: [240, 120, 90, 36], net: [250, 2, 70, 26] };
    const draw = m => {
      const md = MODES[m];
      N.innerHTML = '';
      const L = (x1, y1, x2, y2, okk, k) => svg('line', { class: 'link ' + (okk ? 'good' : 'dead'), x1, y1, x2, y2, 'data-k': k }, N);
      /* connections */
      L(170, 93, 240, 58, md.reach.internet, 'vm-router');
      L(285, 40, 285, 28, md.reach.internet, 'router-net');
      L(170, 93, 240, 138, md.reach.labpc, 'vm-lab');
      L(115, 116, 115, 145, md.reach.host, 'vm-host');
      const box = (k, label, sub) => {
        const [x, y, w, h] = pos[k];
        const g = svg('g', { 'data-k': k }, N);
        svg('rect', { class: 'n-body', x, y, width: w, height: h, rx: 8 }, g);
        svg('text', { class: 'n-label', x: x + w / 2, y: y + (sub ? h / 2 - 2 : h / 2 + 4), 'text-anchor': 'middle' }, g).textContent = label;
        if (sub) svg('text', { class: 'n-small', x: x + w / 2, y: y + h / 2 + 12, 'text-anchor': 'middle' }, g).textContent = sub;
        return g;
      };
      const hg = box('host', '', '');
      svg('text', { class: 'tlab', x: 38, y: 44 }, hg).textContent = 'Your PC (host)';
      svg('text', { class: 'tlab', x: 38, y: 154 }, hg).textContent = m === 'hostonly' ? 'host: 192.168.56.1' : 'host: 192.168.1.10';
      box('vm', 'Ubuntu VM', md.ip.split('/')[0]);
      box('router', 'Lab router', '192.168.1.1');
      box('lab', 'Other lab PC', '192.168.1.20');
      box('net', 'Internet', '');
      $('#net-out').innerHTML = '<b>' + md.name + '.</b> ' + md.note + '<br><span class="dim">VM address: ' + md.ip + ' · gateway: ' + md.gw + '</span>';
      const rows = [['VM reaches the internet', 'internet'], ['VM reaches other lab PCs', 'labpc'], ['Other lab PCs reach the VM', 'fromlab'], ['Host and VM reach each other', 'host']];
      $('#net-table').innerHTML = rows.map(([t, k]) => '<tr><td>' + t + '</td><td class="' + (md.reach[k] ? 'yes' : 'no') + '">' + (md.reach[k] ? 'Yes' : 'No') + '</td></tr>').join('');
    };
    seg($('#net-mode'), draw)('nat');
  }

  /* ---------- problem finder ---------- */
  const F = $('#fix');
  if (F) {
    $$('#fix-list button').forEach(b => b.addEventListener('click', () => {
      $$('#fix-list button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      $('#fix-out').innerHTML = b.dataset.fix;
    }));
  }

  /* ---------- checklist ---------- */
  const CK = $$('.cklist input[type=checkbox]');
  const ckOut = $('#ck-count');
  const ckDraw = () => {
    CK.forEach(i => i.closest('li').classList.toggle('done', i.checked));
    if (ckOut) ckOut.textContent = CK.filter(i => i.checked).length + ' of ' + CK.length + ' done';
  };
  CK.forEach(i => i.addEventListener('change', ckDraw));
  ckDraw();

  /* ---------- copy buttons ---------- */
  $$('[data-copy]').forEach(b => {
    const label = b.textContent;
    b.addEventListener('click', () => {
      const el = document.getElementById(b.dataset.copy);
      const txt = el ? el.textContent : '';
      const done = t => { b.textContent = t; setTimeout(() => { b.textContent = label; }, 1800); };
      const fallback = () => {
        const r = document.createRange(); r.selectNodeContents(el);
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        let ok = false;
        try { ok = document.execCommand && document.execCommand('copy'); } catch (e) { ok = false; }
        done(ok ? 'Copied' : 'Selected: press Ctrl+C');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => done('Copied'), fallback);
      else fallback();
    });
  });
})();
