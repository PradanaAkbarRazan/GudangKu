import { spawnSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { config } from "dotenv";

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
config({ path: path.join(projectDir, ".env.test"), override: true });

if (!process.env.DATABASE_URL?.includes("_uji")) {
  throw new Error("Seed hanya boleh dijalankan pada database dengan nama yang memuat _uji.");
}

const outputDir = path.join(projectDir, ".next");
await mkdir(outputDir, { recursive: true });
const bundle = path.join(outputDir, "seed-uji.mjs");
await build({
  entryPoints: [path.join(projectDir, "prisma", "seed-uji.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
  outfile: bundle,
});

const result = spawnSync(process.execPath, [bundle], {
  cwd: projectDir,
  env: process.env,
  stdio: "inherit",
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
