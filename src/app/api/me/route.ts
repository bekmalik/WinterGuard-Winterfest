import { endpoint } from "@/server/http";
import { me } from "@/server/coordination-api";

export function GET(req:Request) {
  return endpoint(req, () => me());
}
