# Dokumentasi Business Logic & Arsitektur AI — Smart Academic AI

## 1. Aturan Smart Roster & Deteksi Konflik
- Setiap jadwal memiliki jenis `NORMAL` atau `PENGGANTI`.
- Sebelum menyimpan atau mengubah roster, sistem memeriksa irisan waktu (`startA < endB && startB < endA`) pada hari yang sama untuk:
  1. **Konflik Ruangan**: Ruangan yang sama tidak boleh dipakai dua jadwal aktif sekaligus.
  2. **Konflik Dosen**: Dosen tidak dapat mengajar dua kelas pada jam yang bertabrakan.
  3. **Konflik Kelas**: Kelas yang sama tidak boleh memiliki dua mata kuliah di jam yang bertabrakan.
- Penghapusan roster menonaktifkan `status_aktif = 0` sehingga seluruh riwayat `pertemuan`, `absensi_dosen`, dan `jadwal_pengganti` tetap utuh.

## 2. Aturan Kehadiran Dosen
- Status resmi: `MENUNGGU_KONFIRMASI`, `HADIR`, `TIDAK_HADIR`, `DIBATALKAN`.
- Sistem **tidak pernah** menyimpulkan dosen tidak hadir secara otomatis hanya karena waktu jadwal lewat; jadwal yang belum dikonfirmasi masuk ke daftar **Pending Konfirmasi**.
- Setiap perubahan status dicatat ke kolom `riwayat_json` beserta timestamp dan nama petugas.
- Jika jadwal `NORMAL` dikonfirmasi `TIDAK_HADIR`, database transaction otomatis membuat baris `beban_pengganti` sebesar `sks` jadwal tersebut.

## 3. Aturan Jadwal Pengganti (Maksimal 4 SKS)
- Satu `jadwal_pengganti` dibatasi minimal `1 SKS` dan maksimal `4 SKS` (`CHECK(sks_diganti >= 1 AND sks_diganti <= 4)`).
- Jika terdapat `6 SKS` tertinggal, petugas menjadwalkan `4 SKS` dan `2 SKS` secara terpisah.
- Pembuatan `jadwal_pengganti` berstatus `TERJADWAL` dan hanya menambah `sks_terjadwal`, **belum** mengurangi `sks_tertinggal`.
- Hanya ketika dikonfirmasi `TERLAKSANA`, `sks_terlaksana` bertambah dan `pertemuan` diperbarui sesuai `jumlah_pertemuan_dipenuhi`.
- Jika `jadwal_pengganti` berstatus `TIDAK_HADIR` atau `DIBATALKAN`, `sks_terjadwal` dilepas kembali sehingga sisa beban tetap tercatat.

## 4. Progres Pertemuan (Target Default 17)
- Persentase progres pertemuan = `(Jumlah pertemuan terlaksana / Target pertemuan) × 100%`.
- Sistem memisahkan secara eksplisit:
  1. **Progres Pertemuan**
  2. **Pemenuhan SKS Kurikulum**
  3. **Penyelesaian Beban Pengganti**

## 5. Arsitektur Machine Learning & Q-Learning
- **Data Sufficiency Guard**: Model TensorFlow.js (`Sequential MLP 5-8-4-1`) hanya dilatih apabila tersedia minimal `8` sampel kehadiran terkonfirmasi (`HADIR` / `TIDAK_HADIR`).
- **K-Means Clustering**: Mengelompokkan dosen ke profil `Konsisten`, `Fluktuatif`, dan `Risiko Tinggi`.
- **Z-Score Anomaly Detection**: Mendeteksi lonjakan ketidakhadiran dan penumpukan SKS belum terganti.
- **Smart Rescheduling (Constraint Solver + Q-Learning)**:
  - Hard filter menjamin 0 bentrok ruangan, dosen, dan kelas serta batas `<= 4 SKS`.
  - Agent Q-Learning (`60` episode, `alpha=0.25`, `gamma=0.85`) memberi peringkat slot berdasarkan histori keberhasilan hari mengajar dosen, kedekatan jam dengan jadwal kelas di hari yang sama, dan efektivitas waktu.
  - Seluruh hasil rekomendasi wajib ditinjau dan disetujui petugas sebelum disimpan.
