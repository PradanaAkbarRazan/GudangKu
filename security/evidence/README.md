# Bukti tugas 3 KKS

Taruh output asli (tanpa rahasia/data akun) di sini. Jangan menyalin output contoh atau mengisi hasil yang belum dijalankan.

## Bukti terminal yang harus dikumpulkan

Jalankan dari perangkat klien lain pada Wi-Fi yang sama (misalnya ponsel Android dengan Nmap), ganti `IP_KOMPUTER_LAB` dengan alamat Wi-Fi mesin yang menjalankan Compose. Jangan scan dari laptop lab itu sendiri: hasilnya tidak membuktikan firewall inbound. Hasil terkini ada di `nmap-phone-final.txt` (80/443 open; 3000/5432 filtered; TLS 1.3 cipher grade A). Scan awal pada alamat lama tersimpan di `nmap-phone-sesudah.txt`.

```powershell
nmap -Pn -sT -p 80,443,3000,5432 IP_KOMPUTER_LAB | Tee-Object security/evidence/nmap-sesudah.txt
```

80/443 dapat terbuka; 3000/5432 harus `closed` atau `filtered`. Jangan scan jaringan di luar milik/izin Anda.

Jika scan mendapati 3000/5432 terbuka, periksa listener dan firewall host. Jalankan `security/lab/Set-LabFirewall.ps1` dari PowerShell **Run as Administrator**, lalu ulangi scan:

```powershell
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction | Tee-Object security/evidence/firewall-profile.txt
Get-NetTCPConnection -State Listen -LocalPort 3000,5432 -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort | Tee-Object security/evidence/listener-internal.txt
```

Uji TLS/redirect/header dengan satu perintah dari root repository (target adalah IPv4 mesin lab):

```powershell
powershell -ExecutionPolicy Bypass -File security/lab/Test-LabTls.ps1 -Target 192.168.90.10
```

Output mentah tersimpan di `security/evidence/tls-actual.txt`. Hasil aktual: HTTP mengarah ke HTTPS, HSTS muncul, TLS 1.2/1.3 berhasil. Probe TLS 1.1 menghasilkan `no protocols available` pada klien OpenSSL, jadi bukan bukti penolakan server; Caddyfile membatasi protokol server ke TLS 1.2/1.3. Uji ini dari Docker bridge, jadi bukan pengganti Nmap dari perangkat jaringan lain.

Jika Docker tidak tersedia, jalankan manual pada PowerShell dengan OpenSSL tersedia di PATH (misalnya Git Bash):

```powershell
curl.exe -I http://localhost/ 2>&1 | Tee-Object security/evidence/http-redirect.txt
curl.exe -k -I https://localhost/ 2>&1 | Tee-Object security/evidence/https-header.txt
openssl s_client -connect localhost:443 -servername localhost -tls1_2 -brief 2>&1 | Tee-Object security/evidence/tls-1.2.txt
openssl s_client -connect localhost:443 -servername localhost -tls1_3 -brief 2>&1 | Tee-Object security/evidence/tls-1.3.txt
openssl s_client -connect localhost:443 -servername localhost -tls1_1 -brief 2>&1 | Tee-Object security/evidence/tls-1.1-ditolak.txt
```

Periksa bahwa redirect menuju HTTPS, HSTS ada, dan TLS 1.2/1.3 menampilkan koneksi/versi. `-k` hanya menerima CA internal lab untuk uji lokal; bukan pola pemakaian produksi. Hasil TLS 1.1 `no protocols available` dapat berarti klien tidak mendukung protokol tersebut.

Sinkronisasi jam dan secrets history:

```powershell
w32tm /query /status | Tee-Object security/evidence/waktu-host.txt
powershell -ExecutionPolicy Bypass -File security/lab/Test-GitSecrets.ps1
```

Untuk full history, pemilik repository harus lebih dulu memastikan seluruh branch/tag sudah diambil secara manual. Hasil aktual saat penyusunan dokumen: 30 commit/4,45 MB, `no leaks found`, pada `gitleaks-console.txt`; report redacted ada di `gitleaks-full-history.json`. Jangan simpan atau tempel nilai secret yang mungkin ditemukan; cabut/rotasi sebelum membersihkan riwayat.

Sinkronisasi waktu aktual berhasil setelah laptop terhubung ke hotspot. Status `w32tm` ada di `waktu-host.txt`; kegagalan jaringan awal dan keberhasilan akhir dicatat di `waktu-host-diagnosis.txt`.

Simulasi RTO awal melewati target; uji ulang berbantuan skrip berhasil 5,556 detik dari alert DET-01 sampai restore terverifikasi. Output aktual tersimpan di `rto-simulasi-ulang-2026-12-19T20-03-02.586Z.txt`. Uji ulang mengukur jalur otomatis lab; RTO respons manual belum tervalidasi.

Untuk uji deteksi dan pemulihan, ikuti `security/lab/README.md`. Simpan keluaran alert aktual di `alerts-simulasi.txt`; skrip restore menghasilkan catatan waktu aktual pada `.lab/evidence/`. Salin hanya catatan restore tersebut ke sini setelah memeriksa tidak ada rahasia.
