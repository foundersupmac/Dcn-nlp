"""Build plans/index.html and plans/*.md from tools/plans_data.py.
Run from the site root: python3 tools/build_plans.py"""
import html, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from plans_data import DCN, NLP, NOTES

E = html.escape
os.makedirs("plans", exist_ok=True)

FIELDS = [("syllabus", "Syllabus topics"), ("story", "Story beat"), ("words", "Key words"),
          ("visual", "Main interactive visual"), ("example", "Worked example or numerical"),
          ("practical", "Linked practical"), ("read", "Read with")]


def lecture_html(L):
    rows = "".join(f'<div class="pf"><dt>{lab}</dt><dd>{E(L[k])}</dd></div>' for k, lab in FIELDS)
    ex = "".join(f"<li>{E(q)}</li>" for q in L["exam"])
    return (f'<details class="plan"><summary><span class="pn">L{L["n"]}</span>'
            f'<span class="pt">{E(L["title"])}</span></summary>'
            f'<dl class="pdl">{rows}<div class="pf"><dt>Exam questions</dt><dd><ul>{ex}</ul></dd></div></dl></details>')


def prac_html(block):
    rows = "".join(f'<tr><td>{E(a)}</td><td><b>{E(b)}</b><br><span class="dim">{E(e)}</span></td>'
                   f'<td>{E(c)}</td><td>{E(d)}</td></tr>' for a, b, c, d, e in block["items"])
    return (f'<h3>{E(block["unit"])}</h3><div class="tablewrap"><table class="t">'
            f'<tr><th>#</th><th>Practical and plan</th><th>Form</th><th>Theory from</th></tr>{rows}</table></div>')


def subject_html(S, sid):
    out = [f'<section class="part" id="{sid}" data-label="{E(S["name"])}">',
           f'<div class="part-head"><span class="part-num">{E(S["code"])}</span><span class="part-tag">Plan</span></div>',
           f'<h2>{E(S["name"])}</h2><p class="dim">{E(S["credits"])}</p><p class="dim"><b>Books:</b> {E(S["books"])}</p>']
    for i, U in enumerate(S["units"]):
        out.append(f'<h3 id="{sid}-u{i+1}">{E(U["name"])}</h3><div class="story"><span class="who">Story for this unit</span><p>{E(U["story"])}</p></div>')
        out += [lecture_html(L) for L in U["lectures"]]
    out.append(f'<h3 id="{sid}-p">Practicals</h3>')
    out += [prac_html(b) for b in S["practicals"]]
    out.append("</section>")
    return "\n".join(out)


page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Lecture and practical plans · DCN and Advanced NLP</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Public+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../assets/css/theme.css?v=9">
<script src="../assets/js/core.js"></script>
<style>
details.plan{{background:var(--panel);border:1px solid var(--rule-hard);border-radius:var(--radius-s);margin:10px 0;box-shadow:var(--shadow)}}
details.plan summary{{list-style:none;cursor:pointer;display:flex;gap:10px;align-items:center;padding:12px 14px;font-family:var(--display);font-weight:700;min-height:48px}}
details.plan summary::-webkit-details-marker{{display:none}}
details.plan summary::after{{content:"+";margin-left:auto;font-family:var(--mono);color:var(--signal);font-size:1.2rem}}
details.plan[open] summary::after{{content:"\\2212"}}
details.plan[open] summary{{border-bottom:1px dashed var(--rule-hard)}}
.pn{{font-family:var(--mono);font-size:.72rem;background:var(--signal-soft);color:var(--signal);border-radius:999px;padding:2px 9px;flex:none}}
.pdl{{margin:0;padding:6px 14px 12px}}
.pf{{padding:8px 0;border-bottom:1px solid var(--rule)}}
.pf:last-child{{border-bottom:0}}
.pf dt{{font-family:var(--mono);font-size:.62rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}}
.pf dd{{margin:2px 0 0;font-size:.95rem}}
.pf ul{{margin:4px 0 0;padding-left:18px}}
.jump{{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}}
.jump a{{font-size:.85rem;font-weight:600;text-decoration:none;border:1px solid var(--rule-hard);background:var(--panel);border-radius:999px;padding:6px 12px}}
</style>
</head>
<body data-home="../" data-crumb="&lt;b&gt;Plans&lt;/b&gt;">
<div class="wrap">
<header class="hero">
  <div class="eyebrow">Plan for review · nothing built yet</div>
  <h1>Lecture and practical plans</h1>
  <p class="lede">All 32 theory lectures and 46 practicals for both subjects, checked line by line against the two syllabi. Tap a lecture to open its plan.</p>
  <dl class="facts">
    <div><dt>DCN</dt><dd>16 lectures, 30 practicals</dd></div>
    <div><dt>Advanced NLP</dt><dd>16 lectures, 16 notebooks</dd></div>
    <div><dt>Every lecture has</dt><dd>Story, visual, numerical, exam questions</dd></div>
    <div><dt>Status</dt><dd>Waiting for your go</dd></div>
  </dl>
  <nav class="jump">
    <a href="#dcn-u1">DCN Unit 1</a><a href="#dcn-u2">DCN Unit 2</a><a href="#dcn-p">DCN practicals</a>
    <a href="#nlp-u1">NLP Unit 1</a><a href="#nlp-u2">NLP Unit 2</a><a href="#nlp-p">NLP notebooks</a><a href="#notes">Points to check</a>
  </nav>
</header>
<main>
{subject_html(DCN, "dcn")}
{subject_html(NLP, "nlp")}
<section class="part" id="notes" data-label="Points to check">
  <div class="part-head"><span class="part-num">Notes</span><span class="part-tag">Please read</span></div>
  <h2>Points to check</h2>
  <div class="trap"><span class="who">Flags</span><ul>{"".join(f"<li>{E(n)}</li>" for n in NOTES)}</ul></div>
</section>
</main>
<footer class="foot">Plan generated from tools/plans_data.py. Exam questions carry marks in brackets; no MCQs. Numericals rechecked in Python.</footer>
</div>
</body>
</html>
'''
open("plans/index.html", "w").write(page)


def md(S):
    o = [f'# {S["name"]} ({S["code"]}): lecture and practical plan', "", S["credits"], "", f'Books: {S["books"]}', ""]
    for U in S["units"]:
        o += [f'## {U["name"]}', "", f'Story: {U["story"]}', ""]
        for L in U["lectures"]:
            o += [f'### L{L["n"]}. {L["title"]}', ""]
            o += [f'- **{lab}:** {L[k]}' for k, lab in FIELDS]
            o += ["- **Exam questions:**"] + [f"  - {q}" for q in L["exam"]] + [""]
    o += ["## Practicals", ""]
    for b in S["practicals"]:
        o += [f'### {b["unit"]}', "", "| # | Practical | Form | Theory from | Plan |", "|---|---|---|---|---|"]
        o += [f"| {a} | {bb} | {c} | {d} | {e} |" for a, bb, c, d, e in b["items"]] + [""]
    o += ["## Points to check", ""] + [f"- {n}" for n in NOTES] + [""]
    return "\n".join(o)


open("plans/DCN-PLAN.md", "w").write(md(DCN))
open("plans/NLP-PLAN.md", "w").write(md(NLP))
print("built", sum(len(U["lectures"]) for S in (DCN, NLP) for U in S["units"]), "lectures,",
      sum(len(b["items"]) for S in (DCN, NLP) for b in S["practicals"]), "practicals")
