import { endpoint } from "@/server/http";
import { submit } from "@/server/workflow";

export async function POST(req: Request) {
  return endpoint(req, () => submit(req), 201);
}
