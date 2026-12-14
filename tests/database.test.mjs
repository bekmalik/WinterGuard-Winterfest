import { afterAll, beforeAll, expect, it } from "vitest";
import EmbeddedPostgres from "embedded-postgres";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { emptyFacts } from "../src/contracts";
import { assess } from "../src/server/intelligence/risk";
import { unavailable } from "../src/server/intelligence/weather";

const [citizen, stranger, coordinator, responder, volunteer] = Array.from({ length: 5 }, () => randomUUID());
const professionalId = randomUUID(), volunteerId = randomUUID();
let cluster, admin, databaseDir, stopWindows;
async function connection(role, uid) {
  const client = cluster.getPgClient();
  await client.connect();
  await client.query("set role " + role);
  if (uid) await client.query("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
  return client;
}
async function withClient(role, uid, work) {
  const client = await connection(role,uid);
  try { return await work(client); } finally { await client.end(); }
}
const rpc = (name, args) => withClient("service_role", null, async client => {
  const placeholders = args.map((_,i) => "$" + (i + 1)).join(",");
  const result = await client.query("select * from public." + name + "(" + placeholders + ")",args);
  return result.rows[0];
});
const visible = (uid, id, table="incidents") => withClient("authenticated",uid,async client =>
  (await client.query("select * from public."+table+" where "+(table==="incidents"?"id":"incident_id")+"=$1",[id])).rows);
const weather = unavailable(), confirmed = emptyFacts();
const at = new Date();
const recommendation = assess("vehicle_stranded",confirmed,weather,at.toISOString(),at);
const submission = () => ({clientRequestId:randomUUID(),description:"Synthetic stranded vehicle",category:"vehicle_stranded",latitude:null,longitude:null});
const submit = (body, uid=citizen) => rpc("wg_submit",[uid,body,confirmed,weather,recommendation]);
const change = (uid,id,status) => rpc("wg_status_change",[uid,id,status]);

beforeAll(async () => {
  const probe = createServer();
  await new Promise(resolve => probe.listen(0,"127.0.0.1",resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  databaseDir = await mkdtemp(join(tmpdir(),"winterguard-db-"));
  cluster = new EmbeddedPostgres({databaseDir,port,password:randomUUID(),
    persistent:false,autoRehydrateSymlinks:true,initdbFlags:["--no-sync","--locale=C","--encoding=UTF8"],postgresFlags:["-c","wal_level=logical"],onLog:()=>{}});
  await cluster.initialise();
  if (process.platform === "win32") {
    // pg_ctl starts PostgreSQL with a restricted Windows token.
    const { pg_ctl } = await import("@embedded-postgres/windows-x64");
    const run = (exe, args) => new Promise((resolve, reject) => {
      const child = spawn(exe,args,{stdio:"ignore",windowsHide:true});
      child.once("error",reject);
      child.once("exit",code => code === 0 ? resolve() : reject(Error("pg_ctl exited with "+code)));
    });
    await run(pg_ctl,["start","-D",databaseDir,"-w","-l",join(databaseDir,"server.log"),"-o","-p "+port+" -c wal_level=logical"]);
    stopWindows = () => run(pg_ctl,["stop","-D",databaseDir,"-m","fast","-w"]);
  } else { await cluster.start(); }
  admin = cluster.getPgClient(); await admin.connect();
  await admin.query(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated; create publication supabase_realtime;
  `);
  for (const file of ["202612090001_workflow.sql","202612090002_coordination.sql","202612140001_resilience.sql"]) await admin.query(await readFile("supabase/migrations/"+file,"utf8"));
  await admin.query("insert into auth.users select unnest($1::uuid[])",[[citizen,stranger,coordinator,responder,volunteer]]);
  await admin.query("update profiles set role='coordinator' where id=$1",[coordinator]);
  await admin.query("update profiles set role='responder' where id=any($1)",[[responder,volunteer]]);
  await admin.query("insert into resources(id,responder_id,name,type,capabilities) values ($1,$2,'Synthetic crew','professional',array['vehicle_stranded','heating_outage']),($3,$4,'Synthetic helper','volunteer',array['vehicle_stranded','heating_outage'])",
    [professionalId,responder,volunteerId,volunteer]);
},240000);
afterAll(async () => { await admin?.end();
  if (stopWindows) {
    await stopWindows();
    if (dirname(resolve(databaseDir)) === resolve(tmpdir())) await rm(databaseDir,{recursive:true,force:true});
  } else if (cluster) await cluster.stop(); },60000);

it("serializes repeated submissions and detects changed payloads",async () => {
  const body=submission();
  const [a,b]=await Promise.all([submit(body),submit(body)]);
  expect(a.id).toBe(b.id);
  expect(await visible(citizen,a.id,"reports")).toHaveLength(1);
  expect(await visible(citizen,a.id,"incident_events")).toHaveLength(1);
  await expect(submit({...body,description:"Different"})).rejects.toMatchObject({code:"WG409"});
  expect((await submit(body,stranger)).id).not.toBe(a.id);
});
it("protects private rows, bindings, privileges and Realtime publication",async () => {
  const i=await submit(submission());
  for (const table of ["incidents","incident_events","reports","weather_snapshots","assignments"]) expect(await visible(stranger,i.id,table)).toEqual([]);
  expect(await visible(responder,i.id)).toEqual([]);
  await expect(withClient("authenticated",citizen,c=>c.query("update profiles set role='coordinator' where id=$1",[citizen]))).rejects.toMatchObject({code:"42501"});
  await expect(withClient("authenticated",citizen,c=>c.query("select wg_assign($1,$2,$3)",[coordinator,i.id,professionalId]))).rejects.toMatchObject({code:"42501"});
  await expect(withClient("anon",null,c=>c.query("select * from incidents"))).rejects.toMatchObject({code:"42501"});
  expect((await admin.query("select tablename from pg_publication_tables where pubname='supabase_realtime'")).rows).toEqual([{tablename:"incidents"}]);
});
it("completes the cross-role workflow and arbitrates simultaneous assignments",async () => {
  const [a,b]=await Promise.all([submit(submission()),submit(submission())]);
  await expect(rpc("wg_assign",[citizen,a.id,professionalId])).rejects.toMatchObject({code:"42501"});
  await expect(rpc("wg_assign",[coordinator,a.id,professionalId])).rejects.toMatchObject({code:"WG409"});
  await change(coordinator,a.id,"under_review"); await change(coordinator,b.id,"under_review");
  const fresh=await rpc("wg_assess",[coordinator,a.id,2,confirmed,weather,recommendation]);
  expect(fresh.revision).toBe("3");
  await expect(rpc("wg_assess",[coordinator,a.id,2,confirmed,weather,recommendation])).rejects.toMatchObject({code:"WG409"});
  await expect(rpc("wg_assign",[coordinator,a.id,volunteerId])).rejects.toMatchObject({code:"WG409"});
  const results=await Promise.allSettled([a,b].map(i=>rpc("wg_assign",[coordinator,i.id,professionalId])));
  expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
  expect(results.find(r=>r.status==="rejected").reason.code).toBe("WG409");
  const winner=results.find(r=>r.status==="fulfilled").value;
  expect(winner.assigned_resource_id).toBe(professionalId);
  const id=winner.id;
  await expect(change(volunteer,id,"accepted")).rejects.toMatchObject({code:"WG404"});
  await expect(change(responder,id,"resolved")).rejects.toMatchObject({code:"WG409"});
  for(const status of ["accepted","in_progress","resolved"]) {
    await change(responder,id,status);
    for(const viewer of [citizen,coordinator,responder]) expect((await visible(viewer,id))[0].status).toBe(status);
  }
  await change(responder,id,"resolved");
  expect((await visible(citizen,id,"incident_events")).filter(e=>e.status==="resolved")).toHaveLength(1);
  expect((await admin.query("select available from resources where id=$1",[professionalId])).rows[0].available).toBe(true);
});

it("records a human-confirmed association once and preserves the original reports",async()=>{
  const a=await submit(submission()), b=await submit(submission());
  const args=[coordinator,a.id,b.id,"duplicate",["Matching confirmed observations"],a.revision,b.revision];
  const link=await rpc("wg_confirm_link",args);
  expect((await rpc("wg_confirm_link",args)).id).toBe(link.id);
  expect(await visible(citizen,a.id,"reports")).toHaveLength(1);
  expect(await visible(citizen,b.id,"reports")).toHaveLength(1);
  expect((await withClient("authenticated",citizen,c=>c.query("select * from incident_links"))).rows).toEqual([]);
  await expect(rpc("wg_confirm_link",[citizen,...args.slice(1)])).rejects.toMatchObject({code:"42501"});
});
it("withdraws a volunteer from a reassessed hazard and limits own-unit lookup",async()=>{
  await admin.query("update resources set capabilities=array['shelter'] where id=$1",[volunteerId]);
  const facts={...confirmed,urgentWarning:false,injured:false,coldExposure:false};
  const low=assess("heating_outage",facts,weather,at.toISOString(),at);
  const i=await rpc("wg_submit",[citizen,{...submission(),category:"heating_outage"},facts,weather,low]);
  await change(coordinator,i.id,"under_review");
  const assigned=await rpc("wg_assign",[coordinator,i.id,volunteerId]);
  expect(assigned.assigned_resource_id).toBe(volunteerId);
  const hazard={...facts,urgentWarning:true};
  const next=await rpc("wg_assess",[coordinator,i.id,assigned.revision,hazard,weather,assess("heating_outage",hazard,weather,at.toISOString(),at)]);
  expect(next).toMatchObject({status:"under_review",responder_id:null,assigned_resource_id:null});
  expect(await visible(volunteer,i.id)).toEqual([]);
  for(const [uid,expected] of [[citizen,null],[responder,professionalId],[volunteer,volunteerId]]) {
    const result=await withClient("authenticated",uid,c=>c.query("select wg_my_resource() as id"));
    expect(result.rows[0].id).toBe(expected);
  }
});

it("shares an atomic per-user budget across concurrent sessions",async()=>{
  // Pin the window in this disposable cluster so concurrent clients can cross a minute boundary.
  await admin.query("insert into wg_budgets values ($1,'parse',now()+interval '1 day',1)",[citizen]);
  const calls=await Promise.all(Array.from({length:12},()=>rpc("wg_consume",[citizen,"parse"])));
  expect(calls.filter(r=>r.wg_consume)).toHaveLength(7);
  await admin.query("update wg_budgets set window_start=now()-interval '2 minutes' where actor_id=$1",[citizen]);
  expect((await rpc("wg_consume",[citizen,"parse"])).wg_consume).toBe(true);
  expect((await rpc("wg_consume",[stranger,"parse"])).wg_consume).toBe(true);
  await expect(withClient("authenticated",citizen,c=>c.query("select wg_consume($1,'parse')",[citizen]))).rejects.toMatchObject({code:"42501"});
  await expect(rpc("wg_consume",[citizen,"unknown"])).rejects.toMatchObject({code:"42501"});
});
it("keeps historical reasons coordinator-only and rejects conflicting decisions", async()=>{
  const a=await submit(submission()), b=await submit(submission());
  const updated=await rpc("wg_assess",[coordinator,a.id,a.revision,confirmed,weather,{...recommendation,reasons:["New explanation"]}]);
  const history=uid=>withClient("authenticated",uid,async c=>(await c.query("select assessment from assessment_history where incident_id=$1 order by revision",[a.id])).rows);
  expect(await history(citizen)).toEqual([]);
  expect(await history(coordinator)).toEqual([{assessment:recommendation},{assessment:updated.assessment}]);
  const args=[coordinator,a.id,b.id,"duplicate",["Nearby"],updated.revision,b.revision];
  await expect(rpc("wg_reject_link",[citizen,...args.slice(1)])).rejects.toMatchObject({code:"42501"});
  const rejected=await rpc("wg_reject_link",args);
  expect(rejected.decision).toBe("rejected");
  expect((await rpc("wg_reject_link",args)).id).toBe(rejected.id);
  await expect(rpc("wg_confirm_link",args)).rejects.toMatchObject({code:"WG409"});
  expect((await visible(citizen,a.id,"incident_events")).filter(e=>e.kind==="duplicate_rejected")).toHaveLength(1);
});
