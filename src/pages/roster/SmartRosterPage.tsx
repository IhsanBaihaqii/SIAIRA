import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Clock,
  List,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { computeScheduleCountdown } from '../../utils/countdown';
import { ConfirmModal } from '../../components/ConfirmModal';
import { Pagination } from '../../components/Pagination';

interface RosterItem {
  id: number;
  mata_kuliah_id: number;
  dosen_id: number;
  kelas_id: number;
  ruangan_id: number;
  semester: number;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  sks: number;
  jenis_jadwal: 'NORMAL' | 'PENGGANTI';
  kode_mk: string;
  nama_mk: string;
  dosen_nama: string;
  dosen_gelar: string;
  nama_kelas: string;
  kode_ruangan: string;
  nama_ruangan: string;
}

interface ConflictItem {
  type: 'RUANGAN' | 'DOSEN' | 'KELAS';
  message: string;
}

const HARI_OPTIONS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function computeEndTime(jamMulai: string, sks: number): string {
  const match = String(jamMulai || '').trim().match(/^(\d{2}):(\d{2})$/);
  if (!match || !Number.isFinite(sks) || sks < 1) return '';
  const startMins = Number(match[1]) * 60 + Number(match[2]);
  const totalMins = (startMins + sks * 45) % (24 * 60);
  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const mm = String(totalMins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function SmartRosterPage() {
  const [rosters, setRosters] = useState<RosterItem[]>([]);
  const [dosenList, setDosenList] = useState<Array<{ id: number; nama: string; gelar: string }>>([]);
  const [kelasList, setKelasList] = useState<Array<{ id: number; nama_kelas: string; semester: number }>>([]);
  const [mkList, setMkList] = useState<
    Array<{ id: number; kode_mk: string; nama_mk: string; sks: number; dosen_id: number; kelas_id: number }>
  >([]);
  const [ruanganList, setRuanganList] = useState<
    Array<{ id: number; kode_ruangan: string; nama_ruangan: string; status_ruangan: string }>
  >([]);

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [filterKelas, setFilterKelas] = useState('all');
  const [filterSemester, setFilterSemester] = useState('all');
  const [filterDosen, setFilterDosen] = useState('all');
  const [filterHari, setFilterHari] = useState('all');
  const [filterJenis, setFilterJenis] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    mata_kuliah_id: '',
    dosen_id: '',
    kelas_id: '',
    ruangan_id: '',
    semester: 5,
    hari: '',
    jam_mulai: '',
    jam_selesai: '',
    sks: 2,
    jenis_jadwal: 'NORMAL',
  });
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [detailRoster, setDetailRoster] = useState<
    (RosterItem & { countdown: ReturnType<typeof computeScheduleCountdown> }) | null
  >(null);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'Kelas,Semester,Mata kuliah,SKS,Dosen,Hari,Jam,Ruang\n24M11,5,Kecerdasan Buatan,3,Arpan M.Kom,Senin,08.00-10.15,302'
  );
  const [csvError, setCsvError] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<RosterItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Live 1-second countdown ticker
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rRes, dRes, kRes, mRes, ruRes] = await Promise.all([
        api.get<{ data: RosterItem[] }>('/roster', {
          params: {
            kelas_id: filterKelas,
            semester: filterSemester,
            dosen_id: filterDosen,
            hari: filterHari,
            jenis_jadwal: filterJenis,
          },
        }),
        api.get<{ data: Array<{ id: number; nama: string; gelar: string }> }>('/master/dosen'),
        api.get<{ data: Array<{ id: number; nama_kelas: string; semester: number }> }>('/master/kelas'),
        api.get<{
          data: Array<{
            id: number;
            kode_mk: string;
            nama_mk: string;
            sks: number;
            dosen_id: number;
            kelas_id: number;
          }>;
        }>('/master/mata-kuliah'),
        api.get<{
          data: Array<{ id: number; kode_ruangan: string; nama_ruangan: string; status_ruangan: string }>;
        }>('/master/ruangan'),
      ]);
      setRosters(rRes.data.data);
      setDosenList(dRes.data.data);
      setKelasList(kRes.data.data);
      setMkList(mRes.data.data);
      setRuanganList(ruRes.data.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat roster.');
    } finally {
      setLoading(false);
    }
  }, [filterKelas, filterSemester, filterDosen, filterHari, filterJenis]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time conflict check whenever modal form changes
  useEffect(() => {
    if (!modalOpen) return;
    const { hari, jam_mulai, jam_selesai, ruangan_id, dosen_id, kelas_id } = form;
    if (!hari || !jam_mulai || !jam_selesai || !ruangan_id || !dosen_id || !kelas_id) {
      setConflicts([]);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const res = await api.post<{ conflicts: ConflictItem[] }>('/roster/check-conflict', {
          hari,
          jam_mulai,
          jam_selesai,
          ruangan_id: Number(ruangan_id),
          dosen_id: Number(dosen_id),
          kelas_id: Number(kelas_id),
          exclude_roster_id: editingId || undefined,
        });
        setConflicts(res.data.conflicts);
      } catch {
        setConflicts([]);
      }
    }, 200);
    return () => clearTimeout(handle);
  }, [modalOpen, form, editingId]);

  const sortedRosters = useMemo(() => {
    return rosters
      .map((r) => ({
        ...r,
        countdown: computeScheduleCountdown(r.hari, r.jam_mulai, r.jam_selesai, nowMs),
      }))
      .sort((a, b) => a.countdown.sortWeightSeconds - b.countdown.sortWeightSeconds);
  }, [rosters, nowMs]);

  const pagedRosters = sortedRosters.slice((page - 1) * pageSize, page * pageSize);

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    setConflicts([]);
    setForm({
      mata_kuliah_id: '',
      dosen_id: '',
      kelas_id: '',
      ruangan_id: '',
      semester: 5,
      hari: '',
      jam_mulai: '',
      jam_selesai: '',
      sks: 2,
      jenis_jadwal: 'NORMAL',
    });
    setModalOpen(true);
  };

  const openEditModal = (r: RosterItem) => {
    setEditingId(r.id);
    setFormError('');
    setForm({
      mata_kuliah_id: String(r.mata_kuliah_id),
      dosen_id: String(r.dosen_id),
      kelas_id: String(r.kelas_id),
      ruangan_id: String(r.ruangan_id),
      semester: r.semester,
      hari: r.hari,
      jam_mulai: r.jam_mulai,
      jam_selesai: r.jam_selesai,
      sks: r.sks,
      jenis_jadwal: r.jenis_jadwal,
    });
    setModalOpen(true);
  };

  const handleMkChange = (mkId: string) => {
    const selected = mkList.find((m) => String(m.id) === mkId);
    if (selected) {
      const k = kelasList.find((kl) => kl.id === selected.kelas_id);
      setForm((prev) => ({
        ...prev,
        mata_kuliah_id: mkId,
        dosen_id: String(selected.dosen_id),
        kelas_id: String(selected.kelas_id),
        sks: selected.sks,
        semester: k ? k.semester : prev.semester,
        jam_selesai: prev.jam_mulai ? computeEndTime(prev.jam_mulai, selected.sks) : prev.jam_selesai,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        mata_kuliah_id: '',
        dosen_id: '',
        kelas_id: '',
      }));
    }
  };

  const handleStartTimeChange = (jamMulai: string) => {
    setForm((prev) => ({
      ...prev,
      jam_mulai: jamMulai,
      jam_selesai: jamMulai ? computeEndTime(jamMulai, Number(prev.sks) || 2) : '',
    }));
  };

  const handleSksChange = (rawSks: number) => {
    const nextSks = Number.isFinite(rawSks) ? Math.max(1, Math.min(6, rawSks)) : 2;
    setForm((prev) => ({
      ...prev,
      sks: nextSks,
      jam_selesai: prev.jam_mulai ? computeEndTime(prev.jam_mulai, nextSks) : prev.jam_selesai,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing: string[] = [];
    if (!form.mata_kuliah_id) missing.push('Mata Kuliah');
    if (!form.dosen_id) missing.push('Dosen');
    if (!form.kelas_id) missing.push('Kelas');
    if (!form.hari) missing.push('Hari');
    if (!form.jam_mulai) missing.push('Jam Mulai');
    if (!form.jam_selesai) missing.push('Jam Selesai');
    if (!form.ruangan_id) missing.push('Ruangan');
    if (missing.length > 0) {
      setFormError(`Lengkapi field wajib berikut terlebih dahulu: ${missing.join(', ')}.`);
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (editingId) {
        await api.put(`/roster/${editingId}`, form);
      } else {
        await api.post('/roster', form);
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/roster/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menonaktifkan roster.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setCsvImporting(true);
    setCsvError('');
    try {
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        throw new Error('CSV harus memiliki header dan minimal 1 baris data.');
      }

      const delimiter = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',';
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
        return {
          kelas: cols[0] || '',
          semester: cols[1] || '',
          mata_kuliah: cols[2] || '',
          sks: cols[3] || '',
          dosen: cols[4] || '',
          hari: cols[5] || '',
          jam: cols[6] || '',
          ruang: cols[7] || '',
        };
      });

      await api.post('/roster/import-csv', { rows });
      setCsvModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      setCsvError(err instanceof Error ? err.message : 'Gagal mengimpor CSV.');
    } finally {
      setCsvImporting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setCsvText(ev.target.result);
      }
    };
    reader.readAsText(file);
  };

  const semesters = useMemo(() => {
    return Array.from(new Set(kelasList.map((k) => k.semester))).sort((a, b) => a - b);
  }, [kelasList]);

  return (
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterKelas}
            onChange={(e) => {
              setFilterKelas(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Semua Kelas</option>
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>

          <select
            value={filterSemester}
            onChange={(e) => {
              setFilterSemester(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Semua Semester</option>
            {semesters.map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>

          <select
            value={filterDosen}
            onChange={(e) => {
              setFilterDosen(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Semua Dosen</option>
            {dosenList.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nama}
                {d.gelar ? `, ${d.gelar}` : ''}
              </option>
            ))}
          </select>

          <select
            value={filterHari}
            onChange={(e) => {
              setFilterHari(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Semua Hari</option>
            {HARI_OPTIONS.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>

          <select
            value={filterJenis}
            onChange={(e) => {
              setFilterJenis(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Normal & Pengganti</option>
            <option value="NORMAL">Jadwal Normal</option>
            <option value="PENGGANTI">Jadwal Pengganti</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                viewMode === 'list' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Daftar Terurut</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                viewMode === 'calendar' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Kalender Mingguan</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Roster</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' ? (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Status & Countdown</th>
                  <th className="px-4 py-3">Hari & Jam</th>
                  <th className="px-4 py-3">Mata Kuliah</th>
                  <th className="px-4 py-3">Dosen Pengampu</th>
                  <th className="px-4 py-3">Kelas / Sem</th>
                  <th className="px-4 py-3">Ruang</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                      Memuat jadwal roster...
                    </td>
                  </tr>
                ) : pagedRosters.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      Belum ada jadwal yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  pagedRosters.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => setDetailRoster(r)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="px-4 py-3">
                        <div
                          className={`font-medium ${
                            r.countdown.status === 'Sedang berlangsung'
                              ? 'text-emerald-600'
                              : r.countdown.status === 'Sudah selesai'
                                ? 'text-slate-400'
                                : 'text-blue-600'
                          }`}
                        >
                          {r.countdown.status}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] tabular-nums text-slate-600">
                          <Clock className="h-3 w-3" />
                          <span>{r.countdown.label}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{r.hari}</div>
                        <div className="font-mono tabular-nums text-slate-500">
                          {r.jam_mulai}–{r.jam_selesai}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{r.nama_mk}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {r.kode_mk} · {r.sks} SKS
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {r.dosen_nama}
                        {r.dosen_gelar ? `, ${r.dosen_gelar}` : ''}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                        {r.nama_kelas} / Sem {r.semester}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">{r.kode_ruangan}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                            r.jenis_jadwal === 'PENGGANTI'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {r.jenis_jadwal === 'PENGGANTI' ? 'Jadwal Pengganti' : 'Jadwal Normal'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          className="mr-2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          title="Edit roster"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(r)}
                          className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          title="Nonaktifkan roster"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            pageSize={pageSize}
            total={sortedRosters.length}
            onPageChange={setPage}
          />
        </div>
      ) : (
        /* Weekly Calendar View */
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {HARI_OPTIONS.map((hari) => {
            const dayItems = sortedRosters
              .filter((r) => r.hari === hari)
              .sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai));
            return (
              <div
                key={hari}
                className="flex flex-col rounded-lg border border-slate-200 bg-white"
              >
                <div className="border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800">
                  {hari} ({dayItems.length})
                </div>
                <div className="flex-1 space-y-2 p-2.5">
                  {dayItems.length === 0 ? (
                    <p className="py-6 text-center text-[11px] text-slate-400">Kosong</p>
                  ) : (
                    dayItems.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setDetailRoster(item)}
                        className="cursor-pointer rounded-md border border-slate-200 bg-white p-2.5 text-xs hover:border-blue-300 hover:bg-slate-50"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[11px] font-semibold tabular-nums text-blue-700">
                            {item.jam_mulai}–{item.jam_selesai}
                          </span>
                          <span
                            className={`text-[10px] font-medium ${
                              item.jenis_jadwal === 'PENGGANTI'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {item.jenis_jadwal}
                          </span>
                        </div>
                        <p className="mt-1 font-medium text-slate-900">{item.nama_mk}</p>
                        <p className="text-[11px] text-slate-500">
                          {item.dosen_nama} · {item.nama_kelas} · R.{item.kode_ruangan}
                        </p>
                        <p className="mt-1 font-mono text-[10px] tabular-nums text-slate-500">
                          {item.countdown.label}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal with Real-time Conflict Detection */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? 'Edit Jadwal Roster' : 'Tambah Jadwal Roster'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} noValidate className="space-y-3.5 px-5 py-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Mata Kuliah *</label>
                <select
                  required
                  value={form.mata_kuliah_id}
                  onChange={(e) => handleMkChange(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">-- Pilih Mata Kuliah --</option>
                  {mkList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.kode_mk} — {m.nama_mk} ({m.sks} SKS)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Dosen *</label>
                  <select
                    required
                    value={form.dosen_id}
                    onChange={(e) => setForm({ ...form, dosen_id: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Pilih Dosen --</option>
                    {dosenList.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nama}
                        {d.gelar ? `, ${d.gelar}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Kelas *</label>
                  <select
                    required
                    value={form.kelas_id}
                    onChange={(e) => {
                      const k = kelasList.find((kl) => String(kl.id) === e.target.value);
                      setForm({
                        ...form,
                        kelas_id: e.target.value,
                        semester: k ? k.semester : form.semester,
                      });
                    }}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {kelasList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama_kelas} (Sem {k.semester})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Hari *</label>
                  <select
                    required
                    value={form.hari}
                    onChange={(e) => setForm({ ...form, hari: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Pilih Hari --</option>
                    {HARI_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Jam Mulai *</label>
                  <input
                    type="time"
                    required
                    value={form.jam_mulai}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Jam Selesai <span className="text-[11px] font-normal text-blue-600">(Otomatis)</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={form.jam_selesai}
                    onChange={(e) => setForm({ ...form, jam_selesai: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">
                    {form.sks} SKS = {Number(form.sks || 2) * 45} menit
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Ruangan *</label>
                  <select
                    required
                    value={form.ruangan_id}
                    onChange={(e) => setForm({ ...form, ruangan_id: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Pilih Ruangan --</option>
                    {ruanganList
                      .filter((ru) => ru.status_ruangan === 'TERSEDIA')
                      .map((ru) => (
                        <option key={ru.id} value={ru.id}>
                          {ru.kode_ruangan} — {ru.nama_ruangan}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">SKS</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    required
                    value={form.sks}
                    onChange={(e) => handleSksChange(Number(e.target.value))}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Jenis</label>
                  <select
                    value={form.jenis_jadwal}
                    onChange={(e) => setForm({ ...form, jenis_jadwal: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="NORMAL">Jadwal Normal</option>
                    <option value="PENGGANTI">Jadwal Pengganti</option>
                  </select>
                </div>
              </div>

              {conflicts.length > 0 && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <div className="mb-1 flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <span>Konflik Jadwal Terdeteksi</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {conflicts.map((c, idx) => (
                      <li key={idx}>
                        <strong>{c.type}:</strong> {c.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {formError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || conflicts.length > 0}
                  className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Roster'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {csvModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-lg border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">Import Roster via CSV</h3>
              <button
                type="button"
                onClick={() => setCsvModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCsvImport} className="space-y-3.5 px-5 py-4">
              <p className="text-xs text-slate-600">
                Format kolom: <code>Kelas, Semester, Mata kuliah, SKS, Dosen, Hari, Jam, Ruang</code>
              </p>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-200 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700"
              />
              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-md border border-slate-300 p-3 font-mono text-xs text-slate-800"
              />
              {csvError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {csvError}
                </div>
              )}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={csvImporting}
                  className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {csvImporting ? 'Mengimpor...' : 'Import Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Nonaktifkan Jadwal Roster"
        message={`Roster "${deleteTarget?.nama_mk}" (${deleteTarget?.hari} ${deleteTarget?.jam_mulai}–${deleteTarget?.jam_selesai}) akan dinonaktifkan. Histori kehadiran dan jadwal pengganti tetap dipertahankan.`}
        confirmLabel="Nonaktifkan"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {detailRoster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setDetailRoster(null)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="font-mono text-[11px] font-medium text-blue-600">
                  {detailRoster.kode_mk} · {detailRoster.sks} SKS ·{' '}
                  {detailRoster.jenis_jadwal === 'PENGGANTI' ? 'Jadwal Pengganti' : 'Jadwal Normal'}
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  {detailRoster.nama_mk}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailRoster(null)}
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
                    {detailRoster.dosen_nama}
                    {detailRoster.dosen_gelar ? `, ${detailRoster.dosen_gelar}` : ''}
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
                    {detailRoster.hari}, {detailRoster.jam_mulai}–{detailRoster.jam_selesai}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-blue-600">
                    {detailRoster.countdown.label}
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 p-3">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span>Ruangan</span>
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-900">
                    {detailRoster.kode_ruangan}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{detailRoster.nama_ruangan}</p>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-md border border-slate-200 p-3">
                <div className="flex items-center gap-2 text-slate-600">
                  <BookOpen className="h-4 w-4 text-slate-400" />
                  <span>Kelas & Semester</span>
                </div>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {detailRoster.nama_kelas} · Semester {detailRoster.semester}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  const target = detailRoster;
                  setDetailRoster(null);
                  openEditModal(target);
                }}
                className="rounded-md border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Edit Jadwal
              </button>
              <Link
                to="/attendance"
                className="rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                Catat Kehadiran
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
