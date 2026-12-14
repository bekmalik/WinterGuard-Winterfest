import { z } from "zod";

export const simulationInput=z.strictObject({
  scenario:z.enum(["town","highway","blizzard","stranded","blackout","heating"]).default("town"), hours:z.number().min(0).max(168).default(0),
  temperatureC:z.number().min(-70).max(30).default(-12), windKph:z.number().min(0).max(180).default(20),
  snowfallCm:z.number().min(0).max(100).default(0), incidentCount:z.number().int().min(1).max(96).default(6),
  unavailableResourceIds:z.array(z.uuid()).max(10).default([]),outage:z.boolean().default(true),
});
export type SimulationInput=z.infer<typeof simulationInput>;
export const confirmLink=z.strictObject({sourceId:z.uuid(),targetId:z.uuid(),kind:z.enum(["duplicate","cascade"]),decision:z.enum(["confirmed","rejected"]).default("confirmed")}).refine(p=>p.sourceId!==p.targetId);
