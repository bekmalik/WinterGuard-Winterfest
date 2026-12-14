import { expect, it, vi } from "vitest";
import { readAll } from "../src/server/read-all";

it("loads all rows across full and partial pages", async () => {
  const source = Array.from({ length: 1203 }, (_, id) => ({ id }));
  const page = vi.fn(async (from: number, to: number) => ({ data: source.slice(from, to + 1), error: null }));
  expect(await readAll(page)).toEqual(source);
  expect(page.mock.calls).toEqual([[0,499],[500,999],[1000,1499]]);
});
it("checks the empty final page at an exact boundary", async () => {
  const page = vi.fn(async (from: number) => ({ data: from === 0 ? Array(500).fill(1) : [], error: null }));
  expect(await readAll(page)).toHaveLength(500);
  expect(page).toHaveBeenCalledTimes(2);
});
it("rejects a later page failure without returning partial data", async () => {
  await expect(readAll(async from => from === 0
    ? { data: Array(500).fill(1), error: null }
    : { data: null, error: { code: "57014" } })).rejects.toMatchObject({ status: 503, code: "database_unavailable" });
});
