import React, { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Filter,
  History,
  Pencil,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../../services/api';
import { ConfirmModal } from '../../components/ConfirmModal';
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

function statusTone(status: AttendanceRecord['status_kehadiran']) {
  switch (status) {
    case 'HADIR':
      return { bg: 'bg-emerald-50', text: 'text-emerald-700', label: 'Hadir' };
    case 'TIDAK_HADIR':
      return { bg: 'bg-red-50', text: 'text-red-700', label: 'Tidak Hadir' };
    case 'MENUNGGU_KONFIRMASI':
      return { bg: 'bg-amber-50', text: 'text-amber-700', label: 'Menunggu' };
    default:
      return { bg: 'bg-slate-100', text: 'text-slate-600', label: 'Dibatalkan' };
  }
}

function Chip({ children, mono }: { children: React.ReactNode; mono?: boolean }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 sm:text-[11px]">
      <span className={mono ? 'font-mono tabular-nums' : ''}>{children}</span>
    </span>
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

export function AttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [rosters, setRosters] = useState<RosterOption[]>([]);

  const [selectedRosterId, setSelectedRosterId] = useState('');
  const [tanggal, setTanggal] = useState('');
  const [statusInput, setStatusInput] = useState<
    '' | 'HADIR' | 'TIDAK_HADIR' | 'DIBATALKAN' | 'MENUNGGU_KONFIRMASI'
  >('');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [filterStatus, setFilterStatus] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [historyModal, setHistoryModal] = useState<AttendanceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AttendanceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [attRes, rosRes] = await Promise.all([
        api.get<{ data: AttendanceRecord[]; pending: PendingItem[] }>(
          '/academic/attendance',
          { params: { status: filterStatus } }
        ),
        api.get<{ data: RosterOption[] }>('/roster'),
      ]);
      setRecords(attRes.data.data);
      setPending(attRes.data.pending);
      setRosters(rosRes.data.data);
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal memuat data kehadiran.',
      });
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const confirmAttendance = async (
    rosterId: number,
    dateStr: string,
    status: 'HADIR' | 'TIDAK_HADIR' | 'DIBATALKAN' | 'MENUNGGU_KONFIRMASI',
    noteText = '',
    resetManualForm = false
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
      if (resetManualForm) {
        setSelectedRosterId('');
        setTanggal('');
        setStatusInput('');
      }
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
    if (!selectedRosterId || !tanggal || !statusInput) {
      const missing: string[] = [];
      if (!selectedRosterId) missing.push('Jadwal Roster');
      if (!tanggal) missing.push('Tanggal Sesi');
      if (!statusInput) missing.push('Status Kehadiran');
      setFeedback({
        type: 'err',
        msg: `Pilih field wajib berikut terlebih dahulu: ${missing.join(', ')}.`,
      });
      return;
    }
    await confirmAttendance(Number(selectedRosterId), tanggal, statusInput, catatan, true);
  };

  const handleEditRecord = (rec: AttendanceRecord) => {
    if (rec.roster_id) {
      setSelectedRosterId(String(rec.roster_id));
    }
    setTanggal(rec.tanggal);
    setStatusInput(rec.status_kehadiran);
    setCatatan(rec.catatan || '');
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteRecord = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await api.delete(`/academic/attendance/${deleteTarget.id}`);
      setDeleteTarget(null);
      setFeedback({ type: 'ok', msg: 'Catatan kehadiran berhasil dihapus.' });
      await loadData();
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menghapus catatan kehadiran.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const pagedRecords = records.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Kehadiran Dosen</h1>
        <p className="mt-1 text-sm text-slate-500">
          Catat dan konfirmasi kehadiran dosen — terhubung ke beban SKS pengganti.
        </p>
      </div>

      {/* ── Feedback Alert ──────────────────────────────────────────── */}
      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          )}
          <span className="flex-1">{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className={`rounded p-0.5 ${
              feedback.type === 'ok'
                ? 'hover:bg-emerald-100 hover:text-emerald-900'
                : 'hover:bg-red-100 hover:text-red-900'
            }`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ── Recording Form + Pending Queue ──────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Record form */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
              <ClipboardList className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Catat Kehadiran</h2>
              <p className="text-[11px] text-slate-500">
                Konfirmasi manual per sesi pertemuan
              </p>
            </div>
          </div>

          <form onSubmit={handleManualSubmit} noValidate className="space-y-3.5 p-4 sm:p-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Jadwal Roster <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={selectedRosterId}
                onChange={(e) => setSelectedRosterId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="">-- Pilih Jadwal Roster --</option>
                {rosters.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nama_mk} · {r.dosen_nama} · {r.hari} {r.jam_mulai} ({r.jenis_jadwal})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700">
                    Tanggal Sesi <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setTanggal(dayjs().format('YYYY-MM-DD'))}
                    className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
                  >
                    Hari Ini
                  </button>
                </div>
                <input
                  type="date"
                  required
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Status <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={statusInput}
                  onChange={(e) =>
                    setStatusInput(
                      e.target.value as
                        | ''
                        | 'HADIR'
                        | 'TIDAK_HADIR'
                        | 'DIBATALKAN'
                        | 'MENUNGGU_KONFIRMASI'
                    )
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                >
                  <option value="">-- Pilih Status Kehadiran --</option>
                  <option value="HADIR">Hadir</option>
                  <option value="TIDAK_HADIR">Tidak Hadir (+Beban SKS)</option>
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
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Konfirmasi'}
            </button>
          </form>
        </div>

        {/* Pending queue */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2.5">
              <div className="shrink-0 rounded-lg bg-amber-50 p-1.5">
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">Pending Konfirmasi</h2>
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                    {pending.length}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Tidak otomatis dianggap absen sebelum dikonfirmasi
                </p>
              </div>
            </div>
          </div>

          {pending.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Semua terjadwal sudah dikonfirmasi"
              description="Tidak ada jadwal yang menunggu konfirmasi saat ini."
              compact
            />
          ) : (
            <ul className="divide-y divide-slate-100 p-2 sm:p-3">
              {pending.map((p, idx) => (
                <li
                  key={`${p.roster_id}-${p.tanggal}-${idx}`}
                  className="rounded-lg p-2.5 transition-colors hover:bg-slate-50/70 sm:p-3"
                >
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="min-w-0 truncate text-[13px] font-semibold text-slate-900 sm:text-sm">
                          {p.nama_mk}
                        </h3>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                          {p.sks} SKS
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs">
                        {p.dosen_nama}
                        {p.dosen_gelar ? `, ${p.dosen_gelar}` : ''} · Kls {p.nama_kelas}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        <Chip mono>{p.tanggal}</Chip>
                        <Chip mono>
                          {p.jam_mulai}–{p.jam_selesai}
                        </Chip>
                        <Chip>R.{p.kode_ruangan}</Chip>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:shrink-0">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => confirmAttendance(p.roster_id, p.tanggal, 'HADIR')}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-50 sm:flex-none"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Hadir</span>
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => confirmAttendance(p.roster_id, p.tanggal, 'TIDAK_HADIR')}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50 sm:flex-none"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Tidak Hadir</span>
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ── History Section ─────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 rounded-lg bg-slate-100 p-1.5">
              <History className="h-4 w-4 text-slate-500" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Riwayat Kehadiran</h2>
              <p className="text-[11px] text-slate-500">
                {records.length} catatan ·{' '}
                {filterStatus === 'all' ? 'Semua status' : filterStatus.replaceAll('_', ' ')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="HADIR">Hadir</option>
              <option value="TIDAK_HADIR">Tidak Hadir</option>
              <option value="MENUNGGU_KONFIRMASI">Menunggu</option>
              <option value="DIBATALKAN">Dibatalkan</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Memuat riwayat absensi...
          </div>
        ) : pagedRecords.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="Belum ada catatan kehadiran"
            description="Catatan akan muncul setelah Anda mengonfirmasi kehadiran dosen."
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Mata Kuliah</th>
                    <th className="px-4 py-3">Dosen</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Konfirmasi</th>
                    <th className="px-4 py-3">Catatan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {pagedRecords.map((rec) => {
                    const tone = statusTone(rec.status_kehadiran);
                    return (
                      <tr key={rec.id} className="transition-colors hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-mono font-medium tabular-nums text-slate-900">
                            {rec.tanggal}
                          </div>
                          {rec.jam_mulai && (
                            <div className="font-mono text-[11px] text-slate-500">
                              {rec.hari} {rec.jam_mulai}–{rec.jam_selesai}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{rec.nama_mk}</div>
                          <div className="text-[11px] text-slate-500">
                            Kls {rec.nama_kelas} · {rec.sks} SKS · {rec.jenis_jadwal}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {rec.dosen_nama}
                          {rec.dosen_gelar ? `, ${rec.dosen_gelar}` : ''}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${tone.bg} ${tone.text}`}
                          >
                            {tone.label}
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
                        <td className="px-4 py-3 text-slate-600">
                          <span className="line-clamp-2">{rec.catatan || '-'}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditRecord(rec)}
                              className="rounded p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                              title="Ubah status"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rec)}
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              title="Hapus catatan"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryModal(rec)}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <History className="h-3 w-3" />
                              Log
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile/tablet cards */}
            <div className="space-y-2 p-3 lg:hidden">
              {pagedRecords.map((rec) => {
                const tone = statusTone(rec.status_kehadiran);
                return (
                  <div
                    key={rec.id}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${tone.bg} ${tone.text}`}
                          >
                            {tone.label}
                          </span>
                          <h3 className="min-w-0 truncate text-[13px] font-semibold leading-tight text-slate-900">
                            {rec.nama_mk}
                          </h3>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-slate-500">
                          {rec.dosen_nama}
                          {rec.dosen_gelar ? `, ${rec.dosen_gelar}` : ''} · Kls {rec.nama_kelas}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <Chip mono>{rec.tanggal}</Chip>
                          <Chip mono>
                            {rec.jam_mulai}–{rec.jam_selesai}
                          </Chip>
                          <Chip>{rec.sks} SKS</Chip>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleEditRecord(rec)}
                          className="rounded p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                          title="Ubah status"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rec)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Hapus catatan"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryModal(rec)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          title="Lihat log"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {(rec.dikonfirmasi_oleh || rec.catatan) && (
                      <div className="mt-2 space-y-0.5 border-t border-slate-100 pt-2 text-[11px]">
                        {rec.dikonfirmasi_oleh && (
                          <p className="text-slate-500">
                            Oleh <span className="text-slate-700">{rec.dikonfirmasi_oleh}</span>
                            {rec.waktu_konfirmasi && (
                              <span className="ml-1 font-mono text-slate-400">
                                · {dayjs(rec.waktu_konfirmasi).format('DD/MM/YY HH:mm')}
                              </span>
                            )}
                          </p>
                        )}
                        {rec.catatan && (
                          <p className="line-clamp-2 text-slate-600">{rec.catatan}</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
        <Pagination
          page={page}
          pageSize={pageSize}
          total={records.length}
          onPageChange={setPage}
        />
      </div>

      {/* ── Audit Trail Modal ───────────────────────────────────────── */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-slate-100 p-1.5">
                  <History className="h-4 w-4 text-slate-500" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Riwayat Perubahan</h3>
                  <p className="text-[11px] text-slate-500">
                    {historyModal.nama_mk} · {historyModal.tanggal}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 space-y-2.5 overflow-y-auto px-5 py-4 text-xs">
              {(
                JSON.parse(historyModal.riwayat_json || '[]') as Array<{
                  timestamp: string;
                  from: string | null;
                  to: string;
                  by: string;
                  catatan: string;
                }>
              ).map((entry, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      {dayjs(entry.timestamp).format('DD MMM YYYY HH:mm:ss')}
                    </span>
                    <span className="text-slate-600">{entry.by}</span>
                  </div>
                  <p className="mt-1 font-medium text-slate-900">
                    {entry.from ? (
                      <>
                        <span className="text-slate-500">{entry.from}</span>
                        <span className="mx-1.5 text-slate-400">→</span>
                        <span>{entry.to}</span>
                      </>
                    ) : (
                      <>Dicatat: {entry.to}</>
                    )}
                  </p>
                  {entry.catatan && (
                    <p className="mt-0.5 text-[11px] text-slate-600">{entry.catatan}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Catatan Kehadiran"
        message={
          deleteTarget
            ? `Hapus catatan kehadiran ${deleteTarget.nama_mk} pada tanggal ${deleteTarget.tanggal} (${statusTone(
                deleteTarget.status_kehadiran
              ).label})? Data pertemuan terkait juga akan dibatalkan.`
            : ''
        }
        confirmLabel="Hapus"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteRecord}
      />
    </div>
  );
}