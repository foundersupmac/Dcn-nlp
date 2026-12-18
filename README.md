# Networks and language models, one step at a time

Interactive teaching material for two subjects:

- **Data Communication and Networking** (PG-C-DSC-422): 16 theory lectures (Units 1–2) and 30 practicals (Units 3–4). The exam is theory only, so practical pages teach the theory too.
- **Advanced NLP** (DSC-M-AIML-484): 16 theory lectures (484T) and 16 notebooks for Colab and Codespaces (484P).

Live site: https://foundersupmac.github.io/Dcn-nlp/

## What is ready

Everything in the plan is built.

| What | Where |
|------|-------|
| DCN: 16 lectures | `dcn/unit-1/`, `dcn/unit-2/` |
| DCN: 30 practicals (simulators + C programs for Unit 3, lab guides for Unit 4) | `dcn/practicals/` and the list in `dcn/practicals/PRACTICALS.md` |
| NLP: 16 lectures | `nlp/unit-1/`, `nlp/unit-2/` |
| NLP: 16 notebooks with explainer pages | `nlp/notebooks/`, `nlp/practicals/` and the list in `nlp/practicals/PRACTICALS.md` |
| Notes, unit-wise and topic-wise (web, PDF, Word) | `notes/` |
| Question banks and viva banks, student and teacher copies (web, PDF, Word) | `question-banks/` |
| Lecture and practical plans | `plans/` |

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
tools/                     scripts that recheck every number, and build_docs.py / build_site.py that make the notes, banks and index pages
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

In Codespaces, the container installs Python, Node, gcc, PyTorch (CPU) and the packages in `nlp/notebooks/requirements.txt`. Port 8000 opens the preview.

To rebuild the notes and banks after editing a source file (needs pandoc and LibreOffice):

```
python3 tools/build_docs.py
python3 tools/build_site.py
```

## Sources

Reference books named in the syllabi: Forouzan, *Data Communications and Networking* 5e; Tanenbaum, *Computer Networks* 4e; Jurafsky and Martin, *Speech and Language Processing* (3rd ed. draft); Tunstall, von Werra and Wolf, *Natural Language Processing with Transformers*.
