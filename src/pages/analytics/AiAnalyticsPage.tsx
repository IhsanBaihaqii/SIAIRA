import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Database,
  Info,
  Layers,
  Play,
  ScrollText,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api } from '../../services/api';

interface AnalyticsPayload {
  data_status: {
    sample_count: number;
    hadir_count: number;
    tidak_hadir_count: number;
    min_required_samples: number;
    is_sufficient_for_ml: boolean;
    has_class_variance: boolean;
    message: string;
  };
  actual_lecturer_stats: Array<{
    id: number;
    full_name: string;
    total_sessions: number;
    hadir: number;
    tidak_hadir: number;
    attendance_rate: number | null;
    absence_rate: number | null;
    sks_tertinggal: number;
    sks_terlaksana: number;
    remaining_sks: number;
    replacement_completion_rate: number;
    perubahan_jadwal: number;
  }>;
  clusters: {
    ready: boolean;
    reason?: string;
    assignments: Array<{
      dosen_id: number;
      dosen_name: string;
      cluster: string;
      absence_rate: number;
      replacement_completion_rate: number;
      schedule_changes: number;
    }>;
  };
  anomalies: Array<{
    dosen_id: number;
    dosen_name: string;
    type: string;
    severity: 'TINGGI' | 'SEDANG';
    description: string;
  }>;
  workload_forecasting: {
    sks_trend: {
      sufficient: boolean;
      history: Array<{ tanggal: string; sks_missed: number; cumulative_sks?: number }>;
      slope: number;
      direction: string;
      projected_next_sks: number | null;
    };
    course_risks: Array<{
      id: number;
      kode_mk: string;
      nama_mk: string;
      dosen_full: string;
      nama_kelas: string;
      terlaksana: number;
      target_pertemuan: number;
      sisa_sks: number;
      risk_status: string;
    }>;
  };
  predictions: Array<{
    id: number;
    dosen_nama: string;
    dosen_gelar: string;
    nama_mk: string | null;
    model_version: string;
    risk_score: number;
    predicted_label: string;
    confidence: number;
    features_json: string;
  }>;
  latest_training: {
    model_name: string;
    model_version: string;
    algorithm: string;
    sample_count: number;
    accuracy: number;
    precision_score: number;
    recall_score: number;
    loss: number;
    metrics_json: string;
    trained_at: string;
  } | null;
  training_logs: Array<{
    id: number;
    model_version: string;
    algorithm: string;
    sample_count: number;
    accuracy: number;
    precision_score: number;
    recall_score: number;
    loss: number;
    trained_at: string;
  }>;
}

function SectionHeading({
  icon: Icon,
  title,
  subtitle,
  tone = 'slate',
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  tone?: 'slate' | 'blue';
}) {
  return (
    <div className="flex items-start gap-2.5">
      <div
        className={`mt-0.5 shrink-0 rounded-lg p-1.5 ${
          tone === 'blue' ? 'bg-blue-50' : 'bg-slate-100'
        }`}
      >
        <Icon className={`h-4 w-4 ${tone === 'blue' ? 'text-blue-600' : 'text-slate-500'}`} />
      </div>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {subtitle && <p className="text-[11px] text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  compact = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 text-center ${
        compact ? 'py-8' : 'py-12'
      }`}
    >
      <div className="rounded-full bg-slate-50 p-3">
        <Icon className="h-6 w-6 text-slate-300" />
      </div>
      <p className="text-sm font-medium text-slate-700">{title}</p>
      {description && <p className="max-w-xs text-xs text-slate-500">{description}</p>}
    </div>
  );
}

function Chip({ children, mono }: { children: React.ReactNode; mono?: boolean }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 sm:text-[11px]">
      <span className={mono ? 'font-mono tabular-nums' : ''}>{children}</span>
    </span>
  );
}

export function AiAnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState(false);
  const [error, setError] = useState('');
  const [trainMsg, setTrainMsg] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<AnalyticsPayload>('/ai/analytics');
      setData(res.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat analitik AI.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleTrainModel = async () => {
    setTraining(true);
    setError('');
    setTrainMsg('');
    try {
      const res = await api.post<{ message: string; data: AnalyticsPayload }>('/ai/train');
      setData(res.data.data);
      setTrainMsg(res.data.message);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal melatih model AI.');
    } finally {
      setTraining(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-16 rounded-xl border border-slate-200 bg-white" />
        <div className="h-32 rounded-xl border border-slate-200 bg-white" />
        <div className="h-72 rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!data) return null;

  const {
    data_status,
    actual_lecturer_stats,
    clusters,
    anomalies,
    workload_forecasting,
    predictions,
    latest_training,
    training_logs,
  } = data;

  const confusion = latest_training
    ? (JSON.parse(latest_training.metrics_json || '{}').confusion_matrix as
        | { tp: number; fp: number; tn: number; fn: number }
        | undefined)
    : undefined;

  const samplePct = Math.min(
    100,
    Math.round((data_status.sample_count / data_status.min_required_samples) * 100)
  );

  return (
    <div className="space-y-6">
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">AI Analytics</h1>
          <p className="mt-1 text-sm text-slate-500">
            Statistik aktual, clustering, prediksi TensorFlow.js, dan evaluasi model.
          </p>
        </div>
        <button
          type="button"
          disabled={training || !data_status.is_sufficient_for_ml}
          onClick={handleTrainModel}
          className="inline-flex items-center gap-1.5 self-start rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Play className="h-3.5 w-3.5" />
          <span>{training ? 'Melatih Model TF.js...' : 'Latih & Evaluasi Model AI'}</span>
        </button>
      </div>

      {/* ── Data Sufficiency Status ─────────────────────────────────── */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`shrink-0 rounded-lg p-2 ${
                data_status.is_sufficient_for_ml ? 'bg-emerald-50' : 'bg-amber-50'
              }`}
            >
              <Database
                className={`h-5 w-5 ${
                  data_status.is_sufficient_for_ml ? 'text-emerald-600' : 'text-amber-600'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Status Dataset Training</h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    data_status.is_sufficient_for_ml
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {data_status.is_sufficient_for_ml ? 'Siap Dilatih' : 'Belum Cukup'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">{data_status.message}</p>
            </div>
          </div>
        </div>

        {/* Progress + stats row */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Sampel Terkonfirmasi</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
              {data_status.sample_count}
              <span className="ml-1 text-xs font-normal text-slate-400">
                / {data_status.min_required_samples}
              </span>
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all ${
                  data_status.is_sufficient_for_ml ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                style={{ width: `${samplePct}%` }}
              />
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Hadir</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-600">
              {data_status.hadir_count}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Tidak Hadir</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-red-600">
              {data_status.tidak_hadir_count}
            </p>
          </div>
        </div>

        {!data_status.is_sufficient_for_ml && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>Data historis belum mencukupi untuk pelatihan ML.</strong> Sistem tidak
              mengarang prediksi sebelum tersedia minimal {data_status.min_required_samples} catatan
              kehadiran. Catat sesi pada menu <strong>Kehadiran Dosen</strong> terlebih dahulu.
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
        {trainMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{trainMsg}</span>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* SECTION 1 — STATISTIK AKTUAL                                   */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <div className="space-y-4">
        <SectionHeading
          icon={BarChart3}
          title="Statistik Aktual Database"
          subtitle="Data riil — terpisah dari prediksi AI"
        />

        {/* Lecturer stats */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2.5">
              <div className="shrink-0 rounded-lg bg-slate-100 p-1.5">
                <Users className="h-4 w-4 text-slate-500" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Kehadiran & Beban Pengganti per Dosen
                </h3>
                <p className="text-[11px] text-slate-500">
                  {actual_lecturer_stats.length} dosen tercatat
                </p>
              </div>
            </div>
          </div>

          {actual_lecturer_stats.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Belum ada data dosen"
              description="Data kehadiran akan muncul setelah sesi perkuliahan dicatat."
              compact
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Dosen</th>
                      <th className="px-4 py-3 text-right">Sesi</th>
                      <th className="px-4 py-3 text-right">Hadir</th>
                      <th className="px-4 py-3 text-right">Tidak Hadir</th>
                      <th className="px-4 py-3">Kehadiran</th>
                      <th className="px-4 py-3">SKS Tertinggal</th>
                      <th className="px-4 py-3">Penyelesaian Pengganti</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {actual_lecturer_stats.map((l) => (
                      <tr key={l.id} className="transition-colors hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-900">{l.full_name}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                          {l.total_sessions}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-emerald-600">
                          {l.hadir}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-red-600">
                          {l.tidak_hadir}
                        </td>
                        <td className="px-4 py-3">
                          {l.attendance_rate !== null ? (
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-emerald-500"
                                  style={{ width: `${l.attendance_rate}%` }}
                                />
                              </div>
                              <span className="font-mono font-medium tabular-nums text-slate-900">
                                {l.attendance_rate}%
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">Belum ada data</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-amber-700">
                          {l.sks_tertinggal} SKS
                          <span className="ml-1 text-[11px] text-slate-400">
                            (sisa {l.remaining_sks})
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                          {l.replacement_completion_rate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-2 p-3 lg:hidden">
                {actual_lecturer_stats.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-slate-900">
                          {l.full_name}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <Chip mono>{l.total_sessions} sesi</Chip>
                          <Chip mono>{l.attendance_rate !== null ? `${l.attendance_rate}%` : '—'}</Chip>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-lg font-bold tabular-nums text-amber-700">
                          {l.sks_tertinggal}
                        </p>
                        <p className="text-[10px] text-slate-500">SKS tertinggal</p>
                      </div>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-md bg-emerald-50 px-1.5 py-1.5">
                        <p className="font-mono text-sm font-semibold tabular-nums text-emerald-700">
                          {l.hadir}
                        </p>
                        <p className="text-[9px] font-medium text-emerald-700/70">Hadir</p>
                      </div>
                      <div className="rounded-md bg-red-50 px-1.5 py-1.5">
                        <p className="font-mono text-sm font-semibold tabular-nums text-red-700">
                          {l.tidak_hadir}
                        </p>
                        <p className="text-[9px] font-medium text-red-700/70">Absen</p>
                      </div>
                      <div className="rounded-md bg-slate-50 px-1.5 py-1.5">
                        <p className="font-mono text-sm font-semibold tabular-nums text-slate-700">
                          {l.replacement_completion_rate}%
                        </p>
                        <p className="text-[9px] font-medium text-slate-500">Pengganti</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* K-Means + Anomalies */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
                  <Layers className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">K-Means Clustering</h3>
                  <p className="text-[11px] text-slate-500">Pengelompokan perilaku dosen</p>
                </div>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              {!clusters.ready ? (
                <EmptyState
                  icon={Layers}
                  title="Clustering belum siap"
                  description={clusters.reason || 'Data belum mencukupi.'}
                  compact
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {clusters.assignments.map((c) => {
                    const tone =
                      c.cluster === 'Konsisten'
                        ? 'bg-emerald-50 text-emerald-700'
                        : c.cluster === 'Fluktuatif'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700';
                    return (
                      <div
                        key={c.dosen_id}
                        className="flex flex-col gap-1.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{c.dosen_name}</p>
                          <p className="text-[11px] text-slate-500">
                            Absen {c.absence_rate}% · Pengganti {c.replacement_completion_rate}% ·
                            Perubahan {c.schedule_changes}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center self-start rounded-full px-2 py-0.5 text-[10px] font-semibold sm:self-auto ${tone}`}
                        >
                          {c.cluster}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="shrink-0 rounded-lg bg-amber-50 p-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Deteksi Anomali</h3>
                  <p className="text-[11px] text-slate-500">Z-Score & akumulasi beban</p>
                </div>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              {anomalies.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="Tidak ada anomali"
                  description="Tidak terdeteksi ketidakhadiran atau penumpukan beban pengganti."
                  compact
                />
              ) : (
                <div className="space-y-2.5">
                  {anomalies.map((a, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg border p-3 text-xs ${
                        a.severity === 'TINGGI'
                          ? 'border-red-200 bg-red-50'
                          : 'border-amber-200 bg-amber-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          <AlertTriangle
                            className={`h-3.5 w-3.5 shrink-0 ${
                              a.severity === 'TINGGI' ? 'text-red-600' : 'text-amber-600'
                            }`}
                          />
                          <span className="truncate">{a.dosen_name}</span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
                            a.severity === 'TINGGI'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {a.severity}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-slate-700">{a.type}</p>
                      <p className="mt-0.5 text-[11px] text-slate-600">{a.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* SECTION 2 — PREDIKSI AI                                        */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <div className="space-y-4">
        <SectionHeading
          icon={Sparkles}
          title="Prediksi AI, Evaluasi Model & Forecasting"
          subtitle="Hasil TensorFlow.js — bukan data aktual"
          tone="blue"
        />

        {/* Model metrics */}
        {latest_training && (
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-blue-50 p-1.5">
                    <BrainCircuit className="h-4 w-4 text-blue-600" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {latest_training.model_name}{' '}
                    <span className="font-mono text-[11px] font-normal text-slate-500">
                      ({latest_training.model_version})
                    </span>
                  </h3>
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  {latest_training.algorithm} · Dilatih{' '}
                  {dayjs(latest_training.trained_at).format('DD MMM YYYY HH:mm')} pada{' '}
                  {latest_training.sample_count} sampel (split 80/20)
                </p>
              </div>
              {confusion && (
                <div className="rounded-md bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-slate-600">
                  TP:{confusion.tp} · FP:{confusion.fp} · TN:{confusion.tn} · FN:{confusion.fn}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Accuracy', value: `${latest_training.accuracy}%`, tone: 'text-blue-600' },
                {
                  label: 'Precision',
                  value: `${latest_training.precision_score}%`,
                  tone: 'text-slate-900',
                },
                {
                  label: 'Recall',
                  value: `${latest_training.recall_score}%`,
                  tone: 'text-slate-900',
                },
                {
                  label: 'BCE Loss',
                  value: latest_training.loss,
                  tone: 'text-slate-900',
                },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <p className="text-[11px] font-medium text-slate-500">{m.label}</p>
                  <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${m.tone}`}>
                    {m.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Predictions + Trend */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
                  <Target className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Prediksi Risiko</h3>
                  <p className="text-[11px] text-slate-500">Per roster · TensorFlow.js</p>
                </div>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              {predictions.length === 0 ? (
                <EmptyState
                  icon={Target}
                  title="Belum ada hasil prediksi"
                  description="Latih model setelah data sampel mencukupi."
                  compact
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {predictions.map((p) => {
                    const tone =
                      p.predicted_label === 'RISIKO_TINGGI'
                        ? 'bg-red-50 text-red-700'
                        : p.predicted_label === 'RISIKO_SEDANG'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700';
                    return (
                      <div
                        key={p.id}
                        className="flex flex-col gap-1.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {p.nama_mk || '-'}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {p.dosen_nama}
                            {p.dosen_gelar ? `, ${p.dosen_gelar}` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone}`}
                          >
                            {p.predicted_label.replace('_', ' ')}
                          </span>
                          <div className="text-right">
                            <p className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                              {p.risk_score}%
                            </p>
                            <p className="font-mono text-[10px] text-slate-400">
                              conf {p.confidence}%
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
                  <TrendingUp className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Forecasting SKS</h3>
                  <p className="text-[11px] text-slate-500">Regresi linear tren beban</p>
                </div>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              {!workload_forecasting.sks_trend.sufficient ? (
                <EmptyState
                  icon={TrendingUp}
                  title="Data tren belum cukup"
                  description={workload_forecasting.sks_trend.direction}
                  compact
                />
              ) : (
                <div className="space-y-3">
                  <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs">
                    <p className="text-slate-600">
                      Tren: <strong className="text-blue-700">{workload_forecasting.sks_trend.direction}</strong>
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      Proyeksi berikutnya:{' '}
                      <strong className="font-mono text-blue-700">
                        {workload_forecasting.sks_trend.projected_next_sks} SKS
                      </strong>
                    </p>
                  </div>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={workload_forecasting.sks_trend.history}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="tanggal" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="cumulative_sks"
                          name="Akumulasi SKS"
                          stroke="#2563EB"
                          strokeWidth={2}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Course Risks + Training Logs */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
                  <Target className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Risiko Target 17 Pertemuan</h3>
                  <p className="text-[11px] text-slate-500">Mata kuliah berisiko tidak tuntas</p>
                </div>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              {workload_forecasting.course_risks.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="Tidak ada risiko target"
                  description="Semua mata kuliah dalam jalur aman."
                  compact
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {workload_forecasting.course_risks.map((c) => {
                    const tone =
                      c.risk_status === 'BERISIKO'
                        ? 'bg-red-50 text-red-700'
                        : c.risk_status === 'PERLU_PENGGANTI'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700';
                    return (
                      <div
                        key={c.id}
                        className="flex flex-col gap-1.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {c.nama_mk}{' '}
                            <span className="font-normal text-slate-500">({c.nama_kelas})</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {c.terlaksana}/{c.target_pertemuan} pertemuan · Sisa {c.sisa_sks} SKS
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center self-start rounded-full px-2 py-0.5 text-[10px] font-semibold sm:self-auto ${tone}`}
                        >
                          {c.risk_status.replace('_', ' ')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="shrink-0 rounded-lg bg-slate-100 p-1.5">
                  <ScrollText className="h-4 w-4 text-slate-500" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Training Logs</h3>
                  <p className="text-[11px] text-slate-500">
                    Riwayat pelatihan model · {training_logs.length} entri
                  </p>
                </div>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              {training_logs.length === 0 ? (
                <EmptyState
                  icon={ScrollText}
                  title="Belum ada riwayat training"
                  description="Riwayat akan muncul setelah model pertama dilatih."
                  compact
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="py-2">Versi</th>
                        <th className="py-2 text-right">Sampel</th>
                        <th className="py-2 text-right">Akurasi</th>
                        <th className="py-2 text-right">Loss</th>
                        <th className="py-2 text-right">Waktu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {training_logs.map((log) => (
                        <tr key={log.id} className="transition-colors hover:bg-slate-50">
                          <td className="py-2 font-mono font-medium text-slate-900">
                            {log.model_version}
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                            {log.sample_count}
                          </td>
                          <td className="py-2 text-right font-mono font-medium tabular-nums text-blue-700">
                            {log.accuracy}%
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                            {log.loss}
                          </td>
                          <td className="py-2 text-right font-mono text-slate-500">
                            {dayjs(log.trained_at).format('DD/MM HH:mm')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}