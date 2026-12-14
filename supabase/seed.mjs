import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: service, WINTERGUARD_DEMO_PASSWORD: password } = process.env;
if (!url || !anon || !service || !password || password.length < 12) throw Error("Set the project URL, both Supabase keys and a demo password of at least 12 characters.");
const admin = createClient(url, service, {auth:{persistSession:false,autoRefreshToken:false}});
const people = {};
function checked(result) { if (result.error) throw new Error(result.error.message); return result.data; }
for (const name of ["citizen","coordinator","responder","volunteer"]) {
  const email = name + "@winterguard.example";
  const existing = createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
  let user = (await existing.auth.signInWithPassword({email,password})).data.user;
  if (!user) user = checked(await admin.auth.admin.createUser({email,password,email_confirm:true})).user;
  const role = name === "volunteer" ? "responder" : name;
  checked(await admin.from("profiles").update({role}).eq("id",user.id).select("id").single());
  people[name] = user.id;
}
for (const [name,type,capabilities] of [
  ["responder","professional",["vehicle_stranded","heating_outage","power_outage","blocked_road","cold_exposure","other","tow","heating","electrical","snow_clearing","medical","general_support"]],
  ["volunteer","volunteer",["heating_outage","shelter"]],
]) {
  checked(await admin.from("resources").upsert({responder_id:people[name],name:"Demo " + type,type,capabilities,latitude:51.16,longitude:71.43}, {onConflict:"responder_id",ignoreDuplicates:true}));
}
const jar = new Map();
const client = createServerClient(url,anon,{cookies:{getAll:()=>Array.from(jar,([name,value])=>({name,value})),setAll:values=>values.forEach(c=>jar.set(c.name,c.value))}});
checked(await client.auth.signInWithPassword({email:"citizen@winterguard.example",password}));
const base = process.env.WINTERGUARD_APP_URL || "http://localhost:3000";
const result = await fetch(new URL("/api/reports",base),{method:"POST",headers:{"content-type":"application/json",cookie:Array.from(jar,([k,v])=>k+"="+v).join("; ")},
  body:JSON.stringify({clientRequestId:"0caaa761-890f-4fc0-a8da-797efe0f9389",category:"heating_outage",description:"Synthetic exercise: two adults report a heating outage at the demo community hall.",latitude:51.16,longitude:71.43,
    factsConfirmed:true,facts:{peopleCount:2,heatingAvailable:false,childPresent:false,vulnerablePresent:null,injured:false,urgentWarning:false,isolated:null,coldExposure:false,details:[]}})});
if (!result.ok) throw Error("Demo report submission failed with HTTP "+result.status);
console.log("Synthetic demo accounts, resources and report ready:", (await result.json()).incident.id);
