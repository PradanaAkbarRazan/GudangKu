import { test as setup, expect } from "@playwright/test";

const AKUN = ["pengguna1", "pengguna2", "admin"];
const sandi = process.env.SANDI_UJI ?? "SandiUji123!";

for (const akun of AKUN) {
  setup(`masuk sebagai ${akun}`, async ({ page }) => {
    await page.goto("/masuk");
    await page.getByLabel("Email").fill(`${akun}@uji.local`);
    await page.getByLabel("Kata Sandi").fill(sandi);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL(/\/barang/);
    await page.context().storageState({
      path: `playwright/.auth/${akun}.json`,
    });
  });
}
