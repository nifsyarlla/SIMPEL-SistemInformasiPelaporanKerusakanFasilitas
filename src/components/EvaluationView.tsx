import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer, RotateCcw } from 'lucide-react';
import {
  calculateResolutionHours,
  downloadReportsCSV,
  formatDuration,
  formatMonthLabel,
  getAvailableMonths,
  matchesDateRange,
} from '../lib/format';
import {
  REPORT_CATEGORIES,
  REPORT_STATUSES,
  type FacilityReport,
  type SchoolSettings,
} from '../types';

interface EvaluationViewProps {
  reports: FacilityReport[];
  schoolSettings: SchoolSettings;
  loading: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  Menunggu: '#D97706',
  Diverifikasi: '#4F46E5',
  Diproses: '#0284C7',
  Selesai: '#16A34A',
  Ditolak: '#DC2626',
  Dibatalkan: '#94A3B8',
};

export function EvaluationView({
  reports,
  schoolSettings,
  loading,
}: EvaluationViewProps) {
  const [monthFilter, setMonthFilter] = useState('Semua');
  const [fromDate, setFromDate] = useState('');
  const [toDateStr, setToDateStr] = useState('');

  const availableMonths = useMemo(() => getAvailableMonths(reports), [reports]);

  const filteredReports = useMemo(
    () => reports.filter((r) => matchesDateRange(r, monthFilter, fromDate, toDateStr)),
    [reports, monthFilter, fromDate, toDateStr]
  );

  const periodLabel = useMemo(() => {
    if (monthFilter !== 'Semua') return formatMonthLabel(monthFilter);
    if (fromDate || toDateStr) return `${fromDate || 'Awal'} s/d ${toDateStr || 'Sekarang'}`;
    return 'Semua Periode';
  }, [monthFilter, fromDate, toDateStr]);

  const summary = useMemo(() => {
    const total = filteredReports.length;
    const selesaiList = filteredReports.filter((r) => r.status === 'Selesai');
    const belumSelesai = filteredReports.filter(
      (r) => r.status !== 'Selesai' && r.status !== 'Ditolak' && r.status !== 'Dibatalkan'
    ).length;
    const completionRate =
      total > 0 ? Math.round((selesaiList.length / total) * 100) : 0;

    const durations = selesaiList
      .map(calculateResolutionHours)
      .filter((h): h is number => h !== null);
    const avgHours =
      durations.length > 0
        ? durations.reduce((acc, v) => acc + v, 0) / durations.length
        : null;

    return {
      total,
      selesai: selesaiList.length,
      belumSelesai,
      completionRate,
      avgHours,
    };
  }, [filteredReports]);

  const byCategory = useMemo(() => {
    return REPORT_CATEGORIES.map((category) => ({
      name: category.replace(' & ', ' / '),
      jumlah: filteredReports.filter((r) => r.category === category).length,
    }))
      .filter((c) => c.jumlah > 0)
      .sort((a, b) => b.jumlah - a.jumlah);
  }, [filteredReports]);

  const byStatus = useMemo(() => {
    return REPORT_STATUSES.map((status) => ({
      name: status,
      jumlah: filteredReports.filter((r) => r.status === status).length,
      color: STATUS_COLORS[status] || '#64748B',
    }));
  }, [filteredReports]);

  const topLocations = useMemo(() => {
    const map = new Map<
      string,
      { location: string; building: string; total: number; open: number }
    >();
    for (const r of filteredReports) {
      const key = `${r.building}::${r.location}`;
      const existing = map.get(key) || {
        location: r.location,
        building: r.building,
        total: 0,
        open: 0,
      };
      existing.total += 1;
      if (r.status !== 'Selesai' && r.status !== 'Ditolak' && r.status !== 'Dibatalkan') existing.open += 1;
      map.set(key, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total || b.open - a.open)
      .slice(0, 8);
  }, [filteredReports]);

  const byBuilding = useMemo(() => {
    const map = new Map<
      string,
      {
        building: string;
        total: number;
        menunggu: number;
        aktif: number;
        selesai: number;
      }
    >();
    for (const r of filteredReports) {
      const existing = map.get(r.building) || {
        building: r.building,
        total: 0,
        menunggu: 0,
        aktif: 0,
        selesai: 0,
      };
      existing.total += 1;
      if (r.status === 'Selesai') existing.selesai += 1;
      else if (r.status === 'Menunggu') existing.menunggu += 1;
      else if (r.status !== 'Ditolak' && r.status !== 'Dibatalkan') existing.aktif += 1;
      map.set(r.building, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredReports]);

  return (
    <div className="space-y-6 print-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Evaluasi Fasilitas Sekolah
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {schoolSettings.schoolName} · Tahun Ajaran {schoolSettings.academicYear} · {periodLabel}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0 no-print">
          <button
            type="button"
            onClick={() => downloadReportsCSV(filteredReports)}
            disabled={filteredReports.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-[#CFE0F2] rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Rekap
          </button>
        </div>
      </div>

      {/* Filter Periode */}
      <div className="bg-white border border-[#CFE0F2] rounded-xl px-4 py-3 flex flex-wrap items-center gap-3 text-xs no-print">
        <span className="font-semibold text-[#0F274A]">Periode:</span>
        <select
          value={monthFilter}
          onChange={(e) => {
            setMonthFilter(e.target.value);
            if (e.target.value !== 'Semua') {
              setFromDate('');
              setToDateStr('');
            }
          }}
          aria-label="Filter bulan evaluasi"
          className="px-3 py-1.5 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A] cursor-pointer"
        >
          <option value="Semua">Semua Bulan</option>
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Dari tanggal evaluasi"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            if (e.target.value) setMonthFilter('Semua');
          }}
          className="px-3 py-1.5 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
        />
        <span className="text-slate-400">s/d</span>
        <input
          type="date"
          aria-label="Sampai tanggal evaluasi"
          value={toDateStr}
          onChange={(e) => {
            setToDateStr(e.target.value);
            if (e.target.value) setMonthFilter('Semua');
          }}
          className="px-3 py-1.5 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
        />
        {(monthFilter !== 'Semua' || fromDate || toDateStr) && (
          <button
            type="button"
            onClick={() => {
              setMonthFilter('Semua');
              setFromDate('');
              setToDateStr('');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-600 hover:text-[#0F274A] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Ringkasan Eksekutif (tanpa biaya & rating) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#CFE0F2] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Tingkat Penyelesaian</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-emerald-700">
            {loading ? '–' : `${summary.completionRate}%`}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {summary.selesai} dari {summary.total} laporan selesai
          </p>
        </div>

        <div className="bg-white border border-[#CFE0F2] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Belum Selesai</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-amber-700">
            {loading ? '–' : summary.belumSelesai}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Menunggu, diverifikasi &amp; diproses</p>
        </div>

        <div className="bg-white border border-[#CFE0F2] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Rata-rata Durasi</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-slate-900">
            {loading ? '–' : formatDuration(summary.avgHours)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Target sekolah: {schoolSettings.targetResolutionDays} hari
          </p>
        </div>
      </div>

      {filteredReports.length === 0 && !loading ? (
        <div className="bg-white border border-[#CFE0F2] rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-800">
            Belum ada data laporan untuk dievaluasi
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Grafik dan tabel rekap akan otomatis terisi setelah laporan kerusakan masuk.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#CFE0F2] rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Kerusakan per Kategori Fasilitas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-5">
                Jenis sarana yang paling sering dilaporkan rusak.
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byCategory} layout="vertical" margin={{ left: 16, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={120}
                      tick={{ fontSize: 11, fill: '#334155' }}
                    />
                    <Tooltip
                      contentStyle={{
                        fontSize: 12,
                        borderRadius: 8,
                        borderColor: '#E2E8F0',
                      }}
                    />
                    <Bar dataKey="jumlah" name="Laporan" fill="#1E4D8C" radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white border border-[#CFE0F2] rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Distribusi Status Laporan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 mb-5">
                Perbandingan laporan selesai dan yang masih ditindaklanjuti.
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byStatus} margin={{ left: 0, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        fontSize: 12,
                        borderRadius: 8,
                        borderColor: '#E2E8F0',
                      }}
                    />
                    <Bar dataKey="jumlah" name="Jumlah Laporan" radius={[4, 4, 0, 0]} barSize={38}>
                      {byStatus.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 bg-white border border-[#CFE0F2] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-900">
                  Rekap per Gedung / Area
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Jumlah laporan masuk dan status penyelesaian tiap gedung.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-[#CFE0F2] text-[11px] font-semibold text-slate-500">
                      <th className="py-3 px-4">Gedung / Area</th>
                      <th className="py-3 px-3 text-right">Total</th>
                      <th className="py-3 px-3 text-right">Menunggu</th>
                      <th className="py-3 px-3 text-right">Aktif</th>
                      <th className="py-3 px-4 text-right">Selesai</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {byBuilding.map((b) => (
                      <tr key={b.building}>
                        <td className="py-3 px-4 font-medium text-slate-900">{b.building}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                          {b.total}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700">
                          {b.menunggu}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-sky-700">
                          {b.aktif}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                          {b.selesai}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="lg:col-span-6 bg-white border border-[#CFE0F2] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-900">
                  Ruangan Paling Sering Dilaporkan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Prioritas pengecekan berkala sarana prasarana sekolah.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-[#CFE0F2] text-[11px] font-semibold text-slate-500">
                      <th className="py-3 px-4">Ruangan / Lokasi</th>
                      <th className="py-3 px-3">Gedung</th>
                      <th className="py-3 px-3 text-right">Total</th>
                      <th className="py-3 px-4 text-right">Belum Selesai</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topLocations.map((loc) => (
                      <tr key={`${loc.building}-${loc.location}`}>
                        <td className="py-3 px-4 font-medium text-slate-900">{loc.location}</td>
                        <td className="py-3 px-3 text-slate-500">{loc.building}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                          {loc.total}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                          {loc.open}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
