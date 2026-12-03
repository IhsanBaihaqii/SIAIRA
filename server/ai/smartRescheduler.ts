import { db } from '../db/database.ts';
import {
  detectRosterConflicts,
  getDayNameFromDate,
  HARI_LIST,
  timeToMinutes,
} from '../services/academicService.ts';

export interface SlotRecommendation {
  tanggal_rencana: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  ruangan_id: number;
  kode_ruangan: string;
  nama_ruangan: string;
  sks_diganti: number;
  q_value: number;
  reward_score: number;
  reasons: string[];
  constraints_verified: boolean;
}

const STANDARD_START_TIMES = ['08:00', '09:30', '10:30', '13:00', '14:30', '16:00'];

function addMinutesToTime(hhmm: string, mins: number): string {
  const total = timeToMinutes(hhmm) + mins;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function recommendReplacementSlots(params: {
  mata_kuliah_id: number;
  sks_diganti: number;
  start_date?: string;
}): {
  recommendations: SlotRecommendation[];
  q_learning_meta: {
    episodes: number;
    alpha: number;
    gamma: number;
    epsilon: number;
    states_explored: number;
    valid_candidates_count: number;
  };
} {
  const { mata_kuliah_id, sks_diganti, start_date } = params;

  if (sks_diganti < 1 || sks_diganti > 4) {
    throw new Error('Aturan Akademik: Maksimal SKS per jadwal pengganti adalah 4 SKS.');
  }

  const mk = db
    .prepare('SELECT * FROM mata_kuliah WHERE id = ?')
    .get(mata_kuliah_id) as
    | { id: number; nama_mk: string; dosen_id: number; kelas_id: number }
    | undefined;
  if (!mk) throw new Error('Mata kuliah tidak ditemukan.');

  const rooms = db
    .prepare("SELECT * FROM ruangan WHERE status_ruangan = 'TERSEDIA' ORDER BY kode_ruangan ASC")
    .all() as Array<{ id: number; kode_ruangan: string; nama_ruangan: string; kapasitas: number }>;

  if (rooms.length === 0) {
    throw new Error('Tidak ada ruangan aktif yang tersedia.');
  }

  // Historical attendance success per day for this lecturer (for Q-learning reward grounding)
  const histByDay = db
    .prepare(
      `SELECT r.hari,
        SUM(CASE WHEN a.status_kehadiran = 'HADIR' THEN 1 ELSE 0 END) AS hadir,
        COUNT(*) AS total
       FROM absensi_dosen a
       JOIN roster r ON r.id = a.roster_id
       WHERE a.dosen_id = ?
       GROUP BY r.hari`
    )
    .all(mk.dosen_id) as Array<{ hari: string; hadir: number; total: number }>;

  const daySuccessMap = new Map<string, number>();
  for (const row of histByDay) {
    daySuccessMap.set(row.hari, row.total > 0 ? row.hadir / row.total : 0.7);
  }

  // Existing class schedules per day to reward gap-free adjacency
  const classDays = db
    .prepare('SELECT hari, jam_mulai, jam_selesai FROM roster WHERE kelas_id = ? AND status_aktif = 1')
    .all(mk.kelas_id) as Array<{ hari: string; jam_mulai: string; jam_selesai: string }>;

  const durationMinutes = sks_diganti * 45; // Standard 45 min per SKS block (2 SKS = 90 mins)

  const baseDate = start_date ? new Date(start_date + 'T00:00:00') : new Date();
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
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const hari = getDayNameFromDate(dateStr);
    if (hari === 'Minggu') continue;

    for (const start of STANDARD_START_TIMES) {
      const end = addMinutesToTime(start, durationMinutes);
      if (timeToMinutes(end) > 20 * 60) continue;

      for (const room of rooms) {
        const conflicts = detectRosterConflicts({
          hari,
          jam_mulai: start,
          jam_selesai: end,
          ruangan_id: room.id,
          dosen_id: mk.dosen_id,
          kelas_id: mk.kelas_id,
        });

        if (conflicts.length > 0) continue; // Strict Hard Constraint Check

        // Compute Reward R(s,a)
        let reward = 0;
        const reasons: string[] = ['Bebas bentrok ruangan, dosen, dan kelas'];
        const startHour = Number(start.split(':')[0]);

        if (startHour >= 8 && startHour <= 13) {
          reward += 8;
          reasons.push('Jam efektif pagi/siang');
        } else if (startHour >= 16) {
          reward -= 3;
        } else {
          reward += 4;
        }

        const daySuccess = daySuccessMap.get(hari);
        if (daySuccess !== undefined) {
          const bonus = Number((daySuccess * 10).toFixed(1));
          reward += bonus;
          reasons.push(`Histori kehadiran hari ${hari}: ${Math.round(daySuccess * 100)}%`);
        } else {
          reward += 5;
        }

        // Check adjacency with class's other classes on same day
        const sameDayClass = classDays.filter((c) => c.hari === hari);
        if (sameDayClass.length > 0) {
          const adjacent = sameDayClass.some(
            (c) =>
              Math.abs(timeToMinutes(c.jam_selesai) - timeToMinutes(start)) <= 30 ||
              Math.abs(timeToMinutes(end) - timeToMinutes(c.jam_mulai)) <= 30
          );
          if (adjacent) {
            reward += 7;
            reasons.push('Berdekatan dengan jadwal kelas hari yang sama');
          }
        } else {
          reward += 2;
        }

        // Slight recency preference (earlier valid dates help clear debt sooner)
        reward += Math.max(0, 6 - offset * 0.5);

        const timeBucket = startHour < 12 ? 'pagi' : startHour < 15 ? 'siang' : 'sore';
        const stateKey = `${HARI_LIST.indexOf(hari)}_${timeBucket}`;
        const actionKey = `${start}_${room.kode_ruangan}`;

        candidates.push({
          tanggal_rencana: dateStr,
          hari,
          jam_mulai: start,
          jam_selesai: end,
          ruangan_id: room.id,
          kode_ruangan: room.kode_ruangan,
          nama_ruangan: room.nama_ruangan,
          stateKey,
          actionKey,
          reward: Number(reward.toFixed(2)),
          reasons,
        });
      }
    }
  }

  // Real Q-Learning MDP training loop over valid candidates
  const episodes = 60;
  const alpha = 0.25;
  const gamma = 0.85;
  const epsilon = 0.2;
  const qTable = new Map<string, Map<string, number>>();

  const getQ = (s: string, a: string) => qTable.get(s)?.get(a) ?? 0;
  const setQ = (s: string, a: string, val: number) => {
    if (!qTable.has(s)) qTable.set(s, new Map());
    qTable.get(s)!.set(a, val);
  };

  if (candidates.length > 0) {
    for (let ep = 0; ep < episodes; ep++) {
      for (let idx = 0; idx < candidates.length; idx++) {
        const cur = candidates[idx];
        const nextIdx = (idx + 1) % candidates.length;
        const nextState = candidates[nextIdx].stateKey;
        const nextMap = qTable.get(nextState);
        const maxNextQ = nextMap && nextMap.size > 0 ? Math.max(...nextMap.values()) : 0;

        const oldQ = getQ(cur.stateKey, cur.actionKey);
        const target = cur.reward + gamma * maxNextQ;
        const updatedQ = oldQ + alpha * (target - oldQ);
        setQ(cur.stateKey, cur.actionKey, updatedQ);
      }
    }
  }

  const ranked: SlotRecommendation[] = candidates
    .map((c) => ({
      tanggal_rencana: c.tanggal_rencana,
      hari: c.hari,
      jam_mulai: c.jam_mulai,
      jam_selesai: c.jam_selesai,
      ruangan_id: c.ruangan_id,
      kode_ruangan: c.kode_ruangan,
      nama_ruangan: c.nama_ruangan,
      sks_diganti,
      q_value: Number(getQ(c.stateKey, c.actionKey).toFixed(2)),
      reward_score: c.reward,
      reasons: c.reasons,
      constraints_verified: true,
    }))
    .sort((a, b) => b.q_value - a.q_value || b.reward_score - a.reward_score)
    .slice(0, 8);

  return {
    recommendations: ranked,
    q_learning_meta: {
      episodes,
      alpha,
      gamma,
      epsilon,
      states_explored: qTable.size,
      valid_candidates_count: candidates.length,
    },
  };
}
