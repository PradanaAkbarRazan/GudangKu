import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";

const root = new URL("../../", import.meta.url);
const envText = await readFile(new URL(".lab/kks-security.env", root), "utf8");
const env = Object.fromEntries(envText.split(/\r?\n/).filter((line) => line && !line.startsWith("#")).map((line) => {
  const i = line.indexOf("="); return [line.slice(0, i), line.slice(i + 1)];
}));
const key = Buffer.from(env.BACKUP_KEY ?? "", "hex");
if (key.length !== 32) throw new Error("Kunci backup lab tidak valid; jalankan init.mjs.");
const compose = ["compose", "--env-file", ".lab/kks-security.env", "-f", "security/lab/compose.yaml"];
const run = (args, options = {}) => execFileSync("docker", [...compose, ...args], { cwd: new URL("../../", import.meta.url), maxBuffer: 512 * 1024 * 1024, ...options });

const started = new Date();
const dump = run(["exec", "-T", "db", "pg_dump", "-U", "gudangku", "-Fc", "produk_test"]);
const iv = randomBytes(12);
const cipher = createCipheriv("aes-256-gcm", key, iv);
const encrypted = Buffer.concat([Buffer.from("GKU1"), iv, cipher.update(dump), cipher.final(), cipher.getAuthTag()]);
const backupDir = new URL(".lab/backups/", root);
await mkdir(backupDir, { recursive: true });
const backupPath = new URL(`produk_test-${started.toISOString().replaceAll(":", "-")}.dump.enc`, backupDir);
await writeFile(backupPath, encrypted, { mode: 0o600, flag: "wx" });

const bytes = await readFile(backupPath);
if (bytes.subarray(0, 4).toString() !== "GKU1") throw new Error("Format backup tidak dikenal.");
const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(4, 16));
decipher.setAuthTag(bytes.subarray(-16));
const restoredDump = Buffer.concat([decipher.update(bytes.subarray(16, -16)), decipher.final()]);
const target = `restore_test_${Date.now()}`;
if (!/^restore_test_[0-9]+$/.test(target)) throw new Error("Target restore di luar database sementara yang diizinkan.");
const elapsedStart = performance.now();
run(["exec", "-T", "db", "createdb", "-U", "gudangku", target]);
run(["exec", "-T", "db", "pg_restore", "-U", "gudangku", "-d", target, "--no-owner", "--exit-on-error"], { input: restoredDump, stdio: ["pipe", "ignore", "pipe"] });
const check = run(["exec", "-T", "db", "psql", "-U", "gudangku", "-d", target, "-At", "-c", "SELECT (SELECT count(*) FROM information_schema.tables WHERE table_schema='public'), (SELECT count(*) FROM \"Produk\"), (SELECT count(*) FROM \"RiwayatStok\")"]).toString().trim();
const elapsedMs = Math.round(performance.now() - elapsedStart);
const [tables, products, history] = check.split("|").map(Number);
if (![tables, products, history].every(Number.isInteger) || tables < 1 || products < 3 || history < 4) {
  throw new Error(`Verifikasi restore data sintetis gagal: tabel|produk|riwayat=${check}`);
}

const evidenceDir = new URL(".lab/evidence/", root);
await mkdir(evidenceDir, { recursive: true });
const evidence = `Mulai UTC: ${started.toISOString()}\nSelesai UTC: ${new Date().toISOString()}\nTarget sumber: produk_test (Compose lab)\nTarget pemulihan: ${target}\nDump terenkripsi (bytes): ${encrypted.length}\nTabel publik terverifikasi: ${tables}\nProduk sintetis terverifikasi: ${products}\nRiwayat sintetis terverifikasi: ${history}\nDurasi pemulihan terukur: ${elapsedMs} ms\nHasil: BERHASIL\n`;
const evidencePath = new URL(`restore-${started.toISOString().replaceAll(":", "-")}.txt`, evidenceDir);
await writeFile(evidencePath, evidence, { mode: 0o600, flag: "wx" });
process.stdout.write(evidence);
