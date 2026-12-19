import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pengguna } from "@/lib/otorisasi";
import { ambilSesi } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { DELETE } from "@/app/api/v1/barang/[id]/route";
import { GET as daftarPengguna } from "@/app/api/v1/pengguna/route";
import { hapusBarang } from "@/app/barang/actions";
import { A, ADMIN, B, bersihkanDataUji, buatDataUji } from "./data-uji";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const sebagai = (pengguna: Pengguna | null) =>
  vi.mocked(ambilSesi).mockResolvedValue(pengguna);

let id = "";

async function hapusApi() {
  return DELETE(new Request(`http://localhost/api/v1/barang/${id}`, { method: "DELETE" }), {
    params: Promise.resolve({ id }),
  });
}

async function hapusAksi() {
  try {
    return await hapusBarang(id, {}, new FormData());
  } catch (error) {
    if (error instanceof Error && (error.message === "REDIRECT:/barang" || error.message === "NEXT_REDIRECT")) {
      return { pesan: "" };
    }
    throw error;
  }
}

async function sisaProduk() {
  return prisma.produk.count({ where: { id } });
}

beforeEach(async () => {
  id = (await buatDataUji()).id;
  vi.mocked(ambilSesi).mockReset();
});

afterAll(async () => {
  await bersihkanDataUji();
  await prisma.$disconnect();
});

describe("DELETE /api/v1/barang/{id}", () => {
  it.each<[string, Pengguna | null, number, number]>([
    ["tanpa sesi", null, 401, 1],
    ["pengguna lain (IDOR)", B, 404, 1],
    ["pemilik", A, 204, 0],
    ["admin", ADMIN, 204, 0],
  ])("%s", async (_nama, pengguna, status, jumlahSisa) => {
    sebagai(pengguna);
    expect((await hapusApi()).status).toBe(status);
    expect(await sisaProduk()).toBe(jumlahSisa);
  });
});

describe("GET /api/v1/pengguna", () => {
  it.each<[Pengguna | null, number]>([
    [null, 401],
    [A, 403],
    [ADMIN, 200],
  ])("sesi %o menghasilkan %i", async (pengguna, status) => {
    sebagai(pengguna);
    const response = await daftarPengguna();
    expect(response.status).toBe(status);
    if (status === 200) {
      const body = await response.json();
      expect(body.data[0]).not.toHaveProperty("passwordHash");
      expect(body.data[0]).not.toHaveProperty("password");
    }
  });
});

describe("Server Action hapusBarang dipanggil langsung", () => {
  it.each<[string, Pengguna | null, string, number]>([
    ["tanpa sesi", null, "Silakan masuk terlebih dahulu.", 1],
    ["pengguna lain (IDOR)", B, "Barang tidak ditemukan.", 1],
    ["pemilik", A, "", 0],
  ])("%s", async (_nama, pengguna, pesan, jumlahSisa) => {
    sebagai(pengguna);
    const hasil = await hapusAksi();
    if (pesan) expect(hasil?.pesan).toBe(pesan);
    expect(await sisaProduk()).toBe(jumlahSisa);
  });
});
