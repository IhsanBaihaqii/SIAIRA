import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'smart_academic.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Administrator', 'Petugas Akademik', 'Viewer')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dosen (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nidn TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      gelar TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      telepon TEXT NOT NULL DEFAULT '',
      status_aktif INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS kelas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_kelas TEXT NOT NULL,
      semester INTEGER NOT NULL,
      tahun_akademik TEXT NOT NULL,
      program_studi TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(nama_kelas, semester, tahun_akademik)
    );

    CREATE TABLE IF NOT EXISTS mata_kuliah (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kode_mk TEXT NOT NULL UNIQUE,
      nama_mk TEXT NOT NULL,
      sks INTEGER NOT NULL CHECK(sks >= 1 AND sks <= 6),
      dosen_id INTEGER NOT NULL,
      kelas_id INTEGER NOT NULL,
      target_pertemuan INTEGER NOT NULL DEFAULT 17 CHECK(target_pertemuan >= 1),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (dosen_id) REFERENCES dosen(id) ON DELETE RESTRICT,
      FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS ruangan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kode_ruangan TEXT NOT NULL UNIQUE,
      nama_ruangan TEXT NOT NULL,
      kapasitas INTEGER NOT NULL DEFAULT 40,
      lokasi TEXT NOT NULL DEFAULT '',
      status_ruangan TEXT NOT NULL DEFAULT 'TERSEDIA' CHECK(status_ruangan IN ('TERSEDIA', 'PERBAIKAN', 'NONAKTIF')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roster (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mata_kuliah_id INTEGER NOT NULL,
      dosen_id INTEGER NOT NULL,
      kelas_id INTEGER NOT NULL,
      ruangan_id INTEGER NOT NULL,
      semester INTEGER NOT NULL,
      hari TEXT NOT NULL CHECK(hari IN ('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu')),
      jam_mulai TEXT NOT NULL,
      jam_selesai TEXT NOT NULL,
      sks INTEGER NOT NULL CHECK(sks >= 1 AND sks <= 6),
      jenis_jadwal TEXT NOT NULL DEFAULT 'NORMAL' CHECK(jenis_jadwal IN ('NORMAL', 'PENGGANTI')),
      status_aktif INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE RESTRICT,
      FOREIGN KEY (dosen_id) REFERENCES dosen(id) ON DELETE RESTRICT,
      FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE RESTRICT,
      FOREIGN KEY (ruangan_id) REFERENCES ruangan(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS pertemuan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roster_id INTEGER,
      mata_kuliah_id INTEGER NOT NULL,
      pertemuan_ke INTEGER NOT NULL,
      tanggal TEXT NOT NULL,
      status_pertemuan TEXT NOT NULL DEFAULT 'TERJADWAL' CHECK(status_pertemuan IN ('TERJADWAL', 'TERLAKSANA', 'TIDAK_HADIR', 'DIBATALKAN')),
      sumber TEXT NOT NULL DEFAULT 'NORMAL' CHECK(sumber IN ('NORMAL', 'PENGGANTI')),
      catatan TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (roster_id) REFERENCES roster(id) ON DELETE SET NULL,
      FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS absensi_dosen (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pertemuan_id INTEGER,
      roster_id INTEGER,
      dosen_id INTEGER NOT NULL,
      mata_kuliah_id INTEGER NOT NULL,
      tanggal TEXT NOT NULL,
      status_kehadiran TEXT NOT NULL DEFAULT 'MENUNGGU_KONFIRMASI' CHECK(status_kehadiran IN ('MENUNGGU_KONFIRMASI', 'HADIR', 'TIDAK_HADIR', 'DIBATALKAN')),
      waktu_konfirmasi TEXT,
      dikonfirmasi_oleh TEXT,
      catatan TEXT NOT NULL DEFAULT '',
      riwayat_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (pertemuan_id) REFERENCES pertemuan(id) ON DELETE SET NULL,
      FOREIGN KEY (roster_id) REFERENCES roster(id) ON DELETE SET NULL,
      FOREIGN KEY (dosen_id) REFERENCES dosen(id) ON DELETE RESTRICT,
      FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS beban_pengganti (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      absensi_id INTEGER NOT NULL UNIQUE,
      mata_kuliah_id INTEGER NOT NULL,
      dosen_id INTEGER NOT NULL,
      kelas_id INTEGER NOT NULL,
      sks_tertinggal INTEGER NOT NULL CHECK(sks_tertinggal >= 1),
      sks_terjadwal INTEGER NOT NULL DEFAULT 0,
      sks_terlaksana INTEGER NOT NULL DEFAULT 0,
      status_beban TEXT NOT NULL DEFAULT 'BELUM_DIGANTI' CHECK(status_beban IN ('BELUM_DIGANTI', 'SEBAGIAN_TERJADWAL', 'TERJADWAL_PENUH', 'SELESAI')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (absensi_id) REFERENCES absensi_dosen(id) ON DELETE CASCADE,
      FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE CASCADE,
      FOREIGN KEY (dosen_id) REFERENCES dosen(id) ON DELETE RESTRICT,
      FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS jadwal_pengganti (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roster_id INTEGER,
      mata_kuliah_id INTEGER NOT NULL,
      dosen_id INTEGER NOT NULL,
      kelas_id INTEGER NOT NULL,
      ruangan_id INTEGER NOT NULL,
      tanggal_rencana TEXT NOT NULL,
      hari TEXT NOT NULL CHECK(hari IN ('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu')),
      jam_mulai TEXT NOT NULL,
      jam_selesai TEXT NOT NULL,
      sks_diganti INTEGER NOT NULL CHECK(sks_diganti >= 1 AND sks_diganti <= 4),
      jumlah_pertemuan_dipenuhi INTEGER NOT NULL DEFAULT 1 CHECK(jumlah_pertemuan_dipenuhi >= 0),
      status_pengganti TEXT NOT NULL DEFAULT 'TERJADWAL' CHECK(status_pengganti IN ('TERJADWAL', 'TERLAKSANA', 'TIDAK_HADIR', 'DIBATALKAN')),
      waktu_konfirmasi TEXT,
      catatan TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (roster_id) REFERENCES roster(id) ON DELETE SET NULL,
      FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE CASCADE,
      FOREIGN KEY (dosen_id) REFERENCES dosen(id) ON DELETE RESTRICT,
      FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE RESTRICT,
      FOREIGN KEY (ruangan_id) REFERENCES ruangan(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS detail_pemenuhan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jadwal_pengganti_id INTEGER NOT NULL,
      beban_pengganti_id INTEGER NOT NULL,
      sks_dialokasikan INTEGER NOT NULL CHECK(sks_dialokasikan >= 1),
      status_alokasi TEXT NOT NULL DEFAULT 'TERJADWAL' CHECK(status_alokasi IN ('TERJADWAL', 'TERLAKSANA', 'DIBATALKAN')),
      FOREIGN KEY (jadwal_pengganti_id) REFERENCES jadwal_pengganti(id) ON DELETE CASCADE,
      FOREIGN KEY (beban_pengganti_id) REFERENCES beban_pengganti(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dosen_id INTEGER NOT NULL,
      mata_kuliah_id INTEGER,
      model_version TEXT NOT NULL,
      risk_score REAL NOT NULL,
      predicted_label TEXT NOT NULL,
      confidence REAL NOT NULL,
      features_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (dosen_id) REFERENCES dosen(id) ON DELETE CASCADE,
      FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ai_training_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      model_name TEXT NOT NULL,
      model_version TEXT NOT NULL,
      algorithm TEXT NOT NULL,
      sample_count INTEGER NOT NULL,
      accuracy REAL,
      precision_score REAL,
      recall_score REAL,
      loss REAL,
      metrics_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL,
      trained_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_roster_hari ON roster(hari);
    CREATE INDEX IF NOT EXISTS idx_roster_dosen ON roster(dosen_id);
    CREATE INDEX IF NOT EXISTS idx_roster_kelas ON roster(kelas_id);
    CREATE INDEX IF NOT EXISTS idx_roster_ruangan ON roster(ruangan_id);
    CREATE INDEX IF NOT EXISTS idx_absensi_tanggal ON absensi_dosen(tanggal);
    CREATE INDEX IF NOT EXISTS idx_absensi_status ON absensi_dosen(status_kehadiran);
    CREATE INDEX IF NOT EXISTS idx_pertemuan_mk ON pertemuan(mata_kuliah_id);
    CREATE INDEX IF NOT EXISTS idx_beban_dosen ON beban_pengganti(dosen_id);
  `);

  seedInitialData();
}

function seedInitialData() {
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (userCount === 0) {
    const hash = bcrypt.hashSync('password123', 10);
    const insertUser = db.prepare(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
    );
    insertUser.run('Dr. Admin Akademik', 'admin@smartacademic.ac.id', hash, 'Administrator');
    insertUser.run('Petugas Akademik', 'petugas@smartacademic.ac.id', hash, 'Petugas Akademik');
    insertUser.run('Observer Akademik', 'viewer@smartacademic.ac.id', hash, 'Viewer');
  }

  const rosterCount = (db.prepare('SELECT COUNT(*) as c FROM roster').get() as { c: number }).c;
  const dosenCount = (db.prepare('SELECT COUNT(*) as c FROM dosen').get() as { c: number }).c;

  // Seed ONLY the exact initial roster data specified in the user brief (Section 5)
  if (rosterCount === 0 && dosenCount === 0) {
    const tx = db.transaction(() => {
      const d1 = db
        .prepare(
          'INSERT INTO dosen (nidn, nama, gelar, email, telepon, status_aktif) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run('0110058901', 'Arpan', 'M.Kom', 'arpan@smartacademic.ac.id', '081270001001', 1);

      const d2 = db
        .prepare(
          'INSERT INTO dosen (nidn, nama, gelar, email, telepon, status_aktif) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run('0115088202', 'Dr. Ilham Rhoni Tampubolon', 'M.M', 'ilham.rhoni@smartacademic.ac.id', '081270001002', 1);

      const k1 = db
        .prepare(
          'INSERT INTO kelas (nama_kelas, semester, tahun_akademik, program_studi) VALUES (?, ?, ?, ?)'
        )
        .run('24M11', 5, '2026/2027', 'Sistem Informasi');

      const r1 = db
        .prepare(
          'INSERT INTO ruangan (kode_ruangan, nama_ruangan, kapasitas, lokasi, status_ruangan) VALUES (?, ?, ?, ?, ?)'
        )
        .run('302', 'Ruang 302', 40, 'Gedung Kuliah Lt. 3', 'TERSEDIA');

      const r2 = db
        .prepare(
          'INSERT INTO ruangan (kode_ruangan, nama_ruangan, kapasitas, lokasi, status_ruangan) VALUES (?, ?, ?, ?, ?)'
        )
        .run('202', 'Ruang 202', 40, 'Gedung Kuliah Lt. 2', 'TERSEDIA');

      const mk1 = db
        .prepare(
          'INSERT INTO mata_kuliah (kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run('MK-501', 'Bahasa Indonesia', 2, d1.lastInsertRowid, k1.lastInsertRowid, 17);

      const mk2 = db
        .prepare(
          'INSERT INTO mata_kuliah (kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run('MK-502', 'Etika Profesi', 2, d2.lastInsertRowid, k1.lastInsertRowid, 17);

      db.prepare(
        `INSERT INTO roster (mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester, hari, jam_mulai, jam_selesai, sks, jenis_jadwal, status_aktif)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'NORMAL', 1)`
      ).run(mk1.lastInsertRowid, d1.lastInsertRowid, k1.lastInsertRowid, r1.lastInsertRowid, 5, 'Jumat', '09:00', '10:30', 2);

      db.prepare(
        `INSERT INTO roster (mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester, hari, jam_mulai, jam_selesai, sks, jenis_jadwal, status_aktif)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'NORMAL', 1)`
      ).run(mk2.lastInsertRowid, d2.lastInsertRowid, k1.lastInsertRowid, r2.lastInsertRowid, 5, 'Jumat', '10:30', '12:00', 2);
    });

    tx();
  }
}
