/* Practical 3.13: network commands. Traceroute scene, command explorer with tap-to-explain lines, troubleshooting tree. */
(function () {
  'use strict';

  /* Sample outputs: edited for teaching, private and documentation addresses only
     (192.168.x.x, 10.x.x.x, 198.51.100.x, 203.0.113.x, 2001:db8::/32, MAC block 00-00-5E-00-53-xx). */
  const C = (t, e) => [t, e];
  const CMDS = {
    ping: {
      name: 'ping', layer: 'Network layer (ICMP)', lec: 2,
      what: 'Sends ICMP <b>echo request</b> packets and waits for <b>echo replies</b>. It tells you if a host is reachable and how long a round trip takes. Each echo is independent: no connection is set up, a good example of a <b>connectionless</b> service.',
      opts: 'Windows: <code>-n 10</code> send 10, <code>-t</code> until Ctrl+C, <code>-l 1000</code> 1000-byte data. Linux: <code>-c 4</code> send 4 (Linux pings forever by default), <code>-s 1000</code> data size, <code>-i 0.5</code> interval.',
      win: ['C:\\> ping example.com', [
        C('', ''),
        C('Pinging example.com [203.0.113.10] with 32 bytes of data:', 'ping first asked DNS for the address of example.com: 203.0.113.10. Windows sends 32 bytes of data in each echo request.'),
        C('Reply from 203.0.113.10: bytes=32 time=24ms TTL=56', 'One echo reply. <b>time</b> = round-trip time (RTT), request out and reply back. <b>TTL=56</b> is the TTL left in the reply when it arrived.'),
        C('Reply from 203.0.113.10: bytes=32 time=23ms TTL=56', 'Second reply. RTT changes a little each time because of queuing in routers.'),
        C('Reply from 203.0.113.10: bytes=32 time=26ms TTL=56', 'Third reply.'),
        C('Reply from 203.0.113.10: bytes=32 time=23ms TTL=56', 'Fourth reply. Windows sends 4 by default.'),
        C('', ''),
        C('Ping statistics for 203.0.113.10:', 'Summary of the 4 echoes.'),
        C('    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),', 'Loss % = lost / sent × 100. Any loss on a quiet LAN points to a bad cable, Wi-Fi trouble or an overloaded device.'),
        C('Approximate round trip times in milli-seconds:', ''),
        C('    Minimum = 23ms, Maximum = 26ms, Average = 24ms', 'Average = (24 + 23 + 26 + 23) / 4 = 24 ms. A server in the same city is usually a few ms to a few tens of ms away.')]],
      lin: ['$ ping -c 4 example.com', [
        C('PING example.com (203.0.113.10) 56(84) bytes of data.', 'Linux sends 56 bytes of data; with the 8-byte ICMP header and 20-byte IP header that is 84 bytes per packet.'),
        C('64 bytes from 203.0.113.10: icmp_seq=1 ttl=56 time=24.3 ms', '64 bytes = 56 data + 8 ICMP header. <b>icmp_seq</b> numbers each echo, so a missing number shows a lost reply.'),
        C('64 bytes from 203.0.113.10: icmp_seq=2 ttl=56 time=23.1 ms', 'Second reply.'),
        C('64 bytes from 203.0.113.10: icmp_seq=3 ttl=56 time=25.8 ms', 'Third reply.'),
        C('64 bytes from 203.0.113.10: icmp_seq=4 ttl=56 time=23.2 ms', 'Fourth reply; -c 4 stops here.'),
        C('', ''),
        C('--- example.com ping statistics ---', 'Summary.'),
        C('4 packets transmitted, 4 received, 0% packet loss, time 3004ms', 'About 1 echo per second, so 4 echoes span about 3 seconds.'),
        C('rtt min/avg/max/mdev = 23.100/24.100/25.800/1.089 ms', 'Minimum, average, maximum RTT, and <b>mdev</b>, how much the RTT varies (a measure of jitter).')]]
    },
    ip: {
      name: 'ipconfig / ip / ifconfig', layer: 'Network and data link layers', lec: 12,
      what: 'Shows <b>your own</b> settings: IP address, mask or prefix, default gateway, DNS server and MAC address. The first command to run when "the internet is not working".',
      opts: 'Windows: <code>ipconfig</code>, <code>ipconfig /all</code> (more detail), <code>ipconfig /release</code> and <code>/renew</code> (new DHCP lease), <code>ipconfig /flushdns</code>. Linux: <code>ip addr</code>, <code>ip route</code>, <code>ip link</code>; the older <code>ifconfig</code> comes from the net-tools package.',
      win: ['C:\\> ipconfig /all', [
        C('', ''),
        C('Windows IP Configuration', ''),
        C('', ''),
        C('   Host Name . . . . . . . . . . . . : BILLING-PC1', 'The name of this computer.'),
        C('', ''),
        C('Ethernet adapter Ethernet:', 'One block per network adapter (Ethernet, Wi-Fi, virtual adapters).'),
        C('', ''),
        C('   Description . . . . . . . . . . . : PCIe Gigabit Ethernet Controller', 'The network card (NIC) model.'),
        C('   Physical Address. . . . . . . . . : 00-00-5E-00-53-0A', 'The <b>MAC address</b>: 48 bits, written as 6 bytes in hex. Used by the data link layer on the local network.'),
        C('   DHCP Enabled. . . . . . . . . . . : Yes', 'The address was given automatically by a DHCP server (usually the router). "No" means it was typed in by hand (static).'),
        C('   IPv4 Address. . . . . . . . . . . : 192.168.1.10(Preferred)', 'This PC\'s IPv4 address. 192.168.x.x is a <b>private</b> range: used inside homes and offices, not on the public internet. An address starting 169.254 means DHCP failed.'),
        C('   Subnet Mask . . . . . . . . . . . : 255.255.255.0', 'Mask /24: the first 24 bits are the network part. So 192.168.1.0 to 192.168.1.255 is the local network.'),
        C('   Lease Obtained. . . . . . . . . . : 16 December 2026 09:02:11', 'When DHCP gave the address.'),
        C('   Lease Expires . . . . . . . . . . : 17 December 2026 09:02:11', 'The PC must renew before this time.'),
        C('   Default Gateway . . . . . . . . . : 192.168.1.1', 'The router. Packets for any address outside 192.168.1.0/24 are sent here.'),
        C('   DHCP Server . . . . . . . . . . . : 192.168.1.1', 'Who gave the address. In a small office, the router.'),
        C('   DNS Servers . . . . . . . . . . . : 192.168.1.1', 'Where names like example.com are looked up.')]],
      lin: ['$ ip addr show', [
        C('1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000', 'Interface 1 is <b>lo</b>, the loopback: a software interface for the PC to talk to itself.'),
        C('    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00', ''),
        C('    inet 127.0.0.1/8 scope host lo', '127.0.0.1 is the loopback address ("localhost").'),
        C('2: enp0s3: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000', 'Interface 2 is the Ethernet card. <b>UP</b> = switched on; <b>LOWER_UP</b> = cable connected (link). <b>mtu 1500</b> = largest IP packet on this link.'),
        C('    link/ether 00:00:5e:00:53:14 brd ff:ff:ff:ff:ff:ff', 'MAC address, and the broadcast MAC (all ones).'),
        C('    inet 192.168.1.20/24 brd 192.168.1.255 scope global dynamic enp0s3', 'IPv4 address with prefix /24, and the broadcast address. <b>dynamic</b> = from DHCP.'),
        C('       valid_lft 86118sec preferred_lft 86118sec', 'Seconds left on the DHCP lease (about 24 hours).'),
        C('$ ip route', ''),
        C('default via 192.168.1.1 dev enp0s3 proto dhcp metric 100', 'The <b>default route</b>: anything not matched below goes to the gateway 192.168.1.1.'),
        C('192.168.1.0/24 dev enp0s3 proto kernel scope link src 192.168.1.20 metric 100', 'The local network: reached directly on enp0s3, no router needed.'),
        C('$ ifconfig enp0s3', 'The older command, same information in another layout.'),
        C('enp0s3: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500', ''),
        C('        inet 192.168.1.20  netmask 255.255.255.0  broadcast 192.168.1.255', 'ifconfig shows the mask in dotted form instead of /24.'),
        C('        ether 00:00:5e:00:53:14  txqueuelen 1000  (Ethernet)', ''),
        C('        RX packets 15230  bytes 12841344 (12.8 MB)', 'Packets and bytes received since start-up.'),
        C('        TX packets 9120  bytes 1210331 (1.2 MB)', 'Packets and bytes sent.')]]
    },
    trace: {
      name: 'tracert / traceroute', layer: 'Network layer (TTL and ICMP)', lec: 11,
      what: 'Lists every <b>router (hop)</b> on the path to a host. It sends probes with TTL = 1, 2, 3 ... Each router that drops a probe because TTL reached 0 sends back an ICMP <b>Time Exceeded</b> message, which reveals its address.',
      opts: 'Windows: <code>tracert -d</code> (no name lookups, faster), <code>-h 20</code> max hops. Linux: <code>traceroute -n</code> (numbers only), <code>-I</code> use ICMP instead of UDP. Linux traceroute may need installing (<code>sudo apt install traceroute</code>); <code>tracepath</code> is often already there.',
      win: ['C:\\> tracert example.com', [
        C('', ''),
        C('Tracing route to example.com [203.0.113.10]', 'Windows tracert sends ICMP echo requests with rising TTL.'),
        C('over a maximum of 30 hops:', 'It gives up after TTL 30.'),
        C('', ''),
        C('  1     1 ms    <1 ms     1 ms  192.168.1.1', 'Hop 1: our own router (the default gateway). Three probes, three times.'),
        C('  2     7 ms     6 ms     7 ms  10.20.0.1', 'Hop 2: the internet provider\'s first router. A private 10.x address inside the provider\'s network.'),
        C('  3     9 ms     8 ms     9 ms  10.20.8.1', 'Hop 3: still inside the provider.'),
        C('  4    14 ms    13 ms    14 ms  198.51.100.1', 'Hop 4: a bigger jump in time, often a longer cable to another city.'),
        C('  5     *        *        *     Request timed out.', 'Hop 5 did not answer. Many routers are set not to send Time Exceeded messages. The path is <b>not</b> broken: later hops still answer.'),
        C('  6    19 ms    18 ms    19 ms  198.51.100.65', 'Hop 6.'),
        C('  7    22 ms    21 ms    22 ms  203.0.113.1', 'Hop 7: the network of the destination.'),
        C('  8    23 ms    22 ms    23 ms  203.0.113.5', 'Hop 8: the last router.'),
        C('  9    24 ms    23 ms    24 ms  203.0.113.10', 'Hop 9: the destination itself. 8 routers before it, which matches ping\'s TTL=56 (64 − 8).'),
        C('', ''),
        C('Trace complete.', '')]],
      lin: ['$ traceroute example.com', [
        C('traceroute to example.com (203.0.113.10), 30 hops max, 60 byte packets', 'Linux traceroute sends <b>UDP</b> probes to high port numbers by default. The destination answers with ICMP Port Unreachable, which tells traceroute it has arrived.'),
        C(' 1  192.168.1.1 (192.168.1.1)  0.912 ms  0.874 ms  0.861 ms', 'Hop 1: the gateway. Name, address, then three probe times.'),
        C(' 2  10.20.0.1 (10.20.0.1)  6.884 ms  6.902 ms  7.011 ms', 'Hop 2.'),
        C(' 3  10.20.8.1 (10.20.8.1)  8.770 ms  8.812 ms  8.794 ms', 'Hop 3.'),
        C(' 4  198.51.100.1 (198.51.100.1)  13.902 ms  13.871 ms  14.010 ms', 'Hop 4.'),
        C(' 5  * * *', 'No reply from hop 5 within the time limit. Not a fault by itself.'),
        C(' 6  198.51.100.65 (198.51.100.65)  18.623 ms  18.701 ms  18.655 ms', 'Hop 6.'),
        C(' 7  203.0.113.1 (203.0.113.1)  21.540 ms  21.602 ms  21.588 ms', 'Hop 7.'),
        C(' 8  203.0.113.5 (203.0.113.5)  22.811 ms  22.790 ms  22.904 ms', 'Hop 8.'),
        C(' 9  203.0.113.10 (203.0.113.10)  23.719 ms  23.688 ms  23.801 ms', 'Hop 9: arrived. The RTT to the last hop roughly equals ping\'s RTT.')]]
    },
    dns: {
      name: 'nslookup', layer: 'Application layer (DNS)', lec: 16,
      what: 'Asks a <b>DNS server</b> for the address of a name (or the name of an address). Use it when ping to an IP address works but ping to a name fails.',
      opts: '<code>nslookup example.com 192.168.1.1</code> asks a chosen server. <code>nslookup -type=mx example.com</code> asks for the mail server record (MX). Linux also has <code>dig</code> and <code>host</code>.',
      win: ['C:\\> nslookup example.com', [
        C('Server:  router.lan', 'The DNS server that answered: the router\'s name.'),
        C('Address:  192.168.1.1', 'And its address. This is the DNS server from ipconfig /all.'),
        C('', ''),
        C('Non-authoritative answer:', 'The router did not own the name; it fetched the answer (or had it in its cache). An <b>authoritative</b> answer comes from the server that holds the zone.'),
        C('Name:    example.com', 'The name we asked about.'),
        C('Addresses:  2001:db8::10', 'An IPv6 address (AAAA record).'),
        C('          203.0.113.10', 'The IPv4 address (A record). ping used this one.')]],
      lin: ['$ nslookup example.com', [
        C('Server:\t\t127.0.0.53', 'On Ubuntu a local resolver service (systemd-resolved) listens on 127.0.0.53 and forwards questions to the real DNS server.'),
        C('Address:\t127.0.0.53#53', '#53 is the port: DNS uses port 53.'),
        C('', ''),
        C('Non-authoritative answer:', 'Answer from a cache or a forwarding server, not the zone\'s own server.'),
        C('Name:\texample.com', ''),
        C('Address: 203.0.113.10', 'A record: IPv4 address.'),
        C('Name:\texample.com', ''),
        C('Address: 2001:db8::10', 'AAAA record: IPv6 address.')]]
    },
    net: {
      name: 'netstat / ss', layer: 'Transport layer (TCP and UDP ports)', lec: 14,
      what: 'Lists <b>connections and listening ports</b>: which program talks to which address and port, and the TCP state of each connection.',
      opts: 'Windows: <code>netstat -an</code> (all, numeric), <code>-o</code> add process ID, <code>-b</code> program name (as administrator). Linux: <code>ss -tan</code> (TCP, all, numeric), <code>ss -uan</code> (UDP), <code>-p</code> process; older <code>netstat -tan</code>.',
      win: ['C:\\> netstat -an', [
        C('', ''),
        C('Active Connections', ''),
        C('', ''),
        C('  Proto  Local Address          Foreign Address        State', 'Columns: protocol, our address:port, the other side\'s address:port, TCP state.'),
        C('  TCP    0.0.0.0:135            0.0.0.0:0              LISTENING', '<b>LISTENING</b>: a server program waits on port 135 (a Windows service). 0.0.0.0 = on every interface.'),
        C('  TCP    0.0.0.0:445            0.0.0.0:0              LISTENING', 'Port 445: Windows file sharing (SMB).'),
        C('  TCP    192.168.1.10:50512     203.0.113.10:443       ESTABLISHED', '<b>ESTABLISHED</b>: an open connection from our temporary port 50512 to port 443 (HTTPS) on the server.'),
        C('  TCP    192.168.1.10:50518     203.0.113.10:80        TIME_WAIT', '<b>TIME_WAIT</b>: this side closed the connection and waits a short time so late packets cannot confuse a new connection.'),
        C('  UDP    0.0.0.0:5353           *:*', 'UDP has no connections and no states: just a port that is open (5353 is multicast DNS).')]],
      lin: ['$ ss -tan', [
        C('State      Recv-Q Send-Q   Local Address:Port      Peer Address:Port', 'Recv-Q and Send-Q: bytes waiting in the buffers. Normally 0.'),
        C('LISTEN     0      4096     127.0.0.53%lo:53             0.0.0.0:*', 'The local DNS resolver listening on port 53, on the loopback only.'),
        C('LISTEN     0      128            0.0.0.0:22             0.0.0.0:*', 'An SSH server listening on port 22 on every interface.'),
        C('ESTAB      0      0         192.168.1.20:22        192.168.1.10:50620', 'An established SSH connection: the Windows PC 192.168.1.10 is logged in to this Linux PC.'),
        C('TIME-WAIT  0      0         192.168.1.20:41812     203.0.113.10:80', 'A closed web connection waiting out its timer.')]]
    },
    arp: {
      name: 'arp / ip neigh', layer: 'Between network and data link (ARP)', lec: 12,
      what: 'Shows the <b>ARP cache</b>: which MAC address belongs to which IP address on the local network. A PC needs the MAC of the next hop before it can send a frame.',
      opts: 'Windows: <code>arp -a</code> show, <code>arp -d *</code> clear (as administrator). Linux: <code>ip neigh</code>; older <code>arp -n</code>.',
      win: ['C:\\> arp -a', [
        C('', ''),
        C('Interface: 192.168.1.10 --- 0xc', 'The table for our Ethernet adapter (0xc is its internal number).'),
        C('  Internet Address      Physical Address      Type', ''),
        C('  192.168.1.1           00-00-5e-00-53-01     dynamic', 'The router\'s MAC. <b>dynamic</b> = learned with ARP and forgotten after a while.'),
        C('  192.168.1.20          00-00-5e-00-53-14     dynamic', 'The Linux PC we talked to.'),
        C('  192.168.1.255         ff-ff-ff-ff-ff-ff     static', 'The broadcast address maps to the broadcast MAC (all ones). <b>static</b> = fixed, not learned.'),
        C('  224.0.0.22            01-00-5e-00-00-16     static', 'A multicast address maps to a multicast MAC starting 01-00-5e.')]],
      lin: ['$ ip neigh', [
        C('192.168.1.1 dev enp0s3 lladdr 00:00:5e:00:53:01 REACHABLE', 'The gateway\'s MAC, recently confirmed: <b>REACHABLE</b>.'),
        C('192.168.1.10 dev enp0s3 lladdr 00:00:5e:00:53:0a STALE', '<b>STALE</b>: known but not confirmed lately. Linux checks again before trusting it.')]]
    },
    host: {
      name: 'hostname', layer: 'Application (naming)', lec: 16,
      what: 'Prints the <b>name of this computer</b>. Handy in a lab report so the examiner knows which PC the outputs came from.',
      opts: 'Linux: <code>hostname -I</code> prints all IP addresses of this PC.',
      win: ['C:\\> hostname', [C('BILLING-PC1', 'The computer name, as in ipconfig /all.')]],
      lin: ['$ hostname', [C('stockroom-pc', 'The computer name.'), C('$ hostname -I', ''), C('192.168.1.20', 'Its IP addresses (here only one).')]]
    }
  };

  const core = {
    CMDS,
    stats(times) {
      const n = times.length, avg = times.reduce((a, b) => a + b, 0) / n;
      const mdev = Math.sqrt(times.reduce((a, b) => a + b * b, 0) / n - avg * avg);
      return { min: Math.min(...times), max: Math.max(...times), avg, mdev };
    },
    loss: (sent, recv) => (sent - recv) / sent * 100,
    hops: (start, got) => start - got
  };
  if (typeof module !== 'undefined') module.exports = core;
  if (typeof document === 'undefined') return;
  window.P313 = core;

  const { svg, $, $$, seg } = window.Cls;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ---------- scene: ping and traceroute ---------- */
  const T = $('#trace');
  if (T) {
    const N = [['pc', 'PC', 34, 70], ['r1', 'R1', 112, 70], ['r2', 'R2', 186, 70], ['r3', 'R3', 260, 70], ['srv', 'Server', 330, 70]];
    for (let i = 0; i < N.length - 1; i++) svg('line', { class: 'link wb', x1: N[i][2], y1: N[i][3], x2: N[i + 1][2], y2: N[i + 1][3], 'data-k': 'l' + i }, T);
    const out = svg('path', { class: 'link w1', d: '', 'data-k': 'out' }, T);
    const back = svg('path', { class: 'link w2', d: '', 'data-k': 'back' }, T);
    N.forEach(([k, t, x, y]) => {
      const g = svg('g', { 'data-k': k }, T);
      svg('rect', { class: 'n-body', x: x - 26, y: y - 15, width: 52, height: 30, rx: 8 }, g);
      svg('text', { class: 'n-label', x, y: y + 4, 'text-anchor': 'middle' }, g).textContent = t;
    });
    const X = k => N.find(n => n[0] === k)[2];
    const ttlT = [];
    N.forEach(([k, , x]) => { ttlT.push(svg('text', { class: 'tval', x, y: 112, 'text-anchor': 'middle', 'data-k': 'ttl-' + k }, T)); });
    const boom = svg('g', { 'data-k': 'boom' }, T);
    svg('line', { class: 'hubx', x1: -8, y1: -8, x2: 8, y2: 8 }, boom); svg('line', { class: 'hubx', x1: 8, y1: -8, x2: -8, y2: 8 }, boom);
    const cap = svg('text', { class: 'tlab', x: 10, y: 150 }, T);
    const cap2 = svg('text', { class: 'tlab', x: 10, y: 166 }, T);
    const tbl = svg('text', { class: 'tval', x: 10, y: 192 }, T);
    const S = [
      { cap: 'The path from Meera\'s PC to the server crosses three routers.', count: 'Routers on the path: <b>3</b>' },
      { to: 'srv', back: 'pc', ttl: { pc: 64, r1: 63, r2: 62, r3: 61 }, cap: 'ping: echo request out (top), echo reply back (bottom).', cap2: 'The request leaves with TTL 64; each router takes 1 off.', count: 'RTT = time out + time back = <b>24 ms</b>' },
      { to: 'srv', back: 'pc', ttl: { srv: 64, r3: 63, r2: 62, r1: 61, pc: '61?' }, rev: true, cap: 'The reply reached the PC with TTL 61. Started at 64.', count: 'Routers crossed by the reply: <b>?</b>' },
      { cap: 'Rule: each router takes 1 off TTL. At 0 it drops the packet', cap2: 'and sends ICMP "Time Exceeded" back to the sender.', count: 'TTL protects the network from <b>loops</b>' },
      { to: 'r1', back: 'pc', die: 'r1', ttl: { pc: 1, r1: 0 }, cap: 'traceroute probe 1: TTL = 1. R1 makes it 0, drops it (red X)', cap2: 'and sends Time Exceeded back. Now we know hop 1 = R1.', tb: 'hop 1: R1', count: 'Probe TTL <b>1</b>: hop 1 = R1' },
      { to: 'r1', back: 'pc', die: 'r1', ttl: { pc: 1, r1: 0 }, cap: 'Which TTL will make R3 reply?', tb: 'hop 1: R1', count: 'TTL for R3: <b>?</b>' },
      { to: 'r2', back: 'pc', die: 'r2', ttl: { pc: 2, r1: 1, r2: 0 }, cap: 'Probe 2: TTL = 2 survives R1, dies at R2.', tb: 'hop 1: R1   hop 2: R2', count: 'Probe TTL <b>2</b>: hop 2 = R2' },
      { to: 'r3', back: 'pc', die: 'r3', ttl: { pc: 3, r1: 2, r2: 1, r3: 0 }, cap: 'Probe 3: TTL = 3 dies at R3.', tb: 'hop 1: R1   hop 2: R2   hop 3: R3', count: 'Probe TTL <b>3</b>: hop 3 = R3' },
      { to: 'srv', back: 'pc', ttl: { pc: 4, r1: 3, r2: 2, r3: 1, srv: 'arrived' }, good: ['srv'], cap: 'Probe 4 reaches the server with TTL 1 left. The server answers', cap2: '(Windows: echo reply. Linux: ICMP port unreachable.)', tb: 'hop 4: Server. Trace complete.', count: 'Destination at hop <b>4</b>' },
      { to: 'srv', back: 'pc', silent: 'r2', ttl: {}, cap: 'If R2 is set never to send Time Exceeded, hop 2 shows * * *', cap2: 'but probes 3 and 4 still pass through R2. The path is fine.', tb: 'hop 2: * * *   (silent, not broken)', count: 'Silent hop: <b>* * *</b>' }
    ];
    const keyEl = $('#trace-key');
    const render = i => {
      const st = S[i] || S[0];
      const pts = k => { const xs = N.map(n => n[2]); const a = xs.indexOf(X('pc')), b = N.findIndex(n => n[0] === k); return [a, b]; };
      if (st.to) {
        const [, b] = pts(st.to);
        out.setAttribute('d', 'M' + X('pc') + ' 52 L' + N[b][2] + ' 52');
        back.setAttribute('d', 'M' + N[b][2] + ' 88 L' + X(st.back) + ' 88');
        out.style.display = ''; back.style.display = '';
      } else { out.style.display = 'none'; back.style.display = 'none'; out.setAttribute('d', ''); back.setAttribute('d', ''); }
      N.forEach(([k], j) => {
        const g = T.querySelector('[data-k="' + k + '"]');
        g.classList.toggle('n-off', st.die === k || st.silent === k);
        g.classList.toggle('n-good', (st.good || []).includes(k));
        const v = (st.ttl || {})[k];
        ttlT[j].textContent = v === undefined ? '' : (typeof v === 'number' ? 'TTL ' + v : v);
      });
      boom.style.display = st.die ? '' : 'none';
      if (st.die) boom.setAttribute('transform', 'translate(' + X(st.die) + ' 52)'); else boom.removeAttribute('transform');
      cap.textContent = st.cap || ''; cap2.textContent = st.cap2 || ''; tbl.textContent = st.tb || '';
      const key = [];
      if (st.to) key.push(['w1', st.die ? 'Probe going out' : 'Echo request or probe going out'], ['w2', st.die ? 'ICMP Time Exceeded coming back' : (st.silent ? 'Replies from later hops still come back' : 'Reply coming back')]);
      key.push(['wbase', 'Links between routers']);
      if (st.die) key.push(['bad', 'Red X: packet dropped, TTL reached 0']);
      if (st.silent) key.push(['bad', 'Red box: router that stays silent']);
      if (st.good) key.push(['ok', 'Green: destination reached']);
      keyEl.innerHTML = key.map(([c, t]) => '<span><i style="--c:var(--' + c + ')"></i>' + t + '</span>').join('');
      $('#trace-count').innerHTML = st.count;
    };
    render(0);
    Path.scrolly($('#trace-scrolly'), i => render(i));
  }

  /* ---------- command explorer ---------- */
  const EX = $('#cmd-ex');
  if (EX) {
    const term = (id, os, block) => {
      const host = $('#' + id);
      host.innerHTML = '<span class="os">' + os + ' · sample output</span>' +
        '<button class="ln cmd" type="button" data-i="-1">' + esc(block[0]) + '</button>' +
        block[1].map((l, i) => '<button class="ln" type="button" data-i="' + i + '"' + (l[1] ? '' : ' tabindex="-1"') + '>' + (esc(l[0].replace(/\t/g, '    ')) || ' ') + '</button>').join('');
      $$('button.ln', host).forEach(b => b.addEventListener('click', () => {
        $$('.term button.ln').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
        const i = +b.dataset.i;
        const ex = i < 0 ? 'The command you type. ' + CMDS[cur].opts : (block[1][i][1] || 'Nothing special on this line: a heading, a blank line or a value already explained.');
        $('#cmd-line').innerHTML = '<b>' + os + ':</b> <code>' + esc(i < 0 ? block[0] : block[1][i][0].trim().replace(/\t/g, ' ')) + '</code><br>' + ex;
      }));
    };
    let cur = 'ping';
    const show = k => {
      cur = k;
      const c = CMDS[k];
      $('#cmd-what').innerHTML = '<b>' + c.name + '</b> · ' + c.layer + '<br>' + c.what + '<br><span class="dim">Useful options: ' + c.opts + '</span>';
      term('term-win', 'Windows', c.win);
      term('term-lin', 'Linux', c.lin);
      $('#cmd-line').innerHTML = 'Tap any line of either output to see what it means.';
    };
    seg($('#cmd-pick'), show)('ping');
  }

  /* ---------- troubleshooting tree ---------- */
  const TR = $('#tree');
  if (TR) {
    const Q = {
      a: ['Run <code>ipconfig</code> (or <code>ip addr</code>). Does the PC have an address like 192.168.1.x, with a default gateway?', [['Yes', 'b'], ['No, or it starts with 169.254', 'f1']]],
      b: ['Run <code>ping 192.168.1.1</code> (the gateway). Do replies come back?', [['Yes', 'c'], ['No: timed out or unreachable', 'f2']]],
      c: ['Run <code>ping 203.0.113.10</code> (a known outside address). Do replies come back?', [['Yes', 'd'], ['No', 'f3']]],
      d: ['Run <code>ping example.com</code> (a name). Do replies come back?', [['Yes', 'f5'], ['No: "could not find host"', 'f4']]],
      f1: ['bad', '<b>Layer 1 to 3 on this PC.</b> No address from DHCP. Check the cable and link light (or Wi-Fi), then <code>ipconfig /release</code> and <code>ipconfig /renew</code>. Check that the router\'s DHCP is on.'],
      f2: ['bad', '<b>The local network.</b> The PC has an address but cannot reach the router: cable, switch port, Wi-Fi, or a wrong static address or mask. <code>arp -a</code> shows whether the router\'s MAC was ever learned.'],
      f3: ['bad', '<b>Beyond the router.</b> The LAN is fine but the internet link or the provider is down. <code>tracert 203.0.113.10</code> shows the last hop that answers.'],
      f4: ['bad', '<b>DNS.</b> Addresses work but names do not. Run <code>nslookup example.com</code>; check the DNS server in <code>ipconfig /all</code>; try <code>ipconfig /flushdns</code>.'],
      f5: ['ok', '<b>The network works</b> up to the application. If one website still fails, the problem is that site, the browser, or a proxy or firewall setting. <code>netstat -an</code> shows whether a connection was made.']
    };
    const path = [];
    const draw = () => {
      const k = path[path.length - 1];
      const q = Q[k];
      let h = '<div class="dim" style="font-size:.85rem">Steps so far: ' + path.length + '</div>';
      if (q[0] === 'bad' || q[0] === 'ok') {
        h += '<div class="msg ' + q[0] + '">' + q[1] + '</div>';
      } else {
        h += '<p class="q">' + q[0] + '</p><div class="opts">' + q[1].map(([t, n]) => '<button class="btn alt" type="button" data-n="' + n + '">' + t + '</button>').join('') + '</div>';
      }
      h += '<div class="controls"><button class="btn alt" type="button" data-n="__reset">Start again</button></div>';
      TR.innerHTML = h;
      $$('button[data-n]', TR).forEach(b => b.addEventListener('click', () => {
        if (b.dataset.n === '__reset') path.length = 1; else path.push(b.dataset.n);
        draw();
      }));
    };
    path.push('a');
    draw();
  }

  /* ---------- lab checklist ---------- */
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
