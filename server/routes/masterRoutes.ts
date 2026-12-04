import { Router } from 'express';
import { db } from '../db/database.ts';
import { getDayNameFromDate } from '../services/academicService.ts';

const router = Router();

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

router.post('/dosen', (req, res) => {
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

router.put('/dosen/:id', (req, res) => {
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

router.delete('/dosen/:id', (req, res) => {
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

router.post('/kelas', (req, res) => {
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

router.put('/kelas/:id', (req, res) => {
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

router.delete('/kelas/:id', (req, res) => {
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

router.post('/mata-kuliah', (req, res) => {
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

router.put('/mata-kuliah/:id', (req, res) => {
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

router.delete('/mata-kuliah/:id', (req, res) => {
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

router.post('/ruangan', (req, res) => {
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

router.put('/ruangan/:id', (req, res) => {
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

router.delete('/ruangan/:id', (req, res) => {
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

// ================= EXPORT / IMPORT / RESET DATA =================
router.get('/export', (_req, res) => {
  const lecturers = db
    .prepare(
      `SELECT d.id, d.nidn, d.nama, d.gelar, d.email, d.telepon, d.status_aktif,
        (SELECT COUNT(*) FROM absensi_dosen a WHERE a.dosen_id = d.id AND a.status_kehadiran = 'HADIR') AS hadir,
        (SELECT COUNT(*) FROM absensi_dosen a WHERE a.dosen_id = d.id AND a.status_kehadiran = 'TIDAK_HADIR') AS tidak_hadir,
        COALESCE((SELECT SUM(b.sks_tertinggal) FROM beban_pengganti b WHERE b.dosen_id = d.id), 0) AS total_sks_tertinggal,
        COALESCE((SELECT SUM(b.sks_terjadwal) FROM beban_pengganti b WHERE b.dosen_id = d.id), 0) AS sks_terjadwal,
        COALESCE((SELECT SUM(b.sks_terlaksana) FROM beban_pengganti b WHERE b.dosen_id = d.id), 0) AS sks_terlaksana
       FROM dosen d
       ORDER BY d.id ASC`
    )
    .all();

  const courses = db
    .prepare(
      `SELECT mk.kode_mk, mk.nama_mk, mk.sks, mk.target_pertemuan, k.nama_kelas, k.semester,
        d.nama || CASE WHEN d.gelar != '' THEN ', ' || d.gelar ELSE '' END AS dosen,
        (SELECT COUNT(*) FROM pertemuan p WHERE p.mata_kuliah_id = mk.id AND p.status_pertemuan = 'TERLAKSANA') AS pertemuan_terlaksana
       FROM mata_kuliah mk
       JOIN dosen d ON d.id = mk.dosen_id
       JOIN kelas k ON k.id = mk.kelas_id
       ORDER BY mk.id ASC`
    )
    .all();

  const rosters = db
    .prepare(
      `SELECT r.hari, r.jam_mulai, r.jam_selesai, r.sks, r.jenis_jadwal,
        mk.nama_mk, k.nama_kelas, ru.kode_ruangan,
        d.nama || CASE WHEN d.gelar != '' THEN ', ' || d.gelar ELSE '' END AS dosen
       FROM roster r
       JOIN mata_kuliah mk ON mk.id = r.mata_kuliah_id
       JOIN dosen d ON d.id = r.dosen_id
       JOIN kelas k ON k.id = r.kelas_id
       JOIN ruangan ru ON ru.id = r.ruangan_id
       WHERE r.status_aktif = 1
       ORDER BY r.id ASC`
    )
    .all();

  const replacements = db
    .prepare(
      `SELECT jp.tanggal_rencana, jp.hari, jp.jam_mulai, jp.jam_selesai, jp.sks_diganti,
        jp.jumlah_pertemuan_dipenuhi, jp.status_pengganti, jp.catatan,
        mk.nama_mk, k.nama_kelas, ru.kode_ruangan,
        d.nama || CASE WHEN d.gelar != '' THEN ', ' || d.gelar ELSE '' END AS dosen
       FROM jadwal_pengganti jp
       JOIN mata_kuliah mk ON mk.id = jp.mata_kuliah_id
       JOIN dosen d ON d.id = jp.dosen_id
       JOIN kelas k ON k.id = jp.kelas_id
       JOIN ruangan ru ON ru.id = jp.ruangan_id
       ORDER BY jp.id ASC`
    )
    .all();

  const exams = db
    .prepare(
      `SELECT ju.jenis_ujian, ju.tanggal_ujian, ju.hari, ju.jam_mulai, ju.jam_selesai, ju.sks,
              ju.jumlah_pertemuan, ju.status_ujian, ju.catatan,
              mk.nama_mk, k.nama_kelas, k.semester, ru.kode_ruangan,
              CASE WHEN d.gelar != '' THEN d.nama || ', ' || d.gelar ELSE d.nama END AS dosen
       FROM jadwal_ujian ju
       JOIN mata_kuliah mk ON mk.id = ju.mata_kuliah_id
       JOIN dosen d ON d.id = ju.dosen_id
       JOIN kelas k ON k.id = ju.kelas_id
       JOIN ruangan ru ON ru.id = ju.ruangan_id
       ORDER BY ju.tanggal_ujian ASC, ju.jam_mulai ASC`
    )
    .all();

  const rooms = db
    .prepare('SELECT kode_ruangan, nama_ruangan, kapasitas, lokasi, status_ruangan FROM ruangan ORDER BY id ASC')
    .all();

  const classes = db
    .prepare('SELECT nama_kelas, semester, tahun_akademik, program_studi FROM kelas ORDER BY id ASC')
    .all();

  res.json({
    exported_at: new Date().toISOString(),
    lecturers,
    courses,
    rosters,
    exams,
    replacements,
    rooms,
    classes,
  });
});

router.post('/import', (req, res) => {
  const payload = req.body as {
    lecturers?: Array<Record<string, unknown>>;
    courses?: Array<Record<string, unknown>>;
    rosters?: Array<Record<string, unknown>>;
    exams?: Array<Record<string, unknown>>;
    rooms?: Array<Record<string, unknown>>;
    classes?: Array<Record<string, unknown>>;
    replacements?: Array<Record<string, unknown>>;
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
    res.status(400).json({
      error: 'Format JSON tidak valid. Harus berisi lecturers, courses, rosters, exams, atau rooms.',
    });
    return;
  }

  try {
    let counts = { lecturers: 0, classes: 0, rooms: 0, courses: 0, rosters: 0, exams: 0 };
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM detail_pemenuhan').run();
      db.prepare('DELETE FROM jadwal_pengganti').run();
      db.prepare('DELETE FROM beban_pengganti').run();
      db.prepare('DELETE FROM absensi_dosen').run();
      db.prepare('DELETE FROM pertemuan').run();
      db.prepare('DELETE FROM ai_predictions').run();
      db.prepare('DELETE FROM ai_training_logs').run();
      db.prepare('DELETE FROM jadwal_ujian').run();
      db.prepare('DELETE FROM roster').run();
      db.prepare('DELETE FROM mata_kuliah').run();
      db.prepare('DELETE FROM ruangan').run();
      db.prepare('DELETE FROM kelas').run();
      db.prepare('DELETE FROM dosen').run();

      const dosenMap = new Map<string, number>();
      const splitDosenLabel = (raw: string) => {
        const [namaPart, ...gelarParts] = String(raw || '').split(',').map((s) => s.trim());
        return { nama: namaPart, gelar: gelarParts.join(', ') };
      };

      const insertDosen = db.prepare(
        'INSERT INTO dosen (nidn, nama, gelar, email, telepon, status_aktif) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const l of payload.lecturers || []) {
        const nidn = String(l.nidn || `NIDN-${Date.now()}-${Math.floor(Math.random() * 1000)}`).trim();
        const nama = String(l.nama || '').trim();
        if (!nama) continue;
        const gelar = String(l.gelar || '').trim();
        const email = String(l.email || '').trim();
        const telepon = String(l.telepon || '').trim();
        const statusAktif = l.status_aktif === 0 ? 0 : 1;
        const id = Number(insertDosen.run(nidn, nama, gelar, email, telepon, statusAktif).lastInsertRowid);
        dosenMap.set(nama.toLowerCase(), id);
        if (gelar) dosenMap.set(`${nama}, ${gelar}`.toLowerCase(), id);
        counts.lecturers++;
      }

      const kelasMap = new Map<string, number>();
      const insertKelas = db.prepare(
        'INSERT INTO kelas (nama_kelas, semester, tahun_akademik, program_studi) VALUES (?, ?, ?, ?)'
      );
      const ensureKelas = (namaKelas: string, semester: number, tahun = '2026/2027', prodi = 'Sistem Informasi') => {
        const key = `${namaKelas.toLowerCase()}::${semester}`;
        const existing = kelasMap.get(key) ?? kelasMap.get(namaKelas.toLowerCase());
        if (existing) return existing;
        const id = Number(insertKelas.run(namaKelas, semester, tahun, prodi).lastInsertRowid);
        kelasMap.set(key, id);
        if (!kelasMap.has(namaKelas.toLowerCase())) kelasMap.set(namaKelas.toLowerCase(), id);
        counts.classes++;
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
      const insertRoom = db.prepare(
        'INSERT INTO ruangan (kode_ruangan, nama_ruangan, kapasitas, lokasi, status_ruangan) VALUES (?, ?, ?, ?, ?)'
      );
      for (const rm of payload.rooms || []) {
        const kode = String(rm.kode_ruangan || '').trim();
        if (!kode) continue;
        const id = Number(
          insertRoom.run(
            kode,
            String(rm.nama_ruangan || `Ruang ${kode}`).trim(),
            Number(rm.kapasitas || 40),
            String(rm.lokasi || '').trim(),
            String(rm.status_ruangan || 'TERSEDIA')
          ).lastInsertRowid
        );
        roomMap.set(kode.toLowerCase(), id);
        counts.rooms++;
      }

      const ensureDosenByLabel = (label: string) => {
        const norm = label.trim().toLowerCase();
        if (dosenMap.has(norm)) return dosenMap.get(norm)!;
        const { nama, gelar } = splitDosenLabel(label);
        if (dosenMap.has(nama.toLowerCase())) return dosenMap.get(nama.toLowerCase())!;
        const id = Number(
          insertDosen.run(`NIDN-${Date.now()}-${counts.lecturers + 1}`, nama, gelar, '', '', 1).lastInsertRowid
        );
        dosenMap.set(nama.toLowerCase(), id);
        if (gelar) dosenMap.set(`${nama}, ${gelar}`.toLowerCase(), id);
        counts.lecturers++;
        return id;
      };

      const mkMap = new Map<string, { id: number; dosen_id: number; kelas_id: number; semester: number }>();
      const insertMk = db.prepare(
        'INSERT INTO mata_kuliah (kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const c of payload.courses || []) {
        const namaMk = String(c.nama_mk || '').trim();
        if (!namaMk) continue;
        const kodeMk = String(c.kode_mk || `MK-${counts.courses + 101}`).trim();
        const sks = Number(c.sks || 2);
        const target = Number(c.target_pertemuan || 17);
        const namaKelas = String(c.nama_kelas || '24M11').trim();
        const semester = Number(c.semester || 5);
        const dosenLabel = String(c.dosen || '').trim();
        const dosenId = ensureDosenByLabel(dosenLabel || 'Dosen');
        const kelasId = ensureKelas(namaKelas, semester);
        const id = Number(insertMk.run(kodeMk, namaMk, sks, dosenId, kelasId, target).lastInsertRowid);
        mkMap.set(`${namaMk.toLowerCase()}::${namaKelas.toLowerCase()}`, { id, dosen_id: dosenId, kelas_id: kelasId, semester });
        mkMap.set(namaMk.toLowerCase(), { id, dosen_id: dosenId, kelas_id: kelasId, semester });
        counts.courses++;
      }

      const insertRoster = db.prepare(
        `INSERT INTO roster (mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester, hari, jam_mulai, jam_selesai, sks, jenis_jadwal, status_aktif)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      );
      for (const r of payload.rosters || []) {
        const namaMk = String(r.nama_mk || '').trim();
        const namaKelas = String(r.nama_kelas || '24M11').trim();
        const kodeRuangan = String(r.kode_ruangan || '').trim();
        const dosenLabel = String(r.dosen || '').trim();
        if (!namaMk || !kodeRuangan) continue;

        let roomId = roomMap.get(kodeRuangan.toLowerCase());
        if (!roomId) {
          roomId = Number(insertRoom.run(kodeRuangan, `Ruang ${kodeRuangan}`, 40, '', 'TERSEDIA').lastInsertRowid);
          roomMap.set(kodeRuangan.toLowerCase(), roomId);
          counts.rooms++;
        }

        let mkInfo = mkMap.get(`${namaMk.toLowerCase()}::${namaKelas.toLowerCase()}`) || mkMap.get(namaMk.toLowerCase());
        if (!mkInfo) {
          const dosenId = ensureDosenByLabel(dosenLabel || 'Dosen');
          const kelasId = ensureKelas(namaKelas, Number(r.semester || 5));
          const mkId = Number(
            insertMk.run(`MK-${counts.courses + 101}`, namaMk, Number(r.sks || 2), dosenId, kelasId, 17).lastInsertRowid
          );
          mkInfo = { id: mkId, dosen_id: dosenId, kelas_id: kelasId, semester: Number(r.semester || 5) };
          mkMap.set(namaMk.toLowerCase(), mkInfo);
          counts.courses++;
        }

        const dosenId = dosenLabel ? ensureDosenByLabel(dosenLabel) : mkInfo.dosen_id;
        insertRoster.run(
          mkInfo.id,
          dosenId,
          mkInfo.kelas_id,
          roomId,
          mkInfo.semester,
          String(r.hari || 'Senin').trim(),
          String(r.jam_mulai || '08:00').trim(),
          String(r.jam_selesai || '09:30').trim(),
          Number(r.sks || 2),
          String(r.jenis_jadwal || 'NORMAL')
        );
        counts.rosters++;
      }
      const insertExam = db.prepare(
        `INSERT INTO jadwal_ujian (
          jenis_ujian, mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester,
          tanggal_ujian, hari, jam_mulai, jam_selesai, sks, jumlah_pertemuan, status_ujian, catatan
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ex of payload.exams || []) {
        const namaMk = String(ex.nama_mk || '').trim();
        const namaKelas = String(ex.nama_kelas || '24M11').trim();
        const kodeRuangan = String(ex.kode_ruangan || '').trim();
        const dosenLabel = String(ex.dosen || '').trim();
        const tanggalUjian = String(ex.tanggal_ujian || '').trim();
        if (!namaMk || !kodeRuangan || !tanggalUjian) continue;

        let roomId = roomMap.get(kodeRuangan.toLowerCase());
        if (!roomId) {
          roomId = Number(insertRoom.run(kodeRuangan, `Ruang ${kodeRuangan}`, 40, '', 'TERSEDIA').lastInsertRowid);
          roomMap.set(kodeRuangan.toLowerCase(), roomId);
          counts.rooms++;
        }

        let mkInfo = mkMap.get(`${namaMk.toLowerCase()}::${namaKelas.toLowerCase()}`) || mkMap.get(namaMk.toLowerCase());
        if (!mkInfo) {
          const dosenId = ensureDosenByLabel(dosenLabel || 'Dosen');
          const semester = Number(ex.semester || 5);
          const kelasId = ensureKelas(namaKelas, semester);
          const mkId = Number(
            insertMk.run(`MK-${counts.courses + 101}`, namaMk, Number(ex.sks || 2), dosenId, kelasId, 17).lastInsertRowid
          );
          mkInfo = { id: mkId, dosen_id: dosenId, kelas_id: kelasId, semester };
          mkMap.set(namaMk.toLowerCase(), mkInfo);
          counts.courses++;
        }

        const dosenId = dosenLabel ? ensureDosenByLabel(dosenLabel) : mkInfo.dosen_id;
        const jenisUjian = String(ex.jenis_ujian || 'UAS').toUpperCase() === 'UTS' ? 'UTS' : 'UAS';
        const statusUjian = ['TERJADWAL', 'TERLAKSANA', 'DIBATALKAN'].includes(String(ex.status_ujian || ''))
          ? String(ex.status_ujian)
          : 'TERJADWAL';
        insertExam.run(
          jenisUjian,
          mkInfo.id,
          dosenId,
          mkInfo.kelas_id,
          roomId,
          Number(ex.semester || mkInfo.semester),
          tanggalUjian,
          String(ex.hari || getDayNameFromDate(tanggalUjian)).trim(),
          String(ex.jam_mulai || '09:00').trim(),
          String(ex.jam_selesai || '10:30').trim(),
          Number(ex.sks || 2),
          Number(ex.jumlah_pertemuan || 1),
          statusUjian,
          String(ex.catatan || '').trim()
        );
        counts.exams++;
      }
    });

    tx();
    res.json({
      message: `Data berhasil diimpor (${counts.lecturers} dosen, ${counts.courses} mata kuliah, ${counts.rosters} roster, ${counts.exams} ujian, ${counts.rooms} ruangan).`,
      counts,
    });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengimpor JSON.' });
  }
});

router.delete('/reset', (_req, res) => {
  try {
    db.transaction(() => {
      db.prepare('DELETE FROM detail_pemenuhan').run();
      db.prepare('DELETE FROM jadwal_pengganti').run();
      db.prepare('DELETE FROM beban_pengganti').run();
      db.prepare('DELETE FROM absensi_dosen').run();
      db.prepare('DELETE FROM pertemuan').run();
      db.prepare('DELETE FROM ai_predictions').run();
      db.prepare('DELETE FROM ai_training_logs').run();
      db.prepare('DELETE FROM jadwal_ujian').run();
      db.prepare('DELETE FROM roster').run();
      db.prepare('DELETE FROM mata_kuliah').run();
      db.prepare('DELETE FROM ruangan').run();
      db.prepare('DELETE FROM kelas').run();
      db.prepare('DELETE FROM dosen').run();
    })();
    res.json({ message: 'Seluruh data akademik lokal telah dihapus.' });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menghapus data.' });
  }
});

export default router;
