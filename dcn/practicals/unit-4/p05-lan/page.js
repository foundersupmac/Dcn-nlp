/* Practical 4.5: establishment of a LAN */
(function () {
  'use strict';

  /* ---------- core: IPv4 arithmetic and the ping model (also used by tools/verify) ---------- */
  function parseIP(s) {
    const t = String(s == null ? '' : s).trim();
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(t)) return null;
    const b = t.split('.').map(Number);
    if (b.some(x => x > 255)) return null;
    return b;
  }
  const toInt = b => ((b[0] << 24) >>> 0) + (b[1] << 16) + (b[2] << 8) + b[3];
  const fromInt = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  const maskInt = p => (p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0);
  const maskOf = p => fromInt(maskInt(p));
  const netOf = (ip, p) => fromInt((toInt(parseIP(ip)) & maskInt(p)) >>> 0);
  const bcastOf = (ip, p) => fromInt(((toInt(parseIP(ip)) & maskInt(p)) | (~maskInt(p) >>> 0)) >>> 0);
  const hostsOf = p => Math.pow(2, 32 - p) - 2;
  /* the test a host runs: AND the destination with MY mask, compare with my network */
  const sameNet = (mine, dest, p) => netOf(mine, p) === netOf(dest, p);

  function checkHost(ip, p) {
    const b = parseIP(ip);
    if (!b) return { ok: false, why: 'not a valid IPv4 address (four numbers 0 to 255 with dots)' };
    if (b[0] === 127) return { ok: false, why: '127.x.x.x is the loopback range, never set on a NIC' };
    if (b[0] === 0 || b[0] >= 224) return { ok: false, why: 'this range cannot be given to a PC' };
    if (ip.trim() === netOf(ip, p)) return { ok: false, why: 'it is the network address of ' + netOf(ip, p) + '/' + p };
    if (ip.trim() === bcastOf(ip, p)) return { ok: false, why: 'it is the broadcast address of ' + netOf(ip, p) + '/' + p };
    return { ok: true, why: '' };
  }

  const NOPC = '192.168.10.99';
  const name = i => 'PC' + (i + 1);

  /* Windows-style output of "ping <dst>" from lan[src]. dst: index or 'x' (an address no PC has). */
  function ping(lan, src, dst) {
    const S = lan[src];
    const dIP = dst === 'x' ? NOPC : lan[dst].ip.trim();
    const sIP = S.ip.trim();
    const head = 'C:\\> ping ' + dIP + '\n\nPinging ' + dIP + ' with 32 bytes of data:\n';
    const stats = (rec, rtt) => '\nPing statistics for ' + dIP + ':\n    Packets: Sent = 4, Received = ' + rec + ', Lost = ' + (4 - rec) + ' (' + ((4 - rec) * 25) + '% loss),' +
      (rtt ? '\nApproximate round trip times in milli-seconds:\n    Minimum = 0ms, Maximum = 0ms, Average = 0ms' : '');
    const four = l => (l + '\n').repeat(4);
    const R = (kind, ok, out, msg, path) => ({ kind, ok, out, msg, path: path || [] });

    /* every PC involved must have a usable address */
    const bad = [src].concat(dst === 'x' ? [] : [dst]).filter(i => !checkHost(lan[i].ip, lan[i].p).ok);
    if (bad.length) {
      const i = bad[0];
      return R('badcfg', false, 'Ping not run.', name(i) + ' cannot use ' + lan[i].ip.trim() + '/' + lan[i].p + ': ' + checkHost(lan[i].ip, lan[i].p).why + '. Windows refuses to save it. Fix it first.');
    }
    /* duplicate address on two plugged-in PCs */
    const dupOf = i => lan.findIndex((q, j) => j !== i && q.cab === 'in' && lan[i].cab === 'in' && q.ip.trim() === lan[i].ip.trim());
    for (const i of [src].concat(dst === 'x' ? [] : [dst])) {
      const j = dupOf(i);
      if (j >= 0) return R('conflict', false, 'Ping not run: fix the address conflict first.', name(i) + ' and ' + name(j) + ' both have ' + lan[i].ip.trim() + '. Windows warns of an IP address conflict on the PC set last, and that PC stops using the address. Every PC needs its own address.');
    }
    /* own address */
    if (dst !== 'x' && dst === src) {
      if (S.cab !== 'in') return R('general', false, head + four('PING: transmit failed. General failure.') + stats(0), name(src) + "'s own cable is out, so Windows takes the address off the card (Media disconnected). Plug it in. To test the TCP/IP software alone, ping 127.0.0.1.", [src]);
      return R('self', true, head + four('Reply from ' + dIP + ': bytes=32 time<1ms TTL=128') + stats(4, true), 'Pinging your own address tests your own card and TCP/IP software. The packet never reaches the switch.', []);
    }
    /* my own link */
    if (S.cab !== 'in') return R('general', false, head + four('PING: transmit failed. General failure.') + stats(0), name(src) + "'s own cable is out. With no link the card has no address in use, so nothing can be sent. Plug in the cable and check the link light.", [src]);
    /* my same-network test */
    if (!sameNet(sIP, dIP, S.p)) return R('general', false, head + four('PING: transmit failed. General failure.') + stats(0), name(src) + ' ANDs ' + dIP + ' with its mask /' + S.p + ' and gets ' + netOf(dIP, S.p) + ', not its own network ' + netOf(sIP, S.p) + '. The target is on another network and there is no gateway, so nothing is sent. Put both PCs on one network.', [src]);
    /* ARP: who has dIP? only a plugged-in PC with that address answers */
    const t = lan.findIndex((q, j) => j !== src && q.cab === 'in' && q.ip.trim() === dIP);
    if (t < 0) {
      const why = dst === 'x' ? 'No PC has ' + NOPC + '.' : name(dst) + "'s cable is out, so it never hears the ARP request.";
      return R('unreach', false, head + four('Reply from ' + sIP + ': Destination host unreachable.') + stats(4), 'ARP got no answer. ' + why + ' The message comes from ' + name(src) + "'s own address, and Windows still counts it as Received = 4. Read the lines, not only the totals.", [src]);
    }
    const T = lan[t];
    if (T.fw === 'block') return R('timeout', false, head + four('Request timed out.') + stats(0), 'ARP worked and the echo requests reached ' + name(t) + ', but its firewall drops incoming ping. Allow ICMP echo request on ' + name(t) + '.', [src, t]);
    /* the target runs the same test with ITS mask before it can reply */
    if (!sameNet(T.ip, sIP, T.p)) return R('timeout', false, head + four('Request timed out.') + stats(0), 'The echo requests reached ' + name(t) + '. But ' + name(t) + ' ANDs ' + sIP + ' with its mask /' + T.p + ' and gets ' + netOf(sIP, T.p) + ', not its own ' + netOf(T.ip, T.p) + '. It has no gateway, so it cannot send the reply. Use one mask on every PC.', [src, t]);
    const note = S.p !== T.p ? ' It works, but the masks differ (/' + S.p + ' and /' + T.p + '). Use one mask on every PC.' : '';
    return R('reply', true, head + four('Reply from ' + dIP + ': bytes=32 time<1ms TTL=128') + stats(4, true), 'ARP found ' + name(t) + "'s MAC, the echo requests went out and every echo reply came back." + note, [src, t]);
  }

  const DEFAULT = () => [11, 12, 13, 14].map(n => ({ ip: '192.168.10.' + n, p: 24, cab: 'in', fw: 'allow' }));
  const core = { parseIP, toInt, fromInt, maskOf, netOf, bcastOf, hostsOf, sameNet, checkHost, ping, DEFAULT, NOPC };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined') return;
  window.P45 = core;
  if (!window.Cls) return;
  const { svg, $, $$ } = window.Cls;

  /* ---------- shared helpers for the Unit 4 practical guides ---------- */
  const U4 = {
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
    ostabs() {
      document.querySelectorAll('.ostabs').forEach(t => {
        const grp = t.dataset.group;
        const panes = Array.from(document.querySelectorAll('.osp[data-group="' + grp + '"]'));
        Cls.seg(t, v => panes.forEach(p => p.classList.toggle('on', p.dataset.os === v)))(t.querySelector('button').dataset.v);
      });
    },
    init() { this.copies(); this.pmap(); this.outx(); this.checklists(); this.ostabs(); }
  };
  const keyHtml = k => k.map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');

  /* ---------- scroll scene: the first ping ---------- */
  const PCS = [
    { n: 'PC1', role: 'Counter', x: 14, y: 14, ip: '192.168.10.11', end: [62, 58], port: [150, 110] },
    { n: 'PC2', role: 'Billing', x: 250, y: 14, ip: '192.168.10.12', end: [298, 58], port: [210, 110] },
    { n: 'PC3', role: 'Stock room', x: 14, y: 170, ip: '192.168.10.13', end: [62, 170], port: [150, 144] },
    { n: 'PC4', role: 'Office', x: 250, y: 170, ip: '192.168.10.14', end: [298, 170], port: [210, 144] }
  ];
  const LV = $('#lansv');
  svg('rect', { class: 'floor', x: 4, y: 4, width: 352, height: 252, rx: 14 }, LV);
  const cabG = svg('g', {}, LV);
  const msgG = svg('g', {}, LV);
  const sw = svg('g', {}, LV);
  svg('rect', { class: 'n-body', x: 130, y: 110, width: 100, height: 34, rx: 6 }, sw);
  svg('text', { class: 'n-label', x: 180, y: 131, 'text-anchor': 'middle' }, sw).textContent = 'Switch';
  [['1', 150, 106], ['2', 210, 106], ['3', 150, 156], ['4', 210, 156]].forEach(([t, x, y]) => { svg('text', { class: 'n-small', x, y, 'text-anchor': 'middle' }, sw).textContent = 'port ' + t; });
  const pcG = PCS.map(p => {
    const g = svg('g', {}, LV);
    svg('rect', { class: 'n-body', x: p.x, y: p.y, width: 96, height: 44, rx: 7 }, g);
    svg('text', { class: 'n-label', x: p.x + 48, y: p.y + 15, 'text-anchor': 'middle' }, g).textContent = p.n + ' · ' + p.role;
    return g;
  });
  const dyn = svg('g', {}, LV);
  const MAC = { PC1: '00-00-5E-00-53-11', PC3: '00-00-5E-00-53-13' };
  const KC = ['wbase', 'Straight cable'], KL = ['ok', 'Green dot: link light on'];
  const SC = [
    { c: 'Not cabled yet', key: [['wbase', 'Grey boxes: four PCs and a switch, nothing plugged in']] },
    { cab: 1, c: 'Cabled: link lights on', key: [KC, KL] },
    { cab: 1, ip: 1, c: 'Addresses on 192.168.10.0/24', key: [KC, KL, ['ink', 'Address of each PC, mask /24']] },
    { cab: 1, ip: 1, hl: [0], cap: 'PC1: ping 192.168.10.13', c: 'What goes out first?', key: [KC, KL, ['signal', 'Blue outline: PC1 runs ping']] },
    { cab: 1, ip: 1, hl: [0], m: [[1, [0, 1, 2, 3]]], cap: 'ARP: who has 192.168.10.13? (to FF-FF-FF-FF-FF-FF)', c: 'ARP request: broadcast, flooded', key: [KC, ['w1', 'Blue: ARP request, broadcast to every port']] },
    { cab: 1, ip: 1, hl: [0, 2], m: [[2, [2, 0]]], cap: 'ARP: 192.168.10.13 is at 00-00-5E-00-53-13', c: 'ARP reply: unicast to PC1 only', key: [KC, ['w2', 'Orange dashes: ARP reply, unicast PC3 to PC1']] },
    { cab: 1, ip: 1, hl: [0, 2], m: [[3, [0, 2]]], cap: 'ICMP echo request  PC1 to PC3', c: 'Echo request', key: [KC, ['w3', 'Purple: ICMP echo request PC1 to PC3']] },
    { cab: 1, ip: 1, hl: [0, 2], m: [[4, [2, 0]]], cap: 'Reply from 192.168.10.13: time<1ms TTL=128', c: 'Echo reply: <b style="color:var(--ok)">ping works</b>', key: [KC, ['w4', 'Pink: ICMP echo reply PC3 to PC1']] },
    { cab: 1, ip: 1, bad4: 1, hl: [0], cap: 'PC1: ping 192.168.20.14', c: 'PC4 typed wrong: <b>?</b>', key: [KC, KL, ['bad', 'Red: the wrong address on PC4']] },
    { cab: 1, ip: 1, bad4: 1, hl: [0], x: 1, cap: '192.168.20.0 is not 192.168.10.0: nothing sent', c: 'Different network: <b style="color:var(--bad)">no ping</b>', key: [KC, ['bad', 'Red: wrong address, and the cross: PC1 sends nothing']] },
    { cab: 1, ip: 1, tab: 1, c: 'Switch MAC table filled', key: [KC, KL, ['ink', 'MAC address table: port and the MAC learned on it']] }
  ];
  function sceneRender(i) {
    const st = SC[i];
    while (cabG.firstChild) cabG.removeChild(cabG.firstChild);
    while (msgG.firstChild) msgG.removeChild(msgG.firstChild);
    while (dyn.firstChild) dyn.removeChild(dyn.firstChild);
    PCS.forEach((p, k) => {
      if (st.cab) {
        svg('line', { class: 'link wb', x1: p.end[0], y1: p.end[1], x2: p.port[0], y2: p.port[1] }, cabG);
        svg('circle', { class: 'led-on', cx: p.end[0] + (k % 2 ? -10 : 10), cy: p.end[1] + (k < 2 ? 6 : -6), r: 3.5 }, dyn);
      }
      if (st.ip) {
        const wrong = st.bad4 && k === 3;
        svg('text', { class: 'iplab' + (wrong ? ' badip' : ''), x: p.x + 48, y: p.y + 32, 'text-anchor': 'middle' }, dyn).textContent = (wrong ? '192.168.20.14' : p.ip) + '/24';
      }
      pcG[k].setAttribute('class', (st.hl || []).includes(k) ? 'hl' : '');
    });
    (st.m || []).forEach(([w, who]) => who.forEach(k => {
      const p = PCS[k];
      svg('line', { class: 'msgline ml' + w, x1: p.end[0], y1: p.end[1], x2: p.port[0], y2: p.port[1] }, msgG);
    }));
    if (st.x) {
      svg('line', { class: 'link dead', x1: 70, y1: 66, x2: 90, y2: 86 }, dyn);
      svg('line', { class: 'link dead', x1: 90, y1: 66, x2: 70, y2: 86 }, dyn);
    }
    if (st.tab) {
      svg('text', { class: 'sctab', x: 180, y: 176, 'text-anchor': 'middle' }, dyn).textContent = 'MAC table';
      svg('text', { class: 'sctab', x: 180, y: 190, 'text-anchor': 'middle' }, dyn).textContent = 'port 1  ' + MAC.PC1;
      svg('text', { class: 'sctab', x: 180, y: 203, 'text-anchor': 'middle' }, dyn).textContent = 'port 3  ' + MAC.PC3;
    }
    if (st.cap) svg('text', { class: 'n-small', x: 180, y: 247, 'text-anchor': 'middle' }, dyn).textContent = st.cap;
    $('#lan-count').innerHTML = st.c;
    $('#lan-key').innerHTML = keyHtml(st.key);
  }
  sceneRender(0);
  Path.scrolly($('#lan-scrolly'), i => sceneRender(i));
  window.P45.render = sceneRender; window.P45.steps = SC.length;

  /* ---------- LAN builder ---------- */
  const BV = $('#buildsv');
  const BP = [[14, 12, 62, 56, 150, 98], [250, 12, 298, 56, 210, 98], [14, 170, 62, 170, 150, 132], [250, 170, 298, 170, 210, 132]];
  let lan = DEFAULT();
  let cur = 0, last = null;
  const ipIn = $('#b-ip'), maskSel = $('#b-mask'), out = $('#b-out'), msg = $('#b-msg');
  let setCab, setFw, setPc;
  function draw() {
    while (BV.firstChild) BV.removeChild(BV.firstChild);
    svg('rect', { class: 'floor', x: 4, y: 4, width: 352, height: 222, rx: 14 }, BV);
    const path = last ? last.path : [];
    lan.forEach((q, k) => {
      const b = BP[k];
      let cls = 'link wb';
      if (q.cab !== 'in') cls = 'link dead';
      else if (last && path.includes(k)) cls = last.ok ? 'link good' : 'link cut';
      svg('line', { class: cls, x1: b[2], y1: b[3], x2: b[4], y2: b[5] }, BV);
    });
    svg('rect', { class: 'n-body', x: 130, y: 98, width: 100, height: 34, rx: 6 }, BV);
    svg('text', { class: 'n-label', x: 180, y: 119, 'text-anchor': 'middle' }, BV).textContent = 'Switch';
    lan.forEach((q, k) => {
      const b = BP[k];
      const g = svg('g', { class: k === cur ? 'hl' : '' }, BV);
      svg('rect', { class: 'n-body', x: b[0], y: b[1], width: 96, height: 44, rx: 7 }, g);
      svg('text', { class: 'n-label', x: b[0] + 48, y: b[1] + 15, 'text-anchor': 'middle' }, g).textContent = 'PC' + (k + 1) + (q.fw === 'block' ? ' · ping blocked' : '');
      const okc = checkHost(q.ip, q.p).ok;
      svg('text', { class: 'iplab' + (okc ? '' : ' badip'), x: b[0] + 48, y: b[1] + 32, 'text-anchor': 'middle' }, g).textContent = (q.ip.trim() || '(none)') + '/' + q.p;
      svg('circle', { class: q.cab === 'in' ? 'led-on' : 'led-off', cx: b[2] + (k % 2 ? -10 : 10), cy: b[3] + (k < 2 ? 6 : -6), r: 3.5 }, BV);
    });
    $('#b-key').innerHTML = keyHtml([['wbase', 'Grey: cable plugged in'], ['ok', 'Green: link light on, and the path of a ping that worked'], ['bad', 'Red: unplugged, a failed ping path, or an address a PC cannot use'], ['signal', 'Blue outline: the PC you are changing']]);
  }
  function loadPc() {
    const q = lan[cur];
    ipIn.value = q.ip; maskSel.value = String(q.p);
    setCab(q.cab); setFw(q.fw);
  }
  function changed() { last = null; out.textContent = ''; msg.className = 'msg'; msg.innerHTML = ''; draw(); }
  setPc = Cls.seg($('#b-pc'), v => { cur = +v; loadPc(); draw(); });
  setCab = Cls.seg($('#b-cab'), v => { if (lan[cur].cab !== v) { lan[cur].cab = v; changed(); } });
  setFw = Cls.seg($('#b-fw'), v => { if (lan[cur].fw !== v) { lan[cur].fw = v; changed(); } });
  ipIn.addEventListener('input', () => {
    lan[cur].ip = ipIn.value; changed();
    const c = checkHost(ipIn.value, lan[cur].p);
    if (!c.ok && ipIn.value.trim()) { msg.className = 'msg bad'; msg.innerHTML = 'PC' + (cur + 1) + ': ' + c.why + '.'; }
  });
  maskSel.addEventListener('change', () => { lan[cur].p = +maskSel.value; changed(); });
  $('#b-ping').addEventListener('click', () => {
    const s = +$('#b-src').value, dv = $('#b-dst').value;
    const r = ping(lan, s, dv === 'x' ? 'x' : +dv);
    last = r; draw();
    out.textContent = r.out;
    msg.className = 'msg ' + (r.ok ? 'ok' : 'bad');
    msg.innerHTML = (r.ok ? '<b>Works.</b> ' : '<b>Fails.</b> ') + r.msg;
  });
  $('#b-reset').addEventListener('click', () => { lan = DEFAULT(); setPc('0'); changed(); });
  setPc('0');
  window.P45.lan = () => lan;

  document.addEventListener('DOMContentLoaded', () => U4.init());
})();
