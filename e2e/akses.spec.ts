import { test, expect } from "@playwright/test";

const ID_PRODUK_PENGGUNA_2 = "clm12uji00000000000009002";

test.describe("tanpa login", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("halaman tambah barang dialihkan ke /masuk", async ({ page }) => {
    await page.goto("/barang/tambah");
    await expect(page).toHaveURL(/\/masuk/);
  });

  test("POST /api/v1/barang ditolak 401", async ({ page }) => {
    const res = await page.request.post("/api/v1/barang", {
      data: {
        nama: "Barang Tanpa Sesi",
        kategori: "Sembako",
        stok: 1,
        stokMinimum: 0,
        satuan: "pcs",
      },
    });
    expect(res.status()).toBe(401);
  });
});

test.describe("sebagai pengguna1", () => {
  test.use({ storageState: "playwright/.auth/pengguna1.json" });

  test("peran salah: GET /api/v1/pengguna ditolak 403", async ({ page }) => {
    const res = await page.request.get("/api/v1/pengguna");
    expect(res.status()).toBe(403);
    expect(await res.text()).not.toContain("@uji.local");
  });

  test("objek milik pengguna2: DELETE /api/v1/barang/{id} ditolak 404 tanpa data", async ({
    page,
  }) => {
    const res = await page.request.delete(
      `/api/v1/barang/${ID_PRODUK_PENGGUNA_2}`
    );
    expect(res.status()).toBe(404);
    expect(await res.text()).not.toContain("Minyak Rahasia Pengguna Dua");
  });
});

test.describe("sebagai admin (kontrol positif)", () => {
  test.use({ storageState: "playwright/.auth/admin.json" });

  test("GET /api/v1/pengguna mengembalikan 200", async ({ page }) => {
    const res = await page.request.get("/api/v1/pengguna");
    expect(res.status()).toBe(200);
  });
});
