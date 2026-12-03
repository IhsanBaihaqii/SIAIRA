import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { api } from '../../services/api';

interface CourseProgressItem {
  id: number;
  kode_mk: string;
  nama_mk: string;
  sks: number;
  target_pertemuan: number;
  dosen_nama: string;
  dosen_gelar: string;
  nama_kelas: string;
  semester: number;
  pertemuan_terlaksana: number;
  pertemuan_tidak_hadir: number;
  pertemuan_belum_terlaksana: number;
  pertemuan_tersisa: number;
  persentase_progres: number;
  total_sks_target: number;
  sks_terpenuhi: number;
  persentase_sks: number;
  sks_tertinggal: number;
  sks_pengganti_terjadwal: number;
  sks_pengganti_terlaksana: number;
  sisa_sks_pengganti: number;
  persentase_pengganti: number;
}

export function TeachingProgressPage() {
  const [items, setItems] = useState<CourseProgressItem[]>([]);
  const [kelasList, setKelasList] = useState<Array<{ id: number; nama_kelas: string; semester: number }>>([]);
  const [kelasId, setKelasId] = useState('all');
  const [semester, setSemester] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, kRes] = await Promise.all([
        api.get<{ data: CourseProgressItem[] }>('/academic/progress', {
          params: { kelas_id: kelasId, semester },
        }),
        api.get<{ data: Array<{ id: number; nama_kelas: string; semester: number }> }>('/master/kelas'),
      ]);
      setItems(pRes.data.data);
      setKelasList(kRes.data.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat progres perkuliahan.');
    } finally {
      setLoading(false);
    }
  }, [kelasId, semester]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const semesters = useMemo(
    () => Array.from(new Set(kelasList.map((k) => k.semester))).sort((a, b) => a - b),
    [kelasList]
  );

  const totals = useMemo(() => {
    const target = items.reduce((s, c) => s + c.target_pertemuan, 0);
    const done = items.reduce((s, c) => s + c.pertemuan_terlaksana, 0);
    const sksTarget = items.reduce((s, c) => s + c.total_sks_target, 0);
    const sksDone = items.reduce((s, c) => s + c.sks_terpenuhi, 0);
    const owed = items.reduce((s, c) => s + c.sks_tertinggal, 0);
    const owedDone = items.reduce((s, c) => s + c.sks_pengganti_terlaksana, 0);
    return {
      target,
      done,
      pctMeeting: target > 0 ? Number(((done / target) * 100).toFixed(1)) : 0,
      sksTarget,
      sksDone,
      pctSks: sksTarget > 0 ? Number(((sksDone / sksTarget) * 100).toFixed(1)) : 0,
      owed,
      owedDone,
      pctOwed: owed > 0 ? Number(((owedDone / owed) * 100).toFixed(1)) : 100,
    };
  }, [items]);

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Pemisahan Metrik Akademik: Pertemuan, Pemenuhan SKS & Pengganti
          </h2>
          <p className="text-xs text-slate-500">
            Rumus Progres = (Jumlah Pertemuan Terlaksana / Target Pertemuan) × 100%
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Semua Semester</option>
            {semesters.map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>
          <select
            value={kelasId}
            onChange={(e) => setKelasId(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Semua Kelas</option>
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                Kelas {k.nama_kelas}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* 3 Separate Metric Pillars */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">1. Progres Pertemuan</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-600">
            {totals.pctMeeting}%
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {totals.done} terlaksana dari {totals.target} target pertemuan
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">2. Pemenuhan SKS Kurikulum</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {totals.pctSks}%
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {totals.sksDone} SKS-sesi terpenuhi dari {totals.sksTarget} target
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">3. Penyelesaian Beban Pengganti</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-600">
            {totals.pctOwed}%
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {totals.owedDone} dari {totals.owed} SKS tertinggal terselesaikan
          </p>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="mb-4 text-sm font-semibold text-slate-900">
          Perbandingan Pertemuan Terlaksana vs Target per Mata Kuliah
        </h3>
        {items.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Belum ada mata kuliah.
          </div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={items}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="nama_mk" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="pertemuan_terlaksana"
                  name="Terlaksana"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="pertemuan_tersisa"
                  name="Tersisa"
                  fill="#CBD5E1"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Detailed Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Mata Kuliah</th>
                <th className="px-4 py-3">Dosen & Kelas</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Terlaksana</th>
                <th className="px-4 py-3">Belum/Absen</th>
                <th className="px-4 py-3">Tersisa</th>
                <th className="px-4 py-3">Progres</th>
                <th className="px-4 py-3">Sisa Pengganti</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    Memuat data...
                  </td>
                </tr>
              ) : (
                items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{c.nama_mk}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {c.kode_mk} · {c.sks} SKS
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div>
                        {c.dosen_nama}
                        {c.dosen_gelar ? `, ${c.dosen_gelar}` : ''}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Kelas {c.nama_kelas} · Sem {c.semester}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                      {c.target_pertemuan}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-emerald-600">
                      {c.pertemuan_terlaksana}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-red-600">
                      {c.pertemuan_belum_terlaksana + c.pertemuan_tidak_hadir}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                      {c.pertemuan_tersisa}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-blue-600"
                            style={{ width: `${Math.min(100, c.persentase_progres)}%` }}
                          />
                        </div>
                        <span className="font-mono font-medium tabular-nums text-slate-900">
                          {c.persentase_progres}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-amber-700">
                      {c.sisa_sks_pengganti} SKS
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
