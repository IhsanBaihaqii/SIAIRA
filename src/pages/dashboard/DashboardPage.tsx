import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck2,
  Filter,
  GraduationCap,
  MapPin,
  RefreshCw,
  TrendingUp,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import {
  computeDatedCountdown,
  computeScheduleCountdown,
  formatIndonesianDate,
} from '../../utils/countdown';

interface DashboardResponse {
  summary: {
    total_dosen: number;
    total_mata_kuliah: number;
    total_jadwal: number;
    total_pertemuan_terlaksana: number;
    total_target_pertemuan: number;
    total_dosen_tidak_hadir: number;
    total_sks_tertinggal: number;
    total_sks_terjadwal_pengganti: number;
    total_sks_diselesaikan: number;
    persentase_progres: number;
  };
  charts: {
    attendance: Array<{ name: string; value: number; color: string }>;
    progress: Array<{
      id: number;
      kode_mk: string;
      nama_mk: string;
      target_pertemuan: number;
      terlaksana: number;
      nama_kelas: string;
    }>;
    sks: Array<{
      dosen: string;
      tertinggal: number;
      terjadwal: number;
      terlaksana: number;
    }>;
  };
  nearest_rosters: Array<{
    id: number;
    semester?: number;
    hari: string;
    jam_mulai: string;
    jam_selesai: string;
    sks: number;
    jenis_jadwal: string;
    kode_mk?: string;
    nama_mk: string;
    dosen_nama: string;
    dosen_gelar: string;
    nama_kelas: string;
    kode_ruangan: string;
    nama_ruangan?: string;
  }>;
  upcoming_exams?: Array<{
    id: number;
    jenis_ujian: 'UTS' | 'UAS';
    semester: number;
    tanggal_ujian: string;
    hari: string;
    jam_mulai: string;
    jam_selesai: string;
    sks: number;
    jumlah_pertemuan: number;
    status_ujian: 'TERJADWAL' | 'TERLAKSANA' | 'DIBATALKAN';
    catatan?: string;
    kode_mk: string;
    nama_mk: string;
    dosen_nama: string;
    dosen_gelar: string;
    nama_kelas: string;
    kode_ruangan: string;
    nama_ruangan?: string;
  }>;
  replacements: Array<{
    id: number;
    tanggal_rencana: string;
    hari: string;
    jam_mulai: string;
    jam_selesai: string;
    sks_diganti: number;
    status_pengganti: string;
    nama_mk: string;
    dosen_nama: string;
    dosen_gelar: string;
    nama_kelas: string;
    kode_ruangan: string;
  }>;
  pending_confirmations: Array<{
    roster_id: number;
    tanggal: string;
    hari: string;
    jam_mulai: string;
    jam_selesai: string;
    nama_mk: string;
    dosen_nama: string;
    dosen_gelar: string;
    nama_kelas: string;
  }>;
  ai_status: {
    sample_count: number;
    latest_training: {
      model_version: string;
      accuracy: number;
      trained_at: string;
    } | null;
  };
}

interface KelasOption {
  id: number;
  nama_kelas: string;
  semester: number;
}

const toneStyles: Record<string, { iconBg: string; iconColor: string; value: string }> = {
  blue: { iconBg: 'bg-blue-50', iconColor: 'text-blue-600', value: 'text-blue-600' },
  emerald: { iconBg: 'bg-emerald-50', iconColor: 'text-emerald-600', value: 'text-emerald-600' },
  amber: { iconBg: 'bg-amber-50', iconColor: 'text-amber-600', value: 'text-amber-600' },
  red: { iconBg: 'bg-red-50', iconColor: 'text-red-600', value: 'text-red-600' },
  slate: { iconBg: 'bg-slate-100', iconColor: 'text-slate-500', value: 'text-slate-900' },
};

function MetaChip({
  icon: Icon,
  mono,
  children,
}: {
  icon?: ComponentType<{ className?: string }>;
  mono?: boolean;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 sm:px-2 sm:py-1 sm:text-[11px]">
      {Icon && <Icon className="h-2.5 w-2.5 text-slate-400 sm:h-3 sm:w-3" />}
      <span className={mono ? 'font-mono tabular-nums' : ''}>{children}</span>
    </span>
  );
}

function getCountdownTone(status: string) {
  if (status === 'Sedang berlangsung') {
    return { bg: 'bg-emerald-50', text: 'text-emerald-700', accent: 'bg-emerald-500' };
  }
  if (status === 'Sudah selesai') {
    return { bg: 'bg-slate-100', text: 'text-slate-500', accent: 'bg-slate-300' };
  }
  return { bg: 'bg-blue-50', text: 'text-blue-700', accent: 'bg-blue-500' };
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [kelasList, setKelasList] = useState<KelasOption[]>([]);
  const [semester, setSemester] = useState('all');
  const [kelasId, setKelasId] = useState('all');
  const [tanggal, setTanggal] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedRoster, setSelectedRoster] = useState<
    | (DashboardResponse['nearest_rosters'][number] & {
        countdown: ReturnType<typeof computeScheduleCountdown>;
      })
    | null
  >(null);
  const [selectedExam, setSelectedExam] = useState<
    | (NonNullable<DashboardResponse['upcoming_exams']>[number] & {
        countdown: ReturnType<typeof computeDatedCountdown>;
      })
    | null
  >(null);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, kelasRes] = await Promise.all([
        api.get<DashboardResponse>('/academic/dashboard', {
          params: { semester, kelas_id: kelasId, tanggal },
        }),
        api.get<{ data: KelasOption[] }>('/master/kelas'),
      ]);
      setData(dashRes.data);
      setKelasList(kelasRes.data.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat dashboard.');
    } finally {
      setLoading(false);
    }
  }, [semester, kelasId, tanggal]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const sortedNearestRosters = useMemo(() => {
    if (!data) return [];
    return [...data.nearest_rosters]
      .map((r) => ({
        ...r,
        countdown: computeScheduleCountdown(r.hari, r.jam_mulai, r.jam_selesai, nowMs),
      }))
      .sort((a, b) => a.countdown.sortWeightSeconds - b.countdown.sortWeightSeconds)
      .slice(0, 8);
  }, [data, nowMs]);

  const sortedUpcomingExams = useMemo(() => {
    if (!data?.upcoming_exams) return [];
    return [...data.upcoming_exams]
      .map((ex) => ({
        ...ex,
        countdown: computeDatedCountdown(ex.tanggal_ujian, ex.jam_mulai, ex.jam_selesai, nowMs),
      }))
      .sort((a, b) => a.countdown.sortWeightSeconds - b.countdown.sortWeightSeconds)
      .slice(0, 6);
  }, [data, nowMs]);

  const semesters = useMemo(() => {
    const set = new Set<number>(kelasList.map((k) => k.semester));
    return Array.from(set).sort((a, b) => a - b);
  }, [kelasList]);

  const hasActiveFilters = tanggal !== '' || semester !== 'all' || kelasId !== 'all';

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-16 rounded-xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-20 rounded-xl border border-slate-200 bg-white" />
        <div className="h-72 rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { summary, charts, replacements, pending_confirmations, ai_status } = data;
  const totalAttCount = charts.attendance.reduce((s, a) => s + a.value, 0);
  const progressPct = Math.min(100, Math.max(0, summary.persentase_progres));
  const sksOutstanding = summary.total_sks_tertinggal - summary.total_sks_diselesaikan;

  const primaryKpis = [
    {
      label: 'Progres Perkuliahan',
      value: `${summary.persentase_progres}%`,
      unit: 'Target Pertemuan',
      tone: 'blue' as const,
      Icon: TrendingUp,
      showProgress: true,
      progress: progressPct,
    },
    {
      label: 'Pertemuan Terlaksana',
      value: summary.total_pertemuan_terlaksana,
      unit: `dari ${summary.total_target_pertemuan} target`,
      tone: 'emerald' as const,
      Icon: CalendarCheck,
    },
    {
      label: 'SKS Tertinggal',
      value: summary.total_sks_tertinggal,
      unit: 'SKS',
      tone: summary.total_sks_tertinggal > 0 ? ('amber' as const) : ('slate' as const),
      Icon: AlertTriangle,
    },
    {
      label: 'Dosen Tidak Hadir',
      value: summary.total_dosen_tidak_hadir,
      unit: 'Sesi',
      tone: summary.total_dosen_tidak_hadir > 0 ? ('red' as const) : ('slate' as const),
      Icon: UserX,
    },
  ];

  const secondaryKpis = [
    { label: 'Total Dosen', value: summary.total_dosen, unit: 'Dosen', Icon: Users },
    {
      label: 'Total Mata Kuliah',
      value: summary.total_mata_kuliah,
      unit: 'MK',
      Icon: GraduationCap,
    },
    { label: 'Total Jadwal', value: summary.total_jadwal, unit: 'Jadwal', Icon: CalendarDays },
    {
      label: 'SKS Terjadwal Pengganti',
      value: summary.total_sks_terjadwal_pengganti,
      unit: 'SKS',
      Icon: Clock,
    },
    {
      label: 'SKS Pengganti Selesai',
      value: summary.total_sks_diselesaikan,
      unit: 'SKS',
      Icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-6">
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Dashboard Akademik</h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan aktivitas perkuliahan, kehadiran dosen, dan progres penggantian SKS.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchDashboard}
          className="inline-flex items-center gap-1.5 self-start rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>

      {/* ── Filter Bar ──────────────────────────────────────────────── */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <Filter className="h-4 w-4 text-blue-600" />
            <span>Filter Data</span>
          </div>
          <div className="hidden h-4 w-px bg-slate-200 sm:block" />
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            aria-label="Filter tanggal absensi"
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          />
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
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
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">Semua Kelas</option>
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                Kelas {k.nama_kelas} (Sem {k.semester})
              </option>
            ))}
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setTanggal('');
                setSemester('all');
                setKelasId('all');
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* ── Primary KPI Cards (4) ───────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {primaryKpis.map(({ label, value, unit, tone, Icon, showProgress, progress }) => {
          const t = toneStyles[tone];
          return (
            <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <p className={`mt-2 font-mono text-3xl font-bold tabular-nums ${t.value}`}>
                    {value}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">{unit}</p>
                </div>
                <div className={`shrink-0 rounded-lg p-2 ${t.iconBg}`}>
                  <Icon className={`h-5 w-5 ${t.iconColor}`} />
                </div>
              </div>
              {showProgress && (
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Secondary Stats Strip (5) ───────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {secondaryKpis.map(({ label, value, unit, Icon }) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-white px-4 py-3.5">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Icon className="h-3.5 w-3.5" />
              <p className="text-[11px] font-medium text-slate-500">{label}</p>
            </div>
            <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-slate-900">
              {value}
              <span className="ml-1 text-xs font-normal text-slate-400">{unit}</span>
            </p>
          </div>
        ))}
      </div>

      {/* ── Pending Confirmations + AI Insights ─────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-slate-900">Jadwal Belum Dikonfirmasi</h2>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                {pending_confirmations.length}
              </span>
            </div>
            <Link
              to="/attendance"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Kelola Absensi
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pending_confirmations.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Tidak ada jadwal yang tertunda konfirmasinya saat ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pending_confirmations.slice(0, 4).map((p, idx) => (
                <div
                  key={`${p.roster_id}-${p.tanggal}-${idx}`}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{p.nama_mk}</p>
                    <p className="mt-0.5 truncate text-slate-500">
                      {p.dosen_nama}
                      {p.dosen_gelar ? `, ${p.dosen_gelar}` : ''} · Kelas {p.nama_kelas} ·{' '}
                      {p.tanggal}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono tabular-nums text-amber-700">
                    {p.jam_mulai}–{p.jam_selesai}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900">AI Insights & Model Status</h2>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Buka Analytics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <ul className="mt-3 space-y-2.5 text-xs text-slate-600">
            <li>
              Dataset historis kehadiran:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {ai_status.sample_count}
              </strong>{' '}
              rekaman terkonfirmasi.
            </li>
            {ai_status.latest_training ? (
              <li>
                Model aktif{' '}
                <strong className="text-slate-900">
                  {ai_status.latest_training.model_version}
                </strong>{' '}
                mencatat akurasi uji{' '}
                <strong className="font-mono tabular-nums text-blue-700">
                  {ai_status.latest_training.accuracy}%
                </strong>
                .
              </li>
            ) : (
              <li className="text-slate-500">
                Model prediksi TensorFlow.js belum dilatih. Catat minimal 8 sesi kehadiran pada menu
                Kehadiran Dosen untuk mengaktifkan pelatihan model.
              </li>
            )}
            {sksOutstanding > 0 ? (
              <li className="text-amber-700">
                Perhatian: Terdapat{' '}
                <strong className="font-mono tabular-nums">{sksOutstanding} SKS</strong> beban
                pengganti belum selesai. Gunakan Smart Rescheduling Q-Learning untuk mencari slot
                bebas bentrok.
              </li>
            ) : (
              <li className="text-emerald-700">
                Seluruh beban SKS pengganti berada dalam kondisi terkendali.
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* ── Charts ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">Grafik Kehadiran Dosen</h3>
          {totalAttCount === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              Belum ada catatan kehadiran dosen.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.attendance.filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {charts.attendance
                      .filter((d) => d.value > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">
            Progres Pertemuan vs Target
          </h3>
          {charts.progress.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              Belum ada data mata kuliah.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.progress}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="kode_mk" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="terlaksana" name="Terlaksana" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="target_pertemuan"
                    name="Target"
                    fill="#CBD5E1"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">SKS Tertinggal & Pengganti</h3>
          {charts.sks.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              Belum ada beban SKS tertinggal tercatat.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.sks}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="dosen" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="tertinggal" name="Tertinggal" fill="#DC2626" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="terjadwal" name="Dijadwalkan" fill="#D97706" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="terlaksana" name="Selesai" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* ── Nearest Rosters + Replacements ──────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Jadwal Terdekat — redesigned */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
                <CalendarClock className="h-4 w-4 text-blue-600" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900">Jadwal Terdekat</h2>
                <p className="truncate text-[11px] text-slate-500">
                  {sortedNearestRosters.length > 0
                    ? `Real-time · ${sortedNearestRosters.length} jadwal`
                    : 'Real-time'}
                </p>
              </div>
            </div>
            <Link
              to="/roster"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              <span className="hidden sm:inline">Smart Roster</span>
              <span className="sm:hidden">Roster</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {sortedNearestRosters.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <div className="rounded-full bg-slate-50 p-3">
                <CalendarClock className="h-6 w-6 text-slate-300" />
              </div>
              <p className="text-sm font-medium text-slate-700">Belum ada jadwal aktif</p>
              <p className="max-w-xs text-xs text-slate-500">
                Jadwal terdekat akan muncul di sini setelah roster ditetapkan.
              </p>
            </div>
          ) : (
            <ul className="space-y-2 p-3 sm:space-y-2.5 sm:p-4">
              {sortedNearestRosters.map((r) => {
                const tone = getCountdownTone(r.countdown.status);
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedRoster(r)}
                      className="group flex w-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white text-left transition-all hover:border-blue-300 hover:bg-slate-50/60 hover:shadow-sm active:scale-[0.995] sm:flex-row sm:items-stretch"
                    >
                      <div className={`h-1 w-full shrink-0 sm:h-auto sm:w-1 ${tone.accent}`} />

                      <div className="flex flex-1 flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-3.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                              {r.kode_mk || 'MK'}
                            </span>
                            <h3 className="min-w-0 truncate text-[13px] font-semibold leading-tight text-slate-900 sm:text-sm">
                              {r.nama_mk}
                            </h3>
                            {r.jenis_jadwal === 'PENGGANTI' && (
                              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                Pengganti
                              </span>
                            )}
                          </div>

                          <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs">
                            <UserCheck className="mr-1 inline-block h-3 w-3 -translate-y-px text-slate-400" />
                            {r.dosen_nama}
                            {r.dosen_gelar ? `, ${r.dosen_gelar}` : ''}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center gap-1 sm:gap-1.5">
                            <MetaChip icon={CalendarDays}>{r.hari}</MetaChip>
                            <MetaChip icon={Clock} mono>
                              {r.jam_mulai}–{r.jam_selesai}
                            </MetaChip>
                            <MetaChip icon={MapPin}>{r.kode_ruangan}</MetaChip>
                            <MetaChip icon={BookOpen}>Kls {r.nama_kelas}</MetaChip>
                            <MetaChip>{r.sks} SKS</MetaChip>
                          </div>
                        </div>

                        <div
                          className={`flex shrink-0 items-center justify-between gap-2 rounded-md px-2.5 py-1.5 sm:min-w-[104px] sm:flex-col sm:items-end sm:justify-center sm:px-3 sm:py-2 ${tone.bg}`}
                        >
                          <span
                            className={`text-[9px] font-semibold uppercase tracking-wide opacity-80 sm:text-[10px] ${tone.text}`}
                          >
                            {r.countdown.status}
                          </span>
                          <span
                            className={`font-mono text-[11px] font-bold tabular-nums sm:text-sm ${tone.text}`}
                          >
                            {r.countdown.label}
                          </span>
                        </div>
                      </div>

                      <div className="hidden shrink-0 items-center pr-2 sm:flex">
                        <ChevronRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">Daftar Jadwal Pengganti</h2>
            <Link
              to="/replacement"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Kelola Pengganti
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {replacements.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Belum ada jadwal pengganti yang dibuat.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {replacements.slice(0, 5).map((jp) => (
                <div key={jp.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{jp.nama_mk}</p>
                    <p className="truncate text-slate-500">
                      {jp.tanggal_rencana} ({jp.hari} {jp.jam_mulai}–{jp.jam_selesai}) · Ruang{' '}
                      {jp.kode_ruangan}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-mono font-medium tabular-nums text-slate-900">
                      {jp.sks_diganti} SKS
                    </span>
                    <div
                      className={`mt-0.5 text-[11px] font-medium ${
                        jp.status_pengganti === 'TERLAKSANA'
                          ? 'text-emerald-600'
                          : jp.status_pengganti === 'TERJADWAL'
                            ? 'text-amber-600'
                            : 'text-red-600'
                      }`}
                    >
                      {jp.status_pengganti}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Jadwal Ujian (UTS / UAS) ────────────────────────────────── */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
              <FileCheck2 className="h-4 w-4 text-blue-600" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900">Jadwal Ujian (UTS / UAS)</h2>
              <p className="truncate text-[11px] text-slate-500">
                {sortedUpcomingExams.length > 0
                  ? `${sortedUpcomingExams.length} jadwal ujian terdaftar · 1 pertemuan per ujian`
                  : 'Jadwal ujian 1 pertemuan pada tanggal spesifik'}
              </p>
            </div>
          </div>
          <Link
            to="/exams"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            <span>Kelola Ujian</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {sortedUpcomingExams.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-slate-500">
            Belum ada jadwal UTS atau UAS terjadwal untuk filter ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:grid-cols-3">
            {sortedUpcomingExams.map((ex) => {
              const tone = getCountdownTone(ex.countdown.status);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setSelectedExam(ex)}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-blue-300 hover:bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          ex.jenis_ujian === 'UAS'
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {ex.jenis_ujian}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-500">
                        {ex.jumlah_pertemuan} Pertemuan · {ex.sks} SKS
                      </span>
                    </div>

                    <h3 className="mt-2 truncate text-sm font-semibold text-slate-900">
                      {ex.nama_mk}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      {ex.dosen_nama}
                      {ex.dosen_gelar ? `, ${ex.dosen_gelar}` : ''}
                    </p>
                    <p className="mt-2 font-mono text-[11px] tabular-nums text-slate-500">
                      {ex.hari}, {formatIndonesianDate(ex.tanggal_ujian, true)} · {ex.jam_mulai}–{ex.jam_selesai}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      Kelas {ex.nama_kelas} · Ruang {ex.kode_ruangan}
                    </p>
                  </div>

                  <div className={`flex items-center justify-between rounded-md px-2.5 py-1.5 ${tone.bg}`}>
                    <span className={`text-[10px] font-semibold uppercase ${tone.text}`}>
                      {ex.status_ujian}
                    </span>
                    <span className={`font-mono text-xs font-bold tabular-nums ${tone.text}`}>
                      {ex.countdown.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Exam Detail Modal ───────────────────────────────────────── */}
      {selectedExam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setSelectedExam(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="font-mono text-[11px] font-semibold text-blue-600">
                  {selectedExam.jenis_ujian} · {selectedExam.kode_mk} · {selectedExam.sks} SKS ·{' '}
                  {selectedExam.jumlah_pertemuan} Pertemuan
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  {selectedExam.nama_mk}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExam(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 px-5 py-4 text-xs">
              <div className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
                <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div>
                  <p className="text-[11px] text-slate-500">Dosen Pengampu / Pengawas</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {selectedExam.dosen_nama}
                    {selectedExam.dosen_gelar ? `, ${selectedExam.dosen_gelar}` : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Tanggal Ujian</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {selectedExam.hari}, {formatIndonesianDate(selectedExam.tanggal_ujian)}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-blue-600">
                    {selectedExam.countdown.label}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Waktu & Ruangan</p>
                  <p className="mt-1 font-mono font-semibold tabular-nums text-slate-900">
                    {selectedExam.jam_mulai}–{selectedExam.jam_selesai}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {selectedExam.nama_ruangan || `Ruang ${selectedExam.kode_ruangan}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                <span className="text-slate-600">Kelas & Semester</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {selectedExam.nama_kelas} · Semester {selectedExam.semester}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
              <button
                type="button"
                onClick={() => setSelectedExam(null)}
                className="rounded-md border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <Link
                to="/exams"
                className="rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                Kelola Jadwal Ujian
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── Roster Detail Modal ─────────────────────────────────────── */}
      {selectedRoster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setSelectedRoster(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="font-mono text-[11px] font-medium text-blue-600">
                  {selectedRoster.kode_mk || 'ROSTER'} · {selectedRoster.sks} SKS ·{' '}
                  {selectedRoster.jenis_jadwal === 'PENGGANTI'
                    ? 'Jadwal Pengganti'
                    : 'Jadwal Normal'}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  {selectedRoster.nama_mk}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoster(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 px-5 py-4 text-xs">
              <div className="flex items-start gap-3 rounded-md border border-slate-100 bg-slate-50 p-3">
                <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div>
                  <p className="text-[11px] text-slate-500">Dosen Pengampu</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {selectedRoster.dosen_nama}
                    {selectedRoster.dosen_gelar ? `, ${selectedRoster.dosen_gelar}` : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border border-slate-200 p-3">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <span>Hari & Jam</span>
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {selectedRoster.hari}, {selectedRoster.jam_mulai}–{selectedRoster.jam_selesai}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-blue-600">
                    {selectedRoster.countdown.label}
                  </p>
                </div>

                <div className="rounded-md border border-slate-200 p-3">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span>Ruangan</span>
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-900">
                    {selectedRoster.kode_ruangan}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {selectedRoster.nama_ruangan || `Ruang ${selectedRoster.kode_ruangan}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-md border border-slate-200 p-3">
                <div className="flex items-center gap-2 text-slate-600">
                  <BookOpen className="h-4 w-4 text-slate-400" />
                  <span>Kelas & Semester</span>
                </div>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {selectedRoster.nama_kelas}
                  {selectedRoster.semester ? ` · Semester ${selectedRoster.semester}` : ''}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
              <Link
                to="/attendance"
                className="rounded-md border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Catat Kehadiran
              </Link>
              <Link
                to="/roster"
                className="rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                Buka Smart Roster
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}