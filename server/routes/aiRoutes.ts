import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { db } from '../db/database.ts';
import { authenticateToken, requireRole } from '../middleware/auth.ts';
import { getAnalyticsOverview, trainAbsenceModel } from '../ai/mlEngine.ts';
import { recommendReplacementSlots } from '../ai/smartRescheduler.ts';

const router = Router();
router.use(authenticateToken);

router.get('/analytics', (_req, res) => {
  try {
    const overview = getAnalyticsOverview();
    res.json(overview);
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat analitik AI.' });
  }
});

router.post('/train', requireRole('Administrator', 'Petugas Akademik'), async (_req, res) => {
  try {
    const updated = await trainAbsenceModel();
    res.json({
      message: 'Model TensorFlow.js berhasil dilatih dan dievaluasi.',
      data: updated,
    });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal melatih model AI.' });
  }
});

router.post('/reschedule/recommend', (req, res) => {
  const { mata_kuliah_id, sks_diganti, start_date } = req.body as {
    mata_kuliah_id?: number;
    sks_diganti?: number;
    start_date?: string;
  };
  if (!mata_kuliah_id || !sks_diganti) {
    res.status(400).json({ error: 'Mata kuliah dan jumlah SKS pengganti wajib dipilih.' });
    return;
  }
  try {
    const result = recommendReplacementSlots({
      mata_kuliah_id: Number(mata_kuliah_id),
      sks_diganti: Number(sks_diganti),
      start_date,
    });
    res.json(result);
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mencari rekomendasi jadwal.' });
  }
});

router.post('/assistant/ask', async (req, res) => {
  const { question } = req.body as { question?: string };
  if (!question || !question.trim()) {
    res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
    return;
  }

  // Gather live, strictly verified academic snapshot directly from SQLite database
  const lecturers = db
    .prepare(
      `SELECT d.id, d.nidn, d.nama, d.gelar,
        (SELECT COUNT(*) FROM absensi_dosen a WHERE a.dosen_id = d.id AND a.status_kehadiran = 'HADIR') AS hadir,
        (SELECT COUNT(*) FROM absensi_dosen a WHERE a.dosen_id = d.id AND a.status_kehadiran = 'TIDAK_HADIR') AS tidak_hadir,
        COALESCE((SELECT SUM(b.sks_tertinggal) FROM beban_pengganti b WHERE b.dosen_id = d.id), 0) AS total_sks_tertinggal,
        COALESCE((SELECT SUM(b.sks_terjadwal) FROM beban_pengganti b WHERE b.dosen_id = d.id), 0) AS sks_terjadwal,
        COALESCE((SELECT SUM(b.sks_terlaksana) FROM beban_pengganti b WHERE b.dosen_id = d.id), 0) AS sks_terlaksana
       FROM dosen d
       WHERE d.status_aktif = 1`
    )
    .all() as Array<Record<string, unknown>>;

  const courses = db
    .prepare(
      `SELECT mk.kode_mk, mk.nama_mk, mk.sks, mk.target_pertemuan, k.nama_kelas, k.semester,
        d.nama || CASE WHEN d.gelar != '' THEN ', ' || d.gelar ELSE '' END AS dosen,
        (SELECT COUNT(*) FROM pertemuan p WHERE p.mata_kuliah_id = mk.id AND p.status_pertemuan = 'TERLAKSANA') AS pertemuan_terlaksana
       FROM mata_kuliah mk
       JOIN dosen d ON d.id = mk.dosen_id
       JOIN kelas k ON k.id = mk.kelas_id`
    )
    .all() as Array<Record<string, unknown>>;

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
       ORDER BY r.hari ASC, r.jam_mulai ASC`
    )
    .all() as Array<Record<string, unknown>>;

  const replacements = db
    .prepare(
      `SELECT jp.tanggal_rencana, jp.hari, jp.jam_mulai, jp.jam_selesai, jp.sks_diganti, jp.status_pengganti,
        mk.nama_mk, k.nama_kelas, ru.kode_ruangan,
        d.nama || CASE WHEN d.gelar != '' THEN ', ' || d.gelar ELSE '' END AS dosen
       FROM jadwal_pengganti jp
       JOIN mata_kuliah mk ON mk.id = jp.mata_kuliah_id
       JOIN dosen d ON d.id = jp.dosen_id
       JOIN kelas k ON k.id = jp.kelas_id
       JOIN ruangan ru ON ru.id = jp.ruangan_id
       ORDER BY jp.tanggal_rencana DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const rooms = db
    .prepare('SELECT kode_ruangan, nama_ruangan, kapasitas, lokasi, status_ruangan FROM ruangan')
    .all() as Array<Record<string, unknown>>;

  const dbSnapshot = {
    lecturers,
    courses,
    rosters,
    replacements,
    rooms,
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error: 'GEMINI_API_KEY belum dikonfigurasi pada environment server.',
      sources: dbSnapshot,
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Pertanyaan pengguna: "${question.trim()}"\n\nData Database Akademik Aktual (JSON):\n${JSON.stringify(dbSnapshot, null, 2)}`,
      config: {
        systemInstruction:
          'Anda adalah AI Academic Assistant untuk sistem Smart Academic AI. Jawab pertanyaan pengguna dalam Bahasa Indonesia yang jelas, ringkas, dan profesional HANYA berdasarkan JSON Database Akademik Aktual yang diberikan. DILARANG mengarang nama dosen, mata kuliah, SKS, ruangan, atau angka yang tidak ada di JSON. Jika data kosong atau belum tersedia di database, nyatakan secara jujur bahwa data belum tercatat di database.',
      },
    });

    res.json({
      answer: response.text || 'Tidak ada respons dari model.',
      sources: dbSnapshot,
      model: 'gemini-4-hydrogen',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal menghubungi Gemini API.';
    res.status(502).json({
      error: `Layanan AI mengembalikan galat: ${message}`,
      sources: dbSnapshot,
    });
  }
});

export default router;
