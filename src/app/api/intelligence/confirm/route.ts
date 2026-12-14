import { endpoint } from "@/server/http";
import { confirm } from "@/server/coordination-api";

export function POST(req:Request) {
  return endpoint(req, () => confirm(req));
}
