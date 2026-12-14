import "server-only";
import { consume, trusted, localDemo, rememberScore, priorScores } from "./controls";
import { z } from "zod";
import { category, status, facts, emptyFacts, reportInput, parseInput, assignInput, statusInput, assessInput, type Incident, type Weather, type Assessment, type IncidentEvent, type Resource } from "../contracts";

import { readAll } from "./read-all";
import { actor, readBody } from "./http";
import { ApiError, databaseError } from "./errors";
import { assess, urgentAdvice } from "./intelligence/risk";
import { weatherAt } from "./intelligence/weather";

export const persisted = z.object({
  id: z.uuid(), assigned_resource_id: z.uuid().nullable().optional(), category, status, description: z.string(), latitude: z.number().nullable(), longitude: z.number().nullable(),
  created_at: z.string(), updated_at: z.string(), revision: z.number().int(), facts,
  weather: z.custom<Weather>(v => !!v && typeof v === "object" && "source" in v),
  assessment: z.custom<Assessment>(v => !!v && typeof v === "object" && "priority" in v),
});
export function incident(row: z.infer<typeof persisted>): Incident {
  return { id: row.id, category: row.category, status: row.status, description: row.description, latitude: row.latitude, longitude: row.longitude,
    createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString(),
    assignedResourceId: row.assigned_resource_id ?? null, facts: row.facts, weather: row.weather, assessment: row.assessment,
    riskScore: row.assessment.score, riskReasons: row.assessment.reasons, needsReview: row.assessment.needsReview,
    urgentAdvice: row.assessment.priority === "urgent" ? urgentAdvice : null };
}
async function command(name: string, args: Record<string, unknown>) {
  const result = await trusted().rpc(name, args).single();
  databaseError(result.error);
  const saved = incident(persisted.parse(result.data));
  if(saved.assessment) rememberScore(saved.id,saved.assessment);
  return { incident: saved };
}
export async function submit(req: Request) {
  const user = await actor(["citizen"]);
  const expectedUserId = req.headers.get("X-WinterGuard-User");
  if (expectedUserId && expectedUserId !== user.id) {
    throw new ApiError(409, "session_changed", "The signed-in account changed. Return to the account that created this draft.");
  }
  const report = await readBody(req, reportInput);
  await consume(user.id,"submit");
  const confirmed = report.facts ?? emptyFacts();
  const weather = await weatherAt(report.latitude, report.longitude);
  const now = new Date();
  return command("wg_submit", { actor: user.id, submission: report, confirmed, forecast: weather, recommendation: assess(report.category, confirmed, weather, now.toISOString(), now, report.facts ? false : "unknown") });
}
export async function parse(req: Request) {
  await actor(["citizen"]);
  await readBody(req,parseInput);
  throw new ApiError(503,"parser_unavailable","Cloud extraction is disabled. Use on-device suggestions or fill in the form.");
}
export async function list() {
  const { db } = await actor(["citizen", "responder", "coordinator"]);
  const rows = await readAll((from, to) => db.from("incidents").select("*").order("created_at", { ascending: false }).order("id").range(from, to));
  return { incidents: rows.map(row => incident(persisted.parse(row))) };
}
async function scopedRow(db: Awaited<ReturnType<typeof actor>>["db"], id: string) {
  const row = await db.from("incidents").select("*").eq("id", z.uuid().parse(id)).maybeSingle();
  databaseError(row.error);
  if (!row.data) throw new ApiError(404, "not_found", "Incident unavailable.");
  return persisted.parse(row.data);
}
export async function detail(id: string) {
  const { db,role } = await actor(["citizen", "responder", "coordinator"]);
  const row = await scopedRow(db,id);
  const result = await readAll((from, to) => db.from("incident_events").select("id,kind,status,created_at").eq("incident_id",id).order("created_at").order("id").range(from, to));
  const events: IncidentEvent[] = result.map(e => ({id:e.id,kind:e.kind,status:e.status,createdAt:new Date(e.created_at).toISOString()}));
  if(role!=="coordinator") return {incident:incident(row),events};
  if(localDemo()) return {incident:incident(row),events,history:priorScores(row.id)};
  const history=await db.from("assessment_history").select("assessment").eq("incident_id",row.id).order("revision",{ascending:false}).limit(20);
  databaseError(history.error);
  return {incident:incident(row), events, history:history.data?.map(h=>h.assessment)};
}
export async function reassess(req: Request,id: string) {
  const user = await actor(["coordinator"]);
  const changes = await readBody(req, assessInput, true);
  await consume(user.id,"mutation");
  const row = await scopedRow(user.db,id);
  if(localDemo()) rememberScore(row.id,row.assessment);
  const confirmed = "facts" in changes ? changes.facts : row.facts;
  const forecast = await weatherAt(row.latitude,row.longitude,row.weather);
  return command("wg_assess", { actor:user.id,target:id,expected_revision:row.revision,confirmed,forecast,
    recommendation:assess(row.category,confirmed,forecast,row.created_at,new Date(), "facts" in changes ? false : row.assessment.provenance.facts === "unknown" ? "unknown" : false) });
}
export async function resources() {
  const { db } = await actor(["coordinator"]);
  const result = await readAll((from, to) => db.from("resources").select("id,name,type,available,capabilities,latitude,longitude").order("id").range(from, to));
  return { resources: result as Resource[] };
}
export async function assign(req: Request,id: string) {
  const user = await actor(["coordinator"]);
  const { resourceId } = await readBody(req, assignInput);
  await consume(user.id,"mutation");
  return command("wg_assign",{actor:user.id,target:z.uuid().parse(id),resource:resourceId});
}
export async function changeStatus(req: Request,id: string) {
  const user = await actor(["coordinator","responder"]);
  const { status } = await readBody(req, statusInput);
  await consume(user.id,"mutation");
  return command("wg_status_change",{actor:user.id,target:z.uuid().parse(id),desired:status});
}
