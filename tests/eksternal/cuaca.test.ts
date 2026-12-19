import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { ambilCuaca } from "@/lib/eksternal/cuaca";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ambilCuaca dengan fetch tiruan", () => {
  it("memetakan suhu dari respons valid", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      current: { time: "2026-10-16T15:30", temperature_2m: 31.2 },
    })));
    await expect(ambilCuaca()).resolves.toEqual({ suhuC: 31.2, waktu: "2026-10-16T15:30" });
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain("current=temperature_2m");
  });

  it("mengembalikan null untuk status 503", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("sibuk", { status: 503 })));
    await expect(ambilCuaca()).resolves.toBeNull();
  });

  it("mengembalikan null untuk format respons yang berubah", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ current: { temperature_2m: "panas" } })));
    await expect(ambilCuaca()).resolves.toBeNull();
  });

  it("mengembalikan null setelah timeout", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new DOMException("habis", "TimeoutError"); }));
    await expect(ambilCuaca()).resolves.toBeNull();
  });
});
