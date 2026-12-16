"""Independent check of every CRC number used on the CRC practical page.
Uses integer GF(2) polynomial division (a different method from the
step-by-step string division in crc-core.js and crc.c), then compares
all three implementations on fixed and random cases.
Run: python3 tools/verify_crc.py"""
import json, random, subprocess, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, "dcn", "practicals", "unit-3", "p04-crc")

def gf2_mod(a: int, g: int) -> int:
    gl = g.bit_length()
    while a.bit_length() >= gl:
        a ^= g << (a.bit_length() - gl)
    return a

def crc(data: str, gen: str) -> str:
    r = len(gen) - 1
    rem = gf2_mod(int(data, 2) << r, int(gen, 2))
    return format(rem, "0{}b".format(r))

def syndrome(word: str, gen: str) -> str:
    r = len(gen) - 1
    return format(gf2_mod(int(word, 2), int(gen, 2)), "0{}b".format(r))

# Worked examples printed on the page: (data, generator, expected remainder)
PAGE = [
    ("1001", "1011", "110"),            # Forouzan 5e worked example
    ("1101011011", "10011", "1110"),    # Tanenbaum (x^4 + x + 1) worked example
    ("100100", "1101", "001"),          # trace question 1
    ("110101", "101", "11"),            # trace question 2
    ("10110", "1001", "100"),           # trace question 3 / exam numerical
    ("11010011101100", "1011", "100"),  # exam 6-mark numerical
]
ok = True
for d, g, exp in PAGE:
    got = crc(d, g)
    flag = "OK " if got == exp else "BAD"
    ok &= got == exp
    print(f"{flag} data={d} gen={g} remainder={got} (page says {exp}) codeword={d+got}")

# receiver checks shown on the page
RECV = [("1001110", "1011", True), ("1000110", "1011", False), ("1001111", "1011", False)]
for w, g, accept in RECV:
    s = syndrome(w, g)
    good = (s.strip("0") == "") == accept
    ok &= good
    print(f"{'OK ' if good else 'BAD'} receive {w} / {g} -> syndrome {s} ({'accept' if accept else 'discard'})")

# standard generators: hex form <-> polynomial shown on the page
STD = {"CRC-8": (0x07, 8), "CRC-10": (0x233, 10), "CRC-16-CCITT": (0x1021, 16), "CRC-32": (0x04C11DB7, 32)}
for name, (h, deg) in STD.items():
    powers = [deg] + [p for p in range(deg - 1, -1, -1) if (h >> p) & 1]
    print(f"    {name}: " + " + ".join("1" if p == 0 else "x" if p == 1 else f"x^{p}" for p in powers))

# cross-check JS (Node) and C on random cases
cases = []
random.seed(422)
for _ in range(300):
    g = "1" + "".join(random.choice("01") for _ in range(random.randint(1, 8)))
    d = "".join(random.choice("01") for _ in range(random.randint(1, 24)))
    cases.append((d, g))
cases += [(d, g) for d, g, _ in PAGE]

js = subprocess.run(["node", "-e", f"""
const C=require({json.dumps(os.path.join(P,'crc-core.js'))});
const cases={json.dumps(cases)};
console.log(JSON.stringify(cases.map(([d,g])=>{{const e=C.encode(d,g);return [e.remainder,C.check(e.codeword,g).ok, e.steps.length];}})));
"""], capture_output=True, text=True, check=True)
jsres = json.loads(js.stdout)
bad_js = [(c, r) for c, r in zip(cases, jsres) if r[0] != crc(*c) or not r[1] or r[2] != len(c[0])]
print(f"JS  : {len(cases)} cases, {len(bad_js)} mismatches")
ok &= not bad_js

exe = "/tmp/crc_test_bin"
subprocess.run(["gcc", "-Wall", "-Wextra", "-o", exe, os.path.join(P, "crc.c")], check=True)
bad_c = 0
for d, g in cases:
    out = subprocess.run([exe, d, g], capture_output=True, text=True).stdout
    line = [l for l in out.splitlines() if l.startswith("Remainder")][0]
    if line.split(":")[1].strip() != crc(d, g) or "Dataword accepted" not in out:
        bad_c += 1
print(f"C   : {len(cases)} cases, {bad_c} mismatches")
ok &= bad_c == 0
for w, g, accept in RECV:
    out = subprocess.run([exe, w[:len(w)-len(g)+1], g, w], capture_output=True, text=True).stdout
    good = ("Dataword accepted" in out) == accept
    ok &= good
    print(f"{'OK ' if good else 'BAD'} C receiver on {w}")
print("ALL CHECKS PASSED" if ok else "SOME CHECKS FAILED")
sys.exit(0 if ok else 1)
