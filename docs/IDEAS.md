# IDEAS — ConstructEd 2026

> Three genuinely different ideas. Scores are **projected** (if executed well within the build window). Win potential uses the formula in the skill's references/03 (self-assessed, −0.5 haircut applied) with the assumptions shown. It is an estimate, not a promise.

Assumptions: field ≈ 30 valid submissions (range 20-50) · prize slots = 3 · days left: 18 (deadline Tue 29 Dec 12:45 WIB; freeze Sun 27 Dec) · team: solo · no required sponsor tech (free choice of AI provider).

## Comparison

| Criterion (weight) | 🛡️ 1. SecondLook | 🚀 2. Intuition Lab | 🎯 3. RootTrace |
|---|---|---|---|
| Clarity & Significance of Educational Problem (30%) | 8.5 | 9.0 | 9.0 |
| Creativity & Originality (25%) | 7.0 | 9.0 | 7.5 |
| Quality of Solution / Prototype (25%) | 8.5 | 8.0 | 8.5 |
| Depth of Evaluation & Planning (20%) | 8.0 | 9.0 | 9.5 |
| **Weighted score** | **8.0** | **8.75** | **8.6** |
| Win potential — any prize | ≈ 23% (14-33%) | ≈ 33% (21-47%) | ≈ 31% (20-44%) |
| Win potential — 1st | ≈ 8% (5-12%) | ≈ 12% (7-18%) | ≈ 11% (7-17%) |
| Build fit (flagship loop) | 4 days | 7 days | 6 days |
| Thematic tracks covered | Diagnose + Empower | Explore + Diagnose (+ Empower) | Diagnose + Empower |
| Crowding risk | medium (quiz tools) | low | medium-high (knowledge-graph cluster) |
| Main risk | looks like "another quiz app" | physics sims take longer than planned | blends into the KG/tutor cluster; "SAT" framing can read as score-chasing |

No sponsor technology is required, so the removal test is applied to the **AI component** instead: in all three ideas the LLM interprets free-text explanations; the core diagnostic logic is deterministic and testable.

**Recommendation: Idea 2 — Intuition Lab.** It is the only idea that is both outside the crowded tutor/knowledge-graph cluster and a literal demonstration of the theme ("right answer on the exam, wrong intuition in the head"), and it lets us build an evaluation as rigorous as RootTrace's. If you want the safest build, take Idea 3; `gabung 2+3` would add RootTrace's struggle-aware pacing to Intuition Lab without changing its core.

---

## 🛡️ Idea 1 — SecondLook: catch the "lucky right" and the "confident wrong"

- **Archetype:** Safe Bet (highest feasibility and polish)
- **User & painful moment:** A high-school algebra student finishes a practice set with 8/10 and feels ready. Two of those 8 were guesses and one of the 2 wrongs comes from a belief they hold confidently (e.g. (a+b)² = a²+b²). A score hides all three. Penn's study: AI-assisted students got 48% more practice right yet scored 17% worse on the test.
- **Flagship loop:** Input: answer + confidence slider + one-line "why" per item → System: places each item in a 2×2 (Solid / Lucky / Misconception / Gap); the LLM classifies the "why" against a curated taxonomy of ~30 algebra misconceptions and flags "right answer, wrong reason" → Visible outcome: a calibration map, plus a **contrast case** for each misconception (a problem where the belief produces an obviously absurd result).
- **Measured number we can show:** misconception-classifier accuracy and confusion matrix on a labelled set of ~150 explanations (written from published misconception examples, labelled as constructed); % of "lucky right" items surfaced.
- **AI usage:** explanation → misconception label + evidence span. Removal test: without the LLM the tool falls back to confidence × correctness only — still useful, but loses the "wrong reason" detection, so the AI is central to the novel part.
- **Judge fit:** Sanah — calibration and emotions (confidence) fit LeapOn's stated interests; Premsankar — clean, testable classifier with metrics.
- **Differentiation:** certainty-based marking exists in research but is rare in student tools; the "right answer, wrong reason" flag is the hook.
- **Wow moment:** a student's 8/10 "turns into" 5 solid, 2 lucky, 1 confident misconception — and the contrast case makes the student see the error themselves.
- **Scope:** must: one algebra unit (30 items), 2×2 map, classifier, contrast cases, eval script · cut: accounts, teacher dashboard, other subjects.
- **Build fit:** 4 days of 18 · **Risks:** looks like a quiz app (mitigate with the 2×2 reveal as the hero); classifier accuracy on short "why" text (mitigate with structured prompt + taxonomy + abstain option).

### Scores (projected)

| Criterion | Weight | Score | Reason |
|---|---|---|---|
| Problem clarity & significance | 30% | 8.5 | Clear, cited, on-theme; algebra-only scope narrows significance slightly |
| Creativity & originality | 25% | 7.0 | Known research idea, new packaging; quiz form factor is familiar |
| Quality of solution | 25% | 8.5 | Small scope → high polish achievable |
| Evaluation & planning | 20% | 8.0 | Classifier metrics + pilot plan; dataset is constructed, not real student data |

## 🚀 Idea 2 — Intuition Lab: physics simulations that read your intuition before they show you the truth

- **Archetype:** Moonshot (highest innovation / wow), scoped to fit
- **User & painful moment:** A 10th-12th grade or first-year physics student can solve F = ma problems for the exam, yet still believes a ball keeps a "force of motion" after leaving a hand, or that heavier things fall faster. Force Concept Inventory studies (Hake 1998, ~6,000 students) show traditional instruction moves these intuitions very little (normalized gain ≈ 0.23). Right answers on the test, wrong model in the head — exactly the event's theme.
- **Flagship loop:** Input: before each simulation runs, the student **draws or picks their predicted outcome** (path of a ball rolling off a table, a ball released from a spinning string, two masses dropped, a pushed box sliding) and rates confidence → System: each prediction is evidence for/against specific misconceptions from a published taxonomy (impetus, heavier-falls-faster, centrifugal "outward" force, motion-implies-force…); a Bayesian update maintains an **Intuition Profile**, and the **next scenario is chosen to best disambiguate** the remaining hypotheses → Visible outcome: the sim plays with the student's predicted path ghosted over the real one; the student explains the gap in one sentence; a Socratic coach (never gives the answer) replies to *their* explanation; the profile updates live.
- **Measured number we can show:** on 1,000 simulated learners with seeded misconceptions (+ slip/guess noise), profile-recovery accuracy and number of scenarios needed, adaptive selection vs fixed order (`npm run eval`, machine-generated report). Plus explanation-classifier accuracy on a labelled set.
- **AI usage:** the LLM interprets the free-text explanation (which misconception, confidence) and runs the Socratic follow-up under guardrails; the sims and Bayesian profile are deterministic. Removal test: without the LLM, predictions still diagnose, but the "explain the gap" step — where learning happens — loses its feedback, so AI is central to learning, not decoration.
- **Judge fit:** Sanah — knowledge gaps + how students experience learning (prediction → surprise → explanation is a research-backed Predict-Observe-Explain cycle), youth-friendly visuals; Premsankar — clean separation of physics engine, inference, and LLM; real evaluation.
- **Differentiation:** typical entries chat with students; Intuition Lab **collects diagnostic evidence through play** and only then uses AI. Covers two thematic tracks at once (Explain & Explore + Understand & Diagnose).
- **Wow moment:** the student's confident prediction (curved path "outward") drawn in neon, then the real straight-line path snaps in — and the Intuition Profile lights up "centrifugal-force belief: 82%".
- **Scope:** must: 5-6 scenarios (canvas, deterministic kinematics), prediction input, Bayesian profile + adaptive selection, explanation + Socratic coach, profile summary, eval script · should: teacher/class view (aggregate, anonymous), shareable profile card · cut: accounts, full physics engine, other subjects.
- **Build fit:** 7 days of 18 · **Risks:** sim + prediction-drawing UX takes longer (mitigate: pick-from-options first, drawing as a should); taxonomy fidelity (mitigate: cite FCI-based misconception lists, keep 6-8 misconceptions).

### Scores (projected)

| Criterion | Weight | Score | Reason |
|---|---|---|---|
| Problem clarity & significance | 30% | 9.0 | Decades of evidence, literal match to the theme; physics-only scope noted |
| Creativity & originality | 25% | 9.0 | Predictions-as-diagnostic + adaptive scenario selection is rare in hackathon edtech |
| Quality of solution | 25% | 8.0 | Highest build risk of the three |
| Evaluation & planning | 20% | 9.0 | Simulated-learner benchmark with baseline + classifier metrics + pilot plan |

## 🎯 Idea 3 — RootTrace: trace a missed question back to the root gap in under 6 questions

- **Archetype:** Judge-Sniper (LeapOn runs SAT prep; "Understand and Diagnose" explicitly lists prerequisite maps and conceptual diagnostics)
- **User & painful moment:** A student keeps missing SAT/college-readiness linear-equation questions and keeps re-drilling them. The real gap is two levels down (fractions/ratios or the meaning of slope). GPA up, readiness down (ACT 2026: ACT Composite ≈ 21.0 → 20.3 while GPAs rose).
- **Flagship loop:** Input: a missed question → System: walks a prerequisite graph (~40 skills from readiness math down to middle-school foundations), choosing each probe by expected information gain; asks "why" on correct answers to catch lucky rights; struggle-aware pacing (two misses or long dwell → a confidence-building item and a short reframe) → Visible outcome: an animated trace from symptom to root gap, plus a 15-minute repair plan.
- **Measured number we can show:** 1,000 simulated learners with seeded gaps + slip/guess noise: root-gap accuracy and questions used vs a fixed 20-question diagnostic baseline.
- **AI usage:** "why" explanation check and item variants; the search is deterministic. Removal test: works without AI (pure adaptive testing) → AI is supportive, not central.
- **Judge fit:** Sanah — SAT/readiness + emotions via pacing; Premsankar — algorithmic depth and evaluation.
- **Differentiation:** information-gain probing with a measured question budget; but it sits next to the knowledge-graph entries the tracks invite.
- **Wow moment:** "You missed Q14 on slope. In 5 questions we found the root: equivalent fractions." — with the path lighting up down the graph.
- **Scope:** must: graph + item bank (~120 items), adaptive engine, trace view, repair plan, eval · cut: full SAT coverage, accounts.
- **Build fit:** 6 days of 18 · **Risks:** item-bank authoring time; looks like other KG dashboards; SAT framing can read as score-chasing against the event's message.

### Scores (projected)

| Criterion | Weight | Score | Reason |
|---|---|---|---|
| Problem clarity & significance | 30% | 9.0 | Directly the event's stated problem (readiness vs GPA) |
| Creativity & originality | 25% | 7.5 | Adaptive testing is known; graph cluster is crowded |
| Quality of solution | 25% | 8.5 | Mostly deterministic, easy to make solid |
| Evaluation & planning | 20% | 9.5 | Cleanest benchmark with a baseline |

---

### Fallback noted (not one of the three)

Prior work is allowed. The user's existing **SkillBridge** (AI learning-roadmap generator) could be submitted with a new write-up for near-zero build time, but it sits in the most crowded cluster and does not fit "beyond the right answer" — projected ≈ 6.5-7.0. Not recommended unless time disappears.
