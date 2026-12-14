import { z } from "zod";
import { sessionClient } from "./supabase";
import { role, type Role } from "../contracts";
import { ApiError, databaseError } from "./errors";

export async function actor(allowed: Role[]) {
  const db = await sessionClient().catch(() => { throw new ApiError(503, "configuration_unavailable", "Supabase is unavailable."); });
  const { data: { user }, error } = await db.auth.getUser();
  if (error && (error.status ?? 0) >= 500) throw new ApiError(503, "auth_unavailable", "Authentication service unavailable.");
  if (!user) throw new ApiError(401, "unauthenticated", "Sign in to use WinterGuard.");
  const profile = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  databaseError(profile.error);
  const checked = role.safeParse(profile.data?.role);
  if (!checked.success || !allowed.includes(checked.data)) throw new ApiError(403, "forbidden", "This action is restricted.");
  return { db, id: user.id, role: checked.data };
}
export async function readBody<T>(req: Request, schema: z.ZodType<T>, optional = false): Promise<T> {
  const reader = req.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 32768) { await reader.cancel(); throw new ApiError(413, "too_large", "Request exceeds 32 KiB."); }
      chunks.push(value);
    }
  }
  let data: unknown;
  try { data = !size && optional ? {} : JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new ApiError(400, "invalid_json", "A JSON object is required."); }
  return schema.parse(data);
}
export async function endpoint(req: Request, work: () => Promise<unknown>, status = 200) {
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    const origin = req.headers.get("origin");
    if (req.method !== "GET" && ((origin && origin !== new URL(req.url).origin) || req.headers.get("sec-fetch-site")==="cross-site")) throw new ApiError(403, "forbidden", "Cross-origin mutation rejected.");
    return Response.json(await work(), { status, headers });
  } catch (err) {
    const problem = err instanceof ApiError ? err : err instanceof z.ZodError ? new ApiError(400, "invalid_request", "Check the request fields and confirmation.") :
      new ApiError(503, "service_unavailable", "Request could not be completed. Retry using the same request identifier.");
    return Response.json({ error: { code: problem.code, message: problem.message } }, { status: problem.status, headers: problem.status===429 ? {...headers,"Retry-After":"60"} : headers });
  }
}
