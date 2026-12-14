export type Peran = "PENGGUNA" | "ADMIN";
export type Pengguna = { id: string; peran: Peran };

// Izin yang tidak tercantum di sini selalu ditolak.
const IZIN = {
  "produk:buat": ["PENGGUNA", "ADMIN"],
  "produk:ubah-milik": ["PENGGUNA", "ADMIN"],
  "produk:hapus-milik": ["PENGGUNA", "ADMIN"],
  "produk:kelola-semua": ["ADMIN"],
  "produk:lihat-katalog": ["PENGGUNA", "ADMIN"],
  "stok:catat": ["PENGGUNA", "ADMIN"],
  "pengguna:lihat": ["ADMIN"],
  "pengguna:ubah-peran": ["ADMIN"],
} as const satisfies Record<string, readonly Peran[]>;

export type Izin = keyof typeof IZIN;

export function boleh(pengguna: Pengguna, izin: Izin): boolean {
  return (IZIN[izin] as readonly Peran[]).includes(pengguna.peran);
}

export function cakupanProduk(pengguna: Pengguna) {
  return boleh(pengguna, "produk:kelola-semua")
    ? {}
    : { pemilikId: pengguna.id };
}
