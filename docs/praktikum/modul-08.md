# Dokumen Teknis Modul 8 — RESTful API dengan Route Handlers

**Nama/NIM** : Pradana Akbar Razan / 105224005
**Repositori** : [GudangKu](https://github.com/PradanaAkbarRazan/GudangKu)
**Branch implementasi** : `praktikum/modul-08`
**Commit implementasi** : `fa68163`

## 1. Daftar Endpoint

API GudangKu menggunakan prefix `/api/v1` dan menangani data pada model `Produk` serta relasinya, `RiwayatStok`. Kebutuhan yang dirujuk di bawah ini mengikuti `docs/kebutuhan.md`.

| Metode | Path | Kebutuhan | Kode status yang mungkin |
|---|---|---|---|
| GET | `/api/v1/barang` | K-01 — Menampilkan daftar produk | `200`, `400`, `405*`, `500` |
| POST | `/api/v1/barang` | K-02 — Menambahkan produk | `201`, `400`, `405*`, `409`, `422`, `500` |
| GET | `/api/v1/barang/{id}` | K-03 — Menampilkan detail produk | `200`, `400`, `404`, `405*`, `500` |
| PATCH | `/api/v1/barang/{id}` | K-04 — Memperbarui data produk | `200`, `400`, `404`, `405*`, `409`, `422`, `500` |
| DELETE | `/api/v1/barang/{id}` | K-05 — Menghapus produk yang tidak memiliki riwayat stok | `204`, `400`, `404`, `405*`, `409`, `500` |
| GET | `/api/v1/barang/{id}/riwayat-stok` | K-06 — Menampilkan riwayat stok produk | `200`, `400`, `404`, `405*`, `500` |

Keterangan kode status:

- `200 OK`: permintaan berhasil dan menghasilkan data.
- `201 Created`: produk baru berhasil dibuat; respons menyertakan header `Location` menuju detail produk.
- `204 No Content`: produk berhasil dihapus dan respons tidak memiliki body.
- `400 Bad Request`: format body JSON, ID, atau parameter kueri tidak valid.
- `404 Not Found`: produk atau resource yang diminta tidak ditemukan.
- `409 Conflict`: nama/kode produk bertabrakan atau produk masih mempunyai relasi riwayat stok sehingga tidak boleh dihapus.
- `422 Unprocessable Content`: JSON dapat dibaca, tetapi nilainya tidak memenuhi aturan validasi Zod.
- `500 Internal Server Error`: terjadi kesalahan tak terduga ketika memproses permintaan.
- `405 Method Not Allowed`*: metode HTTP yang tidak diekspor oleh Route Handler ditolak oleh perilaku bawaan Next.js. Tanda bintang menunjukkan bahwa ini adalah respons fallback framework, bukan respons yang dibuat langsung oleh fungsi handler.

**Batas cakupan kebutuhan:** K-07 pada `docs/kebutuhan.md` adalah pencatatan transaksi stok masuk/keluar. Endpoint pada Modul 8 ini menyediakan pembacaan riwayat stok, tetapi belum menyediakan endpoint POST untuk membuat transaksi stok. Karena itu K-07 belum dicakup oleh enam operasi API di atas.

## 2. Implementasi Route Handler dan Validasi

### 2.1 Struktur berkas

Implementasi Route Handler berada di dalam `PemWeb/app/api/v1/`, terpisah dari halaman aplikasi.

```text
GudangKu/
├── redocly.yaml
├── PemWeb/
│   ├── app/
│   │   └── api/
│   │       └── v1/
│   │           └── barang/
│   │               ├── route.ts
│   │               └── [id]/
│   │                   ├── route.ts
│   │                   └── riwayat-stok/
│   │                       └── route.ts
│   └── lib/
│       ├── api/
│       │   └── problem.ts
│       └── skema.ts
└── docs/
    ├── api/
    │   └── openapi.yaml
    └── kebutuhan.md
```

`route.ts` pada folder `barang` mengekspor `GET` untuk daftar produk dan `POST` untuk membuat produk. `route.ts` pada folder `[id]` mengekspor `GET`, `PATCH`, dan `DELETE` untuk satu produk. Route Handler pada `riwayat-stok` mengekspor `GET` untuk membaca riwayat stok produk terkait.

### 2.2 Helper `lib/api/problem.ts`

Helper yang digunakan adalah:

1. `problem(status, title, extra)`: membentuk respons error dengan anggota `type: "about:blank"`, `title`, `status`, dan anggota tambahan bila ada. Header respons ditetapkan sebagai `Content-Type: application/problem+json`.
2. `galatValidasi(error)`: merapikan error Zod menggunakan `z.flattenError()` dan mengembalikan status `422 Unprocessable Content`, termasuk pesan umum dan rincian error per field.
3. `bacaJson(request)`: membaca body menggunakan `request.json()`. Jika body bukan JSON valid, helper mengembalikan respons `400 Bad Request` dengan format Problem Details.
4. `bacaId(params)`: menunggu `params` yang berbentuk Promise, memvalidasi nilai ID dengan skema CUID, lalu mengembalikan ID yang valid atau `null`.

Dengan helper tersebut, format respons error digunakan secara konsisten dan detail internal seperti stack trace atau pesan query Prisma tidak dikirimkan kepada klien.

### 2.3 Skema Zod

Skema API ditambahkan di `PemWeb/lib/skema.ts` tanpa mengganti skema formulir yang telah digunakan sebelumnya.

| Skema | Kegunaan dan aturan utama |
|---|---|
| `skemaProdukBaru` | Validasi body POST. `nama` berupa string yang di-trim dengan panjang 3–80 karakter; `kategori` salah satu dari `Sembako`, `Makanan`, `Minuman`, atau `Bahan Kue`; `stok` dan `stokMinimum` bilangan bulat 0–100.000; `satuan` salah satu dari `kg`, `liter`, `pcs`, atau `botol`; `tersedia` boolean dengan nilai default `false`. |
| `skemaProdukUbah` | Validasi body PATCH. Field yang dapat diubah dibuat opsional, tetapi minimal satu field harus dikirim. Body kosong `{}` ditolak. |
| `skemaKueriProduk` | Validasi query daftar produk: `halaman` bilangan bulat minimal 1 (default 1), `batas` bilangan bulat 1–50 (default 10), dan `kategori` opsional sesuai enum kategori. |
| `skemaId` | Memvalidasi ID produk sebagai CUID, sesuai tipe ID `String` pada model Prisma `Produk`. |

Untuk endpoint riwayat stok, parameter `halaman` dan `batas` juga divalidasi dengan aturan pagination yang sama: halaman minimal 1 dan batas 1–50.

### 2.4 Pemetaan validasi dan hasil ke kode status

- **400** digunakan ketika bentuk permintaan tidak dapat diproses, misalnya body bukan JSON valid, ID bukan CUID yang valid, atau parameter kueri di luar batas.
- **404** digunakan ketika ID valid tetapi produk tidak ditemukan. Pada PATCH dan DELETE, error Prisma `P2025` juga dipetakan ke `404`.
- **409** digunakan ketika terjadi konflik keadaan data. POST mengembalikan `409` jika nama produk sudah terdaftar atau terjadi konflik constraint unik. DELETE mengembalikan `409` jika produk masih memiliki riwayat stok; handler juga menangani konflik relasi Prisma `P2003`/`P2014`.
- **422** digunakan ketika body JSON berhasil dibaca, tetapi isinya tidak memenuhi skema. Contohnya kategori tidak dikenal atau PATCH dengan body kosong.
- **500** digunakan sebagai respons umum untuk kesalahan tak terduga pada proses database atau server.

## 3. Format Galat Problem Details

Semua contoh berikut menggunakan header `Content-Type: application/problem+json` dan format Problem Details.

### 3.1 Contoh 400 — ID tidak valid

Permintaan:

```http
GET /api/v1/barang/abc
```

Respons:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json
```

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "ID barang tidak valid."
}
```

### 3.2 Contoh 404 — Produk tidak ditemukan

Permintaan:

```http
GET /api/v1/barang/cmwyqsvqo0000sgtzg39jbyg0
```

ID tersebut merupakan produk uji yang telah dihapus setelah pengujian DELETE.

Respons:

```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json
```

```json
{
  "type": "about:blank",
  "title": "Not Found",
  "status": 404,
  "detail": "Barang tidak ditemukan."
}
```

### 3.3 Contoh 409 — Produk masih memiliki riwayat stok

Permintaan:

```http
DELETE /api/v1/barang/cmvusulis0000egtzpkdyqpeq
```

Respons:

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json
```

```json
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "Barang tidak dapat dihapus karena masih memiliki riwayat stok."
}
```

### 3.4 Contoh 422 — Kategori tidak dikenal

Permintaan POST berisi JSON valid, tetapi kategori `Elektronik` tidak termasuk enum kategori yang diizinkan.

Respons:

```http
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
```

```json
{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "Data tidak lolos validasi.",
  "errors": {
    "kategori": [
      "Kategori barang tidak dikenal."
    ]
  }
}
```

## 4. Spesifikasi OpenAPI

Spesifikasi API disimpan pada `docs/api/openapi.yaml` dengan OpenAPI `3.1.0`. Dokumen mendefinisikan enam operasi pada resource barang dan riwayat stok, parameter path dan kueri, skema request/response, serta komponen respons Problem Details.

- Berkas: [`docs/api/openapi.yaml`](../api/openapi.yaml)
- Tautan repositori: [openapi.yaml pada branch praktikum/modul-08](https://github.com/PradanaAkbarRazan/GudangKu/blob/praktikum/modul-08/docs/api/openapi.yaml)
- Hasil dokumentasi HTML: `docs/api/index.html` (dibangkitkan secara lokal dari berkas YAML).

Perintah validasi yang dijalankan dari root repository:

```powershell
npx @redocly/cli lint docs/api/openapi.yaml
```

File konfigurasi pada root repository: `redocly.yaml`, berisi:

```yaml
extends:
  - recommended

rules:
  no-server-example.com: off
```

Hasil lint setelah konfigurasi tersebut dibuat dan lint dijalankan ulang:

```text
validating docs\api\openapi.yaml...
[1] docs\api\openapi.yaml:3:1 at #/info
Info object should contain `license` field.
Warning was generated by the info-license rule.

docs\api\openapi.yaml: validated in 133ms

Woohoo! Your API description is valid.
You have 1 warning.
```

**Interpretasi hasil:** validasi menghasilkan 0 error dan 1 warning. Warning `info-license` muncul karena informasi lisensi belum ditentukan. Lisensi tidak ditambahkan secara sembarang karena belum ada keputusan lisensi proyek. Modul memperbolehkan warning tersisa apabila alasannya dicatat dalam Dokumen Teknis.

Dokumentasi HTML dibuat dengan perintah:

```powershell
npx @redocly/cli build-docs docs/api/openapi.yaml -o docs/api/index.html
```

Berkas `docs/api/index.html` berhasil dibuka di browser dan seluruh enam operasi API terlihat pada dokumentasi.

### Selisih dan perbaikan selama validasi

1. Pada lint pertama, Redocly melaporkan enam error `security-defined` karena spesifikasi belum mendefinisikan keamanan pada operasi. Karena API praktikum ini belum menerapkan autentikasi, ditambahkan `security: []` pada level root untuk menyatakan tidak ada persyaratan autentikasi.
2. Saat perbaikan dilakukan, bagian header YAML sempat tertulis dua kali dan menyebabkan `duplicated mapping key`. Bagian header yang terduplikasi dihapus; header utama dipertahankan satu kali.
3. Setelah perbaikan, lint berhasil tanpa error. Satu warning lisensi tetap dicatat seperti dijelaskan di atas.
4. Pada pemeriksaan awal, `redocly.yaml` belum dibuat. Setelah file tersebut dibuat di root repository dengan konfigurasi `recommended` dan lint dijalankan ulang, OpenAPI tetap valid dengan 0 error.
5. Perilaku `405 Method Not Allowed` untuk metode yang tidak diekspor merupakan fallback bawaan Next.js, bukan respons yang dibuat oleh fungsi handler. Perilaku ini kemudian diuji dengan mengirim PUT ke endpoint barang dan menghasilkan 405. Karena PUT bukan operasi yang didukung, 405 tidak ditambahkan sebagai respons suatu operasi PUT di OpenAPI; enam operasi yang didukung tetap didokumentasikan.

## 5. Hasil Pengujian Manual

Pengujian dilakukan pada server lokal `http://127.0.0.1:3000` menggunakan `curl.exe` dari PowerShell. Setelah pengujian Checkpoint 3 dilengkapi, terdapat **20 skenario uji unik; 20 lulus dan 0 gagal**, sehingga persentase kelulusan adalah:

\[
\frac{20}{20} \times 100\% = 100\%
\]

| No. | Permintaan | Status harapan | Status aktual | Hasil |
|---:|---|---:|---:|---|
| 1 | `GET /api/v1/barang` | 200 | 200 | Lulus |
| 2 | `GET /api/v1/barang?batas=2` | 200 | 200 | Lulus |
| 3 | `GET /api/v1/barang?batas=500` | 400 | 400 | Lulus |
| 4 | `GET /api/v1/barang?kategori=Minuman` | 200 | 200 | Lulus |
| 5 | `GET /api/v1/barang/cmvusulis0000egtzpkdyqpeq` | 200 | 200 | Lulus |
| 6 | `GET /api/v1/barang/abc` | 400 | 400 | Lulus |
| 7 | `GET /api/v1/barang/cmvwwkmkw00047ctzzfmqx0wg/riwayat-stok` | 200 | 200 | Lulus |
| 8 | `GET /api/v1/barang/cmvwwkmkw00047ctzzfmqx0wg/riwayat-stok?batas=2` | 200 | 200 | Lulus |
| 9 | `GET /api/v1/barang/abc/riwayat-stok` | 400 | 400 | Lulus |
| 10 | `GET /api/v1/barang/cmvusulis0000egtzpkdyqpeq/riwayat-stok` | 200 | 200 | Lulus |
| 11 | `DELETE /api/v1/barang/cmvusulis0000egtzpkdyqpeq` (produk masih memiliki riwayat) | 409 | 409 | Lulus |
| 12 | `POST /api/v1/barang` dengan body produk valid (`Uji API Modul 8`) | 201 | 201 | Lulus |
| 13 | `PATCH /api/v1/barang/cmwyqsvqo0000sgtzg39jbyg0` dengan body `{"stok":15}` | 200 | 200 | Lulus |
| 14 | `DELETE /api/v1/barang/cmwyqsvqo0000sgtzg39jbyg0` (produk uji tanpa riwayat) | 204 | 204 | Lulus |
| 15 | `GET /api/v1/barang/cmwyqsvqo0000sgtzg39jbyg0` setelah dihapus | 404 | 404 | Lulus |
| 16 | `POST /api/v1/barang` dengan kategori `Elektronik` | 422 | 422 | Lulus |
| 17 | `PATCH /api/v1/barang/cmvusulis0000egtzpkdyqpeq` dengan body `{}` | 422 | 422 | Lulus |
| 18 | `POST /api/v1/barang` dengan nama duplikat `Beras Premium` | 409 | 409 | Lulus |
| 19 | `DELETE /api/v1/barang/cmwyqsvqo0000sgtzg39jbyg0` setelah produk uji sebelumnya sudah dihapus | 404 | 404 | Lulus |
| 20 | `PUT /api/v1/barang/cmvusulis0000egtzpkdyqpeq` (metode tidak didukung) | 405 | 405 | Lulus |

### Ringkasan bukti keluaran curl

Contoh hasil pengujian yang diperoleh dari terminal:

**Pagination di luar batas:**

```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json
```

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "Parameter kueri tidak valid.",
  "errors": {
    "batas": ["Too big: expected number to be <=50"]
  }
}
```

**Pembuatan produk uji:**

```http
HTTP/1.1 201 Created
Content-Type: application/json
Location: /api/v1/barang/cmwyqsvqo0000sgtzg39jbyg0
```

Produk uji memperoleh kode `PRD006`, lalu stoknya diubah dari 12 menjadi 15 melalui PATCH. Produk uji tersebut kemudian berhasil dihapus dengan `204 No Content`; GET setelah penghapusan mengembalikan `404 Not Found`. Dengan demikian, data uji yang dibuat untuk POST/PATCH/DELETE sudah dibersihkan.

### Pengujian grafis dengan Thunder Client

Enam kasus diulang melalui koleksi Thunder Client bernama `GudangKu Modul 8`. Setiap request diberi assertion pada tab **Tests** dengan pilihan `ResponseCode` dan operator `equal`, lalu dijalankan ulang. Keenam assertion menunjukkan hasil **Pass**.

| No. | Request pada Thunder Client | Assertion | Hasil aktual | Hasil |
|---:|---|---|---:|---|
| 1 | GET Daftar Barang (`/api/v1/barang?batas=2`) | `ResponseCode equal 200` | 200 | Pass |
| 2 | GET Detail Barang (`/api/v1/barang/cmvusulis0000egtzpkdyqpeq`) | `ResponseCode equal 200` | 200 | Pass |
| 3 | GET ID Tidak Valid (`/api/v1/barang/abc`) | `ResponseCode equal 400` | 400 | Pass |
| 4 | GET Riwayat Stok (`/api/v1/barang/cmvusulis0000egtzpkdyqpeq/riwayat-stok`) | `ResponseCode equal 200` | 200 | Pass |
| 5 | DELETE Barang Berelasi (`/api/v1/barang/cmvusulis0000egtzpkdyqpeq`) | `ResponseCode equal 409` | 409 | Pass |
| 6 | PATCH Body Kosong (`/api/v1/barang/cmvusulis0000egtzpkdyqpeq`, body `{}`) | `ResponseCode equal 422` | 422 | Pass |

**Ringkasan pengujian:** 20/20 skenario `curl.exe` lulus (100%) dan 6/6 pengujian grafis Thunder Client lulus (100%). Pengujian DELETE pada produk berelasi dan PATCH dengan body kosong tidak mengubah data karena keduanya ditolak oleh handler.

## 6. Keputusan Teknis dan Kendala

### 6.1 Pemilihan 400 dan 422

Status `400 Bad Request` digunakan untuk permintaan yang secara bentuk tidak dapat diproses, seperti JSON yang rusak, ID dengan format bukan CUID, atau parameter pagination yang tidak memenuhi aturan. Status `422 Unprocessable Content` digunakan ketika body sudah berhasil dibaca sebagai JSON, tetapi nilai di dalamnya tidak sesuai aturan bisnis/validasi, misalnya kategori `Elektronik` atau PATCH dengan body kosong. Pemisahan ini membuat klien dapat membedakan kesalahan format permintaan dan kesalahan isi data.

### 6.2 Status 409 pada DELETE

Model `Produk` memiliki relasi ke `RiwayatStok`, dengan kebijakan relasi `onDelete: Restrict`. Riwayat stok perlu dipertahankan sebagai catatan pergerakan stok. Karena itu handler menghitung jumlah riwayat sebelum menghapus produk. Jika masih ada riwayat, API mengembalikan `409 Conflict` dan tidak menghapus produk. Pengujian pada Beras Premium membuktikan bahwa produk dengan dua catatan riwayat ditolak untuk dihapus. Produk uji tanpa relasi berhasil dihapus dengan `204 No Content`.

### 6.3 Batas maksimum pagination

Parameter `batas` memiliki nilai default 10 dan dibatasi maksimum 50. Batas tersebut mencegah satu permintaan meminta terlalu banyak data sekaligus, mengurangi beban query database, serta membuat ukuran respons lebih terkendali. Nilai di atas 50 dikembalikan sebagai `400 Bad Request`.

### 6.4 Validasi ID dan parameter Next.js

ID pada model Prisma `Produk` bertipe `String` dan dibangkitkan sebagai CUID, sehingga skema path menggunakan `z.cuid()` dan bukan bilangan bulat. Pada Next.js, `params` diterima sebagai Promise dan harus di-`await` sebelum nilai `id` divalidasi dan digunakan pada query Prisma. Validasi dilakukan sebelum query agar nilai path yang tidak sah tidak diteruskan ke database.

### 6.5 Kendala selama pengujian

- Pengiriman JSON langsung dengan tanda kutip PowerShell pada percobaan awal menghasilkan masalah parsing argumen `curl.exe`. Pengujian POST dan PATCH kemudian dijalankan dengan body JSON yang dibuat melalui `ConvertTo-Json`, disimpan sementara ke file, dan dikirim menggunakan `--data-binary`.
- Validasi Redocly awal menemukan aturan `security-defined`; masalah diselesaikan dengan `security: []` karena API belum menggunakan autentikasi.
- Warning lisensi masih ada karena lisensi proyek belum ditetapkan.
- Enam pengujian grafis melalui Thunder Client sudah dijalankan dengan assertion `ResponseCode` dan seluruhnya berstatus Pass. Pengujian kegagalan server (`500`) tidak dipicu karena tidak ada kegagalan internal yang sengaja dibuat. Metode tidak didukung (`405`) diuji melalui PUT dan menghasilkan status yang diharapkan.

## 7. Catatan Pemanfaatan AI

**Alat:** ChatGPT (OpenAI).

**Bagian yang dibantu:**

1. Menyusun rancangan skema Zod API dan helper `lib/api/problem.ts`.
2. Membantu penulisan Route Handler untuk daftar/tambah produk, detail produk, pembaruan/penghapusan produk, dan pembacaan relasi riwayat stok.
3. Membantu menyusun spesifikasi OpenAPI 3.1 serta menafsirkan pesan lint Redocly.
4. Menyusun skenario pengujian `curl.exe`, membantu mengidentifikasi masalah quoting PowerShell, dan merangkum hasil pengujian.
5. Membantu menyusun skenario pengujian grafis Thunder Client dan assertion `ResponseCode`; seluruh enam assertion dijalankan oleh mahasiswa dan hasilnya Pass.
6. Membantu menyusun draf Dokumen Teknis Modul 8 berdasarkan implementasi dan hasil pengujian yang dijalankan.

**Perintah verifikasi utama yang dijalankan secara lokal:**

```powershell
npx tsc --noEmit
npm run lint
npx @redocly/cli lint docs/api/openapi.yaml
npx @redocly/cli build-docs docs/api/openapi.yaml -o docs/api/index.html
```

Pengujian endpoint dilakukan menggunakan `curl.exe -i` terhadap server pengembangan lokal dan Thunder Client. Hasil HTTP diperiksa dari status, header `Content-Type`, body respons, serta assertion status pada Thunder Client. Pembuatan commit dan push dilakukan sendiri oleh pemilik repository; AI tidak melakukan commit, push, merge, atau perubahan langsung pada repository GitHub.

**Batas penggunaan AI:** saran kode dan dokumentasi dari AI diperiksa melalui TypeScript, ESLint, Redocly CLI, serta pengujian API lokal. Pengujian dan keputusan untuk menyimpan commit/push dilakukan oleh mahasiswa.
