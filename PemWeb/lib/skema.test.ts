import { describe, it, expect } from "vitest";
import {
  skemaBarang,
  skemaId,
  skemaKueriProduk,
  skemaProdukBaru,
  skemaProdukUbah,
} from "./skema";

const formSah = {
  name: "Beras Premium",
  category: "Sembako",
  stock: "50",
  minimumStock: "10",
  unit: "kg",
  tersedia: "on",
};

const apiSah = {
  nama: "Beras Premium",
  kategori: "Sembako",
  stok: 50,
  stokMinimum: 10,
  satuan: "kg",
  tersedia: true,
};

describe("skemaBarang (FormData Server Action)", () => {
  it.each([
    ["data lengkap", formSah],
    ["nama tepat 3 karakter", { ...formSah, name: "abc" }],
    ["stok batas minimum 0", { ...formSah, stock: "0", minimumStock: "0" }],
    ["stok batas maksimum 100000", { ...formSah, stock: "100000" }],
  ])("menerima %s", (_, data) => {
    expect(skemaBarang.safeParse(data).success).toBe(true);
  });

  it.each([
    ["nama 2 karakter", { ...formSah, name: "ab" }, "name"],
    ["nama hanya spasi", { ...formSah, name: "   " }, "name"],
    ["kategori tidak valid", { ...formSah, category: "Elektronik" }, "category"],
    ["stok negatif", { ...formSah, stock: "-1" }, "stock"],
    ["stok desimal", { ...formSah, stock: "10.5" }, "stock"],
    ["stok melebihi 100000", { ...formSah, stock: "100001" }, "stock"],
    ["satuan tidak valid", { ...formSah, unit: "box" }, "unit"],
  ])("menolak %s pada field yang tepat", (_, data, field) => {
    const hasil = skemaBarang.safeParse(data);
    expect(hasil.success).toBe(false);
    expect(hasil.error?.issues[0].path).toEqual([field]);
  });
});

describe("skemaProdukBaru & skemaProdukUbah (JSON API strictObject)", () => {
  it("menerima payload valid", () => {
    expect(skemaProdukBaru.safeParse(apiSah).success).toBe(true);
    expect(skemaProdukUbah.safeParse({ nama: "Gula Aren" }).success).toBe(true);
  });

  it("menolak field tambahan pemilikId (mass assignment) pada POST", () => {
    const hasil = skemaProdukBaru.safeParse({ ...apiSah, pemilikId: "u-lain" });
    expect(hasil.success).toBe(false);
  });

  it("menolak field tambahan pemilikId (mass assignment) pada PATCH", () => {
    const hasil = skemaProdukUbah.safeParse({ nama: "Baru", pemilikId: "u-lain" });
    expect(hasil.success).toBe(false);
  });

  it("menolak PATCH kosong", () => {
    expect(skemaProdukUbah.safeParse({}).success).toBe(false);
  });

  it("memvalidasi kueri daftar produk dan CUID", () => {
    expect(skemaKueriProduk.safeParse({ halaman: "1", batas: "10" }).success).toBe(true);
    expect(skemaKueriProduk.safeParse({ batas: "51" }).success).toBe(false);
    expect(skemaId.safeParse("clh3q6j8a0000u1z5m2x9k3p4").success).toBe(true);
    expect(skemaId.safeParse("bukan-cuid").success).toBe(false);
  });
});
