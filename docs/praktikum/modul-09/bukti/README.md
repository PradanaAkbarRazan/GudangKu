# Bukti manual Modul 9

Pengamatan waktu cache sudah dilakukan dan dicatat di Doktek. Tiga screenshot manual sudah tersimpan di folder ini. Langkah di bawah menjelaskan cara pengambilan ulang bila diperlukan. Server sebaiknya memakai `produk_test`, bukan database development.

Jika server uji belum berjalan, buka PowerShell di `C:\GudangKu\PemWeb` dan jalankan:

```powershell
$databaseLine = Select-String -Path .env.test -Pattern '^DATABASE_URL=' | Select-Object -First 1
$env:DATABASE_URL = $databaseLine.Line.Substring($databaseLine.Line.IndexOf('=') + 1).Trim('"')
if ($env:DATABASE_URL -notmatch '/produk_test(?:\?|$)') { throw 'DATABASE_URL bukan produk_test' }
$env:CUACA_API_URL = 'https://api.open-meteo.com/v1/forecast'
npm run dev -- --port 3001
```

Server uji memakai database sintetis. Halaman katalog dapat dibuka tanpa login.

Simpan hanya tiga screenshot berikut di folder ini:

1. `01-katalog-memuat.png`: tambahkan sementara jeda `await new Promise((resolve) => setTimeout(resolve, 3000));` di awal fungsi `KatalogPage` pada `PemWeb/app/katalog/page.tsx`. Reload `/katalog`, tangkap teks “Memuat katalog...” atau “Memuat informasi cuaca...”, lalu hapus baris jeda.
2. `02-katalog-cuaca-gagal.png`: hentikan server dengan Ctrl+C, atur `$env:CUACA_API_URL = 'https://api.open-meteo.invalid/v1/forecast'`, lalu jalankan kembali `npm run dev -- --port 3001`. Buka `/katalog`, lalu tangkap pesan bahwa cuaca tidak tersedia dan tabel katalog tetap terlihat.
3. `03-katalog-error.png`: untuk sementara tambahkan `throw new Error("uji error boundary")` di awal `KatalogPage` pada `PemWeb/app/katalog/page.tsx`, reload `/katalog`, tutup dev overlay jika muncul, tangkap error boundary dan tombol “Coba lagi”, lalu segera hapus baris sementara tersebut. Jangan commit kode uji ini.

Jangan simpan atau unggah `.env.local`, `.env.test`, kata sandi, atau cookie sesi. Setelah semua screenshot, pastikan baris jeda dan `throw new Error(...)` sudah dihapus.
