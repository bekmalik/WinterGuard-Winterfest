import { expect, it, vi } from "vitest";
import { createRefreshQueue } from "../src/client/refreshQueue";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

it("publishes slow responses and coalesces overlapping triggers into a trailing refresh", async () => {
  const first = deferred<number>();
  const second = deferred<number>();
  const load = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  const publish = vi.fn();
  const queue = createRefreshQueue(load, publish);
  const job = queue.refresh();
  expect(queue.refresh()).toBe(job);
  expect(queue.refresh()).toBe(job);
  expect(load).toHaveBeenCalledTimes(1);
  first.resolve(1);
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  expect(publish).toHaveBeenCalledWith({ data: 1 });
  second.resolve(2);
  await job;
  expect(publish.mock.calls).toEqual([[{data:1}],[{data:2}]]);
  expect(load).toHaveBeenCalledTimes(2);
});

it("does not publish old responses or run queued work after the query is disposed", async () => {
  const first = deferred<number>();
  const load = vi.fn(() => first.promise);
  const publish = vi.fn();
  const queue = createRefreshQueue(load, publish);
  const job = queue.refresh();
  queue.refresh();
  queue.cancel();
  first.resolve(1);
  await job;
  await queue.refresh();
  expect(publish).not.toHaveBeenCalled();
  expect(load).toHaveBeenCalledTimes(1);
});

it("allows a successful retry after a failed request", async () => {
  const error = new Error("Connection lost");
  const load = vi.fn().mockRejectedValueOnce(error).mockResolvedValueOnce(2);
  const publish = vi.fn();
  const queue = createRefreshQueue(load, publish);
  await queue.refresh();
  await queue.refresh();
  expect(publish.mock.calls).toEqual([[{error}],[{data:2}]]);
});
