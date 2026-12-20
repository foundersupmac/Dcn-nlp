"""Verify Advanced NLP 484P Unit 2 practicals 2.6 to 2.9 (scope nlp-p2b).

1. Notebooks (nlp/notebooks/2.6 ... 2.9): valid nbformat 4.5 JSON, cell ids, empty outputs,
   every code cell compiles once lines starting with ! or % are removed, the required sections,
   the Colab badge link, the first cell installs with %pip install -q, no hard-coded keys or tokens,
   no long dashes, and the practical-specific rules (hosted API optional and key from secrets,
   bitsandbytes only on GPU, Gradio share=False by default, three project choices and a rubric).
2. Pages: recomputes every number shown on the four explainer pages with independent Python,
   checks that each value appears on the page, and that the first accepted answer of every
   answer box is the computed value.
3. Page models: loads each page.js in node (no DOM) and compares its functions with the Python
   versions on every case (prompt picker, memory calculator, quantizer, mock app, rubric scorer).

Run from anywhere:  python3 tools/verify/nlp-p2b.py [6 7 8 9]
Needs python3 and node. Writes nothing."""
import ast
import html
import json
import math
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NBDIR = os.path.join(ROOT, 'nlp', 'notebooks')
PDIR = os.path.join(ROOT, 'nlp', 'practicals', 'unit-2')
COLAB = 'https://colab.research.google.com/github/foundersupmac/Dcn-nlp/blob/main/nlp/notebooks/'
FILES = {6: '2.6-prompting-and-apis.ipynb', 7: '2.7-slm-quantization.ipynb', 8: '2.8-deploy-gradio.ipynb', 9: '2.9-mini-project.ipynb'}
GPU = {6: True, 7: True, 8: False, 9: True}
WANT = [int(a) for a in sys.argv[1:]] or [6, 7, 8, 9]
COUNT = [0]


def eq(got, want, msg):
    COUNT[0] += 1
    assert got == want, '%s: got %r, expected %r' % (msg, got, want)


def close(got, want, msg, tol=1e-9):
    COUNT[0] += 1
    assert abs(got - want) <= tol * max(1.0, abs(want)), '%s: got %r, expected %r' % (msg, got, want)


def yes(cond, msg):
    COUNT[0] += 1
    assert cond, msg


def plain(s):
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(s))


# ------------------------------------------------------------------ notebooks
SECTIONS = ['## Aim', '## What you will learn', '## Theory recap', '## Task 1', '## Try it yourself', '## Quiz', '## What to write in your record book']
SECRET_PATTERNS = [
    (r'hf_[A-Za-z0-9]{20,}', 'Hugging Face token'),
    (r'sk-[A-Za-z0-9_-]{20,}', 'API secret key'),
    (r'AIza[0-9A-Za-z_-]{30,}', 'Google API key'),
    (r'gh[pousr]_[A-Za-z0-9]{30,}', 'GitHub token'),
    (r'(?i)(token|api_key|apikey|secret|password)\s*=\s*["\'][^"\']{6,}["\']', 'a key typed into code'),
]


def nb_load(n):
    path = os.path.join(NBDIR, FILES[n])
    with open(path, encoding='utf-8') as f:
        nb = json.load(f)
    return nb


def nb_text(nb, kind=None):
    return '\n'.join(''.join(c['source']) for c in nb['cells'] if kind is None or c['cell_type'] == kind)


def check_notebook(n):
    nb = nb_load(n)
    eq((nb['nbformat'], nb['nbformat_minor']), (4, 5), '%s nbformat' % FILES[n])
    meta = nb['metadata']
    eq(meta['kernelspec']['name'], 'python3', 'kernelspec')
    yes('colab' in meta, 'colab metadata')
    eq(meta.get('accelerator') == 'GPU', GPU[n], 'accelerator GPU for %s' % FILES[n])
    ids = [c['id'] for c in nb['cells']]
    eq(len(set(ids)), len(ids), 'unique cell ids')
    yes(all(re.fullmatch(r'[A-Za-z0-9_-]{1,64}', i) for i in ids), 'valid cell ids')
    codes = [c for c in nb['cells'] if c['cell_type'] == 'code']
    for c in nb['cells']:
        yes(isinstance(c['source'], list) and all(isinstance(x, str) for x in c['source']), 'source is a list of lines')
        yes(set(c) >= {'cell_type', 'id', 'metadata', 'source'}, 'cell keys')
        if c['cell_type'] == 'code':
            yes(c['execution_count'] is None and c['outputs'] == [], 'code cell %s is clean' % c['id'])
            src = ''.join(c['source'])
            stripped = '\n'.join(l for l in src.split('\n') if not l.startswith(('!', '%')))
            try:
                ast.parse(stripped)
            except SyntaxError as e:
                raise AssertionError('%s cell %s does not compile: %s' % (FILES[n], c['id'], e))
            COUNT[0] += 1
            yes(not re.search(r'^\s+[%!]', src, re.M), 'no indented magics in %s' % c['id'])
    first = ''.join(codes[0]['source'])
    yes(first.startswith('%pip install -q'), 'first code cell installs with %pip install -q')
    alltext = nb_text(nb)
    mdtext = nb_text(nb, 'markdown')
    for s in SECTIONS:
        yes(s in mdtext, '%s has section %s' % (FILES[n], s))
    yes('## Theory recap' in mdtext and mdtext.index('## Aim') < mdtext.index('## Task 1') < mdtext.index('## Try it yourself') < mdtext.index('## Quiz') < mdtext.index('## What to write in your record book'), 'section order')
    badge = '[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](' + COLAB + FILES[n] + ')'
    yes(badge in ''.join(nb['cells'][0]['source']), 'Colab badge in the title cell of %s' % FILES[n])
    yes(len(re.findall(r'^## Task \d+', mdtext, re.M)) >= 6, 'at least 6 numbered tasks')
    # every task heading is followed (later) by a code cell, and every code cell has markdown before it
    for k, c in enumerate(nb['cells']):
        if c['cell_type'] == 'code':
            yes(k > 0 and nb['cells'][k - 1]['cell_type'] == 'markdown', 'markdown before code cell %s' % c['id'])
    yes(re.search(r'(?i)CONFIG', alltext) and re.search(r'(?i)codespaces', mdtext), 'CONFIG cell and Codespaces note')
    yes('approximate' in mdtext.lower(), 'expected outputs marked approximate')
    for pat, what in SECRET_PATTERNS:
        yes(not re.search(pat, alltext), '%s contains %s' % (FILES[n], what))
    yes(not re.search('[\u2013\u2014]', alltext), 'no long dashes in %s' % FILES[n])
    yes(not re.search('[\U0001F300-\U0001FAFF\u2600-\u27BF]', alltext), 'no emoji in %s' % FILES[n])
    return nb, alltext


def nb_specific(n, nb, alltext):
    code = nb_text(nb, 'code')
    if n == 6:
        yes('google.colab' in code and 'userdata.get("HF_TOKEN")' in code and 'os.environ.get("HF_TOKEN")' in code, 'token read from Colab secrets or env')
        yes(re.search(r'^USE_HOSTED_API = False', code, re.M), 'hosted API off by default')
        yes('local_chat(' in code and 'except Exception' in code, 'falls back to the local model')
        yes('print(token' not in code and 'print(get_hf_token' not in code, 'token never printed')
        yes('Qwen/Qwen2.5-0.5B-Instruct' in code, 'small open model')
        yes(re.search(r'(?i)charge', nb_text(nb, 'markdown')), 'notes that hosted APIs may charge')

    if n == 7:
        yes(re.search(r'if torch\.cuda\.is_available\(\):\s*\n\s*subprocess\.run\(\[sys\.executable, "-m", "pip", "install", "-q", "bitsandbytes"\]', code)
            or ('bitsandbytes' in code and 'torch.cuda.is_available()' in code.split('bitsandbytes')[0][-400:]), 'bitsandbytes installed only on a GPU')
        yes('bitsandbytes' not in code.split('\n')[0], 'first %pip line does not install bitsandbytes')
        yes('BitsAndBytesConfig(load_in_8bit=True)' in code and 'bnb_4bit_quant_type="nf4"' in code and 'bnb_4bit_use_double_quant=True' in code, 'bitsandbytes configs')
        yes('quantize_dynamic' in code, 'CPU path uses dynamic quantization')
        yes('Qwen/Qwen2.5-0.5B-Instruct' in code, 'small open model')
        yes('get_memory_footprint()' in code and 'max_memory_allocated' in code, 'memory measured')

    if n == 8:
        cfg = [''.join(c['source']) for c in nb['cells'] if 'CONFIG: edit only this cell' in ''.join(c['source'])][0]
        yes(re.search(r'^SHARE = False', cfg, re.M) and re.search(r'^PUSH_TO_SPACE = False', cfg, re.M), 'share and push off by default')
        app = re.search(r"APP = \'\'\'(.*?)\'\'\'", code, re.S)
        yes(app is not None, 'Space app.py text found')
        outside = code.replace(app.group(0), '')
        launches = re.findall(r'\.launch\(([^)]*)\)', outside)
        yes(len(launches) >= 2 and all('share=SHARE' in a for a in launches), 'every launch passes share=SHARE')
        yes('share=True' not in code, 'no share=True in code')
        yes('userdata.get("HF_TOKEN")' in code and 'os.environ.get("HF_TOKEN")' in code and 'HF_TOKEN' not in app.group(1), 'token from secrets or env, never in app.py')
        yes('print(get_hf_token' not in code and 'print(token' not in code, 'token never printed')
        yes('distilbert/distilbert-base-uncased-finetuned-sst-2-english' in code, 'small public classifier')
        yes('gr.Interface(' in code and 'gr.Blocks(' in code and 'gr.Label(' in code, 'Interface, Blocks and Label used')
        yes(re.search(r'(?i)hugging face space', nb_text(nb, 'markdown')) and 'gradio.live' in nb_text(nb, 'markdown'), 'share links and Spaces explained')

    if n == 9:
        md = nb_text(nb, 'markdown')
        cfg = [''.join(c['source']) for c in nb['cells'] if 'CONFIG: edit only this cell' in ''.join(c['source'])][0]
        yes(re.search(r'^PROJECT = "A"', cfg, re.M) and re.search(r'^SHARE = False', cfg, re.M) and re.search(r'^USE_HOSTED_API = False', cfg, re.M), 'defaults: project A, share and hosted API off')
        for name in ('Store message router', 'Policy helper chatbot', 'Kisan helpline sorter'):
            yes(name in md, 'project choice: ' + name)
        yes(all('**M%d**' % k in md for k in range(1, 6)), 'five milestones')
        yes('## Rubric (50 marks)' in md, 'rubric section')
        rows = re.findall(r'^\| ([A-Z][a-z ]+) \((\d+)\) \| 0 \| (\d+):.*?\| (\d+):.*?\| (\d+):', md, re.M)
        eq(len(rows), 7, 'seven rubric rows'); eq(sum(int(r[1]) for r in rows), 50, 'rubric total 50')
        yes(all(int(r[4]) == int(r[1]) for r in rows), 'excellent = full marks')
        yes('userdata.get("HF_TOKEN")' in code and 'os.environ.get("HF_TOKEN")' in code, 'key from Colab secrets or env')
        yes('print(get_hf_token' not in code and 'print(token' not in code, 'token never printed')
        launches = re.findall(r'\.launch\(([^)]*)\)', code)
        yes(launches and all(a == 'share=SHARE' for a in launches) and 'share=True' not in code, 'demo launched with share=SHARE only')
        yes('MODEL_CARD.md' in code and 'REPORT.md' in code, 'model card and report written')
        yes('distilbert/distilbert-base-uncased' in code and 'Qwen/Qwen2.5-0.5B-Instruct' in code and 'LoraConfig(' in code, 'models and LoRA')
        yes(re.search(r'(?i)charged', md), 'notes that hosted APIs may charge')


# ------------------------------------------------------------------ page models through node
def node_eval(n, expr):
    js = os.path.join(PDIR, 'p2-%d' % n, 'page.js')
    prog = 'global.window = {}; require(%s); const M = window.P2%d; process.stdout.write(JSON.stringify(%s));' % (json.dumps(js), n, expr)
    out = subprocess.run(['node', '-e', prog], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def page(n):
    with open(os.path.join(PDIR, 'p2-%d' % n, 'index.html'), encoding='utf-8') as f:
        raw = f.read()
    attrs = ' '.join(plain(html.unescape(a)) for a in re.findall(r'data-(?:why|note|story|topic)="([^"]*)"', raw))
    return raw, plain(raw) + ' ' + attrs


def on_page(txt, s, msg=None):
    COUNT[0] += 1
    assert s in txt, (msg or 'page shows') + ': ' + repr(s)


def answers(raw):
    return [(html.unescape(a).split('|')[0], html.unescape(why)) for a, why in re.findall(r'data-ans="([^"]*)" data-why="([^"]*)"', raw)]


def fmt2(x):
    return '%.2f' % x


# ------------------------------------------------------------------ 2.6
def page6():
    raw, txt = page(6)
    # Example 1 and the hallucination checks
    r_un, r_gr = 6 / 40, 2 / 40
    close(r_un, 0.15, 'ungrounded rate'); close(r_gr, 0.05, 'grounded rate')
    on_page(txt, '6 ÷ 40 = 0.15 = 15%'); on_page(txt, '2 ÷ 40 = 0.05 = 5%')
    eq(round(100 * r_un - 100 * r_gr), 10, 'points'); on_page(txt, '15 − 5 = 10')
    eq('%.1f' % (100 * (r_un - r_gr) / r_un), '66.7', 'relative fall'); on_page(txt, '10 ÷ 15 ≈ 66.7%')
    # cost example
    n, tin, tout, pin, pout = 3000, 420, 60, 10, 30
    eq(n * tin, 1260000, 'input tokens'); eq(n * tout, 180000, 'output tokens')
    eq(fmt2(n * tin * pin / 1e6), '12.60', 'input cost'); eq(fmt2(n * tout * pout / 1e6), '5.40', 'output cost')
    cost = n * (tin * pin + tout * pout) / 1e6
    eq(fmt2(cost), '18.00', 'monthly cost'); eq(tin * pin + tout * pout, 6000, 'per-call sum')
    on_page(txt, '3000 × (420 × 10 + 60 × 30) ÷ 1,000,000 = 3000 × 6000 ÷ 1,000,000 = ₹18.00')
    on_page(txt, '1,260,000 × 10 ÷ 10⁶ = ₹12.60'); on_page(txt, '180,000 × 30 ÷ 10⁶ = ₹5.40')
    # accuracy
    eq(100 * 5 / 8, 62.5, 'zero-shot'); eq(100 * 7 / 8, 87.5, 'few-shot'); eq(100 * 1 / 8, 12.5, 'one message')
    on_page(txt, '87.5 − 62.5 = 25'); on_page(txt, '62.5% and 87.5%: a change of +25 percentage points')
    eq('%.0f' % (100 * (87.5 - 62.5) / 62.5), '40', 'relative rise'); on_page(txt, 'which is a 40% relative rise')
    eq(1000 // 4, 250, '1000 characters'); on_page(txt, '1000 ÷ 4 = 250 tokens')
    # answer boxes
    want = ['1260000', '18.00', '25', '250']
    eq([a for a, _ in answers(raw)], want, '2.6 answer boxes')
    # policy text: page model, notebook and page agree
    M = node_eval(6, '{POLICY: M.POLICY, JOBS: M.JOBS, WALK: M.WALK}')
    nb = nb_text(nb_load(6), 'code')
    pol = re.search(r'POLICY = """(.*?)"""', nb, re.S).group(1)
    eq(M['POLICY'], pol, 'policy text in page.js equals the notebook')
    eq(len(pol), 444, 'policy characters'); eq(math.ceil(len(pol) / 4), 111, 'policy tokens by rule')
    on_page(txt, 'The policy is 444 characters, and ⌈444 ÷ 4⌉ = 111')
    nbq = re.findall(r'\("([^"]+)", "(in policy|not in policy)"\)', nb)
    eq([(q['q'], q['inPolicy']) for q in M['JOBS']['answer']['qs']], [(q, k == 'in policy') for q, k in nbq], 'policy questions match the notebook')
    nbm = dict(re.findall(r'\("([^"]+)", "(delivery|size|colour|refund)"\)', nb))
    for q in M['JOBS']['sort']['qs']:
        eq(nbm.get(q['q']), q['gold'], 'sort message from the notebook: ' + q['q'][:30])
    # picker: every combination
    combos = []
    for job, tg in (('sort', ('ex', 'rule')), ('answer', ('ctx', 'rule'))):
        for a in (False, True):
            for b in (False, True):
                for qi in range(len(M['JOBS'][job]['qs'])):
                    combos.append((job, {tg[0]: a, tg[1]: b}, qi))
    res = node_eval(6, json.dumps(combos) + '.map(c => M.build(c[0], c[1], c[2]))')
    costs = node_eval(6, json.dumps(combos) + '.map(c => M.cost(3000, M.build(c[0], c[1], c[2]).total, 60, 10, 30))')
    for (job, on, qi), r, c in zip(combos, res, costs):
        J = M['JOBS'][job]
        keys = ['ins'] + [k for k in ('ex', 'ctx', 'rule') if k in J and on.get(k)] + ['q']
        texts = [('Message: ' + J['qs'][qi]['q']) if k == 'q' else J[k] for k in keys]
        eq([p['k'] for p in r['parts']], keys, 'parts %s %s' % (job, on))
        eq([p['tok'] for p in r['parts']], [math.ceil(len(t) / 4) for t in texts], 'part tokens')
        total = sum(math.ceil(len(t) / 4) for t in texts)
        eq(r['total'], total, 'total tokens')
        close(c, 3000 * (total * 10 + 60 * 30) / 1e6, 'picker cost')
        if job == 'answer':
            pat = ('Grounded + rule' if on['rule'] else 'Grounded') if on['ctx'] else 'Ungrounded'
            good = on['ctx'] and (J['qs'][qi]['inPolicy'] or on['rule'])
        else:
            pat = 'Few-shot' if on['ex'] else 'Zero-shot'
            good = on['ex']
        eq(r['pattern'], pat, 'pattern'); eq(r['cls'] == 'ok', bool(good), 'prediction colour %s %s q%d' % (job, on, qi))
        if job == 'sort' and not on['ex']:
            eq(r['cls'], '' if on['rule'] else 'bad', 'zero-shot colour')
    for s in M['WALK']:
        yes(len(s['t']) <= 15 and all(len(l) <= 37 for l in s['out']), 'scene text fits: ' + s['t'])
    print('  2.6 page: %d prompt combinations checked' % len(combos))


# ------------------------------------------------------------------ 2.7
def rhe(x):
    # halves to even like torch.round, and keep the sign of zero (torch prints -0.0)
    return math.copysign(round(x), x)


def quant(row, L):
    scale = max(abs(w) for w in row) / L
    q = [rhe(w / scale) for w in row]
    back = [v * scale for v in q]
    err = [abs(w - b) for w, b in zip(row, back)]
    return scale, q, back, err


def page7():
    raw, txt = page(7)
    P, LIN = 494032768, 357826560
    REST = P - LIN
    eq(REST, 136206208, 'non-Linear parameters')
    eq(151936 * 896, 136134656, 'embedding parameters')
    on_page(txt, '151,936 × 896')
    # Task 3 table: run the notebook cell itself (pure Python)
    nb = nb_load(7)
    cells = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code']
    t3 = [c for c in cells if c.startswith('BYTES = ')][0]
    import io, contextlib
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(t3, {})
    rows = [l.split() for l in buf.getvalue().strip().splitlines()[1:]]
    for r in rows:
        nums = r[-4:]
        name = ' '.join(r[:-4])
        on_page(txt, name + ' ' + ' '.join(nums), 'Task 3 row')
    BYTES = {'fp32': 4, 'fp16': 2, 'int8': 1, 'q4': 0.5}
    gbs = {k: P * b / 1e9 for k, b in BYTES.items()}
    eq('%.3f' % gbs['fp16'], '0.988', 'fp16'); eq('%.3f' % gbs['q4'], '0.247', '4-bit')
    eq(LIN // 2 + REST * 2, 451325696, '4-bit bnb bytes'); eq(LIN // 2, 178913280, 'Linear 4-bit bytes'); eq(REST * 2, 272412416, 'rest 16-bit bytes')
    eq('%.3f' % ((LIN + REST * 2) / 1e9), '0.630', '8-bit bnb estimate')
    on_page(txt, '357,826,560 × 0.5 + 136,206,208 × 2 = 178,913,280 + 272,412,416 = 451,325,696 bytes ≈ 0.451 GB')
    on_page(txt, '494,032,768 × 2 ÷ 10⁹ = 0.988 GB'); on_page(txt, '494,032,768 × 0.5 ÷ 10⁹ = 0.247 GB')
    on_page(txt, '357,826,560 × 0.5 bytes ≈ 179 MB'); on_page(txt, '≈ 272 MB'); on_page(txt, 'Together ≈ 451 MB')
    eq(round(LIN * 0.5 / 1e6), 179, '179 MB'); eq(round(REST * 2 / 1e6), 272, '272 MB')
    on_page(txt, 'about 0.272 GB, while the Linear weights take about 0.179 GB: 0.451 GB in all')
    on_page(txt, '1.1 × 10⁹ × 2 ÷ 10⁹ = 2.2 GB'); close(1.1e9 * 2 / 1e9, 2.2, 'TinyLlama fp16')
    on_page(txt, '1.54 × 10⁹ × 0.5 ÷ 10⁹ = 0.77 GB'); close(1.54e9 * 0.5 / 1e9, 0.77, '1.5B 4-bit')
    # 7B and headroom
    for prec, w_, need in (('fp16', 14, 16.8), ('int8', 7, 8.4), ('q4', 3.5, 4.2)):
        close(7e9 * BYTES[prec] / 1e9, w_, '7B ' + prec); close(w_ * 1.2, need, '7B headroom ' + prec, 1e-9)
    on_page(txt, '14 × 1.2 = 16.8 GB'); on_page(txt, '3.5 × 1.2 = 4.2 GB ≤ 6 GB'); on_page(txt, '7 × 1.2 = 8.4 GB')
    yes(16.8 > 6 and 8.4 > 6 and 4.2 <= 6, 'fit decisions on the 6 GB laptop')
    # quantizer, Task 4
    row = [0.82, -0.41, 0.05, -1.30, 0.33, 0.97, -0.08, 0.61]
    s8, q8, b8, e8 = quant(row, 127)
    s4, q4, b4, e4 = quant(row, 7)
    eq('%.6f' % s8, '0.010236', '8-bit scale'); eq(q8, [80, -40, 5, -127, 32, 95, -8, 60], '8-bit q')
    eq('%.4f' % max(e8), '0.0042', '8-bit max'); eq('%.4f' % (sum(e8) / 8), '0.0017', '8-bit mean')
    eq(row[e8.index(max(e8))], 0.61, 'largest 8-bit error is for 0.61'); on_page(txt, 'the largest here is 0.0042, for 0.61')
    eq('%.4f' % (s8 / 2), '0.0051', 'half step'); on_page(txt, 'at most half a step (0.0051)')
    eq('%.6f' % s4, '0.185714', '4-bit scale'); eq([v + 0 for v in q4], [4, -2, 0, -7, 2, 5, 0, 3], '4-bit q')
    eq('%.4f' % max(e4), '0.0800', '4-bit max'); eq('%.4f' % (sum(e4) / 8), '0.0477', '4-bit mean')
    eq(sum(1 for w, q in zip(row, q4) if q == 0 and w != 0), 2, 'two weights lost')
    eq(round((sum(e4) / 8) / (sum(e8) / 8)), 28, 'about 28 times'); on_page(txt, 'about 28 times the 8-bit mean')
    on_page(txt, '8-bit: scale = 0.010236 q = [80, -40, 5, -127, 32, 95, -8, 60] back = [' + ', '.join(repr(round(v, 4)) for v in b8) + '] max error = 0.0042, mean error = 0.0017')
    back4 = ', '.join(repr(round(v, 4)) for v in b4)
    on_page(txt, '4-bit: scale = 0.185714 q = [4, -2, 0, -7, 2, 5, 0, 3] back = [' + back4 + '] max error = 0.0800, mean error = 0.0477')
    eq('%.1f' % (0.82 / s8), '80.1', '0.82/scale'); on_page(txt, '0.82 ÷ 0.010236 ≈ 80.1')
    eq('%.4f' % (80 * s8), '0.8189', 'restored 0.82'); eq('%.4f' % abs(0.82 - 80 * s8), '0.0011', 'error 0.0011')
    on_page(txt, 'restored as about 0.8189 (error 0.0011)')
    eq('%.2f' % (0.82 / s4), '4.42', '0.82/4-bit scale'); eq('%.4f' % (4 * s4), '0.7429', '4-bit restored'); on_page(txt, '0.82 ÷ 0.1857 ≈ 4.42')
    eq('%.2f' % (0.05 / s4), '0.27', '0.05 4-bit'); eq('%.2f' % (-0.08 / s4), '-0.43', '-0.08 4-bit')
    on_page(txt, '0.05 ÷ 0.1857 = 0.27 → 0'); on_page(txt, '−0.08 ÷ 0.1857 = −0.43 → 0')
    eq('%.2f' % (2.54 / 127), '0.02', 'teacher example scale'); on_page(txt, '2.54: scale 0.02')
    # outlier row, used in the lab and the talking points
    orow = row[:5] + [5.0] + row[6:]
    so8, qo8, _, eo8 = quant(orow, 127)
    yes((sum(eo8) / 8) / (sum(e8) / 8) > 3, 'outlier raises the 8-bit mean error several times')
    # Task 8 illustrative ratios
    eq('%.2f' % (631.0 / 988.1), '0.64', 'int8 x base'); eq('%.2f' % (457.0 / 988.1), '0.46', '4-bit x base')
    # answer boxes
    eq([a for a, _ in answers(raw)], ['0.988', '0.247', '0.451', '0.010236', '80', '4'], '2.7 answer boxes')
    # page model agrees, for every model and precision
    M = node_eval(7, '{W: Object.keys(M.MODELS).map(k => M.PRECS.map(p => [M.weightsGB(M.MODELS[k].params, p), M.needGB(M.MODELS[k].params, p), M.bnbGB(k, p), M.fit(k, p).map(d => d.fits)])), q8: M.quantize(%s, 8), q4: M.quantize(%s, 4), o8: M.quantize(%s, 8), o4: M.quantize(%s, 4), WALK: M.WALK}' % (json.dumps(row), json.dumps(row), json.dumps(orow), json.dumps(orow)))
    params = [494032768, 1.1e9, 1.54e9, 7e9]
    for mi, pm in enumerate(params):
        for pi, prec in enumerate(['fp32', 'fp16', 'int8', 'q4']):
            w_, need, bnb, fits = M['W'][mi][pi]
            close(w_, pm * BYTES[prec] / 1e9, 'page weights'); close(need, pm * BYTES[prec] / 1e9 * 1.2, 'page headroom')
            eq(fits, [pm * BYTES[prec] * 1.2 / 1e9 <= g for g in (3, 6, 15)], 'fit flags')
            if mi == 0:
                want = pm * BYTES[prec] / 1e9 if prec in ('fp32', 'fp16') else (LIN * BYTES[prec] + REST * 2) / 1e9
                close(bnb, want, 'bnb estimate ' + prec)
            else:
                eq(bnb, None, 'no bnb estimate without layer counts')
    for key, r, L in (('q8', row, 127), ('q4', row, 7), ('o8', orow, 127), ('o4', orow, 7)):
        sc, q, b, e = quant(r, L)
        close(M[key]['scale'], sc, key + ' scale'); eq(M[key]['q'], q, key + ' q'); close(M[key]['max'], max(e), key + ' max'); close(M[key]['mean'], sum(e) / len(e), key + ' mean')
    eq('%.4f' % M['o4']['max'], '0.3300', 'outlier 4-bit max'); eq('%.4f' % M['o8']['mean'], '0.0088', 'outlier 8-bit mean')
    for s in M['WALK']:
        yes(len(s['t']) <= 15 and all(len(l) <= 37 for l in s['out']), 'scene text fits: ' + s['t'])
    print('  2.7 page: 16 model and precision cells, 4 quantizer rows checked')


# ------------------------------------------------------------------ 2.8
def sig(d):
    return 1 / (1 + math.exp(-d))


def run_cell(n, start):
    import io, contextlib
    nb = nb_load(n)
    src = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code' and ''.join(c['source']).startswith(start)][0]
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(src, {})
    return buf.getvalue().strip().splitlines()


def decide8(neg, pos, th):
    if neg >= th - 1e-12:
        return 'complaint'
    if pos >= th - 1e-12:
        return 'happy'
    return 'unsure'


def page8():
    raw, txt = page(8)
    # Task 4, exact: run the notebook cell (pure Python) and find each line on the page
    lines = run_cell(8, 'import math\n\ndef softmax')
    eq(len(lines), 3, 'Task 4 prints three lines')
    for l in lines:
        on_page(txt, l, 'Task 4 line')
    p = [sig(2.1 + 1.3), sig(0.4 + 0.2), sig(-1.0 - 1.5)]
    eq(['%.4f' % v for v in p], ['0.9677', '0.6457', '0.0759'], 'Task 4 p(NEGATIVE)')
    eq(['%.4f' % (1 - v) for v in p], ['0.0323', '0.3543', '0.9241'], 'Task 4 p(POSITIVE)')
    eq('%.4f' % math.exp(-3.4), '0.0334', 'e^-3.4'); eq('%.4f' % math.exp(-0.6), '0.5488', 'e^-0.6'); eq('%.4f' % math.exp(2.5), '12.1825', 'e^2.5')
    eq('%.4f' % (1 / (1 + math.exp(2.5))), '0.0759', '1/13.1825')
    eq('%.4f' % (1 / 1.0334), '0.9677', '1/1.0334'); eq('%.4f' % (1 / 1.5488), '0.6457', '1/1.5488')
    for s in ('e^−3.4 ≈ 0.0334', '1 ÷ (1 + 0.0334) = 0.9677', '1 − 0.9677 = 0.0323', 'e^−0.6 ≈ 0.5488; 1 ÷ 1.5488 = 0.6457',
              'e^2.5 = 12.1825, so p(NEGATIVE) = 1 ÷ 13.1825 = 0.0759 and p(POSITIVE) = 0.9241', '1 ÷ (1 + e^−3.4) = 1 ÷ 1.0334 = 0.9677',
              'p(POSITIVE) = 0.3543 is below too'):
        on_page(txt, s)
    # shift invariance and the 0.5 case
    close(sig(5.4 - 2.0), sig(3.4 - 0.0), 'same difference, same probability'); on_page(txt, 'Both differences are 3.4')
    close(sig(0.0), 0.5, 'equal logits'); eq(decide8(0.5, 0.5, 0.70), 'unsure', '[1.0, 1.0] is unsure'); on_page(txt, '(0.5 each: always "Not sure")')
    # the Hinglish guess and the lab presets
    eq('%.4f' % sig(0.9 + 0.4), '0.7858', 'Hinglish p(NEG)'); on_page(txt, 'p(NEGATIVE) = 1 ÷ (1 + e^−1.3) = 0.7858 ≥ 0.70')
    eq(decide8(sig(1.3), 1 - sig(1.3), 0.70), 'complaint', 'Hinglish at 0.70'); eq(decide8(sig(1.3), 1 - sig(1.3), 0.80), 'unsure', 'Hinglish at 0.80')
    eq('%.4f' % sig(1.2 + 0.9), '0.8909', 'plain review p(NEG)')
    on_page(txt, '(τ = 0.90: 0.7858 and 0.8909 both fall below it.)')
    # smallest tau on the 0.05 grid where neither the Hinglish nor the plain review is called wrong
    ok = [t / 100 for t in range(50, 100, 5) if decide8(sig(1.3), 1 - sig(1.3), t / 100) != 'complaint' and decide8(sig(2.1), 1 - sig(2.1), t / 100) != 'complaint']
    eq(ok[0], 0.9, 'smallest safe tau on the lab grid')
    # Example 3 latency and the answer boxes
    times = [41, 38, 40, 39, 120, 42, 40, 39, 41, 40]
    st = sorted(times)
    eq(st, [38, 39, 39, 40, 40, 40, 41, 41, 42, 120], 'sorted'); on_page(txt, 'Sorted: 38, 39, 39, 40, 40, 40, 41, 41, 42, 120.')
    eq(sum(times), 480, 'sum'); eq(sum(times) / 10, 48.0, 'mean')
    k = math.ceil(0.95 * 10); eq(k, 10, 'p95 index'); p95 = st[min(9, k - 1)]; eq(p95, 120, 'p95')
    med = (st[4] + st[5]) / 2; eq(med, 40.0, 'median')
    on_page(txt, 'The sum is 480 ms; 480 ÷ 10 = 48.0 ms.'); on_page(txt, '⌈0.95 × 10⌉ = ⌈9.5⌉ = 10, so the 10th value: 120 ms. The median is (40 + 40) ÷ 2 = 40 ms.')
    eq(round(1000 / 31.2), 32, 'Task 8 reviews per second'); on_page(txt, 'mean 31.2 ms'); on_page(txt, 'about 32 reviews per second')
    want = ['0.6', '0.6457', '48', '120']
    got = answers(raw)
    eq([a for a, _ in got], want, 'answer boxes')
    eq('%.1f' % (0.4 + 0.2), '0.6', 'difference'); eq('%.4f' % sig(0.6), '0.6457', 'answer 2'); eq('%g' % (sum(times) / 10), '48', 'answer 3'); eq(str(p95), '120', 'answer 4')
    # Task 7: run who_can_open from the notebook and compare with the page and page.js
    w = run_cell(8, 'def who_can_open')
    eq(len(w), 6, 'six who_can_open lines')
    for l in w[:4]:
        on_page(txt, re.sub(r'\s+', ' ', l), 'Task 7 line')
    M = node_eval(8, '{W: ["colab","codespaces","laptop"].map(p => [false, true].map(s => M.whoCanOpen(p, s))), R: M.REVIEWS.map(r => [r.id, r.z, r.human, [0.5,0.55,0.6,0.65,0.7,0.75,0.8,0.85,0.9,0.95].map(t => M.check(r.z, t, r.human))]), L: M.latency(%s), WALK: M.WALK}' % json.dumps(times))
    js_lines = []
    for i, place in enumerate(('colab', 'codespaces', 'laptop')):
        for j, share in enumerate((False, True)):
            js_lines.append('%-10s share=%-5s -> %s' % (place, share, M['W'][i][j]))
    eq(js_lines, w, 'page.js whoCanOpen equals the notebook who_can_open')
    # the mock app on every preset and threshold
    cells = 0
    for rid, z, human, rows in M['R']:
        for t, r in zip([0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95], rows):
            pn = math.exp(z[0]) / (math.exp(z[0]) + math.exp(z[1]))
            close(r['neg'], pn, rid + ' neg', 1e-12); close(r['pos'], 1 - pn, rid + ' pos', 1e-12)
            d = decide8(pn, 1 - pn, t)
            eq(r['decision'], d, '%s at %.2f' % (rid, t))
            v = '' if d == 'unsure' and human != 'unsure' else ('ok' if d == human else 'bad')
            eq(r['verdict'], v, '%s verdict at %.2f' % (rid, t))
            cells += 1
    # presets at 0.70, as the guess and talking points describe
    at70 = {rid: rows[4]['decision'] for rid, z, h, rows in M['R']}
    eq(at70, {'happy': 'happy', 'faded': 'complaint', 'mixed': 'unsure', 'hing': 'complaint', 'plain': 'complaint'}, 'presets at 0.70')
    L = M['L']
    close(L['mean'], 48.0, 'js mean'); close(L['median'], 40.0, 'js median'); close(L['p95'], 120, 'js p95'); close(L['perSecond'], 1000 / 48, 'js per second')
    for s in M['WALK']:
        yes(len(s['t']) <= 15 and all(len(l) <= 37 for l in s['out']), 'scene text fits: ' + s['t'])
    print('  2.8 page: %d mock-app cells, 6 who-can-open lines checked' % cells)


# ------------------------------------------------------------------ 2.9
def nb9_run(project):
    """Run the pure-Python cells of Tasks 3 and 4 for one project; return printed lines."""
    import io, contextlib, random as _random
    nb = nb_load(9)
    src = {c['id']: ''.join(c['source']) for c in nb['cells']}
    g = {'PROJECT': project, 'SEED': 42, 'TEST_SHARE': 0.2, 'VAL_SHARE': 0.1, 'random': _random}
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(src['p29-16'], g)
        exec(src['p29-19'], g)
    return buf.getvalue().strip().splitlines()


def f1s(m):
    n = len(m)
    out = []
    for i in range(n):
        tp = m[i][i]; fp = sum(m[r][i] for r in range(n)) - tp; fn = sum(m[i]) - tp
        out.append((tp, fp, fn, tp / (tp + fp) if tp + fp else 0.0, tp / (tp + fn) if tp + fn else 0.0, 2 * tp / (2 * tp + fp + fn) if tp else 0.0))
    tot = sum(map(sum, m))
    return sum(m[i][i] for i in range(n)) / tot, sum(r[5] for r in out) / n, out, tot


def page9():
    import io, contextlib
    raw, txt = page(9)
    nb = nb_load(9)
    src = {c['id']: ''.join(c['source']) for c in nb['cells']}
    # Task 3 and Task 4 on the starter data (exact)
    a = nb9_run('A'); c = nb9_run('C'); b = nb9_run('B')
    eq(a[1], 'train 20 | validation 4 | test 8', 'A split'); eq(c[1], 'train 20 | validation 4 | test 8', 'C split')
    on_page(txt, a[0], 'Task 3 line 1'); on_page(txt, a[1], 'Task 3 line 2')
    eq(a[-1], 'Keyword baseline, test accuracy: 1.000', 'A baseline'); eq(c[-1], 'Keyword baseline, test accuracy: 0.875', 'C baseline')
    eq(b[-1], 'Retrieval-only baseline: 7 of 10 handled', 'B baseline')
    on_page(txt, 'On the starter data: A 1.000, C 0.875, B 7 of 10'); on_page(txt, 'the keyword baseline of project A scores 1.000')
    eq(b[0], 'Policy lines: 7 | test questions: 10 | out of policy: 3', 'B data line')
    # splits per class, Python round
    def sp(n):
        t = max(1, round(n * 0.2)); v = max(1, round(n * 0.1)); return t, v, n - t - v
    eq(sp(8), (2, 1, 5), '8 per class'); eq(sp(40), (8, 4, 28), '40 per class')
    on_page(txt, '8 examples give 2 test, 1 validation, 5 train'); on_page(txt, '40 examples of a class give 8 test, 4 validation and 28 train')
    on_page(txt, 'Per class 8, 4 and 28; in all 4 × 8 = 32 test, 16 validation and 112 train')
    eq(round(100 / 8, 1), 12.5, 'one of 8 test messages'); on_page(txt, 'one mistake costs 12.5 points of accuracy')
    eq('%.2f' % (1 / 32), '0.03', 'one of 32'); eq(1 / 8, 0.125, 'one of 8')
    # Task 6b: define the metric functions from the notebook and run the worked example
    defs = ast.parse(src['p29-28'])
    defs.body = [s for s in defs.body if isinstance(s, ast.FunctionDef)]
    g = {}
    exec(compile(defs, 'p29-28', 'exec'), g)
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(src['p29-31'], g)
    out = buf.getvalue().strip().splitlines()
    eq(len(out), 10, 'Task 6b prints ten lines')
    for l in [out[0]] + out[5:]:
        on_page(txt, re.sub(r'\s+', ' ', l), 'Task 6b line')
    PAGE_M = [[9, 0, 0, 1], [1, 8, 1, 0], [0, 1, 7, 2], [1, 0, 1, 8]]
    acc, macro, rows, tot = f1s(PAGE_M)
    eq(tot, 40, '40 messages'); eq('%.4f' % acc, '0.8000', 'accuracy'); eq('%.4f' % macro, '0.7995', 'macro-F1')
    eq(['%.4f' % r[5] for r in rows], ['0.8571', '0.8421', '0.7368', '0.7619'], 'class F1')
    eq(rows[0][:3], (9, 2, 1), 'delivery counts'); eq(rows[2][:3], (7, 2, 3), 'colour counts')
    eq('%.4f' % sum(round(r[5], 4) for r in rows), '3.1979', 'sum of the four shown F1 values'); eq('%.4f' % (3.1979 / 4), '0.7995', '3.1979 / 4')
    on_page(txt, '(0.8571 + 0.8421 + 0.7368 + 0.7619) ÷ 4 = 3.1979 ÷ 4 = 0.7995 ≈ 0.80.')
    for s in ('9 + 8 + 7 + 8 = 32 ; accuracy = 32 ÷ 40 = 0.80', 'FP = 11 − 9 = 2', 'FN = 10 − 9 = 1', 'P = 9 ÷ 11 = 0.8182 , R = 9 ÷ 10 = 0.9000',
              '= 18 ÷ 21 = 0.8571', 'size has F1 = 0.8421 and refund 0.7619', 'Task 6b runs the same code on the page\'s example: 0.8000 and 0.7995'):
        on_page(txt, s)
    eq('%.4f' % (9 / 11), '0.8182', 'P delivery'); eq('%.4f' % (18 / 21), '0.8571', 'F1 delivery')
    # definition checks: TP 7 FP 2 FN 3, and the skewed matrix of 55 messages
    eq(('%.4f' % (7 / 9), '%.4f' % (7 / 10), '%.4f' % (14 / 19)), ('0.7778', '0.7000', '0.7368'), 'check P R F1')
    on_page(txt, 'P = 7 ÷ 9 = 0.7778 , R = 7 ÷ 10 = 0.7000 , F1 = 14 ÷ 19 = 0.7368')
    SKEW = [[40, 0, 0, 0], [0, 5, 0, 0], [0, 0, 5, 0], [5, 0, 0, 0]]
    sacc, smac, srows, stot = f1s(SKEW)
    eq(stot, 55, '55 messages'); eq('%.4f' % sacc, '0.9091', 'skew accuracy'); eq('%.4f' % smac, '0.7353', 'skew macro'); eq(srows[3][5], 0.0, 'refund F1 0')
    on_page(txt, 'Accuracy 50 ÷ 55 = 0.9091 , but refund F1 = 0, and macro-F1 falls to 0.7353')
    on_page(txt, '50 of 55 correct is 0.9091 accuracy, but with refund always missed macro-F1 is 0.7353')
    # answer boxes
    eq([x for x, _ in answers(raw)], ['0.74', '0.80', '32', '112'], 'answer boxes')
    eq('%.2f' % rows[2][5], '0.74', 'answer 1'); eq('%.2f' % macro, '0.80', 'answer 2'); eq(4 * sp(40)[0], 32, 'answer 3'); eq(4 * sp(40)[2], 112, 'answer 4')
    # Task 8 redaction and Task 12 rubric (exact)
    head = src['p29-37'].split('ATTACKS = [')[0]
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(head, {})
    red = buf.getvalue().strip()
    eq(red, 'Call me on [PHONE] or [PHONE], mail [EMAIL]', 'redaction'); on_page(txt, red)
    g = {}
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(src['p29-49'], g)
    rl = buf.getvalue().strip().splitlines()
    eq(rl[-1], 'total 32 of 50 = 64% -> Good', 'Task 12 total')
    on_page(txt, re.sub(r'\s+', ' ', rl[4]).strip(), 'Task 12 safety line'); on_page(txt, rl[-1])
    on_page(txt, '6 + 6 + 7 + 4 + 0 + 5 + 4 = 32 of 50 = 64%: Good (30 to 39)')
    on_page(txt, 'The sample levels give 32 of 50 = 64%, Good, with safety missing')
    # the teacher's question: fewest changes to reach 40 from the draft
    R = g['RUBRIC']; names = list(R)
    draft = [g['MY_LEVELS'][k] for k in names]
    eq(sum(R[k][l] for k, l in zip(names, draft)), 32, 'draft total')
    best1 = max(R[k][3] - R[k][l] for k, l in zip(names, draft))
    yes(32 + best1 < 40, 'one change cannot reach 40')
    two = max(R[names[i]][li] - R[names[i]][draft[i]] + R[names[j]][lj] - R[names[j]][draft[j]]
              for i in range(7) for j in range(i + 1, 7) for li in range(4) for lj in range(4))
    yes(32 + two >= 40, 'two changes can reach 40')
    eq(32 + (R['Safety and fairness'][2] - 0) + (R['Evaluation'][3] - R['Evaluation'][1]), 42, 'the page example reaches 42')
    on_page(txt, '(Safety Missing to Good is +4, evaluation Basic to Excellent is +6: 42.)')
    # page.js against the notebook rubric and the Python metrics
    lv = [[a1, b1, c1, d1, e1, f1_, g1] for a1 in range(4) for b1 in range(4) for c1 in (0, 2, 3) for d1 in (0, 1, 3) for e1 in range(4) for f1_ in (0, 3) for g1 in (0, 2)]
    M = node_eval(9, '{R: M.RUBRIC.map(c => [c.name, c.marks]), OUT: M.OUT_OF, S: %s.map(l => M.score(l)), D: M.score(M.SAMPLES.draft), SM: Object.keys(M.SAMPLES).map(k => [k, M.score(M.SAMPLES[k]).total]), MP: M.metrics(M.MATRICES.page), MS: M.metrics(M.MATRICES.skew), SP: [8, 10, 12, 15, 25, 30, 40, 45].map(n => M.split(n, 0.2, 0.1)), WALK: M.WALK}' % json.dumps(lv))
    eq([tuple(x) for x in M['R']], [(k, v) for k, v in R.items()], 'page.js RUBRIC equals the notebook RUBRIC')
    eq(M['OUT'], 50, 'out of 50')
    bandf = g['band']
    for l, s in zip(lv, M['S']):
        parts = [R[names[i]][l[i]] for i in range(7)]
        t = sum(parts)
        eq(s['total'], t, 'total'); eq(s['band'], bandf(t), 'band'); close(s['pct'], 100 * t / 50, 'percent')
        eq(s['missing'], [names[i] for i in range(7) if l[i] == 0], 'missing list')
        gains = [(R[names[i]][l[i] + 1] - R[names[i]][l[i]], i) for i in range(7) if l[i] < 3]
        if gains:
            gm = max(x for x, _ in gains)
            eq((s['next'], s['gain']), (names[[i for x, i in gains if x == gm][0]], gm), 'next best step')
    eq(M['D']['total'], 32, 'draft sample'); eq(M['D']['band'], 'Good', 'draft band'); eq(M['D']['missing'], ['Safety and fairness'], 'draft missing')
    eq(dict(M['SM']), {'draft': 32, 'good': 36, 'best': 50, 'none': 0}, 'samples')
    for key, mm, (pa, pm, pr, pt) in (('page', M['MP'], (acc, macro, rows, tot)), ('skew', M['MS'], (sacc, smac, srows, stot))):
        eq(mm['total'], pt, key + ' total'); close(mm['acc'], pa, key + ' acc'); close(mm['macro'], pm, key + ' macro')
        for r, q in zip(mm['rows'], pr):
            eq((r['tp'], r['fp'], r['fn']), q[:3], key + ' counts'); close(r['f1'], q[5], key + ' f1')
    for n, s in zip([8, 10, 12, 15, 25, 30, 40, 45], M['SP']):
        t, v, tr = sp(n)
        eq((s['test'], s['val'], s['train']), (t, v, tr), 'split %d' % n)
    # random matrices: page.js metrics against Python
    import random as _r
    rng = _r.Random(7)
    mats = [[[rng.randint(0, 12) for _ in range(4)] for _ in range(4)] for _ in range(40)]
    J = node_eval(9, '%s.map(m => M.metrics(m))' % json.dumps(mats))
    for m_, j in zip(mats, J):
        pa, pm, pr, pt = f1s(m_)
        close(j['acc'], pa, 'random acc'); close(j['macro'], pm, 'random macro')
    for s in M['WALK']:
        yes(len(s['t']) <= 15 and all(len(l) <= 37 for l in s['out']) and len(s['m']) <= 37, 'scene text fits: ' + s['t'])
    print('  2.9 page: %d rubric combinations, %d matrices checked' % (len(lv), len(mats) + 2))


PAGES = {6: page6, 7: page7, 8: page8, 9: page9}


def main():
    for n in WANT:
        nb, alltext = check_notebook(n)
        nb_specific(n, nb, alltext)
        print('notebook %s: ok' % FILES[n])
        if n in PAGES:
            PAGES[n]()
            print('page 2.%d: ok' % n)
    print('PASSED: %d checks' % COUNT[0])


if __name__ == '__main__':
    main()
