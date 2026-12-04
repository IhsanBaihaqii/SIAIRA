import { db } from '../db/database.ts';

export type HariType = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu' | 'Minggu';
export type StatusKehadiran = 'MENUNGGU_KONFIRMASI' | 'HADIR' | 'TIDAK_HADIR' | 'DIBATALKAN';

export const HARI_LIST: HariType[] = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];

export function normalizeTime(value: string): string {
  const cleaned = value.trim().replace('.', ':');
  const match = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return '';
  const hh = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '';
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  return a1 < b2 && b1 < a2;
}

export interface ConflictItem {
  type: 'RUANGAN' | 'DOSEN' | 'KELAS';
  message: string;
  conflicting_roster_id: number;
  mata_kuliah: string;
  jam_mulai: string;
  jam_selesai: string;
}

export function detectRosterConflicts(params: {
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  ruangan_id: number;
  dosen_id: number;
  kelas_id: number;
  excludeRosterId?: number;
}): ConflictItem[] {
  const { hari, jam_mulai, jam_selesai, ruangan_id, dosen_id, kelas_id, excludeRosterId } = params;

  const existing = db
    .prepare(
      `SELECT r.*, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan
       FROM roster r
       JOIN mata_kuliah mk ON mk.id = r.mata_kuliah_id
       JOIN dosen d ON d.id = r.dosen_id
       JOIN kelas k ON k.id = r.kelas_id
       JOIN ruangan ru ON ru.id = r.ruangan_id
       WHERE r.hari = ? AND r.status_aktif = 1`
    )
    .all(hari) as Array<{
    id: number;
    ruangan_id: number;
    dosen_id: number;
    kelas_id: number;
    jam_mulai: string;
    jam_selesai: string;
    nama_mk: string;
    dosen_nama: string;
    dosen_gelar: string;
    nama_kelas: string;
    kode_ruangan: string;
  }>;

  const conflicts: ConflictItem[] = [];

  for (const row of existing) {
    if (excludeRosterId && row.id === excludeRosterId) continue;
    if (!timesOverlap(jam_mulai, jam_selesai, row.jam_mulai, row.jam_selesai)) continue;

    if (row.ruangan_id === ruangan_id) {
      conflicts.push({
        type: 'RUANGAN',
        message: `Ruang ${row.kode_ruangan} sudah dipakai ${row.nama_mk} (${row.jam_mulai}–${row.jam_selesai}).`,
        conflicting_roster_id: row.id,
        mata_kuliah: row.nama_mk,
        jam_mulai: row.jam_mulai,
        jam_selesai: row.jam_selesai,
      });
    }
    if (row.dosen_id === dosen_id) {
      const fullDosen = row.dosen_gelar ? `${row.dosen_nama}, ${row.dosen_gelar}` : row.dosen_nama;
      conflicts.push({
        type: 'DOSEN',
        message: `${fullDosen} sedang mengajar ${row.nama_mk} pada ${row.jam_mulai}–${row.jam_selesai}.`,
        conflicting_roster_id: row.id,
        mata_kuliah: row.nama_mk,
        jam_mulai: row.jam_mulai,
        jam_selesai: row.jam_selesai,
      });
    }
    if (row.kelas_id === kelas_id) {
      conflicts.push({
        type: 'KELAS',
        message: `Kelas ${row.nama_kelas} sudah memiliki jadwal ${row.nama_mk} (${row.jam_mulai}–${row.jam_selesai}).`,
        conflicting_roster_id: row.id,
        mata_kuliah: row.nama_mk,
        jam_mulai: row.jam_mulai,
        jam_selesai: row.jam_selesai,
      });
    }
  }

  return conflicts;
}

export interface ExamConflictItem {
  type: 'RUANGAN' | 'DOSEN' | 'KELAS' | 'DUPLIKAT';
  message: string;
}

export function detectExamConflicts(params: {
  tanggal_ujian: string;
  jam_mulai: string;
  jam_selesai: string;
  ruangan_id: number;
  dosen_id: number;
  kelas_id: number;
  mata_kuliah_id: number;
  jenis_ujian: 'UTS' | 'UAS';
  excludeExamId?: number;
}): ExamConflictItem[] {
  const {
    tanggal_ujian,
    jam_mulai,
    jam_selesai,
    ruangan_id,
    dosen_id,
    kelas_id,
    mata_kuliah_id,
    jenis_ujian,
    excludeExamId,
  } = params;

  const conflicts: ExamConflictItem[] = [];

  const duplicate = db
    .prepare(
      `SELECT ju.id, ju.tanggal_ujian, mk.nama_mk
       FROM jadwal_ujian ju
       JOIN mata_kuliah mk ON mk.id = ju.mata_kuliah_id
       WHERE ju.mata_kuliah_id = ? AND ju.jenis_ujian = ? AND ju.status_ujian != 'DIBATALKAN'`
    )
    .all(mata_kuliah_id, jenis_ujian) as Array<{
    id: number;
    tanggal_ujian: string;
    nama_mk: string;
  }>;

  for (const d of duplicate) {
    if (excludeExamId && d.id === excludeExamId) continue;
    conflicts.push({
      type: 'DUPLIKAT',
      message: `${jenis_ujian} untuk ${d.nama_mk} sudah dijadwalkan pada ${d.tanggal_ujian} (1 pertemuan).`,
    });
  }

  const sameDate = db
    .prepare(
      `SELECT ju.*, mk.nama_mk, d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas, ru.kode_ruangan
       FROM jadwal_ujian ju
       JOIN mata_kuliah mk ON mk.id = ju.mata_kuliah_id
       JOIN dosen d ON d.id = ju.dosen_id
       JOIN kelas k ON k.id = ju.kelas_id
       JOIN ruangan ru ON ru.id = ju.ruangan_id
       WHERE ju.tanggal_ujian = ? AND ju.status_ujian != 'DIBATALKAN'`
    )
    .all(tanggal_ujian) as Array<{
    id: number;
    ruangan_id: number;
    dosen_id: number;
    kelas_id: number;
    jam_mulai: string;
    jam_selesai: string;
    jenis_ujian: string;
    nama_mk: string;
    dosen_nama: string;
    dosen_gelar: string;
    nama_kelas: string;
    kode_ruangan: string;
  }>;

  for (const row of sameDate) {
    if (excludeExamId && row.id === excludeExamId) continue;
    if (!timesOverlap(jam_mulai, jam_selesai, row.jam_mulai, row.jam_selesai)) continue;

    if (row.ruangan_id === ruangan_id) {
      conflicts.push({
        type: 'RUANGAN',
        message: `Ruang ${row.kode_ruangan} pada ${tanggal_ujian} sudah dipakai ${row.jenis_ujian} ${row.nama_mk} (${row.jam_mulai}–${row.jam_selesai}).`,
      });
    }
    if (row.dosen_id === dosen_id) {
      const fullDosen = row.dosen_gelar ? `${row.dosen_nama}, ${row.dosen_gelar}` : row.dosen_nama;
      conflicts.push({
        type: 'DOSEN',
        message: `${fullDosen} sedang mengawas ${row.jenis_ujian} ${row.nama_mk} pada ${row.jam_mulai}–${row.jam_selesai}.`,
      });
    }
    if (row.kelas_id === kelas_id) {
      conflicts.push({
        type: 'KELAS',
        message: `Kelas ${row.nama_kelas} sudah memiliki ujian ${row.jenis_ujian} ${row.nama_mk} (${row.jam_mulai}–${row.jam_selesai}).`,
      });
    }
  }

  return conflicts;
}

export function getDayNameFromDate(dateStr: string): HariType {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayIdx = dt.getDay(); // 0=Minggu, 1=Senin...
  const map: HariType[] = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return map[dayIdx] ?? 'Senin';
}

export function recomputeBebanStatus(bebanId: number) {
  const b = db
    .prepare('SELECT id, sks_tertinggal, sks_terjadwal, sks_terlaksana FROM beban_pengganti WHERE id = ?')
    .get(bebanId) as
    | { id: number; sks_tertinggal: number; sks_terjadwal: number; sks_terlaksana: number }
    | undefined;
  if (!b) return;

  let status: 'BELUM_DIGANTI' | 'SEBAGIAN_TERJADWAL' | 'TERJADWAL_PENUH' | 'SELESAI' = 'BELUM_DIGANTI';
  if (b.sks_terlaksana >= b.sks_tertinggal) {
    status = 'SELESAI';
  } else if (b.sks_terjadwal >= b.sks_tertinggal) {
    status = 'TERJADWAL_PENUH';
  } else if (b.sks_terjadwal > 0 || b.sks_terlaksana > 0) {
    status = 'SEBAGIAN_TERJADWAL';
  }

  db.prepare('UPDATE beban_pengganti SET status_beban = ? WHERE id = ?').run(status, bebanId);
}

export function recordAttendanceTransaction(params: {
  roster_id: number;
  tanggal: string;
  status_kehadiran: StatusKehadiran;
  catatan?: string;
  actorName: string;
}) {
  const { roster_id, tanggal, status_kehadiran, catatan = '', actorName } = params;

  return db.transaction(() => {
    const roster = db
      .prepare(
        `SELECT r.*, mk.kelas_id AS mk_kelas_id
         FROM roster r
         JOIN mata_kuliah mk ON mk.id = r.mata_kuliah_id
         WHERE r.id = ?`
      )
      .get(roster_id) as
      | {
          id: number;
          mata_kuliah_id: number;
          dosen_id: number;
          kelas_id: number;
          sks: number;
          jenis_jadwal: 'NORMAL' | 'PENGGANTI';
        }
      | undefined;

    if (!roster) {
      throw new Error('Roster tidak ditemukan.');
    }

    const nowIso = new Date().toISOString();

    const existingAbs = db
      .prepare('SELECT * FROM absensi_dosen WHERE roster_id = ? AND tanggal = ?')
      .get(roster_id, tanggal) as
      | {
          id: number;
          pertemuan_id: number | null;
          status_kehadiran: StatusKehadiran;
          riwayat_json: string;
        }
      | undefined;

    const pertemuanStatusMap: Record<StatusKehadiran, 'TERJADWAL' | 'TERLAKSANA' | 'TIDAK_HADIR' | 'DIBATALKAN'> = {
      MENUNGGU_KONFIRMASI: 'TERJADWAL',
      HADIR: 'TERLAKSANA',
      TIDAK_HADIR: 'TIDAK_HADIR',
      DIBATALKAN: 'DIBATALKAN',
    };

    const linkedJadwalPengganti = db
      .prepare('SELECT * FROM jadwal_pengganti WHERE roster_id = ?')
      .get(roster_id) as
      | {
          id: number;
          jumlah_pertemuan_dipenuhi: number;
          status_pengganti: string;
        }
      | undefined;

    let pertemuanId = existingAbs?.pertemuan_id ?? null;

    if (!pertemuanId) {
      if (roster.jenis_jadwal === 'NORMAL') {
        const maxPert = db
          .prepare('SELECT COALESCE(MAX(pertemuan_ke), 0) AS max_ke FROM pertemuan WHERE mata_kuliah_id = ?')
          .get(roster.mata_kuliah_id) as { max_ke: number };

        const pRes = db
          .prepare(
            `INSERT INTO pertemuan (roster_id, mata_kuliah_id, pertemuan_ke, tanggal, status_pertemuan, sumber, catatan)
             VALUES (?, ?, ?, ?, ?, 'NORMAL', ?)`
          )
          .run(
            roster.id,
            roster.mata_kuliah_id,
            maxPert.max_ke + 1,
            tanggal,
            pertemuanStatusMap[status_kehadiran],
            catatan
          );
        pertemuanId = Number(pRes.lastInsertRowid);
      } else if (linkedJadwalPengganti && linkedJadwalPengganti.jumlah_pertemuan_dipenuhi > 0) {
        const maxPert = db
          .prepare('SELECT COALESCE(MAX(pertemuan_ke), 0) AS max_ke FROM pertemuan WHERE mata_kuliah_id = ?')
          .get(roster.mata_kuliah_id) as { max_ke: number };
        const pRes = db
          .prepare(
            `INSERT INTO pertemuan (roster_id, mata_kuliah_id, pertemuan_ke, tanggal, status_pertemuan, sumber, catatan)
             VALUES (?, ?, ?, ?, ?, 'PENGGANTI', ?)`
          )
          .run(
            roster.id,
            roster.mata_kuliah_id,
            maxPert.max_ke + 1,
            tanggal,
            pertemuanStatusMap[status_kehadiran],
            `Pengganti: ${catatan}`.trim()
          );
        pertemuanId = Number(pRes.lastInsertRowid);
      }
    } else {
      db.prepare('UPDATE pertemuan SET status_pertemuan = ?, catatan = ? WHERE id = ?').run(
        pertemuanStatusMap[status_kehadiran],
        catatan,
        pertemuanId
      );
    }

    const historyEntry = {
      timestamp: nowIso,
      from: existingAbs?.status_kehadiran ?? null,
      to: status_kehadiran,
      by: actorName,
      catatan,
    };

    let absensiId: number;
    if (existingAbs) {
      const prevHistory = JSON.parse(existingAbs.riwayat_json || '[]');
      prevHistory.push(historyEntry);
      db.prepare(
        `UPDATE absensi_dosen
         SET status_kehadiran = ?, waktu_konfirmasi = ?, dikonfirmasi_oleh = ?, catatan = ?, riwayat_json = ?, pertemuan_id = ?
         WHERE id = ?`
      ).run(
        status_kehadiran,
        status_kehadiran === 'MENUNGGU_KONFIRMASI' ? null : nowIso,
        status_kehadiran === 'MENUNGGU_KONFIRMASI' ? null : actorName,
        catatan,
        JSON.stringify(prevHistory),
        pertemuanId,
        existingAbs.id
      );
      absensiId = existingAbs.id;
    } else {
      const res = db
        .prepare(
          `INSERT INTO absensi_dosen (pertemuan_id, roster_id, dosen_id, mata_kuliah_id, tanggal, status_kehadiran, waktu_konfirmasi, dikonfirmasi_oleh, catatan, riwayat_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          pertemuanId,
          roster.id,
          roster.dosen_id,
          roster.mata_kuliah_id,
          tanggal,
          status_kehadiran,
          status_kehadiran === 'MENUNGGU_KONFIRMASI' ? null : nowIso,
          status_kehadiran === 'MENUNGGU_KONFIRMASI' ? null : actorName,
          catatan,
          JSON.stringify([historyEntry])
        );
      absensiId = Number(res.lastInsertRowid);
    }

    // Handle Normal Schedule Absence -> Automatic Replacement Workload Creation
    if (roster.jenis_jadwal === 'NORMAL') {
      const existingBeban = db
        .prepare('SELECT * FROM beban_pengganti WHERE absensi_id = ?')
        .get(absensiId) as { id: number; sks_terlaksana: number; sks_terjadwal: number } | undefined;

      if (status_kehadiran === 'TIDAK_HADIR') {
        if (!existingBeban) {
          db.prepare(
            `INSERT INTO beban_pengganti (absensi_id, mata_kuliah_id, dosen_id, kelas_id, sks_tertinggal, sks_terjadwal, sks_terlaksana, status_beban)
             VALUES (?, ?, ?, ?, ?, 0, 0, 'BELUM_DIGANTI')`
          ).run(absensiId, roster.mata_kuliah_id, roster.dosen_id, roster.kelas_id, roster.sks);
        }
      } else if (existingBeban) {
        if (existingBeban.sks_terlaksana > 0 || existingBeban.sks_terjadwal > 0) {
          throw new Error(
            'Status absensi tidak dapat diubah karena beban SKS penggantinya sudah dijadwalkan atau terlaksana.'
          );
        }
        db.prepare('DELETE FROM beban_pengganti WHERE id = ?').run(existingBeban.id);
      }
    }

    // Handle Replacement Roster Synchronization
    if (roster.jenis_jadwal === 'PENGGANTI' && linkedJadwalPengganti) {
      if (status_kehadiran === 'HADIR') {
        confirmReplacementTransaction({
          jadwal_pengganti_id: linkedJadwalPengganti.id,
          status_pengganti: 'TERLAKSANA',
          catatan,
        });
      } else if (status_kehadiran === 'TIDAK_HADIR' || status_kehadiran === 'DIBATALKAN') {
        confirmReplacementTransaction({
          jadwal_pengganti_id: linkedJadwalPengganti.id,
          status_pengganti: status_kehadiran,
          catatan,
        });
      }
    }

    return db.prepare('SELECT * FROM absensi_dosen WHERE id = ?').get(absensiId);
  })();
}

export function createReplacementTransaction(params: {
  mata_kuliah_id: number;
  ruangan_id: number;
  tanggal_rencana: string;
  jam_mulai: string;
  jam_selesai: string;
  sks_diganti: number;
  jumlah_pertemuan_dipenuhi?: number;
  catatan?: string;
}) {
  const {
    mata_kuliah_id,
    ruangan_id,
    tanggal_rencana,
    jam_mulai,
    jam_selesai,
    sks_diganti,
    jumlah_pertemuan_dipenuhi = 1,
    catatan = '',
  } = params;

  return db.transaction(() => {
    if (sks_diganti < 1 || sks_diganti > 4) {
      throw new Error('Aturan Akademik: Maksimal satu jadwal pengganti adalah 4 SKS (minimal 1 SKS).');
    }

    const mk = db
      .prepare('SELECT * FROM mata_kuliah WHERE id = ?')
      .get(mata_kuliah_id) as
      | { id: number; nama_mk: string; dosen_id: number; kelas_id: number; sks: number }
      | undefined;
    if (!mk) throw new Error('Mata kuliah tidak ditemukan.');

    const kelas = db
      .prepare('SELECT semester FROM kelas WHERE id = ?')
      .get(mk.kelas_id) as { semester: number } | undefined;
    if (!kelas) throw new Error('Kelas tidak ditemukan.');

    const ruangan = db
      .prepare('SELECT * FROM ruangan WHERE id = ?')
      .get(ruangan_id) as { id: number; status_ruangan: string; kode_ruangan: string } | undefined;
    if (!ruangan) throw new Error('Ruangan tidak ditemukan.');
    if (ruangan.status_ruangan !== 'TERSEDIA') {
      throw new Error(`Ruangan ${ruangan.kode_ruangan} sedang berstatus ${ruangan.status_ruangan}.`);
    }

    const hari = getDayNameFromDate(tanggal_rencana);
    const normStart = normalizeTime(jam_mulai);
    const normEnd = normalizeTime(jam_selesai);
    if (!normStart || !normEnd || timeToMinutes(normStart) >= timeToMinutes(normEnd)) {
      throw new Error('Format jam mulai dan jam selesai tidak valid.');
    }

    const conflicts = detectRosterConflicts({
      hari,
      jam_mulai: normStart,
      jam_selesai: normEnd,
      ruangan_id,
      dosen_id: mk.dosen_id,
      kelas_id: mk.kelas_id,
    });

    if (conflicts.length > 0) {
      throw new Error(`Terdeteksi konflik jadwal: ${conflicts.map((c) => c.message).join(' ')}`);
    }

    // Check available unscheduled owed SKS for this course
    const openBeban = db
      .prepare(
        `SELECT * FROM beban_pengganti
         WHERE mata_kuliah_id = ? AND (sks_tertinggal - sks_terjadwal) > 0
         ORDER BY created_at ASC, id ASC`
      )
      .all(mata_kuliah_id) as Array<{
      id: number;
      sks_tertinggal: number;
      sks_terjadwal: number;
      sks_terlaksana: number;
    }>;

    const totalUnscheduled = openBeban.reduce(
      (sum, b) => sum + (b.sks_tertinggal - b.sks_terjadwal),
      0
    );

    if (totalUnscheduled <= 0) {
      throw new Error(
        `Mata kuliah ${mk.nama_mk} tidak memiliki sisa SKS tertinggal yang belum dijadwalkan.`
      );
    }

    if (sks_diganti > totalUnscheduled) {
      throw new Error(
        `Jumlah SKS pengganti (${sks_diganti} SKS) melebihi sisa beban yang belum dijadwalkan (${totalUnscheduled} SKS).`
      );
    }

    // Create PENGGANTI roster entry so it integrates with Smart Roster & live countdown
    const rosterRes = db
      .prepare(
        `INSERT INTO roster (mata_kuliah_id, dosen_id, kelas_id, ruangan_id, semester, hari, jam_mulai, jam_selesai, sks, jenis_jadwal, status_aktif)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENGGANTI', 1)`
      )
      .run(
        mk.id,
        mk.dosen_id,
        mk.kelas_id,
        ruangan_id,
        kelas.semester,
        hari,
        normStart,
        normEnd,
        sks_diganti
      );
    const rosterId = Number(rosterRes.lastInsertRowid);

    const jpRes = db
      .prepare(
        `INSERT INTO jadwal_pengganti (roster_id, mata_kuliah_id, dosen_id, kelas_id, ruangan_id, tanggal_rencana, hari, jam_mulai, jam_selesai, sks_diganti, jumlah_pertemuan_dipenuhi, status_pengganti, catatan)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'TERJADWAL', ?)`
      )
      .run(
        rosterId,
        mk.id,
        mk.dosen_id,
        mk.kelas_id,
        ruangan_id,
        tanggal_rencana,
        hari,
        normStart,
        normEnd,
        sks_diganti,
        jumlah_pertemuan_dipenuhi,
        catatan
      );
    const jpId = Number(jpRes.lastInsertRowid);

    // Allocate SKS to beban_pengganti records via detail_pemenuhan
    let remainingToAllocate = sks_diganti;
    for (const beban of openBeban) {
      if (remainingToAllocate <= 0) break;
      const available = beban.sks_tertinggal - beban.sks_terjadwal;
      const take = Math.min(available, remainingToAllocate);
      if (take > 0) {
        db.prepare(
          `INSERT INTO detail_pemenuhan (jadwal_pengganti_id, beban_pengganti_id, sks_dialokasikan, status_alokasi)
           VALUES (?, ?, ?, 'TERJADWAL')`
        ).run(jpId, beban.id, take);

        db.prepare('UPDATE beban_pengganti SET sks_terjadwal = sks_terjadwal + ? WHERE id = ?').run(
          take,
          beban.id
        );
        recomputeBebanStatus(beban.id);
        remainingToAllocate -= take;
      }
    }

    return db.prepare('SELECT * FROM jadwal_pengganti WHERE id = ?').get(jpId);
  })();
}

export function confirmReplacementTransaction(params: {
  jadwal_pengganti_id: number;
  status_pengganti: 'TERLAKSANA' | 'TIDAK_HADIR' | 'DIBATALKAN';
  catatan?: string;
}) {
  const { jadwal_pengganti_id, status_pengganti, catatan = '' } = params;

  return db.transaction(() => {
    const jp = db
      .prepare('SELECT * FROM jadwal_pengganti WHERE id = ?')
      .get(jadwal_pengganti_id) as
      | {
          id: number;
          roster_id: number | null;
          mata_kuliah_id: number;
          tanggal_rencana: string;
          jumlah_pertemuan_dipenuhi: number;
          status_pengganti: string;
        }
      | undefined;

    if (!jp) throw new Error('Jadwal pengganti tidak ditemukan.');
    if (jp.status_pengganti !== 'TERJADWAL') {
      throw new Error(`Jadwal pengganti sudah berstatus ${jp.status_pengganti}.`);
    }

    const nowIso = new Date().toISOString();
    const details = db
      .prepare('SELECT * FROM detail_pemenuhan WHERE jadwal_pengganti_id = ?')
      .all(jp.id) as Array<{ id: number; beban_pengganti_id: number; sks_dialokasikan: number }>;

    if (status_pengganti === 'TERLAKSANA') {
      db.prepare(
        `UPDATE jadwal_pengganti SET status_pengganti = 'TERLAKSANA', waktu_konfirmasi = ?, catatan = COALESCE(NULLIF(?, ''), catatan) WHERE id = ?`
      ).run(nowIso, catatan, jp.id);

      for (const d of details) {
        db.prepare("UPDATE detail_pemenuhan SET status_alokasi = 'TERLAKSANA' WHERE id = ?").run(d.id);
        db.prepare('UPDATE beban_pengganti SET sks_terlaksana = sks_terlaksana + ? WHERE id = ?').run(
          d.sks_dialokasikan,
          d.beban_pengganti_id
        );
        recomputeBebanStatus(d.beban_pengganti_id);
      }

      // Record valid meeting completions in `pertemuan` according to academic recording
      if (jp.jumlah_pertemuan_dipenuhi > 0) {
        const existingForRoster = jp.roster_id
          ? (db
              .prepare("SELECT id FROM pertemuan WHERE roster_id = ? AND status_pertemuan = 'TERLAKSANA'")
              .all(jp.roster_id) as Array<{ id: number }>)
          : [];
        if (existingForRoster.length === 0) {
          const maxPert = db
            .prepare('SELECT COALESCE(MAX(pertemuan_ke), 0) AS max_ke FROM pertemuan WHERE mata_kuliah_id = ?')
            .get(jp.mata_kuliah_id) as { max_ke: number };
          for (let i = 1; i <= jp.jumlah_pertemuan_dipenuhi; i++) {
            db.prepare(
              `INSERT INTO pertemuan (roster_id, mata_kuliah_id, pertemuan_ke, tanggal, status_pertemuan, sumber, catatan)
               VALUES (?, ?, ?, ?, 'TERLAKSANA', 'PENGGANTI', ?)`
            ).run(
              jp.roster_id,
              jp.mata_kuliah_id,
              maxPert.max_ke + i,
              jp.tanggal_rencana,
              `Pemenuhan jadwal pengganti #${jp.id}`
            );
          }
        }
      }
    } else {
      // Cancelled or lecturer absent again -> release sks_terjadwal so burden remains owed!
      db.prepare(
        `UPDATE jadwal_pengganti SET status_pengganti = ?, waktu_konfirmasi = ?, catatan = COALESCE(NULLIF(?, ''), catatan) WHERE id = ?`
      ).run(status_pengganti, nowIso, catatan, jp.id);

      for (const d of details) {
        db.prepare("UPDATE detail_pemenuhan SET status_alokasi = 'DIBATALKAN' WHERE id = ?").run(d.id);
        db.prepare(
          'UPDATE beban_pengganti SET sks_terjadwal = MAX(0, sks_terjadwal - ?) WHERE id = ?'
        ).run(d.sks_dialokasikan, d.beban_pengganti_id);
        recomputeBebanStatus(d.beban_pengganti_id);
      }
    }

    if (jp.roster_id) {
      db.prepare('UPDATE roster SET status_aktif = 0 WHERE id = ?').run(jp.roster_id);
    }

    return db.prepare('SELECT * FROM jadwal_pengganti WHERE id = ?').get(jp.id);
  })();
}
