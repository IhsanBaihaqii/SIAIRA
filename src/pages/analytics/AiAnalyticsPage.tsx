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
  BrainCircuit,
  Info,
  Play,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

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

export function AiAnalyticsPage() {
  const { canWrite } = useAuth();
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
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
        Memuat modul AI Analytics...
      </div>
    );
  }

  if (!data) return null;

  const { data_status, actual_lecturer_stats, clusters, anomalies, workload_forecasting, predictions, latest_training, training_logs } =
    data;

  const confusion = latest_training
    ? (JSON.parse(latest_training.metrics_json || '{}').confusion_matrix as
        | { tp: number; fp: number; tn: number; fn: number }
        | undefined)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Data Sufficiency & Training Control Header */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-5 w-5 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">
                AI Analytics, Clustering & TensorFlow.js Prediction
              </h2>
            </div>
            <p className="text-xs text-slate-600">{data_status.message}</p>
            <p className="font-mono text-[11px] tabular-nums text-slate-500">
              Sampel Terkonfirmasi: {data_status.sample_count} / min {data_status.min_required_samples} ·
              Hadir: {data_status.hadir_count} · Tidak Hadir: {data_status.tidak_hadir_count}
            </p>
          </div>

          {canWrite && (
            <button
              type="button"
              disabled={training || !data_status.is_sufficient_for_ml}
              onClick={handleTrainModel}
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{training ? 'Melatih Model TF.js...' : 'Latih & Evaluasi Model AI'}</span>
            </button>
          )}
        </div>

        {!data_status.is_sufficient_for_ml && (
          <div className="mt-4 flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>Data Historis Belum Mencukupi untuk Pelatihan ML:</strong> Sistem tidak
              mengarang prediksi sebelum tersedia minimal {data_status.min_required_samples} catatan
              kehadiran (Hadir / Tidak Hadir). Catat sesi kehadiran pada menu{' '}
              <strong>Kehadiran Dosen</strong> terlebih dahulu.
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
        {trainMsg && (
          <div className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            {trainMsg}
          </div>
        )}
      </div>

      {/* SECTION 1: STATISTIK AKTUAL (Strictly separated from AI Predictions) */}
      <div className="space-y-4">
        <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          Bagian 1 · Statistik Aktual Database
        </h3>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h4 className="text-sm font-semibold text-slate-900">
              Statistik Kehadiran & Beban Pengganti Aktual per Dosen
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Dosen</th>
                  <th className="px-4 py-3">Sesi Tercatat</th>
                  <th className="px-4 py-3">Hadir</th>
                  <th className="px-4 py-3">Tidak Hadir</th>
                  <th className="px-4 py-3">Tingkat Kehadiran</th>
                  <th className="px-4 py-3">SKS Tertinggal</th>
                  <th className="px-4 py-3">Penyelesaian Pengganti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {actual_lecturer_stats.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{l.full_name}</td>
                    <td className="px-4 py-3 font-mono tabular-nums">{l.total_sessions}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-emerald-600">{l.hadir}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-red-600">
                      {l.tidak_hadir}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium tabular-nums">
                      {l.attendance_rate !== null ? `${l.attendance_rate}%` : 'Belum ada data'}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-amber-700">
                      {l.sks_tertinggal} SKS (sisa {l.remaining_sks})
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {l.replacement_completion_rate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* K-Means Clusters & Anomalies */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">
              Pengelompokan Perilaku Dosen (K-Means Clustering)
            </h4>
            {!clusters.ready ? (
              <p className="py-6 text-xs text-slate-500">{clusters.reason}</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {clusters.assignments.map((c) => (
                  <div key={c.dosen_id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-slate-900">{c.dosen_name}</p>
                      <p className="text-slate-500">
                        Absen: {c.absence_rate}% · Pengganti selesai:{' '}
                        {c.replacement_completion_rate}% · Perubahan jadwal: {c.schedule_changes}
                      </p>
                    </div>
                    <span
                      className={`font-semibold ${
                        c.cluster === 'Konsisten'
                          ? 'text-emerald-600'
                          : c.cluster === 'Fluktuatif'
                            ? 'text-amber-600'
                            : 'text-red-600'
                      }`}
                    >
                      {c.cluster}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">
              Deteksi Anomali Statistik (Z-Score & Akumulasi)
            </h4>
            {anomalies.length === 0 ? (
              <p className="py-6 text-xs text-slate-500">
                Tidak terdeteksi anomali ketidakhadiran atau penumpukan beban pengganti.
              </p>
            ) : (
              <div className="space-y-2.5">
                {anomalies.map((a, idx) => (
                  <div
                    key={idx}
                    className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-amber-900">
                      <span className="flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                        {a.dosen_name} — {a.type}
                      </span>
                      <span>{a.severity}</span>
                    </div>
                    <p className="mt-1 text-amber-800">{a.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: PREDIKSI AI, REGRESI & EVALUASI MODEL */}
      <div className="space-y-4">
        <h3 className="text-xs font-semibold tracking-wide text-blue-700 uppercase">
          Bagian 2 · Prediksi AI, Evaluasi Model & Workload Forecasting
        </h3>

        {/* Model Evaluation Metrics */}
        {latest_training && (
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Evaluasi Model {latest_training.model_name} ({latest_training.model_version})
                </h4>
                <p className="text-xs text-slate-500">
                  {latest_training.algorithm} · Dilatih{' '}
                  {dayjs(latest_training.trained_at).format('DD MMM YYYY HH:mm')} pada{' '}
                  {latest_training.sample_count} sampel (Split 80/20)
                </p>
              </div>
              {confusion && (
                <div className="font-mono text-[11px] tabular-nums text-slate-600">
                  Confusion Matrix — TP: {confusion.tp}, FP: {confusion.fp}, TN: {confusion.tn}, FN:{' '}
                  {confusion.fn}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Accuracy (Test Set)</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-700">
                  {latest_training.accuracy}%
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Precision</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {latest_training.precision_score}%
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Recall</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {latest_training.recall_score}%
                </p>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Binary Crossentropy Loss</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {latest_training.loss}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Predictions Table + SKS Regression Trend */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">
              Prediksi Risiko Ketidakhadiran per Roster (TensorFlow.js)
            </h4>
            {predictions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Belum ada hasil prediksi. Latih model setelah data sampel mencukupi.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {predictions.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-slate-900">
                        {p.nama_mk || '-'} — {p.dosen_nama}
                        {p.dosen_gelar ? `, ${p.dosen_gelar}` : ''}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        Model {p.model_version} · Confidence {p.confidence}%
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-semibold ${
                          p.predicted_label === 'RISIKO_TINGGI'
                            ? 'text-red-600'
                            : p.predicted_label === 'RISIKO_SEDANG'
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                        }`}
                      >
                        {p.predicted_label.replace('_', ' ')}
                      </span>
                      <div className="font-mono text-[11px] tabular-nums text-slate-500">
                        Skor Risiko: {p.risk_score}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-600" />
                <h4 className="text-sm font-semibold text-slate-900">
                  Forecasting Tren SKS Tertinggal (Regresi Linear)
                </h4>
              </div>
            </div>
            {!workload_forecasting.sks_trend.sufficient ? (
              <p className="py-8 text-center text-xs text-slate-500">
                {workload_forecasting.sks_trend.direction}
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Arah tren: <strong>{workload_forecasting.sks_trend.direction}</strong> · Proyeksi
                  akumulasi berikutnya:{' '}
                  <strong className="font-mono text-blue-700">
                    {workload_forecasting.sks_trend.projected_next_sks} SKS
                  </strong>
                </p>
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
                        name="Akumulasi SKS Tertinggal"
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

        {/* Course Target Risk Forecast + Training Logs */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">
              Identifikasi Risiko Target 17 Pertemuan
            </h4>
            <div className="divide-y divide-slate-100 text-xs">
              {workload_forecasting.course_risks.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">
                      {c.nama_mk} ({c.nama_kelas})
                    </p>
                    <p className="text-slate-500">
                      {c.terlaksana}/{c.target_pertemuan} pertemuan · Sisa beban: {c.sisa_sks} SKS
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      c.risk_status === 'BERISIKO'
                        ? 'text-red-600'
                        : c.risk_status === 'PERLU_PENGGANTI'
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {c.risk_status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h4 className="mb-3 text-sm font-semibold text-slate-900">
              Riwayat Pelatihan Model (Training Logs)
            </h4>
            {training_logs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Belum ada riwayat training model.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2">Versi</th>
                      <th className="py-2">Sampel</th>
                      <th className="py-2">Akurasi</th>
                      <th className="py-2">Loss</th>
                      <th className="py-2">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {training_logs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 font-mono font-medium text-slate-900">
                          {log.model_version}
                        </td>
                        <td className="py-2 font-mono tabular-nums">{log.sample_count}</td>
                        <td className="py-2 font-mono tabular-nums text-blue-700">
                          {log.accuracy}%
                        </td>
                        <td className="py-2 font-mono tabular-nums">{log.loss}</td>
                        <td className="py-2 font-mono text-slate-500">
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
  );
}
