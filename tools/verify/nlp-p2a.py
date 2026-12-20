"""Verify Advanced NLP 484P Unit 2 practicals 2.1 to 2.5 (scope nlp-p2a).

1. Notebooks: valid JSON in nbformat 4.5 layout, unique cell ids, empty outputs, every code cell compiles
   (after removing lines that start with ! or %), the required sections are present, the first code cell
   installs with %pip install -q, the Colab badge points at the right file, no token is written in the file.
2. Numbers: recomputes every number shown on the pages (split sizes, pad counts, cleaning result,
   parameter counts, LoRA counts, memory, metrics, BLEU, ROUGE, perplexity, schedules) with independent
   Python and checks that the value appears on the page; checks that the first accepted answer of each
   answer box equals the Python value.
3. Loads each page.js in node (module mode) and compares its model functions with Python on many cases.
4. Checks that each page is well formed (every non-void tag closed, one h1) and that the viva file has the
   same questions as the page.

Run from anywhere:  python3 tools/verify/nlp-p2a.py [2.1 2.2 ...]
Needs python3 and node. Writes only to a temporary folder in /tmp."""
import ast
import html
import json
import math
import os
import re
import subprocess
import sys
import tempfile
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NBDIR = os.path.join(ROOT, 'nlp', 'notebooks')
PDIR = os.path.join(ROOT, 'nlp', 'practicals', 'unit-2')
COLAB = 'https://colab.research.google.com/github/foundersupmac/Dcn-nlp/blob/main/nlp/notebooks/'
NB = {'2.1': '2.1-dataset-prep.ipynb', '2.2': '2.2-trainer-finetune.ipynb', '2.3': '2.3-evaluation-metrics.ipynb',
      '2.4': '2.4-lora-peft.ipynb', '2.5': '2.5-full-vs-peft.ipynb'}
GPU = {'2.2', '2.4', '2.5'}
WANT = sys.argv[1:] or sorted(NB)
COUNT = [0]


def eq(got, want, msg):
    COUNT[0] += 1
    assert got == want, '%s: got %r, expected %r' % (msg, got, want)


def close(got, want, msg, tol=1e-9):
    COUNT[0] += 1
    assert abs(got - want) <= tol * max(1.0, abs(want)), '%s: got %r, expected %r' % (msg, got, want)


def comma(n):
    return '{:,}'.format(n)


def page_text(num):
    with open(os.path.join(PDIR, 'p' + num.replace('.', '-'), 'index.html'), encoding='utf-8') as f:
        return f.read()


def on_page(num, s, msg=''):
    COUNT[0] += 1
    t = page_text(num)
    assert s in t or html.escape(s, quote=False) in t, '%s: %r not on page %s %s' % (num, s, num, msg)


def answers(num):
    """first accepted answer of every answer box, in page order, with its aria-label"""
    t = page_text(num)
    return [(m.group(1).split('|')[0], m.group(2)) for m in re.finditer(r'class="ans-in" data-ans="([^"]+)"[^>]*><input[^>]*aria-label="([^"]+)"', t)]


def check_answers(num, want):
    got = answers(num)
    eq(len(got), len(want), num + ' number of answer boxes')
    for (a, label), w in zip(got, want):
        eq(a, str(w), num + ' answer box ' + label)


# ------------------------------------------------------------------ 1. notebooks
def check_notebook(num):
    path = os.path.join(NBDIR, NB[num])
    with open(path, encoding='utf-8') as f:
        raw = f.read()
    nb = json.loads(raw)
    eq((nb['nbformat'], nb['nbformat_minor']), (4, 5), num + ' nbformat 4.5')
    md = nb['metadata']
    eq(md['kernelspec']['name'], 'python3', num + ' kernelspec')
    assert 'colab' in md, num + ' colab metadata'
    eq(md.get('accelerator') == 'GPU', num in GPU, num + ' accelerator GPU only where training is involved')
    ids = []
    for c in nb['cells']:
        assert set(c) >= {'cell_type', 'id', 'metadata', 'source'}, num + ' cell keys ' + str(c.keys())
        assert re.fullmatch(r'[A-Za-z0-9_-]{1,64}', c['id']), num + ' cell id ' + c['id']
        assert isinstance(c['source'], list), num + ' source is a list of lines'
        assert all(isinstance(l, str) for l in c['source']), num + ' source lines are strings'
        assert all(l.endswith('\n') for l in c['source'][:-1]), num + ' every line but the last ends with a newline'
        ids.append(c['id'])
        if c['cell_type'] == 'code':
            eq((c['execution_count'], c['outputs']), (None, []), num + ' code cell is clean')
            src = ''.join(l for l in c['source'] if not l.lstrip().startswith(('!', '%')))
            try:
                ast.parse(src)
            except SyntaxError as e:
                raise AssertionError('%s cell %s does not compile: %s' % (num, c['id'], e))
            COUNT[0] += 1
        else:
            assert 'outputs' not in c and 'execution_count' not in c, num + ' markdown cell has no outputs'
    eq(len(ids), len(set(ids)), num + ' unique cell ids')
    mds = '\n'.join(''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'markdown')
    codes = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code']
    first_md = ''.join(nb['cells'][0]['source'])
    assert '[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](' + COLAB + NB[num] + ')' in first_md, num + ' Colab badge'
    assert first_md.startswith('# Practical ' + num + ' · '), num + ' title'
    for h in ['## Aim', '## What you will learn', '## Theory recap', '## Task 1', '## Try it yourself', '## Quiz', '## What to write in your record book', '## CONFIG']:
        assert re.search('^' + re.escape(h), mds, re.M), num + ' section ' + h
        COUNT[0] += 1
    assert re.search(r'^%pip install -q ', codes[0], re.M), num + ' first code cell installs with %pip install -q'
    assert any('SMALL' in c and 'CONFIG' in c for c in codes), num + ' CONFIG cell with SMALL'
    # no secrets in the file
    assert not re.search(r'hf_[A-Za-z0-9]{20,}', raw), num + ' no Hugging Face token'
    assert not re.search(r'(token|api_key)\s*=\s*["\'][A-Za-z0-9_\-]{16,}["\']', raw, re.I), num + ' no hard-coded key'
    if 'HF_TOKEN' in raw:
        assert 'userdata' in raw and 'os.environ' in raw, num + ' token read from Colab secrets or the environment'
    if 'push_to_hub' in raw:
        assert re.search(r'PUSH_TO_HUB\s*=\s*False', raw), num + ' Hub upload is opt-in'
    assert not re.search(r'[\u2013\u2014]', raw), num + ' no long dashes'
    COUNT[0] += 4
    return nb


# ------------------------------------------------------------------ 4. html
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'path', 'rect', 'circle', 'line'}


class Balance(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack, self.errors, self.h1 = [], [], 0

    def handle_starttag(self, tag, attrs):
        if tag == 'h1':
            self.h1 += 1
        if tag not in VOID:
            self.stack.append((tag, self.getpos()))

    def handle_startendtag(self, tag, attrs):
        pass

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not self.stack or self.stack[-1][0] != tag:
            self.errors.append('unexpected </%s> at %s, open %s' % (tag, self.getpos(), self.stack[-1] if self.stack else None))
            return
        self.stack.pop()


def check_html(num):
    b = Balance()
    b.feed(page_text(num))
    assert not b.errors, num + ' html: ' + '; '.join(b.errors[:5])
    assert not b.stack, num + ' html unclosed: ' + str(b.stack[:5])
    eq(b.h1, 1, num + ' one h1')


def check_viva(num, nb):
    with open(os.path.join(ROOT, 'question-banks', 'src', 'viva', 'nlp', num + '.md'), encoding='utf-8') as f:
        t = f.read()
    qs = re.findall(r'^\*\*Q(\d+)\.\*\* ', t, re.M)
    eq([int(q) for q in qs], list(range(1, len(qs) + 1)), num + ' viva numbering')
    eq(t.count('\n::: answer\n'), len(qs), num + ' viva answers')
    pq = re.findall(r'<span class="mk">Viva Q\d+</span><p>', page_text(num))
    eq(len(pq), len(qs), num + ' viva count page vs md')


# ------------------------------------------------------------------ 3. node bridge
def node_eval(num, script):
    js = os.path.join(PDIR, 'p' + num.replace('.', '-'), 'page.js')
    with tempfile.TemporaryDirectory(prefix='nlp-p2a-') as d:
        f = os.path.join(d, 'run.js')
        with open(f, 'w') as h:
            h.write('const M = require(%s);\nconst out = (function(){ %s })();\nconsole.log(JSON.stringify(out));\n' % (json.dumps(js), script))
        r = subprocess.run(['node', f], capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, num + ' node: ' + r.stderr[-800:]
    return json.loads(r.stdout)


# ================================================================== 2.1
def pm_perm(n, seed):
    s = seed % 2147483647
    if s <= 0:
        s += 2147483646
    a = list(range(n))
    for i in range(n - 1, 0, -1):
        s = s * 16807 % 2147483647
        j = s % (i + 1)
        a[i], a[j] = a[j], a[i]
    return a


def split20(pct, shuffle, strat):
    N = 20
    labels = [0 if i < 10 else 1 for i in range(N)]
    if strat:
        shuffle = True
    nval = math.ceil(N * pct / 100)
    if not shuffle:
        val = list(range(N - nval, N))
    elif not strat:
        val = pm_perm(N, 42)[:nval]
    else:
        p = pm_perm(N, 42)
        n0 = math.floor(nval * 10 / N + 0.5)
        val = [i for i in p if labels[i] == 0][:n0] + [i for i in p if labels[i] == 1][:nval - n0]
    order = pm_perm(N, 42) if shuffle else list(range(N))
    train = [i for i in order if i not in val]
    val = [i for i in order if i in val]
    return {'nVal': nval, 'val': val, 'train': train, 'posVal': sum(labels[i] for i in val), 'posTrain': sum(labels[i] for i in train)}


def pad(lengths, M, dyn):
    kept = [min(L, M) for L in lengths]
    width = max(kept) if dyn else M
    real = sum(kept)
    return {'width': width, 'real': real, 'pads': len(lengths) * width - real, 'lost': sum(max(0, L - M) for L in lengths), 'eff': real / (len(lengths) * width)}


def v21(nb):
    num = '2.1'
    # Meera's reviews: run the notebook's own cleaning functions on its own list
    codes = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code']
    src = next(c for c in codes if 'MEERA_REVIEWS = [' in c)
    tree = ast.parse(src)
    reviews = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and n.targets[0].id == 'MEERA_REVIEWS')
    eq(len(reviews), 10, 'ten reviews')
    clean_src = next(c for c in codes if 'def clean_text' in c)
    g = {}
    exec(compile(ast.Module(body=[n for n in ast.parse(clean_src).body if isinstance(n, (ast.Import, ast.FunctionDef))], type_ignores=[]), 'clean', 'exec'), g)
    cleaned = [(g['clean_text'](t), y) for t, y in reviews]
    kept = [(t, y) for t, y in cleaned if g['long_enough']({'text': t})]
    seen, final = set(), []
    for t, y in kept:
        if t.lower() not in seen:
            seen.add(t.lower())
            final.append((t, y))
    eq(len(final), 7, "Meera's 10 -> 7")
    eq(sum(y for _, y in final), 3, '3 positive left')
    eq(g['clean_text']("Great!<br /><br />Fast   delivery. See http://example.com/x  "), 'Great! Fast delivery. See', 'clean_text demo output')
    assert all('<br' not in t and 'http' not in t for t, _ in final)
    on_page(num, "Meera's reviews: 10 -> 7")
    on_page(num, '<code>Great! Fast delivery. See</code>')
    # split sizes
    nval = math.ceil(0.2 * 2000)
    eq((nval, 2000 - nval, (2000 - nval) // 16), (400, 1600, 100), 'IMDb subset split')
    on_page(num, '<b>1,600</b> train and <b>400</b> validation')
    eq((math.ceil(0.2 * 600), 600 - math.ceil(0.2 * 600)), (120, 480), 'SMALL split')
    on_page(num, 'train 1,600, validation 400, test 500 rows (480, 120 and 200 when')
    v3 = math.ceil(0.15 * 2500)
    eq(v3, 375, 'ex 3 val')
    eq(round(0.6 * v3), 225, 'ex 3 positive')
    eq(math.ceil((2500 - v3) / 16), 133, 'ex 3 steps')
    eq((2500 - v3) - 132 * 16, 13, 'ex 3 last batch')
    on_page(num, 'the last with 13 rows')
    check_answers(num, [400, 1600, 100, 375, 225, 133])
    eq(300 - 256, 44, 'truncation check')
    eq(4 * 25 - 80, 20, 'defn check pads')
    # padding
    d = pad([12, 30, 7, 19], 128, True)
    eq((d['real'], d['width'], d['pads']), (68, 30, 52), 'dynamic pads')
    f = pad([12, 30, 7, 19], 128, False)
    eq(f['pads'], 444, 'fixed pads')
    eq('%.1f%%' % (100 * d['eff']), '56.7%', 'dyn share')
    eq('%.1f%%' % (100 * f['eff']), '13.3%', 'fixed share')
    s = pad([12, 30, 7, 19], 16, True)
    eq((s['lost'], s['pads']), (17, 13), 'max_length 16')
    for t in ['<span class="math">120 − 68 = 52</span>', '<span class="math">512 − 68 = 444</span>', '<span class="math">68 / 120 = 56.7%</span>',
              '<span class="math">68 / 512 = 13.3%</span>', '(17 tokens lost)', '17 tokens are cut and only 13 pads', '52 against 444 pads']:
        on_page(num, t)
    # split toy
    r = split20(20, False, False)
    eq((r['nVal'], r['posVal']), (4, 4), 'guess: no shuffle 20%')
    r = split20(25, True, True)
    eq((r['nVal'], r['posVal']), (5, 2), 'stratified 25%: 3 negative and 2 positive')
    on_page(num, 'stratify at 25% (why 3 negative and 2 positive?)')
    # JS against Python
    js = node_eval(num, 'const o = {}; for (const p of [10,15,20,25,30,35,40,45,50]) for (const s of [0,1]) for (const t of [0,1]) o[p+"_"+s+"_"+t] = M.split(p, !!s, !!t);'
                        'o.pad = []; for (let m = 8; m <= 128; m += 8) for (const dy of [0,1]) o.pad.push([m, dy, M.pad([12,30,7,19], m, !!dy)]); return o;')
    for p in range(10, 55, 5):
        for sh in (0, 1):
            for st in (0, 1):
                w = split20(p, bool(sh), bool(st))
                g2 = js['%d_%d_%d' % (p, sh, st)]
                for k in ('nVal', 'val', 'train', 'posVal', 'posTrain'):
                    eq(g2[k], w[k], 'JS split %d %d %d %s' % (p, sh, st, k))
    for m, dy, g2 in js['pad']:
        w = pad([12, 30, 7, 19], m, bool(dy))
        for k in ('width', 'real', 'pads', 'lost'):
            eq(g2[k], w[k], 'JS pad %d %d %s' % (m, dy, k))
        close(g2['eff'], w['eff'], 'JS pad eff')


# ================================================================== 2.2
D_, V_, P_, FF_, L_ = 768, 30522, 512, 3072, 6


def lin(i, o):
    return i * o + o


EMB = V_ * D_ + P_ * D_ + 2 * D_
LAYER = 4 * lin(D_, D_) + 2 * D_ + lin(D_, FF_) + lin(FF_, D_) + 2 * D_
ENCODER = EMB + L_ * LAYER


def head(k):
    return lin(D_, D_) + lin(D_, k)


def total(k):
    return ENCODER + head(k)


def plan(rows, batch, epochs, share):
    spe = math.ceil(rows / batch)
    T = spe * epochs
    return {'spe': spe, 'T': T, 'w': int(share * T + 1e-9)}


def lr(s, T, w, peak):
    if s < w:
        return peak * s / max(1, w)
    return peak * max(0, T - s) / max(1, T - w)


def guess_right(num, gid):
    t = page_text(num)
    i = t.index('id="%s"' % gid)
    m = re.search(r'<button data-right="1">(.*?)</button>', t[i:i + 2000])
    return m.group(1)


def config_values(nb, small):
    codes = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code']
    src = next(c for c in codes if re.search(r'^SMALL = ', c, re.M))
    g = {}
    body = [n for n in ast.parse(src).body if isinstance(n, ast.Assign) and not isinstance(n.value, ast.Call)]
    for n in body:
        if n.targets[0].id == 'SMALL':
            g['SMALL'] = small
            continue
        g[n.targets[0].id] = eval(compile(ast.Expression(n.value), 'cfg', 'eval'), {}, g)
    return g


def v22(nb):
    num = '2.2'
    eq((EMB, LAYER, ENCODER), (23835648, 7087872, 66362880), 'DistilBERT parts')
    eq((head(2), total(2), lin(768, 2)), (592130, 66955010, 1538), 'k = 2')
    eq((lin(768, 3), head(3), total(3)), (2307, 592899, 66955779), 'k = 3')
    eq(lin(768, 768), 590592, 'pre_classifier')
    for s in ['<b>66,362,880</b> weights (embeddings 23,835,648 plus 6 × 7,087,872)', '768 × 768 + 768 = 590,592',
              '66,362,880 + 590,592 + 1,538 = 66,955,010', '590,592 + 1,538 = <b>592,130</b>, about 0.88%',
              '590,592 + (768 × 3 + 3) = 590,592 + 2,307 = 592,899', 'Total parameters: 66,955,010 | trainable: 66,955,010']:
        on_page(num, s)
    eq('%.3f%%' % (100 * head(2) / total(2)), '0.884%', 'head share')
    # file size
    eq(total(2) * 4, 267820040, 'safetensors bytes')
    eq('%.1f' % (total(2) * 4 / 1e6), '267.8', 'safetensors MB')
    on_page(num, '66,955,010 weights × 4 bytes = 267,820,040 bytes')
    # loss numbers
    p = [math.exp(-1.2), math.exp(0.8)]
    p = [x / sum(p) for x in p]
    eq(('%.3f' % p[0], '%.3f' % p[1], '%.3f' % -math.log(p[1])), ('0.119', '0.881', '0.127'), 'softmax [-1.2, 0.8]')
    q = 1 / (1 + math.exp(-3))
    eq(('%.3f' % q, '%.3f' % -math.log(q)), ('0.953', '0.049'), 'logits [2, -1]')
    eq('%.3f' % math.log(2), '0.693', 'ln 2')
    for s in ['<span class="math">[0.119, 0.881]</span>', '−ln 0.881 = 0.127', '1 / (1 + e^−3) = 0.953', '−ln 0.953 = 0.049', 'ln 2 ≈ 0.693']:
        on_page(num, s)
    eq(guess_right(num, 'g-loss'), 'About 0.69', 'loss guess')
    # compute_metrics example, recomputed from the notebook's own arrays
    codes = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code']
    src = next(c for c in codes if 'def compute_metrics' in c)
    call = next(n for n in ast.walk(ast.parse(src)) if isinstance(n, ast.Call) and getattr(n.func, 'id', '') == 'compute_metrics')
    tup = call.args[0]
    logits = ast.literal_eval(tup.elts[0].args[0])
    labels = ast.literal_eval(tup.elts[1].args[0])
    preds = [0 if a >= b else 1 for a, b in logits]
    eq(preds, [0, 1, 0, 1], 'argmax classes')
    acc = sum(x == y for x, y in zip(preds, labels)) / len(labels)
    tp = sum(x == 1 and y == 1 for x, y in zip(preds, labels))
    fp = sum(x == 1 and y == 0 for x, y in zip(preds, labels))
    fn = sum(x == 0 and y == 1 for x, y in zip(preds, labels))
    f1v = 2 * tp / (2 * tp + fp + fn)
    eq((acc, round(f1v, 6)), (0.75, 0.8), 'compute_metrics example')
    on_page(num, "{'accuracy': 0.75, 'f1': 0.8}")
    # steps, from the notebook's own CONFIG
    for small, rows, want in ((False, None, (100, 200, 20)), (True, None, (30, 30, 3))):
        c = config_values(nb, small)
        nval = math.ceil(c['VAL_FRACTION'] * c['SUBSET']) if 'VAL_FRACTION' in c else math.ceil(0.2 * c['SUBSET'])
        r = plan(c['SUBSET'] - nval, c['BATCH'], c['EPOCHS'], c['WARMUP_SHARE'])
        eq((r['spe'], r['T'], r['w']), want, 'notebook steps SMALL=%s' % small)
    on_page(num, 'Steps per epoch: 100 | total steps: 200 | warmup steps: 20')
    on_page(num, '(30, 30 and 3 when <code>SMALL</code>)')
    # schedule
    close(lr(10, 200, 20, 2e-5), 1e-5, 'lr step 10')
    close(lr(110, 200, 20, 2e-5), 1e-5, 'lr step 110')
    on_page(num, '2 × 10⁻⁵ × 90 / 180 = 1 × 10⁻⁵')
    eq(guess_right(num, 'g-lr'), '1 × 10⁻⁵', 'lr guess')
    # worked example: 4000 rows, batch 32, 3 epochs, 10% warmup
    r = plan(4000, 32, 3, 0.1)
    eq((r['spe'], r['T'], r['w']), (125, 375, 37), 'worked example plan')
    s_half = 375 - 0.5 * (375 - 37)
    eq(s_half, 206.0, 'half-rate step')
    close(lr(206, 375, 37, 1.0), 0.5, 'lr at 206')
    check_answers(num, [375, 37, 206, 2307, 592899, 66955779])
    # JS against Python
    cases = [(rows, b, e, sh) for rows in range(400, 8001, 400) for b in (8, 16, 32) for e in (1, 2, 3, 4) for sh in (0, 0.06, 0.1, 0.2)]
    js = node_eval(num, 'const C = %s; const o = {plans: C.map(c => M.plan(c[0], c[1], c[2], c[3])), lrs: []};'
                        'for (const c of C.slice(0, 120)) { const p = M.plan(c[0], c[1], c[2], c[3]); for (let s = 0; s <= p.T; s += Math.max(1, Math.floor(p.T / 17))) o.lrs.push([p.T, p.w, s, M.lr(s, p.T, p.w, 2e-5)]); }'
                        'o.counts = [M.EMB, M.LAYER, M.ENCODER, M.head(2), M.total(2), M.head(3), M.total(3)];'
                        'o.sm = M.softmax([-1.2, 0.8]); o.sci = [M.sci(1e-5), M.sci(2e-5), M.sci(1.5e-6)]; return o;' % json.dumps(cases))
    for c, g2 in zip(cases, js['plans']):
        w = plan(*c)
        eq((g2['spe'], g2['T'], g2['w']), (w['spe'], w['T'], w['w']), 'JS plan %r' % (c,))
    for T, w, s, v in js['lrs']:
        close(v, lr(s, T, w, 2e-5), 'JS lr %d %d %d' % (T, w, s), tol=1e-12)
    eq(js['counts'], [EMB, LAYER, ENCODER, head(2), total(2), head(3), total(3)], 'JS counts')
    close(js['sm'][1], p[1], 'JS softmax')
    eq(js['sci'], ['1.00 × 10⁻⁵', '2.00 × 10⁻⁵', '1.50 × 10⁻⁶'], 'JS sci')


# ================================================================== 2.3
def cm_metrics(tp, fp, fn, tn):
    n = tp + fp + fn + tn
    return {'n': n, 'acc': (tp + tn) / n if n else None, 'p': tp / (tp + fp) if tp + fp else None,
            'r': tp / (tp + fn) if tp + fn else None, 'f1': 2 * tp / (2 * tp + fp + fn) if 2 * tp + fp + fn else None}


def bio_entities(tags):
    """entities as (type, start, end), conlleval rule: B- starts; I- continues the same type; I- after O or of another type starts a new one"""
    out, cur = [], None
    for i, g in enumerate(tags + ['O']):
        pre, typ = ('O', None) if g == 'O' else (g[0], g[2:])
        if cur and not (pre == 'I' and typ == cur[0]):
            out.append(tuple(cur))
            cur = None
        if pre == 'B' or (pre == 'I' and cur is None):
            cur = [typ, i, i]
        elif pre == 'I':
            cur[2] = i
    return out


def seq_score(gold, pred):
    G = {(s,) + e for s, g in enumerate(gold) for e in bio_entities(g)}
    P = {(s,) + e for s, p in enumerate(pred) for e in bio_entities(p)}
    hit = len(G & P)
    p = hit / len(P) if P else 0
    r = hit / len(G) if G else 0
    tok = sum(len(g) for g in gold)
    ok = sum(a == b for g, q in zip(gold, pred) for a, b in zip(g, q))
    types = sorted({e[1] for e in G | P})
    per = {}
    for t in types:
        gt, pt = {e for e in G if e[1] == t}, {e for e in P if e[1] == t}
        h = len(gt & pt)
        pp, rr = (h / len(pt) if pt else 0), (h / len(gt) if gt else 0)
        per[t] = (pp, rr, 2 * pp * rr / (pp + rr) if pp + rr else 0, len(gt))
    return {'gold': len(G), 'pred': len(P), 'hit': hit, 'p': p, 'r': r, 'f1': 2 * p * r / (p + r) if p + r else 0, 'acc': ok / tok, 'tok': tok, 'ok': ok, 'per': per}


def ngram_counts(w, n):
    d = {}
    for i in range(len(w) - n + 1):
        k = tuple(w[i:i + n])
        d[k] = d.get(k, 0) + 1
    return d


def rouge_n(c, r, n):
    C, R = ngram_counts(c, n), ngram_counts(r, n)
    o = sum(min(v, R.get(k, 0)) for k, v in C.items())
    p = o / sum(C.values()) if C else 0
    rc = o / sum(R.values()) if R else 0
    return {'o': o, 'p': p, 'r': rc, 'f': 2 * p * rc / (p + rc) if p + rc else 0}


def lcs_len(a, b):
    T = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a)):
        for j in range(len(b)):
            T[i + 1][j + 1] = T[i][j] + 1 if a[i] == b[j] else max(T[i][j + 1], T[i + 1][j])
    return T[-1][-1]


def rouge_l(c, r):
    l = lcs_len(c, r)
    p, rc = l / len(c), l / len(r)
    return {'l': l, 'p': p, 'r': rc, 'f': 2 * p * rc / (p + rc) if p + rc else 0}


def bleu_nmt(c, r, order):
    """the evaluate 'bleu' metric with one reference, no smoothing"""
    ps = []
    for n in range(1, order + 1):
        C, R = ngram_counts(c, n), ngram_counts(r, n)
        o = sum(min(v, R.get(k, 0)) for k, v in C.items())
        poss = len(c) - n + 1
        ps.append(o / poss if poss > 0 else 0)
    bp = 1.0 if len(c) > len(r) else math.exp(1 - len(r) / len(c))
    geo = 0 if min(ps) == 0 else math.exp(sum(math.log(p) for p in ps) / order)
    return {'ps': ps, 'bp': bp, 'bleu': bp * geo}


def perplexity(probs):
    loss = -sum(math.log(p) for p in probs) / len(probs)
    return loss, math.exp(loss)


def run_cell(src, pre=None):
    """run a pure-Python notebook cell and return what it prints"""
    import contextlib
    import io
    g = dict(pre or {})
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(compile(src, 'cell', 'exec'), g)
    return buf.getvalue(), g


def assigned(src, name):
    for n in ast.walk(ast.parse(src)):
        if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name) and n.targets[0].id == name:
            return ast.literal_eval(n.value)
    raise KeyError(name)


REV23 = [(0.95, 1), (0.85, 1), (0.70, 1), (0.55, 1), (0.30, 1), (0.80, 0), (0.60, 0), (0.40, 0), (0.20, 0), (0.05, 0)]


def thr23(t):
    t = round(t * 100) / 100
    tp = sum(1 for s, y in REV23 if s >= t and y)
    fp = sum(1 for s, y in REV23 if s >= t and not y)
    fn = sum(1 for s, y in REV23 if s < t and y)
    tn = sum(1 for s, y in REV23 if s < t and not y)
    return dict(cm_metrics(tp, fp, fn, tn), tp=tp, fp=fp, fn=fn, tn=tn)


def v23(nb):
    num = '2.3'
    codes = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code']
    # Task 1: run the pure-Python cell and compare with the page
    hand = next(c for c in codes if 'y_true = [1] * 45' in c)
    out, g = run_cell(hand)
    eq(out, 'TP=40 FP=10 FN=5 TN=45\naccuracy=0.850 precision=0.800 recall=0.889 f1=0.842\n', 'Task 1 output')
    m = cm_metrics(40, 10, 5, 45)
    eq(('%.3f' % m['acc'], '%.3f' % m['p'], '%.3f' % m['r'], '%.3f' % m['f1']), ('0.850', '0.800', '0.889', '0.842'), 'Task 1 metrics')
    eq(2 * 40 / (80 + 10 + 5), 80 / 95, 'F1 identity')
    for s in ['TP=40 FP=10 FN=5 TN=45', 'accuracy=0.850 precision=0.800 recall=0.889 f1=0.842', '<span class="math">80 / 95 = 0.842</span>',
              '<span class="math">40 / (40 + 5) = 0.889</span>', '<span class="math">(40 + 45) / 100 = 0.85</span>', '<span class="math">40 / (40 + 10) = 0.8</span>']:
        on_page(num, s)
    # Task 2: matrix in the order [[TP, FN], [FP, TN]] and the evaluate dict
    on_page(num, '<code>[[40  5] [10 45]]</code>')
    on_page(num, "{'accuracy': 0.85, 'precision': 0.8, 'recall': 0.889, 'f1': 0.842}")
    # Task 3: the lazy model
    lz = cm_metrics(0, 0, 5, 95)
    eq((lz['acc'], lz['p'], lz['r'], lz['f1']), (0.95, None, 0.0, 0.0), 'lazy model')
    neg = cm_metrics(95, 5, 0, 0)          # class "no complaint" as positive
    eq(('%.3f' % neg['p'], '%.3f' % neg['r'], '%.3f' % neg['f1']), ('0.950', '1.000', '0.974'), 'no complaint class')
    macro_p, macro_r, macro_f = (neg['p'] + 0) / 2, (neg['r'] + 0) / 2, (neg['f1'] + 0) / 2
    eq(('%.3f' % macro_p, '%.3f' % macro_r, '%.3f' % macro_f), ('0.475', '0.500', '0.487'), 'macro averages')
    eq('%.3f' % (0.95 * neg['f1'] + 0.05 * 0), '0.926', 'weighted F1')
    for s in ["{'accuracy': 0.95, 'precision': 0.0, 'recall': 0.0, 'f1': 0.0}", 'macro avg  0.475  0.500  0.487  100', 'F1 0.974 for "no complaint"',
              'macro F1 0.487 and weighted F1 0.926', '(0.974 + 0) / 2 = 0.487']:
        on_page(num, s)
    eq(guess_right(num, 'g-trap'), '0.95', 'accuracy trap guess')
    # Task 7: seqeval, from the notebook's own lists
    seq = next(c for c in codes if 'seqeval.compute' in c)
    words, gold, pred = assigned(seq, 'words'), assigned(seq, 'gold'), assigned(seq, 'pred')
    eq([len(w) for w in words], [len(x) for x in gold], 'words and tags line up')
    eq([len(x) for x in gold], [len(x) for x in pred], 'gold and pred line up')
    wrong = [w for ws, gs, ps in zip(words, gold, pred) for w, a, b in zip(ws, gs, ps) if a != b]
    eq(wrong, ['saree', 'Ahmedabad'], 'two wrong tags')
    sq = seq_score(gold, pred)
    eq((sq['gold'], sq['pred'], sq['hit'], sq['ok'], sq['tok']), (5, 5, 3, 12, 14), 'entity counts')
    eq((round(sq['p'], 3), round(sq['r'], 3), round(sq['f1'], 3), round(sq['acc'], 3)), (0.6, 0.6, 0.6, 0.857), 'seqeval overall')
    eq({k: tuple(round(x, 3) for x in v[:3]) + (v[3],) for k, v in sq['per'].items()},
       {'LOC': (1.0, 0.5, 0.667, 2), 'PER': (0.667, 1.0, 0.8, 2), 'PROD': (0.0, 0.0, 0.0, 1)}, 'seqeval per type')
    on_page(num, "{'overall_precision': 0.6, 'overall_recall': 0.6, 'overall_f1': 0.6, 'overall_accuracy': 0.857}")
    on_page(num, '<span class="math">12/14 = 0.857</span>')
    on_page(num, '<span class="math">P = R = F1 = 3/5 = 0.6</span>')
    # Task 8: ROUGE, from the notebook's own strings (rouge_score lowercases; these are lower case already)
    rsrc = next(c for c in codes if 'rouge.compute' in c)
    ref, cand = assigned(rsrc, 'reference'), assigned(rsrc, 'candidate')
    c, r = cand.split(), ref.split()
    r1, r2, rl = rouge_n(c, r, 1), rouge_n(c, r, 2), rouge_l(c, r)
    eq((r1['p'], round(r1['r'], 3)), (1.0, 0.833), 'ROUGE-1 by hand')
    eq((round(r1['f'], 3), round(r2['f'], 3), round(rl['f'], 3), rl['l']), (0.909, 0.222, 0.545, 3), 'ROUGE values')
    close(r1['f'], 10 / 11, 'R1 = 10/11')
    close(r2['f'], 2 / 9, 'R2 = 2/9')
    close(rl['f'], 6 / 11, 'RL = 6/11')
    for s in ['ROUGE-1 by hand: precision = 1.0 | recall = 0.833', "{'rouge1': 0.909, 'rouge2': 0.222, 'rougeL': 0.545, 'rougeLsum': 0.545}", '10/11, 2/9 and 6/11']:
        on_page(num, s)
    # Task 9: BLEU on the same pair
    b4, b2 = bleu_nmt(c, r, 4), bleu_nmt(c, r, 2)
    eq(([round(p, 3) for p in b4['ps']], round(b4['bp'], 4), b4['bleu'], round(b2['bleu'], 3)), ([1.0, 0.25, 0.0, 0.0], 0.8187, 0, 0.409), 'BLEU')
    on_page(num, 'BLEU-4: 0.0 | precisions: [1.0, 0.25, 0.0, 0.0] | brevity penalty: 0.8187')
    on_page(num, '<code>BLEU-2: 0.409</code>')
    on_page(num, '0.8187 × √(1 × 0.25) = 0.409')
    eq('%.3f' % math.exp(-0.25), '0.779', 'BP 4 against 5 words')
    # Task 10: perplexity by hand, run the cell
    ph = next(c for c in codes if 'probs = [0.5, 0.25, 0.125, 0.5]' in c)
    out, _ = run_cell(ph, {'math': math})
    eq(out, 'mean loss = 1.2130 nats, perplexity = e^loss = 3.364\n', 'Task 10 output')
    loss, pp = perplexity([0.5, 0.25, 0.125, 0.5])
    close(loss, 7 / 4 * math.log(2), 'loss = 7/4 ln 2')
    close(pp, 2 ** 1.75, 'ppl = 2^(7/4)')
    on_page(num, 'mean loss = 1.2130 nats, perplexity = e^loss = 3.364')
    close(perplexity([0.25] * 4)[1], 4.0, 'uniform 0.25')
    # threshold toy and lab presets
    a, b = thr23(0.5), thr23(0.75)
    eq((a['tp'], a['fp'], a['fn'], a['tn'], round(a['p'], 3), a['r']), (4, 2, 1, 3, 0.667, 0.8), 'threshold 0.5')
    eq((b['tp'], b['fp'], b['fn'], round(b['p'], 3), b['r']), (2, 1, 3, 0.667, 0.4), 'threshold 0.75')
    on_page(num, 'drops recall from 0.8 to 0.4 while precision stays 0.667')
    eq(guess_right(num, 'g-thr'), 'It falls', 'threshold guess')
    eq(round(cm_metrics(45, 30, 0, 25)['p'], 3), 0.6, 'eager preset precision')
    eq((round(cm_metrics(20, 1, 25, 54)['p'], 3), round(cm_metrics(20, 1, 25, 54)['r'], 3)), (0.952, 0.444), 'strict preset')
    on_page(num, '"flags too little" (precision 0.952, recall 0.444)')
    # worked examples
    ex = cm_metrics(27, 36 - 27, 30 - 27, 200 - 27 - 9 - 3)
    eq((ex['p'], ex['r'], round(ex['f1'], 3)), (0.75, 0.9, 0.818), 'Example 2')
    sq2 = (3 / 5, 3 / 4)
    eq(round(2 * sq2[0] * sq2[1] / (sq2[0] + sq2[1]), 3), 0.667, 'entity F1 3 of 5 and 4')
    check_answers(num, ['0.75', '0.9', '0.818', 4, '0.779', '0.667'])
    # JS against Python
    js = node_eval(num, 'const o = {cm: [], th: [], seq: null, rg: [], bl: [], pp: null};'
                        'for (let tp = 0; tp <= 12; tp += 3) for (let fp = 0; fp <= 12; fp += 4) for (let fn = 0; fn <= 12; fn += 4) for (let tn = 0; tn <= 20; tn += 5) o.cm.push([tp, fp, fn, tn, M.metrics(tp, fp, fn, tn)]);'
                        'for (let t = 0; t <= 1.0001; t += 0.05) o.th.push(M.thr(t));'
                        'o.seq = M.seqScore(%s, %s);'
                        'const C = %s; for (const [c, r] of C) o.rg.push([M.rougeN(c, r, 1), M.rougeN(c, r, 2), M.rougeL(c, r), M.bleu(c, r, 4), M.bleu(c, r, 2)]);'
                        'o.pp = M.ppl([0.5, 0.25, 0.125, 0.5]); return o;' % (json.dumps(gold), json.dumps(pred), json.dumps(PAIRS23)))
    for tp, fp, fn, tn, g2 in js['cm']:
        w = cm_metrics(tp, fp, fn, tn)
        for k in ('n', 'acc', 'p', 'r', 'f1'):
            if w[k] is None:
                eq(g2[k], None, 'JS metrics %s' % k)
            else:
                close(g2[k], w[k], 'JS metrics %r %s' % ((tp, fp, fn, tn), k))
    for i, g2 in enumerate(js['th']):
        w = thr23(i * 0.05)
        eq((g2['tp'], g2['fp'], g2['fn'], g2['tn']), (w['tp'], w['fp'], w['fn'], w['tn']), 'JS threshold %d' % i)
    for k in ('gold', 'pred', 'hit', 'tok', 'ok'):
        eq(js['seq'][k], sq[k], 'JS seqeval ' + k)
    for k in ('p', 'r', 'f1', 'acc'):
        close(js['seq'][k], sq[k], 'JS seqeval ' + k)
    for (cs, rs), (j1, j2, jl, jb4, jb2) in zip(PAIRS23, js['rg']):
        c2, r2_ = cs.split(' '), rs.split(' ')
        for jw, w in ((j1, rouge_n(c2, r2_, 1)), (j2, rouge_n(c2, r2_, 2)), (jl, rouge_l(c2, r2_))):
            for k in ('p', 'r', 'f'):
                close(jw[k], w[k], 'JS rouge %r %s' % (cs, k))
        for jb, order in ((jb4, 4), (jb2, 2)):
            w = bleu_nmt(c2, r2_, order)
            close(jb['bp'], w['bp'], 'JS BP %r' % cs)
            close(jb['bleu'], w['bleu'], 'JS bleu %r %d' % (cs, order))
            for x, y in zip(jb['ps'], w['ps']):
                close(x, y, 'JS precisions %r' % cs)
    close(js['pp']['ppl'], 2 ** 1.75, 'JS perplexity')


PAIRS23 = [('saree arrived torn and late', 'the saree arrived late and torn'),
           ('the saree arrived late and torn', 'the saree arrived late and torn'),
           ('the the the the', 'the saree arrived late and torn'),
           ('your saree will reach surat in three days', 'the saree will reach surat in three days'),
           ('saree will reach surat in three days', 'the saree will reach surat in three days'),
           ('three days in surat reach will saree the', 'the saree will reach surat in three days'),
           ('the parcel is late', 'the saree arrived late and torn'),
           ('the saree arrived late and torn and the colour faded badly', 'the saree arrived late and torn')]


# ================================================================== 2.4
MATS24 = {'q_lin': (768, 768), 'k_lin': (768, 768), 'v_lin': (768, 768), 'out_lin': (768, 768), 'lin1': (768, 3072), 'lin2': (3072, 768)}
SETS24 = {'qv': ['q_lin', 'v_lin'], 'qkvo': ['q_lin', 'k_lin', 'v_lin', 'out_lin'], 'all': list(MATS24)}


def lora24(r, targets):
    return L_ * sum(r * (MATS24[t][0] + MATS24[t][1]) for t in targets)


def plan24(r, s, hd):
    lo = lora24(r, SETS24[s])
    h = lin(768, 2) if hd == 'cls' else head(2)
    tr = lo + h
    al = total(2) + tr
    return {'lora': lo, 'head': h, 'trainable': tr, 'all': al, 'share': 100 * tr / al,
            'mem': 4 * total(2) + 16 * tr, 'full': 16 * total(2), 'file': 4 * tr}


def mm(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(len(b))) for j in range(len(b[0]))] for i in range(len(a))]


def merge24(s, x):
    W, A, B = [[1, 0], [0, 1]], [[1, 2]], [[0.5], [0.25]]
    BA = mm(B, A)
    Wp = [[W[i][j] + s * BA[i][j] for j in range(2)] for i in range(2)]
    Ax = mm(A, [[v] for v in x])[0][0]
    two = [mm(W, [[v] for v in x])[i][0] + s * B[i][0] * Ax for i in range(2)]
    one = [mm(Wp, [[v] for v in x])[i][0] for i in range(2)]
    return {'BA': BA, 'Wp': Wp, 'ax': Ax, 'two': two, 'one': one}


def on_text(num, s, msg=''):
    """like on_page, but on the page's text with tags removed (for sums split by <b> or <span>)"""
    COUNT[0] += 1
    t = re.sub(r'<script.*?</script>', '', page_text(num), flags=re.S)
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', t)))
    assert s in t, '%s: %r not in the text of page %s %s' % (num, s, num, msg)


def v24(nb):
    num = '2.4'
    codes = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code']
    cfg = config_values(nb, False)
    eq((cfg['LORA_R'], cfg['LORA_ALPHA'], cfg['LORA_ALPHA'] / cfg['LORA_R']), (8, 16, 2.0), 'r, alpha, scale')
    tgt = assigned(next(c for c in codes if re.search(r'^TARGETS = ', c, re.M)), 'TARGETS')
    eq(tgt, ['q_lin', 'v_lin'], 'notebook targets')
    eq(lin(768, 768), 590592, 'q_lin with bias')
    # one matrix, the whole adapter, the head, trainable and PEFT's count
    one = 8 * (768 + 768)
    eq((one, 8 * 768, 768 * 768), (12288, 6144, 589824), 'one matrix')
    eq('%.1f%%' % (100 * one / (768 * 768)), '2.1%', 'share of W')
    p = plan24(8, 'qv', 'both')
    eq((p['lora'], p['head'], p['trainable'], p['all']), (147456, 592130, 739586, 67694596), 'Example 1')
    eq(lora24(8, tgt), 147456, 'targets from the notebook')
    eq('%.4f' % p['share'], '1.0925', 'trainable%')
    eq('%.2f' % p['share'], '1.09', 'trainable% two decimals')
    eq(total(2), 66955010, 'merged total')
    pc = plan24(8, 'qv', 'cls')
    eq(pc['trainable'], 148994, 'classifier only')
    eq(lora24(16, SETS24['qv']), 294912, 'r doubled')
    for s in ['8 × (768 + 768) = 12,288 instead of 589,824, about 2.1%', '16 × (768 + 768) = 24,576', '12,288 × 2 × 6 = 147,456',
              '590,592 + 1,538 = 592,130', '147,456 + 592,130 = 739,586', '66,955,010 + 147,456 + 592,130 = 67,694,596',
              '66,955,010 + 739,586 = 67,694,596', '739,586 / 67,694,596 = 1.0925%', '147,456 + 1,538 = 148,994',
              '12 × 12,288 = 147,456', '8 × 1,536 = 12,288', '147,456 becomes 294,912',
              'trainable params: 739,586 || all params: 67,694,596 || trainable%: 1.0925',
              'By hand: total 67,694,596 | trainable 739,586 | LoRA matrices 147,456 | 1.09%',
              'Before LoRA: total 66,955,010 | trainable 66,955,010', 'DistilBertForSequenceClassification | total 66,955,010',
              'A: (8, 768) | B: (768, 8) | B is all zero: True', 'scale alpha / r = 2.0']:
        on_text(num, s)
    eq(guess_right(num, 'g-count'), '12,288', 'count guess')
    eq(guess_right(num, 'g-rank'), 'It doubles', 'rank guess')
    # memory and files
    eq((p['full'], p['mem'], p['file']), (1071280160, 279653416, 2958344), 'bytes')
    eq(('%.2f' % (p['full'] / 1e9), '%.2f' % (p['mem'] / 1e9), '%.2f' % (p['file'] / 1e6)), ('1.07', '0.28', '2.96'), 'GB and MB')
    eq('%.1f' % (total(2) * 4 / 1e6), '267.8', 'full model file')
    eq(round(total(2) * 4 / p['file']), 91, 'file ratio')
    eq(int(total(2) * 4 / p['file'] / 10) * 10, 90, 'about 90 times')
    eq('%.1f' % (10 * 2.96), '29.6', 'ten adapters')
    for s in ['66,955,010 × 16 = 1,071,280,160 B ≈ 1.07 GB', '66,955,010 × 4 + 739,586 × 16 = 279,653,416 B ≈ 0.28 GB',
              '739,586 × 4 = 2,958,344 B ≈ 2.96 MB', 'against 267.8 MB for the full model, about 90 times smal',
              '10 × 2.96 MB ≈ 29.6 MB', 'adapter_model.safetensors 2.96 MB', 'model.safetensors: 267.8 MB']:
        on_text(num, s)
    # Example 2 and the answer boxes
    e2 = plan24(16, 'qkvo', 'both')
    eq((16 * 1536, e2['lora'], e2['trainable']), (24576, 589824, 1181954), 'Example 2')
    eq(e2['lora'], lora24(32, SETS24['qv']), 'r 16 on four = r 32 on two')
    check_answers(num, [24576, 589824, 1181954, '%.2f' % (p['full'] / 1e9), '%.2f' % (p['mem'] / 1e9), '%.2f' % (p['file'] / 1e6)])
    # toy merge
    m = merge24(2, [1, 1])
    eq((m['BA'], m['Wp'], m['ax'], m['two'], m['one']), ([[0.5, 1.0], [0.25, 0.5]], [[2.0, 2.0], [0.5, 2.0]], 3, [4.0, 2.5], [4.0, 2.5]), 'toy merge')
    on_text(num, 'B A = [[0.5, 1], [0.25, 0.5]]')
    on_text(num, 'W′ = W + 2 B A = [[2, 2], [0.5, 2]]')
    on_text(num, 'W x + 2 B (A x) = [1, 1] + 2 × 3 × [0.5, 0.25] = [4, 2.5]')
    on_text(num, 'W′ x = [4, 2.5]')
    # steps, from the notebook's own CONFIG (same data as 2.2)
    for small, want in ((False, (100, 200, 20)), (True, (30, 30, 3))):
        c = config_values(nb, small)
        nval = math.ceil(0.2 * c['SUBSET'])
        r = plan(c['SUBSET'] - nval, c['BATCH'], c['EPOCHS'], c['WARMUP_SHARE'])
        eq((r['spe'], r['T'], r['w']), want, 'notebook steps SMALL=%s' % small)
    on_text(num, 'Steps per epoch: 100 | total steps: 200 | warmup steps: 20')
    # JS against Python
    cases = [(r, s, h) for r in (1, 2, 4, 8, 16, 32, 64) for s in SETS24 for h in ('both', 'cls')]
    xs = [[1, 1], [1, 0], [0, 1], [2, -1], [3, 5], [-2, 0.5]]
    ss = [0, 0.5, 1, 2, 4]
    js = node_eval(num, 'const C = %s, X = %s, S = %s; const o = {plans: C.map(c => M.plan(c[0], c[1], c[2])), mg: [], per: M.perMatrix(8, 768, 768), base: [M.BASE, M.HEAD, M.CLS]};'
                        'for (const s of S) for (const x of X) o.mg.push(M.merge(s, x)); return o;' % (json.dumps(cases), json.dumps(xs), json.dumps(ss)))
    eq(js['per'], 12288, 'JS per matrix')
    eq(js['base'], [total(2), head(2), lin(768, 2)], 'JS constants')
    for c, g2 in zip(cases, js['plans']):
        w = plan24(*c)
        for k in ('lora', 'head', 'trainable', 'all', 'mem', 'full', 'file'):
            eq(g2[k], w[k], 'JS plan %r %s' % (c, k))
        close(g2['share'], w['share'], 'JS share %r' % (c,))
    i = 0
    for s in ss:
        for x in xs:
            w, g2 = merge24(s, x), js['mg'][i]
            i += 1
            for k in ('two', 'one'):
                for a, b in zip(g2[k], w[k]):
                    close(a, b, 'JS merge %r %r %s' % (s, x, k))
            for ra, rb in zip(g2['Wp'], w['Wp']):
                for a, b in zip(ra, rb):
                    close(a, b, 'JS merged W %r' % s)
            close(g2['ax'], w['ax'], 'JS A x')


# ================================================================== 2.5
MODELS25 = {'distil': (6, 768, ENCODER, head(2)), 'base': (12, 768, 109482240, lin(768, 2)), 'dec7': (32, 4096, 32000 * 4096 + 32 * 12 * 4096 * 4096, 4096 * 2 + 2)}


def plan25(key, method, fb=4, r=8):
    L, d, base, hd = MODELS25[key]
    if method == 'full':
        t = base + hd
        return {'trainable': t, 'mem': 16 * t, 'file': 4 * t}
    if method == 'head':
        return {'trainable': hd, 'mem': 16 * hd + fb * base, 'file': 4 * hd}
    t = L * 2 * r * (2 * d) + hd
    return {'trainable': t, 'mem': 16 * t + fb * (base + hd), 'file': 4 * t}


def disk25(key, method, n):
    L, d, base, hd = MODELS25[key]
    p = plan25(key, method)
    return n * p['file'] if method == 'full' else 4 * (base + hd) + n * p['file']


def check25(pf, pl, ph, af, al, ah):
    rule = {m: plan25('distil', m)['mem'] / 1e9 for m in ('full', 'lora', 'head')}
    return {'save': 100 * (pf - pl) / pf if pf > 0 else None, 'gap': 100 * (af - al), 'gaph': 100 * (af - ah),
            'xf': pf - rule['full'], 'xl': pl - rule['lora'], 'xh': ph - rule['head']}


def collapse(s):
    return re.sub(r'\s+', ' ', s).strip()


def v25(nb):
    num = '2.5'
    codes = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code']
    cfg = config_values(nb, False)
    eq(cfg['METHODS'], ['full', 'lora', 'head'], 'methods')
    eq(cfg['LRS'], {'full': 2e-5, 'lora': 5e-4, 'head': 1e-3}, 'learning rates')
    eq((cfg['LORA_R'], cfg['LORA_ALPHA'], cfg['TARGETS'], cfg['T4_GB']), (8, 16, ['q_lin', 'v_lin'], 16), 'LoRA settings and T4')
    eq(MODELS25['dec7'][2], 6573522944, '7 B-class estimate (Lectures 12 and 13)')
    D = {m: plan25('distil', m) for m in ('full', 'lora', 'head')}
    eq([D[m]['trainable'] for m in D], [66955010, 739586, 592130], 'trainable DistilBERT')
    eq([D[m]['mem'] for m in D], [1071280160, 279653416, 274925600], 'rule bytes DistilBERT')
    eq(['%.2f' % (D[m]['mem'] / 1e9) for m in D], ['1.07', '0.28', '0.27'], 'rule GB')
    eq(['%.2f' % (D[m]['file'] / 1e6) for m in D], ['267.82', '2.96', '2.37'], 'file MB')
    eq(D['head']['file'], 2368520, 'head file bytes')
    eq(plan25('distil', 'lora', 2)['mem'], 145743396, 'LoRA fp16 frozen')
    eq('%.2f' % (plan25('distil', 'lora', 2)['mem'] / 1e9), '0.15', 'LoRA fp16 GB')
    eq(round(100 * D['lora']['mem'] / D['full']['mem']), 26, 'LoRA share of full memory')
    eq(round(D['full']['trainable'] / D['lora']['trainable']), 91, 'full over LoRA trainable')
    eq(int(D['full']['trainable'] / D['lora']['trainable'] / 10) * 10, 90, 'about 90 times')
    eq(round(D['lora']['trainable'] / D['head']['trainable'], 2), 1.25, 'a quarter more')
    eq(('%.3f' % (100 * 739586 / 67694596), '%.3f' % (100 * 592130 / 66955010)), ('1.093', '0.884'), 'trainable percent')
    # Task 1: run the cell and compare with the page
    src1 = next(c for c in codes if 'def rule_bytes' in c)
    out1, g1 = run_cell(src1)
    lines1 = out1.strip().split('\n')
    eq(len(lines1), 3, 'Task 1 lines')
    for m, line in zip(('full', 'lora', 'head'), lines1):
        tr = D[m]['trainable']
        want = '%-4s | trainable %10s | memory by the rule %.2f GB | file per task %6.2f MB' % (m, comma(tr), D[m]['mem'] / 1e9, D[m]['file'] / 1e6)
        eq(line, want, 'Task 1 ' + m)
        on_text(num, collapse(line))
    eq(g1['rule_bytes'](*g1['plans']['lora']), D['lora']['mem'], 'rule_bytes in the notebook')
    eq(g1['LORA'], 147456, 'notebook LoRA count')
    # Task 3 lines (needs torch, so checked from the counts)
    for m, tot in (('lora', 67694596), ('head', 66955010)):
        tr = D[m]['trainable']
        on_text(num, collapse('%-4s | total %10s | trainable %10s | %7.3f%%' % (m, comma(tot), comma(tr), 100 * tr / tot)))
    on_text(num, 'full | total 66,955,010 | trainable 66,955,010 | 100.000%')
    # steps
    for small, want in ((False, (100, 200, 20)), (True, (30, 30, 3))):
        c = config_values(nb, small)
        r = plan(c['SUBSET'] - math.ceil(0.2 * c['SUBSET']), c['BATCH'], c['EPOCHS'], c['WARMUP_SHARE'])
        eq((r['spe'], r['T'], r['w']), want, 'notebook steps SMALL=%s' % small)
    on_text(num, 'Each method: 200 steps (100 per epoch), 20 warmup steps')
    on_text(num, '⌈1,600 / 16⌉ × 2 = 200')
    # Task 8: run the cell, compare with Python and with the page
    src8 = next(c for c in codes if 'def plan_bytes' in c)
    out8, g8 = run_cell(src8, {'METHODS': cfg['METHODS'], 'T4_GB': cfg['T4_GB']})
    lines8 = out8.strip().split('\n')
    eq(len(lines8), 6, 'Task 8 lines')
    names = {'distil': 'DistilBERT', 'base': 'BERT-base', 'dec7': '7B-class'}
    i = 0
    for key in ('distil', 'base', 'dec7'):
        eq(g8['MODELS'][names[key]], MODELS25[key], 'notebook model ' + key)
        for fb in (4, 2):
            cells = []
            for m in ('full', 'lora', 'head'):
                b = plan25(key, m, fb)['mem']
                cells.append('%s %6.2f GB %s' % (m, b / 1e9, 'fits' if b <= 16e9 else 'too big'))
            eq(lines8[i], '%-10s frozen %d B | ' % (names[key], fb) + ' | '.join(cells), 'Task 8 %s %d' % (key, fb))
            i += 1
    on_text(num, collapse(lines8[4]))
    on_text(num, collapse(lines8[5]))
    eq([plan25('base', m)['mem'] for m in ('full', 'lora', 'head')], [1751740448, 442678312, 437953568], 'BERT-base bytes')
    eq([plan25('dec7', m, fb)['mem'] for m in ('full', 'lora', 'head') for fb in (4, 2)],
       [105176498208, 105176498208, 26361364520, 13214302244, 26294222880, 13147176992], '7 B bytes')
    eq((plan25('dec7', 'lora')['trainable'], 32 * 2 * 8 * 8192), (4202498, 4194304), '7 B LoRA')
    eq('%.1f' % (6573522944 * 0.5 / 1e9), '3.3', '4-bit 7 B')
    # disk
    eq(['%.1f' % (disk25('distil', m, 10) / 1e6) for m in ('full', 'lora', 'head')], ['2678.2', '297.4', '291.5'], 'ten tasks')
    eq(10 * D['full']['file'], 2678200400, 'ten full files bytes')
    # page text
    for s in ['66,955,010 × 16 = 1,071,280,160 B ≈ 1.07 GB', '66,955,010 × 4 + 739,586 × 16 = 279,653,416 B ≈ 0.28 GB',
              '66,362,880 × 4 + 592,130 × 16 = 274,925,600 B ≈ 0.27 GB', '66,955,010 × 2 + 739,586 × 16 = 145,743,396 B ≈ 0.15 GB',
              '66,955,010 × 4 = 267,820,040 B ≈ 267.82 MB', '739,586 × 4 ≈ 2.96 MB', '592,130 × 4 = 2,368,520 B ≈ 2.37 MB',
              '10 × 267.82 = 2,678.2 MB', '267.82 + 10 × 2.96 = 297.4 MB', '267.82 + 10 × 2.37 = 291.5 MB',
              '0.27 GB against 0.28 GB', 'about 26%', 'about 90 times more weights than LoRA', 'only a quarter more than the head',
              'about 105.18 GB', '26.36 GB', '13.21 GB', 'about 3.3 GB', '105.18 GB']:
        on_text(num, s)
    for s in ['12 layers × 2 matrices × 8 × (768 + 768) = 294,912; plus 1,538 = 296,450',
              '(109,482,240 + 1,538) × 4 + 296,450 × 16 = 437,935,112 + 4,743,200 = 442,678,312 B ≈ 0.44 GB',
              '109,483,778 × 16 = 1,751,740,448 B ≈ 1.75 GB', '10 × 66,955,010 × 4 B = 2,678,200,400 B ≈ 2,678.2 MB',
              '267.82 MB + 10 × 2.958344 MB = 297.4 MB', '32 × 2 × 8 × 8,192 = 4,194,304; trainable 4,202,498',
              '(6,573,522,944 + 8,194) × 2 + 4,202,498 × 16 = 13,147,062,276 + 67,239,968 = 13,214,302,244 B ≈ 13.21 GB']:
        on_page(num, s, '(answer-box reason)')
    eq(guess_right(num, 'g-head'), 'About the same', 'memory guess')
    eq(guess_right(num, 'g-store'), 'About 297 MB', 'disk guess')
    check_answers(num, [plan25('base', 'lora')['trainable'], '%.2f' % (plan25('base', 'lora')['mem'] / 1e9),
                        '%.2f' % (plan25('base', 'full')['mem'] / 1e9), '%.1f' % (disk25('distil', 'full', 10) / 1e6),
                        '%.1f' % (disk25('distil', 'lora', 10) / 1e6), '%.2f' % (plan25('dec7', 'lora', 2)['mem'] / 1e9)])
    # results checker on the practice values
    c = check25(2.6, 1.7, 0.5, 0.886, 0.878, 0.804)
    eq(('%.1f' % c['save'], '%.1f' % c['gap'], '%.1f' % c['gaph'], '%.2f' % c['xf'], '%.2f' % c['xl'], '%.2f' % c['xh']),
       ('34.6', '0.8', '8.2', '1.53', '1.42', '0.23'), 'results checker practice values')
    # JS against Python
    cases = [(k, m, fb, r) for k in MODELS25 for m in ('full', 'lora', 'head') for fb in (4, 2) for r in (1, 4, 8, 16, 64)]
    rs = [(2.6, 1.7, 0.5, 0.886, 0.878, 0.804), (3.1, 2.2, 0.6, 0.9, 0.88, 0.8), (2.0, 2.4, 0.4, 0.88, 0.88, 0.7), (0, 0, 0, 0.5, 0.5, 0.5)]
    js = node_eval(num, 'const C = %s, R = %s; const o = {p: C.map(c => M.plan(c[0], c[1], c[2], c[3])), d: [], r: R.map(x => M.check.apply(null, x)),'
                        'a: R.map(x => M.advice(M.check.apply(null, x))[0]), bad: M.check(1, NaN, 1, 1, 1, 1).ok, fits: []};'
                        'for (const k of ["distil", "base", "dec7"]) for (const m of M.METHODS) for (const n of [1, 3, 10]) o.d.push(M.disk(k, m, n));'
                        'for (const k of ["distil", "base", "dec7"]) for (const b of [4, 2]) { const P = M.plans(k, b); o.fits.push(M.METHODS.map(m => P[m].fits)); }'
                        'return o;' % (json.dumps(cases), json.dumps(rs)))
    for cs, g2 in zip(cases, js['p']):
        w = plan25(*cs)
        for k in ('trainable', 'mem', 'file'):
            eq(g2[k], w[k], 'JS plan %r %s' % (cs, k))
    i = 0
    for k in ('distil', 'base', 'dec7'):
        for m in ('full', 'lora', 'head'):
            for n in (1, 3, 10):
                eq(js['d'][i], disk25(k, m, n), 'JS disk %s %s %d' % (k, m, n))
                i += 1
    i = 0
    for k in ('distil', 'base', 'dec7'):
        for b in (4, 2):
            eq(js['fits'][i], [plan25(k, m, b)['mem'] <= 16e9 for m in ('full', 'lora', 'head')], 'JS fits %s %d' % (k, b))
            i += 1
    for x, g2 in zip(rs, js['r']):
        w = check25(*x)
        for k in ('gap', 'gaph', 'xf', 'xl', 'xh'):
            close(g2[k], w[k], 'JS check %r %s' % (x, k))
        if w['save'] is None:
            eq(g2['save'], None, 'JS check save undefined')
        else:
            close(g2['save'], w['save'], 'JS check save %r' % (x,))
    eq(js['a'], ['ok', 'wait', 'bad', 'ok'], 'JS advice colours')
    eq(js['bad'], False, 'JS check rejects a missing value')


CHECKS = {'2.1': v21, '2.2': v22, '2.3': v23, '2.4': v24, '2.5': v25}


def main():
    for num in WANT:
        nb = check_notebook(num)
        check_html(num)
        check_viva(num, nb)
        if num in CHECKS:
            CHECKS[num](nb)
        print('ok', num)
    print('all checks passed:', COUNT[0])


if __name__ == '__main__':
    main()
