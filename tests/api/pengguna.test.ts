import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findMany: vi.fn() } },
}));

import { GET } from "@/app/api/v1/pengguna/route";
import { ambilSesi } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

describe("GET /api/v1/pengguna gagal mengambil data", () => {
  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "admin-uji", peran: "ADMIN" });
    vi.mocked(prisma.user.findMany).mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("mengembalikan Problem Details 500 tanpa membocorkan galat database", async () => {
    vi.mocked(prisma.user.findMany).mockRejectedValueOnce(
      new Error("detail database rahasia")
    );

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(response.headers.get("Content-Type")).toContain("application/problem+json");
    expect(body).toMatchObject({
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
    });
    expect(JSON.stringify(body)).not.toContain("detail database rahasia");
  });
});
