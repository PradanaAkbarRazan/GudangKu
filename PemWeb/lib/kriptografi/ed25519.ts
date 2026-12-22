import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";

export type MuatanRiwayat = {
  id: string;
  produkId: string;
  jenis: "MASUK" | "KELUAR";
  jumlah: number;
  catatan: string | null;
  dibuatPada: string;
};

export function kanonisasiRiwayat(data: MuatanRiwayat): Buffer {
  return Buffer.from(JSON.stringify([
    "GudangKu:RiwayatStok:v1",
    data.id,
    data.produkId,
    data.jenis,
    data.jumlah,
    data.catatan,
    data.dibuatPada,
  ]), "utf8");
}

export function buatPasanganKunci() {
  const pair = generateKeyPairSync("ed25519");
  const kunciPublik = pair.publicKey.export({ type: "spki", format: "pem" }).toString();
  const kunciPrivat = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const id = createHash("sha256").update(kunciPublik).digest("hex").slice(0, 24);
  return { id, kunciPublik, kunciPrivat };
}

export function tandaTangani(data: MuatanRiwayat, kunciPrivat: string | KeyObject): string {
  const key = typeof kunciPrivat === "string" ? createPrivateKey(kunciPrivat) : kunciPrivat;
  return sign(null, kanonisasiRiwayat(data), key).toString("base64");
}

export function verifikasiTandaTangan(
  data: MuatanRiwayat,
  signatureBase64: string,
  kunciPublik: string | KeyObject
): boolean {
  try {
    const key = typeof kunciPublik === "string" ? createPublicKey(kunciPublik) : kunciPublik;
    const signature = Buffer.from(signatureBase64, "base64");
    if (signature.length !== 64 || signature.toString("base64") !== signatureBase64) return false;
    return verify(null, kanonisasiRiwayat(data), key, signature);
  } catch {
    return false;
  }
}

export type StatusVerifikasiRiwayat =
  | "TERVERIFIKASI"
  | "TERVERIFIKASI_DICABUT"
  | "TIDAK_VALID"
  | "TIDAK_DITANDATANGANI";

export function statusVerifikasiRiwayat(
  data: MuatanRiwayat,
  tandaTangan: string | null,
  kunciPublik: string | null,
  statusKunci: "AKTIF" | "DICABUT" | null
): StatusVerifikasiRiwayat {
  if (!tandaTangan || !kunciPublik) return "TIDAK_DITANDATANGANI";
  if (!verifikasiTandaTangan(data, tandaTangan, kunciPublik)) return "TIDAK_VALID";
  return statusKunci === "DICABUT"
    ? "TERVERIFIKASI_DICABUT"
    : "TERVERIFIKASI";
}
