import Database from 'better-sqlite3';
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

    CREATE TABLE IF NOT EXISTS jadwal_ujian (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jenis_ujian TEXT NOT NULL CHECK(jenis_ujian IN ('UTS', 'UAS')),
      mata_kuliah_id INTEGER NOT NULL,
      dosen_id INTEGER NOT NULL,
      kelas_id INTEGER NOT NULL,
      ruangan_id INTEGER NOT NULL,
      semester INTEGER NOT NULL,
      tanggal_ujian TEXT NOT NULL,
      hari TEXT NOT NULL CHECK(hari IN ('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu')),
      jam_mulai TEXT NOT NULL,
      jam_selesai TEXT NOT NULL,
      sks INTEGER NOT NULL CHECK(sks >= 1 AND sks <= 6),
      jumlah_pertemuan INTEGER NOT NULL DEFAULT 1,
      status_ujian TEXT NOT NULL DEFAULT 'TERJADWAL' CHECK(status_ujian IN ('TERJADWAL', 'TERLAKSANA', 'DIBATALKAN')),
      catatan TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE CASCADE,
      FOREIGN KEY (dosen_id) REFERENCES dosen(id) ON DELETE RESTRICT,
      FOREIGN KEY (kelas_id) REFERENCES kelas(id) ON DELETE RESTRICT,
      FOREIGN KEY (ruangan_id) REFERENCES ruangan(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_roster_hari ON roster(hari);
    CREATE INDEX IF NOT EXISTS idx_roster_dosen ON roster(dosen_id);
    CREATE INDEX IF NOT EXISTS idx_roster_kelas ON roster(kelas_id);
    CREATE INDEX IF NOT EXISTS idx_roster_ruangan ON roster(ruangan_id);
    CREATE INDEX IF NOT EXISTS idx_absensi_tanggal ON absensi_dosen(tanggal);
    CREATE INDEX IF NOT EXISTS idx_absensi_status ON absensi_dosen(status_kehadiran);
    CREATE INDEX IF NOT EXISTS idx_pertemuan_mk ON pertemuan(mata_kuliah_id);
    CREATE INDEX IF NOT EXISTS idx_beban_dosen ON beban_pengganti(dosen_id);
    CREATE INDEX IF NOT EXISTS idx_ujian_tanggal ON jadwal_ujian(tanggal_ujian);
    CREATE INDEX IF NOT EXISTS idx_ujian_jenis ON jadwal_ujian(jenis_ujian);
  `);

  seedInitialData();
}

function seedInitialData() {
  const rosterCount = (db.prepare('SELECT COUNT(*) as c FROM roster').get() as { c: number }).c;
  const dosenCount = (db.prepare('SELECT COUNT(*) as c FROM dosen').get() as { c: number }).c;
  const absCount = (db.prepare('SELECT COUNT(*) as c FROM absensi_dosen').get() as { c: number }).c;
  const hasOldSeedMk = Boolean(
    db.prepare("SELECT id FROM mata_kuliah WHERE kode_mk = 'MK-501'").get()
  );

  // Cleanly upgrade the unmodified 2-item placeholder seed to the full 7-course dataset
  if (rosterCount === 2 && dosenCount === 2 && absCount === 0 && hasOldSeedMk) {
    db.transaction(() => {
      db.prepare('DELETE FROM roster').run();
      db.prepare('DELETE FROM mata_kuliah').run();
      db.prepare('DELETE FROM ruangan').run();
      db.prepare('DELETE FROM kelas').run();
      db.prepare('DELETE FROM dosen').run();
    })();
  }

  const currentRosterCount = (db.prepare('SELECT COUNT(*) as c FROM roster').get() as { c: number }).c;
  const currentDosenCount = (db.prepare('SELECT COUNT(*) as c FROM dosen').get() as { c: number }).c;

  if (currentRosterCount === 0 && currentDosenCount === 0) {
    const tx = db.transaction(() => {
      const insertDosen = db.prepare(
        'INSERT INTO dosen (nidn, nama, gelar, email, telepon, status_aktif) VALUES (?, ?, ?, ?, ?, 1)'
      );
      const d1 = insertDosen.run('0110058901', 'Arpan', 'M.Kom', '', '').lastInsertRowid;
      const d2 = insertDosen.run('0115088202', 'Dr. Ilham Rhoni Tampubolon', 'M.M', '', '').lastInsertRowid;
      const d3 = insertDosen.run('000108292', 'Thetty Surienty Rajagukguk', 'M.Ak', '', '').lastInsertRowid;
      const d4 = insertDosen.run('5142881001', 'Andree Rizky Yuliansyah Siregar', 'M.Kom', '', '').lastInsertRowid;
      const d5 = insertDosen.run('815190153', 'M. Suhada WD', 'M.Kom', '', '').lastInsertRowid;
      const d6 = insertDosen.run('9152011253', 'Muhammad Fathoni', 'M.Si', '', '').lastInsertRowid;
      const d7 = insertDosen.run('715292215', 'Reza Alamsyah', 'M.Kom', '', '').lastInsertRowid;

      const k1 = db
        .prepare('INSERT INTO kelas (nama_kelas, semester, tahun_akademik, program_studi) VALUES (?, ?, ?, ?)')
        .run('24M11', 5, '2026/2027', 'Sistem Informasi').lastInsertRowid;

      const insertRuang = db.prepare(
        'INSERT INTO ruangan (kode_ruangan, nama_ruangan, kapasitas, lokasi, status_ruangan) VALUES (?, ?, ?, ?, ?)'
      );
      const r302 = insertRuang.run('302', 'Ruang 302', 40, 'Lantai 3', 'TERSEDIA').lastInsertRowid;
      const r202 = insertRuang.run('202', 'Ruang 202', 40, 'Lantai 2', 'TERSEDIA').lastInsertRowid;
      const rLab3 = insertRuang.run('LAB3', 'Lab 3', 40, 'Lantai 3', 'TERSEDIA').lastInsertRowid;
      insertRuang.run('201', 'Ruang 201', 40, 'Lantai 2', 'TERSEDIA');
      insertRuang.run('301', 'Ruang 301', 40, 'Lantai 3', 'TERSEDIA');
      const r204 = insertRuang.run('204', 'Ruang 204', 40, 'Lantai 2', 'TERSEDIA').lastInsertRowid;

      const insertMk = db.prepare(
        'INSERT INTO mata_kuliah (kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan) VALUES (?, ?, ?, ?, ?, 17)'
      );
      const mk1 = insertMk.run('MBB601203', 'Bahasa Indonesia', 2, d1, k1).lastInsertRowid;
      const mk2 = insertMk.run('MPB401204', 'Etika Profesi', 2, d2, k1).lastInsertRowid;
      const mk3 = insertMk.run('MPB401202', 'Sistem Informasi Akuntansi', 2, d3, k1).lastInsertRowid;
      const mk4 = insertMk.run('MKB601223', 'Technopreneurship', 2, d4, k1).lastInsertRowid;
      const mk5 = insertMk.run('MKB401218', 'Rekayasa Perangkat Lunak', 2, d6, k1).lastInsertRowid;
      const mk6 = insertMk.run('MPB501203', 'Sistem Informasi Manajemen', 2, d5, k1).lastInsertRowid;
      const mk7 = insertMk.run('MKK401209', 'Manajemen Sumberdaya Informasi', 2, d7, k1).lastInsertRowid;

      const insertRoster = db.prepare(
        `INSERT INTO roster (mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester, hari, jam_mulai, jam_selesai, sks, jenis_jadwal, status_aktif)
         VALUES (?, ?, ?, ?, 5, ?, ?, ?, 2, 'NORMAL', 1)`
      );
      insertRoster.run(mk1, d1, k1, r302, 'Jumat', '09:00', '10:30');
      insertRoster.run(mk2, d2, k1, r202, 'Jumat', '14:00', '15:30');
      insertRoster.run(mk3, d3, k1, rLab3, 'Jumat', '10:30', '12:00');
      insertRoster.run(mk4, d4, k1, r302, 'Sabtu', '09:00', '10:30');
      insertRoster.run(mk6, d5, k1, r202, 'Sabtu', '15:30', '17:00');
      insertRoster.run(mk5, d6, k1, r302, 'Sabtu', '10:30', '12:00');
      insertRoster.run(mk7, d7, k1, r204, 'Sabtu', '14:00', '15:30');
    });

    tx();
  }

  // Seed initial UAS schedule (Bahasa Indonesia - 8 Januari 2027, 1 pertemuan) if jadwal_ujian is empty
  const examCount = (db.prepare('SELECT COUNT(*) as c FROM jadwal_ujian').get() as { c: number }).c;
  if (examCount === 0) {
    const mkBahasa = db
      .prepare(
        `SELECT mk.id, mk.dosen_id, mk.kelas_id, mk.sks, k.semester
         FROM mata_kuliah mk
         JOIN kelas k ON k.id = mk.kelas_id
         WHERE LOWER(mk.nama_mk) = 'bahasa indonesia' AND k.nama_kelas = '24M11'
         LIMIT 1`
      )
      .get() as
      | { id: number; dosen_id: number; kelas_id: number; sks: number; semester: number }
      | undefined;
    const ruang302 = db
      .prepare("SELECT id FROM ruangan WHERE kode_ruangan = '302' LIMIT 1")
      .get() as { id: number } | undefined;

    if (mkBahasa && ruang302) {
      db.prepare(
        `INSERT INTO jadwal_ujian (
          jenis_ujian, mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester,
          tanggal_ujian, hari, jam_mulai, jam_selesai, sks, jumlah_pertemuan, status_ujian, catatan
        ) VALUES ('UAS', ?, ?, ?, ?, ?, '2027-01-08', 'Jumat', '09:00', '10:30', ?, 1, 'TERJADWAL', 'Hanya 1 pertemuan (UAS)')`
      ).run(mkBahasa.id, mkBahasa.dosen_id, mkBahasa.kelas_id, ruang302.id, mkBahasa.semester, mkBahasa.sks);
    }
  }
}
