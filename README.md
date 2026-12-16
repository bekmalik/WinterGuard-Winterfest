# WinterGuard

**[The Seventh Call · compare two live maps](https://winterguard.vercel.app/demo?step=6&lang=en)** · [Қазақша](https://winterguard.vercel.app/demo?step=6&lang=kk) · [Русский](https://winterguard.vercel.app/demo?step=6&lang=ru)

Two plans face the same blackout. Open or close the north bridge, run both clocks and review the next trips at minute 15. Confirm to see the total waiting time across seven urgent reports. You can also bring your own picks from a completed challenge. All streets, timings and reports in this exercise are fictional.

**[Volunteer for a 60-second usability test · 18+](https://winterguard.vercel.app/demo?mode=pilot&lang=en)** · [Қазақша](https://winterguard.vercel.app/demo?mode=pilot&lang=kk) · [Русский](https://winterguard.vercel.app/demo?mode=pilot&lang=ru)

We are inviting 10–20 adults to try one fictional winter exercise before reading the hints below. No account, payment or real emergency information required. You can stop at any time. If you want your first round included, choose a clarity rating and the hardest step, check the consent box and press **Send result**. Please keep codes and personal details out of public comments. We will report group statistics only. The pilot closes when the sample is collected or on 20 December 2026 at 12:00 UTC, whichever comes first.

Winter emergency reporting and coordination prototype for Hackstead: Winterfest. Use synthetic data for demonstrations.

Citizens submit confirmed reports. Coordinators review weather-aware priority recommendations and assign eligible teams. Responders accept, start and resolve tasks. Supabase Auth, PostgreSQL RLS and Realtime scope updates to authorized participants.

## For judges

**[Judge mode · about 90 seconds](https://winterguard.vercel.app/demo?mode=judge&lang=en)** Watch the north bridge close. Try B3 and A3 for call #21, then take your choice into a timed or untimed round. The projected maximum keeps your picks fixed and finds an augmenting path for each remaining urgent call. It answers how many calls can still be covered. The planner separately weighs waiting time and priority. Both use the same eligibility checks.

**[Can you beat WinterGuard?](https://winterguard.vercel.app/demo?step=4)** Take 60 seconds or play untimed. Choose crews for seven urgent reports during a blackout. Open the other 89 reports or fill spare crews on routine calls. Finish to see both plans, including the assignments you missed. The game ranks urgent coverage first, total coverage second and shorter straight-line distance third. The algorithm also values waiting time and priority within each band, so you can win.

**[Play the storm](https://winterguard.vercel.app/demo?step=5)** walks through five hours on an illustrated district map. Change the bridge closure and backup heating, then revisit noon. The scripted van movement illustrates the two routes. Arrival time is fixed in both branches.

**[Explore 1,000 trials](public/trials.csv)** with a reproducible test for every row. Against priority first, matching covered more urgent reports in 191 trials and tied in 809. Its summed straight-line distance was longer in 129 trials. [Read the methods and limits](docs/RESULTS.md).

[Open the interactive exercise](https://winterguard.vercel.app/demo) · [Watch the three-minute demo with English narration and captions](https://winterguard.vercel.app/watch) · [Try the planner](https://winterguard.vercel.app/demo?step=3) · [Review the measurements](docs/RESULTS.md)

**Try the hard case in 30 seconds.** Open [Compare teams](https://winterguard.vercel.app/demo?step=3) and select **Blackout · 12**. Would giving every urgent report its nearest eligible crew be enough? Compare the three grids. The same 12 crews cover 0, 4 or 6 of 7 urgent reports. The last report still waits. [See all 36 synthetic runs](public/plans.csv) and [how to reproduce them](docs/RESULTS.md).

No login or setup required. Try the offline toggle, reconnect, assign a crew and close the case. Switch to the blackout and advance three hours. The public exercise and workspace controls support English, Russian and Kazakh. User text and team names stay as entered. Some technical details and server errors remain in English.

The public exercise uses a single in-memory tab and resets on reload. It runs the shared extraction, priority, relationship, eligibility and matching rules on fictional inputs. The separate team workspace has authentication, real database writes, Realtime and persistent offline retries. It is for configured exercise accounts only.

## Run locally

Use Node.js 22.13 or newer.

```sh
npm ci
```

For the public exercise alone, run `npm run dev` and open http://localhost:3000/demo without credentials.

To use the private team workspace, copy `.env.example` to `.env.local` and configure the Supabase URL, public key, server key and `NEXT_PUBLIC_WG_DATA_SOURCE=api`. For the original two-migration exercise project apply only 202612140001_resilience.sql. For a new project, apply the SQL files in `supabase/migrations` in order.

```sh
npm run dev
```

Open http://localhost:3000. For a configured demonstration project, choose a local `WINTERGUARD_DEMO_PASSWORD` of at least 12 characters and run `npm run seed:demo` while the app is running. The script provisions synthetic citizen, coordinator, professional responder and volunteer accounts. Sign in at `/signin`.

Contest report suggestions use on-device rules. Cloud extraction is disabled even if a provider key exists. The experimental provider adapter is only exercised in isolated tests.

## Main screens

| Route | Account |
| --- | --- |
| `/` | Public introduction |
| `/demo?step=4` | Public challenge with optional timer |
| `/demo?step=5` | Public interactive storm map |
| `/signin` | Sign in |
| `/report` | Citizen reporting and unsent drafts |
| `/report/track?id=...` | Citizen progress and audit history |
| `/command` | Coordinator queue, map, priority, links and assignment |
| `/responder` | Assigned responder tasks |
| `/simulator` | Coordinator scenarios using shared intelligence modules |

Use separate browser profiles or isolated contexts for different accounts.

## Run a demonstration

Use only fictional reports. The seeded accounts share the password configured locally in `WINTERGUARD_DEMO_PASSWORD`.

1. Sign in as `citizen@winterguard.example`. Describe a stranded vehicle at a fictional exercise site, enter the known facts, confirm them, select the category and confirm a map pin. Send the report and leave its progress page open.
2. In another browser profile, sign in as `coordinator@winterguard.example`. Open the matching reference in the queue, review its priority and choose **Start review**. Select **Demo professional** and confirm the assignment.
3. In a third profile, sign in as `responder@winterguard.example`. Accept the task, start work and mark it resolved. Check the history in the citizen profile. The separate `volunteer@winterguard.example` account cannot read that task.
4. In the coordinator profile, open **Simulator** and change the elapsed hours. The scenario uses synthetic records and leaves the operational queue unchanged.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Database tests launch a disposable PostgreSQL instance. Run them as a non-root user on Linux. Against the configured, seeded Supabase project and running app, `npm run test:live` verifies the API lifecycle and three Realtime subscriptions.

`npm run test:e2e` starts the production build on port 3020 and checks the mobile citizen form, coordinator assignment, responder completion, account isolation, offline delivery and simulator in Chrome. Build first and seed the exercise project. Set `WINTERGUARD_APP_URL` to test another running origin. Set WINTERGUARD_TRACE=1 to enable failure traces. Screenshots are stored in the ignored `test-results` directory.

## Publish

Deploy the Next.js application on Vercel. Set the Supabase variables only for a configured team workspace. Never commit `.env.local` or server credentials.

The scoring weights are illustrative decision support. This prototype has no official emergency-service connection. For an urgent situation, contact your local emergency service.
