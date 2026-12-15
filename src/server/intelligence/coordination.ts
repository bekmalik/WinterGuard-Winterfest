import { skills } from "../../contracts/capabilities";
import type { Category, Incident, Resource } from "../../contracts";

type Point = { latitude?: number | null; longitude?: number | null };
export function distanceKm(a: Point, b: Point) {
  if (a.latitude == null || a.longitude == null || b.latitude == null || b.longitude == null) return null;
  const rad = Math.PI / 180;
  const k = Math.sin((a.latitude-b.latitude)*rad/2)**2 + Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((a.longitude-b.longitude)*rad/2)**2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(k,1)));
}
export const correlationRules = {
  fusionKm: 1, fusionHours: 2, cascadeKm: 8, cascadeHours: 8, similarity: 0.4,
  graph: { power_outage: ["heating_outage"], heating_outage: ["cold_exposure"], blocked_road: ["vehicle_stranded"], vehicle_stranded: ["cold_exposure"] } as Partial<Record<Category,Category[]>>,
};
export interface Suggestion { sourceId:string; targetId:string; kind:"duplicate"|"cascade"; reasons:string[]; distanceKm:number; hours:number }
const aliases: Record<string,string> = {
  школа:"school",школы:"school",мектеп:"school",мектепте:"school", вокзал:"station",станция:"station",бекет:"station",
  рынок:"market",базар:"market", аурухана:"hospital",больница:"hospital",мост:"bridge",көпір:"bridge",
  отопление:"heating",отопления:"heating",жылу:"heating",электричество:"power",электр:"power",света:"power",
  машина:"vehicle",car:"vehicle",көлік:"vehicle", застряла:"stuck",тұрып:"stuck", қар:"snow",снег:"snow",
  дом:"house",үй:"house",подъезд:"entrance",кіреберіс:"entrance",улица:"street",көшесі:"street",
};
const noise=new Set(["the","and","near","нет","жоқ","рядом","при","with","has","are","for","мен","жанында"]);
function tokens(s:string) {
  return new Set((s.normalize("NFKC").toLowerCase().match(/[\p{L}]{3,}|\d+/gu)??[])
    .filter(v=>!noise.has(v)).map(v=>aliases[v]??v));
}
function similarity(a:Incident,b:Incident){
  const x=tokens(a.description),y=tokens(b.description);
  const same=[...x].filter(v=>y.has(v));
  const numbers=(set:Set<string>)=>[...set].filter(v=>/^\d+$/.test(v));
  const differentNumbers=numbers(x).length && numbers(y).length && !numbers(x).some(v=>y.has(v));
  const fraction=same.length/Math.max(1,new Set([...x,...y]).size);
  const sharedDetail=a.facts?.details.some(s=>s.length>=8 && b.facts?.details.includes(s));
  const anchor=same.some(v=>!["heating","power","vehicle","stuck","snow","cold","outage","working","heat","electricity"].includes(v));
  return {fraction,sharedDetail, plausible:!differentNumbers && (sharedDetail || (same.length>=2 && anchor))};
}
export function relationships(incidents: Incident[], rules=correlationRules) {
  const queue=[...incidents].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
  const fusion: Suggestion[]=[], cascades: Suggestion[]=[];
  for(let n=0;n<queue.length;n++) {
    const a=queue[n];
    for(let j=n+1;j<queue.length;j++) {
      const b=queue[j];
      const hours=(Date.parse(b.createdAt)-Date.parse(a.createdAt))/3600000;
      if(hours>Math.max(rules.fusionHours,rules.cascadeHours)) break;
      if(a.category!==b.category && !rules.graph[a.category]?.includes(b.category)) continue;
      const km=distanceKm(a,b);
      if(km===null) continue;
      const pair={sourceId:a.id,targetId:b.id,distanceKm:Math.round(km*100)/100,hours:Math.round(hours*100)/100};
      if(a.category===b.category && km<=rules.fusionKm && hours<=rules.fusionHours) {
        const evidence=similarity(a,b);
        if(evidence.plausible && (evidence.sharedDetail || evidence.fraction>=rules.similarity)) fusion.push({...pair,kind:"duplicate",reasons:["Same category, nearby location and report time.",evidence.sharedDetail?"Matching confirmed factual detail.":"Shared terms or landmarks across descriptions."]});
      }
      if(km<=rules.cascadeKm && hours<=rules.cascadeHours && rules.graph[a.category]?.includes(b.category)) {
        cascades.push({...pair,kind:"cascade",reasons:[a.category+" preceded "+b.category+" nearby.","Possible association for coordinator review."]});
      }
    }
  }
  return {fusion,cascades};
}
export function eligible(i: Incident,r: Resource) {
  const match=[i.category,...skills[i.category]].some(skill=>r.capabilities.includes(skill));
  if(i.status!=="under_review" || i.assignedResourceId || !r.available || !match) return false;
  return r.type==="professional" || (r.capabilities.includes("shelter") && i.category==="heating_outage" && i.facts?.urgentWarning===false && i.facts.injured===false && i.facts.coldExposure===false &&
    (i.assessment?.priority==="low" || i.assessment?.priority==="moderate"));
}
const priorityRank={low:0,moderate:1,high:2,urgent:3};
function weight(i: Incident) {
  return 1000 + 1000*priorityRank[i.assessment?.priority ?? "low"] + (i.riskScore ?? 0)*5 +
    Math.min(240, i.assessment?.waitingHours ?? 0);
}
interface Pair { incidentId:string; resourceId:string; distanceKm:number|null; utility:number }
function summarize(pairs:Pair[], queue: Incident[]) {
  const ids=new Set(pairs.map(p=>p.incidentId));
  return { pairs, covered:pairs.length, totalUtility:pairs.reduce((sum,p)=>sum+p.utility,0),
    urgentCovered:queue.filter(i=>ids.has(i.id) && i.assessment?.priority==="urgent").length,
    unassigned:queue.filter(i=>!ids.has(i.id)).map(i=>i.id),
    knownDistanceKm:Math.round(pairs.reduce((sum,p)=>sum+(p.distanceKm??0),0)*100)/100, unknownDistances:pairs.filter(p=>p.distanceKm===null).length };
}

// Rectangular Hungarian assignment, O(min(n,m)^2 * max(n,m)). A zero-weight
// placeholder leaves either endpoint unmatched. Only positive, eligible edges are returned.
export function matching(rows:number,cols:number,edge:(i:number,j:number)=>Pair|null) {
  const u=new Float64Array(rows+1), v=new Float64Array(cols+1);
  const p=new Int32Array(cols+1), via=new Int32Array(cols+1);
  for(let row=1;row<=rows;row++){
    p[0]=row;
    const slack=new Float64Array(cols+1).fill(Infinity), seen=new Uint8Array(cols+1);
    let j=0;
    do{
      seen[j]=1;
      const i=p[j];
      let delta=Infinity,next=0;
      for(let k=1;k<=cols;k++)if(!seen[k]){
        const cost=-(edge(i-1,k-1)?.utility ?? 0)-u[i]-v[k];
        if(cost<slack[k]) {slack[k]=cost; via[k]=j;}
        if(slack[k]<delta){delta=slack[k];next=k;}
      }
      for(let k=0;k<=cols;k++){
        if(seen[k]){u[p[k]]+=delta;v[k]-=delta;}
        else slack[k]-=delta;
      }
      j=next;
    }while(p[j]);
    do { const prev=via[j]; p[j]=p[prev]; j=prev; } while(j);
  }
  const pairs:Pair[]=[];
  for(let j=1;j<=cols;j++) if(p[j]){
    const pair=edge(p[j]-1,j-1);
    if(pair) pairs.push(pair);
  }
  return pairs;
}

export function optimize(incidents: Incident[], resources: Resource[]) {
  return planExercise(incidents,resources).optimization;
}

// Reuse exactly the same queue, eligible edges and utility calculation in the
// public comparison. Keep the extra baseline out of the workspace API.
export function planExercise(incidents: Incident[], resources: Resource[]) {
  const queue=incidents.filter(i=>i.status==="under_review").sort((a,b)=>weight(b)-weight(a)||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
  const team=resources.filter(r=>r.available && queue.some(i=>eligible(i,r)));
  const choices=queue.map(i=>team.map(r=>{
    if(!eligible(i,r)) return null;
    const km=distanceKm(i,r);
    return {incidentId:i.id,resourceId:r.id,distanceKm:km===null?null:Math.round(km*100)/100,utility:weight(i)-Math.min(km===null?500:Math.round(km),500)};
  }));
  const pairs=queue.length<=team.length ? matching(queue.length,team.length,(i,j)=>choices[i][j])
    : matching(team.length,queue.length,(i,j)=>choices[j][i]);
  const nearest:Pair[]=[], assigned=new Set<string>(),busy=new Set<string>();
  const edges=choices.flat().filter((p):p is Pair=>p!==null).sort((a,b)=>(a.distanceKm??Infinity)-(b.distanceKm??Infinity)||a.incidentId.localeCompare(b.incidentId)||a.resourceId.localeCompare(b.resourceId));
  for(const p of edges) if(!assigned.has(p.incidentId) && !busy.has(p.resourceId)) { nearest.push(p); assigned.add(p.incidentId); busy.add(p.resourceId); }
  const optimization={ recommended:summarize(pairs,queue),nearest:summarize(nearest,queue),consideredIncidents:queue.length,consideredResources:team.length,
    omittedIncidents:0,omittedResources:0 };
  function priorityFirst() {
    const taken=new Set<string>();
    const selected:Pair[]=[];
    for(const row of choices) {
      let best:Pair|null=null;
      for(const candidate of row) {
        if(!candidate || taken.has(candidate.resourceId)) continue;
        const delta=(candidate.distanceKm??Infinity)-(best?.distanceKm??Infinity);
        if(!best || delta<0 || (!delta && candidate.resourceId.localeCompare(best.resourceId)<0)) best=candidate;
      }
      if(best) {
        selected.push(best);
        taken.add(best.resourceId);
      }
    }
    return summarize(selected,queue);
  }
  return {optimization,priorityFirst};
}
