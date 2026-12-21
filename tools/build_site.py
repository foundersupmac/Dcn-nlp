#!/usr/bin/env python3
"""Build the index pages and practicals lists from what is on disk.

Writes: index.html, dcn/index.html, nlp/index.html, dcn/practicals/index.html,
nlp/practicals/index.html, notes/index.html, question-banks/index.html,
dcn/practicals/PRACTICALS.md, nlp/practicals/PRACTICALS.md.
Also writes assets/js/library-data.js (library name, subjects and the list of pages
that have progress ticks) and the page of any subject made with tools/new_subject.py.
Run tools/build_docs.py first so the notes and banks exist.
"""
import html, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = json.loads((ROOT / "site.json").read_text(encoding="utf-8"))
SUBJ = {s: json.loads((ROOT / s / "subject.json").read_text(encoding="utf-8")) for s in SITE["subjects"]}
DCN, NLP = SUBJ["dcn"], SUBJ["nlp"]

REPO = SITE["repo"]
COLAB = f"https://colab.research.google.com/github/{REPO}/blob/main/nlp/notebooks/"
CODESPACES = f"https://codespaces.new/{REPO}"
GH = f"https://github.com/{REPO}/blob/main/"
FOOT = ('<footer class="foot">Free interactive study material. '
        'Built to be read on a phone. Facts follow the reference books named in the syllabus; '
        'check page numbers against your own edition.</footer>')
E = html.escape

def head(title, desc, home, crumb, extra_css=""):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Public+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{home}assets/css/theme.css?v=9">
<style>
.links{{display:flex;flex-wrap:wrap;gap:6px}}
.links a{{display:inline-block;border:1px solid var(--rule-hard);border-radius:999px;padding:2px 10px;font-size:.82rem;font-weight:600;text-decoration:none;white-space:nowrap;background:var(--panel)}}
.links a.pdf{{color:var(--ink);border-color:var(--ink)}}
.links a.word{{color:var(--signal);border-color:var(--signal)}}
.links a.teach{{color:var(--ok);border-color:var(--ok)}}
.t small{{color:var(--muted)}}
{extra_css}
</style>
<script src="{home}assets/js/core.js"></script>
</head>
<body data-home="{home}" data-crumb="{E(crumb)}">
<div class="wrap">
"""

def tail():
    return f"</main>\n{FOOT}\n</div>\n</body>\n</html>\n"

def page_title(path, fallback):
    try:
        t = re.search(r"<title>([^<]*)</title>", path.read_text(encoding="utf-8")).group(1)
        parts = [p.strip() for p in html.unescape(t).split("·")]
        return parts[1] if len(parts) >= 3 else fallback
    except Exception:
        return fallback

def card(href, k, h3, p, live=True, status="Ready", attrs=""):
    st = f'<span class="status {"live" if live else "plan"}">{E(status)}</span>'
    if href:
        return f'<a class="card" href="{E(href)}"{attrs}><div class="k">{E(k)} · {st}</div><h3>{E(h3)}</h3><p>{E(p)}</p></a>'
    return f'<div class="card soon"><div class="k">{E(k)} · {st}</div><h3>{E(h3)}</h3><p>{E(p)}</p></div>'

def links(items):
    return '<div class="links">' + "".join(f'<a class="{c}" href="{E(h)}">{E(t)}</a>' for c, h, t in items) + "</div>"

# ------------------------------------------------------------------ data from disk
def dcn_practicals():
    out = []
    for grp in DCN["practicals"]:
        for pid, title, kind, lecs, desc in grp["items"]:
            u, n = pid.split(".")
            d = next((ROOT / f"dcn/practicals/unit-{u}").glob(f"p{int(n):02d}-*"), None)
            entry = {"id": pid, "unit": int(u), "kind": kind, "lecs": lecs, "desc": desc, "title": title,
                     "dir": d, "c": sorted(d.glob("*.c")) if d else []}
            if d and (d / "index.html").exists():
                entry["title"] = page_title(d / "index.html", title)
            out.append(entry)
    return out

def nlp_practicals():
    out = []
    nbs = {p.name.split("-")[0]: p for p in (ROOT / "nlp/notebooks").glob("*.ipynb")}
    for grp in NLP["practicals"]:
        for pid, title, kind, lecs, desc in grp["items"]:
            u = pid.split(".")[0]
            d = ROOT / f"nlp/practicals/unit-{u}/p{pid.replace('.', '-')}"
            entry = {"id": pid, "unit": int(u), "kind": kind, "lecs": lecs, "desc": desc, "title": title,
                     "dir": d if (d / "index.html").exists() else None, "nb": nbs.get(pid)}
            if entry["dir"]:
                entry["title"] = page_title(d / "index.html", title)
            out.append(entry)
    return out

def lectures(subj):
    S = SUBJ[subj]
    out = []
    for ui, unit in enumerate(S["units"], 1):
        for L in unit["lectures"]:
            n = L["n"]
            f = ROOT / f"{subj}/unit-{ui}/lecture-{n:02d}.html"
            out.append({"n": n, "unit": ui, "file": f if f.exists() else None,
                        "title": page_title(f, L["title"]) if f.exists() else L["title"],
                        "syllabus": L["syllabus"]})
    return out

# ------------------------------------------------------------------ subject pages
def revision_section(subj, short, home):
    n = f"{home}notes/{subj}/"
    q = f"{home}question-banks/{subj}/"
    cards = [
        card(f"{n}unit-1/{subj}-unit-1-notes.html", "Notes · Unit 1", "Unit 1 notes, all lectures",
             "Read on the page, or download the PDF or Word file."),
        card(f"{n}unit-2/{subj}-unit-2-notes.html", "Notes · Unit 2", "Unit 2 notes, all lectures",
             "Read on the page, or download the PDF or Word file."),
        card(f"{home}notes/index.html#{subj}", "Notes · Topic-wise", "One file per lecture",
             "16 topic notes, each as a web page, PDF and Word."),
        card(f"{q}{subj}-u1-student.html", "Question bank · Unit 1", "Unit 1 question bank",
             "1, 2 and 3 mark short answers, 5, 6 and 7 mark long answers and numericals."),
        card(f"{q}{subj}-u2-student.html", "Question bank · Unit 2", "Unit 2 question bank",
             "Conventions box and formula sheet first, then every section."),
        card(f"{q}{subj}-viva-student.html", "Viva bank", "Practical viva questions",
             "Questions an examiner may ask at the practical exam, for every practical."),
    ]
    return f"""<section class="part" id="more" data-label="Notes and question banks" data-goal="Revision material">
  <div class="part-head"><span class="part-num">Revision</span><span class="part-tag">PDF and Word</span></div>
  <h2>Notes and question banks</h2>
  <div class="cards">{''.join(cards)}</div>
  <p class="plain">Each unit bank has about 49 questions (about 98 for the subject), questions only. Find them on the <a href="{home}question-banks/index.html#{subj}">question banks page</a>.</p>
</section>
"""

def lecture_sections(subj, short, units):
    lecs = lectures(subj)
    s = ""
    for ui, (uid, label, goal, h2) in enumerate(units, 1):
        cs = "".join(
            card(f"unit-{ui}/lecture-{L['n']:02d}.html", f"Lecture {L['n']}", L["title"], L["syllabus"])
            if L["file"] else card(None, f"Lecture {L['n']}", L["title"], L["syllabus"], False, "Planned")
            for L in lecs if L["unit"] == ui)
        a, b = 8 * (ui - 1) + 1, 8 * ui
        s += f"""<section class="part" id="{uid}" data-label="{E(label)}" data-goal="{E(goal)}">
  <div class="part-head"><span class="part-num">{E(label)} · Lectures {a}–{b}</span><span class="part-tag">Theory</span></div>
  <h2>{E(h2)}</h2>
  <div class="cards">{cs}</div>
</section>
"""
    return s, lecs

def build_dcn():
    units = [("u1", "Unit 1", "Communication and networking: TCP/IP and OSI", "Communication and networking: TCP/IP and OSI"),
             ("u2", "Unit 2", "OSI layers: MAC, network, transport, application", "OSI layers")]
    secs, lecs = lecture_sections("dcn", "DCN", units)
    pr = dcn_practicals()
    ready = sum(1 for x in lecs if x["file"])
    pready = sum(1 for x in pr if x["dir"])
    s = head("Data Communication and Networking · Lectures and practicals",
             "DCN PG-C-DSC-422: 16 theory lectures, 30 practicals, notes and question banks.", "../", "<b>DCN</b>")
    s += f"""<header class="hero">
  <div class="eyebrow">PG-C-DSC-422 · 4 credits · 4 units</div>
  <h1>Data Communication and Networking</h1>
  <p class="lede">Units 1 and 2 are theory, taught in 16 lectures. Units 3 and 4 are practicals. The exam is fully theory, so every practical page also teaches the theory behind it.</p>
  <dl class="facts">
    <div><dt>Lectures</dt><dd>{ready} of 16 ready</dd></div>
    <div><dt>Practicals</dt><dd>{pready} of 30 ready</dd></div>
    <div><dt>Exam</dt><dd>Theory only</dd></div>
    <div><dt>Main books</dt><dd>Forouzan 5e, Tanenbaum 4e</dd></div>
  </dl>
</header>
<main>
{secs}<section class="part" id="pr" data-label="Practicals" data-goal="Units 3 and 4">
  <div class="part-head"><span class="part-num">Units 3 and 4</span><span class="part-tag">Practical</span></div>
  <h2>Practicals</h2>
  <div class="cards">
    {card("practicals/index.html", f"{pready} practicals", "All DCN practicals", "Unit 3: simulators with C programs. Unit 4: illustrated lab guides. Each has the theory you need and viva questions.")}
    {card("practicals/unit-3/p04-crc/index.html", "Unit 3 · Practical 3.4", "Cyclic Redundancy Check", "Step-through CRC on any input, the C program, the theory and viva questions.")}
    {card("practicals/unit-4/p05-lan/index.html", "Unit 4 · Practical 4.5", "Establishing a LAN", "A guided lab: cable, addresses, sharing and a ping test.")}
  </div>
</section>
{revision_section("dcn", "DCN", "../")}"""
    s += tail()
    (ROOT / "dcn/index.html").write_text(s, encoding="utf-8")
    return ready, pready

def build_nlp():
    units = [("t1", "Unit 1", "Transformer foundations and architecture", "Transformer foundations and architecture"),
             ("t2", "Unit 2", "Large language models and efficient adaptation", "Large language models and efficient adaptation")]
    secs, lecs = lecture_sections("nlp", "NLP", units)
    pr = nlp_practicals()
    ready = sum(1 for x in lecs if x["file"])
    pready = sum(1 for x in pr if x["dir"] and x["nb"])
    s = head("Advanced NLP · Lectures and notebooks",
             "Advanced NLP DSC-M-AIML-484: 16 theory lectures, 16 Colab notebooks, notes and question banks.", "../", "<b>NLP</b>")
    s += f"""<header class="hero">
  <div class="eyebrow">DSC-M-AIML-484 · 484T theory (2 credits) + 484P practical (2 credits)</div>
  <h1>Advanced NLP</h1>
  <p class="lede">From why bag-of-words fails, through attention and the Transformer, to fine-tuning and running large language models. Practicals are notebooks kept in this repo: open them in Google Colab, or in GitHub Codespaces.</p>
  <dl class="facts">
    <div><dt>Lectures</dt><dd>{ready} of 16 ready</dd></div>
    <div><dt>Notebooks</dt><dd>{pready} of 16 ready</dd></div>
    <div><dt>Exam</dt><dd>484T theory; 484P practical</dd></div>
    <div><dt>Main books</dt><dd>Jurafsky and Martin (SLP3); Tunstall et al.</dd></div>
  </dl>
</header>
<main>
{secs}<section class="part" id="pr" data-label="Practicals" data-goal="484P notebooks">
  <div class="part-head"><span class="part-num">484P</span><span class="part-tag">Notebooks</span></div>
  <h2>Practicals</h2>
  <div class="cards">
    {card("practicals/index.html", f"{pready} notebooks", "All NLP practicals", "Each practical has a page that explains it and a notebook that opens in Colab.")}
    {card("practicals/unit-1/p1-1/index.html", "Practical 1.1", "Hugging Face ecosystem", "Load a model and tokenizer and run three pipelines.")}
    {card(CODESPACES, "Codespaces", "Open the repo in Codespaces", "A ready Python setup in the browser, with the same notebooks.")}
  </div>
</section>
{revision_section("nlp", "NLP", "../")}"""
    s += tail()
    (ROOT / "nlp/index.html").write_text(s, encoding="utf-8")
    return ready, pready

# ------------------------------------------------------------------ practicals lists
def build_dcn_practicals():
    pr = dcn_practicals()
    s = head("DCN practicals · Units 3 and 4", "All 30 DCN practicals with simulators, C programs, guides and viva questions.",
             "../../", "<a href='../index.html'>DCN</a> / <b>Practicals</b>")
    ready = sum(1 for x in pr if x["dir"])
    s += f"""<header class="hero">
  <div class="eyebrow">PG-C-DSC-422 · Units 3 and 4</div>
  <h1>DCN practicals</h1>
  <p class="lede">All 30 practicals from the syllabus, with click-by-click steps written for someone who has never used the software. Programming practicals have a simulator, a C program to run in Code::Blocks, and a Packet Tracer part. Lab practicals are built in the free Cisco Packet Tracer, or done hands-on with free tools: VirtualBox and Ubuntu, Wireshark and Squid.</p>
  <dl class="facts">
    <div><dt>Unit 3</dt><dd>17 practicals</dd></div>
    <div><dt>Unit 4</dt><dd>13 practicals</dd></div>
    <div><dt>Ready</dt><dd>{ready} of 30</dd></div>
    <div><dt>Viva bank</dt><dd><a href="../../question-banks/dcn/dcn-viva-student.html">All practicals</a></dd></div>
  </dl>
</header>
<main>
<section class="part" id="start" data-label="Start here" data-goal="Computer basics and installing Code::Blocks before the first practical.">
  <div class="part-head"><span class="part-num">Before Practical 3.1</span><span class="part-tag">New to computers?</span></div>
  <h2>Start here</h2>
  <p>Never installed a program or opened Command Prompt? <a href="start-here/index.html">Start here</a> first: mouse and keys, downloading and installing, Command Prompt and Terminal, saving files, and installing Code::Blocks to run C programs. Packet Tracer is installed in <a href="unit-3/p17-packet-tracer/index.html#s-install">Practical 3.17</a>, VirtualBox and Ubuntu in <a href="unit-3/p15-linux-install/index.html#s-vbox">Practical 3.15</a>, and Wireshark in <a href="unit-3/p16-wireshark/index.html#s-install">Practical 3.16</a>.</p>
</section>
"""
    md = ["# DCN practicals (PG-C-DSC-422, Units 3 and 4)", "",
          "Every practical has a web page with the theory you need, the steps and viva questions. "
          "Open the site at https://foundersupmac.github.io/Dcn-nlp/dcn/practicals/", ""]
    for u, label, goal in ((3, "Unit 3", "Programming practicals"), (4, "Unit 4", "Lab and network setup practicals")):
        rows = ""
        md += [f"## Unit {u}", "", "| # | Practical | Type | Lectures | Files |", "|---|---|---|---|---|"]
        items = [x for x in pr if x["unit"] == u]
        for x in items:
            rel = x["dir"].relative_to(ROOT / "dcn/practicals").as_posix() + "/" if x["dir"] else None
            ls = []
            if rel:
                ls.append(("", rel + "index.html", "Open page"))
            for c in x["c"]:
                ls.append(("word", GH + c.relative_to(ROOT).as_posix(), c.name))
            title = f'<a href="{rel}index.html">{E(x["title"])}</a>' if rel else E(x["title"])
            rows += (f'<tr><td>{x["id"]}</td><td>{title}<br><small>{E(x["desc"])}</small></td>'
                     f'<td>{E(x["kind"])}<br><small>{E(x["lecs"])}</small></td><td>{links(ls)}</td></tr>')
            files = ", ".join([f"[page]({rel})"] + [f"[{c.name}]({c.relative_to(ROOT / 'dcn/practicals').as_posix()})" for c in x["c"]]) if rel else "planned"
            md.append(f"| {x['id']} | {x['title']} | {x['kind']} | {x['lecs']} | {files} |")
        md.append("")
        s += f"""<section class="part" id="u{u}" data-label="{label}" data-goal="{goal}">
  <div class="part-head"><span class="part-num">{label}</span><span class="part-tag">{len(items)} practicals</span></div>
  <h2>{label} practicals</h2>
  <div class="tablewrap"><table class="t list"><thead><tr><th>#</th><th>Practical and what it teaches</th><th>Type</th><th>Open</th></tr></thead><tbody>{rows}</tbody></table></div>
</section>
"""
    md += ["Viva questions for every practical: "
           "`question-banks/dcn/dcn-viva-student.*` (web page, PDF and Word).", ""]
    s += tail()
    (ROOT / "dcn/practicals/index.html").write_text(s, encoding="utf-8")
    (ROOT / "dcn/practicals/PRACTICALS.md").write_text("\n".join(md), encoding="utf-8")

def build_nlp_practicals():
    pr = nlp_practicals()
    (ROOT / "nlp/practicals").mkdir(exist_ok=True)
    s = head("Advanced NLP practicals · 484P", "All 16 NLP practicals: notebooks for Colab and Codespaces, explainer pages and viva questions.",
             "../../", "<a href='../index.html'>NLP</a> / <b>Practicals</b>")
    ready = sum(1 for x in pr if x["dir"] and x["nb"])
    s += f"""<header class="hero">
  <div class="eyebrow">DSC-M-AIML-484P · 2 credits · 16 practicals</div>
  <h1>Advanced NLP practicals</h1>
  <p class="lede">Each practical has a page that explains what you will do and why, and a notebook. Press Colab to run the notebook in Google Colab (a free GPU helps for Unit 2). Or open the whole repo in GitHub Codespaces.</p>
  <dl class="facts">
    <div><dt>Unit 1</dt><dd>7 notebooks</dd></div>
    <div><dt>Unit 2</dt><dd>9 notebooks</dd></div>
    <div><dt>Ready</dt><dd>{ready} of 16</dd></div>
    <div><dt>Codespaces</dt><dd><a href="{CODESPACES}">Open the repo</a></dd></div>
  </dl>
</header>
<main>
"""
    md = ["# Advanced NLP practicals (DSC-M-AIML-484P)", "",
          "Each practical has an explainer page and a notebook in `nlp/notebooks/`. "
          "Run a notebook in Google Colab with the Colab link, or open the repo in GitHub Codespaces "
          f"({CODESPACES}); the Python packages are listed in `nlp/notebooks/requirements.txt`.", ""]
    for grp, u in zip(NLP["practicals"], (1, 2)):
        rows = ""
        md += [f"## Unit {u}", "", "| # | Practical | Lectures | Notebook | Colab |", "|---|---|---|---|---|"]
        items = [x for x in pr if x["unit"] == u]
        for x in items:
            rel = x["dir"].relative_to(ROOT / "nlp/practicals").as_posix() + "/" if x["dir"] else None
            ls = []
            if rel:
                ls.append(("", rel + "index.html", "Open page"))
            if x["nb"]:
                ls.append(("teach", COLAB + x["nb"].name, "Colab"))
                ls.append(("word", GH + x["nb"].relative_to(ROOT).as_posix(), "Notebook"))
            title = f'<a href="{rel}index.html">{E(x["title"])}</a>' if rel else E(x["title"])
            rows += (f'<tr><td>{x["id"]}</td><td>{title}<br><small>{E(x["desc"])}</small></td>'
                     f'<td>{E(x["lecs"])}</td><td>{links(ls)}</td></tr>')
            nb = f"[{x['nb'].name}](../notebooks/{x['nb'].name})" if x["nb"] else "planned"
            colab = f"[Open in Colab]({COLAB}{x['nb'].name})" if x["nb"] else ""
            md.append(f"| {x['id']} | {x['title']} | {x['lecs']} | {nb} | {colab} |")
        md.append("")
        s += f"""<section class="part" id="u{u}" data-label="Unit {u}" data-goal="{E(grp['unit'])}">
  <div class="part-head"><span class="part-num">Unit {u}</span><span class="part-tag">{len(items)} practicals</span></div>
  <h2>{E(grp['unit'].split('·', 1)[-1].split('(')[0].strip())}</h2>
  <div class="tablewrap"><table class="t list"><thead><tr><th>#</th><th>Practical and what it teaches</th><th>Lectures</th><th>Open</th></tr></thead><tbody>{rows}</tbody></table></div>
</section>
"""
    md += ["Viva questions for every practical: "
           "`question-banks/nlp/nlp-viva-student.*` (web page, PDF and Word).", ""]
    s += f"""<section class="part" id="viva" data-label="Viva" data-goal="Viva questions">
  <div class="part-head"><span class="part-num">Viva</span><span class="part-tag">All practicals</span></div>
  <h2>Viva questions</h2>
  <p class="plain">The <a href="../../question-banks/nlp/nlp-viva-student.html">NLP viva bank</a> has questions for every practical.</p>
</section>
"""
    s += tail()
    (ROOT / "nlp/practicals/index.html").write_text(s, encoding="utf-8")
    (ROOT / "nlp/practicals/PRACTICALS.md").write_text("\n".join(md), encoding="utf-8")

# ------------------------------------------------------------------ notes and banks pages
def dl(base, label_prefix=""):
    return links([("", base + ".html", "Read"), ("pdf", base + ".pdf", "PDF"), ("word", base + ".docx", "Word")])

def build_notes():
    s = head("Notes · DCN and Advanced NLP", "Unit-wise and topic-wise notes for both subjects as web pages, PDF and Word.",
             "../", "<b>Notes</b>")
    s += """<header class="hero">
  <div class="eyebrow">Both subjects · unit-wise and topic-wise</div>
  <h1>Notes</h1>
  <p class="lede">Every lecture has its own notes: the idea in one minute, key ideas, definitions, formulas, worked examples, diagrams to draw and exam points. Read them here, or download the PDF or Word file.</p>
</header>
<main>
"""
    readme = ["# Notes", "", "Unit-wise and topic-wise notes for both subjects, as web pages, PDF and Word (DOCX).", "",
              "Source files are in `src/<subject>/LNN.md`. Rebuild everything with `python3 tools/build_docs.py`.", ""]
    for subj, name in (("dcn", "Data Communication and Networking"), ("nlp", "Advanced NLP")):
        rows = ""
        readme += [f"## {name}", ""]
        for L in lectures(subj):
            base = f"{subj}/unit-{L['unit']}/L{L['n']:02d}"
            if L["n"] in (1, 9):
                u = L["unit"]
                ub = f"{subj}/unit-{u}/{subj}-unit-{u}-notes"
                rows += f'<tr><td><b>Unit {u}</b></td><td><b>All notes for Unit {u} in one file</b></td><td>{dl(ub)}</td></tr>'
                readme.append(f"- Unit {u}, one file: [PDF]({ub}.pdf) · [Word]({ub}.docx)")
            rows += f'<tr><td>L{L["n"]}</td><td>{E(L["title"])}<br><small>{E(L["syllabus"])}</small></td><td>{dl(base)}</td></tr>'
            readme.append(f"  - L{L['n']} {L['title']}: [PDF]({base}.pdf) · [Word]({base}.docx)")
        readme.append("")
        s += f"""<section class="part" id="{subj}" data-label="{subj.upper()}" data-goal="{E(name)}">
  <div class="part-head"><span class="part-num">{subj.upper()}</span><span class="part-tag">16 lectures</span></div>
  <h2>{E(name)}</h2>
  <div class="tablewrap"><table class="t list"><thead><tr><th>#</th><th>Topic</th><th>Open</th></tr></thead><tbody>{rows}</tbody></table></div>
</section>
"""
    s += tail()
    (ROOT / "notes/index.html").write_text(s, encoding="utf-8")
    (ROOT / "notes/README.md").write_text("\n".join(readme), encoding="utf-8")

def build_banks():
    s = head("Question banks · DCN and Advanced NLP", "Question banks and practical viva banks for students, as web pages, PDF and Word.",
             "../", "<b>Question banks</b>")
    s += """<header class="hero">
  <div class="eyebrow">Both subjects · no MCQs</div>
  <h1>Question banks</h1>
  <p class="lede">Short answers of 1, 2 and 3 marks, long answers of 5, 6 and 7 marks, and numericals. Each unit starts with a conventions box and a formula sheet. About 49 questions per unit, so about 98 for each subject. These are student copies: questions only.</p>
</header>
<main>
"""
    readme = ["# Question banks", "",
              "No MCQs. Short answers of 1, 2 and 3 marks, long answers of 5, 6 and 7 marks, numericals where they fit. "
              "Each unit opens with a conventions box and a formula sheet.", "",
              "Student copies only (questions only), about 49 questions per unit, as a web page, PDF and Word (DOCX). "
              "The sources with model answers are kept privately, outside this repository. Rebuild with `python3 tools/build_docs.py`.", ""]
    for subj, name in (("dcn", "Data Communication and Networking"), ("nlp", "Advanced NLP")):
        rows = ""
        readme += [f"## {name}", ""]
        for key, label in ((f"{subj}-u1", "Unit 1 question bank"), (f"{subj}-u2", "Unit 2 question bank"),
                           (f"{subj}-viva", "Practical viva bank")):
            for kind in ("student",):
                base = f"{subj}/{key}-{kind}"
                tag = "Student copy" if kind == "student" else "Teacher copy, with answers"
                rows += f'<tr><td>{E(label)}</td><td>{E(tag)}</td><td>{dl(base)}</td></tr>'
                readme.append(f"- {label}, {tag.lower()}: [PDF]({base}.pdf) · [Word]({base}.docx)")
        readme.append("")
        s += f"""<section class="part" id="{subj}" data-label="{subj.upper()}" data-goal="{E(name)}">
  <div class="part-head"><span class="part-num">{subj.upper()}</span><span class="part-tag">2 units + viva</span></div>
  <h2>{E(name)}</h2>
  <div class="tablewrap"><table class="t list"><thead><tr><th>Bank</th><th>Copy</th><th>Open</th></tr></thead><tbody>{rows}</tbody></table></div>
</section>
"""
    s += tail()
    (ROOT / "question-banks/index.html").write_text(s, encoding="utf-8")
    (ROOT / "question-banks/README.md").write_text("\n".join(readme), encoding="utf-8")

# ------------------------------------------------------------------ progress index
def part_ids(path):
    """The id of every section.part with a data-label on a page, in order (these get the ticks)."""
    t = path.read_text(encoding="utf-8")
    return [m.group(1) for m in re.finditer(r'<section class="part[^"]*"[^>]*\bid="([^"]+)"[^>]*\bdata-label=', t)]

def tracked_pages():
    """Every lecture and practical page, with its subject, unit, kind, title and part ids."""
    pages = {}
    for slug, S in SUBJ.items():
        for f in sorted(ROOT.glob(f"{slug}/unit-*/lecture-*.html")):
            if "sample" in f.name: continue
            u = int(f.parent.name.split("-")[1])
            pages[f.relative_to(ROOT).as_posix()] = {"s": slug, "u": u, "k": "lecture",
                "t": page_title(f, f.stem), "p": part_ids(f)}
        for f in sorted(ROOT.glob(f"{slug}/practicals/unit-*/*/index.html")):
            u = int(f.parent.parent.name.split("-")[1])
            pages[f.relative_to(ROOT).as_posix()] = {"s": slug, "u": u, "k": "practical",
                "t": page_title(f, f.parent.name), "p": part_ids(f)}
    return {k: v for k, v in pages.items() if v["p"]}

def write_library_data():
    sb = SITE.get("supabase", {})
    data = {"name": SITE["name"], "tagline": SITE["tagline"], "credit": SITE["credit"],
            "supabase": {"url": sb.get("url", ""), "key": sb.get("key", "")},
            "subjects": [{"slug": s, "name": S["name"], "short": S.get("short", s.upper()), "code": S.get("code", ""),
                          "status": S.get("status", "live")} for s, S in SUBJ.items()],
            "pages": tracked_pages()}
    js = ("/* Made by tools/build_site.py from site.json and the pages. Do not edit by hand. */\n"
          "window.LIB = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    (ROOT / "assets/js/library-data.js").write_text(js, encoding="utf-8")
    return len(data["pages"]), sum(len(v["p"]) for v in data["pages"].values())

# ------------------------------------------------------------------ any new subject (tools/new_subject.py)
def build_generic(slug):
    S = SUBJ[slug]
    secs = ""
    for ui, unit in enumerate(S["units"], 1):
        cs = "".join(
            card(f"unit-{ui}/lecture-{L['n']:02d}.html", f"Lecture {L['n']}", L["title"], L.get("syllabus", ""))
            if (ROOT / slug / f"unit-{ui}/lecture-{L['n']:02d}.html").exists()
            else card(None, f"Lecture {L['n']}", L["title"], L.get("syllabus", ""), False, "Coming soon")
            for L in unit["lectures"])
        secs += f"""<section class="part" id="u{ui}" data-label="Unit {ui}" data-goal="{E(unit['name'])}">
  <div class="part-head"><span class="part-num">Unit {ui}</span><span class="part-tag">{len(unit['lectures'])} lectures</span></div>
  <h2>{E(unit['name'])}</h2>
  <div class="cards">{cs}</div>
</section>
"""
    s = head(f"{S['name']} · {SITE['name']}", S.get("summary", S["name"]), "../", f"<b>{E(S.get('short', slug.upper()))}</b>")
    s += f"""<header class="hero">
  <div class="eyebrow">{E(S.get('code', ''))}{' · ' + E(S['credits']) if S.get('credits') else ''}</div>
  <h1>{E(S['name'])}</h1>
  <p class="lede">{E(S.get('summary', ''))}</p>
</header>
<main>
{secs}"""
    s += tail()
    (ROOT / slug / "index.html").write_text(s, encoding="utf-8")

# ------------------------------------------------------------------ licence page
def build_licence():
    name, credit = SITE["name"], SITE["credit"]
    s = head(f"Licence · {name}", f"How you may use and share {name}.", "", "<b>Licence</b>")
    s += f"""<header class="hero">
  <div class="eyebrow">{E(name)} · licence</div>
  <h1>Free to use and share, with credit</h1>
  <p class="lede">You may copy, print, share and adapt everything you read here, for any purpose, as long as you give credit.</p>
</header>
<main>
<section class="part" id="content" data-label="Lessons" data-goal="CC BY 4.0">
  <div class="part-head"><span class="part-num">Lessons and notes</span><span class="part-tag">CC BY 4.0</span></div>
  <h2>Lessons, guides, notes and question banks</h2>
  <div class="plain"><p>These are under the <a href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0 licence (CC BY 4.0)</a>. When you share or adapt them:</p>
  <ol><li>Give credit: <b>From the {E(name)} by {E(credit)}, licensed under CC BY 4.0.</b></li>
  <li>Link to the licence.</li>
  <li>Say if you changed anything.</li></ol></div>
</section>
<section class="part" id="code" data-label="Code" data-goal="MIT">
  <div class="part-head"><span class="part-num">Code</span><span class="part-tag">MIT</span></div>
  <h2>Simulators, C programs and notebooks</h2>
  <div class="plain"><p>The code is under the MIT licence. You may reuse it freely; keep the copyright line and the licence text that come with it. Both licences are in the <a href="https://github.com/{REPO}">repository</a>.</p></div>
</section>
<section class="part" id="others" data-label="Not ours" data-goal="Other owners">
  <div class="part-head"><span class="part-num">Other owners</span><span class="part-tag">Their terms</span></div>
  <h2>What belongs to others</h2>
  <div class="plain"><p>Syllabus wording belongs to the university that wrote it. Books, papers, software and fonts named on the pages belong to their authors and makers, under their own terms.</p></div>
</section>
"""
    s += tail()
    (ROOT / "licence.html").write_text(s, encoding="utf-8")

# ------------------------------------------------------------------ account and privacy
ACCT_CSS = """
.acct-or{color:var(--muted);font-size:.9rem;margin:14px 0 4px}
.field input[type=email]{border:1.5px solid var(--rule-hard);background:var(--panel);color:var(--ink);border-radius:11px;padding:9px 11px;font-size:1rem;min-height:44px;width:100%}
.field input:focus{outline:none;border-color:var(--signal);box-shadow:0 0 0 4px var(--signal-soft)}
.acct-msg{min-height:1.4em;font-weight:600}
.acct-note{border-left:3px solid var(--ok);background:var(--ok-soft);padding:8px 12px;border-radius:8px}
.acct-sub{border:1px solid var(--rule-hard);background:var(--panel);border-radius:var(--radius-s);padding:10px 14px;margin:10px 0}
.acct-sub small{color:var(--muted)}
.acct-card img{width:100%;max-width:420px;border:1px solid var(--rule-hard);border-radius:12px;display:block}
.btn.danger{background:var(--panel);color:var(--bad);border:1.5px solid var(--bad)}
#acct h2{margin-top:26px}
.lib-bar{display:block;height:8px;border-radius:999px;background:var(--rule);overflow:hidden;margin:6px 0 2px}
.lib-bar i{display:block;height:100%;background:var(--ok);border-radius:999px}
"""

def build_account():
    name = SITE["name"]
    s = head(f"Your account · {name}", f"Sign in to keep your {name} progress on every device.", "", "<b>Account</b>", ACCT_CSS)
    s = s.replace("</head>", '<script src="assets/js/account-page.js?v=1" defer></script>\n</head>', 1)
    s += f"""<header class="hero">
  <div class="eyebrow">{E(name)} · your account</div>
  <h1>Keep your progress on every device</h1>
  <p class="lede">Signing in is free and optional. Your ticks and progress bars follow you to any phone or computer.</p>
</header>
<main>
<section class="part" id="account" data-label="Account" data-goal="Sign in">
  <div id="acct"><div class="plain"><p>Loading…</p></div></div>
  <noscript><p class="plain">This page needs JavaScript.</p></noscript>
</section>
"""
    s += tail()
    (ROOT / "account.html").write_text(s, encoding="utf-8")

def build_privacy():
    name = SITE["name"]
    s = head(f"Privacy · {name}", f"What {name} keeps about you, and how to delete it.", "", "<b>Privacy</b>")
    s += f"""<header class="hero">
  <div class="eyebrow">{E(name)} · privacy</div>
  <h1>What we keep, and how to delete it</h1>
  <p class="lede">You can use every page without signing in. Then nothing about you leaves your device.</p>
</header>
<main>
<section class="part" id="guest" data-label="Without sign-in" data-goal="Guests">
  <div class="part-head"><span class="part-num">Without sign-in</span><span class="part-tag">On your device</span></div>
  <h2>If you don't sign in</h2>
  <div class="plain"><p>Your ticks are saved in your browser on that device only. We never see them. Clearing your browser's data, or the Clear my progress button on the home page, removes them.</p></div>
</section>
<section class="part" id="account" data-label="With an account" data-goal="Signed in">
  <div class="part-head"><span class="part-num">With an account</span><span class="part-tag">Stored safely</span></div>
  <h2>If you sign in</h2>
  <div class="plain">
    <p>We keep only what the account needs:</p>
    <ul>
      <li><b>Your email address</b>, to sign you in. With Google sign-in, Google also shares your name, which we use as your display name.</li>
      <li><b>A display name</b>, which you can change on your account page. It appears only on progress cards you choose to share.</li>
      <li><b>Your ticks</b>: which parts of which pages you marked done, and when.</li>
    </ul>
    <p>We don't ask for your age, phone, college or roll number. We don't show ads, use trackers or sell anything.</p>
    <p>Your data is stored with Supabase, our database provider, in its Mumbai region. Rules in the database let each person read only their own ticks. The library's admins can see names, emails and roles to run the library. If you join a teacher's class later, that teacher will see your ticks for their class.</p>
  </div>
</section>
<section class="part" id="control" data-label="Your control" data-goal="Download and delete">
  <div class="part-head"><span class="part-num">Your control</span><span class="part-tag">Any time</span></div>
  <h2>Download or delete your data</h2>
  <div class="plain"><p>On <a href="account.html">your account page</a>, <b>Download my data</b> gives you everything we keep about you as a file. <b>Delete my account</b> removes your account and all your ticks for good. <b>Sign out</b> removes your progress from that device and keeps it in your account.</p>
  <p>If you are under 18, please sign in with a parent or guardian's knowledge, or use the library without signing in.</p></div>
</section>
"""
    s += tail()
    (ROOT / "privacy.html").write_text(s, encoding="utf-8")

# ------------------------------------------------------------------ home
def build_home(dl_, dp, nl, np_):
    name = SITE["name"]
    blurb = {"dcn": f"{dl_} theory lectures and {dp} practicals with simulators, C programs and lab guides.",
             "nlp": f"{nl} theory lectures and {np_} notebooks for Colab and Codespaces."}
    cards = []
    for slug, S in SUBJ.items():
        live = S.get("status", "live") == "live"
        cards.append(card(f"{slug}/index.html" if live else None, S.get("code", ""), S["name"],
                          blurb.get(slug, S.get("summary", "")), live, "Ready" if live else "Coming soon",
                          f' data-subject="{E(slug)}"'))
    s = head(f"{name} · Free interactive study material", f"{name}: free interactive lectures, practicals, notes and question banks.", "", "")
    s += f"""<header class="hero">
  <div class="eyebrow">{E(name)} · free to use and share</div>
  <h1>{E(SITE['tagline'])}</h1>
  <p class="lede">Lectures you can click through. Every idea starts with a story, every term has its own box with check questions, and every diagram moves only when you press Next. No sign-in needed.</p>
</header>
<main>
<section class="part" id="subjects" data-label="Subjects" data-goal="Pick a subject">
  <div class="part-head"><span class="part-num">Subjects</span><span class="part-tag">{len(SUBJ)}</span></div>
  <h2>Pick a subject</h2>
  <div class="cards">
    {''.join(cards)}
  </div>
</section>
<section class="part" id="mine" data-label="Your progress" data-goal="Progress on this device">
  <div class="part-head"><span class="part-num">Your progress</span><span class="part-tag">On this device</span></div>
  <h2>Your progress</h2>
  <div class="plain" id="lib-mine"><p>Tick <b>Mark done</b> at the end of each part of a lecture or practical. Your progress bars fill up here and on each subject page. They are saved on this phone or computer only.</p></div>
</section>
<section class="part" id="revise" data-label="Revise" data-goal="Notes and banks">
  <div class="part-head"><span class="part-num">Revise</span><span class="part-tag">PDF and Word</span></div>
  <h2>Notes and question banks</h2>
  <div class="cards">
    {card("notes/index.html", "All subjects", "Notes", "Unit-wise and topic-wise, as web pages, PDF and Word.")}
    {card("question-banks/index.html", "All subjects", "Question banks and viva banks", "Short and long questions and numericals, about 98 questions per subject.")}
  </div>
</section>
<section class="part" id="try" data-label="Try these first" data-goal="Sample pages">
  <div class="part-head"><span class="part-num">Start here</span><span class="part-tag">Samples</span></div>
  <h2>Try these first</h2>
  <div class="cards">
    {card("dcn/unit-1/lecture-01.html", "DCN · Lecture 1", "Why connect computers at all?", "Uses of networks, LAN, MAN, WAN and topologies, through Meera's saree shop in Surat.")}
    {card("dcn/practicals/unit-3/p04-crc/index.html", "DCN · Practical 3.4", "Cyclic Redundancy Check", "Type any data and generator, then step through the division at the sender and the receiver.")}
    {card("nlp/unit-1/lecture-04.html", "NLP · Lecture 4", page_title(ROOT / "nlp/unit-1/lecture-04.html", "Attention"), "Press through attention one step at a time.")}
  </div>
</section>
<section class="part" id="how" data-label="How to use" data-goal="Controls">
  <div class="part-head"><span class="part-num">How to use</span><span class="part-tag">Controls</span></div>
  <h2>How the pages work</h2>
  <div class="plain"><p><b>Next and Back</b> move a diagram one step. <b>Show answer</b> reveals an answer only after you have tried. <b>Parts</b> (top bar) jumps between sections. <b>Mark done</b> at the end of each part fills your progress bar. The Dark button switches to a dark screen for night study.</p>
  <p>Everything here is free to use and share with credit. See the <a href="licence.html">licence page</a> and the <a href="privacy.html">privacy page</a>.</p></div>
</section>
"""
    s += tail()
    (ROOT / "index.html").write_text(s, encoding="utf-8")

if __name__ == "__main__":
    a = build_dcn(); b = build_nlp()
    build_dcn_practicals(); build_nlp_practicals(); build_notes(); build_banks()
    for slug, S in SUBJ.items():
        if S.get("builder") == "generic":
            build_generic(slug)
    build_home(a[0], a[1], b[0], b[1])
    build_licence()
    build_account()
    build_privacy()
    print("DCN", a, "NLP", b, "tracked pages and parts", write_library_data())
