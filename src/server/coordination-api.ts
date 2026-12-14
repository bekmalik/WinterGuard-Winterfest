import { z } from "zod";
import type { MeResponse, Resource } from "../contracts";
import { confirmLink, simulationInput } from "../contracts/simulation";
import { actor, readBody } from "./http";
import { ApiError, databaseError } from "./errors";
import { incident, persisted } from "./workflow";
import { relationships, optimize } from "./intelligence/coordination";
import { trusted, consume, localDemo, rejectLocal, localRejections } from "./controls";
import { readAll } from "./read-all";
import { simulate } from "./intelligence/simulator";

const linkRow=z.object({id:z.uuid(),source_id:z.uuid(),target_id:z.uuid(),kind:z.enum(["duplicate","cascade"]),reasons:z.array(z.string()),created_at:z.string()});
function link(value:unknown) {
  const row=linkRow.parse(value);
  return {id:row.id,sourceId:row.source_id,targetId:row.target_id,kind:row.kind,reasons:row.reasons,confirmedAt:new Date(row.created_at).toISOString()};
}
export async function me():Promise<MeResponse> {
  const user=await actor(["citizen","coordinator","responder"]);
  if(user.role!=="responder") return {userId:user.id,role:user.role,resourceId:null};
  const r=await user.db.rpc("wg_my_resource");
  databaseError(r.error);
  return {userId:user.id,role:user.role,resourceId:r.data};
}
export async function intelligence() {
  const {db,id}=await actor(["coordinator"]);
  await consume(id,"intelligence");
  const [rows,team,links]=await Promise.all([
    readAll((from,to)=>db.from("incidents").select("*").not("status","in","(resolved,cancelled)").order("created_at").order("id").range(from,to)),
    readAll((from,to)=>db.from("resources").select("id,name,type,available,capabilities,latitude,longitude").order("id").range(from,to)),
    readAll((from,to)=>db.from("incident_links").select("*").order("id").range(from,to))
  ]);
  const queue=rows.map(r=>incident(persisted.parse(r)));
  const suggestions=relationships(queue);
  const rejected=localDemo()?localRejections():new Set<string>();
  const confirmedLinks=[];
  for(const row of links) {
    const item=link(row);
    if(row.decision==="rejected") rejected.add([item.sourceId,item.targetId,item.kind].join(":"));
    else confirmedLinks.push(item);
  }
  const visible=(s:{sourceId:string;targetId:string;kind:string})=>!rejected.has([s.sourceId,s.targetId,s.kind].join(":"));
  return {fusion:suggestions.fusion.filter(visible),cascades:suggestions.cascades.filter(visible),
    optimization:optimize(queue,team as Resource[]),confirmedLinks,queueTruncated:false};
}
export async function confirm(req:Request) {
  const user=await actor(["coordinator"]);
  const request=await readBody(req,confirmLink);
  await consume(user.id,"mutation");
  const rows=await user.db.from("incidents").select("*").in("id",[request.sourceId,request.targetId]);
  databaseError(rows.error);
  const pair=(rows.data??[]).map(row=>persisted.parse(row));
  const a=pair.find(i=>i.id===request.sourceId), b=pair.find(i=>i.id===request.targetId);
  if(!a || !b) throw new ApiError(404,"not_found","Incident unavailable.");
  const candidates=relationships(pair.map(incident));
  const suggestion=[...candidates.fusion,...candidates.cascades].find(p=>p.kind===request.kind && p.sourceId===a.id && p.targetId===b.id);
  if(!suggestion) throw new ApiError(409,"no_suggestion","The selected records do not meet the correlation rules.");
  const reject=request.decision==="rejected";
  if(localDemo()) {
    const key=[a.id,b.id,request.kind].join(":");
    if(reject) {
      const existing=await user.db.from("incident_links").select("id").eq("source_id",a.id).eq("target_id",b.id).eq("kind",request.kind).maybeSingle();
      databaseError(existing.error);
      if(existing.data) throw new ApiError(409,"conflict","Already confirmed.");
      rejectLocal(key,user.id);
      return {decision:"rejected"};
    }
    if(localRejections().has(key)) throw new ApiError(409,"conflict","Already rejected.");
  }
  const result=await trusted().rpc(reject?"wg_reject_link":"wg_confirm_link",{actor:user.id,source:a.id,target:b.id,relation:request.kind,evidence:suggestion.reasons,source_revision:a.revision,target_revision:b.revision}).single();
  databaseError(result.error);
  return reject?{decision:"rejected"}:{link:link(result.data)};
}
export async function simulation(req:Request) {
  const user=await actor(["coordinator"]);
  const input=await readBody(req,simulationInput);
  await consume(user.id,"simulate");
  const start=performance.now();
  const result=simulate(input);
  return {...result,elapsedMs:performance.now()-start};
}
