# Frontend client adapters

All UI data access goes through `getClient()` (`src/client/index.ts`).

| `NEXT_PUBLIC_WG_DATA_SOURCE` | Adapter | What it is |
|---|---|---|
| `api` | `http.ts` | Same-origin calls to the routes in `docs/API_SPEC.md` with the Supabase SSR session cookies. `subscribe()` shares one Supabase Realtime channel (`subscribeToIncidents`) that triggers scoped refetches. |
| anything else (default) | `mock/demoClient.ts` | **Demo only.** Synthetic data in this browser's localStorage, synced across tabs. Not a backend; every screen shows a "Demo data" badge. |

- `session.ts`: sign-in / sign-out / session restore with `browserSupabase().auth`, role and unit from `GET /api/me`. Role views are wrapped in `RoleGate`, which keys its children by user ID so a sign-out or user switch drops all role-scoped state.
- `types.ts` re-exports `@/contracts` under UI names; `intelligence.ts` types the intelligence and simulation responses.
- Offline outbox and saved report IDs are stored under `<key>:<dataSource>:<userId>` (`scopedKey`). Retries reuse the clientRequestId.
- `statusFlow.ts` and `eligibility.ts` are UI hints only (eligibility mirrors the documented volunteer rule). The server is the authority.
- `mock/illustrativeRisk.ts` and `cascade.ts` are demo-mode stand-ins; API mode uses the server's assessment, `/api/intelligence` and `/api/simulation`.
