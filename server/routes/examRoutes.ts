import { Router } from 'express';
import { db } from '../db/database.ts';
import {
  detectExamConflicts,
  getDayNameFromDate,
  normalizeTime,
  timeToMinutes,
} from '../services/academicService.ts';

const router = Router();

router.get('/', (req, res) => {
  const { jenis_ujian, kelas_id, semester, dosen_id, status_ujian } = req.query;

  let query = `
    SELECT ju.*,
      mk.kode_mk, mk.nama_mk,
      d.nidn, d.nama AS dosen_nama, d.gelar AS dosen_gelar,
      k.nama_kelas, k.tahun_akademik, k.program_studi,
      ru.kode_ruangan, ru.nama_ruangan, ru.lokasi
    FROM jadwal_ujian ju
    JOIN mata_kuliah mk ON mk.id = ju.mata_kuliah_id
    JOIN dosen d ON d.id = ju.dosen_id
    JOIN kelas k ON k.id = ju.kelas_id
    JOIN ruangan ru ON ru.id = ju.ruangan_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (jenis_ujian && jenis_ujian !== 'all') {
    query += ' AND ju.jenis_ujian = ?';
    params.push(String(jenis_ujian));
  }
  if (kelas_id && kelas_id !== 'all') {
    query += ' AND ju.kelas_id = ?';
    params.push(Number(kelas_id));
  }
  if (semester && semester !== 'all') {
    query += ' AND ju.semester = ?';
    params.push(Number(semester));
  }
  if (dosen_id && dosen_id !== 'all') {
    query += ' AND ju.dosen_id = ?';
    params.push(Number(dosen_id));
  }
  if (status_ujian && status_ujian !== 'all') {
    query += ' AND ju.status_ujian = ?';
    params.push(String(status_ujian));
  }

  query += ' ORDER BY ju.tanggal_ujian ASC, ju.jam_mulai ASC';
  const rows = db.prepare(query).all(...params);
  res.json({ data: rows });
});

router.post('/check-conflict', (req, res) => {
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
  } = req.body;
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
    res.json({ conflicts: [] });
    return;
  }

  const conflicts = detectExamConflicts({
    tanggal_ujian: String(tanggal_ujian),
    jam_mulai: start,
    jam_selesai: end,
    ruangan_id: Number(ruangan_id),
    dosen_id: Number(dosen_id),
    kelas_id: Number(kelas_id),
    mata_kuliah_id: Number(mata_kuliah_id),
    jenis_ujian,
    excludeExamId: exclude_exam_id ? Number(exclude_exam_id) : undefined,
  });

  res.json({ conflicts });
});

router.post('/', (req, res) => {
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
  } = req.body;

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
    res.status(400).json({ error: 'Seluruh field jadwal ujian wajib diisi dengan benar.' });
    return;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(tanggal_ujian))) {
    res.status(400).json({ error: 'Format tanggal ujian tidak valid (YYYY-MM-DD).' });
    return;
  }

  if (timeToMinutes(start) >= timeToMinutes(end)) {
    res.status(400).json({ error: 'Jam selesai ujian harus lebih besar daripada jam mulai.' });
    return;
  }

  const ruangan = db
    .prepare('SELECT status_ruangan FROM ruangan WHERE id = ?')
    .get(Number(ruangan_id)) as { status_ruangan: string } | undefined;
  if (!ruangan || ruangan.status_ruangan !== 'TERSEDIA') {
    res.status(400).json({ error: 'Ruangan tidak tersedia untuk dijadwalkan.' });
    return;
  }

  const conflicts = detectExamConflicts({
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
    res.status(409).json({
      error: `Konflik jadwal ujian terdeteksi: ${conflicts.map((c) => c.message).join(' ')}`,
      conflicts,
    });
    return;
  }

  const hari = getDayNameFromDate(String(tanggal_ujian));
  const result = db
    .prepare(
      `INSERT INTO jadwal_ujian (
        jenis_ujian, mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester,
        tanggal_ujian, hari, jam_mulai, jam_selesai, sks, jumlah_pertemuan, status_ujian, catatan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'TERJADWAL', ?)`
    )
    .run(
      jenis_ujian,
      Number(mata_kuliah_id),
      Number(dosen_id),
      Number(kelas_id),
      Number(ruangan_id),
      Number(semester),
      String(tanggal_ujian),
      hari,
      start,
      end,
      Number(sks),
      String(catatan || '').trim()
    );

  const created = db
    .prepare(
      `SELECT ju.*, mk.kode_mk, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan, ru.nama_ruangan
       FROM jadwal_ujian ju
       JOIN mata_kuliah mk ON mk.id = ju.mata_kuliah_id
       JOIN dosen d ON d.id = ju.dosen_id
       JOIN kelas k ON k.id = ju.kelas_id
       JOIN ruangan ru ON ru.id = ju.ruangan_id
       WHERE ju.id = ?`
    )
    .get(result.lastInsertRowid);

  res.status(201).json({ data: created });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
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
  } = req.body;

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
    res.status(400).json({ error: 'Seluruh field jadwal ujian wajib diisi.' });
    return;
  }

  if (timeToMinutes(start) >= timeToMinutes(end)) {
    res.status(400).json({ error: 'Jam selesai ujian harus lebih besar dari jam mulai.' });
    return;
  }

  const conflicts = detectExamConflicts({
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
    res.status(409).json({
      error: `Konflik jadwal ujian terdeteksi: ${conflicts.map((c) => c.message).join(' ')}`,
      conflicts,
    });
    return;
  }

  const hari = getDayNameFromDate(String(tanggal_ujian));
  db.prepare(
    `UPDATE jadwal_ujian
     SET jenis_ujian = ?, mata_kuliah_id = ?, dosen_id = ?, kelas_id = ?, ruangan_id = ?, semester = ?,
         tanggal_ujian = ?, hari = ?, jam_mulai = ?, jam_selesai = ?, sks = ?, status_ujian = ?, catatan = ?
     WHERE id = ?`
  ).run(
    jenis_ujian,
    Number(mata_kuliah_id),
    Number(dosen_id),
    Number(kelas_id),
    Number(ruangan_id),
    Number(semester),
    String(tanggal_ujian),
    hari,
    start,
    end,
    Number(sks),
    String(status_ujian),
    String(catatan || '').trim(),
    id
  );

  const updated = db
    .prepare(
      `SELECT ju.*, mk.kode_mk, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan, ru.nama_ruangan
       FROM jadwal_ujian ju
       JOIN mata_kuliah mk ON mk.id = ju.mata_kuliah_id
       JOIN dosen d ON d.id = ju.dosen_id
       JOIN kelas k ON k.id = ju.kelas_id
       JOIN ruangan ru ON ru.id = ju.ruangan_id
       WHERE ju.id = ?`
    )
    .get(id);

  res.json({ data: updated });
});

router.patch('/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const { status_ujian } = req.body;
  if (!['TERJADWAL', 'TERLAKSANA', 'DIBATALKAN'].includes(String(status_ujian))) {
    res.status(400).json({ error: 'Status ujian tidak valid.' });
    return;
  }
  db.prepare('UPDATE jadwal_ujian SET status_ujian = ? WHERE id = ?').run(String(status_ujian), id);
  const updated = db.prepare('SELECT * FROM jadwal_ujian WHERE id = ?').get(id);
  res.json({ data: updated });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM jadwal_ujian WHERE id = ?').run(id);
  res.json({ message: 'Jadwal ujian berhasil dihapus.' });
});

export default router;
