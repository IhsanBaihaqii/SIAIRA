import React, { useCallback, useEffect, useState } from 'react';
import { Download, Plus, Search, Pencil, Trash2, Upload, X, CheckCircle2 } from 'lucide-react';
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
      setFormState({ nama_kelas: '', semester: 1, tahun_akademik: '2026/2027', program_studi: '' });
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

  const tabs: Array<{ key: MasterTab; label: string; count: number }> = [
    { key: 'dosen', label: 'Dosen', count: dosen.length },
    { key: 'kelas', label: 'Kelas', count: kelas.length },
    { key: 'mata_kuliah', label: 'Mata Kuliah', count: mk.length },
    { key: 'ruangan', label: 'Ruangan', count: ruangan.length },
  ];

  return (
    <div className="space-y-5">
      {/* Segmented Tabs + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === t.key
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari data..."
              className="w-44 sm:w-52 rounded-md border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? 'Exporting...' : 'Export JSON'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setImportError('');
              setImportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Hapus Semua Data</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Data</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Data Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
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
                  <th className="px-4 py-3">SKS</th>
                  <th className="px-4 py-3">Dosen Pengampu</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Target Pertemuan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              )}
              {tab === 'ruangan' && (
                <tr>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Ruangan</th>
                  <th className="px-4 py-3">Kapasitas</th>
                  <th className="px-4 py-3">Lokasi</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Memuat data...
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada data yang sesuai.
                  </td>
                </tr>
              ) : (
                pagedRows.map((row) => {
                  if (tab === 'dosen') {
                    const d = row as DosenRow;
                    return (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-700">{d.nidn}</td>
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
                            className={`font-medium ${
                              d.status_aktif ? 'text-emerald-600' : 'text-slate-400'
                            }`}
                          >
                            {d.status_aktif ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditModal(d as unknown as Record<string, unknown>)}
                            className="mr-2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: d.id, label: d.nama })}
                            className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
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
                      <tr key={k.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-900">{k.nama_kelas}</td>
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
                            onClick={() => openEditModal(k as unknown as Record<string, unknown>)}
                            className="mr-2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: k.id, label: k.nama_kelas })}
                            className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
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
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-700">{m.kode_mk}</td>
                        <td className="px-4 py-3 font-medium text-slate-900">{m.nama_mk}</td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-700">{m.sks} SKS</td>
                        <td className="px-4 py-3 text-slate-600">
                          {m.dosen_nama}
                          {m.dosen_gelar ? `, ${m.dosen_gelar}` : ''}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {m.nama_kelas} (Sem {m.semester})
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                          {m.target_pertemuan} Pertemuan
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditModal(m as unknown as Record<string, unknown>)}
                            className="mr-2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: m.id, label: m.nama_mk })}
                            className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  }
                  const r = row as RuanganRow;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                        {r.kode_ruangan}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{r.nama_ruangan}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                        {r.kapasitas} Kursi
                      </td>
                      <td className="px-4 py-3 text-slate-600">{r.lokasi || '-'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-medium ${
                            r.status_ruangan === 'TERSEDIA'
                              ? 'text-emerald-600'
                              : r.status_ruangan === 'PERBAIKAN'
                                ? 'text-amber-600'
                                : 'text-red-600'
                          }`}
                        >
                          {r.status_ruangan}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(r as unknown as Record<string, unknown>)}
                          className="mr-2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ id: r.id, label: r.nama_ruangan })}
                          className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          pageSize={pageSize}
          total={filteredRows.length}
          onPageChange={setPage}
        />
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? 'Edit Data' : 'Tambah Data Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5 px-5 py-4">
              {tab === 'dosen' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">NIDN / ID</label>
                      <input
                        required
                        value={formState.nidn ?? ''}
                        onChange={(e) => setFormState({ ...formState, nidn: e.target.value })}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Gelar</label>
                      <input
                        value={formState.gelar ?? ''}
                        onChange={(e) => setFormState({ ...formState, gelar: e.target.value })}
                        placeholder="M.Kom / M.M"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Nama Lengkap</label>
                    <input
                      required
                      value={formState.nama ?? ''}
                      onChange={(e) => setFormState({ ...formState, nama: e.target.value })}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                      <input
                        type="email"
                        value={formState.email ?? ''}
                        onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Telepon</label>
                      <input
                        value={formState.telepon ?? ''}
                        onChange={(e) => setFormState({ ...formState, telepon: e.target.value })}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Status</label>
                    <select
                      value={formState.status_aktif ?? 1}
                      onChange={(e) =>
                        setFormState({ ...formState, status_aktif: Number(e.target.value) })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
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
                      <label className="mb-1 block text-xs font-medium text-slate-700">Nama Kelas</label>
                      <input
                        required
                        value={formState.nama_kelas ?? ''}
                        onChange={(e) => setFormState({ ...formState, nama_kelas: e.target.value })}
                        placeholder="24M11"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Semester</label>
                      <input
                        type="number"
                        min={1}
                        max={14}
                        required
                        value={formState.semester ?? 1}
                        onChange={(e) =>
                          setFormState({ ...formState, semester: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Tahun Akademik
                    </label>
                    <input
                      required
                      value={formState.tahun_akademik ?? ''}
                      onChange={(e) =>
                        setFormState({ ...formState, tahun_akademik: e.target.value })
                      }
                      placeholder="2026/2027"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Program Studi
                    </label>
                    <input
                      required
                      value={formState.program_studi ?? ''}
                      onChange={(e) =>
                        setFormState({ ...formState, program_studi: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}

              {tab === 'mata_kuliah' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Kode MK</label>
                      <input
                        required
                        value={formState.kode_mk ?? ''}
                        onChange={(e) => setFormState({ ...formState, kode_mk: e.target.value })}
                        placeholder="MK-503"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">SKS</label>
                      <input
                        type="number"
                        min={1}
                        max={6}
                        required
                        value={formState.sks ?? 2}
                        onChange={(e) => setFormState({ ...formState, sks: Number(e.target.value) })}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Nama Mata Kuliah
                    </label>
                    <input
                      required
                      value={formState.nama_mk ?? ''}
                      onChange={(e) => setFormState({ ...formState, nama_mk: e.target.value })}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Dosen Pengampu
                      </label>
                      <select
                        required
                        value={formState.dosen_id ?? ''}
                        onChange={(e) =>
                          setFormState({ ...formState, dosen_id: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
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
                      <label className="mb-1 block text-xs font-medium text-slate-700">Kelas</label>
                      <select
                        required
                        value={formState.kelas_id ?? ''}
                        onChange={(e) =>
                          setFormState({ ...formState, kelas_id: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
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
                      Target Pertemuan (Default 17)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      required
                      value={formState.target_pertemuan ?? 17}
                      onChange={(e) =>
                        setFormState({ ...formState, target_pertemuan: Number(e.target.value) })
                      }
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}

              {tab === 'ruangan' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Kode Ruangan
                      </label>
                      <input
                        required
                        value={formState.kode_ruangan ?? ''}
                        onChange={(e) =>
                          setFormState({ ...formState, kode_ruangan: e.target.value })
                        }
                        placeholder="301"
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Kapasitas
                      </label>
                      <input
                        type="number"
                        min={5}
                        required
                        value={formState.kapasitas ?? 40}
                        onChange={(e) =>
                          setFormState({ ...formState, kapasitas: Number(e.target.value) })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Nama Ruangan
                    </label>
                    <input
                      required
                      value={formState.nama_ruangan ?? ''}
                      onChange={(e) => setFormState({ ...formState, nama_ruangan: e.target.value })}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Lokasi</label>
                      <input
                        value={formState.lokasi ?? ''}
                        onChange={(e) => setFormState({ ...formState, lokasi: e.target.value })}
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Status</label>
                      <select
                        value={formState.status_ruangan ?? 'TERSEDIA'}
                        onChange={(e) =>
                          setFormState({ ...formState, status_ruangan: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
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

      {/* Import JSON Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-lg border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">Import Data Akademik (JSON)</h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleImportJson} className="space-y-3.5 px-5 py-4">
              <p className="text-xs text-slate-600">
                Pilih file <code>.json</code> atau tempel isi JSON yang berisi struktur{' '}
                <code>lecturers, courses, rosters, rooms</code>. Proses ini menggantikan data master
                dan jadwal saat ini.
              </p>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportFileChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-200 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700"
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
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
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
