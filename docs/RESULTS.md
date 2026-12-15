# WinterGuard 2.0 · demonstration and evidence

[Public exercise](https://winterguard.vercel.app/demo) · [API](API_SPEC.md)

## A three-minute demonstration

1. In separate browser profiles sign in as citizen, coordinator and professional responder. Use synthetic data only. On the citizen form try “Van stuck. Driver is injured. Immediate danger!” Check the guidance and review the facts. Use on-device suggestions or manual entry. Confirm a map pin or explicitly decline to share a location.
2. Open the incident as coordinator. Explain the score, missing facts, rule version, wait and weather age. Move it to review and select an eligible professional. Only a person can approve the assignment. Show the responder accepting, starting and resolving it and the citizen receiving the update.
3. Open the coordinator simulator. Select a blizzard, adjust time, turn off a crew and compare coverage, utility and distance. Try a power failure and inspect the proposed cascade. These are synthetic associations. The simulator creates no operational assignments.
4. With a signed-in form already open, go offline. Save a draft, or submit and show the unsent item. Reconnect and verify the server acknowledgement. Drafts omit coordinates. Queued submissions retain the reviewed payload including coordinates. Both use device storage scoped by account and data source. Clear the browser profile after a shared-device demonstration.

## Reproducible measurements

Run `npx vitest run tests/evaluation.test.ts tests/upgrade.test.ts tests/plans.test.ts --reporter=verbose --silent=false --disableConsoleIntercept` on Node 22. The tests print raw counts and verify the entire [results table](../public/plans.csv). Timing varies with load.

### Local extraction

The original 30 synthetic situations have parallel English, Russian and Kazakh texts. The six additional situations per language were authored after the original rules. Exact match requires category and all eight nullable facts. Precision counts correct populated values among proposals. Recall counts them among labelled known values. Missing preservation counts labelled unknown values returned as null. Free text and advice are outside these metrics.

| Sample | Exact | Category | Precision | Recall | Unknown preserved | Exceptions |
| --- | --- | --- | --- | --- | --- | --- |
| 90 development examples | 90/90 | 90/90 | 60/60 | 60/60 | 660/660 | 0/90 |
| 18 additional examples on first run | 9/18 | 12/18 | 18/21 | 18/18 | 123/126 | 0/18 |
| Same 18 after count fix | 12/18 | 12/18 | 18/18 | 18/18 | 126/126 | 0/18 |
| Same 18 after outage and closure rules | 18/18 | 18/18 | 18/18 | 18/18 | 126/126 | 0/18 |

Each language had identical counts. All nine original contradictions requested clarification. The first additional run treated the upper endpoint of a range as an exact headcount. Ranges now prompt review. Six references to power outages or road closures initially defaulted to other. We added patterns for these descriptions in all three languages. For example, “The lights went out on our whole block” suggests a power outage while “The lights went out on my desk” stays unclassified. These small, correlated examples helped tune the rules. The counts show regression coverage only. Performance on independent reports remains unknown.

### Assignment comparison

Select **Blackout · 12** in [the planner](https://winterguard.vercel.app/demo?step=3). The exercise uses the same 96 reports, 12 crews and eligibility checks for every strategy. Coverage means a simulated assignment. It says nothing about arrival or outcome.

| Policy at 12 hours | Urgent assigned | All assigned | Sum of straight-line km |
| --- | ---: | ---: | ---: |
| Closest eligible pair, repeated | 0/7 | 12 | 6.90 |
| Highest priority, then closest eligible crew | 4/7 | 12 | 18.49 |
| WinterGuard maximum-weight matching | 6/7 | 12 | 22.74 |

Only four professional crews can cover the five urgent power and heating reports. Two urgent cold exposure reports can also use the other professional crews. Assigning flexible calls first to the nearest specialists can exhaust those specialists. Matching across the queue covers two more urgent calls than priority first at a cost of 4.25 extra straight-line km. One urgent report remains unassigned.

#### Where a simpler rule works

The [36 deterministic cases](../public/plans.csv) combine six scenarios (blizzard, blackout, highway, heating, stranded vehicles and town), two clock settings (12 and 36 hours) and three crew counts (3, 12 and 36). Each case uses 96 reports. The generator cycles through fixed categories and crew types, with a common weather setting and related locations. Blizzard includes an initial power outage. These cases share assumptions and are not independent field trials.

WinterGuard covered more urgent reports than distance alone in all 36 cases. Against the stronger priority-first rule it tied in 34 and improved in two (blackout and heating, both at 12 hours with 12 crews). With only three crews in the 12-hour blizzard, both covered two urgent reports and priority first used 7.73 km versus 10.76 km for WinterGuard. The weighted objective can favor higher scores within a priority band over shorter distance. It does not guarantee the shortest trip or maximum urgent coverage for every possible input.

#### Original video example

The video compares two strategies on 96 synthetic blizzard incidents after 12 hours and 36 candidate teams by replicating the three simulator crew types with deterministic location offsets. The updated planner includes a third policy. Priority first covers all seven urgent reports here too, with 89.27 km compared with 69.91 km for matching. Each available crew can take at most one report.

| Strategy | Covered | Urgent covered | Unassigned | Utility | Known straight-line km |
| --- | --- | --- | --- | --- | --- |
| Maximum weight | 36 | 7 | 60 | 114363 | 69.91 |
| Nearest eligible pair first | 36 | 0 | 60 | 87994 | 64.17 |

Combined optimization took 86.5 and 120.5 ms in two Windows runs and 433.6 ms during concurrent build and test work. These single samples include both plans and matrix construction. The simulator displays full simulation time separately. The previous subset solver capped inputs at 30 incidents and ten teams. Rectangular matching takes O(min(n,m)² × max(n,m)) with a dense O(nm) matrix. The nearest baseline also sorts eligible edges. Very large queues still need load testing. The utility formula rewards priority tier, score and waiting time, then subtracts a bounded straight-line distance penalty. Unknown locations pay the maximum penalty. More urgent coverage here cost 5.74 additional straight-line km. No route or ETA is inferred.

## Operational boundaries

- The winter-demo/2 priority bands start at 25, 50 and 75. Explicit immediate danger forces urgent review. Waiting adds three points per full hour for five hours, then one per hour until the overall cap of 100. Completeness describes known inputs. No score is a medical probability. The open coordinator screen periodically refreshes stale cases. Closing it stops this work.
- Open-Meteo current conditions are estimates. The per-instance cache holds 256 rounded locations. An incident also carries the last observation across serverless restarts. A fresh fetch is attempted after ten minutes. Hour-old data is stale. After a failed refresh an observation up to six hours old may be shown as stale. No forecast alerts or route predictions are generated.
- Database migration three is required for shared quotas, persistent rejections and assessment history. All three migrations were applied to the exercise database. For a single-machine rehearsal only, WINTERGUARD_LOCAL_DEMO=1 uses an ignored SQLite file for these three features. It still uses Supabase for authentication, incidents, confirmed links and status transitions. Local rejections and snapshots do not sync to the cloud. This option is disabled on Vercel. Never use it for multi-instance service.
- The workspace and public exercise use English, Russian and Kazakh. Some diagnostics and backend explanations remain in English. Keyboard and viewport checks are targeted. Full localization, independent accessibility certification, offline cold start, private page caching, photos, push, exports and administration are outside this rehearsal. The public exercise is hosted on Vercel.
