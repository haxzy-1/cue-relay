# Cue Relay

**Can two microphones cover five actors?** At the matinee, yes. At the evening performance, the same script needs a one-minute change. Both sets of instructions have valid Knolo receipts. The job is to pick the right one, apply it and show the crew exactly what has to move.

Open [index.html](index.html) locally. Switch performances or drag Sami’s cue. The timeline runs offline using the saved transfer rules and the same solver as the command line. The page does no independent receipt verification.

## The three cues that decide it

| Actor | On stage, minutes | Eligible mic | Entrance → exit |
|---|---|---|---|
| Mira | 0–5 | A | left → left |
| June | 4–8 | A or B | left → right |
| Sami | 11–15 | B | left → right |
| Yara | 14–18 | A or B | right → left |
| Nico | 20–22 | A or B | left → left |

Mira overlaps June, forcing June onto B. June hands it back on the right at minute 8. At the matinee it reaches the left wing at 11, exactly on time for Sami. In the evening a scenery move adds one minute. No one can fix that by reassigning the other actors. Take away any of the first three cues and the conflict disappears. Moving Sami’s whole interval to 12–16 fixes the evening show without changing the other four cues.

## Reproduce locally

Use Node.js 22 or 24. From the repository root, the solver and tests run without downloads.

```sh
node --test test.mjs
node show.mjs --check
```

For the Knolo replay, install the locked dependencies once. No registry, API key, external model or listener is needed during the replay.

```sh
npm ci --ignore-scripts
npm run evidence
```

The replay launches @knolo/mcp 0.2.4 over stdio with a temporary audit directory and a pinned read-only mount. It queries `relaymatinee` and `relayevening`, checks for one unambiguous card per performance, exports fresh redacted receipts, then verifies both fresh and saved receipts with @knolo/cli 6.2.11. It compares the query plan, result and object IDs and recalculates the schedule from the returned excerpt. The last test deliberately substitutes the genuine matinee card for the evening call. The application rejects it.

For a single saved receipt, run these after installation.

```sh
npx --no-install knolo receipt verify proof/evening.receipt.json --pack proof/house.v5
npx --no-install knolo receipt cite proof/evening.receipt.json --pack proof/house.v5
```

## Evidence

[Image](proof/house.v5) · [Policy](proof/policy.json) · [Pin](proof/pin.json)

```text
sha256     c9ebb15a57d659000bb58ed795ebf94d19a30a208f276dcff91dd9fcb61e39ed
stateRoot  sha256-2392f9cd5771374f91c237294eacd3e959cfe3cde167f334b1782fafc1301026
```

| Call | Source | Portable receipt | CLI output | Application output |
|---|---|---|---|---|
| Matinee | [Card](src/matinee/SKILL.md) | [Bundle](proof/matinee.receipt.json) | [Verify](proof/matinee.verify.json) · [Cite](proof/matinee.cite.json) | [Plan](proof/matinee.replay.json) |
| Evening | [Card](src/evening/SKILL.md) | [Bundle](proof/evening.receipt.json) | [Verify](proof/evening.verify.json) · [Cite](proof/evening.cite.json) | [Plan](proof/evening.replay.json) |

Both receipts verify with decision `allow` and integrity `record-and-replay`. They identify retrieved records. They cannot establish which performance a user intended or certify the scheduling calculation. The receiving agent must ask which call applies if the caller omits it. [Practice](src/practice/SKILL.md) and [cover](src/cover/SKILL.md) describe the shared conventions.

## Reuse and limits

Import `check(input, rule)` from [solver.mjs](solver.mjs) with a sheet like [call.json](call.json) and a validated rule from `ruleFrom(hits, call)`. The planner uses chronological backtracking with a cache of failed track states. A two-letter key gives the time from the preceding exit wing to the next entrance. Equality is allowed. Empty tracks have a microphone ready at curtain.

A blocked call returns an inclusion-minimal conflicting subset. The solver removes a cue only if the remainder still fails. Its validation checks that no one-minute intermediary cue can beat a direct transfer, so removing further cues cannot make a feasible subset infeasible. It searches authorized whole-minute delays in increasing order, recalculating the complete plan each time. A null delay means none worked. A suggested change still needs the stage manager’s approval.

The exercise assumes independent transfers and pre-approved compatibility, with at most 12 cues, 4 microphones and 30 minutes of slip on one named cue. There is no radio engineering or crew-capacity model. The browser view is built for the included five-cue fixture. The test suite checks 400 deterministic schedules against a separate exhaustive assignment oracle.

To issue a new image, copy the source tree without the proof directory into a fresh folder. Install the locked dependencies, then run `node evidence.mjs --build` and `node show.mjs`. The build imports only four named fictional cards through @knolo/box 0.1.2. It refuses to replace existing evidence. New timestamps and receipt IDs can change the bytes. Preserve the original image for checking the original receipts.

Built with OpenAI Codex assistance for [Knolo #294, lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). All show data is fictional. Original code, cards and example data are offered under [Apache-2.0](LICENSE).

