# Deadline Lens

**Can you spot the difference between a registration deadline and a submission deadline?**

[Play six rounds in English](https://ambrosinistefan8-stack.github.io/deadline-lens/lab.html) · [Auf Deutsch spielen](https://ambrosinistefan8-stack.github.io/deadline-lens/lab.html?lang=de) · [Run a new agent](LAB.md) · [Audit the scores](evidence/lab.json)

## Evidence lab · 30 December 2026

One notice gives a deadline. Another changes a single detail. Decide whether to release the date or request clarification, then prove your choice with the relevant notices. The bilingual game fits on a phone, runs offline and uses fictional data. Open [the standalone page](docs/lab.html) after downloading it.

For **Future AGI Hacks · Best RL environment**, the same task can be played by a program. Run `npm ci --ignore-scripts`, `npm test` and `node lab.mjs --fresh` with Node.js 22.18+ in the project root. Connect your own agent through `node lab.mjs --stdio hard`. Only the evaluator can award a point. It checks exact source quotes, what the agent actually read and the decision with the Future AGI Agent Learning Kit. No model key is needed for this experiment.

The [recorded run](evidence/lab.json) consists of 54 synthetic scenarios, each with two versions in two orders. The revised rules reader scored 216/216 against 122/216 for the previous reader. An agent that always stopped for review scored 108. Six inactive or manipulative strategies each scored zero. These are controlled tests on our own generator. They measure neither real-world accuracy nor a jury result.

The [60-episode pilot](PRACTICE.md), [original video](demo.mp4) and earlier results below are preserved separately. The project builds on our own previous deadline-checking work. The practice environments, contrast cases, grading and bilingual exercise are new for this competition. Codex assisted with code, documentation, test data and evaluation.

## Local follow-up · 24 December 2026

Download [offline.html](offline.html) and open it in a browser to try the revised rules in a single file. Select **Anmeldung und Abgabe · Deutsch** and **A correction without a stage** in turn. The second case should stay on hold. The browser runs rules only and leaves the original 20-case exercise intact.

The [additional test set](boundary.mjs) covers 18 synthetic examples including German labels and month names, explicit zones, conflicting amendments and withdrawal notices. The rules agreed with 5 of 18 expected outcomes at commit `d0b1195` and 18 of 18 here. Ten cases call for human review. Wrong releases fell from five to zero in this small set, which was written specifically for known weaknesses. These scores do not establish performance on unrelated notices.

[Case-by-case results](evidence/boundary-report.json) · [Seven-column test file](evidence/synthetic-boundaries.csv) · [Earlier decisions](evidence/boundary-prior.json)

After installing the dependencies below, run `npm test`, `node evaluate-boundaries.mjs`, `node build-pages.mjs --check` and `node verify-pages.mjs`. The new evaluation uses Future AGI's local exact-match metric. Run `node offline.mjs` to rebuild the single-file edition from the static files in docs. The video, screenshots, Qwen3 scores and original evidence below describe the earlier submission. No model was rerun for this follow-up.

## Original entry

**Future AGI Hacks · Track 05 · Research and knowledge work**

[Try the browser rules](https://ambrosinistefan8-stack.github.io/deadline-lens/) · [Watch the captioned demo](demo.mp4) · [Inspect traces](evidence/traces.json) · [See evaluation scores](evidence/model-evaluation.json)

The browser edition runs in one tab. Try **Two submission dates**, then open **20 tests** and select any case to inspect or edit its excerpts. The browser uses the same stage detection, date parser, evidence checks and review rules as the local project. It measures steps and compares strings in JavaScript. **Qwen3 planning, traceAI spans and Future AGI SDK scores run in the local installation.**

The silent two-minute, twenty-second video replays captured local API runs with English captions. The [trace at 00:58](trace.png) and [evaluation at 02:08](evals.png) are frames from that replay. The research desk below runs the agent interactively.

A hackathon applicant opens an event page and sees two closing dates. Which one is the project deadline? Deadline Lens checks short sources side by side. It names the stage, shows the exact supporting excerpts and holds conflicting answers for review.

A real example comes from the [Future AGI Hacks event page](https://spaces.geekroom.co.in/hackathons/future-agi-hacks) and the [participant guide, page 1](https://spaces.geekroom.co.in/images/programs/future-agi-hacks/participant-guide.pdf#page=1). The registration banner gives **31 December 2026**. The project FAQ gives **7 January 2027**. Both print **11:59 PM IST**. The demo preserves the printed zone and does no time conversion. The guide supports the days but omits some fields. It cannot establish either full timestamp by itself.

## Run locally

Use Node.js 22.18 or later and npm. The tested runtime was Node.js 26.13.0. Install the locked dependencies from this directory.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm start
```

Open [the local research desk](http://127.0.0.1:8794/). Stop with Ctrl+C. No account, API key or hosted model is required.

For the model-assisted demo, run [Ollama](https://ollama.com/) locally and make sure `qwen3:4b-instruct` appears in `ollama list`. If necessary, `ollama pull qwen3:4b-instruct` downloads the model separately. The app never pulls a model. It expects the loopback service on port 11434. Uncheck **Plan with local Qwen3** for immediate rules-only operation. If the model is unreachable, the UI identifies the fallback.

## Three checks to try

1. **Future AGI Hacks.** Click **Check deadlines**. Follow S1 and S2 to the official page, compare the two shorter guide excerpts and inspect **Run trace**.
2. **Two submission dates.** Choose the synthetic pack and run the check. Two plausible answers conflict. Select **Review evidence**, then **Keep on hold**. A reviewer can instead supply an independently checked replacement. This starts a fresh check on that excerpt alone and refers back to the held run. The tool never contacts an organizer or changes a calendar.
3. **Time zone missing.** The registration source omits its zone. The agent cannot borrow UTC from the project submission. Try **Paste your own excerpts** to test new material. Put one short, single-stage excerpt on each line.

```text
Applications close 12 April 2027, 18:00 UTC.
Submit by 15 April 2027, 18:00 UTC.
```

## How a decision is made

- **Plan.** A local Qwen3 call chooses registration, submission, both or unknown using a constrained JSON response. Only the question goes to Ollama. The requested tools must agree with explicit wording. A disagreement becomes a hold. Source text never becomes a model instruction.
- **Retrieve.** The planner runs one lookup per requested stage over the selected source pack. Each excerpt retains its identifier and location. Ambiguous date-bearing material triggers review.
- **Check.** The reader accepts a narrow set of English and German deadline phrases. The verifier requires a real calendar day, year, clock and zone in one excerpt. Every overlapping field in other relevant excerpts must agree. It checks each candidate quote against the original and reparses the original before releasing a date.
- **Decide.** The response is assembled from the checked fields. A failed stage blocks the combined answer. The browser retains the latest trace in memory and supports a fresh check following human review.

## Future AGI instrumentation

[traceAI](https://github.com/future-agi/traceAI) powers the live trace. In [agent.mjs](agent.mjs), `@traceai/fi-core` 1.4.2 registers a provider with an explicit OpenTelemetry processor and an in-memory exporter. Each run has a parent, a planning span, separate retrieval, reading and verification spans per stage, and a decision. Trace IDs isolate concurrent sessions. The UI displays these actual spans. [Two recorded traces](evidence/traces.json) include the public and conflict cases.

[Future AGI Agent Learning Kit](https://github.com/future-agi/agent-learning-kit) provides `LocalEvaluator` via `@future-agi/agent-learning-kit/local` 0.4.1. The live citation guard uses `contains`. The benchmark uses `equals` on exact stage, normalized timestamp and zone, or the literal review decision. It checks that the metric ran locally. No Future AGI cloud exporter or paid judge is configured.

## Reproduce the measurements

```sh
npm test
npm run eval
node evaluate.mjs --model
```

The last command requires the local model and returns a nonzero exit code if any query falls back. **Evaluations** in the UI runs the same labeled cases with the rules planner so that a model download is optional.

| Run | Exact decisions | Held | Incorrect dates released |
| --- | ---: | ---: | ---: |
| First complete date, no stage check | 7 / 20 | 4 | 13 |
| Stage-aware agent with rules | 20 / 20 | 14 | 0 |
| Stage-aware agent with local Qwen3 | 20 / 20 | 14 | 0 |

The [recorded model run](evidence/model-evaluation.json) and [20 hand-labeled synthetic examples](cases.mjs) are inspectable. These are small regression checks, with six release cases and fourteen required holds. They do not estimate accuracy on unseen events. The original 30 automated tests also check invalid dates, tampered citations, concurrent traces, ambiguous extensions and planner failure. With the 18 new cases, the local test runner now executes 48 tests.

**A failure that changed the design.** In the first case, taking the first complete date assigned a 31 December registration cutoff to a project due on 7 January. The corrected agent retrieves by stage before reading any clock. Another live test showed the model initially choosing just registration for a two-stage question. We clarified the routing prompt and kept an independent wording check that blocks disagreement.

## Browser edition

The static site in [docs](docs/) needs no server API, account or model. Source links open the organizer’s pages only when followed. The browser’s content policy blocks data requests. Its check log shows actual in-tab steps, and the test results use native string comparisons. For an SDK-backed run, follow [Run locally](#run-locally).

To rebuild or verify the checked-in assets, use these commands from the project root.

```sh
node build-pages.mjs
node build-pages.mjs --check
node verify-pages.mjs
```

The builder uses only Node.js built-ins. It extracts the shared rules and workflow from the local source and copies the public examples and interface with browser labels. The verification script requires the local npm dependencies. It checks the six example packs and all twenty original synthetic decisions against the local rules run, including evidence and review reasons, then compares the browser scores with the Future AGI SDK scores. The additional 18 cases check browser parity in [a separate test](tests/boundary.test.mjs). Serve `docs/` as a static site over HTTP or HTTPS so the relative JavaScript modules load.

## Boundaries and data

The public pack consists of short, manually captured excerpts dated 20 December 2026. No web crawler refreshes them. Follow the links before acting. Custom excerpts come from the reviewer and their authenticity is outside this tool. The revised rules accept selected English and German day-first dates with month names, years 2000–2099, 12- or 24-hour clocks and an explicit UTC, GMT, IST, CET, CEST, MEZ, MESZ, PST, PDT, EST or EDT label. Variations may be withheld. Zone abbreviations can be ambiguous. No time-zone inference or automatic conversion is attempted.

The server binds to 127.0.0.1 and serves an explicit file list. No private data is needed. Live results stay in process and browser memory. The committed evidence files contain selected demonstration runs only. Opening a source link visits the organizer's website.


## Two dates, one decision

[Read the German example with an English walkthrough](https://ambrosinistefan8-stack.github.io/deadline-lens/planning-example.html). A fictional note gives a registration date and two conflicting submission days. Keep the official deadline open and use the earlier day only to plan the work. Both quotations come from the note itself.

Run `node --test tests/planning-example.test.mjs` after installing the existing dependencies. The [example reader](planning-example.mjs) recognises one German sentence pattern and assumes a common month and year for planning. Future AGI's local exact-match evaluator checks a fixed answer and rejects four altered answers. The page is static. This separate exercise leaves the agent, scoring protocol and published benchmark unchanged. Codex assisted with the implementation, text and tests.
