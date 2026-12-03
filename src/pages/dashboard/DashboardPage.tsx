import { useCallback, useEffect, useMemo, useState } from 'react';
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
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  ChevronRight,
  Clock,
  Filter,
  MapPin,
  RefreshCw,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { computeScheduleCountdown } from '../../utils/countdown';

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
    (DashboardResponse['nearest_rosters'][number] & {
      countdown: ReturnType<typeof computeScheduleCountdown>;
    }) | null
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

  const semesters = useMemo(() => {
    const set = new Set<number>(kelasList.map((k) => k.semester));
    return Array.from(set).sort((a, b) => a - b);
  }, [kelasList]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg border border-slate-200 bg-white p-4" />
          ))}
        </div>
        <div className="h-72 rounded-lg border border-slate-200 bg-white p-4" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { summary, charts, replacements, pending_confirmations, ai_status } = data;
  const totalAttCount = charts.attendance.reduce((s, a) => s + a.value, 0);

  const kpiCards = [
    { label: 'Total Dosen Aktif', value: summary.total_dosen, unit: 'Dosen' },
    { label: 'Total Mata Kuliah', value: summary.total_mata_kuliah, unit: 'MK' },
    { label: 'Total Jadwal Roster', value: summary.total_jadwal, unit: 'Jadwal' },
    {
      label: 'Pertemuan Terlaksana',
      value: summary.total_pertemuan_terlaksana,
      unit: `dari ${summary.total_target_pertemuan}`,
    },
    {
      label: 'Dosen Tidak Hadir',
      value: summary.total_dosen_tidak_hadir,
      unit: 'Sesi',
      tone: summary.total_dosen_tidak_hadir > 0 ? 'text-red-600' : 'text-slate-900',
    },
    {
      label: 'Total SKS Tertinggal',
      value: summary.total_sks_tertinggal,
      unit: 'SKS',
      tone: summary.total_sks_tertinggal > 0 ? 'text-amber-600' : 'text-slate-900',
    },
    { label: 'SKS Terjadwal Pengganti', value: summary.total_sks_terjadwal_pengganti, unit: 'SKS' },
    {
      label: 'SKS Pengganti Selesai',
      value: summary.total_sks_diselesaikan,
      unit: 'SKS',
      tone: 'text-emerald-600',
    },
    {
      label: 'Progres Perkuliahan',
      value: `${summary.persentase_progres}%`,
      unit: 'Target Pertemuan',
      tone: 'text-blue-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <Filter className="h-4 w-4 text-blue-600" />
          <span>Filter Data Akademik</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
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
          {(tanggal || semester !== 'all' || kelasId !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setTanggal('');
                setSemester('all');
                setKelasId('all');
              }}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={fetchDashboard}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* 9 Academic KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span
                className={`font-mono text-2xl font-bold tabular-nums ${
                  item.tone || 'text-slate-900'
                }`}
              >
                {item.value}
              </span>
              <span className="text-xs text-slate-400">{item.unit}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Pending Confirmation Alert + AI Insights Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Jadwal Belum Dikonfirmasi ({pending_confirmations.length})
              </h2>
            </div>
            <Link
              to="/attendance"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              <span>Kelola Absensi</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pending_confirmations.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Tidak ada jadwal yang tertunda konfirmasinya saat ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pending_confirmations.slice(0, 4).map((p, idx) => (
                <div
                  key={`${p.roster_id}-${p.tanggal}-${idx}`}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-900">{p.nama_mk}</p>
                    <p className="text-slate-500">
                      {p.dosen_nama}
                      {p.dosen_gelar ? `, ${p.dosen_gelar}` : ''} · Kelas {p.nama_kelas} ·{' '}
                      {p.tanggal}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-amber-700">
                    {p.jam_mulai}–{p.jam_selesai}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900">AI Insights & Model Status</h2>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              <span>Buka AI Analytics</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-3 space-y-2.5 text-xs text-slate-600">
            <p>
              Dataset historis kehadiran saat ini:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {ai_status.sample_count}
              </strong>{' '}
              rekaman terkonfirmasi.
            </p>
            {ai_status.latest_training ? (
              <p>
                Model aktif{' '}
                <strong className="text-slate-900">{ai_status.latest_training.model_version}</strong>{' '}
                mencatat akurasi uji{' '}
                <strong className="font-mono tabular-nums text-blue-700">
                  {ai_status.latest_training.accuracy}%
                </strong>
                .
              </p>
            ) : (
              <p className="text-slate-500">
                Model prediksi TensorFlow.js belum dilatih. Catat minimal 8 sesi kehadiran pada menu
                Kehadiran Dosen untuk mengaktifkan pelatihan model.
              </p>
            )}
            {summary.total_sks_tertinggal - summary.total_sks_diselesaikan > 0 ? (
              <p className="text-amber-700">
                Perhatian: Terdapat{' '}
                <strong className="font-mono tabular-nums">
                  {summary.total_sks_tertinggal - summary.total_sks_diselesaikan} SKS
                </strong>{' '}
                beban pengganti belum selesai. Gunakan Smart Rescheduling Q-Learning untuk mencari
                slot bebas bentrok.
              </p>
            ) : (
              <p className="text-emerald-700">
                Seluruh beban SKS pengganti berada dalam kondisi terkendali.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 3 Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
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

        <div className="rounded-lg border border-slate-200 bg-white p-5">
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

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-900">
            SKS Tertinggal & Pengganti
          </h3>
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

      {/* Nearest Rosters + Replacement Schedules */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900">Jadwal Terdekat (Real-Time)</h2>
            </div>
            <Link
              to="/roster"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              <span>Smart Roster</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {sortedNearestRosters.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">Belum ada jadwal aktif.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {sortedNearestRosters.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoster(r)}
                  className="flex w-full items-center justify-between gap-2.5 rounded-md px-1.5 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 sm:px-2 sm:py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-semibold text-slate-900 sm:text-sm">
                        {r.nama_mk}
                      </span>
                      {r.jenis_jadwal === 'PENGGANTI' && (
                        <span className="shrink-0 text-[10px] font-semibold text-amber-700">
                          · Pengganti
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 sm:text-xs">
                      <span className="sm:hidden">
                        R.{r.kode_ruangan} · Kls {r.nama_kelas} · {r.sks} SKS
                      </span>
                      <span className="hidden sm:inline">
                        {r.dosen_nama}
                        {r.dosen_gelar ? `, ${r.dosen_gelar}` : ''} · Kelas {r.nama_kelas} · Ruang{' '}
                        {r.kode_ruangan}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="text-right">
                      <div className="font-mono text-[11px] font-semibold tabular-nums text-slate-900 sm:text-xs">
                        {r.hari}, {r.jam_mulai}–{r.jam_selesai}
                      </div>
                      <div
                        className={`mt-0.5 flex items-center justify-end gap-1 font-mono text-[10px] tabular-nums sm:text-[11px] ${
                          r.countdown.status === 'Sedang berlangsung'
                            ? 'font-semibold text-emerald-600'
                            : r.countdown.status === 'Sudah selesai'
                              ? 'text-slate-400'
                              : 'text-blue-600'
                        }`}
                      >
                        <Clock className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                        <span>{r.countdown.label}</span>
                      </div>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">Daftar Jadwal Pengganti</h2>
            <Link
              to="/replacement"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              <span>Kelola Pengganti</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {replacements.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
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
                  <div className="text-right shrink-0">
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

      {/* Roster Detail Modal */}
      {selectedRoster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setSelectedRoster(null)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="font-mono text-[11px] font-medium text-blue-600">
                  {selectedRoster.kode_mk || 'ROSTER'} · {selectedRoster.sks} SKS ·{' '}
                  {selectedRoster.jenis_jadwal === 'PENGGANTI' ? 'Jadwal Pengganti' : 'Jadwal Normal'}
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
