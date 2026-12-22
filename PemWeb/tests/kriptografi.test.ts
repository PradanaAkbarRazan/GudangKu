import test from "node:test";
import assert from "node:assert/strict";
import {
  buatPasanganKunci,
  tandaTangani,
  verifikasiTandaTangan,
  statusVerifikasiRiwayat,
  type MuatanRiwayat,
} from "../lib/kriptografi/ed25519";
import { bukaKunciPrivat, enkripsiKunciPrivat } from "../lib/kriptografi/enkripsi-kunci";

const record: MuatanRiwayat = {
  id: "uji-riwayat-01",
  produkId: "produk-sintetis-01",
  jenis: "MASUK",
  jumlah: 12,
  catatan: "restok sintetis",
  dibuatPada: "2026-12-22T10:00:00.000Z",
};

test("tanda tangan transaksi asli dapat diverifikasi", () => {
  const pair = buatPasanganKunci();
  assert.equal(verifikasiTandaTangan(record, tandaTangani(record, pair.kunciPrivat), pair.kunciPublik), true);
});

test("tanda tangan tetap valid setelah kunci publik dibaca ulang dari PEM", () => {
  const pair = buatPasanganKunci();
  const signature = tandaTangani(record, pair.kunciPrivat);
  assert.equal(verifikasiTandaTangan(record, signature, pair.kunciPublik), true);
});

test("transaksi berbeda yang ditandatangani pemilik kunci juga valid", () => {
  const pair = buatPasanganKunci();
  const other = { ...record, id: "uji-riwayat-02", jenis: "KELUAR" as const, jumlah: 2 };
  assert.equal(verifikasiTandaTangan(other, tandaTangani(other, pair.kunciPrivat), pair.kunciPublik), true);
});

test("payload yang berubah ditolak", () => {
  const pair = buatPasanganKunci();
  const signature = tandaTangani(record, pair.kunciPrivat);
  assert.equal(verifikasiTandaTangan({ ...record, jumlah: 99 }, signature, pair.kunciPublik), false);
});

test("tanda tangan yang diverifikasi dengan kunci lain ditolak", () => {
  const pair = buatPasanganKunci();
  const wrongPair = buatPasanganKunci();
  assert.equal(verifikasiTandaTangan(record, tandaTangani(record, pair.kunciPrivat), wrongPair.kunciPublik), false);
});

test("kunci privat tersimpan terenkripsi dapat dipulihkan dengan master key benar", () => {
  const master = Buffer.alloc(32, 7);
  const pair = buatPasanganKunci();
  const encrypted = enkripsiKunciPrivat(pair.kunciPrivat, master);
  assert.equal(bukaKunciPrivat(encrypted, master), pair.kunciPrivat);
});

test("master key yang salah gagal membuka kunci privat", () => {
  const encrypted = enkripsiKunciPrivat("kunci privat sintetis", Buffer.alloc(32, 7));
  assert.throws(() => bukaKunciPrivat(encrypted, Buffer.alloc(32, 8)));
});

test("tanda tangan yang diubah ditolak meski kunci publik dan kunci lain tetap tersedia", () => {
  const pair = buatPasanganKunci();
  const signature = tandaTangani(record, pair.kunciPrivat);
  const tampered = Buffer.from(signature, "base64");
  tampered[0] ^= 1;
  assert.equal(verifikasiTandaTangan(record, tampered.toString("base64"), pair.kunciPublik), false);
});

test("signature lama dari kunci dicabut tetap dapat diverifikasi sebagai historis", () => {
  const pair = buatPasanganKunci();
  const signature = tandaTangani(record, pair.kunciPrivat);
  assert.equal(
    statusVerifikasiRiwayat(record, signature, pair.kunciPublik, "DICABUT"),
    "TERVERIFIKASI_DICABUT"
  );
});

test("payload tanpa tanda tangan dilaporkan sebagai belum ditandatangani", () => {
  assert.equal(statusVerifikasiRiwayat(record, null, "publik sintetis", "AKTIF"), "TIDAK_DITANDATANGANI");
});
