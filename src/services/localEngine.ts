// Browser-side Academic Engine (persisted in localStorage)
// Automatically used when the app is deployed as a static site (e.g. Vercel) without an Express/SQLite server.

const STORAGE_KEY = 'smart_academic_ai_local_db_v2';
const LEGACY_STORAGE_KEY = 'smart_academic_ai_local_db_v1';
const MIN_TRAINING_SAMPLES = 8;
const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;
const STANDARD_START_TIMES = ['08:00', '09:30', '10:30', '13:00', '14:30', '16:00'];

type StatusKehadiran = 'MENUNGGU_KONFIRMASI' | 'HADIR' | 'TIDAK_HADIR' | 'DIBATALKAN';

interface Dosen {
  id: number;
  nidn: string;
  nama: string;
  gelar: string;
  email: string;
  telepon: string;
  status_aktif: number;
}

interface Kelas {
  id: number;
  nama_kelas: string;
  semester: number;
  tahun_akademik: string;
  program_studi: string;
}

interface MataKuliah {
  id: number;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  dosen_id: number;
  kelas_id: number;
  target_pertemuan: number;
}

interface Ruangan {
  id: number;
  kode_ruangan: string;
  nama_ruangan: string;
  kapasitas: number;
  lokasi: string;
  status_ruangan: 'TERSEDIA' | 'PERBAIKAN' | 'NONAKTIF';
}

interface Roster {
  id: number;
  mata_kuliah_id: number;
  dosen_id: number;
  kelas_id: number;
  ruangan_id: number;
  semester: number;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  sks: number;
  jenis_jadwal: 'NORMAL' | 'PENGGANTI';
  status_aktif: number;
}

interface JadwalUjian {
  id: number;
  jenis_ujian: 'UTS' | 'UAS';
  mata_kuliah_id: number;
  dosen_id: number;
  kelas_id: number;
  ruangan_id: number;
  semester: number;
  tanggal_ujian: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  sks: number;
  jumlah_pertemuan: number;
  status_ujian: 'TERJADWAL' | 'TERLAKSANA' | 'DIBATALKAN';
  catatan: string;
  created_at: string;
}

interface Pertemuan {
  id: number;
  roster_id: number | null;
  mata_kuliah_id: number;
  pertemuan_ke: number;
  tanggal: string;
  status_pertemuan: 'TERJADWAL' | 'TERLAKSANA' | 'TIDAK_HADIR' | 'DIBATALKAN';
  sumber: 'NORMAL' | 'PENGGANTI';
  catatan: string;
}

interface AbsensiDosen {
  id: number;
  pertemuan_id: number | null;
  roster_id: number | null;
  dosen_id: number;
  mata_kuliah_id: number;
  tanggal: string;
  status_kehadiran: StatusKehadiran;
  waktu_konfirmasi: string | null;
  dikonfirmasi_oleh: string | null;
  catatan: string;
  riwayat_json: string;
}

interface BebanPengganti {
  id: number;
  absensi_id: number;
  mata_kuliah_id: number;
  dosen_id: number;
  kelas_id: number;
  sks_tertinggal: number;
  sks_terjadwal: number;
  sks_terlaksana: number;
  status_beban: 'BELUM_DIGANTI' | 'SEBAGIAN_TERJADWAL' | 'TERJADWAL_PENUH' | 'SELESAI';
  created_at: string;
}

interface JadwalPengganti {
  id: number;
  roster_id: number | null;
  mata_kuliah_id: number;
  dosen_id: number;
  kelas_id: number;
  ruangan_id: number;
  tanggal_rencana: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  sks_diganti: number;
  jumlah_pertemuan_dipenuhi: number;
  status_pengganti: 'TERJADWAL' | 'TERLAKSANA' | 'TIDAK_HADIR' | 'DIBATALKAN';
  waktu_konfirmasi: string | null;
  catatan: string;
  created_at: string;
}

interface DetailPemenuhan {
  id: number;
  jadwal_pengganti_id: number;
  beban_pengganti_id: number;
  sks_dialokasikan: number;
  status_alokasi: 'TERJADWAL' | 'TERLAKSANA' | 'DIBATALKAN';
}

interface AiPrediction {
  id: number;
  dosen_id: number;
  mata_kuliah_id: number | null;
  model_version: string;
  risk_score: number;
  predicted_label: string;
  confidence: number;
  features_json: string;
  created_at: string;
}

interface AiTrainingLog {
  id: number;
  model_name: string;
  model_version: string;
  algorithm: string;
  sample_count: number;
  accuracy: number;
  precision_score: number;
  recall_score: number;
  loss: number;
  metrics_json: string;
  status: string;
  trained_at: string;
}

interface LocalDB {
  nextId: Record<string, number>;
  dosen: Dosen[];
  kelas: Kelas[];
  mata_kuliah: MataKuliah[];
  ruangan: Ruangan[];
  roster: Roster[];
  jadwal_ujian: JadwalUjian[];
  pertemuan: Pertemuan[];
  absensi_dosen: AbsensiDosen[];
  beban_pengganti: BebanPengganti[];
  jadwal_pengganti: JadwalPengganti[];
  detail_pemenuhan: DetailPemenuhan[];
  ai_predictions: AiPrediction[];
  ai_training_logs: AiTrainingLog[];
}

function createInitialDb(): LocalDB {
  return {
    nextId: {
      dosen: 8,
      kelas: 2,
      mata_kuliah: 8,
      ruangan: 7,
      roster: 8,
      jadwal_ujian: 2,
      pertemuan: 1,
      absensi_dosen: 1,
      beban_pengganti: 1,
      jadwal_pengganti: 1,
      detail_pemenuhan: 1,
      ai_predictions: 1,
      ai_training_logs: 1,
    },
    dosen: [
      { id: 1, nidn: '0110058901', nama: 'Arpan', gelar: 'M.Kom', email: '', telepon: '', status_aktif: 1 },
      { id: 2, nidn: '0115088202', nama: 'Dr. Ilham Rhoni Tampubolon', gelar: 'M.M', email: '', telepon: '', status_aktif: 1 },
      { id: 3, nidn: '000108292', nama: 'Thetty Surienty Rajagukguk', gelar: 'M.Ak', email: '', telepon: '', status_aktif: 1 },
      { id: 4, nidn: '5142881001', nama: 'Andree Rizky Yuliansyah Siregar', gelar: 'M.Kom', email: '', telepon: '', status_aktif: 1 },
      { id: 5, nidn: '815190153', nama: 'M. Suhada WD', gelar: 'M.Kom', email: '', telepon: '', status_aktif: 1 },
      { id: 6, nidn: '9152011253', nama: 'Muhammad Fathoni', gelar: 'M.Si', email: '', telepon: '', status_aktif: 1 },
      { id: 7, nidn: '715292215', nama: 'Reza Alamsyah', gelar: 'M.Kom', email: '', telepon: '', status_aktif: 1 },
    ],
    kelas: [
      {
        id: 1,
        nama_kelas: '24M11',
        semester: 5,
        tahun_akademik: '2026/2027',
        program_studi: 'Sistem Informasi',
      },
    ],
    ruangan: [
      { id: 1, kode_ruangan: '302', nama_ruangan: 'Ruang 302', kapasitas: 40, lokasi: 'Lantai 3', status_ruangan: 'TERSEDIA' },
      { id: 2, kode_ruangan: '202', nama_ruangan: 'Ruang 202', kapasitas: 40, lokasi: 'Lantai 2', status_ruangan: 'TERSEDIA' },
      { id: 3, kode_ruangan: 'LAB3', nama_ruangan: 'Lab 3', kapasitas: 40, lokasi: 'Lantai 3', status_ruangan: 'TERSEDIA' },
      { id: 4, kode_ruangan: '201', nama_ruangan: 'Ruang 201', kapasitas: 40, lokasi: 'Lantai 2', status_ruangan: 'TERSEDIA' },
      { id: 5, kode_ruangan: '301', nama_ruangan: 'Ruang 301', kapasitas: 40, lokasi: 'Lantai 3', status_ruangan: 'TERSEDIA' },
      { id: 6, kode_ruangan: '204', nama_ruangan: 'Ruang 204', kapasitas: 40, lokasi: 'Lantai 2', status_ruangan: 'TERSEDIA' },
    ],
    mata_kuliah: [
      { id: 1, kode_mk: 'MBB601203', nama_mk: 'Bahasa Indonesia', sks: 2, dosen_id: 1, kelas_id: 1, target_pertemuan: 17 },
      { id: 2, kode_mk: 'MPB401204', nama_mk: 'Etika Profesi', sks: 2, dosen_id: 2, kelas_id: 1, target_pertemuan: 17 },
      { id: 3, kode_mk: 'MPB401202', nama_mk: 'Sistem Informasi Akuntansi', sks: 2, dosen_id: 3, kelas_id: 1, target_pertemuan: 17 },
      { id: 4, kode_mk: 'MKB601223', nama_mk: 'Technopreneurship', sks: 2, dosen_id: 4, kelas_id: 1, target_pertemuan: 17 },
      { id: 5, kode_mk: 'MKB401218', nama_mk: 'Rekayasa Perangkat Lunak', sks: 2, dosen_id: 6, kelas_id: 1, target_pertemuan: 17 },
      { id: 6, kode_mk: 'MPB501203', nama_mk: 'Sistem Informasi Manajemen', sks: 2, dosen_id: 5, kelas_id: 1, target_pertemuan: 17 },
      { id: 7, kode_mk: 'MKK401209', nama_mk: 'Manajemen Sumberdaya Informasi', sks: 2, dosen_id: 7, kelas_id: 1, target_pertemuan: 17 },
    ],
    roster: [
      { id: 1, mata_kuliah_id: 1, dosen_id: 1, kelas_id: 1, ruangan_id: 1, semester: 5, hari: 'Jumat', jam_mulai: '09:00', jam_selesai: '10:30', sks: 2, jenis_jadwal: 'NORMAL', status_aktif: 1 },
      { id: 2, mata_kuliah_id: 2, dosen_id: 2, kelas_id: 1, ruangan_id: 2, semester: 5, hari: 'Jumat', jam_mulai: '14:00', jam_selesai: '15:30', sks: 2, jenis_jadwal: 'NORMAL', status_aktif: 1 },
      { id: 3, mata_kuliah_id: 3, dosen_id: 3, kelas_id: 1, ruangan_id: 3, semester: 5, hari: 'Jumat', jam_mulai: '10:30', jam_selesai: '12:00', sks: 2, jenis_jadwal: 'NORMAL', status_aktif: 1 },
      { id: 4, mata_kuliah_id: 4, dosen_id: 4, kelas_id: 1, ruangan_id: 1, semester: 5, hari: 'Sabtu', jam_mulai: '09:00', jam_selesai: '10:30', sks: 2, jenis_jadwal: 'NORMAL', status_aktif: 1 },
      { id: 5, mata_kuliah_id: 6, dosen_id: 5, kelas_id: 1, ruangan_id: 2, semester: 5, hari: 'Sabtu', jam_mulai: '15:30', jam_selesai: '17:00', sks: 2, jenis_jadwal: 'NORMAL', status_aktif: 1 },
      { id: 6, mata_kuliah_id: 5, dosen_id: 6, kelas_id: 1, ruangan_id: 1, semester: 5, hari: 'Sabtu', jam_mulai: '10:30', jam_selesai: '12:00', sks: 2, jenis_jadwal: 'NORMAL', status_aktif: 1 },
      { id: 7, mata_kuliah_id: 7, dosen_id: 7, kelas_id: 1, ruangan_id: 6, semester: 5, hari: 'Sabtu', jam_mulai: '14:00', jam_selesai: '15:30', sks: 2, jenis_jadwal: 'NORMAL', status_aktif: 1 },
    ],
    jadwal_ujian: [
      {
        id: 1,
        jenis_ujian: 'UAS',
        mata_kuliah_id: 1,
        dosen_id: 1,
        kelas_id: 1,
        ruangan_id: 1,
        semester: 5,
        tanggal_ujian: '2027-01-08',
        hari: 'Jumat',
        jam_mulai: '09:00',
        jam_selesai: '10:30',
        sks: 2,
        jumlah_pertemuan: 1,
        status_ujian: 'TERJADWAL',
        catatan: 'Ujian Akhir Semester (1 Pertemuan)',
        created_at: new Date().toISOString(),
      },
    ],
    pertemuan: [],
    absensi_dosen: [],
    beban_pengganti: [],
    jadwal_pengganti: [],
    detail_pemenuhan: [],
    ai_predictions: [],
    ai_training_logs: [],
  };
}

function migrateExamTableIfMissing(db: LocalDB): LocalDB {
  let changed = false;
  if (!db.nextId || typeof db.nextId !== 'object') {
    db.nextId = {};
    changed = true;
  }
  if (!Array.isArray(db.jadwal_ujian)) {
    db.jadwal_ujian = [];
    db.nextId.jadwal_ujian = 1;
    const mkBi = db.mata_kuliah.find(
      (m) => m.nama_mk.toLowerCase() === 'bahasa indonesia' || m.kode_mk === 'MBB601203'
    );
    const ru302 = db.ruangan.find((r) => r.kode_ruangan === '302') || db.ruangan[0];
    if (mkBi && ru302) {
      const k = db.kelas.find((kl) => kl.id === mkBi.kelas_id);
      db.jadwal_ujian.push({
        id: allocId(db, 'jadwal_ujian'),
        jenis_ujian: 'UAS',
        mata_kuliah_id: mkBi.id,
        dosen_id: mkBi.dosen_id,
        kelas_id: mkBi.kelas_id,
        ruangan_id: ru302.id,
        semester: k?.semester || 5,
        tanggal_ujian: '2027-01-08',
        hari: 'Jumat',
        jam_mulai: '09:00',
        jam_selesai: '10:30',
        sks: mkBi.sks || 2,
        jumlah_pertemuan: 1,
        status_ujian: 'TERJADWAL',
        catatan: 'Ujian Akhir Semester (1 Pertemuan)',
        created_at: new Date().toISOString(),
      });
    }
    changed = true;
  } else if (!db.nextId.jadwal_ujian) {
    db.nextId.jadwal_ujian = db.jadwal_ujian.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    changed = true;
  }
  if (changed) {
    saveDb(db);
  }
  return db;
}

function loadDb(): LocalDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDB;
      if (parsed && Array.isArray(parsed.dosen) && Array.isArray(parsed.roster)) {
        return migrateExamTableIfMissing(parsed);
      }
    }
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as LocalDB;
      const isOldPlaceholder =
        legacy &&
        legacy.dosen?.length === 2 &&
        legacy.roster?.length === 2 &&
        (legacy.absensi_dosen?.length || 0) === 0 &&
        legacy.mata_kuliah?.some((m) => m.kode_mk === 'MK-501');
      if (legacy && Array.isArray(legacy.dosen) && !isOldPlaceholder) {
        const migrated = migrateExamTableIfMissing(legacy);
        saveDb(migrated);
        return migrated;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  const initial = createInitialDb();
  saveDb(initial);
  return initial;
}

function saveDb(db: LocalDB): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

function allocId(db: LocalDB, table: string): number {
  const cur = db.nextId[table] || 1;
  db.nextId[table] = cur + 1;
  return cur;
}

function normalizeTime(value: string): string {
  const cleaned = String(value || '').trim().replace('.', ':');
  const match = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return '';
  const hh = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  return a1 < b2 && b1 < a2;
}

function getDayNameFromDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const map = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return map[dt.getDay()] ?? 'Senin';
}

function detectRosterConflicts(
  db: LocalDB,
  params: {
    hari: string;
    jam_mulai: string;
    jam_selesai: string;
    ruangan_id: number;
    dosen_id: number;
    kelas_id: number;
    excludeRosterId?: number;
  }
) {
  const conflicts: Array<{
    type: 'RUANGAN' | 'DOSEN' | 'KELAS';
    message: string;
    conflicting_roster_id: number;
    mata_kuliah: string;
    jam_mulai: string;
    jam_selesai: string;
  }> = [];

  for (const r of db.roster) {
    if (r.status_aktif !== 1 || r.hari !== params.hari) continue;
    if (params.excludeRosterId && r.id === params.excludeRosterId) continue;
    if (!timesOverlap(params.jam_mulai, params.jam_selesai, r.jam_mulai, r.jam_selesai)) continue;

    const mk = db.mata_kuliah.find((m) => m.id === r.mata_kuliah_id);
    const dosen = db.dosen.find((d) => d.id === r.dosen_id);
    const kelas = db.kelas.find((k) => k.id === r.kelas_id);
    const ruang = db.ruangan.find((ru) => ru.id === r.ruangan_id);
    const namaMk = mk?.nama_mk || 'Mata Kuliah';

    if (r.ruangan_id === params.ruangan_id) {
      conflicts.push({
        type: 'RUANGAN',
        message: `Ruang ${ruang?.kode_ruangan || ''} sudah dipakai ${namaMk} (${r.jam_mulai}–${r.jam_selesai}).`,
        conflicting_roster_id: r.id,
        mata_kuliah: namaMk,
        jam_mulai: r.jam_mulai,
        jam_selesai: r.jam_selesai,
      });
    }
    if (r.dosen_id === params.dosen_id) {
      const fullDosen = dosen?.gelar ? `${dosen.nama}, ${dosen.gelar}` : dosen?.nama || 'Dosen';
      conflicts.push({
        type: 'DOSEN',
        message: `${fullDosen} sedang mengajar ${namaMk} pada ${r.jam_mulai}–${r.jam_selesai}.`,
        conflicting_roster_id: r.id,
        mata_kuliah: namaMk,
        jam_mulai: r.jam_mulai,
        jam_selesai: r.jam_selesai,
      });
    }
    if (r.kelas_id === params.kelas_id) {
      conflicts.push({
        type: 'KELAS',
        message: `Kelas ${kelas?.nama_kelas || ''} sudah memiliki jadwal ${namaMk} (${r.jam_mulai}–${r.jam_selesai}).`,
        conflicting_roster_id: r.id,
        mata_kuliah: namaMk,
        jam_mulai: r.jam_mulai,
        jam_selesai: r.jam_selesai,
      });
    }
  }

  return conflicts;
}

function enrichRoster(db: LocalDB, r: Roster) {
  const mk = db.mata_kuliah.find((m) => m.id === r.mata_kuliah_id);
  const d = db.dosen.find((ds) => ds.id === r.dosen_id);
  const k = db.kelas.find((kl) => kl.id === r.kelas_id);
  const ru = db.ruangan.find((rm) => rm.id === r.ruangan_id);
  return {
    ...r,
    kode_mk: mk?.kode_mk || '',
    nama_mk: mk?.nama_mk || '',
    target_pertemuan: mk?.target_pertemuan || 17,
    nidn: d?.nidn || '',
    dosen_nama: d?.nama || '',
    dosen_gelar: d?.gelar || '',
    nama_kelas: k?.nama_kelas || '',
    tahun_akademik: k?.tahun_akademik || '',
    program_studi: k?.program_studi || '',
    kode_ruangan: ru?.kode_ruangan || '',
    nama_ruangan: ru?.nama_ruangan || '',
    lokasi: ru?.lokasi || '',
  };
}

function detectExamConflicts(
  db: LocalDB,
  params: {
    tanggal_ujian: string;
    jam_mulai: string;
    jam_selesai: string;
    ruangan_id: number;
    dosen_id: number;
    kelas_id: number;
    mata_kuliah_id: number;
    jenis_ujian: 'UTS' | 'UAS';
    excludeExamId?: number;
  }
) {
  const conflicts: Array<{
    type: 'RUANGAN' | 'DOSEN' | 'KELAS' | 'DUPLIKAT';
    message: string;
  }> = [];

  for (const ju of db.jadwal_ujian) {
    if (ju.status_ujian === 'DIBATALKAN') continue;
    if (params.excludeExamId && ju.id === params.excludeExamId) continue;

    const mk = db.mata_kuliah.find((m) => m.id === ju.mata_kuliah_id);
    const namaMk = mk?.nama_mk || 'Mata Kuliah';

    if (ju.mata_kuliah_id === params.mata_kuliah_id && ju.jenis_ujian === params.jenis_ujian) {
      conflicts.push({
        type: 'DUPLIKAT',
        message: `${params.jenis_ujian} untuk ${namaMk} sudah dijadwalkan pada ${ju.tanggal_ujian} (1 pertemuan).`,
      });
    }

    if (ju.tanggal_ujian !== params.tanggal_ujian) continue;
    if (!timesOverlap(params.jam_mulai, params.jam_selesai, ju.jam_mulai, ju.jam_selesai)) continue;

    const dosen = db.dosen.find((d) => d.id === ju.dosen_id);
    const kelas = db.kelas.find((k) => k.id === ju.kelas_id);
    const ruang = db.ruangan.find((ru) => ru.id === ju.ruangan_id);

    if (ju.ruangan_id === params.ruangan_id) {
      conflicts.push({
        type: 'RUANGAN',
        message: `Ruang ${ruang?.kode_ruangan || ''} pada ${params.tanggal_ujian} sudah dipakai ${ju.jenis_ujian} ${namaMk} (${ju.jam_mulai}–${ju.jam_selesai}).`,
      });
    }
    if (ju.dosen_id === params.dosen_id) {
      const fullDosen = dosen?.gelar ? `${dosen.nama}, ${dosen.gelar}` : dosen?.nama || 'Dosen';
      conflicts.push({
        type: 'DOSEN',
        message: `${fullDosen} sedang mengawas ${ju.jenis_ujian} ${namaMk} pada ${ju.jam_mulai}–${ju.jam_selesai}.`,
      });
    }
    if (ju.kelas_id === params.kelas_id) {
      conflicts.push({
        type: 'KELAS',
        message: `Kelas ${kelas?.nama_kelas || ''} sudah memiliki ujian ${ju.jenis_ujian} ${namaMk} (${ju.jam_mulai}–${ju.jam_selesai}).`,
      });
    }
  }

  return conflicts;
}

function enrichExam(db: LocalDB, ju: JadwalUjian) {
  const mk = db.mata_kuliah.find((m) => m.id === ju.mata_kuliah_id);
  const d = db.dosen.find((ds) => ds.id === ju.dosen_id);
  const k = db.kelas.find((kl) => kl.id === ju.kelas_id);
  const ru = db.ruangan.find((rm) => rm.id === ju.ruangan_id);
  return {
    ...ju,
    kode_mk: mk?.kode_mk || '',
    nama_mk: mk?.nama_mk || '',
    nidn: d?.nidn || '',
    dosen_nama: d?.nama || '',
    dosen_gelar: d?.gelar || '',
    nama_kelas: k?.nama_kelas || '',
    tahun_akademik: k?.tahun_akademik || '',
    program_studi: k?.program_studi || '',
    kode_ruangan: ru?.kode_ruangan || '',
    nama_ruangan: ru?.nama_ruangan || '',
    lokasi: ru?.lokasi || '',
  };
}

function getPendingConfirmations(db: LocalDB, targetDate?: string) {
  const today = targetDate || new Date().toISOString().slice(0, 10);
  const nowTime = new Date().toTimeString().slice(0, 5);
  const todayDayName = getDayNameFromDate(today);

  const explicitPending = db.absensi_dosen
    .filter((a) => a.status_kehadiran === 'MENUNGGU_KONFIRMASI')
    .map((a) => {
      const r = db.roster.find((ro) => ro.id === a.roster_id);
      const mk = db.mata_kuliah.find((m) => m.id === a.mata_kuliah_id);
      const d = db.dosen.find((ds) => ds.id === a.dosen_id);
      const k = r ? db.kelas.find((kl) => kl.id === r.kelas_id) : undefined;
      const ru = r ? db.ruangan.find((rm) => rm.id === r.ruangan_id) : undefined;
      return {
        absensi_id: a.id,
        roster_id: a.roster_id || 0,
        tanggal: a.tanggal,
        status_kehadiran: a.status_kehadiran,
        hari: r?.hari || '',
        jam_mulai: r?.jam_mulai || '',
        jam_selesai: r?.jam_selesai || '',
        sks: r?.sks || mk?.sks || 2,
        jenis_jadwal: r?.jenis_jadwal || 'NORMAL',
        nama_mk: mk?.nama_mk || '',
        kode_mk: mk?.kode_mk || '',
        dosen_nama: d?.nama || '',
        dosen_gelar: d?.gelar || '',
        nama_kelas: k?.nama_kelas || '',
        kode_ruangan: ru?.kode_ruangan || '',
      };
    });

  const unrecordedToday = db.roster
    .filter(
      (r) =>
        r.status_aktif === 1 &&
        r.hari === todayDayName &&
        r.jam_selesai <= nowTime &&
        !db.absensi_dosen.some((a) => a.roster_id === r.id && a.tanggal === today)
    )
    .map((r) => {
      const er = enrichRoster(db, r);
      return {
        absensi_id: null,
        roster_id: r.id,
        tanggal: today,
        status_kehadiran: 'MENUNGGU_KONFIRMASI',
        hari: r.hari,
        jam_mulai: r.jam_mulai,
        jam_selesai: r.jam_selesai,
        sks: r.sks,
        jenis_jadwal: r.jenis_jadwal,
        nama_mk: er.nama_mk,
        kode_mk: er.kode_mk,
        dosen_nama: er.dosen_nama,
        dosen_gelar: er.dosen_gelar,
        nama_kelas: er.nama_kelas,
        kode_ruangan: er.kode_ruangan,
      };
    });

  return [...explicitPending, ...unrecordedToday];
}

function recomputeBebanStatus(b: BebanPengganti) {
  if (b.sks_terlaksana >= b.sks_tertinggal) b.status_beban = 'SELESAI';
  else if (b.sks_terjadwal >= b.sks_tertinggal) b.status_beban = 'TERJADWAL_PENUH';
  else if (b.sks_terjadwal > 0 || b.sks_terlaksana > 0) b.status_beban = 'SEBAGIAN_TERJADWAL';
  else b.status_beban = 'BELUM_DIGANTI';
}

function confirmReplacement(
  db: LocalDB,
  id: number,
  status_pengganti: 'TERLAKSANA' | 'TIDAK_HADIR' | 'DIBATALKAN',
  catatan = ''
) {
  const jp = db.jadwal_pengganti.find((j) => j.id === id);
  if (!jp) throw new Error('Jadwal pengganti tidak ditemukan.');
  if (jp.status_pengganti !== 'TERJADWAL') {
    throw new Error(`Jadwal pengganti sudah berstatus ${jp.status_pengganti}.`);
  }

  const nowIso = new Date().toISOString();
  const details = db.detail_pemenuhan.filter((dp) => dp.jadwal_pengganti_id === jp.id);

  jp.status_pengganti = status_pengganti;
  jp.waktu_konfirmasi = nowIso;
  if (catatan) jp.catatan = catatan;

  if (status_pengganti === 'TERLAKSANA') {
    for (const d of details) {
      d.status_alokasi = 'TERLAKSANA';
      const b = db.beban_pengganti.find((bp) => bp.id === d.beban_pengganti_id);
      if (b) {
        b.sks_terlaksana += d.sks_dialokasikan;
        recomputeBebanStatus(b);
      }
    }

    if (jp.jumlah_pertemuan_dipenuhi > 0) {
      const hasExisting = jp.roster_id
        ? db.pertemuan.some((p) => p.roster_id === jp.roster_id && p.status_pertemuan === 'TERLAKSANA')
        : false;
      if (!hasExisting) {
        const maxKe = db.pertemuan
          .filter((p) => p.mata_kuliah_id === jp.mata_kuliah_id)
          .reduce((m, p) => Math.max(m, p.pertemuan_ke), 0);
        for (let i = 1; i <= jp.jumlah_pertemuan_dipenuhi; i++) {
          db.pertemuan.push({
            id: allocId(db, 'pertemuan'),
            roster_id: jp.roster_id,
            mata_kuliah_id: jp.mata_kuliah_id,
            pertemuan_ke: maxKe + i,
            tanggal: jp.tanggal_rencana,
            status_pertemuan: 'TERLAKSANA',
            sumber: 'PENGGANTI',
            catatan: `Pemenuhan jadwal pengganti #${jp.id}`,
          });
        }
      }
    }
  } else {
    for (const d of details) {
      d.status_alokasi = 'DIBATALKAN';
      const b = db.beban_pengganti.find((bp) => bp.id === d.beban_pengganti_id);
      if (b) {
        b.sks_terjadwal = Math.max(0, b.sks_terjadwal - d.sks_dialokasikan);
        recomputeBebanStatus(b);
      }
    }
  }

  if (jp.roster_id) {
    const r = db.roster.find((ro) => ro.id === jp.roster_id);
    if (r) r.status_aktif = 0;
  }

  return jp;
}

function getAnalyticsOverview(db: LocalDB) {
  const confirmedAbs = db.absensi_dosen.filter(
    (a) => a.status_kehadiran === 'HADIR' || a.status_kehadiran === 'TIDAK_HADIR'
  );
  const sampleCount = confirmedAbs.length;
  const absenceCount = confirmedAbs.filter((a) => a.status_kehadiran === 'TIDAK_HADIR').length;
  const hadirCount = confirmedAbs.filter((a) => a.status_kehadiran === 'HADIR').length;

  const actualSummary = db.dosen
    .filter((d) => d.status_aktif === 1)
    .sort((a, b) => a.nama.localeCompare(b.nama))
    .map((d) => {
      const hadir = db.absensi_dosen.filter(
        (a) => a.dosen_id === d.id && a.status_kehadiran === 'HADIR'
      ).length;
      const tidak_hadir = db.absensi_dosen.filter(
        (a) => a.dosen_id === d.id && a.status_kehadiran === 'TIDAK_HADIR'
      ).length;
      const perubahan_jadwal = db.roster.filter(
        (r) => r.dosen_id === d.id && r.jenis_jadwal === 'PENGGANTI'
      ).length;
      const dBeban = db.beban_pengganti.filter((b) => b.dosen_id === d.id);
      const sks_tertinggal = dBeban.reduce((s, b) => s + b.sks_tertinggal, 0);
      const sks_terlaksana = dBeban.reduce((s, b) => s + b.sks_terlaksana, 0);
      const total = hadir + tidak_hadir;
      return {
        id: d.id,
        full_name: d.gelar ? `${d.nama}, ${d.gelar}` : d.nama,
        total_sessions: total,
        hadir,
        tidak_hadir,
        attendance_rate: total > 0 ? Number(((hadir / total) * 100).toFixed(1)) : null,
        absence_rate: total > 0 ? Number(((tidak_hadir / total) * 100).toFixed(1)) : null,
        sks_tertinggal,
        sks_terlaksana,
        remaining_sks: Math.max(0, sks_tertinggal - sks_terlaksana),
        replacement_completion_rate:
          sks_tertinggal > 0 ? Number(((sks_terlaksana / sks_tertinggal) * 100).toFixed(1)) : 100,
        perubahan_jadwal,
      };
    });

  // K-Means Clustering
  const activeWithData = actualSummary.filter((l) => l.total_sessions > 0);
  let clusters: {
    ready: boolean;
    reason?: string;
    assignments: Array<{
      dosen_id: number;
      dosen_name: string;
      cluster: string;
      absence_rate: number;
      replacement_completion_rate: number;
      schedule_changes: number;
    }>;
  };
  if (activeWithData.length < 2) {
    clusters = {
      ready: false,
      reason: 'Dibutuhkan minimal 2 dosen dengan riwayat kehadiran untuk pengelompokan K-Means.',
      assignments: [],
    };
  } else {
    const points = activeWithData.map((l) => [
      (l.absence_rate ?? 0) / 100,
      1 - l.replacement_completion_rate / 100,
      Math.min(1, l.perubahan_jadwal / 5),
    ]);
    const k = Math.min(3, points.length);
    const sortedIdx = [...points.keys()].sort((a, b) => points[a][0] - points[b][0]);
    const centroids = [
      [...points[sortedIdx[0]]],
      ...(k >= 2 ? [[...points[sortedIdx[Math.floor(sortedIdx.length / 2)]]]] : []),
      ...(k === 3 ? [[...points[sortedIdx[sortedIdx.length - 1]]]] : []),
    ];
    const labels = new Array(points.length).fill(0);
    for (let iter = 0; iter < 15; iter++) {
      let changed = false;
      for (let i = 0; i < points.length; i++) {
        let bestC = 0;
        let bestDist = Infinity;
        for (let c = 0; c < k; c++) {
          const d =
            (points[i][0] - centroids[c][0]) ** 2 +
            (points[i][1] - centroids[c][1]) ** 2 +
            (points[i][2] - centroids[c][2]) ** 2;
          if (d < bestDist) {
            bestDist = d;
            bestC = c;
          }
        }
        if (labels[i] !== bestC) {
          labels[i] = bestC;
          changed = true;
        }
      }
      if (!changed) break;
      for (let c = 0; c < k; c++) {
        const members = points.filter((_, idx) => labels[idx] === c);
        if (members.length > 0) {
          centroids[c] = [
            members.reduce((s, p) => s + p[0], 0) / members.length,
            members.reduce((s, p) => s + p[1], 0) / members.length,
            members.reduce((s, p) => s + p[2], 0) / members.length,
          ];
        }
      }
    }
    const centroidOrder = centroids
      .map((c, idx) => ({ idx, score: c[0] * 0.6 + c[1] * 0.4 }))
      .sort((a, b) => a.score - b.score);
    const labelNames = ['Konsisten', 'Fluktuatif', 'Risiko Tinggi'];
    const rankMap = new Map<number, string>();
    centroidOrder.forEach((item, rank) => {
      rankMap.set(item.idx, labelNames[Math.min(rank, labelNames.length - 1)]);
    });
    clusters = {
      ready: true,
      assignments: activeWithData.map((l, idx) => ({
        dosen_id: l.id,
        dosen_name: l.full_name,
        cluster: rankMap.get(labels[idx]) || 'Konsisten',
        absence_rate: l.absence_rate ?? 0,
        replacement_completion_rate: l.replacement_completion_rate,
        schedule_changes: l.perubahan_jadwal,
      })),
    };
  }

  // Z-Score Anomaly Detection
  const anomalies: Array<{
    dosen_id: number;
    dosen_name: string;
    type: string;
    severity: 'TINGGI' | 'SEDANG';
    description: string;
  }> = [];
  if (activeWithData.length > 0) {
    const rates = activeWithData.map((l) => l.absence_rate ?? 0);
    const mean = rates.reduce((s, r) => s + r, 0) / rates.length;
    const std = Math.sqrt(rates.reduce((s, r) => s + (r - mean) ** 2, 0) / rates.length);
    for (const l of activeWithData) {
      const rate = l.absence_rate ?? 0;
      const zScore = std > 0 ? (rate - mean) / std : 0;
      if ((zScore >= 1.2 && rate >= 25) || rate >= 40) {
        anomalies.push({
          dosen_id: l.id,
          dosen_name: l.full_name,
          type: 'Lonjakan Ketidakhadiran',
          severity: rate >= 40 ? 'TINGGI' : 'SEDANG',
          description: `Tingkat ketidakhadiran ${rate}% (${l.tidak_hadir} dari ${l.total_sessions} sesi), berada di atas rata-rata ${mean.toFixed(1)}%.`,
        });
      }
      if (l.remaining_sks >= 4) {
        anomalies.push({
          dosen_id: l.id,
          dosen_name: l.full_name,
          type: 'Akumulasi Beban Pengganti',
          severity: l.remaining_sks >= 6 ? 'TINGGI' : 'SEDANG',
          description: `Terdapat ${l.remaining_sks} SKS tertinggal yang belum diselesaikan dan berisiko menumpuk.`,
        });
      }
    }
  }

  // Linear regression trend
  const byDate = new Map<string, number>();
  for (const b of db.beban_pengganti) {
    const abs = db.absensi_dosen.find((a) => a.id === b.absensi_id);
    if (abs) {
      byDate.set(abs.tanggal, (byDate.get(abs.tanggal) || 0) + b.sks_tertinggal);
    }
  }
  const trendRows = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([tanggal, sks_missed]) => ({ tanggal, sks_missed }));

  let sksTrend;
  if (trendRows.length < 2) {
    sksTrend = {
      sufficient: false,
      history: trendRows,
      slope: 0,
      direction: 'Belum cukup data historis untuk regresi tren SKS tertinggal.',
      projected_next_sks: null,
    };
  } else {
    const n = trendRows.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    let cumulative = 0;
    const series = trendRows.map((r, i) => {
      cumulative += r.sks_missed;
      sumX += i;
      sumY += cumulative;
      sumXY += i * cumulative;
      sumXX += i * i;
      return { tanggal: r.tanggal, sks_missed: r.sks_missed, cumulative_sks: cumulative };
    });
    const denom = n * sumXX - sumX * sumX;
    const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
    const intercept = (sumY - slope * sumX) / n;
    const projectedNext = Math.max(0, Number((slope * n + intercept).toFixed(1)));
    sksTrend = {
      sufficient: true,
      history: series,
      slope: Number(slope.toFixed(2)),
      direction:
        slope > 0.5
          ? 'Meningkat (perlu percepatan jadwal pengganti)'
          : slope > 0
            ? 'Naik landai'
            : 'Stabil',
      projected_next_sks: projectedNext,
    };
  }

  const courseRisks = db.mata_kuliah.map((mk) => {
    const d = db.dosen.find((ds) => ds.id === mk.dosen_id);
    const k = db.kelas.find((kl) => kl.id === mk.kelas_id);
    const terlaksana = db.pertemuan.filter(
      (p) => p.mata_kuliah_id === mk.id && p.status_pertemuan === 'TERLAKSANA'
    ).length;
    const tidakHadir = db.pertemuan.filter(
      (p) => p.mata_kuliah_id === mk.id && p.status_pertemuan === 'TIDAK_HADIR'
    ).length;
    const sisaSks = db.beban_pengganti
      .filter((b) => b.mata_kuliah_id === mk.id)
      .reduce((s, b) => s + (b.sks_tertinggal - b.sks_terlaksana), 0);
    const totalDoneOrMissed = terlaksana + tidakHadir;
    const ratio = totalDoneOrMissed > 0 ? terlaksana / totalDoneOrMissed : 1;
    const risk_status =
      sisaSks >= 4 || (totalDoneOrMissed >= 3 && ratio < 0.75)
        ? 'BERISIKO'
        : sisaSks > 0
          ? 'PERLU_PENGGANTI'
          : 'AMAN';
    return {
      id: mk.id,
      kode_mk: mk.kode_mk,
      nama_mk: mk.nama_mk,
      dosen_full: d?.gelar ? `${d.nama}, ${d.gelar}` : d?.nama || '',
      nama_kelas: k?.nama_kelas || '',
      terlaksana,
      target_pertemuan: mk.target_pertemuan,
      sisa_sks: sisaSks,
      risk_status,
    };
  });

  const predictions = [...db.ai_predictions]
    .sort((a, b) => b.risk_score - a.risk_score)
    .map((p) => {
      const d = db.dosen.find((ds) => ds.id === p.dosen_id);
      const mk = p.mata_kuliah_id
        ? db.mata_kuliah.find((m) => m.id === p.mata_kuliah_id)
        : undefined;
      return {
        ...p,
        dosen_nama: d?.nama || '',
        dosen_gelar: d?.gelar || '',
        nama_mk: mk?.nama_mk || null,
      };
    });

  const trainingLogs = [...db.ai_training_logs].sort((a, b) => b.id - a.id).slice(0, 10);

  return {
    data_status: {
      sample_count: sampleCount,
      hadir_count: hadirCount,
      tidak_hadir_count: absenceCount,
      min_required_samples: MIN_TRAINING_SAMPLES,
      is_sufficient_for_ml: sampleCount >= MIN_TRAINING_SAMPLES,
      has_class_variance: absenceCount > 0 && hadirCount > 0,
      message:
        sampleCount >= MIN_TRAINING_SAMPLES
          ? 'Data historis mencukupi untuk pelatihan dan evaluasi model lokal.'
          : `Model ML membutuhkan minimal ${MIN_TRAINING_SAMPLES} rekaman kehadiran terkonfirmasi (Hadir / Tidak Hadir). Saat ini tersedia ${sampleCount} rekaman.`,
    },
    actual_lecturer_stats: actualSummary,
    clusters,
    anomalies,
    workload_forecasting: {
      sks_trend: sksTrend,
      course_risks: courseRisks,
    },
    predictions,
    latest_training: trainingLogs[0] || null,
    training_logs: trainingLogs,
  };
}

function answerFromLocalSnapshot(
  question: string,
  data: {
    lecturers: Array<{
      id: number;
      nidn: string;
      nama: string;
      gelar: string;
      hadir: number;
      tidak_hadir: number;
      total_sks_tertinggal: number;
      sks_terjadwal: number;
      sks_terlaksana: number;
    }>;
    courses: Array<{
      kode_mk: string;
      nama_mk: string;
      sks: number;
      target_pertemuan: number;
      nama_kelas: string;
      semester: number;
      dosen: string;
      pertemuan_terlaksana: number;
    }>;
    rosters: Array<{
      hari: string;
      jam_mulai: string;
      jam_selesai: string;
      sks: number;
      jenis_jadwal: string;
      nama_mk: string;
      nama_kelas: string;
      kode_ruangan: string;
      dosen: string;
    }>;
    replacements: Array<{
      tanggal_rencana: string;
      hari: string;
      jam_mulai: string;
      jam_selesai: string;
      sks_diganti: number;
      status_pengganti: string;
      nama_mk: string;
      nama_kelas: string;
      kode_ruangan: string;
      dosen: string;
    }>;
    rooms: Array<{
      kode_ruangan: string;
      nama_ruangan: string;
      kapasitas: number;
      lokasi: string;
      status_ruangan: string;
    }>;
  }
): string {
  const q = question.toLowerCase();

  const matchedLecturer = data.lecturers.find(
    (l) =>
      q.includes(l.nama.toLowerCase()) ||
      l.nama
        .toLowerCase()
        .split(/\s+/)
        .some((part) => part.length > 2 && q.includes(part))
  );

  if (
    matchedLecturer &&
    (q.includes('sks') || q.includes('tertinggal') || q.includes('pengganti') || q.includes('hadir'))
  ) {
    const fullName = matchedLecturer.gelar
      ? `${matchedLecturer.nama}, ${matchedLecturer.gelar}`
      : matchedLecturer.nama;
    const sisa = Math.max(0, matchedLecturer.total_sks_tertinggal - matchedLecturer.sks_terlaksana);
    const total = matchedLecturer.hadir + matchedLecturer.tidak_hadir;
    const pct = total > 0 ? `${((matchedLecturer.hadir / total) * 100).toFixed(1)}%` : 'belum ada sesi tercatat';
    return (
      `Ringkasan untuk ${fullName}:\n` +
      `- Total SKS tertinggal: ${matchedLecturer.total_sks_tertinggal} SKS\n` +
      `- SKS pengganti dijadwalkan: ${matchedLecturer.sks_terjadwal} SKS\n` +
      `- SKS pengganti terlaksana: ${matchedLecturer.sks_terlaksana} SKS\n` +
      `- Sisa SKS wajib diganti: ${sisa} SKS\n` +
      `- Kehadiran: ${matchedLecturer.hadir} hadir, ${matchedLecturer.tidak_hadir} tidak hadir (${pct})`
    );
  }

  if (q.includes('sering') && (q.includes('tidak hadir') || q.includes('absen'))) {
    const sorted = [...data.lecturers].sort((a, b) => b.tidak_hadir - a.tidak_hadir);
    if (sorted.every((l) => l.tidak_hadir === 0)) {
      return 'Saat ini belum ada dosen yang tercatat tidak hadir di penyimpanan lokal.';
    }
    const lines = sorted
      .filter((l) => l.tidak_hadir > 0)
      .map(
        (l) =>
          `- ${l.nama}${l.gelar ? `, ${l.gelar}` : ''}: ${l.tidak_hadir} kali tidak hadir (${l.total_sks_tertinggal} SKS tertinggal)`
      );
    return `Daftar dosen berdasarkan frekuensi ketidakhadiran:\n${lines.join('\n')}`;
  }

  if (q.includes('persentase') && q.includes('hadir')) {
    const lines = data.lecturers.map((l) => {
      const total = l.hadir + l.tidak_hadir;
      const pct = total > 0 ? `${((l.hadir / total) * 100).toFixed(1)}% (${l.hadir}/${total})` : 'Belum ada sesi';
      return `- ${l.nama}${l.gelar ? `, ${l.gelar}` : ''}: ${pct}`;
    });
    return `Persentase kehadiran dosen saat ini:\n${lines.join('\n')}`;
  }

  if (q.includes('17') || q.includes('pertemuan') || q.includes('mata kuliah')) {
    const incomplete = data.courses.filter((c) => c.pertemuan_terlaksana < c.target_pertemuan);
    if (incomplete.length === 0) {
      return 'Seluruh mata kuliah telah mencapai target pertemuan masing-masing.';
    }
    const lines = incomplete.map(
      (c) =>
        `- ${c.nama_mk} (${c.kode_mk}, Kelas ${c.nama_kelas}): ${c.pertemuan_terlaksana}/${c.target_pertemuan} pertemuan terlaksana`
    );
    return `Mata kuliah yang belum mencapai target pertemuan:\n${lines.join('\n')}`;
  }

  if (q.includes('pengganti')) {
    if (data.replacements.length === 0) {
      return 'Belum ada jadwal pengganti yang tercatat di penyimpanan lokal.';
    }
    const lines = data.replacements.map(
      (r) =>
        `- ${r.tanggal_rencana} (${r.hari} ${r.jam_mulai}–${r.jam_selesai}) · ${r.nama_mk} · ${r.sks_diganti} SKS · Ruang ${r.kode_ruangan} · Status: ${r.status_pengganti}`
    );
    return `Daftar jadwal pengganti:\n${lines.join('\n')}`;
  }

  const days = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
  const matchedDay = days.find((d) => q.includes(d));
  if (q.includes('ruang') || matchedDay) {
    const dayTitle = matchedDay ? matchedDay.charAt(0).toUpperCase() + matchedDay.slice(1) : null;
    const availRooms = data.rooms.filter((r) => r.status_ruangan === 'TERSEDIA');
    if (dayTitle) {
      const usedOnDay = data.rosters.filter((r) => r.hari.toLowerCase() === matchedDay);
      const usedCodes = new Set(usedOnDay.map((r) => r.kode_ruangan));
      const totallyFree = availRooms.filter((r) => !usedCodes.has(r.kode_ruangan));
      const freeText =
        totallyFree.length > 0
          ? totallyFree.map((r) => `Ruang ${r.kode_ruangan} (${r.nama_ruangan})`).join(', ')
          : 'Tidak ada ruangan yang kosong seharian penuh, namun beberapa slot jam masih tersedia.';
      const usedText =
        usedOnDay.length > 0
          ? usedOnDay
              .map((u) => `Ruang ${u.kode_ruangan} terpakai ${u.jam_mulai}–${u.jam_selesai} (${u.nama_mk})`)
              .join('; ')
          : 'Belum ada roster terjadwal pada hari tersebut.';
      return `Ketersediaan ruangan hari ${dayTitle}:\n- Kosong penuh: ${freeText}\n- Jadwal terisi: ${usedText}`;
    }
    return `Ruangan aktif tersedia: ${availRooms.map((r) => `${r.kode_ruangan} (${r.kapasitas} kursi)`).join(', ')}`;
  }

  return (
    `Ringkasan Data Lokal Smart Academic AI:\n` +
    `- Dosen aktif: ${data.lecturers.length}\n` +
    `- Mata kuliah: ${data.courses.length}\n` +
    `- Jadwal roster aktif: ${data.rosters.length}\n` +
    `- Jadwal pengganti: ${data.replacements.length}\n` +
    `- Ruangan: ${data.rooms.length}\n\n` +
    `Jadwal roster saat ini:\n` +
    data.rosters
      .map(
        (r) =>
          `- ${r.hari} ${r.jam_mulai}–${r.jam_selesai}: ${r.nama_mk} (${r.sks} SKS) · ${r.dosen} · Kelas ${r.nama_kelas} · Ruang ${r.kode_ruangan}`
      )
      .join('\n')
  );
}

export async function handleLocalApiRequest(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  body?: Record<string, unknown>,
  params?: Record<string, unknown>
): Promise<unknown> {
  const cleanPath = url.split('?')[0].replace(/^\/api/, '');
  const db = loadDb();

  // ================= MASTER DOSEN =================
  if (cleanPath === '/master/dosen' && method === 'GET') {
    const search = String(params?.search || '').trim().toLowerCase();
    const status = params?.status;
    let rows = [...db.dosen];
    if (search) {
      rows = rows.filter(
        (d) =>
          d.nidn.toLowerCase().includes(search) ||
          d.nama.toLowerCase().includes(search) ||
          d.email.toLowerCase().includes(search)
      );
    }
    if (status !== undefined && status !== '' && status !== 'all') {
      rows = rows.filter((d) => d.status_aktif === Number(status));
    }
    rows.sort((a, b) => a.nama.localeCompare(b.nama));
    return { data: rows };
  }

  if (cleanPath === '/master/dosen' && method === 'POST') {
    const { nidn, nama, gelar = '', email = '', telepon = '', status_aktif = 1 } = body || {};
    if (!nidn || !nama) throw new Error('NIDN/ID Dosen dan Nama wajib diisi.');
    if (db.dosen.some((d) => d.nidn === String(nidn).trim())) {
      throw new Error('NIDN sudah terdaftar.');
    }
    const created: Dosen = {
      id: allocId(db, 'dosen'),
      nidn: String(nidn).trim(),
      nama: String(nama).trim(),
      gelar: String(gelar).trim(),
      email: String(email).trim(),
      telepon: String(telepon).trim(),
      status_aktif: status_aktif ? 1 : 0,
    };
    db.dosen.push(created);
    saveDb(db);
    return { data: created };
  }

  const dosenIdMatch = cleanPath.match(/^\/master\/dosen\/(\d+)$/);
  if (dosenIdMatch && method === 'PUT') {
    const id = Number(dosenIdMatch[1]);
    const idx = db.dosen.findIndex((d) => d.id === id);
    if (idx === -1) throw new Error('Dosen tidak ditemukan.');
    const { nidn, nama, gelar = '', email = '', telepon = '', status_aktif = 1 } = body || {};
    if (!nidn || !nama) throw new Error('NIDN/ID Dosen dan Nama wajib diisi.');
    if (db.dosen.some((d) => d.id !== id && d.nidn === String(nidn).trim())) {
      throw new Error('NIDN sudah digunakan dosen lain.');
    }
    db.dosen[idx] = {
      id,
      nidn: String(nidn).trim(),
      nama: String(nama).trim(),
      gelar: String(gelar).trim(),
      email: String(email).trim(),
      telepon: String(telepon).trim(),
      status_aktif: status_aktif ? 1 : 0,
    };
    saveDb(db);
    return { data: db.dosen[idx] };
  }

  if (dosenIdMatch && method === 'DELETE') {
    const id = Number(dosenIdMatch[1]);
    if (
      db.mata_kuliah.some((m) => m.dosen_id === id) ||
      db.roster.some((r) => r.dosen_id === id) ||
      db.absensi_dosen.some((a) => a.dosen_id === id)
    ) {
      throw new Error(
        'Dosen tidak dapat dihapus karena masih terhubung dengan mata kuliah, roster, atau riwayat absensi.'
      );
    }
    db.dosen = db.dosen.filter((d) => d.id !== id);
    saveDb(db);
    return { message: 'Data dosen berhasil dihapus.' };
  }

  // ================= MASTER KELAS =================
  if (cleanPath === '/master/kelas' && method === 'GET') {
    let rows = [...db.kelas];
    const search = String(params?.search || '').trim().toLowerCase();
    const sem = params?.semester;
    if (search) {
      rows = rows.filter(
        (k) =>
          k.nama_kelas.toLowerCase().includes(search) ||
          k.program_studi.toLowerCase().includes(search) ||
          k.tahun_akademik.toLowerCase().includes(search)
      );
    }
    if (sem && sem !== 'all') {
      rows = rows.filter((k) => k.semester === Number(sem));
    }
    rows.sort((a, b) => a.semester - b.semester || a.nama_kelas.localeCompare(b.nama_kelas));
    return { data: rows };
  }

  if (cleanPath === '/master/kelas' && method === 'POST') {
    const { nama_kelas, semester, tahun_akademik, program_studi } = body || {};
    if (!nama_kelas || !semester || !tahun_akademik || !program_studi) {
      throw new Error('Nama kelas, semester, tahun akademik, dan program studi wajib diisi.');
    }
    const created: Kelas = {
      id: allocId(db, 'kelas'),
      nama_kelas: String(nama_kelas).trim(),
      semester: Number(semester),
      tahun_akademik: String(tahun_akademik).trim(),
      program_studi: String(program_studi).trim(),
    };
    db.kelas.push(created);
    saveDb(db);
    return { data: created };
  }

  const kelasIdMatch = cleanPath.match(/^\/master\/kelas\/(\d+)$/);
  if (kelasIdMatch && method === 'PUT') {
    const id = Number(kelasIdMatch[1]);
    const idx = db.kelas.findIndex((k) => k.id === id);
    if (idx === -1) throw new Error('Kelas tidak ditemukan.');
    const { nama_kelas, semester, tahun_akademik, program_studi } = body || {};
    if (!nama_kelas || !semester || !tahun_akademik || !program_studi) {
      throw new Error('Semua field kelas wajib diisi.');
    }
    db.kelas[idx] = {
      id,
      nama_kelas: String(nama_kelas).trim(),
      semester: Number(semester),
      tahun_akademik: String(tahun_akademik).trim(),
      program_studi: String(program_studi).trim(),
    };
    saveDb(db);
    return { data: db.kelas[idx] };
  }

  if (kelasIdMatch && method === 'DELETE') {
    const id = Number(kelasIdMatch[1]);
    if (db.mata_kuliah.some((m) => m.kelas_id === id) || db.roster.some((r) => r.kelas_id === id)) {
      throw new Error('Kelas tidak dapat dihapus karena masih digunakan oleh mata kuliah atau roster.');
    }
    db.kelas = db.kelas.filter((k) => k.id !== id);
    saveDb(db);
    return { message: 'Data kelas berhasil dihapus.' };
  }

  // ================= MASTER MATA KULIAH =================
  if (cleanPath === '/master/mata-kuliah' && method === 'GET') {
    const rows = db.mata_kuliah
      .map((mk) => {
        const d = db.dosen.find((ds) => ds.id === mk.dosen_id);
        const k = db.kelas.find((kl) => kl.id === mk.kelas_id);
        return {
          ...mk,
          dosen_nama: d?.nama || '',
          dosen_gelar: d?.gelar || '',
          nama_kelas: k?.nama_kelas || '',
          semester: k?.semester || 1,
          tahun_akademik: k?.tahun_akademik || '',
        };
      })
      .sort((a, b) => a.kode_mk.localeCompare(b.kode_mk));
    return { data: rows };
  }

  if (cleanPath === '/master/mata-kuliah' && method === 'POST') {
    const { kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan = 17 } = body || {};
    if (!kode_mk || !nama_mk || !sks || !dosen_id || !kelas_id) {
      throw new Error('Kode MK, nama mata kuliah, SKS, dosen, dan kelas wajib diisi.');
    }
    if (db.mata_kuliah.some((m) => m.kode_mk === String(kode_mk).trim())) {
      throw new Error('Kode mata kuliah sudah ada.');
    }
    const created: MataKuliah = {
      id: allocId(db, 'mata_kuliah'),
      kode_mk: String(kode_mk).trim(),
      nama_mk: String(nama_mk).trim(),
      sks: Number(sks),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
      target_pertemuan: Number(target_pertemuan) || 17,
    };
    db.mata_kuliah.push(created);
    saveDb(db);
    return { data: created };
  }

  const mkIdMatch = cleanPath.match(/^\/master\/mata-kuliah\/(\d+)$/);
  if (mkIdMatch && method === 'PUT') {
    const id = Number(mkIdMatch[1]);
    const idx = db.mata_kuliah.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error('Mata kuliah tidak ditemukan.');
    const { kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan = 17 } = body || {};
    if (!kode_mk || !nama_mk || !sks || !dosen_id || !kelas_id) {
      throw new Error('Semua field mata kuliah wajib diisi.');
    }
    db.mata_kuliah[idx] = {
      id,
      kode_mk: String(kode_mk).trim(),
      nama_mk: String(nama_mk).trim(),
      sks: Number(sks),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
      target_pertemuan: Number(target_pertemuan) || 17,
    };
    saveDb(db);
    return { data: db.mata_kuliah[idx] };
  }

  if (mkIdMatch && method === 'DELETE') {
    const id = Number(mkIdMatch[1]);
    if (db.roster.some((r) => r.mata_kuliah_id === id)) {
      throw new Error('Mata kuliah tidak dapat dihapus karena masih memiliki jadwal roster.');
    }
    db.mata_kuliah = db.mata_kuliah.filter((m) => m.id !== id);
    saveDb(db);
    return { message: 'Mata kuliah berhasil dihapus.' };
  }

  // ================= MASTER RUANGAN =================
  if (cleanPath === '/master/ruangan' && method === 'GET') {
    const rows = [...db.ruangan].sort((a, b) => a.kode_ruangan.localeCompare(b.kode_ruangan));
    return { data: rows };
  }

  if (cleanPath === '/master/ruangan' && method === 'POST') {
    const {
      kode_ruangan,
      nama_ruangan,
      kapasitas = 40,
      lokasi = '',
      status_ruangan = 'TERSEDIA',
    } = body || {};
    if (!kode_ruangan || !nama_ruangan) {
      throw new Error('Kode ruangan dan nama ruangan wajib diisi.');
    }
    if (db.ruangan.some((r) => r.kode_ruangan === String(kode_ruangan).trim())) {
      throw new Error('Kode ruangan sudah ada.');
    }
    const created: Ruangan = {
      id: allocId(db, 'ruangan'),
      kode_ruangan: String(kode_ruangan).trim(),
      nama_ruangan: String(nama_ruangan).trim(),
      kapasitas: Number(kapasitas) || 40,
      lokasi: String(lokasi).trim(),
      status_ruangan: String(status_ruangan) as Ruangan['status_ruangan'],
    };
    db.ruangan.push(created);
    saveDb(db);
    return { data: created };
  }

  const ruIdMatch = cleanPath.match(/^\/master\/ruangan\/(\d+)$/);
  if (ruIdMatch && method === 'PUT') {
    const id = Number(ruIdMatch[1]);
    const idx = db.ruangan.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Ruangan tidak ditemukan.');
    const {
      kode_ruangan,
      nama_ruangan,
      kapasitas = 40,
      lokasi = '',
      status_ruangan = 'TERSEDIA',
    } = body || {};
    if (!kode_ruangan || !nama_ruangan) {
      throw new Error('Kode dan nama ruangan wajib diisi.');
    }
    db.ruangan[idx] = {
      id,
      kode_ruangan: String(kode_ruangan).trim(),
      nama_ruangan: String(nama_ruangan).trim(),
      kapasitas: Number(kapasitas) || 40,
      lokasi: String(lokasi).trim(),
      status_ruangan: String(status_ruangan) as Ruangan['status_ruangan'],
    };
    saveDb(db);
    return { data: db.ruangan[idx] };
  }

  if (ruIdMatch && method === 'DELETE') {
    const id = Number(ruIdMatch[1]);
    if (db.roster.some((r) => r.ruangan_id === id)) {
      throw new Error('Ruangan tidak dapat dihapus karena masih dipakai oleh jadwal roster.');
    }
    db.ruangan = db.ruangan.filter((r) => r.id !== id);
    saveDb(db);
    return { message: 'Ruangan berhasil dihapus.' };
  }

  // ================= EXPORT / IMPORT / RESET DATA =================
  if (cleanPath === '/master/export' && method === 'GET') {
    const lecturers = db.dosen.map((d) => {
      const beban = db.beban_pengganti.filter((b) => b.dosen_id === d.id);
      return {
        id: d.id,
        nidn: d.nidn,
        nama: d.nama,
        gelar: d.gelar,
        email: d.email,
        telepon: d.telepon,
        status_aktif: d.status_aktif,
        hadir: db.absensi_dosen.filter((a) => a.dosen_id === d.id && a.status_kehadiran === 'HADIR').length,
        tidak_hadir: db.absensi_dosen.filter((a) => a.dosen_id === d.id && a.status_kehadiran === 'TIDAK_HADIR').length,
        total_sks_tertinggal: beban.reduce((s, b) => s + b.sks_tertinggal, 0),
        sks_terjadwal: beban.reduce((s, b) => s + b.sks_terjadwal, 0),
        sks_terlaksana: beban.reduce((s, b) => s + b.sks_terlaksana, 0),
      };
    });

    const courses = db.mata_kuliah.map((mk) => {
      const d = db.dosen.find((ds) => ds.id === mk.dosen_id);
      const k = db.kelas.find((kl) => kl.id === mk.kelas_id);
      return {
        kode_mk: mk.kode_mk,
        nama_mk: mk.nama_mk,
        sks: mk.sks,
        target_pertemuan: mk.target_pertemuan,
        nama_kelas: k?.nama_kelas || '',
        semester: k?.semester || 5,
        dosen: d?.gelar ? `${d.nama}, ${d.gelar}` : d?.nama || '',
        pertemuan_terlaksana: db.pertemuan.filter(
          (p) => p.mata_kuliah_id === mk.id && p.status_pertemuan === 'TERLAKSANA'
        ).length,
      };
    });

    const rosters = db.roster
      .filter((r) => r.status_aktif === 1)
      .map((r) => {
        const er = enrichRoster(db, r);
        return {
          hari: er.hari,
          jam_mulai: er.jam_mulai,
          jam_selesai: er.jam_selesai,
          sks: er.sks,
          jenis_jadwal: er.jenis_jadwal,
          nama_mk: er.nama_mk,
          nama_kelas: er.nama_kelas,
          kode_ruangan: er.kode_ruangan,
          dosen: er.dosen_gelar ? `${er.dosen_nama}, ${er.dosen_gelar}` : er.dosen_nama,
        };
      });

    const exams = db.jadwal_ujian
      .slice()
      .sort((a, b) => a.tanggal_ujian.localeCompare(b.tanggal_ujian) || a.jam_mulai.localeCompare(b.jam_mulai))
      .map((ju) => {
        const ex = enrichExam(db, ju);
        return {
          jenis_ujian: ex.jenis_ujian,
          tanggal_ujian: ex.tanggal_ujian,
          hari: ex.hari,
          jam_mulai: ex.jam_mulai,
          jam_selesai: ex.jam_selesai,
          sks: ex.sks,
          jumlah_pertemuan: ex.jumlah_pertemuan,
          status_ujian: ex.status_ujian,
          catatan: ex.catatan,
          nama_mk: ex.nama_mk,
          nama_kelas: ex.nama_kelas,
          semester: ex.semester,
          kode_ruangan: ex.kode_ruangan,
          dosen: ex.dosen_gelar ? `${ex.dosen_nama}, ${ex.dosen_gelar}` : ex.dosen_nama,
        };
      });

    const replacements = db.jadwal_pengganti.map((jp) => {
      const mk = db.mata_kuliah.find((m) => m.id === jp.mata_kuliah_id);
      const d = db.dosen.find((ds) => ds.id === jp.dosen_id);
      const k = db.kelas.find((kl) => kl.id === jp.kelas_id);
      const ru = db.ruangan.find((rm) => rm.id === jp.ruangan_id);
      return {
        tanggal_rencana: jp.tanggal_rencana,
        hari: jp.hari,
        jam_mulai: jp.jam_mulai,
        jam_selesai: jp.jam_selesai,
        sks_diganti: jp.sks_diganti,
        jumlah_pertemuan_dipenuhi: jp.jumlah_pertemuan_dipenuhi,
        status_pengganti: jp.status_pengganti,
        catatan: jp.catatan,
        nama_mk: mk?.nama_mk || '',
        nama_kelas: k?.nama_kelas || '',
        kode_ruangan: ru?.kode_ruangan || '',
        dosen: d?.gelar ? `${d.nama}, ${d.gelar}` : d?.nama || '',
      };
    });

    const rooms = db.ruangan.map((r) => ({
      kode_ruangan: r.kode_ruangan,
      nama_ruangan: r.nama_ruangan,
      kapasitas: r.kapasitas,
      lokasi: r.lokasi,
      status_ruangan: r.status_ruangan,
    }));

    const classes = db.kelas.map((c) => ({
      nama_kelas: c.nama_kelas,
      semester: c.semester,
      tahun_akademik: c.tahun_akademik,
      program_studi: c.program_studi,
    }));

    return {
      exported_at: new Date().toISOString(),
      lecturers,
      courses,
      rosters,
      exams,
      replacements,
      rooms,
      classes,
    };
  }

  if (cleanPath === '/master/import' && method === 'POST') {
    const payload = (body || {}) as {
      lecturers?: Array<Record<string, unknown>>;
      courses?: Array<Record<string, unknown>>;
      rosters?: Array<Record<string, unknown>>;
      exams?: Array<Record<string, unknown>>;
      rooms?: Array<Record<string, unknown>>;
      classes?: Array<Record<string, unknown>>;
    };
    if (
      !payload ||
      typeof payload !== 'object' ||
      (!Array.isArray(payload.lecturers) &&
        !Array.isArray(payload.courses) &&
        !Array.isArray(payload.rosters) &&
        !Array.isArray(payload.exams) &&
        !Array.isArray(payload.rooms))
    ) {
      throw new Error('Format JSON tidak valid. Harus berisi lecturers, courses, rosters, exams, atau rooms.');
    }

    const nextDb: LocalDB = {
      nextId: {
        dosen: 1,
        kelas: 1,
        mata_kuliah: 1,
        ruangan: 1,
        roster: 1,
        jadwal_ujian: 1,
        pertemuan: 1,
        absensi_dosen: 1,
        beban_pengganti: 1,
        jadwal_pengganti: 1,
        detail_pemenuhan: 1,
        ai_predictions: 1,
        ai_training_logs: 1,
      },
      dosen: [],
      kelas: [],
      mata_kuliah: [],
      ruangan: [],
      roster: [],
      jadwal_ujian: [],
      pertemuan: [],
      absensi_dosen: [],
      beban_pengganti: [],
      jadwal_pengganti: [],
      detail_pemenuhan: [],
      ai_predictions: [],
      ai_training_logs: [],
    };

    const splitDosenLabel = (raw: string) => {
      const [namaPart, ...gelarParts] = String(raw || '').split(',').map((s) => s.trim());
      return { nama: namaPart, gelar: gelarParts.join(', ') };
    };

    const dosenMap = new Map<string, number>();
    for (const l of payload.lecturers || []) {
      const nama = String(l.nama || '').trim();
      if (!nama) continue;
      const gelar = String(l.gelar || '').trim();
      const id = allocId(nextDb, 'dosen');
      nextDb.dosen.push({
        id,
        nidn: String(l.nidn || `NIDN-${id}`).trim(),
        nama,
        gelar,
        email: String(l.email || '').trim(),
        telepon: String(l.telepon || '').trim(),
        status_aktif: l.status_aktif === 0 ? 0 : 1,
      });
      dosenMap.set(nama.toLowerCase(), id);
      if (gelar) dosenMap.set(`${nama}, ${gelar}`.toLowerCase(), id);
    }

    const kelasMap = new Map<string, number>();
    const ensureKelas = (namaKelas: string, semester: number, tahun = '2026/2027', prodi = 'Sistem Informasi') => {
      const key = `${namaKelas.toLowerCase()}::${semester}`;
      const existing = kelasMap.get(key) ?? kelasMap.get(namaKelas.toLowerCase());
      if (existing) return existing;
      const id = allocId(nextDb, 'kelas');
      nextDb.kelas.push({
        id,
        nama_kelas: namaKelas,
        semester,
        tahun_akademik: tahun,
        program_studi: prodi,
      });
      kelasMap.set(key, id);
      if (!kelasMap.has(namaKelas.toLowerCase())) kelasMap.set(namaKelas.toLowerCase(), id);
      return id;
    };

    for (const cl of payload.classes || []) {
      const nama = String(cl.nama_kelas || '').trim();
      if (!nama) continue;
      ensureKelas(
        nama,
        Number(cl.semester || 5),
        String(cl.tahun_akademik || '2026/2027'),
        String(cl.program_studi || 'Sistem Informasi')
      );
    }

    const roomMap = new Map<string, number>();
    for (const rm of payload.rooms || []) {
      const kode = String(rm.kode_ruangan || '').trim();
      if (!kode) continue;
      const id = allocId(nextDb, 'ruangan');
      nextDb.ruangan.push({
        id,
        kode_ruangan: kode,
        nama_ruangan: String(rm.nama_ruangan || `Ruang ${kode}`).trim(),
        kapasitas: Number(rm.kapasitas || 40),
        lokasi: String(rm.lokasi || '').trim(),
        status_ruangan: (String(rm.status_ruangan || 'TERSEDIA') as Ruangan['status_ruangan']),
      });
      roomMap.set(kode.toLowerCase(), id);
    }

    const ensureDosenByLabel = (label: string) => {
      const norm = label.trim().toLowerCase();
      if (dosenMap.has(norm)) return dosenMap.get(norm)!;
      const { nama, gelar } = splitDosenLabel(label);
      if (dosenMap.has(nama.toLowerCase())) return dosenMap.get(nama.toLowerCase())!;
      const id = allocId(nextDb, 'dosen');
      nextDb.dosen.push({
        id,
        nidn: `NIDN-${id}`,
        nama,
        gelar,
        email: '',
        telepon: '',
        status_aktif: 1,
      });
      dosenMap.set(nama.toLowerCase(), id);
      if (gelar) dosenMap.set(`${nama}, ${gelar}`.toLowerCase(), id);
      return id;
    };

    const mkMap = new Map<string, { id: number; dosen_id: number; kelas_id: number; semester: number }>();
    for (const c of payload.courses || []) {
      const namaMk = String(c.nama_mk || '').trim();
      if (!namaMk) continue;
      const dosenId = ensureDosenByLabel(String(c.dosen || 'Dosen'));
      const semester = Number(c.semester || 5);
      const namaKelas = String(c.nama_kelas || '24M11').trim();
      const kelasId = ensureKelas(namaKelas, semester);
      const id = allocId(nextDb, 'mata_kuliah');
      nextDb.mata_kuliah.push({
        id,
        kode_mk: String(c.kode_mk || `MK-${id + 100}`).trim(),
        nama_mk: namaMk,
        sks: Number(c.sks || 2),
        dosen_id: dosenId,
        kelas_id: kelasId,
        target_pertemuan: Number(c.target_pertemuan || 17),
      });
      const entry = { id, dosen_id: dosenId, kelas_id: kelasId, semester };
      mkMap.set(`${namaMk.toLowerCase()}::${namaKelas.toLowerCase()}`, entry);
      mkMap.set(namaMk.toLowerCase(), entry);
    }

    for (const r of payload.rosters || []) {
      const namaMk = String(r.nama_mk || '').trim();
      const namaKelas = String(r.nama_kelas || '24M11').trim();
      const kodeRuangan = String(r.kode_ruangan || '').trim();
      const dosenLabel = String(r.dosen || '').trim();
      if (!namaMk || !kodeRuangan) continue;

      let roomId = roomMap.get(kodeRuangan.toLowerCase());
      if (!roomId) {
        roomId = allocId(nextDb, 'ruangan');
        nextDb.ruangan.push({
          id: roomId,
          kode_ruangan: kodeRuangan,
          nama_ruangan: `Ruang ${kodeRuangan}`,
          kapasitas: 40,
          lokasi: '',
          status_ruangan: 'TERSEDIA',
        });
        roomMap.set(kodeRuangan.toLowerCase(), roomId);
      }

      let mkInfo = mkMap.get(`${namaMk.toLowerCase()}::${namaKelas.toLowerCase()}`) || mkMap.get(namaMk.toLowerCase());
      if (!mkInfo) {
        const dosenId = ensureDosenByLabel(dosenLabel || 'Dosen');
        const semester = Number(r.semester || 5);
        const kelasId = ensureKelas(namaKelas, semester);
        const mkId = allocId(nextDb, 'mata_kuliah');
        nextDb.mata_kuliah.push({
          id: mkId,
          kode_mk: `MK-${mkId + 100}`,
          nama_mk: namaMk,
          sks: Number(r.sks || 2),
          dosen_id: dosenId,
          kelas_id: kelasId,
          target_pertemuan: 17,
        });
        mkInfo = { id: mkId, dosen_id: dosenId, kelas_id: kelasId, semester };
        mkMap.set(namaMk.toLowerCase(), mkInfo);
      }

      const dosenId = dosenLabel ? ensureDosenByLabel(dosenLabel) : mkInfo.dosen_id;
      const rosterId = allocId(nextDb, 'roster');
      nextDb.roster.push({
        id: rosterId,
        mata_kuliah_id: mkInfo.id,
        dosen_id: dosenId,
        kelas_id: mkInfo.kelas_id,
        ruangan_id: roomId,
        semester: mkInfo.semester,
        hari: String(r.hari || 'Senin').trim(),
        jam_mulai: String(r.jam_mulai || '08:00').trim(),
        jam_selesai: String(r.jam_selesai || '09:30').trim(),
        sks: Number(r.sks || 2),
        jenis_jadwal: (String(r.jenis_jadwal || 'NORMAL') as 'NORMAL' | 'PENGGANTI'),
        status_aktif: 1,
      });
    }

    for (const ex of payload.exams || []) {
      const namaMk = String(ex.nama_mk || '').trim();
      const namaKelas = String(ex.nama_kelas || '24M11').trim();
      const kodeRuangan = String(ex.kode_ruangan || '').trim();
      const dosenLabel = String(ex.dosen || '').trim();
      const tanggalUjian = String(ex.tanggal_ujian || '').trim();
      if (!namaMk || !kodeRuangan || !tanggalUjian) continue;

      let roomId = roomMap.get(kodeRuangan.toLowerCase());
      if (!roomId) {
        roomId = allocId(nextDb, 'ruangan');
        nextDb.ruangan.push({
          id: roomId,
          kode_ruangan: kodeRuangan,
          nama_ruangan: `Ruang ${kodeRuangan}`,
          kapasitas: 40,
          lokasi: '',
          status_ruangan: 'TERSEDIA',
        });
        roomMap.set(kodeRuangan.toLowerCase(), roomId);
      }

      let mkInfo = mkMap.get(`${namaMk.toLowerCase()}::${namaKelas.toLowerCase()}`) || mkMap.get(namaMk.toLowerCase());
      if (!mkInfo) {
        const dosenId = ensureDosenByLabel(dosenLabel || 'Dosen');
        const semester = Number(ex.semester || 5);
        const kelasId = ensureKelas(namaKelas, semester);
        const mkId = allocId(nextDb, 'mata_kuliah');
        nextDb.mata_kuliah.push({
          id: mkId,
          kode_mk: `MK-${mkId + 100}`,
          nama_mk: namaMk,
          sks: Number(ex.sks || 2),
          dosen_id: dosenId,
          kelas_id: kelasId,
          target_pertemuan: 17,
        });
        mkInfo = { id: mkId, dosen_id: dosenId, kelas_id: kelasId, semester };
        mkMap.set(namaMk.toLowerCase(), mkInfo);
      }

      const dosenId = dosenLabel ? ensureDosenByLabel(dosenLabel) : mkInfo.dosen_id;
      const jenisUjian = String(ex.jenis_ujian || 'UAS').toUpperCase() === 'UTS' ? 'UTS' : 'UAS';
      const statusUjian = (['TERJADWAL', 'TERLAKSANA', 'DIBATALKAN'].includes(String(ex.status_ujian || ''))
        ? String(ex.status_ujian)
        : 'TERJADWAL') as JadwalUjian['status_ujian'];
      nextDb.jadwal_ujian.push({
        id: allocId(nextDb, 'jadwal_ujian'),
        jenis_ujian: jenisUjian,
        mata_kuliah_id: mkInfo.id,
        dosen_id: dosenId,
        kelas_id: mkInfo.kelas_id,
        ruangan_id: roomId,
        semester: Number(ex.semester || mkInfo.semester),
        tanggal_ujian: tanggalUjian,
        hari: String(ex.hari || getDayNameFromDate(tanggalUjian)).trim(),
        jam_mulai: String(ex.jam_mulai || '09:00').trim(),
        jam_selesai: String(ex.jam_selesai || '10:30').trim(),
        sks: Number(ex.sks || 2),
        jumlah_pertemuan: Number(ex.jumlah_pertemuan || 1),
        status_ujian: statusUjian,
        catatan: String(ex.catatan || '').trim(),
        created_at: new Date().toISOString(),
      });
    }

    saveDb(nextDb);
    return {
      message: `Data berhasil diimpor (${nextDb.dosen.length} dosen, ${nextDb.mata_kuliah.length} mata kuliah, ${nextDb.roster.length} roster, ${nextDb.jadwal_ujian.length} ujian, ${nextDb.ruangan.length} ruangan).`,
      counts: {
        lecturers: nextDb.dosen.length,
        classes: nextDb.kelas.length,
        rooms: nextDb.ruangan.length,
        courses: nextDb.mata_kuliah.length,
        rosters: nextDb.roster.length,
        exams: nextDb.jadwal_ujian.length,
      },
    };
  }

  if (cleanPath === '/master/reset' && method === 'DELETE') {
    const emptyDb: LocalDB = {
      nextId: {
        dosen: 1,
        kelas: 1,
        mata_kuliah: 1,
        ruangan: 1,
        roster: 1,
        jadwal_ujian: 1,
        pertemuan: 1,
        absensi_dosen: 1,
        beban_pengganti: 1,
        jadwal_pengganti: 1,
        detail_pemenuhan: 1,
        ai_predictions: 1,
        ai_training_logs: 1,
      },
      dosen: [],
      kelas: [],
      mata_kuliah: [],
      ruangan: [],
      roster: [],
      jadwal_ujian: [],
      pertemuan: [],
      absensi_dosen: [],
      beban_pengganti: [],
      jadwal_pengganti: [],
      detail_pemenuhan: [],
      ai_predictions: [],
      ai_training_logs: [],
    };
    saveDb(emptyDb);
    return { message: 'Seluruh data akademik lokal telah dihapus.' };
  }

  // ================= ROSTER =================
  if (cleanPath === '/roster' && method === 'GET') {
    let rows = db.roster.filter((r) =>
      params?.include_inactive === 'true' ? true : r.status_aktif === 1
    );
    if (params?.kelas_id && params.kelas_id !== 'all') {
      rows = rows.filter((r) => r.kelas_id === Number(params.kelas_id));
    }
    if (params?.semester && params.semester !== 'all') {
      rows = rows.filter((r) => r.semester === Number(params.semester));
    }
    if (params?.dosen_id && params.dosen_id !== 'all') {
      rows = rows.filter((r) => r.dosen_id === Number(params.dosen_id));
    }
    if (params?.hari && params.hari !== 'all') {
      rows = rows.filter((r) => r.hari === String(params.hari));
    }
    if (params?.jenis_jadwal && params.jenis_jadwal !== 'all') {
      rows = rows.filter((r) => r.jenis_jadwal === String(params.jenis_jadwal));
    }
    rows.sort((a, b) => a.hari.localeCompare(b.hari) || a.jam_mulai.localeCompare(b.jam_mulai));
    return { data: rows.map((r) => enrichRoster(db, r)) };
  }

  if (cleanPath === '/roster/check-conflict' && method === 'POST') {
    const { hari, jam_mulai, jam_selesai, ruangan_id, dosen_id, kelas_id, exclude_roster_id } =
      body || {};
    const start = normalizeTime(String(jam_mulai || ''));
    const end = normalizeTime(String(jam_selesai || ''));
    if (!hari || !start || !end || !ruangan_id || !dosen_id || !kelas_id) {
      return { conflicts: [] };
    }
    return {
      conflicts: detectRosterConflicts(db, {
        hari: String(hari),
        jam_mulai: start,
        jam_selesai: end,
        ruangan_id: Number(ruangan_id),
        dosen_id: Number(dosen_id),
        kelas_id: Number(kelas_id),
        excludeRosterId: exclude_roster_id ? Number(exclude_roster_id) : undefined,
      }),
    };
  }

  if (cleanPath === '/roster' && method === 'POST') {
    const {
      mata_kuliah_id,
      dosen_id,
      kelas_id,
      ruangan_id,
      semester,
      hari,
      jam_mulai,
      jam_selesai,
      sks,
      jenis_jadwal = 'NORMAL',
    } = body || {};
    const start = normalizeTime(String(jam_mulai || ''));
    const end = normalizeTime(String(jam_selesai || ''));
    if (!mata_kuliah_id || !dosen_id || !kelas_id || !ruangan_id || !semester || !hari || !start || !end || !sks) {
      throw new Error('Seluruh field jadwal roster wajib diisi dengan benar.');
    }
    if (timeToMinutes(start) >= timeToMinutes(end)) {
      throw new Error('Jam selesai harus lebih besar daripada jam mulai.');
    }
    const ruang = db.ruangan.find((r) => r.id === Number(ruangan_id));
    if (!ruang || ruang.status_ruangan !== 'TERSEDIA') {
      throw new Error('Ruangan tidak tersedia untuk dijadwalkan.');
    }
    const conflicts = detectRosterConflicts(db, {
      hari: String(hari),
      jam_mulai: start,
      jam_selesai: end,
      ruangan_id: Number(ruangan_id),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
    });
    if (conflicts.length > 0) {
      throw new Error(`Konflik jadwal terdeteksi: ${conflicts.map((c) => c.message).join(' ')}`);
    }
    const created: Roster = {
      id: allocId(db, 'roster'),
      mata_kuliah_id: Number(mata_kuliah_id),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
      ruangan_id: Number(ruangan_id),
      semester: Number(semester),
      hari: String(hari),
      jam_mulai: start,
      jam_selesai: end,
      sks: Number(sks),
      jenis_jadwal: String(jenis_jadwal) as 'NORMAL' | 'PENGGANTI',
      status_aktif: 1,
    };
    db.roster.push(created);
    saveDb(db);
    return { data: enrichRoster(db, created) };
  }

  const rosterIdMatch = cleanPath.match(/^\/roster\/(\d+)$/);
  if (rosterIdMatch && method === 'PUT') {
    const id = Number(rosterIdMatch[1]);
    const idx = db.roster.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Roster tidak ditemukan.');
    const {
      mata_kuliah_id,
      dosen_id,
      kelas_id,
      ruangan_id,
      semester,
      hari,
      jam_mulai,
      jam_selesai,
      sks,
      jenis_jadwal = 'NORMAL',
    } = body || {};
    const start = normalizeTime(String(jam_mulai || ''));
    const end = normalizeTime(String(jam_selesai || ''));
    if (!mata_kuliah_id || !dosen_id || !kelas_id || !ruangan_id || !semester || !hari || !start || !end || !sks) {
      throw new Error('Seluruh field jadwal roster wajib diisi.');
    }
    if (timeToMinutes(start) >= timeToMinutes(end)) {
      throw new Error('Jam selesai harus lebih besar daripada jam mulai.');
    }
    const conflicts = detectRosterConflicts(db, {
      hari: String(hari),
      jam_mulai: start,
      jam_selesai: end,
      ruangan_id: Number(ruangan_id),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
      excludeRosterId: id,
    });
    if (conflicts.length > 0) {
      throw new Error(`Konflik jadwal terdeteksi: ${conflicts.map((c) => c.message).join(' ')}`);
    }
    db.roster[idx] = {
      ...db.roster[idx],
      mata_kuliah_id: Number(mata_kuliah_id),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
      ruangan_id: Number(ruangan_id),
      semester: Number(semester),
      hari: String(hari),
      jam_mulai: start,
      jam_selesai: end,
      sks: Number(sks),
      jenis_jadwal: String(jenis_jadwal) as 'NORMAL' | 'PENGGANTI',
    };
    saveDb(db);
    return { data: enrichRoster(db, db.roster[idx]) };
  }

  if (rosterIdMatch && method === 'DELETE') {
    const id = Number(rosterIdMatch[1]);
    const r = db.roster.find((ro) => ro.id === id);
    if (r) r.status_aktif = 0;
    saveDb(db);
    return { message: 'Roster dinonaktifkan; riwayat kehadiran dan pengganti tetap terjaga.' };
  }

  if (cleanPath === '/roster/import-csv' && method === 'POST') {
    const rows = (body?.rows || []) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('Data CSV kosong atau format tidak valid.');
    }
    let count = 0;
    for (const item of rows) {
      const namaKelas = String(item.kelas || '').trim();
      const semester = Number(item.semester || 1);
      const namaMk = String(item.mata_kuliah || '').trim();
      const sks = Number(item.sks || 2);
      const dosenRaw = String(item.dosen || '').trim();
      const hari = String(item.hari || '').trim();
      const jamParts = String(item.jam || '')
        .replace('–', '-')
        .split('-')
        .map((s) => normalizeTime(s));
      const ruangKode = String(item.ruang || '').trim();
      if (!namaKelas || !namaMk || !dosenRaw || !hari || jamParts.length !== 2 || !jamParts[0] || !jamParts[1] || !ruangKode) {
        throw new Error(`Baris tidak lengkap atau jam tidak valid untuk mata kuliah "${namaMk}".`);
      }
      const [dosenNama, dosenGelar = ''] = dosenRaw.split(',').map((s) => s.trim());

      let kelasObj = db.kelas.find((k) => k.nama_kelas === namaKelas && k.semester === semester);
      if (!kelasObj) {
        kelasObj = {
          id: allocId(db, 'kelas'),
          nama_kelas: namaKelas,
          semester,
          tahun_akademik: '2026/2027',
          program_studi: 'Umum',
        };
        db.kelas.push(kelasObj);
      }

      let dosenObj = db.dosen.find((d) => d.nama === dosenNama);
      if (!dosenObj) {
        dosenObj = {
          id: allocId(db, 'dosen'),
          nidn: `NIDN-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
          nama: dosenNama,
          gelar: dosenGelar,
          email: '',
          telepon: '',
          status_aktif: 1,
        };
        db.dosen.push(dosenObj);
      }

      let ruangObj = db.ruangan.find((r) => r.kode_ruangan === ruangKode);
      if (!ruangObj) {
        ruangObj = {
          id: allocId(db, 'ruangan'),
          kode_ruangan: ruangKode,
          nama_ruangan: `Ruang ${ruangKode}`,
          kapasitas: 40,
          lokasi: 'Gedung Kuliah',
          status_ruangan: 'TERSEDIA',
        };
        db.ruangan.push(ruangObj);
      }

      let mkObj = db.mata_kuliah.find((m) => m.nama_mk === namaMk && m.kelas_id === kelasObj.id);
      if (!mkObj) {
        mkObj = {
          id: allocId(db, 'mata_kuliah'),
          kode_mk: `MK-${semester}${Math.floor(Math.random() * 900 + 100)}`,
          nama_mk: namaMk,
          sks,
          dosen_id: dosenObj.id,
          kelas_id: kelasObj.id,
          target_pertemuan: 17,
        };
        db.mata_kuliah.push(mkObj);
      }

      const conflicts = detectRosterConflicts(db, {
        hari,
        jam_mulai: jamParts[0],
        jam_selesai: jamParts[1],
        ruangan_id: ruangObj.id,
        dosen_id: dosenObj.id,
        kelas_id: kelasObj.id,
      });
      if (conflicts.length > 0) {
        throw new Error(`Konflik pada import "${namaMk}" (${hari} ${jamParts[0]}-${jamParts[1]}): ${conflicts[0].message}`);
      }

      db.roster.push({
        id: allocId(db, 'roster'),
        mata_kuliah_id: mkObj.id,
        dosen_id: dosenObj.id,
        kelas_id: kelasObj.id,
        ruangan_id: ruangObj.id,
        semester,
        hari,
        jam_mulai: jamParts[0],
        jam_selesai: jamParts[1],
        sks,
        jenis_jadwal: 'NORMAL',
        status_aktif: 1,
      });
      count++;
    }
    saveDb(db);
    return { message: `${count} jadwal berhasil diimpor.`, count };
  }

  // ================= EXAMS (UTS / UAS) =================
  if (cleanPath === '/exams' && method === 'GET') {
    let rows = [...db.jadwal_ujian];
    if (params?.jenis_ujian && params.jenis_ujian !== 'all') {
      rows = rows.filter((ju) => ju.jenis_ujian === String(params.jenis_ujian));
    }
    if (params?.kelas_id && params.kelas_id !== 'all') {
      rows = rows.filter((ju) => ju.kelas_id === Number(params.kelas_id));
    }
    if (params?.semester && params.semester !== 'all') {
      rows = rows.filter((ju) => ju.semester === Number(params.semester));
    }
    if (params?.dosen_id && params.dosen_id !== 'all') {
      rows = rows.filter((ju) => ju.dosen_id === Number(params.dosen_id));
    }
    if (params?.status_ujian && params.status_ujian !== 'all') {
      rows = rows.filter((ju) => ju.status_ujian === String(params.status_ujian));
    }
    rows.sort((a, b) => a.tanggal_ujian.localeCompare(b.tanggal_ujian) || a.jam_mulai.localeCompare(b.jam_mulai));
    return { data: rows.map((ju) => enrichExam(db, ju)) };
  }

  if (cleanPath === '/exams/check-conflict' && method === 'POST') {
    const {
      tanggal_ujian,
      jam_mulai,
      jam_selesai,
      ruangan_id,
      dosen_id,
      kelas_id,
      mata_kuliah_id,
      jenis_ujian,
      exclude_exam_id,
    } = body || {};
    const start = normalizeTime(String(jam_mulai || ''));
    const end = normalizeTime(String(jam_selesai || ''));
    if (
      !tanggal_ujian ||
      !start ||
      !end ||
      !ruangan_id ||
      !dosen_id ||
      !kelas_id ||
      !mata_kuliah_id ||
      (jenis_ujian !== 'UTS' && jenis_ujian !== 'UAS')
    ) {
      return { conflicts: [] };
    }
    return {
      conflicts: detectExamConflicts(db, {
        tanggal_ujian: String(tanggal_ujian),
        jam_mulai: start,
        jam_selesai: end,
        ruangan_id: Number(ruangan_id),
        dosen_id: Number(dosen_id),
        kelas_id: Number(kelas_id),
        mata_kuliah_id: Number(mata_kuliah_id),
        jenis_ujian,
        excludeExamId: exclude_exam_id ? Number(exclude_exam_id) : undefined,
      }),
    };
  }

  if (cleanPath === '/exams' && method === 'POST') {
    const {
      jenis_ujian,
      mata_kuliah_id,
      dosen_id,
      kelas_id,
      ruangan_id,
      semester,
      tanggal_ujian,
      jam_mulai,
      jam_selesai,
      sks,
      catatan = '',
    } = body || {};

    const start = normalizeTime(String(jam_mulai || ''));
    const end = normalizeTime(String(jam_selesai || ''));
    if (
      (jenis_ujian !== 'UTS' && jenis_ujian !== 'UAS') ||
      !mata_kuliah_id ||
      !dosen_id ||
      !kelas_id ||
      !ruangan_id ||
      !semester ||
      !tanggal_ujian ||
      !start ||
      !end ||
      !sks
    ) {
      throw new Error('Seluruh field jadwal ujian wajib diisi dengan benar.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(tanggal_ujian))) {
      throw new Error('Format tanggal ujian tidak valid (YYYY-MM-DD).');
    }
    if (timeToMinutes(start) >= timeToMinutes(end)) {
      throw new Error('Jam selesai ujian harus lebih besar daripada jam mulai.');
    }

    const ruangan = db.ruangan.find((r) => r.id === Number(ruangan_id));
    if (!ruangan || ruangan.status_ruangan !== 'TERSEDIA') {
      throw new Error('Ruangan tidak tersedia untuk dijadwalkan.');
    }

    const conflicts = detectExamConflicts(db, {
      tanggal_ujian: String(tanggal_ujian),
      jam_mulai: start,
      jam_selesai: end,
      ruangan_id: Number(ruangan_id),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
      mata_kuliah_id: Number(mata_kuliah_id),
      jenis_ujian,
    });
    if (conflicts.length > 0) {
      throw new Error(`Konflik jadwal ujian terdeteksi: ${conflicts.map((c) => c.message).join(' ')}`);
    }

    const created: JadwalUjian = {
      id: allocId(db, 'jadwal_ujian'),
      jenis_ujian,
      mata_kuliah_id: Number(mata_kuliah_id),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
      ruangan_id: Number(ruangan_id),
      semester: Number(semester),
      tanggal_ujian: String(tanggal_ujian),
      hari: getDayNameFromDate(String(tanggal_ujian)),
      jam_mulai: start,
      jam_selesai: end,
      sks: Number(sks),
      jumlah_pertemuan: 1,
      status_ujian: 'TERJADWAL',
      catatan: String(catatan || '').trim(),
      created_at: new Date().toISOString(),
    };
    db.jadwal_ujian.push(created);
    saveDb(db);
    return { data: enrichExam(db, created) };
  }

  const examStatusMatch = cleanPath.match(/^\/exams\/(\d+)\/status$/);
  if (examStatusMatch && method === 'PATCH') {
    const id = Number(examStatusMatch[1]);
    const idx = db.jadwal_ujian.findIndex((ju) => ju.id === id);
    if (idx === -1) throw new Error('Jadwal ujian tidak ditemukan.');
    const statusUjian = String(body?.status_ujian || '');
    if (!['TERJADWAL', 'TERLAKSANA', 'DIBATALKAN'].includes(statusUjian)) {
      throw new Error('Status ujian tidak valid.');
    }
    db.jadwal_ujian[idx].status_ujian = statusUjian as JadwalUjian['status_ujian'];
    saveDb(db);
    return { data: db.jadwal_ujian[idx] };
  }

  const examIdMatch = cleanPath.match(/^\/exams\/(\d+)$/);
  if (examIdMatch && method === 'PUT') {
    const id = Number(examIdMatch[1]);
    const idx = db.jadwal_ujian.findIndex((ju) => ju.id === id);
    if (idx === -1) throw new Error('Jadwal ujian tidak ditemukan.');
    const {
      jenis_ujian,
      mata_kuliah_id,
      dosen_id,
      kelas_id,
      ruangan_id,
      semester,
      tanggal_ujian,
      jam_mulai,
      jam_selesai,
      sks,
      status_ujian = 'TERJADWAL',
      catatan = '',
    } = body || {};

    const start = normalizeTime(String(jam_mulai || ''));
    const end = normalizeTime(String(jam_selesai || ''));
    if (
      (jenis_ujian !== 'UTS' && jenis_ujian !== 'UAS') ||
      !mata_kuliah_id ||
      !dosen_id ||
      !kelas_id ||
      !ruangan_id ||
      !semester ||
      !tanggal_ujian ||
      !start ||
      !end ||
      !sks
    ) {
      throw new Error('Seluruh field jadwal ujian wajib diisi.');
    }
    if (timeToMinutes(start) >= timeToMinutes(end)) {
      throw new Error('Jam selesai ujian harus lebih besar dari jam mulai.');
    }

    const conflicts = detectExamConflicts(db, {
      tanggal_ujian: String(tanggal_ujian),
      jam_mulai: start,
      jam_selesai: end,
      ruangan_id: Number(ruangan_id),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
      mata_kuliah_id: Number(mata_kuliah_id),
      jenis_ujian,
      excludeExamId: id,
    });
    if (conflicts.length > 0) {
      throw new Error(`Konflik jadwal ujian terdeteksi: ${conflicts.map((c) => c.message).join(' ')}`);
    }

    db.jadwal_ujian[idx] = {
      ...db.jadwal_ujian[idx],
      jenis_ujian,
      mata_kuliah_id: Number(mata_kuliah_id),
      dosen_id: Number(dosen_id),
      kelas_id: Number(kelas_id),
      ruangan_id: Number(ruangan_id),
      semester: Number(semester),
      tanggal_ujian: String(tanggal_ujian),
      hari: getDayNameFromDate(String(tanggal_ujian)),
      jam_mulai: start,
      jam_selesai: end,
      sks: Number(sks),
      status_ujian: String(status_ujian) as JadwalUjian['status_ujian'],
      catatan: String(catatan || '').trim(),
    };
    saveDb(db);
    return { data: enrichExam(db, db.jadwal_ujian[idx]) };
  }

  if (examIdMatch && method === 'DELETE') {
    const id = Number(examIdMatch[1]);
    db.jadwal_ujian = db.jadwal_ujian.filter((ju) => ju.id !== id);
    saveDb(db);
    return { message: 'Jadwal ujian berhasil dihapus.' };
  }

  // ================= ACADEMIC DASHBOARD =================
  if (cleanPath === '/academic/dashboard' && method === 'GET') {
    const semFilter = params?.semester && params.semester !== 'all' ? Number(params.semester) : null;
    const kelasFilter = params?.kelas_id && params.kelas_id !== 'all' ? Number(params.kelas_id) : null;
    const dateFilter = params?.tanggal && String(params.tanggal).trim() !== '' ? String(params.tanggal).trim() : null;

    const matchingKelasIds = new Set(
      db.kelas.filter((k) => (semFilter ? k.semester === semFilter : true)).map((k) => k.id)
    );
    const filteredMks = db.mata_kuliah.filter(
      (mk) =>
        (kelasFilter ? mk.kelas_id === kelasFilter : true) &&
        (semFilter ? matchingKelasIds.has(mk.kelas_id) : true)
    );
    const filteredMkIds = new Set(filteredMks.map((m) => m.id));

    const activeRosters = db.roster.filter(
      (r) =>
        r.status_aktif === 1 &&
        (semFilter ? r.semester === semFilter : true) &&
        (kelasFilter ? r.kelas_id === kelasFilter : true)
    );

    const totalDosen = db.dosen.filter((d) => d.status_aktif === 1).length;
    const totalMataKuliah = filteredMks.length;
    const totalJadwal = activeRosters.length;
    const totalPertemuanTerlaksana = db.pertemuan.filter(
      (p) => p.status_pertemuan === 'TERLAKSANA' && filteredMkIds.has(p.mata_kuliah_id)
    ).length;
    const totalTargetPertemuan = filteredMks.reduce((s, m) => s + m.target_pertemuan, 0);

    const filteredAbs = db.absensi_dosen.filter(
      (a) =>
        filteredMkIds.has(a.mata_kuliah_id) && (dateFilter ? a.tanggal === dateFilter : true)
    );
    const attMap: Record<string, number> = {
      HADIR: 0,
      TIDAK_HADIR: 0,
      MENUNGGU_KONFIRMASI: 0,
      DIBATALKAN: 0,
    };
    for (const a of filteredAbs) {
      attMap[a.status_kehadiran] = (attMap[a.status_kehadiran] || 0) + 1;
    }

    const filteredBeban = db.beban_pengganti.filter(
      (b) =>
        (kelasFilter ? b.kelas_id === kelasFilter : true) &&
        (semFilter ? matchingKelasIds.has(b.kelas_id) : true)
    );
    const totalTertinggal = filteredBeban.reduce((s, b) => s + b.sks_tertinggal, 0);
    const totalTerjadwal = filteredBeban.reduce((s, b) => s + b.sks_terjadwal, 0);
    const totalTerlaksana = filteredBeban.reduce((s, b) => s + b.sks_terlaksana, 0);

    const progressPct =
      totalTargetPertemuan > 0
        ? Number(((totalPertemuanTerlaksana / totalTargetPertemuan) * 100).toFixed(1))
        : 0;

    const sksByDosenMap = new Map<
      number,
      { dosen: string; tertinggal: number; terjadwal: number; terlaksana: number }
    >();
    for (const b of filteredBeban) {
      const d = db.dosen.find((ds) => ds.id === b.dosen_id);
      const label = d ? (d.gelar ? `${d.nama}, ${d.gelar}` : d.nama) : 'Dosen';
      const cur = sksByDosenMap.get(b.dosen_id) || {
        dosen: label,
        tertinggal: 0,
        terjadwal: 0,
        terlaksana: 0,
      };
      cur.tertinggal += b.sks_tertinggal;
      cur.terjadwal += b.sks_terjadwal;
      cur.terlaksana += b.sks_terlaksana;
      sksByDosenMap.set(b.dosen_id, cur);
    }

    const replacements = [...db.jadwal_pengganti]
      .sort((a, b) => b.id - a.id)
      .slice(0, 10)
      .map((jp) => {
        const mk = db.mata_kuliah.find((m) => m.id === jp.mata_kuliah_id);
        const d = db.dosen.find((ds) => ds.id === jp.dosen_id);
        const k = db.kelas.find((kl) => kl.id === jp.kelas_id);
        const ru = db.ruangan.find((rm) => rm.id === jp.ruangan_id);
        return {
          ...jp,
          nama_mk: mk?.nama_mk || '',
          kode_mk: mk?.kode_mk || '',
          dosen_nama: d?.nama || '',
          dosen_gelar: d?.gelar || '',
          nama_kelas: k?.nama_kelas || '',
          kode_ruangan: ru?.kode_ruangan || '',
        };
      });

    const latestTraining = [...db.ai_training_logs].sort((a, b) => b.id - a.id)[0] || null;

    const upcomingExams = db.jadwal_ujian
      .filter(
        (ju) =>
          ju.status_ujian !== 'DIBATALKAN' &&
          (semFilter ? ju.semester === semFilter : true) &&
          (kelasFilter ? ju.kelas_id === kelasFilter : true)
      )
      .sort((a, b) => a.tanggal_ujian.localeCompare(b.tanggal_ujian) || a.jam_mulai.localeCompare(b.jam_mulai))
      .map((ju) => enrichExam(db, ju));

    return {
      summary: {
        total_dosen: totalDosen,
        total_mata_kuliah: totalMataKuliah,
        total_jadwal: totalJadwal,
        total_pertemuan_terlaksana: totalPertemuanTerlaksana,
        total_target_pertemuan: totalTargetPertemuan,
        total_dosen_tidak_hadir: attMap.TIDAK_HADIR,
        total_sks_tertinggal: totalTertinggal,
        total_sks_terjadwal_pengganti: totalTerjadwal,
        total_sks_diselesaikan: totalTerlaksana,
        persentase_progres: progressPct,
      },
      charts: {
        attendance: [
          { name: 'Hadir', value: attMap.HADIR, color: '#16A34A' },
          { name: 'Tidak Hadir', value: attMap.TIDAK_HADIR, color: '#DC2626' },
          { name: 'Menunggu', value: attMap.MENUNGGU_KONFIRMASI, color: '#D97706' },
          { name: 'Dibatalkan', value: attMap.DIBATALKAN, color: '#64748B' },
        ],
        progress: filteredMks
          .sort((a, b) => a.kode_mk.localeCompare(b.kode_mk))
          .map((mk) => ({
            id: mk.id,
            kode_mk: mk.kode_mk,
            nama_mk: mk.nama_mk,
            target_pertemuan: mk.target_pertemuan,
            nama_kelas: db.kelas.find((k) => k.id === mk.kelas_id)?.nama_kelas || '',
            terlaksana: db.pertemuan.filter(
              (p) => p.mata_kuliah_id === mk.id && p.status_pertemuan === 'TERLAKSANA'
            ).length,
          })),
        sks: Array.from(sksByDosenMap.values()),
      },
      nearest_rosters: activeRosters
        .sort((a, b) => a.hari.localeCompare(b.hari) || a.jam_mulai.localeCompare(b.jam_mulai))
        .map((r) => enrichRoster(db, r)),
      upcoming_exams: upcomingExams,
      replacements,
      pending_confirmations: getPendingConfirmations(db),
      ai_status: {
        sample_count: db.absensi_dosen.length,
        latest_training: latestTraining,
      },
    };
  }

  // ================= ATTENDANCE =================
  if (cleanPath === '/academic/attendance' && method === 'GET') {
    let rows = [...db.absensi_dosen];
    if (params?.tanggal && String(params.tanggal).trim() !== '') {
      rows = rows.filter((a) => a.tanggal === String(params.tanggal).trim());
    }
    if (params?.dosen_id && params.dosen_id !== 'all') {
      rows = rows.filter((a) => a.dosen_id === Number(params.dosen_id));
    }
    if (params?.status && params.status !== 'all') {
      rows = rows.filter((a) => a.status_kehadiran === String(params.status));
    }
    rows.sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id);
    const enriched = rows.map((a) => {
      const r = a.roster_id ? db.roster.find((ro) => ro.id === a.roster_id) : undefined;
      const mk = db.mata_kuliah.find((m) => m.id === a.mata_kuliah_id);
      const d = db.dosen.find((ds) => ds.id === a.dosen_id);
      const k = mk ? db.kelas.find((kl) => kl.id === mk.kelas_id) : undefined;
      const ru = r ? db.ruangan.find((rm) => rm.id === r.ruangan_id) : undefined;
      return {
        ...a,
        hari: r?.hari || '',
        jam_mulai: r?.jam_mulai || '',
        jam_selesai: r?.jam_selesai || '',
        sks: r?.sks || mk?.sks || 2,
        jenis_jadwal: r?.jenis_jadwal || 'NORMAL',
        kode_mk: mk?.kode_mk || '',
        nama_mk: mk?.nama_mk || '',
        dosen_nama: d?.nama || '',
        dosen_gelar: d?.gelar || '',
        nama_kelas: k?.nama_kelas || '',
        kode_ruangan: ru?.kode_ruangan || '',
      };
    });
    return {
      data: enriched,
      pending: getPendingConfirmations(
        db,
        params?.tanggal && String(params.tanggal).trim() ? String(params.tanggal).trim() : undefined
      ),
    };
  }

  if (cleanPath === '/academic/attendance/confirm' && method === 'POST') {
    const { roster_id, tanggal, status_kehadiran, catatan = '' } = body || {};
    if (!roster_id || !tanggal || !status_kehadiran) {
      throw new Error('Roster, tanggal, dan status kehadiran wajib diisi.');
    }
    const status = String(status_kehadiran) as StatusKehadiran;
    if (!['MENUNGGU_KONFIRMASI', 'HADIR', 'TIDAK_HADIR', 'DIBATALKAN'].includes(status)) {
      throw new Error('Status kehadiran tidak valid.');
    }
    const roster = db.roster.find((r) => r.id === Number(roster_id));
    if (!roster) throw new Error('Roster tidak ditemukan.');

    const dateStr = String(tanggal).slice(0, 10);
    const nowIso = new Date().toISOString();
    const noteText = String(catatan || '');
    const existingAbs = db.absensi_dosen.find(
      (a) => a.roster_id === roster.id && a.tanggal === dateStr
    );

    const pertemuanStatusMap: Record<StatusKehadiran, Pertemuan['status_pertemuan']> = {
      MENUNGGU_KONFIRMASI: 'TERJADWAL',
      HADIR: 'TERLAKSANA',
      TIDAK_HADIR: 'TIDAK_HADIR',
      DIBATALKAN: 'DIBATALKAN',
    };

    const linkedJp = db.jadwal_pengganti.find((jp) => jp.roster_id === roster.id);
    let pertemuanId = existingAbs?.pertemuan_id ?? null;

    if (!pertemuanId) {
      if (roster.jenis_jadwal === 'NORMAL') {
        const maxKe = db.pertemuan
          .filter((p) => p.mata_kuliah_id === roster.mata_kuliah_id)
          .reduce((m, p) => Math.max(m, p.pertemuan_ke), 0);
        pertemuanId = allocId(db, 'pertemuan');
        db.pertemuan.push({
          id: pertemuanId,
          roster_id: roster.id,
          mata_kuliah_id: roster.mata_kuliah_id,
          pertemuan_ke: maxKe + 1,
          tanggal: dateStr,
          status_pertemuan: pertemuanStatusMap[status],
          sumber: 'NORMAL',
          catatan: noteText,
        });
      } else if (linkedJp && linkedJp.jumlah_pertemuan_dipenuhi > 0) {
        const maxKe = db.pertemuan
          .filter((p) => p.mata_kuliah_id === roster.mata_kuliah_id)
          .reduce((m, p) => Math.max(m, p.pertemuan_ke), 0);
        pertemuanId = allocId(db, 'pertemuan');
        db.pertemuan.push({
          id: pertemuanId,
          roster_id: roster.id,
          mata_kuliah_id: roster.mata_kuliah_id,
          pertemuan_ke: maxKe + 1,
          tanggal: dateStr,
          status_pertemuan: pertemuanStatusMap[status],
          sumber: 'PENGGANTI',
          catatan: `Pengganti: ${noteText}`.trim(),
        });
      }
    } else {
      const p = db.pertemuan.find((pt) => pt.id === pertemuanId);
      if (p) {
        p.status_pertemuan = pertemuanStatusMap[status];
        p.catatan = noteText;
      }
    }

    const historyEntry = {
      timestamp: nowIso,
      from: existingAbs?.status_kehadiran ?? null,
      to: status,
      by: 'Pengguna Lokal',
      catatan: noteText,
    };

    let absensiId: number;
    if (existingAbs) {
      const prevHist = JSON.parse(existingAbs.riwayat_json || '[]');
      prevHist.push(historyEntry);
      existingAbs.status_kehadiran = status;
      existingAbs.waktu_konfirmasi = status === 'MENUNGGU_KONFIRMASI' ? null : nowIso;
      existingAbs.dikonfirmasi_oleh = status === 'MENUNGGU_KONFIRMASI' ? null : 'Pengguna Lokal';
      existingAbs.catatan = noteText;
      existingAbs.riwayat_json = JSON.stringify(prevHist);
      existingAbs.pertemuan_id = pertemuanId;
      absensiId = existingAbs.id;
    } else {
      absensiId = allocId(db, 'absensi_dosen');
      db.absensi_dosen.push({
        id: absensiId,
        pertemuan_id: pertemuanId,
        roster_id: roster.id,
        dosen_id: roster.dosen_id,
        mata_kuliah_id: roster.mata_kuliah_id,
        tanggal: dateStr,
        status_kehadiran: status,
        waktu_konfirmasi: status === 'MENUNGGU_KONFIRMASI' ? null : nowIso,
        dikonfirmasi_oleh: status === 'MENUNGGU_KONFIRMASI' ? null : 'Pengguna Lokal',
        catatan: noteText,
        riwayat_json: JSON.stringify([historyEntry]),
      });
    }

    if (roster.jenis_jadwal === 'NORMAL') {
      const existingBeban = db.beban_pengganti.find((b) => b.absensi_id === absensiId);
      if (status === 'TIDAK_HADIR') {
        if (!existingBeban) {
          db.beban_pengganti.push({
            id: allocId(db, 'beban_pengganti'),
            absensi_id: absensiId,
            mata_kuliah_id: roster.mata_kuliah_id,
            dosen_id: roster.dosen_id,
            kelas_id: roster.kelas_id,
            sks_tertinggal: roster.sks,
            sks_terjadwal: 0,
            sks_terlaksana: 0,
            status_beban: 'BELUM_DIGANTI',
            created_at: nowIso,
          });
        }
      } else if (existingBeban) {
        if (existingBeban.sks_terlaksana > 0 || existingBeban.sks_terjadwal > 0) {
          throw new Error(
            'Status absensi tidak dapat diubah karena beban SKS penggantinya sudah dijadwalkan atau terlaksana.'
          );
        }
        db.beban_pengganti = db.beban_pengganti.filter((b) => b.id !== existingBeban.id);
      }
    }

    if (roster.jenis_jadwal === 'PENGGANTI' && linkedJp) {
      if (status === 'HADIR') {
        confirmReplacement(db, linkedJp.id, 'TERLAKSANA', noteText);
      } else if (status === 'TIDAK_HADIR' || status === 'DIBATALKAN') {
        confirmReplacement(db, linkedJp.id, status, noteText);
      }
    }

    saveDb(db);
    return {
      data: db.absensi_dosen.find((a) => a.id === absensiId),
      message: 'Kehadiran dosen berhasil dicatat.',
    };
  }

  const attendanceDeleteMatch = cleanPath.match(/^\/academic\/attendance\/(\d+)$/);
  if (attendanceDeleteMatch && method === 'DELETE') {
    const id = Number(attendanceDeleteMatch[1]);
    const existing = db.absensi_dosen.find((a) => a.id === id);
    if (!existing) throw new Error('Catatan kehadiran tidak ditemukan.');

    const linkedBeban = db.beban_pengganti.find((b) => b.absensi_id === id);
    if (linkedBeban && (linkedBeban.sks_terjadwal > 0 || linkedBeban.sks_terlaksana > 0)) {
      throw new Error(
        'Catatan kehadiran tidak dapat dihapus karena beban SKS penggantinya sudah dijadwalkan atau terlaksana.'
      );
    }

    db.beban_pengganti = db.beban_pengganti.filter((b) => b.absensi_id !== id);
    db.absensi_dosen = db.absensi_dosen.filter((a) => a.id !== id);
    if (existing.pertemuan_id) {
      db.pertemuan = db.pertemuan.filter((p) => p.id !== existing.pertemuan_id);
    }
    saveDb(db);
    return { message: 'Catatan kehadiran berhasil dihapus.' };
  }

  // ================= REPLACEMENTS =================
  if (cleanPath === '/academic/replacements' && method === 'GET') {
    const total_sks_tertinggal = db.beban_pengganti.reduce((s, b) => s + b.sks_tertinggal, 0);
    const total_sks_terjadwal = db.beban_pengganti.reduce((s, b) => s + b.sks_terjadwal, 0);
    const total_sks_terlaksana = db.beban_pengganti.reduce((s, b) => s + b.sks_terlaksana, 0);

    const byCourse = new Map<
      number,
      {
        mata_kuliah_id: number;
        kode_mk: string;
        nama_mk: string;
        sks_mk: number;
        dosen_id: number;
        dosen_nama: string;
        dosen_gelar: string;
        kelas_id: number;
        nama_kelas: string;
        total_tertinggal: number;
        total_terjadwal: number;
        total_terlaksana: number;
        sisa_belum_dijadwalkan: number;
        sisa_harus_diganti: number;
      }
    >();

    for (const b of db.beban_pengganti) {
      const mk = db.mata_kuliah.find((m) => m.id === b.mata_kuliah_id);
      const d = db.dosen.find((ds) => ds.id === b.dosen_id);
      const k = db.kelas.find((kl) => kl.id === b.kelas_id);
      const cur = byCourse.get(b.mata_kuliah_id) || {
        mata_kuliah_id: b.mata_kuliah_id,
        kode_mk: mk?.kode_mk || '',
        nama_mk: mk?.nama_mk || '',
        sks_mk: mk?.sks || 2,
        dosen_id: b.dosen_id,
        dosen_nama: d?.nama || '',
        dosen_gelar: d?.gelar || '',
        kelas_id: b.kelas_id,
        nama_kelas: k?.nama_kelas || '',
        total_tertinggal: 0,
        total_terjadwal: 0,
        total_terlaksana: 0,
        sisa_belum_dijadwalkan: 0,
        sisa_harus_diganti: 0,
      };
      cur.total_tertinggal += b.sks_tertinggal;
      cur.total_terjadwal += b.sks_terjadwal;
      cur.total_terlaksana += b.sks_terlaksana;
      cur.sisa_belum_dijadwalkan = cur.total_tertinggal - cur.total_terjadwal;
      cur.sisa_harus_diganti = cur.total_tertinggal - cur.total_terlaksana;
      byCourse.set(b.mata_kuliah_id, cur);
    }

    const jadwal_pengganti = [...db.jadwal_pengganti]
      .sort((a, b) => b.tanggal_rencana.localeCompare(a.tanggal_rencana) || b.id - a.id)
      .map((jp) => {
        const mk = db.mata_kuliah.find((m) => m.id === jp.mata_kuliah_id);
        const d = db.dosen.find((ds) => ds.id === jp.dosen_id);
        const k = db.kelas.find((kl) => kl.id === jp.kelas_id);
        const ru = db.ruangan.find((rm) => rm.id === jp.ruangan_id);
        return {
          ...jp,
          kode_mk: mk?.kode_mk || '',
          nama_mk: mk?.nama_mk || '',
          dosen_nama: d?.nama || '',
          dosen_gelar: d?.gelar || '',
          nama_kelas: k?.nama_kelas || '',
          kode_ruangan: ru?.kode_ruangan || '',
          nama_ruangan: ru?.nama_ruangan || '',
        };
      });

    return {
      summary: {
        total_sks_tertinggal,
        total_sks_terjadwal,
        total_sks_terlaksana,
        sisa_sks_harus_diganti: Math.max(0, total_sks_tertinggal - total_sks_terlaksana),
        sisa_sks_belum_dijadwalkan: Math.max(0, total_sks_tertinggal - total_sks_terjadwal),
      },
      beban: db.beban_pengganti,
      course_burdens: Array.from(byCourse.values()),
      jadwal_pengganti,
    };
  }

  if (cleanPath === '/academic/replacements' && method === 'POST') {
    const {
      mata_kuliah_id,
      ruangan_id,
      tanggal_rencana,
      jam_mulai,
      jam_selesai,
      sks_diganti,
      jumlah_pertemuan_dipenuhi = 1,
      catatan = '',
    } = body || {};

    if (!mata_kuliah_id || !ruangan_id || !tanggal_rencana || !jam_mulai || !jam_selesai || !sks_diganti) {
      throw new Error('Semua field jadwal pengganti wajib diisi.');
    }
    const sksNum = Number(sks_diganti);
    if (sksNum < 1 || sksNum > 4) {
      throw new Error('Aturan Akademik: Maksimal satu jadwal pengganti adalah 4 SKS (minimal 1 SKS).');
    }

    const mk = db.mata_kuliah.find((m) => m.id === Number(mata_kuliah_id));
    if (!mk) throw new Error('Mata kuliah tidak ditemukan.');
    const kelas = db.kelas.find((k) => k.id === mk.kelas_id);
    if (!kelas) throw new Error('Kelas tidak ditemukan.');
    const ruang = db.ruangan.find((r) => r.id === Number(ruangan_id));
    if (!ruang) throw new Error('Ruangan tidak ditemukan.');
    if (ruang.status_ruangan !== 'TERSEDIA') {
      throw new Error(`Ruangan ${ruang.kode_ruangan} sedang berstatus ${ruang.status_ruangan}.`);
    }

    const hari = getDayNameFromDate(String(tanggal_rencana));
    const normStart = normalizeTime(String(jam_mulai));
    const normEnd = normalizeTime(String(jam_selesai));
    if (!normStart || !normEnd || timeToMinutes(normStart) >= timeToMinutes(normEnd)) {
      throw new Error('Format jam mulai dan jam selesai tidak valid.');
    }

    const conflicts = detectRosterConflicts(db, {
      hari,
      jam_mulai: normStart,
      jam_selesai: normEnd,
      ruangan_id: ruang.id,
      dosen_id: mk.dosen_id,
      kelas_id: mk.kelas_id,
    });
    if (conflicts.length > 0) {
      throw new Error(`Terdeteksi konflik jadwal: ${conflicts.map((c) => c.message).join(' ')}`);
    }

    const openBeban = db.beban_pengganti.filter(
      (b) => b.mata_kuliah_id === mk.id && b.sks_tertinggal - b.sks_terjadwal > 0
    );
    const totalUnscheduled = openBeban.reduce((s, b) => s + (b.sks_tertinggal - b.sks_terjadwal), 0);
    if (totalUnscheduled <= 0) {
      throw new Error(`Mata kuliah ${mk.nama_mk} tidak memiliki sisa SKS tertinggal yang belum dijadwalkan.`);
    }
    if (sksNum > totalUnscheduled) {
      throw new Error(`Jumlah SKS pengganti (${sksNum} SKS) melebihi sisa beban yang belum dijadwalkan (${totalUnscheduled} SKS).`);
    }

    const rosterId = allocId(db, 'roster');
    db.roster.push({
      id: rosterId,
      mata_kuliah_id: mk.id,
      dosen_id: mk.dosen_id,
      kelas_id: mk.kelas_id,
      ruangan_id: ruang.id,
      semester: kelas.semester,
      hari,
      jam_mulai: normStart,
      jam_selesai: normEnd,
      sks: sksNum,
      jenis_jadwal: 'PENGGANTI',
      status_aktif: 1,
    });

    const jpId = allocId(db, 'jadwal_pengganti');
    const createdJp: JadwalPengganti = {
      id: jpId,
      roster_id: rosterId,
      mata_kuliah_id: mk.id,
      dosen_id: mk.dosen_id,
      kelas_id: mk.kelas_id,
      ruangan_id: ruang.id,
      tanggal_rencana: String(tanggal_rencana),
      hari,
      jam_mulai: normStart,
      jam_selesai: normEnd,
      sks_diganti: sksNum,
      jumlah_pertemuan_dipenuhi: Number(jumlah_pertemuan_dipenuhi ?? 1),
      status_pengganti: 'TERJADWAL',
      waktu_konfirmasi: null,
      catatan: String(catatan || ''),
      created_at: new Date().toISOString(),
    };
    db.jadwal_pengganti.push(createdJp);

    let remaining = sksNum;
    for (const b of openBeban) {
      if (remaining <= 0) break;
      const take = Math.min(b.sks_tertinggal - b.sks_terjadwal, remaining);
      if (take > 0) {
        db.detail_pemenuhan.push({
          id: allocId(db, 'detail_pemenuhan'),
          jadwal_pengganti_id: jpId,
          beban_pengganti_id: b.id,
          sks_dialokasikan: take,
          status_alokasi: 'TERJADWAL',
        });
        b.sks_terjadwal += take;
        recomputeBebanStatus(b);
        remaining -= take;
      }
    }

    saveDb(db);
    return { data: createdJp, message: 'Jadwal pengganti berhasil dijadwalkan.' };
  }

  const repConfirmMatch = cleanPath.match(/^\/academic\/replacements\/(\d+)\/confirm$/);
  if (repConfirmMatch && method === 'POST') {
    const id = Number(repConfirmMatch[1]);
    const status = String(body?.status_pengganti || '') as 'TERLAKSANA' | 'TIDAK_HADIR' | 'DIBATALKAN';
    if (!['TERLAKSANA', 'TIDAK_HADIR', 'DIBATALKAN'].includes(status)) {
      throw new Error('Status konfirmasi jadwal pengganti tidak valid.');
    }
    const updated = confirmReplacement(db, id, status, String(body?.catatan || ''));
    saveDb(db);
    return { data: updated, message: 'Status jadwal pengganti diperbarui.' };
  }

  // ================= PROGRESS =================
  if (cleanPath === '/academic/progress' && method === 'GET') {
    const kelasFilter = params?.kelas_id && params.kelas_id !== 'all' ? Number(params.kelas_id) : null;
    const semFilter = params?.semester && params.semester !== 'all' ? Number(params.semester) : null;

    const courses = db.mata_kuliah
      .filter((mk) => {
        const k = db.kelas.find((kl) => kl.id === mk.kelas_id);
        if (kelasFilter && mk.kelas_id !== kelasFilter) return false;
        if (semFilter && k?.semester !== semFilter) return false;
        return true;
      })
      .sort((a, b) => a.kode_mk.localeCompare(b.kode_mk))
      .map((c) => {
        const d = db.dosen.find((ds) => ds.id === c.dosen_id);
        const k = db.kelas.find((kl) => kl.id === c.kelas_id);
        const terlaksana = db.pertemuan.filter(
          (p) => p.mata_kuliah_id === c.id && p.status_pertemuan === 'TERLAKSANA'
        ).length;
        const tidakHadir = db.pertemuan.filter(
          (p) => p.mata_kuliah_id === c.id && p.status_pertemuan === 'TIDAK_HADIR'
        ).length;
        const belum = db.pertemuan.filter(
          (p) =>
            p.mata_kuliah_id === c.id &&
            (p.status_pertemuan === 'TERJADWAL' || p.status_pertemuan === 'DIBATALKAN')
        ).length;
        const beban = db.beban_pengganti.filter((b) => b.mata_kuliah_id === c.id);
        const sksTertinggal = beban.reduce((s, b) => s + b.sks_tertinggal, 0);
        const sksTerjadwal = beban.reduce((s, b) => s + b.sks_terjadwal, 0);
        const sksTerlaksana = beban.reduce((s, b) => s + b.sks_terlaksana, 0);

        const tersisa = Math.max(0, c.target_pertemuan - terlaksana);
        const persentase_progres =
          c.target_pertemuan > 0 ? Number(((terlaksana / c.target_pertemuan) * 100).toFixed(1)) : 0;
        const total_sks_target = c.target_pertemuan * c.sks;
        const sks_terpenuhi = terlaksana * c.sks;
        const persentase_sks =
          total_sks_target > 0 ? Number(((sks_terpenuhi / total_sks_target) * 100).toFixed(1)) : 0;
        const persentase_pengganti =
          sksTertinggal > 0 ? Number(((sksTerlaksana / sksTertinggal) * 100).toFixed(1)) : 100;

        return {
          id: c.id,
          kode_mk: c.kode_mk,
          nama_mk: c.nama_mk,
          sks: c.sks,
          target_pertemuan: c.target_pertemuan,
          dosen_nama: d?.nama || '',
          dosen_gelar: d?.gelar || '',
          nama_kelas: k?.nama_kelas || '',
          semester: k?.semester || 1,
          pertemuan_terlaksana: terlaksana,
          pertemuan_tidak_hadir: tidakHadir,
          pertemuan_belum_terlaksana: belum,
          pertemuan_tersisa: tersisa,
          persentase_progres,
          total_sks_target,
          sks_terpenuhi,
          persentase_sks,
          sks_tertinggal: sksTertinggal,
          sks_pengganti_terjadwal: sksTerjadwal,
          sks_pengganti_terlaksana: sksTerlaksana,
          sisa_sks_pengganti: Math.max(0, sksTertinggal - sksTerlaksana),
          persentase_pengganti,
        };
      });

    return { data: courses };
  }

  // ================= AI ANALYTICS =================
  if (cleanPath === '/ai/analytics' && method === 'GET') {
    return getAnalyticsOverview(db);
  }

  if (cleanPath === '/ai/train' && method === 'POST') {
    const rows = db.absensi_dosen
      .filter((a) => a.status_kehadiran === 'HADIR' || a.status_kehadiran === 'TIDAK_HADIR')
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id - b.id);

    if (rows.length < MIN_TRAINING_SAMPLES) {
      throw new Error(
        `Data historis belum mencukupi. Dibutuhkan minimal ${MIN_TRAINING_SAMPLES} data kehadiran terkonfirmasi, saat ini baru tersedia ${rows.length}.`
      );
    }

    const dosenHist = new Map<number, { total: number; absent: number }>();
    const mkHist = new Map<number, { total: number; absent: number }>();
    const features: number[][] = [];
    const labels: number[] = [];

    for (const r of rows) {
      const ros = r.roster_id ? db.roster.find((ro) => ro.id === r.roster_id) : undefined;
      const dStat = dosenHist.get(r.dosen_id) || { total: 0, absent: 0 };
      const mStat = mkHist.get(r.mata_kuliah_id) || { total: 0, absent: 0 };
      const dRate = dStat.total > 0 ? dStat.absent / dStat.total : 0.1;
      const mRate = mStat.total > 0 ? mStat.absent / mStat.total : 0.1;
      const dayIdx = HARI_LIST.indexOf((ros?.hari as typeof HARI_LIST[number]) || 'Senin');
      const hour = ros?.jam_mulai ? Number(ros.jam_mulai.split(':')[0]) || 9 : 9;

      features.push([
        dayIdx >= 0 ? dayIdx / 6 : 0.5,
        Math.min(1, Math.max(0, hour / 24)),
        Math.min(1, (ros?.sks || 2) / 4),
        dRate,
        mRate,
      ]);
      const label = r.status_kehadiran === 'TIDAK_HADIR' ? 1 : 0;
      labels.push(label);
      dosenHist.set(r.dosen_id, { total: dStat.total + 1, absent: dStat.absent + label });
      mkHist.set(r.mata_kuliah_id, { total: mStat.total + 1, absent: mStat.absent + label });
    }

    const splitIdx = Math.max(1, Math.floor(features.length * 0.8));
    const trainX = features.slice(0, splitIdx);
    const trainY = labels.slice(0, splitIdx);
    const testX = features.slice(splitIdx);
    const testY = labels.slice(splitIdx);

    // Pure TypeScript gradient-descent logistic classifier (works offline in any browser without WebGL dependency)
    const weights = [0.1, 0.05, 0.05, 1.5, 0.8];
    let bias = -0.5;
    const lr = 0.2;
    const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
    const predictProb = (x: number[]) =>
      sigmoid(x.reduce((s, v, idx) => s + v * weights[idx], bias));

    let finalLoss = 0;
    for (let ep = 0; ep < 60; ep++) {
      let lossSum = 0;
      for (let i = 0; i < trainX.length; i++) {
        const p = predictProb(trainX[i]);
        const y = trainY[i];
        const err = p - y;
        for (let j = 0; j < weights.length; j++) {
          weights[j] -= lr * err * trainX[i][j];
        }
        bias -= lr * err;
        lossSum += -(y * Math.log(Math.max(1e-7, p)) + (1 - y) * Math.log(Math.max(1e-7, 1 - p)));
      }
      finalLoss = Number((lossSum / trainX.length).toFixed(4));
    }

    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;
    for (let i = 0; i < testY.length; i++) {
      const p = predictProb(testX[i]) >= 0.5 ? 1 : 0;
      const y = testY[i];
      if (p === 1 && y === 1) tp++;
      else if (p === 1 && y === 0) fp++;
      else if (p === 0 && y === 0) tn++;
      else fn++;
    }

    const accuracy = testY.length > 0 ? Number((((tp + tn) / testY.length) * 100).toFixed(1)) : 0;
    const precision = tp + fp > 0 ? Number(((tp / (tp + fp)) * 100).toFixed(1)) : 100;
    const recall = tp + fn > 0 ? Number(((tp / (tp + fn)) * 100).toFixed(1)) : 100;

    const modelVersion = `v1.0.${db.ai_training_logs.length + 1}`;
    db.ai_training_logs.push({
      id: allocId(db, 'ai_training_logs'),
      model_name: 'LecturerAbsenceClassifier',
      model_version: modelVersion,
      algorithm: 'Browser Logistic Classifier (5-feature SGD)',
      sample_count: rows.length,
      accuracy,
      precision_score: precision,
      recall_score: recall,
      loss: finalLoss,
      metrics_json: JSON.stringify({
        train_samples: trainX.length,
        test_samples: testX.length,
        confusion_matrix: { tp, fp, tn, fn },
        epochs: 60,
      }),
      status: 'TRAINED',
      trained_at: new Date().toISOString(),
    });

    db.ai_predictions = [];
    for (const r of db.roster.filter((ro) => ro.status_aktif === 1)) {
      const dStat = dosenHist.get(r.dosen_id) || { total: 0, absent: 0 };
      const mStat = mkHist.get(r.mata_kuliah_id) || { total: 0, absent: 0 };
      const dRate = dStat.total > 0 ? dStat.absent / dStat.total : 0.1;
      const mRate = mStat.total > 0 ? mStat.absent / mStat.total : 0.1;
      const dayIdx = HARI_LIST.indexOf((r.hari as typeof HARI_LIST[number]) || 'Senin');
      const hour = Number(r.jam_mulai.split(':')[0]) || 9;
      const prob = predictProb([
        dayIdx >= 0 ? dayIdx / 6 : 0.5,
        Math.min(1, Math.max(0, hour / 24)),
        Math.min(1, r.sks / 4),
        dRate,
        mRate,
      ]);
      const label = prob >= 0.55 ? 'RISIKO_TINGGI' : prob >= 0.3 ? 'RISIKO_SEDANG' : 'RISIKO_RENDAH';
      db.ai_predictions.push({
        id: allocId(db, 'ai_predictions'),
        dosen_id: r.dosen_id,
        mata_kuliah_id: r.mata_kuliah_id,
        model_version: modelVersion,
        risk_score: Number((prob * 100).toFixed(1)),
        predicted_label: label,
        confidence: Number((Math.max(prob, 1 - prob) * 100).toFixed(1)),
        features_json: JSON.stringify({
          hari: r.hari,
          jam_mulai: r.jam_mulai,
          dosen_absence_rate: Number((dRate * 100).toFixed(1)),
        }),
        created_at: new Date().toISOString(),
      });
    }

    saveDb(db);
    return {
      message: 'Model AI berhasil dilatih dan dievaluasi secara lokal.',
      data: getAnalyticsOverview(db),
    };
  }

  // ================= SMART RESCHEDULER (Q-LEARNING) =================
  if (cleanPath === '/ai/reschedule/recommend' && method === 'POST') {
    const mkId = Number(body?.mata_kuliah_id);
    const sksDiganti = Number(body?.sks_diganti);
    if (!mkId || !sksDiganti) throw new Error('Mata kuliah dan jumlah SKS pengganti wajib dipilih.');
    if (sksDiganti < 1 || sksDiganti > 4) {
      throw new Error('Aturan Akademik: Maksimal SKS per jadwal pengganti adalah 4 SKS.');
    }
    const mk = db.mata_kuliah.find((m) => m.id === mkId);
    if (!mk) throw new Error('Mata kuliah tidak ditemukan.');
    const rooms = db.ruangan
      .filter((r) => r.status_ruangan === 'TERSEDIA')
      .sort((a, b) => a.kode_ruangan.localeCompare(b.kode_ruangan));
    if (rooms.length === 0) throw new Error('Tidak ada ruangan aktif yang tersedia.');

    const classDays = db.roster.filter((r) => r.kelas_id === mk.kelas_id && r.status_aktif === 1);
    const durationMinutes = sksDiganti * 45;
    const baseDate = body?.start_date ? new Date(String(body.start_date) + 'T00:00:00') : new Date();

    const addMins = (hhmm: string, mins: number) => {
      const total = timeToMinutes(hhmm) + mins;
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    };

    const candidates: Array<{
      tanggal_rencana: string;
      hari: string;
      jam_mulai: string;
      jam_selesai: string;
      ruangan_id: number;
      kode_ruangan: string;
      nama_ruangan: string;
      stateKey: string;
      actionKey: string;
      reward: number;
      reasons: string[];
    }> = [];

    for (let offset = 1; offset <= 10; offset++) {
      const dt = new Date(baseDate.getTime() + offset * 86400000);
      const dateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const hari = getDayNameFromDate(dateStr);
      if (hari === 'Minggu') continue;

      for (const start of STANDARD_START_TIMES) {
        const end = addMins(start, durationMinutes);
        if (timeToMinutes(end) > 20 * 60) continue;

        for (const room of rooms) {
          const conflicts = detectRosterConflicts(db, {
            hari,
            jam_mulai: start,
            jam_selesai: end,
            ruangan_id: room.id,
            dosen_id: mk.dosen_id,
            kelas_id: mk.kelas_id,
          });
          if (conflicts.length > 0) continue;

          let reward = 0;
          const reasons = ['Bebas bentrok ruangan, dosen, dan kelas'];
          const startHour = Number(start.split(':')[0]);
          if (startHour >= 8 && startHour <= 13) {
            reward += 8;
            reasons.push('Jam efektif pagi/siang');
          } else if (startHour >= 16) {
            reward -= 3;
          } else {
            reward += 4;
          }

          const dayHist = db.absensi_dosen.filter((a) => {
            const ro = a.roster_id ? db.roster.find((r) => r.id === a.roster_id) : undefined;
            return a.dosen_id === mk.dosen_id && ro?.hari === hari;
          });
          if (dayHist.length > 0) {
            const rate =
              dayHist.filter((a) => a.status_kehadiran === 'HADIR').length / dayHist.length;
            reward += Number((rate * 10).toFixed(1));
            reasons.push(`Histori kehadiran hari ${hari}: ${Math.round(rate * 100)}%`);
          } else {
            reward += 5;
          }

          const sameDayClass = classDays.filter((c) => c.hari === hari);
          if (
            sameDayClass.some(
              (c) =>
                Math.abs(timeToMinutes(c.jam_selesai) - timeToMinutes(start)) <= 30 ||
                Math.abs(timeToMinutes(end) - timeToMinutes(c.jam_mulai)) <= 30
            )
          ) {
            reward += 7;
            reasons.push('Berdekatan dengan jadwal kelas hari yang sama');
          } else {
            reward += 2;
          }

          reward += Math.max(0, 6 - offset * 0.5);
          const timeBucket = startHour < 12 ? 'pagi' : startHour < 15 ? 'siang' : 'sore';
          candidates.push({
            tanggal_rencana: dateStr,
            hari,
            jam_mulai: start,
            jam_selesai: end,
            ruangan_id: room.id,
            kode_ruangan: room.kode_ruangan,
            nama_ruangan: room.nama_ruangan,
            stateKey: `${HARI_LIST.indexOf(hari as typeof HARI_LIST[number])}_${timeBucket}`,
            actionKey: `${start}_${room.kode_ruangan}`,
            reward: Number(reward.toFixed(2)),
            reasons,
          });
        }
      }
    }

    const episodes = 60;
    const alpha = 0.25;
    const gamma = 0.85;
    const qTable = new Map<string, Map<string, number>>();
    const getQ = (s: string, a: string) => qTable.get(s)?.get(a) ?? 0;
    const setQ = (s: string, a: string, v: number) => {
      if (!qTable.has(s)) qTable.set(s, new Map());
      qTable.get(s)!.set(a, v);
    };

    if (candidates.length > 0) {
      for (let ep = 0; ep < episodes; ep++) {
        for (let idx = 0; idx < candidates.length; idx++) {
          const cur = candidates[idx];
          const nextState = candidates[(idx + 1) % candidates.length].stateKey;
          const nextMap = qTable.get(nextState);
          const maxNextQ = nextMap && nextMap.size > 0 ? Math.max(...nextMap.values()) : 0;
          const oldQ = getQ(cur.stateKey, cur.actionKey);
          setQ(cur.stateKey, cur.actionKey, oldQ + alpha * (cur.reward + gamma * maxNextQ - oldQ));
        }
      }
    }

    const recommendations = candidates
      .map((c) => ({
        tanggal_rencana: c.tanggal_rencana,
        hari: c.hari,
        jam_mulai: c.jam_mulai,
        jam_selesai: c.jam_selesai,
        ruangan_id: c.ruangan_id,
        kode_ruangan: c.kode_ruangan,
        nama_ruangan: c.nama_ruangan,
        sks_diganti: sksDiganti,
        q_value: Number(getQ(c.stateKey, c.actionKey).toFixed(2)),
        reward_score: c.reward,
        reasons: c.reasons,
        constraints_verified: true,
      }))
      .sort((a, b) => b.q_value - a.q_value || b.reward_score - a.reward_score)
      .slice(0, 8);

    return {
      recommendations,
      q_learning_meta: {
        episodes,
        alpha,
        gamma,
        epsilon: 0.2,
        states_explored: qTable.size,
        valid_candidates_count: candidates.length,
      },
    };
  }

  // ================= AI ASSISTANT =================
  if (cleanPath === '/ai/assistant/ask' && method === 'POST') {
    const q = String(body?.question || '').trim();
    if (!q) throw new Error('Pertanyaan tidak boleh kosong.');

    const lecturers = db.dosen
      .filter((d) => d.status_aktif === 1)
      .map((d) => {
        const beban = db.beban_pengganti.filter((b) => b.dosen_id === d.id);
        return {
          id: d.id,
          nidn: d.nidn,
          nama: d.nama,
          gelar: d.gelar,
          hadir: db.absensi_dosen.filter(
            (a) => a.dosen_id === d.id && a.status_kehadiran === 'HADIR'
          ).length,
          tidak_hadir: db.absensi_dosen.filter(
            (a) => a.dosen_id === d.id && a.status_kehadiran === 'TIDAK_HADIR'
          ).length,
          total_sks_tertinggal: beban.reduce((s, b) => s + b.sks_tertinggal, 0),
          sks_terjadwal: beban.reduce((s, b) => s + b.sks_terjadwal, 0),
          sks_terlaksana: beban.reduce((s, b) => s + b.sks_terlaksana, 0),
        };
      });

    const courses = db.mata_kuliah.map((mk) => {
      const d = db.dosen.find((ds) => ds.id === mk.dosen_id);
      const k = db.kelas.find((kl) => kl.id === mk.kelas_id);
      return {
        kode_mk: mk.kode_mk,
        nama_mk: mk.nama_mk,
        sks: mk.sks,
        target_pertemuan: mk.target_pertemuan,
        nama_kelas: k?.nama_kelas || '',
        semester: k?.semester || 1,
        dosen: d?.gelar ? `${d.nama}, ${d.gelar}` : d?.nama || '',
        pertemuan_terlaksana: db.pertemuan.filter(
          (p) => p.mata_kuliah_id === mk.id && p.status_pertemuan === 'TERLAKSANA'
        ).length,
      };
    });

    const rosters = db.roster
      .filter((r) => r.status_aktif === 1)
      .map((r) => {
        const er = enrichRoster(db, r);
        return {
          hari: er.hari,
          jam_mulai: er.jam_mulai,
          jam_selesai: er.jam_selesai,
          sks: er.sks,
          jenis_jadwal: er.jenis_jadwal,
          nama_mk: er.nama_mk,
          nama_kelas: er.nama_kelas,
          kode_ruangan: er.kode_ruangan,
          dosen: er.dosen_gelar ? `${er.dosen_nama}, ${er.dosen_gelar}` : er.dosen_nama,
        };
      });

    const replacements = db.jadwal_pengganti.map((jp) => {
      const mk = db.mata_kuliah.find((m) => m.id === jp.mata_kuliah_id);
      const d = db.dosen.find((ds) => ds.id === jp.dosen_id);
      const k = db.kelas.find((kl) => kl.id === jp.kelas_id);
      const ru = db.ruangan.find((rm) => rm.id === jp.ruangan_id);
      return {
        tanggal_rencana: jp.tanggal_rencana,
        hari: jp.hari,
        jam_mulai: jp.jam_mulai,
        jam_selesai: jp.jam_selesai,
        sks_diganti: jp.sks_diganti,
        status_pengganti: jp.status_pengganti,
        nama_mk: mk?.nama_mk || '',
        nama_kelas: k?.nama_kelas || '',
        kode_ruangan: ru?.kode_ruangan || '',
        dosen: d?.gelar ? `${d.nama}, ${d.gelar}` : d?.nama || '',
      };
    });

    const rooms = db.ruangan.map((r) => ({
      kode_ruangan: r.kode_ruangan,
      nama_ruangan: r.nama_ruangan,
      kapasitas: r.kapasitas,
      lokasi: r.lokasi,
      status_ruangan: r.status_ruangan,
    }));

    const snapshot = { lecturers, courses, rosters, replacements, rooms };
    return {
      answer: answerFromLocalSnapshot(q, snapshot),
      sources: snapshot,
      model: 'local-browser-storage',
    };
  }

  throw new Error(`Endpoint lokal tidak ditemukan: ${method} ${cleanPath}`);
}
