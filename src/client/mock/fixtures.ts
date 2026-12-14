import type { Incident, Resource } from "../types";

/**
 * SYNTHETIC DEMO DATA. Fictional incidents around Astana, Kazakhstan.
 * No real people, addresses or events.
 */
export const DEMO_CENTER: [number, number] = [51.1282, 71.4304];


type Seed = Pick<Incident, "id" | "category" | "description" | "latitude" | "longitude" | "status"> & { ageMin: number };

export const SEED_INCIDENTS: Seed[] = [
  { id: "inc-0001", category: "heating_outage", status: "submitted", ageMin: 38, latitude: 51.1605, longitude: 71.4704,
    description: "Radiators cold since last night in our building, 4 of us including a 2 year old child. Apartment is 9°C." },
  { id: "inc-0002", category: "power_outage", status: "under_review", ageMin: 52, latitude: 51.1569, longitude: 71.4791,
    description: "Whole block lost power around 3am. Elevator stuck, elderly neighbours on 7th floor." },
  { id: "inc-0003", category: "vehicle_stranded", status: "assigned", ageMin: 71, latitude: 51.0712, longitude: 71.3361,
    description: "Car stuck in snowdrift on the ring road near the southern exit, engine off to save fuel, two adults." },
  { id: "inc-0004", category: "blocked_road", status: "accepted", ageMin: 95, latitude: 51.1801, longitude: 71.4012,
    description: "Street fully blocked by snow, ambulance could not get through earlier." },
  { id: "inc-0005", category: "cold_exposure", status: "submitted", ageMin: 12, latitude: 51.1338, longitude: 71.4461,
    description: "Man sitting at the bus stop for over an hour, no gloves, shivering and confused." },
  { id: "inc-0006", category: "heating_outage", status: "in_progress", ageMin: 160, latitude: 51.1632, longitude: 71.4655,
    description: "No heating in the school gym used as warming point. About 30 people inside." },
  { id: "inc-0007", category: "other", status: "submitted", ageMin: 5, latitude: null, longitude: null,
    description: "Icicles hanging over the pedestrian entrance of the mall, very large." },
  { id: "inc-0008", category: "vehicle_stranded", status: "resolved", ageMin: 300, latitude: 51.2104, longitude: 71.5123,
    description: "Bus slid off road, passengers moved to a warm cafe." },
  { id: "inc-0009", category: "power_outage", status: "submitted", ageMin: 20, latitude: 51.1588, longitude: 71.4742,
    description: "Lights out in our building too, the heating pump stopped working." },
];

export const SEED_ASSIGNMENTS: Record<string, string> = {
  "inc-0003": "res-tow-1",
  "inc-0004": "res-plow-1",
  "inc-0006": "res-heat-1",
  "inc-0008": "res-tow-2",
};

export const SEED_RESOURCES: Resource[] = [
  { id: "res-heat-1", name: "Heating Crew 1", type: "professional", available: false, capabilities: ["heating", "shelter"] },
  { id: "res-heat-2", name: "Heating Crew 2", type: "professional", available: true, capabilities: ["heating"] },
  { id: "res-elec-1", name: "Grid Unit 7", type: "professional", available: true, capabilities: ["electrical"] },
  { id: "res-tow-1", name: "Tow 4x4 Alpha", type: "professional", available: false, capabilities: ["tow", "4x4"] },
  { id: "res-tow-2", name: "Tow 4x4 Bravo (volunteer)", type: "volunteer", available: true, capabilities: ["tow", "4x4"] },
  { id: "res-plow-1", name: "Snowplow 12", type: "professional", available: false, capabilities: ["snow_clearing"] },
  { id: "res-plow-2", name: "Snowplow 15", type: "professional", available: true, capabilities: ["snow_clearing"] },
  { id: "res-med-1", name: "Volunteer Medic Team", type: "volunteer", available: true, capabilities: ["medical", "shelter"] },
];

/** Capabilities that make a resource eligible for a category (demo rule set). */
export const REQUIRED_CAPABILITY: Record<Incident["category"], string[]> = {
  vehicle_stranded: ["tow", "4x4"],
  heating_outage: ["heating", "shelter"],
  power_outage: ["electrical"],
  blocked_road: ["snow_clearing"],
  cold_exposure: ["medical", "shelter"],
  other: [],
};
