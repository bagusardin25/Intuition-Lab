# Intuition Lab — ConstructEd 2026

<!-- Project brief for any coding agent opened in this folder (Claude Code reads it via CLAUDE.md "@AGENTS.md"; Codex, Cursor and others read AGENTS.md). Keep it under 60 lines. -->

This is a hackathon entry run with the **hackathon-win** skill. Before doing anything, read `HACKATHON_STATE.md` (phase, what is waiting, next action). If the skill is available, use it; if not, read `~/.claude/skills/hackathon-win/SKILL.md`.

## Event essentials

- Event: ConstructEd 2026 (LeapOn) — https://constructed-2026.devpost.com/
- Deadline: 2026-12-29 05:45 UTC = Tue 29 Dec 12:45 WIB · Submit by: Tue 29 Dec 06:45 WIB · Feature freeze: Sun 27 Dec 12:45 WIB
- Track(s): suggestions only, prizes not by track. Thematic: Understand & Diagnose · Explain & Explore · Support & Empower
- Video cap: none ("no time minimum or maximum") — target 2:30-3:00 · Required: project write-up only; suggested: public GitHub repo, public prototype link, demo video

## Binding rules (top 5, verbatim, with source)

1. "The only required submission item for all tracks is the project write-up." — https://constructed-2026.devpost.com/
2. "Participants should submit their projects to the official ConstructEd 2026 Hackathon Devpost page by 11:45 PM Central Time (CST) on December 28th to be eligible for judging." — /rules
3. "Builders are welcome to submit projects created before the submission period." — /rules
4. Eligibility: "Ages 13+ only" · "Students only" · "Companies/professional organizations excluded from participation" — overview
5. "Usage of AI assistants and coding agents (such as OpenAI's Codex and Anthropic's Claude Code) is permitted. Disclosure of AI use is encouraged" — overview

## Judging (official approximate weights)

- Clarity and Significance of Educational Problem 30%
- Creativity and Originality 25%
- Quality of Solution or Prototype 25%
- Depth of Evaluation and Planning 20%

## Sponsor technology

| Tech | Required? | Docs |
|---|---|---|
| none | — | Free choice of stack and AI provider |

## Locked stack and Product Core (after PRD approval)

- Stack (locked at G2, 11 Dec): Next.js App Router + TypeScript + Tailwind · canvas closed-form kinematics · pure-TS Bayesian engine in lib/engine · /api/explain via Vercel AI SDK with provider chain OpenRouter → OpenAI → DeepSeek → rule-based fallback · Vitest + Playwright · Vercel
- Product Core: see PRD.md §1. Do not change it without the user's OK.

## Conventions

- Docs language: Bahasa Indonesia for internal notes is fine; judge-facing text (README, write-up, video): English.
- Secrets live in `.env` (never committed); keep `.env.example` current.
- Mock, simulated or constructed data is labelled in the UI and README.
- Every claim in README/SUBMISSION points to evidence (file, test, URL). Unrun = "not yet".
- Disclose AI-tool use in the README and write-up.
- No commit, push, deploy, public repo or submission without the user's OK.
- After each phase, update HACKATHON_STATE.md.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
