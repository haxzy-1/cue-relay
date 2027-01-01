# Crew and agent guide

## Prepare the input

The desk loads a JSON object up to 64 KiB. Start with [cascade.json](cascade.json) or build a sheet with **Edit cues**. This minimal sheet works with either performance.

```json
{
  "packs": ["A"],
  "cues": [
    {"id":"Noor","start":0,"end":5,"enter":"L","exit":"R","allowed":["A"]},
    {"id":"Bea","start":8,"end":12,"enter":"L","exit":"R","allowed":["A"],"max":2}
  ]
}
```

* Use 1–4 unique mic IDs and 1–12 unique cue IDs. IDs start with an ASCII letter and contain up to 24 letters, digits, underscores or hyphens. Keep the same order when replaying.
* Times are whole minutes from curtain. Occupancy includes the start and excludes the end. Each cue must last at least one minute. The latest possible end must be at most 1440.
* Use L and R for entrance and exit. Each cue needs at least one eligible mic. To simulate loss, leave the mic on the sheet and select it in the drill.
* Omitted `max` means fixed. A positive limit allows a whole-interval delay of 0–30 minutes, never a shorter cue. The [legacy sheet](call.json) uses one top-level `slip` instead of per-cue limits.
* Only the documented fields affect planning. The fictional house assumes unlimited transfer staff and pre-approved radio compatibility. It does not model actor availability or dependencies between scenes.

## Interpreting a decision

The agent must ask for the intended performance if unknown. Both cards have valid receipts. A faster path cannot justify switching the call. On a mic’s first use it is already available. On reuse, the table key is the previous exit followed by the next entrance. The mic may be used exactly when ready.

[planner.mjs](planner.mjs) tries the unshifted sheet first. Each candidate is an eligible mic and whole-minute delay. The search branches on the cue with fewest candidates, removes incompatible choices from every remaining domain and bounds total cost by the sum of cheapest survivors. A minute costs 13 points and a moved cue costs one more. With at most 12 cues this minimizes total delay, then moved cues. Equal scores keep the first assignment in deterministic traversal order.

The validator checks that going via any one-minute intermediate cue cannot beat a direct handoff. Repeated removal then proves that pairwise checks are necessary even across nonadjacent uses. They are sufficient because adjacent uses are included. This also makes deletion-based explanations sound.

| Status | Meaning |
|---|---|
| ready | All cues keep their times. |
| proposal | The smallest allowed repair. Each row names its predecessor, route, ready time and slack. |
| blocked | No allowed assignment exists. `blockers` is an inclusion-minimal failing group even with delays. |
| inconclusive | The budget of 35,000 visits per scenario was exhausted, including explanation work. Narrow the limits or use fewer cues. |

For a proposal or blocked call, `conflict` is an inclusion-minimal failing group at original times. Removing any one member makes the rest of **that group** feasible. Other independent conflicts can remain in the full sheet. There is no claim that a reported group is the smallest by size.

## Agent boundary

Keep a trusted copy of the project, pin, original sheet, requested performance and outage. Do not accept those choices from the responding agent. Pass only the returned file as the final report input to [agent.mjs](agent.mjs). JSON goes to stdout and diagnostics to stderr. The checker compares parsed data, so whitespace and object key order are immaterial. Matching requires the canonical answer, including tie choices. The report does not authenticate an author or prove real-world safety.

```sh
node agent.mjs plan evening call.json > returned.json
node agent.mjs check evening call.json returned.json
# This must fail because the expected performance changed
node agent.mjs check matinee call.json returned.json
```

The browser uses the same planner with no network requests. It runs @knolo/core on both redacted bundles at startup, verifies their pins and citations, then parses the rules in the returned image ranges. The planner stops if either check fails. **Test the proof** reruns the selected case on a copy. **Check file** checks the submitted decision against your controls. Trust the source of the desk itself. The embedded pins cannot protect against someone replacing the whole page. For an independent check, use a separate trusted checkout and the command-line agent. Regenerate the page with `node show.mjs`. To check the saved evening evidence directly after installation, run

```sh
npx --no-install knolo receipt verify proof/evening.receipt.json --pack proof/house.v5
npx --no-install knolo receipt cite proof/evening.receipt.json --pack proof/house.v5
```

To issue a new image, copy the source tree without the proof directory into a fresh folder. Install the locked dependencies, then run `node evidence.mjs --build` and `node show.mjs`. The build imports only four named fictional cards through @knolo/box 0.1.2. It refuses to replace existing evidence. New timestamps and receipt IDs can change the bytes. Preserve the original image for checking the original receipts.
