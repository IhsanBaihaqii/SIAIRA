import React, { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  History,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { Pagination } from '../../components/Pagination';

interface RosterOption {
  id: number;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  sks: number;
  jenis_jadwal: string;
  nama_mk: string;
  dosen_nama: string;
  dosen_gelar: string;
  nama_kelas: string;
  kode_ruangan: string;
}

interface AttendanceRecord {
  id: number;
  roster_id: number;
  tanggal: string;
  status_kehadiran: 'MENUNGGU_KONFIRMASI' | 'HADIR' | 'TIDAK_HADIR' | 'DIBATALKAN';
  waktu_konfirmasi: string | null;
  dikonfirmasi_oleh: string | null;
  catatan: string;
  riwayat_json: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  sks: number;
  jenis_jadwal: string;
  nama_mk: string;
  dosen_nama: string;
  dosen_gelar: string;
  nama_kelas: string;
}

interface PendingItem {
  absensi_id: number | null;
  roster_id: number;
  tanggal: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  sks: number;
  nama_mk: string;
  dosen_nama: string;
  dosen_gelar: string;
  nama_kelas: string;
  kode_ruangan: string;
}

export function AttendancePage() {
  const { canWrite } = useAuth();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [rosters, setRosters] = useState<RosterOption[]>([]);

  const [selectedRosterId, setSelectedRosterId] = useState('');
  const [tanggal, setTanggal] = useState(() => dayjs().format('YYYY-MM-DD'));
  const [statusInput, setStatusInput] = useState<'HADIR' | 'TIDAK_HADIR' | 'DIBATALKAN' | 'MENUNGGU_KONFIRMASI'>('HADIR');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [filterStatus, setFilterStatus] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [historyModal, setHistoryModal] = useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [attRes, rosRes] = await Promise.all([
        api.get<{ data: AttendanceRecord[]; pending: PendingItem[] }>('/academic/attendance', {
          params: { status: filterStatus },
        }),
        api.get<{ data: RosterOption[] }>('/roster'),
      ]);
      setRecords(attRes.data.data);
      setPending(attRes.data.pending);
      setRosters(rosRes.data.data);
      if (!selectedRosterId && rosRes.data.data.length > 0) {
        setSelectedRosterId(String(rosRes.data.data[0].id));
      }
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal memuat data kehadiran.',
      });
    } finally {
      setLoading(false);
    }
  }, [filterStatus, selectedRosterId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const confirmAttendance = async (
    rosterId: number,
    dateStr: string,
    status: 'HADIR' | 'TIDAK_HADIR' | 'DIBATALKAN' | 'MENUNGGU_KONFIRMASI',
    noteText = ''
  ) => {
    setSubmitting(true);
    setFeedback(null);
    try {
      await api.post('/academic/attendance/confirm', {
        roster_id: rosterId,
        tanggal: dateStr,
        status_kehadiran: status,
        catatan: noteText,
      });
      setFeedback({
        type: 'ok',
        msg:
          status === 'TIDAK_HADIR'
            ? 'Ketidakhadiran dicatat dan beban SKS pengganti otomatis dibuat.'
            : 'Status kehadiran dosen berhasil diperbarui.',
      });
      setCatatan('');
      await loadData();
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal mengonfirmasi kehadiran.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRosterId) return;
    await confirmAttendance(Number(selectedRosterId), tanggal, statusInput, catatan);
  };

  const pagedRecords = records.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Pending Confirmation Queue + Record Form */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="mb-1 text-sm font-semibold text-slate-900">
            Pencatatan Kehadiran Dosen
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Konfirmasi kehadiran terhubung langsung ke pertemuan dan perhitungan beban SKS tertinggal.
          </p>

          <form onSubmit={handleManualSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Jadwal Roster</label>
              <select
                required
                value={selectedRosterId}
                onChange={(e) => setSelectedRosterId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
              >
                <option value="">Pilih Jadwal</option>
                {rosters.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nama_mk} · {r.dosen_nama} · {r.hari} {r.jam_mulai} ({r.jenis_jadwal})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Tanggal Sesi</label>
                <input
                  type="date"
                  required
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Status</label>
                <select
                  value={statusInput}
                  onChange={(e) =>
                    setStatusInput(
                      e.target.value as
                        | 'HADIR'
                        | 'TIDAK_HADIR'
                        | 'DIBATALKAN'
                        | 'MENUNGGU_KONFIRMASI'
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="HADIR">Hadir</option>
                  <option value="TIDAK_HADIR">Tidak Hadir (Buat Beban SKS)</option>
                  <option value="DIBATALKAN">Dibatalkan</option>
                  <option value="MENUNGGU_KONFIRMASI">Menunggu Konfirmasi</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Catatan</label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Mis. Tugas luar kota / materi pertemuan ke-..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            {canWrite ? (
              <button
                type="submit"
                disabled={submitting || !selectedRosterId}
                className="w-full rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Konfirmasi Kehadiran'}
              </button>
            ) : (
              <p className="text-xs text-slate-400">
                Mode Viewer hanya dapat melihat catatan kehadiran.
              </p>
            )}
          </form>
        </div>

        {/* Pending Queue */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Daftar Pending Konfirmasi ({pending.length})
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              Tidak otomatis dianggap absen sebelum dikonfirmasi petugas
            </span>
          </div>

          {pending.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Seluruh jadwal yang telah berakhir sudah memiliki konfirmasi kehadiran.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pending.map((p, idx) => (
                <div
                  key={`${p.roster_id}-${p.tanggal}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {p.nama_mk} ({p.sks} SKS)
                    </p>
                    <p className="text-slate-500">
                      {p.dosen_nama}
                      {p.dosen_gelar ? `, ${p.dosen_gelar}` : ''} · Kelas {p.nama_kelas} ·{' '}
                      {p.tanggal} ({p.jam_mulai}–{p.jam_selesai})
                    </p>
                  </div>
                  {canWrite && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => confirmAttendance(p.roster_id, p.tanggal, 'HADIR')}
                        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Hadir</span>
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => confirmAttendance(p.roster_id, p.tanggal, 'TIDAK_HADIR')}
                        className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 font-medium text-red-700 hover:bg-red-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Tidak Hadir</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Attendance Log Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-900">Riwayat Kehadiran Dosen</h3>
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Semua Status</option>
            <option value="HADIR">Hadir</option>
            <option value="TIDAK_HADIR">Tidak Hadir</option>
            <option value="MENUNGGU_KONFIRMASI">Menunggu Konfirmasi</option>
            <option value="DIBATALKAN">Dibatalkan</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Mata Kuliah</th>
                <th className="px-4 py-3">Dosen</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Dikonfirmasi Oleh</th>
                <th className="px-4 py-3">Catatan</th>
                <th className="px-4 py-3 text-right">Riwayat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Memuat riwayat absensi...
                  </td>
                </tr>
              ) : pagedRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Belum ada catatan kehadiran dosen.
                  </td>
                </tr>
              ) : (
                pagedRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                      {rec.tanggal}
                      {rec.jam_mulai && (
                        <div className="text-[11px] text-slate-400">
                          {rec.hari} {rec.jam_mulai}–{rec.jam_selesai}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{rec.nama_mk}</div>
                      <div className="text-[11px] text-slate-500">
                        Kelas {rec.nama_kelas} · {rec.sks} SKS · {rec.jenis_jadwal}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {rec.dosen_nama}
                      {rec.dosen_gelar ? `, ${rec.dosen_gelar}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-medium ${
                          rec.status_kehadiran === 'HADIR'
                            ? 'text-emerald-600'
                            : rec.status_kehadiran === 'TIDAK_HADIR'
                              ? 'text-red-600'
                              : rec.status_kehadiran === 'MENUNGGU_KONFIRMASI'
                                ? 'text-amber-600'
                                : 'text-slate-500'
                        }`}
                      >
                        {rec.status_kehadiran.replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {rec.dikonfirmasi_oleh || '-'}
                      {rec.waktu_konfirmasi && (
                        <div className="font-mono text-[10px] text-slate-400">
                          {dayjs(rec.waktu_konfirmasi).format('DD/MM/YY HH:mm')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{rec.catatan || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setHistoryModal(rec)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <History className="h-3 w-3" />
                        <span>Log</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={records.length} onPageChange={setPage} />
      </div>

      {/* Audit Trail Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Riwayat Perubahan Status — {historyModal.nama_mk}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 space-y-3 overflow-y-auto px-5 py-4 text-xs">
              {(
                JSON.parse(historyModal.riwayat_json || '[]') as Array<{
                  timestamp: string;
                  from: string | null;
                  to: string;
                  by: string;
                  catatan: string;
                }>
              ).map((entry, i) => (
                <div key={i} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      {dayjs(entry.timestamp).format('DD MMM YYYY HH:mm:ss')}
                    </span>
                    <span>Oleh: {entry.by}</span>
                  </div>
                  <p className="mt-1 font-medium text-slate-900">
                    {entry.from ? `${entry.from} → ${entry.to}` : `Dicatat: ${entry.to}`}
                  </p>
                  {entry.catatan && <p className="mt-0.5 text-slate-600">{entry.catatan}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
