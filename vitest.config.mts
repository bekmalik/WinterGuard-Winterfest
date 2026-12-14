import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({ test: { testTimeout: 30000 }, resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } } });
