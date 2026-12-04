import { Router } from 'express';
import { db } from '../db/database.ts';
import {
  confirmReplacementTransaction,
  createReplacementTransaction,
  getDayNameFromDate,
  recordAttendanceTransaction,
  StatusKehadiran,
} from '../services/academicService.ts';

const router = Router();

// ================= DASHBOARD SUMMARY =================
router.get('/dashboard', (req, res) => {
  const { semester, kelas_id, tanggal } = req.query;

  const rosterFilterSql: string[] = ['r.status_aktif = 1'];
  const rosterParams: unknown[] = [];
  if (semester && semester !== 'all') {
    rosterFilterSql.push('r.semester = ?');
    rosterParams.push(Number(semester));
  }
  if (kelas_id && kelas_id !== 'all') {
    rosterFilterSql.push('r.kelas_id = ?');
    rosterParams.push(Number(kelas_id));
  }
  const rosterWhere = rosterFilterSql.join(' AND ');

  const mkFilterSql: string[] = ['1=1'];
  const mkParams: unknown[] = [];
  if (semester && semester !== 'all') {
    mkFilterSql.push('k.semester = ?');
    mkParams.push(Number(semester));
  }
  if (kelas_id && kelas_id !== 'all') {
    mkFilterSql.push('mk.kelas_id = ?');
    mkParams.push(Number(kelas_id));
  }
  const mkWhere = mkFilterSql.join(' AND ');

  const absFilterSql: string[] = ['1=1'];
  const absParams: unknown[] = [];
  if (semester && semester !== 'all') {
    absFilterSql.push('k.semester = ?');
    absParams.push(Number(semester));
  }
  if (kelas_id && kelas_id !== 'all') {
    absFilterSql.push('mk.kelas_id = ?');
    absParams.push(Number(kelas_id));
  }
  if (tanggal && String(tanggal).trim() !== '') {
    absFilterSql.push('a.tanggal = ?');
    absParams.push(String(tanggal).trim());
  }
  const absWhere = absFilterSql.join(' AND ');

  const totalDosen = (db.prepare('SELECT COUNT(*) AS c FROM dosen WHERE status_aktif = 1').get() as { c: number }).c;
  const totalMataKuliah = (
    db
      .prepare(`SELECT COUNT(*) AS c FROM mata_kuliah mk JOIN kelas k ON k.id = mk.kelas_id WHERE ${mkWhere}`)
      .get(...mkParams) as { c: number }
  ).c;

  const totalJadwal = (
    db.prepare(`SELECT COUNT(*) AS c FROM roster r WHERE ${rosterWhere}`).get(...rosterParams) as { c: number }
  ).c;

  const totalPertemuanTerlaksana = (
    db
      .prepare(
        `SELECT COUNT(*) AS c
         FROM pertemuan p
         JOIN mata_kuliah mk ON mk.id = p.mata_kuliah_id
         JOIN kelas k ON k.id = mk.kelas_id
         WHERE p.status_pertemuan = 'TERLAKSANA' AND ${mkWhere}`
      )
      .get(...mkParams) as { c: number }
  ).c;

  const totalTargetPertemuan = (
    db
      .prepare(
        `SELECT COALESCE(SUM(mk.target_pertemuan), 0) AS s
         FROM mata_kuliah mk
         JOIN kelas k ON k.id = mk.kelas_id
         WHERE ${mkWhere}`
      )
      .get(...mkParams) as { s: number }
  ).s;

  const attendanceCounts = db
    .prepare(
      `SELECT a.status_kehadiran, COUNT(*) AS c
       FROM absensi_dosen a
       JOIN mata_kuliah mk ON mk.id = a.mata_kuliah_id
       JOIN kelas k ON k.id = mk.kelas_id
       WHERE ${absWhere}
       GROUP BY a.status_kehadiran`
    )
    .all(...absParams) as Array<{ status_kehadiran: string; c: number }>;

  const attMap: Record<string, number> = {
    HADIR: 0,
    TIDAK_HADIR: 0,
    MENUNGGU_KONFIRMASI: 0,
    DIBATALKAN: 0,
  };
  for (const row of attendanceCounts) {
    attMap[row.status_kehadiran] = row.c;
  }

  const bebanFilterSql: string[] = ['1=1'];
  const bebanParams: unknown[] = [];
  if (semester && semester !== 'all') {
    bebanFilterSql.push('k.semester = ?');
    bebanParams.push(Number(semester));
  }
  if (kelas_id && kelas_id !== 'all') {
    bebanFilterSql.push('b.kelas_id = ?');
    bebanParams.push(Number(kelas_id));
  }
  const bebanWhere = bebanFilterSql.join(' AND ');

  const bebanTotals = db
    .prepare(
      `SELECT
        COALESCE(SUM(b.sks_tertinggal), 0) AS total_tertinggal,
        COALESCE(SUM(b.sks_terjadwal), 0) AS total_terjadwal,
        COALESCE(SUM(b.sks_terlaksana), 0) AS total_terlaksana
       FROM beban_pengganti b
       JOIN kelas k ON k.id = b.kelas_id
       WHERE ${bebanWhere}`
    )
    .get(...bebanParams) as {
    total_tertinggal: number;
    total_terjadwal: number;
    total_terlaksana: number;
  };

  const progressPct =
    totalTargetPertemuan > 0
      ? Number(((totalPertemuanTerlaksana / totalTargetPertemuan) * 100).toFixed(1))
      : 0;

  const nearestRosters = db
    .prepare(
      `SELECT r.*, mk.kode_mk, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan, ru.nama_ruangan
       FROM roster r
       JOIN mata_kuliah mk ON mk.id = r.mata_kuliah_id
       JOIN dosen d ON d.id = r.dosen_id
       JOIN kelas k ON k.id = r.kelas_id
       JOIN ruangan ru ON ru.id = r.ruangan_id
       WHERE ${rosterWhere}
       ORDER BY r.hari ASC, r.jam_mulai ASC`
    )
    .all(...rosterParams);

  const replacementList = db
    .prepare(
      `SELECT jp.*, mk.nama_mk, mk.kode_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan
       FROM jadwal_pengganti jp
       JOIN mata_kuliah mk ON mk.id = jp.mata_kuliah_id
       JOIN dosen d ON d.id = jp.dosen_id
       JOIN kelas k ON k.id = jp.kelas_id
       JOIN ruangan ru ON ru.id = jp.ruangan_id
       ORDER BY jp.created_at DESC
       LIMIT 10`
    )
    .all();

  const courseProgressChart = db
    .prepare(
      `SELECT mk.id, mk.kode_mk, mk.nama_mk, mk.target_pertemuan, k.nama_kelas,
        (SELECT COUNT(*) FROM pertemuan p WHERE p.mata_kuliah_id = mk.id AND p.status_pertemuan = 'TERLAKSANA') AS terlaksana
       FROM mata_kuliah mk
       JOIN kelas k ON k.id = mk.kelas_id
       WHERE ${mkWhere}
       ORDER BY mk.kode_mk ASC`
    )
    .all(...mkParams);

  const sksChart = db
    .prepare(
      `SELECT d.nama || CASE WHEN d.gelar != '' THEN ', ' || d.gelar ELSE '' END AS dosen,
        COALESCE(SUM(b.sks_tertinggal), 0) AS tertinggal,
        COALESCE(SUM(b.sks_terjadwal), 0) AS terjadwal,
        COALESCE(SUM(b.sks_terlaksana), 0) AS terlaksana
       FROM beban_pengganti b
       JOIN dosen d ON d.id = b.dosen_id
       JOIN kelas k ON k.id = b.kelas_id
       WHERE ${bebanWhere}
       GROUP BY d.id`
    )
    .all(...bebanParams);

  const pendingConfirmations = getPendingConfirmationsList();

  const latestTraining = db
    .prepare('SELECT * FROM ai_training_logs ORDER BY trained_at DESC LIMIT 1')
    .get();

  const totalAbsSamples = (db.prepare('SELECT COUNT(*) AS c FROM absensi_dosen').get() as { c: number }).c;

  const examFilterSql: string[] = ["ju.status_ujian != 'DIBATALKAN'"];
  const examParams: unknown[] = [];
  if (semester && semester !== 'all') {
    examFilterSql.push('ju.semester = ?');
    examParams.push(Number(semester));
  }
  if (kelas_id && kelas_id !== 'all') {
    examFilterSql.push('ju.kelas_id = ?');
    examParams.push(Number(kelas_id));
  }
  const examWhere = examFilterSql.join(' AND ');

  const upcomingExams = db
    .prepare(
      `SELECT ju.*, mk.kode_mk, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan, ru.nama_ruangan
       FROM jadwal_ujian ju
       JOIN mata_kuliah mk ON mk.id = ju.mata_kuliah_id
       JOIN dosen d ON d.id = ju.dosen_id
       JOIN kelas k ON k.id = ju.kelas_id
       JOIN ruangan ru ON ru.id = ju.ruangan_id
       WHERE ${examWhere}
       ORDER BY ju.tanggal_ujian ASC, ju.jam_mulai ASC`
    )
    .all(...examParams);

  res.json({
    summary: {
      total_dosen: totalDosen,
      total_mata_kuliah: totalMataKuliah,
      total_jadwal: totalJadwal,
      total_pertemuan_terlaksana: totalPertemuanTerlaksana,
      total_target_pertemuan: totalTargetPertemuan,
      total_dosen_tidak_hadir: attMap.TIDAK_HADIR,
      total_sks_tertinggal: bebanTotals.total_tertinggal,
      total_sks_terjadwal_pengganti: bebanTotals.total_terjadwal,
      total_sks_diselesaikan: bebanTotals.total_terlaksana,
      persentase_progres: progressPct,
    },
    charts: {
      attendance: [
        { name: 'Hadir', value: attMap.HADIR, color: '#16A34A' },
        { name: 'Tidak Hadir', value: attMap.TIDAK_HADIR, color: '#DC2626' },
        { name: 'Menunggu', value: attMap.MENUNGGU_KONFIRMASI, color: '#D97706' },
        { name: 'Dibatalkan', value: attMap.DIBATALKAN, color: '#64748B' },
      ],
      progress: courseProgressChart,
      sks: sksChart,
    },
    nearest_rosters: nearestRosters,
    upcoming_exams: upcomingExams,
    replacements: replacementList,
    pending_confirmations: pendingConfirmations,
    ai_status: {
      sample_count: totalAbsSamples,
      latest_training: latestTraining || null,
    },
  });
});

function getPendingConfirmationsList(targetDate?: string) {
  const today = targetDate || new Date().toISOString().slice(0, 10);
  const nowTime = new Date().toTimeString().slice(0, 5);
  const todayDayName = getDayNameFromDate(today);

  // 1. Existing records explicitly marked MENUNGGU_KONFIRMASI
  const explicitPending = db
    .prepare(
      `SELECT a.id AS absensi_id, a.roster_id, a.tanggal, a.status_kehadiran,
        r.hari, r.jam_mulai, r.jam_selesai, r.sks, r.jenis_jadwal,
        mk.nama_mk, mk.kode_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan
       FROM absensi_dosen a
       JOIN roster r ON r.id = a.roster_id
       JOIN mata_kuliah mk ON mk.id = a.mata_kuliah_id
       JOIN dosen d ON d.id = a.dosen_id
       JOIN kelas k ON k.id = r.kelas_id
       JOIN ruangan ru ON ru.id = r.ruangan_id
       WHERE a.status_kehadiran = 'MENUNGGU_KONFIRMASI'`
    )
    .all() as Array<Record<string, unknown>>;

  // 2. Today's active rosters whose class has already finished (jam_selesai <= nowTime) and have NO attendance row for today
  const unrecordedToday = db
    .prepare(
      `SELECT NULL AS absensi_id, r.id AS roster_id, ? AS tanggal, 'MENUNGGU_KONFIRMASI' AS status_kehadiran,
        r.hari, r.jam_mulai, r.jam_selesai, r.sks, r.jenis_jadwal,
        mk.nama_mk, mk.kode_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan
       FROM roster r
       JOIN mata_kuliah mk ON mk.id = r.mata_kuliah_id
       JOIN dosen d ON d.id = r.dosen_id
       JOIN kelas k ON k.id = r.kelas_id
       JOIN ruangan ru ON ru.id = r.ruangan_id
       WHERE r.status_aktif = 1
         AND r.hari = ?
         AND r.jam_selesai <= ?
         AND NOT EXISTS (
           SELECT 1 FROM absensi_dosen a WHERE a.roster_id = r.id AND a.tanggal = ?
         )`
    )
    .all(today, todayDayName, nowTime, today) as Array<Record<string, unknown>>;

  return [...explicitPending, ...unrecordedToday];
}

// ================= ATTENDANCE =================
router.get('/attendance', (req, res) => {
  const { tanggal, dosen_id, status } = req.query;

  let query = `
    SELECT a.*,
      r.hari, r.jam_mulai, r.jam_selesai, r.sks, r.jenis_jadwal,
      mk.kode_mk, mk.nama_mk,
      d.nama AS dosen_nama, d.gelar AS dosen_gelar,
      k.nama_kelas, ru.kode_ruangan
    FROM absensi_dosen a
    LEFT JOIN roster r ON r.id = a.roster_id
    JOIN mata_kuliah mk ON mk.id = a.mata_kuliah_id
    JOIN dosen d ON d.id = a.dosen_id
    LEFT JOIN kelas k ON k.id = mk.kelas_id
    LEFT JOIN ruangan ru ON ru.id = r.ruangan_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (tanggal && String(tanggal).trim() !== '') {
    query += ' AND a.tanggal = ?';
    params.push(String(tanggal).trim());
  }
  if (dosen_id && dosen_id !== 'all') {
    query += ' AND a.dosen_id = ?';
    params.push(Number(dosen_id));
  }
  if (status && status !== 'all') {
    query += ' AND a.status_kehadiran = ?';
    params.push(String(status));
  }

  query += ' ORDER BY a.tanggal DESC, a.id DESC';
  const records = db.prepare(query).all(...params);
  const pending = getPendingConfirmationsList(
    tanggal && String(tanggal).trim() ? String(tanggal).trim() : undefined
  );

  res.json({ data: records, pending });
});

router.post('/attendance/confirm', (req, res) => {
  const { roster_id, tanggal, status_kehadiran, catatan } = req.body as {
    roster_id?: number;
    tanggal?: string;
    status_kehadiran?: StatusKehadiran;
    catatan?: string;
  };

  if (!roster_id || !tanggal || !status_kehadiran) {
    res.status(400).json({ error: 'Roster, tanggal, dan status kehadiran wajib diisi.' });
    return;
  }

  if (!['MENUNGGU_KONFIRMASI', 'HADIR', 'TIDAK_HADIR', 'DIBATALKAN'].includes(status_kehadiran)) {
    res.status(400).json({ error: 'Status kehadiran tidak valid.' });
    return;
  }

  try {
    const record = recordAttendanceTransaction({
      roster_id: Number(roster_id),
      tanggal: String(tanggal).slice(0, 10),
      status_kehadiran,
      catatan: catatan || '',
      actorName: 'Pengguna Lokal',
    });
    res.json({ data: record, message: 'Kehadiran dosen berhasil dicatat.' });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mencatat kehadiran.' });
  }
});

router.delete('/attendance/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare('SELECT id, pertemuan_id FROM absensi_dosen WHERE id = ?')
    .get(id) as { id: number; pertemuan_id: number | null } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Catatan kehadiran tidak ditemukan.' });
    return;
  }

  const linkedBeban = db
    .prepare('SELECT id, sks_terjadwal, sks_terlaksana FROM beban_pengganti WHERE absensi_id = ?')
    .get(id) as { id: number; sks_terjadwal: number; sks_terlaksana: number } | undefined;

  if (linkedBeban && (linkedBeban.sks_terjadwal > 0 || linkedBeban.sks_terlaksana > 0)) {
    res.status(409).json({
      error:
        'Catatan kehadiran tidak dapat dihapus karena beban SKS penggantinya sudah dijadwalkan atau terlaksana.',
    });
    return;
  }

  db.transaction(() => {
    db.prepare('DELETE FROM beban_pengganti WHERE absensi_id = ?').run(id);
    db.prepare('DELETE FROM absensi_dosen WHERE id = ?').run(id);
    if (existing.pertemuan_id) {
      db.prepare('DELETE FROM pertemuan WHERE id = ?').run(existing.pertemuan_id);
    }
  })();

  res.json({ message: 'Catatan kehadiran berhasil dihapus.' });
});

// ================= REPLACEMENT MANAGEMENT =================
router.get('/replacements', (_req, res) => {
  const bebanList = db
    .prepare(
      `SELECT b.*, mk.kode_mk, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas,
        a.tanggal AS tanggal_absen, a.catatan AS catatan_absen
       FROM beban_pengganti b
       JOIN absensi_dosen a ON a.id = b.absensi_id
       JOIN mata_kuliah mk ON mk.id = b.mata_kuliah_id
       JOIN dosen d ON d.id = b.dosen_id
       JOIN kelas k ON k.id = b.kelas_id
       ORDER BY b.created_at DESC, b.id DESC`
    )
    .all();

  const jadwalList = db
    .prepare(
      `SELECT jp.*, mk.kode_mk, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar,
        k.nama_kelas, ru.kode_ruangan, ru.nama_ruangan
       FROM jadwal_pengganti jp
       JOIN mata_kuliah mk ON mk.id = jp.mata_kuliah_id
       JOIN dosen d ON d.id = jp.dosen_id
       JOIN kelas k ON k.id = jp.kelas_id
       JOIN ruangan ru ON ru.id = jp.ruangan_id
       ORDER BY jp.tanggal_rencana DESC, jp.id DESC`
    )
    .all();

  const totals = db
    .prepare(
      `SELECT
        COALESCE(SUM(sks_tertinggal), 0) AS total_sks_tertinggal,
        COALESCE(SUM(sks_terjadwal), 0) AS total_sks_terjadwal,
        COALESCE(SUM(sks_terlaksana), 0) AS total_sks_terlaksana
       FROM beban_pengganti`
    )
    .get() as {
    total_sks_tertinggal: number;
    total_sks_terjadwal: number;
    total_sks_terlaksana: number;
  };

  // Summary per course so user sees remaining unscheduled SKS easily
  const courseBurdens = db
    .prepare(
      `SELECT b.mata_kuliah_id, mk.kode_mk, mk.nama_mk, mk.sks AS sks_mk,
        d.id AS dosen_id, d.nama AS dosen_nama, d.gelar AS dosen_gelar,
        k.id AS kelas_id, k.nama_kelas,
        SUM(b.sks_tertinggal) AS total_tertinggal,
        SUM(b.sks_terjadwal) AS total_terjadwal,
        SUM(b.sks_terlaksana) AS total_terlaksana,
        SUM(b.sks_tertinggal - b.sks_terjadwal) AS sisa_belum_dijadwalkan,
        SUM(b.sks_tertinggal - b.sks_terlaksana) AS sisa_harus_diganti
       FROM beban_pengganti b
       JOIN mata_kuliah mk ON mk.id = b.mata_kuliah_id
       JOIN dosen d ON d.id = b.dosen_id
       JOIN kelas k ON k.id = b.kelas_id
       GROUP BY b.mata_kuliah_id`
    )
    .all();

  res.json({
    summary: {
      ...totals,
      sisa_sks_harus_diganti: Math.max(0, totals.total_sks_tertinggal - totals.total_sks_terlaksana),
      sisa_sks_belum_dijadwalkan: Math.max(0, totals.total_sks_tertinggal - totals.total_sks_terjadwal),
    },
    beban: bebanList,
    course_burdens: courseBurdens,
    jadwal_pengganti: jadwalList,
  });
});

router.post('/replacements', (req, res) => {
  const {
    mata_kuliah_id,
    ruangan_id,
    tanggal_rencana,
    jam_mulai,
    jam_selesai,
    sks_diganti,
    jumlah_pertemuan_dipenuhi = 1,
    catatan = '',
  } = req.body;

  if (!mata_kuliah_id || !ruangan_id || !tanggal_rencana || !jam_mulai || !jam_selesai || !sks_diganti) {
    res.status(400).json({ error: 'Semua field jadwal pengganti wajib diisi.' });
    return;
  }

  try {
    const created = createReplacementTransaction({
      mata_kuliah_id: Number(mata_kuliah_id),
      ruangan_id: Number(ruangan_id),
      tanggal_rencana: String(tanggal_rencana),
      jam_mulai: String(jam_mulai),
      jam_selesai: String(jam_selesai),
      sks_diganti: Number(sks_diganti),
      jumlah_pertemuan_dipenuhi: Number(jumlah_pertemuan_dipenuhi),
      catatan: String(catatan),
    });
    res.status(201).json({ data: created, message: 'Jadwal pengganti berhasil dijadwalkan.' });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal membuat jadwal pengganti.' });
  }
});

router.post('/replacements/:id/confirm', (req, res) => {
  const id = Number(req.params.id);
  const { status_pengganti, catatan } = req.body as {
    status_pengganti?: 'TERLAKSANA' | 'TIDAK_HADIR' | 'DIBATALKAN';
    catatan?: string;
  };

  if (!status_pengganti || !['TERLAKSANA', 'TIDAK_HADIR', 'DIBATALKAN'].includes(status_pengganti)) {
    res.status(400).json({ error: 'Status konfirmasi jadwal pengganti tidak valid.' });
    return;
  }

  try {
    const updated = confirmReplacementTransaction({
      jadwal_pengganti_id: id,
      status_pengganti,
      catatan,
    });
    res.json({ data: updated, message: 'Status jadwal pengganti diperbarui.' });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengonfirmasi jadwal pengganti.' });
  }
});

// ================= TEACHING PROGRESS =================
router.get('/progress', (req, res) => {
  const { kelas_id, semester } = req.query;

  let where = '1=1';
  const params: unknown[] = [];
  if (kelas_id && kelas_id !== 'all') {
    where += ' AND mk.kelas_id = ?';
    params.push(Number(kelas_id));
  }
  if (semester && semester !== 'all') {
    where += ' AND k.semester = ?';
    params.push(Number(semester));
  }

  const courses = db
    .prepare(
      `SELECT mk.id, mk.kode_mk, mk.nama_mk, mk.sks, mk.target_pertemuan,
        d.nama AS dosen_nama, d.gelar AS dosen_gelar,
        k.nama_kelas, k.semester, k.tahun_akademik,
        (SELECT COUNT(*) FROM pertemuan p WHERE p.mata_kuliah_id = mk.id AND p.status_pertemuan = 'TERLAKSANA') AS pertemuan_terlaksana,
        (SELECT COUNT(*) FROM pertemuan p WHERE p.mata_kuliah_id = mk.id AND p.status_pertemuan = 'TIDAK_HADIR') AS pertemuan_tidak_hadir,
        (SELECT COUNT(*) FROM pertemuan p WHERE p.mata_kuliah_id = mk.id AND p.status_pertemuan IN ('TERJADWAL', 'DIBATALKAN')) AS pertemuan_belum_terlaksana,
        COALESCE((SELECT SUM(b.sks_tertinggal) FROM beban_pengganti b WHERE b.mata_kuliah_id = mk.id), 0) AS sks_tertinggal,
        COALESCE((SELECT SUM(b.sks_terjadwal) FROM beban_pengganti b WHERE b.mata_kuliah_id = mk.id), 0) AS sks_pengganti_terjadwal,
        COALESCE((SELECT SUM(b.sks_terlaksana) FROM beban_pengganti b WHERE b.mata_kuliah_id = mk.id), 0) AS sks_pengganti_terlaksana
       FROM mata_kuliah mk
       JOIN dosen d ON d.id = mk.dosen_id
       JOIN kelas k ON k.id = mk.kelas_id
       WHERE ${where}
       ORDER BY mk.kode_mk ASC`
    )
    .all(...params) as Array<{
    id: number;
    kode_mk: string;
    nama_mk: string;
    sks: number;
    target_pertemuan: number;
    dosen_nama: string;
    dosen_gelar: string;
    nama_kelas: string;
    semester: number;
    tahun_akademik: string;
    pertemuan_terlaksana: number;
    pertemuan_tidak_hadir: number;
    pertemuan_belum_terlaksana: number;
    sks_tertinggal: number;
    sks_pengganti_terjadwal: number;
    sks_pengganti_terlaksana: number;
  }>;

  const enriched = courses.map((c) => {
    const tersisa = Math.max(0, c.target_pertemuan - c.pertemuan_terlaksana);
    const persentase_pertemuan =
      c.target_pertemuan > 0
        ? Number(((c.pertemuan_terlaksana / c.target_pertemuan) * 100).toFixed(1))
        : 0;
    const total_sks_target = c.target_pertemuan * c.sks;
    const sks_terpenuhi = c.pertemuan_terlaksana * c.sks;
    const persentase_sks =
      total_sks_target > 0 ? Number(((sks_terpenuhi / total_sks_target) * 100).toFixed(1)) : 0;
    const persentase_pengganti =
      c.sks_tertinggal > 0
        ? Number(((c.sks_pengganti_terlaksana / c.sks_tertinggal) * 100).toFixed(1))
        : 100;

    return {
      ...c,
      pertemuan_tersisa: tersisa,
      persentase_progres: persentase_pertemuan,
      total_sks_target,
      sks_terpenuhi,
      persentase_sks,
      sisa_sks_pengganti: Math.max(0, c.sks_tertinggal - c.sks_pengganti_terlaksana),
      persentase_pengganti,
    };
  });

  res.json({ data: enriched });
});

export default router;
