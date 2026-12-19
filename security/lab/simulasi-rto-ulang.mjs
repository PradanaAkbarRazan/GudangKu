import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const compose = ["compose", "--env-file", ".lab/kks-security.env", "-f", "security/lab/compose.yaml"];
const runDocker = (args) => execFileSync("docker", [...compose, ...args], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 8 * 1024 * 1024,
  timeout: 120_000,
});

async function waitForEndpoint(args, timeoutMs, message) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = spawnSync("docker", [...compose, ...args], { cwd: root, encoding: "utf8", timeout: 10_000 });
    if (result.status === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  throw new Error(message);
}

async function getDet01Times() {
  let output = "";
  try {
    output = await readFile(path.join(root, ".lab/security-logs/security-clean.ndjson"), "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const times = [];
  for (const line of output.split(/\r?\n/)) {
    const start = line.indexOf("{");
    if (start < 0) continue;
    try {
      const event = JSON.parse(line.slice(start));
      if (event.jenis === "peringatan" && event.aturan === "DET-01" && event.waktu) times.push(event.waktu);
    } catch {
      // Ignore non-JSON container log lines.
    }
  }
  return times;
}

const output = [];
output.push("Simulasi ulang RTO: alert sintetis sampai restore terverifikasi");
output.push(`Mulai prosedur UTC: ${new Date().toISOString()}`);
runDocker(["up", "-d"]);
await waitForEndpoint(
  ["exec", "-T", "app", "node", "-e", "fetch('http://127.0.0.1:3000/').then(() => process.exit(0)).catch(() => process.exit(1))"],
  120_000,
  "App lab belum siap setelah 120 detik; periksa status dan log container app.",
);
// Reset only in-memory detector counters; the persistent NDJSON log and lab DB remain intact.
runDocker(["restart", "security-log"]);
await waitForEndpoint(
  ["exec", "-T", "security-log", "node", "-e", "fetch('http://127.0.0.1:8080/').then((r) => process.exit(r.status === 404 ? 0 : 1)).catch(() => process.exit(1))"],
  30_000,
  "Security-log collector belum siap setelah restart; log dan database tetap utuh.",
);
const alertsBefore = new Set(await getDet01Times());

const simulation = runDocker(["exec", "-T", "app", "node", "scripts/simulasi-insiden.mjs"]);
output.push("=== Pemicu deteksi ===", simulation.trim());

const alertDeadline = Date.now() + 30_000;
let newAlerts = [];
while (Date.now() < alertDeadline && newAlerts.length === 0) {
  newAlerts = (await getDet01Times()).filter((time) => !alertsBefore.has(time)).sort();
  if (newAlerts.length === 0) await new Promise((resolve) => setTimeout(resolve, 1_000));
}
if (newAlerts.length === 0) throw new Error("Alert DET-01 baru tidak ditemukan di log collector; RTO tidak dihitung.");
const detectedAt = new Date(newAlerts[0]);
output.push(`Alert DET-01 UTC: ${detectedAt.toISOString()}`);

const restore = spawnSync(process.execPath, [path.join(root, "security/lab/backup-restore.mjs")], {
  cwd: root,
  encoding: "utf8",
  timeout: 120_000,
  maxBuffer: 8 * 1024 * 1024,
});
if (restore.stdout) output.push("=== Backup dan pemulihan ===", restore.stdout.trim());
if (restore.stderr) output.push("=== Diagnostik stderr ===", restore.stderr.trim());
if (restore.status !== 0) throw new Error(`Restore gagal dengan exit code ${restore.status ?? "tidak tersedia"}.`);

const completed = restore.stdout.match(/Selesai UTC:\s*(\S+)/)?.[1];
if (!completed) throw new Error("Waktu selesai restore tidak ditemukan; RTO tidak dihitung.");
const elapsedMs = Date.parse(completed) - detectedAt.getTime();
if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new Error("Urutan waktu alert/restore tidak valid.");
output.push(`Durasi RTO alert-ke-restore terverifikasi: ${(elapsedMs / 1000).toFixed(3)} detik`);
output.push(`Target ≤300 detik: ${elapsedMs <= 300_000 ? "TERCAPAI" : "TIDAK TERCAPAI"}`);

const evidenceDir = path.join(root, "security/evidence");
await mkdir(evidenceDir, { recursive: true });
const stamp = new Date().toISOString().replaceAll(":", "-");
const evidencePath = path.join(evidenceDir, `rto-simulasi-ulang-${stamp}.txt`);
const evidence = `${output.join("\n")}\n`;
await writeFile(evidencePath, evidence, { flag: "wx" });
process.stdout.write(evidence);
process.stdout.write(`Bukti tersimpan: ${path.relative(root, evidencePath)}\n`);
