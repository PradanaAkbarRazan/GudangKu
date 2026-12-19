# Tugas 3 KKS — Keamanan Jaringan/Data dan Respons Insiden

**Produk:** GudangKu v0.3 · **Penanda rilis yang diminta:** `sec-0.3` (buat manual setelah verifikasi) · **Lingkungan:** lab Compose terisolasi dan data sintetis.

> Status dokumen: hasil yang sudah diuji ditautkan ke bukti aktual; baseline sebelum perubahan dan keterbatasan yang belum diuji ditandai apa adanya. Konfigurasi saja tidak dianggap sebagai bukti runtime.

## A. Kontrol jaringan, TLS, data, dan pemulihan

### A1. Jaringan dan TLS

`security/lab/compose.yaml` hanya memublikasikan TCP 80/443 dari reverse proxy Caddy. Next.js (3000), PostgreSQL (5432), dan penerima log (8080) tidak memiliki `ports`. Database dan observability memakai jaringan Compose `internal: true`; hanya aplikasi yang bergabung ke jaringan aplikasi, DB, dan observability. Caddy mengalihkan HTTP ke HTTPS, menambahkan HSTS, dan membatasi TLS ke 1.2/1.3. Sertifikat CA internal hanya untuk demonstrasi lokal.

| Uji | Hasil sebelum perubahan | Hasil setelah perubahan |
|---|---|---|
| Port terbuka dari perangkat lain di Wi-Fi: 3000 dan 5432 | **BELUM DIUKUR**; audit kode tidak menemukan aturan firewall/deployment yang dapat membuktikan batas jaringan. | **LULUS dari klien Wi-Fi**: Android Nmap 7.993 melaporkan 80/443 `open`, 3000/5432 `filtered` pada IP aktif `10.85.83.71`. Output aktual: `security/evidence/nmap-phone-final.txt`. Scan Docker bridge lokal sebelumnya melihat PostgreSQL 5432 `open`; listener host masih ada, sehingga akses lokal/bridge menjadi risiko residual dan tidak diklaim tertutup. |
| TLS 1.2 dan 1.3 | Belum ada konfigurasi TLS/reverse proxy dalam repository sebelum tugas ini. | Handshake OpenSSL aktual untuk TLS 1.2/1.3 berhasil; Nmap NSE menampilkan TLS 1.3 dengan cipher grade A. Caddy membatasi protokol ke TLS 1.2/1.3. Probe TLS 1.1 dari OpenSSL berhenti di sisi klien (`no protocols available`), jadi bukti penolakan TLS 1.1 berasal dari kebijakan konfigurasi Caddy, bukan handshake negatif yang teramati. Output: `security/evidence/tls-actual.txt` dan `security/evidence/nmap-phone-final.txt`. |
| Header HTTPS/HSTS | Belum ada edge HTTPS pada konfigurasi repository. | **TERVERIFIKASI**: HTTP 301 ke HTTPS; respons HTTPS memiliki `Strict-Transport-Security`, `X-Content-Type-Options`, dan redirect aplikasi ke `/masuk`. Output: `security/evidence/tls-actual.txt`. |

### A2. Secrets dan klasifikasi data

Rahasia lab dihasilkan acak oleh `security/lab/init.mjs` dan disimpan di `.lab/kks-security.env`; `.lab/` diabaikan Git. File `.env` aplikasi juga diabaikan. Setelah `git fetch --all --tags`, Gitleaks memindai **30 commit / sekitar 4,45 MB** dan melaporkan **no leaks found**. Output terminal redacted: `security/evidence/gitleaks-console.txt`; report: `security/evidence/gitleaks-full-history.json`. Hasil ini berlaku untuk refs yang tersedia pada clone saat pemindaian. Jika pemindaian berikutnya menemukan rahasia: hentikan demo, cabut/rotasi rahasia terlebih dahulu, lalu bersihkan riwayat bersama pengelola repository. Perintah dan berkas bukti ada pada [`security/evidence/README.md`](evidence/README.md).

| Data | Kelas | Perlindungan dan lokasi |
|---|---|---|
| Password login | Rahasia terbatas | Hash Argon2id/Better Auth di DB; tidak dicatat log. |
| Token sesi, token akses/refresh, secret autentikasi | Rahasia terbatas | DB/variabel rahasia lokal; tidak pernah ditulis ke log atau bukti. |
| Nama/email akun | Rahasia internal | Hanya diperlukan aplikasi; tidak dicatat pada security event. |
| Stok, harga/kategori, riwayat stok | Internal | Akses aplikasi/DB; backup dienkripsi. Data demo sintetis. |
| Katalog barang yang dipublikasikan | Publik | Field pemilik tidak disajikan ke publik. |
| Security log | Internal | Jenis event, waktu UTC, rute, alasan/status terbatas; append-write pada volume lab, tidak dijamin immutable, tidak menyimpan body, kredensial, email, IP, atau ID objek. |
| Dump PostgreSQL | Rahasia terbatas | AES-256-GCM; file di `.lab/backups/` dan diabaikan Git. Kunci lokal tidak dicetak. |

### A3. Uji backup dan pemulihan

`security/lab/backup-restore.mjs` membuat dump dari **hanya** `produk_test` pada Compose lab, mengenkripsi dump, memulihkannya ke DB baru dengan nama `restore_test_<angka>`, memeriksa tabel publik, dan merekam waktu aktual. Skrip tidak menerima nama target dari pengguna. Jangan arahkan ke development/production. Kunci lab disimpan di `.lab/` dekat berkas backup; pemisahan kunci dan backup ke lokasi terpisah wajib untuk penggunaan nyata.

| Ukuran pemulihan | Target | Hasil aktual |
|---|---:|---|
| RTO | ≤ 5 menit dari alert pertama sampai DB pulih dan terverifikasi | Uji awal: `2026-12-19T17:30:31.333Z`–`17:37:39.731Z`, **7 menit 8,398 detik (target terlewat)**. Uji ulang berbantuan skrip: alert `20:02:56.686Z`, restore terverifikasi `20:03:02.242Z`, **5,556 detik (target tercapai)**. Bukti uji ulang: `security/evidence/rto-simulasi-ulang-2026-12-19T20-03-02.586Z.txt`. Hasil otomatisasi lab ini tidak menggantikan pengukuran respons manual saat insiden nyata. |
| RPO | ≤ 24 jam | Simulasi tidak melakukan mutasi stok; snapshot dibuat `2026-12-19T17:37:35.847Z` dan target berisi 3 produk serta 4 riwayat. Target operasional berkala **belum terbukti** karena belum ada jadwal backup. |
| Integritas restore | 7 tabel, ≥3 produk dan ≥4 riwayat sintetis | **BERHASIL**; terverifikasi 7 tabel, 3 produk, dan 4 riwayat di `restore_test_1797701856697`. |

### A4. Risiko prioritas sebelum/sesudah

Skala: kemungkinan (K) × dampak (D), masing-masing 1–3. Nilai **sebelum** merekam kondisi repository sebelum perubahan tugas ini; nilai **sesudah** adalah penilaian kontrol yang dirancang dan harus disahkan dengan bukti uji di kolom status.

| Prioritas/risiko | Sebelum K×D | Kontrol sesudah | Sesudah K×D | Bukti / status |
|---|---:|---|---:|---|
| P1 — Port aplikasi/DB terpapar jaringan | 3×3=9 | Compose tidak memublikasikan 3000/5432; DB lab hanya pada jaringan internal; firewall host membatasi akses Wi-Fi; edge hanya 80/443. Host Windows masih memiliki PostgreSQL pada `0.0.0.0:5432`, sehingga akses lokal/bridge tetap perlu dibatasi. | 2×3=6* | Scan Android pada Wi-Fi aktif: 80/443 `open`, 3000/5432 `filtered`, `nmap-phone-final.txt`. Scan Docker bridge lokal melihat 5432 `open`, `nmap-container-sesudah.txt`; residual lokal tercatat. |
| P2 — Trafik aplikasi tanpa TLS/protokol lama | 3×2=6 | HTTPS di Caddy, HTTP redirect, TLS minimum 1.2, HSTS. | 1×2=2* | TLS 1.2/1.3 sukses dan redirect/HSTS terverifikasi. TLS 1.1 dibatasi konfigurasi Caddy; probe negatif tidak konklusif karena klien OpenSSL tidak mendukung protokol itu. |
| P3 — Rahasia masuk repository/riwayat | 2×3=6 | Rahasia lab di file ignored; pemeriksaan riwayat penuh diperlukan. | 1×3=3* | Gitleaks: **no leaks found**, 30 commit/4,45 MB setelah fetch refs yang tersedia. |
| P4 — Data hilang/tidak dapat dipulihkan | 3×3=9 | Backup terenkripsi dan restore terukur ke DB disposable. Tidak ada jadwal/off-site otomatis. | 2×3=6* | Restore berhasil: 7 tabel, 3 produk, 4 riwayat. RTO uji awal terlewat, uji ulang otomatis 5,556 detik; respons manual dan jadwal RPO masih residual. |
| P5 — Insiden tidak terlihat/tidak bisa ditriase | 3×2=6 | Log JSON terpusat, aturan tiga deteksi, metadata aman, playbook/timeline. | 1×2=2* | Tiga trigger terpusat terbukti; triase/recovery masih berjalan. |

`*` Skor sesudah adalah estimasi desain, bukan hasil pengukuran. Setelah semua uji, revisi sesuai output nyata; risiko residual terbesar adalah tidak adanya backup otomatis off-site, monitoring berkelanjutan, dan CA TLS publik.

## B. Deteksi, analisis alert, dan respons

### B1. Logging terpusat dan sinkronisasi waktu

`PemWeb/lib/log-keamanan.ts` menghasilkan JSON UTC dan mengirim event yang dibatasi ke collector internal. Collector menambahkan waktu penerimaan UTC dan menulis NDJSON ke volume `.lab/security-logs/`. Simpan hanya metadata terkontrol: rute, kelas event, status, alasan generik. Password, token, email, isi request, IP, session ID, dan ID barang dilarang. Event uji tersimpan di `security/evidence/log-events.ndjson`; parsing NDJSON berhasil dengan hitungan 5 login gagal, 5 akses ditolak, 3 input ditolak, dan 3 alert. Sinkronisasi waktu **BERHASIL** setelah laptop pindah ke hotspot: `Leap Indicator: 0`, Stratum 5, sumber `time.windows.com`, terakhir berhasil `20/12/2026 02:38:58`. Output status: `security/evidence/waktu-host.txt`; diagnosis sebelum berhasil ada di `security/evidence/waktu-host-diagnosis.txt`.

### B2. Aturan deteksi dan triase

| ID | Event / kondisi | Ambang | Tindakan awal |
|---|---|---:|---|
| DET-01 | Login gagal | ≥5 dalam 5 menit | Periksa lonjakan percobaan; jangan blokir akun otomatis. |
| DET-02 | Akses endpoint tertolak (`401/403/404` ownership) | ≥5 dalam 1 menit | Periksa rute dan korelasi waktu; verifikasi apakah pengujian sah. |
| DET-03 | Input API ditolak oleh validasi | ≥3 dalam 1 menit | Periksa pola request di log aplikasi tanpa merekam payload. |

Collector memberi label awal `perlu_triase`; label ini bukan kesimpulan TP/FP. Pada simulasi aktual, ketiga event berasal dari skrip uji yang sengaja memicu aturan. Statusnya true positive untuk deteksi skenario uji, bukan bukti serangan dari pihak luar. Belum ada false positive yang teramati; trafik benign belum diuji. Bukti alert terminal tersimpan di `security/evidence/alerts-simulasi.txt`; periksa event NDJSON sebelum menutup triase.

| Alert | Klasifikasi akhir | Bukti event/waktu/ambang | Alasan | Penyetelan |
|---|---|---|---|---|
| DET-01 | TP — skenario sintetis | 5 `login_gagal`/5 menit; alert `2026-12-19T17:30:31.333Z` | Skrip demonstrasi mengirim 5 login gagal; respons HTTP 403. | Ambang tercapai tepat 5; uji benign masih perlu. |
| DET-02 | TP — skenario sintetis | 5 `akses_ditolak`/1 menit; alert `2026-12-19T17:30:31.404Z` | Skrip meminta endpoint tanpa sesi; kelima respons HTTP 401. | Ambang tercapai tepat 5; uji benign masih perlu. |
| DET-03 | TP — skenario sintetis | 3 `input_ditolak`/1 menit; alert `2026-12-19T17:30:31.432Z` | Skrip mengirim kueri invalid; ketiga respons HTTP 400. | Ambang tercapai tepat 3; uji benign masih perlu. |
| False positive | Tidak ditemukan dalam simulasi terkendali ini | NDJSON berisi 13 event uji dan hanya 3 alert sesuai ambang. | Semua request berasal dari skrip simulasi yang disetujui; tidak ada trafik benign yang diuji. | Belum ada dasar untuk mengubah ambang; noise operasional masih perlu dipantau. |

### B3. Playbook dan tabletop

Rincian peran, decision point, containment, pemulihan, target RTO/RPO, dan form evaluasi ada di [playbook](playbook-insiden.md). Skenario demonstrasi: percobaan login sintetis berulang memicu DET-01; verifikasi event pada log terpusat; triase severity; isolasi hanya jika ada indikasi penyalahgunaan nyata; validasi login normal dan data; evaluasi RTO/RPO serta tindakan perbaikan.

### B4. Checklist demonstrasi dan bukti

1. Network/TLS: Nmap dari perangkat klien lain, redirect/HSTS, TLS 1.2/1.3 sukses; uji TLS 1.1 hanya diklaim sebagai penolakan jika klien memang mampu menawarkan protokol tersebut.
2. Data/secrets: klasifikasi tabel di atas, dump terenkripsi, restore terukur; Gitleaks 30 commit/4,45 MB menghasilkan no leaks found.
3. Security events: jalankan `simulasi-insiden.mjs`, tunjukkan tiga alert dan event NDJSON, lalu isi TP/FP berdasar bukti. Jangan mengarang false positive; jika seluruh alert benar, dokumentasikan hasil itu dan satu kandidat benign/noise yang diuji terpisah.
4. Playbook: tunjukkan timeline tabletop, keputusan, waktu pemulihan, dan AAR.

**Status penanda `sec-0.3`: belum dibuat.** Buat tag secara manual setelah hasil pengujian dan bukti sudah lengkap. Hash commit/tag ditambahkan pada teks pengumpulan setelah Git dikelola manual.

## Catatan risiko residual

Lab ini tidak menyediakan firewall host otomatis, sertifikat publik, rotasi secret terjadwal, backup off-site/berjadwal, retensi/rotasi log produksi, atau layanan SIEM high availability. Collector lokal dan volume Compose merupakan bukti praktikum, bukan desain deployment produksi.
