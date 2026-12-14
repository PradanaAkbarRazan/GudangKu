import { prisma } from "@/lib/prisma";
import type { Pengguna } from "@/lib/otorisasi";

export const A: Pengguna = { id: "mod10-uji-a", peran: "PENGGUNA" };
export const B: Pengguna = { id: "mod10-uji-b", peran: "PENGGUNA" };
export const ADMIN: Pengguna = { id: "mod10-uji-admin", peran: "ADMIN" };
const KODE_UJI = "M10-TEST-001";

export async function bersihkanDataUji() {
  await prisma.riwayatStok.deleteMany({ where: { produk: { kodeRute: KODE_UJI } } });
  await prisma.produk.deleteMany({ where: { kodeRute: KODE_UJI } });
  await prisma.user.deleteMany({ where: { id: { in: [A.id, B.id, ADMIN.id] } } });
}

export async function buatDataUji() {
  await bersihkanDataUji();

  const now = new Date();
  await prisma.user.createMany({
    data: [A, B, ADMIN].map((user) => ({
      id: user.id,
      name: user.id,
      email: `${user.id}@contoh.test`,
      emailVerified: false,
      role: user.peran,
      createdAt: now,
      updatedAt: now,
    })),
  });

  return prisma.produk.create({
    data: {
      kodeRute: KODE_UJI,
      nama: "Produk Uji Modul 10",
      kategori: "Sembako",
      stok: 10,
      stokMinimum: 2,
      satuan: "pcs",
      pemilikId: A.id,
    },
  });
}
