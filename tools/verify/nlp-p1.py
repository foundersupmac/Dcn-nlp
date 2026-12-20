#!/usr/bin/env python3
"""Verifier for Advanced NLP 484P Unit 1 practicals 1.1 to 1.7.

Checks every notebook (valid nbformat 4.5 JSON, cell ids, code compiles, required sections,
first cell installs with %pip, no hard-coded tokens, Colab link) and recomputes every number
shown on the explainer pages. Each page's own JavaScript model is also run in node and compared
with the Python on many cases.

Run: python3 tools/verify/nlp-p1.py      (needs python3 and node)
"""
import ast, html, json, math, os, random, re, subprocess, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')) + '/'
COLAB = 'https://colab.research.google.com/github/foundersupmac/Dcn-nlp/blob/main/nlp/notebooks/'
NB = ['1.1-hf-ecosystem', '1.2-tokenization', '1.3-text-classification', '1.4-ner',
      '1.5-question-answering', '1.6-text-generation', '1.7-inspecting-outputs']
ALLOWED_MODELS = {
    'distilbert-base-uncased-finetuned-sst-2-english', 'distilgpt2', 't5-small', 'bert-base-uncased',
    'distilbert-base-uncased', 'gpt2', 'google/flan-t5-small', 'xlm-roberta-base',
    'typeform/distilbert-base-uncased-mnli', 'dslim/bert-base-NER', 'distilbert-base-cased-distilled-squad',
    'cornell-movie-review-data/rotten_tomatoes',
}
fails = 0
count = 0


def check(cond, msg):
    global fails, count
    count += 1
    if not cond:
        fails += 1
        print('  FAIL:', msg)


def page(folder):
    with open(ROOT + 'nlp/practicals/unit-1/%s/index.html' % folder, encoding='utf-8') as f:
        raw = f.read()
    text = html.unescape(re.sub(r'<[^>]+>', ' ', raw))
    return raw, re.sub(r'\s+', ' ', text)


def on_page(folder, *needles):
    raw, text = page(folder)
    for n in needles:
        check(n in text or n in raw, '%s shows %r' % (folder, n))


def node(folder, expr):
    """Run page.js with no DOM in node and return JSON.stringify(expr)."""
    js = ("const vm=require('vm'),fs=require('fs');vm.runInThisContext(fs.readFileSync(%s,'utf8'));"
          "process.stdout.write(JSON.stringify(%s));") % (
        json.dumps(ROOT + 'nlp/practicals/unit-1/%s/page.js' % folder), expr)
    out = subprocess.run(['node', '-e', js], capture_output=True, text=True, timeout=120)
    if out.returncode:
        print(out.stderr[:2000])
        check(False, folder + ' node run')
        return None
    return json.loads(out.stdout)


# ------------------------------------------------------------------ notebooks
def check_notebook(name):
    p = ROOT + 'nlp/notebooks/%s.ipynb' % name
    with open(p, encoding='utf-8') as f:
        nb = json.load(f)
    check(nb.get('nbformat') == 4 and nb.get('nbformat_minor') == 5, name + ' nbformat 4.5')
    md = nb.get('metadata', {})
    check(md.get('kernelspec', {}).get('name') == 'python3', name + ' kernelspec python3')
    check('colab' in md, name + ' colab metadata')
    ids = [c.get('id') for c in nb['cells']]
    check(all(i and re.fullmatch(r'[A-Za-z0-9_-]{1,64}', i) for i in ids) and len(set(ids)) == len(ids), name + ' cell ids valid and unique')
    codes, mds = [], []
    for c in nb['cells']:
        check(set(c) >= {'id', 'cell_type', 'metadata', 'source'}, name + ' cell keys')
        check(isinstance(c['source'], list) and all(isinstance(x, str) for x in c['source']), name + ' source is a list of lines')
        if c['cell_type'] == 'code':
            check(c.get('execution_count') is None and c.get('outputs') == [], name + ' code cell is clean')
            codes.append(''.join(c['source']))
        else:
            check(c['cell_type'] == 'markdown', name + ' only markdown and code cells')
            mds.append(''.join(c['source']))
    check(codes and codes[0].startswith('%pip install -q '), name + ' first code cell installs with %pip install -q')
    pins = re.findall(r'"([a-z_-]+)>=([\d.]+)"', codes[0])
    check(len(pins) >= 2 and 'transformers' in dict(pins), name + ' pinned-at-least versions: %s' % pins)
    for i, src in enumerate(codes):
        stripped = '\n'.join(l for l in src.split('\n') if not l.lstrip().startswith(('!', '%')))
        try:
            ast.parse(stripped)
            ok = True
        except SyntaxError as e:
            ok = False
            print('   ', name, 'code cell', i, e)
        check(ok, '%s code cell %d compiles' % (name, i))
        check(not re.search(r'^\s+[!%]', src, re.M), '%s code cell %d has no indented magic' % (name, i))
    alltext = '\n'.join(mds + codes)
    for sec in ['## Aim', '## What you will learn', '## Theory recap', '## Task 1', '## Try it yourself', '## Quiz',
                '## What to write in your record book', 'Open In Colab', '<details>']:
        check(sec in alltext, '%s has %r' % (name, sec))
    check((COLAB + name + '.ipynb') in mds[0], name + ' Colab badge link correct')
    check('colab-badge.svg' in mds[0], name + ' Colab badge image')
    check(not re.search(r'hf_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|token\s*=\s*["\'][A-Za-z0-9_]{8,}', alltext), name + ' no hard-coded token')
    check('approximate' in mds[0].lower(), name + ' says expected outputs are approximate')
    for m in re.findall(r'(?:from_pretrained|model=|pipeline\([^)]*model=|load_dataset)\(?\s*"([^"]+)"', alltext):
        check(m in ALLOWED_MODELS, '%s uses a known small public model: %s' % (name, m))
    names = set(re.findall(r'"((?:[\w-]+/)?[\w.-]+(?:uncased|cased|english|NER|squad|gpt2|small|mnli|base)[\w.-]*)"', alltext))
    for m in names:
        check(m in ALLOWED_MODELS, '%s model id in allowed list: %s' % (name, m))
    tries = sum(1 for m in mds if m.startswith('**Exercise'))
    check(tries >= 3, name + ' has at least 3 exercises')
    quiz = [m for m in mds if m.startswith('## Quiz')][0]
    check(quiz.count('<details>') >= 4, name + ' quiz has at least 4 questions')
    check(not re.search('[\u2013\u2014]', alltext), name + ' no long dashes')
    return nb, codes


# ------------------------------------------------------------------ 1.1
def v11():
    f = 'p1-1'
    models = {
        'bert-base-uncased': (12, 768, 30522, 512), 'distilbert-base-uncased': (6, 768, 30522, 512),
        'gpt2': (12, 768, 50257, 1024), 'distilgpt2': (6, 768, 50257, 1024),
    }
    est = {}
    for k, (L, d, V, P) in models.items():
        blocks, emb, pos = L * 12 * d * d, V * d, P * d
        est[k] = (blocks, emb, pos, blocks + emb + pos)
    d = 512
    est['t5-small'] = (6 * 12 * d * d + 6 * 16 * d * d, 32128 * d, 0, 6 * 12 * d * d + 6 * 16 * d * d + 32128 * d)
    for k, v in est.items():
        print('  1.1 estimate %-24s blocks %11d emb %11d pos %8d total %11d = %.1f M' % ((k,) + v + (v[3] / 1e6,)))
    assert est['gpt2'][3] == 124318464 and est['bert-base-uncased'][3] == 108768768
    assert est['distilbert-base-uncased'][3] == 66301440 and est['distilgpt2'][3] == 81851136 and est['t5-small'][3] == 60489728
    on_page(f, '108.8 M', '66.3 M', '124.3 M', '81.9 M', '60.5 M', '84,934,656', '38,597,376', '786,432', '124,318,464',
            '108,768,768', '42.5 + 23.4 + 0.4 = 66.3 M', '18.9 + 25.2 + 16.4 = 60.5 M', '768 ÷ 12 = 64', '3072 = 4 × 768')
    check(round(30522 * 768 / 1e6, 1) == 23.4 and round(42467328 / 1e6, 1) == 42.5, '1.1 parts')
    js = node(f, '{gpt2:P11.estimate(P11.MODELS.gpt2),t5:P11.estimate(P11.MODELS["t5-small"]),db:P11.estimate(P11.MODELS["distilbert-base-uncased"]),b:P11.estimate(P11.MODELS["bert-base-uncased"]),dg:P11.estimate(P11.MODELS.distilgpt2)}')
    if js:
        for key, name in [('gpt2', 'gpt2'), ('t5', 't5-small'), ('db', 'distilbert-base-uncased'), ('b', 'bert-base-uncased'), ('dg', 'distilgpt2')]:
            check(js[key]['total'] == est[name][3] and js[key]['emb'] == est[name][1], '1.1 JS estimate matches Python for ' + name)



# ------------------------------------------------------------------ 1.2
def wp_py(text, vocab):
    words = []
    for w in text.lower().split():
        words += re.findall(r'[a-z0-9]+|[^a-z0-9\s]', w)
    out = []
    for w in words:
        i, pieces = 0, []
        while i < len(w):
            j = len(w)
            while j > i and ((('##' if i else '') + w[i:j]) not in vocab):
                j -= 1
            if j == i:
                pieces = None
                break
            pieces.append(('##' if i else '') + w[i:j])
            i = j
        out += pieces if pieces is not None else ['[UNK]']
    return out


def batch_py(texts, padding, trunc, m, vocab):
    rows = []
    for t in texts:
        body = wp_py(t, vocab)
        cut = 0
        if trunc and len(body) + 2 > m:
            cut = len(body) + 2 - m
            body = body[:m - 2]
        rows.append((len(body) + 2, cut))
    lens = [r[0] for r in rows]
    target = max(lens) if padding == 'longest' else m if padding == 'max_length' else None
    out = [max(n, target) if target else n for n in lens]
    pads = sum(o - n for o, n in zip(out, lens))
    okshape = len(set(out)) == 1
    return okshape, (len(texts), out[0]) if okshape else None, pads, sum(r[1] for r in rows)


def v12():
    f = 'p1-2'
    # guess and check numbers
    assert (11 - 7) + (11 - 11) + (11 - 5) == 10
    assert (9 - 9) + (9 - 4) + (9 - 6) == 8
    lens = [9, 4, 6]
    assert sum(max(0, 5 - n) for n in lens) == 1
    on_page(f, '(11 − 7) + (11 − 11) + (11 − 5) = 4 + 0 + 6 = 10', '(9 − 9) + (9 − 4) + (9 − 6) = 0 + 5 + 3 = 8', 'Shape 3 × 5, 1 pad',
            '30,522', '50,257', '250,002', 'ID 101', 'ID 102', '(0, 0)')
    js = node(f, '{WP:P12.WP,BATCH:P12.BATCH}')
    if not js:
        return
    vocab = set(js['WP'])
    rng = random.Random(12)
    words = ['saree', 'sareeeee', 'soooo', 'nice', 'upi', 'payments', 'Paid', 'by', 'qzx', 'Meera\'s', 'delivered.', 'thank', 'you!', 'abc123', 'refund', 'xyz,']
    cases = [' '.join(rng.choice(words) for _ in range(rng.randint(1, 8))) for _ in range(150)]
    got = node(f, 'JSON.parse(%s).map(t=>P12.wordpiece(t))' % json.dumps(json.dumps(cases)))
    bad = [c for c, g in zip(cases, got) if wp_py(c, vocab) != g]
    check(not bad, '1.2 JS WordPiece toy matches Python on %d random messages (%d differ)' % (len(cases), len(bad)))
    print('  1.2 WordPiece toy checked on %d random messages' % len(cases))
    combos = [(p, t, m) for p in ['false', 'longest', 'max_length'] for t in [True, False] for m in range(4, 17)]
    gotb = node(f, 'JSON.parse(%s).map(c=>{const b=P12.buildBatch(P12.BATCH,c[0],c[1],c[2]);return [b.ok,b.shape,b.pads,b.cut]})' % json.dumps(json.dumps(combos)))
    for c, g in zip(combos, gotb):
        okshape, shape, pads, cut = batch_py(js['BATCH'], c[0], c[1], c[2], vocab)
        check(g[0] == okshape and (g[1] == list(shape) if shape else g[1] is None) and g[2] == pads and g[3] == cut, '1.2 batch builder %s: JS %s, Python %s' % (c, g, (okshape, shape, pads, cut)))
    print('  1.2 batch builder checked on %d settings; default (longest, True, 8): %s' % (len(combos), batch_py(js['BATCH'], 'longest', True, 8, vocab)))
    check(batch_py(js['BATCH'], 'longest', True, 8, vocab) == (True, (3, 8), 6, 8), '1.2 default batch')


# ------------------------------------------------------------------ 1.3
def softmax(z):
    m = max(z)
    e = [math.exp(x - m) for x in z]
    t = sum(e)
    return [x / t for x in e]


def v13():
    f = '1.3'
    p = 1 / (1 + math.exp(-4.4))
    print('  1.3 logits [-2.1, 2.3]: p(POSITIVE) = %.5f' % p)
    assert round(p, 3) == 0.988 and abs(softmax([-2.1, 2.3])[1] - p) < 1e-12
    assert round(1 + math.exp(-4.4), 4) == 1.0123
    pay = math.exp(3.4) / sum(math.exp(x) for x in [0.6, 3.4, -1.5, -1.8])
    print('  1.3 zero-shot single-label payment = %.4f, e^3.4 = %.2f, sum = %.2f' % (pay, math.exp(3.4), sum(math.exp(x) for x in [0.6, 3.4, -1.5, -1.8])))
    assert round(pay, 3) == 0.931 and round(math.exp(3.4), 2) == 29.96 and round(sum(math.exp(x) for x in [0.6, 3.4, -1.5, -1.8]), 2) == 32.17
    multi = 1 / (1 + math.exp(-5.5))
    assert round(multi, 3) == 0.996
    assert 6 / 8 == 0.75
    on_page('p1-3', '1 ÷ (1 + e^−4.4) = 1 ÷ 1.0123 ≈ 0.988', '29.96 ÷ 32.17 ≈ 0.931', '1 ÷ (1 + e^−5.5) ≈ 0.996', '6 ÷ 8 = 0.75 = 75%', 'POSITIVE 0.988')
    js = node('p1-3', 'P13.MSGS')
    labs_all = ['delivery', 'payment', 'quality', 'size', 'ticket']
    rng = random.Random(13)
    cases = []
    for mi in range(4):
        for _ in range(12):
            labs = [l for l in labs_all if rng.random() < 0.6] or ['payment']
            for multi_ in (False, True):
                cases.append((mi, labs, multi_))
    got = node('p1-3', 'JSON.parse(%s).map(c=>P13.zeroShot(P13.MSGS[c[0]],c[1],c[2]).map(x=>x.score))' % json.dumps(json.dumps(cases)))
    for (mi, labs, multi_), g in zip(cases, got):
        z = js[mi]['z']
        want = [softmax([z[l][1], z[l][0]])[1] for l in labs] if multi_ else softmax([z[l][0] for l in labs])
        check(all(abs(a - b) < 1e-12 for a, b in zip(want, g)), '1.3 zero-shot JS = Python %s' % ((mi, labs, multi_),))
    print('  1.3 zero-shot toy checked on %d cases' % len(cases))
    want = {(0, False): 0.931, (0, True): 0.996, (3, False): 0.681}
    for (mi, m), v in want.items():
        z = js[mi]['z']
        labs = labs_all[:4]
        sc = [softmax([z[l][1], z[l][0]])[1] for l in labs] if m else softmax([z[l][0] for l in labs])
        check(round(max(sc), 3) == v, '1.3 lab value %s = %s' % ((mi, m), v))
    z = js[3]['z']
    check(round(softmax([z[l][0] for l in labs_all])[4], 3) == 0.910, '1.3 IRCTC with ticket 0.910')
    got = node('p1-3', '[[2,-1],[-2.1,2.3],[1,1]].map(z=>P13.softmax(z))')
    check(abs(got[0][0] - softmax([2, -1])[0]) < 1e-12 and round(softmax([2, -1])[0], 3) == 0.953, '1.3 softmax JS = Python (0.953)')

def nb_code(name, needle):
    """Return the code cell of a notebook that contains needle."""
    with open(ROOT + 'nlp/notebooks/%s.ipynb' % name, encoding='utf-8') as f:
        nb = json.load(f)
    for c in nb['cells']:
        src = ''.join(c['source'])
        if c['cell_type'] == 'code' and needle in src:
            return src
    check(False, name + ' has a cell with ' + needle)
    return ''


def v14():
    f = '1.4'
    assert 2 * 4 + 1 == 9
    m = (0.997 + 0.993 + 0.991) / 3
    print('  1.4 Ahmedabad mean score = %.4f' % m)
    assert round(m, 4) == 0.9937
    on_page('p1-4', '2 × 4 + 1 = 9', '(0.997 + 0.993 + 0.991) ÷ 3 = 0.9937', '0.9937', '<b>13</b> of the 20 tokens')
    js = node('p1-4', '({TOK:P14.TOK,GOLD:P14.GOLD,SCORE:P14.SCORE,g:P14.group(P14.TOK,P14.GOLD,P14.SCORE),bad:P14.badBio(P14.GOLD)})')
    tok, gold, score = js['TOK'], js['GOLD'], js['SCORE']
    check(len(tok) == len(gold) == len(score) == 20, '1.4 20 toy tokens')
    check(sum(t != 'O' for t in gold) == 13, '1.4 13 tokens tagged')
    check([e['type'] for e in js['g']] == ['PER', 'LOC', 'MISC', 'ORG', 'ORG'], '1.4 five gold entities')
    check([e['word'] for e in js['g']] == ['Riya Patel', 'Ahmedabad', 'Patola', 'Meera Sarees', 'Flipkart'], '1.4 words rebuilt')
    check(js['bad'] == [], '1.4 gold tags are valid BIO')
    i = [e['word'] for e in js['g']].index('Ahmedabad')
    check(round(js['g'][i]['score'], 4) == 0.9937 and score[4:7] == [0.997, 0.993, 0.991], '1.4 lab Ahmedabad = 0.9937')
    # run the notebook's own group_entities (Task 5) on the toy tokens and compare with the page
    src = nb_code('1.4-ner', 'def group_entities')
    src = src[:src.index('\nfor ent in')]
    ns = {}
    exec(src, ns)
    text, offs = '', [(0, 0)]
    for t in tok:
        if t.startswith('##'):
            a = len(text); text += t[2:]
        else:
            if text and t not in '.,':
                text += ' '
            a = len(text); text += t
        offs.append((a, len(text)))
    offs.append((len(text), len(text)))

    class Off:
        def __init__(self, o): self.o = o
        def tolist(self): return [list(x) for x in self.o]
    tags_all = ['O', 'B-PER', 'I-PER', 'B-LOC', 'I-LOC', 'B-ORG', 'I-ORG', 'B-MISC', 'I-MISC']
    rng = random.Random(14)
    cases = [gold] + [[rng.choice(tags_all) for _ in tok] for _ in range(150)]
    got = node('p1-4', 'JSON.parse(%s).map(t=>[P14.group(P14.TOK,t,P14.SCORE),P14.badBio(t)])' % json.dumps(json.dumps(cases)))
    for tags, (g, bad) in zip(cases, got):
        py = ns['group_entities'](['O'] + tags + ['O'], [1.0] + score + [1.0], Off(offs), text)
        pj = [(e['type'], e['word'].replace(' .', '.'), round(e['score'], 3)) for e in g]
        check(py == pj, '1.4 notebook group_entities = page group for %s' % tags)
        want_bad = [k for k, t in enumerate(tags) if t.startswith('I-') and (k == 0 or tags[k - 1] == 'O' or tags[k - 1][2:] != t[2:])]
        check(bad == want_bad, '1.4 BIO rule check')
    print('  1.4 notebook grouping = page grouping on %d tag sequences' % len(cases))
    check(text == 'Riya Patel from Ahmedabad ordered a Patola saree from Meera Sarees on Flipkart.', '1.4 toy tokens rebuild the order: ' + text)
    nb = nb_code('1.4-ner', 'pipeline("ner"')
    check('Riya Patel from Ahmedabad ordered a Patola saree from Meera Sarees on Flipkart.' in nb, '1.4 notebook uses the same order')

def v15():
    assert round(0.70 * 0.80, 2) == 0.56 and round(0.6 * 0.5, 2) == 0.30
    js = node('p1-5', '({TOK:P15.TOK,S:P15.S,E:P15.E,PS:P15.PS,PE:P15.PE,s15:P15.spans(15).slice(0,3),s2:P15.spans(2).slice(0,3)})')
    ps, pe, tok = softmax(js['S']), softmax(js['E']), js['TOK']
    check(all(abs(a - b) < 1e-12 for a, b in zip(ps + pe, js['PS'] + js['PE'])), '1.5 softmax JS = Python')

    def best(maxlen):
        sp = [(ps[i] * pe[j], i, j) for i in range(len(tok)) for j in range(i, min(i + maxlen, len(tok)))]
        return sorted(sp, reverse=True)[:3]
    for m, key in ((15, 's15'), (2, 's2')):
        py = best(m)
        check([(i, j) for _, i, j in py] == [(x['i'], x['j']) for x in js[key]] and all(abs(a[0] - b['score']) < 1e-12 for a, b in zip(py, js[key])), '1.5 top spans JS = Python, max_answer_len %d' % m)
    b = best(15)[0]
    print('  1.5 toy best span %r: %.4f x %.4f = %.4f' % (' '.join(tok[b[1]:b[2] + 1]), ps[b[1]], pe[b[2]], b[0]))
    check(' '.join(tok[b[1]:b[2] + 1]) == '5 working days' and round(ps[9], 4) == 0.6988 and round(pe[11], 4) == 0.8039 and round(b[0], 4) == 0.5617, '1.5 toy best = 5 working days 0.5617')
    check(round(best(15)[1][0], 4) == 0.1385 and round(best(2)[0][0], 4) == 0.0378 and best(2)[0][1:] == (9, 9), '1.5 within... 0.1385; max 2 gives "5" 0.0378')
    on_page('p1-5', '0.70 × 0.80 = 0.56', '0.6988 × 0.8039 = 0.5617', '1 + ⌈180 ÷ 80⌉ = 1 + 3 = 4', '1 + ⌈(300 − 120) ÷ 80⌉ = 4')
    # windows: formula = simulation = JS
    cases = [(n, l, st) for n in range(60, 601, 20) for l in (80, 120, 160) for st in range(0, 61, 10)]
    got = node('p1-5', 'JSON.parse(%s).map(c=>P15.windows(c[0],c[1],c[2]))' % json.dumps(json.dumps(cases)))
    for (n, l, st), g in zip(cases, got):
        want = 1 if n <= l else 1 + math.ceil((n - l) / (l - st))
        check(len(g) == want and g[0][0] == 0 and g[-1][1] == n and all(b_[0] - a_[0] == l - st for a_, b_ in zip(g, g[1:])), '1.5 windows %s' % ((n, l, st),))
    print('  1.5 windows formula = JS on %d settings; (300, 120, 40) -> %d' % (len(cases), len(got[cases.index((300, 120, 40))])))
    check(len(got[cases.index((300, 120, 40))]) == 4, '1.5 guess 4 windows')
    # character spans quoted on the page, from the notebook's own policy string
    src = nb_code('1.5-question-answering', 'policy = (')
    ns = {}
    exec(src[src.index('policy = ('):src.index('qa = pipeline')], ns)
    pol = ns['policy']
    for ans, a, b_ in (('7 days', 28, 34), ('exchanged but not refunded', 67, 93), ('Gujarat', 186, 193), ('5 working days', 137, 151)):
        check(pol[a:b_] == ans and pol.index(ans) == a, '1.5 policy[%d:%d] = %r' % (a, b_, ans))
        on_page('p1-5', 'chars %d to %d' % (a, b_))

# ------------------------------------------------------------------ 1.6
def shape16(logits, T, k, p):
    full = softmax([z / T for z in logits])
    order = sorted(range(len(full)), key=lambda i: -full[i])
    keep = [k == 0 or order.index(i) < k for i in range(len(full))]
    sk = sum(f for f, kp in zip(full, keep) if kp)
    cum = 0.0
    for i in order:
        if not keep[i]:
            continue
        if cum >= p - 1e-12:
            keep[i] = False
        else:
            cum += full[i] / sk
    s = sum(f for f, kp in zip(full, keep) if kp)
    return full, keep, [f / s if kp else 0.0 for f, kp in zip(full, keep)]


def v16():
    f = 'p1-6'
    js = node(f, '({W:P16.WORDS,L:P16.LOGITS})')
    if not js:
        return
    L = js['L']
    check(L == sorted(L, reverse=True) and len(L) == 10, '1.6 toy logits sorted, 10 tokens')
    full, _, _ = shape16(L, 1, 0, 1)
    tot = sum(math.exp(z) for z in L)
    print('  1.6 e^3.2 = %.2f, sum e^z = %.2f, p(silk) = %.4f; T 0.5: %.4f; T 2: %.4f' % (math.exp(3.2), tot, full[0], shape16(L, 0.5, 0, 1)[0][0], shape16(L, 2, 0, 1)[0][0]))
    check(round(math.exp(3.2), 2) == 24.53 and round(tot, 2) == 67.13 and round(full[0], 3) == 0.365, '1.6 silk 24.53 / 67.13 = 0.365')
    check(round(shape16(L, 0.5, 0, 1)[0][0], 3) == 0.612 and round(shape16(L, 2, 0, 1)[0][0], 3) == 0.224, '1.6 silk 0.612 at T 0.5, 0.224 at T 2')
    check(round(sum(full[:5]), 3) == 0.897 and sum(shape16(L, 1, 0, 0.9)[1]) == 6, '1.6 first five add to 0.897, top-p 0.9 keeps 6')
    check(round(0.5 * 0.4, 2) == 0.20 and round(0.4 * 0.9, 2) == 0.36 and round(0.5 / 0.8, 3) == 0.625 and round(0.3 / 0.8, 3) == 0.375, '1.6 beam and top-p examples')
    on_page(f, '24.53 ÷ 67.13 ≈ 0.365', '0.612', '0.897', '0.5 × 0.4 = 0.20', '0.4 × 0.9 = 0.36', '0.5 ÷ 0.8 = 0.625', '0.3 ÷ 0.8 = 0.375', '50,257')
    # JS shape() = Python on a grid
    grid = [(T, k, p) for T in (0.1, 0.3, 0.5, 0.7, 1.0, 1.3, 1.6, 2.0) for k in range(0, 11) for p in (0.1, 0.3, 0.5, 0.75, 0.9, 0.95, 1.0)]
    got = node(f, 'JSON.parse(%s).map(c=>{const r=P16.shape(c[0],c[1],c[2]);return [r.keep,r.probs,r.n]})' % json.dumps(json.dumps(grid)))
    bad = 0
    for (T, k, p), (keep, probs, n) in zip(grid, got):
        _, pk, pp = shape16(L, T, k, p)
        if keep != pk or n != sum(pk) or any(abs(a - b) > 1e-12 for a, b in zip(probs, pp)):
            bad += 1
    check(bad == 0, '1.6 JS shape() = Python on %d settings (%d differ)' % (len(grid), bad))
    print('  1.6 shape() checked on %d settings' % len(grid))
    # sampler: never a removed token, frequencies close to the probabilities
    for (T, k, p) in ((1, 0, 1), (2, 0, 1), (1, 3, 1), (0.7, 0, 0.9)):
        _, keep, probs = shape16(L, T, k, p)
        s = node(f, 'P16.sample(P16.shape(%s,%s,%s).probs, 20000, 123)' % (T, k, p))
        freq = [s.count(i) / len(s) for i in range(10)]
        check(all(keep[i] for i in s), '1.6 sampler never draws a removed token %s' % ((T, k, p),))
        check(max(abs(a - b) for a, b in zip(freq, probs)) < 0.015, '1.6 sampler frequencies match probabilities %s' % ((T, k, p),))
    print('  1.6 sampler checked with 20,000 draws at 4 settings')
    src = '\n'.join(nb_code('1.6-text-generation', x) for x in ('top_k=0', 'num_beams=5', 'argmax()', 'cumsum'))
    for needle in ('top_k=0', 'do_sample=True', 'num_beams=5', 'no_repeat_ngram_size=2', 'set_seed(42)', 'pad_token_id=tok.eos_token_id', 'torch.cumsum'):
        check(needle in src, '1.6 notebook uses ' + needle)


# ------------------------------------------------------------------ 1.7
def attend(Q, K, V, scale):
    dk = len(K[0])
    div = math.sqrt(dk) if scale else 1
    S = [[sum(a * b for a, b in zip(q, k)) / div for k in K] for q in Q]
    W = [softmax(r) for r in S]
    O = [[sum(w[r] * V[r][c] for r in range(len(V))) for c in range(len(V[0]))] for w in W]
    return S, W, O


def v17():
    f = 'p1-7'
    js = node(f, '({TOK:P17.TOK,S:[0,1,2,3].map(h=>P17.scores(h)),W:[0,1,2,3].map(h=>P17.weights(h)),'
                 'sh:[["distilbert",11],["bert",11],["bert",40],["distilbert",2]].map(c=>P17.shapes(c[0],c[1])),'
                 'a:[[[1,0],[0,1]],[[2,0],[0,2]],[[1,-1],[0.5,3]]].map(Q=>[P17.attend(Q,P17.K0,P17.V0,true),P17.attend(Q,P17.K0,P17.V0,false)])})')
    if not js:
        return
    tok, N = js['TOK'], len(js['TOK'])
    check(N == 11 and tok[0] == '[CLS]' and tok[-1] == '[SEP]' and tok[9] == 'torn' and tok[2] == 'blouse', '1.7 toy sentence tokens')
    # independent Python rules for the four toy heads
    about = {3: {2: 4}, 4: {2: 4}, 5: {4: 3}, 7: {2: 2}, 8: {2: 4, 7: 2}, 9: {2: 4, 7: 2}}
    rules = [
        lambda i, j: 5 if (j == 0 if i == 0 else j == i - 1) else 0,
        lambda i, j: 4 if j == N - 1 else 1 if j == 0 else 0,
        lambda i, j: about[i].get(j, 0) if i in about else (3 if j == i else 0),
        lambda i, j: 5 if (j == N - 1 if i == N - 1 else j == i + 1) else 0,
    ]
    for h in range(4):
        S = [[rules[h](i, j) for j in range(N)] for i in range(N)]
        W = [softmax(r) for r in S]
        check(S == js['S'][h], '1.7 head %d scores JS = Python' % h)
        check(all(abs(a - b) < 1e-12 for r1, r2 in zip(W, js['W'][h]) for a, b in zip(r1, r2)), '1.7 head %d weights JS = Python' % h)
        check(all(abs(sum(r) - 1) < 1e-12 for r in W), '1.7 head %d rows sum to 1' % h)
    w = js['W']
    print('  1.7 row of torn: head0 was %.4f, head1 [SEP] %.4f, head2 blouse %.4f saree %.4f, head3 [SEP] %.4f' % (w[0][9][8], w[1][9][10], w[2][9][2], w[2][9][7], w[3][9][10]))
    check(round(w[0][9][8], 3) == 0.937 and round(w[1][9][10], 3) == 0.823 and round(w[2][9][2], 3) == 0.769 and round(w[3][9][10], 3) == 0.937 and round(w[0][0][0], 3) == 0.937, '1.7 head explorer values 0.937, 0.823, 0.769')
    check(abs(w[2][9][2] - math.exp(4) / (math.exp(4) + math.exp(2) + 9)) < 1e-12, '1.7 blouse = e^4 / (e^4 + e^2 + 9)')
    # shapes
    want = [((1, 11, 30522), 7, (1, 11, 768), 6, (1, 12, 11, 11), 64, 8712), ((1, 11, 30522), 13, (1, 11, 768), 12, (1, 12, 11, 11), 64, 17424),
            ((1, 40, 30522), 13, (1, 40, 768), 12, (1, 12, 40, 40), 64, 230400), ((1, 2, 30522), 7, (1, 2, 768), 6, (1, 12, 2, 2), 64, 288)]
    for s, wv in zip(js['sh'], want):
        check((tuple(s['logits']), s['nHidden'], tuple(s['hidden']), s['nAtt'], tuple(s['att']), s['dk'], s['weights']) == wv, '1.7 shapes %s' % (wv,))
    check(6 * 12 * 11 ** 2 == 8712 and 12 * 12 * 11 ** 2 == 17424 and 768 // 12 == 64, '1.7 weight counts')
    # attention by hand
    K0, V0 = [[1, 0], [0, 1]], [[1, 2], [3, 4]]
    for Q, (on, off) in zip([[[1, 0], [0, 1]], [[2, 0], [0, 2]], [[1, -1], [0.5, 3]]], js['a']):
        for scale, r in ((True, on), (False, off)):
            S, W, O = attend(Q, K0, V0, scale)
            check(all(abs(a - b) < 1e-12 for x, y in ((S, r['S']), (W, r['W']), (O, r['O'])) for r1, r2 in zip(x, y) for a, b in zip(r1, r2)), '1.7 attend JS = Python %s scale %s' % (Q, scale))
    _, W, O = attend([[1, 0], [0, 1]], K0, V0, True)
    _, Wn, On = attend([[1, 0], [0, 1]], K0, V0, False)
    r2 = lambda M: [[round(x, 2) for x in r] for r in M]
    print('  1.7 2 x 2 example: weights %s output %s; no scaling: %s %s' % (r2(W), r2(O), r2(Wn), r2(On)))
    check(r2(W) == [[0.67, 0.33], [0.33, 0.67]] and r2(O) == [[1.66, 2.66], [2.34, 3.34]], '1.7 Lecture 4 example')
    check(r2(Wn) == [[0.73, 0.27], [0.27, 0.73]] and r2(On) == [[1.54, 2.54], [2.46, 3.46]], '1.7 example without scaling')
    check(round(attend([[2, 0], [0, 2]], K0, V0, True)[1][0][0], 2) == 0.80, '1.7 Q = 2I gives 0.80')
    # layer norm check on the page
    x = [2, 4, 6, 8]
    mu = sum(x) / 4
    sd = math.sqrt(sum((a - mu) ** 2 for a in x) / 4)
    check(mu == 5 and round(sd, 3) == 2.236 and [round((a - mu) / sd, 2) for a in x] == [-1.34, -0.45, 0.45, 1.34], '1.7 layer norm of [2, 4, 6, 8]')
    on_page(f, '[[0.67, 0.33], [0.33, 0.67]]', '[[1.66, 2.66], [2.34, 3.34]]', '6 × 12 × 11² = 6 × 12 × 121 = 8,712', '768 ÷ 12 = 64',
            '(1, 10, 768)', '[−1.34, −0.45, 0.45, 1.34]', '30,522', '0.67 becomes 0.73', '6 + 1 = 7')
    src = '\n'.join(nb_code('1.7-inspecting-outputs', x) for x in ('output_hidden_states=True', 'q_lin', 'cosine_similarity(v[0]'))
    for needle in ('output_hidden_states=True', 'output_attentions=True', 'attn_implementation="eager"', 'math.sqrt(d_k)', 'torch.allclose(W, out.attentions[0][0, h]', 'hidden_states[0]'):
        check(needle in src, '1.7 notebook uses ' + needle)


# ------------------------------------------------------------------ main
def main():
    for n in NB:
        p = ROOT + 'nlp/notebooks/%s.ipynb' % n
        if not os.path.exists(p):
            check(False, n + ' notebook missing')
            continue
        check_notebook(n)
    for i, fn in enumerate([v11, v12, v13, v14, v15, v16, v17], 1):
        if os.path.exists(ROOT + 'nlp/practicals/unit-1/p1-%d/index.html' % i):
            fn()
        else:
            check(False, 'page p1-%d missing' % i)
    print('\n%d checks, %d failed' % (count, fails))
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
