# WinterGuard 2.0 · demonstration and evidence

[Public exercise](https://winterguard.vercel.app/demo) · [API](API_SPEC.md)

## A three-minute demonstration

1. In separate browser profiles sign in as citizen, coordinator and professional responder. Use synthetic data only. On the citizen form try “Van stuck. Driver is injured. Immediate danger!” Check the guidance and review the facts. Use on-device suggestions or manual entry. Confirm a map pin or explicitly decline to share a location.
2. Open the incident as coordinator. Explain the score, missing facts, rule version, wait and weather age. Move it to review and select an eligible professional. Only a person can approve the assignment. Show the responder accepting, starting and resolving it and the citizen receiving the update.
3. Open the coordinator simulator. Select a blizzard, adjust time, turn off a crew and compare coverage, utility and distance. Try a power failure and inspect the proposed cascade. These are synthetic associations. The simulator creates no operational assignments.
4. With a signed-in form already open, go offline. Save a draft, or submit and show the unsent item. Reconnect and verify the server acknowledgement. Drafts omit coordinates. Queued submissions retain the reviewed payload including coordinates. Both use device storage scoped by account and data source. Clear the browser profile after a shared-device demonstration.

## Reproducible measurements

Run `npx vitest run tests/evaluation.test.ts tests/upgrade.test.ts --reporter=verbose --silent=false` on Node 22. The tests print raw counts and time both allocation plans together. Timing varies with load.

### Local extraction

The original 30 synthetic situations have parallel English, Russian and Kazakh texts. The six additional situations per language were authored after the original rules. Exact match requires category and all eight nullable facts. Precision counts correct populated values among proposals. Recall counts them among labelled known values. Missing preservation counts labelled unknown values returned as null. Free text and advice are outside these metrics.

| Sample | Exact | Category | Precision | Recall | Unknown preserved | Exceptions |
| --- | --- | --- | --- | --- | --- | --- |
| 90 development examples | 90/90 | 90/90 | 60/60 | 60/60 | 660/660 | 0/90 |
| 18 additional examples on first run | 9/18 | 12/18 | 18/21 | 18/18 | 123/126 | 0/18 |
| Same 18 after count fix | 12/18 | 12/18 | 18/18 | 18/18 | 126/126 | 0/18 |

Each language had identical counts. All nine original contradictions requested clarification. The first additional run treated the upper endpoint of a range as an exact headcount. Ranges now prompt review. Six indirect references to power outages or road closures still default to other. The examples are correlated, small and partly tuned. They provide regression evidence only. These figures cover the local rules.

### Assignment comparison

The regression builds 96 synthetic blizzard incidents after 12 hours and 36 candidate teams by replicating the three simulator crew types with deterministic location offsets. The interactive scenario itself offers three teams. Both strategies use the same eligible edges and one assignment per available crew.

| Strategy | Covered | Urgent covered | Unassigned | Utility | Known straight-line km |
| --- | --- | --- | --- | --- | --- |
| Maximum weight | 36 | 7 | 60 | 114363 | 69.91 |
| Nearest eligible pair first | 36 | 0 | 60 | 87994 | 64.17 |

Combined optimization took 86.5 and 120.5 ms in two Windows runs and 433.6 ms during concurrent build and test work. These single samples include both plans and matrix construction. The simulator displays full simulation time separately. The previous subset solver capped inputs at 30 incidents and ten teams. Rectangular matching takes O(min(n,m)² × max(n,m)) with a dense O(nm) matrix. The nearest baseline also sorts eligible edges. Very large queues still need load testing. The utility formula rewards priority tier, score and waiting time, then subtracts a bounded straight-line distance penalty. Unknown locations pay the maximum penalty. More urgent coverage here cost 5.74 additional straight-line km. No route or ETA is inferred.

## Operational boundaries

- The winter-demo/2 priority bands start at 25, 50 and 75. Explicit immediate danger forces urgent review. Waiting adds three points per full hour for five hours, then one per hour until the overall cap of 100. Completeness describes known inputs. No score is a medical probability. The open coordinator screen periodically refreshes stale cases. Closing it stops this work.
- Open-Meteo current conditions are estimates. The per-instance cache holds 256 rounded locations. An incident also carries the last observation across serverless restarts. A fresh fetch is attempted after ten minutes. Hour-old data is stale. After a failed refresh an observation up to six hours old may be shown as stale. No forecast alerts or route predictions are generated.
- Database migration three is required for shared quotas, persistent rejections and assessment history. All three migrations were applied to the exercise database. For a single-machine rehearsal only, WINTERGUARD_LOCAL_DEMO=1 uses an ignored SQLite file for these three features. It still uses Supabase for authentication, incidents, confirmed links and status transitions. Local rejections and snapshots do not sync to the cloud. This option is disabled on Vercel. Never use it for multi-instance service.
- The authenticated workspace uses English with multilingual extraction. The public exercise supports English, Russian and Kazakh. Keyboard and viewport checks are targeted. Full localization, independent accessibility certification, offline cold start, private page caching, photos, push, exports and administration are outside this rehearsal. The public exercise is hosted on Vercel.
