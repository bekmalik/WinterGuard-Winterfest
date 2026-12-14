import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReportInput } from "../src/contracts";

const mocks = vi.hoisted(() => ({ createReport: vi.fn(), getSession: vi.fn() }));
vi.mock("../src/client", () => ({
  getClient: () => ({ createReport: mocks.createReport }),
  isNetworkError: () => false,
}));
vi.mock("../src/client/session", () => ({
  getSession: mocks.getSession,
  scopedKey: (base: string, uid: string) => base + ":api:" + uid,
}));
import { flushOutbox } from "../src/hooks/useOutbox";

const key = "wg.outbox.v2:api:citizen-a";
function draft(id: string) {
  return { input: { clientRequestId: id, description: "Synthetic draft", category: "other", latitude: null, longitude: null } as ReportInput, queuedAt: "2026-01-01T00:00:00Z", lastError: null };
}
beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string,v: string) => values.set(k,v) });
  vi.stubGlobal("window", new EventTarget());
  mocks.getSession.mockReturnValue({ status: "signedIn", userId: "citizen-a" });
});
afterEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); });

it("keeps new drafts queued while another report is in flight", async () => {
  let finish!: (value: { id: string }) => void;
  mocks.createReport.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  localStorage.setItem(key, JSON.stringify([draft("a")]));
  const first = flushOutbox(key,"citizen-a");
  expect(flushOutbox(key,"citizen-a")).toBe(first);
  localStorage.setItem(key, JSON.stringify([draft("a"),draft("b")]));
  finish({ id: "incident-a" });
  await first;
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([draft("b")]);
  expect(mocks.createReport).toHaveBeenCalledWith(draft("a").input,"citizen-a");
});
it("stops the remaining queue when the user changes", async () => {
  localStorage.setItem(key,JSON.stringify([draft("a"),draft("b")]));
  mocks.createReport.mockImplementation(async () => {
    mocks.getSession.mockReturnValue({status:"signedIn",userId:"citizen-b"});
    return { id:"incident-a" };
  });
  await flushOutbox(key,"citizen-a");
  expect(mocks.createReport).toHaveBeenCalledTimes(1);
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([draft("b")]);
});
it("preserves an edited draft with the same identifier", async () => {
  const changed = { ...draft("a"),input:{...draft("a").input,description:"Changed draft"} };
  localStorage.setItem(key,JSON.stringify([draft("a")]));
  mocks.createReport.mockImplementation(async () => {
    localStorage.setItem(key,JSON.stringify([changed]));
    return { id:"incident-a" };
  });
  await flushOutbox(key,"citizen-a");
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([changed]);
});
