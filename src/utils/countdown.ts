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
