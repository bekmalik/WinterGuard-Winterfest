import { expect, it } from "vitest";
import { simulationInput } from "../src/contracts/simulation";
import { simulate } from "../src/server/intelligence/simulator";
import { eligible, optimize, relationships } from "../src/server/intelligence/coordination";
import { emptyFacts, type Incident } from "../src/contracts";

it("links plausible nearby observations while retaining the original submissions",()=>{
  const {incidents}=simulate(simulationInput.parse({incidentCount:6}));
  const links=relationships(incidents);
  expect(links.cascades.some(x=>x.sourceId===incidents[0].id && x.targetId===incidents[1].id)).toBe(true);
  expect(links.fusion.length).toBeGreaterThan(0);
  expect(relationships(incidents.map(i=>({...i,longitude:null}))).fusion).toEqual([]);
  expect(relationships([incidents[0],{...incidents[1],createdAt:"2026-03-01T00:00:00Z"}]).cascades).toEqual([]);
});
it("compares priority-aware matching with the nearest eligible resource",()=>{
  const {incidents,resources}=simulate(simulationInput.parse({}));
  const near={...incidents[0],category:"cold_exposure" as const,latitude:resources[0].latitude!,longitude:resources[0].longitude!,riskScore:5};
  const urgent:Incident={...near,id:incidents[1].id,latitude:52,riskScore:60,assessment:{...near.assessment!,priority:"urgent"}};
  const result=optimize([near,urgent],[resources[0]]);
  expect(result.recommended.pairs[0].incidentId).toBe(urgent.id);
  expect(result.nearest.pairs[0].incidentId).toBe(near.id);
  expect(result.recommended.totalUtility).toBeGreaterThan(result.nearest.totalUtility);
});
it("restricts volunteers to confirmed, low-hazard shelter support",()=>{
  const {incidents,resources}=simulate(simulationInput.parse({temperatureC:5}));
  const helper=resources[2], i=incidents[1];
  expect(eligible(i,helper)).toBe(true);
  expect(eligible({...i,facts:emptyFacts()},helper)).toBe(false);
  expect(eligible({...i,facts:{...i.facts!,injured:true}},helper)).toBe(false);
  expect(eligible({...i,category:"power_outage"},{...helper,capabilities:["electrical","shelter"]})).toBe(false);
});
it("runs isolated, repeatable scenarios using the operational assessment rules",()=>{
  const baseline=simulationInput.parse({});
  const a=simulate(baseline);
  const b=simulate({...baseline,hours:4,temperatureC:-40,outage:false,unavailableResourceIds:[a.resources[0].id]});
  expect(a).toEqual(simulate(baseline));
  expect(b.resources[0].available).toBe(false);
  expect(b.incidents.some(i=>i.category==="power_outage")).toBe(false);
  expect(b.incidents[0].assessment?.provenance).toMatchObject({facts:"synthetic",weather:"simulated",ruleset:"winter-demo/2"});
  expect(b.incidents[0].riskReasons.some(s=>s.includes("Waiting"))).toBe(true);
});
