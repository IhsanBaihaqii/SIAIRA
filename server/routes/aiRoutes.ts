import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { db } from '../db/database.ts';
import { getAnalyticsOverview, trainAbsenceModel } from '../ai/mlEngine.ts';
import { recommendReplacementSlots } from '../ai/smartRescheduler.ts';

const router = Router();

router.get('/analytics', (_req, res) => {
  try {
    const overview = getAnalyticsOverview();
    res.json(overview);
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memuat analitik AI.' });
  }
});

router.post('/train', async (_req, res) => {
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

interface SnapshotData {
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

function answerFromLocalDatabase(question: string, data: SnapshotData): string {
  const q = question.toLowerCase();

  // 1. Check specific lecturer SKS tertinggal / attendance
  const matchedLecturer = data.lecturers.find(
    (l) =>
      q.includes(l.nama.toLowerCase()) ||
      l.nama
        .toLowerCase()
        .split(/\s+/)
        .some((part) => part.length > 2 && q.includes(part))
  );

  if (matchedLecturer && (q.includes('sks') || q.includes('tertinggal') || q.includes('pengganti') || q.includes('hadir'))) {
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

  // 2. Who is absent most often?
  if (q.includes('sering') && (q.includes('tidak hadir') || q.includes('absen'))) {
    const sorted = [...data.lecturers].sort((a, b) => b.tidak_hadir - a.tidak_hadir);
    if (sorted.every((l) => l.tidak_hadir === 0)) {
      return 'Saat ini belum ada dosen yang tercatat tidak hadir di database lokal.';
    }
    const lines = sorted
      .filter((l) => l.tidak_hadir > 0)
      .map(
        (l) =>
          `- ${l.nama}${l.gelar ? `, ${l.gelar}` : ''}: ${l.tidak_hadir} kali tidak hadir (${l.total_sks_tertinggal} SKS tertinggal)`
      );
    return `Daftar dosen berdasarkan frekuensi ketidakhadiran:\n${lines.join('\n')}`;
  }

  // 3. Attendance percentage
  if (q.includes('persentase') && q.includes('hadir')) {
    const lines = data.lecturers.map((l) => {
      const total = l.hadir + l.tidak_hadir;
      const pct = total > 0 ? `${((l.hadir / total) * 100).toFixed(1)}% (${l.hadir}/${total})` : 'Belum ada sesi';
      return `- ${l.nama}${l.gelar ? `, ${l.gelar}` : ''}: ${pct}`;
    });
    return `Persentase kehadiran dosen saat ini:\n${lines.join('\n')}`;
  }

  // 4. Courses below 17 meetings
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

  // 5. Replacement schedules
  if (q.includes('pengganti')) {
    if (data.replacements.length === 0) {
      return 'Belum ada jadwal pengganti yang tercatat di database lokal.';
    }
    const lines = data.replacements.map(
      (r) =>
        `- ${r.tanggal_rencana} (${r.hari} ${r.jam_mulai}–${r.jam_selesai}) · ${r.nama_mk} · ${r.sks_diganti} SKS · Ruang ${r.kode_ruangan} · Status: ${r.status_pengganti}`
    );
    return `Daftar jadwal pengganti:\n${lines.join('\n')}`;
  }

  // 6. Empty rooms on a day
  const days = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
  const matchedDay = days.find((d) => q.includes(d));
  if (q.includes('ruang') || matchedDay) {
    const dayTitle = matchedDay
      ? matchedDay.charAt(0).toUpperCase() + matchedDay.slice(1)
      : null;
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

  // General summary fallback from local database
  return (
    `Ringkasan Database Lokal Smart Academic AI:\n` +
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

router.post('/assistant/ask', async (req, res) => {
  const { question } = req.body as { question?: string };
  if (!question || !question.trim()) {
    res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
    return;
  }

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
    .all() as SnapshotData['lecturers'];

  const courses = db
    .prepare(
      `SELECT mk.kode_mk, mk.nama_mk, mk.sks, mk.target_pertemuan, k.nama_kelas, k.semester,
        d.nama || CASE WHEN d.gelar != '' THEN ', ' || d.gelar ELSE '' END AS dosen,
        (SELECT COUNT(*) FROM pertemuan p WHERE p.mata_kuliah_id = mk.id AND p.status_pertemuan = 'TERLAKSANA') AS pertemuan_terlaksana
       FROM mata_kuliah mk
       JOIN dosen d ON d.id = mk.dosen_id
       JOIN kelas k ON k.id = mk.kelas_id`
    )
    .all() as SnapshotData['courses'];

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
    .all() as SnapshotData['rosters'];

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
    .all() as SnapshotData['replacements'];

  const rooms = db
    .prepare('SELECT kode_ruangan, nama_ruangan, kapasitas, lokasi, status_ruangan FROM ruangan')
    .all() as SnapshotData['rooms'];

  const dbSnapshot: SnapshotData = {
    lecturers,
    courses,
    rosters,
    replacements,
    rooms,
  };

  // If GEMINI_API_KEY is available in runtime environment, use Gemini; otherwise use Local SQL Query Engine
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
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
        answer: response.text || answerFromLocalDatabase(question, dbSnapshot),
        sources: dbSnapshot,
        model: 'gemini-4-hydrogen',
      });
      return;
    } catch {
      // Fall back cleanly to local SQL query engine when offline/no external API access
    }
  }

  const localAnswer = answerFromLocalDatabase(question, dbSnapshot);
  res.json({
    answer: localAnswer,
    sources: dbSnapshot,
    model: 'local-sql-engine',
  });
});

export default router;
