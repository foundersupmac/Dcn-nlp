#!/usr/bin/env python3
"""Start a new subject in the library with one command.

    python3 tools/new_subject.py bcom-finance "Financial Accounting" --short FA --code BC-101 --units 2 --lectures 8

Makes <slug>/subject.json (units and lecture names to fill in), a first lecture page from
templates/subject/, adds the subject to site.json and rebuilds the index pages.
The subject shows as "Coming soon" on the home page until "status" in its subject.json is "live".
"""
import argparse, json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser()
a.add_argument("slug"); a.add_argument("name")
a.add_argument("--short", default=""); a.add_argument("--code", default="")
a.add_argument("--units", type=int, default=2); a.add_argument("--lectures", type=int, default=8)
o = a.parse_args()
if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", o.slug):
    sys.exit("slug: lower-case letters, digits and hyphens only, for example bcom-finance")
d = ROOT / o.slug
if d.exists():
    sys.exit(f"{o.slug}/ already exists")
short = o.short or o.slug.upper()
n = 0
units = []
for u in range(1, o.units + 1):
    lecs = []
    for _ in range(o.lectures):
        n += 1
        lecs.append({"n": n, "title": f"Lecture {n}", "syllabus": ""})
    units.append({"name": f"Unit {u}", "lectures": lecs})
subject = {"slug": o.slug, "code": o.code, "name": o.name, "short": short,
           "summary": f"{n} lectures, coming soon.", "credits": "", "books": "",
           "status": "soon", "builder": "generic", "units": units, "practicals": []}
(d / "unit-1").mkdir(parents=True)
(d / "subject.json").write_text(json.dumps(subject, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
t = (ROOT / "templates/subject/unit-1/lecture.html").read_text(encoding="utf-8")
for k, v in {"{{N}}": "1", "{{TITLE}}": "Lecture 1", "{{SUBJECT}}": o.name, "{{SHORT}}": short, "{{CODE}}": o.code or short}.items():
    t = t.replace(k, v)
(d / "unit-1/lecture-01.html").write_text(t, encoding="utf-8")
site = json.loads((ROOT / "site.json").read_text(encoding="utf-8"))
site["subjects"].append(o.slug)
(ROOT / "site.json").write_text(json.dumps(site, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
subprocess.run([sys.executable, str(ROOT / "tools/build_site.py")], check=True)
print(f"Made {o.slug}/ with subject.json and unit-1/lecture-01.html. Fill subject.json, write the lectures,")
print('then set "status": "live" and run python3 tools/build_site.py again.')
