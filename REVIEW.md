# Three checks for an agent handoff

**[Start with the one-digit edit](https://haxzy-1.github.io/cue-relay/audit.html)**. Select **Update source** and the score stays at 3/3 while the evidence changes. [Reproduce the comparison](experiment/README.md) with [PR #5477](https://github.com/HiveForensics-AI/knolo-core/pull/5477) for [#5323](https://github.com/HiveForensics-AI/knolo-core/issues/5323). This uses Knolo’s staging branch. The original three examples below run independently.

[Try the verifier without installing anything](https://haxzy-1.github.io/cue-relay/#replay). Select **Swap performances**. The receipt passes replay and fails the performance check. Select **Change a start time** to see a proposal fail after both evidence checks pass.

[See the Windows and Linux test runs](https://github.com/haxzy-1/cue-relay/actions/workflows/replay.yml). These are project checks on the pinned contributions. Upstream CI is managed separately.

Each example runs independently. The two pull requests use the same upstream base and separate branches. Use Node 24 and npm. Start each command block from a fresh Cue Relay checkout. Dependencies are needed for setup, then the demos run offline.

## Which rule applies? · Lane 3

[Open Cue Relay](https://haxzy-1.github.io/cue-relay/) and switch from Matinee to Evening. The time from June's exit to Sami's entrance is three minutes. Only the matinee card allows this crossing in three. Both receipts verify, so the caller must specify the performance.

```sh
npm ci --ignore-scripts
npm test
npm run evidence
npm run audit
```

The [checker](agent.mjs) also rejects a proposal made for the wrong microphone outage or an edited start time. [Review the image pins and CLI outputs](README.md#evidence).

## Which receipts should travel? · Lane 1

[Compare the receipts in your browser](https://haxzy-1.github.io/cue-relay/receipts.html). Try **Separate searches**, then **Add joint search**. Uncheck the combined receipt to withhold its query. [Reproduce this on a fresh batch export](review/README.md#from-a-full-audit-to-a-smaller-handoff). You can also [use your own files](review/README.md).

For a comparison, a reviewer asks for both cards. [PR #5018](https://github.com/HiveForensics-AI/knolo-core/pull/5018) selects the fewest verified files that contain both requested byte ranges. The [replay script](proof/select.mjs) first gives it only the separate receipts, then adds a [third candidate](proof/both.receipt.json) from the caller-redacted search `prompt desk`.

```sh
git clone --single-branch --branch feat/select-receipt-spans https://github.com/haxzy-1/knolo-core.git ../knolo-select
git -C ../knolo-select switch --detach 1d586485b65c852f9a614be794c3bacf907443a4
npm ci --prefix ../knolo-select --ignore-scripts
npm run build --prefix ../knolo-select --workspace @knolo/core
node proof/select.mjs ../knolo-select/packages/cli/bin/knolo.mjs
node review/parity.mjs ../knolo-select
```

| Candidate files | Selected | Receipt bytes |
| --- | --- | ---: |
| Matinee and evening | Both original receipts | 5,828 |
| Originals plus combined search | Combined receipt alone | 3,435 |

The shared image is excluded in both rows. This saves 2,393 bytes for this request. The script checks the file digest against `receipt cite`. This is a comparison of passages. For a decision about one show, Cue Relay still requires its specific query.

## Does the quote answer this question? · Lane 2

[PR #5136](https://github.com/HiveForensics-AI/knolo-core/pull/5136) uses Ax with Knolo's existing Glama refund policy. A scripted provider first picks a genuine monthly quote for an annual customer. The real Ax assertion requests a correction using the same search. The accepted annual quote covers bytes `[11, 66)`.

```sh
git clone --single-branch --branch feat/ax-evidence https://github.com/haxzy-1/knolo-core.git ../knolo-ax
git -C ../knolo-ax switch --detach 07b3075d8fb32fa5a2ffe434b558140822ca1c38
cd ../knolo-ax
npm ci --ignore-scripts
npm run build --workspace @knolo/core
npm run build --workspace @knolo/tools
npm ci --prefix examples/ax --ignore-scripts
node examples/ax/demo.mjs
node --test examples/ax/smoke.test.mjs
```

Expect two attempts and the 30-day line. The host checks literal phrases and byte ranges. It cannot establish the truth of a claim. The tests include an independent CLI replay, a swapped receipt and two simultaneous questions.

## One exchange across all three lanes

After the setup above, return to the Cue Relay directory. Run `npm run handoff` with the two checkouts beside it, or pass their locations to `node handoff.mjs PATH_TO_SELECT PATH_TO_AX`. [Read the assertions](handoff.mjs).

1. Ask Ax for the evening rule. The scripted provider copies the actual matinee line and label from the prompt. Ax retries against the same search and gets the evening line. The host checks the exact quoted bytes through a separate authorized read.
2. Export the new redacted search receipt. Give the selector this receipt and the two originals. It verifies every file and selects the fresh one to cover both cards for comparison.
3. For the decision, query the specific performance independently over MCP. The returned table must equal the quoted rule. Accept the one-minute delay and reject the on-time answer from the other show.

The demo writes temporary audit data and removes it on exit. No provider key or paid service is used.

## Can the changes ship together?

The [combined test](.github/workflows/replay.yml) starts from [upstream staging at a6b5cd2f](https://github.com/HiveForensics-AI/knolo-core/commit/a6b5cd2fe26abe5187bf7457aa3fddc9e306e15f). It applies the [staging version of the selector](https://github.com/haxzy-1/knolo-core/commit/a353b698cda48b53650ed30f3af0ac478cd09b89), the evaluation change and both commits of the Ax example. The staging version resolves overlapping help text and tests while keeping the selection algorithm identical. Ax counts query files specifically because a journal can share the directory.

The job checks the resulting Git tree, runs 55 tests and repeats the batch, manifest, scoring and handoff exercises with the same build. [Separate checks](https://github.com/haxzy-1/cue-relay/actions/runs/53145568015) cover the evaluation change on its own base, including the full CLI package and the exact browser rebuild with its pinned core version.

All three contributions use Apache-2.0 and were built with OpenAI Codex assistance for [Knolo challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294).
