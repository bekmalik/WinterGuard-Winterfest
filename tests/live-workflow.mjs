// Run against a seeded demonstration project with the Next.js server running.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key, WINTERGUARD_DEMO_PASSWORD: password } = process.env;
const base = process.env.WINTERGUARD_APP_URL || "http://localhost:3000";
if (!url || !key || !password) throw Error("Configure the seeded demo project in .env.local.");
async function login(name) {
  const jar = new Map();
  const db = createServerClient(url,key,{cookies:{getAll:()=>Array.from(jar,([name,value])=>({name,value})),setAll:values=>values.forEach(v=>jar.set(v.name,v.value))}});
  const sign = await db.auth.signInWithPassword({email:name+"@winterguard.example",password});
  if (sign.error) throw sign.error;
  await db.realtime.setAuth(sign.data.session.access_token);
  async function api(path, method="GET", body) {
    const res=await fetch(new URL("/api/"+path,base),{method,headers:{"content-type":"application/json",cookie:Array.from(jar,([k,v])=>k+"="+v).join("; ")},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:res.status,data:await res.json()};
  }
  return {db,api};
}
const [citizen,coordinator,responder,outsider] = await Promise.all(["citizen","coordinator","responder","volunteer"].map(login));
const report={clientRequestId:randomUUID(),category:"vehicle_stranded",description:"Synthetic end-to-end exercise",latitude:null,longitude:null};
try {
  const submitted=await citizen.api("reports","POST",report);
  assert.equal(submitted.status,201,JSON.stringify(submitted.data));
  const id=submitted.data.incident.id, path="incidents/"+id;
  assert.equal((await citizen.api("reports","POST",report)).data.incident.id,id);
  assert.equal((await outsider.api(path)).status,404);
  assert.equal((await citizen.api("resources")).status,403);
  assert.equal((await coordinator.api(path+"/assess","POST")).data.incident.weather.source,"unavailable");
  assert.equal((await coordinator.api(path+"/status","PATCH",{status:"under_review"})).status,200);
  const crew=(await coordinator.api("resources")).data.resources.find(r=>r.name==="Demo professional" && r.available);
  assert.ok(crew,"Seed an available Demo professional before running the workflow.");
  assert.equal((await coordinator.api(path+"/assign","POST",{resourceId:crew.id})).status,200);
  const seen=new Set();
  const observed=new Map();
  const subscriptionStates=new Map();
  const viewers=[citizen,coordinator,responder];
  await Promise.all(viewers.map(({db},i)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error("Realtime subscription timed out for viewer "+i+"; last state: "+subscriptionStates.get(i))),30000);
    db.channel("wg-live-"+id+"-"+i).on("postgres_changes",{event:"UPDATE",schema:"public",table:"incidents",filter:"id=eq."+id},change=>{
      observed.set(i,change.new.status);
      if(change.new.status==="resolved") seen.add(i);
    }).subscribe(state=>{
      subscriptionStates.set(i,state);
      if(state==="SUBSCRIBED"){clearTimeout(timer);resolve();}
      if(state==="CHANNEL_ERROR" || state==="TIMED_OUT"){clearTimeout(timer);reject(Error(state));}
    });
  })));
  for(const status of ["accepted","in_progress","resolved"]) assert.equal((await responder.api(path+"/status","PATCH",{status})).data.incident.status,status);
  for(let i=0;i<120 && seen.size<3;i++) await new Promise(resolve=>setTimeout(resolve,250));
  assert.equal(seen.size,3,"Missing resolution events; received="+JSON.stringify([...observed])+"; channel states="+JSON.stringify([...subscriptionStates]));
  assert.equal((await outsider.api(path)).status,404);
  assert.ok((await citizen.api(path)).data.events.some(e=>e.status==="resolved"));
  console.log("Verified persisted report, cross-role lifecycle, isolation and three live subscriptions.",id);
} finally {
  await Promise.all([citizen,coordinator,responder,outsider].map(({db})=>db.removeAllChannels()));
}
