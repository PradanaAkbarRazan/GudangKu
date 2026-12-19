import "server-only";

type Jenis = "akses_ditolak" | "login_gagal" | "input_ditolak";
type Nilai = string | number;

/** Logs only controlled event metadata; never pass credentials, PII, or request bodies. */
export function catatKejadian(jenis: Jenis, data: Record<string, Nilai> = {}) {
  const kejadian = {
    waktu: new Date().toISOString(),
    jenis,
    layanan: "gudangku",
    ...data,
  };
  const baris = JSON.stringify(kejadian);
  console.warn(baris);

  const endpoint = process.env.SECURITY_LOG_URL;
  const token = process.env.SECURITY_LOG_TOKEN;
  if (!endpoint || !token) return;

  void fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: baris,
    signal: AbortSignal.timeout(1000),
  }).catch(() => {
    // Keep the local structured log as fallback; do not print endpoint/token/error data.
  });
}
