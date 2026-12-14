import { afterEach, expect, it, vi } from "vitest";
import { POST as submit } from "../src/app/api/reports/route";
import { POST as parse } from "../src/app/api/ai/parse/route";
import { GET as resources } from "../src/app/api/resources/route";
import { z } from "zod";
import { readBody } from "../src/server/http";

const session = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("../src/server/supabase", () => ({ sessionClient: session }));
function signIn(role?: string) {
  const user = role ? { id: "8c42d27c-f0dc-4cad-8072-d97018c2cbac" } : null;
  session.mockResolvedValue({ auth: { getUser: async () => ({ data: {user} }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({data:{role}}) }) }) }) });
}
const request = (body: string) => new Request("http://localhost/api/reports",{method:"POST",body});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
it("rejects signed-out callers and keeps private replies uncached",async () => {
  signIn(); const res = await submit(request("{}"));
  expect(res.status).toBe(401); expect(res.headers.get("cache-control")).toContain("no-store");
});
it("protects coordinator resource visibility",async () => {
  signIn("citizen"); expect((await resources(new Request("http://localhost/api/resources"))).status).toBe(403);
});
it("validates malformed and oversized payloads",async () => {
  signIn("citizen");
  expect((await submit(request("{"))).status).toBe(400);
  expect((await submit(request("{}"))).status).toBe(400);
  await expect(readBody(request("x".repeat(33000)),z.string())).rejects.toMatchObject({status:413});
});
it("blocks cloud extraction even with a configured provider key",async () => {
  signIn("citizen"); vi.stubEnv("GEMINI_API_KEY","unused-test");
  const res = await parse(request(JSON.stringify({description:"Synthetic storm report"})));
  expect(res.status).toBe(503);
  expect((await res.json()).error.code).toBe("parser_unavailable");
});
it("rejects cross-origin writes before processing them",async () => {
  const res=await submit(new Request("http://localhost/api/reports",{method:"POST",headers:{Origin:"https://example.org"}}));
  expect(res.status).toBe(403); expect(session).not.toHaveBeenCalled();
});

it("rejects an offline draft when the signed-in account differs from its owner",async () => {
  signIn("citizen");
  const req = new Request("http://localhost/api/reports",{method:"POST",headers:{"X-WinterGuard-User":"different-user"},body:"{}"});
  const res = await submit(req);
  expect(res.status).toBe(409);
  expect((await res.json()).error.code).toBe("session_changed");
});
