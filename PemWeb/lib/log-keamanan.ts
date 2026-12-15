import "server-only";

type Jenis = "akses_ditolak" | "login_gagal";
type Nilai = string | number;

export function catatKejadian(jenis: Jenis, data: Record<string, Nilai>) {
  console.warn(JSON.stringify({ waktu: new Date().toISOString(), jenis, ...data }));
}

export const samarkanEmail = (email: string) =>
  email.replace(/^(.).*@/, "$1***@");
