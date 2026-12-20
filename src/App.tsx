import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Bell, Menu, X } from 'lucide-react';
import { BottomNav } from './components/BottomNav';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EvaluationView } from './components/EvaluationView';
import { FacilitiesView } from './components/FacilitiesView';
import { LoginView } from './components/LoginView';
import { ReportDetailDrawer } from './components/ReportDetailDrawer';
import { ReportFormView } from './components/ReportFormView';
import { ReportsTableView } from './components/ReportsTableView';
import { Sidebar } from './components/Sidebar';
import { UsersView } from './components/UsersView';
import { auth, signOutUser } from './firebase';
import {
  checkSeedStatus,
  ensureUserAccount,
  fetchFacilities,
  fetchPetugasDirectory,
  fetchSchoolSettings,
  seedSampleSchoolData,
  subscribeReportsByRole,
} from './lib/firestoreService';
import { extractErrorMessage } from './lib/format';
import {
  DEFAULT_SCHOOL_SETTINGS,
  ROLE_LABELS,
  type AppNotification,
  type AppView,
  type FacilityLocation,
  type FacilityReport,
  type SchoolSettings,
  type UserPrivate,
  type UserProfile,
  type UserRole,
} from './types';

const VIEW_TITLES: Record<AppView, string> = {
  ringkasan: 'Beranda',
  laporan: 'Daftar Laporan',
  buat_laporan: 'Lapor Baru',
  evaluasi: 'Evaluasi',
  fasilitas: 'Data Ruang',
  pengguna: 'Kelola Akses',
};

function SimpelApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [appUser, setAppUser] = useState<UserPrivate | null>(null);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);

  const [currentView, setCurrentView] = useState<AppView>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [reports, setReports] = useState<FacilityReport[]>([]);
  const [facilities, setFacilities] = useState<FacilityLocation[]>([]);
  const [petugasList, setPetugasList] = useState<UserProfile[]>([]);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>(
    DEFAULT_SCHOOL_SETTINGS
  );
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<AppNotification | null>(null);
  const prevReportsRef = useRef<Map<string, FacilityReport>>(new Map());
  const hasLoadedReportsRef = useRef(false);
  const notifDropdownRef = useRef<HTMLDivElement | null>(null);

  const [qrPrefill, setQrPrefill] = useState<{ location: string; building: string } | null>(null);
  const [pendingTicketCode, setPendingTicketCode] = useState<string | null>(null);

  const activeRole: UserRole =
    appUser?.role === 'admin' && previewRole ? previewRole : appUser?.role ?? 'guru';

  const loadUserAccount = useCallback(async (user: User) => {
    setAuthReady(false);
    try {
      const account = await ensureUserAccount({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || 'Pengguna',
      });

      // Inisialisasi satu kali laporan masuk awal SMKN 8 Padjajaran (dijaga sentinel doc meta/schoolSeedV3_smk)
      if (account.role === 'admin') {
        const alreadySeeded = await checkSeedStatus();
        if (!alreadySeeded) {
          await seedSampleSchoolData(account);
        }
      }

      setAppUser(account);
      setPreviewRole(account.role);
      setGlobalError(null);
    } catch (err) {
      setGlobalError(extractErrorMessage(err, 'Gagal memuat profil pengguna.'));
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setAppUser(null);
        setPreviewRole(null);
        setReports([]);
        setFacilities([]);
        setPetugasList([]);
        setSelectedReportId(null);
        setGlobalError(null);
        setAuthReady(true);
        return;
      }

      await loadUserAccount(user);
    });
    return unsub;
  }, [loadUserAccount]);

  // Tangkap parameter URL QR (?buat=1&ruang=...&gedung=... atau ?tiket=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const buat = params.get('buat');
    const ruang = params.get('ruang')?.trim() || '';
    const gedung = params.get('gedung')?.trim() || '';
    const tiket = params.get('tiket')?.trim() || '';

    if (buat === '1' && (ruang || gedung)) {
      setQrPrefill({ location: ruang, building: gedung });
      setCurrentView('buat_laporan');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (tiket) {
      setPendingTicketCode(tiket);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Tutup dropdown notifikasi saat klik di luar
  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  // Auto-tutup toast setelah beberapa detik
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadWorkspaceData = useCallback(async () => {
    if (!appUser) return;
    setLoadingData(true);
    setGlobalError(null);
    try {
      const [facData, petData, settingsData] = await Promise.all([
        fetchFacilities(),
        fetchPetugasDirectory(),
        fetchSchoolSettings(),
      ]);
      setFacilities(facData);
      setPetugasList(petData);
      setSchoolSettings(settingsData);
    } catch (err) {
      setGlobalError(extractErrorMessage(err, 'Gagal memuat data dari server.'));
    } finally {
      setLoadingData(false);
    }
  }, [appUser]);

  useEffect(() => {
    if (appUser) {
      loadWorkspaceData();
    }
  }, [appUser, loadWorkspaceData]);

  // Pembaruan laporan secara otomatis (real-time)
  useEffect(() => {
    if (!appUser) {
      prevReportsRef.current = new Map();
      hasLoadedReportsRef.current = false;
      setNotifications([]);
      setToast(null);
      return;
    }

    hasLoadedReportsRef.current = false;
    prevReportsRef.current = new Map();
    setLoadingData(true);

    const unsubscribe = subscribeReportsByRole(
      appUser.uid,
      appUser.role,
      (nextReports) => {
        if (hasLoadedReportsRef.current) {
          const prevMap = prevReportsRef.current;
          const freshItems: AppNotification[] = [];

          for (const rep of nextReports) {
            const old = prevMap.get(rep.id);
            if (!old) {
              freshItems.push({
                id: `new-${rep.id}-${Date.now()}`,
                reportId: rep.id,
                ticketCode: rep.ticketCode,
                title: 'Laporan Baru Masuk',
                message: `${rep.title} · ${rep.location}`,
                read: false,
                createdAt: Date.now(),
              });
            } else if (old.status !== rep.status) {
              freshItems.push({
                id: `st-${rep.id}-${rep.status}-${Date.now()}`,
                reportId: rep.id,
                ticketCode: rep.ticketCode,
                title: `Status Diubah: ${rep.status}`,
                message: `${rep.ticketCode} — ${rep.title}`,
                read: false,
                createdAt: Date.now(),
              });
            }
          }

          if (freshItems.length > 0) {
            setNotifications((prev) => [...freshItems, ...prev].slice(0, 20));
            setToast(freshItems[0]);
          }
        }

        const nextMap = new Map<string, FacilityReport>();
        nextReports.forEach((r) => nextMap.set(r.id, r));
        prevReportsRef.current = nextMap;
        hasLoadedReportsRef.current = true;
        setReports(nextReports);
        setLoadingData(false);
      },
      (err) => {
        setGlobalError(extractErrorMessage(err, 'Gagal terhubung ke pembaruan otomatis.'));
        setLoadingData(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [appUser]);

  // Buka otomatis laporan jika pengguna datang dari tautan QR tiket (?tiket=...)
  useEffect(() => {
    if (!pendingTicketCode || !appUser || reports.length === 0) return;
    const match = reports.find(
      (r) => r.ticketCode.toLowerCase() === pendingTicketCode.toLowerCase()
    );
    if (match) {
      setCurrentView('laporan');
      setSelectedReportId(match.id);
      setPendingTicketCode(null);
    }
  }, [pendingTicketCode, appUser, reports]);

  const handleSelectPreviewRole = (role: UserRole) => {
    setPreviewRole(role);
    if (role === 'guru' || role === 'petugas') {
      if (currentView === 'evaluasi' || currentView === 'fasilitas' || currentView === 'pengguna') {
        setCurrentView('ringkasan');
      }
    } else if (role === 'kepala_sekolah') {
      if (currentView === 'buat_laporan' || currentView === 'pengguna') {
        setCurrentView('ringkasan');
      }
    }
  };

  const handleReportCreated = async (newReportId: string) => {
    setQrPrefill(null);
    setCurrentView('laporan');
    setSelectedReportId(newReportId);
  };

  const handleOpenNotification = (notif: AppNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
    );
    setNotifOpen(false);
    setToast(null);
    setCurrentView('laporan');
    setSelectedReportId(notif.reportId);
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleLogout = async () => {
    await signOutUser();
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const locationSuggestions = useMemo(() => {
    const set = new Set<string>();
    facilities.forEach((f) => f.name.trim() && set.add(f.name.trim()));
    reports.forEach((r) => r.location.trim() && set.add(r.location.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [facilities, reports]);

  const buildingSuggestions = useMemo(() => {
    const set = new Set<string>();
    facilities.forEach((f) => f.building.trim() && set.add(f.building.trim()));
    reports.forEach((r) => r.building.trim() && set.add(r.building.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [facilities, reports]);

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) || null,
    [reports, selectedReportId]
  );

  const pendingCount = useMemo(() => {
    if (activeRole === 'admin') {
      return reports.filter((r) => r.status === 'Menunggu').length;
    }
    if (activeRole === 'petugas') {
      return reports.filter((r) => r.status === 'Diverifikasi' || r.status === 'Diproses').length;
    }
    return 0;
  }, [reports, activeRole]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#EAF3FC] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="text-lg font-bold tracking-tight text-[#0F274A]">SIMPEL</p>
          <p className="text-xs text-slate-500">Menyiapkan ruang kerja...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginView />;
  }

  if (!appUser) {
    return (
      <div className="min-h-screen bg-[#EAF3FC] flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white border border-[#CFE0F2] rounded-2xl p-6 text-center space-y-4">
          <div>
            <p className="text-lg font-bold tracking-tight text-[#0F274A]">SIMPEL</p>
            <h1 className="mt-2 text-base font-semibold text-[#0F274A]">
              Gagal Terhubung ke Server
            </h1>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              {globalError || 'Tidak dapat memuat data akun Anda saat ini. Periksa koneksi internet lalu coba lagi.'}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => loadUserAccount(firebaseUser)}
              className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#0F274A] rounded-xl hover:bg-[#163868] transition-colors cursor-pointer"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2.5 px-4 text-xs font-medium text-slate-700 bg-white border border-[#CFE0F2] rounded-xl hover:bg-[#EAF3FC] transition-colors cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EAF3FC] flex">
      <div className="app-shell contents">
      <Sidebar
        currentView={currentView}
        onSelectView={setCurrentView}
        user={appUser}
        schoolName={schoolSettings.schoolName}
        activeRole={activeRole}
        onChangePreviewRole={appUser.role === 'admin' ? handleSelectPreviewRole : undefined}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pendingCount={pendingCount}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-8 bg-white border-b border-[#CFE0F2] flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">SIMPEL</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {VIEW_TITLES[currentView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="relative" ref={notifDropdownRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifikasi laporan"
                className="relative p-2 text-slate-600 hover:text-[#0F274A] hover:bg-[#EAF3FC] rounded-lg transition-colors cursor-pointer"
              >
                <Bell className="w-4.5 h-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-[#CFE0F2] rounded-xl shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-2.5 border-b border-[#CFE0F2] bg-[#EAF3FC]/60 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F274A]">Notifikasi</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-medium text-[#0F274A] hover:underline cursor-pointer"
                      >
                        Tandai semua dibaca
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-xs text-slate-500 text-center">
                        Belum ada pembaruan baru.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleOpenNotification(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-[#EAF3FC]/60 transition-colors cursor-pointer ${
                            !n.read ? 'bg-[#EAF3FC]/40' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#0F274A]">{n.title}</p>
                            {!n.read && (
                              <span className="w-2 h-2 rounded-full bg-[#1E4D8C] shrink-0 mt-1" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="text-xs text-slate-500 whitespace-nowrap">
              {ROLE_LABELS[activeRole]}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-8 sm:pb-24 lg:pb-8 max-w-[1380px] w-full mx-auto">
          {globalError && (
            <div className="mb-6 p-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4">
              <span>{globalError}</span>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                className="font-semibold hover:underline shrink-0 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {currentView === 'ringkasan' && (
            <DashboardView
              user={appUser}
              activeRole={activeRole}
              reports={reports}
              schoolSettings={schoolSettings}
              loading={loadingData}
              onRefresh={loadWorkspaceData}
              onOpenReport={(r) => setSelectedReportId(r.id)}
              onNavigate={setCurrentView}
            />
          )}

          {currentView === 'laporan' && (
            <ReportsTableView
              reports={reports}
              loading={loadingData}
              activeRole={activeRole}
              onOpenReport={(r) => setSelectedReportId(r.id)}
            />
          )}

          {currentView === 'buat_laporan' && (
            <ReportFormView
              key={`${qrPrefill?.location || ''}|${qrPrefill?.building || ''}`}
              user={appUser}
              initialLocation={qrPrefill?.location}
              initialBuilding={qrPrefill?.building}
              locationSuggestions={locationSuggestions}
              buildingSuggestions={buildingSuggestions}
              onCancel={() => {
                setQrPrefill(null);
                setCurrentView('ringkasan');
              }}
              onCreated={handleReportCreated}
            />
          )}

          {currentView === 'evaluasi' && (
            <EvaluationView
              reports={reports}
              schoolSettings={schoolSettings}
              loading={loadingData}
            />
          )}

          {currentView === 'fasilitas' && (
            <FacilitiesView
              facilities={facilities}
              reports={reports}
              schoolName={schoolSettings.schoolName}
              isAdmin={appUser.role === 'admin' && activeRole === 'admin'}
              onReload={loadWorkspaceData}
            />
          )}

          {currentView === 'pengguna' && appUser.role === 'admin' && (
            <UsersView
              currentAdminUid={appUser.uid}
              schoolSettings={schoolSettings}
              onUsersUpdated={loadWorkspaceData}
              onSettingsUpdated={setSchoolSettings}
            />
          )}
        </main>
      </div>

      <BottomNav
        currentView={currentView}
        onSelectView={setCurrentView}
        activeRole={activeRole}
        pendingCount={pendingCount}
      />

      {/* Toast Pembaruan Otomatis */}
      {toast && (
        <div className="no-print fixed bottom-20 lg:bottom-6 right-4 z-40 max-w-xs w-full bg-[#0F274A] text-white rounded-xl shadow-xl border border-[#1E4D8C] p-3.5 flex items-start gap-3">
          <button
            type="button"
            onClick={() => handleOpenNotification(toast)}
            className="flex-1 text-left cursor-pointer"
          >
            <p className="text-xs font-semibold">{toast.title}</p>
            <p className="text-[11px] text-[#DCEBFA] mt-0.5 line-clamp-2">{toast.message}</p>
          </button>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup pemberitahuan"
            className="p-0.5 text-[#DCEBFA] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      </div>

      {selectedReport && (
        <ReportDetailDrawer
          report={selectedReport}
          schoolName={schoolSettings.schoolName}
          user={appUser}
          activeRole={activeRole}
          petugasList={petugasList}
          onClose={() => setSelectedReportId(null)}
          onUpdated={loadWorkspaceData}
          onDeleted={async () => {
            setSelectedReportId(null);
            await loadWorkspaceData();
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SimpelApp />
    </ErrorBoundary>
  );
}
