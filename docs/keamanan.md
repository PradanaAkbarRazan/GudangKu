# Matriks Akses GudangKu

Matriks ini menjadi acuan RBAC Modul 10. Izin yang tidak tercantum ditolak (*deny by default*). Identitas dan role berasal dari sesi Better Auth; input klien tidak menentukan pemilik atau role.

| Izin / tindakan | Tamu | PENGGUNA | ADMIN |
|---|---:|---:|---:|
| Membaca katalog barang (`produk:lihat-katalog`) | Ya | Ya | Ya |
| Membuat barang (`produk:buat`) | 401 | Ya | Ya |
| Mengubah barang milik sendiri (`produk:ubah-milik`) | 401 | Ya | Ya |
| Menghapus barang milik sendiri (`produk:hapus-milik`) | 401 | Ya | Ya |
| Mengelola barang milik pengguna lain (`produk:kelola-semua`) | 401 | 404 | Ya |
| Mencatat transaksi stok pada barang dalam cakupan (`stok:catat`) | 401 | Ya | Ya |
| Melihat daftar pengguna (`pengguna:lihat`) | 401 | 403 | Ya |

Kolom pemilik produk adalah `Produk.pemilikId`. PENGGUNA hanya dapat melihat dan mengubah produk dengan `pemilikId` sama dengan ID sesi. ADMIN mendapat cakupan semua produk, termasuk produk lama tanpa pemilik. Barang yang tidak ditemukan dan barang milik orang lain sama-sama menghasilkan 404 pada akses objek agar keberadaan ID tidak terungkap. Role selain `ADMIN` dipetakan menjadi `PENGGUNA` di DAL.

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

### Pemilihan pustaka

GudangKu memilih Better Auth 1.7.30 karena (1) menyediakan alur email/kata sandi, session database, hashing scrypt, dan integrasi Next.js yang diminta modul; (2) adaptor Prisma/PostgreSQL dan plugin `nextCookies()` cocok dengan stack yang sudah dipakai, tanpa mengganti ORM atau basis data. Pilihan ini hanya menambah identitas/sesi dan relasi pemilik pada aplikasi PemWeb; persyaratan mata kuliah Kriptografi dan KKS tetap didokumentasikan serta dikerjakan pada bagiannya masing-masing.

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

## Verifikasi Pengujian Modul 12

- Unit test: 57/57 lulus; integration test: 24/24 lulus menggunakan database sintetis terpisah `produk_uji`.
- E2E mencakup akses tanpa login (redirect/401), peran salah (403), IDOR pengguna lain (404), kontrol positif ADMIN (200), dan alur tambah barang. Kesembilan kasus lulus; `CI=1 npm run uji:semua` berakhir dengan `EXIT_CODE=0`.
- Build yang dijalankan sebelum E2E juga memakai `PemWeb/.env.test`; guard menolak database yang tidak memuat `_uji`, termasuk pada migrasi dan seed.
- Audit produksi tetap berexit code 1 karena tiga temuan high transitif `effect` melalui Prisma; audit root juga melaporkan satu critical pada Vite dev dependency. Tidak menjalankan `npm audit fix --force` karena opsi yang dilaporkan menurunkan Prisma lintas major. Rincian dan keluaran audit ada di [`docs/bukti/audit-modul-12.txt`](bukti/audit-modul-12.txt) dan [`docs/praktikum/modul-12.md`](praktikum/modul-12.md).
