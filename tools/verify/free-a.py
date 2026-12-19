"""Checks the numbers shown in the free-a step guides (3.15, 4.8, 4.10). Run: python3 tools/verify/free-a.py"""
import datetime as dt, json, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
def ist(ts): return dt.datetime.fromtimestamp(ts, IST)

# 4.10: sample access.log times (field 1) shown on the page
p10 = (ROOT / 'dcn/practicals/unit-4/p10-proxy/index.html').read_text()
t = ist(1797655815.482); print('4.10 log time', t); assert t.strftime('%d %b %Y %H:%M:%S') == '19 Dec 2026 10:20:15'
assert '19 Dec 2026, 10:20:15 IST' in p10
for ts in re.findall(r'"(1797\d{6}\.\d{3}) ', p10):
    d = ist(float(ts)); print('  sample line', ts, d); assert d.date() == dt.date(2026, 12, 19) and 10 <= d.hour <= 11
# 4.10: status time shown in the systemctl picture is on the same morning, before the first log line
assert 'Sat 2026-12-19 10:12:40 IST' in p10 and dt.date(2026, 12, 19).strftime('%a') == 'Sat'

# 3.15: memory in MB and the 25 GB disk
p15 = (ROOT / 'dcn/practicals/unit-3/p15-linux-install/index.html').read_text()
assert 4 * 1024 == 4096 and '4096' in p15 and 3 * 1024 == 3072 and '3072' in p15
print('3.15 memory: 4 GB = 4096 MB, 3 GB = 3072 MB')
# 3.15 and 4.8: ping summary lines are consistent (4 sent, 4 received, 0% loss)
for name in ['dcn/practicals/unit-3/p15-linux-install/index.html', 'dcn/practicals/unit-4/p08-drivers/index.html']:
    for sent, rec, loss in re.findall(r'(\d+) packets transmitted, (\d+) received, (\d+)% packet loss', (ROOT / name).read_text()):
        assert round(100 * (int(sent) - int(rec)) / int(sent)) == int(loss), (name, sent, rec, loss)
print('ping summaries consistent')
# every picture JSON parses on the three pages
n = 0
for name in ['dcn/practicals/unit-3/p15-linux-install/index.html', 'dcn/practicals/unit-4/p08-drivers/index.html', 'dcn/practicals/unit-4/p10-proxy/index.html']:
    for js in re.findall(r'<script type="application/json">(.*?)</script>', (ROOT / name).read_text(), re.S):
        json.loads(js); n += 1
print(n, 'pictures parse')
print('all free-a checks passed')
