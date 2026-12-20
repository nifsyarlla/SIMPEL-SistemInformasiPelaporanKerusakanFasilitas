import {
  BarChart3,
  Building2,
  ClipboardList,
  Home,
  ShieldCheck,
} from 'lucide-react';
import type { AppView, UserRole } from '../types';

interface BottomNavProps {
  currentView: AppView;
  onSelectView: (view: AppView) => void;
  activeRole: UserRole;
  pendingCount?: number;
}

interface BottomNavItem {
  id: AppView;
  label: string;
  icon: typeof Home;
  roles: UserRole[];
}

const ITEMS: BottomNavItem[] = [
  {
    id: 'ringkasan',
    label: 'Beranda',
    icon: Home,
    roles: ['guru', 'admin', 'petugas', 'kepala_sekolah'],
  },
  {
    id: 'laporan',
    label: 'Laporan',
    icon: ClipboardList,
    roles: ['guru', 'admin', 'petugas', 'kepala_sekolah'],
  },
  {
    id: 'evaluasi',
    label: 'Evaluasi',
    icon: BarChart3,
    roles: ['admin', 'kepala_sekolah'],
  },
  {
    id: 'fasilitas',
    label: 'Ruang',
    icon: Building2,
    roles: ['admin', 'kepala_sekolah'],
  },
  {
    id: 'pengguna',
    label: 'Akses',
    icon: ShieldCheck,
    roles: ['admin'],
  },
];

export function BottomNav({
  currentView,
  onSelectView,
  activeRole,
  pendingCount = 0,
}: BottomNavProps) {
  const visible = ITEMS.filter((item) => item.roles.includes(activeRole));

  return (
    <nav
      aria-label="Navigasi bawah"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0F274A] border-t border-white/10 pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="h-16 max-w-lg mx-auto px-2 flex items-center justify-around">
        {visible.map((item) => {
          const Icon = item.icon;
          const active = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className="flex flex-col items-center justify-center gap-1 min-w-[56px] px-2 py-1 rounded-xl transition-colors cursor-pointer"
            >
              <span
                className={`relative w-9 h-7 rounded-full flex items-center justify-center transition-colors ${
                  active ? 'bg-[#DCEBFA] text-[#0F274A]' : 'text-[#A9C8EB]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.id === 'laporan' && pendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-[#0F274A] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {pendingCount > 9 ? '9+' : pendingCount}
                  </span>
                )}
              </span>
              <span
                className={`text-[11px] leading-none whitespace-nowrap ${
                  active ? 'text-white font-semibold' : 'text-[#A9C8EB] font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
