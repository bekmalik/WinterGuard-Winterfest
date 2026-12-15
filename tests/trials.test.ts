import { afterAll, it, expect } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { simulationInput } from "../src/contracts/simulation";
import { simulate } from "../src/server/intelligence/simulator";
import { assess } from "../src/server/intelligence/risk";
import { distanceKm, eligible, planExercise } from "../src/server/intelligence/coordination";
import { settings } from "../src/components/demo/model";

// A seed identifies the whole input, including the location and age of each report.
function generate(seed: number) {
  let state = Math.imul(seed, 0x9e3779b1) >>> 0;
  function draw(n: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  }
  const scenario = settings[(seed - 1) % settings.length];
  const hours = 1 + draw(48);
  const temperatureC = -35 + draw(41);
  const windKph = draw(81);
  const warningPct = 3 + draw(28);
  const base = simulate(simulationInput.parse({
    scenario, hours, temperatureC, windKph, incidentCount: scenario === "blizzard" ? 5 : 3, outage: scenario === "blizzard",
  }));
  const position = () => ({latitude: 51.11 + draw(1001)/10000, longitude: 71.35 + draw(1601)/10000});
  const at = new Date(base.at);
  const incidents = Array.from({length: 24 + draw(73)}, (_, i) => {
    const original = base.incidents[draw(base.incidents.length)];
    const id = "case-" + i;
    const createdAt = new Date(at.getTime() - draw(hours * 60 + 1) * 60000).toISOString();
    const facts = {...original.facts!, urgentWarning: draw(100) < warningPct, injured: draw(100) < 10};
    const assessment = assess(original.category, facts, base.weather, createdAt, at, true);
    return {...original, ...position(), id, createdAt, facts, assessment, riskScore: assessment.score,
      riskReasons: assessment.reasons, urgentAdvice: null};
  });
  const crews = Array.from({length: 3 + draw(34)}, (_, i) => ({
    ...base.resources[draw(3)], ...position(), id: "crew-" + i, available: draw(100) >= 10,
  }));
  return {scenario, hours, temperatureC, windKph, warningPct, incidents, crews};
}

const rows = new Map<number, string>();
const totals = { vsNearest: 0, vsPriority: 0, tiedPriority: 0, longer: 0 };
const columns = "seed,scenario,hours,tempC,windKph,warningPct,reports,crews,available,urgent,nearestUrgent,nearestTotal,nearestKm,priorityUrgent,priorityTotal,priorityKm,wgUrgent,wgTotal,wgKm";
const seeds = Array.from({length: 1000}, (_, i) => i + 1);
it.each(seeds)("checks three strategies for synthetic seed %i", (seed) => {
  const {scenario, hours, temperatureC, windKph, warningPct, incidents, crews} = generate(seed);
  const {optimization: {recommended, nearest}, priorityFirst} = planExercise(incidents, crews);
  const plans = [nearest, priorityFirst(), recommended];
  const urgent = incidents.filter(i => i.assessment.priority === "urgent");
  const available = crews.filter(t => t.available).length;
  if (recommended.urgentCovered > nearest.urgentCovered) totals.vsNearest++;
  if (recommended.urgentCovered > plans[1].urgentCovered) totals.vsPriority++;
  if (recommended.urgentCovered === plans[1].urgentCovered) totals.tiedPriority++;
  if (recommended.knownDistanceKm > plans[1].knownDistanceKm) totals.longer++;
  for (const plan of plans) {
    const served = new Set(plan.pairs.map(p => p.incidentId));
    expect(served.size).toBe(plan.covered);
    expect(new Set(plan.pairs.map(p => p.resourceId)).size).toBe(plan.covered);
    expect(plan.urgentCovered).toBe(urgent.filter(i => served.has(i.id)).length);
    expect(plan.covered + plan.unassigned.length).toBe(incidents.length);
    expect(plan.covered).toBeLessThanOrEqual(available);
    let hundredths = 0;
    for (const pair of plan.pairs) {
      const i = incidents.find(i => i.id === pair.incidentId)!;
      const c = crews.find(c => c.id === pair.resourceId)!;
      if (!eligible(i, c)) throw new Error("Ineligible pair in seed " + seed);
      hundredths += Math.round(distanceKm(i, c)! * 100);
    }
    expect(plan.knownDistanceKm).toBe(hundredths / 100);
    expect(recommended.totalUtility).toBeGreaterThanOrEqual(plan.totalUtility);
  }
  rows.set(seed, [seed, scenario, hours, temperatureC, windKph, warningPct, incidents.length,
    crews.length, available, urgent.length, ...plans.flatMap(p=>[p.urgentCovered, p.covered, p.knownDistanceKm])].join(","));
});

afterAll(() => {
  if (rows.size !== seeds.length) return;
  expect(totals).toEqual({ vsNearest: 947, vsPriority: 191, tiedPriority: 809, longer: 129 });
  const csv = [columns, ...seeds.map(s => rows.get(s)), ""].join("\n");
  const target = "public/trials.csv";
  if (process.env.WG_WRITE_TRIALS === "1") writeFileSync(target, csv);
  expect(readFileSync(target, "utf8").replaceAll("\r\n","\n") === csv).toBe(true);
});
