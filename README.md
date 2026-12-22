<div align="center">

# Intuition Lab

**Your grade says you understand physics. Your intuition might disagree.**

[![Try the live lab](https://img.shields.io/badge/Try_the_live_lab-FFB020?style=for-the-badge)](https://intuition-lab-sigma.vercel.app)
[![Watch the demo video](https://img.shields.io/badge/Watch_the_demo-121110?style=for-the-badge&logo=youtube&logoColor=FFB020)](https://youtu.be/bCG6nxuaWkQ)
[![See the evaluation](https://img.shields.io/badge/See_the_evaluation-121110?style=for-the-badge)](https://intuition-lab-sigma.vercel.app/method#evaluation)

<img src="docs/screenshots/predict-vs-real.gif" width="720" alt="A ball swings on a string. The string is cut at the top of the swing. The amber path shows a prediction that the ball flies on the way it was swinging; the white path shows what happens: it drops straight down.">

<sub>Amber is a prediction. White is what really happens. This one is only a demo: it is not in the lab.</sub>

</div>

## The problem

A student can calculate the force on a ball and still be sure it keeps curving after the string snaps. The grade never shows it.

- **Lectures barely move these ideas.** Traditional mechanics courses close 23% of the possible gap on concept tests. Interactive ones close about twice that.<sup>1</sup>
- **Answer machines can make it worse.** Students who practised with an unguarded AI tutor scored 17% worse on the exam than students who never had one.<sup>2</sup>

Both reward the right answer. Neither tells a student which idea to fix.

## What you do in the lab

| | Step | What happens |
|:---:|---|---|
| **1** | **Predict** | The simulation pauses at the decisive moment. Pick what happens next. |
| **2** | **Why** | Say how sure you are, and why, in one sentence and any language. That locks your answer. |
| **3** | **Watch** | The real physics runs over your prediction. If the lab had a guess about you, you now learn when it was sealed: before you answered. |
| **4** | **Reveal** | See if your prediction matched, and if the lab's guess came true. The AI coach asks a question back. The explanation opens last, when you ask for it. |

If the lab's guess came true, two optional steps come before the explanation. First you **try to make your idea come true** with one slider. It never does. Then you can take **one new test**: a fresh scenario that shows whether the idea is still there.

After up to eight predictions, your profile shows which of eight common intuitions the lab confirmed, and what the new tests said about them. No sign-up and no grades.

### It catches the right answer with the wrong reason

In this example, which we played ourselves, the prediction was right, so "Pushed outward" first dropped from 88% to 54%. Then the reason gave the idea away, and it rose to 95%: a right answer does not hide a wrong reason. The lab had seen it coming: it sealed its guess before the scenario began.

<div align="center">
<img src="docs/screenshots/coach.png" width="640" alt="The prediction, a straight line out of the tube, matched. The lab's sealed guess, that the idea Pushed outward would show up again in the pick or in the reason, is stamped confirmed. The reason reads: the centrifugal force pushes it out while its speed carries it on, so it comes out straight. The AI coach asks what is still touching the marble or pulling it sideways once it is out of the tube, and the profile moves Pushed outward from 54% to 95%.">
</div>

### It ends with ideas to work on, not a score

<div align="center">
<img src="docs/screenshots/profile.png" width="600" alt="The profile of the same example after eight predictions. Pushed outward is confirmed at 95%, still there in one new test, and named as worth upgrading. Motion runs out is suspected at 86%. Last push wins shows no sign, at 15%.">
</div>

## Does it work?

> [!IMPORTANT]
> These results come from simulated learners and from sentences we wrote ourselves. No real student has been measured yet.

We gave 4,000 simulated learners a known set of intuitions. **After eight predictions, the profile judged 81% of them correctly**, up from 59% before the first one.

<div align="center">
<img src="docs/screenshots/evaluation.png" width="640" alt="Line chart: the share of intuitions judged correctly rises from 59% with no predictions to 81% after eight. At eight, the adaptive and fixed orders are level and the random order is slightly lower.">
</div>

| Question | Result |
|---|---|
| Does it hold up when learners break the model's assumptions? | 72-81% in five stress tests |
| Does choosing the next scenario help? | Not for accuracy: +0.1 points over a fixed order. With wrong starting averages it is 2.4 points worse |
| When the profile confirms an idea, is it there? | 93% of the time. Naming every idea at 60% or more would be right 84% of the time. The price: 39% of the ideas that are there get confirmed, instead of 67% |
| Does it confirm something for learners who hold none of the eight? | For 14% of them, instead of 42% |
| Are the AI coach's tags right? | 93% are, and it finds 84% of the intuitions |
| Does it accuse students who showed no wrong idea? | 0 times in 16 sentences |
| Is the physics right? | Automated tests compare the runs with [textbook formulas](lib/physics/models.test.ts) |

Raw results: [profile](evidence/eval-report.json) · [coach](evidence/tagger-eval.json). Coach scores move a few points between runs.

## How it works

Every prediction updates your profile. Every reason goes to the AI coach, which asks a question back and tells the profile which idea it heard. If the lab suspects an idea, it seals a guess about your next answer, and the next scenario puts that guess to the test. If not, it picks the scenario that will teach it the most about you.

Only a new test can clear a confirmed idea, and it takes a right answer with a right reason. A new test never changes the percentages.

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
| `npm run study` | Totals of the test with real people. The files stay private: no sentence and no code is written out |

## Limits and privacy

- **Not tested in class yet.** A two-week pilot is [planned](https://intuition-lab-sigma.vercel.app/method#pilot). A small test with adults comes first. Its [plan](https://intuition-lab-sigma.vercel.app/method#study) was written before anyone took part.
- **The starting averages are assumptions** informed by the literature, not measured rates.
- **"Confirmed" means that one guess came true**, not that you always think this way. People reason differently in different situations.
- **One passed test is no proof** that an idea is gone. No student has taken the challenge or a new test yet, and the simulated learners skip both, so nothing shows yet that they help.
- **Twelve scenarios and six new tests** cover only a slice of mechanics.
- **Predictions and the profile stay in your browser.** Your reason and your answer to the coach, with the scenario, your prediction and how sure you were, go to Anthropic's API for the coach's reply. The app stores no personal data.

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
