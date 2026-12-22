# GudangKu — Milestone 3 (v0.3)

GudangKu adalah aplikasi inventori untuk toko kecil dan UMKM. Aplikasi ini meneruskan produk yang sama dari milestone sebelumnya: pengguna mengelola barang dan stok, sementara katalog publik menampilkan barang yang tersedia.

## Fitur v0.3

- CRUD barang dan pencatatan riwayat stok berbasis PostgreSQL.
- Katalog publik dengan pencarian, filter kategori, dan pagination.
- Autentikasi email/kata sandi memakai Better Auth serta sesi database.
- Dua peran: `PENGGUNA` mengelola barang miliknya; `ADMIN` dapat mengelola seluruh barang dan melihat daftar pengguna.
- Katalog menampilkan konteks suhu dari Open-Meteo untuk pertimbangan penyimpanan dan pengiriman. Data cuaca hanya informasi, tidak mengubah stok otomatis.
- REST API v1 dengan validasi Zod dan respons kesalahan Problem Details (RFC 9457).
- Transaksi stok ditandatangani Ed25519 dan diverifikasi pada riwayat untuk mendeteksi perubahan data.

## Arsitektur dan teknologi

- `PemWeb/`: Next.js App Router, React, TypeScript, Tailwind CSS, Prisma, PostgreSQL, dan Better Auth.
- `docs/api/openapi.yaml`: kontrak REST API.
- `docs/keamanan.md`: matriks akses, risiko OWASP Top 10:2025, bukti kontrol, keterbatasan, dan risiko residual.
- `security/tugas-3-kks.md`: kontrol jaringan/data, prosedur bukti restore, deteksi, dan respons insiden KKS.
- `Kriptografi/README.md` dan `Kriptografi/KEPUTUSAN.md`: integrasi tanda tangan Ed25519, alur/peran kunci, pengelolaan kunci, pengujian, dan perbandingan alternatif.
- `tests/`, `PemWeb/**/*.test.ts`, dan `e2e/`: Vitest untuk unit/integrasi dan Playwright untuk alur browser.
- `Kriptografi/` dan `security/`: artefak proyek mata kuliah terkait di repository yang sama.

## REST API v1

| Endpoint | Akses dan fungsi |
|---|---|
| `GET /api/v1/barang` | Publik; katalog tersedia, filter `q`/kategori, pagination. |
| `POST /api/v1/barang` | Sesi pengguna; membuat barang atas nama pemilik dari sesi. |
| `GET /api/v1/barang/{id}` | Publik; hanya barang tersedia, barang lain dijawab `404`. |
| `PATCH /api/v1/barang/{id}` | Pemilik atau ADMIN; memperbarui barang. |
| `DELETE /api/v1/barang/{id}` | Pemilik atau ADMIN; barang dengan riwayat stok tidak dapat dihapus. |
| `GET /api/v1/barang/{id}/riwayat-stok` | Sesi pemilik atau ADMIN; melihat riwayat stok. |
| `GET /api/v1/pengguna` | ADMIN; data autentikasi sensitif tidak disertakan. |
| `GET /api/v1/cuaca` | Publik; suhu terkini, atau `503` Problem Details jika penyedia gagal. |

Mutasi tanpa sesi menghasilkan `401`; izin role yang tidak sesuai menghasilkan `403`; objek di luar cakupan kepemilikan menghasilkan `404` agar keberadaan objek tidak bocor. Detail request, response, status, dan skema ada pada [OpenAPI](docs/api/openapi.yaml).

Desain memakai resource berbentuk kata benda (`barang`, `riwayat-stok`, `pengguna`) dan metode HTTP sesuai operasinya. Pembuatan mengembalikan `201` serta `Location`, penghapusan sukses mengembalikan `204`, dan kegagalan memakai `application/problem+json` sesuai RFC 9457. Katalog dipaginasi dan hanya mengirim barang tersedia tanpa `pemilikId`; detail barang yang tidak tersedia juga menghasilkan `404`.

REST API menggunakan Open-Meteo Weather Forecast API ([endpoint](https://api.open-meteo.com/v1/forecast), [dokumentasi](https://open-meteo.com/en/docs)) untuk suhu dan waktu pengamatan pada titik bawaan Jakarta. Kartu cuaca dipakai pada alur `/katalog`; status memuat ditampilkan terpisah dan katalog tetap dapat dipakai jika layanan gagal. `CUACA_API_URL` dapat diatur secara lokal; tidak ada API key.

## Menjalankan aplikasi

1. Siapkan PostgreSQL dan salin `PemWeb/.env.example` menjadi `PemWeb/.env`.
2. Isi `DATABASE_URL`, `BETTER_AUTH_SECRET`, dan `BETTER_AUTH_URL` pada berkas lokal tersebut. `CUACA_API_URL` opsional; default aplikasi adalah endpoint prakiraan Open-Meteo. Jangan commit nilai rahasia.
3. Dari `PemWeb/`, instal dependensi, terapkan migrasi, lalu jalankan aplikasi:

   ```powershell
   npm ci
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```

4. Di terminal lain, dari root repository, instal dependensi pengujian:

   ```powershell
   npm ci
   ```

Buka `http://localhost:3000`. Akun ADMIN dipromosikan secara administratif melalui skrip server, bukan dari form pendaftaran.

## Menjalankan pengujian

Unit test tidak memakai database. Integration test dan E2E memerlukan database sintetis terpisah bernama `produk_uji`:

1. Buat database uji kosong `produk_uji` di PostgreSQL lokal.
2. Salin `PemWeb/.env.test.example` menjadi `PemWeb/.env.test`, lalu atur URL database uji dan kata sandi sintetis.
3. Jalankan dari root:

   ```powershell
   npm run test:unit
   npm run test:integrasi
   npm run test:cakupan
   npm run e2e
   ```

`npm run db:uji` menerapkan migrasi dan mengganti hanya fixture sintetis dengan prefix uji; ia tidak mereset database. Guard menghentikan migrasi, seed, dan build jika URL database tidak memuat `_uji`. Jangan arahkan `.env.test` ke database development/production.

Verifikasi menyeluruh:

```powershell
$env:CI = "1"
npm run uji:semua
$hasil = $LASTEXITCODE
Remove-Item Env:CI
"EXIT_CODE=$hasil"
```

`CI=1 npm run uji:semua` menjalankan lint, TypeScript, Vitest dengan coverage, migrasi/seed uji, build yang memakai `.env.test`, dan Playwright.

Pengujian Vitest meliputi respons sukses dan error pada koleksi barang, pembuatan, detail, pembaruan, penghapusan, cuaca, serta kegagalan daftar pengguna. Playwright memeriksa alur barang dan akses tanpa sesi, role tidak berizin, serta IDOR. Bukti dan tabel hasil ada di [Dokumentasi Teknis Modul 9](docs/praktikum/modul-09.md), [Modul 12](docs/praktikum/modul-12.md), dan [dokumen keamanan](docs/keamanan.md).

## Dokumentasi dan rilis

- [Dokumen Teknis Modul 9](docs/praktikum/modul-09.md), [Modul 10](docs/praktikum/modul-10.md), [Modul 11](docs/praktikum/modul-11.md), dan [Modul 12](docs/praktikum/modul-12.md).
- [Dokumentasi keamanan](docs/keamanan.md) menjelaskan kontrol yang diterapkan, hasil pengujian, batasan, dan risiko residual.
- Implementasi Tugas 3 Kriptografi ada di `PemWeb/lib/kriptografi/` dan terintegrasi pada alur `/transaksi`. Untuk migrasi dan siklus kunci, ikuti [panduan Kriptografi](Kriptografi/README.md); tes mandirinya dijalankan dengan `cd PemWeb; npm run test:crypto`.
- Versi tugas ini adalah **v0.3**. Tag rilis dan publikasi repository dilakukan manual oleh pemilik repository setelah pemeriksaan akhir.
