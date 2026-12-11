# FRONTEND_PLAN — Intuition Lab

> Written before building the UI (11 Dec 2026). Sources: ui-ux-promax corpus search (its default "vibrant purple on dark / wellness serif" suggestion was rejected — it conflicts with the user's taste profile and with a calm learning context), references below, PRD §5-8.

## 0. Interface contract

- **User & situation:** a 15-19 year-old physics student on a laptop or phone, 5-10 minutes, curious but wary of "another quiz". Secondary: a judge with < 2 minutes.
- **Job & primary action:** predict what happens → see the truth → explain the gap. Primary action on every lab step is a single button (Run it / Explain / Next).
- **Trust signals:** cited research on the landing page, FCI codes on every misconception, "how it's evaluated" one click away, honest labels for offline coach and synthetic data.
- **States in scope:** idle, predicting (option hovered / selected), running, reveal (match / mismatch), explaining (typing / sending / coach reply / fallback / error), finished; profile empty / partial / complete; method "evaluation not run yet".
- **Viewports:** 375 px → 1440 px. Canvas keeps a fixed world aspect ratio and scales.
- **Accessibility:** full keyboard path (options are radio buttons; Run = Enter), visible focus ring, AA contrast (checked), canvas has a text description of both paths, `prefers-reduced-motion` → instant reveal with the final paths drawn.

## 1. Art direction

> **Revised 11 Dec (G3 revision 1).** The first direction ("lab notebook": cream paper, serif, orange pen) read as generic AI frontend to the user. Replaced by **Strobe Plate**, picked by the user from three directions.

- **Concept:** *the darkroom where motion was first photographed.* Physics has taught motion with strobe photographs since the 1950s: a flash every 1/20 s on a black plate makes speed and acceleration visible as spacing. Every simulation is a live long-exposure plate; the pages around it are light paper-grey.
- **Personality:** exact · instrument-like · a little theatrical.
- **One rule:** sodium amber is **you** — your prediction (dashed ghost path, amber exposures), your confidence, your claim. Flash white is **what really happened**. Force-blue is for force vectors only. Nothing else gets a colour.
- **Signature:** strobe exposures (spacing = speed), the amber dashed ghost over the real run, pinned event labels ("string snaps · 1.05 s"), a metre stick on every plate.
- **Anti-goals:** dark navy with neon, background grids, purple/blue gradients, glassmorphism, emoji icons, three identical feature cards, gamified confetti/streaks, red ✗ marks for wrong predictions, synthetic italics.

## 2. References

| Reference | What we take | What we do not take |
|---|---|---|
| Harold Edgerton / PSSC strobe photographs (MIT Museum; PSSC *Physics*, 1960) | Black plate, evenly timed exposures, a ruler in frame | Film grain overload |
| Bartosz Ciechanowski's explorable explanations (ciechanow.ski) | The simulation is the hero; every number on screen comes from the model | Long-form essay length |
| PhET simulations (phet.colorado.edu) | Labelled vectors, plain controls, a "slow motion" switch | Cartoon styling, busy control panels |
| Lab instrument panels (oscilloscopes, data loggers) | Mono readouts, transport bar (replay / play / ¼× ½× 1× / scrubber), live graph with a playhead | Skeuomorphic knobs |
| Swiss/industrial poster type | Condensed uppercase display, mono labels, hard 2-4 px radii | Grids as decoration |

## 3. Design tokens

| Token | Value | Use |
|---|---|---|
| `--paper` | `#E4E2DC` | page background |
| `--surface` / `--surface-2` | `#F1F0EC` / `#DCD9D1` | cards / subtle fills |
| `--ink` / `--ink-2` / `--ink-3` | `#121110` / `#4D4A43` / `#5E5A51` | text (14.6 / ≥ 4.5 : 1 on paper, checked) |
| `--line` / `--line-strong` | `#CFCCC3` / `#77736A` | dividers / control borders (3.65 : 1, UI only) |
| `--you` | `#FFB020` | your prediction, selected state, confidence (10.3 : 1 with ink text on it) |
| `--you-text` / `--you-wash` | `#8A5500` / `#FBE7BF` | amber text on paper (4.8 : 1) / selected option fill |
| `--stage` / `--stage-line` / `--stage-text` | `#0F0E0C` / `#34312C` / `#8E8A80` | the plate (5.6 : 1 for stage text) |
| `--flash` | `#F6F3EA` | real bodies, exposures, real series |
| `--force` | `#7FB2FF` | force vectors and force series (8.9 : 1 on the plate) |
| Fonts | Display: Big Shoulders 700/800 (uppercase) · Body: Archivo · Readouts & labels: Martian Mono | |
| Radius | 4 px cards, 3 px controls, 2 px chips | |

## 4. Screens and states

| Screen | Layout | Primary action | Empty | Loading | Error | Success |
|---|---|---|---|---|---|---|
| `/` Landing | Left: serif headline + subline + CTAs; right: looping live canvas (Broken String: orange dashed curve vs graphite straight line). Below: "How it works" numbered sequence with tiny live thumbnails; "Intuitions we look for" list (8 student phrasings + FCI code); research strip with citations; footer | Start the 5-minute lab | — | — | — | — |
| `/lab` | Desktop: stage column (scenario title, prompt, canvas 16:10, option radio cards with path thumbnails, confidence segmented control, Run) + right rail (Intuition Profile live, coach thread). Mobile: stacked; profile as a collapsible bar showing the top intuition | Run it → Explain → Next | first visit: short 1-line intro over the canvas | coach: typing dots + "thinking about your reasoning…" | coach failed → offline coach reply with badge, retry | match: "Your intuition matched what happened."; mismatch: "Surprise — here's what actually happened." |
| `/profile` | Header summary sentence; ranked list of intuitions (bar, %, delta, FCI code, student phrasing, evidence trail expandable); "Upgrade next" scenario suggestions; restart | Practise your top intuition | no session → CTA to lab | — | corrupted storage → reset | complete |
| `/method` | Long-form page: how the engine works (diagram), evaluation charts (from `evidence/*.json`), robustness table, tagger eval, limits, pilot protocol, sources | Reproduce: `npm run eval` | "Evaluation not run yet" notice until P7 | — | — | charts |

## 5. Components

| Component | Variants | Built from |
|---|---|---|
| `Stage` (components/sim/Stage.tsx) | setup (pre-roll) → decide (paused, candidate paths A-D) → run (live) → reveal / explore; transport bar, Explore panel (sliders/toggles), live readouts, live graph, law card | canvas 2D (`lib/render/draw.ts`, `lib/render/plot.ts`) fed by the RK4 engine (`lib/physics`) |
| `ScenarioBrief` | Given (values) / Assume (simplifications); collapsible below lg | `<details>` + `dl` |
| `LabIntro` | first visit only: Watch / Predict / Compare / Explain | dark card |
| `PredictionOptions` | radio cards with live path thumbnail; selected = amber bar + wash | native `<input type=radio>` |
| `ConfidencePicker` | Unsure / Fairly sure / Certain (selected = amber, ink text) | segmented radio group |
| `ExplainBox` / `CoachReply` | idle, typing (≤ 400), sending, reply (amber-ruled follow-up question), fallback badge | textarea, custom |
| `ProfileRail` / `IntuitionRow` | compact (rail) / full (profile), delta chip, 20 % and 80 % confidence ticks | CSS bars |
| `StrobeRule` | brand motif: real exposures vs dashed prediction | inline SVG |
| Buttons | primary (ink), secondary (outline), flash (on dark), ghost, stage-btn | Tailwind `@utility` |

## 6. Motion

- Principles: motion **is** the physics. Every frame is sampled from the integrated run (positions, velocities, forces); UI transitions 150-250 ms; `prefers-reduced-motion` → the stage jumps to the decision frame and the final frame, no autoplay.
- Setup pre-roll plays the scenario up to the decision moment, then pauses ("what happens next?"). After Run: the real body leaves strobe exposures, force arrows (blue) and velocity arrows (white) update live, events flash and pin a label, the graph draws in step with a playhead, and short impacts play in automatic slow motion (labelled "SLOW MOTION ×0.12").
- Reveal: replay, play/pause, ¼× ½× 1×, scrubber, "my prediction" toggle; Explore re-runs the same laws with the student's own mass / speed / friction / drag.

## 7. Judge's first 10 seconds

- On load: the uppercase headline with **YOUR INTUITION** marked in amber, next to the live ghost-vs-real plate — the whole idea in one frame. Below it, "Computed, not animated." explains the engine and links to its tests.
- One click: "Start the 5-minute lab" → the setup plays and pauses at the decision moment; no signup, no key.

## 8. Responsive and accessibility

- Breakpoints checked: 1440, 1024, 768, 375 px.
- Keyboard: Tab through options (arrow keys within radio group), confidence, Run (Enter), textarea, Send, Next. Focus ring 2 px ink + 2 px offset.
- Canvas: `role="img"` with an `aria-label` describing the scenario, the selected prediction and, after reveal, the true outcome.
- Live region announces profile changes ("Circular impetus: 31% to 74%").

## 9. Mock data contract

- API client: `lib/api.ts` → `explain()` and `health()`, matching PRD §8. `NEXT_PUBLIC_USE_MOCK=true` (default until P7) returns typed fixtures from `mocks/coach.ts` after a 700-1200 ms delay.
- Mock coach replies are domain-correct, per misconception, and the UI shows a "Preview coach · offline rules (AI coach not connected yet)" badge until P7 replaces it.
- The engine, simulations and profile are real from day one (not mocked).

## 10. Build order

1. Tokens + layout shell + fonts.
2. Data (misconceptions, items) + physics paths + engine (with unit tests).
3. `/lab` flagship loop with all states.
4. `/profile`, `/` landing, `/method` shell.
5. Polish: motion, reduced motion, mobile, keyboard; screenshots at 1440 and 375.
