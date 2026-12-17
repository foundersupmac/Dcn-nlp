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
  /* ===== 4.11 Configuring devices in Packet Tracer: mode ladder scene, practice IOS command line ===== */

  /* ---------- small helpers ---------- */
  const pad = (s, n) => (String(s) + ' '.repeat(n)).slice(0, Math.max(n, String(s).length));
  const ipOk = s => /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(s) && s.split('.').every(x => +x <= 255);
  const ip2n = s => s.split('.').reduce((a, x) => a * 256 + (+x), 0);
  const maskLen = m => { if (!ipOk(m)) return -1; const n = ip2n(m); for (let p = 0; p <= 32; p++) if (n === 2 ** 32 - 2 ** (32 - p)) return p; return -1; };
  const netOf = (ip, p) => Math.floor(ip2n(ip) / 2 ** (32 - p));
  const n2ip = n => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');
  const sameNet = (a, b, p) => p >= 0 && netOf(a, p) === netOf(b, p);
  PG.maskLen = maskLen;
  /* Cisco type 7 encoding (weak, reversible). Salt 08 is used here; real devices may start at another index. */
  const XLAT = 'dsfd;kfoA,.iyewrkldJKDHSUBsgvca69834ncxv9873254k;fg87';
  const type7 = (pw, salt = 8) => ('0' + salt).slice(-2) + [...pw].map((c, i) => ('0' + (c.charCodeAt(0) ^ XLAT.charCodeAt((salt + i) % XLAT.length)).toString(16).toUpperCase()).slice(-2)).join('');
  PG.type7 = type7;

  /* ---------- the devices of the lab ---------- */
  const RIF = ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2'];
  const SIF = [];
  for (let i = 1; i <= 24; i++) SIF.push('FastEthernet0/' + i);
  SIF.push('GigabitEthernet0/1', 'GigabitEthernet0/2', 'Vlan1');
  /* which router port leads to which LAN (the cables of Stage 7) */
  const RLAN = { 'GigabitEthernet0/0': 'shop', 'GigabitEthernet0/1': 'godown' };
  const SCABLED = { 'FastEthernet0/1': 'Counter1', 'GigabitEthernet0/1': 'Shop-R1 G0/0' };
  const HOSTS = { shop: [{ ip: '192.168.10.11', p: 24, gw: '192.168.10.1', name: 'Counter1' }], godown: [{ ip: '192.168.20.11', p: 24, gw: '192.168.20.1', name: 'GodownPC' }] };
  const SECRET_HASH = '$1$mERr$hx5rVt7rPNoS4wqbXKX7m0';

  function factory(kind) {
    const ifs = {};
    (kind === 'router' ? RIF : SIF).forEach(n => { ifs[n] = { ip: null, mask: null, shut: kind === 'router' || n === 'Vlan1', desc: null }; });
    return { host: kind === 'router' ? 'Router' : 'Switch', secret: null, enpw: null, con: { pw: null, login: false }, vty: { pw: null, login: false }, motd: null, lookup: true, pwEnc: false, gw: null, ifs };
  }
  const clone = o => JSON.parse(JSON.stringify(o));
  function newDevice(kind) {
    return { kind, run: factory(kind), start: null, mode: kind === 'router' ? 'dialog' : 'press', ifName: null, line: null, arp: [], tries: 0, ask: null };
  }
  function newLab() { return { router: newDevice('router'), switch: newDevice('switch') }; }
  PG.newLab = newLab;

  /* ---------- link and interface state ---------- */
  function ifState(lab, kind, name) {
    const dev = lab[kind], f = dev.run.ifs[name];
    if (!f) return null;
    if (f.shut) return ['administratively down', 'down'];
    if (kind === 'router') {
      if (name === 'GigabitEthernet0/0') return lab.switch.run.ifs['GigabitEthernet0/1'].shut ? ['down', 'down'] : ['up', 'up'];
      return RLAN[name] ? ['up', 'up'] : ['down', 'down'];
    }
    if (name === 'Vlan1') return ['up', 'up'];
    if (name === 'GigabitEthernet0/1') return lab.router.run.ifs['GigabitEthernet0/0'].shut ? ['down', 'down'] : ['up', 'up'];
    return SCABLED[name] ? ['up', 'up'] : ['down', 'down'];
  }
  const isUp = (lab, kind, name) => { const s = ifState(lab, kind, name); return !!s && s[1] === 'up'; };
  PG.ifState = ifState;

  /* ---------- prompts ---------- */
  function prompt(dev) {
    const h = dev.run.host;
    return { user: h + '>', priv: h + '#', config: h + '(config)#', if: h + '(config-if)#', line: h + '(config-line)#' }[dev.mode] || '';
  }
  PG.prompt = prompt;

  /* ---------- keyword matching with IOS short forms ---------- */
  function kw(word, list) {
    const w = String(word || '').toLowerCase();
    if (list.includes(w)) return { k: w };
    const c = list.filter(x => x.startsWith(w));
    if (c.length === 1) return { k: c[0] };
    return c.length ? { amb: true } : { none: true };
  }
  const NOTHERE = '(This command is not part of this practice command line.)';
  const caret = (dev, raw, word) => {
    const at = raw.toLowerCase().indexOf(String(word).toLowerCase(), 0);
    return ' '.repeat(prompt(dev).length + Math.max(0, at)) + '^\n% Invalid input detected at \'^\' marker.';
  };

  /* ---------- interface names: g0/0, gi 0/1, fa0/5, vlan 1 ---------- */
  function ifName(dev, toks) {
    const s = toks.join('').toLowerCase();
    const m = /^([a-z-]+)(\d+(\/\d+)?)$/.exec(s);
    if (!m) return { err: 'incomplete' };
    const types = dev.kind === 'router' ? ['gigabitethernet', 'loopback', 'serial'] : ['fastethernet', 'gigabitethernet', 'vlan', 'port-channel'];
    const t = kw(m[1], types);
    if (!t.k) return { err: 'type', word: toks[0] };
    const full = { gigabitethernet: 'GigabitEthernet', fastethernet: 'FastEthernet', vlan: 'Vlan', loopback: 'Loopback', serial: 'Serial', 'port-channel': 'Port-channel' }[t.k] + m[2];
    if (!dev.run.ifs[full]) return { err: 'num' };
    return { name: full };
  }

  /* ---------- reachability for ping (both devices of the lab and the two PCs) ---------- */
  function routerReach(lab, ip) {
    const r = lab.router.run;
    for (const n of RIF) {
      const f = r.ifs[n];
      if (!f.ip || !isUp(lab, 'router', n)) continue;
      const p = maskLen(f.mask);
      if (f.ip === ip) return { ok: true, hop: 'self' };
      if (!sameNet(f.ip, ip, p)) continue;
      const lan = RLAN[n];
      const hosts = (HOSTS[lan] || []).slice();
      if (lan === 'shop') {
        const v = lab.switch.run.ifs.Vlan1;
        if (v.ip && isUp(lab, 'switch', 'Vlan1')) hosts.push({ ip: v.ip, p: maskLen(v.mask), gw: lab.switch.run.gw, name: 'Shop-SW1' });
      }
      const h = hosts.find(x => x.ip === ip);
      if (!h) return { ok: false, why: 'No device on that LAN has ' + ip + '.' };
      if (!sameNet(h.ip, f.ip, h.p)) return { ok: false, why: h.name + ' is not in the same network as ' + n + ', so its replies do not come back.' };
      return { ok: true, hop: ip };
    }
    return { ok: false, why: 'The router has no working interface in the network of ' + ip + '.' };
  }
  function switchReach(lab, ip) {
    const v = lab.switch.run.ifs.Vlan1, s = lab.switch.run;
    if (!v.ip || !isUp(lab, 'switch', 'Vlan1')) return { ok: false, why: 'Shop-SW1 has no working management address (interface vlan 1).' };
    const p = maskLen(v.mask);
    if (v.ip === ip) return { ok: true, hop: 'self' };
    const g0 = lab.router.run.ifs['GigabitEthernet0/0'];
    const rUp = g0.ip && isUp(lab, 'router', 'GigabitEthernet0/0');
    if (sameNet(v.ip, ip, p)) {
      if (ip === '192.168.10.11') return { ok: true, hop: ip };
      if (rUp && g0.ip === ip) return sameNet(g0.ip, v.ip, maskLen(g0.mask)) ? { ok: true, hop: ip } : { ok: false, why: 'The router\'s G0/0 is in another network, so its reply does not come back.' };
      return { ok: false, why: 'No device on the shop LAN has ' + ip + '.' };
    }
    if (!s.gw) return { ok: false, why: ip + ' is in another network and Shop-SW1 has no ip default-gateway.' };
    if (!(rUp && g0.ip === s.gw && sameNet(s.gw, v.ip, p))) return { ok: false, why: 'The default gateway ' + s.gw + ' is not the router\'s working G0/0 address on the shop LAN.' };
    const r = routerReach(lab, ip);
    if (!r.ok) return r;
    return { ok: true, hop: s.gw };
  }
  function ping(lab, kind, ip) {
    const dev = lab[kind];
    const r = kind === 'router' ? routerReach(lab, ip) : switchReach(lab, ip);
    let marks, rate;
    if (r.ok) {
      const fresh = r.hop !== 'self' && !dev.arp.includes(r.hop);
      if (fresh) dev.arp.push(r.hop);
      marks = fresh ? '.!!!!' : '!!!!!';
      rate = fresh ? 'Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms' : 'Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms';
    } else { marks = '.....'; rate = 'Success rate is 0 percent (0/5)'; }
    return { ok: r.ok, why: r.why || '', text: 'Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ' + ip + ', timeout is 2 seconds:\n' + marks + '\n' + rate };
  }
  PG.ping = ping;

  /* ---------- show outputs ---------- */
  function brief(lab, kind) {
    const dev = lab[kind];
    const rows = ['Interface              IP-Address      OK? Method Status                Protocol'];
    Object.keys(dev.run.ifs).forEach(n => {
      const f = dev.run.ifs[n], st = ifState(lab, kind, n);
      const method = f.ip ? 'manual' : (kind === 'router' || n === 'Vlan1' ? 'unset' : 'manual');
      rows.push(pad(n, 23) + pad(f.ip || 'unassigned', 16) + pad('YES', 4) + pad(method, 7) + pad(st[0], 22) + st[1]);
    });
    return rows.join('\n');
  }
  PG.brief = brief;
  function confText(c, kind) {
    const L = [];
    L.push('!', 'version ' + (kind === 'router' ? '15.1' : '15.0'), 'no service timestamps log datetime msec', 'no service timestamps debug datetime msec', (c.pwEnc ? '' : 'no ') + 'service password-encryption', '!', 'hostname ' + c.host, '!');
    if (c.secret) L.push('enable secret 5 ' + SECRET_HASH);
    if (c.enpw) L.push('enable password ' + (c.pwEnc ? '7 ' + type7(c.enpw) : c.enpw));
    if (c.secret || c.enpw) L.push('!');
    if (!c.lookup) L.push('no ip domain-lookup', '!');
    Object.keys(c.ifs).forEach(n => {
      const f = c.ifs[n];
      L.push('interface ' + n);
      if (f.desc) L.push(' description ' + f.desc);
      if (f.ip) L.push(' ip address ' + f.ip + ' ' + f.mask);
      else if (kind === 'router' || n === 'Vlan1') L.push(' no ip address');
      if (kind === 'router') L.push(' duplex auto', ' speed auto');
      if (f.shut) L.push(' shutdown');
      L.push('!');
    });
    if (c.gw) L.push('ip default-gateway ' + c.gw, '!');
    if (c.motd !== null) L.push('banner motd ^C' + c.motd + '^C', '!');
    L.push('line con 0');
    if (c.con.pw) L.push(' password ' + (c.pwEnc ? '7 ' + type7(c.con.pw) : c.con.pw));
    if (c.con.login) L.push(' login');
    L.push('!');
    if (kind === 'router') L.push('line aux 0', '!');
    L.push('line vty ' + (kind === 'router' ? '0 4' : '0 15'));
    if (c.vty.pw) L.push(' password ' + (c.pwEnc ? '7 ' + type7(c.vty.pw) : c.vty.pw));
    L.push(' login', '!', 'end');
    return L.join('\n');
  }
  function showRun(dev) {
    const t = confText(dev.run, dev.kind);
    return 'Building configuration...\n\nCurrent configuration : ' + (t.length + 1) + ' bytes\n' + t;
  }
  function showStart(dev) {
    if (!dev.start) return 'startup-config is not present';
    const t = confText(dev.start, dev.kind);
    return 'Using ' + (t.length + 1) + ' bytes\n' + t;
  }
  function showRoute(lab) {
    const out = ['Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP', '       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area', '       * - candidate default, U - per-user static route, o - ODR', '', 'Gateway of last resort is not set', ''];
    const r = lab.router.run;
    const groups = {};
    RIF.forEach(n => {
      const f = r.ifs[n];
      if (!f.ip || !isUp(lab, 'router', n)) return;
      const p = maskLen(f.mask), net = n2ip(netOf(f.ip, p) * 2 ** (32 - p));
      (groups[net + '/' + p] = groups[net + '/' + p] || []).push(['C', net + '/' + p, n], ['L', f.ip + '/32', n]);
    });
    Object.keys(groups).forEach(g => {
      out.push('     ' + g + ' is variably subnetted, 2 subnets, 2 masks');
      groups[g].forEach(([c, d, n]) => out.push(pad(c, 8) + d + ' is directly connected, ' + n));
    });
    return out.join('\n');
  }
  PG.showRoute = showRoute;
  function showVlan(dev) {
    const ports = SIF.filter(n => n !== 'Vlan1').map(n => n.replace('FastEthernet', 'Fa').replace('GigabitEthernet', 'Gig'));
    const rows = ['VLAN Name                             Status    Ports', '---- -------------------------------- --------- -------------------------------'];
    for (let i = 0; i < ports.length; i += 4) rows.push((i ? pad('', 48) : '1    default                          active    ') + ports.slice(i, i + 4).join(', ') + (i + 4 < ports.length ? ',' : ''));
    rows.push('1002 fddi-default                     active    ', '1003 token-ring-default               active    ', '1004 fddinet-default                  active    ', '1005 trnet-default                    active    ');
    return rows.join('\n');
  }

  /* ---------- the command interpreter ---------- */
  const EXEC_U = ['connect', 'enable', 'exit', 'logout', 'ping', 'show', 'telnet', 'traceroute'];
  const EXEC_P = EXEC_U.concat(['clear', 'clock', 'configure', 'copy', 'debug', 'delete', 'dir', 'disable', 'erase', 'reload', 'setup', 'ssh', 'write']).sort();
  const GLOBAL = ['access-list', 'banner', 'boot', 'cdp', 'clock', 'crypto', 'do', 'enable', 'end', 'exit', 'hostname', 'interface', 'ip', 'ipv6', 'line', 'logging', 'no', 'router', 'service', 'snmp-server', 'spanning-tree', 'username', 'vlan'];
  const IFCMD = ['cdp', 'channel-group', 'description', 'do', 'duplex', 'end', 'exit', 'interface', 'ip', 'ipv6', 'mtu', 'no', 'shutdown', 'speed', 'switchport'];
  const LINECMD = ['do', 'end', 'exec-timeout', 'exit', 'logging', 'login', 'no', 'password', 'transport'];
  const BOOTMSG = '\nPress RETURN to get started!';

  function loginBanner(dev) {
    const c = dev.run;
    let t = c.motd !== null ? c.motd + '\n' : '';
    if (c.con.login && c.con.pw) { dev.mode = 'pw'; dev.tries = 0; return t + '\nUser Access Verification\n\nPassword: '; }
    if (c.con.login && !c.con.pw) { dev.mode = 'user'; return t + '% Login disabled on line 0, until \'password\' is set'; }
    dev.mode = 'user';
    return t.replace(/\n$/, '');
  }
  function restart(dev) {
    dev.run = dev.start ? clone(dev.start) : factory(dev.kind);
    dev.arp = [];
    dev.ifName = null;
    if (dev.kind === 'router' && !dev.start) { dev.mode = 'dialog'; return '(Simulated restart: the device loaded its startup-config.)\n\n         --- System Configuration Dialog ---\n\nWould you like to enter the initial configuration dialog? [yes/no]: '; }
    dev.mode = 'press';
    return '(Simulated restart: the device loaded its startup-config.)\n' + BOOTMSG;
  }
  function save(dev) { dev.start = clone(dev.run); return 'Building configuration...\n[OK]'; }
  const modified = dev => JSON.stringify(dev.run) !== JSON.stringify(dev.start || factory(dev.kind));

  function execCmd(lab, kind, raw, toks, priv) {
    const dev = lab[kind];
    const list = priv ? EXEC_P : EXEC_U;
    const m = kw(toks[0], list);
    if (m.amb) return '% Ambiguous command: "' + raw.trim() + '"';
    if (m.none) {
      if (toks.length > 1) return caret(dev, raw, toks[0]);
      return 'Translating "' + toks[0] + '"' + (dev.run.lookup ? '...domain server (255.255.255.255)' : '') + '\n% Unknown command or computer name, or unable to find computer address';
    }
    const c = m.k;
    if (c === 'enable') {
      if (priv) return '';
      if (dev.run.secret || dev.run.enpw) { dev.mode = 'enpw'; dev.tries = 0; return 'Password: '; }
      dev.mode = 'priv'; return '';
    }
    if (c === 'disable') { dev.mode = 'user'; return ''; }
    if (c === 'exit' || c === 'logout') { dev.mode = 'press'; return dev.run.host + ' con0 is now available\n' + BOOTMSG; }
    if (c === 'configure') {
      const t = toks[1] ? kw(toks[1], ['memory', 'network', 'terminal']) : { k: 'terminal' };
      if (!t.k) return caret(dev, raw, toks[1]);
      if (t.k !== 'terminal') return NOTHERE;
      dev.mode = 'config';
      return (toks[1] ? '' : 'Configuring from terminal, memory, or network [terminal]? \n') + 'Enter configuration commands, one per line.  End with CNTL/Z.';
    }
    if (c === 'copy') {
      if (toks.length < 3) return '% Incomplete command.';
      const a = kw(toks[1], ['flash:', 'running-config', 'startup-config', 'tftp:']), b = kw(toks[2], ['flash:', 'running-config', 'startup-config', 'tftp:']);
      if (!a.k) return caret(dev, raw, toks[1]);
      if (!b.k) return caret(dev, raw, toks[2]);
      if (a.k === 'running-config' && b.k === 'startup-config') { dev.ask = 'copy'; return 'Destination filename [startup-config]? '; }
      if (a.k === 'startup-config' && b.k === 'running-config') { if (dev.start) Object.assign(dev.run, clone(dev.start)); return 'Destination filename [running-config]? \n(The saved settings were merged into the running-config.)'; }
      return NOTHERE;
    }
    if (c === 'write') {
      if (toks[1] && !kw(toks[1], ['erase', 'memory', 'terminal']).k) return caret(dev, raw, toks[1]);
      if (toks[1] && kw(toks[1], ['erase', 'memory', 'terminal']).k !== 'memory') return NOTHERE;
      return save(dev);
    }
    if (c === 'erase') {
      if (!toks[1]) return '% Incomplete command.';
      if (kw(toks[1], ['flash:', 'nvram:', 'startup-config']).k !== 'startup-config') return NOTHERE;
      dev.ask = 'erase';
      return 'Erasing the nvram filesystem will remove all configuration files! Continue? [confirm]';
    }
    if (c === 'reload') {
      if (modified(dev)) { dev.ask = 'reload-save'; return 'System configuration has been modified. Save? [yes/no]: '; }
      dev.ask = 'reload'; return 'Proceed with reload? [confirm]';
    }
    if (c === 'ping') {
      if (!toks[1]) return '% Incomplete command.';
      if (!ipOk(toks[1])) return 'Translating "' + toks[1] + '"' + (dev.run.lookup ? '...domain server (255.255.255.255)' : '') + '\n% Unrecognized host or address, or protocol not running.';
      return ping(lab, kind, toks[1]).text;
    }
    if (c === 'show') return show(lab, kind, raw, toks, priv);
    if (['clear', 'clock', 'debug', 'delete'].includes(c) && toks.length === 1) return '% Incomplete command.';
    return NOTHERE;
  }

  function show(lab, kind, raw, toks, priv) {
    const dev = lab[kind];
    if (!toks[1]) return '% Incomplete command.';
    const opts = ['arp', 'clock', 'history', 'interfaces', 'ip', 'version'].concat(priv ? ['running-config', 'startup-config'] : []).concat(kind === 'switch' ? ['mac-address-table', 'vlan'] : []);
    const s = kw(toks[1], opts.sort());
    if (s.amb) return '% Ambiguous command: "' + raw.trim() + '"';
    if (s.none) return caret(dev, raw, toks[1]);
    if (s.k === 'running-config') return showRun(dev);
    if (s.k === 'startup-config') return showStart(dev);
    if (s.k === 'vlan') { if (toks[2] && kw(toks[2], ['brief', 'id', 'name']).k !== 'brief') return NOTHERE; return showVlan(dev); }
    if (s.k === 'ip') {
      if (!toks[2]) return '% Incomplete command.';
      const t = kw(toks[2], kind === 'router' ? ['arp', 'interface', 'protocols', 'route'] : ['arp', 'dhcp', 'interface']);
      if (t.amb) return '% Ambiguous command: "' + raw.trim() + '"';
      if (t.none) return caret(dev, raw, toks[2]);
      if (t.k === 'route') return showRoute(lab);
      if (t.k === 'interface') {
        if (toks[3] && kw(toks[3], ['brief']).k) return brief(lab, kind);
        return '(This practice command line shows only: show ip interface brief)';
      }
    }
    return NOTHERE;
  }

  function cfgGlobal(lab, kind, raw, toks) {
    const dev = lab[kind], c = dev.run;
    const m = kw(toks[0], GLOBAL);
    if (m.amb) return '% Ambiguous command: "' + raw.trim() + '"';
    if (m.none) return caret(dev, raw, toks[0]);
    const k = m.k;
    if (k === 'hostname') {
      if (!toks[1]) return '% Incomplete command.';
      if (!/^[A-Za-z][A-Za-z0-9-]*$/.test(toks[1])) return '% Hostname contains one or more illegal characters.';
      c.host = toks[1]; return '';
    }
    if (k === 'enable') {
      const s = kw(toks[1], ['password', 'secret']);
      if (!toks[1]) return '% Incomplete command.';
      if (!s.k) return caret(dev, raw, toks[1]);
      if (!toks[2]) return '% Incomplete command.';
      if (s.k === 'secret') c.secret = toks.slice(2).join(' '); else c.enpw = toks.slice(2).join(' ');
      return '';
    }
    if (k === 'ip') {
      if (!toks[1]) return '% Incomplete command.';
      const s = kw(toks[1], ['access-list', 'default-gateway', 'dhcp', 'domain-lookup', 'domain-name', 'route', 'routing', 'ssh']);
      if (s.amb) return '% Ambiguous command: "' + raw.trim() + '"';
      if (s.none) return caret(dev, raw, toks[1]);
      if (s.k === 'domain-lookup') { c.lookup = true; return ''; }
      if (s.k === 'default-gateway') {
        if (!toks[2]) return '% Incomplete command.';
        if (!ipOk(toks[2])) return caret(dev, raw, toks[2]);
        c.gw = toks[2]; return '';
      }
      return NOTHERE;
    }
    if (k === 'no') {
      const s = kw(toks[1], ['banner', 'enable', 'hostname', 'ip', 'service']);
      if (!toks[1]) return '% Incomplete command.';
      if (!s.k) return caret(dev, raw, toks[1]);
      if (s.k === 'ip') {
        const t = kw(toks[2], ['default-gateway', 'domain-lookup', 'route']);
        if (!toks[2]) return '% Incomplete command.';
        if (!t.k) return caret(dev, raw, toks[2]);
        if (t.k === 'domain-lookup') { c.lookup = false; return ''; }
        if (t.k === 'default-gateway') { c.gw = null; return ''; }
        return NOTHERE;
      }
      if (s.k === 'service') { c.pwEnc = false; return ''; }
      if (s.k === 'banner') { c.motd = null; return ''; }
      if (s.k === 'enable') { const t = kw(toks[2], ['password', 'secret']); if (t.k === 'secret') c.secret = null; else if (t.k === 'password') c.enpw = null; else return '% Incomplete command.'; return ''; }
      if (s.k === 'hostname') { c.host = dev.kind === 'router' ? 'Router' : 'Switch'; return ''; }
    }
    if (k === 'service') {
      if (kw(toks[1], ['password-encryption', 'timestamps']).k === 'password-encryption') { c.pwEnc = true; return ''; }
      return toks[1] ? NOTHERE : '% Incomplete command.';
    }
    if (k === 'banner') {
      if (!toks[1]) return '% Incomplete command.';
      if (kw(toks[1], ['exec', 'login', 'motd']).k !== 'motd') return NOTHERE;
      const rest = raw.replace(/^\s*\S+\s+\S+\s*/, '');
      if (!rest) return '% Incomplete command.';
      const d = rest[0], end = rest.indexOf(d, 1);
      if (end > 0) { c.motd = rest.slice(1, end); return ''; }
      dev.ask = 'banner'; dev.bd = d; dev.bt = rest.slice(1) ? [rest.slice(1)] : [];
      return 'Enter TEXT message.  End with the character \'' + d + '\'.';
    }
    if (k === 'interface') {
      if (!toks[1]) return '% Incomplete command.';
      const r = ifName(dev, toks.slice(1));
      if (r.err === 'type') return caret(dev, raw, toks[1]);
      if (r.err) return '%Invalid interface type and number';
      dev.mode = 'if'; dev.ifName = r.name; return '';
    }
    if (k === 'line') {
      if (!toks[1]) return '% Incomplete command.';
      const t = kw(toks[1], ['aux', 'console', 'vty']);
      if (!t.k) return caret(dev, raw, toks[1]);
      if (t.k === 'aux') return NOTHERE;
      if (!toks[2]) return '% Incomplete command.';
      dev.mode = 'line'; dev.line = t.k === 'console' ? 'con' : 'vty'; return '';
    }
    return NOTHERE;
  }

  function cfgIf(lab, kind, raw, toks) {
    const dev = lab[kind], f = dev.run.ifs[dev.ifName];
    const m = kw(toks[0], IFCMD);
    if (m.amb) return '% Ambiguous command: "' + raw.trim() + '"';
    if (m.none) return caret(dev, raw, toks[0]);
    const k = m.k, name = dev.ifName;
    const l2 = dev.kind === 'switch' && name !== 'Vlan1';
    const upMsg = () => { const s = ifState(lab, kind, name); return s[0] === 'up' ? '\n%LINK-5-CHANGED: Interface ' + name + ', changed state to up\n\n%LINEPROTO-5-UPDOWN: Line protocol on Interface ' + name + ', changed state to up' : '\n%LINK-5-CHANGED: Interface ' + name + ', changed state to down'; };
    if (k === 'interface') return cfgGlobal(lab, kind, raw, toks);
    if (k === 'shutdown') { if (f.shut) return ''; f.shut = true; return '\n%LINK-5-CHANGED: Interface ' + name + ', changed state to administratively down\n\n%LINEPROTO-5-UPDOWN: Line protocol on Interface ' + name + ', changed state to down'; }
    if (k === 'description') { if (!toks[1]) return '% Incomplete command.'; f.desc = raw.trim().replace(/^\S+\s+/, ''); return ''; }
    if (k === 'ip') {
      const s = kw(toks[1], l2 ? ['access-group', 'arp', 'dhcp'] : ['access-group', 'address', 'helper-address', 'nat', 'ospf']);
      if (!toks[1]) return '% Incomplete command.';
      if (s.amb) return '% Ambiguous command: "' + raw.trim() + '"';
      if (s.none) return caret(dev, raw, toks[1]);
      if (s.k !== 'address') return NOTHERE;
      if (!toks[2]) return '% Incomplete command.';
      if (!ipOk(toks[2])) return caret(dev, raw, toks[2]);
      if (!toks[3]) return '% Incomplete command.';
      if (!ipOk(toks[3])) return caret(dev, raw, toks[3]);
      const p = maskLen(toks[3]);
      if (p < 0) return 'Bad mask 0x' + ip2n(toks[3]).toString(16).toUpperCase() + ' for address ' + toks[2];
      const host = ip2n(toks[2]) % 2 ** (32 - p);
      if (p < 31 && (host === 0 || host === 2 ** (32 - p) - 1)) return 'Bad mask /' + p + ' for address ' + toks[2];
      const clash = Object.keys(dev.run.ifs).find(n => n !== name && dev.run.ifs[n].ip && (sameNet(dev.run.ifs[n].ip, toks[2], p) || sameNet(dev.run.ifs[n].ip, toks[2], maskLen(dev.run.ifs[n].mask))));
      if (clash) return '% ' + n2ip(netOf(toks[2], p) * 2 ** (32 - p)) + ' overlaps with ' + clash;
      f.ip = toks[2]; f.mask = toks[3]; dev.arp = []; return '';
    }
    if (k === 'no') {
      const s = kw(toks[1], ['description', 'ip', 'shutdown']);
      if (!toks[1]) return '% Incomplete command.';
      if (!s.k) return caret(dev, raw, toks[1]);
      if (s.k === 'shutdown') { if (!f.shut) return ''; f.shut = false; dev.arp = []; return upMsg(); }
      if (s.k === 'description') { f.desc = null; return ''; }
      if (s.k === 'ip') { if (kw(toks[2], ['address']).k !== 'address') return toks[2] ? NOTHERE : '% Incomplete command.'; f.ip = null; f.mask = null; return ''; }
    }
    return NOTHERE;
  }

  function cfgLine(lab, kind, raw, toks) {
    const dev = lab[kind], L = dev.run[dev.line];
    const m = kw(toks[0], LINECMD);
    if (m.amb) return '% Ambiguous command: "' + raw.trim() + '"';
    if (m.none) return caret(dev, raw, toks[0]);
    if (m.k === 'password') { if (!toks[1]) return '% Incomplete command.'; L.pw = toks.slice(1).join(' '); return ''; }
    if (m.k === 'login') { L.login = true; return L.pw ? '' : '% Login disabled on line 0, until \'password\' is set'; }
    if (m.k === 'no') { const s = kw(toks[1], ['login', 'password']); if (s.k === 'login') L.login = false; else if (s.k === 'password') L.pw = null; else return toks[1] ? caret(dev, raw, toks[1]) : '% Incomplete command.'; return ''; }
    if (m.k === 'logging' || m.k === 'exec-timeout' || m.k === 'transport') return '';
    return NOTHERE;
  }

  /* one line typed at the device; returns the text the device prints */
  function exec(lab, kind, line) {
    const dev = lab[kind];
    const raw = String(line).replace(/\s+$/, '');
    const toks = raw.trim().split(/\s+/).filter(Boolean);
    /* questions waiting for an answer */
    if (dev.ask) {
      const a = dev.ask; dev.ask = null;
      const ans = raw.trim().toLowerCase();
      if (a === 'copy') return save(dev);
      if (a === 'erase') { if (ans && ans !== 'y' && ans !== 'yes') return ''; dev.start = null; return '[OK]\nErase of nvram: complete'; }
      if (a === 'reload-save') {
        if (ans.startsWith('y')) { save(dev); dev.ask = 'reload'; return 'Building configuration...\n[OK]\nProceed with reload? [confirm]'; }
        if (ans.startsWith('n')) { dev.ask = 'reload'; return 'Proceed with reload? [confirm]'; }
        dev.ask = 'reload-save'; return '% Please answer \'yes\' or \'no\'.\nSystem configuration has been modified. Save? [yes/no]: ';
      }
      if (a === 'reload') { if (ans && ans !== 'y' && ans !== 'yes') return ''; return restart(dev); }
      if (a === 'banner') {
        const at = raw.indexOf(dev.bd);
        if (at < 0) { dev.bt.push(raw); dev.ask = 'banner'; return ''; }
        dev.bt.push(raw.slice(0, at)); dev.run.motd = dev.bt.join('\n').replace(/^\n+|\n+$/g, ''); return '';
      }
    }
    if (dev.mode === 'dialog') {
      const ans = raw.trim().toLowerCase();
      if (ans === 'no' || ans === 'n') { dev.mode = 'press'; return BOOTMSG; }
      if (ans === 'yes' || ans === 'y') return '(The setup dialog is not part of this practice. Answer no.)\nWould you like to enter the initial configuration dialog? [yes/no]: ';
      return '% Please answer \'yes\' or \'no\'.\nWould you like to enter the initial configuration dialog? [yes/no]: ';
    }
    if (dev.mode === 'press') return loginBanner(dev);
    if (dev.mode === 'pw') {
      if (raw === dev.run.con.pw) { dev.mode = 'user'; return ''; }
      if (++dev.tries >= 3) { dev.mode = 'press'; return '% Bad passwords\n' + BOOTMSG; }
      return 'Password: ';
    }
    if (dev.mode === 'enpw') {
      const want = dev.run.secret || dev.run.enpw;
      if (raw === want) { dev.mode = 'priv'; return ''; }
      if (++dev.tries >= 3) { dev.mode = 'user'; return '% Bad secrets'; }
      return 'Password: ';
    }
    if (!toks.length) return '';
    if (toks[0] === '?') return helpFor(dev);
    if (dev.mode === 'user' || dev.mode === 'priv') return execCmd(lab, kind, raw, toks, dev.mode === 'priv');
    /* configuration modes */
    const first = kw(toks[0], { config: GLOBAL, if: IFCMD, line: LINECMD }[dev.mode] || []);
    if (first.amb) return '% Ambiguous command: "' + raw.trim() + '"';
    if (first.k === 'end') { dev.mode = 'priv'; dev.ifName = null; return '\n%SYS-5-CONFIG_I: Configured from console by console'; }
    if (first.k === 'exit') { dev.mode = dev.mode === 'config' ? 'priv' : 'config'; dev.ifName = null; return dev.mode === 'priv' ? '\n%SYS-5-CONFIG_I: Configured from console by console' : ''; }
    if (first.k === 'do') {
      if (toks.length < 2) return '% Incomplete command.';
      const keep = dev.mode;
      dev.mode = 'priv';
      const out = execCmd(lab, kind, raw.trim().slice(2).trim(), toks.slice(1), true);
      if (dev.mode === 'priv' || dev.mode === 'user') dev.mode = keep;
      return out;
    }
    if (dev.mode === 'config') return cfgGlobal(lab, kind, raw, toks);
    if (dev.mode === 'if') return cfgIf(lab, kind, raw, toks);
    if (dev.mode === 'line') return cfgLine(lab, kind, raw, toks);
    return '';
  }
  PG.exec = exec;
  function helpFor(dev) {
    const L = { user: EXEC_U, priv: EXEC_P, config: GLOBAL, if: IFCMD, line: LINECMD }[dev.mode] || [];
    return 'Commands this practice knows in this mode:\n  ' + L.join('  ');
  }

  /* ---------- the task list for each device ---------- */
  function tasks(lab, kind) {
    const c = lab[kind].run, dev = lab[kind];
    const T = [];
    const ifTask = (name, label, ip, mask, devKind) => {
      const f = c.ifs[name];
      const up = isUp(lab, devKind, name);
      if (!f.ip) return { t: label + ' = ' + ip + ' ' + mask + ', up', s: 'todo' };
      if (f.ip !== ip || f.mask !== mask) return { t: label + ' = ' + ip + ' ' + mask + ', up', s: 'bad', note: 'It has ' + f.ip + ' ' + f.mask + '. The plan says ' + ip + ' ' + mask + '.' };
      if (!up) return { t: label + ' = ' + ip + ' ' + mask + ', up', s: 'todo', note: 'Address right. Still ' + ifState(lab, devKind, name)[0] + ': type no shutdown.' };
      return { t: label + ' = ' + ip + ' ' + mask + ', up', s: 'done' };
    };
    const want = kind === 'router' ? 'Shop-R1' : 'Shop-SW1';
    T.push({ t: 'Hostname ' + want, s: c.host.toLowerCase() === want.toLowerCase() ? 'done' : (c.host === 'Router' || c.host === 'Switch' ? 'todo' : 'bad'), note: c.host.toLowerCase() === want.toLowerCase() || c.host === 'Router' || c.host === 'Switch' ? '' : 'The hostname is ' + c.host + '.' });
    T.push({ t: 'Enable secret set', s: c.secret ? 'done' : 'todo', note: !c.secret && c.enpw ? 'enable password is set. The plan asks for enable secret.' : '' });
    T.push({ t: 'Console password with login', s: c.con.pw && c.con.login ? 'done' : 'todo', note: c.con.pw && !c.con.login ? 'Password set. Type login under line console 0.' : (!c.con.pw && c.con.login ? 'login is on but there is no password yet.' : '') });
    if (kind === 'router') {
      T.push({ t: 'Warning banner (banner motd)', s: c.motd ? 'done' : 'todo' });
      T.push(ifTask('GigabitEthernet0/0', 'G0/0', '192.168.10.1', '255.255.255.0', 'router'));
      T.push(ifTask('GigabitEthernet0/1', 'G0/1', '192.168.20.1', '255.255.255.0', 'router'));
    } else {
      T.push(ifTask('Vlan1', 'VLAN 1', '192.168.10.2', '255.255.255.0', 'switch'));
      T.push({ t: 'Default gateway 192.168.10.1', s: c.gw === '192.168.10.1' ? 'done' : (c.gw ? 'bad' : 'todo'), note: c.gw && c.gw !== '192.168.10.1' ? 'It is ' + c.gw + '.' : '' });
    }
    const allButSave = T.every(x => x.s === 'done');
    T.push({ t: 'Configuration saved to NVRAM', s: allButSave && dev.start && !modified(dev) ? 'done' : 'todo', note: allButSave && modified(dev) ? 'All set. Now copy running-config startup-config.' : '' });
    return T;
  }
  PG.tasks = tasks;

  /* the next command a student would type, given the first unfinished task and the current mode */
  function nextCmd(lab, kind) {
    const dev = lab[kind], T = tasks(lab, kind);
    const i = T.findIndex(x => x.s !== 'done');
    if (dev.ask === 'copy') return '';
    if (dev.mode === 'dialog') return 'no';
    if (dev.mode === 'press') return '';
    if (dev.mode === 'pw') return dev.run.con.pw;
    if (dev.mode === 'enpw') return dev.run.secret || dev.run.enpw;
    if (i < 0) return dev.mode === 'priv' ? 'show ip interface brief' : (dev.mode === 'user' ? 'enable' : 'end');
    const t = T[i].t;
    const need = /saved/.test(t) ? 'priv' : /Console/.test(t) ? 'line' : /G0\/|VLAN 1/.test(t) ? 'if' : 'config';
    const ifn = /G0\/0/.test(t) ? 'GigabitEthernet0/0' : /G0\/1/.test(t) ? 'GigabitEthernet0/1' : 'Vlan1';
    if (dev.mode === 'user') return 'enable';
    if (need === 'priv') return dev.mode === 'priv' ? 'copy running-config startup-config' : 'end';
    if (dev.mode === 'priv') return 'configure terminal';
    if (need === 'config') {
      if (dev.mode !== 'config') return 'exit';
      if (/Hostname/.test(t)) return 'hostname ' + (kind === 'router' ? 'Shop-R1' : 'Shop-SW1');
      if (/secret/.test(t)) return 'enable secret class';
      if (/banner/.test(t)) return 'banner motd #Authorised staff only#';
      if (/gateway/.test(t)) return 'ip default-gateway 192.168.10.1';
    }
    if (need === 'line') {
      if (dev.mode !== 'line') return dev.mode === 'config' ? 'line console 0' : 'exit';
      return dev.run.con.pw ? 'login' : 'password cisco';
    }
    if (need === 'if') {
      if (dev.mode !== 'if' || dev.ifName !== ifn) return dev.mode === 'line' ? 'exit' : 'interface ' + ifn.replace('GigabitEthernet', 'g').replace('Vlan', 'vlan ');
      const f = dev.run.ifs[ifn];
      const ip = { 'GigabitEthernet0/0': '192.168.10.1', 'GigabitEthernet0/1': '192.168.20.1', Vlan1: '192.168.10.2' }[ifn];
      if (f.ip !== ip || f.mask !== '255.255.255.0') return 'ip address ' + ip + ' 255.255.255.0';
      return 'no shutdown';
    }
    return 'end';
  }
  PG.nextCmd = nextCmd;

  /* ---------- scene: the mode ladder ---------- */
  const MS = $('#mode-svg');
  if (MS) {
    const MODES = [['Router>', 'User EXEC'], ['Router#', 'Privileged EXEC'], ['(config)#', 'Global config'], ['(config-if)#', 'Interface'], ['(config-line)#', 'Line']];
    const rungs = MODES.map(([p, n], i) => {
      const y = 196 - i * 42;
      const g = svg('g', {}, MS);
      svg('rect', { class: 'n-body', x: 6 + i * 6, y, width: 128, height: 34, rx: 7 }, g);
      svg('text', { class: 'svgb', x: 14 + i * 6, y: y + 14 }, g).textContent = n;
      svg('text', { class: 'svgt', x: 14 + i * 6, y: y + 28 }, g).textContent = p;
      return g;
    });
    /* terminal box */
    svg('rect', { x: 150, y: 6, width: 204, height: 128, rx: 6, style: 'fill:var(--code-bg)' }, MS);
    const tl = [0, 1, 2, 3, 4, 5, 6].map(j => svg('text', { x: 156, y: 22 + j * 16, style: 'font-family:var(--mono);font-size:8px;fill:var(--code-ink)' }, MS));
    /* G0/0 link to the shop switch */
    svg('rect', { class: 'n-body', x: 150, y: 146, width: 64, height: 26, rx: 6 }, MS);
    svg('text', { class: 'svgt', x: 182, y: 163, 'text-anchor': 'middle' }, MS).textContent = 'G0/0';
    const link = svg('line', { class: 'link dead', x1: 214, y1: 159, x2: 286, y2: 159 }, MS);
    svg('rect', { class: 'n-body', x: 286, y: 146, width: 68, height: 26, rx: 6 }, MS);
    svg('text', { class: 'svgt', x: 320, y: 163, 'text-anchor': 'middle' }, MS).textContent = 'Shop-SW1';
    const ltag = svg('text', { class: 'svgtag', x: 250, y: 186, 'text-anchor': 'middle' }, MS);
    /* RAM and NVRAM */
    const mem = (x, label, cls) => {
      svg('rect', { x, y: 200, width: 98, height: 64, rx: 6, class: 'n-body' }, MS);
      svg('rect', { x, y: 200, width: 6, height: 64, style: 'fill:var(--' + cls + ')' }, MS);
      svg('text', { class: 'svgb', x: x + 12, y: 214 }, MS).textContent = label;
      return [0, 1, 2].map(j => svg('text', { class: 'svgtag', x: x + 12, y: 230 + j * 12 }, MS));
    };
    const ram = mem(150, 'RAM: running', 'w2'), nv = mem(256, 'NVRAM: startup', 'w3');
    const S = [
      { m: 0, t: ['Would you like to enter the initial', 'configuration dialog? [yes/no]: no', '', 'Press RETURN to get started!', '', 'Router>'], ram: ['factory defaults'], nv: ['(empty)'], link: 'dead', lt: 'G0/0 administratively down', count: 'Prompt: <b>Router&gt;</b>' },
      { m: 1, t: ['Router>enable', 'Router#'], ram: ['factory defaults'], nv: ['(empty)'], link: 'dead', lt: 'G0/0 administratively down', count: 'Prompt: <b>Router#</b>' },
      { m: 2, t: ['Router#configure terminal', 'Enter configuration commands, one per', 'line.  End with CNTL/Z.', 'Router(config)#'], ram: ['factory defaults'], nv: ['(empty)'], link: 'dead', lt: 'G0/0 administratively down', count: 'Prompt: <b>Router(config)#</b>' },
      { m: 2, t: ['Router(config)#hostname Shop-R1', 'Shop-R1(config)#'], ram: ['hostname Shop-R1'], nv: ['(empty)'], link: 'dead', lt: 'G0/0 administratively down', count: 'RAM changed, NVRAM <b>not</b>' },
      { m: 2, t: ['Shop-R1(config)#ip address 192.168.10.1', '  255.255.255.0', '', '?'], ram: ['hostname Shop-R1'], nv: ['(empty)'], link: 'dead', lt: 'G0/0 administratively down', count: 'What will IOS say? <b>?</b>' },
      { m: 2, bad: true, t: ['Shop-R1(config)#ip address 192.168...', '                   ^', "% Invalid input detected at '^'", 'marker.', 'Shop-R1(config)#'], ram: ['hostname Shop-R1'], nv: ['(empty)'], link: 'dead', lt: 'nothing changed', count: 'Result: <b style="color:var(--bad)">invalid input</b>' },
      { m: 3, t: ['Shop-R1(config)#interface g0/0', 'Shop-R1(config-if)#ip address', '  192.168.10.1 255.255.255.0', 'Shop-R1(config-if)#'], ram: ['hostname Shop-R1', 'G0/0 192.168.10.1 /24', 'G0/0 shutdown'], nv: ['(empty)'], link: 'dead', lt: 'address set, still administratively down', count: 'Prompt: <b>(config-if)#</b>' },
      { m: 3, good: true, t: ['Shop-R1(config-if)#no shutdown', '%LINK-5-CHANGED: Interface Gigabit-', '  Ethernet0/0, changed state to up', '%LINEPROTO-5-UPDOWN: Line protocol', '  on Interface GigabitEthernet0/0,', '  changed state to up'], ram: ['hostname Shop-R1', 'G0/0 192.168.10.1 /24', 'G0/0 no shutdown'], nv: ['(empty)'], link: 'good', lt: 'G0/0 up, line protocol up', count: 'G0/0: <b style="color:var(--ok)">up up</b>' },
      { m: 3, t: ['Shop-R1(config-if)#exit', '', '?'], ram: ['hostname Shop-R1', 'G0/0 192.168.10.1 /24', 'G0/0 no shutdown'], nv: ['(empty)'], link: 'good', lt: 'G0/0 up, line protocol up', count: 'After exit: <b>?</b>' },
      { m: 4, t: ['Shop-R1(config-if)#exit', 'Shop-R1(config)#line console 0', 'Shop-R1(config-line)#password cisco', 'Shop-R1(config-line)#login', 'Shop-R1(config-line)#'], ram: ['hostname, G0/0 up', 'console password cisco', 'login'], nv: ['(empty)'], link: 'good', lt: 'G0/0 up, line protocol up', count: 'Prompt: <b>(config-line)#</b>' },
      { m: 1, t: ['Shop-R1(config-line)#end', 'Shop-R1#show ip interface brief', '(shortened) Interface  IP-Address  Status', 'Gi0/0  192.168.10.1  up up', 'Gi0/1  unassigned    admin. down', 'Shop-R1#'], ram: ['hostname, G0/0 up', 'console password', 'login'], nv: ['(empty)'], link: 'good', lt: 'G0/0 up, line protocol up', count: 'Prompt: <b>Shop-R1#</b>, not saved' },
      { m: 1, saved: true, t: ['Shop-R1#copy run start', 'Destination filename [startup-config]?', 'Building configuration...', '[OK]', 'Shop-R1#'], ram: ['hostname, G0/0 up', 'console password', 'login'], nv: ['hostname, G0/0 up', 'console password', 'login'], link: 'good', lt: 'G0/0 up, line protocol up', count: 'Saved: <b style="color:var(--ok)">RAM = NVRAM</b>' }
    ];
    const key = $('#mode-key');
    const draw = i => {
      const st = S[i] || S[0];
      rungs.forEach((g, j) => { g.classList.toggle('n-on', j === st.m && !st.bad); g.classList.toggle('n-bad', j === st.m && !!st.bad); g.classList.toggle('n-dim', j > st.m + 1); });
      tl.forEach((t, j) => { t.textContent = st.t[j] || ''; });
      link.setAttribute('class', 'link ' + st.link);
      ltag.textContent = st.lt;
      ram.forEach((t, j) => { t.textContent = st.ram[j] || ''; });
      nv.forEach((t, j) => { t.textContent = st.nv[j] || ''; });
      $('#mode-count').innerHTML = st.count;
      key.innerHTML = '<span><i style="--c:var(--signal)"></i>Mode you are in</span>' +
        (st.bad ? '<span><i style="--c:var(--bad)"></i>Rejected command</span>' : '') +
        (st.link === 'good' ? '<span><i style="--c:var(--ok)"></i>G0/0 link up</span>' : '<span><i class="dash" style="--c:var(--bad)"></i>G0/0 link down</span>') +
        '<span><i style="--c:var(--w2)"></i>RAM: running-config</span><span><i style="--c:var(--w3)"></i>NVRAM: startup-config' + (st.saved ? ' (saved)' : ' (not saved)') + '</span>';
    };
    draw(0);
    Path.scrolly($('#mode-scrolly'), draw);
  }

  /* ---------- practice command line ---------- */
  const LAB = $('#lab-cli');
  if (LAB) {
    let lab = newLab(), kind = 'router';
    const hist = { router: [], switch: [] };
    const term = $('#cli-term'), inp = $('#cli-in');
    const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const boot = k => k === 'router' ? '         --- System Configuration Dialog ---\n\nWould you like to enter the initial configuration dialog? [yes/no]: ' : 'Switch con0 is now available\n\nPress RETURN to get started!';
    const fresh = k => { hist[k] = [{ o: boot(k) }]; };
    fresh('router'); fresh('switch');
    /* topology */
    const T = $('#cli-topo');
    const box = (x, y, w, t) => { const g = svg('g', {}, T); svg('rect', { class: 'n-body', x: x - w / 2, y: y - 14, width: w, height: 28, rx: 7 }, g); svg('text', { class: 'n-label', x, y: y + 4, 'text-anchor': 'middle', style: 'font-size:10px' }, g).textContent = t; return g; };
    const lRS = svg('line', { class: 'link dead', x1: 106, y1: 34, x2: 146, y2: 34 }, T);
    const lRG = svg('line', { class: 'link dead', x1: 214, y1: 34, x2: 254, y2: 34 }, T);
    svg('line', { class: 'link wb', x1: 66, y1: 48, x2: 66, y2: 82 }, T);
    svg('line', { class: 'link wb', x1: 294, y1: 48, x2: 294, y2: 82 }, T);
    const nS = box(66, 34, 80, 'Shop-SW1'), nR = box(180, 34, 68, 'Shop-R1'), nG = box(294, 34, 80, 'Godown-SW1');
    box(66, 96, 80, 'Counter1'); box(294, 96, 80, 'GodownPC');
    const tR0 = svg('text', { class: 'svgtag', x: 126, y: 18, 'text-anchor': 'middle' }, T);
    const tR1 = svg('text', { class: 'svgtag', x: 234, y: 18, 'text-anchor': 'middle' }, T);
    const tSV = svg('text', { class: 'svgtag', x: 66, y: 62, 'text-anchor': 'start', dx: 4 }, T);
    const draw = () => {
      const dev = lab[kind];
      const r0 = isUp(lab, 'router', 'GigabitEthernet0/0'), r1 = isUp(lab, 'router', 'GigabitEthernet0/1');
      lRS.setAttribute('class', 'link ' + (r0 ? 'good' : 'dead'));
      lRG.setAttribute('class', 'link ' + (r1 ? 'good' : 'dead'));
      const rf = lab.router.run.ifs, sv = lab.switch.run.ifs.Vlan1;
      tR0.textContent = 'G0/0 ' + (rf['GigabitEthernet0/0'].ip || 'no address');
      tR1.textContent = 'G0/1 ' + (rf['GigabitEthernet0/1'].ip || 'no address');
      tSV.textContent = 'VLAN 1: ' + (sv.ip ? sv.ip + (isUp(lab, 'switch', 'Vlan1') ? ' up' : ' down') : 'none');
      nR.classList.toggle('n-on', kind === 'router'); nS.classList.toggle('n-on', kind === 'switch');
      $('#cli-key').innerHTML = '<span><i style="--c:var(--signal)"></i>Device you are typing on</span><span><i style="--c:var(--ok)"></i>Router link up up</span><span><i class="dash" style="--c:var(--bad)"></i>Router link down</span><span><i style="--c:var(--wbase)"></i>PC cable</span>';
      term.innerHTML = hist[kind].map(h => (h.p !== undefined ? '<span class="cm">' + esc(h.p + h.c) + '</span>\n' : '') + (h.o ? esc(h.o).replace(/(%[A-Z]+-\d-[A-Z_]+)/g, '<span class="sy">$1</span>') + '\n' : '')).join('');
      term.scrollTop = term.scrollHeight;
      $('#cli-pmt').textContent = prompt(dev) || (dev.mode === 'pw' || dev.mode === 'enpw' ? 'Password:' : (dev.mode === 'dialog' ? '[yes/no]:' : (dev.ask ? '?' : '(Enter)')));
      inp.type = dev.mode === 'pw' || dev.mode === 'enpw' ? 'password' : 'text';
      const T2 = tasks(lab, kind);
      $('#cli-tasks').innerHTML = T2.map(x => '<li class="' + (x.s === 'done' ? 'done' : x.s === 'bad' ? 'bad' : '') + '"><span>' + esc(x.t) + (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</span></li>').join('');
      const n = T2.filter(x => x.s === 'done').length;
      const m = $('#cli-count');
      m.textContent = (kind === 'router' ? 'Shop-R1' : 'Shop-SW1') + ': ' + n + ' of ' + T2.length + ' tasks done' + (n === T2.length ? '. Configured and saved.' : '');
      m.className = 'msg ' + (n === T2.length ? 'ok' : (T2.some(x => x.s === 'bad') ? 'bad' : ''));
      const CH = { user: ['enable', 'show ip interface brief'], priv: ['configure terminal', 'show ip interface brief', 'show running-config', 'copy running-config startup-config', kind === 'router' ? 'show ip route' : 'show vlan brief', 'ping 192.168.10.1', 'reload'], config: [kind === 'router' ? 'interface g0/0' : 'interface vlan 1', 'line console 0', 'no ip domain-lookup', 'end'], if: ['no shutdown', 'exit', 'end'], line: ['password cisco', 'login', 'exit', 'end'] }[dev.mode] || [];
      $('#cli-chips').innerHTML = CH.map(c => '<button type="button" data-c="' + esc(c) + '">' + esc(c) + '</button>').join('');
    };
    const run = line => {
      const dev = lab[kind];
      const p = prompt(dev);
      const shown = dev.mode === 'pw' || dev.mode === 'enpw' ? '' : line;
      const out = exec(lab, kind, line);
      hist[kind].push({ p, c: shown, o: out });
      if (hist[kind].length > 60) hist[kind].splice(0, hist[kind].length - 60);
      draw();
      return out;
    };
    PG.run = (k, line) => { kind = k; return run(line); };
    PG.lab = () => lab;
    const go = () => { const v = inp.value; inp.value = ''; run(v); };
    $('#cli-run').addEventListener('click', go);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    $('#cli-chips').addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) { inp.value = b.dataset.c; inp.focus(); } });
    $('#cli-next').addEventListener('click', () => { const c = nextCmd(lab, kind); inp.value = c; inp.focus(); $('#cli-next').textContent = c ? 'Suggested: ' + (inp.type === 'password' ? 'the password' : c) + ' (press Enter)' : 'Press Enter to continue'; });
    $('#cli-reset').addEventListener('click', () => { const other = kind === 'router' ? 'switch' : 'router'; const keep = lab[other]; lab = newLab(); lab[other] = keep; fresh(kind); draw(); });
    seg($('#cli-dev'), v => { kind = v; $('#cli-next').textContent = 'Show me the next command'; draw(); })('router');
  }

  window.PracticalPage = PG;
})();
