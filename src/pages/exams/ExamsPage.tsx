import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  Filter,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { ConfirmModal } from '../../components/ConfirmModal';
import {
  computeDatedCountdown,
  formatIndonesianDate,
  getDayNameId,
} from '../../utils/countdown';

export interface ExamItem {
  id: number;
  jenis_ujian: 'UTS' | 'UAS';
  mata_kuliah_id: number;
  dosen_id: number;
  kelas_id: number;
  ruangan_id: number;
  semester: number;
  tanggal_ujian: string;
  hari: string;
  jam_mulai: string;
  jam_selesai: string;
  sks: number;
  jumlah_pertemuan: number;
  status_ujian: 'TERJADWAL' | 'TERLAKSANA' | 'DIBATALKAN';
  catatan: string;
  kode_mk: string;
  nama_mk: string;
  dosen_nama: string;
  dosen_gelar: string;
  nama_kelas: string;
  kode_ruangan: string;
  nama_ruangan: string;
}

interface MkOption {
  id: number;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  dosen_id: number;
  kelas_id: number;
  dosen_nama?: string;
  dosen_gelar?: string;
  nama_kelas?: string;
  semester?: number;
}

interface DosenOption {
  id: number;
  nama: string;
  gelar: string;
}

interface KelasOption {
  id: number;
  nama_kelas: string;
  semester: number;
}

interface RuanganOption {
  id: number;
  kode_ruangan: string;
  nama_ruangan: string;
  status_ruangan: string;
}

interface ExamConflict {
  type: string;
  message: string;
}

function computeEndTime(jamMulai: string, sks: number): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(jamMulai.trim());
  if (!match) return '';
  const hh = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return '';
  const totalMinutes = Math.min(23 * 60 + 59, hh * 60 + mm + Math.max(1, sks) * 45);
  const endH = Math.floor(totalMinutes / 60);
  const endM = totalMinutes % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

function getCountdownBadgeStyle(status: string) {
  if (status === 'Sedang berlangsung') {
    return 'bg-emerald-50 text-emerald-700';
  }
  if (status === 'Sudah selesai') {
    return 'bg-slate-100 text-slate-500';
  }
  return 'bg-blue-50 text-blue-700';
}

function getExamStatusStyle(status: ExamItem['status_ujian']) {
  if (status === 'TERLAKSANA') return 'text-emerald-700 bg-emerald-50';
  if (status === 'DIBATALKAN') return 'text-slate-500 bg-slate-100';
  return 'text-blue-700 bg-blue-50';
}

export function ExamsPage() {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [mkList, setMkList] = useState<MkOption[]>([]);
  const [dosenList, setDosenList] = useState<DosenOption[]>([]);
  const [kelasList, setKelasList] = useState<KelasOption[]>([]);
  const [ruanganList, setRuanganList] = useState<RuanganOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [filterJenis, setFilterJenis] = useState<'all' | 'UAS' | 'UTS'>('all');
  const [filterKelas, setFilterKelas] = useState('all');
  const [filterSemester, setFilterSemester] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const [detailExam, setDetailExam] = useState<
    (ExamItem & { countdown: ReturnType<typeof computeDatedCountdown> }) | null
  >(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [conflicts, setConflicts] = useState<ExamConflict[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ExamItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState<{
    jenis_ujian: '' | 'UTS' | 'UAS';
    mata_kuliah_id: string;
    dosen_id: string;
    kelas_id: string;
    ruangan_id: string;
    semester: string;
    tanggal_ujian: string;
    jam_mulai: string;
    jam_selesai: string;
    sks: number;
    status_ujian: 'TERJADWAL' | 'TERLAKSANA' | 'DIBATALKAN';
    catatan: string;
  }>({
    jenis_ujian: '',
    mata_kuliah_id: '',
    dosen_id: '',
    kelas_id: '',
    ruangan_id: '',
    semester: '',
    tanggal_ujian: '',
    jam_mulai: '',
    jam_selesai: '',
    sks: 2,
    status_ujian: 'TERJADWAL',
    catatan: '',
  });

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [examRes, mkRes, dosenRes, kelasRes, ruangRes] = await Promise.all([
        api.get<{ data: ExamItem[] }>('/exams'),
        api.get<{ data: MkOption[] }>('/master/mata-kuliah'),
        api.get<{ data: DosenOption[] }>('/master/dosen'),
        api.get<{ data: KelasOption[] }>('/master/kelas'),
        api.get<{ data: RuanganOption[] }>('/master/ruangan'),
      ]);
      setExams(examRes.data.data);
      setMkList(mkRes.data.data);
      setDosenList(dosenRes.data.data);
      setKelasList(kelasRes.data.data);
      setRuanganList(ruangRes.data.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal ujian.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!modalOpen) return;
    if (
      !form.jenis_ujian ||
      !form.mata_kuliah_id ||
      !form.dosen_id ||
      !form.kelas_id ||
      !form.ruangan_id ||
      !form.tanggal_ujian ||
      !form.jam_mulai ||
      !form.jam_selesai
    ) {
      setConflicts([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await api.post<{ conflicts: ExamConflict[] }>('/exams/check-conflict', {
          jenis_ujian: form.jenis_ujian,
          mata_kuliah_id: Number(form.mata_kuliah_id),
          dosen_id: Number(form.dosen_id),
          kelas_id: Number(form.kelas_id),
          ruangan_id: Number(form.ruangan_id),
          tanggal_ujian: form.tanggal_ujian,
          jam_mulai: form.jam_mulai,
          jam_selesai: form.jam_selesai,
          exclude_exam_id: editingId ?? undefined,
        });
        setConflicts(res.data.conflicts || []);
      } catch {
        setConflicts([]);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [
    modalOpen,
    editingId,
    form.jenis_ujian,
    form.mata_kuliah_id,
    form.dosen_id,
    form.kelas_id,
    form.ruangan_id,
    form.tanggal_ujian,
    form.jam_mulai,
    form.jam_selesai,
  ]);

  const semesters = useMemo(() => {
    const s = new Set<number>(kelasList.map((k) => k.semester));
    return Array.from(s).sort((a, b) => a - b);
  }, [kelasList]);

  const counts = useMemo(() => {
    const active = exams.filter((e) => e.status_ujian !== 'DIBATALKAN');
    return {
      all: exams.length,
      active: active.length,
      uas: active.filter((e) => e.jenis_ujian === 'UAS').length,
      uts: active.filter((e) => e.jenis_ujian === 'UTS').length,
      done: exams.filter((e) => e.status_ujian === 'TERLAKSANA').length,
    };
  }, [exams]);

  const filteredExams = useMemo(() => {
    return exams
      .filter((ex) => {
        if (filterJenis !== 'all' && ex.jenis_ujian !== filterJenis) return false;
        if (filterKelas !== 'all' && ex.kelas_id !== Number(filterKelas)) return false;
        if (filterSemester !== 'all' && ex.semester !== Number(filterSemester)) return false;
        if (filterStatus !== 'all' && ex.status_ujian !== filterStatus) return false;
        return true;
      })
      .map((ex) => ({
        ...ex,
        countdown: computeDatedCountdown(ex.tanggal_ujian, ex.jam_mulai, ex.jam_selesai, nowMs),
      }));
  }, [exams, filterJenis, filterKelas, filterSemester, filterStatus, nowMs]);

  const targetQuickExamType: 'UAS' | 'UTS' = filterJenis === 'UTS' ? 'UTS' : 'UAS';

  const unscheduledCourses = useMemo(() => {
    const scheduledMkIds = new Set(
      exams
        .filter((ex) => ex.jenis_ujian === targetQuickExamType && ex.status_ujian !== 'DIBATALKAN')
        .map((ex) => ex.mata_kuliah_id)
    );
    return mkList.filter((mk) => {
      if (scheduledMkIds.has(mk.id)) return false;
      if (filterKelas !== 'all' && mk.kelas_id !== Number(filterKelas)) return false;
      const k = kelasList.find((kl) => kl.id === mk.kelas_id);
      if (filterSemester !== 'all' && (k?.semester ?? mk.semester) !== Number(filterSemester)) {
        return false;
      }
      return true;
    });
  }, [exams, mkList, kelasList, targetQuickExamType, filterKelas, filterSemester]);

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    setConflicts([]);
    setForm({
      jenis_ujian: '',
      mata_kuliah_id: '',
      dosen_id: '',
      kelas_id: '',
      ruangan_id: '',
      semester: '',
      tanggal_ujian: '',
      jam_mulai: '',
      jam_selesai: '',
      sks: 2,
      status_ujian: 'TERJADWAL',
      catatan: '',
    });
    setModalOpen(true);
  };

  const openQuickScheduleForCourse = (mk: MkOption, jenis: 'UTS' | 'UAS') => {
    const k = kelasList.find((kl) => kl.id === mk.kelas_id);
    setEditingId(null);
    setFormError('');
    setConflicts([]);
    setForm({
      jenis_ujian: jenis,
      mata_kuliah_id: String(mk.id),
      dosen_id: String(mk.dosen_id),
      kelas_id: String(mk.kelas_id),
      ruangan_id: '',
      semester: String(k?.semester ?? mk.semester ?? 5),
      tanggal_ujian: '',
      jam_mulai: '',
      jam_selesai: '',
      sks: mk.sks || 2,
      status_ujian: 'TERJADWAL',
      catatan: `${jenis === 'UAS' ? 'Ujian Akhir Semester' : 'Ujian Tengah Semester'} (1 Pertemuan)`,
    });
    setModalOpen(true);
  };

  const openEditModal = (ex: ExamItem) => {
    setEditingId(ex.id);
    setFormError('');
    setConflicts([]);
    setForm({
      jenis_ujian: ex.jenis_ujian,
      mata_kuliah_id: String(ex.mata_kuliah_id),
      dosen_id: String(ex.dosen_id),
      kelas_id: String(ex.kelas_id),
      ruangan_id: String(ex.ruangan_id),
      semester: String(ex.semester),
      tanggal_ujian: ex.tanggal_ujian,
      jam_mulai: ex.jam_mulai,
      jam_selesai: ex.jam_selesai,
      sks: ex.sks,
      status_ujian: ex.status_ujian,
      catatan: ex.catatan || '',
    });
    setModalOpen(true);
  };

  const handleMkChange = (mkId: string) => {
    const selected = mkList.find((m) => String(m.id) === mkId);
    if (!selected) {
      setForm((prev) => ({
        ...prev,
        mata_kuliah_id: '',
        dosen_id: '',
        kelas_id: '',
        semester: '',
      }));
      return;
    }
    const k = kelasList.find((kl) => kl.id === selected.kelas_id);
    const nextSks = selected.sks || 2;
    setForm((prev) => ({
      ...prev,
      mata_kuliah_id: mkId,
      dosen_id: String(selected.dosen_id),
      kelas_id: String(selected.kelas_id),
      semester: String(k?.semester ?? selected.semester ?? 5),
      sks: nextSks,
      jam_selesai: prev.jam_mulai ? computeEndTime(prev.jam_mulai, nextSks) : prev.jam_selesai,
    }));
  };

  const handleKelasChange = (kelasIdStr: string) => {
    const k = kelasList.find((kl) => String(kl.id) === kelasIdStr);
    setForm((prev) => ({
      ...prev,
      kelas_id: kelasIdStr,
      semester: k ? String(k.semester) : prev.semester,
    }));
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
    if (!form.jenis_ujian) missing.push('Jenis Ujian');
    if (!form.mata_kuliah_id) missing.push('Mata Kuliah');
    if (!form.dosen_id) missing.push('Dosen');
    if (!form.kelas_id) missing.push('Kelas');
    if (!form.tanggal_ujian) missing.push('Tanggal Ujian');
    if (!form.jam_mulai) missing.push('Jam Mulai');
    if (!form.jam_selesai) missing.push('Jam Selesai');
    if (!form.ruangan_id) missing.push('Ruangan');
    if (missing.length > 0) {
      setFormError(`Lengkapi field wajib berikut: ${missing.join(', ')}.`);
      return;
    }

    if (conflicts.length > 0) {
      setFormError(conflicts.map((c) => c.message).join(' '));
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const payload = {
        jenis_ujian: form.jenis_ujian,
        mata_kuliah_id: Number(form.mata_kuliah_id),
        dosen_id: Number(form.dosen_id),
        kelas_id: Number(form.kelas_id),
        ruangan_id: Number(form.ruangan_id),
        semester: Number(form.semester || 5),
        tanggal_ujian: form.tanggal_ujian,
        jam_mulai: form.jam_mulai,
        jam_selesai: form.jam_selesai,
        sks: Number(form.sks || 2),
        status_ujian: form.status_ujian,
        catatan: form.catatan.trim(),
      };

      if (editingId) {
        await api.put(`/exams/${editingId}`, payload);
      } else {
        await api.post('/exams', payload);
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal ujian.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (ex: ExamItem, nextStatus: ExamItem['status_ujian']) => {
    try {
      await api.patch(`/exams/${ex.id}/status`, { status_ujian: nextStatus });
      setDetailExam((prev) => (prev && prev.id === ex.id ? { ...prev, status_ujian: nextStatus } : prev));
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status ujian.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/exams/${deleteTarget.id}`);
      if (detailExam?.id === deleteTarget.id) setDetailExam(null);
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus jadwal ujian.');
    } finally {
      setDeleting(false);
    }
  };

  const derivedDayName = form.tanggal_ujian ? getDayNameId(form.tanggal_ujian) : '';
  const hasFilters =
    filterJenis !== 'all' || filterKelas !== 'all' || filterSemester !== 'all' || filterStatus !== 'all';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Jadwal Ujian (UTS / UAS)</h1>
          <p className="mt-1 text-sm text-slate-500">
            Jadwal ujian bersifat 1 pertemuan pada tanggal tertentu dengan deteksi bentrok ruang, dosen, dan kelas.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 self-start rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0 sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Jadwal Ujian</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">Ujian Aktif</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-600">{counts.active}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">Jadwal UAS</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">{counts.uas}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">Jadwal UTS</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">{counts.uts}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">Terlaksana</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600">{counts.done}</p>
        </div>
      </div>

      {/* Segmented Tabs + Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { key: 'all', label: `Semua (${counts.all})` },
                { key: 'UAS', label: `UAS (${counts.uas})` },
                { key: 'UTS', label: `UTS (${counts.uts})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterJenis(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterJenis === tab.key
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Filter className="h-3.5 w-3.5 text-blue-600" />
              <span>Filter</span>
            </div>

            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">Semua Kelas</option>
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  Kelas {k.nama_kelas}
                </option>
              ))}
            </select>

            <select
              value={filterSemester}
              onChange={(e) => setFilterSemester(e.target.value)}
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
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="TERJADWAL">TERJADWAL</option>
              <option value="TERLAKSANA">TERLAKSANA</option>
              <option value="DIBATALKAN">DIBATALKAN</option>
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setFilterJenis('all');
                  setFilterKelas('all');
                  setFilterSemester('all');
                  setFilterStatus('all');
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
              >
                <X className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Unscheduled Courses Quick Picker */}
      {unscheduledCourses.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-1 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Mata Kuliah Belum Terjadwal {targetQuickExamType}
              </h2>
              <p className="text-xs text-slate-500">
                Klik Jadwalkan untuk menambahkan jadwal {targetQuickExamType} (1 pertemuan) pada mata kuliah berikut.
              </p>
            </div>
            <span className="font-mono text-xs font-medium tabular-nums text-slate-500">
              {unscheduledCourses.length} mata kuliah
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {unscheduledCourses.map((mk) => {
              const k = kelasList.find((kl) => kl.id === mk.kelas_id);
              const d = dosenList.find((ds) => ds.id === mk.dosen_id);
              const dosenLabel = d ? (d.gelar ? `${d.nama}, ${d.gelar}` : d.nama) : mk.dosen_nama || '';
              return (
                <div
                  key={mk.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">{mk.nama_mk}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      <span className="font-mono">{mk.kode_mk}</span> · Kls {k?.nama_kelas || mk.nama_kelas} ·{' '}
                      <span className="font-mono tabular-nums">{mk.sks} SKS</span>
                    </p>
                    {dosenLabel && <p className="truncate text-[11px] text-slate-400">{dosenLabel}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => openQuickScheduleForCourse(mk, targetQuickExamType)}
                    className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100 whitespace-nowrap shrink-0"
                  >
                    + {targetQuickExamType}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Exam Schedule List */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Memuat jadwal ujian...</div>
        ) : filteredExams.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <div className="rounded-full bg-slate-50 p-3">
              <FileCheck2 className="h-6 w-6 text-slate-300" />
            </div>
            <p className="text-sm font-medium text-slate-700">Belum ada jadwal ujian</p>
            <p className="max-w-xs text-xs text-slate-500">
              Tambahkan jadwal UTS atau UAS baru atau pilih dari daftar mata kuliah yang belum terjadwal di atas.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Jenis & Hitung Mundur</th>
                    <th className="px-4 py-3">Tanggal & Jam</th>
                    <th className="px-4 py-3">Mata Kuliah</th>
                    <th className="px-4 py-3">Dosen</th>
                    <th className="px-4 py-3">Kelas & Ruang</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredExams.map((ex) => (
                    <tr
                      key={ex.id}
                      onClick={() => setDetailExam(ex)}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              ex.jenis_ujian === 'UAS'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {ex.jenis_ujian}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {ex.jumlah_pertemuan} Pertemuan
                          </span>
                        </div>
                        <div className="mt-1">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${getCountdownBadgeStyle(
                              ex.countdown.status
                            )}`}
                          >
                            {ex.countdown.label}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {ex.hari}, {formatIndonesianDate(ex.tanggal_ujian, true)}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                          {ex.jam_mulai}–{ex.jam_selesai}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{ex.nama_mk}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {ex.kode_mk} · {ex.sks} SKS
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {ex.dosen_nama}
                        {ex.dosen_gelar ? `, ${ex.dosen_gelar}` : ''}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-medium text-slate-900">
                          {ex.nama_kelas} · R.{ex.kode_ruangan}
                        </p>
                        <p className="text-[11px] text-slate-500">Semester {ex.semester}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${getExamStatusStyle(
                            ex.status_ujian
                          )}`}
                        >
                          {ex.status_ujian}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div
                          className="inline-flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {ex.status_ujian === 'TERJADWAL' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(ex, 'TERLAKSANA')}
                              title="Tandai Terlaksana"
                              className="rounded p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(ex)}
                            title="Edit Jadwal Ujian"
                            className="rounded p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ex)}
                            title="Hapus Jadwal Ujian"
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 lg:hidden">
              {filteredExams.map((ex) => (
                <div
                  key={ex.id}
                  onClick={() => setDetailExam(ex)}
                  className="cursor-pointer p-4 transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            ex.jenis_ujian === 'UAS'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {ex.jenis_ujian}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {ex.kode_mk} · {ex.jumlah_pertemuan} Pertemuan
                        </span>
                      </div>
                      <h3 className="mt-1 truncate text-sm font-semibold text-slate-900">
                        {ex.nama_mk}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${getExamStatusStyle(
                        ex.status_ujian
                      )}`}
                    >
                      {ex.status_ujian}
                    </span>
                  </div>

                  <p className="mt-1 truncate text-xs text-slate-600">
                    {ex.dosen_nama}
                    {ex.dosen_gelar ? `, ${ex.dosen_gelar}` : ''}
                  </p>

                  <p className="mt-2 font-mono text-[11px] tabular-nums text-slate-600">
                    {ex.hari}, {formatIndonesianDate(ex.tanggal_ujian, true)} · {ex.jam_mulai}–{ex.jam_selesai} · Kls{' '}
                    {ex.nama_kelas} · R.{ex.kode_ruangan} · {ex.sks} SKS
                  </p>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${getCountdownBadgeStyle(
                        ex.countdown.status
                      )}`}
                    >
                      {ex.countdown.label}
                    </span>
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {ex.status_ujian === 'TERJADWAL' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(ex, 'TERLAKSANA')}
                          className="rounded p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600"
                          aria-label="Tandai Terlaksana"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(ex)}
                        className="rounded p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                        aria-label="Edit Jadwal Ujian"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ex)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="Hapus Jadwal Ujian"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Detail Modal */}
      {detailExam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setDetailExam(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="font-mono text-[11px] font-semibold text-blue-600">
                  {detailExam.jenis_ujian} · {detailExam.kode_mk} · {detailExam.sks} SKS ·{' '}
                  {detailExam.jumlah_pertemuan} Pertemuan
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                  {detailExam.nama_mk}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailExam(null)}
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
                    {detailExam.dosen_nama}
                    {detailExam.dosen_gelar ? `, ${detailExam.dosen_gelar}` : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    <span>Tanggal & Hari</span>
                  </p>
                  <p className="mt-1 font-medium text-slate-900">
                    {detailExam.hari}, {formatIndonesianDate(detailExam.tanggal_ujian)}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-blue-600">
                    {detailExam.countdown.label}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <span>Waktu & Ruang</span>
                  </p>
                  <p className="mt-1 font-mono font-semibold tabular-nums text-slate-900">
                    {detailExam.jam_mulai}–{detailExam.jam_selesai}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    <span>{detailExam.nama_ruangan || `Ruang ${detailExam.kode_ruangan}`}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                <span className="text-slate-600">Kelas & Semester</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {detailExam.nama_kelas} · Semester {detailExam.semester}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                <span className="text-slate-600">Status Ujian</span>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${getExamStatusStyle(
                    detailExam.status_ujian
                  )}`}
                >
                  {detailExam.status_ujian}
                </span>
              </div>

              {detailExam.catatan && (
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Catatan</p>
                  <p className="mt-1 text-slate-700">{detailExam.catatan}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3">
              <div className="flex items-center gap-2">
                {detailExam.status_ujian === 'TERJADWAL' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(detailExam, 'TERLAKSANA')}
                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                  >
                    <CalendarCheck className="h-3.5 w-3.5" />
                    Tandai Terlaksana
                  </button>
                )}
                {detailExam.status_ujian !== 'DIBATALKAN' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(detailExam, 'DIBATALKAN')}
                    className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Batalkan
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailExam;
                    setDetailExam(null);
                    openEditModal(target);
                  }}
                  className="rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Edit Jadwal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-2 sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
                  {editingId ? 'Edit Jadwal Ujian' : 'Tambah Jadwal Ujian'}
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Khusus 1 pertemuan · Durasi otomatis 45 menit per SKS
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col text-xs">
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">
                {formError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                    {formError}
                  </div>
                )}

                {conflicts.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>Konflik Jadwal Ujian Terdeteksi</span>
                    </div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {conflicts.map((c, idx) => (
                        <li key={idx}>{c.message}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      Jenis Ujian <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={form.jenis_ujian}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          jenis_ujian: e.target.value as '' | 'UTS' | 'UAS',
                        }))
                      }
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
                    >
                      <option value="">-- Pilih UTS / UAS --</option>
                      <option value="UAS">UAS (Akhir Semester)</option>
                      <option value="UTS">UTS (Tengah Semester)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      Pertemuan
                    </label>
                    <input
                      type="text"
                      readOnly
                      value="1 Pertemuan Saja"
                      className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-600 sm:px-3"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Mata Kuliah <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={form.mata_kuliah_id}
                    onChange={(e) => handleMkChange(e.target.value)}
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
                  >
                    <option value="">-- Pilih Mata Kuliah --</option>
                    {mkList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.kode_mk} — {m.nama_mk} ({m.sks} SKS)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      Dosen Pengawas / Pengampu <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={form.dosen_id}
                      onChange={(e) => setForm((prev) => ({ ...prev, dosen_id: e.target.value }))}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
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
                    <label className="mb-1 block font-medium text-slate-700">
                      Kelas <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={form.kelas_id}
                      onChange={(e) => handleKelasChange(e.target.value)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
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

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      Tanggal Ujian <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={form.tanggal_ujian}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, tanggal_ujian: e.target.value }))
                      }
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
                    />
                    {derivedDayName && (
                      <p className="mt-1 text-[11px] text-blue-600">
                        {derivedDayName} · {formatIndonesianDate(form.tanggal_ujian, true)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      Ruangan <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={form.ruangan_id}
                      onChange={(e) => setForm((prev) => ({ ...prev, ruangan_id: e.target.value }))}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
                    >
                      <option value="">-- Pilih Ruangan --</option>
                      {ruanganList
                        .filter(
                          (r) =>
                            r.status_ruangan === 'TERSEDIA' || String(r.id) === form.ruangan_id
                        )
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.kode_ruangan} — {r.nama_ruangan}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      Jam Mulai <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="time"
                      value={form.jam_mulai}
                      onChange={(e) => handleStartTimeChange(e.target.value)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2 py-2 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-medium text-slate-700">SKS</label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={form.sks}
                      onChange={(e) => handleSksChange(Number(e.target.value))}
                      className="w-full rounded-md border border-slate-200 bg-white px-2 py-2 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      Jam Selesai <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="time"
                      value={form.jam_selesai}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, jam_selesai: e.target.value }))
                      }
                      className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-2 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
                    />
                  </div>
                </div>

                {editingId && (
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">Status Ujian</label>
                    <select
                      value={form.status_ujian}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          status_ujian: e.target.value as ExamItem['status_ujian'],
                        }))
                      }
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
                    >
                      <option value="TERJADWAL">TERJADWAL</option>
                      <option value="TERLAKSANA">TERLAKSANA</option>
                      <option value="DIBATALKAN">DIBATALKAN</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1 block font-medium text-slate-700">Catatan (Opsional)</label>
                  <input
                    type="text"
                    value={form.catatan}
                    onChange={(e) => setForm((prev) => ({ ...prev, catatan: e.target.value }))}
                    placeholder="Misal: Ujian Akhir Semester (1 Pertemuan)"
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none sm:px-3"
                  />
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                >
                  {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Jadwal Ujian'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Jadwal Ujian"
        message={
          deleteTarget
            ? `Hapus jadwal ${deleteTarget.jenis_ujian} untuk ${deleteTarget.nama_mk} pada ${formatIndonesianDate(
                deleteTarget.tanggal_ujian
              )}?`
            : ''
        }
        confirmLabel="Hapus"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
