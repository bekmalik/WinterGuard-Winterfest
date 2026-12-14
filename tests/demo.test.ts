import { expect, it } from "vitest";
import { chain, compare, review, samples } from "../src/components/demo/model";
it("uses the same eligible professional for all translated examples", () => {
  for (const text of samples) {
    const r = review(text, 2);
    expect(r.parsed).toMatchObject({ category: "vehicle_stranded", peopleCount: 3, injured: false });
    expect(r.teams.map((x) => x.type)).toEqual(["professional"]);
    expect(r.assessment.score).toBe(41);
  }
});
it("only shows cascade links between visible reports", () => {
  expect(chain(8, false).links).toHaveLength(0);
  expect([0, 1, 3, 8].map((h) => chain(h, true).links.length)).toEqual([0, 1, 2, 2]);
});
it("reproduces the two plans and responds to scarce resources", () => {
  const { recommended, nearest } = compare(12, 36);
  expect([recommended.urgentCovered, nearest.urgentCovered]).toEqual([7, 0]);
  expect(recommended.knownDistanceKm - nearest.knownDistanceKm).toBeCloseTo(5.74);
  expect(compare(12, 3).recommended.covered).toBeLessThan(36);
});
