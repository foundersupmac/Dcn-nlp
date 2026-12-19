"""Verify the numbers and program outputs on practicals 3.11 to 3.14 (scope u3-late).
Run: python3 tools/verify/u3-late.py   (needs gcc; compiles into a temporary folder)."""
import html
import ipaddress
import os
import re
import subprocess
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')) + '/'
PR = ROOT + 'dcn/practicals/unit-3/'


def page(folder):
    return open(PR + folder + '/index.html', encoding='utf-8').read()


def text(h):
    return html.unescape(re.sub(r'<[^>]+>', '', h))


def check(cond, msg):
    print(('ok   ' if cond else 'FAIL ') + msg)
    assert cond, msg


tmp = tempfile.mkdtemp(prefix='u3-late-')

# ---------- compile both C programs with every warning as an error ----------
for folder, src, exe in [('p12-serial-transfer', 'serial_xfer.c', 'serial_xfer'), ('p14-ip-details', 'ip_details.c', 'ip_details')]:
    r = subprocess.run(['gcc', '-Wall', '-Wextra', '-std=c99', '-Werror', PR + folder + '/' + src, '-o', tmp + '/' + exe], capture_output=True, text=True)
    check(r.returncode == 0 and r.stderr == '', src + ' compiles with no warnings')
    h = page(folder)
    m = re.search(r'<pre class="code" id="code-c"><code>(.*?)</code></pre>', h, re.S)
    check(m and text(m.group(1)) == open(PR + folder + '/' + src, encoding='utf-8').read(), src + ': page code block equals the file')

# ---------- 3.11 ----------
h = page('p11-rs232-uart')
pt = text(h[h.index('id="s-pt"'):h.index('id="s-lab"')])
bit_us = 1e6 / 9600
check(f'{bit_us:.2f} µs' in pt and f'{bit_us:.2f}' == '104.17', '3.11: bit time 1/9600 s = 104.17 µs')
frame_ms = 10 / 9600 * 1000
check(f'{frame_ms:.3f} ms' in pt and f'{frame_ms:.3f}' == '1.042', '3.11: frame time 10/9600 s = 1.042 ms')
check(9600 // 10 == 960 and '960' in pt, '3.11: 960 characters per second')
check(round(1e6 / 2400) == 417 and '417 µs' in pt, '3.11: 2400 bits per second = 417 µs per bit')
bits = '0' + ''.join(str((0x41 >> i) & 1) for i in range(8)) + '1'
cells = ''.join(re.findall(r'<span class="fc \w+">([01])<small>', h))
check(bits == '0100000101' and cells == bits, '3.11: frame of A at 8N1 = ' + bits)

# ---------- 3.12 ----------
h = page('p12-serial-transfer')
msg = 'HELLO MEERA'
s = sum(map(ord, msg)) % 256
check(s == 0xFE, '3.12: checksum of HELLO MEERA = 0xFE')
noisy = list(msg.encode())
noisy[2] ^= 1
check(chr(noisy[2]) == 'M' and noisy[2] == 0x4D, '3.12: noise turns byte 3 (L 0x4C) into M 0x4D')
check(sum(noisy) % 256 == 0xFF, '3.12: received checksum with noise = 0xFF')
lt = (len(msg) + 2) * 10 / 9600 * 1000
check(f'{lt:.2f}' == '13.54' and '13.54 ms' in text(h), '3.12: line time 13 x 10 / 9600 = 13.54 ms')
for args, pid, code in [(['test', msg], 'out-test', 0), (['test', msg, 'noise'], 'out-noise', 2)]:
    r = subprocess.run([tmp + '/serial_xfer'] + args, capture_output=True, text=True)
    m = re.search(r'<pre class="code" id="%s"><code>(.*?)</code></pre>' % pid, h, re.S)
    shown = text(m.group(1))
    real = re.sub(r'/dev/pts/\d+', '/dev/pts/N', r.stdout)
    shown_n = re.sub(r'/dev/pts/\d+', '/dev/pts/N', shown)
    check(r.returncode == code and real in shown_n and shown_n.endswith('echo $?\n%d' % code), '3.12: page shows the real output of ' + ' '.join(args) + ' (exit %d)' % code)

# ---------- 3.13 ----------
lan = ipaddress.ip_network('192.168.1.0/24')
srv = ipaddress.ip_network('192.168.2.0/24')
for a in ['192.168.1.10', '192.168.1.11', '192.168.1.1']:
    check(ipaddress.ip_address(a) in lan, '3.13: ' + a + ' in the shop network')
for a in ['192.168.2.10', '192.168.2.1']:
    check(ipaddress.ip_address(a) in srv, '3.13: ' + a + ' in the server network')
check(ipaddress.ip_address('192.168.2.99') in srv, '3.13: wrong DNS 192.168.2.99 is in the server network but unused')
check(128 - 1 == 127, '3.13: one router hop: TTL 128 becomes 127')
h = page('p13-network-commands')
check('TTL=127' in h and 'TTL=128' in h, '3.13: both TTLs on the page')

# ---------- 3.14 ----------
net = ipaddress.ip_interface('192.168.10.77/26').network
hosts = list(net.hosts())
check(str(net.network_address) == '192.168.10.64' and str(net.broadcast_address) == '192.168.10.127', '3.14: 192.168.10.77/26 network .64, broadcast .127')
check(str(hosts[0]) == '192.168.10.65' and str(hosts[-1]) == '192.168.10.126' and len(hosts) == 62, '3.14: first .65, last .126, 62 hosts')
check(str(net.netmask) == '255.255.255.192', '3.14: mask 255.255.255.192')
check(format(64, '08b')[2:] == '000000' and format(127, '08b')[2:] == '111111', '3.14: host bits of .64 all 0, of .127 all 1')
check(ipaddress.ip_address('192.168.10.64') in list(ipaddress.ip_network('192.168.10.0/24').hosts()), '3.14: .64 is a host address under /24, so no error is expected then')
r = subprocess.run([tmp + '/ip_details'], input='192.168.10.77/26\n', capture_output=True, text=True)
h = page('p14-ip-details')
run = h[h.index('id="s-run"'):h.index('id="s-check"')]
for line in r.stdout.split(': ', 1)[1].splitlines():
    check(html.escape(line, quote=False).replace('"', '\\"') in run or line in text(run), '3.14: Code::Blocks picture has the real line: ' + line)
r = subprocess.run([tmp + '/ip_details'], input='192.168.1.300\n', capture_output=True, text=True)
check('is not a valid IPv4 address (four numbers 0 to 255).' in r.stdout and 'is not a valid IPv4 address (four numbers 0 to 255).' in run, '3.14: bad-address error line matches')
print('All checks passed.')
