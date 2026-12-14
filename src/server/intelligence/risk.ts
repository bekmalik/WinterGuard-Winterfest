import type { Assessment, Category, Facts, Weather } from "../../contracts";

export const riskRules = {
  version: "winter-demo/2",
  category: { vehicle_stranded: 15, heating_outage: 10, power_outage: 8, blocked_road: 10, cold_exposure: 20, other: 5 },
  exposure: 15, noHeat: 10, vulnerable: 10, isolated: 8, injured: 15, urgent: 20,
  freezing: 6, severeCold: 15, wind: 5, snow: 4, waitPerHour: 3, maxWait: 15,
  moderate: 25, high: 50, urgentThreshold: 75,
};
export const urgentAdvice = "For an urgent situation, contact your official local emergency service immediately. WinterGuard is a demonstration.";
export function assess(category: Category, facts: Facts, weather: Weather, createdAt: string, at: Date, synthetic: boolean | "unknown" = false, rules = riskRules): Assessment {
  let total = 0;
  const reasons: string[] = [];
  function add(points: number, label: string) { total += points; reasons.push(label + " (+" + points + ")"); }
  add(rules.category[category], "Reported category: " + category.replaceAll("_", " "));
  if (facts.coldExposure) add(rules.exposure, "Cold exposure reported");
  if (facts.heatingAvailable === false) add(rules.noHeat, "Heating unavailable");
  if (facts.childPresent || facts.vulnerablePresent) add(rules.vulnerable, "Vulnerable person reported");
  if (facts.isolated) add(rules.isolated, "Isolation reported");
  if (facts.injured) add(rules.injured, "Injury reported");
  if (facts.urgentWarning) add(rules.urgent, "Explicit urgent warning requires immediate human review");
  const temps = [weather.apparentTemperatureC, weather.temperatureC].filter((t):t is number => t != null);
  const temperature = temps.length ? Math.min(...temps) : null;
  if (temperature !== null && temperature <= 0) add(temperature <= -15 ? rules.severeCold : rules.freezing, "Freezing conditions");
  if ((weather.windKph ?? 0) >= 40) add(rules.wind, "Strong wind");
  if ((weather.snowfallCm ?? 0) >= 1) add(rules.snow, "Snowfall");
  const hours = Math.max(0, Math.floor((at.valueOf() - Date.parse(createdAt)) / 3600000));
  if (hours > 0) {
    const initial = Math.min(rules.maxWait, hours * rules.waitPerHour);
    const extended = Math.max(0, hours - Math.ceil(rules.maxWait / rules.waitPerHour));
    add(initial + extended, "Waiting time · " + hours + " h");
  }
  const score = Math.min(total, 100);
  if (total > 100) reasons.push("Score capped at 100");
  const priority = facts.urgentWarning || score >= rules.urgentThreshold ? "urgent" : score >= rules.high ? "high" : score >= rules.moderate ? "moderate" : "low";
  const missingFields = Object.entries(facts).filter(([, value]) => value === null).map(([key]) => key);
  if (temperature === null) missingFields.push("temperature");
  if (weather.windKph == null) missingFields.push("wind");
  if (weather.snowfallCm == null) missingFields.push("snowfall");
  const uncertainty = [];
  if (missingFields.length) uncertainty.push("Some facts or weather signals are unknown");
  if (weather.source === "stale") uncertainty.push("Weather observation is stale");
  if (synthetic === "unknown") uncertainty.push("Facts have not been confirmed");
  const reviewReasons = [];
  if (priority === "urgent") reviewReasons.push("Immediate human review");
  if (facts.injured) reviewReasons.push("Injury reported");
  if (hours >= 5) reviewReasons.push("Extended wait · " + hours + " h");
  if (uncertainty.length) reviewReasons.push("Check uncertain information");
  const completeness = Math.round(100 * (11 - missingFields.length) / 11);
  return { score, priority, reasons, missingFields, completeness, uncertainty, waitingHours: hours, reviewReasons,
    assessedAt: at.toISOString(), needsReview: reviewReasons.length > 0,
    provenance: { facts: synthetic === "unknown" ? "unknown" : synthetic ? "synthetic" : "confirmed", weather: weather.source ?? "unavailable", ruleset: rules.version } };
}
