import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const path = resolve(process.cwd(), "PemWeb/.env.test");
for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const separator = trimmed.indexOf("=");
  if (separator < 1) continue;
  const key = trimmed.slice(0, separator).trim();
  const value = trimmed.slice(separator + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
  process.env[key] = value;
}

if (!process.env.DATABASE_URL?.includes("_uji")) {
  throw new Error("Pengujian integrasi hanya boleh memakai basis data dengan nama yang memuat _uji.");
}
