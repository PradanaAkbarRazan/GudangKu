import { createServer } from "node:http";
import { appendFile, mkdir } from "node:fs/promises";
import { timingSafeEqual } from "node:crypto";

const token = process.env.LOG_INGEST_TOKEN ?? "";
const file = process.env.LOG_FILE ?? "/data/security.ndjson";
const windows = new Map();
let writeQueue = Promise.resolve();
const rules = {
  login_gagal: { limit: 5, ms: 5 * 60_000, id: "DET-01" },
  akses_ditolak: { limit: 5, ms: 60_000, id: "DET-02" },
  input_ditolak: { limit: 3, ms: 60_000, id: "DET-03" },
};

function safeEqual(a, b) {
  const aa = Buffer.from(a);
  const bb = Buffer.from(b);
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}

function save(record) {
  const write = writeQueue.then(async () => {
    await mkdir("/data", { recursive: true, mode: 0o700 });
    await appendFile(file, `${JSON.stringify(record)}\n`, { mode: 0o600 });
  });
  writeQueue = write.catch(() => {});
  return write;
}

const server = createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/events") {
    res.writeHead(404).end();
    return;
  }
  if (!token || !safeEqual(req.headers.authorization ?? "", `Bearer ${token}`)) {
    res.writeHead(401).end();
    return;
  }
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 4096) {
      res.writeHead(413).end();
      return;
    }
  }
  let event;
  try { event = JSON.parse(body); } catch {
    res.writeHead(400).end();
    return;
  }
  if (!rules[event.jenis] || typeof event.waktu !== "string" || Number.isNaN(Date.parse(event.waktu))) {
    res.writeHead(400).end();
    return;
  }
  const receivedAt = new Date().toISOString();
  const record = {
    waktu: event.waktu,
    diterimaPada: receivedAt,
    layanan: "gudangku",
    jenis: event.jenis,
    rute: typeof event.rute === "string" ? event.rute.slice(0, 100) : "tidak_diketahui",
    ...(Number.isInteger(event.status) ? { status: event.status } : {}),
    ...(typeof event.alasan === "string" ? { alasan: event.alasan.slice(0, 60) } : {}),
  };
  try {
    await save(record);
    const rule = rules[record.jenis];
    const now = Date.now();
    const recent = (windows.get(record.jenis) ?? []).filter((time) => now - time <= rule.ms);
    recent.push(now);
    windows.set(record.jenis, recent);
    if (recent.length === rule.limit) {
      const alert = {
        waktu: receivedAt,
        jenis: "peringatan",
        aturan: rule.id,
        event: record.jenis,
        hitungan: recent.length,
        jendelaDetik: rule.ms / 1000,
        klasifikasi: "perlu_triase",
      };
      await save(alert);
      console.warn(JSON.stringify(alert));
    }
    res.writeHead(202, { "content-type": "application/json" }).end('{"accepted":true}');
  } catch {
    res.writeHead(500).end();
  }
});

server.listen(8080, "0.0.0.0", () => console.log("security-log collector ready on 8080"));
