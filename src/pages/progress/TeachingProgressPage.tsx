import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  BookOpen,
  CalendarCheck,
  Filter,
  GraduationCap,
  RefreshCw,
  Repeat,
  TrendingUp,
  X,
} from 'lucide-react';
import { api } from '../../services/api';

interface CourseProgressItem {
  id: number;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  target_pertemuan: number;
  dosen_nama: string;
  dosen_gelar: string;
  nama_kelas: string;
  semester: number;
  pertemuan_terlaksana: number;
  pertemuan_tidak_hadir: number;
  pertemuan_belum_terlaksana: number;
  pertemuan_tersisa: number;
  persentase_progres: number;
  total_sks_target: number;
  sks_terpenuhi: number;
  persentase_sks: number;
  sks_tertinggal: number;
  sks_pengganti_terjadwal: number;
  sks_pengganti_terlaksana: number;
  sisa_sks_pengganti: number;
  persentase_pengganti: number;
}

function Chip({ children, mono }: { children: React.ReactNode; mono?: boolean }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 sm:text-[11px]">
      <span className={mono ? 'font-mono tabular-nums' : ''}>{children}</span>
    </span>
  );
}

function ProgressBar({
  value,
  tone = 'blue',
}: {
  value: number;
  tone?: 'blue' | 'emerald' | 'amber' | 'slate';
}) {
  const colorMap = {
    blue: 'bg-blue-600',
    emerald: 'bg-emerald-600',
    amber: 'bg-amber-500',
    slate: 'bg-slate-600',
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div
        className={`h-full rounded-full transition-all ${colorMap[tone]}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function TeachingProgressPage() {
  const [items, setItems] = useState<CourseProgressItem[]>([]);
  const [kelasList, setKelasList] = useState<
    Array<{ id: number; nama_kelas: string; semester: number }>
  >([]);
  const [kelasId, setKelasId] = useState('all');
  const [semester, setSemester] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, kRes] = await Promise.all([
        api.get<{ data: CourseProgressItem[] }>('/academic/progress', {
          params: { kelas_id: kelasId, semester },
        }),
        api.get<{ data: Array<{ id: number; nama_kelas: string; semester: number }> }>(
          '/master/kelas'
        ),
      ]);
      setItems(pRes.data.data);
      setKelasList(kRes.data.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat progres perkuliahan.');
    } finally {
      setLoading(false);
    }
  }, [kelasId, semester]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const semesters = useMemo(
    () => Array.from(new Set(kelasList.map((k) => k.semester))).sort((a, b) => a - b),
    [kelasList]
  );

  const totals = useMemo(() => {
    const target = items.reduce((s, c) => s + c.target_pertemuan, 0);
    const done = items.reduce((s, c) => s + c.pertemuan_terlaksana, 0);
    const sksTarget = items.reduce((s, c) => s + c.total_sks_target, 0);
    const sksDone = items.reduce((s, c) => s + c.sks_terpenuhi, 0);
    const owed = items.reduce((s, c) => s + c.sks_tertinggal, 0);
    const owedDone = items.reduce((s, c) => s + c.sks_pengganti_terlaksana, 0);
    return {
      target,
      done,
      pctMeeting: target > 0 ? Number(((done / target) * 100).toFixed(1)) : 0,
      sksTarget,
      sksDone,
      pctSks: sksTarget > 0 ? Number(((sksDone / sksTarget) * 100).toFixed(1)) : 0,
      owed,
      owedDone,
      pctOwed: owed > 0 ? Number(((owedDone / owed) * 100).toFixed(1)) : 100,
    };
  }, [items]);

  const hasActiveFilters = kelasId !== 'all' || semester !== 'all';

  const resetFilters = () => {
    setKelasId('all');
    setSemester('all');
  };

  const metricCards = [
    {
      label: 'Progres Pertemuan',
      value: `${totals.pctMeeting}%`,
      sub: `${totals.done} terlaksana dari ${totals.target} target pertemuan`,
      tone: 'blue' as const,
      Icon: CalendarCheck,
      progress: totals.pctMeeting,
    },
    {
      label: 'Pemenuhan SKS Kurikulum',
      value: `${totals.pctSks}%`,
      sub: `${totals.sksDone} SKS-sesi terpenuhi dari ${totals.sksTarget} target`,
      tone: 'slate' as const,
      Icon: GraduationCap,
      progress: totals.pctSks,
    },
    {
      label: 'Penyelesaian Beban Pengganti',
      value: `${totals.pctOwed}%`,
      sub: `${totals.owedDone} dari ${totals.owed} SKS tertinggal terselesaikan`,
      tone: 'emerald' as const,
      Icon: Repeat,
      progress: totals.pctOwed,
    },
  ];

  const toneMap = {
    blue: {
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-600',
      value: 'text-blue-600',
    },
    slate: {
      iconBg: 'bg-slate-100',
      iconColor: 'text-slate-500',
      value: 'text-slate-900',
    },
    emerald: {
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      value: 'text-emerald-600',
    },
  };

  return (
    <div className="space-y-6">
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Progres Perkuliahan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Pemisahan metrik akademik: pertemuan, pemenuhan SKS, dan beban pengganti.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 self-start rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>

      {/* ── Filter Bar ──────────────────────────────────────────────── */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Filter className="h-3.5 w-3.5 text-blue-600" />
            <span>Filter</span>
          </div>
          <div className="hidden h-4 w-px bg-slate-200 sm:block" />
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">Semua Semester</option>
            {semesters.map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>
          <select
            value={kelasId}
            onChange={(e) => setKelasId(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">Semua Kelas</option>
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                Kelas {k.nama_kelas}
              </option>
            ))}
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* ── 3 Metric Pillars ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {metricCards.map(({ label, value, sub, tone, Icon, progress }) => {
          const t = toneMap[tone];
          return (
            <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <p className={`mt-2 font-mono text-3xl font-bold tabular-nums ${t.value}`}>
                    {value}
                  </p>
                </div>
                <div className={`shrink-0 rounded-lg p-2 ${t.iconBg}`}>
                  <Icon className={`h-5 w-5 ${t.iconColor}`} />
                </div>
              </div>
              <div className="mt-3">
                <ProgressBar value={progress} tone={tone} />
              </div>
              <p className="mt-2.5 text-xs text-slate-500">{sub}</p>
            </div>
          );
        })}
      </div>

      {/* ── Bar Chart ───────────────────────────────────────────────── */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-blue-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Pertemuan Terlaksana vs Tersisa per Mata Kuliah
          </h3>
        </div>
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <div className="rounded-full bg-slate-50 p-3">
              <BookOpen className="h-6 w-6 text-slate-300" />
            </div>
            <p className="text-sm font-medium text-slate-700">Belum ada data mata kuliah</p>
            <p className="max-w-xs text-xs text-slate-500">
              Data akan muncul setelah roster dan absensi diisi.
            </p>
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={items}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="nama_mk" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="pertemuan_terlaksana"
                  name="Terlaksana"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="pertemuan_tersisa"
                  name="Tersisa"
                  fill="#CBD5E1"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ── Detailed Table / Cards ─────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Section header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
              <BookOpen className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Detail per Mata Kuliah</h2>
              <p className="text-[11px] text-slate-500">
                {items.length} mata kuliah · {semester === 'all' ? 'Semua semester' : `Semester ${semester}`}
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Memuat data...</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <div className="rounded-full bg-slate-50 p-3">
              <BookOpen className="h-6 w-6 text-slate-300" />
            </div>
            <p className="text-sm font-medium text-slate-700">Belum ada mata kuliah</p>
            <p className="max-w-xs text-xs text-slate-500">
              Tidak ada data yang sesuai filter saat ini.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Mata Kuliah</th>
                    <th className="px-4 py-3">Dosen & Kelas</th>
                    <th className="px-4 py-3 text-right">Target</th>
                    <th className="px-4 py-3 text-right">Terlaksana</th>
                    <th className="px-4 py-3 text-right">Belum/Absen</th>
                    <th className="px-4 py-3 text-right">Tersisa</th>
                    <th className="px-4 py-3">Progres</th>
                    <th className="px-4 py-3 text-right">Sisa Pengganti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {items.map((c) => (
                    <tr key={c.id} className="transition-colors hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{c.nama_mk}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {c.kode_mk} · {c.sks} SKS
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>
                          {c.dosen_nama}
                          {c.dosen_gelar ? `, ${c.dosen_gelar}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Kelas {c.nama_kelas} · Sem {c.semester}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {c.target_pertemuan}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-600">
                        {c.pertemuan_terlaksana}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-red-600">
                        {c.pertemuan_belum_terlaksana + c.pertemuan_tidak_hadir}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {c.pertemuan_tersisa}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-blue-600"
                              style={{ width: `${Math.min(100, c.persentase_progres)}%` }}
                            />
                          </div>
                          <span className="font-mono font-medium tabular-nums text-slate-900">
                            {c.persentase_progres}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">
                        {c.sisa_sks_pengganti} SKS
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile/tablet cards */}
            <div className="space-y-2 p-3 lg:hidden">
              {items.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-slate-200 bg-white p-3 transition-colors hover:border-blue-300 hover:bg-slate-50/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                          {c.kode_mk}
                        </span>
                        <h3 className="min-w-0 truncate text-[13px] font-semibold leading-tight text-slate-900">
                          {c.nama_mk}
                        </h3>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-500">
                        {c.dosen_nama}
                        {c.dosen_gelar ? `, ${c.dosen_gelar}` : ''}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        <Chip>Kls {c.nama_kelas}</Chip>
                        <Chip>Sem {c.semester}</Chip>
                        <Chip>{c.sks} SKS</Chip>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-sm font-bold tabular-nums text-blue-600">
                        {c.persentase_progres}%
                      </p>
                      <p className="text-[10px] text-slate-500">progres</p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <ProgressBar value={c.persentase_progres} tone="blue" />
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-md bg-emerald-50 px-1.5 py-1.5">
                      <p className="font-mono text-sm font-semibold tabular-nums text-emerald-700">
                        {c.pertemuan_terlaksana}
                      </p>
                      <p className="text-[9px] font-medium text-emerald-700/70">Terlaksana</p>
                    </div>
                    <div className="rounded-md bg-red-50 px-1.5 py-1.5">
                      <p className="font-mono text-sm font-semibold tabular-nums text-red-700">
                        {c.pertemuan_belum_terlaksana + c.pertemuan_tidak_hadir}
                      </p>
                      <p className="text-[9px] font-medium text-red-700/70">Belum/Absen</p>
                    </div>
                    <div className="rounded-md bg-amber-50 px-1.5 py-1.5">
                      <p className="font-mono text-sm font-semibold tabular-nums text-amber-700">
                        {c.sisa_sks_pengganti}
                      </p>
                      <p className="text-[9px] font-medium text-amber-700/70">Sisa SKS</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}