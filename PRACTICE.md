# Deadline Lens | Agent practice lab

[Play the evidence lab](docs/lab.html) · [Deutsch](docs/lab.html?lang=de) · [30 December comparison and setup](LAB.md)

Pilot study, 28 December 2026. This exercise for [Future AGI Hacks](https://spaces.geekroom.co.in/hackathons/future-agi-hacks) preceded the [paired evidence lab](LAB.md). It preserves the original experiment so readers can compare both designs.

[Recorded evaluation in German](Lernprotokoll.html) · [Interactive deadline checker in English](offline.html) · [Full results](evidence/practice.json)

## The job

An applicant has to distinguish the time to join an event from the time to hand in a project. The verifier should release a date only if the cited evidence supports it. On conflict it must identify the affected evidence and request human review.

* Easy. Read one complete notice for the right stage.
* Medium. Distinguish a registration date from a submission date. Check a partial statement against the complete notice.
* Hard. Add another announcement and irrelevant material. The announcement may confirm or contradict the date. Both terminal decisions occur.

Each episode draws dates, stages, time zones and source order from a seeded generator. The generator assigns the target independently of the deadline parser. A proof must cite every relevant notice exactly once, including both sides of a conflict. Irrelevant notices cannot earn credit.

## Run

Node.js 22.18+ and npm are required to run the code. With the existing dependency cache, use the following from this directory.

    npm ci --offline --ignore-scripts --no-fund --no-audit
    node --test tests/*.test.mjs
    node practice.mjs
    node build-practice.mjs
    node evaluate-boundaries.mjs
    node verify-pages.mjs

An empty cache requires the same install command without --offline to obtain the locked public dependencies. Opening the two HTML files needs no install. The practice runner uses Future AGI Agent Learning Kit 0.4.1 LocalEvaluator.equals for comparisons. The original checker also uses LocalEvaluator.contains for quote validation and in-process traceAI spans. It runs with its local rules planner. No cloud exporter, paid API or model call is needed. A missing local metric throws instead of silently accepting an answer.

## Independent agent interface

Run `node practice.mjs --stdio hard` for one fresh episode. The other accepted levels are easy and medium. The environment emits a JSON observation with question, source IDs and labels, and an action limit. Send one JSON object per line. A read returns the exact excerpt.

    {"action":"read","id":"S1"}

Read each source at most once, then reply in this shape using the actual values for that episode.

    {"action":"decide","decision":"submission=2028-07-12 18:30 UTC","proof":[{"id":"S1","quote":"Submit by 12 July 2028, 18:30 UTC."}]}

Replace submission with registration when appropriate. For conflicting evidence use the literal decision REVIEW and cite each relevant excerpt. A terminal response has done, reason and reward. Unknown inputs, extra fields, forged claims, repeat reads and premature end-of-input close the trial with zero. The reward is binary and terminal. When assessing an external agent, let a trusted examiner run the evaluator as a separate process and pass only the JSON protocol. The exercise does not isolate arbitrary programs sharing the examiner's files or memory.

## What was learned

Three fixed policies were tried twelve times per level on the same training tasks per policy. A small contextual bandit picked the highest empirical mean reward for each difficulty, preferring fewer actions in a tie. This selects a reading strategy. It does not update a language model. Training seeds and the twenty test seeds per level are disjoint.

On these 60 fresh synthetic tasks, relying on only the first source earned 20 points. The learned strategy and the original full-evidence approach both earned 60. Always withholding earned 10. The idle agent, a self-scoring agent and a quote-altering agent each earned zero. The local acceptance test requires all 60 points. The competition's own score is unknown.

This is an inspectable, bounded exercise in checking evidence. Reading every source already solves it. No evidence of improvement over the complete existing checker is claimed. Date formats, languages, examples and action sequences are limited. The input generator and test cases are public, so these results are regression checks and cannot measure general accuracy.

The code is based on the existing Deadline Lens project. Changes for this experiment consist of practice.mjs, its tests, this guide, the report builder and the generated results. Codex assisted with the implementation, examples and evaluation.
