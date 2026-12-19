import { test, expect } from "@playwright/test";

test.use({ storageState: "playwright/.auth/pengguna1.json" });

test("pengguna menambah barang dan melihatnya di katalog", async ({ page }) => {
  const namaBarang = `Tepung Uji E2E ${Date.now()}`;

  await page.goto("/barang/tambah");
  await page.getByLabel("Nama Barang").fill(namaBarang);
  await page.getByLabel("Kategori").selectOption("Sembako");
  await page.getByLabel("Stok", { exact: true }).fill("15");
  await page.getByLabel("Stok Minimum").fill("3");
  await page.getByLabel("Satuan").selectOption("kg");
  await page.getByLabel("Barang tersedia").check();
  await page.getByRole("button", { name: "Simpan Barang" }).click();

  await expect(page).toHaveURL(/\/barang\/c/);
  await expect(page.getByRole("heading", { name: namaBarang })).toBeVisible();

  await page.goto("/katalog");
  // Katalog memakai revalidateTag("katalog-produk", "max") (stale-while-revalidate),
  // sehingga muatan pertama dapat menampilkan cache lama sebelum data baru siap.
  const sel = page.getByRole("cell", { name: namaBarang });
  if (!(await sel.isVisible().catch(() => false))) {
    await page.reload();
  }
  await expect(sel).toBeVisible();
});
