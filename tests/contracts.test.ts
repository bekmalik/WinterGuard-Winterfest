import { expect, it } from "vitest";
import { emptyFacts, reportInput } from "../src/contracts";

const report = { category: "other", clientRequestId: "3b7d7a55-63da-4db8-bdb7-93943fd06566", description: "Synthetic example", latitude: null, longitude: null };
it("accepts the original manual submission contract", () => expect(reportInput.safeParse(report).success).toBe(true));
it("requires paired coordinates and confirmation of parsed facts", () => {
  expect(reportInput.safeParse({ ...report, latitude: 0 }).success).toBe(false);
  expect(reportInput.safeParse({ ...report, facts: emptyFacts() }).success).toBe(false);
  expect(reportInput.safeParse({ ...report, facts: emptyFacts(), factsConfirmed: true }).success).toBe(true);
});
