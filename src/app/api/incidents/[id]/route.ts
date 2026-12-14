import { endpoint } from "@/server/http";
import { detail } from "@/server/workflow";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return endpoint(req, () => detail(id));
}
