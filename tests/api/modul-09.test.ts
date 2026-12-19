import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pengguna } from "@/lib/otorisasi";
import { prisma } from "@/lib/prisma";
import { ambilSesi } from "@/lib/dal";
import { GET as daftar, POST } from "@/app/api/v1/barang/route";
import { DELETE, GET as detail, PATCH } from "@/app/api/v1/barang/[id]/route";
import { A, bersihkanDataUji, buatDataUji } from "../data-uji";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));

const URL_DAFTAR = "http://localhost/api/v1/barang";
const ID_TIDAK_ADA = "clh3q6j8a0000u1z5m2x9k3p4";
let idProduk = "";
const sebagai = (pengguna: Pengguna | null) => vi.mocked(ambilSesi).mockResolvedValue(pengguna);
const konteks = (id: string) => ({ params: Promise.resolve({ id }) });
const kirim = (url: string, method: string, body?: string) =>
  new Request(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body,
  });
const dataBaru = (nama = `M09 Produk Baru ${Date.now()}`) => ({
  nama,
  kategori: "Makanan",
  stok: 12,
  stokMinimum: 2,
  satuan: "pcs",
});

beforeEach(async () => {
  idProduk = (await buatDataUji()).id;
  await prisma.produk.update({ where: { id: idProduk }, data: { tersedia: true } });
  vi.mocked(ambilSesi).mockReset();
});

afterEach(async () => {
  await prisma.produk.deleteMany({ where: { nama: { startsWith: "M09 " } } });
});

afterAll(async () => {
  await bersihkanDataUji();
  await prisma.$disconnect();
});

describe("GET /api/v1/barang", () => {
  it("200 mengembalikan katalog", async () => {
    const response = await daftar(new Request(URL_DAFTAR));
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: idProduk }),
    ]));
  });

  it("400 menolak parameter batas di luar spesifikasi", async () => {
    const response = await daftar(new Request(`${URL_DAFTAR}?batas=51`));
    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toContain("application/problem+json");
  });
});

describe("POST /api/v1/barang", () => {
  it("201 membuat produk dan menandai cache katalog basi", async () => {
    sebagai(A);
    const response = await POST(kirim(URL_DAFTAR, "POST", JSON.stringify(dataBaru())));
    expect(response.status).toBe(201);
    expect(response.headers.get("Location")).toMatch(/^\/api\/v1\/barang\//);
    const { revalidateTag } = await import("next/cache");
    expect(revalidateTag).toHaveBeenCalledWith("katalog-produk", "max");
  });

  it("422 menolak kategori yang tidak dikenal", async () => {
    sebagai(A);
    const response = await POST(kirim(URL_DAFTAR, "POST", JSON.stringify({ ...dataBaru(), kategori: "Elektronik" })));
    expect(response.status).toBe(422);
    expect(response.headers.get("Content-Type")).toContain("application/problem+json");
  });
});

describe("GET /api/v1/barang/{id}", () => {
  it("200 mengembalikan produk yang ditemukan", async () => {
    const response = await detail(new Request(`${URL_DAFTAR}/${idProduk}`), konteks(idProduk));
    expect(response.status).toBe(200);
    expect((await response.json()).id).toBe(idProduk);
  });

  it("404 menyembunyikan produk yang tidak tersedia dari katalog publik", async () => {
    await prisma.produk.update({ where: { id: idProduk }, data: { tersedia: false } });
    const response = await detail(new Request(`${URL_DAFTAR}/${idProduk}`), konteks(idProduk));
    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("404 untuk produk yang tidak ada", async () => {
    const response = await detail(new Request(`${URL_DAFTAR}/${ID_TIDAK_ADA}`), konteks(ID_TIDAK_ADA));
    expect(response.status).toBe(404);
  });
});

describe("PATCH /api/v1/barang/{id}", () => {
  it("200 memperbarui produk milik pengguna", async () => {
    sebagai(A);
    const nama = `M09 Hasil PATCH ${Date.now()}`;
    const response = await PATCH(kirim(`${URL_DAFTAR}/${idProduk}`, "PATCH", JSON.stringify({ nama })), konteks(idProduk));
    expect(response.status).toBe(200);
    expect((await response.json()).nama).toBe(nama);
    const { revalidateTag } = await import("next/cache");
    expect(revalidateTag).toHaveBeenCalledWith("katalog-produk", "max");
  });

  it("422 menolak stok negatif", async () => {
    sebagai(A);
    const response = await PATCH(kirim(`${URL_DAFTAR}/${idProduk}`, "PATCH", JSON.stringify({ stok: -1 })), konteks(idProduk));
    expect(response.status).toBe(422);
  });
});

describe("DELETE /api/v1/barang/{id}", () => {
  it("204 menghapus produk milik pengguna", async () => {
    sebagai(A);
    const response = await DELETE(kirim(`${URL_DAFTAR}/${idProduk}`, "DELETE"), konteks(idProduk));
    expect(response.status).toBe(204);
    const { revalidateTag } = await import("next/cache");
    expect(revalidateTag).toHaveBeenCalledWith("katalog-produk", "max");
  });

  it("404 untuk produk yang tidak dimiliki", async () => {
    sebagai({ id: "akun-lain-m09", peran: "PENGGUNA" });
    const response = await DELETE(kirim(`${URL_DAFTAR}/${idProduk}`, "DELETE"), konteks(idProduk));
    expect(response.status).toBe(404);
  });
});
