# Intuition Lab

**Physics simulations that read your intuition before they show you the truth — so students fix the mental model behind the right answer, not just the answer.**

[Live demo](#) ⏳ · [Video](#) ⏳ · [Devpost](https://constructed-2026.devpost.com/) · [Method & evaluation](#) ⏳

![Intuition Lab — Landing page with live Broken String simulation preview](docs/screenshots/landing.png)

Built for **ConstructEd 2026** — "Build beyond the right answer to construct a new educational future."

## Screenshots

| Landing (`/`) | Interactive Lab (`/lab`) |
|---|---|
| ![Landing Page](docs/screenshots/landing.png) | ![Interactive Lab](docs/screenshots/lab.png) |

| Method & Evaluation (`/method`) | Intuition Profile (`/profile`) |
|---|---|
| ![Method & Evaluation](docs/screenshots/method.png) | ![Intuition Profile](docs/screenshots/profile.png) |

## The problem

Students pass mechanics courses while keeping pre-Newtonian intuitions (Hestenes, Wells & Swackhamer, 1992). Traditional instruction barely moves them — normalized gain 0.23 across 6,542 students (Hake, 1998). Unguarded AI help made high-school students 17% worse on a later exam (Bastani et al., PNAS 2025). Grades and answer-machines reward the right answer and never surface the wrong model.

## What it does

Predict → diagnose → observe → explain → upgrade. ⏳ details after the build.

## Verify in 2 minutes

1. Open ⏳ → **Start the lab** (no signup).
2. Predict the Broken String scenario → watch your prediction ghosted over the real motion.
3. Explain the gap in one sentence → the coach replies with a question, and your Intuition Profile updates.
4. Open **/method** for the evaluation charts.
5. Locally: `npm install && npm run verify` · `npm run eval` regenerates `evidence/`.

## How it works

- **Simulation** ([PHYSICS.md](PHYSICS.md)): each scenario is a set of bodies and forces; a = ΣF / m is integrated with 4th-order Runge–Kutta (1 ms). The stage shows the setup, pauses at the decision moment, then runs the real physics with strobe exposures, live force and velocity vectors, readouts and a graph, with your prediction ghosted in amber. After you explain, a law card shows this run's numbers, and Explore lets you change mass, speed, friction or air resistance.
- **Diagnosis** (`lib/engine`): a small Bayesian model turns each prediction (and how sure you were) into evidence about eight FCI intuitions and picks the next most informative scenario.
- ⏳ Architecture diagram; AI coach via `/api/explain` (P6).

## Evaluation

⏳ Numbers from `evidence/eval-report.md` and `evidence/tagger-eval.json` only.

## What's real vs synthetic

| Part | Status |
|---|---|
| Physics simulations | Real: forces integrated with RK4 every 1 ms, events found by root-finding; checked against closed-form answers by automated tests ([PHYSICS.md](PHYSICS.md), `npm test`: 50/50 passing on 11 Dec 2026) |
| Bayesian engine + adaptive selection | Real ⏳ |
| LLM tagging + coach | Real with a key; labelled rule-based fallback otherwise ⏳ |
| Misconception priors | Assumed, literature-informed |
| Simulated learners, explanation dataset | Synthetic / constructed by design |

## Honest limits

- Misconceptions are situation-dependent; the profile is a set of probabilities, not a label.
- Simulated-learner results show the engine works as designed, not that students learn more. A classroom pilot is planned.

## Run locally

```bash
cp .env.example .env   # add your own LLM key (optional — the app falls back to an offline coach)
npm install
npm run dev        # http://localhost:3000
npm test           # physics + engine tests
npm run verify     # typecheck, lint, tests, production build
```

## Sources

- Hestenes, Wells & Swackhamer (1992). Force Concept Inventory. *The Physics Teacher* 30, 141-158.
- Hake (1998). Interactive-engagement versus traditional methods. *Am. J. Phys.* 66(1), 64-74.
- Bastani et al. (2025). Generative AI without guardrails can harm learning. *PNAS* 122(26). doi:10.1073/pnas.2422633122
- ACT (2026). High school grade inflation and academically discrepant college readiness indicators (R2514).
- White & Gunstone (1992). *Probing Understanding*. Falmer Press.

## Prior work, AI use and credits

New project, created 11 Dec 2026 during the submission period. Built with help from Claude Code (AI coding agent), disclosed as the organizers encourage. No Force Concept Inventory items are reproduced. ⏳ third-party licenses.

## What's next

- Classroom pilot · draw-your-prediction · more domains · teacher view.

## Team

⏳
