import { useMemo, useState } from 'react';
import { Download, RotateCcw, Search } from 'lucide-react';
import {
  downloadReportsCSV,
  formatMonthLabel,
  formatTanggal,
  getAvailableMonths,
  matchesDateRange,
  priorityTextColor,
  statusTextColor,
} from '../lib/format';
import {
  PRIORITY_LEVELS,
  REPORT_CATEGORIES,
  REPORT_STATUSES,
  type FacilityReport,
  type ReportStatus,
  type UserRole,
} from '../types';

interface ReportsTableViewProps {
  reports: FacilityReport[];
  loading: boolean;
  activeRole: UserRole;
  onOpenReport: (report: FacilityReport) => void;
}

export function ReportsTableView({
  reports,
  loading,
  activeRole,
  onOpenReport,
}: ReportsTableViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | ReportStatus>('Semua');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [priorityFilter, setPriorityFilter] = useState('Semua');
  const [monthFilter, setMonthFilter] = useState('Semua');
  const [fromDate, setFromDate] = useState('');
  const [toDateStr, setToDateStr] = useState('');

  const availableMonths = useMemo(() => getAvailableMonths(reports), [reports]);

  const countsByStatus = useMemo(() => {
    const map: Record<string, number> = { Semua: reports.length };
    for (const st of REPORT_STATUSES) {
      map[st] = reports.filter((r) => r.status === st).length;
    }
    return map;
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== 'Semua' && r.status !== statusFilter) return false;
      if (categoryFilter !== 'Semua' && r.category !== categoryFilter) return false;
      if (priorityFilter !== 'Semua') {
        const eff = r.priority !== 'Belum Dinilai' ? r.priority : r.urgency;
        if (r.priority !== priorityFilter && eff !== priorityFilter) return false;
      }
      if (!matchesDateRange(r, monthFilter, fromDate, toDateStr)) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.ticketCode.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.building.toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q) ||
        (r.assignedToName || '').toLowerCase().includes(q)
      );
    });
  }, [reports, searchQuery, statusFilter, categoryFilter, priorityFilter, monthFilter, fromDate, toDateStr]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            {activeRole === 'guru' ? 'Laporan Saya' : 'Daftar Laporan'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pilih baris laporan untuk melihat progres, memberi catatan, atau memperbarui status.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {(activeRole === 'admin' || activeRole === 'kepala_sekolah') && (
            <button
              type="button"
              onClick={() => downloadReportsCSV(filteredReports)}
              disabled={filteredReports.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-[#CFE0F2] rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh CSV
            </button>
          )}
        </div>
      </div>

      {/* Filter Status */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg overflow-x-auto">
        {(['Semua', ...REPORT_STATUSES] as const).map((tab) => {
          const active = statusFilter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-[#0F274A] shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{tab}</span>
              <span className="font-mono text-[11px] tabular-nums text-slate-400">
                {countsByStatus[tab] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Pencarian & Filter */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kode tiket, judul, ruangan, atau pelapor..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter kategori"
          className="px-3.5 py-2.5 text-sm bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A] cursor-pointer"
        >
          <option value="Semua">Semua Kategori</option>
          {REPORT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label="Filter prioritas"
          className="px-3.5 py-2.5 text-sm bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A] cursor-pointer"
        >
          <option value="Semua">Semua Prioritas</option>
          {PRIORITY_LEVELS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          value={monthFilter}
          onChange={(e) => {
            setMonthFilter(e.target.value);
            if (e.target.value !== 'Semua') {
              setFromDate('');
              setToDateStr('');
            }
          }}
          aria-label="Filter bulan"
          className="px-3.5 py-2.5 text-sm bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A] cursor-pointer"
        >
          <option value="Semua">Semua Bulan</option>
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
        </select>
        {(searchQuery ||
          statusFilter !== 'Semua' ||
          categoryFilter !== 'Semua' ||
          priorityFilter !== 'Semua' ||
          monthFilter !== 'Semua' ||
          fromDate ||
          toDateStr) && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('Semua');
              setCategoryFilter('Semua');
              setPriorityFilter('Semua');
              setMonthFilter('Semua');
              setFromDate('');
              setToDateStr('');
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-600 bg-white border border-[#CFE0F2] rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Rentang tanggal opsional */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
        <span className="font-medium text-slate-500">Rentang tanggal:</span>
        <input
          type="date"
          aria-label="Dari tanggal"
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
          aria-label="Sampai tanggal"
          value={toDateStr}
          onChange={(e) => {
            setToDateStr(e.target.value);
            if (e.target.value) setMonthFilter('Semua');
          }}
          className="px-3 py-1.5 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
        />
      </div>

      {/* Tabel Rapi 5 Kolom */}
      <div className="bg-white border border-[#CFE0F2] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-800">Belum ada laporan yang cocok</p>
            <p className="text-xs text-slate-500 mt-1">
              Coba ubah kata kunci pencarian atau filter status di atas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#CFE0F2] bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Kode</th>
                  <th className="py-3 px-4 min-w-[260px]">Judul & Lokasi</th>
                  <th className="py-3 px-4 whitespace-nowrap">Prioritas</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredReports.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => onOpenReport(r)}
                    className="hover:bg-[#DCEBFA]/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {r.ticketCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900 line-clamp-1">{r.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {r.location} · {r.category}
                        {r.assignedToName ? ` · Petugas: ${r.assignedToName}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span
                        className={priorityTextColor(
                          r.priority !== 'Belum Dinilai' ? r.priority : r.urgency
                        )}
                      >
                        {r.priority !== 'Belum Dinilai' ? r.priority : r.urgency}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                      <span className={statusTextColor(r.status)}>{r.status}</span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap text-right font-mono tabular-nums">
                      {formatTanggal(r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
