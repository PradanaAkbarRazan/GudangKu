import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
config({ path: path.join(projectDir, ".env.test"), override: true });

if (!process.env.DATABASE_URL?.includes("_uji")) {
  throw new Error("Migrasi hanya boleh dijalankan pada database dengan nama yang memuat _uji.");
}

const prismaCli = path.join(projectDir, "node_modules", "prisma", "build", "index.js");
const result = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], {
  cwd: projectDir,
  env: process.env,
  stdio: "inherit",
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
