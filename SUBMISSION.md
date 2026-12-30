# Deadline Lens

## Evidence lab addendum · 30 December 2026

Try the [six-round exercise](https://ambrosinistefan8-stack.github.io/deadline-lens/lab.html), then use the [agent protocol](LAB.md) to evaluate your own reader. The original video below illustrates the earlier date checker. The new three-level simulator evaluates release and review decisions against exact read receipts using Future AGI Agent Learning Kit. Compare both versions of a notice and reverse their order to test whether an agent follows the evidence. [Recorded results and a conflict example](evidence/lab.json).

**Future AGI Hacks · Track 05 · Research and knowledge work**

## One-line pitch

Deadline Lens separates the date to join an event from the date to deliver a project, then shows the exact sources behind its answer.

## Problem and user

An applicant needs to know when to act. Event banners, FAQs and participant guides often mention several dates in quick succession. A plausible date for the wrong milestone can send the applicant away with a false sense of certainty. The hackathon's own public materials illustrate why a stage label matters.

## What works

Ask about registration, submission or both. The local agent selects its lookup tools, compares source excerpts, checks dates and citations, and either presents the supported answer or requests human review. The reviewer can keep the hold or supply independently verified replacement evidence for a fresh run. The demonstration includes public excerpts, synthetic conflicts and editable input.

## Stack

Node.js, browser JavaScript, HTML and CSS, local Ollama with Qwen3 4B Instruct, Future AGI traceAI, OpenTelemetry and Future AGI Agent Learning Kit. The local rules planner supports offline operation without a model. No hosted credentials are required.

## How the agent prevents hallucinations

The language model can select a research task but cannot supply a date. Its route must agree with explicit stage wording. The agent retrieves exact evidence for each requested stage, validates dates and clocks and checks that partial sources agree with a complete timestamp. Future AGI's local contains metric checks citation text against its source. The agent verifies normalized fields against the original before composing a response. If a required stage is missing, sources conflict or a claim is incomplete, the agent withholds the answer and offers human review.

## What changed after evaluation

In a reproducible first-date baseline, the agent chose a December registration deadline for a January submission. Separate stage retrieval and verification corrected this error. Future AGI's local equals metric scored 7 of 20 decisions for the baseline and 20 of 20 for the revised agent in a recorded Qwen3 run. Fourteen expected outcomes were holds. These figures describe only this synthetic regression suite.

## Materials

- [Interactive browser edition](https://ambrosinistefan8-stack.github.io/deadline-lens/) with the same deterministic rules and 20 runnable cases. The local installation adds Qwen3, Future AGI traceAI and SDK evaluation.
- [Setup and limitations](README.md)
- [Captioned replay of local API runs, 2 minutes 20 seconds](demo.mp4)
- [Trace frame at 00:58](trace.png) and [evaluation frame at 02:08](evals.png) from that replay
- [Recorded Future AGI traceAI spans](evidence/traces.json)
- [Recorded local evaluation results](evidence/model-evaluation.json)
- [Public event page](https://spaces.geekroom.co.in/hackathons/future-agi-hacks) and [guide, page 1](https://spaces.geekroom.co.in/images/programs/future-agi-hacks/participant-guide.pdf#page=1)

