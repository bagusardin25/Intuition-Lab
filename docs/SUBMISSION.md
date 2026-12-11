# SUBMISSION — ConstructEd 2026

> v1 (11 Dec 2026), written right after the PRD. Filled in as the build progresses. Every Devpost form field lives here first, with character counts. Judge-facing language: English. Items marked ⏳ are not built or not measured yet — never submit a ⏳ claim as fact.

| Field | Limit | Count | Text |
|---|---|---|---|
| Project name | 60? (verify) | 14 | Intuition Lab |
| Tagline / elevator pitch | 200? (verify) | 108/200 | Physics simulations that read your intuition before they show you the truth — fix the model, not the answer. |
| Short description | — | — | Before each simulation runs, you predict what happens. Your prediction tells Intuition Lab which pre-Newtonian intuitions you still hold; then the real motion plays over your guess, you explain the gap, and an AI coach questions your reasoning without giving the answer. |
| Track(s) (suggested only) | — | — | App/Software Development · Machine Learning/AI Workflow · Thematic: Explain & Explore + Understand & Diagnose |
| Repository URL | public | — | ⏳ (needs the user's OK to make public) |
| Live demo URL | — | — | ⏳ (P9) |
| Video URL | no cap (target 2:30-3:00) | — | ⏳ (P11) |
| Built with (tags) | — | — | nextjs, typescript, tailwindcss, canvas, vercel-ai-sdk, zod, vitest, playwright, vercel, ⏳ llm-provider |

## Inspiration / Problem

Maya gets an A on her mechanics unit. Then we ask her where a ball goes when the string it was spinning on snaps, and she draws it curving away — confidently. Her grade never saw that. Physics education research has documented this gap for 30 years: students pass courses while keeping pre-Newtonian intuitions such as "moving things run out of force" or "heavier things fall faster" (Hestenes, Wells & Swackhamer, 1992). Traditional instruction barely moves them (normalized gain 0.23 across 6,542 students; interactive engagement roughly doubles it — Hake, 1998). And the newest study tools make the gap wider: students with unguarded AI help scored 17% worse once it was taken away (Bastani et al., PNAS 2025). ConstructEd asks for tools focused on understanding rather than accuracy. We wanted a tool that measures exactly what the grade misses.

(Maya is an illustrative student, not a real user.)

## What it does

**Predict → observe → explain, with a diagnosis underneath.**

1. **Predict.** Before a simulation runs (a string snaps, a ball rolls off a table, two masses drop, a puck slides on ice, a probe fires a thruster, two carts collide), you pick the outcome you expect and say how sure you are.
2. **Diagnose.** Each choice is evidence about specific misconceptions from the Force Concept Inventory taxonomy. A Bayesian engine updates your Intuition Profile and picks the next scenario that best separates what it still isn't sure about.
3. **Observe.** The real motion plays with your prediction ghosted on top — the surprise is the point.
4. **Explain.** You write one sentence about the difference. An AI coach tags the reasoning (it can catch a right answer given for the wrong reason) and replies with a question, never the answer.
5. **Upgrade.** Your profile shows which intuitions to work on, with the evidence behind each one — no grades, no streaks, no red X.

## How we built it

⏳ Fill in at P7. Planned: Next.js + TypeScript + Tailwind; canvas simulations driven by closed-form kinematics; a pure-TypeScript Bayesian engine (factored profile, confidence-weighted response model, expected-information-gain item selection) that runs in the browser and in the evaluation script; a Next.js API route calling an LLM through the Vercel AI SDK with structured (zod) output, guardrails and a rule-based fallback; Vitest + Playwright; deployed on Vercel.

## AI used in the product

| Primitive | What runs | Proof link |
|---|---|---|
| Explanation tagging (structured output) | ⏳ | ⏳ evidence/tagger-eval.json |
| Socratic coach with no-answer guardrail | ⏳ | ⏳ evidence/coach-samples.md |

## Evaluation (Depth of Evaluation and Planning)

⏳ Fill with real numbers from `npm run eval` only.

- **Simulated-learner benchmark:** 1,000 synthetic learners with known misconceptions; adaptive vs fixed vs random order; accuracy, Brier score and items needed. Result: ⏳
- **Robustness:** learners who answer inconsistently across situations, different slip rates, correlated misconceptions. Result: ⏳
- **Explanation tagger:** ~96 constructed, labelled explanations; precision/recall/abstain. Result: ⏳
- **What this does not prove:** that students learn more. That needs the classroom pilot below.

**Pilot plan (proposed, not run):** two-week study in an intro physics class or tutoring program: pre/post conceptual test using items not in our bank, comparison group using the same simulations without prediction/diagnosis, anonymous session codes, no personal data, teacher consent. Success = higher normalized gain on targeted misconceptions and a drop in high-confidence errors.

## Criterion → evidence → verify by

| Criterion | Evidence | Verify by |
|---|---|---|
| Clarity & significance of problem (30%) | Cited, verified sources; problem section | RESEARCH.md §6 links |
| Creativity & originality (25%) | Prediction-as-diagnosis + adaptive selection; comparison vs PhET / FCI / AI tutors | ⏳ live demo |
| Quality of solution (25%) | ⏳ live app, video, tests | ⏳ URL · `npm run verify` |
| Evaluation & planning (20%) | ⏳ eval report, tagger eval, pilot protocol | ⏳ `/method` · `npm run eval` |

## Challenges we ran into

⏳

## Accomplishments we're proud of

⏳ (include the measured number)

## What we learned

⏳

## Honest scope

- Real: ⏳
- Synthetic or constructed (labelled in the UI): simulated learners, misconception priors, explanation dataset.
- Not yet: evidence from real students.

## Prior work disclosure

New project; repository created 11 Dec 2026 during the submission period. Built with help from AI coding tools (Claude Code), which the organizers allow and encourage disclosing. The misconception taxonomy is cited from Hestenes, Wells & Swackhamer (1992); no Force Concept Inventory items are reproduced.

## What's next

- Run the classroom pilot and publish the results, good or bad.
- Draw-your-own prediction and more domains (electricity, buoyancy, ecology food webs).
- A teacher view that shows which intuitions a class shares, before the unit starts.

## Links

Live ⏳ · Video ⏳ · Repo ⏳ · Method & evaluation page ⏳

## Post draft (needs the user's OK before posting)

⏳
