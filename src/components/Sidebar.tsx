import {
  BarChart3,
  Building2,
  ClipboardList,
  Home,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ROLE_LABELS, type AppView, type UserPrivate, type UserRole } from '../types';

interface SidebarProps {
  currentView: AppView;
  onSelectView: (view: AppView) => void;
  user: UserPrivate;
  schoolName: string;
  activeRole: UserRole;
  onChangePreviewRole?: (role: UserRole) => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pendingCount?: number;
}

interface NavItem {
  id: AppView;
  label: string;
  icon: typeof Home;
  roles: UserRole[];
  group: 'utama' | 'kelola';
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'ringkasan',
    label: 'Beranda',
    icon: Home,
    roles: ['guru', 'admin', 'petugas', 'kepala_sekolah'],
    group: 'utama',
  },
  {
    id: 'laporan',
    label: 'Daftar Laporan',
    icon: ClipboardList,
    roles: ['guru', 'admin', 'petugas', 'kepala_sekolah'],
    group: 'utama',
  },
  {
    id: 'evaluasi',
    label: 'Evaluasi',
    icon: BarChart3,
    roles: ['admin', 'kepala_sekolah'],
    group: 'kelola',
  },
  {
    id: 'fasilitas',
    label: 'Data Ruang',
    icon: Building2,
    roles: ['admin', 'kepala_sekolah'],
    group: 'kelola',
  },
  {
    id: 'pengguna',
    label: 'Kelola Akses',
    icon: ShieldCheck,
    roles: ['admin'],
    group: 'kelola',
  },
];

export function Sidebar({
  currentView,
  onSelectView,
  user,
  schoolName,
  activeRole,
  onChangePreviewRole,
  onLogout,
  mobileOpen,
  onCloseMobile,
  pendingCount = 0,
}: SidebarProps) {
  const isRealAdmin = user.role === 'admin';
  const mainItems = NAV_ITEMS.filter((i) => i.group === 'utama' && i.roles.includes(activeRole));
  const manageItems = NAV_ITEMS.filter((i) => i.group === 'kelola' && i.roles.includes(activeRole));

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const active = currentView === item.id;
    const label =
      item.id === 'laporan' && activeRole === 'guru' ? 'Laporan Saya' : item.label;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectView(item.id);
          onCloseMobile();
        }}
        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
          active
            ? 'bg-[#DCEBFA] text-[#0F274A] font-semibold'
            : 'text-[#CFE2F6] hover:bg-white/10 hover:text-white font-medium'
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${active ? 'text-[#0F274A]' : 'text-[#8EB2DA]'}`}
          />
          <span className="truncate">{label}</span>
        </span>
        {item.id === 'laporan' && pendingCount > 0 && (
          <span
            className={`font-mono text-xs tabular-nums font-semibold shrink-0 ${
              active ? 'text-[#B45309]' : 'text-[#FCD34D]'
            }`}
          >
            {pendingCount}
          </span>
        )}
      </button>
    );
  };

  const content = (
    <div className="flex flex-col h-full bg-[#0F274A] text-white border-r border-[#0B1E3D]">
      {/* Brand */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectView('ringkasan');
            onCloseMobile();
          }}
          className="text-left focus-visible:outline-none cursor-pointer min-w-0"
        >
          <span className="text-lg font-bold tracking-tight text-white block leading-none">
            SIMPEL
          </span>
          <span className="text-[11px] text-[#A9C8EB] block truncate mt-1">
            {schoolName}
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="lg:hidden p-1.5 text-[#A9C8EB] hover:text-white rounded-md cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Menu */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div className="space-y-1">
          <p className="px-3 mb-2 text-[11px] font-semibold text-[#8EB2DA]">Menu Utama</p>
          {mainItems.map(renderItem)}
        </div>

        {manageItems.length > 0 && (
          <div className="space-y-1 pt-3 border-t border-white/10">
            <p className="px-3 mb-2 mt-1 text-[11px] font-semibold text-[#8EB2DA]">
              Pengelolaan
            </p>
            {manageItems.map(renderItem)}
          </div>
        )}
      </nav>

      {/* Pratinjau Peran khusus Admin */}
      {isRealAdmin && onChangePreviewRole && (
        <div className="px-4 py-3 border-t border-white/10">
          <label
            htmlFor="preview-role-select"
            className="block text-[11px] font-medium text-[#A9C8EB] mb-1.5"
          >
            Lihat Sebagai Peran
          </label>
          <select
            id="preview-role-select"
            value={activeRole}
            onChange={(e) => onChangePreviewRole(e.target.value as UserRole)}
            className="w-full px-2.5 py-2 text-xs font-medium text-white bg-[#163868] border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#93C5FD]/40 cursor-pointer"
          >
            <option value="admin" className="text-slate-900 bg-white">Admin / TU</option>
            <option value="guru" className="text-slate-900 bg-white">Guru / Pegawai</option>
            <option value="petugas" className="text-slate-900 bg-white">Petugas Sarpras</option>
            <option value="kepala_sekolah" className="text-slate-900 bg-white">Kepala Sekolah</option>
          </select>
        </div>
      )}

      {/* Akun & Keluar */}
      <div className="p-4 border-t border-white/10 shrink-0 bg-[#0B1E3D]/40">
        <div className="mb-3 min-w-0">
          <p className="text-sm font-semibold text-white truncate">{user.displayName}</p>
          <p className="text-xs text-[#A9C8EB] truncate mt-0.5">
            {ROLE_LABELS[user.role]}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0F274A] bg-[#DCEBFA] rounded-lg hover:bg-white transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0 no-print">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-[#061224]/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] z-10 shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
