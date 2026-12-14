import { endpoint } from "@/server/http";
import { simulation } from "@/server/coordination-api";

export function POST(req:Request) {
  return endpoint(req, () => simulation(req));
}
