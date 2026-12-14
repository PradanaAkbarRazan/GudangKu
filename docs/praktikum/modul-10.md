# Dokumen Teknis Modul 10 — Autentikasi dan Otorisasi

**Nama/NIM**: Pradana Akbar Razan / 105224005
**Repositori**: [GudangKu](https://github.com/PradanaAkbarRazan/GudangKu)
**Pustaka**: Better Auth 1.7.30

## Checklist dan Pemetaan Persyaratan

| Persyaratan wajib | Implementasi | Verifikasi dan bukti |
|---|---|---|
| Autentikasi email/kata sandi, sesi database, role tidak dapat diinjeksi | `PemWeb/lib/auth.ts`, handler `/api/auth/*`, Server Actions daftar/masuk/keluar | Payload daftar dengan `role=ADMIN` tetap menghasilkan role `PENGGUNA` di database `produk_test` |
| Role PENGGUNA dan ADMIN, deny-by-default | `PemWeb/lib/otorisasi.ts` | Uji Route Handler dan Server Action |
| DAL dan pemeriksaan proxy yang optimistik | `PemWeb/lib/dal.ts`, `PemWeb/proxy.ts` | Cookie palsu lewat pemeriksaan keberadaan di proxy, sesi tidak valid ditolak DAL |
| Cakupan kepemilikan/IDOR | `PemWeb/lib/layanan/produk.ts`, Server Actions, Route Handlers dan kueri database | A hanya melihat produk A; B hanya melihat produk B; ADMIN melihat keduanya; IDOR ditolak |
| Endpoint ADMIN dan status 401/403/200 | `PemWeb/app/api/v1/pengguna/route.ts` | Diuji dengan curl terhadap server yang memakai `produk_test` |
| Sepuluh tes akses negatif dan uji regresi IDOR | `tests/akses-modul-10.test.ts`, `tests/data-uji.ts` | 10 tes keamanan lulus; melepas cakupan sementara membuat 2 tes IDOR gagal; setelah pemulihan 14/14 tes lulus |
| Dokumen, matriks keamanan, bukti visual | Bagian 1–7 dokumen ini, [`docs/keamanan.md`](../keamanan.md), screenshot dan log terminal | Dua screenshot cookie disertakan; seluruh output pengujian asli ada di [`hasil-pengujian.txt`](modul-10/hasil-pengujian.txt) |

Persyaratan opsional untuk UI pengubahan role ADMIN dan role ketiga tidak dikerjakan. Perintah commit, push, merge, dan pembuatan tag tidak dilakukan; Git dikelola pemilik repository.

## 1. Rancangan Autentikasi

- Daftar, masuk, dan keluar menggunakan Better Auth email/kata sandi melalui Server Actions dan handler `/api/auth/*`.
- Sesi disimpan di PostgreSQL. Cookie `better-auth.session_token` bersifat HttpOnly; screenshot setelah login memperlihatkan atribut tersebut dan screenshot setelah logout memperlihatkan daftar cookie kosong.
- Kata sandi baru memakai scrypt bawaan Better Auth. Batas kata sandi 8–128 karakter.
- Role pendaftar ditetapkan `PENGGUNA`; field `role` memakai `input: false`. Promosi ADMIN dilakukan melalui skrip server `PemWeb/prisma/jadikan-admin.ts`.
- Migrasi mempertahankan akun yang sudah ada dan mengimpor kredensial Argon2 lama ke tabel `account`. Verifikator mengenali Argon2 lama dan scrypt Better Auth; pembuatan hash baru tetap memakai scrypt. Sesi lama dicabut karena formatnya berbeda.

## 2. Matriks Akses

Matriks akses lengkap dan prinsip deny-by-default ada di [`docs/keamanan.md`](../keamanan.md). Ringkasannya:

| Tindakan | Tamu | PENGGUNA | ADMIN |
|---|---:|---:|---:|
| Membuat barang | 401 | Diizinkan; pemilik dari sesi | Diizinkan |
| Membaca/mengubah/menghapus barang sendiri | 401 | Diizinkan | Diizinkan |
| Mengelola barang milik pengguna lain | 401 | 404 | Diizinkan |
| Melihat daftar pengguna | 401 | 403 | 200 |
| Izin yang tidak tercantum | Ditolak | Ditolak | Ditolak |

## 3. Penegakan di Server

| Pintu masuk | Pemeriksaan |
|---|---|
| Halaman barang/transaksi | DAL memvalidasi sesi; daftar/detail memakai cakupan `pemilikId` |
| Server Actions barang dan transaksi | Memeriksa sesi, izin, validasi input, dan kepemilikan sebelum mutasi |
| `POST /api/v1/barang` | 401 tanpa sesi; pemilik ditentukan dari sesi |
| `PATCH`/`DELETE /api/v1/barang/{id}` | Cek sesi, izin, dan cakupan pemilik di kueri; objek di luar cakupan menghasilkan 404 |
| `GET /api/v1/pengguna` | 401 tanpa sesi, 403 untuk PENGGUNA, 200 untuk ADMIN dengan DTO terbatas |
| `proxy.ts` | Memeriksa keberadaan cookie untuk pengalihan optimistik; bukan validasi sesi/izin |

Pengujian dengan `better-auth.session_token` palsu menunjukkan bahwa pemeriksaan keberadaan cookie mengizinkan permintaan melewati proxy, tetapi Better Auth mengembalikan sesi `null` dan DAL mengirim redirect Next.js ke `/masuk`. Jadi cookie palsu tidak memberi akses.

## 4. Bukti Uji Akses Tidak Sah

Tes akses memakai data sintetis yang dibatasi ke database `produk_test` oleh `tests/setup-env.ts`. Tidak ada data database development yang dipakai untuk tes ini.

| Skenario | Hasil yang diharapkan | Hasil |
|---|---:|---|
| DELETE API tanpa sesi | 401; data tetap ada | Lulus |
| DELETE API oleh pengguna lain (IDOR) | 404; data tetap ada | Lulus |
| DELETE API oleh pemilik | 204 | Lulus |
| DELETE API oleh ADMIN | 204 | Lulus |
| GET daftar pengguna tanpa sesi | 401 | Lulus |
| GET daftar pengguna oleh PENGGUNA | 403 | Lulus |
| GET daftar pengguna oleh ADMIN | 200 tanpa hash/token | Lulus |
| Server Action hapus tanpa sesi | Ditolak; data tetap ada | Lulus |
| Server Action hapus IDOR | Pesan barang tidak ditemukan; data tetap ada | Lulus |
| Server Action hapus oleh pemilik | Terhapus | Lulus |

**Role injection dan database:** dua akun uji didaftarkan dengan payload berisi `role=ADMIN`. Keduanya tersimpan sebagai `PENGGUNA` saat diperiksa langsung di database `produk_test`.

**Cakupan kepemilikan:** produk sintetis A dan B dibuat melalui endpoint aplikasi. Halaman A hanya menampilkan produknya sendiri; halaman B hanya menampilkan produk B. Setelah role B dinaikkan menjadi ADMIN di database uji, halaman ADMIN menampilkan kedua produk. DELETE produk A oleh B mendapat 404 dan baris produk tetap ada.

**Cookie palsu:** pemeriksaan proxy mengenali keberadaan cookie, tetapi `GET /api/auth/get-session` memberikan `null`; halaman barang memuat sinyal redirect DAL ke `/masuk`.

**curl:** `GET /api/v1/pengguna` menghasilkan HTTP 401 tanpa sesi, 403 dengan sesi PENGGUNA, dan 200 dengan sesi ADMIN. Akun dan produk sintetis dihapus setelah pemeriksaan.

**Uji regresi IDOR:** cakupan pemilik pada `cakupanProduk()` dilepas sementara. Tes DELETE Route Handler menerima 204 alih-alih 404, dan tes Server Action tidak menerima pesan penolakan. Keduanya gagal seperti yang diharapkan. Implementasi kemudian dipulihkan byte-for-byte dan suite dijalankan ulang.

**Hasil akhir Vitest:** 2 file tes lulus, 14 tes lulus (10 tes Modul 10 dan 4 tes Kriptografi). Output terminal asli untuk tes normal, regresi, verifikasi integrasi, curl, TypeScript, dan ESLint disimpan di [`hasil-pengujian.txt`](modul-10/hasil-pengujian.txt).

### Bukti Visual

Screenshot yang disediakan pemilik proyek:

| Bukti | Screenshot |
|---|---|
| Cookie sesi setelah login dengan atribut HttpOnly | ![Cookie HttpOnly setelah login](modul-10/01-cookie-httponly.png) |
| Cookie sesi sudah hilang setelah logout | ![Cookie setelah logout](modul-10/02-cookie-logout.png) |

Tidak dibuat screenshot tambahan per pengujian; bukti pengujian lainnya berupa output terminal asli pada berkas log di atas.

## 5. Keputusan Teknis

Better Auth dipilih karena menyediakan autentikasi email/kata sandi, sesi database, hashing scrypt, adaptor Prisma, dan integrasi Next.js yang diminta modul. Proxy hanya mempercepat pengalihan awal. DAL dan setiap pintu masuk server tetap memvalidasi sesi, izin, dan cakupan kepemilikan. Objek milik pengguna lain dan ID yang tidak ada sama-sama menghasilkan 404 agar keberadaan objek tidak mudah ditebak.

## 6. Kendala dan Penyelesaian

- Alur akun demo dan sesi in-memory lama diganti dengan Better Auth.
- Skema lama menggunakan role `PETUGAS` dan tabel `User`/`Session`. Migrasi mengubah role non-ADMIN menjadi `PENGGUNA`, mempertahankan akun, menambah skema Better Auth, dan mencabut sesi lama.
- Dua akun lama menggunakan Argon2. Migrasi lanjutan menghubungkan hash lama ke tabel `account`; verifikator mendukung akun lama dan scrypt untuk akun baru.
- Pengujian HTTP dijalankan pada server Next.js terisolasi di port 3001 dengan `DATABASE_URL` yang dipastikan menunjuk `produk_test`. Server pengembangan di port 3000 tidak digunakan karena menunjuk database `produk`.
- Saat server terisolasi dijalankan, Next.js mengeluarkan peringatan keamanan untuk versi proyek `16.4.2`. Rilis keamanan resmi November menyebut `16.4.5` sebagai versi yang memuat perbaikan tersebut; peningkatan dependency tidak dilakukan sebagai bagian dari Modul 10 dan perlu ditangani sebagai pemeliharaan terpisah.
- Tes regresi sementara membuktikan kedua pintu mutasi gagal saat filter kepemilikan dilepas. Kode sudah dipulihkan dan 14 tes lulus setelah pemulihan.
- Tidak ada commit, push, merge, tag, maupun screenshot pengujian tambahan.

## 7. Catatan Pemanfaatan AI

AI membantu menganalisis instruksi, memetakan persyaratan ke kode, menyusun implementasi Better Auth/RBAC/DAL, dan mendokumentasikan hasil. Semua klaim verifikasi didasarkan pada output pengujian aktual yang tercatat di `hasil-pengujian.txt`. Data uji sintetis dibersihkan setelah verifikasi.
