# Playbook Respons Insiden GudangKu

## Peran

| Peran | Tanggung jawab |
|---|---|
| Incident Lead (pemilik aplikasi) | Menentukan severity, memutuskan containment, menyetujui pemulihan, mencatat timeline. |
| Operator aplikasi | Memeriksa log, menghentikan/menjalankan layanan, memvalidasi fungsi dan integritas data. |
| Pencatat bukti | Menyimpan log/output asli, waktu UTC, checksum bukti, dan chain of custody. Satu orang boleh memegang beberapa peran saat tabletop. |

## Severity dan decision point

- **SEV-1:** bukti akses akun tidak sah, perubahan data, atau kebocoran data terbatas. Contain segera; pertahankan bukti sebelum layanan diubah bila tidak memperpanjang paparan.
- **SEV-2:** alert berulang/otomatis tanpa bukti kompromi. Triage cepat, scope akun/rute/waktu, cari korelasi event.
- **SEV-3:** event uji/false positive yang terkonfirmasi tanpa dampak. Catat alasan, perbaiki aturan hanya jika bukti mendukung.
- Apakah alert sesuai ambang? Apakah sumber/akun/rute menunjukkan uji yang disetujui? Ada bukti perubahan data atau kerahasiaan terdampak? Apakah isolasi merusak bukti atau memperbesar dampak? Jawaban menentukan lanjut containment dan eskalasi.

## Urutan respons

1. **Deteksi dan triase:** catat ID alert, waktu UTC, aturan, jendela, event pemicu, layanan/rute; klasifikasikan TP/FP berdasarkan log, bukan dugaan.
2. **Scope dan severity:** periksa rentang waktu dan event terkait. Catat dampak kerahasiaan, integritas, dan ketersediaan; hindari menyalin kredensial/body.
3. **Preservasi:** simpan log NDJSON dan keluaran terminal asli pada direktori bukti privat, catat hash SHA-256 dan waktu UTC. Jangan masukkan secret atau data akun riil.
4. **Containment:** hentikan akses publik proxy atau layanan lab jika ada kompromi yang kredibel; cabut sesi/kredensial terkait dan rotasi secret dari luar repository; pertahankan snapshot/log. Jangan hapus volume atau bukti.
5. **Eradikasi:** perbaiki sumber masalah, tinjau konfigurasi, validasi migration/code dari branch yang dipercaya. Lakukan perubahan pada lingkungan uji terlebih dahulu.
6. **Pemulihan:** pulihkan DB dari backup terenkripsi ke target terisolasi, validasi tabel dan operasi baca/tulis sintetis, lalu buka layanan setelah owner menyetujui.
7. **Evaluasi:** hitung waktu deteksi/containment/recovery; bandingkan dengan target; catat dampak, TP/FP, keputusan, kekurangan, owner, due date, dan tindakan perbaikan.

## Target pemulihan

- **RTO:** ≤ 5 menit dari alert pertama sampai DB hasil restore terverifikasi.
- **RPO:** ≤ 24 jam sebagai target desain; hanya tercapai bila snapshot paling lama 24 jam tersedia. Lab saat ini tidak menjadwalkan backup otomatis, sehingga RPO operasional **belum terbukti**.

## Timeline simulasi tabletop aktual

| Waktu UTC | Inject / alert | Keputusan dan alasan | Aksi/hasil aktual |
|---|---|---|---|
| 2026-12-19T17:30:31.333Z | DET-01, 5 login gagal/5 menit | Skrip uji yang disetujui; alert cocok dengan ambang | HTTP 403 pada 5 permintaan; tidak ada autentikasi berhasil yang diuji. |
| 2026-12-19T17:30:31.404Z–17:30:31.432Z | DET-02 (5 penolakan) dan DET-03 (3 input invalid) | Aktivitas berasal dari simulasi; tidak ada perubahan data yang diminta | Respons 401/400; alert muncul di collector terpusat. |
| 2026-12-19T17:37:35.847Z–17:37:39.731Z | Backup/restore DB lab dan validasi data sintetis | Pulihkan ke DB disposable dan verifikasi baris sintetis | Berhasil: 7 tabel, 3 produk, 4 riwayat; operasi restore terukur 3.031 ms. |
| 2026-12-19T20:02:56.686Z–20:03:02.242Z | Uji ulang berbantuan skrip: DET-01 sampai pemulihan terverifikasi | Collector di-reset hanya pada penghitung sementara; log persistent dipertahankan. Skrip menunggu alert baru lalu memulihkan DB lab ke target disposable. | Berhasil: 5,556 detik dari alert ke verifikasi restore (target ≤5 menit tercapai); 7 tabel, 3 produk, 4 riwayat. Bukti: `security/evidence/rto-simulasi-ulang-2026-12-19T20-03-02.586Z.txt`. |

### AAR (after-action review)

- Dampak simulasi sejauh ini: permintaan ditolak; belum ada operasi perubahan data pada skenario ini.
- RTO ≤5 menit: uji awal **tidak tercapai** (7 menit 8,398 detik); uji ulang berbantuan skrip **tercapai** (5,556 detik). Uji ulang menunjukkan restore teknis cepat setelah alert, tetapi waktu respons manual belum tervalidasi.
- RPO ≤24 jam: snapshot tersedia, tetapi backup berkala belum dikonfigurasi; target operasional belum terbukti.
- Perbaikan: pertahankan urutan triase/restore otomatis untuk lab; tabletop berikutnya harus melibatkan operator manual dan mengukur waktu keputusan/containment secara terpisah. Jadwalkan backup berkala agar RPO operasional juga terbukti. Owner: pemilik aplikasi. Tenggat: sebelum demonstrasi akhir.
