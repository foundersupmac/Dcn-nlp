"""Checks the numbers written in the new step guides of 3.16 and 4.13 (scope free-b).
The 4.13 picture tables are also checked against the page's own capture in tests/free-b.test.js."""
import re
R = '/mnt/project-files/teaching/site/dcn-nlp-teaching/'
p413 = open(R + 'dcn/practicals/unit-4/p13-wireshark-monitoring/index.html').read()
p316 = open(R + 'dcn/practicals/unit-3/p16-wireshark/index.html').read()
def case(name, got, want, page, text):
    print(f'{name}: {got} (page says {want})')
    assert got == want, name
    assert text in page, 'not on page: ' + text
case('top talker share', f'{100 * 5672 / 9246:.1f}%', '61.3%', p413, '5672 ÷ 9246 × 100 = <b>61.3%</b>')
case('retransmission rate', f'{100 * 3 / 600:.1f}%', '0.5%', p413, '3 ÷ 600 × 100 = 0.5%')
case('dns.time first answer', f'{0.431 - 0.412:.3f}', '0.019', p413, '0.431 − 0.412 = 0.019 s')
for name, k, pct in [('TCP', 23, '53.5'), ('IPv4', 39, '90.7'), ('ARP', 4, '9.3'), ('UDP', 6, '14.0'), ('TLS', 7, '16.3'), ('HTTP', 2, '4.7'), ('ICMP', 10, '23.3')]:
    case('hierarchy ' + name, f'{100 * k / 43:.1f}', pct, p413, f'{pct}%   {k}')
io = [14, 4, 2, 2, 2, 7, 3, 2, 1, 6]
case('I/O total = 43 frames', sum(io), 43, p413, 'Packets per 1 s:  ' + '  '.join(map(str, io)))
# endpoints: Counter1 sent 22 and received 17 = 39; the other three hosts add up to 39 and 9024 bytes
case('endpoint packets', 13 + 18 + 8, 39, p413, '192.168.10.11 · 39 · 9024 · 22 · 17')
case('endpoint bytes', 5672 + 2708 + 644, 9024, p413, '203.0.113.50 · 13 · 5672 · 5 · 8')
case('192.168.1.1 in hex', ' '.join(f'{int(x):02x}' for x in '192.168.1.1'.split('.')), 'c0 a8 01 01', p316, '192.168.1.1 is c0 a8 01 01')
case('0.1 s in ms', round(0.1 * 1000), 100, p413, 'slower than 100 ms')
print('all free-b checks passed')
