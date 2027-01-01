# Receipt selector

[Open the selector](https://haxzy-1.github.io/cue-relay/receipts.html) or [save the single HTML file](https://github.com/haxzy-1/cue-relay/raw/refs/heads/main/receipts.html). It runs locally in a modern browser with JavaScript and workers enabled. No account, server, installation or API key is needed.

1. Try **Separate searches**, then **Add joint search**. Both selections cover the same two byte ranges. The joint search needs one file and saves 2,393 receipt bytes in this example.
2. In **Use your own local files**, choose a V5 image and one or more caller-redacted Knolo query receipt bundles for the same principal. Use a trusted copy of the tool and trusted inputs. Compare the displayed image digest and state root against independently supplied pins.
3. Under **Which files can travel?**, expand each query and check only inputs you are prepared to share. Review the entire original file separately. Local inputs start unchecked. All loaded receipts are verified even when withheld. Uncheck a chosen file to find another set. If none works, saving is disabled.
4. The default request contains every distinct nonempty returned range, up to 12. Replace these with the ranges your reviewer actually requires. Each line is `objectId:start:end` in bytes, with the end excluded. A range must fit inside one returned passage. If there are more than 12 ranges, choose a subset explicitly.
5. **Save selection** exports the CLI-shaped manifest. Input numbers and requested range numbers start at 1. Keep the request, file order and referenced files separately. A manifest alone cannot replay a query. A different query covering the same passages may be suitable for comparison and still be wrong for your decision.

## From a full audit to a smaller handoff

[Reproduce the exercise](batch.mjs) after the Lane 1 setup in [REVIEW.md](../REVIEW.md) and `npm ci --ignore-scripts` in Cue Relay.

```sh
node review/batch.mjs ../knolo-select
```

The script runs four real MCP searches and uses the [batch exporter from #407](https://github.com/HiveForensics-AI/knolo-core/pull/407) with caller redaction. It checks the raw file hashes against the export manifest and compares the selected hashes with the CLI. Both requested passages must be covered.

| Local measurement | Files | Receipt bytes |
| --- | ---: | ---: |
| Full batch for the local audit | 4 | 12,173 |
| Hand off the joint search | 1 | 3,435 |
| Keep that query private and use the two separate searches | 2 | 5,828 |
| Also withhold one required search | No cover | No selection |

These byte counts are one run on the synthetic theatre pack. The image and manifest are excluded. Timing metadata can change sizes slightly. The experiment leaves every original receipt intact, verifies that an uncovered request fails and removes temporary files on exit. Keep the full audit locally. A smaller handoff is for the two requested passages only.

## What the tool checks

The worker runs @knolo/core on every input, even when an earlier file covers everything. It requires an allowed record-and-replay query, one principal and caller redaction. A failure clears the selection. The page blocks network requests. Its manifest excludes queries, file names, text excerpts and principals. Digests can link files across releases. Redacting a caller does not remove private query text from the original receipt.

The browser accepts one image up to 16 MiB, 1–16 receipts up to 512 KiB each, and 1–12 requested ranges. Replay stops after 15 seconds. For larger jobs, use the CLI within its limits. For the theatre planner, keep the individual performance receipts.

## Reproduce

[receipt-select.mjs](receipt-select.mjs) is the exact selection module from [PR #5018](https://github.com/HiveForensics-AI/knolo-core/pull/5018). After [Lane 1 setup](../REVIEW.md), run these commands in Cue Relay.

```sh
node review/parity.mjs ../knolo-select
npm run browser
```

The first command checks module equality and compares ten complete manifests against a separate CLI process, including four for the upstream [Windows Node CI pack](https://github.com/haxzy-1/knolo-core/tree/1d586485b65c852f9a614be794c3bacf907443a4/examples/windows-node-ci-pack). The second uses an installed Chrome and a fresh offline browser context. It tests both pages, including file import and export, a narrow viewport and an invalid trailing receipt.
