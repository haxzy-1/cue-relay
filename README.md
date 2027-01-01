# Cue Relay

**A microphone fails minutes before curtain. Which entrances have to move?** Cue Relay finds the least total delay under a theatre’s handoff rules, explains conflicts and exports a proposal that another agent can replay against the original schedule and a pinned Knolo image.

**[Try the live desk](https://haxzy-1.github.io/cue-relay/)** · [Download for offline use](https://github.com/haxzy-1/cue-relay/raw/refs/heads/main/index.html) · [Example sheet](cascade.json) · [Evidence](proof) · [Planner guide](GUIDE.md)

**[Can a perfect score fail an audit?](https://haxzy-1.github.io/cue-relay/audit.html)** · Change one digit in an answer and issue a new binding. Then update the actual source. Both score 3/3, but only one matches the returned passages. [Replay the experiment with Knolo](experiment/README.md).

**[Review your own Knolo receipts](https://haxzy-1.github.io/cue-relay/receipts.html)** · Keep private queries out of the selection and find the fewest permitted files covering a reviewer’s request. [Inputs, limits and CLI comparison](review/README.md).

All three pages run locally with no account, uploads or installation. For the Knolo challenge, [replay all three contributions](REVIEW.md) using the exact revisions tested.

## Try to fool the checker

[Open Test the proof](https://haxzy-1.github.io/cue-relay/#replay) and choose **Swap performances**. The other receipt passes Knolo replay. The desk rejects its query because it belongs to a different show. **Remove a search hit** fails earlier, during replay. **Change a start time** gets past retrieval and fails when the desk recomputes the schedule. These controls edit copies and leave your sheet alone.

## Try two decisions

| In the desk | Expected result | Why |
|---|---|---|
| Opening night → Matinee, then Evening | On time → Sami +1 minute | Mira occupies A, so June must use B. June exits right at 8. Sami needs B on the left at 11. The evening scenery move makes the trip take four minutes instead of three. |
| Understudy call → Evening → Without C | Bea +1, Lina +2 | Noor now needs A. It reaches Bea at 9 and Lina at 17. One lost mic propagates through two later entrances. |
| Same show → Without A | Blocked | Lina only accepts A. More delay cannot replace a required mic. |

Use **Edit cues** or **Import JSON** for another show. **Save sheet** keeps the input. **Export decision** records the selected call, unavailable mic, citation and result. Switch calls and use **Check file** to see why a genuine decision from another show fails. The browser runs Knolo’s [local verifier](replay.mjs) against the embedded image, checks the cited file digest and reads the rule from the returned bytes. The agent below also makes a fresh query over MCP.

## Verify a decision

Use Node 22 or 24. Agent A proposes a repair. Agent B independently supplies the expected show, original sheet and missing mic. Omit the final `C` in both commands for a full kit.

```sh
npm ci --ignore-scripts
node agent.mjs plan evening cascade.json C > decision.json
node agent.mjs check evening cascade.json decision.json C
```

The checker verifies the portable receipt and citation, mounts the pinned image over stdio MCP, checks the query, object, plan and result roots, then recomputes the entire answer. A different call, changed schedule, substituted citation or edited proposal exits nonzero. Both agents use the same deterministic planner. A match means the report reproduced, even if its status is `blocked` or `inconclusive`. Only `ready` and `proposal` contain a schedule. Changes require crew approval.

## Reproduce the checks

```sh
npm test           # two exhaustive oracles, receipt checks and a deterministic desk rebuild
npm run evidence   # query, export, verify and cite both calls, reject a swapped card
npm run audit      # run the two-agent exchange and three deliberate mismatches
npm run browser    # optional offline UI checks with installed Chrome
```

The [multi-cue oracle](planner.test.mjs) enumerates every assignment and permitted delay for **24,000 distinct small sheets**. It checks minimum delay, fewest moves, actual handoffs and deletion of each cue from each reported conflict. The seeded run yields 9,320 ready, 1,344 repairable and 13,336 blocked. A [separate suite](test.mjs) covers 400 single-delay fixtures. No network is needed after installation.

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

Built with OpenAI Codex assistance for [Knolo #294, lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). All show data is fictional. Original code, cards and example data are offered under [Apache-2.0](LICENSE).
