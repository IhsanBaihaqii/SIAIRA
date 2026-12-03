import { Router } from 'express';
import { db } from '../db/database.ts';
import { authenticateToken, requireRole } from '../middleware/auth.ts';
import {
  detectRosterConflicts,
  normalizeTime,
  timeToMinutes,
} from '../services/academicService.ts';

const router = Router();
router.use(authenticateToken);

router.get('/', (req, res) => {
  const { kelas_id, semester, dosen_id, hari, jenis_jadwal, include_inactive } = req.query;

  let query = `
    SELECT r.*,
      mk.kode_mk, mk.nama_mk, mk.target_pertemuan,
      d.nidn, d.nama AS dosen_nama, d.gelar AS dosen_gelar,
      k.nama_kelas, k.tahun_akademik, k.program_studi,
      ru.kode_ruangan, ru.nama_ruangan, ru.lokasi
    FROM roster r
    JOIN mata_kuliah mk ON mk.id = r.mata_kuliah_id
    JOIN dosen d ON d.id = r.dosen_id
    JOIN kelas k ON k.id = r.kelas_id
    JOIN ruangan ru ON ru.id = r.ruangan_id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (include_inactive !== 'true') {
    query += ' AND r.status_aktif = 1';
  }
  if (kelas_id && kelas_id !== 'all') {
    query += ' AND r.kelas_id = ?';
    params.push(Number(kelas_id));
  }
  if (semester && semester !== 'all') {
    query += ' AND r.semester = ?';
    params.push(Number(semester));
  }
  if (dosen_id && dosen_id !== 'all') {
    query += ' AND r.dosen_id = ?';
    params.push(Number(dosen_id));
  }
  if (hari && hari !== 'all') {
    query += ' AND r.hari = ?';
    params.push(String(hari));
  }
  if (jenis_jadwal && jenis_jadwal !== 'all') {
    query += ' AND r.jenis_jadwal = ?';
    params.push(String(jenis_jadwal));
  }

  query += ' ORDER BY r.hari ASC, r.jam_mulai ASC';
  const rows = db.prepare(query).all(...params);
  res.json({ data: rows });
});

router.post('/check-conflict', (req, res) => {
  const { hari, jam_mulai, jam_selesai, ruangan_id, dosen_id, kelas_id, exclude_roster_id } = req.body;
  const start = normalizeTime(String(jam_mulai || ''));
  const end = normalizeTime(String(jam_selesai || ''));
  if (!hari || !start || !end || !ruangan_id || !dosen_id || !kelas_id) {
    res.json({ conflicts: [] });
    return;
  }
  const conflicts = detectRosterConflicts({
    hari: String(hari),
    jam_mulai: start,
    jam_selesai: end,
    ruangan_id: Number(ruangan_id),
    dosen_id: Number(dosen_id),
    kelas_id: Number(kelas_id),
    excludeRosterId: exclude_roster_id ? Number(exclude_roster_id) : undefined,
  });
  res.json({ conflicts });
});

router.post('/', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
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
  } = req.body;

  const start = normalizeTime(String(jam_mulai || ''));
  const end = normalizeTime(String(jam_selesai || ''));

  if (!mata_kuliah_id || !dosen_id || !kelas_id || !ruangan_id || !semester || !hari || !start || !end || !sks) {
    res.status(400).json({ error: 'Seluruh field jadwal roster wajib diisi dengan benar.' });
    return;
  }
  if (timeToMinutes(start) >= timeToMinutes(end)) {
    res.status(400).json({ error: 'Jam selesai harus lebih besar daripada jam mulai.' });
    return;
  }

  const ruangan = db.prepare('SELECT status_ruangan, kode_ruangan FROM ruangan WHERE id = ?').get(Number(ruangan_id)) as
    | { status_ruangan: string; kode_ruangan: string }
    | undefined;
  if (!ruangan || ruangan.status_ruangan !== 'TERSEDIA') {
    res.status(400).json({ error: 'Ruangan tidak tersedia untuk dijadwalkan.' });
    return;
  }

  const conflicts = detectRosterConflicts({
    hari: String(hari),
    jam_mulai: start,
    jam_selesai: end,
    ruangan_id: Number(ruangan_id),
    dosen_id: Number(dosen_id),
    kelas_id: Number(kelas_id),
  });

  if (conflicts.length > 0) {
    res.status(409).json({
      error: `Konflik jadwal terdeteksi: ${conflicts.map((c) => c.message).join(' ')}`,
      conflicts,
    });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO roster (mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester, hari, jam_mulai, jam_selesai, sks, jenis_jadwal, status_aktif)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      Number(mata_kuliah_id),
      Number(dosen_id),
      Number(kelas_id),
      Number(ruangan_id),
      Number(semester),
      String(hari),
      start,
      end,
      Number(sks),
      String(jenis_jadwal)
    );

  const created = db
    .prepare(
      `SELECT r.*, mk.kode_mk, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan, ru.nama_ruangan
       FROM roster r
       JOIN mata_kuliah mk ON mk.id = r.mata_kuliah_id
       JOIN dosen d ON d.id = r.dosen_id
       JOIN kelas k ON k.id = r.kelas_id
       JOIN ruangan ru ON ru.id = r.ruangan_id
       WHERE r.id = ?`
    )
    .get(result.lastInsertRowid);

  res.status(201).json({ data: created });
});

router.put('/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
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
  } = req.body;

  const start = normalizeTime(String(jam_mulai || ''));
  const end = normalizeTime(String(jam_selesai || ''));

  if (!mata_kuliah_id || !dosen_id || !kelas_id || !ruangan_id || !semester || !hari || !start || !end || !sks) {
    res.status(400).json({ error: 'Seluruh field jadwal roster wajib diisi.' });
    return;
  }
  if (timeToMinutes(start) >= timeToMinutes(end)) {
    res.status(400).json({ error: 'Jam selesai harus lebih besar dari jam mulai.' });
    return;
  }

  const conflicts = detectRosterConflicts({
    hari: String(hari),
    jam_mulai: start,
    jam_selesai: end,
    ruangan_id: Number(ruangan_id),
    dosen_id: Number(dosen_id),
    kelas_id: Number(kelas_id),
    excludeRosterId: id,
  });

  if (conflicts.length > 0) {
    res.status(409).json({
      error: `Konflik jadwal terdeteksi: ${conflicts.map((c) => c.message).join(' ')}`,
      conflicts,
    });
    return;
  }

  db.prepare(
    `UPDATE roster
     SET mata_kuliah_id = ?, dosen_id = ?, kelas_id = ?, ruangan_id = ?, semester = ?, hari = ?, jam_mulai = ?, jam_selesai = ?, sks = ?, jenis_jadwal = ?
     WHERE id = ?`
  ).run(
    Number(mata_kuliah_id),
    Number(dosen_id),
    Number(kelas_id),
    Number(ruangan_id),
    Number(semester),
    String(hari),
    start,
    end,
    Number(sks),
    String(jenis_jadwal),
    id
  );

  const updated = db
    .prepare(
      `SELECT r.*, mk.kode_mk, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan, ru.nama_ruangan
       FROM roster r
       JOIN mata_kuliah mk ON mk.id = r.mata_kuliah_id
       JOIN dosen d ON d.id = r.dosen_id
       JOIN kelas k ON k.id = r.kelas_id
       JOIN ruangan ru ON ru.id = r.ruangan_id
       WHERE r.id = ?`
    )
    .get(id);

  res.json({ data: updated });
});

router.delete('/:id', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const id = Number(req.params.id);
  // Soft deactivate so attendance & replacement history linked via ON DELETE SET NULL or roster_id remains intact
  db.prepare('UPDATE roster SET status_aktif = 0 WHERE id = ?').run(id);
  res.json({ message: 'Roster dinonaktifkan; riwayat kehadiran dan pengganti tetap terjaga.' });
});

// Bulk CSV Import endpoint for Roster (automatically creates/matches Kelas, Dosen, Ruangan, Mata Kuliah)
router.post('/import-csv', requireRole('Administrator', 'Petugas Akademik'), (req, res) => {
  const { rows } = req.body as {
    rows?: Array<{
      kelas: string;
      semester: number | string;
      mata_kuliah: string;
      sks: number | string;
      dosen: string;
      hari: string;
      jam: string;
      ruang: string;
    }>;
  };

  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'Data CSV kosong atau format tidak valid.' });
    return;
  }

  try {
    const importedIds: number[] = [];
    const tx = db.transaction(() => {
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

        // Split name and title if comma present
        const [dosenNama, dosenGelar = ''] = dosenRaw.split(',').map((s) => s.trim());

        let kelas = db
          .prepare('SELECT id FROM kelas WHERE nama_kelas = ? AND semester = ?')
          .get(namaKelas, semester) as { id: number } | undefined;
        if (!kelas) {
          const kRes = db
            .prepare(
              "INSERT INTO kelas (nama_kelas, semester, tahun_akademik, program_studi) VALUES (?, ?, '2026/2027', 'Umum')"
            )
            .run(namaKelas, semester);
          kelas = { id: Number(kRes.lastInsertRowid) };
        }

        let dosen = db.prepare('SELECT id FROM dosen WHERE nama = ?').get(dosenNama) as { id: number } | undefined;
        if (!dosen) {
          const nidn = `NIDN-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;
          const dRes = db
            .prepare('INSERT INTO dosen (nidn, nama, gelar, status_aktif) VALUES (?, ?, ?, 1)')
            .run(nidn, dosenNama, dosenGelar);
          dosen = { id: Number(dRes.lastInsertRowid) };
        }

        let ruangan = db
          .prepare('SELECT id FROM ruangan WHERE kode_ruangan = ?')
          .get(ruangKode) as { id: number } | undefined;
        if (!ruangenCheck(ruangan)) {
          const rRes = db
            .prepare(
              "INSERT INTO ruangan (kode_ruangan, nama_ruangan, kapasitas, lokasi, status_ruangan) VALUES (?, ?, 40, 'Gedung Kuliah', 'TERSEDIA')"
            )
            .run(ruangKode, `Ruang ${ruangKode}`);
          ruangan = { id: Number(rRes.lastInsertRowid) };
        }

        let mk = db
          .prepare('SELECT id FROM mata_kuliah WHERE nama_mk = ? AND kelas_id = ?')
          .get(namaMk, kelas.id) as { id: number } | undefined;
        if (!mk) {
          const kodeMk = `MK-${semester}${Math.floor(Math.random() * 900 + 100)}`;
          const mRes = db
            .prepare(
              'INSERT INTO mata_kuliah (kode_mk, nama_mk, sks, dosen_id, kelas_id, target_pertemuan) VALUES (?, ?, ?, ?, ?, 17)'
            )
            .run(kodeMk, namaMk, sks, dosen.id, kelas.id);
          mk = { id: Number(mRes.lastInsertRowid) };
        }

        const conflicts = detectRosterConflicts({
          hari,
          jam_mulai: jamParts[0],
          jam_selesai: jamParts[1],
          ruangan_id: ruangan!.id,
          dosen_id: dosen.id,
          kelas_id: kelas.id,
        });

        if (conflicts.length > 0) {
          throw new Error(`Konflik pada import "${namaMk}" (${hari} ${jamParts[0]}-${jamParts[1]}): ${conflicts[0].message}`);
        }

        const rInsert = db
          .prepare(
            `INSERT INTO roster (mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester, hari, jam_mulai, jam_selesai, sks, jenis_jadwal, status_aktif)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'NORMAL', 1)`
          )
          .run(mk.id, dosen.id, kelas.id, ruangan!.id, semester, hari, jamParts[0], jamParts[1], sks);
        importedIds.push(Number(rInsert.lastInsertRowid));
      }
    });

    tx();
    res.status(201).json({ message: `${importedIds.length} jadwal berhasil diimpor.`, count: importedIds.length });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengimpor CSV.' });
  }
});

function ruangenCheck(r: { id: number } | undefined): r is { id: number } {
  return Boolean(r);
}

export default router;
