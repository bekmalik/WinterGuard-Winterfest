import type { WinterGuardClient } from "./client";
import { createHttpClient } from "./http";
import { createDemoClient } from "./mock/demoClient";

export * from "./types";
export * from "./client";
export * from "./errors";
export * from "./cascade";
export * from "./intelligence";

/**
 * NEXT_PUBLIC_WG_DATA_SOURCE=api uses the real backend. Anything else uses the
 * clearly labelled in-browser demo adapter, which is NOT a backend.
 */
export const DATA_SOURCE = process.env.NEXT_PUBLIC_WG_DATA_SOURCE === "api" ? "api" : "demo";

let instance: WinterGuardClient | null = null;
export function getClient(): WinterGuardClient {
  instance ??= DATA_SOURCE === "api" ? createHttpClient() : createDemoClient();
  return instance;
}
