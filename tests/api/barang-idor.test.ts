import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/v1/barang/[id]/route";
import { ambilSesi } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { produk: { updateMany: vi.fn() } } }));
vi.mock("@/lib/log-keamanan", () => ({ catatKejadian: vi.fn(), samarkanEmail: vi.fn() }));
const idUji = "clh3q6j8a0000u1z5m2x9k3p4";
const requestPatch = () => new Request(`http://localhost/api/v1/barang/${idUji}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ nama: "Panel Baru" }),
});

describe("PATCH barang membatasi kepemilikan", () => {
  beforeEach(() => vi.clearAllMocks());

  it("mengembalikan 401 tanpa sesi", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const response = await PATCH(requestPatch(), { params: Promise.resolve({ id: idUji }) });
    expect(response.status).toBe(401);
  });

  it("mengembalikan 404 dan mengikat kueri ke pemilik sesi", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "user-b", peran: "PENGGUNA" });
    vi.mocked(prisma.produk.updateMany).mockResolvedValue({ count: 0 } as never);
    const response = await PATCH(requestPatch(), { params: Promise.resolve({ id: idUji }) });
    expect(response.status).toBe(404);
    expect(prisma.produk.updateMany).toHaveBeenCalledWith({
      where: { id: idUji, pemilikId: "user-b" },
      data: { nama: "Panel Baru" },
    });
  });
});
