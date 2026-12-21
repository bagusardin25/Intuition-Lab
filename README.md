<div align="center">

# Intuition Lab

**Your grade says you understand physics. Your intuition might disagree.**

[![Try the live lab](https://img.shields.io/badge/Try_the_live_lab-FFB020?style=for-the-badge)](https://intuition-lab-sigma.vercel.app)
[![See the evaluation](https://img.shields.io/badge/See_the_evaluation-121110?style=for-the-badge)](https://intuition-lab-sigma.vercel.app/method#evaluation)

<img src="docs/screenshots/predict-vs-real.gif" width="720" alt="A ball on a string moves in a circle. The string snaps. The amber path shows a student's prediction that the ball keeps curving; the white path shows what happens: it flies off in a straight line.">

<sub>Amber is the student's prediction. White is what really happens.</sub>

</div>

## The problem

A student can calculate the force on a ball and still be sure it keeps curving after the string snaps. The grade never shows it.

- **Lectures barely move these ideas.** Traditional mechanics courses close 23% of the possible gap on concept tests. Interactive ones close about twice that.<sup>1</sup>
- **Answer machines can make it worse.** Students who practised with an unguarded AI tutor scored 17% worse on the exam than students who never had one.<sup>2</sup>

Both reward the right answer. Neither tells a student which idea to fix.

## What you do in the lab

| | Step | What happens |
|:---:|---|---|
| **1** | **Predict** | The simulation pauses at the decisive moment. Pick what happens next and how sure you are. |
| **2** | **Watch** | The real physics runs over your prediction. |
| **3** | **Explain** | Say why in one sentence. The AI coach replies with a question, never the answer. |
| **4** | **See your profile** | After up to eight predictions, see which of eight common intuitions you may still hold. |

No sign-up and no grades.

### It catches the right answer with the wrong reason

This student predicted correctly, so "Pushed outward" first dropped to 11%. Then the reason gave the idea away, and it rose to 51%.

<div align="center">
<img src="docs/screenshots/coach.png" width="760" alt="The student wrote: the centrifugal force and the speed balance out so it ends up going straight. The AI coach asks what is still acting on the ball once the string is gone, and the profile moves Pushed outward from 11% to 51%.">
</div>

### It ends with ideas to work on, not a score

<div align="center">
<img src="docs/screenshots/profile.png" width="600" alt="An intuition profile after eight predictions. Pushed outward is at 87%, Motion runs out at 79%, Last push wins at 73%, each with its pieces of evidence.">
</div>

## Does it work?

> [!IMPORTANT]
> These results come from simulated learners and from sentences we wrote ourselves. No real student has been measured yet.

We gave 4,000 simulated learners a known set of intuitions. **After eight predictions, the profile judged 82% of them correctly**, up from 59% before the first one.

<div align="center">
<img src="docs/screenshots/evaluation.png" width="640" alt="Line chart: the share of intuitions judged correctly rises from 59% with no predictions to 82% after eight. The adaptive order is slightly above the fixed and random orders.">
</div>

| Question | Result |
|---|---|
| Does it hold up when learners break the model's assumptions? | 73-82% in five stress tests |
| Does choosing the next scenario help? | A little: +1.5 points over a fixed order. With wrong starting averages it is worse after five predictions |
| Are the AI coach's tags right? | 93% are, and it finds 84% of the intuitions |
| Does it accuse students who showed no wrong idea? | 0 times in 16 sentences |
| Is the physics right? | Automated tests compare the runs with [textbook formulas](lib/physics/models.test.ts) |

Raw results: [profile](evidence/eval-report.json) · [coach](evidence/tagger-eval.json). Coach scores move a few points between runs.

## How it works

```mermaid
flowchart LR
    A["Prediction<br>and confidence"] --> P["Intuition profile"]
    B["One-sentence<br>reason"] --> C["AI coach"]
    C -->|"the idea it shows"| P
    C -->|"a question"| S["Student"]
    P -->|"picks the next scenario"| A
```

| Part | What it does | Code |
|---|---|---|
| **Physics** | Adds up the forces every millisecond (4th-order Runge-Kutta). Nothing is a pre-drawn animation | [`lib/physics`](lib/physics) |
| **Profile** | A small Bayesian model of eight intuitions from the Force Concept Inventory.<sup>3</sup> Runs in the browser | [`lib/engine`](lib/engine) |
| **AI coach** | Claude Haiku 5.5 tags the reason and asks one question. Replies that give the answer away are replaced | [`lib/coach`](lib/coach) |

If the AI is unavailable, simple offline rules reply instead. They are labelled as such and never change the profile.

## Run it

```bash
npm install
cp .env.example .env   # optional: add ANTHROPIC_API_KEY for the AI coach
npm run dev            # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run verify` | Typecheck, lint, tests and production build |
| `npm run eval` | Simulated-learner evaluation, no key needed |
| `npm run eval:tagger` | Coach evaluation; calls the API when a key is set |

## Limits and privacy

- **Not tested in class yet.** A two-week pilot is [planned](https://intuition-lab-sigma.vercel.app/method#pilot).
- **The starting averages are assumptions** informed by the literature, not measured rates.
- **The profile shows probabilities, not labels.** People reason differently in different situations.
- **Twelve scenarios** cover only a slice of mechanics.
- **Predictions and the profile stay in your browser.** Your reason, with the scenario and prediction, goes to Anthropic's API for the coach's reply. The app stores no personal data.

<details>
<summary><b>Sources and credits</b></summary>

1. Hake (1998). Interactive-engagement versus traditional methods. *Am. J. Phys.* 66(1), 64-74. 6,542 students.
2. Bastani et al. (2025). Generative AI without guardrails can harm learning. *PNAS* 122(26). [doi:10.1073/pnas.2422633122](https://doi.org/10.1073/pnas.2422633122)
3. Hestenes, Wells & Swackhamer (1992). Force Concept Inventory. *The Physics Teacher* 30, 141-158. Taxonomy only; no test item is reproduced.
4. White & Gunstone (1992). *Probing Understanding*. Falmer Press. The predict-observe-explain method.

Started on 11 December 2026, during the submission period. Built with help from Claude Code, an AI coding agent. Uses Next.js, React, Tailwind CSS, the Vercel AI SDK, Zod and Vitest.

</details>

<div align="center">
<sub>Built for <b>ConstructEd 2026</b>: "Build beyond the right answer to construct a new educational future."</sub>
</div>
