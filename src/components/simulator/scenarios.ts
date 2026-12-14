import type { CreateReportInput } from "@/client";

/** SYNTHETIC scripted events for the demo world. Fictional. */
export interface Scenario {
  id: string;
  name: string;
  blurb: string;
  temperatureC: number;
  windKph: number;
  events: Omit<CreateReportInput, "clientRequestId">[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: "calm",
    name: "Calm night",
    blurb: "Mild frost, light wind. Baseline load.",
    temperatureC: -8,
    windKph: 10,
    events: [],
  },
  {
    id: "cold-snap",
    name: "Cold snap",
    blurb: "Temperature drops to -32°C with 40 km/h wind. Same incidents, new priorities.",
    temperatureC: -32,
    windKph: 40,
    events: [
      { category: "cold_exposure", description: "Elderly woman slipped outside the pharmacy, can't stand up, very cold.", latitude: 51.1251, longitude: 71.4214 },
    ],
  },
  {
    id: "grid-failure",
    name: "Substation failure",
    blurb: "A district loses power; heating pumps stop; residents start to get cold. Watch the cascade form.",
    temperatureC: -26,
    windKph: 30,
    events: [
      { category: "power_outage", description: "Power out across our whole street, the transformer made a loud bang.", latitude: 51.1478, longitude: 71.4155 },
      { category: "power_outage", description: "No electricity in the building, phones running low.", latitude: 51.1489, longitude: 71.4189 },
      { category: "heating_outage", description: "Heating pump stopped after the power cut, radiators getting cold, 3 of us with a baby.", latitude: 51.1466, longitude: 71.4201 },
      { category: "cold_exposure", description: "Neighbours waiting outside by the entrance, an old man is shivering and confused.", latitude: 51.1471, longitude: 71.4172 },
    ],
  },
];
