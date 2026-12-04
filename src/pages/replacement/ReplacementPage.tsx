import React, { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Cpu,
  CalendarDays,
  ClipboardList,
  Clock,
  MapPin,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../../services/api';
import { ConfirmModal } from '../../components/ConfirmModal';
import { Pagination } from '../../components/Pagination';

interface CourseBurden {
  mata_kuliah_id: number;
  kode_mk: string;
  nama_mk: string;
  sks_mk: number;
  dosen_id: number;
  dosen_nama: string;
  dosen_gelar: string;
  kelas_id: number;
  nama_kelas: string;
  total_tertinggal: number;
  total_terjadwal: number;
  total_terlaksana: number;
  sisa_belum_dijadwalkan: number;
  sisa_harus_diganti: number;
}

interface JadwalPengganti {
  id: number;
  mata_kuliah_id: number;
  tanggal_rencana: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  sks_diganti: number;
  jumlah_pertemuan_dipenuhi: number;
  status_pengganti: 'TERJADWAL' | 'TERLAKSANA' | 'TIDAK_HADIR' | 'DIBATALKAN';
  nama_mk: string;
  kode_mk: string;
  dosen_nama: string;
  dosen_gelar: string;
  nama_kelas: string;
  kode_ruangan: string;
  catatan: string;
}

interface QSlotRecommendation {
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

function Chip({ children, mono }: { children: React.ReactNode; mono?: boolean }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 sm:text-[11px]">
      <span className={mono ? 'font-mono tabular-nums' : ''}>{children}</span>
    </span>
  );
}

function statusTone(status: JadwalPengganti['status_pengganti']) {
  switch (status) {
    case 'TERLAKSANA':
      return { bg: 'bg-emerald-50', text: 'text-emerald-700', accent: 'bg-emerald-500' };
    case 'TERJADWAL':
      return { bg: 'bg-amber-50', text: 'text-amber-700', accent: 'bg-amber-500' };
    default:
      return { bg: 'bg-red-50', text: 'text-red-700', accent: 'bg-red-500' };
  }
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

export function ReplacementPage() {
  const [summary, setSummary] = useState({
    total_sks_tertinggal: 0,
    total_sks_terjadwal: 0,
    total_sks_terlaksana: 0,
    sisa_sks_harus_diganti: 0,
    sisa_sks_belum_dijadwalkan: 0,
  });
  const [courseBurdens, setCourseBurdens] = useState<CourseBurden[]>([]);
  const [jadwalList, setJadwalList] = useState<JadwalPengganti[]>([]);
  const [ruanganList, setRuanganList] = useState<
    Array<{ id: number; kode_ruangan: string; nama_ruangan: string; status_ruangan: string }>
  >([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    mata_kuliah_id: '',
    ruangan_id: '',
    tanggal_rencana: dayjs().add(1, 'day').format('YYYY-MM-DD'),
    jam_mulai: '13:00',
    jam_selesai: '14:30',
    sks_diganti: 2,
    jumlah_pertemuan_dipenuhi: 1,
    catatan: '',
  });
  const [manualError, setManualError] = useState('');
  const [saving, setSaving] = useState(false);

  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiCourse, setAiCourse] = useState<CourseBurden | null>(null);
  const [aiSks, setAiSks] = useState(2);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRecs, setAiRecs] = useState<QSlotRecommendation[]>([]);
  const [aiMeta, setAiMeta] = useState<{
    episodes: number;
    states_explored: number;
    valid_candidates_count: number;
  } | null>(null);

  const [confirmAction, setConfirmAction] = useState<{
    jp: JadwalPengganti;
    status: 'TERLAKSANA' | 'TIDAK_HADIR' | 'DIBATALKAN';
  } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const [page, setPage] = useState(1);
  const pageSize = 8;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [repRes, ruRes] = await Promise.all([
        api.get<{
          summary: typeof summary;
          course_burdens: CourseBurden[];
          jadwal_pengganti: JadwalPengganti[];
        }>('/academic/replacements'),
        api.get<{
          data: Array<{
            id: number;
            kode_ruangan: string;
            nama_ruangan: string;
            status_ruangan: string;
          }>;
        }>('/master/ruangan'),
      ]);
      setSummary(repRes.data.summary);
      setCourseBurdens(repRes.data.course_burdens);
      setJadwalList(repRes.data.jadwal_pengganti);
      setRuanganList(ruRes.data.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data pengganti.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openManualModal = (course?: CourseBurden) => {
    const target = course || courseBurdens.find((c) => c.sisa_belum_dijadwalkan > 0);
    const maxAllowed = target ? Math.min(4, target.sisa_belum_dijadwalkan) : 2;
    setManualError('');
    setManualForm({
      mata_kuliah_id: target ? String(target.mata_kuliah_id) : '',
      ruangan_id: String(ruanganList.find((r) => r.status_ruangan === 'TERSEDIA')?.id || ''),
      tanggal_rencana: dayjs().add(1, 'day').format('YYYY-MM-DD'),
      jam_mulai: '13:00',
      jam_selesai: '14:30',
      sks_diganti: Math.max(1, maxAllowed),
      jumlah_pertemuan_dipenuhi: 1,
      catatan: '',
    });
    setManualModalOpen(true);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setManualError('');
    setSuccessMsg('');
    try {
      await api.post('/academic/replacements', manualForm);
      setManualModalOpen(false);
      setSuccessMsg('Jadwal pengganti berhasil dijadwalkan (status TERJADWAL).');
      await loadData();
    } catch (err: unknown) {
      setManualError(err instanceof Error ? err.message : 'Gagal menjadwalkan pengganti.');
    } finally {
      setSaving(false);
    }
  };

  const openSmartReschedule = async (course: CourseBurden) => {
    const sks = Math.min(4, Math.max(1, course.sisa_belum_dijadwalkan));
    setAiCourse(course);
    setAiSks(sks);
    setAiRecs([]);
    setAiMeta(null);
    setAiModalOpen(true);
    await fetchRecommendations(course.mata_kuliah_id, sks);
  };

  const fetchRecommendations = async (mkId: number, sks: number) => {
    setAiLoading(true);
    setError('');
    try {
      const res = await api.post<{
        recommendations: QSlotRecommendation[];
        q_learning_meta: {
          episodes: number;
          states_explored: number;
          valid_candidates_count: number;
        };
      }>('/ai/reschedule/recommend', {
        mata_kuliah_id: mkId,
        sks_diganti: sks,
      });
      setAiRecs(res.data.recommendations);
      setAiMeta(res.data.q_learning_meta);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menghasilkan rekomendasi Q-Learning.');
    } finally {
      setAiLoading(false);
    }
  };

  const approveRecommendation = async (slot: QSlotRecommendation) => {
    if (!aiCourse) return;
    setSaving(true);
    setError('');
    try {
      await api.post('/academic/replacements', {
        mata_kuliah_id: aiCourse.mata_kuliah_id,
        ruangan_id: slot.ruangan_id,
        tanggal_rencana: slot.tanggal_rencana,
        jam_mulai: slot.jam_mulai,
        jam_selesai: slot.jam_selesai,
        sks_diganti: slot.sks_diganti,
        jumlah_pertemuan_dipenuhi: 1,
        catatan: `Disetujui dari Smart Rescheduler Q-Learning (Q=${slot.q_value})`,
      });
      setAiModalOpen(false);
      setSuccessMsg('Rekomendasi Q-Learning disetujui dan dijadwalkan.');
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyetujui jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmExecution = async () => {
    if (!confirmAction) return;
    setConfirming(true);
    setError('');
    try {
      await api.post(`/academic/replacements/${confirmAction.jp.id}/confirm`, {
        status_pengganti: confirmAction.status,
      });
      setConfirmAction(null);
      setSuccessMsg(`Jadwal pengganti diperbarui menjadi ${confirmAction.status}.`);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
      setConfirmAction(null);
    } finally {
      setConfirming(false);
    }
  };

  const completionPct =
    summary.total_sks_tertinggal > 0
      ? Math.round((summary.total_sks_terlaksana / summary.total_sks_tertinggal) * 100)
      : 100;

  const pagedJadwal = jadwalList.slice((page - 1) * pageSize, page * pageSize);

  const summaryCards = [
    {
      label: 'SKS Tertinggal',
      value: summary.total_sks_tertinggal,
      tone: 'red' as const,
      Icon: AlertCircle,
    },
    {
      label: 'Sudah Dijadwalkan',
      value: summary.total_sks_terjadwal,
      tone: 'amber' as const,
      Icon: CalendarClock,
    },
    {
      label: 'Sudah Terlaksana',
      value: summary.total_sks_terlaksana,
      tone: 'emerald' as const,
      Icon: CheckCircle2,
    },
    {
      label: 'Sisa Harus Diganti',
      value: summary.sisa_sks_harus_diganti,
      tone: 'blue' as const,
      Icon: Target,
    },
  ];

  const toneMap = {
    red: { iconBg: 'bg-red-50', iconColor: 'text-red-600', value: 'text-red-600' },
    amber: { iconBg: 'bg-amber-50', iconColor: 'text-amber-600', value: 'text-amber-600' },
    emerald: {
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      value: 'text-emerald-600',
    },
    blue: { iconBg: 'bg-blue-50', iconColor: 'text-blue-600', value: 'text-blue-600' },
  };

  return (
    <div className="space-y-6">
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Jadwal Pengganti</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola beban SKS tertinggal dengan Smart Rescheduling (Q-Learning).
          </p>
        </div>
        {summary.sisa_sks_belum_dijadwalkan > 0 && (
          <button
            type="button"
            onClick={() => openManualModal()}
            className="inline-flex items-center gap-1.5 self-start rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Jadwalkan Manual
          </button>
        )}
      </div>

      {/* ── Feedback Alerts ─────────────────────────────────────────── */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ── Summary Cards + Completion Progress ─────────────────────── */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {summaryCards.map(({ label, value, tone, Icon }) => {
            const t = toneMap[tone];
            return (
              <div
                key={label}
                className="rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-medium text-slate-500 sm:text-xs">{label}</p>
                  <div className={`shrink-0 rounded-md p-1.5 ${t.iconBg}`}>
                    <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${t.iconColor}`} />
                  </div>
                </div>
                <p
                  className={`mt-2 font-mono text-xl font-bold tabular-nums sm:text-2xl ${t.value}`}
                >
                  {value}
                  <span className="ml-1 text-xs font-normal text-slate-400">SKS</span>
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-xs">
            <span className="font-medium text-slate-700">
              Penyelesaian Beban SKS Pengganti
              <span className="ml-1 hidden font-normal text-slate-400 sm:inline">
                · Maks. 4 SKS per jadwal
              </span>
            </span>
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {completionPct}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${Math.min(100, completionPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Course Burden Section ───────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
              <ClipboardList className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Beban SKS per Mata Kuliah</h2>
              <p className="text-[11px] text-slate-500">
                Beban &gt;4 SKS wajib dipecah (mis. 6 SKS = 4 + 2)
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Memuat beban SKS...</div>
        ) : courseBurdens.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Tidak ada beban tertinggal"
            description="Semua dosen hadir sesuai jadwal. Tidak ada SKS yang perlu diganti."
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Mata Kuliah</th>
                    <th className="px-4 py-3">Dosen</th>
                    <th className="px-4 py-3 text-right">Tertinggal</th>
                    <th className="px-4 py-3 text-right">Dijadwalkan</th>
                    <th className="px-4 py-3 text-right">Terlaksana</th>
                    <th className="px-4 py-3 text-right">Belum</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {courseBurdens.map((c) => (
                    <tr key={c.mata_kuliah_id} className="transition-colors hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{c.nama_mk}</div>
                        <div className="text-[11px] text-slate-500">
                          {c.kode_mk} · Kelas {c.nama_kelas}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {c.dosen_nama}
                        {c.dosen_gelar ? `, ${c.dosen_gelar}` : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-red-600">
                        {c.total_tertinggal}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-600">
                        {c.total_terjadwal}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-600">
                        {c.total_terlaksana}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {c.sisa_belum_dijadwalkan}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {c.sisa_belum_dijadwalkan > 0 ? (
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openSmartReschedule(c)}
                              className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Q-Learning
                            </button>
                            <button
                              type="button"
                              onClick={() => openManualModal(c)}
                              className="rounded-md border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Manual
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-emerald-600">
                            Terjadwal penuh
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile/tablet cards */}
            <div className="space-y-2 p-3 lg:hidden">
              {courseBurdens.map((c) => (
                <div
                  key={c.mata_kuliah_id}
                  className="rounded-lg border border-slate-200 bg-white p-3"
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
                        {c.dosen_gelar ? `, ${c.dosen_gelar}` : ''} · Kls {c.nama_kelas}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-lg font-bold tabular-nums text-slate-900">
                        {c.sisa_belum_dijadwalkan}
                      </p>
                      <p className="text-[9px] font-medium text-slate-500">SKS belum</p>
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-md bg-red-50 px-1.5 py-1.5">
                      <p className="font-mono text-sm font-semibold tabular-nums text-red-700">
                        {c.total_tertinggal}
                      </p>
                      <p className="text-[9px] font-medium text-red-700/70">Tertinggal</p>
                    </div>
                    <div className="rounded-md bg-amber-50 px-1.5 py-1.5">
                      <p className="font-mono text-sm font-semibold tabular-nums text-amber-700">
                        {c.total_terjadwal}
                      </p>
                      <p className="text-[9px] font-medium text-amber-700/70">Terjadwal</p>
                    </div>
                    <div className="rounded-md bg-emerald-50 px-1.5 py-1.5">
                      <p className="font-mono text-sm font-semibold tabular-nums text-emerald-700">
                        {c.total_terlaksana}
                      </p>
                      <p className="text-[9px] font-medium text-emerald-700/70">Terlaksana</p>
                    </div>
                  </div>

                  {c.sisa_belum_dijadwalkan > 0 && (
                    <div className="mt-2.5 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                      <button
                        type="button"
                        onClick={() => openSmartReschedule(c)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100 sm:flex-none"
                      >
                        <Sparkles className="h-3 w-3" />
                        Q-Learning
                      </button>
                      <button
                        type="button"
                        onClick={() => openManualModal(c)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Manual
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Replacement History Section ─────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 rounded-lg bg-slate-100 p-1.5">
              <CalendarDays className="h-4 w-4 text-slate-500" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Riwayat Jadwal Pengganti</h2>
              <p className="text-[11px] text-slate-500">{jadwalList.length} jadwal tercatat</p>
            </div>
          </div>
        </div>

        {pagedJadwal.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="Belum ada jadwal pengganti"
            description="Jadwal pengganti akan muncul setelah dijadwalkan lewat Smart Rescheduling atau manual."
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Tanggal & Waktu</th>
                    <th className="px-4 py-3">Mata Kuliah</th>
                    <th className="px-4 py-3">Dosen & Kelas</th>
                    <th className="px-4 py-3">Ruang</th>
                    <th className="px-4 py-3 text-right">SKS</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Konfirmasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {pagedJadwal.map((jp) => {
                    const tone = statusTone(jp.status_pengganti);
                    return (
                      <tr key={jp.id} className="transition-colors hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-mono font-medium tabular-nums text-slate-900">
                            {jp.tanggal_rencana}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {jp.hari} {jp.jam_mulai}–{jp.jam_selesai}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{jp.nama_mk}</div>
                          <div className="text-[11px] text-slate-500">
                            Memenuhi {jp.jumlah_pertemuan_dipenuhi} pertemuan
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <div className="truncate">{jp.dosen_nama}</div>
                          <div className="text-[11px] text-slate-400">Kelas {jp.nama_kelas}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700">{jp.kode_ruangan}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {jp.sks_diganti}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${tone.bg} ${tone.text}`}
                          >
                            {jp.status_pengganti}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {jp.status_pengganti === 'TERJADWAL' ? (
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ jp, status: 'TERLAKSANA' })}
                                className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Terlaksana
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ jp, status: 'TIDAK_HADIR' })}
                                className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                              >
                                <XCircle className="h-3 w-3" />
                                Batal
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">Selesai</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile/tablet cards */}
            <div className="space-y-2 p-3 lg:hidden">
              {pagedJadwal.map((jp) => {
                const tone = statusTone(jp.status_pengganti);
                return (
                  <div
                    key={jp.id}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                  >
                    <div className={`h-0.5 w-full ${tone.accent}`} />
                    <div className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${tone.bg} ${tone.text}`}
                            >
                              {jp.status_pengganti}
                            </span>
                            <h3 className="min-w-0 truncate text-[13px] font-semibold leading-tight text-slate-900">
                              {jp.nama_mk}
                            </h3>
                          </div>
                          <p className="mt-1 truncate text-[11px] text-slate-500">
                            {jp.dosen_nama} · Kls {jp.nama_kelas}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-mono text-lg font-bold tabular-nums text-slate-900">
                            {jp.sks_diganti}
                          </p>
                          <p className="text-[9px] font-medium text-slate-500">SKS</p>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        <Chip mono>{jp.tanggal_rencana}</Chip>
                        <Chip mono>
                          {jp.jam_mulai}–{jp.jam_selesai}
                        </Chip>
                        <Chip>R.{jp.kode_ruangan}</Chip>
                        <Chip>{jp.jumlah_pertemuan_dipenuhi} pertemuan</Chip>
                      </div>

                      {jp.status_pengganti === 'TERJADWAL' && (
                        <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-100 pt-2.5">
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ jp, status: 'TERLAKSANA' })}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Terlaksana
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ jp, status: 'TIDAK_HADIR' })}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                          >
                            <XCircle className="h-3 w-3" />
                            Batal
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
        <Pagination
          page={page}
          pageSize={pageSize}
          total={jadwalList.length}
          onPageChange={setPage}
        />
      </div>

      {/* ── Manual Replacement Modal ────────────────────────────────── */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-blue-50 p-1.5">
                  <Plus className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Buat Jadwal Pengganti</h3>
                  <p className="text-[11px] text-slate-500">Maksimal 4 SKS per jadwal</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleManualSubmit} className="space-y-3.5 px-5 py-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mata Kuliah dengan Beban Tertinggal <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={manualForm.mata_kuliah_id}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, mata_kuliah_id: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Pilih Mata Kuliah</option>
                  {courseBurdens
                    .filter((c) => c.sisa_belum_dijadwalkan > 0)
                    .map((c) => (
                      <option key={c.mata_kuliah_id} value={c.mata_kuliah_id}>
                        {c.nama_mk} — Sisa {c.sisa_belum_dijadwalkan} SKS
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tanggal <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={manualForm.tanggal_rencana}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, tanggal_rencana: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Ruangan <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={manualForm.ruangan_id}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, ruangan_id: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {ruanganList
                      .filter((r) => r.status_ruangan === 'TERSEDIA')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.kode_ruangan} — {r.nama_ruangan}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Jam Mulai <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={manualForm.jam_mulai}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, jam_mulai: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Jam Selesai <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={manualForm.jam_selesai}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, jam_selesai: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    SKS Diganti (1–4)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={4}
                    required
                    value={manualForm.sks_diganti}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, sks_diganti: Number(e.target.value) })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Pertemuan Dipenuhi
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={4}
                    required
                    value={manualForm.jumlah_pertemuan_dipenuhi}
                    onChange={(e) =>
                      setManualForm({
                        ...manualForm,
                        jumlah_pertemuan_dipenuhi: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              {manualError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {manualError}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(false)}
                  className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Q-Learning Smart Rescheduling Modal ─────────────────────── */}
      {aiModalOpen && aiCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-blue-50 p-1.5">
                  <Cpu className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Smart Rescheduling Q-Learning
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {aiCourse.nama_mk} · Sisa {aiCourse.sisa_belum_dijadwalkan} SKS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <label className="font-medium text-slate-700">Alokasi SKS:</label>
                  <select
                    value={aiSks}
                    onChange={(e) => {
                      const nextSks = Number(e.target.value);
                      setAiSks(nextSks);
                      fetchRecommendations(aiCourse.mata_kuliah_id, nextSks);
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs focus:border-blue-600 focus:outline-none"
                  >
                    {[1, 2, 3, 4]
                      .filter((v) => v <= aiCourse.sisa_belum_dijadwalkan)
                      .map((v) => (
                        <option key={v} value={v}>
                          {v} SKS
                        </option>
                      ))}
                  </select>
                </div>
                {aiMeta && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-500">
                    {aiMeta.episodes} episode · {aiMeta.states_explored} state ·{' '}
                    {aiMeta.valid_candidates_count} slot bebas
                  </span>
                )}
              </div>

              {aiLoading ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Menjalankan optimasi constraint dan Q-Learning...
                </div>
              ) : aiRecs.length === 0 ? (
                <EmptyState
                  icon={CalendarClock}
                  title="Tidak ada slot bebas bentrok"
                  description="Coba ubah alokasi SKS atau atur jadwal secara manual."
                  compact
                />
              ) : (
                <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {aiRecs.map((slot, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-blue-300 hover:bg-slate-50/40"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                              Rekomendasi #{i + 1}
                            </span>
                            <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                              {slot.hari}, {slot.tanggal_rencana}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            <Chip mono>
                              {slot.jam_mulai}–{slot.jam_selesai}
                            </Chip>
                            <Chip>R.{slot.kode_ruangan}</Chip>
                            <Chip>{slot.sks_diganti} SKS</Chip>
                          </div>
                          <p className="mt-2 text-[11px] text-slate-600">
                            {slot.reasons.join(' · ')}
                          </p>
                          <p className="mt-1 font-mono text-[10px] text-slate-500">
                            Q={slot.q_value} · Reward={slot.reward_score} · Konflik terverifikasi
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => approveRecommendation(slot)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          Setujui
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.status === 'TERLAKSANA'
            ? 'Konfirmasi Jadwal Pengganti Terlaksana'
            : 'Batalkan / Catat Dosen Absen'
        }
        message={
          confirmAction?.status === 'TERLAKSANA'
            ? `SKS tertinggal untuk ${confirmAction.jp.nama_mk} akan dikurangi sebesar ${confirmAction.jp.sks_diganti} SKS setelah jadwal pengganti dikonfirmasi terlaksana.`
            : `Jadwal pengganti dibatalkan atau dosen kembali tidak hadir. Beban ${confirmAction?.jp.sks_diganti} SKS akan dikembalikan ke daftar belum dijadwalkan.`
        }
        danger={confirmAction?.status !== 'TERLAKSANA'}
        loading={confirming}
        onConfirm={handleConfirmExecution}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}