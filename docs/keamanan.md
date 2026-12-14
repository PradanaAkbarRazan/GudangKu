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
| Credential stuffing/brute force dan sesi yang tidak dikelola benar | A07 Authentication Failures | Better Auth mengelola sesi server-side, cookie HttpOnly, hashing scrypt, pesan masuk netral, batas kata sandi 8–128, dan logout mencabut sesi. **Rate limit belum dikonfigurasi**, sehingga pengendalian percobaan masuk otomatis masih menjadi tindak lanjut keamanan. |

Kategori A01 mencakup kegagalan kepemilikan objek dan kenaikan hak; A07 mencakup brute force, credential stuffing, penyimpanan kata sandi lemah, serta sesi yang tidak dicabut dengan benar. Rujukan: [OWASP A01:2025](https://top10.owasp.org/2025/A01_2025-Broken_Access_Control/) dan [OWASP A07:2025](https://top10.owasp.org/2025/A07_2025-Authentication_Failures/).

### Pemilihan pustaka

GudangKu memilih Better Auth 1.7.30 karena (1) menyediakan alur email/kata sandi, session database, hashing scrypt, dan integrasi Next.js yang diminta modul; (2) adaptor Prisma/PostgreSQL dan plugin `nextCookies()` cocok dengan stack yang sudah dipakai, tanpa mengganti ORM atau basis data. Pilihan ini hanya menambah identitas/sesi dan relasi pemilik pada aplikasi PemWeb; persyaratan mata kuliah Kriptografi dan KKS tetap didokumentasikan serta dikerjakan pada bagiannya masing-masing.
