# Matriks Akses GudangKu

Matriks ini menjadi acuan RBAC Modul 10. Izin yang tidak tercantum ditolak (*deny by default*). Identitas dan role berasal dari sesi Better Auth; input klien tidak menentukan pemilik atau role.

| Aksi | Rute atau Server Action | Tamu | PENGGUNA | ADMIN | Kepemilikan |
|---|---|---:|---:|---:|---|
| Membaca katalog (`produk:lihat-katalog`) | `/katalog`, `GET /api/v1/barang` | Ya | Ya | Ya | Hanya barang `tersedia`; `pemilikId` tidak dikirim. |
| Membaca detail katalog | `GET /api/v1/barang/{id}` | Ya | Ya | Ya | Hanya barang `tersedia`; yang lain 404. |
| Membuat barang (`produk:buat`) | `simpanBarang`, `POST /api/v1/barang` | 401 | Ya | Ya | Pemilik berasal dari sesi, bukan payload. |
| Mengubah barang (`produk:ubah-milik`) | `ubahBarang`, `PATCH /api/v1/barang/{id}` | 401 | Milik sendiri | Semua | DAL membatasi `pemilikId`; ADMIN memiliki cakupan global. |
| Menghapus barang (`produk:hapus-milik`) | `hapusBarang`, `DELETE /api/v1/barang/{id}` | 401 | Milik sendiri | Semua | DAL membatasi `pemilikId`; relasi riwayat yang masih ada menghasilkan 409. |
| Membaca riwayat stok | `GET /api/v1/barang/{id}/riwayat-stok` | 401 | Milik sendiri | Semua | Sesi dan cakupan kepemilikan diperiksa sebelum query riwayat. |
| Melihat daftar pengguna (`pengguna:lihat`) | `GET /api/v1/pengguna` | 401 | 403 | Ya | Data password dan akun autentikasi tidak disertakan. |

Kolom pemilik produk adalah `Produk.pemilikId`. PENGGUNA hanya dapat membaca riwayat atau mengubah produk dengan `pemilikId` sama dengan ID sesi. ADMIN mendapat cakupan semua produk, termasuk produk lama tanpa pemilik. Barang yang tidak ditemukan dan barang di luar cakupan sama-sama menghasilkan 404 pada operasi privat agar keberadaan ID tidak terungkap. Role selain `ADMIN` dipetakan menjadi `PENGGUNA` di DAL.

Role tidak dapat diubah melalui endpoint atau UI aplikasi. Promosi ADMIN dilakukan secara administratif melalui skrip server `PemWeb/prisma/jadikan-admin.ts`; UI pengubahan role merupakan komponen opsional dan tidak dibuat.

Katalog API `GET /api/v1/barang` dan detail GET tetap publik sesuai fungsi katalog; endpoint perubahan dan semua halaman pengelolaan memeriksa sesi. Proxy hanya memeriksa keberadaan cookie untuk pengalihan awal. Keabsahan sesi serta izin dan kepemilikan diperiksa lagi di DAL, Server Action, Route Handler, dan kueri database.

## Jawaban Tugas Pendahuluan Modul 10

### Kode status akses

- **401 Unauthorized** — `POST /api/v1/barang` tanpa sesi Better Auth. Server belum memiliki identitas pemanggil.
- **403 Forbidden** — `GET /api/v1/pengguna` oleh role `PENGGUNA`. Identitas diketahui, tetapi izin `pengguna:lihat` hanya untuk ADMIN.
- **404 Not Found** — `DELETE /api/v1/barang/{id}` oleh PENGGUNA B untuk ID milik PENGGUNA A. Respons disamakan dengan ID yang tidak ada agar keberadaan objek tidak dibocorkan.

### Mengapa pemeriksaan `proxy.ts` tidak cukup

Proxy GudangKu memeriksa cookie sesi hanya untuk pengalihan optimistik. Cookie dapat dipalsukan; keberadaannya tidak membuktikan bahwa token sesi valid atau bahwa pemanggil memiliki izin. Karena itu DAL memvalidasi sesi Better Auth, sedangkan Server Action dan Route Handler mengecek role dan cakupan kepemilikan pada operasi database. CVE-2025-29927 mendemonstrasikan risiko ketika otorisasi hanya bergantung pada Middleware Next.js: advisory resmi mencatat authorization bypass pada aplikasi yang melakukan pemeriksaan di Middleware. Rujukan: [advisory Next.js CVE-2025-29927](https://github.com/vercel/next.js/security/advisories/GHSA-f82v-jwr5-mffw) dan [panduan Proxy Next.js](https://nextjs.org/docs/app/getting-started/proxy).

### Tiga risiko awal dan mitigasi

| Risiko | Kategori OWASP Top 10:2025 | Mitigasi GudangKu |
|---|---|---|
| IDOR: mengganti ID barang pada URL/form tersembunyi untuk membaca, mengubah, atau menghapus milik orang lain | A01 Broken Access Control | Query mutasi dan daftar menyertakan `pemilikId` melalui `cakupanProduk`; ADMIN menjadi satu-satunya role yang dapat melewati cakupan. Uji IDOR mengharapkan 404 dan memastikan data tetap ada. |
| Eskalasi role: mengirim `role=ADMIN` saat pendaftaran atau mengubah field role dari klien | A01 Broken Access Control | `role` Better Auth memakai `input: false`; Server Action hanya mengirim nama/email/kata sandi. Promosi admin hanya melalui skrip server. Injeksi sudah diuji dan role tetap `PENGGUNA`. |
| Credential stuffing/brute force dan sesi yang tidak dikelola benar | A07 Authentication Failures | Better Auth mengelola sesi server-side, cookie HttpOnly, hashing scrypt, pesan masuk netral, batas kata sandi 8–128 karakter, dan logout untuk mencabut sesi. Rate limiting aktif pada endpoint `/sign-in/email` dengan batas 5 percobaan per 60 detik. Pengujian menunjukkan percobaan yang melebihi batas mendapatkan HTTP 429. Keterbatasannya, limiter bawaan menggunakan penyimpanan memori sehingga penerapan multi-instance memerlukan penyimpanan rate limit bersama. |

Kategori A01 mencakup kegagalan kepemilikan objek dan kenaikan hak; A07 mencakup brute force, credential stuffing, penyimpanan kata sandi lemah, serta sesi yang tidak dicabut dengan benar. Rujukan: [OWASP A01:2025](https://top10.owasp.org/2025/A01_2025-Broken_Access_Control/) dan [OWASP A07:2025](https://top10.owasp.org/2025/A07_2025-Authentication_Failures/).

## Tugas 3 v0.3 — Cakupan Endpoint dan Alasan Desain

REST menggunakan path resource berbentuk kata benda, metode HTTP sesuai operasi, pagination/filter untuk koleksi, `201` + `Location` pada pembuatan, dan `204` pada penghapusan. Katalog publik hanya mengirim barang tersedia serta tidak mengirim `pemilikId`. Galat dikembalikan sebagai `application/problem+json` (Problem Details RFC 9457); `404` menyamakan objek di luar cakupan dengan objek tidak ditemukan.

| Endpoint diuji otomatis | Sukses | Kondisi error | Tes Vitest |
|---|---|---|---|
| `GET /api/v1/barang` | 200 | 400 parameter di luar batas | [`modul-09.test.ts`](../tests/api/modul-09.test.ts) |
| `POST /api/v1/barang` | 201 | 422 validasi payload | [`modul-09.test.ts`](../tests/api/modul-09.test.ts) |
| `GET /api/v1/barang/{id}` | 200 produk tersedia | 404 ID tak ada atau produk tidak tersedia | [`modul-09.test.ts`](../tests/api/modul-09.test.ts) |
| `PATCH /api/v1/barang/{id}` | 200 | 422 validasi payload | [`modul-09.test.ts`](../tests/api/modul-09.test.ts) |
| `DELETE /api/v1/barang/{id}` | 204 | 404 objek di luar cakupan | [`modul-09.test.ts`](../tests/api/modul-09.test.ts), [`akses-modul-10.test.ts`](../tests/akses-modul-10.test.ts) |
| `GET /api/v1/cuaca` | 200 dari tiruan respons Open-Meteo | 503 layanan gagal | [`cuaca.test.ts`](../tests/api/cuaca.test.ts), [`cuaca.test.ts`](../tests/eksternal/cuaca.test.ts) |
| `GET /api/v1/pengguna` | 200 untuk ADMIN | 401, 403; 500 database error | [`akses-modul-10.test.ts`](../tests/akses-modul-10.test.ts), [`pengguna.test.ts`](../tests/api/pengguna.test.ts) |

### Pemilihan pustaka

GudangKu memilih Better Auth 1.7.30 karena (1) menyediakan alur email/kata sandi, session database, hashing scrypt, dan integrasi Next.js yang diminta modul; (2) adaptor Prisma/PostgreSQL dan plugin `nextCookies()` cocok dengan stack yang sudah dipakai, tanpa mengganti ORM atau basis data. Pilihan ini hanya menambah identitas/sesi dan relasi pemilik pada aplikasi PemWeb; persyaratan mata kuliah Kriptografi dan KKS tetap didokumentasikan serta dikerjakan pada bagiannya masing-masing.

## Tugas 3 v0.3 — Risiko, Kontrol, dan Bukti OWASP Top 10:2025

| Kategori | Ancaman pada GudangKu | Kontrol yang diterapkan | Bukti implementasi/pengujian |
|---|---|---|---|
| A01 Broken Access Control | IDOR, role injection, pengguna membaca atau mengubah barang/riwayat pengguna lain. | Role ditentukan server; DAL memakai `pemilikId`; API mutasi/riwayat serta Server Actions memeriksa sesi dan cakupan; detail publik hanya mengembalikan barang tersedia. | [`otorisasi.ts`](../PemWeb/lib/otorisasi.ts), [`layanan/produk.ts`](../PemWeb/lib/layanan/produk.ts), [`akses-modul-10.test.ts`](../tests/akses-modul-10.test.ts), [`akses.spec.ts`](../e2e/akses.spec.ts). Uji menghasilkan 401, 403, dan 404 tanpa mengubah objek di luar cakupan. |
| A02 Security Misconfiguration | Header keamanan hilang atau konfigurasi Next membocorkan informasi server. | CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, dan `poweredByHeader: false`. | [`next.config.ts`](../PemWeb/next.config.ts), [`cek-header.mjs`](../PemWeb/scripts/cek-header.mjs), serta bukti header Modul 11. |
| A03 Software Supply Chain Failures | Paket rentan atau perubahan dependensi tidak terpantau. | Lockfile, audit produksi, Dependabot mingguan, verifikasi CI/test; tidak menerapkan downgrade mayor otomatis. | [`package-lock.json`](../package-lock.json), [Dependabot](../.github/dependabot.yml), [audit produksi](bukti/audit-modul-12.txt), serta bukti Modul 11. |
| A05 Injection | Masukan membentuk kueri yang tidak dimaksudkan atau menjadi HTML/JavaScript aktif. | Zod memvalidasi masukan; Prisma menerima nilai sebagai parameter; React merender teks dengan escaping bawaan; skema JSON menolak properti tambahan. | [`skema.ts`](../PemWeb/lib/skema.ts), [`modul-09.test.ts`](../tests/api/modul-09.test.ts), dan bukti SQL/XSS di `docs/praktikum/modul-11/bukti/`. |
| A07 Authentication Failures | Brute force, credential stuffing, sesi dicuri atau tidak dicabut. | Better Auth mengelola sesi server-side dan cookie HttpOnly; pesan login generik; batas percobaan sign-in 5 kali/60 detik. | [`auth.ts`](../PemWeb/lib/auth.ts), [`tests/akses-modul-10.test.ts`](../tests/akses-modul-10.test.ts), dan bukti rate limit Modul 11. |
| A09 Security Logging & Alerting Failures | Insiden akses ditolak tidak tercatat atau log berisi credential. | Event keamanan berupa JSON satu baris; email disamarkan; password, cookie, dan token tidak dicatat. | [`log-keamanan.ts`](../PemWeb/lib/log-keamanan.ts) dan bukti logging Modul 11. |

### Hasil uji akses tidak sah

| Skenario | Endpoint | Harapan | Hasil aktual | Bukti |
|---|---|---:|---|---|
| Tanpa sesi | `POST /api/v1/barang` | 401 | 401; barang tidak dibuat. | [`akses-modul-10.test.ts`](../tests/akses-modul-10.test.ts), [`akses.spec.ts`](../e2e/akses.spec.ts) |
| Role tidak berwenang | `GET /api/v1/pengguna` oleh PENGGUNA | 403 | 403; data pengguna tidak dikirim. | [`akses-modul-10.test.ts`](../tests/akses-modul-10.test.ts), [`akses.spec.ts`](../e2e/akses.spec.ts) |
| IDOR ke barang pengguna lain | `DELETE /api/v1/barang/{id}` | 404 | 404; barang tetap ada. | [`akses-modul-10.test.ts`](../tests/akses-modul-10.test.ts), [`akses.spec.ts`](../e2e/akses.spec.ts) |

## Bukti Evaluasi OWASP Top 10:2025 Modul 11

| Kategori | Ancaman dan kontrol pada GudangKu | Bukti sebelum | Bukti sesudah | Status |
|---|---|---|---|---|
| A01 Broken Access Control | PATCH barang memasukkan `pemilikId` dari sesi melalui `cakupanProduk`; item pengguna lain dan item tak ada sama-sama 404. | [`a01-sebelum.txt`](praktikum/modul-11/bukti/a01-sebelum.txt): PATCH Budi menghasilkan 200. | [`a01-sesudah.txt`](praktikum/modul-11/bukti/a01-sesudah.txt): Budi 404, Ani 200; [`a01-regresi-pulih.txt`](praktikum/modul-11/bukti/a01-regresi-pulih.txt). | Ditutup dan dikunci tes. |
| A05 Injection — SQL | Pencarian GET menerima `q` maks. 50 karakter dan memakai Prisma `findMany`/`contains` sebagai nilai data, dengan `tersedia: true`. | [`a05-sql-sebelum.txt`](praktikum/modul-11/bukti/a05-sql-sebelum.txt): payload `%' OR 1=1 --` menampilkan barang yang tidak tersedia. | [`a05-sql-sesudah.txt`](praktikum/modul-11/bukti/a05-sql-sesudah.txt): payload menjadi teks literal, hasil kosong. | Ditutup. |
| A05 Injection — stored XSS | Nama barang dirender dengan JSX biasa; React meng-escape teks. Model GudangKu tidak memiliki kolom deskripsi, sehingga pengujian memakai nama barang yang memang ditampilkan di detail. | [`a05-xss-sebelum-dialog.txt`](praktikum/modul-11/bukti/a05-xss-sebelum-dialog.txt) mencatat alert aktual dari Chrome; [`a05-xss-sebelum.png`](praktikum/modul-11/bukti/a05-xss-sebelum.png) menunjukkan hasil injeksi setelah dialog ditutup. | [`a05-xss-sesudah.png`](praktikum/modul-11/bukti/a05-xss-sesudah.png) dan [`a05-xss-sesudah-dom.txt`](praktikum/modul-11/bukti/a05-xss-sesudah-dom.txt): teks literal, 0 elemen `<img>`, 0 dialog. | Mitigasi terverifikasi. Screenshot manual dialog + panel Elements tersedia di [`a05-xss-dialog-elements.png`](praktikum/modul-11/a05-xss-dialog-elements.png). |
| A02 Security Misconfiguration | CSP statis, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, serta `poweredByHeader: false`. | [`a02-sebelum.txt`](praktikum/modul-11/bukti/a02-sebelum.txt): empat header hilang dan `X-Powered-By` tampak. | [`a02-sesudah.txt`](praktikum/modul-11/bukti/a02-sesudah.txt): semua header OK; uji browser tidak menemukan pelanggaran CSP. | Ditutup untuk konfigurasi lokal ini. |
| A03 Software Supply Chain Failures | `npm audit fix` tanpa `--force`, Next.js dinaikkan same-major ke 16.5.1, lalu `npm ci`; signature paket diverifikasi. | [`a03-sebelum.txt`](praktikum/modul-11/bukti/a03-sebelum.txt): critical `cross-spawn`, high `effect`, advisory Next.js. | [`a03-sesudah.txt`](praktikum/modul-11/bukti/a03-sesudah.txt), [`a03-signatures.txt`](praktikum/modul-11/bukti/a03-signatures.txt), [`a03-npm-ci.txt`](praktikum/modul-11/bukti/a03-npm-ci.txt). | Sebagian: `cross-spawn` dan Next.js tertutup; `effect` high masih terlapor. npm hanya menawarkan downgrade Prisma mayor ke 6.12.0 dengan `--force`, tidak diterapkan. Tindak lanjut: audit ulang saat Prisma menyediakan perbaikan kompatibel. |
| A07 Authentication Failures | Better Auth membatasi `/sign-in/email` menjadi 5 percobaan per 60 detik; respons login salah seragam. | [`a07-sebelum.txt`](praktikum/modul-11/bukti/a07-sebelum.txt): 8 × 401. | [`a07-sesudah.txt`](praktikum/modul-11/bukti/a07-sesudah.txt): 5 × 401, 3 × 429, `X-Retry-After: 60`; [`a07-pesan-generic.txt`](praktikum/modul-11/bukti/a07-pesan-generic.txt). | Ditutup pada satu proses lokal; limiter bawaan memakai memori. |
| A09 Security Logging & Alerting Failures | Kejadian gagal login dan akses ditolak ditulis sebagai JSON satu baris; email disamarkan, kata sandi/cookie/token tidak dicatat. | [`a09-sebelum.txt`](praktikum/modul-11/bukti/a09-sebelum.txt): belum ada event JSON aplikasi. | [`a09-sesudah.txt`](praktikum/modul-11/bukti/a09-sesudah.txt): `login_gagal` dan `akses_ditolak`. | Ditutup untuk dua kejadian yang diuji. |

Laporan audit A03 pascaperbaikan tetap berexit code 1 karena advisory `effect` yang ditransitif melalui Prisma. Temuan, keputusan tidak menurunkan Prisma mayor, dan rencana tindak lanjut dicatat terbuka; kategori lain yang diuji tidak bergantung pada klaim bahwa audit dependensi bersih.

Audit terbaru untuk v0.3 bersih di root dan produksi. Vite root diperbarui ke 8.4.4 tanpa `--force`. Temuan Effect produksi ditutup dengan override terarah `@prisma/config` → Effect 3.22.1 pada `PemWeb/package.json`; Prisma dan `@prisma/client` tetap 7.10.1. Audit ulang `npm audit --omit=dev --audit-level=high` menghasilkan 0 vulnerabilities. Override diuji dengan lint, TypeScript, Vitest, build, migrasi/seed uji, dan E2E. Tinjau kembali override saat Prisma memperbarui dependency pin resminya. Bukti: [`audit-root-v03-terminal.txt`](bukti/audit-root-v03-terminal.txt), [`audit-pemweb-v03-terminal.txt`](bukti/audit-pemweb-v03-terminal.txt), [`prisma-effect-v03.txt`](bukti/prisma-effect-v03.txt).

## Verifikasi Pengujian Modul 12

- Unit test: 58/58 lulus; integration test: 25/25 lulus menggunakan database sintetis terpisah `produk_uji`.
- E2E mencakup akses tanpa login (redirect/401), peran salah (403), IDOR pengguna lain (404), kontrol positif ADMIN (200), dan alur tambah barang. Kesembilan kasus lulus; `CI=1 npm run uji:semua` berakhir dengan `EXIT_CODE=0`.
- Sebelum override Effect, `CI=1 npm run e2e` berakhir dengan 9 tes lulus dan `EXIT_CODE=0`. Sesudah override, migrasi `produk_uji`, build, dan kesembilan status tes Playwright kembali berhasil; sesi runner Codex tidak mengembalikan ringkasan/exit code setelah tes terakhir. Jalankan ulang sekali dari PowerShell untuk bukti exit code pasca-override. Keluaran yang tersedia: [`e2e-v03-terminal.txt`](bukti/e2e-v03-terminal.txt).
- Setelah Vite dan Effect diperbarui, cakupan Vitest 83/83; ESLint dan TypeScript selesai tanpa error. Keluaran ringkas: [`uji-cakupan-v03.txt`](bukti/uji-cakupan-v03.txt).
- Lint OpenAPI oleh Redocly menyatakan spesifikasi valid dengan satu warning `operation-4xx-response` pada `GET /api/v1/cuaca`. Warning dicatat dan tidak ditutup dengan status 4XX yang tidak sesuai kontrak endpoint. Keluaran: [`openapi-lint-v03.txt`](bukti/openapi-lint-v03.txt).
- Build yang dijalankan sebelum E2E juga memakai `PemWeb/.env.test`; guard menolak database yang tidak memuat `_uji`, termasuk pada migrasi dan seed.
- Audit produksi tetap berexit code 1 karena tiga temuan high transitif `effect` melalui Prisma; audit root juga melaporkan satu critical pada Vite dev dependency. Tidak menjalankan `npm audit fix --force` karena opsi yang dilaporkan menurunkan Prisma lintas major. Rincian dan keluaran audit ada di [`docs/bukti/audit-modul-12.txt`](bukti/audit-modul-12.txt) dan [`docs/praktikum/modul-12.md`](praktikum/modul-12.md).

## Batasan dan Risiko Residual

| Batasan/risiko | Dampak | Penanganan saat ini / tindak lanjut |
|---|---|---|
| Rate limiter Better Auth memakai memori satu proses. | Hitungan percobaan terpisah antar-instance dan hilang saat proses restart. | Memadai untuk deployment lokal/tunggal; gunakan penyimpanan rate limit bersama sebelum multi-instance. |
| Open-Meteo layanan eksternal dan titik cuaca memakai koordinat bawaan Jakarta. | Informasi bisa terlambat/gagal atau tidak mewakili lokasi gudang lain; tidak ada dampak otomatis pada stok. | Timeout 3 detik, validasi respons, status memuat, fallback UI, dan API 503; konfigurasi lokasi gudang menjadi tindak lanjut bila produk dipakai di lokasi lain. |
| Logging masih dikirim ke output proses aplikasi, belum ke SIEM/monitor terpusat. | Alert dan pencarian lintas-instance belum tersedia. | Field log dibatasi dan disamarkan; deployment perlu menetapkan retensi, pengiriman terpusat, serta alert. |
| Prisma 7.10.1 mematok dependency Effect ke versi yang memiliki advisory; override lokal menjaga versi Prisma tetap pada major 7. | Perubahan dependency transitive dapat perlu ditinjau ulang ketika Prisma diperbarui. | Override Effect 3.22.1 pada `@prisma/config` menutup audit saat ini. Build dan tes berjalan; audit ulang saat memperbarui Prisma dan hapus override bila Prisma sudah memakai versi Effect yang aman. |
| Data barang lama mungkin belum memiliki `pemilikId`. | Barang tersebut tidak masuk cakupan pengguna biasa. | Hanya ADMIN yang dapat mengelolanya; rencana migrasi/backfill kepemilikan diperlukan sebelum dipakai banyak pengguna. |

Pengujian dilakukan pada produk dan database uji sintetis milik sendiri. Tidak ada kredensial atau data pribadi nyata yang disimpan sebagai bukti repository.
