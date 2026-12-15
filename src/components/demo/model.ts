import { simulate } from "@/server/intelligence/simulator";
import { planExercise, eligible, relationships } from "@/server/intelligence/coordination";
import { simulationInput, type SimulationInput } from "@/contracts/simulation";
import { extractLocal } from "@/contracts/extraction";
import { assess } from "@/server/intelligence/risk";
import { facts } from "@/contracts";

export const samples = [
  "Car stuck in snow. 3 people. No injuries.",
  "Автомобиль застрял в снегу. 3 человека. Травм нет.",
  "Көлік қарға батып қалды. 3 адам. Жарақат жоқ.",
];

export function review(description: string, wait: number) {
  const parsed = extractLocal(description);
  const context = simulate(
    simulationInput.parse({
      scenario: "stranded",
      outage: false,
      incidentCount: 1,
      temperatureC: -18,
      windKph: 44,
      hours: wait,
    }),
  );
  const first = context.incidents[0];
  const input = facts.strip().parse(parsed);
  const at = new Date(Date.parse(first.createdAt) + wait * 3600000);
  const assessment = assess(parsed.category, input, context.weather, first.createdAt, at, true);
  const incident = {
    ...first,
    category: parsed.category,
    facts: input,
    assessment,
    riskScore: assessment.score,
    description,
  };
  const base = assess(
    parsed.category,
    input,
    { ...context.weather, temperatureC: 1, windKph: 0 },
    first.createdAt,
    new Date(first.createdAt),
    true,
  );
  return {
    parsed,
    assessment,
    base: base.score,
    teams: context.resources.filter((r) => eligible(incident, r)),
  };
}

export function chain(hours: number, outage: boolean) {
  const s = simulate(
    simulationInput.parse({ scenario: "blackout", incidentCount: 3, temperatureC: -22, hours }),
  );
  const at = new Date(Date.parse(s.incidents[0].createdAt) + hours * 3600000);
  const starts = [0, 1, 3];
  const incidents = s.incidents
    .filter((_, i) => outage && hours >= starts[i])
    .map((item, i) => {
      const createdAt = new Date(Date.parse(s.incidents[0].createdAt) + starts[i] * 3600000).toISOString();
      const weather = { ...s.weather, observedAt: at.toISOString(), fetchedAt: at.toISOString() };
      const assessment = assess(item.category, facts.parse(item.facts), weather, createdAt, at, true);
      return {
        ...item,
        createdAt,
        weather,
        assessment,
        updatedAt: at.toISOString(),
        riskScore: assessment.score,
        riskReasons: assessment.reasons,
      };
    });
  return { incidents, links: relationships(incidents).cascades };
}

export const settings = ["blizzard", "blackout", "highway", "heating", "stranded", "town"] as const;
export function compare(hours: number, count: number, scenario: SimulationInput["scenario"] = "blizzard") {
  const { incidents, resources } = simulate(
    simulationInput.parse({ scenario, incidentCount: 96, hours, outage: scenario === "blizzard" || scenario === "blackout" }),
  );
  const team = Array.from({ length: count }, (_, n) => ({
    ...resources[n % 3],
    id: "team-" + n,
    latitude: 51.16 + n * 0.003,
  }));
  const { optimization, priorityFirst } = planExercise(incidents, team);
  return { ...optimization, priority: priorityFirst(), incidents, team };
}
