import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { cakupanProduk, type Pengguna } from "@/lib/otorisasi";

export function daftarProdukMilik(pengguna: Pengguna) {
  return prisma.produk.findMany({
    where: cakupanProduk(pengguna),
    orderBy: { nama: "asc" },
  });
}

export function cariProdukMilik(pengguna: Pengguna, id: string) {
  return prisma.produk.findFirst({
    where: { id, ...cakupanProduk(pengguna) },
  });
}

export async function ubahProdukMilik(
  pengguna: Pengguna,
  id: string,
  data: Prisma.ProdukUpdateManyMutationInput
) {
  return prisma.produk.updateMany({
    where: { id, ...cakupanProduk(pengguna) },
    data,
  });
}

export async function hapusProdukMilik(pengguna: Pengguna, id: string) {
  const hasil = await prisma.produk.deleteMany({
    where: { id, ...cakupanProduk(pengguna) },
  });
  return hasil.count > 0;
}
