# API contract v0.1
JSON; camelCase; ISO UTC timestamps; UUID identifiers. Error envelope: {error:{code:string,message:string}}. Auth via Supabase session, server verifies role and row scope. Client may not assign arbitrary role.
Incident: {id:string,category:"vehicle_stranded"|"heating_outage"|"power_outage"|"blocked_road"|"cold_exposure"|"other",description:string,latitude:number|null,longitude:number|null,status:"submitted"|"under_review"|"assigned"|"accepted"|"in_progress"|"resolved"|"cancelled",riskScore:number|null,riskReasons:string[],needsReview:boolean,createdAt:string,updatedAt:string,weather:{temperatureC:number|null,windKph:number|null,fetchedAt:string|null}|null}.
POST /api/reports {description,category,latitude,longitude,clientRequestId} → 201 {incident}; idempotent by authenticated user + clientRequestId.
POST /api/ai/parse is disabled for this contest release. A valid signed-in citizen request receives HTTP 503 parser_unavailable. The UI runs extraction locally.
GET /api/incidents → {incidents:Incident[]} scoped by role.
GET /api/incidents/:id → {incident}.
POST /api/incidents/:id/assess → {incident}; coordinator only.
GET /api/resources → {resources:[{id,name,type,available,capabilities:string[]}]} coordinator only.
POST /api/incidents/:id/assign {resourceId} → {incident}; coordinator only, enforce eligibility and availability atomically.
PATCH /api/incidents/:id/status {status} → {incident}; enforce transitions and actor permissions. Assigned responder accepts, starts and completes; coordinator confirms resolution as needed.
Realtime: subscribe only to scoped rows with RLS; refetch on changes/reconnect. Shared TS types in src/contracts. Changes require both agents' agreement.

## Additive integration fields for review

The original v0.1 requests remain valid. Posting a report submits the user's final category, text and coordinates. Missing GPS uses two nulls. Clients that send the optional `facts` object must also send `factsConfirmed: true` after showing an editable review. Nullable fields include peopleCount, heatingAvailable, childPresent, vulnerablePresent, injured, urgentWarning, isolated and coldExposure. details holds confirmed factual statements. The on-device parser returns these fields for review and uses category other with category in missingFields when classification is unknown. A 503 parser_unavailable response opens the manual form. Keep clientRequestId stable while retrying an unsent report. Reuse with different content returns 409.

Incident responses may include facts, assessment, urgentAdvice and expanded weather. Weather source is live, stale, unavailable or simulated. Assessment includes priority, score, reasons, missingFields, assessedAt, provenance and needsReview. An urgent warning requires immediate human review and the UI must show the supplied official-services advice. The dashboard calls assess when refreshing weather or waiting time. A coordinator can send updated confirmed facts in that request. Assignment remains a separate explicit decision after moving the incident to under_review. GET /api/incidents/:id additionally returns an ordered events array.

Browser sessions use Supabase SSR cookies. Responses containing user data use private, no-store. RLS-scoped Realtime changes to incidents prompt a refetch, including reconnect and assignment changes. Frontend integration can use the v0.1 fields independently of these extensions.

## Coordinator decision-support extensions

GET /api/intelligence returns {fusion, cascades, optimization, confirmedLinks} for the scoped open queue. Suggestions include incident identifiers, reasons, time difference and distance. Optimization contains eligible pairings and an equally constrained nearest-resource baseline. Recommendations never create assignments.

POST /api/intelligence/confirm accepts {sourceId,targetId,kind} where kind is duplicate or cascade. The server recomputes eligibility for the suggested relationship before recording the coordinator's confirmation. Duplicate groups preserve each report and its original incident identifier. A confirmed cascade records the coordinator's interpretation of an association.

POST /api/simulation accepts {scenario, hours, temperatureC, windKph, snowfallCm, incidentCount, unavailableResourceIds, outage}. The coordinator can rerun a scenario with the returned synthetic resource IDs. The result contains simulated incidents, resources, weather, recomputed assessments and the same suggestion and optimization outputs. Simulation records quota usage only. It creates no incidents, assignments or links.

## Frontend integration fields

Incident.assignedResourceId is a UUID or null. GET /api/me returns {userId, role, resourceId} for the verified user. The responder can use resourceId to identify their unit. The public API-mode switch is NEXT_PUBLIC_WG_DATA_SOURCE=api. Resource capabilities accept incident category names or the frontend skill tags tow, 4x4, heating, shelter, electrical, snow_clearing, medical and general_support. Volunteer assignments are restricted to reviewed, low/moderate heating-outage welfare support with explicitly negative hazard indicators.

Assessment provenance.facts also accepts unknown when a manual report omits the facts object. Reassessment preserves unknown until the coordinator supplies confirmed facts.

The browser sends the optional `X-WinterGuard-User` header on report submission and offline retries. Its value is the ID of the user who prepared the draft. The server independently authenticates the session and returns HTTP 409 with code `session_changed` if the IDs differ. The draft remains in its owner's queue. The header never grants access or sets the authenticated user.

## WinterGuard 2.0 extensions

- Extraction may include clarify (names of fields that need verification) and evidence (excerpts keyed by field). The client confirms facts separately. A parser error returns HTTP 503 and permits manual entry.
- Assessments may add waitingHours, completeness (known slots out of eleven, expressed as a percentage), uncertainty and reviewReasons. The coordinator detail includes history with up to 20 recent assessments. The latest assessment stays on the incident.
- POST /api/intelligence/confirm accepts decision equal to confirmed (default) or rejected. A rejection returns {decision:"rejected"} and hides the edge. Conflicting decisions return HTTP 409.
- Simulation scenarios include town, highway, blizzard, stranded, blackout and heating. The API accepts 1–96 incidents and 0–168 hours. elapsedMs times the server simulation including both plans. Each plan includes urgentCovered and an array of unassigned incident IDs. Distances are straight-line kilometres.
- Per-account limits per fixed minute are 8 extractions, 12 submissions, 90 simulations, 60 intelligence reads and 60 other mutations combined. HTTP 429 includes Retry-After of 60 seconds. Quotas require migration three. See [deployment](DEPLOYMENT.md).
## Optional pilot results

`POST /api/pilot` accepts same-origin JSON with `requestId` (random UUID v4), `consent` (true) and `code` (validated WG1 result). No login required. This endpoint has no read operation. A successful submission or retry returns `{"received":true}`. Invalid choices or missing consent return 400, foreign origins return 403, closed collection returns 410 and unavailable storage returns 503. Retries use the original receipt. A private Supabase Storage bucket named `wg-winterfest-pilot-v1` must be provisioned for server access only, allowing JSON up to 1 KiB. The exercise still runs without storage.
