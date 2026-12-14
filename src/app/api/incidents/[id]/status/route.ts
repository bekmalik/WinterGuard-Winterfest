import { endpoint } from "@/server/http";
import { changeStatus } from "@/server/workflow";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return endpoint(req, () => changeStatus(req, id));
}
