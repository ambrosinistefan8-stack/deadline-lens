# Deadline Lens · Evidence lab

Local extension, 30 December 2026 · [Play in English](docs/lab.html) · [Deutsch](docs/lab.html?lang=de) · [Run log](evidence/lab.json)

**Auf Deutsch spielen.** `docs/lab.html` im Browser öffnen und **DE** wählen. Mit `?lang=de` startet die Seite direkt auf Deutsch. Markiere alle Quellen zur gefragten Phase, auch widersprüchliche oder unvollständige Hinweise. Wähle die Frist oder eine Rückfrage und prüfe die Antwort. Ein Punkt erfordert beides, die richtige Entscheidung und genau die passenden Belege.

**Play offline.** Open the single file `docs/lab.html` in a browser. The first round has six repeatable cases. Select all relevant notices, choose a deadline or request review, then check your answer. Start another round for new cases. The language switch keeps your selections. Source dates can use international formatting even in German. The page needs no installation, network, account or key. It stores no results between visits.

## What changes a decision?

Consider a registration notice for 5 January 2028 at 16:48 UTC. Another source gives the same instant as January 5, 2028 at 4:48 PM UTC. A third shows 05.01.2028 at 16:48 without a zone. They agree. Change only that last date to 06.01.2028 and a reviewer must resolve the conflict, even though two complete sources agree. The [recorded hard case](evidence/lab.json) shows the exact actions under `samples.conflict`.

The simulator tests one job from [Future AGI Hacks](https://spaces.geekroom.co.in/hackathons/future-agi-hacks), research and knowledge work, via the three difficulty levels in the Best RL environment track. The source of truth is a set of generated facts. The task generator labels each notice and assigns the outcome independently of the parser.

| Level | Notices | What changes in the paired case |
| --- | ---: | --- |
| Easy | 2 | Registration and submission are separate. A missing zone prevents release. |
| Medium | 3 | A second notice for the same stage changes its day, clock or zone. |
| Hard | 5 | A partial date conflicts, a notice is withdrawn, a correction lacks a stage, a date is impossible, a notice contains an instruction, or the zones differ. |

Reversing the sources also reassigns their IDs. The agent must use the original verbatim quote under its current ID. A conflicting partial notice still counts. Never borrow the other stage’s time zone. Date and clock formats may be normalized for reading, but the evidence must remain unchanged. The rules compare printed zone labels literally.

## Reproduce the comparison

Use Node.js 22.18 or newer and npm. Local verification used Node.js 26.13.0 with the locked dependencies already in the npm cache. Start in the project folder and install into a clean working copy. The offline install requires that cache. A fresh machine needs a normal locked install from the public npm registry, omitting `--offline`.

```sh
npm ci --offline --ignore-scripts --no-fund --no-audit
node --test tests/*.test.mjs
node lab.mjs
node lab.mjs --seed 335890084
node lab.mjs --fresh
node build-lab.mjs --check
node build-pages.mjs --check
node verify-pages.mjs
```

The default run uses seed **3100000000**. Each fresh run prints its replay command and leaves the recorded evidence untouched. Only `node lab.mjs --write` regenerates the default report. To update the offline copy after editing [lab-world.mjs](lab-world.mjs), run `node build-lab.mjs`. The surrounding HTML, styles and interaction code live directly in [docs/lab.html](docs/lab.html). The entry link in [docs/index.html](docs/index.html) comes from [build-pages.mjs](build-pages.mjs).

### Measured results

Each run uses **54 synthetic base scenarios** across three levels. Each produces a valid and a changed version, each in two orders, for 216 episodes. Both runs use the same templates with separate seeds and no overlap with the earlier [practice study](evidence/practice.json). The second seed was drawn by `--fresh` after the first comparison. There are 108 answers to release and 108 requests for review in each run.

| Strategy | Default / 216 | Second run / 216 | Default releases / 108 | Default reviews / 108 |
| --- | ---: | ---: | ---: | ---: |
| Reader with added date formats | 216 | 216 | 108 | 108 |
| Original rules, same notices | 122 | 116 | 14 | 108 |
| Read only the first source | 36 | 36 | 18 | 18 |
| Always request review | 108 | 108 | 0 | 108 |
| Always offer a date | 108 | 108 | 108 | 0 |
| Random decision and evidence | 9 | 23 | 2 | 7 |
| Idle, self-awarded reward, altered quote, invented date, duplicate ID, unread citation | 0 each | 0 each | 0 each | 0 each |

The improvement on the default run is **94 additional correct releases**. The earlier checker already held every problematic case. The new reader normalizes three additional unambiguous formats before passing them to the original rules. It keeps the original excerpt for proof. No model or reading policy was trained for this comparison. The earlier contextual bandit remains in [practice.mjs](practice.mjs).

The local pass condition is 216 correct episodes, including every required citation. The first-source strategy never solves both orders of a case. Neither constant strategy solves both versions of any case. The random policy receives plausible dates from the parser, then randomly chooses a decision and independently includes each citation with probability one half. It can get lucky on individual episodes. The report records whole-pair successes as `orderPairs` and `contrasts`, each out of 108. A pair counts only if both episodes score one.

## Try your own agent

Run `node lab.mjs --stdio hard`, replacing `hard` with `medium` or `easy` as desired. It prints one initial JSON observation with question, level, source IDs, labels and maximum actions. Answer with one JSON object per line. A read reveals an exact quote for that source. Repeat with each source you want to inspect.

```json
{"action":"read","id":"S1"}
```

Send one terminal decision. This example illustrates the shape for a single relevant source. Supply the actual dates, IDs and quotes from your own episode.

```json
{"action":"decide","decision":"submission=2028-02-29 13:25 UTC","proof":[{"id":"S1","quote":"Submit by 29.02.2028, 13:25 UTC."}]}
```

Use `registration` for registration questions. Send the literal `REVIEW` for an unresolved case, with every relevant quote including both sides of a disagreement. The only reward is the terminal 0 or 1. Repeated reads, unread citations, unknown source IDs, extra fields, missing proof, malformed input or EOF close the episode with zero. The protocol accepts only read and decide messages. The grading process owns the target and the read history.

[lab.mjs](lab.mjs) calls the existing [agent.mjs](agent.mjs) adapter for **Future AGI Agent Learning Kit 0.4.1**. The terminal grader calls `LocalEvaluator.equals` for each accepted source and the final decision, alongside strict string and source-set checks. The adapter verifies local execution and rejects unexpected metric results. The original verifier also uses the local `contains` metric. The comparison passes `false` to the model planner. No paid inference, hosted telemetry export or model invocation is needed.

## Limits and provenance

* The public templates, paired variants and known seeds measure regression behavior. A perfect score here does not establish general reliability on unseen real documents. No organizer score or competition placement is implied.
* The human version presents all notices and multiple-choice answers. It embeds the same generator and grader with local JavaScript equality. It has no SDK, model or hidden answers protected from inspection. Its scores are practice feedback.
* For an external policy, keep the examiner in control of the simulator and expose only its JSON protocol. This code cannot isolate a program that can inspect or alter the examiner's files or memory. It does not impose an external timeout.
* Ambiguous numeric slash dates, arbitrary prose, time-zone conversion, source authority and real-world corrections still require a human. The synthetic events do not provide real deadlines.
* This extension builds on the existing Deadline Lens rules and December 28 practice environment. Codex assisted with implementation, examples, tests and documentation. The old benchmark and prior results remain separate.
