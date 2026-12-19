# GudangKu Web — PemWeb

Ini adalah aplikasi web GudangKu yang dikembangkan sebagai produk berkelanjutan hingga milestone **v0.3**. Dokumen repository utama memuat arsitektur, setup, endpoint, pengujian, dan tautan bukti: [README GudangKu](../README.md).

## Stack aplikasi

Next.js App Router 16.5.1, React, TypeScript, Tailwind CSS, Prisma 7/PostgreSQL, Better Auth, dan Zod. Katalog publik menggunakan cache katalog yang terpisah dari data sesi. Informasi suhu Open-Meteo ditampilkan pada katalog dengan status memuat dan fallback saat layanan gagal.

## Fitur utama

- Pengguna masuk dan mendaftar dengan sesi Better Auth.
- `PENGGUNA` membuat, mengubah, dan menghapus barang miliknya sendiri; `ADMIN` mengelola seluruh barang dan melihat pengguna.
- Katalog publik hanya menampilkan barang tersedia.
- Riwayat stok terhubung ke barang dan dilindungi pemeriksaan kepemilikan server-side.
- API v1 menggunakan respons Problem Details untuk kondisi kesalahan.

## Endpoint

| Endpoint | Fungsi |
|---|---|
| `GET /api/v1/barang` | Katalog publik dengan filter dan pagination. |
| `POST /api/v1/barang` | Membuat barang; sesi wajib. |
| `GET/PATCH/DELETE /api/v1/barang/{id}` | Detail publik barang tersedia; mutasi mensyaratkan pemilik atau ADMIN. |
| `GET /api/v1/barang/{id}/riwayat-stok` | Riwayat untuk pemilik atau ADMIN. |
| `GET /api/v1/pengguna` | Daftar pengguna khusus ADMIN. |
| `GET /api/v1/cuaca` | Suhu Open-Meteo atau `503` saat layanan tidak tersedia. |

Spesifikasi lengkap: [`docs/api/openapi.yaml`](../docs/api/openapi.yaml).

## Jalankan aplikasi

Konfigurasikan `PemWeb/.env` secara lokal dari `.env.example`; isi `DATABASE_URL`, `BETTER_AUTH_SECRET`, dan `BETTER_AUTH_URL` tanpa memasukkan nilai rahasia ke repository. Dari folder `PemWeb/`:

```powershell
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Detail setup PostgreSQL dan tes database uji `produk_uji` ada pada [README utama](../README.md).
