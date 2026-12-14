import {expect,it,vi} from "vitest";
import {emptyFacts, type Incident} from "../src/contracts";
import {simulationInput} from "../src/contracts/simulation";
import {simulate} from "../src/server/intelligence/simulator";
import {assess} from "../src/server/intelligence/risk";
import {weatherAt,unavailable} from "../src/server/intelligence/weather";
import {eligible, matching, optimize, relationships} from "../src/server/intelligence/coordination";
import {sortByPriority} from "../src/components/command/IncidentQueue";
import {endpoint} from "../src/server/http";
vi.mock("server-only",()=>({}));

const start="2026-01-02T00:00:00Z";
const testRisk=(hours:number,t:number)=>assess("heating_outage",emptyFacts(),{...unavailable(),source:"simulated",temperatureC:t},start,new Date(Date.parse(start)+hours*3600000));
it("increases the wait beyond five hours, handles boundaries and keeps urgency ahead of numeric score",()=>{
  expect(testRisk(6,4).score).toBeGreaterThan(testRisk(5,4).score);
  expect(testRisk(0,0).score).toBeGreaterThan(testRisk(0,.1).score);
  expect(testRisk(0,-15).score).toBeGreaterThan(testRisk(0,-14.99).score);
  expect(testRisk(6,4).reviewReasons?.join()).toContain("Extended");
  expect(testRisk(0,1).completeness).toBeLessThan(100);
  for(let hour=1;hour<120;hour++)expect(testRisk(hour,-20).score).toBeGreaterThanOrEqual(testRisk(hour-1,-20).score);
  const [a,b]=simulate(simulationInput.parse({})).incidents;
  const warning=assess("other",{...emptyFacts(),urgentWarning:true},unavailable(),start,new Date(start));
  expect(sortByPriority({...a,assessment:warning,riskScore:25},{...b,riskScore:65,assessment:{...warning,priority:"high"}})).toBeLessThan(0);
});
it("rejects inconsistent weather units and implausible observations",async()=>{
  const time=Date.parse(start);
  const bad=vi.fn(async()=>Response.json({current_units:{wind_speed_10m:"mph"},current:{time:time/1000,temperature_2m:-3,apparent_temperature:-8,wind_speed_10m:10,snowfall:1,weather_code:1}}));
  expect((await weatherAt(42,44,undefined,bad,time)).source).toBe("unavailable");
  expect(String(bad.mock.calls[0]?.at(0))).toContain("wind_speed_unit=kmh");
});
it("uses maximum total weight even when a greedy choice wastes the only compatible crew",()=>{
  const grid=[[9,8],[8,0]];
  const pairs=matching(2,2,(i,j)=>grid[i][j]?{incidentId:String(i),resourceId:String(j),utility:grid[i][j],distanceKm:null}:null);
  expect(pairs.reduce((s,p)=>s+p.utility,0)).toBe(16);
});
it("measures a deterministic comparison beyond both original caps",()=>{
  const {incidents,resources}=simulate(simulationInput.parse({scenario:"blizzard",incidentCount:96,hours:12}));
  const team=Array.from({length:36},(_,n)=>({...resources[n%3],id:"team-"+n,latitude:51.16+n*.003}));
  const begin=performance.now();
  const r=optimize(incidents,team);
  console.log("MATCH", JSON.stringify({ms:performance.now()-begin,plans:[r.recommended,r.nearest].map(({covered,urgentCovered,totalUtility,knownDistanceKm,unassigned})=>({covered,urgentCovered,totalUtility,knownDistanceKm,unassigned:unassigned.length}))}));
  expect(r.consideredIncidents).toBe(96);
  expect(r.consideredResources).toBeGreaterThan(10);
  expect(r.recommended.totalUtility).toBeGreaterThanOrEqual(r.nearest.totalUtility);
  expect(new Set(r.recommended.pairs.map(p=>p.resourceId)).size).toBe(r.recommended.covered);
  for(const p of r.recommended.pairs)expect(eligible(incidents.find(i=>i.id===p.incidentId)!,team.find(t=>t.id===p.resourceId)!)).toBe(true);
});
it("links cross-language landmarks and rejects unrelated buildings or generic outages",()=>{
  const [a]=simulate(simulationInput.parse({})).incidents;
  const compare=(x:string,y:string)=>relationships([{...a,description:x},{...a,id:"b",description:y}] as Incident[]).fusion;
  expect(compare("School 17","Мектеп 17")).toHaveLength(1);
  expect(compare("Школа 17","School 18")).toHaveLength(0);
  expect(compare("No heat","No heat")).toHaveLength(0);
});
it("rejects cross-site writes without an Origin header",async()=>{
  const work=vi.fn();
  const response=await endpoint(new Request("https://example.test/api/reports",{method:"POST",headers:{"sec-fetch-site":"cross-site"}}),work);
  expect(response.status).toBe(403);
  expect(work).not.toHaveBeenCalled();
});
