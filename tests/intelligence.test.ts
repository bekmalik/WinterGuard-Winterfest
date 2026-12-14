import { describe, expect, it, vi } from "vitest";
import { emptyFacts, reportInput } from "../src/contracts";
import { assess } from "../src/server/intelligence/risk";
import { unavailable, weatherAt } from "../src/server/intelligence/weather";
import { parseReport, validateExtraction } from "../src/server/intelligence/parser";

const start = "2026-01-01T00:00:00.000Z";
const facts = emptyFacts();
describe("winter recommendations", () => {
  it("retains unknowns and forces review for an explicit warning at any score", () => {
    const result = assess("other", { ...facts, urgentWarning: true }, unavailable(), start, new Date(start));
    expect(result).toMatchObject({ priority: "urgent", score: 25, needsReview: true, provenance: { weather: "unavailable" } });
    expect(result.missingFields).toContain("heatingAvailable");
  });
  it("explains the score and changes with confirmed facts, wind, cold and waiting", () => {
    const result = assess("heating_outage", { ...facts, heatingAvailable: false }, { ...unavailable(), source: "simulated", temperatureC: -20, windKph: 45 }, start, new Date("2026-01-01T02:00:00Z"), true);
    expect(result.score).toBe(46);
    expect(result.provenance.facts).toBe("synthetic");
    expect(result.reasons.map(s => Number(s.match(/\(\+(\d+)\)/)?.[1])).reduce((a,b) => a+b)).toBe(result.score);
  });
});
describe("provider boundaries", () => {
  it("rejects malformed extraction, keeps nulls and removes ungrounded excerpts", () => {
    const data = { ...facts, category: "other", missingFields: [], details: ["No heat","invented"] };
    expect(validateExtraction(data,"No heat")).toMatchObject({ details: ["No heat"], heatingAvailable: null });
    expect(() => validateExtraction({ ...data, injured: "yes" },"")).toThrow();
    expect(() => validateExtraction({ ...data, category: "invalid" },"")).toThrow();
  });
  it("offers manual reporting when AI is unavailable", async () => {
    await expect(parseReport("Synthetic report", "")).rejects.toMatchObject({ status:503, code:"parser_unavailable" });
    expect(reportInput.safeParse({ role:"coordinator" }).success).toBe(false);
  });
  it("bounds freshness, caches successes and degrades on provider failure",async () => {
    const now = Date.parse(start);
    const fetcher = vi.fn(async () => Response.json({current:{time:now/1000,temperature_2m:-4,apparent_temperature:-6,wind_speed_10m:10,snowfall:0,weather_code:1}}));
    const fail = vi.fn(async () => { throw Error("timeout"); });
    const live = await weatherAt(1,2,undefined,fetcher,now);
    expect(live.source).toBe("live");
    expect((await weatherAt(1,2,undefined,fail,now+100)).source).toBe("live");
    expect(fail).not.toHaveBeenCalled();
    expect((await weatherAt(1,2,live,fail,now+3600000)).source).toBe("stale");
    expect((await weatherAt(1,2,live,fail,now+7*3600000)).source).toBe("unavailable");
    expect((await weatherAt(null,null,live,fail,now)).source).toBe("unavailable");
  });
});

it("keeps missing manual facts explicitly unknown in the assessment provenance", () => {
  const result = assess("other", emptyFacts(), unavailable(), start, new Date(start), "unknown");
  expect(result.provenance.facts).toBe("unknown");
  expect(result.missingFields).toContain("urgentWarning");
});
