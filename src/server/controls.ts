import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicConfig } from "../lib/supabase/public-config";
import { ApiError, databaseError } from "./errors";
import type { Assessment } from "../contracts";

export function trusted() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new ApiError(503, "configuration_unavailable", "Server database access is unavailable.");
  return createClient(publicConfig().url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const localDemo = () => process.env.WINTERGUARD_LOCAL_DEMO === "1" && !process.env.VERCEL;
const limits = { parse: 8, submit: 12, simulate: 90, intelligence: 60, mutation: 60 };
let handle: import("node:sqlite").DatabaseSync | undefined;
function local() {
  if (!localDemo()) throw new Error("Local exercise database disabled");
  if (!handle) {
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");
    handle = new DatabaseSync(".winterguard-demo.sqlite");
    handle.exec(`PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS budgets(actor TEXT, bucket TEXT, minute INTEGER, hits INTEGER, PRIMARY KEY(actor,bucket));
      CREATE TABLE IF NOT EXISTS rejected(edge TEXT PRIMARY KEY, actor TEXT, at TEXT);
      CREATE TABLE IF NOT EXISTS scores(incident TEXT, at TEXT, assessment TEXT, PRIMARY KEY(incident,at));`);
  }
  return handle;
}
export function rememberScore(id:string, a:Assessment) {
  if (!localDemo()) return;
  // A local history failure must never turn an acknowledged cloud write into a failed report.
  try { local().prepare("INSERT OR IGNORE INTO scores VALUES(?,?,?)").run(id,a.assessedAt,JSON.stringify(a)); }
  catch { console.warn("Local assessment history unavailable."); }
}
export function priorScores(id:string): Assessment[] {
  return local().prepare("SELECT assessment FROM scores WHERE incident=? ORDER BY at DESC LIMIT 20").all(id).map(r=>JSON.parse(String(r.assessment)));
}
export function rejectLocal(edge:string, actor:string) {
  local().prepare("INSERT OR IGNORE INTO rejected VALUES(?,?,?)").run(edge,actor,new Date().toISOString());
}
export function localRejections() {
  return new Set(local().prepare("SELECT edge FROM rejected").all().map(r=>String(r.edge)));
}
export async function consume(actor: string, bucket: keyof typeof limits) {
  let ok: boolean;
  if (localDemo()) {
    const record=local().prepare(`INSERT INTO budgets VALUES(?,?,?,1)
      ON CONFLICT(actor,bucket) DO UPDATE SET hits=CASE WHEN minute<excluded.minute THEN 1 ELSE hits+1 END,
      minute=max(minute,excluded.minute) WHERE minute<excluded.minute OR hits<? RETURNING hits`)
      .get(actor,bucket,Math.floor(Date.now()/60000),limits[bucket]);
    ok = !!record;
  } else {
    const r=await trusted().rpc("wg_consume",{actor,action_name:bucket});
    databaseError(r.error);
    ok=r.data===true;
  }
  if (!ok) throw new ApiError(429,"rate_limited","Too many requests. Please retry in one minute.");
}
