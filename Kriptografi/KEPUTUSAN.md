# Keputusan Teknis — Tugas 3 Kriptografi

## Kebutuhan dan ancaman

Operator dan pengguna GudangKu perlu mengetahui apakah isi riwayat stok berubah setelah dicatat. Ancaman yang ditangani adalah perubahan tidak sah pada bidang transaksi yang tersimpan. Fitur menandatangani nilai kanonik transaksi saat create/update dan memverifikasi saat riwayat ditampilkan.

## Alternatif

| Alternatif | Kelebihan | Kekurangan untuk GudangKu |
|---|---|---|
| HMAC-SHA-256 | Cepat dan sederhana; pustaka tersedia. | Semua verifier harus memegang secret bersama dan dapat membuat tag; tidak cocok untuk membagikan bukti verifikasi. |
| Ed25519 digital signature | Private key hanya menandatangani di server; public key dapat memverifikasi; API Node.js mendukung langsung. | Perlu registri kunci, rotasi, dan perlindungan private key. |
| AES-GCM untuk setiap transaksi | Memberi kerahasiaan dan autentikasi ciphertext. | Riwayat perlu tetap terbaca di aplikasi dan kebutuhan utama adalah integritas/verifikasi, bukan menyembunyikan transaksi. |

## Pilihan dan alasan

Dipilih **Ed25519** untuk transaksi stok karena kebutuhan yang dinilai adalah integritas dengan pemisahan peran penandatangan dan verifier. Kunci privat dienkripsi AES-256-GCM sebelum disimpan di tabel registri. Master key 32 byte datang dari environment/secret manager. Public key disimpan untuk verifikasi historis. ID kunci berasal dari SHA-256 public PEM agar versi kunci mudah dirujuk.

Pencatatan dan koreksi transaksi menandatangani ID, ID produk, jenis, jumlah, catatan, dan waktu ISO. Penghapusan riwayat ikut menghapus signature melalui relasi yang sama. Verifikasi gagal tertutup dan menampilkan status invalid bila signature, payload, atau public key tidak cocok.

## Kriteria keputusan

Prioritas keputusan: (1) integritas riwayat yang dapat diperiksa ulang, (2) pemisahan kunci penandatangan dan verifier, (3) dukungan rotasi/pencabutan, (4) kesederhanaan implementasi, dan (5) biaya operasional. AES-GCM sendiri ditolak sebagai fitur utama karena memberikan kerahasiaan tetapi tidak memenuhi kebutuhan bukti integritas lintas peran sebaik tanda tangan Ed25519.

## Siklus kunci

- **Pembangkitan:** `npm run kunci:rotasi` membuat pasangan Ed25519 dengan CSPRNG Node.js.
- **Penyimpanan:** private PEM dienkripsi AES-256-GCM dengan nonce acak 96-bit dan tag autentikasi sebelum disimpan. Master key tidak ditulis ke repository.
- **Rotasi:** perintah yang sama mencabut kunci aktif lama dan membuat kunci aktif baru. Catatan lama masih dapat diverifikasi dengan public key lama.
- **Pencabutan:** `npm run kunci:cabut -- <key-id>` mencegah signing baru dengan kunci tersebut. Signature historis tetap diverifikasi untuk integritas historis, bukan sebagai bukti waktu atau kebenaran bisnis.

## Keterbatasan dan tinjau ulang

Signature hanya mendeteksi perubahan data relatif terhadap key registry. Ia tidak membuktikan kebenaran barang fisik atau identitas orang yang memasukkan transaksi. Administrator database yang dapat mengubah data dan registri kunci sekaligus tetap berada di luar perlindungan ini. Kehilangan master key membuat private key tersimpan tidak dapat dipakai; pemulihan perlu backup secret terkontrol. Sebelum produksi, pindahkan private key ke KMS/HSM dan tambahkan bukti rotasi/audit operator. Tinjau ulang bila produk membutuhkan verifikasi lintas organisasi, nirsangkal formal, atau volume transaksi tinggi.

## Verifikasi

Uji lokal non-DB: `cd PemWeb; npm run test:crypto`. Pengujian mencakup payload sah, payload/ID berubah, public key salah, satu byte signature diubah, pembukaan private key, master key salah, serta status kunci dicabut. Pengujian database end-to-end dan rotasi pada database khusus masih harus dijalankan setelah konfigurasi secret lokal yang aman dan migrasi pada database uji.
