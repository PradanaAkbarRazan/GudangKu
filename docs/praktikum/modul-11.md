# Dokumen Teknis Modul 11 — Laboratorium Keamanan Aplikasi Web GudangKu

**Nama/NIM:** Pradana Akbar Razan / 105224005
**Repositori:** GudangKu — aplikasi Next.js di `PemWeb/`
**Tanggal uji:** 15 Desember 2026

## 1. Pernyataan Batas Etis dan Lingkungan Uji

Target uji hanya `http://localhost:3000`, produk GudangKu milik sendiri. Uji memakai Next.js 16.5.1, Better Auth 1.7.30, PostgreSQL, serta akun rekaan `ani.modul11.20261215@contoh.test` dan `budi.modul11.20261215@contoh.test` dengan kata sandi contoh praktikum, serta produk uji sintetis. ID produk uji XSS tercatat di [`xss-data-uji.txt`](modul-11/bukti/xss-data-uji.txt). `DATABASE_URL` proses server diambil dari `PemWeb/.env.test` dan menunjuk `produk_test`; `.env` development yang menunjuk `produk` tidak dipakai. Folder `.lab/` berisi cookie dan payload sementara serta dikecualikan dari Git. Tidak ada pengujian terhadap sistem pihak lain.

## 2. Matriks Akses dan Uji Akses Tidak Sah

| Aksi | Rute atau Server Action | Tamu | PENGGUNA | ADMIN | Aturan kepemilikan |
|---|---|---|---|---|---|
| Lihat daftar/detail katalog | `GET /api/v1/barang`, `GET /api/v1/barang/{id}` | Diizinkan | Diizinkan | Diizinkan | Katalog publik; daftar pencarian hanya mengembalikan barang `tersedia`, tanpa `pemilikId`. |
| Lihat/ubah halaman pengelolaan | `/barang`, `/barang/{id}`, `/barang/{id}/edit` | Dialihkan ke `/masuk` | Milik sendiri | Semua barang | DAL mencari menggunakan `cakupanProduk(pengguna)` dari sesi. |
| Buat barang | `POST /api/v1/barang`; Server Action `simpanBarang` | 401 | Diizinkan | Diizinkan | `pemilikId` diambil dari sesi, bukan payload. |
| Ubah barang | `PATCH /api/v1/barang/{id}`; Server Action `ubahBarang` | 401 | Milik sendiri | Semua barang | `updateMany` memasukkan ID dan cakupan pemilik dari sesi; di luar cakupan menghasilkan 404. |
| Hapus barang | `DELETE /api/v1/barang/{id}`; Server Action `hapusBarang` | 401 | Milik sendiri | Semua barang | Pencarian/penghapusan dibatasi ID dan cakupan pemilik. |
| Baca riwayat stok | `GET /api/v1/barang/{id}/riwayat-stok` | 401 | Produk sendiri | Semua produk | Handler memeriksa sesi dan kepemilikan produk. |
| Kelola pengguna | `GET /api/v1/pengguna` | 401 | 403 | Diizinkan | Izin `pengguna:lihat` khusus ADMIN. |

**Status cURL:** POST barang tanpa sesi menghasilkan 401, GET daftar pengguna sebagai PENGGUNA menghasilkan 403, dan GET katalog publik menghasilkan 200; keluaran ada di [`status-api.txt`](modul-11/bukti/status-api.txt).

**Bukti A01.** Pada versi sementara tanpa filter pemilik, PATCH Budi ke barang Ani menghasilkan HTTP 200. Setelah filter dipulihkan, permintaan yang sama menghasilkan 404, sedangkan PATCH Ani ke barang miliknya menghasilkan 200. Uji regresi Vitest juga gagal ketika filter dilepas dan lulus kembali setelah implementasi dipulihkan. Keluaran: [`a01-sebelum.txt`](modul-11/bukti/a01-sebelum.txt), [`a01-sesudah.txt`](modul-11/bukti/a01-sesudah.txt), [`a01-regresi-rentan.txt`](modul-11/bukti/a01-regresi-rentan.txt), [`a01-regresi-pulih.txt`](modul-11/bukti/a01-regresi-pulih.txt).

## 3. Analisis dan Mitigasi Injection (A05)

### SQL injection

Payload yang diuji pada `GET /api/v1/barang?q=` adalah `%' OR 1=1 -- `. Versi rentan sementara menyambung `q` ke `$queryRawUnsafe`; respons sebelum perbaikan menampilkan tiga produk uji, termasuk produk `tersedia=false`. Perbaikan menggunakan Prisma `findMany` dengan `nama.contains`, `mode: "insensitive"`, `tersedia: true`, dan validasi panjang `q` maksimal 50 karakter. Sesudah perbaikan payload diperlakukan sebagai teks, menghasilkan `data: []` dan `total: 0`. Keluaran cURL: [`a05-sql-sebelum.txt`](modul-11/bukti/a05-sql-sebelum.txt), [`a05-sql-sesudah.txt`](modul-11/bukti/a05-sql-sesudah.txt). Pemeriksaan sumber sesudah perbaikan tidak menemukan `dangerouslySetInnerHTML`, `queryRawUnsafe`, atau `executeRawUnsafe`: [`a05-pemeriksaan-sumber.txt`](modul-11/bukti/a05-pemeriksaan-sumber.txt).

### Stored XSS

Model `Produk` GudangKu tidak memiliki kolom `deskripsi`; untuk menguji alur stored XSS tanpa menambah fitur atau migrasi, payload disimpan pada kolom nama yang dirender di halaman detail: `<img src=x onerror="alert('XSS ' + document.domain)">`. Versi sementara yang merender HTML mentah memicu dialog `XSS localhost`, teramati oleh Chrome DevTools Protocol. Keluaran HTML sebelum perbaikan menunjukkan elemen `<img>`. Mitigasi mempertahankan render JSX `{product.name}`, sehingga React menampilkan payload sebagai teks. Sesudah perbaikan tercatat nol elemen gambar hasil injeksi, nol dialog, dan nol pelanggaran CSP.

![Payload XSS setelah dialog versi rentan ditutup](modul-11/bukti/a05-xss-sebelum.png)

![Payload XSS tampil sebagai teks setelah mitigasi](modul-11/bukti/a05-xss-sesudah.png)

Bukti dialog dan markup: [`a05-xss-sebelum-dialog.txt`](modul-11/bukti/a05-xss-sebelum-dialog.txt), [`a05-xss-sebelum-dom.txt`](modul-11/bukti/a05-xss-sebelum-dom.txt), [`a05-xss-sesudah-dom.txt`](modul-11/bukti/a05-xss-sesudah-dom.txt). Screenshot manual yang memperlihatkan dialog bersama panel Elements sudah dilampirkan: [a05-xss-dialog-elements.png](modul-11/a05-xss-dialog-elements.png). Screenshot otomatis sesudah mitigasi juga tersedia di atas.

## 4. Konfigurasi dan Rantai Pasok (A02, A03)

Skrip `PemWeb/scripts/cek-header.mjs` memeriksa CSP, `X-Content-Type-Options`, `Referrer-Policy`, dan `Permissions-Policy`, serta memastikan `X-Powered-By` tidak dikirim. Sebelum konfigurasi, keempat header wajib hilang dan `X-Powered-By: Next.js` ditemukan. Sesudah konfigurasi, semua pemeriksaan berstatus OK dan skrip keluar dengan kode 0. CSP memakai `default-src 'self'`, membatasi objek dan frame, mengizinkan style inline yang dipakai tampilan, dan menambahkan `'unsafe-eval'` hanya saat development agar alat React lokal berfungsi. Pemeriksaan halaman di Chrome tidak menemukan pelanggaran CSP. Bukti: [`a02-sebelum.txt`](modul-11/bukti/a02-sebelum.txt), [`a02-header-sebelum.txt`](modul-11/bukti/a02-header-sebelum.txt), [`a02-sesudah.txt`](modul-11/bukti/a02-sesudah.txt), [`a02-header-sesudah.txt`](modul-11/bukti/a02-header-sesudah.txt), [`a05-xss-sesudah-dom.txt`](modul-11/bukti/a05-xss-sesudah-dom.txt).

Pemeriksaan secret menemukan hanya `PemWeb/.env.example` terlacak Git, tidak ada riwayat untuk `.env` atau `.env.local`, serta tidak ada kunci `NEXT_PUBLIC_` pada berkas env lokal. Keluaran: [`a03-secrets.txt`](modul-11/bukti/a03-secrets.txt).

Audit awal melaporkan `cross-spawn` critical, `effect` high, dan advisory Next.js. `npm audit fix` tanpa `--force` memperbaiki `cross-spawn`; Next.js dan `eslint-config-next` dinaikkan bersama ke 16.5.1 dalam major yang sama. `npm ci` berhasil dan `npm audit signatures` memverifikasi tanda tangan 528 paket serta attestation 158 paket. Audit akhir masih keluar kode 1 karena temuan high `effect` yang datang melalui Prisma; ringkasan npm mencatat tiga kerentanan high dalam dependency graph tersebut. Rekomendasi otomatis `--force` akan menurunkan Prisma 7 ke 6.12.0 (perubahan mayor), sehingga tidak diterapkan; temuan ini tetap terbuka untuk ditindaklanjuti saat tersedia versi Prisma yang kompatibel. Bukti: [`a03-sebelum.txt`](modul-11/bukti/a03-sebelum.txt), [`a03-npm-ci.txt`](modul-11/bukti/a03-npm-ci.txt), [`a03-sesudah.txt`](modul-11/bukti/a03-sesudah.txt), [`a03-signatures.txt`](modul-11/bukti/a03-signatures.txt).

## 5. Autentikasi dan Log (A07, A09)

Sebelum rate limiting, delapan login salah menghasilkan delapan status 401. Sesudah konfigurasi Better Auth membatasi `/sign-in/email` menjadi lima percobaan per 60 detik, hasilnya lima 401 lalu tiga 429; header `X-Retry-After` bernilai 60. Login dengan email terdaftar dan tidak terdaftar sama-sama menghasilkan 401 dengan pesan `Invalid email or password`. Keluaran: [`a07-sebelum.txt`](modul-11/bukti/a07-sebelum.txt), [`a07-sesudah.txt`](modul-11/bukti/a07-sesudah.txt), [`a07-pesan-generic.txt`](modul-11/bukti/a07-pesan-generic.txt).

Sebelum hook log, terminal hanya menampilkan peringatan autentikasi bawaan dan tidak ada event JSON aplikasi. Sesudah perbaikan, `login_gagal` mencatat waktu, email tersamar, dan rute; `akses_ditolak` mencatat waktu, user ID, item ID, serta rute. Kata sandi, cookie, token sesi, secret, dan isi formulir tidak dicatat. Contoh baris asli terdapat pada [`a09-sesudah.txt`](modul-11/bukti/a09-sesudah.txt); kondisi awal pada [`a09-sebelum.txt`](modul-11/bukti/a09-sebelum.txt).

## 6. Ringkasan Risiko

Matriks risiko dan bukti yang dapat diulang tersedia di [docs/keamanan.md](../keamanan.md). A01, A02, A05 (SQL/XSS), A07, dan A09 sudah memiliki bukti sebelum/sesudah. A03 membaik tetapi masih memiliki temuan high pada `effect`; rencana tindak lanjutnya tercatat dan audit tidak diklaim bersih. Rate limiter Better Auth memakai penyimpanan memori pada satu proses lokal, sehingga bukan pembatas terdistribusi untuk deployment multi-instance.

## 7. Catatan Pemanfaatan AI

OpenAI Codex digunakan untuk membaca instruksi, memeriksa repository, menerapkan mitigasi, menyusun dokumentasi, dan menjalankan pemeriksaan. Perintah utama yang diverifikasi: `npm audit --omit=dev --audit-level=high`, `npm audit fix` (tanpa `--force`), `npm ci`, `npm audit signatures`, `node scripts/cek-header.mjs`, `npx tsc --noEmit`, `npm run lint -- app components lib scripts next.config.ts`, dan `npx vitest run`. Uji IDOR sementara dijalankan terhadap filter kepemilikan yang sengaja dilepas, lalu kode dipulihkan dan pengujian dijalankan kembali. Output pengujian disimpan di `docs/praktikum/modul-11/bukti/`: [`final-vitest.txt`](modul-11/bukti/final-vitest.txt) (16 lulus), [`final-tsc.txt`](modul-11/bukti/final-tsc.txt), dan [`final-lint.txt`](modul-11/bukti/final-lint.txt). Hasil tidak ditulis sebagai lulus bila perintah melaporkan temuan.
