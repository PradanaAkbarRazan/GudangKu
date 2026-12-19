import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  cariProdukMilik,
  daftarProdukMilik,
  hapusProdukMilik,
  ubahProdukMilik,
} from "@/lib/layanan/produk";
import { A, ADMIN, B, bersihkanDataUji, buatDataUji } from "../data-uji";

const KODE_B = "M12-TEST-B";

async function bersihkanSemua() {
  await prisma.riwayatStok.deleteMany({
    where: { produk: { kodeRute: KODE_B } },
  });
  await prisma.produk.deleteMany({ where: { kodeRute: KODE_B } });
  await bersihkanDataUji();
}

let idProdukA = "";
let idProdukB = "";

beforeEach(async () => {
  await bersihkanSemua();
  const produkA = await buatDataUji();
  idProdukA = produkA.id;
  const produkB = await prisma.produk.create({
    data: {
      kodeRute: KODE_B,
      nama: "Produk Rahasia B",
      kategori: "Minuman",
      stok: 5,
      stokMinimum: 1,
      satuan: "botol",
      pemilikId: B.id,
    },
  });
  idProdukB = produkB.id;
});

afterAll(async () => {
  await bersihkanSemua();
  await prisma.$disconnect();
});

describe("DAL produk dengan basis data uji (produk_test)", () => {
  it("daftarProdukMilik hanya mengembalikan produk milik pemanggil", async () => {
    const hasilA = await daftarProdukMilik(A);
    expect(hasilA.map((p) => p.id)).toEqual([idProdukA]);

    const hasilAdmin = await daftarProdukMilik(ADMIN);
    expect(hasilAdmin.map((p) => p.id)).toEqual(
      expect.arrayContaining([idProdukA, idProdukB])
    );
  });

  it("cariProdukMilik mengembalikan null untuk produk milik pengguna lain", async () => {
    expect(await cariProdukMilik(A, idProdukB)).toBeNull();
    expect((await cariProdukMilik(B, idProdukB))?.id).toBe(idProdukB);
  });

  it("ubahProdukMilik menolak update produk milik pengguna lain", async () => {
    const gagal = await ubahProdukMilik(A, idProdukB, { nama: "Diretas A" });
    expect(gagal.count).toBe(0);
    const tetap = await prisma.produk.findUnique({ where: { id: idProdukB } });
    expect(tetap?.nama).toBe("Produk Rahasia B");
  });

  it("hapusProdukMilik tidak menghapus produk milik pengguna lain", async () => {
    expect(await hapusProdukMilik(A, idProdukB)).toBe(false);
    expect(await prisma.produk.count({ where: { id: idProdukB } })).toBe(1);
    expect(await hapusProdukMilik(B, idProdukB)).toBe(true);
    expect(await prisma.produk.count({ where: { id: idProdukB } })).toBe(0);
  });
});
