# Intuition Lab

**Physics simulations that read your intuition before they show you the truth, so students fix the idea behind the answer, not just the answer.**

**[Try the live lab](https://intuition-lab-sigma.vercel.app)** · [How it was evaluated](https://intuition-lab-sigma.vercel.app/method#evaluation)

![Intuition Lab landing page with the "string snaps" simulation](docs/screenshots/landing.png)

Built for **ConstructEd 2026**: "Build beyond the right answer to construct a new educational future."

## The problem

A student can calculate the force on a ball and still be sure that the ball keeps curving after its string snaps. The grade never shows it.

- Traditional mechanics courses close only 23% of the possible gap on concept tests; interactive ones about double that (Hake, 1998; 6,542 students).
- Students who practised with an unguarded AI tutor scored 17% worse on the exam than students who never had one (Bastani et al., PNAS 2025).

Grades and answer machines reward the right answer. Neither tells a student which idea to fix.

## What it does

1. **Predict.** A simulation pauses at the decisive moment. You pick what happens next and how sure you are.
2. **Watch.** The real physics runs over your prediction.
3. **Explain.** You say why in one sentence. An AI coach answers your reasoning with a question, never the answer.
4. **See your profile.** Each prediction is evidence for or against eight common intuitions, such as "motion needs a push". The lab uses it to choose the next scenario.

No sign-up and no grades.

| Lab | Method and evaluation |
|---|---|
| ![The lab](docs/screenshots/lab.png) | ![The method page](docs/screenshots/method.png) |

## Does it work?

**On simulated learners, yes. With real students, not tested yet.**

| Question | Result | Where |
|---|---|---|
| Does the profile find intuitions we planted in 4,000 simulated learners? | 82% placed correctly after 8 predictions, up from 59% with starting averages alone | [eval-report.json](evidence/eval-report.json) |
| Does it hold up when learners break the model's assumptions? | 73-82% across five stress tests | [eval-report.json](evidence/eval-report.json) |
| Does choosing the next scenario help? | A little: +1.5 points over a fixed order, +3.2 over a random one. With wrong starting averages it is worse after 5 predictions | [eval-report.json](evidence/eval-report.json) |
| Can the AI coach recognise an intuition in a sentence? | 93% of its tags were right, it found 84% of the intuitions, and it raised no false alarm on 16 sentences without one. Scores move a few points between runs | [tagger-eval.json](evidence/tagger-eval.json) |
| Is the physics right? | Automated tests compare the runs with closed-form answers | [models.test.ts](lib/physics/models.test.ts), `npm test` |

The Method page in the app shows these results as a chart and tables. The sentences for the coach test were written by us, not by students.

## How it works

- **Physics** ([lib/physics](lib/physics)): forces are added up and integrated every millisecond (4th-order Runge-Kutta). Nothing is a pre-drawn animation.
- **Profile** (`lib/engine`): a small Bayesian model with eight intuitions from the Force Concept Inventory taxonomy. It is deterministic and runs in the browser.
- **AI coach** (`lib/coach`): Claude Haiku 5.5 tags the explanation and writes one question. Its output is validated, and replies that give the answer away are replaced. If the AI is unavailable, simple offline rules reply, labelled as such, and the profile does not change.

## Run it

```bash
npm install
cp .env.example .env   # optional: add ANTHROPIC_API_KEY for the AI coach
npm run dev            # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run verify` | typecheck, lint, tests and production build |
| `npm run eval` | simulated-learner evaluation, no key needed |
| `npm run eval:tagger` | coach evaluation; uses the API when a key is set |

## Limits

- No real student has been measured. A two-week classroom pilot is planned (see the Method page).
- The starting averages are assumptions informed by the literature, not measured rates.
- People reason differently in different situations, so the profile shows probabilities, not labels.
- Twelve scenarios cover a slice of mechanics only.

## Privacy

Predictions and the profile stay in the browser. The explanation, with the scenario and the prediction, is sent to Anthropic's API to get the coach's reply. The app stores no personal data.

## Sources

- Hestenes, Wells & Swackhamer (1992). Force Concept Inventory. *The Physics Teacher* 30, 141-158. Taxonomy only; no test item is reproduced.
- Hake (1998). Interactive-engagement versus traditional methods. *Am. J. Phys.* 66(1), 64-74.
- Bastani et al. (2025). Generative AI without guardrails can harm learning. *PNAS* 122(26). doi:10.1073/pnas.2422633122
- White & Gunstone (1992). *Probing Understanding*. Falmer Press.

## Credits

Started on 11 December 2026, during the submission period. Built with help from Claude Code, an AI coding agent. Uses Next.js, React, Tailwind CSS, the Vercel AI SDK, Zod and Vitest.
