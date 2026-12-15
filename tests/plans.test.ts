import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { compare, settings } from "../src/components/demo/model";
import { eligible } from "../src/server/intelligence/coordination";

it("compares three policies on the same 36 synthetic inputs", () => {
  const rows = [];
  for (const scenario of settings) {
    for (const hours of [12, 36]) {
      for (const count of [3, 12, 36]) {
        const { nearest, priority, recommended, incidents, team } = compare(hours, count, scenario);
        const plans = [nearest, priority, recommended];
        for (const plan of plans) {
          const ids = new Set(plan.pairs.map(p => p.incidentId));
          expect(ids.size).toBe(plan.covered);
          expect(new Set(plan.pairs.map(p => p.resourceId)).size).toBe(plan.covered);
          expect(plan.covered + plan.unassigned.length).toBe(96);
          expect(plan.urgentCovered).toBe(incidents.filter(i => ids.has(i.id) && i.assessment?.priority === "urgent").length);
          expect(plan.pairs.every(p => eligible(incidents.find(i => i.id === p.incidentId)!,
            team.find(t => t.id === p.resourceId)!))).toBe(true);
          expect(recommended.totalUtility).toBeGreaterThanOrEqual(plan.totalUtility);
        }
        rows.push([scenario, hours, count, incidents.filter(i => i.assessment?.priority === "urgent").length,
          ...plans.flatMap(p => [p.urgentCovered, p.covered, p.knownDistanceKm])].join(","));
      }
    }
  }
  expect(rows).toHaveLength(36);
  const header = "scenario,hours,crews,urgent,nearestUrgent,nearestTotal,nearestKm,priorityUrgent,priorityTotal,priorityKm,wgUrgent,wgTotal,wgKm";
  expect(readFileSync("public/plans.csv", "utf8").trim().split(/\r?\n/)).toEqual([header, ...rows]);
}, 60000);
