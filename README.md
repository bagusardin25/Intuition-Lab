<div align="center">

<img src="docs/logo.svg" width="72" alt="">

# Intuition Lab

### You predict the ball. The lab predicts you.

A physics lab in the browser, for a first course on forces and motion.<br>
It looks for the wrong idea behind your answers, and tests its suspicion before it tells you.

[![Try the live lab](https://img.shields.io/badge/Try_the_live_lab-FFB020?style=for-the-badge)](https://intuition-lab-sigma.vercel.app/lab)
[![Watch the demo video, 2 minutes 22](https://img.shields.io/badge/Watch_the_demo_·_2:22-6B645A?style=for-the-badge&logo=youtube&logoColor=FFB020)](https://youtu.be/bCG6nxuaWkQ)
[![See the evidence](https://img.shields.io/badge/See_the_evidence-6B645A?style=for-the-badge)](https://intuition-lab-sigma.vercel.app/method#evaluation)

[![CI](https://github.com/bagusardin25/Intuition-Lab/actions/workflows/ci.yml/badge.svg)](https://github.com/bagusardin25/Intuition-Lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-FFB020)](LICENSE)

</div>

> **Maya, a made-up student, passed her test on circular motion. Ask her where a ball goes when its string snaps, and she says: straight out, away from the centre.** It feels right, because a bend in the road seems to push you outward too. But the ball goes straight on, the way it was moving. Her grade never showed the wrong idea.
>
> - **Problem:** a grade counts right answers. It does not show the idea behind them.
> - **Solution:** you predict what happens next, say why, and then watch what really happens. The lab works out which wrong idea fits your answers.
> - **What is different:** the lab can lose. It seals a guess about your next answer *before* you give it. If the guess misses, nothing is confirmed, and the lab says so.
> - **Evidence so far:** in six groups of simulated learners, 45-58% of those guesses came true. A random pick gets about 36%. No real student has been measured yet.

<p align="center">
  <img src="docs/screenshots/sealed-guess.gif" width="100%" alt="Three steps in the lab. One: a marble is about to leave a half-circle tube, and the student picks the path Drifts outward, away from the curve. Two: the real physics runs and the marble goes straight on, while a closed slip says the lab had already sealed a guess. Three: the slip opens. It reads: You will pick Drifts outward, away from the curve, 60% sure, 33% by chance. It is stamped confirmed.">
</p>
<p align="center"><sub>Recorded in the live lab, with captions added on top. Amber is Maya's prediction. White is what really happens.</sub></p>

## Verify in 90 seconds

No typing, no sign-up. Steps 1 to 4 take twelve clicks.

1. **Open [the lab](https://intuition-lab-sigma.vercel.app/lab).** If you have played before, press **Restart**, then **Erase**.
2. **Answer the first question like Maya.** Press **Straight out, away from the centre** → **Next: why?** → **Certain** → **Skip the reason** → **See the result** → **Show the explanation** → **Next scenario**.
3. **The lab has now sealed a guess about you.** Press **Drifts outward, away from the curve** → **Next: why?** → **Certain** → **Skip the reason**. A closed slip shows when the lab sealed its guess, and when you answered.
4. **When the marble stops, press Open the slip.** It shows the pick the lab expected, and how sure it was.
5. **Now make the lab lose.** Press **Restart** → **Erase** and play both questions again. In step 3, press **Straight line out of the tube**, which is the right answer. The same guess gets the other stamp.

<table>
  <tr>
    <td align="center" valign="top" width="50%"><img src="docs/screenshots/slip-confirmed.png" width="100%" alt="The opened slip: You will pick Drifts outward, away from the curve. 60% sure, 33% by chance. Stamped confirmed."><br><sub><b>It came true.</b> The idea is confirmed.</sub></td>
    <td align="center" valign="top" width="50%"><img src="docs/screenshots/slip-missed.png" width="100%" alt="The same slip, stamped missed."><br><sub><b>It missed.</b> Nothing is confirmed, and the lab says so.</sub></td>
  </tr>
</table>

**Check that the guess came first.** Before you pick in step 3, it is already in your browser's local storage: `il:session:v2`, under `slips`.

**Then play it as yourself.** We chose those clicks, so they only show how it works. Type a reason to hear the AI coach. If all your answers are right, the lab has nothing to suspect, and it seals no guess.

## The problem

- **Practice does not fix wrong ideas.** Students who had solved about 1,500 textbook problems on average, by their own estimate, still had many of the well-known difficulties with basic mechanics.<sup>1</sup>
- **Lectures barely move them.** Traditional mechanics courses close 23% of the possible gap on concept tests. Interactive ones close about twice that.<sup>2</sup>
- **AI tutors that hand out answers can make it worse.** High-school students who practised maths with one scored 17% worse on the exam than students who had none.<sup>3</sup>

Tools such as DIAGNOSER have linked wrong picks to wrong ideas for over twenty years.<sup>4</sup> But the student has to take their word for it. Intuition Lab puts its suspicion to a test that it can lose.

## From a wrong idea to a new test

<table>
  <tr>
    <td align="center" valign="top" width="33%"><img src="docs/screenshots/phone-coach.png" width="250" alt="Phone: the student wrote that spinning pushes the ball outward. The AI coach repeats the idea and asks what is still pulling the ball toward the centre when the string snaps, and which way it was already moving."><br><sub><b>You typed a reason? The AI coach asks back.</b> One question, not the answer.</sub></td>
    <td align="center" valign="top" width="33%"><img src="docs/screenshots/phone-challenge.png" width="250" alt="Phone: Try to make your idea come true. A slider changes the speed of the ball. Five speeds tried, it never flew straight out."><br><sub><b>The guess came true? Try to make your idea happen.</b> No speed does it: the ball always goes straight on.</sub></td>
    <td align="center" valign="top" width="33%"><img src="docs/screenshots/phone-new-test.png" width="250" alt="Phone: a new test with a faster spin. The prediction matched and the reason holds up, so Pushed outward is cleared. The lab adds that one test is no proof."><br><sub><b>Then take one new test.</b> A right pick with a right reason clears the idea.</sub></td>
  </tr>
</table>

After up to eight predictions, a profile shows what the lab found out about eight common wrong ideas. This one is from another made-up student:

<p align="center"><img src="docs/screenshots/profile.png" width="440" alt="A profile after eight predictions, six of them right. It names Pushed outward as worth upgrading: confirmed at 95%, and still there in one new test. Motion runs out is suspected at 86%. Last push wins shows no sign, at 15%."></p>

## Right answer, wrong reason

A multiple-choice test gives full marks for a right pick. This made-up student was right twice, each time for a wrong reason.

The first reason gave the idea away, so the lab sealed another kind of guess. It names no pick. It says that the idea will come back, in the pick *or in the reason*, and it did. The second right pick had lowered the lab's suspicion of "Pushed outward" to 45%. The reason behind that pick raised it to 95%.

<p align="center"><img src="docs/screenshots/coach.png" width="640" alt="The prediction, a straight line out of the tube, matched. The sealed guess, that this idea would show up again in the pick or in the reason, is stamped confirmed. The reason reads: the centrifugal force pushes it out while its speed carries it on, so it comes out straight. The AI coach asks what the path would look like if nothing pushed the marble sideways, and Pushed outward moves from 45% to 95%."></p>

The coach misses some. In our test it caught **5 of 8** wrong reasons behind right answers. Simple offline rules caught 3.

## What we know so far

> [!IMPORTANT]
> No real student has been measured yet. These numbers come from simulated learners and from test sentences written for this project.

<p align="center"><img src="docs/screenshots/sealed-guesses.svg" width="100%" alt="Bar chart: 58% of the sealed guesses came true for simulated learners who follow the rules the lab assumes, and 45 to 57% in five groups that break one of them. A random pick gets 36%."></p>

<p align="center"><sub>Guesses about a pick only, because simulated learners type no reasons.</sub></p>

| Question | Answer | Tested on |
|---|---|---|
| When the lab confirms an idea, is it there? | **93%** of the time, and 83-94% in the five groups that break a rule | simulated learners |
| How many of the ideas does it confirm? | **39%**, because a guess has to come true first. Naming every idea at 60% or more would find 67%, and be wrong more than twice as often | simulated learners |
| Does it accuse learners who hold none of the ideas? | 14% of them. Without the guess it would be 42% | simulated learners |
| Does the AI coach hear the right idea? | It finds 84% of the ideas, and 93% of those it names are there. It accused no one in 16 sentences without a wrong idea | 48 test sentences |

<details>
<summary>More results, also the ones that did not go our way</summary>
<br>

- **After eight predictions the whole profile is right about 81% of the ideas**, up from 59% before the first. In the five groups that break a rule: 72-81%.
- **Choosing the next scenario does not make the profile more accurate.** It adds 0.1 points over a fixed order, and loses 2.4 when ideas are not as common as the lab assumes.
- **Half of the coach's replies arrive within 3.4 seconds.** Its scores move a few points between runs.
- **The physics matches the textbook.** Automated tests compare the runs with [known formulas](lib/physics/models.test.ts).

<p align="center"><img src="docs/screenshots/evaluation.png" width="600" alt="Line chart, simulated learners: the share of ideas judged correctly rises from 59% with no predictions to 81% after eight. At eight, the adaptive and fixed orders are level and the random order is slightly lower."></p>

</details>

**Next: a test with 12 to 20 adults who do not study physics.** Do the guesses about real people beat a random pick? We say yes only if the whole 95% interval lies above it. Our [plan](https://intuition-lab-sigma.vercel.app/method#study) has been public since 22 December 2026, before anyone took part, and we will publish the result either way.

**After that: a two-week [pilot](https://intuition-lab-sigma.vercel.app/method#pilot) in a physics class.** A comparison group uses the same simulations without predictions or the profile, to see if students learn more with them.

### Real, simulated or made up

| Part | Status |
|---|---|
| Physics, profile, sealed guesses | **Real.** Computed in your browser from your own answers |
| AI coach | **Real.** Claude Haiku 5.5 reads the reason you type. If it is unavailable, simple offline rules reply. They are labelled, and they never change the profile |
| Accuracy numbers | **Simulated** learners, and test sentences written for this project. The [raw results](evidence) are here, and [a test](lib/eval/readme.test.ts) fails if this page stops matching them |
| Maya and the answers in the pictures | **Made up** for this page, and played in the live lab |

## How it works

You predict, watch and explain, as in the classroom method predict-observe-explain.<sup>5</sup> The sealed guess is what this lab adds.

<p align="center"><img src="docs/screenshots/how-it-works.svg" width="100%" alt="What happens after each answer. You answer with a path, how sure you are, and why. The AI coach reads the reason. The profile works out how likely each of eight ideas is. If one idea looks likely, the lab seals a guess about your next answer. If none does, it picks the scenario likely to tell the most. You answer the next one, and a sealed slip opens: confirmed or missed."></p>

| Part | What it does | Code |
|---|---|---|
| **Physics** | Adds up the forces every millisecond (4th-order Runge-Kutta). No run is a drawn animation | [`lib/physics`](lib/physics) |
| **Profile** | A small Bayesian model of eight ideas from the Force Concept Inventory,<sup>6</sup> a standard physics test. Runs in the browser | [`lib/engine`](lib/engine) |
| **Sealed guess** | Decides what the lab suspects, what it guesses about the next answer, and if that came true | [`lib/guess.ts`](lib/guess.ts) |
| **AI coach** | Tags the idea in the reason and asks one question. Replies that give the answer away are replaced | [`lib/coach`](lib/coach) |

## Limits and privacy

- **Nothing shows yet that students learn more with it.** The simulated learners also skip the challenge and the new test, so those two steps are untested.
- **"Confirmed" means that one guess came true.** Luck alone does that about a third of the time, and nobody thinks the same way every time. One passed test is no proof that an idea is gone, either.
- **Simulated learners do not learn from one scenario to the next.** Real people can, so a guess about a real person can also miss because the last run changed their mind.
- **The lab starts by assuming how common each idea is.** Those figures are informed by the literature, not measured.
- **Twelve scenarios and six new tests** cover only a slice of mechanics.
- **Your profile stays in your browser.** What you type to the coach goes to Anthropic's API, with the scenario, your pick and how sure you were. If you type nothing, nothing is sent. The app stores no personal data.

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

1. Kim & Pak (2002). Students do not overcome conceptual difficulties after solving 1000 traditional problems. *Am. J. Phys.* 70(7), 759-765. [doi:10.1119/1.1484151](https://doi.org/10.1119/1.1484151)
2. Hake (1998). Interactive-engagement versus traditional methods. *Am. J. Phys.* 66(1), 64-74. 6,542 students.
3. Bastani et al. (2025). Generative AI without guardrails can harm learning. *PNAS* 122(26). [doi:10.1073/pnas.2422633122](https://doi.org/10.1073/pnas.2422633122)
4. Thissen-Roe, Hunt & Minstrell (2004). The DIAGNOSER project: Combining assessment and learning. *Behavior Research Methods, Instruments, & Computers* 36(2), 234-240. [doi:10.3758/BF03195568](https://doi.org/10.3758/BF03195568)
5. White & Gunstone (1992). *Probing Understanding*. Falmer Press. The predict-observe-explain method.
6. Hestenes, Wells & Swackhamer (1992). Force Concept Inventory. *The Physics Teacher* 30, 141-158. Taxonomy only; no test item is reproduced.

Started on 11 December 2026, during the submission period. Built with help from Claude Code, an AI coding agent. Uses Next.js, React, Tailwind CSS, the Vercel AI SDK, Zod and Vitest.

</details>

<div align="center">
<sub><a href="LICENSE">MIT license</a>. Built for <b>ConstructEd 2026</b>: "Build beyond the right answer to construct a new educational future."</sub>
</div>
