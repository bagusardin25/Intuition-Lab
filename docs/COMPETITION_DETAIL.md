# COMPETITION_DETAIL — ConstructEd 2026

> Source of truth for rules. Binding lines quoted verbatim with their URL. Read on Fri 11 Dec 2026 ~00:30 WIB via Claude in Chrome (Devpost returns HTTP 403 to automated fetchers). Re-check official pages before feature freeze (27 Dec) and before submitting.

## 1. Identity

| Field | Value |
|---|---|
| Event | ConstructEd 2026 — "Build beyond the right answer to construct a new educational future." |
| Organizer | LeapOn / LeapOnward (https://leapon.org) — youth-led education nonprofit ("For youth. By youth.") |
| Hackathon manager | contact via the "Email the hackathon manager" link on the overview page (an ASU address) |
| Platform & URL | Devpost — https://constructed-2026.devpost.com/ |
| Format | Online, public. Tags: Education · Machine Learning/AI · Open Ended |
| Theme | New educational technologies that build understanding rather than accuracy/perfect scores |
| Registration status | **User is registered** (overview shows "You're registered for this hackathon.") — 97 participants at read time |

Theme statement (verbatim, overview): "As college readiness and preparedness continue to decrease while grade point averages stay the same, the need for tools focused on understanding and true learning rather than accuracy and perfect scores has become increasingly apparent."

## 2. Timeline (UTC → WIB)

Organizer schedule is shown in GMT+7 (https://constructed-2026.devpost.com/details/dates).

| Milestone | UTC | WIB | Days left |
|---|---|---|---|
| Submissions open | 9 Dec 00:00 | Wed 9 Dec 07:00 | — |
| **Submission deadline** | **29 Dec 05:45** | **Tue 29 Dec 12:45** | **D-18** |
| Public voting | 29 Dec 18:00 → 30 Dec 23:00 | Wed 30 Dec 01:00 → Thu 31 Dec 06:00 | |
| Judging | 30 Dec 03:00 → 31 Dec 23:00 | Wed 30 Dec 10:00 → Fri 1 Jan 06:00 | |
| Winners announced | 1 Jan 03:00 | Fri 1 Jan 10:00 | |

Rules wording (verbatim): "Participants should submit their projects to the official ConstructEd 2026 Hackathon Devpost page by 11:45 PM Central Time (CST) on December 28th to be eligible for judging." — https://constructed-2026.devpost.com/rules (consistent with the GMT+7 schedule).

Our plan: **submit by Tue 29 Dec 06:45 WIB (D-6h)** · **feature freeze Sun 27 Dec 12:45 WIB (D-2)**.

Post-deadline commits allowed: unknown — assume judges may look at commit history; no feature commits after the deadline.

## 3. Eligibility and team

- Who can enter (overview "Who can participate"): "Ages 13+ only" · "Students only" · "Companies/professional organizations excluded from participation" · "All countries/territories, excluding standard exceptions" — https://constructed-2026.devpost.com/
- Conflict: the About text says it is for "any student, builder, creator, or entrepreneur"; a participant asked about this in Discussions (no answer yet). Stricter reading applied: **students only**. Assumption: the user is a university student (campus LMS account, current coursework) → eligible.
- Team size: **not stated** on the overview or rules page. Solo assumed fine.
- Number of entries: not stated.

## 4. Tracks and prizes

Tracks are suggestions only: "Your project does not have to completely align with one single track pathway, as prizes are not awarded based on tracks."

| Prize | Amount | Winners |
|---|---|---|
| 1st Place | $250 cash | 1 |
| 2nd Place | $150 cash | 1 |
| 3rd Place | $100 cash | 1 |

Total $500. Public voting exists on the schedule, but **no public-choice prize is listed** (effect on judging unknown).

Submission-type tracks: App/Software Development · Project Proposal · Curriculum Creation · Machine Learning/AI Workflow.
Thematic tracks (inspiration only, not scored separately):
- **Understand and Diagnose** — "concept maps, knowledge graphs, prerequisite maps, conceptual diagnostics, ontologies, misconception classifiers, and more."
- **Explain and Explore** — "interactive lessons, scientific simulations, or conceptual visualizations."
- **Support and Empower** — "mentorship tools, emotion-aware AI tutors, and adaptive feedback AI engines."

Prize slots one entry can compete for: **3**.

## 5. Judging criteria

"Judge scoring will assess projects and their submission components for their own merit rather than alignment with a rubric, but the approximate breakdown will be as follows:" — https://constructed-2026.devpost.com/

| Criterion | Weight | Official description (verbatim) | Proof that satisfies it |
|---|---|---|---|
| Clarity and Significance of Educational Problem | 30% | "Does the project clearly identify an educational problem and explain its importance?" | Write-up opens with a specific learner + moment, cited data (sources linked), why existing tools fail |
| Creativity and Originality | 25% | "Does the project approach its problem in an innovative, unique way?" | A mechanism not seen in the typical "AI tutor" cluster; comparison table vs existing approaches |
| Quality of Solution or Prototype | 25% | "Is the solution or prototype well-made or proposed?" | Live public prototype, polished UI, works without login, video of the flagship loop |
| Depth of Evaluation and Planning | 20% | "Does the project show significant thought put into assessment of the problem and planning?" | Reproducible evaluation (`npm run eval`) with numbers + baseline, pilot study plan, limitations, roadmap |

Judging process: public voting (30-31 Dec WIB) then judges (30 Dec-1 Jan WIB). Two judges listed. Tie-break: not stated.

## 6. Submission requirements

"The only required submission item for all tracks is the project write-up." — overview

| Item | Requirement | Limit |
|---|---|---|
| Project write-up | **Required.** For apps: "Explain your educational problem and inspiration, describe your solution and process of creation, and detail any challenges or future plans." | none stated |
| GitHub repository | Suggested: "Provide the public Github repository for your project." | public |
| Prototype link | Suggested "(if possible)": "publicly accessible prototype version" | — |
| Demonstration video | Suggested "(if possible)": "a short video (no time minimum or maximum)" | no cap — plan 2:30-3:00 |
| Google Drive files | Curriculum track only | public |
| Devpost form fields | Standard Devpost project form (name, tagline, story, built-with, links, video, images) — **verify when creating the project draft** | unknown |

## 7. Mandatory and recommended technology

No sponsor technology is required. No credits or resources page content (resources page not used by this event). Free choice of stack and AI provider.

AI policy (verbatim): "Usage of AI assistants and coding agents (such as OpenAI's Codex and Anthropic's Claude Code) is permitted. Disclosure of AI use is encouraged, and any mentions of AI usage will not affect judge perception or scoring." → we disclose AI use in the README and write-up.

## 8. Hosting and deploy requirements

- Required platform: none. Prototype should be "publicly accessible".
- Must stay live until: at least winners announcement (Fri 1 Jan 10:00 WIB); keep through mid-January.

## 9. Allowed and forbidden

| Topic | Policy (verbatim) | Source |
|---|---|---|
| Pre-existing work | "Builders are welcome to submit projects created before the submission period. It is only requested that participants submit before the deadline and include project write-ups." | /rules |
| Open-source code and templates | Not stated → allowed with attribution (our practice) | — |
| AI tools | Permitted; disclosure encouraged (quote in §7) | overview |
| Mock data / simulated integrations | Not stated; "Project Proposal" track shows concepts are accepted. We label any simulated data clearly | — |
| IP and license | Not stated → MIT license on our repo | — |
| Code of conduct | Devpost community guidelines | devpost.com |

## 10. Disqualifiers

- Submitting after the deadline ("to be eligible for judging").
- Not meeting eligibility (non-student, under 13, company/organization entry).
- Missing project write-up (the only required item).

## 11. Judges

| Name | Role / org | Profile link |
|---|---|---|
| Sanah Rajesh | LeapOn | https://leapon.org |
| Premsankar Alwarsamy | Engineer — Docusign | (Devpost lists "Engineer - Docusign") |

## 12. Community and support

- Discussions: https://constructed-2026.devpost.com/forum_topics · Updates: none posted yet · Contact: hackathon manager email (overview page). No Discord listed.

## 13. Open questions (stricter interpretation applied until answered)

| Question | Why it matters | Blocking? | Assumption used |
|---|---|---|---|
| "Students only" vs "any student, builder, creator, or entrepreneur" | Eligibility | No (user is a student) | Students only |
| Max team size | Team planning | No | Solo |
| Does public voting affect judging or carry a prize? | Whether to push for votes | No | Not a prize; share the link anyway on 30 Dec |
| Exact Devpost form fields / char limits | SUBMISSION.md | No | Check when creating the draft in P4/P11 |
| Must the write-up be in English? | Language | No | English for all judge-facing material |

## 14. Sources (accessed 11 Dec 2026 WIB)

- https://constructed-2026.devpost.com/ — overview, eligibility, tracks, scoring, prizes, judges
- https://constructed-2026.devpost.com/rules — deadline, prior-work rule, prizes
- https://constructed-2026.devpost.com/details/dates — schedule (GMT+7)
- https://constructed-2026.devpost.com/updates — empty
- https://constructed-2026.devpost.com/project-gallery — not published yet
- https://constructed-2026.devpost.com/forum_topics — one eligibility question, unanswered
- https://leapon.org — organizer site
