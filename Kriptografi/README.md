# Tugas 3 Kriptografi — GudangKu

## Bagian A — tanda tangan digital pada transaksi stok

Server menandatangani transaksi stok ketika transaksi baru dicatat atau dikoreksi. Halaman **Transaksi Stok** memverifikasi tanda tangan dengan kunci publik yang terikat pada transaksi dan menampilkan statusnya. Payload bertipe dan berurutan (`GudangKu:RiwayatStok:v1`) mencakup ID riwayat, produk, jenis, jumlah, catatan, dan waktu. Ed25519 memakai API kriptografi Node.js; kunci privat hanya dipakai server.

| Kunci | Pemegang | Tujuan dan penyimpanan |
|---|---|---|
| Privat Ed25519 | Server GudangKu | Menandatangani transaksi. Disimpan sebagai ciphertext AES-256-GCM di tabel `KunciTandaTangan`; master key 32 byte berasal dari secret environment dan tidak ada di repository. |
| Publik Ed25519 | Server verifikasi dan pengguna yang melihat riwayat | Memverifikasi transaksi. Disimpan bersama ID kunci pada registri database. ID adalah 24 digit awal SHA-256 dari PEM publik. |
| Master key AES-256-GCM | Operator deployment | Membuka kunci privat terenkripsi; hanya ada di secret manager/environment, bukan database atau repository. |

Alur: operator menjalankan rotasi → pasangan Ed25519 dibuat → private key dienkripsi AES-256-GCM → kedua bentuk disimpan di registri → server menandatangani payload transaksi → database menyimpan payload, signature, dan ID kunci → halaman membaca kunci publik dan memverifikasi signature. Rotasi mencabut kunci lama untuk penandatanganan baru, tetapi kunci publik lama tetap tersedia untuk verifikasi riwayat lama.

## Bagian B — verifikasi integritas dan pengelolaan kunci

Pengguna GudangKu dapat melihat apakah catatan stok yang menjadi dasar saldo masih cocok dengan tanda tangan server. Ini membantu mendeteksi perubahan tidak sah pada catatan setelah pencatatan. Transaksi lama yang dibuat sebelum migrasi tetap dapat dibaca dengan status “Belum ditandatangani”. Tanda tangan bukan bukti bahwa transaksi fisik benar-benar terjadi, dan tidak mencegah pengguna berizin mengirim transaksi palsu.

### Setup dan operator

1. Salin `.env.example` ke `.env` dan isi `DATABASE_URL` serta `GUDANGKU_KEY_ENCRYPTION_SECRET` menggunakan secret manager. Master key harus 32 byte, ditulis sebagai 64 karakter hex. Jangan tempelkan nilainya ke chat, log, issue, atau repository.
2. Terapkan migrasi: `npx prisma migrate deploy` lalu `npx prisma generate`.
3. Buat kunci aktif: `npm run kunci:rotasi`. Perintah ini mencabut kunci aktif terdahulu dan membuat pasangan baru. Simpan master key agar private key yang tersimpan tetap dapat dibuka.
4. Untuk pencabutan manual: `npm run kunci:cabut -- <key-id>`. Setelah dicabut, kunci tidak dapat menandatangani transaksi baru; verifikasi catatan lama tetap berjalan dengan kunci publik.

Jalankan migrasi hanya pada database yang memang dimaksudkan. Perintah ini tidak mereset database, tetapi perubahan schema harus ditinjau sebelum diterapkan.

### Skenario uji

`npm run test:crypto` menjalankan pengujian Node test runner tanpa koneksi database:

| ID | Bagian | Jenis | Skenario | Hasil |
|---|---|---|---|---|
| A1 | A | Positif | Payload transaksi ditandatangani dan diverifikasi | Lulus |
| A2 | A | Positif | PEM kunci publik dimuat ulang dan tetap memverifikasi | Lulus |
| A3 | A | Positif | Transaksi lain yang sah ditandatangani kunci pemilik | Lulus |
| A4 | A | Negatif | Jumlah transaksi diubah setelah ditandatangani | Ditolak |
| A5 | A | Negatif | Signature diverifikasi menggunakan kunci publik lain | Ditolak |
| A6 | A | Negatif | Satu byte signature diubah | Ditolak |
| B1 | B | Positif | Private key dienkripsi dan dibuka dengan master key benar | Lulus |
| B2 | B | Negatif | Master key salah tidak dapat membuka private key | Ditolak |
| B3 | B | Positif | Signature lama tetap valid setelah kunci dicabut | Lulus |
| B4 | B | Negatif | Transaksi tanpa signature dinyatakan belum ditandatangani | Ditolak |

Bagian A memiliki 6 skenario integritas yang dapat dijalankan ulang, termasuk 3 penolakan negatif. Bagian B memiliki 4 skenario pengelolaan kunci dan status historis, termasuk master key salah dan transaksi tanpa tanda tangan.

Status pada halaman riwayat membedakan `TERVERIFIKASI`, `TERVERIFIKASI_DICABUT`, `TIDAK_VALID`, dan `TIDAK_DITANDATANGANI`. Kunci dicabut tidak menghapus public key lama: tanda tangan historis tetap dapat diperiksa, tetapi kunci tidak boleh dipakai untuk tanda tangan baru.

Hasil validasi lokal terakhir:

- `npm run test:crypto`: 10 lulus, 0 gagal.
- `npm run lint`: lulus.
- `npx tsc --noEmit`: lulus.
- `npx prisma validate`: schema valid.
- `npm run build`: production build lulus.

Pengujian database/UI end-to-end pada database sintetis dan demonstrasi aplikasi belum menggantikan bukti lokal ini.

## Berkas implementasi

- `PemWeb/lib/kriptografi/ed25519.ts` — payload kanonik, pembangkitan, tanda tangan, dan verifikasi.
- `PemWeb/lib/kriptografi/enkripsi-kunci.ts` — enkripsi/dekripsi kunci privat AES-256-GCM.
- `PemWeb/lib/kriptografi/pengelolaan-kunci.ts` — registri dan penandatanganan oleh server.
- `PemWeb/scripts/kelola-kunci-tanda-tangan.mjs` — rotasi/pencabutan kunci oleh operator.
- `PemWeb/app/transaksi/actions.ts` dan `PemWeb/app/transaksi/page.tsx` — integrasi alur transaksi dan verifikasi tampilan.
- `PemWeb/prisma/migrations/20261222090000_tanda_tangan_riwayat_stok/migration.sql` — kolom signature dan registri kunci.
- `KEPUTUSAN.md` — alternatif, kriteria keputusan, dan batas keamanan.
- `../AI_LOG.md` — catatan penggunaan AI.

## Penunjuk pengumpulan

Untuk pengumpulan LMS, gunakan satu tautan repository dan satu nama tag. Penunjuk berkas:

- Bagian A: bagian `Bagian A` pada berkas ini beserta `PemWeb/lib/kriptografi/ed25519.ts`, `PemWeb/app/transaksi/actions.ts`, dan `PemWeb/app/transaksi/page.tsx`.
- Bagian B: bagian `Bagian B` pada berkas ini beserta `PemWeb/lib/kriptografi/pengelolaan-kunci.ts`, `PemWeb/lib/kriptografi/enkripsi-kunci.ts`, dan `PemWeb/scripts/kelola-kunci-tanda-tangan.mjs`.
- Keputusan: `Kriptografi/KEPUTUSAN.md`.
- Pengujian: `PemWeb/tests/kriptografi.test.ts`.
- Catatan AI: `AI_LOG.md`.

Tidak ada screenshot yang diwajibkan pada instruksi tugas yang diberikan. Demonstrasi individual ±3 menit tetap perlu menampilkan alur transaksi, status verifikasi, satu uji negatif, dan keputusan desain. Jangan tampilkan master key atau private key.
