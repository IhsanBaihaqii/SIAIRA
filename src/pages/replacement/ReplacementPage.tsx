import React, { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  CheckCircle2,
  Cpu,
  Plus,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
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

export function ReplacementPage() {
  const { canWrite } = useAuth();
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

  // Manual Creation Modal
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

  // Q-Learning Smart Rescheduling Modal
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

  // Confirmation modal for executing replacement schedule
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
          data: Array<{ id: number; kode_ruangan: string; nama_ruangan: string; status_ruangan: string }>;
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

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          {successMsg}
        </div>
      )}

      {/* SKS Summary Cards + Progress Bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Total SKS Tertinggal</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-600">
              {summary.total_sks_tertinggal} SKS
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Sudah Dijadwalkan</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600">
              {summary.total_sks_terjadwal} SKS
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Sudah Terlaksana</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600">
              {summary.total_sks_terlaksana} SKS
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Sisa SKS Harus Diganti</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-600">
              {summary.sisa_sks_harus_diganti} SKS
            </p>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">
              Penyelesaian Beban SKS Pengganti (Maks. 4 SKS per Jadwal Pengganti)
            </span>
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {completionPct}%
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{ width: `${Math.min(100, completionPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Course Debt Table + Q-Learning Action */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Beban SKS Tertinggal per Mata Kuliah
            </h2>
            <p className="text-xs text-slate-500">
              Jika beban 6 SKS, wajib dipecah menjadi 4 SKS + 2 SKS.
            </p>
          </div>
          {canWrite && summary.sisa_sks_belum_dijadwalkan > 0 && (
            <button
              type="button"
              onClick={() => openManualModal()}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Jadwalkan Manual</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Mata Kuliah</th>
                <th className="px-4 py-3">Dosen</th>
                <th className="px-4 py-3">Tertinggal</th>
                <th className="px-4 py-3">Dijadwalkan</th>
                <th className="px-4 py-3">Terlaksana</th>
                <th className="px-4 py-3">Belum Dijadwalkan</th>
                {canWrite && <th className="px-4 py-3 text-right">Smart Rescheduling</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Memuat data beban SKS...
                  </td>
                </tr>
              ) : courseBurdens.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada beban SKS tertinggal. Semua dosen hadir sesuai jadwal.
                  </td>
                </tr>
              ) : (
                courseBurdens.map((c) => (
                  <tr key={c.mata_kuliah_id} className="hover:bg-slate-50">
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
                    <td className="px-4 py-3 font-mono tabular-nums text-red-600">
                      {c.total_tertinggal} SKS
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-amber-600">
                      {c.total_terjadwal} SKS
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-emerald-600">
                      {c.total_terlaksana} SKS
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-slate-900">
                      {c.sisa_belum_dijadwalkan} SKS
                    </td>
                    {canWrite && (
                      <td className="px-4 py-3 text-right">
                        {c.sisa_belum_dijadwalkan > 0 ? (
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openSmartReschedule(c)}
                              className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>Rekomendasi Q-Learning</span>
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
                          <span className="text-emerald-600">Terjadwal penuh</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Replacement Schedule History */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Riwayat Jadwal Pengganti</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Tanggal & Waktu</th>
                <th className="px-4 py-3">Mata Kuliah</th>
                <th className="px-4 py-3">Dosen & Kelas</th>
                <th className="px-4 py-3">Ruang</th>
                <th className="px-4 py-3">SKS Diganti</th>
                <th className="px-4 py-3">Status</th>
                {canWrite && <th className="px-4 py-3 text-right">Konfirmasi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pagedJadwal.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Belum ada jadwal pengganti yang dijadwalkan.
                  </td>
                </tr>
              ) : (
                pagedJadwal.map((jp) => (
                  <tr key={jp.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                      <div>{jp.tanggal_rencana}</div>
                      <div className="text-[11px] text-slate-400">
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
                      {jp.dosen_nama} · {jp.nama_kelas}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">{jp.kode_ruangan}</td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-slate-900">
                      {jp.sks_diganti} SKS
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-medium ${
                          jp.status_pengganti === 'TERLAKSANA'
                            ? 'text-emerald-600'
                            : jp.status_pengganti === 'TERJADWAL'
                              ? 'text-amber-600'
                              : 'text-red-600'
                        }`}
                      >
                        {jp.status_pengganti}
                      </span>
                    </td>
                    {canWrite && (
                      <td className="px-4 py-3 text-right">
                        {jp.status_pengganti === 'TERJADWAL' ? (
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ jp, status: 'TERLAKSANA' })}
                              className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Terlaksana</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ jp, status: 'TIDAK_HADIR' })}
                              className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                            >
                              <XCircle className="h-3 w-3" />
                              <span>Batal/Absen</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">Selesai dicatat</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={jadwalList.length} onPageChange={setPage} />
      </div>

      {/* Manual Replacement Modal */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                Buat Jadwal Pengganti (Maks. 4 SKS)
              </h3>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleManualSubmit} className="space-y-3.5 px-5 py-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mata Kuliah dengan Beban Tertinggal
                </label>
                <select
                  required
                  value={manualForm.mata_kuliah_id}
                  onChange={(e) => setManualForm({ ...manualForm, mata_kuliah_id: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Pilih Mata Kuliah</option>
                  {courseBurdens
                    .filter((c) => c.sisa_belum_dijadwalkan > 0)
                    .map((c) => (
                      <option key={c.mata_kuliah_id} value={c.mata_kuliah_id}>
                        {c.nama_mk} — Sisa belum terjadwal: {c.sisa_belum_dijadwalkan} SKS
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tanggal Pengganti
                  </label>
                  <input
                    type="date"
                    required
                    value={manualForm.tanggal_rencana}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, tanggal_rencana: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Ruangan</label>
                  <select
                    required
                    value={manualForm.ruangan_id}
                    onChange={(e) => setManualForm({ ...manualForm, ruangan_id: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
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
                  <label className="mb-1 block text-xs font-medium text-slate-700">Jam Mulai</label>
                  <input
                    type="time"
                    required
                    value={manualForm.jam_mulai}
                    onChange={(e) => setManualForm({ ...manualForm, jam_mulai: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Jam Selesai</label>
                  <input
                    type="time"
                    required
                    value={manualForm.jam_selesai}
                    onChange={(e) => setManualForm({ ...manualForm, jam_selesai: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    SKS Diganti (1–4 SKS)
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
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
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
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              {manualError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {manualError}
                </div>
              )}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(false)}
                  className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Jadwal Pengganti'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Q-Learning Smart Rescheduling Modal */}
      {aiModalOpen && aiCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Cpu className="h-5 w-5 text-blue-600" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Smart Rescheduling (Constraint Solver + Q-Learning)
                  </h3>
                  <p className="text-xs text-slate-500">
                    {aiCourse.nama_mk} · Sisa belum dijadwalkan: {aiCourse.sisa_belum_dijadwalkan}{' '}
                    SKS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <label className="font-medium text-slate-700">Alokasi SKS (Maks 4):</label>
                  <select
                    value={aiSks}
                    onChange={(e) => {
                      const nextSks = Number(e.target.value);
                      setAiSks(nextSks);
                      fetchRecommendations(aiCourse.mata_kuliah_id, nextSks);
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-mono"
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
                  <span className="font-mono text-[11px] text-slate-500">
                    {aiMeta.episodes} Episode · {aiMeta.states_explored} State ·{' '}
                    {aiMeta.valid_candidates_count} Slot Bebas Bentrok
                  </span>
                )}
              </div>

              {aiLoading ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Menjalankan optimasi constraint dan Q-Learning...
                </div>
              ) : aiRecs.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Tidak ditemukan slot bebas bentrok untuk konfigurasi SKS ini.
                </div>
              ) : (
                <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {aiRecs.map((slot, i) => (
                    <div
                      key={i}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-3.5 hover:border-blue-300"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                          <span className="font-mono tabular-nums">
                            {slot.hari}, {slot.tanggal_rencana}
                          </span>
                          <span>·</span>
                          <span className="font-mono tabular-nums text-blue-700">
                            {slot.jam_mulai}–{slot.jam_selesai}
                          </span>
                          <span>·</span>
                          <span>Ruang {slot.kode_ruangan}</span>
                        </div>
                        <p className="text-[11px] text-slate-600">{slot.reasons.join(' · ')}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          Q-Value: {slot.q_value} · Reward: {slot.reward_score} · Validasi
                          Konflik: Terverifikasi
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => approveRecommendation(slot)}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        Setujui & Jadwalkan
                      </button>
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
            : 'Batalkan / Catat Dosen Absen pada Pengganti'
        }
        message={
          confirmAction?.status === 'TERLAKSANA'
            ? `SKS tertinggal untuk ${confirmAction.jp.nama_mk} akan dikurangi sebesar ${confirmAction.jp.sks_diganti} SKS setelah jadwal pengganti dikonfirmasi terlaksana.`
            : `Jadwal pengganti dibatalkan atau dosen kembali tidak hadir. Beban ${confirmAction?.jp.sks_diganti} SKS akan dikembalikan ke daftar belum dijadwalkan agar tetap tercatat.`
        }
        danger={confirmAction?.status !== 'TERLAKSANA'}
        loading={confirming}
        onConfirm={handleConfirmExecution}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
