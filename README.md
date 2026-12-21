# Study Library (working name)

A free, open library of interactive study material, one subject at a time. Every lecture starts
with a story, every term has its own box with check questions, and every diagram moves one step
at a time. Anyone can use it without signing in.

Live site: https://foundersupmac.github.io/Dcn-nlp/

The final name of the library is still to be chosen. It lives in `site.json`; change it there and
run `python3 tools/build_site.py`.

## Subjects

- **Data Communication and Networking** (PG-C-DSC-422): 16 theory lectures (Units 1–2) and 30 practicals (Units 3–4). The exam is theory only, so practical pages teach the theory too.
- **Advanced NLP** (DSC-M-AIML-484): 16 theory lectures (484T) and 16 notebooks for Colab and Codespaces (484P).

| What | Where |
|------|-------|
| Lectures | `dcn/unit-1/`, `dcn/unit-2/`, `nlp/unit-1/`, `nlp/unit-2/` |
| Practicals | `dcn/practicals/`, `nlp/practicals/`, `nlp/notebooks/` |
| Notes, unit-wise and topic-wise (web, PDF, Word) | `notes/` |
| Question banks and viva banks (questions; viva answers behind Show answer) | `question-banks/` |
| Units, lectures and practicals of each subject | `<subject>/subject.json` |

Lecture plans, teachers' talking points and answer keys are kept privately for teachers and are not in this repository.

## Progress ticks

Every part of a lecture or practical ends with a **Mark done** button. Progress bars on the page,
the subject page and the home page fill as you tick. Ticks are saved in the browser on that device
only (`localStorage`), with no sign-in. Code: `assets/js/progress.js`; the list of pages it tracks is
`assets/js/library-data.js`, written by `tools/build_site.py`.

## Accounts (optional)

Readers can sign in with Google or an emailed code to keep their ticks on every device
(`account.html`, `assets/js/account.js`, `assets/js/account-page.js`). Guests never load the
sign-in code. The database is Supabase: `supabase/setup.sql` makes the tables and the access
rules, and `supabase/README.md` lists the setup steps. `site.json` holds only the project URL
and the publishable key, which are public by design. What is kept is described on `privacy.html`.

## Add a new subject

```
python3 tools/new_subject.py bcom-finance "Financial Accounting" --short FA --code BC-101 --units 2 --lectures 8
```

This makes `bcom-finance/subject.json` and a first lecture from `templates/subject/`, adds the subject
to `site.json` and rebuilds the index pages. It shows as "Coming soon" until `"status": "live"`.
Write each lecture by following `tools/BUILD-GUIDE.md`.

## Licence

- Teaching material: [CC BY 4.0](LICENSE-CONTENT.md). Free to use, share and adapt, with credit.
- Code: [MIT](LICENSE).
- Material by others (syllabus wording, books, software, fonts): see [CREDITS.md](CREDITS.md).

## Layout

```
index.html                 library home
site.json                  library name, tagline, credit line, subject list
licence.html               the licence in plain words
account.html, privacy.html sign-in and what is kept
supabase/                  database script and setup steps
assets/vendor/             supabase-js (sign-in library)
dcn/, nlp/                 one folder per subject, each with subject.json
assets/css/theme.css       shared design (light and dark)
assets/js/core.js          top bar, step-through player, glossary
assets/js/progress.js      Mark done ticks and progress bars
templates/subject/         starter files for a new subject
notes/, question-banks/    PDF, Word and web notes and banks
tools/                     build_site.py, build_docs.py, new_subject.py and the number checks
.devcontainer/             GitHub Codespaces setup (Python, Node, gcc)
```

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
