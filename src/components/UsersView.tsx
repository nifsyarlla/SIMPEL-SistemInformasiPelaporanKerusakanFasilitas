import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Minus, RefreshCw, Search } from 'lucide-react';
import {
  adminUpdateUserRole,
  fetchAllUsersForAdmin,
  saveSchoolSettings,
} from '../lib/firestoreService';
import { extractErrorMessage } from '../lib/format';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  ROLE_LABELS,
  type SchoolSettings,
  type UserPrivate,
  type UserRole,
} from '../types';

interface UsersViewProps {
  currentAdminUid: string;
  schoolSettings: SchoolSettings;
  onUsersUpdated: () => Promise<void>;
  onSettingsUpdated: (next: SchoolSettings) => void;
}

const ALL_ROLES: UserRole[] = ['guru', 'admin', 'petugas', 'kepala_sekolah'];

const PERMISSION_MATRIX: Array<{
  feature: string;
  guru: boolean;
  admin: boolean;
  petugas: boolean;
  kepala_sekolah: boolean;
}> = [
  { feature: 'Membuat laporan kerusakan baru', guru: true, admin: true, petugas: true, kepala_sekolah: false },
  { feature: 'Membatalkan laporan sendiri (saat Menunggu)', guru: true, admin: true, petugas: true, kepala_sekolah: false },
  { feature: 'Melihat riwayat laporan sendiri', guru: true, admin: true, petugas: true, kepala_sekolah: true },
  { feature: 'Melihat seluruh laporan sekolah', guru: false, admin: true, petugas: false, kepala_sekolah: true },
  { feature: 'Memverifikasi & menentukan prioritas', guru: false, admin: true, petugas: false, kepala_sekolah: false },
  { feature: 'Menugaskan Petugas Sarpras', guru: false, admin: true, petugas: false, kepala_sekolah: false },
  { feature: 'Memperbarui progres perbaikan lapangan', guru: false, admin: true, petugas: true, kepala_sekolah: false },
  { feature: 'Melihat grafik evaluasi & unduh CSV', guru: false, admin: true, petugas: false, kepala_sekolah: true },
  { feature: 'Mengelola master ruang & fasilitas', guru: false, admin: true, petugas: false, kepala_sekolah: false },
  { feature: 'Mengatur peran akun & pengaturan sekolah', guru: false, admin: true, petugas: false, kepala_sekolah: false },
];

type AccessTab = 'akun' | 'izin' | 'pengaturan';

export function UsersView({
  currentAdminUid,
  schoolSettings,
  onUsersUpdated,
  onSettingsUpdated,
}: UsersViewProps) {
  const [tab, setTab] = useState<AccessTab>('akun');
  const [users, setUsers] = useState<UserPrivate[]>([]);
  const [drafts, setDrafts] = useState<
    Record<string, { role: UserRole; unit: string; displayName: string }>
  >({});
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'semua' | UserRole>('semua');
  const [loading, setLoading] = useState(true);
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // School settings draft
  const [schoolName, setSchoolName] = useState(schoolSettings.schoolName);
  const [academicYear, setAcademicYear] = useState(schoolSettings.academicYear);
  const [targetDays, setTargetDays] = useState(String(schoolSettings.targetResolutionDays));
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSchoolName(schoolSettings.schoolName);
    setAcademicYear(schoolSettings.academicYear);
    setTargetDays(String(schoolSettings.targetResolutionDays));
  }, [schoolSettings]);

  const loadUsers = async () => {
    setLoading(true);
    setNotice(null);
    try {
      const list = await fetchAllUsersForAdmin();
      list.sort((a, b) => a.displayName.localeCompare(b.displayName));
      setUsers(list);
      const nextDrafts: Record<string, { role: UserRole; unit: string; displayName: string }> = {};
      for (const u of list) {
        nextDrafts[u.uid] = {
          role: u.role,
          unit: u.unit || '',
          displayName: u.displayName,
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'semua' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.unit || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  const handleSaveUser = async (u: UserPrivate) => {
    const draft = drafts[u.uid];
    if (!draft) return;
    setSavingUid(u.uid);
    setNotice(null);
    try {
      await adminUpdateUserRole({
        targetUid: u.uid,
        role: draft.role,
        unit: draft.unit,
        displayName: draft.displayName,
      });
      await loadUsers();
      await onUsersUpdated();
      setNotice({ type: 'ok', text: `Akses untuk ${draft.displayName} berhasil disimpan.` });
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setSavingUid(null);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setNotice(null);
    try {
      const parsedDays = Math.min(90, Math.max(1, Math.round(Number(targetDays) || 3)));
      await saveSchoolSettings({
        actorUid: currentAdminUid,
        schoolName,
        academicYear,
        targetResolutionDays: parsedDays,
      });
      onSettingsUpdated({
        schoolName: schoolName.trim(),
        academicYear: academicYear.trim(),
        targetResolutionDays: parsedDays,
      });
      setNotice({ type: 'ok', text: 'Pengaturan sekolah berhasil disimpan.' });
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Kelola Akses &amp; Pengaturan
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Atur peran setiap pengguna, pahami batas izin akses, serta sesuaikan informasi sekolah.
          </p>
        </div>
        {tab === 'akun' && (
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-[#CFE0F2] rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        )}
      </div>

      {/* Tab Navigasi */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg overflow-x-auto max-w-full">
        {(
          [
            { id: 'akun', label: 'Akun & Peran' },
            { id: 'izin', label: 'Matriks Hak Akses' },
            { id: 'pengaturan', label: 'Pengaturan Sekolah' },
          ] as Array<{ id: AccessTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setNotice(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? 'bg-white text-[#0F274A] shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`p-3.5 text-xs rounded-lg border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* TAB 1: AKUN & PERAN */}
      {tab === 'akun' && (
        <div className="space-y-4">
          <div className="bg-[#DCEBFA]/65 border border-[#C9DCEF] rounded-xl px-5 py-4">
            <p className="text-xs font-semibold text-[#0F274A]">
              Cara Memberi Akses ke Guru, Pegawai, Sarpras &amp; Kepala Sekolah
            </p>
            <ol className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#163868]">
              <li>
                <span className="font-mono font-semibold text-[#0F274A]">1.</span> Bagikan tautan aplikasi ini kepada pegawai sekolah.
              </li>
              <li>
                <span className="font-mono font-semibold text-[#0F274A]">2.</span> Minta mereka masuk memakai <strong>Masuk dengan Google</strong> (otomatis terdaftar sebagai <em>Guru / Pegawai</em>).
              </li>
              <li>
                <span className="font-mono font-semibold text-[#0F274A]">3.</span> Pilih peran sesuai tugas di tabel bawah, lalu klik <strong>Simpan</strong>.
              </li>
            </ol>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, email, atau unit..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'semua' | UserRole)}
              className="px-3.5 py-2 text-sm bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A] cursor-pointer"
            >
              <option value="semua">Semua Peran</option>
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#CFE0F2] rounded-xl overflow-hidden">
            {loading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
                ))}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-600">
                Tidak ada akun yang sesuai dengan filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-[#CFE0F2] text-[11px] font-semibold text-slate-500">
                      <th className="py-3 px-4 min-w-[200px]">Nama &amp; Email</th>
                      <th className="py-3 px-4 min-w-[160px]">Unit / Bagian</th>
                      <th className="py-3 px-4 min-w-[170px]">Peran Akses</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => {
                      const draft = drafts[u.uid] || {
                        role: u.role,
                        unit: u.unit || '',
                        displayName: u.displayName,
                      };
                      const isDirty =
                        draft.role !== u.role ||
                        draft.unit !== (u.unit || '') ||
                        draft.displayName !== u.displayName;
                      const isPrimaryAdmin =
                        u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

                      return (
                        <tr key={u.uid}>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">
                              {u.displayName}
                              {u.uid === currentAdminUid ? ' (Anda)' : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{u.email}</p>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              value={draft.unit}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [u.uid]: { ...draft, unit: e.target.value },
                                }))
                              }
                              placeholder="Mis. Tata Usaha"
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CFE0F2] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={draft.role}
                              disabled={isPrimaryAdmin}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [u.uid]: { ...draft, role: e.target.value as UserRole },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CFE0F2] rounded-md disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
                            >
                              {ALL_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={!isDirty || savingUid === u.uid}
                              onClick={() => handleSaveUser(u)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F274A] rounded-md hover:bg-[#163868] disabled:bg-slate-200 disabled:text-slate-400 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {savingUid === u.uid ? 'Menyimpan...' : 'Simpan'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Akun baru yang masuk melalui Google otomatis berstatus <strong>Guru / Pegawai</strong> sampai Admin/TU mengubah perannya di sini.
          </p>
        </div>
      )}

      {/* TAB 2: MATRIKS HAK AKSES */}
      {tab === 'izin' && (
        <div className="bg-white border border-[#CFE0F2] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Rincian Hak Akses Setiap Peran
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pembatasan akses diterapkan langsung pada aturan keamanan database agar data sekolah tetap aman.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/70 border-b border-[#CFE0F2] text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-5 min-w-[240px]">Fitur / Tindakan</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Guru / Pegawai</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Admin / TU</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Petugas Sarpras</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Kepala Sekolah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PERMISSION_MATRIX.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-50/60">
                    <td className="py-3 px-5 font-medium text-slate-800">{row.feature}</td>
                    {ALL_ROLES.map((roleKey) => {
                      const allowed = row[roleKey];
                      return (
                        <td key={roleKey} className="py-3 px-4 text-center">
                          {allowed ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-50 text-emerald-700">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-6 h-6 text-slate-300">
                              <Minus className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PENGATURAN SEKOLAH */}
      {tab === 'pengaturan' && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-xl bg-white border border-[#CFE0F2] rounded-xl p-6 space-y-5"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Identitas &amp; Target Layanan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ditampilkan pada Beranda dan header cetak Laporan Evaluasi.
            </p>
          </div>

          <div>
            <label htmlFor="school-name" className="block text-xs font-semibold text-slate-800 mb-1.5">
              Nama Sekolah
            </label>
            <input
              id="school-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="academic-year" className="block text-xs font-semibold text-slate-800 mb-1.5">
                Tahun Ajaran
              </label>
              <input
                id="academic-year"
                type="text"
                required
                minLength={4}
                maxLength={20}
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2026/2027"
                className="w-full px-3.5 py-2.5 text-sm border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
              />
            </div>

            <div>
              <label htmlFor="target-days" className="block text-xs font-semibold text-slate-800 mb-1.5">
                Target Penyelesaian (Hari)
              </label>
              <input
                id="target-days"
                type="number"
                required
                min={1}
                max={90}
                value={targetDays}
                onChange={(e) => setTargetDays(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] disabled:opacity-60 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
