# Entity Relationship Diagram (ERD) — Smart Academic AI

```mermaid
erDiagram
    users {
        int id PK
        string name
        string email UK
        string password_hash
        enum role
    }
    dosen {
        int id PK
        string nidn UK
        string nama
        string gelar
        string email
        string telepon
        boolean status_aktif
    }
    kelas {
        int id PK
        string nama_kelas
        int semester
        string tahun_akademik
        string program_studi
    }
    mata_kuliah {
        int id PK
        string kode_mk UK
        string nama_mk
        int sks
        int dosen_id FK
        int kelas_id FK
        int target_pertemuan
    }
    ruangan {
        int id PK
        string kode_ruangan UK
        string nama_ruangan
        int kapasitas
        string lokasi
        enum status_ruangan
    }
    roster {
        int id PK
        int mata_kuliah_id FK
        int dosen_id FK
        int kelas_id FK
        int ruangan_id FK
        int semester
        enum hari
        string jam_mulai
        string jam_selesai
        int sks
        enum jenis_jadwal
        boolean status_aktif
    }
    pertemuan {
        int id PK
        int roster_id FK
        int mata_kuliah_id FK
        int pertemuan_ke
        string tanggal
        enum status_pertemuan
        enum sumber
    }
    absensi_dosen {
        int id PK
        int pertemuan_id FK
        int roster_id FK
        int dosen_id FK
        int mata_kuliah_id FK
        string tanggal
        enum status_kehadiran
        string waktu_konfirmasi
        string dikonfirmasi_oleh
        text riwayat_json
    }
    beban_pengganti {
        int id PK
        int absensi_id FK
        int mata_kuliah_id FK
        int dosen_id FK
        int kelas_id FK
        int sks_tertinggal
        int sks_terjadwal
        int sks_terlaksana
        enum status_beban
    }
    jadwal_pengganti {
        int id PK
        int roster_id FK
        int mata_kuliah_id FK
        int dosen_id FK
        int kelas_id FK
        int ruangan_id FK
        string tanggal_rencana
        enum hari
        string jam_mulai
        string jam_selesai
        int sks_diganti
        int jumlah_pertemuan_dipenuhi
        enum status_pengganti
    }
    detail_pemenuhan {
        int id PK
        int jadwal_pengganti_id FK
        int beban_pengganti_id FK
        int sks_dialokasikan
        enum status_alokasi
    }
    ai_predictions {
        int id PK
        int dosen_id FK
        int mata_kuliah_id FK
        string model_version
        float risk_score
        string predicted_label
        float confidence
    }
    ai_training_logs {
        int id PK
        string model_name
        string model_version
        string algorithm
        int sample_count
        float accuracy
        float precision_score
        float recall_score
        float loss
    }

    dosen ||--o{ mata_kuliah : mengampu
    kelas ||--o{ mata_kuliah : memiliki
    mata_kuliah ||--o{ roster : dijadwalkan
    dosen ||--o{ roster : mengajar
    kelas ||--o{ roster : mengikuti
    ruangan ||--o{ roster : menempati
    roster ||--o{ pertemuan : menghasilkan
    pertemuan ||--o| absensi_dosen : dicatat_pada
    absensi_dosen ||--o| beban_pengganti : memicu
    beban_pengganti ||--o{ detail_pemenuhan : dialokasikan_ke
    jadwal_pengganti ||--o{ detail_pemenuhan : memenuhi
    dosen ||--o{ ai_predictions : diprediksi
```
