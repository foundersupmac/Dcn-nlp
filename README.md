# Networks and language models, one step at a time

Interactive teaching material for two subjects:

- **Data Communication and Networking** (PG-C-DSC-422): 16 theory lectures (Units 1–2) and 30 practicals (Units 3–4). The exam is theory only, so practical pages teach the theory too.
- **Advanced NLP** (DSC-M-AIML-484): 16 theory lectures (484T) and 10+ Colab notebooks (484P).

Live site: https://foundersupmac.github.io/Dcn-nlp/

## What is ready

| Page | Path |
|------|------|
| DCN Lecture 1: Why connect computers at all? | `dcn/unit-1/lecture-01.html` |
| DCN Practical 3.4: Cyclic Redundancy Check | `dcn/practicals/unit-3/p04-crc/` |
| DCN 16-lecture plan | `dcn/LECTURE-PLAN.md` |
| DCN list of 30 practicals | `dcn/practicals/PRACTICALS.md` and `dcn/practicals/index.html` |

## Layout

```
index.html                 home page
assets/css/theme.css       shared design (light and dark)
assets/js/core.js          top bar, step-through player, glossary, teacher mode
dcn/                       Data Communication and Networking
  unit-1/, unit-2/         lectures
  practicals/unit-3/, unit-4/
nlp/                       Advanced NLP (lectures and notebooks)
notes/                     PDF and DOCX notes
question-banks/            question banks
tools/                     scripts that recheck every number on the pages
.devcontainer/             GitHub Codespaces setup (Python, Node, gcc)
```

## Every lecture page has

- One running story with real-life examples.
- A definition box for every term, each with two check questions.
- Diagrams that move one step at a time with Next and Back.
- "Trace it before you reveal it" questions.
- An exam corner with short (1–3 marks) and long (5–7 marks) answers, no MCQs.
- A glossary built from the definition boxes.
- Teacher mode with timings and talking points.

## Run it locally

No build step. Open `index.html`, or serve the folder:

```
python3 -m http.server 8000
```

In Codespaces, the container installs Python, Node and gcc. Port 8000 opens the preview.

## Sources

Reference books named in the syllabi: Forouzan, *Data Communications and Networking* 5e; Tanenbaum, *Computer Networks* 4e; Jurafsky and Martin, *Speech and Language Processing* (3rd ed. draft); Tunstall, von Werra and Wolf, *Natural Language Processing with Transformers*.
