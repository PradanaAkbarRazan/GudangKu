import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./PemWeb", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/server-only.ts", import.meta.url)),
      "next/cache": fileURLToPath(new URL("./tests/next-cache.ts", import.meta.url)),
      "next/navigation": fileURLToPath(new URL("./tests/next-navigation.ts", import.meta.url)),
    },
  },
  test: {
    setupFiles: ["./tests/setup-env.ts"],
    fileParallelism: false,
    testTimeout: 15000,
  },
});
