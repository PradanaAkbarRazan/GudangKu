import { randomBytes } from "node:crypto";
import { mkdir, writeFile, access } from "node:fs/promises";
import { constants } from "node:fs";

const path = new URL("../../.lab/kks-security.env", import.meta.url);
try {
  await access(path, constants.F_OK);
  console.log("Lab secret file already exists; kept unchanged (values not displayed).");
} catch {
  await mkdir(new URL("../../.lab/", import.meta.url), { recursive: true, mode: 0o700 });
  const values = [
    `POSTGRES_PASSWORD=${randomBytes(32).toString("hex")}`,
    `LOG_INGEST_TOKEN=${randomBytes(32).toString("hex")}`,
    `BETTER_AUTH_SECRET=${randomBytes(32).toString("base64url")}`,
    `BACKUP_KEY=${randomBytes(32).toString("hex")}`,
    "BETTER_AUTH_URL=https://localhost",
    "CUACA_API_URL=https://api.open-meteo.com/v1/forecast",
  ].join("\n") + "\n";
  await writeFile(path, values, { mode: 0o600, flag: "wx" });
  console.log("Generated ignored lab secrets without printing their values.");
}
