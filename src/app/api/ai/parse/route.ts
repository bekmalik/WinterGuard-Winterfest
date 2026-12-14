import { endpoint } from "@/server/http";
import { parse } from "@/server/workflow";

export async function POST(req: Request) {
  return endpoint(req, () => parse(req));
}
