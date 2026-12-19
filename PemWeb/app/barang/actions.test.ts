import { describe, it, expect, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { simpanBarang, ubahBarang, hapusBarang } from "./actions";
import { ambilSesi } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import {
  cariProdukMilik,
  hapusProdukMilik,
  ubahProdukMilik,
} from "@/lib/layanan/produk";

vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    produk: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
    riwayatStok: {
      count: vi.fn(),
    },
  },
}));
vi.mock("@/lib/layanan/produk", () => ({
  cariProdukMilik: vi.fn(),
  ubahProdukMilik: vi.fn(),
  hapusProdukMilik: vi.fn(),
}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

function buatForm(isi: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(isi)) fd.set(k, v);
  return fd;
}

const formSah = {
  name: "Gula Pasir Baru",
  category: "Sembako",
  stock: "20",
  minimumStock: "5",
  unit: "kg",
  tersedia: "on",
};

describe("simpanBarang (mocked)", () => {
  it("tanpa sesi: ditolak dan DB tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const hasil = await simpanBarang({}, buatForm(formSah));
    expect(hasil.pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(prisma.produk.create).not.toHaveBeenCalled();
  });

  it("pemilik diambil dari sesi, bukan dari FormData", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(prisma.produk.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.produk.findMany).mockResolvedValue([
      { kodeRute: "PRD001" } as never,
    ]);
    vi.mocked(prisma.produk.create).mockResolvedValue({
      id: "clh3q6j8a0000u1z5m2x9k3p4",
    } as never);

    await expect(
      simpanBarang({}, buatForm({ ...formSah, pemilikId: "u-penyerang" }))
    ).rejects.toThrow("NEXT_REDIRECT");

    expect(prisma.produk.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        kodeRute: "PRD002",
        nama: "Gula Pasir Baru",
        pemilikId: "u-1",
      }),
    });
  });

  it("menolak nama barang tidak valid sebelum akses DB", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    const hasil = await simpanBarang({}, buatForm({ ...formSah, name: "ab" }));
    expect(hasil.galat?.name).toBeDefined();
    expect(prisma.produk.create).not.toHaveBeenCalled();
  });

  it("menolak nama barang yang sudah terdaftar", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(prisma.produk.findFirst).mockResolvedValue({ id: "sudah-ada" } as never);
    const hasil = await simpanBarang({}, buatForm(formSah));
    expect(hasil.galat?.name).toEqual(["Nama barang sudah terdaftar."]);
    expect(prisma.produk.create).not.toHaveBeenCalled();
  });

  it("menangani galat duplikat Prisma P2002", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(prisma.produk.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.produk.findMany).mockResolvedValue([]);
    vi.mocked(prisma.produk.create).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("duplikat", {
        code: "P2002",
        clientVersion: "7.10.1",
      })
    );
    const hasil = await simpanBarang({}, buatForm(formSah));
    expect(hasil.pesan).toBe("Data barang sudah tersedia.");
  });
});

describe("ubahBarang (mocked)", () => {
  it("tanpa sesi: ditolak dan DAL tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const hasil = await ubahBarang("id-1", {}, buatForm(formSah));
    expect(hasil.pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(ubahProdukMilik).not.toHaveBeenCalled();
  });

  it("menolak input tidak valid sebelum memanggil DAL", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    const hasil = await ubahBarang("id-1", {}, buatForm({ ...formSah, stock: "-5" }));
    expect(hasil.galat?.stock).toBeDefined();
    expect(ubahProdukMilik).not.toHaveBeenCalled();
  });

  it("menolak jika produk di luar cakupan pemilik", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-2", peran: "PENGGUNA" });
    vi.mocked(ubahProdukMilik).mockResolvedValue({ count: 0 } as never);
    const hasil = await ubahBarang("id-milik-u1", {}, buatForm(formSah));
    expect(hasil.pesan).toBe(
      "Barang tidak ditemukan atau Anda tidak memiliki akses."
    );
  });

  it("berhasil memperbarui produk milik sesi", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(ubahProdukMilik).mockResolvedValue({ count: 1 } as never);
    const hasil = await ubahBarang("id-milik-u1", {}, buatForm(formSah));
    expect(hasil.pesan).toBe("Perubahan barang berhasil disimpan.");
  });

  it("menangani galat duplikat Prisma P2002 saat ubahBarang", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(ubahProdukMilik).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("duplikat", {
        code: "P2002",
        clientVersion: "7.10.1",
      })
    );
    const hasil = await ubahBarang("id-milik-u1", {}, buatForm(formSah));
    expect(hasil.pesan).toBe("Gunakan nama barang yang berbeda.");
  });

  it("menangani galat Prisma P2025 saat ubahBarang", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(ubahProdukMilik).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("tidak ada", {
        code: "P2025",
        clientVersion: "7.10.1",
      })
    );
    const hasil = await ubahBarang("id-milik-u1", {}, buatForm(formSah));
    expect(hasil.pesan).toBe("Barang tidak ditemukan atau sudah dihapus.");
  });
});

describe("hapusBarang (mocked)", () => {
  it("tanpa sesi: ditolak dan DAL tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const hasil = await hapusBarang("id-1", {}, new FormData());
    expect(hasil.pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(cariProdukMilik).not.toHaveBeenCalled();
    expect(hapusProdukMilik).not.toHaveBeenCalled();
  });

  it("mengembalikan pesan tidak ditemukan jika produk di luar cakupan", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-2", peran: "PENGGUNA" });
    vi.mocked(cariProdukMilik).mockResolvedValue(null);
    const hasil = await hapusBarang("id-milik-u1", {}, new FormData());
    expect(hasil.pesan).toBe("Barang tidak ditemukan.");
    expect(hapusProdukMilik).not.toHaveBeenCalled();
  });

  it("menolak penghapusan jika masih memiliki riwayat stok", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(cariProdukMilik).mockResolvedValue({ id: "id-1" } as never);
    vi.mocked(prisma.riwayatStok.count).mockResolvedValue(2);
    const hasil = await hapusBarang("id-1", {}, new FormData());
    expect(hasil.pesan).toBe(
      "Barang tidak dapat dihapus karena masih memiliki riwayat stok."
    );
    expect(hapusProdukMilik).not.toHaveBeenCalled();
  });

  it("berhasil menghapus produk tanpa riwayat lalu redirect", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(cariProdukMilik).mockResolvedValue({ id: "id-1" } as never);
    vi.mocked(prisma.riwayatStok.count).mockResolvedValue(0);
    vi.mocked(hapusProdukMilik).mockResolvedValue(true);
    await expect(hapusBarang("id-1", {}, new FormData())).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    expect(hapusProdukMilik).toHaveBeenCalledWith(
      { id: "u-1", peran: "PENGGUNA" },
      "id-1"
    );
  });
});
