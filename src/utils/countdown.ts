import dayjs from 'dayjs';

export type CountdownStatus = 'Sedang berlangsung' | 'Akan dimulai' | 'Sudah selesai';

const HARI_TO_DAY_INDEX: Record<string, number> = {
  Minggu: 0,
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6,
};

export interface CountdownInfo {
  status: CountdownStatus;
  label: string;
  sortWeightSeconds: number;
}

function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = sec % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');

  if (days > 0) {
    return `${days}h ${hh}:${mm}:${ss}`;
  }
  return `${hh}:${mm}:${ss}`;
}

export function computeScheduleCountdown(
  hari: string,
  jamMulai: string,
  jamSelesai: string,
  nowMs: number
): CountdownInfo {
  const now = dayjs(nowMs);
  const targetDayIdx = HARI_TO_DAY_INDEX[hari] ?? 1;
  const currentDayIdx = now.day();

  const [startH, startM] = jamMulai.split(':').map(Number);
  const [endH, endM] = jamSelesai.split(':').map(Number);

  if (targetDayIdx === currentDayIdx) {
    const startToday = now.hour(startH).minute(startM).second(0).millisecond(0);
    const endToday = now.hour(endH).minute(endM).second(0).millisecond(0);

    if (now.isAfter(startToday) && now.isBefore(endToday)) {
      const remainingSec = endToday.diff(now, 'second');
      return {
        status: 'Sedang berlangsung',
        label: `Sisa ${formatDuration(remainingSec)}`,
        sortWeightSeconds: -1000000 + remainingSec,
      };
    }

    if (now.isBefore(startToday) || now.isSame(startToday)) {
      const diffSec = startToday.diff(now, 'second');
      return {
        status: 'Akan dimulai',
        label: `Mulai dalam ${formatDuration(diffSec)}`,
        sortWeightSeconds: diffSec,
      };
    }

    // Finished today
    return {
      status: 'Sudah selesai',
      label: 'Selesai hari ini',
      sortWeightSeconds: 7 * 86400 + endToday.diff(now, 'second') * -1,
    };
  }

  let dayDiff = targetDayIdx - currentDayIdx;
  if (dayDiff < 0) dayDiff += 7;

  const nextOccurrence = now
    .add(dayDiff, 'day')
    .hour(startH)
    .minute(startM)
    .second(0)
    .millisecond(0);
  const diffSec = nextOccurrence.diff(now, 'second');

  return {
    status: 'Akan dimulai',
    label: `Mulai dalam ${formatDuration(diffSec)}`,
    sortWeightSeconds: diffSec,
  };
}

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const BULAN_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatIndonesianDate(dateStr: string, shortMonth = false): string {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateStr;
  const year = m[1];
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const monthName = (shortMonth ? BULAN_SHORT_ID : BULAN_ID)[monthIdx] || m[2];
  return `${day} ${monthName} ${year}`;
}

export function getDayNameId(dateStr: string): string {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const map = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return map[dt.getDay()] ?? '';
}

export function computeDatedCountdown(
  tanggal: string,
  jamMulai: string,
  jamSelesai: string,
  nowMs: number
): CountdownInfo {
  const now = dayjs(nowMs);
  const start = dayjs(`${tanggal} ${jamMulai}`);
  const end = dayjs(`${tanggal} ${jamSelesai}`);

  if (!start.isValid() || !end.isValid()) {
    return {
      status: 'Akan dimulai',
      label: `${tanggal} · ${jamMulai}–${jamSelesai}`,
      sortWeightSeconds: Number.MAX_SAFE_INTEGER,
    };
  }

  if (now.isAfter(start) && now.isBefore(end)) {
    const remainingSec = end.diff(now, 'second');
    return {
      status: 'Sedang berlangsung',
      label: `Sisa ${formatDuration(remainingSec)}`,
      sortWeightSeconds: -1000000 + remainingSec,
    };
  }

  if (now.isBefore(start) || now.isSame(start)) {
    const diffSec = start.diff(now, 'second');
    return {
      status: 'Akan dimulai',
      label: `Mulai dalam ${formatDuration(diffSec)}`,
      sortWeightSeconds: diffSec,
    };
  }

  const pastSec = now.diff(end, 'second');
  return {
    status: 'Sudah selesai',
    label: `Selesai · ${formatIndonesianDate(tanggal, true)}`,
    sortWeightSeconds: 365 * 86400 + pastSec,
  };
}

