#!/usr/bin/env python3
"""Build notes, question banks and viva banks as HTML (site theme), DOCX and PDF.

Sources:
  notes/src/<subj>/LNN.md            one file per lecture
  ../../private/question-banks/src/<subj>-u<n>.md  bank with answers in ::: answer blocks (private)
  question-banks/src/viva/<subj>/*.md

Outputs:
  notes/<subj>/unit-<n>/LNN.{html,docx,pdf} and <subj>-unit-<n>-notes.{html,docx,pdf}
  question-banks/<subj>/<subj>-u<n>-student.{html,docx,pdf} and <subj>-viva-student.*
  teacher copies only in ../../private/question-banks/teacher/<subj>/

Needs pandoc, soffice (LibreOffice) and python-docx. Run from anywhere:
  python3 tools/build_docs.py [--no-pdf]
"""
import html, os, re, subprocess, sys, tempfile, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRIVATE = ROOT.parent.parent / "private" / "question-banks"   # answers: never inside the site or repo
TMP = Path(tempfile.mkdtemp(prefix="docs-"))
SUBJ = {
    "dcn": {"short": "DCN", "name": "Data Communication and Networking", "code": "PG-C-DSC-422",
            "units": {1: "Communication and networking: TCP/IP and OSI", 2: "OSI layers: MAC, network, transport, application"}},
    "nlp": {"short": "NLP", "name": "Advanced NLP", "code": "DSC-M-AIML-484",
            "units": {1: "Transformer foundations and architecture", 2: "Pre-trained models, fine-tuning and LLM practice"}},
}

# ---------------------------------------------------------------- markdown helpers
def shift_headings(md, by=1):
    out, fence = [], False
    for line in md.splitlines():
        if line.lstrip().startswith("```"):
            fence = not fence
        if not fence and re.match(r"^#{1,5} ", line):
            line = "#" * by + line
        out.append(line)
    return "\n".join(out)

def teacher_md(md):
    return re.sub(r"^::: answer\s*$", '::: {.answer custom-style="Answer"}', md, flags=re.M)

def student_md(md):
    out, skip = [], False
    for line in md.splitlines():
        if re.match(r"^::: answer\s*$", line):
            skip = True; continue
        if skip and re.match(r"^:::\s*$", line):
            skip = False; continue
        if not skip:
            out.append(line)
    s = "\n".join(out)
    s = s.replace("Every question below has a model answer written the way a student could write it in the exam.",
                  "Student copy: questions only. Your teacher has the copy with model answers.")
    return re.sub(r"\n{3,}", "\n\n", s)

def lecture_unit(n):
    return 1 if n <= 8 else 2

# ---------------------------------------------------------------- reference.docx
def make_reference():
    from docx import Document
    from docx.shared import Pt, RGBColor, Inches
    from docx.enum.style import WD_STYLE_TYPE
    from docx.oxml.ns import qn
    from docx.oxml import OxmlElement
    ref = TMP / "reference.docx"
    subprocess.run(["pandoc", "-o", str(ref), "--print-default-data-file", "reference.docx"], check=True)
    d = Document(str(ref))
    st = d.styles
    def font(s, size=None, bold=None, color=None, name="Calibri"):
        s.font.name = name
        rpr = s.element.get_or_add_rPr()
        rf = rpr.find(qn("w:rFonts"))
        if rf is None:
            rf = OxmlElement("w:rFonts"); rpr.append(rf)
        for a in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
            rf.set(qn(a), name)
        for a in ("w:asciiTheme", "w:hAnsiTheme", "w:cstheme", "w:eastAsiaTheme"):
            if rf.get(qn(a)) is not None:
                del rf.attrib[qn(a)]
        if size: s.font.size = Pt(size)
        if bold is not None: s.font.bold = bold
        if color: s.font.color.rgb = RGBColor.from_string(color)
    for name in ("Normal", "Body Text", "First Paragraph", "Compact"):
        if name in [x.name for x in st]:
            font(st[name], 11)
    font(st["Title"], 22, True, "1F2328")
    for lvl, size, color in ((1, 17, "1D4ED8"), (2, 14, "1F2328"), (3, 12, "1F2328"), (4, 11, "1F2328")):
        try:
            font(st[f"Heading {lvl}"], size, True, color)
            st[f"Heading {lvl}"].font.italic = False
        except KeyError:
            pass
    try:
        font(st["Source Code"], 9.5, name="Consolas")
    except KeyError:
        pass
    # Answer style: green text block with a green left border, for teacher copies
    if "Answer" not in [x.name for x in st]:
        a = st.add_style("Answer", WD_STYLE_TYPE.PARAGRAPH)
    else:
        a = st["Answer"]
    a.base_style = st["Normal"]
    font(a, 10.5, color="14532D")
    a.paragraph_format.left_indent = Inches(0.25)
    a.paragraph_format.space_after = Pt(4)
    ppr = a.element.get_or_add_pPr()
    bdr = OxmlElement("w:pBdr"); left = OxmlElement("w:left")
    for k, v in (("w:val", "single"), ("w:sz", "18"), ("w:space", "8"), ("w:color", "15803D")):
        left.set(qn(k), v)
    bdr.append(left); ppr.append(bdr)
    shd = OxmlElement("w:shd")
    for k, v in (("w:val", "clear"), ("w:color", "auto"), ("w:fill", "ECFDF3")):
        shd.set(qn(k), v)
    ppr.append(shd)
    # Page margins
    for sec in d.sections:
        sec.left_margin = sec.right_margin = Inches(0.8)
        sec.top_margin = sec.bottom_margin = Inches(0.75)
    d.save(str(ref))
    return ref


def fix_tables(docx_path):
    """Give every table thin borders and a shaded header row."""
    from docx import Document
    from docx.oxml.ns import qn
    from docx.oxml import OxmlElement
    d = Document(str(docx_path))
    for t in d.tables:
        tblPr = t._tbl.tblPr
        old = tblPr.find(qn("w:tblBorders"))
        if old is not None:
            tblPr.remove(old)
        b = OxmlElement("w:tblBorders")
        for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
            e = OxmlElement(f"w:{edge}")
            for k, v in (("w:val", "single"), ("w:sz", "4"), ("w:space", "0"), ("w:color", "B8BCC2")):
                e.set(qn(k), v)
            b.append(e)
        tblPr.append(b)
        if t.rows:
            for cell in t.rows[0].cells:
                tcPr = cell._tc.get_or_add_tcPr()
                shd = OxmlElement("w:shd")
                for k, v in (("w:val", "clear"), ("w:color", "auto"), ("w:fill", "EEF2FF")):
                    shd.set(qn(k), v)
                tcPr.append(shd)
    d.save(str(docx_path))

# ---------------------------------------------------------------- HTML page
DOC_CSS = """
.doc{background:var(--panel);border:1px solid var(--rule);border-radius:var(--radius);padding:18px 18px 8px;margin:14px 0 28px;box-shadow:var(--shadow)}
.doc h1{font-family:var(--display);font-size:1.6rem;line-height:1.2;margin:.2em 0 .4em}
.doc h2{font-family:var(--display);font-size:1.25rem;margin:1.6em 0 .4em;padding-top:.6em;border-top:1px solid var(--rule)}
.doc h3{font-size:1.05rem;margin:1.2em 0 .3em}
.doc h4{font-size:1rem;margin:1em 0 .3em}
.doc table{display:block;overflow-x:auto;border-collapse:collapse;margin:10px 0;font-size:.92rem;max-width:100%}
.doc th,.doc td{border:1px solid var(--rule-hard);padding:6px 8px;vertical-align:top;text-align:left}
.doc th{background:var(--signal-soft)}
.doc pre{background:var(--code-bg);color:var(--code-ink);border-radius:10px;padding:10px 12px;overflow-x:auto;font-size:.85rem}
.doc code{font-family:var(--mono);font-size:.9em}
.doc .answer{border-left:4px solid var(--ok);background:var(--ok-soft);border-radius:8px;padding:6px 12px;margin:6px 0 14px}
.doc .answer > :first-child{margin-top:4px}
.doc blockquote{border-left:4px solid var(--def);background:var(--def-soft);margin:10px 0;padding:6px 12px;border-radius:8px}
.dl{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0}
.dl a{display:inline-block;border:1px solid var(--rule-hard);border-radius:999px;padding:6px 14px;text-decoration:none;font-weight:600;background:var(--panel)}
.dl a.pdf{color:var(--ink);border-color:var(--ink)}
.dl a.word{color:var(--signal);border-color:var(--signal)}
.dl a.alt{color:var(--muted)}
.tag-teacher{display:inline-block;background:var(--ok-soft);color:var(--ok);border-radius:999px;padding:2px 10px;font-size:.8rem;font-weight:700}
"""

def page(title, crumb, home, body_html, downloads, eyebrow, extra_links=""):
    dl = "".join(f'<a class="{cls}" href="{html.escape(href)}">{html.escape(label)}</a>' for cls, href, label in downloads)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{html.escape(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Public+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{home}assets/css/theme.css?v=9">
<style>{DOC_CSS}</style>
<script src="{home}assets/js/core.js?v=8" defer></script>
</head>
<body data-home="{home}" data-crumb="{html.escape(crumb)}">
<div class="wrap">
<header class="hero">
  <div class="eyebrow">{html.escape(eyebrow)}</div>
  <div class="dl">{dl}{extra_links}</div>
</header>
<main>
<article class="doc">
{body_html}
</article>
</main>
<footer class="foot">Teaching material for DCN (PG-C-DSC-422) and Advanced NLP (DSC-M-AIML-484). The same text is in the PDF and Word files above.</footer>
</div>
</body>
</html>
"""

def prep(md):
    # "[MASK]: ..." at the start of a line would be read as a link definition; escape it.
    return re.sub(r"^(\s*(?:\d+\.|[-*])?\s*)\[([^\]\n]+)\]:", r"\1\\[\2\\]:", md, flags=re.M)

def pandoc_html(md):
    md = prep(md)
    p = subprocess.run(["pandoc", "-f", "markdown+fenced_divs-subscript-superscript", "-t", "html5", "--no-highlight", "--wrap=none"],
                       input=md, capture_output=True, text=True, check=True)
    return p.stdout

def pandoc_docx(md, out, ref, title):
    src = TMP / (out.stem + ".md")
    src.write_text(prep(md), encoding="utf-8")
    subprocess.run(["pandoc", "-f", "markdown+fenced_divs-subscript-superscript", "-o", str(out), "--reference-doc", str(ref),
                    "-M", f"title-meta={title}", "--wrap=none",
                    "-L", str(ROOT / "tools/answer-docx.lua"), str(src)], check=True)
    fix_tables(out)

# ---------------------------------------------------------------- jobs
def build():
    ref = make_reference()
    jobs = []  # (out_base Path, md for docs, md for html, title, crumb, home, eyebrow, extra)
    core_check = (ROOT / "assets/js/core.js").exists()
    assert core_check

    # Notes
    for subj, meta in SUBJ.items():
        srcdir = ROOT / "notes/src" / subj
        for u in (1, 2):
            outdir = ROOT / "notes" / subj / f"unit-{u}"
            outdir.mkdir(parents=True, exist_ok=True)
            parts = []
            for n in range(8 * (u - 1) + 1, 8 * u + 1):
                f = srcdir / f"L{n:02d}.md"
                md = f.read_text(encoding="utf-8")
                parts.append(md)
                title = md.splitlines()[0].lstrip("# ").strip()
                lec = f"../../../{subj}/unit-{u}/lecture-{n:02d}.html"
                crumb = (f"<a href='../../../{subj}/index.html'>{meta['short']}</a> / "
                         f"<a href='../../index.html'>Notes</a> / <b>L{n}</b>")
                jobs.append((outdir / f"L{n:02d}", md, md, f"Notes · {title} · {meta['short']}", crumb,
                             "../../../", f"{meta['short']} · Unit {u} · Notes for lecture {n}",
                             f'<a class="alt" href="{lec}">Open the lecture</a>'))
            head = (f"# {meta['short']} · Unit {u} notes\n\n*{meta['code']} · {meta['units'][u]} · "
                    f"Lectures {8*(u-1)+1} to {8*u}*\n\n")
            unit_md = head + "\n\n".join(shift_headings(p) for p in parts)
            crumb = (f"<a href='../../../{subj}/index.html'>{meta['short']}</a> / "
                     f"<a href='../../index.html'>Notes</a> / <b>Unit {u}</b>")
            jobs.append((outdir / f"{subj}-unit-{u}-notes", unit_md, unit_md,
                         f"{meta['short']} Unit {u} notes", crumb, "../../../",
                         f"{meta['short']} · Unit {u} · All notes in one file", ""))

    # Question banks. Only the student copies (questions only) go on the public site.
    # The sources with model answers, and the teacher copies built from them, stay in
    # PRIVATE (outside the site folder and the repo), as the teacher asked on Dec 19.
    for subj, meta in SUBJ.items():
        outdir = ROOT / "question-banks" / subj
        outdir.mkdir(parents=True, exist_ok=True)
        tdir = PRIVATE / "teacher" / subj
        tdir.mkdir(parents=True, exist_ok=True)
        crumb_u = lambda u: (f"<a href='../../{subj}/index.html'>{meta['short']}</a> / "
                             f"<a href='../index.html'>Question banks</a> / <b>Unit {u}</b>")
        for u in (1, 2):
            md = (PRIVATE / "src" / f"{subj}-u{u}.md").read_text(encoding="utf-8")
            for kind in ("student", "teacher"):
                m = teacher_md(md) if kind == "teacher" else student_md(md)
                first, rest = m.split("\n", 1)
                first = first + (" · Teacher copy with answers" if kind == "teacher" else " · Student copy")
                m = first + "\n" + rest
                jobs.append(((outdir if kind == "student" else tdir) / f"{subj}-u{u}-{kind}", m, m,
                             f"{meta['short']} Unit {u} question bank ({kind} copy)", crumb_u(u), "../../",
                             f"{meta['short']} · Unit {u} · Question bank · {kind.title()} copy", ""))
        # Viva bank
        vdir = ROOT / "question-banks/src/viva" / subj
        files = sorted(vdir.glob("*.md"), key=lambda p: [int(x) for x in p.stem.split(".")])
        body = "\n\n".join(shift_headings(f.read_text(encoding="utf-8")) for f in files)
        for kind in ("student", "teacher"):
            head = (f"# {meta['short']} · Practical viva bank · {'Teacher copy with answers' if kind == 'teacher' else 'Student copy'}\n\n"
                    f"*{meta['code']} · {len(files)} practicals · questions an examiner may ask at the practical exam*\n\n")
            m = head + (teacher_md(body) if kind == "teacher" else student_md(body))
            crumb = (f"<a href='../../{subj}/index.html'>{meta['short']}</a> / "
                     f"<a href='../index.html'>Question banks</a> / <b>Viva</b>")
            jobs.append(((outdir if kind == "student" else tdir) / f"{subj}-viva-{kind}", m, m,
                         f"{meta['short']} practical viva bank ({kind} copy)", crumb, "../../",
                         f"{meta['short']} · Practical viva bank · {kind.title()} copy", ""))

    want_pdf = "--no-pdf" not in sys.argv
    docx_by_dir = {}
    for base, md_doc, md_html, title, crumb, home, eyebrow, extra in jobs:
        name = base.name
        downloads = [("pdf", f"{name}.pdf", "PDF"), ("word", f"{name}.docx", "Word (DOCX)")]
        base.with_suffix(".html").write_text(
            page(title, crumb, home, pandoc_html(md_html), downloads, eyebrow, extra), encoding="utf-8")
        out = base.with_suffix(".docx")
        pandoc_docx(md_doc, out, ref, title)
        docx_by_dir.setdefault(base.parent, []).append(out)
        print("built", base)
    if want_pdf:
        for d, files in docx_by_dir.items():
            subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(d)] + [str(f) for f in files],
                           check=True, capture_output=True)
            for f in files:
                assert f.with_suffix(".pdf").exists(), f
            print("pdf", d, len(files))
    shutil.rmtree(TMP, ignore_errors=True)
    print("jobs", len(jobs))

if __name__ == "__main__":
    build()
