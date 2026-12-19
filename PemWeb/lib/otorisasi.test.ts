import { describe, it, expect } from "vitest";
import { boleh, cakupanProduk, type Izin, type Peran } from "./otorisasi";

describe("matriks akses boleh()", () => {
  it.each<[Peran, Izin, boolean]>([
    ["PENGGUNA", "produk:buat", true],
    ["PENGGUNA", "produk:ubah-milik", true],
    ["PENGGUNA", "produk:hapus-milik", true],
    ["PENGGUNA", "produk:lihat-katalog", true],
    ["PENGGUNA", "stok:catat", true],
    ["PENGGUNA", "produk:kelola-semua", false],
    ["PENGGUNA", "pengguna:lihat", false],
    ["PENGGUNA", "pengguna:ubah-peran", false],
    ["ADMIN", "produk:buat", true],
    ["ADMIN", "produk:kelola-semua", true],
    ["ADMIN", "pengguna:lihat", true],
    ["ADMIN", "pengguna:ubah-peran", true],
  ])("%s, izin %s: %s", (peran, izin, hasil) => {
    expect(boleh({ id: "u-uji", peran }, izin)).toBe(hasil);
  });
});

describe("cakupanProduk()", () => {
  it("PENGGUNA dibatasi pemilikId sesi", () => {
    expect(cakupanProduk({ id: "u-1", peran: "PENGGUNA" })).toEqual({
      pemilikId: "u-1",
    });
  });

  it("ADMIN mendapat cakupan semua produk", () => {
    expect(cakupanProduk({ id: "admin-1", peran: "ADMIN" })).toEqual({});
  });
});
