# Can two perfect scores tell different stories?

[Try it in the browser](https://haxzy-1.github.io/cue-relay/audit.html). Switch between **Edit answer** and **Update source**. The score stays the same. The source check changes.

A scenery change adds a minute to an evening microphone handoff. Run the same three lookups on the synthetic rehearsal image and the performance image. The scoring key describes the performance. The rehearsal lookup returns its old, faithfully recorded rule. Changing just the digit in that answer earns a perfect score.

| Candidate | Score against performance rules | V2 binding | Extractive evidence |
| --- | ---: | --- | --- |
| Original rehearsal | 2/3 | Matches | Matches |
| Edited rehearsal with a new binding | 3/3 | Matches | Rejected |
| Updated performance | 3/3 | Matches | Matches |

The edited text is a deliberate control. A valid binding connects a string to a bundle. For an extractive system, a reviewer can also check whether the returned bytes actually contain that exact answer. A paraphrase or a generated summary would need a different check.

## Replay in separate processes

Use Node 24. Start in the Cue Relay checkout. The evaluation command is on Knolo's staging line. The [proposed change](https://github.com/haxzy-1/knolo-core/commit/9669082e7052fb0a32762d5ec0513bf1d9b4ae60) adds portable evidence and verification. No API key is needed.

```sh
git clone --single-branch --branch feat/eval-receipt-replay https://github.com/haxzy-1/knolo-core.git ../knolo-eval
git -C ../knolo-eval switch --detach 9669082e7052fb0a32762d5ec0513bf1d9b4ae60
npm ci --prefix ../knolo-eval --ignore-scripts
npm run build --prefix ../knolo-eval --workspace @knolo/core
npm run build --prefix ../knolo-eval --workspace @knolo/tools
node experiment/check.mjs ../knolo-eval
```

[check.mjs](check.mjs) generates two fresh results, checks the original and edited scores, then repeats with [saved rehearsal](Rehearsal.json) and [performance](Performance.json) results. It creates a new binding for the edited answer with the CLI, verifies that binding independently and checks that evidence verification rejects the edit before writing a report.

The [three questions](questions.json) test a matinee rule, the evening change and an absent midnight show. The [rehearsal image](prior.v5) uses the open route for both calls. The [performance image](../proof/house.v5) is the unchanged competition pack. All examples are synthetic and Apache-2.0. Results apply to these three lookups only. The score cannot establish general accuracy or real-world truth.

## Browser replay

Run `npm ci --ignore-scripts` in Cue Relay and follow the CLI setup above. With Chrome installed, run the following.

```sh
node experiment/build.mjs ../knolo-eval --check
node experiment/browser.mjs
```

The single offline page embeds the two images, both saved result files, the three questions, and the Knolo core verifier from the pinned staging build. It runs strict replay and compares retrieved bytes for these fixed fixtures. The browser derives the edited answer digest locally. The CLI script also issues and verifies that binding in separate processes. The browser uses literal inclusion for these two specific rule strings and an abstention check for midnight. Use the CLI for other question sets.
