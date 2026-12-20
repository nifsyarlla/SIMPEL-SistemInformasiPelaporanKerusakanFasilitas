import { useMemo } from 'react';
import { ArrowRight, Plus, RefreshCw } from 'lucide-react';
import {
  formatWaktuRelatif,
  priorityTextColor,
  statusTextColor,
} from '../lib/format';
import {
  REPORT_CATEGORIES,
  ROLE_LABELS,
  type AppView,
  type FacilityReport,
  type SchoolSettings,
  type UserPrivate,
  type UserRole,
} from '../types';

interface DashboardViewProps {
  user: UserPrivate;
  activeRole: UserRole;
  reports: FacilityReport[];
  schoolSettings: SchoolSettings;
  loading: boolean;
  onRefresh: () => void;
  onOpenReport: (report: FacilityReport) => void;
  onNavigate: (view: AppView) => void;
}

const FLOW_GUIDE = [
  { num: '1', label: 'Laporan Masuk', note: 'Guru / pegawai melapor' },
  { num: '2', label: 'Verifikasi TU', note: 'Atur prioritas & petugas' },
  { num: '3', label: 'Perbaikan', note: 'Ditangani petugas sarpras' },
  { num: '4', label: 'Selesai', note: 'Konfirmasi & evaluasi' },
];

export function DashboardView({
  user,
  activeRole,
  reports,
  schoolSettings,
  loading,
  onRefresh,
  onOpenReport,
  onNavigate,
}: DashboardViewProps) {
  const firstName = user.displayName.split(' ')[0] || user.displayName;

  const stats = useMemo(() => {
    const menunggu = reports.filter((r) => r.status === 'Menunggu').length;
    const aktif = reports.filter(
      (r) => r.status === 'Diverifikasi' || r.status === 'Diproses'
    ).length;
    const selesai = reports.filter((r) => r.status === 'Selesai').length;
    const tinggi = reports.filter(
      (r) =>
        r.status !== 'Selesai' &&
        r.status !== 'Ditolak' &&
        r.status !== 'Dibatalkan' &&
        (r.priority === 'Darurat' ||
          r.priority === 'Tinggi' ||
          (r.priority === 'Belum Dinilai' &&
            (r.urgency === 'Darurat' || r.urgency === 'Tinggi')))
    ).length;
    return { total: reports.length, menunggu, aktif, selesai, tinggi };
  }, [reports]);

  const queue = useMemo(() => {
    if (activeRole === 'admin') {
      return {
        title: 'Laporan Masuk Perlu Ditindaklanjuti',
        subtitle: 'Klik laporan untuk langsung memverifikasi, memilih petugas, atau mengubah status.',
        empty: 'Semua laporan masuk sudah ditangani.',
        items: reports
          .filter((r) => r.status === 'Menunggu' || r.status === 'Diverifikasi')
          .slice(0, 6),
      };
    }
    if (activeRole === 'petugas') {
      return {
        title: 'Daftar Tugas Perbaikan',
        subtitle: 'Laporan yang sudah diverifikasi dan perlu dikerjakan.',
        empty: 'Belum ada tugas aktif saat ini.',
        items: reports
          .filter((r) => r.status === 'Diverifikasi' || r.status === 'Diproses')
          .slice(0, 6),
      };
    }
    if (activeRole === 'kepala_sekolah') {
      return {
        title: 'Laporan Prioritas Tinggi',
        subtitle: 'Daftar kerusakan penting yang masih dalam penanganan.',
        empty: 'Tidak ada laporan prioritas tinggi yang tertunda.',
        items: reports
          .filter(
            (r) =>
              r.status !== 'Selesai' &&
              r.status !== 'Ditolak' &&
              r.status !== 'Dibatalkan' &&
              (r.priority === 'Darurat' ||
                r.priority === 'Tinggi' ||
                r.urgency === 'Darurat' ||
                r.urgency === 'Tinggi')
          )
          .slice(0, 6),
      };
    }
    return {
      title: 'Laporan Terbaru Anda',
      subtitle: 'Pantau perkembangan setiap laporan yang Anda kirim.',
      empty: 'Anda belum membuat laporan kerusakan.',
      items: reports.slice(0, 6),
    };
  }, [activeRole, reports]);

  const categorySummary = useMemo(() => {
    const items = REPORT_CATEGORIES.map((category) => ({
      category,
      count: reports.filter((r) => r.category === category).length,
    }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count);
    const max = Math.max(1, ...items.map((i) => i.count));
    return items.map((i) => ({ ...i, pct: Math.round((i.count / max) * 100) }));
  }, [reports]);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Halo, {firstName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {schoolSettings.schoolName} · {ROLE_LABELS[activeRole]}
            {user.role === 'admin' && activeRole !== 'admin' ? ' (Mode Pratinjau)' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-[#CFE0F2] rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
          {activeRole !== 'kepala_sekolah' && (
            <button
              type="button"
              onClick={() => onNavigate('buat_laporan')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Lapor Baru
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Alur */}
      <div className="bg-white border border-[#CFE0F2] rounded-xl px-5 py-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {FLOW_GUIDE.map((step) => (
            <div key={step.num} className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#DCEBFA] text-[#0F274A] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                {step.num}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">{step.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{step.note}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4 Kartu Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#CFE0F2] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Menunggu</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-amber-700">
            {loading ? '–' : stats.menunggu}
          </p>
          <p className="mt-1 text-xs text-slate-500">Perlu diverifikasi</p>
        </div>

        <div className="bg-white border border-[#CFE0F2] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Sedang Ditangani</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#0F274A]">
            {loading ? '–' : stats.aktif}
          </p>
          <p className="mt-1 text-xs text-slate-500">Diverifikasi & diproses</p>
        </div>

        <div className="bg-white border border-[#CFE0F2] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Selesai</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-emerald-700">
            {loading ? '–' : stats.selesai}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.total > 0 ? `${Math.round((stats.selesai / stats.total) * 100)}% dari ${stats.total}` : 'Belum ada data'}
          </p>
        </div>

        <div className="bg-white border border-[#CFE0F2] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Prioritas Tinggi</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-red-700">
            {loading ? '–' : stats.tinggi}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Target {schoolSettings.targetResolutionDays} hari selesai
          </p>
        </div>
      </div>

      {/* Konten 2 Kolom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white border border-[#CFE0F2] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{queue.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{queue.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F274A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Semua
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : queue.items.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-slate-600">{queue.empty}</p>
              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="mt-3 text-xs font-semibold text-[#0F274A] hover:underline cursor-pointer"
              >
                Lihat seluruh riwayat laporan
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {queue.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenReport(item)}
                  className="w-full text-left px-6 py-4 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-500 truncate">
                      <span className="font-mono text-slate-600">{item.ticketCode}</span>
                      {' · '}
                      {item.location}
                      {' · '}
                      {formatWaktuRelatif(item.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs shrink-0">
                    <span
                      className={priorityTextColor(
                        item.priority !== 'Belum Dinilai' ? item.priority : item.urgency
                      )}
                    >
                      {item.priority !== 'Belum Dinilai' ? item.priority : item.urgency}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      /
                    </span>
                    <span className={`font-semibold ${statusTextColor(item.status)}`}>
                      {item.status}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-4 bg-white border border-[#CFE0F2] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Kategori Terbanyak</h2>
              <p className="text-xs text-slate-500 mt-0.5">Sebaran kerusakan saat ini.</p>
            </div>
            {(activeRole === 'admin' || activeRole === 'kepala_sekolah') && (
              <button
                type="button"
                onClick={() => onNavigate('evaluasi')}
                className="text-xs font-semibold text-[#0F274A] hover:underline cursor-pointer shrink-0"
              >
                Evaluasi
              </button>
            )}
          </div>

          {categorySummary.length === 0 ? (
            <p className="py-6 text-xs text-slate-500">Belum ada data kategori.</p>
          ) : (
            <div className="space-y-3.5">
              {categorySummary.map((item) => (
                <div key={item.category}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{item.category}</span>
                    <span className="font-mono tabular-nums text-slate-500">{item.count}</span>
                  </div>
                  <div className="h-2 bg-[#DCEBFA] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1E4D8C] rounded-full transition-all duration-300"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
