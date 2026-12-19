# Dokumen Teknis Modul 12 — Pengujian Otomatis

Nama/NIM : Pradana Akbar Razan / 105224005
Repositori : [PradanaAkbarRazan/GudangKu](https://github.com/PradanaAkbarRazan/GudangKu)

## 1. Strategi Pengujian

Pengujian otomatis GudangKu dibagi ke tiga lapisan sesuai piramida pengujian agar cepat dijalankan, mudah melacak sumber galat, dan tetap membuktikan perilaku end-to-end (termasuk halaman *async* Server Component yang belum didukung langsung oleh Vitest).

| Fitur Inti | Unit Test (Vitest) | Integration Test (Vitest + `produk_uji`) | End-to-End Test (Playwright) | Skenario Negatif |
|---|---|---|---|---|
| Validasi & kontrak data barang | `PemWeb/lib/skema.test.ts` (16 uji: batas panjang, stok 0–100000, whitespace, kategori/satuan, `strictObject` menolak `pemilikId`) | `tests/api/modul-09.test.ts` (POST/PATCH 422, GET batas=51 400) | `e2e/barang.spec.ts` (input form valid tampil di detail & `/katalog`) | Nama 2 karakter/spasi, stok negatif/desimal, mass assignment `pemilikId` |
| Autentikasi, RBAC, & ownership | `PemWeb/lib/otorisasi.test.ts` (14 uji matriks `boleh()` & `cakupanProduk()`), `PemWeb/app/barang/actions.test.ts` (mock sesi/DAL/Prisma) | `tests/integrasi/dal-produk.test.ts` (4 uji DAL langsung), `tests/akses-modul-10.test.ts` (10 uji negatif API & Server Action) | `e2e/auth.setup.ts` (3 akun), `e2e/akses.spec.ts` (5 uji akses + kontrol positif admin) | Tanpa login → `/masuk` & `401`, `PENGGUNA` ke `/api/v1/pengguna` → `403`, IDOR ke barang pengguna lain → `404` |
| CRUD Barang & Katalog Publik | `PemWeb/app/barang/actions.test.ts` (`simpanBarang`, `ubahBarang`, `hapusBarang`, galat `P2002`/`P2025`, riwayat stok) | `tests/api/modul-09.test.ts` (GET/POST/PATCH/DELETE), `tests/integrasi/dal-produk.test.ts` | `e2e/barang.spec.ts` (tambah barang di `/barang/tambah`, verifikasi di `/barang/[id]` & `/katalog`) | Hapus barang tanpa sesi, di luar cakupan, atau masih memiliki riwayat stok |
| Layanan cuaca eksternal & Kriptografi | `tests/eksternal/cuaca.test.ts` (4 uji stub `fetch`), `tests/api/cuaca.test.ts` (2 uji), `Kriptografi/tests/signature.test.ts` (4 uji Ed25519) | — | — | Respons cuaca 503, format tidak valid, timeout, signature/data diubah |

**Alasan pemilihan lapisan:**
- **Unit** dipakai untuk logika murni (`skema.ts`, `otorisasi.ts`, Ed25519) dan Server Action bermock (`actions.ts`) karena selesai dalam milidetik tanpa database atau server.
- **Integrasi** dipakai untuk DAL (`lib/layanan/produk.ts`) dan Route Handler karena query kepemilikan Prisma (`pemilikId`) dan kode galat PostgreSQL harus dibuktikan langsung terhadap PostgreSQL uji (`produk_uji`).
- **End-to-end** dipakai untuk alur UI nyata di Chromium terhadap build produksi (`next build && next start`), termasuk autentikasi cookie, redirect halaman, dan status HTTP skenario negatif.

## 2. Konfigurasi dan Data Uji

- **Vitest dua project (`vitest.config.mts`):**
  - Project `unit`: menjalankan `PemWeb/{lib,app,components}/**/*.test.{ts,tsx}`, `Kriptografi/tests/**/*.test.ts`, serta uji mock API/eksternal (`tests/api/barang-idor.test.ts`, `tests/api/cuaca.test.ts`, `tests/eksternal/cuaca.test.ts`) tanpa menyentuh database.
  - Project `integrasi`: menjalankan `tests/integrasi/**/*.test.ts`, `tests/api/modul-09.test.ts`, dan `tests/akses-modul-10.test.ts` dengan `setupFiles: ["./tests/setup-env.ts"]` dan `fileParallelism: false`.
  - **Alasan `fileParallelism: false`:** seluruh file integration test berbagi satu database `produk_uji`. Eksekusi paralel berisiko memicu benturan data (misalnya unique constraint email/kodeRute atau pembersihan `beforeEach` saling menghapus data).
- **Basis data uji & penjaga `DATABASE_URL`:**
  - `PemWeb/.env.test.example` adalah template yang di-commit; salin menjadi `PemWeb/.env.test` secara lokal. Berkas lokal itu menunjuk basis data terpisah `produk_uji` dan tidak di-commit.
  - `tests/setup-env.ts`, `PemWeb/scripts/migrasi-db-uji.mjs`, dan `PemWeb/prisma/seed-uji.ts` menolak database yang namanya tidak memuat `_uji`.
  - `npm run db:uji` menerapkan migrasi lalu membuat seed sintetis tanpa mereset atau menghapus database.
- **Fixture & seed sintetis:**
  - Integration test memakai `tests/data-uji.ts` (`mod10-uji-a`, `mod10-uji-b`, `mod10-uji-admin`, domain `@contoh.test`).
  - E2E memakai `PemWeb/prisma/seed-uji.ts` (3 akun sintetis `@uji.local` dibuat lewat Better Auth `signUpEmail` dengan kata sandi dari `SANDI_UJI` dan 2 produk uji ID tetap CUID valid: `clm12uji00000000000009001` milik `pengguna1` dan `clm12uji00000000000009002` milik `pengguna2`). Tidak ada data pribadi atau akun sungguhan.
- **Konfigurasi Playwright (`playwright.config.ts`):**
  - Memuat `PemWeb/.env.test`, `workers: 1`, `fullyParallel: false`, reporter `list` dan `html`.
  - Project `setup` (`e2e/auth.setup.ts`) login sekali untuk `pengguna1`, `pengguna2`, dan `admin` lalu menyimpan cookie ke `playwright/.auth/<akun>.json` (`storageState`).
  - Project `chromium` bergantung pada `setup`. Uji tanpa login memakai `storageState: { cookies: [], origins: [] }`.
  - Script `e2e` menjalankan migrasi, seed, dan build melalui helper yang memuat serta memvalidasi `PemWeb/.env.test`; setelah itu Playwright menjalankan Next secara langsung pada port `3101`. Dengan demikian build dan E2E memakai database `produk_uji`, terpisah dari server development `3000`.
- **Perlindungan Git (`.gitignore`):** mengecualikan `.env.test`, `coverage/`, `.vitest/`, `test-results/`, `playwright-report/`, dan `playwright/.auth/`.
- **Perubahan skema Zod (`PemWeb/lib/skema.ts`):** `skemaProdukDasar` diubah ke `z.strictObject` agar payload JSON API (`POST`/`PATCH`) menolak field tambahan seperti `pemilikId` (mass assignment). `skemaBarang` tetap `z.object` agar field internal Next.js Server Action pada `FormData` tidak tertolak.

## 3. Hasil Vitest

### Keluaran `npm run test:cakupan` (gabungan `unit` + `integrasi`)

Keluaran terminal terpisah untuk kedua project disimpan sebagai [`test-unit.txt`](modul-12/bukti/test-unit.txt) dan [`test-integrasi.txt`](modul-12/bukti/test-integrasi.txt).

```text
Test Files  10 passed (10)
     Tests  81 passed (81)
  Duration  4.24s
```

- **Project `unit` (7 file, 57 uji lulus):**
  - `PemWeb/lib/otorisasi.test.ts` (14 uji)
  - `PemWeb/lib/skema.test.ts` (16 uji)
  - `PemWeb/app/barang/actions.test.ts` (15 uji)
  - `tests/api/barang-idor.test.ts` (2 uji)
  - `tests/api/cuaca.test.ts` (2 uji)
  - `tests/eksternal/cuaca.test.ts` (4 uji)
  - `Kriptografi/tests/signature.test.ts` (4 uji)
- **Project `integrasi` (3 file, 24 uji lulus):**
  - `tests/api/modul-09.test.ts` (10 uji)
  - `tests/akses-modul-10.test.ts` (10 uji)
  - `tests/integrasi/dal-produk.test.ts` (4 uji)

### Bukti uji berubah merah saat kontrol dirusak

1. **Unit test (`PemWeb/app/barang/actions.ts`):** `pemilikId: pengguna.id` diubah sementara menjadi `pemilikId: String(mentah.pemilikId ?? "")`.
   - Hasil `npx vitest run --project unit PemWeb/app/barang/actions.test.ts`: **1 failed | 14 passed (15)** — gagal pada `"pemilik diambil dari sesi, bukan dari FormData"` karena `prisma.produk.create` menerima `pemilikId: "u-penyerang"` alih-alih `"u-1"`. Kode dipulihkan.
2. **Integration test (`PemWeb/lib/layanan/produk.ts`):** filter `...cakupanProduk(pengguna)` dihapus sementara dari `cariProdukMilik`.
   - Hasil `npx vitest run --project integrasi tests/integrasi/dal-produk.test.ts`: **1 failed | 3 passed (4)** — gagal pada `"cariProdukMilik mengembalikan null untuk produk milik pengguna lain"` karena mengembalikan objek `Produk Rahasia B` alih-alih `null`. Kode dipulihkan.

## 4. Hasil Playwright

### Keluaran `npm run e2e`

Keluaran CI gabungan (lint, typecheck, coverage, migrasi + seed, dan E2E) tersimpan di [`uji-semua-ci.txt`](modul-12/bukti/uji-semua-ci.txt). Keluaran akhir menunjukkan seluruh sembilan kasus Playwright lulus dan perintah gabungan berakhir dengan `EXIT_CODE=0`. Rincian nama skenario terdapat pada tabel di bawah; keluaran terminal lengkap disimpan pada berkas bukti.

```text
Running 9 tests using 1 worker
  9 passed (10.9s)
EXIT_CODE=0
```

*(Catatan: log `cuaca: gagal Error` saat uji berasal dari koneksi ke Open-Meteo yang tidak tersedia di lingkungan lokal; komponen cuaca tetap memakai fallback sehingga `/katalog` tampil normal.)*

### Tabel skenario akses tidak sah (E2E)

| Permintaan | Akun | Status Diharapkan | Status Aktual | Asersi Tambahan |
|---|---|---|---|---|
| `GET /barang/tambah` | Tanpa login | Dialihkan ke `/masuk` | Dialihkan ke `/masuk` | URL cocok `/\/masuk/` |
| `POST /api/v1/barang` | Tanpa login | `401` | `401` | Tidak ada barang baru tersimpan |
| `GET /api/v1/pengguna` | `pengguna1` (`PENGGUNA`) | `403` | `403` | Respons tidak memuat `@uji.local` |
| `DELETE /api/v1/barang/clm12uji00000000000009002` | `pengguna1` (`PENGGUNA`) | `404` | `404` | Respons tidak memuat `"Minyak Rahasia Pengguna Dua"` |
| `GET /api/v1/pengguna` *(kontrol positif)* | `admin` (`ADMIN`) | `200` | `200` | Memastikan uji `403` bukan karena endpoint rusak |

*Alasan pemilihan `DELETE` pada uji IDOR:* pada GudangKu, `GET /api/v1/barang/{id}` merupakan katalog publik, sedangkan `PATCH`/`DELETE` dan `/riwayat-stok` adalah endpoint bermuatan kepemilikan.

### Tangkapan layar laporan HTML Playwright

![Laporan HTML Playwright Modul 12](modul-12/01-playwright-report.png)

## 5. Cakupan Kode dan Audit Dependensi

### Laporan cakupan kode (`npm run test:cakupan`, provider `v8`)

```text
---------------|---------|----------|---------|---------|-----------------------
File           | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s     
---------------|---------|----------|---------|---------|-----------------------
All files      |   85.84 |     64.1 |     100 |   87.37 |                       
 app/barang    |   82.55 |    63.15 |     100 |   84.33 |                       
  actions.ts   |   82.55 |    63.15 |     100 |   84.33 | 138-140,161,222-224,256,269-288 
 lib           |     100 |      100 |     100 |     100 |                       
  otorisasi.ts |     100 |      100 |     100 |     100 |                       
  skema.ts     |     100 |      100 |     100 |     100 |                       
 lib/layanan   |     100 |      100 |     100 |     100 |                       
  produk.ts    |     100 |      100 |     100 |     100 |                       
---------------|---------|----------|---------|---------|-----------------------
```

Ambang batas (`lines: 70`, `branches: 60`) **terpenuhi** (`87.37%` lines, `64.1%` branches, `100%` functions). Baris yang belum tercakup di `PemWeb/app/barang/actions.ts` merupakan cabang galat tidak terduga (`console.error` catch umum) dan cabang penolakan role yang sudah dijaga pada `otorisasi.ts`.

### Audit dependensi

Keluaran produksi `PemWeb/` tersimpan di [`docs/bukti/audit-modul-12.txt`](../bukti/audit-modul-12.txt) (`npm audit --omit=dev --audit-level=high`, exit code `1`):
- **Temuan produksi (`PemWeb/`):** 3 kerentanan *high* transitif `effect <=3.22.0` (`GHSA-7589-6fvf-x4pw`) melalui `@prisma/config` → `prisma`. Perbaikan otomatis `npm audit fix --force` tidak diterapkan karena akan menurunkan Prisma dari versi 7 ke `6.12.0` (*breaking change*). Tindak lanjut: pantau rilis Prisma 7 yang memperbarui dependensi `effect`.
- **Temuan root (`devDependencies`):** `npm audit` di root melaporkan 1 *critical* pada `vite` `8.3.0–8.3.6` (`GHSA-p4f5-76q4-ffq7`, *fix available via `npm audit fix`*, hanya dev dependency untuk Vitest, tidak masuk bundle produksi `PemWeb/`).

### `.github/dependabot.yml`

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 5
```

## 6. Kendala dan Penyelesaian

1. **Benturan nama CLI `dotenv` (`dotenv` v18 vs `dotenv-cli`):** perintah `dotenv -e` gagal karena memakai binary `dotenv` v18. Penyelesaian: `PemWeb/prisma/seed-uji.ts` memuat `PemWeb/.env.test` langsung melalui `config({ path: ..., override: true })`.
2. **Build dan server E2E:** Next.js memuat `.env`/`.env.local` saat build. Helper `PemWeb/scripts/build-db-uji.mjs` memuat `.env.test` dan menolak nama database tanpa `_uji`, sehingga build uji tidak memakai database development. `webServer` lalu menjalankan Next secara langsung dari `PemWeb/`.
3. **Cache stale-while-revalidate `/katalog` saat E2E:** `simpanBarang` memanggil `revalidateTag("katalog-produk", "max")`, sehingga muatan pertama `/katalog` setelah tambah barang dapat masih menyajikan cache lama. Penyelesaian: `e2e/barang.spec.ts` melakukan satu kali `page.reload()` bila sel barang belum muncul pada muatan pertama.
4. **Runner `tsx` pada Windows:** pemanggilan seed melalui CLI `tsx` gagal membaca informasi pengguna sistem (`uv_os_get_passwd`, `ENOMEM`). Penyelesaian: `PemWeb/scripts/seed-db-uji.mjs` membundel seed TypeScript dengan esbuild lalu menjalankannya menggunakan Node; guard database `_uji` tetap aktif.
5. **Branch coverage awal `51.28%` (< `60%`):** diatasi dengan menambah unit test cabang duplikat nama, validasi gagal `ubahBarang`, `P2002`/`P2025`, produk di luar cakupan, dan hapus berhasil di `PemWeb/app/barang/actions.test.ts` tanpa menurunkan ambang.

## 7. Catatan Pemanfaatan AI

- **Alat:** Antigravity dan ChatGPT/Codex.
- **Bagian yang dibantu:** konfigurasi Vitest/Playwright dan Dependabot, validasi Zod, unit/integration/E2E test, seed sintetis dan guard database uji, helper migrasi/build/seed, serta Dokumen Teknis.
- **Cara verifikasi:** periksa database target tanpa menampilkan kredensial; jalankan test unit, integrasi, mutasi, E2E, cakupan, audit, dan perintah CI gabungan; cocokkan hasil dengan skenario dan keluaran terminal.

Bukti verifikasi:
- `npm run test:unit`: 57 uji lulus, tercatat di `docs/praktikum/modul-12/bukti/test-unit.txt`.
- `npm run test:integrasi`: 24 uji lulus terhadap `produk_uji`, tercatat di `docs/praktikum/modul-12/bukti/test-integrasi.txt`.
- Mutasi sementara pada validasi pemilik Server Action dan filter ownership DAL membuat masing-masing test terkait gagal; implementasi dipulihkan.
- `CI=1 npm run uji:semua`: lint, typecheck, coverage 81/81, migrasi/seed, build, dan E2E 9/9; keluaran dengan `EXIT_CODE=0` ada di `docs/praktikum/modul-12/bukti/uji-semua-ci.txt`.
- Audit produksi disimpan di `docs/bukti/audit-modul-12.txt`; temuan dan tindak lanjut dijelaskan pada Bagian 5.
