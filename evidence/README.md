# Evidence

The results in the [README](../README.md) and on the [method page](https://intuition-lab-sigma.vercel.app/method) come from these files. The method page reads them when it is built. [A test](../lib/eval/readme.test.ts) fails if the README stops matching them.

| File | What it holds | Make it again |
|---|---|---|
| [`eval-report.json`](eval-report.json) | Simulated learners, 4,000 in each of six groups. The seed is fixed, so the numbers are the same on every run | `npm run eval` |
| [`tagger-eval.json`](tagger-eval.json) | The AI coach and the offline rules on 96 sentences written for this project, none of them from a student. We tuned the offline rules on 48 and report the other 48. Every sentence is listed with the idea behind it, the idea that was heard, and the coach's reply | `npm run eval:tagger`, with an API key for the coach. Its scores move a few points between runs |
| [`study.json`](study.json) | Totals of the test with real people. No one has taken part yet. What people send in stays private | `npm run study` |

## How to read `eval-report.json`

`conditions` holds the six groups. In the first, `matched`, learners answer the way the lab assumes. Each of the other five breaks one assumption.

| Field | Meaning |
|---|---|
| `guessesFromPicks` | Sealed guesses. `hit`: the share that came true. `chance`: the share a random pick would get. `stated`: how sure the lab said it was |
| `labels.after` | The ideas the lab confirms, because a sealed guess came true. `labels.before` names every idea at 60% or more, without guesses |
| `precision` | Of the ideas that were named, the share the learner holds |
| `recall` | Of the ideas the learner holds, the share that was named |
| `falseLabel` | Of the learners who hold none of the ideas, the share who got one named |
| `accuracy.adaptive` | The share of all eight ideas judged right after 0, 1, 2 … 12 predictions. The lab stops at 8 |
