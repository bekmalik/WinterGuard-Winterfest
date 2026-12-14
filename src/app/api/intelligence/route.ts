import { endpoint } from "@/server/http";
import { intelligence } from "@/server/coordination-api";

export function GET(req:Request) {
  return endpoint(req, () => intelligence());
}
