import { endpoint } from "@/server/http";
import { resources } from "@/server/workflow";

export async function GET(req: Request) {
  return endpoint(req, () => resources());
}
