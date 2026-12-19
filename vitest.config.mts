import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const aliases = {
  "@": fileURLToPath(new URL("./PemWeb", import.meta.url)),
  "server-only": fileURLToPath(new URL("./tests/server-only.ts", import.meta.url)),
  "next/cache": fileURLToPath(new URL("./tests/next-cache.ts", import.meta.url)),
  "next/navigation": fileURLToPath(new URL("./tests/next-navigation.ts", import.meta.url)),
};

export default defineConfig({
  resolve: {
    alias: aliases,
  },
  test: {
    coverage: {
      provider: "v8",
      include: [
        "PemWeb/lib/skema.ts",
        "PemWeb/lib/otorisasi.ts",
        "PemWeb/lib/layanan/produk.ts",
        "PemWeb/app/barang/actions.ts",
      ],
      exclude: ["PemWeb/lib/prisma.ts", "PemWeb/lib/auth.ts"],
      reporter: ["text", "html"],
      thresholds: { lines: 70, branches: 60 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: [
            "PemWeb/{lib,app,components}/**/*.test.{ts,tsx}",
            "Kriptografi/tests/**/*.test.ts",
            "tests/api/barang-idor.test.ts",
            "tests/api/cuaca.test.ts",
            "tests/api/pengguna.test.ts",
            "tests/eksternal/cuaca.test.ts",
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "integrasi",
          include: [
            "tests/integrasi/**/*.test.ts",
            "tests/api/modul-09.test.ts",
            "tests/akses-modul-10.test.ts",
          ],
          setupFiles: ["./tests/setup-env.ts"],
          fileParallelism: false,
          testTimeout: 15000,
        },
      },
    ],
  },
});
