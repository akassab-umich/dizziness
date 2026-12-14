# Dizziness Triage

Website: https://akassab-umich.github.io/dizziness/

This is the main repository for the app. It contains the browser code, model definitions, and tools for processing and training locally. Earlier experiments are retained in local archives outside this public repository.

## Start here

```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory web
```

Open http://127.0.0.1:8765/. Use the project access code. You can answer questions manually or drop a case JSON anywhere on the page. Patient files are read locally by the browser.

## Where to find things

| Folder             | Purpose                                                   |
| ------------------ | --------------------------------------------------------- |
| `web/`             | Website deployed by GitHub Pages                          |
| `tools/`           | Local extraction, feature preparation, and model training |
| `docs/`            | Model descriptions and development guide                  |
| `data/`            | Your local patient files; ignored by Git                  |
| `private-results/` | Local training inputs and patient results; ignored by Git |

Short question-navigation topics live in `web/question-labels.js`; the full prompt remains available on hover and in the questionnaire. Labels wrap instead of being truncated.

Question numbers start black, turn green when answered, and turn red when passed without an answer. Starting a new questionnaire or importing a case resets the skipped-question history. Free-text questions accept blank or typed responses; text is included in case exports and restored on import, but has no model scoring rules.

The classifier layout is in `web/classifier.css`, scoped to the main page so Assignment styling stays independent. Diagnosis cards open a rounded, animated native dialog; Escape and the close button restore focus to the selected class. Reduced-motion preferences disable the animation.

Start with `web/app.js` to understand question navigation and scoring. `web/case-import.js` maps patient JSON into answers. `web/model-core.js` computes points. `web/research.js` builds the explanation dialogs. `web/question-viewer.js` handles the second viewer.

The website uses **Model** in `web/band-model.js`, with eleven supported classes. The current version applies the December 2 workshop notes to the November 24 fitted model. These are documented manual point changes, not a new training run. Only existing questions score patients. Previous fitting metadata describes the baseline before these overrides. See `docs/DECEMBER_NOTES.md` for the exact changes and `docs/TOOLS.md` for the current commands.

Model definition files are generated artifacts. Edit their training tools or expert rule sources rather than manually reformatting their arrays.

## Local data and training

Install the optional processing dependencies with `python3 -m pip install -r requirements.txt`. Running the website needs only Python's static server, or any static file server.

Read [the tools guide](docs/TOOLS.md) before processing or retraining. Retraining is an explicit action; editing questions or importing a case never retrains the model automatically.

## Assignment demo

Open `assessment.html`. Enter a first name and the usual access code, choose **BPPV** or **Meniere’s**, then answer the current questionnaire. No patient file or slider assessment is needed. The active model and main classifier are unchanged.

Submit automatically opens a results page, focuses the chosen class's explanation, and starts a JSON download. A reminder asks the participant to email the file to Ali. The results show all classes ranked by raw points; clicking a class shows the same full expected-versus-answered tables as the main classifier, including unmatched and unanswered rules, potential signed points, applied points and question totals. Download again, retake the same case, or choose the other case from the results page. Answers stay in memory only and are never uploaded.

The JSON contains the participant first name, selected demo case, full question wording and options, selected answers (including explicitly unanswered questions), model/questionnaire versions, export time, and ranked point scores. The selected case is labeled as a demo assignment, not an independently verified diagnosis. There is no live scoring before submission. Proposed future questions are excluded.

`score-explanation.js` is the shared comparison renderer for both pages. `node tools/test_score_explanation.cjs` checks multi-answer alignment, missing answers, potential points and conditional scoring. `assessment-demo-core.js` builds exports; `assessment-demo.js` controls the page. `node tools/test_demo.cjs` checks exports and shared-model score parity. The previous slider Assignment and all its dependencies are backed up locally outside Git at `archive/assignment-before-demo-2026-12-11/web/`. Its source modules and tests remain in the repository for reference, but are not loaded by the demo page.

## Docker

```bash
docker build -t dizziness .
docker run --rm -p 8765:80 dizziness
```

## Publishing

Push website changes to `main`. GitHub Actions publishes **only `web/`** to GitHub Pages. You no longer need a second repository or a copy-and-publish script. Check the deployment result in Actions.

The access-code screen is a convenience gate; browser source and model files are public. Never commit patient workbooks, patient JSON files, patient results, tokens, or private model reference datasets. `.gitignore` helps avoid accidental additions but does not replace reviewing a commit.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the editing and review workflow.

### Archived slider Assignment reference marks

Assignment sliders display the returned assessments from Katie (above the track), Michelle (below), and Ali (in a second upper lane to keep overlapping names readable). These marks never initialize or modify the editable ratings or patient scoring. Dashed gray marks indicate a slider left at center without an adjustment; hover the name for that distinction. Missing assessments have no marks. Exports still contain only the current reviewer's ratings and fixed model references.

Rebuild the display-only references with `python3 tools/build_assessment_reviews.py /path/to/first.zip /path/to/second.zip`. Only first names, diagnosis IDs and answer ratings are published; original ZIP files remain outside the repository.

New-class assessments also show colored dots for the seven original classes where an answer has an existing model rule. A nearby legend identifies each dot; hover shows raw points and conditional-rule status. The reference position uses `points / (abs(points) + 10)` on a centered axis, preserving sign and magnitude order while compressing extreme values. Dots sit directly on the slider track, including when their positions overlap. No-rule options have no dot; explicit zero rules stay centered. These are model references, not additional clinician submissions, and never change assessment exports.
