import { endpoint } from "@/server/http";
import { list } from "@/server/workflow";

export async function GET(req: Request) {
  return endpoint(req, () => list());
}
