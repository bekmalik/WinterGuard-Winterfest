import { emptyFacts, type Assessment, type Facts, type Incident, type IncidentCategory, type ParsedReport, type WeatherContext } from "../types";

/**
 * ILLUSTRATIVE ONLY. A transparent stand-in for the backend risk rules so the
 * demo adapter and simulator have something to show. It is not validated and
 * does not measure medical risk. With NEXT_PUBLIC_WG_DATA_SOURCE=api the
 * backend's scores and reasons are shown instead.
 */
const BASE: Record<IncidentCategory, number> = {
  cold_exposure: 45,
  heating_outage: 30,
  vehicle_stranded: 30,
  power_outage: 22,
  blocked_road: 15,
  other: 8,
};

const URGENT = /(unconscious|not breathing|unresponsive|frostbite|hypotherm|faint|seizure|bleeding)/i;
const VULNERABLE = /(child|baby|infant|toddler|kid|elderly|pregnan|disab|\d+\s*year old)/i;
const CONFUSED = /(confused|shivering|disoriented)/i;

export interface RiskResult {
  riskScore: number | null;
  riskReasons: string[];
  needsReview: boolean;
  assessment: Assessment;
}

export const ILLUSTRATIVE_RULESET = "frontend-illustrative-0.1";

export function illustrativeRisk(
  inc: Pick<Incident, "category" | "description" | "latitude" | "createdAt" | "facts">,
  weather: WeatherContext | null,
  now = Date.now(),
): RiskResult {
  const reasons: string[] = [];
  let score = BASE[inc.category];
  reasons.push(`Category baseline: ${inc.category.replace("_", " ")} (+${score})`);
  let needsReview = false;

  const t = weather?.temperatureC ?? null;
  if (t === null) {
    reasons.push("Weather unknown: temperature not factored");
  } else if (t <= -25) {
    score += 25;
    reasons.push(`Extreme cold ${t}°C (+25)`);
  } else if (t <= -15) {
    score += 15;
    reasons.push(`Severe cold ${t}°C (+15)`);
  } else if (t <= -5) {
    score += 6;
    reasons.push(`Cold ${t}°C (+6)`);
  }
  const w = weather?.windKph ?? null;
  if (w !== null && w >= 30) {
    score += 8;
    reasons.push(`Strong wind ${w} km/h (+8)`);
  }
  const f = inc.facts;
  if (f?.heatingAvailable === false && inc.category !== "heating_outage") {
    score += 8;
    reasons.push("Confirmed: no heating (+8)");
  }
  if (f?.injured) {
    score += 15;
    reasons.push("Confirmed: someone injured (+15)");
  }
  if (f?.urgentWarning) needsReview = true;
  if (f?.childPresent || f?.vulnerablePresent || VULNERABLE.test(inc.description)) {
    score += 12;
    reasons.push("Vulnerable person mentioned (+12)");
  }
  if (CONFUSED.test(inc.description)) {
    score += 8;
    reasons.push("Signs of cold stress described (+8)");
  }
  if (URGENT.test(inc.description)) {
    needsReview = true;
    reasons.push("Urgent wording: human review required");
  }
  const waitedMin = Math.max(0, (now - new Date(inc.createdAt).getTime()) / 60_000);
  const waitPts = Math.min(12, Math.floor(waitedMin / 10));
  if (waitPts > 0) {
    score += waitPts;
    reasons.push(`Waiting ${Math.round(waitedMin)} min (+${waitPts})`);
  }
  if (inc.latitude === null) {
    needsReview = true;
    reasons.push("Location not confirmed: review needed");
  }
  const final = Math.min(100, score);
  return {
    riskScore: final,
    riskReasons: reasons,
    needsReview,
    assessment: {
      score: final,
      priority: final >= 75 ? "urgent" : final >= 55 ? "high" : final >= 35 ? "moderate" : "low",
      reasons,
      missingFields: inc.latitude === null ? ["location"] : [],
      assessedAt: new Date(now).toISOString(),
      provenance: { facts: f ? "confirmed" : "synthetic", weather: weather?.source ?? (t === null ? "unavailable" : "simulated"), ruleset: ILLUSTRATIVE_RULESET },
      needsReview,
    },
  };
}

export const URGENT_PATTERN = URGENT;

/** Keyword extraction used when the demo adapter stands in for /api/ai/parse. */
export function illustrativeParse(description: string): ParsedReport {
  const d = description.toLowerCase();
  const category: IncidentCategory = /car|stuck|snowdrift|vehicle|bus/.test(d)
    ? "vehicle_stranded"
    : /heat|radiator|boiler|cold apartment/.test(d)
      ? "heating_outage"
      : /power|electric|lights out|blackout/.test(d)
        ? "power_outage"
        : /road|blocked|street/.test(d)
          ? "blocked_road"
          : /shiver|freez|frostbite|hypotherm|outside/.test(d)
            ? "cold_exposure"
            : "other";
  const num = d.match(/(\d+)\s*(people|of us|persons|adults|kids|children)/);
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  const wordNum = d.match(/\b(one|two|three|four|five|six)\s*(people|of us|adults|kids|children)/);
  const peopleCount = num ? Number(num[1]) : wordNum ? words[wordNum[1]] : null;
  const heatingAvailable = /no heat|heating (is )?(off|out|broken)|radiators? cold|no heating/.test(d)
    ? false
    : /heating (works|on)|warm inside/.test(d)
      ? true
      : null;
  const childPresent = /child|baby|infant|toddler|kid|year old/.test(d) ? true : null;
  const facts: Facts = {
    ...emptyFacts(),
    peopleCount,
    heatingAvailable,
    childPresent,
    vulnerablePresent: /elderly|pregnan|disab|old man|old woman/.test(d) ? true : null,
    injured: /injur|bleed|broken|fell|slipped/.test(d) ? true : null,
    urgentWarning: URGENT.test(d) ? true : null,
    coldExposure: /outside|shiver|freez|frostbite/.test(d) ? true : null,
  };
  const missingFields = [
    category === "other" && "category",
    peopleCount === null && "peopleCount",
    heatingAvailable === null && "heatingAvailable",
    childPresent === null && "childPresent",
  ].filter(Boolean) as string[];
  return { ...facts, category, missingFields };
}
