import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";

export async function daftarKatalogPublik() {
  "use cache";
  cacheLife("hours");
  cacheTag("katalog-produk");

  const produk = await prisma.produk.findMany({
    where: { tersedia: true },
    omit: { pemilikId: true },
    orderBy: { nama: "asc" },
  });

  return { produk, diambilPada: new Date().toISOString() };
}
