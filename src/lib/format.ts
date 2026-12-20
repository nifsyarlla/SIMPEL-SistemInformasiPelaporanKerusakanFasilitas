import { format, formatDistanceToNow } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import type { Timestamp } from 'firebase/firestore';
import type { FacilityReport, PriorityLevel, ReportStatus, UrgencyLevel } from '../types';

export function toDate(ts?: Timestamp | null): Date | null {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate();
  return null;
}

export function formatTanggal(ts?: Timestamp | null, withTime = false): string {
  const d = toDate(ts);
  if (!d) return 'Baru saja';
  return format(d, withTime ? 'dd MMM yyyy, HH:mm' : 'dd MMM yyyy', {
    locale: localeId,
  });
}

export function formatWaktuRelatif(ts?: Timestamp | null): string {
  const d = toDate(ts);
  if (!d) return 'baru saja';
  return formatDistanceToNow(d, { addSuffix: true, locale: localeId });
}

export function generateTicketCode(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `SMP-${year}-${rand}`;
}

export function statusTextColor(status: ReportStatus): string {
  switch (status) {
    case 'Menunggu':
      return 'text-amber-700';
    case 'Diverifikasi':
      return 'text-indigo-700';
    case 'Diproses':
      return 'text-sky-700';
    case 'Selesai':
      return 'text-emerald-700';
    case 'Ditolak':
      return 'text-red-700';
    case 'Dibatalkan':
      return 'text-slate-500';
  }
}

export function priorityTextColor(priority: PriorityLevel | UrgencyLevel): string {
  switch (priority) {
    case 'Darurat':
      return 'text-red-700 font-semibold';
    case 'Tinggi':
      return 'text-orange-700 font-medium';
    case 'Sedang':
      return 'text-amber-700';
    case 'Rendah':
      return 'text-slate-600';
    case 'Belum Dinilai':
      return 'text-slate-400';
  }
}

export function calculateResolutionHours(report: FacilityReport): number | null {
  const start = toDate(report.createdAt);
  const end = toDate(report.completedAt);
  if (!start || !end) return null;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return null;
  return diffMs / (1000 * 60 * 60);
}

export function formatDuration(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours)) return '-';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} mnt`;
  if (hours < 24) return `${hours.toFixed(1)} jam`;
  return `${(hours / 24).toFixed(1)} hari`;
}

export function extractErrorMessage(error: unknown, fallback = 'Terjadi kesalahan sistem.'): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message);
      if (typeof parsed?.error === 'string') {
        if (parsed.error.toLowerCase().includes('quota')) {
          return 'Kuota harian database tercapai. Silakan coba lagi besok.';
        }
        if (
          parsed.error.toLowerCase().includes('offline') ||
          parsed.error.toLowerCase().includes('could not reach')
        ) {
          return 'Tidak dapat terhubung ke server database. Periksa koneksi internet Anda lalu coba lagi.';
        }
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Akses ditolak. Pastikan peran akun Anda memiliki izin untuk tindakan ini.';
        }
        return parsed.error;
      }
    } catch {
      return error.message || fallback;
    }
  }
  return fallback;
}

export function downloadReportsCSV(reports: FacilityReport[]): void {
  const headers = [
    'Kode Tiket',
    'Judul',
    'Kategori',
    'Gedung',
    'Ruangan/Lokasi',
    'Urgensi Pelapor',
    'Prioritas Admin',
    'Status',
    'Pelapor',
    'Unit Pelapor',
    'Petugas Sarpras',
    'Tanggal Lapor',
    'Tanggal Selesai',
    'Catatan Hasil Perbaikan',
  ];

  const escapeCsv = (v: string | number) => {
    const str = String(v ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = reports.map((r) => [
    r.ticketCode,
    r.title,
    r.category,
    r.building,
    r.location,
    r.urgency,
    r.priority,
    r.status,
    r.reporterName,
    r.reporterUnit,
    r.assignedToName || 'Petugas Sarpras',
    formatTanggal(r.createdAt, true),
    r.completedAt ? formatTanggal(r.completedAt, true) : '-',
    r.resolutionNote || '-',
  ]);

  const csvContent =
    '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rekap-laporan-simpel-${format(new Date(), 'yyyy-MM-dd')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getMonthKey(ts?: Timestamp | null): string | null {
  const d = toDate(ts);
  if (!d) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return format(new Date(y, m - 1, 1), 'MMMM yyyy', { locale: localeId });
}

export function getAvailableMonths(reports: FacilityReport[]): string[] {
  const set = new Set<string>();
  for (const r of reports) {
    const key = getMonthKey(r.createdAt);
    if (key) set.add(key);
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function matchesDateRange(
  report: FacilityReport,
  monthFilter: string,
  fromDate: string,
  toDateStr: string
): boolean {
  const d = toDate(report.createdAt);
  if (monthFilter !== 'Semua') {
    if (!d) return false;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (key !== monthFilter) return false;
  }
  if (fromDate) {
    if (!d) return false;
    const start = new Date(`${fromDate}T00:00:00`);
    if (d < start) return false;
  }
  if (toDateStr) {
    if (!d) return false;
    const end = new Date(`${toDateStr}T23:59:59.999`);
    if (d > end) return false;
  }
  return true;
}

