import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  DoorOpen,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { ConfirmModal } from '../../components/ConfirmModal';
import { Pagination } from '../../components/Pagination';

type MasterTab = 'dosen' | 'kelas' | 'mata_kuliah' | 'ruangan';

interface DosenRow {
  id: number;
  nidn: string;
  nama: string;
  gelar: string;
  email: string;
  telepon: string;
  status_aktif: number;
}

interface KelasRow {
  id: number;
  nama_kelas: string;
  semester: number;
  tahun_akademik: string;
  program_studi: string;
}

interface MataKuliahRow {
  id: number;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  dosen_id: number;
  kelas_id: number;
  target_pertemuan: number;
  dosen_nama: string;
  dosen_gelar: string;
  nama_kelas: string;
  semester: number;
}

interface RuanganRow {
  id: number;
  kode_ruangan: string;
  nama_ruangan: string;
  kapasitas: number;
  lokasi: string;
  status_ruangan: 'TERSEDIA' | 'PERBAIKAN' | 'NONAKTIF';
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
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

export function MasterDataPage() {
  const [tab, setTab] = useState<MasterTab>('dosen');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [dosen, setDosen] = useState<DosenRow[]>([]);
  const [kelas, setKelas] = useState<KelasRow[]>([]);
  const [mk, setMk] = useState<MataKuliahRow[]>([]);
  const [ruangan, setRuangan] = useState<RuanganRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formState, setFormState] = useState<Record<string, string | number>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{ id: number; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dRes, kRes, mRes, rRes] = await Promise.all([
        api.get<{ data: DosenRow[] }>('/master/dosen'),
        api.get<{ data: KelasRow[] }>('/master/kelas'),
        api.get<{ data: MataKuliahRow[] }>('/master/mata-kuliah'),
        api.get<{ data: RuanganRow[] }>('/master/ruangan'),
      ]);
      setDosen(dRes.data.data);
      setKelas(kRes.data.data);
      setMk(mRes.data.data);
      setRuangan(rRes.data.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data master.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    setPage(1);
    setSearch('');
  }, [tab]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormError('');
    if (tab === 'dosen') {
      setFormState({ nidn: '', nama: '', gelar: '', email: '', telepon: '', status_aktif: 1 });
    } else if (tab === 'kelas') {
      setFormState({
        nama_kelas: '',
        semester: 1,
        tahun_akademik: '2026/2027',
        program_studi: '',
      });
    } else if (tab === 'mata_kuliah') {
      setFormState({
        kode_mk: '',
        nama_mk: '',
        sks: 2,
        dosen_id: dosen[0]?.id || '',
        kelas_id: kelas[0]?.id || '',
        target_pertemuan: 17,
      });
    } else {
      setFormState({
        kode_ruangan: '',
        nama_ruangan: '',
        kapasitas: 40,
        lokasi: '',
        status_ruangan: 'TERSEDIA',
      });
    }
    setModalOpen(true);
  };

  const openEditModal = (row: Record<string, unknown>) => {
    setEditingId(Number(row.id));
    setFormError('');
    setFormState(row as Record<string, string | number>);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const endpoint =
        tab === 'dosen'
          ? '/master/dosen'
          : tab === 'kelas'
            ? '/master/kelas'
            : tab === 'mata_kuliah'
              ? '/master/mata-kuliah'
              : '/master/ruangan';

      if (editingId) {
        await api.put(`${endpoint}/${editingId}`, formState);
      } else {
        await api.post(endpoint, formState);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      const endpoint =
        tab === 'dosen'
          ? '/master/dosen'
          : tab === 'kelas'
            ? '/master/kelas'
            : tab === 'mata_kuliah'
              ? '/master/mata-kuliah'
              : '/master/ruangan';
      await api.delete(`${endpoint}/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus data.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportJson = async () => {
    setExporting(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.get<Record<string, unknown>>('/master/export');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smart-academic-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccessMsg('Data akademik berhasil diexport ke file JSON.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor data JSON.');
    } finally {
      setExporting(false);
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setImportJsonText(ev.target.result);
        setImportError('');
      }
    };
    reader.readAsText(file);
  };

  const handleImportJson = async (e: React.FormEvent) => {
    e.preventDefault();
    setImporting(true);
    setImportError('');
    setSuccessMsg('');
    try {
      const parsed = JSON.parse(importJsonText);
      const res = await api.post<{ message: string }>('/master/import', parsed);
      setImportModalOpen(false);
      setImportJsonText('');
      setSuccessMsg(res.data.message || 'Data JSON berhasil diimpor.');
      await loadAll();
    } catch (err: unknown) {
      setImportError(
        err instanceof SyntaxError
          ? 'Format JSON tidak valid. Pastikan kurung dan koma JSON benar.'
          : err instanceof Error
            ? err.message
            : 'Gagal mengimpor data JSON.'
      );
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmResetAll = async () => {
    setResetting(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.delete<{ message: string }>('/master/reset');
      setResetConfirmOpen(false);
      setSuccessMsg(res.data.message || 'Seluruh data akademik telah dihapus.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus semua data.');
      setResetConfirmOpen(false);
    } finally {
      setResetting(false);
    }
  };

  const q = search.toLowerCase().trim();
  const filteredRows = (() => {
    if (tab === 'dosen') {
      return dosen.filter(
        (d) =>
          d.nama.toLowerCase().includes(q) ||
          d.nidn.toLowerCase().includes(q) ||
          d.email.toLowerCase().includes(q)
      );
    }
    if (tab === 'kelas') {
      return kelas.filter(
        (k) =>
          k.nama_kelas.toLowerCase().includes(q) ||
          k.program_studi.toLowerCase().includes(q) ||
          k.tahun_akademik.toLowerCase().includes(q)
      );
    }
    if (tab === 'mata_kuliah') {
      return mk.filter(
        (m) =>
          m.kode_mk.toLowerCase().includes(q) ||
          m.nama_mk.toLowerCase().includes(q) ||
          m.dosen_nama.toLowerCase().includes(q)
      );
    }
    return ruangan.filter(
      (r) =>
        r.kode_ruangan.toLowerCase().includes(q) ||
        r.nama_ruangan.toLowerCase().includes(q) ||
        r.lokasi.toLowerCase().includes(q)
    );
  })();

  const pagedRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);

  const tabs: Array<{
    key: MasterTab;
    label: string;
    count: number;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'dosen', label: 'Dosen', count: dosen.length, Icon: Users },
    { key: 'kelas', label: 'Kelas', count: kelas.length, Icon: Layers },
    { key: 'mata_kuliah', label: 'Mata Kuliah', count: mk.length, Icon: GraduationCap },
    { key: 'ruangan', label: 'Ruangan', count: ruangan.length, Icon: DoorOpen },
  ];

  const currentTab = tabs.find((t) => t.key === tab);
  const tabLabel = currentTab?.label ?? '';

  return (
    <div className="space-y-5">
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Master Data</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola data dosen, kelas, mata kuliah, dan ruangan akademik.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{exporting ? 'Exporting...' : 'Export JSON'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setImportError('');
              setImportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Import JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset Data</span>
          </button>
        </div>
      </div>

      {/* ── Feedback Alerts ─────────────────────────────────────────── */}
      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span className="flex-1">{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* ── Tabs + Search + Add ─────────────────────────────────────── */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Segmented tabs */}
          <div className="flex overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-1">
            {tabs.map(({ key, label, count, Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:px-3 ${
                    active
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${active ? 'text-blue-600' : 'text-slate-400'}`}
                  />
                  <span>{label}</span>
                  <span
                    className={`rounded px-1 py-0.5 font-mono text-[10px] tabular-nums ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-slate-200/60 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search + Add */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 lg:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={`Cari ${tabLabel.toLowerCase()}...`}
                className="w-full rounded-md border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs text-slate-800 focus:border-blue-600 focus:outline-none lg:w-56"
              />
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Data Section ────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 rounded-lg bg-blue-50 p-1.5">
              {currentTab && <currentTab.Icon className="h-4 w-4 text-blue-600" />}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Data {tabLabel}</h2>
              <p className="text-[11px] text-slate-500">
                {filteredRows.length} {search ? 'hasil filter' : 'total entri'}
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Memuat data...</div>
        ) : pagedRows.length === 0 ? (
          <EmptyState
            icon={Database}
            title={search ? 'Tidak ada hasil' : `Belum ada data ${tabLabel.toLowerCase()}`}
            description={
              search
                ? 'Coba ubah kata kunci pencarian.'
                : 'Tambahkan data baru menggunakan tombol Tambah.'
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  {tab === 'dosen' && (
                    <tr>
                      <th className="px-4 py-3">NIDN / ID</th>
                      <th className="px-4 py-3">Nama & Gelar</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Telepon</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  )}
                  {tab === 'kelas' && (
                    <tr>
                      <th className="px-4 py-3">Nama Kelas</th>
                      <th className="px-4 py-3">Semester</th>
                      <th className="px-4 py-3">Tahun Akademik</th>
                      <th className="px-4 py-3">Program Studi</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  )}
                  {tab === 'mata_kuliah' && (
                    <tr>
                      <th className="px-4 py-3">Kode MK</th>
                      <th className="px-4 py-3">Mata Kuliah</th>
                      <th className="px-4 py-3 text-right">SKS</th>
                      <th className="px-4 py-3">Dosen Pengampu</th>
                      <th className="px-4 py-3">Kelas</th>
                      <th className="px-4 py-3 text-right">Target</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  )}
                  {tab === 'ruangan' && (
                    <tr>
                      <th className="px-4 py-3">Kode</th>
                      <th className="px-4 py-3">Nama Ruangan</th>
                      <th className="px-4 py-3 text-right">Kapasitas</th>
                      <th className="px-4 py-3">Lokasi</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  )}
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {pagedRows.map((row) => {
                    if (tab === 'dosen') {
                      const d = row as DosenRow;
                      return (
                        <tr key={d.id} className="transition-colors hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                            {d.nidn}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {d.nama}
                            {d.gelar ? `, ${d.gelar}` : ''}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{d.email || '-'}</td>
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-600">
                            {d.telepon || '-'}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                d.status_aktif
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {d.status_aktif ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                openEditModal(d as unknown as Record<string, unknown>)
                              }
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ id: d.id, label: d.nama })}
                              className="ml-1 rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              title="Hapus"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    }
                    if (tab === 'kelas') {
                      const k = row as KelasRow;
                      return (
                        <tr key={k.id} className="transition-colors hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {k.nama_kelas}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                            Semester {k.semester}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                            {k.tahun_akademik}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{k.program_studi}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                openEditModal(k as unknown as Record<string, unknown>)
                              }
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({ id: k.id, label: k.nama_kelas })
                              }
                              className="ml-1 rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    }
                    if (tab === 'mata_kuliah') {
                      const m = row as MataKuliahRow;
                      return (
                        <tr key={m.id} className="transition-colors hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                            {m.kode_mk}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {m.nama_mk}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                            {m.sks}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {m.dosen_nama}
                            {m.dosen_gelar ? `, ${m.dosen_gelar}` : ''}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {m.nama_kelas}{' '}
                            <span className="text-[11px] text-slate-400">
                              (Sem {m.semester})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                            {m.target_pertemuan}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                openEditModal(m as unknown as Record<string, unknown>)
                              }
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({ id: m.id, label: m.nama_mk })
                              }
                              className="ml-1 rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    }
                    const r = row as RuanganRow;
                    const statusTone =
                      r.status_ruangan === 'TERSEDIA'
                        ? 'bg-emerald-50 text-emerald-700'
                        : r.status_ruangan === 'PERBAIKAN'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700';
                    return (
                      <tr key={r.id} className="transition-colors hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                          {r.kode_ruangan}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {r.nama_ruangan}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                          {r.kapasitas}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{r.lokasi || '-'}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${statusTone}`}
                          >
                            {r.status_ruangan}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              openEditModal(r as unknown as Record<string, unknown>)
                            }
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({ id: r.id, label: r.nama_ruangan })
                            }
                            className="ml-1 rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile/tablet cards */}
            <div className="space-y-2 p-3 lg:hidden">
              {pagedRows.map((row) => {
                if (tab === 'dosen') {
                  const d = row as DosenRow;
                  return (
                    <div
                      key={d.id}
                      className="rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                              {d.nidn}
                            </span>
                            <h3 className="min-w-0 truncate text-[13px] font-semibold leading-tight text-slate-900">
                              {d.nama}
                              {d.gelar ? `, ${d.gelar}` : ''}
                            </h3>
                          </div>
                          {d.email && (
                            <p className="mt-1 truncate text-[11px] text-slate-500">
                              {d.email}
                            </p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                d.status_aktif
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {d.status_aktif ? 'Aktif' : 'Nonaktif'}
                            </span>
                            {d.telepon && <Chip mono>{d.telepon}</Chip>}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(d as unknown as Record<string, unknown>)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ id: d.id, label: d.nama })}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }
                if (tab === 'kelas') {
                  const k = row as KelasRow;
                  return (
                    <div
                      key={k.id}
                      className="rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <h3 className="text-[13px] font-semibold text-slate-900">
                        {k.nama_kelas}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        <Chip>Semester {k.semester}</Chip>
                        <Chip mono>{k.tahun_akademik}</Chip>
                      </div>
                      {k.program_studi && (
                        <p className="mt-1.5 truncate text-[11px] text-slate-500">
                          {k.program_studi}
                        </p>
                      )}
                      <div className="mt-2 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(k as unknown as Record<string, unknown>)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ id: k.id, label: k.nama_kelas })}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }
                if (tab === 'mata_kuliah') {
                  const m = row as MataKuliahRow;
                  return (
                    <div
                      key={m.id}
                      className="rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                              {m.kode_mk}
                            </span>
                            <h3 className="min-w-0 truncate text-[13px] font-semibold leading-tight text-slate-900">
                              {m.nama_mk}
                            </h3>
                          </div>
                          <p className="mt-1 truncate text-[11px] text-slate-500">
                            {m.dosen_nama}
                            {m.dosen_gelar ? `, ${m.dosen_gelar}` : ''}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            <Chip>{m.sks} SKS</Chip>
                            <Chip>Kls {m.nama_kelas}</Chip>
                            <Chip>Target {m.target_pertemuan}</Chip>
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(m as unknown as Record<string, unknown>)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ id: m.id, label: m.nama_mk })}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }
                const r = row as RuanganRow;
                const statusTone =
                  r.status_ruangan === 'TERSEDIA'
                    ? 'bg-emerald-50 text-emerald-700'
                    : r.status_ruangan === 'PERBAIKAN'
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-red-50 text-red-700';
                return (
                  <div
                    key={r.id}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                            {r.kode_ruangan}
                          </span>
                          <h3 className="min-w-0 truncate text-[13px] font-semibold leading-tight text-slate-900">
                            {r.nama_ruangan}
                          </h3>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${statusTone}`}
                          >
                            {r.status_ruangan}
                          </span>
                          <Chip mono>{r.kapasitas} kursi</Chip>
                          {r.lokasi && <Chip>{r.lokasi}</Chip>}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(r as unknown as Record<string, unknown>)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ id: r.id, label: r.nama_ruangan })}
                        className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
          total={filteredRows.length}
          onPageChange={setPage}
        />
      </div>

      {/* ── Create / Edit Modal ─────────────────────────────────────── */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-blue-50 p-1.5">
                  <UserCog className="h-4 w-4 text-blue-600" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {editingId ? 'Edit Data' : 'Tambah Data Baru'}
                  <span className="ml-1 text-xs font-normal text-slate-500">
                    · {tabLabel}
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 px-5 py-4">
              {tab === 'dosen' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        NIDN / ID <span className="text-red-500">*</span>
                      </label>
                      <input
                        required
                        value={formState.nidn ?? ''}
                        onChange={(e) => setFormState({ ...formState, nidn: e.target.value })}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Gelar
                      </label>
                      <input
                        value={formState.gelar ?? ''}
                        onChange={(e) => setFormState({ ...formState, gelar: e.target.value })}
                        placeholder="M.Kom / M.M"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Nama Lengkap <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={formState.nama ?? ''}
                      onChange={(e) => setFormState({ ...formState, nama: e.target.value })}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Email
                      </label>
                      <input
                        type="email"
                        value={formState.email ?? ''}
                        onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Telepon
                      </label>
                      <input
                        value={formState.telepon ?? ''}
                        onChange={(e) => setFormState({ ...formState, telepon: e.target.value })}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Status
                    </label>
                    <select
                      value={formState.status_aktif ?? 1}
                      onChange={(e) =>
                        setFormState({ ...formState, status_aktif: Number(e.target.value) })
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    >
                      <option value={1}>Aktif</option>
                      <option value={0}>Nonaktif</option>
                    </select>
                  </div>
                </>
              )}

              {tab === 'kelas' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Nama Kelas <span className="text-red-500">*</span>
                      </label>
                      <input
                        required
                        value={formState.nama_kelas ?? ''}
                        onChange={(e) =>
                          setFormState({ ...formState, nama_kelas: e.target.value })
                        }
                        placeholder="24M11"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Semester <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={14}
                        required
                        value={formState.semester ?? 1}
                        onChange={(e) =>
                          setFormState({ ...formState, semester: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Tahun Akademik <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={formState.tahun_akademik ?? ''}
                      onChange={(e) =>
                        setFormState({ ...formState, tahun_akademik: e.target.value })
                      }
                      placeholder="2026/2027"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Program Studi <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={formState.program_studi ?? ''}
                      onChange={(e) =>
                        setFormState({ ...formState, program_studi: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </>
              )}

              {tab === 'mata_kuliah' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Kode MK <span className="text-red-500">*</span>
                      </label>
                      <input
                        required
                        value={formState.kode_mk ?? ''}
                        onChange={(e) =>
                          setFormState({ ...formState, kode_mk: e.target.value })
                        }
                        placeholder="MK-503"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        SKS <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={6}
                        required
                        value={formState.sks ?? 2}
                        onChange={(e) =>
                          setFormState({ ...formState, sks: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Nama Mata Kuliah <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={formState.nama_mk ?? ''}
                      onChange={(e) =>
                        setFormState({ ...formState, nama_mk: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Dosen Pengampu <span className="text-red-500">*</span>
                      </label>
                      <select
                        required
                        value={formState.dosen_id ?? ''}
                        onChange={(e) =>
                          setFormState({ ...formState, dosen_id: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      >
                        <option value="">Pilih Dosen</option>
                        {dosen.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nama}
                            {d.gelar ? `, ${d.gelar}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Kelas <span className="text-red-500">*</span>
                      </label>
                      <select
                        required
                        value={formState.kelas_id ?? ''}
                        onChange={(e) =>
                          setFormState({ ...formState, kelas_id: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      >
                        <option value="">Pilih Kelas</option>
                        {kelas.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.nama_kelas} (Sem {k.semester})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Target Pertemuan
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      required
                      value={formState.target_pertemuan ?? 17}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          target_pertemuan: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                    />
                    <p className="mt-1 text-[10px] text-slate-500">
                      Default 17 pertemuan per semester
                    </p>
                  </div>
                </>
              )}

              {tab === 'ruangan' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Kode Ruangan <span className="text-red-500">*</span>
                      </label>
                      <input
                        required
                        value={formState.kode_ruangan ?? ''}
                        onChange={(e) =>
                          setFormState({ ...formState, kode_ruangan: e.target.value })
                        }
                        placeholder="301"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Kapasitas <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min={5}
                        required
                        value={formState.kapasitas ?? 40}
                        onChange={(e) =>
                          setFormState({ ...formState, kapasitas: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Nama Ruangan <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={formState.nama_ruangan ?? ''}
                      onChange={(e) =>
                        setFormState({ ...formState, nama_ruangan: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Lokasi
                      </label>
                      <input
                        value={formState.lokasi ?? ''}
                        onChange={(e) =>
                          setFormState({ ...formState, lokasi: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Status
                      </label>
                      <select
                        value={formState.status_ruangan ?? 'TERSEDIA'}
                        onChange={(e) =>
                          setFormState({ ...formState, status_ruangan: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      >
                        <option value="TERSEDIA">TERSEDIA</option>
                        <option value="PERBAIKAN">PERBAIKAN</option>
                        <option value="NONAKTIF">NONAKTIF</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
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
                  disabled={saving}
                  className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Master"
        message={`Apakah Anda yakin ingin menghapus "${deleteTarget?.label}"? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* ── Import JSON Modal ───────────────────────────────────────── */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-blue-50 p-1.5">
                  <Upload className="h-4 w-4 text-blue-600" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Import Data Akademik (JSON)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleImportJson} className="space-y-3.5 px-5 py-4">
              <p className="text-xs text-slate-600">
                Pilih file <code className="rounded bg-slate-100 px-1 py-0.5">.json</code>{' '}
                atau tempel isi JSON dengan struktur{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5">
                  lecturers, courses, rosters, rooms
                </code>
                . Proses ini menggantikan data master saat ini.
              </p>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportFileChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-200 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 file:hover:bg-slate-100"
              />
              <textarea
                rows={8}
                required
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='{ "lecturers": [...], "courses": [...], "rosters": [...], "rooms": [...] }'
                className="w-full rounded-md border border-slate-300 p-3 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
              />
              {importError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {importError}
                </div>
              )}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={importing || !importJsonText.trim()}
                  className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {importing ? 'Mengimpor...' : 'Import JSON'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={resetConfirmOpen}
        title="Hapus Seluruh Data Akademik"
        message="Semua data dosen, kelas, mata kuliah, ruangan, jadwal roster, absensi, dan jadwal pengganti akan dihapus permanen. Pastikan Anda sudah melakukan Export JSON jika diperlukan."
        confirmLabel="Ya, Hapus Semua"
        loading={resetting}
        onConfirm={handleConfirmResetAll}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
}