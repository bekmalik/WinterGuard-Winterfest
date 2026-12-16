# WinterGuard 2.0 · demonstration and evidence

[Public exercise](https://winterguard.vercel.app/demo) · [API](API_SPEC.md)

## A three-minute demonstration

1. In separate browser profiles sign in as citizen, coordinator and professional responder. Use synthetic data only. On the citizen form try “Van stuck. Driver is injured. Immediate danger!” Check the guidance and review the facts. Use on-device suggestions or manual entry. Confirm a map pin or explicitly decline to share a location.
2. Open the incident as coordinator. Explain the score, missing facts, rule version, wait and weather age. Move it to review and select an eligible professional. Only a person can approve the assignment. Show the responder accepting, starting and resolving it and the citizen receiving the update.
3. Open the coordinator simulator. Select a blizzard, adjust time, turn off a crew and compare coverage, utility and distance. Try a power failure and inspect the proposed cascade. These are synthetic associations. The simulator creates no operational assignments.
4. With a signed-in form already open, go offline. Save a draft, or submit and show the unsent item. Reconnect and verify the server acknowledgement. Drafts omit coordinates. Queued submissions retain the reviewed payload including coordinates. Both use device storage scoped by account and data source. Clear the browser profile after a shared-device demonstration.

## Reproducible measurements

### Judge challenge

[Play a round](https://winterguard.vercel.app/demo?step=4). Everyone gets the same 12-hour blackout input as the planner. Each human choice is checked against the same eligibility rules as the solver. Each crew and each call may appear once. The optional fill button repeatedly chooses the closest eligible pair among unused crews and **routine** reports. It never handles an urgent report. All assignments remain local to the exercise.

The game ranks plans by urgent reports covered, then total reports covered, then lower summed straight-line distance. Each distance is rounded to 0.01 km before summing. The matching solver uses a different objective that includes score and wait time. A player can beat it on the game's ranking. The test in [challenge.test.ts](../tests/challenge.test.ts) demonstrates one such plan. The round starts only on request, and untimed practice uses identical rules.

### The Seventh Call

[Compare two maps](https://winterguard.vercel.app/demo?step=6&lang=en) or finish a round and continue with your actual picks. Both maps use the same seven urgent reports, twelve crews and skills. Priority first and WinterGuard start at four and six urgent assignments. A player's partial plan stays partial. The original score is final and the follow-up never changes it.

Both plans use the same fictional grid, independent of the straight-line distances used for the first round. On opposite banks, choose the shorter available bridge path. Same-bank trips require no crossing. A trip takes one minute or the path length divided by 20 map units per minute rounded up, whichever is greater. Each job then occupies the crew for eight minutes. These are illustrative constants. The bridge control restarts both runs with the new crossing availability.

At minute 15 the clocks stop. Review the proposed departure and arrival times before confirming. The simulation repeatedly selects the earliest eligible arrival for an unassigned urgent report, breaking ties by report and crew number. A crew must finish its previous assignment, including routine work, before leaving its last site. The new queue uses the same rule on both sides. Total wait adds the minutes each urgent report has spent waiting since the start, stopping at arrival. It excludes pre-existing report age and is unrelated to medical outcomes. Nothing is dispatched or written to the pilot.

### Five-hour replay

[Open the map](https://winterguard.vercel.app/demo?step=5). At 09:00 the van leaves. The detour takes 240 minutes. The direct route takes proportionally less time at the same speed, rounded up to a minute. The east district loses power at 10:00. Without backup heat, heating fails at 11:00 and a cold exposure call follows at noon. Switching on backup heat removes those two scripted events. This five-hour illustration is separate from the two-plan exercise and uses no real road, weather or dispatch data.

### 1,000 seeded trials

Ten runs had no urgent reports. Among the remaining 990, all urgent reports received assignments in 327 runs with WinterGuard and 262 with priority first. The increase is 65 scenarios, 6.6 percentage points or 24.8% relative to 262. Of the 191 runs with higher urgent coverage, summed straight-line distance decreased in 147 and increased in 44. Assignment counts can differ. See [the CSV checks and replay invariants](../tests/replay.test.ts). These measurements concern initial assignments only. The new travel model was not part of the 1,000 trials.

[Download the CSV](../public/trials.csv) or inspect [the generator and checks](../tests/trials.test.ts). After installing dependencies, run `npx vitest run tests/trials.test.ts` on Node 22. Each seed from 1 through 1,000 has its own test. The full run also compares the generated table with the published CSV. To replay only seed 42, run `npx vitest run tests/trials.test.ts -t "seed 42$"`.

The generator cycles through six categories of storm scenarios. A deterministic pseudo-random stream varies the number of reports (24–96), crew count (3–36), crew type and availability, positions, report ages, explicit warning probability, injury flags, wind and temperature. The same synthetic queue and crews are used for all three plans in each run. A trial checks eligibility, unique assignments, coverage, summed distance and that the matched plan scores at least as high as both greedy plans on the weighted objective.

| Comparison by urgent reports assigned | More with WinterGuard | Same count | Fewer with WinterGuard |
| --- | ---: | ---: | ---: |
| Nearest eligible pair first | 947 | 53 | 0 |
| Priority first, then nearest eligible crew | 191 | 809 | 0 |

Against priority first, summed distance was shorter in 815 cases, equal in 56 and longer in 129. The number and mix of assignments can differ. The exercise does not estimate route lengths or lives saved. These trials share a generator, eligibility policy and scoring assumptions. They cannot establish an advantage on real incidents or rule out worse results on other inputs. The separate 36-case table below uses fixed positions and counts.

### Language and fixed-plan tests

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
## Voluntary usability pilot

[Take one timed round](https://winterguard.vercel.app/demo?mode=pilot&lang=en) without the judge hints. Adults can stop at any point. Participants decide whether to send a first-attempt code containing fictional assignments, end condition, clarity rating and hardest step. Nothing is sent automatically. Anyone leaving without sending one remains unobserved. These responses form a self-selected sample, separate from the 1,000 synthetic trials.

After explicit consent the server checks assignment eligibility, prevents double booking and recomputes the score. The private store keeps the end condition, urgent count, win indicator and both answers under a hashed random receipt. It omits the code, assignments, contact details and login. Hosting services may process standard connection metadata. Retrying with the same receipt adds no new response. A browser marker discourages a second submission, but cannot verify unique people or age.

Report returned rounds, explicit stops, timer expirations and manual finishes separately. Use only finished or expired rounds for mean coverage and wins. Use every returned form for clarity. Publish consented aggregates with denominators. No personal information or individual answers belong in the public repository.
