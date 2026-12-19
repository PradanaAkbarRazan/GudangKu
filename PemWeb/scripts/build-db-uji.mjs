import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
config({ path: path.join(projectDir, ".env.test"), override: true });

if (!process.env.DATABASE_URL?.includes("_uji")) {
  throw new Error("Build pengujian hanya boleh memakai database dengan nama yang memuat _uji.");
}
console.log("Build uji memakai basis data dengan nama yang memuat _uji.");

const nextCli = path.join(projectDir, "node_modules", "next", "dist", "bin", "next");
const result = spawnSync(process.execPath, [nextCli, "build"], {
  cwd: projectDir,
  env: process.env,
  stdio: "inherit",
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
