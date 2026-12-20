import { Check, X } from 'lucide-react';
import type { ReportStatus } from '../types';

const FLOW_STEPS: Array<{ status: ReportStatus; label: string }> = [
  { status: 'Menunggu', label: 'Menunggu' },
  { status: 'Diverifikasi', label: 'Diverifikasi' },
  { status: 'Diproses', label: 'Diproses' },
  { status: 'Selesai', label: 'Selesai' },
];

export function StatusStepper({ status }: { status: ReportStatus }) {
  if (status === 'Ditolak') {
    return (
      <div className="flex items-center gap-3 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
        <span className="w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0">
          <X className="w-3.5 h-3.5" />
        </span>
        <div>
          <p className="font-semibold">Laporan Ditolak</p>
          <p className="text-xs text-red-700 mt-0.5">
            Laporan tidak dapat diproses. Lihat alasan pada catatan Admin/TU di bawah.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'Dibatalkan') {
    return (
      <div className="flex items-center gap-3 p-3.5 bg-slate-100 border border-[#CFE0F2] rounded-lg text-sm text-slate-700">
        <span className="w-6 h-6 rounded-full bg-slate-500 text-white flex items-center justify-center shrink-0">
          <X className="w-3.5 h-3.5" />
        </span>
        <div>
          <p className="font-semibold text-slate-800">Laporan Dibatalkan</p>
          <p className="text-xs text-slate-600 mt-0.5">
            Laporan ini dibatalkan oleh pelapor sebelum diverifikasi Admin/TU.
          </p>
        </div>
      </div>
    );
  }

  const currentIndex = FLOW_STEPS.findIndex((s) => s.status === status);

  return (
    <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
      {FLOW_STEPS.map((step, idx) => {
        const isDone = idx < currentIndex || status === 'Selesai';
        const isCurrent = idx === currentIndex && status !== 'Selesai';
        return (
          <div key={step.status} className="flex items-center flex-1 min-w-0 last:flex-none">
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-semibold shrink-0 transition-colors ${
                  isDone
                    ? 'bg-emerald-600 text-white'
                    : isCurrent
                    ? 'bg-[#0F274A] text-white'
                    : 'bg-slate-100 text-slate-500 border border-[#CFE0F2]'
                }`}
              >
                {isDone ? <Check className="w-3.5 h-3.5" /> : idx + 1}
              </span>
              <span
                className={`text-xs whitespace-nowrap ${
                  isDone
                    ? 'text-emerald-800 font-medium'
                    : isCurrent
                    ? 'text-[#0F274A] font-semibold'
                    : 'text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </div>
            {idx < FLOW_STEPS.length - 1 && (
              <div
                className={`h-px flex-1 mx-3 min-w-4 ${
                  idx < currentIndex ? 'bg-emerald-500' : 'bg-slate-200'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
