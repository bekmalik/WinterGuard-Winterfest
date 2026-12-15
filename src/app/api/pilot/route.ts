import { createHash } from "node:crypto";
import { trusted } from "@/server/controls";
import { ApiError } from "@/server/errors";
import { endpoint, readBody } from "@/server/http";
import { closesAt, parsePilot, pilotBucket, pilotSubmission } from "@/server/pilot";

export const runtime = "nodejs";

export async function POST(req: Request) {
  return endpoint(req, async () => {
    if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json") ||
        req.headers.get("origin") !== new URL(req.url).origin) {
      throw new ApiError(403, "forbidden", "Use the exercise page.");
    }
    const {code, requestId} = await readBody(req, pilotSubmission);
    let result;
    try { result = parsePilot(code); }
    catch { throw new ApiError(400, "invalid_request", "Invalid result."); }

    const closed = new ApiError(410, "closed", "This pilot has ended.");
    if (Date.now() >= closesAt) throw closed;
    const storage = trusted().storage.from(pilotBucket);
    const name = createHash("sha256").update(requestId).digest("hex") + ".json";
    const {data, error} = await storage.list("answers", {limit: 100});
    if (error || !data) throw Error("Storage unavailable");
    if (data.some(item => item.name === name)) return {received:true};
    if (data.length >= 20 || data.some(item => item.name === "closed.json")) throw closed;

    const write = await storage.upload("answers/" + name, Buffer.from(JSON.stringify(result)), {
      contentType: "application/json", upsert: false,
    });
    if (write.error && !("statusCode" in write.error && String(write.error.statusCode) === "409")) throw Error("Write failed");
    return {received:true};
  });
}
