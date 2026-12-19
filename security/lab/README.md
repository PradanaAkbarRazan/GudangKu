# Lab KKS terisolasi

Lab ini memakai PostgreSQL `produk_test` baru di volume Compose tersendiri. Tidak memasang port host untuk aplikasi, PostgreSQL, atau penerima log. Hanya Caddy yang membuka TCP 80/443; jaringan database dan observability berstatus internal. Jangan arahkan lab ke data development/production.

## Menjalankan

1. Jalankan Docker Desktop.
2. Dari PowerShell di root repo: `node security/lab/init.mjs` lalu `docker compose --env-file .lab/kks-security.env -f security/lab/compose.yaml up -d --build`.
3. Pastikan `docker compose --env-file .lab/kks-security.env -f security/lab/compose.yaml ps` menunjukkan layanan berjalan. App menjalankan migrasi dan seed tiga produk serta empat riwayat stok sintetis ke DB uji volume Compose ini.
4. Ulangi simulasi: `docker compose --env-file .lab/kks-security.env -f security/lab/compose.yaml exec app node scripts/simulasi-insiden.mjs`.
5. Baca bukti log/alert: `docker compose --env-file .lab/kks-security.env -f security/lab/compose.yaml logs --no-color security-log`.
6. Untuk menghentikan: `docker compose --env-file .lab/kks-security.env -f security/lab/compose.yaml down`. Jangan gunakan `-v` bila ingin mempertahankan DB uji dan CA untuk demonstrasi.

Rahasia dibuat acak dan disimpan di `.lab/kks-security.env` (diabaikan Git). Nilainya tidak perlu dibagikan atau dimasukkan ke dokumen.

Pemeriksaan seluruh riwayat lokal (semua refs yang sudah ada di clone) dapat dijalankan dengan `powershell -ExecutionPolicy Bypass -File security/lab/Test-GitSecrets.ps1`. Script menyimpan output redacted dan report JSON ke `security/evidence/`; exit code 1 berarti ada temuan untuk ditriase, bukan otomatis berarti secret aktif. Sebelum menilai full history, pastikan semua branch/tag remote sudah di-fetch oleh pemilik repo.

Firewall host: Compose memublikasikan hanya 80/443 dan mengisolasi jaringan DB/log. Untuk host Windows, jalankan `security/lab/Set-LabFirewall.ps1` pada PowerShell **Run as Administrator** bila firewall host belum menolak port masuk yang tidak diperlukan. Aturan bernama itu hanya mengizinkan 80/443 pada profil Private dan menolak 3000/5432 pada semua profil. Hapus kedua aturan bernama `GudangKu KKS - ...` dengan `Remove-NetFirewallRule` bila perlu membatalkan konfigurasi. Verifikasi dari perangkat lain di Wi-Fi yang sama; scan dari mesin lab sendiri tidak menguji firewall inbound dengan benar.

Uji redirect, header HTTPS, dan negosiasi TLS dapat diringkas dengan satu perintah PowerShell dari root repository: `powershell -ExecutionPolicy Bypass -File security/lab/Test-LabTls.ps1 -Target 192.168.90.10`. Ganti target dengan IPv4 mesin lab. Output mentah disimpan ke `security/evidence/tls-actual.txt`. TLS 1.2/1.3 harus berhasil. Periksa `protocols tls1.2 tls1.3` di Caddyfile sebagai bukti kebijakan minimum; jika klien OpenSSL melaporkan `no protocols available` saat mencoba TLS 1.1, klien tak dapat mengirim uji dan itu bukan bukti handshake ditolak server. Perintah memakai container Docker; hasilnya tidak menggantikan scan Nmap dari perangkat lain.

## Backup terenkripsi dan restore

Implementasi perintah restore disediakan pada `backup-restore.mjs`. Jalankan `node security/lab/backup-restore.mjs` setelah stack sehat. Skrip menolak target selain database lab, membuat dump PostgreSQL, mengenkripsinya dengan AES-256-GCM memakai kunci lab, lalu membuat database pemulihan unik dan memverifikasi tabel Prisma serta produk/riwayat sintetis. Keluaran dan waktu aktual ditulis ke `.lab/evidence/restore-*.txt`; jangan salin file rahasia.

Untuk mengulang simulasi lengkap dan mengukur RTO dari alert DET-01 sampai restore terverifikasi, jalankan `node security/lab/simulasi-rto-ulang.mjs`. Skrip memulai Compose lab, menunggu app/collector siap, mereset hanya penghitung deteksi sementara (log persistent tetap utuh), menjalankan skenario sintetis, membaca alert dari NDJSON collector, lalu memulihkan hanya `produk_test` ke database unik. Bukti ditulis ke `security/evidence/rto-simulasi-ulang-*.txt`; hasil awal yang melewati target tetap dipertahankan untuk perbandingan.

## Batas lab

Caddy memakai CA internal untuk demonstrasi TLS, bukan sertifikat publik. Caddyfile membatasi TLS ke 1.2/1.3; bila klien tidak mendukung TLS 1.1, probe negatifnya tidak membuktikan penolakan server. Buka `https://localhost` dan terima peringatan sertifikat hanya di lab lokal bila root CA belum dipercaya. Jangan gunakan konfigurasi ini sebagai deployment publik tanpa domain, sertifikat CA publik, secrets manager, backup off-host, firewall host, serta monitoring operasional.
