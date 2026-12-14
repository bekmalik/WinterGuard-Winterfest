import { endpoint } from "@/server/http";
import { reassess } from "@/server/workflow";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return endpoint(req, () => reassess(req, id));
}
