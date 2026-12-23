<div align="center">

<img src="docs/logo.svg" width="72" alt="">

# Intuition Lab

### You predict the ball. The lab predicts you.

A physics lab in the browser, for a first course on forces and motion in high school or college.<br>
It looks for the wrong idea behind your answers, and tests its suspicion before it tells you.

[![Try the live lab](https://img.shields.io/badge/Try_the_live_lab-FFB020?style=for-the-badge)](https://intuition-lab-sigma.vercel.app/lab)
[![Watch the demo video, 2 minutes 22](https://img.shields.io/badge/Watch_the_demo_·_2:22-6B645A?style=for-the-badge&logo=youtube&logoColor=FFB020)](https://youtu.be/bCG6nxuaWkQ)
[![See the evidence](https://img.shields.io/badge/See_the_evidence-6B645A?style=for-the-badge)](https://intuition-lab-sigma.vercel.app/method#evaluation)

[![CI](https://github.com/bagusardin25/Intuition-Lab/actions/workflows/ci.yml/badge.svg)](https://github.com/bagusardin25/Intuition-Lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-FFB020)](LICENSE)

</div>

> **Maya, a made-up student, passed her test on circular motion. Ask her where a ball goes when its string snaps, and she says: outward, away from the centre.** It feels right, because a bend in the road seems to push you outward too. But the ball goes straight on, the way it was moving.
>
> - **Problem:** her grade never showed that idea. A grade counts right answers, not the ideas behind them.
> - **Solution:** you predict what happens next, say why, and then watch what really happens. The lab works out which wrong idea fits your answers.
> - **What is different:** the lab can lose. One wrong answer proves little, so it seals a guess about your next answer *before* you give it. If the guess misses, nothing is confirmed, and the lab says so.
> - **Evidence so far:** we tried it on computer-made students whose wrong ideas we know. In six groups of these simulated learners, 45-58% of the guesses came true. A random pick gets about 36%. No real student has been measured yet.

<p align="center">
  <img src="docs/screenshots/sealed-guess.gif" width="100%" alt="Four steps in the lab. One: a ball circles on a string, and the student predicts that it flies straight out when the string snaps. It goes straight on instead. Two: the lab seals a guess about the next answer. A marble is about to leave a half-circle tube, and the student picks the path Drifts outward, away from the curve. Three: the marble goes straight on, beside a closed slip that says when the guess was sealed. Four: the slip opens. It reads: You will pick Drifts outward, away from the curve, 60% sure, 33% by chance. It is stamped confirmed.">
</p>
<p align="center"><sub>Recorded in the live lab, with captions added on top. Amber is Maya's prediction. White is what really happens.</sub></p>

## Verify in 90 seconds

No typing, no sign-up. Steps 1 to 4 take twelve clicks.

1. **Open [the lab](https://intuition-lab-sigma.vercel.app/lab).** If you have played before, press **Restart**, then **Erase**.
2. **Answer the first question like Maya.** Press **Straight out, away from the centre** → **Next: why?** → **Certain** → **Skip the reason** → **See the result** → **Show the explanation** → **Next scenario**.
3. **The lab has now sealed a guess about you.** It does not tell you yet, so that you answer freely. Press **Drifts outward, away from the curve** → **Next: why?** → **Certain** → **Skip the reason**. Now a closed slip shows when the lab sealed its guess, and when you answered.
4. **When the marble stops, press Open the slip.** It shows the pick the lab expected, and how sure it was.
5. **Want to see it miss?** Press **Restart** → **Erase** and play again, but in step 3 press **Straight line out of the tube**, the right answer. The same guess gets the other stamp.

<table>
  <tr>
    <td align="center" valign="top" width="50%"><img src="docs/screenshots/slip-confirmed.png" width="100%" alt="The opened slip: You will pick Drifts outward, away from the curve. 60% sure, 33% by chance. Stamped confirmed."><br><sub><b>It came true</b>, so the lab calls the idea confirmed.</sub></td>
    <td align="center" valign="top" width="50%"><img src="docs/screenshots/slip-missed.png" width="100%" alt="The same slip, stamped missed."><br><sub><b>It missed.</b> The lab says so, confirms nothing and moves on.</sub></td>
  </tr>
</table>

**Proof that the guess came first:** before you pick in step 3, it is already in your browser's local storage (`il:session:v2`, under `slips`).

**Then play it as yourself**, and type a reason to hear the AI coach. If all your picks and reasons are right, the lab has nothing to suspect, and it seals no guess.

## The problem

- **A physics course is not enough.** In a classic study, over half of the university students showed clear wrong ideas about how things move, many of them after physics courses.<sup>1</sup> Two of the tasks were a ball on a string and a curved tube, as above.
- **Practice is not enough either.** Students who had solved over 1,000 textbook problems on average, by their own estimate, still had many of the well-known difficulties with basic mechanics.<sup>2</sup>
- **AI tutors that hand out answers can make it worse.** High-school students who practised maths with one scored 17% worse on the exam than students who had none.<sup>3</sup>

Courses that let students work things out gain about twice as much on concept tests as lectures do.<sup>4</sup> Tools such as DIAGNOSER have linked wrong picks to wrong ideas for over twenty years.<sup>5</sup> This lab adds a test of its own suspicion, and it can fail that test.

## Right answer, wrong reason

A multiple-choice test gives full marks for a right pick. Here a made-up student picks the right path, but writes that a force pushes the marble out. The pick lowered the lab's suspicion of "Pushed outward" to 45%. The reason raised it to 95%.

<p align="center"><img src="docs/screenshots/coach.png" width="640" alt="The prediction, a straight line out of the tube, matched. The sealed guess, that this idea would show up again in the pick or in the reason, is stamped confirmed. The reason reads: the centrifugal force pushes it out while its speed carries it on, so it comes out straight. The AI coach asks what the path would look like if nothing pushed the marble sideways, and Pushed outward moves from 45% to 95%."></p>

This slip names no path. It says that the idea will come back, in the pick *or in the reason*. The AI coach judges the reason, and it misses some: in our test it caught **5 of 8** wrong reasons behind right answers. Simple offline rules caught 3.

## From a wrong idea to a new test

After the run, it is your turn to test the idea:

<table>
  <tr>
    <td align="center" valign="top" width="33%"><img src="docs/screenshots/phone-coach.png" width="250" alt="Phone: the student wrote that spinning pushes the ball outward. The AI coach repeats the idea and asks what is still pulling the ball toward the centre when the string snaps, and which way it was already moving."><br><sub><b>You typed a reason? The AI coach asks back</b>, before you open the explanation.</sub></td>
    <td align="center" valign="top" width="33%"><img src="docs/screenshots/phone-challenge.png" width="250" alt="Phone: Try to make your idea come true. A slider changes the speed of the ball. Five speeds tried, it never flew straight out."><br><sub><b>The guess came true? Try to make your idea happen.</b> No speed does it: the ball always goes straight on.</sub></td>
    <td align="center" valign="top" width="33%"><img src="docs/screenshots/phone-new-test.png" width="250" alt="Phone: a new test with a faster spin. The prediction matched and the reason holds up, so Pushed outward is cleared. The lab adds that one test is no proof."><br><sub><b>Then take one new test.</b> A right pick with a right reason clears the idea.</sub></td>
  </tr>
</table>

After up to eight predictions, a profile sums up what the lab found out about eight common wrong ideas. Three of them, from another made-up student:

<p align="center"><img src="docs/screenshots/profile.png" width="440" alt="A profile after eight predictions, six of them right. It names Pushed outward as worth upgrading: confirmed at 95%, and still there in one new test. Motion runs out is suspected at 86%. Last push wins shows no sign, at 15%."></p>

## What we know so far

> [!IMPORTANT]
> No real student has been measured yet. These numbers come from simulated learners, whose wrong ideas we know, and from test sentences written for this project.

<p align="center"><img src="docs/screenshots/sealed-guesses.svg" width="100%" alt="Bar chart: 58% of the sealed guesses came true for simulated learners as the lab assumes them, and 45 to 57% in five groups that break one of its assumptions. A random pick gets 36%."></p>

<p align="center"><sub>Guesses about picks only: simulated learners type no reasons. A random pick gets 33% when one of three paths fits the idea, and 36% on average.</sub></p>

| Simulated learners | With the sealed guess | Same, in the other five groups | Without the guess |
|---|:---:|:---:|:---:|
| When the lab confirms an idea, it is there | **93%** | 83-94% | 84% |
| Ideas it confirms, out of all there are | **39%** | 25-36% | 67% |
| Learners with no wrong idea who get one confirmed | **14%** | 12-29% | 42% |

Without the guess, the lab would name every idea it finds at least 60% likely. The guess makes it find fewer ideas, and avoids two out of three false alarms.

**The AI coach**, on 48 test sentences, finds 84% of the ideas, and 93% of those it names are there. It accused no one in the 16 sentences without a wrong idea.

<details>
<summary>More results, also the ones that did not go our way</summary>
<br>

- **After eight predictions the whole profile is right about 81% of the ideas**, up from 59% before the first. In the other five groups: 72-81%.
- **The slips are a little too sure of themselves.** They say 59% on average, and 58% come true. In the other five groups they say 58-61%, and 45-57% come true.
- **Choosing the next scenario does not make the profile more accurate.** It adds 0.1 points over a fixed order, and loses 2.4 when ideas are not as common as the lab assumes.
- **Half of the coach's replies arrive within 3.4 seconds.** Its scores move a few points between runs.
- **The physics matches the textbook.** Automated tests compare the runs with [known formulas](lib/physics/models.test.ts).

<p align="center"><img src="docs/screenshots/evaluation.png" width="600" alt="Line chart, simulated learners: the share of ideas judged correctly rises from 59% with no predictions to 81% after eight. At eight, the adaptive and fixed orders are level and the random order is slightly lower."></p>

</details>

**Next: a study with 12 to 20 adults who do not study physics.** Do the guesses about real people beat a random pick? We say yes only if the whole 95% interval lies above it. Our [plan](https://intuition-lab-sigma.vercel.app/method#study) has been public since 22 December 2026, before anyone took part, and we will publish the result either way.

**After that: a two-week [pilot](https://intuition-lab-sigma.vercel.app/method#pilot) in a physics class**, with a concept test before and after, and a comparison group that gets the same simulations without predictions or the profile. It works if the lab's group gains more, and is less often sure of a wrong answer.

### Real, simulated or made up

| Part | Status |
|---|---|
| Physics | **Computed** from the forces on every run. No path is drawn by hand |
| Profile and sealed guesses | **Real.** Worked out in your browser from your own answers |
| AI coach | **Real.** Claude Haiku 5.5 reads the reason you type. Without it, simple offline rules reply. They are labelled, and never change the profile |
| Accuracy numbers | **Simulated** learners and our own test sentences. [A test](lib/eval/readme.test.ts) fails if this page stops matching the [raw results](evidence) |
| Maya and the answers in the pictures | **Made up** for this page, and played in the live lab |

## How it works

The lab follows the classroom method predict-observe-explain,<sup>6</sup> and puts a sealed guess between one question and the next.

<p align="center"><img src="docs/screenshots/how-it-works.svg" width="100%" alt="What happens after each answer. You answer with a path, how sure you are, and why. The AI coach reads the reason. The profile works out how likely each of eight ideas is. If one idea looks likely, the lab seals a guess about your next answer. If none does, it picks the scenario likely to tell the most. You answer the next one, and a sealed slip opens: confirmed or missed."></p>

| Part | What it does | Code |
|---|---|---|
| **Physics** | Adds up the forces every millisecond (4th-order Runge-Kutta) | [`lib/physics`](lib/physics) |
| **Profile** | A small Bayesian model of eight ideas from the Force Concept Inventory,<sup>7</sup> a standard physics test. Runs in the browser | [`lib/engine`](lib/engine) |
| **Sealed guess** | Decides what to suspect, seals a guess about the next answer, and checks it | [`lib/guess.ts`](lib/guess.ts) |
| **AI coach** | Tags the idea in the reason and asks one question. Replies that give the answer away are replaced | [`lib/coach`](lib/coach) |

## Limits and privacy

- **Nothing shows yet that students learn more with it.** The simulated learners also skip the challenge and the new test, so those two steps are untested.
- **"Confirmed" means that one guess came true.** Luck alone does that about a third of the time. One passed test is no proof that an idea is gone, either.
- **Simulated learners do not learn from one scenario to the next.** Real people can, so a guess can also miss because the last run changed their mind.
- **The lab starts by assuming how common each idea is.** Those figures are informed by the literature, not measured.
- **Twelve scenarios and six new tests** cover only a slice of mechanics.
- **Your profile stays in your browser.** Only what you type to the coach goes to Anthropic's API, with the scenario, your pick and how sure you were. The app stores no personal data.

## Run it

Needs Node.js 24. The API key is optional: without one, the offline rules reply.

```bash
npm install
cp .env.example .env   # add ANTHROPIC_API_KEY for the AI coach
npm run dev            # http://localhost:3000
```

```bash
npm run verify         # typecheck, lint, tests and production build, the same as CI
npm run eval           # the simulated learners, no key needed
npm run eval:tagger    # the coach on the test sentences, calls the API when a key is set
npm run study          # totals of the coming test with real people, whose own files stay private
```

### Repository map

```text
app/            the pages (/, /lab, /profile, /method) and the coach's API routes
components/     the lab, the black simulation plate, the profile and the method page
lib/
├─ data/        12 scenarios, 6 new tests, 8 ideas
├─ physics/     the forces behind every scenario
├─ render/      how a run is drawn
├─ engine/      the profile, and the choice of the next scenario
├─ guess.ts     the sealed guesses
├─ coach/       the AI coach's prompt and checks, and the offline rules
├─ eval/        the simulated learners
└─ study/       the test with real people
scripts/        the commands that fill evidence/
evidence/       the raw results behind the numbers on this page
docs/           the pictures on this page
```

Tests sit next to the code they test.

<details>
<summary><b>Sources and credits</b></summary>

1. McCloskey, Caramazza & Green (1980). Curvilinear motion in the absence of external forces: naive beliefs about the motion of objects. *Science* 210(4474), 1139-1141. [doi:10.1126/science.210.4474.1139](https://doi.org/10.1126/science.210.4474.1139)
2. Kim & Pak (2002). Students do not overcome conceptual difficulties after solving 1000 traditional problems. *Am. J. Phys.* 70(7), 759-765. [doi:10.1119/1.1484151](https://doi.org/10.1119/1.1484151)
3. Bastani et al. (2025). Generative AI without guardrails can harm learning. *PNAS* 122(26). [doi:10.1073/pnas.2422633122](https://doi.org/10.1073/pnas.2422633122)
4. Hake (1998). Interactive-engagement versus traditional methods. *Am. J. Phys.* 66(1), 64-74. 6,542 students.
5. Thissen-Roe, Hunt & Minstrell (2004). The DIAGNOSER project: Combining assessment and learning. *Behavior Research Methods, Instruments, & Computers* 36(2), 234-240. [doi:10.3758/BF03195568](https://doi.org/10.3758/BF03195568)
6. White & Gunstone (1992). *Probing Understanding*. Falmer Press. The predict-observe-explain method.
7. Hestenes, Wells & Swackhamer (1992). Force Concept Inventory. *The Physics Teacher* 30, 141-158. Taxonomy only; no test item is reproduced.

Started on 11 December 2026, during the submission period. Built with help from Claude Code, an AI coding agent. Uses Next.js, React, Tailwind CSS, the Vercel AI SDK, Zod and Vitest.

</details>

<div align="center">
<sub><a href="LICENSE">MIT license</a>. Built for <b>ConstructEd 2026</b>: "Build beyond the right answer to construct a new educational future."</sub>
</div>
