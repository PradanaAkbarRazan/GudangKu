# Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

Nama/NIM : Pradana Akbar Razan / 105224005
Repositori : [PradanaAkbarRazan/GudangKu](https://github.com/PradanaAkbarRazan/GudangKu)

## 1. Layanan Eksternal

- **Layanan:** Open-Meteo Weather Forecast API ([dokumentasi](https://open-meteo.com/en/docs)); mengambil suhu saat ini (`temperature_2m`) dan waktu pengamatan untuk koordinat sekitar kampus (−6.23, 106.78). Untuk penggunaan nonkomersial tidak perlu API key; pemanggilan dibatasi sesuai ketentuan layanan.
- **Environment:** `CUACA_API_URL` (server only). `.env.example` memuat `CUACA_API_URL=https://api.open-meteo.com/v1/forecast`; tidak ada nilai rahasia.
- **Penanganan:** `AbortSignal.timeout(3000)`, pemeriksaan `response.ok`, validasi Zod, dan fallback `null`. Endpoint mengembalikan `200` dengan `{suhuC, waktu}` atau `503 application/problem+json`; komponen cuaca gagal secara terpisah sehingga katalog tetap tampil. Cuaca tidak di-cache dan respons API memakai `Cache-Control: no-store`.
- **Bukti curl:** [200 dari server tiruan lokal berformat Open-Meteo](modul-09/bukti/curl-200.txt) dan [503 saat URL layanan gagal](modul-09/bukti/curl-503.txt). Permintaan langsung ke Open-Meteo dari lingkungan verifikasi ini gagal di jaringan (`TypeError`), sehingga hasil 200 tidak diklaim berasal dari layanan publik langsung.

## 2. Strategi Cache

`PemWeb/next.config.ts` mengaktifkan `cacheComponents: true` dan `partialPrefetching: true`.

| Data | Cakupan | Profil | Tag | Pembatalan |
|---|---|---|---|---|
| Katalog produk yang `tersedia` | Bersama, tanpa `pemilikId`; data yang sama untuk semua pengunjung | `cacheLife("hours")` | `katalog-produk` | Setelah POST/PATCH/DELETE berhasil, Route Handler dan Server Action memanggil `revalidateTag("katalog-produk", "max")` |
| Inventori dan riwayat milik pengguna | Per pengguna | Tidak di-cache; dibaca saat permintaan | — | Tidak ada cache bersama |
| Suhu saat ini | Sama untuk pengunjung, tetapi cepat berubah | Tidak di-cache | — | `Cache-Control: no-store` pada API |

`max` dipilih untuk katalog karena perubahan boleh memakai stale-while-revalidate: permintaan pertama setelah mutasi dapat melihat cache lama, lalu Next.js mengambil data baru. Perilaku tersebut diamati melalui server sementara yang menunjuk ke `produk_test`, dengan akun dan produk sintetis.

| Tahap | Waktu “Data diambil pukul” |
|---|---|
| Muat awal | 13.32.44 WIB |
| Muat ulang sebelum PATCH | 13.32.44 WIB |
| PATCH stok produk uji | HTTP 200 |
| Muat ulang pertama setelah PATCH (cache stale) | 13.32.44 WIB |
| Muat ulang berikutnya (data baru) | 13.32.54 WIB |

Keluaran pengamatan aktual: [`cache-observation.txt`](modul-09/bukti/cache-observation.txt). Produk dan akun uji dibuat sementara di database `produk_test`.

## 3. Kondisi Antarmuka

Halaman `/katalog` memiliki fallback memuat, kartu cuaca di dalam `Suspense`, pesan kondisi sebagian bila cuaca gagal, dan `error.tsx` dengan tombol “Coba lagi”. Bukti manual tersimpan di `docs/praktikum/modul-09/bukti/`:

1. [`01-katalog-memuat.png`](modul-09/bukti/01-katalog-memuat.png) — status “Memuat katalog...”.
2. [`02-katalog-cuaca-gagal.png`](modul-09/bukti/02-katalog-cuaca-gagal.png) — pesan cuaca tidak tersedia sementara tabel produk tetap tampil.
3. [`03-katalog-error.png`](modul-09/bukti/03-katalog-error.png) — batas galat halaman dan tombol “Coba lagi”.

Langkah pengambilan dan pemulihan kondisi uji ada di [panduan bukti](modul-09/bukti/README.md). Baris jeda dan galat sementara telah dihapus dari kode.

## 4. Pengujian API

| Endpoint | Skenario berhasil | Skenario galat | Hasil pengujian |
|---|---|---|---|
| `GET /api/v1/barang` | 200, daftar katalog | 400, parameter `batas=51` | Lulus |
| `POST /api/v1/barang` | 201, produk dibuat | 422, kategori tak dikenal | Lulus |
| `GET /api/v1/barang/{id}` | 200, detail ditemukan | 404, ID valid tetapi tak ditemukan | Lulus |
| `PATCH /api/v1/barang/{id}` | 200, produk pemilik diperbarui | 422, stok negatif | Lulus |
| `DELETE /api/v1/barang/{id}` | 204, produk pemilik dihapus | 404, objek tidak dimiliki | Lulus |
| `GET /api/v1/cuaca` | 200, data cuaca dan `no-store` | 503, Problem Details | Lulus melalui tiruan layanan |

Keluaran terminal asli:

- [`npm run test:run`](modul-09/bukti/test-run.txt): 32 tes lulus di 6 berkas. Cakupan Modul 9 mencakup 10 skenario lima endpoint barang, 4 skenario layanan cuaca tiruan, dan 2 skenario endpoint cuaca; tes proyek yang sudah ada juga berjalan.
- [`npx tsc --noEmit -p PemWeb/tsconfig.json`](modul-09/bukti/tsc.txt) dan [`npm run lint`](modul-09/bukti/lint.txt): berhasil.
- [Lint OpenAPI](modul-09/bukti/openapi-lint.txt): valid, 0 error dan 2 warning (`info.license` belum ditetapkan; rekomendasi Redocly meminta respons 4XX pada operasi cuaca yang memang hanya mengembalikan 200/503).
- [Uji mutasi ketika status validasi diubah sementara dari 422 menjadi 400](modul-09/bukti/mutasi-rentan.txt): dua tes menolak perubahan dengan hasil harapan 422. Kode dipulihkan, kemudian rangkaian akhir 32 tes kembali lulus.
- Koleksi yang diperbarui: [`docs/api/GudangKu.postman_collection.json`](../api/GudangKu.postman_collection.json). Atur `baseUrl`, `barangId`, dan cookie sesi sendiri di Postman; jangan memasukkan cookie ke repositori.

OpenAPI berada di [`docs/api/openapi.yaml`](../api/openapi.yaml), mengikuti lokasi spesifikasi Modul 8 pada repository ini.

## 5. Keputusan Teknis

Katalog hanya menyertakan produk tersedia dan menghilangkan `pemilikId`, sehingga hasil cache bersama tidak mencampur data inventori privat. Profil `hours` cocok untuk daftar produk yang berubah lebih jarang daripada suhu. `revalidateTag(..., "max")` mengikuti rekomendasi Next.js untuk katalog dan mempertahankan respons cepat dengan stale-while-revalidate; temperatur tetap no-store. Uji Route Handler memakai PostgreSQL `produk_test` dan data sintetis. `vi.stubGlobal` mengganti `fetch` untuk empat kondisi cuaca; `vi.mock` mengganti modul cuaca dan `next/cache` agar endpoint dapat diuji tanpa jaringan maupun runtime Next.js.

## 6. Kendala dan Penyelesaian

Koneksi jaringan dari proses aplikasi ke Open-Meteo tidak tersedia pada lingkungan verifikasi ini. Kegagalan tersebut memicu fallback `null` dan status 503 seperti yang dirancang. Jalur HTTP 200 diverifikasi dengan curl melalui server tiruan lokal yang mengirim bentuk JSON Open-Meteo; respons langsung dari penyedia publik belum terverifikasi di lingkungan ini. Pengamatan cache telah dijalankan pada `produk_test`, dan tiga screenshot antarmuka sudah disimpan.

## 7. Catatan Pemanfaatan AI

OpenAI Codex membantu membaca instruksi, memetakan kebutuhan ke struktur GudangKu, menulis integrasi cuaca/katalog, menambah spesifikasi OpenAPI dan koleksi Postman, menyusun tes, serta menyiapkan dokumen. Perintah verifikasi: `npm run test:run`, `npx tsc --noEmit -p PemWeb/tsconfig.json`, `npm run lint` dari `PemWeb/`, dan lint OpenAPI. Hasil dicatat di folder bukti. Semua tes API memakai `PemWeb/.env.test` dan skrip `tests/setup-env.ts` menolak konfigurasi yang tidak menunjuk `produk_test`; hasil mutation test diperiksa sebelum kode 422 dipulihkan.
