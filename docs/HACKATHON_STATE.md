# HACKATHON_STATE — ConstructEd 2026

> Memory file for the hackathon-win skill. Every agent reads this first and updates it at the end of every phase and at every gate. Keep it under ~120 lines; details live in the other docs.

| Field | Value |
|---|---|
| Event | ConstructEd 2026 — https://constructed-2026.devpost.com/ |
| Platform | Devpost (blocks automated fetch with 403 → read pages via Claude in Chrome) |
| Workspace | D:\Project\constructed-2026 |
| Portfolio member | no |
| Lane | sniper ($500 pool, field ≈ 20-50) — 18 days available, so build quality matters |
| Deadline | 2026-12-29 05:45 UTC = Tue 29 Dec 12:45 WIB |
| Feature freeze | Sun 27 Dec 12:45 WIB |
| Submit by (D-6h) | Tue 29 Dec 06:45 WIB |
| Host capabilities | web y (WebFetch 403 on Devpost) · files y · shell y · browser y (Chrome ext) · subagents y — last agent: Claude Code (Opus 5.5) |
| Chosen idea | Intuition Lab — physics sims that read your intuition (FCI misconceptions) before showing the truth |
| Current score | — |
| Live URL | not deployed |

## Phase status

Legend: ⬜ todo · ⏳ in progress · 🛑 waiting on user · ✅ done · ⏭ skipped

| Phase | Status | Output | Updated (WIB) |
|---|---|---|---|
| P0 Workspace | ✅ | HACKATHON_STATE.md, AGENTS.md, CLAUDE.md, git init | 11 Dec 00:15 |
| P1 Rules | ✅ | COMPETITION_DETAIL.md | 11 Dec 00:15 |
| P2 Research | ✅ | RESEARCH.md | 11 Dec 00:15 |
| P3 Ideas — G1 | ✅ | IDEAS.md — `ide 2` | 11 Dec |
| P4 PRD — G2 | ✅ | PRD.md (approved), SUBMISSION.md v1, README.md skeleton | 11 Dec |
| P5 Frontend — G3 | 🛑 | FRONTEND_PLAN.md (Strobe Plate) · PHYSICS.md · UI: /, /lab, /profile, /method (mock coach) · revision 1 done | 11 Dec |
| P6 Backend | ⬜ | | |
| P7 Integration | ⬜ | evidence/ | |
| P8 Testing | ⬜ | verify, BUGS.md | |
| P9 Deploy — G4 | ⬜ | live URL | |
| P10 Score — G5 | ⬜ | SCORECARD.md | |
| P11 Submission — G6 | ⬜ | SUBMISSION.md, video | |

Time plan (18 days): P0-P4 11-12 Dec · P5 13-17 Dec · P6-P8 18-22 Dec · P9-P10 23-26 Dec · freeze 27 Dec · P11 27-29 Dec (submit by 29 Dec 06:45 WIB).

## Now

- Current phase: P5 — Frontend, back at 🛑 G3 after revision 1
- Waiting on user: G3 review — reply `frontend ok` or `revisi: ...`. Run: `npm run dev` → http://localhost:3000
- Built (rev 1): RK4 force engine with events (lib/physics/core.ts, models.ts; 12 force models), Stage instrument (setup pre-roll → pause at decision → live run with strobe, force/velocity vectors, readouts, live graph, auto slow motion → reveal with replay/speed/scrubber → law card with this run's numbers → Explore sliders), scenario briefs (Given/Assume/How to read), first-visit "How the lab works", Strobe Plate identity on every page, landing "Computed, not animated" section, /method#physics, PHYSICS.md, npm scripts test/typecheck/verify.
- Checks run 11 Dec (rev 1): `npm run verify` ✅ (tsc, eslint, vitest 50/50, next build: 5 static routes, no warnings) · rendered 1440×900 and 375×812: /, /lab, /profile, /method, no horizontal overflow, no console errors · 8-item playthrough to checkpoint and profile ✅ · gallery of all 12 scenarios at decide / run / reveal reviewed, label collisions fixed.
- Known/not yet: crash restitution from Flores λ is approximate (±0.05, tested) · engine often ends at 8 items with some intuitions still 20-80% · AI coach, /api/explain, /api/health = P6 · Playwright = P8.
- Next action after `frontend ok`: P6 — /api/explain with AI SDK chain OpenRouter → OpenAI → DeepSeek → fallback, zod output, guardrails, .env.example, /api/health; then scripts/eval.ts (simulated learners) and the tagger eval.

## Authorizations (record the user's words and scope)

- Deploy: none
- Public repo / push: none
- Form submission: none

## Decisions

| Date | Decision | By |
|---|---|---|
| 11 Dec | Workspace D:\Project\constructed-2026; solo; English for judge-facing material | agent (defaults) |
| 11 Dec | Eligibility: stricter reading "Students only"; user assumed to be a student | agent (assumption — confirm) |
| 11 Dec | G1: Idea 2 Intuition Lab chosen | user (`ide 2`) |
| 11 Dec | Git branch `main` (user's choice) | user |
| 11 Dec | G2: PRD approved; LLM providers OpenRouter + OpenAI + DeepSeek (chain with fallback) | user (`acc prd dengan menggunakan provider ai dari Openrouter, openai, dan deepseek`) |
| 11 Dec | Sources verified: FCI Table II (PDF), Hake 1998, Bastani PNAS 2025 | agent |

## Revision log

| # | Date | Request (user's words) | Change made | Files |
|---|---|---|---|---|
| 0 | 11 Dec | (self-review before G3) | Options above the fold on desktop (thumbnails only below lg), canvas capped 400 px, scroll-to-top on next, outcome card scrolls into view, profile bars graphite until ≥60%, honest checkpoint copy, profile moves shown in outcome card, cartCrash/spaceProbe kept inside world, Tailwind v4 @utility fix | components/lab/*, components/SimCanvas.tsx, lib/render/draw.ts, lib/data/items.ts, app/globals.css |
| 1 | 11 Dec | "visual identity yang lebih unik … tidak terlihat seperti template AI" · "kejelasan mengenai apa yang sebenarnya sedang disimulasikan, apa tujuan prediksinya, dan bagaimana hasil tersebut harus diinterpretasikan" · "visualisasi dan animasi yang merepresentasikan perubahan kondisi secara real-time" · "pastikan perhitungan, formula, parameter, dan perilaku simulasinya memang valid secara teknis" — direction picked: "A · Strobe Plate" | Physics rebuilt as forces + RK4 + event root-finding with 25 closed-form model tests (crash uses Hunt–Crossley contact); Stage instrument with setup/decision pause/live vectors/readouts/graph/slow motion/replay/Explore/law card; briefs (Given/Assume/How to read) + lab intro; Strobe Plate identity (tokens, Big Shoulders/Archivo/Martian Mono, amber = you) across landing, lab, checkpoint, profile, method; /method#physics + PHYSICS.md; README claims updated | lib/physics/*, lib/data/items.ts, lib/types.ts, lib/render/*, components/sim/*, components/lab/*, components/profile/*, components/brand/StrobeRule.tsx, app/*, PHYSICS.md, FRONTEND_PLAN.md, README.md, package.json |

## Score history

| Date | Weighted score | Win potential | Reviewer (self / fresh) | Main change since last |
|---|---|---|---|---|
| 11 Dec | projected: 8.0 / 8.75 / 8.6 (ideas 1-3) | 23% / 33% / 31% any prize (field ≈ 30) | self | idea stage |

## Blockers and open questions

- Team size not stated (assume solo). Public voting has no listed prize. Devpost form fields to verify when creating the draft. See COMPETITION_DETAIL.md §13.
