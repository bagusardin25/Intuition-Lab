# RESEARCH — ConstructEd 2026

> Purpose: learn what wins here before ideating. Time box: ~30-45 min (sniper lane: $500 pool, small field). Evidence labels: **Observed** (seen on an official or primary page), **Inferred** (our reading), **Unknown**. Researched 11 Dec 2026 WIB.

## 1. Field size

- Registrants: **97** at D-18 (Observed, overview). Gallery not published (Observed).
- First edition: no earlier ConstructEd or LeapOn hackathon found on Devpost or the web (Observed: searches returned nothing).
- Expected final registrants ≈ 150-250 (Inferred: small Devpost events typically gain most sign-ups in the last week).
- Expected valid submissions: **20-50, central ≈ 30** (Inferred: 15-25% of registrants submit in small online Devpost events).
- Prize slots: 3 → base rate ≈ 3/30 = **10%** (range 6-15%).

## 2. Past winners

No past edition exists (Unknown/first edition). Closest signals:

| Project | Event / award (official label) | What it does | Why it likely won | Link |
|---|---|---|---|---|
| WereLaySyllabus | Build4Students Hackathon 2026 — First Place (author's post; 708 participants) | Student-facing syllabus tool | Practical, clear student problem | https://dev.to/hamdivazim/i-won-the-build4students-hackathon-werelaysyllabus-devlog-ed4 |
| AccessLens (Mindstone) | Minds and Machines Hackathon, U. Utah 2026 — first place | AI education accessibility tool | Accessibility + AI, clear user | https://attheu.utah.edu/facultystaff/students-build-ai-powered-solutions-for-education-at-minds-and-machines-hackathon/ |

Similar Devpost education projects (award status **Unknown**, used to map the crowded cluster):

| Project | Mechanism | Link |
|---|---|---|
| Aura 9.0 | Socratic tutor + 5-category misconception taxonomy + Bayesian Knowledge Tracing on a Neo4j graph | https://devpost.com/software/aura-9-0 |
| Cognis | Diagnostic tutoring; course knowledge as a DAG; semantic search + graph algorithms | https://devpost.com/software/cognis |
| MindMap Learning | Socratic examiner building a live knowledge graph, confidence vs competence | https://devpost.com/software/mindmap-learning |
| LearnPath AI | Explainable knowledge tracing + small knowledge graph → remediation paths | https://devpost.com/software/learnpath-ai-i4gy8u |
| Grasphoffer | Personalized AI learning companion | https://devpost.com/software/grasphoffer-personalized-ai-learning-companion |

Patterns (Inferred): edu hackathon entries converge on **chatbot tutor + knowledge graph + "personalized path"**. Winners in small edu events tend to have a narrow, specific student and a working demo, not a broad platform.

## 3. Projects already submitted (current edition)

Gallery not published → Unknown. Expected clusters (Inferred from the thematic tracks, which literally list them): concept maps / knowledge graphs, misconception classifiers, emotion-aware AI tutors, flashcard/quiz generators, "AI study buddy" chatbots.

- Saturated (avoid as the core mechanism): generic Socratic chatbot, AI quiz/flashcard generator, "personalized learning roadmap" (note: the user's own SkillBridge is in this cluster), knowledge-graph dashboard without a diagnostic mechanism.
- Under-served (white space): **diagnosing *intuitions* and *reasoning* rather than answers**; interactive simulations that *collect evidence* about misconceptions; projects with a **real, reproducible evaluation** (almost no hackathon entries have one); research-grounded write-ups.

## 4. Judges

Professional public information only.

| Judge | Role / org | Domain | Public signals | Likely to reward | Likely to dislike |
|---|---|---|---|---|---|
| Sanah Rajesh | LeapOn (organizer; hackathon manager contact is an ASU address → Inferred: university student leading LeapOn) | Youth education, coding instruction, SAT prep | LeapOn runs "Python for Kids" and "LeapOn SAT"; stated interest in "knowledge gaps, cognitive load, and emotions" (Observed, leapon.org) | A clear student problem, evidence of how students *experience* learning, real usability for youth, alignment with the 3 thematic tracks | Answer-machines that help students get grades without understanding; vague problems |
| Premsankar Alwarsamy | Engineer — Docusign (Observed, Devpost). Third-party profile describes a senior engineering leader in AI-first full-stack SaaS, CMU master's, ex-IBM (Reval, unverified) | AI products, full-stack architecture | — | Sound architecture, AI used with purpose and guardrails, evaluation numbers, product polish, a credible roadmap | LLM wrappers, demos that break, unmeasured claims |

Focus domains that satisfy both: **an AI-enabled tool that diagnoses understanding (not answers), built cleanly, with a measured evaluation and a youth-centred design.**

## 5. Organizer intent

- LeapOn's own words (Observed, leapon.org): it cares about "both what students need to learn and how they experience learning", including "exploration of knowledge gaps, cognitive load, and emotions." This maps 1:1 onto the three thematic tracks.
- Event framing: GPA up, readiness down → tools for "understanding and true learning rather than accuracy and perfect scores".
- Scoring makes the **write-up worth ~50%** (problem 30% + evaluation/planning 20%). Only the write-up is required.

## 6. Problem evidence we can cite (verify each link in P4)

- ACT (2026, R2514): high-school GPA inflation with falling ACT Composite (≈21.0 → 20.3); GPA a weaker readiness signal — https://www.act.org/content/dam/act/unsecured/documents/r2514-high-school-grade-inflation-and-academically-discrepant-college-readiness-indicators-2026-07.pdf
- ACT: only ~30% of 2024 graduates met 3-4 College Readiness Benchmarks (secondary summary — verify).
- Bastani et al. (Penn/Wharton, "Generative AI can harm learning", PNAS 2025): ChatGPT access → 48% more practice problems correct but 17% worse on the later test; a hint-only tutor → 127% more practice correct, no test gain — https://hechingerreport.org/kids-chatgpt-worse-on-tests/ · https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education/
- ✅ Verified 11 Dec: Bastani, Bastani, Sungu, Ge, Kabakcı & Mariman, "Generative AI without guardrails can harm learning: Evidence from high school mathematics", PNAS 122(26), 2025, doi:10.1073/pnas.2422633122 (~1,000 students in Turkey; GPT Base students scored 17% worse once access was removed; a guardrailed tutor largely mitigated it).
- ✅ Verified 11 Dec: Hake (1998), Am. J. Phys. 66(1), 64-74 — 62 courses, N = 6,542: traditional courses ⟨g⟩ = 0.23 ± 0.04 (14 courses, N = 2,084) vs interactive-engagement 0.48 ± 0.14 (48 courses, N = 4,458) — https://web.mit.edu/jrankin/www/Active_Learning/hake_active_phys.pdf
- ✅ Verified 11 Dec from the PDF: Hestenes, Wells & Swackhamer (1992), "Force Concept Inventory", The Physics Teacher 30, 141-158, **Table II "A Taxonomy of Misconceptions Probed by the Inventory"** — includes I3 impetus dissipation, I5 circular impetus, AF2 motion implies active force, AR1 greater mass implies greater force, CI2 force compromise, CI3 last force to act determines motion, CF centrifugal force, G3 heavier objects fall faster, G5 gravity acts after impetus wears down. The paper notes commonsense beliefs are "situation-dependent" (important limitation for our model) — https://davidhestenes.net/modeling/R&E/FCI.PDF
- Hypercorrection effect: high-confidence errors are more likely to be corrected after feedback (Butterfield & Metcalfe 2001; classroom replication 2018, https://pubmed.ncbi.nlm.nih.gov/29781391/; persists a week but high-confidence errors can return, https://pubmed.ncbi.nlm.nih.gov/21989771/).
- Predict-Observe-Explain: White & Gunstone (1992), *Probing Understanding*, Falmer Press (standard citation; not re-fetched).

## 7. Benchmark priors that apply here

- Field ≈ 30 is in the "favourable" band (35-70 approved builds gave clear wins in the benchmark study; smaller is better).
- A live URL and a "for judges" README are table stakes, not differentiators.
- Proof surfaces (evidence files, `verify`/`eval` command, honest limits) correlated with winning — and here **evaluation is literally 20% of the score**.
- Day-one packaging: write-up skeleton, README and demo script on day one.

## 8. Synthesis

**Winning thesis for this event**
1. Hit the theme literally: show a student who gets the **right answer with the wrong understanding**, and a tool that surfaces it.
2. A mechanism outside the tutor-chatbot cluster: the AI should *diagnose* from evidence the student produces (predictions, explanations, confidence), not chat out answers.
3. Ship a **reproducible evaluation with numbers and a baseline** (simulated learners + labelled cases) plus a pilot plan — it buys most of the 20% criterion that rivals neglect.
4. A write-up that reads like a short research brief: specific learner, cited data, why existing tools fail, design rationale, limits, roadmap.
5. A polished, login-free public prototype with a 2:30-3:00 video that opens on the "aha" moment; cover at least two of the three thematic tracks.

**Avoid**
- Generic AI tutor / quiz generator / roadmap generator as the core.
- Unmeasured claims ("improves learning by 40%") — use simulated/benchmark numbers labelled as such.
- Collecting webcam/emotion biometrics from minors (privacy red flag for a youth-led judge).
- Scope that needs accounts, payments or school integrations to demo.

**White space to aim at**
- Misconception diagnosis from **predictions in interactive simulations** (Explain & Explore + Understand & Diagnose).
- "Right answer, wrong reason" detection and confidence calibration.
- Root-cause (prerequisite) localisation with a measured question budget.

## Sources

- https://constructed-2026.devpost.com/ (+ /rules, /details/dates, /forum_topics) — official pages
- https://leapon.org — organizer mission and programs
- https://www.reval.site/u/premsankar-alwarsamy — third-party professional profile (unverified)
- Devpost project pages listed in §2
- ACT, Hechinger Report, Wharton links in §6
