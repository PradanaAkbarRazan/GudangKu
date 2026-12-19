import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/eksternal/cuaca", () => ({ ambilCuaca: vi.fn() }));
import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { GET } from "@/app/api/v1/cuaca/route";

describe("GET /api/v1/cuaca", () => {
  it("200 dan no-store saat data tersedia", async () => {
    vi.mocked(ambilCuaca).mockResolvedValue({ suhuC: 30, waktu: "2026-10-16T15:30" });
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ suhuC: 30, waktu: "2026-10-16T15:30" });
  });

  it("503 Problem Details saat layanan gagal", async () => {
    vi.mocked(ambilCuaca).mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(503);
    expect(response.headers.get("Content-Type")).toContain("application/problem+json");
  });
});
