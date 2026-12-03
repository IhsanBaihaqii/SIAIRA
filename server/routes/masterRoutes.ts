import { Router } from 'express';
import { db } from '../db/database.ts';
import { authenticateToken, requireRole } from '../middleware/auth.ts';

const router = Router();
router.use(authenticateToken);

// ================= DOSEN =================
router.get('/dosen', (req, res) => {
  const search = String(req.query.search || '').trim();
  const status = req.query.status;
  let query = 'SELECT * FROM dosen WHERE 1=1';
  const params: unknown[] = [];

  if (search) {
    query += ' AND (nidn LIKE ? OR nama LIKE ? OR email LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (status !== undefined && status !== '' && status !== 'all') {
    query += ' AND status_aktif = ?';
    params.push(Number(status));
  }
  query += ' ORDER BY nama ASC';
  const rows = db.prepare(query).all(...params);
  res.json({ data: rows });
});

router.post('/dosen', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const { nidn, nama, gelar = '', email = '', telepon = '', status_aktif = 1 } = req.body;
  if (!nidn || !nama) {
    res.status(400).json({ error: 'NIDN/ID Dosen dan Nama wajib diisi.' });
    return;
  }
  try {
    const result = db
      .prepare(
        'INSERT INTO dosen (nidn, nama, gelar, email, telepon, status_aktif) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(String(nidn).trim(), String(nama).trim(), String(gelar).trim(), String(email).trim(), String(telepon).trim(), status_aktif ? 1 : 0);
    const created = db.prepare('SELECT * FROM dosen WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ data: created });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menambah dosen.';
    res.status(400).json({ error: msg.includes('UNIQUE') ? 'NIDN sudah terdaftar.' : msg });
  }
});

router.put('/dosen/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
  const { nidn, nama, gelar = '', email = '', telepon = '', status_aktif = 1 } = req.body;
  if (!nidn || !nama) {
    res.status(400).json({ error: 'NIDN/ID Dosen dan Nama wajib diisi.' });
    return;
  }
  try {
    db.prepare(
      'UPDATE dosen SET nidn = ?, nama = ?, gelar = ?, email = ?, telepon = ?, status_aktif = ? WHERE id = ?'
    ).run(String(nidn).trim(), String(nama).trim(), String(gelar).trim(), String(email).trim(), String(telepon).trim(), status_aktif ? 1 : 0, id);
    const updated = db.prepare('SELECT * FROM dosen WHERE id = ?').get(id);
    res.json({ data: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memperbarui dosen.';
    res.status(400).json({ error: msg.includes('UNIQUE') ? 'NIDN sudah digunakan dosen lain.' : msg });
  }
});

router.delete('/dosen/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
  try {
    db.prepare('DELETE FROM dosen WHERE id = ?').run(id);
    res.json({ message: 'Data dosen berhasil dihapus.' });
  } catch {
    res.status(409).json({
      error: 'Dosen tidak dapat dihapus karena masih terhubung dengan mata kuliah, roster, atau riwayat absensi.',
    });
  }
});

// ================= KELAS =================
router.get('/kelas', (req, res) => {
  const search = String(req.query.search || '').trim();
  const semester = req.query.semester;
  let query = 'SELECT * FROM kelas WHERE 1=1';
  const params: unknown[] = [];

  if (search) {
    query += ' AND (nama_kelas LIKE ? OR program_studi LIKE ? OR tahun_akademik LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (semester && semester !== 'all') {
    query += ' AND semester = ?';
    params.push(Number(semester));
  }
  query += ' ORDER BY semester ASC, nama_kelas ASC';
  const rows = db.prepare(query).all(...params);
  res.json({ data: rows });
});

router.post('/kelas', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const { nama_kelas, semester, tahun_akademik, program_studi } = req.body;
  if (!nama_kelas || !semester || !tahun_akademik || !program_studi) {
    res.status(400).json({ error: 'Nama kelas, semester, tahun akademik, dan program studi wajib diisi.' });
    return;
  }
  try {
    const result = db
      .prepare(
        'INSERT INTO kelas (nama_kelas, semester, tahun_akademik, program_studi) VALUES (?, ?, ?, ?)'
      )
      .run(String(nama_kelas).trim(), Number(semester), String(tahun_akademik).trim(), String(program_studi).trim());
    const created = db.prepare('SELECT * FROM kelas WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ data: created });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menambah kelas.';
    res.status(400).json({ error: msg.includes('UNIQUE') ? 'Kombinasi kelas, semester, dan tahun akademik sudah ada.' : msg });
  }
});

router.put('/kelas/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
  const { nama_kelas, semester, tahun_akademik, program_studi } = req.body;
  if (!nama_kelas || !semester || !tahun_akademik || !program_studi) {
    res.status(400).json({ error: 'Semua field kelas wajib diisi.' });
    return;
  }
  try {
    db.prepare(
      'UPDATE kelas SET nama_kelas = ?, semester = ?, tahun_akademik = ?, program_studi = ? WHERE id = ?'
    ).run(String(nama_kelas).trim(), Number(semester), String(tahun_akademik).trim(), String(program_studi).trim(), id);
    const updated = db.prepare('SELECT * FROM kelas WHERE id = ?').get(id);
    res.json({ data: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memperbarui kelas.';
    res.status(400).json({ error: msg.includes('UNIQUE') ? 'Kelas tersebut sudah ada.' : msg });
  }
});

router.delete('/kelas/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
  try {
    db.prepare('DELETE FROM kelas WHERE id = ?').run(id);
    res.json({ message: 'Data kelas berhasil dihapus.' });
  } catch {
    res.status(409).json({
      error: 'Kelas tidak dapat dihapus karena masih digunakan oleh mata kuliah atau roster.',
    });
  }
});

// ================= MATA KULIAH =================
router.get('/mata-kuliah', (req, res) => {
  const search = String(req.query.search || '').trim();
  const kelasId = req.query.kelas_id;
  let query = `
    SELECT mk.*, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, k.semester, k.tahun_akademik
    FROM mata_kuliah mk
    JOIN dosen d ON d.id = mk.dosen_id
    JOIN kelas k ON k.id = mk.kelas_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (search) {
    query += ' AND (mk.kode_mk LIKE ? OR mk.nama_mk LIKE ? OR d.nama LIKE ? OR k.nama_kelas LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (kelasId && kelasId !== 'all') {
    query += ' AND mk.kelas_id = ?';
    params.push(Number(kelasId));
  }
  query += ' ORDER BY mk.kode_mk ASC';
  const rows = db.prepare(query).all(...params);
  res.json({ data: rows });
});

router.post('/mata-kuliah', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const { kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan = 17 } = req.body;
  if (!kode_mk || !nama_mk || !sks || !dosen_id || !kelas_id) {
    res.status(400).json({ error: 'Kode MK, nama mata kuliah, SKS, dosen, dan kelas wajib diisi.' });
    return;
  }
  try {
    const result = db
      .prepare(
        'INSERT INTO mata_kuliah (kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(String(kode_mk).trim(), String(nama_mk).trim(), Number(sks), Number(dosen_id), Number(kelas_id), Number(target_pertemuan) || 17);
    const created = db
      .prepare(
        `SELECT mk.*, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, k.semester, k.tahun_akademik
         FROM mata_kuliah mk
         JOIN dosen d ON d.id = mk.dosen_id
         JOIN kelas k ON k.id = mk.kelas_id
         WHERE mk.id = ?`
      )
      .get(result.lastInsertRowid);
    res.status(201).json({ data: created });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menambah mata kuliah.';
    res.status(400).json({ error: msg.includes('UNIQUE') ? 'Kode mata kuliah sudah ada.' : msg });
  }
});

router.put('/mata-kuliah/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
  const { kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan = 17 } = req.body;
  if (!kode_mk || !nama_mk || !sks || !dosen_id || !kelas_id) {
    res.status(400).json({ error: 'Semua field mata kuliah wajib diisi.' });
    return;
  }
  try {
    db.prepare(
      'UPDATE mata_kuliah SET kode_mk = ?, nama_mk = ?, sks = ?, dosen_id = ?, kelas_id = ?, target_pertemuan = ? WHERE id = ?'
    ).run(String(kode_mk).trim(), String(nama_mk).trim(), Number(sks), Number(dosen_id), Number(kelas_id), Number(target_pertemuan) || 17, id);
    const updated = db
      .prepare(
        `SELECT mk.*, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, k.semester, k.tahun_akademik
         FROM mata_kuliah mk
         JOIN dosen d ON d.id = mk.dosen_id
         JOIN kelas k ON k.id = mk.kelas_id
         WHERE mk.id = ?`
      )
      .get(id);
    res.json({ data: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memperbarui mata kuliah.';
    res.status(400).json({ error: msg.includes('UNIQUE') ? 'Kode mata kuliah sudah digunakan.' : msg });
  }
});

router.delete('/mata-kuliah/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
  try {
    db.prepare('DELETE FROM mata_kuliah WHERE id = ?').run(id);
    res.json({ message: 'Mata kuliah berhasil dihapus.' });
  } catch {
    res.status(409).json({
      error: 'Mata kuliah tidak dapat dihapus karena masih memiliki jadwal roster.',
    });
  }
});

// ================= RUANGAN =================
router.get('/ruangan', (req, res) => {
  const search = String(req.query.search || '').trim();
  const status = req.query.status;
  let query = 'SELECT * FROM ruangan WHERE 1=1';
  const params: unknown[] = [];

  if (search) {
    query += ' AND (kode_ruangan LIKE ? OR nama_ruangan LIKE ? OR lokasi LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (status && status !== 'all') {
    query += ' AND status_ruangan = ?';
    params.push(String(status));
  }
  query += ' ORDER BY kode_ruangan ASC';
  const rows = db.prepare(query).all(...params);
  res.json({ data: rows });
});

router.post('/ruangan', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const { kode_ruangan, nama_ruangan, kapasitas = 40, lokasi = '', status_ruangan = 'TERSEDIA' } = req.body;
  if (!kode_ruangan || !nama_ruangan) {
    res.status(400).json({ error: 'Kode ruangan dan nama ruangan wajib diisi.' });
    return;
  }
  try {
    const result = db
      .prepare(
        'INSERT INTO ruangan (kode_ruangan, nama_ruangan, kapasitas, lokasi, status_ruangan) VALUES (?, ?, ?, ?, ?)'
      )
      .run(String(kode_ruangan).trim(), String(nama_ruangan).trim(), Number(kapasitas) || 40, String(lokasi).trim(), String(status_ruangan));
    const created = db.prepare('SELECT * FROM ruangan WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ data: created });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menambah ruangan.';
    res.status(400).json({ error: msg.includes('UNIQUE') ? 'Kode ruangan sudah ada.' : msg });
  }
});

router.put('/ruangan/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
  const { kode_ruangan, nama_ruangan, kapasitas = 40, lokasi = '', status_ruangan = 'TERSEDIA' } = req.body;
  if (!kode_ruangan || !nama_ruangan) {
    res.status(400).json({ error: 'Kode dan nama ruangan wajib diisi.' });
    return;
  }
  try {
    db.prepare(
      'UPDATE ruangan SET kode_ruangan = ?, nama_ruangan = ?, kapasitas = ?, lokasi = ?, status_ruangan = ? WHERE id = ?'
    ).run(String(kode_ruangan).trim(), String(nama_ruangan).trim(), Number(kapasitas) || 40, String(lokasi).trim(), String(status_ruangan), id);
    const updated = db.prepare('SELECT * FROM ruangan WHERE id = ?').get(id);
    res.json({ data: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal memperbarui ruangan.';
    res.status(400).json({ error: msg.includes('UNIQUE') ? 'Kode ruangan sudah digunakan.' : msg });
  }
});

router.delete('/ruangan/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
  try {
    db.prepare('DELETE FROM ruangan WHERE id = ?').run(id);
    res.json({ message: 'Ruangan berhasil dihapus.' });
  } catch {
    res.status(409).json({
      error: 'Ruangan tidak dapat dihapus karena masih dipakai oleh jadwal roster.',
    });
  }
});

export default router;
