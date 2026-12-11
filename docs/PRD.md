# PRD — Intuition Lab

> Event: ConstructEd 2026 (LeapOn, Devpost) · Tracks (suggested): App/Software Development + ML/AI Workflow · Thematic: Explain & Explore + Understand & Diagnose (+ Support & Empower) · Deadline: Tue 29 Dec 12:45 WIB (submit by 06:45 WIB) · Status: **approved 11 Dec 2026 (`acc prd`, providers: OpenRouter, OpenAI, DeepSeek)**
> After approval, §1 Product Core is locked. Polishing improves it; changing it needs the user's explicit OK.

## 1. Product Core (locked after G2)

| Field | Value |
|---|---|
| One-line value statement | Physics simulations that read your intuition before they show you the truth — so students fix the mental model behind the right answer, not just the answer. |
| Target user | A high-school or first-year university physics student (15-19) who can solve textbook mechanics problems but has never had their *intuitions* checked. Secondary: their teacher or tutor. |
| Painful moment | The student scores well on F = ma exercises, then is confidently wrong about where a ball goes when a string snaps. Grades and AI answer-machines reward the right answer and never surface the wrong model. Evidence: traditional courses move Force Concept Inventory scores by a normalized gain of only 0.23 (Hake 1998, N = 6,542); unguarded GenAI made students 17% worse on a later exam (Bastani et al., PNAS 2025). |
| Flagship loop | **Input:** before a simulation runs, the student picks (later: draws) their predicted outcome and rates confidence → **System change:** the prediction is evidence about specific FCI misconceptions; a Bayesian profile updates and the next scenario is chosen to disambiguate what is still uncertain → **Visible outcome:** the sim plays with the student's prediction ghosted over the real motion, the student explains the gap in one sentence, a Socratic coach replies to *their* reasoning (never the answer), and the Intuition Profile visibly shifts. |
| AI role (why it can't be removed) | The LLM reads the student's free-text explanation, tags which misconception it expresses (including "right answer, wrong reason"), and runs the guarded Socratic reply. Without it, predictions still diagnose, but the explanation step — where conceptual change happens — gets no feedback and no reasoning evidence. The physics and the inference stay deterministic and testable. |
| Track(s) | Explain & Explore (scientific simulations) + Understand & Diagnose (misconception classifier) + Support & Empower (confidence-aware, no-grade feedback) |
| Measured number | (1) Profile-recovery accuracy and items-needed on 1,000 simulated learners, adaptive vs fixed vs random order, incl. robustness to misspecified learners (`npm run eval`). (2) Explanation-tagger precision/recall on a labelled set of constructed explanations. Both machine-generated into `evidence/`. |

## 2. Problem and why now

Grades are rising while readiness falls (ACT 2026: GPAs up, ACT Composite ≈ 21.0 → 20.3), and the newest study tools make it worse: students with an unguarded GPT tutor solved more practice problems but scored 17% worse once it was gone (PNAS 2025). Physics is the cleanest example of the gap between answers and understanding: for 30 years the Force Concept Inventory has shown that students pass mechanics courses while keeping pre-Newtonian beliefs — impetus that "runs out", centrifugal pushes, heavier things falling faster (Hestenes, Wells & Swackhamer 1992, Table II). Traditional instruction barely moves these beliefs (⟨g⟩ = 0.23); interactive engagement roughly doubles the gain (0.48, Hake 1998). Yet no student-facing tool *finds* a specific learner's intuitions: simulations (e.g. PhET) let you explore but don't diagnose; FCI is a paper test teachers give once; AI tutors chat about answers. ConstructEd asks for tools "focused on understanding and true learning rather than accuracy and perfect scores" — Intuition Lab measures exactly the thing grades miss.

## 3. Judging criteria → feature → proof

| Criterion (weight) | Feature / decision that serves it | Proof a judge can verify | Target score |
|---|---|---|---|
| Problem clarity & significance (30%) | Write-up opens on one student and one wrong prediction; cited, verified sources; "why existing tools fail" table | Write-up + README "The problem" with linked sources (RESEARCH.md §6) | 9.5 |
| Creativity & originality (25%) | Predictions as diagnostic evidence; ghost-vs-real reveal; adaptive scenario selection by expected information gain; "right answer, wrong reason" via explanation tagging | Live demo in < 60 s; comparison table vs PhET / FCI / AI tutors | 9.0 |
| Quality of solution (25%) | Polished login-free web app, 6 scenarios × 2 variants, deterministic physics, live profile, works on mobile, fallback coach so it never breaks | Live URL, 2:30-3:00 video, `npm run verify` green (unit + E2E) | 9.0 |
| Evaluation & planning (20%) | Simulated-learner benchmark with baselines + robustness; explanation-tagger eval; classroom pilot protocol; honest limits; roadmap | `/method` page with charts from `evidence/*.json`; `npm run eval`; PILOT plan section | 9.5 |

## 4. Scope

**Must (needed for the demo)**
- [ ] Misconception model: 8 FCI codes (I3, I5, CF, G3, G5, AF2, CI3/CI2 grouped as "last/compromise force", AR1), each with plain-language name, FCI citation — acceptance: rendered on the profile with source.
- [ ] Item bank: 6 scenario types × 2 variants = 12 prediction items, each option mapped to misconception signatures (JSON, reviewed against FCI Table II) — acceptance: schema-validated by a test.
- [ ] Simulation stage: canvas, deterministic closed-form kinematics, 60 fps, ghost path of the chosen prediction vs real path — acceptance: all 12 items animate correctly; physics unit-tested against formulas.
- [ ] Prediction input: choose among 3-4 drawn candidate paths/outcomes + confidence (unsure / fairly sure / certain) — acceptance: keyboard and touch accessible.
- [ ] Bayesian engine: factored profile, exact update over each item's relevant misconceptions, confidence-weighted response model, expected-information-gain item selection, stopping rule — acceptance: unit tests incl. known-answer cases.
- [ ] Explain step + coach: one-sentence explanation → `/api/explain` → misconception tags + Socratic reply (no answer reveal) — acceptance: structured output validated; fallback reply when LLM unavailable, labelled.
- [ ] Intuition Profile: per-misconception probability bars, evidence trail ("your Broken String prediction moved this from 40% → 78%"), suggested next scenario, framed as intuitions to upgrade (no grades) — acceptance: updates live after each item.
- [ ] Evaluation harness: `npm run eval` → simulated learners (1,000), conditions adaptive / fixed / random, budgets 4-12, robustness (misspecified slip, situation-dependent learners, correlated misconceptions) → `evidence/eval-report.json` + `.md`.
- [ ] Explanation-tagger eval: ~96 constructed, labelled explanations (12 per code incl. correct-reasoning controls) → precision/recall/abstain → `evidence/tagger-eval.json`.
- [ ] `/method` page: how it works + charts from the evidence files + limits.
- [ ] Landing page with a 10-second hook and "Start the 5-minute lab" (no signup).

**Should (in this order)**
- [ ] Draw-your-prediction mode (freehand path matched to the nearest candidate signature).
- [ ] Shareable Intuition Profile card (PNG) and "retry after upgrade" to show change.
- [ ] Teacher view: class code → anonymous aggregate heatmap (needs a small KV store; demo data clearly labelled).
- [ ] Bahasa Indonesia UI toggle (shows reach beyond the US).

**Won't (this hackathon)**
- Accounts, grades, leaderboards; webcam/biometric emotion sensing (privacy for minors); full physics engine; subjects beyond mechanics; real student data collection.

## 5. User flows

1. **Flagship flow (demo path, no signup):** Landing → "Start the lab" → Scenario 1 (Broken String): pick predicted path + confidence → "Run it" → ghost vs real → type "it keeps curving because it still has the spin force" → coach: "What would have to keep pushing it sideways once the string is gone?" → profile: Circular impetus 31% → 74% → next scenario chosen adaptively → after 6-8 items: Intuition Profile with evidence trail and upgrade path.
2. **Judge tour:** Landing → "How it works / Evaluation" (`/method`) → charts (adaptive vs fixed, robustness) → "reproduce: `npm run eval`".
3. **Retry:** profile → "upgrade" scenario set targeting the top misconception → profile shows change (labelled as within-session practice, not proof of learning).

## 6. Screens

| Screen | Purpose | Key components | States |
|---|---|---|---|
| `/` Landing | Hook in 10 s, start lab | Hero with looping ghost-vs-real animation, 3-step explainer, CTA, credibility strip (FCI, Hake, PNAS cited) | static |
| `/lab` Lab | The flagship loop | SimCanvas, PredictionPicker, ConfidenceSelector, RunButton, RevealOverlay, ExplainBox, CoachBubble, ProfileRail (live bars), progress dots | idle → predicting → running → reveal → explaining → coach loading/reply/fallback → next; error toast |
| `/profile` | Result and next step | MisconceptionCard ×8 (probability, plain name, FCI code, evidence trail), UpgradePath, ShareCard (should) | empty (no session → CTA), complete, partial |
| `/method` | Evaluation & planning for judges | Engine diagram, EvalCharts (accuracy vs items, adaptive vs fixed vs random), robustness table, tagger confusion matrix, limits, pilot protocol, sources | loads `evidence/*.json` at build time |
| `/class/[code]` (should) | Teacher aggregate | Heatmap misconception × scenario, counts | empty / demo data badge |

## 7. Data model

Client-side only for Must (localStorage); no PII.

| Entity | Fields (type) | Notes |
|---|---|---|
| Misconception | code (`'I3'\|'I5'\|'CF'\|'G3'\|'G5'\|'AF2'\|'CI'\|'AR1'`), name, studentPhrase, category, fciRef, prior (number) | static JSON; priors labelled as assumptions |
| Item | id, scenario (`'brokenString'\|'tableEdge'\|'dropRace'\|'icePuck'\|'spaceProbe'\|'cartCrash'`), variant, prompt, params (object), options: `{id, label, path: PathSpec, signature: Code[]}`[], correctOptionId, relevant: Code[] | static JSON, schema-tested |
| Response | itemId, optionId, confidence (1\|2\|3), explanation?, tags?: `{code, p}`[], reasoningCorrect?, ts | per session |
| Profile | marginals: Record<Code, number>, history: `{itemId, before, after, source: 'prediction'\|'explanation'}`[] | derived, recomputable from responses |
| Session | id (random uuid), startedAt, responses[], profile, done (bool) | localStorage `il:session` |
| EvalReport | config, conditions[], metrics (accuracy, macroF1, brier, itemsToStop), robustness[] | generated JSON in `evidence/` |

## 8. API contract

| Method & path | Request | Response | Errors | Used by |
|---|---|---|---|---|
| `POST /api/explain` | `{ itemId, optionId, correctOptionId, confidence, explanation (≤ 400 chars), topHypotheses: Code[] }` | `{ tags: {code: Code, p: number}[], reasoningCorrect: boolean \| null, coachReply: string (≤ 280), followUp: string, source: 'llm' \| 'fallback', provider?: 'openrouter' \| 'openai' \| 'deepseek', model?: string }` | 400 invalid · 429 rate-limited (client shows fallback) · 200 with `source:'fallback'` when the LLM fails | Lab ExplainBox / CoachBubble |
| `GET /api/health` | — | `{ ok, providers: {name, configured, model}[], version }` | — | smoke test, `/method` footer |
| `POST /api/class/[code]` (should) | `{ profileMarginals }` (anonymous) | `{ ok }` | 400, 429 | Lab end |
| `GET /api/class/[code]` (should) | — | `{ n, heatmap }` | 404 | Teacher view |

Shared types and zod schemas live in `lib/types.ts` and `lib/schemas.ts` so the mock client, the API and the eval agree.

## 9. Architecture and stack

- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS; HTML canvas renderer with closed-form kinematics (no physics engine dependency); Framer Motion only for UI transitions.
- **Engine:** `lib/engine/` pure TypeScript — profile, likelihood model, Bayesian update, expected-information-gain selector, stopping rule. Runs in the browser and in the Node eval script (same code).
- **Backend:** Next.js route handlers (`/api/explain`, `/api/health`) on Vercel Functions (Node runtime). No database for Must.
- **AI:** Vercel AI SDK (OpenAI-compatible providers) with zod structured output and a **provider chain** set in `.env`: `AI_PROVIDERS=openrouter,openai,deepseek` — tried in order with a per-call timeout; on error/timeout/429 the next provider is used, then the rule-based coach. Providers approved at G2: **OpenRouter, OpenAI, DeepSeek**. Model per provider via `OPENROUTER_MODEL`, `OPENAI_MODEL`, `DEEPSEEK_MODEL`; exact ids verified at P6. The response records which provider/model answered. Guardrails: system prompt forbids revealing the correct option; server-side post-check strips the correct option label if echoed; max tokens; per-IP rate limit; deterministic fallback coach per misconception.
- **Eval:** `scripts/eval.ts` (tsx) reusing `lib/engine`; `scripts/tagger-eval.ts` calls `/api/explain` logic directly.
- **Tests:** Vitest (physics, engine, schemas), Playwright (flagship E2E on a seeded deterministic item order), `npm run verify` = typecheck + lint + unit + E2E.
- **Hosting:** Vercel (no sponsor platform requirement; frontend + light API fits the deploy matrix).

```mermaid
flowchart LR
  S[Student] -->|predict + confidence| UI[Lab UI / canvas sims]
  UI -->|response| E[Bayesian engine lib/engine]
  E -->|next item by info gain| UI
  UI -->|explanation| API[/api/explain/]
  API -->|structured tags + Socratic reply| UI
  API --> LLM[(LLM via AI SDK)]
  API -.fallback.-> FB[rule-based coach]
  UI -->|tags as soft evidence| E
  E --> P[Intuition Profile]
  EV[scripts/eval.ts] --> E
  EV --> R[(evidence/*.json)] --> M[/method page/]
```

## 10. AI integration plan (no sponsor tech required)

| Primitive | Where in the loop | SDK / API | Evidence it ran |
|---|---|---|---|
| Structured classification of explanation → misconception tags | Explain step | AI SDK `generateObject` + zod | `evidence/tagger-eval.json`; `source:'llm'` + model in responses |
| Socratic reply under guardrails | Coach bubble | AI SDK, same call | E2E test asserts no answer leak on a fixed set; sample transcripts in `evidence/coach-samples.md` |

## 11. Real vs mocked

| Part | Status | Labelled where |
|---|---|---|
| Physics simulations | Real (closed-form kinematics, unit-tested) | — |
| Bayesian engine + adaptive selection | Real | — |
| LLM tagging + coach | Real when a key is configured; rule-based fallback otherwise | "Offline coach" badge in the UI; README |
| Misconception priors | Assumed values (literature-informed, not measured) | `/method`, README |
| Simulated learners | Synthetic by design | `/method`, eval report header |
| Explanation dataset | Constructed by us from FCI descriptions, not real student text | dataset README, `/method` |
| Teacher view data (should) | Demo data | "Demo data" badge |

## 12. Milestones (planned back from the deadline)

| Date (WIB) | Milestone | Phase | Done when |
|---|---|---|---|
| Fri 11 Dec | PRD approved | P4 / G2 | `acc prd` |
| Sat 12 – Wed 16 Dec | Frontend + sims + engine on mock coach | P5 / G3 | all 12 items playable, profile live, `frontend ok` |
| Thu 17 – Sun 20 Dec | `/api/explain`, LLM integration, eval harness, tagger set | P6-P7 | flagship loop with real LLM; `evidence/` generated |
| Sun 20 – Mon 21 Dec | Tests + verify green, bug loop | P8 | verify green, 3 clean runs from reset |
| Tue 22 Dec | Deployed | P9 / G4 | live URL smoke-tested |
| Tue 22 – Sat 26 Dec | Score & polish | P10 / G5 | scorecard ≥ 9.5 or plateau |
| Sun 27 Dec 12:45 | Feature freeze | — | only copy/video/bug fixes after |
| Sun 27 – Mon 28 Dec | Write-up final, video, submission draft | P11 / G6 | SUBMISSION.md complete, video uploaded |
| Tue 29 Dec 06:45 | Submitted (D-6h) | P11 | Devpost confirmation saved |

## 13. Risks

| Risk | Likelihood | Impact | Mitigation / fallback |
|---|---|---|---|
| Sim + prediction UX takes longer than planned | Med | High | Pick-from-candidates first; drawing is a Should; closed-form motion only |
| Misconceptions are situation-dependent (Hestenes 1992), so a clean "profile" overstates certainty | High | Med | Report probabilities, not labels; eval includes situation-dependent learners; say so in limits |
| Simulated-learner eval looks circular | Med | Med | Misspecified generators (different slip, correlation, inconsistency); report degradation; pilot protocol for real validation |
| LLM leaks the answer or mis-tags | Med | Med | Guardrail prompt + server post-check + tagger eval + abstain; fallback coach |
| Free-tier rate limits during judging | Med | High | Fallback coach, short prompts, per-IP limit, cache identical requests |
| Option-to-misconception mapping errors | Low | Med | Map from FCI Table II item rationales; unit test that each code has ≥ 3 diagnostic options |
| Framing "diagnosis" of minors | Low | Med | No PII, no grades, "intuitions to upgrade" language |

## 14. Success metrics for the demo

- A judge reaches the first ghost-vs-real reveal in < 30 s and a full profile in < 4 min.
- Coach reply p95 < 4 s; fallback within 6 s timeout.
- Adaptive selection reaches the stopping rule in fewer items than fixed order at equal accuracy (target: ≥ 25% fewer items) on the main simulated condition — reported whatever the result.
- 3 consecutive clean E2E runs from a reset; Lighthouse ≥ 90 performance/accessibility on `/` and `/lab`.

## 15. Prior work and reuse disclosure

- No prior code: new repository created 11 Dec 2026 inside the submission period (opened 9 Dec).
- Third-party: Next.js, React, Tailwind CSS, Vercel AI SDK, zod, Vitest, Playwright, Framer Motion (all MIT/Apache-2.0). Misconception taxonomy cited from Hestenes, Wells & Swackhamer (1992); no FCI item text or figures are reproduced (scenarios are classic mechanics situations written and drawn by us; the FCI is copyrighted and access-restricted).
- AI assistance: built with Claude Code (disclosed in README and write-up, as the event encourages).
