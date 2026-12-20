import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Printer, QrCode, Trash2, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { createFacility, deleteFacility, updateFacility } from '../lib/firestoreService';
import { extractErrorMessage } from '../lib/format';
import {
  FACILITY_TYPES,
  LIMITS,
  type FacilityLocation,
  type FacilityReport,
  type FacilityType,
} from '../types';

interface FacilitiesViewProps {
  facilities: FacilityLocation[];
  reports: FacilityReport[];
  schoolName: string;
  isAdmin: boolean;
  onReload: () => Promise<void>;
}

export function FacilitiesView({
  facilities,
  reports,
  schoolName,
  isAdmin,
  onReload,
}: FacilitiesViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FacilityLocation | null>(null);
  const [name, setName] = useState('');
  const [building, setBuilding] = useState('Gedung MPLB');
  const [floor, setFloor] = useState('Lantai 1');
  const [type, setType] = useState<FacilityType>('Ruang Kelas');
  const [assetCount, setAssetCount] = useState('30');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [qrTarget, setQrTarget] = useState<FacilityLocation | 'all' | null>(null);

  const buildRoomReportUrl = (f: FacilityLocation) =>
    `${window.location.origin}/?buat=1&ruang=${encodeURIComponent(f.name)}&gedung=${encodeURIComponent(f.building)}`;

  const handlePrintQr = () => {
    const cleanup = () => {
      document.body.classList.remove('printing-qr');
      window.removeEventListener('afterprint', cleanup);
    };
    document.body.classList.remove('printing-receipt');
    document.body.classList.add('printing-qr');
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 60);
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setBuilding('Gedung MPLB');
    setFloor('Lantai 1');
    setType('Ruang Kelas');
    setAssetCount('30');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const openEdit = (f: FacilityLocation) => {
    setEditing(f);
    setName(f.name);
    setBuilding(f.building);
    setFloor(f.floor);
    setType(f.type);
    setAssetCount(String(f.assetCount || 0));
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (name.trim().length < 2) {
      setErrorMsg('Nama ruangan minimal 2 karakter.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name,
        building,
        floor,
        type,
        assetCount: Number(assetCount) || 0,
      };
      if (editing) {
        await updateFacility(editing.id, payload);
      } else {
        await createFacility(payload);
      }
      setFormOpen(false);
      await onReload();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await deleteFacility(id);
      setConfirmDeleteId(null);
      await onReload();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Master Ruang & Fasilitas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Daftar ruangan dan gedung sekolah untuk standarisasi lokasi laporan serta evaluasi kerusakan per area.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {facilities.length > 0 && (
            <button
              type="button"
              onClick={() => setQrTarget('all')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F274A] bg-white border border-[#CFE0F2] rounded-lg hover:bg-[#EAF3FC] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Semua QR
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Ruang
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {errorMsg}
        </div>
      )}

      {formOpen && isAdmin && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#CFE0F2] rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {editing ? 'Ubah Data Ruangan' : 'Tambah Ruangan Baru'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 text-slate-400 hover:text-slate-800 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Ruang / Lokasi
              </label>
              <input
                type="text"
                required
                maxLength={LIMITS.LOCATION_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Ruang Kelas XII AKL 2"
                className="w-full px-3 py-2 text-sm border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/25 focus:border-[#0F274A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Gedung</label>
              <input
                type="text"
                required
                maxLength={LIMITS.BUILDING_MAX}
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/25 focus:border-[#0F274A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Lantai</label>
              <input
                type="text"
                required
                maxLength={LIMITS.FLOOR_MAX}
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/25 focus:border-[#0F274A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Ruang</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as FacilityType)}
                className="w-full px-3 py-2 text-sm border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/25 focus:border-[#0F274A]"
              >
                {FACILITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-40">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Perkiraan Jumlah Aset
              </label>
              <input
                type="number"
                min={0}
                max={LIMITS.ASSET_COUNT_MAX}
                value={assetCount}
                onChange={(e) => setAssetCount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/25 focus:border-[#0F274A]"
              />
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#CFE0F2] rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Ruang'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#CFE0F2] rounded-xl overflow-hidden">
        {facilities.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">Belum ada ruang terdaftar</p>
            <p className="text-xs text-slate-500 mt-1">
              Tambahkan ruangan sekolah agar pelapor dapat memilih lokasi dengan konsisten.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/70 border-b border-[#CFE0F2] text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Nama Ruang / Lokasi</th>
                  <th className="py-3 px-4">Gedung</th>
                  <th className="py-3 px-4">Lantai</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4 text-right">Jumlah Aset</th>
                  <th className="py-3 px-4 text-right">Laporan Masuk</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {facilities.map((f) => {
                  const totalReports = reports.filter(
                    (r) => r.location.toLowerCase() === f.name.toLowerCase()
                  ).length;
                  return (
                    <tr key={f.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-medium text-slate-900">{f.name}</td>
                      <td className="py-3 px-4 text-slate-600">{f.building}</td>
                      <td className="py-3 px-4 text-slate-600">{f.floor}</td>
                      <td className="py-3 px-4 text-slate-600">{f.type}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {f.assetCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {totalReports}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isAdmin && confirmDeleteId === f.id ? (
                          <span className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDelete(f.id)}
                              className="text-red-700 font-semibold hover:underline cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-slate-500 hover:underline cursor-pointer"
                            >
                              Batal
                            </button>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setQrTarget(f)}
                              aria-label={`QR ruangan ${f.name}`}
                              title="Stiker QR Ruangan"
                              className="text-[#0F274A] hover:text-[#1E4D8C] cursor-pointer"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEdit(f)}
                                  aria-label={`Ubah ${f.name}`}
                                  className="text-slate-500 hover:text-[#0F274A] cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(f.id)}
                                  aria-label={`Hapus ${f.name}`}
                                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Stiker QR Ruangan & Cetak Semua QR */}
      {qrTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="qr-modal-backdrop fixed inset-0 bg-slate-900/45"
            onClick={() => setQrTarget(null)}
            aria-hidden="true"
          />
          <div className="qr-modal-chrome relative z-10 w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl border border-[#CFE0F2] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#CFE0F2] bg-[#EAF3FC]/60 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 className="text-sm font-semibold text-[#0F274A]">
                  {qrTarget === 'all'
                    ? `Stiker QR Semua Ruangan (${facilities.length})`
                    : `Stiker QR — ${qrTarget.name}`}
                </h2>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Pindai QR untuk membuka formulir laporan kerusakan dengan lokasi terisi otomatis.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrintQr}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {qrTarget === 'all' ? 'Cetak Semua' : 'Cetak Stiker'}
                </button>
                <button
                  type="button"
                  onClick={() => setQrTarget(null)}
                  aria-label="Tutup jendela QR"
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-[#EAF3FC]/30">
              {qrTarget === 'all' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {facilities.map((f) => (
                    <div
                      key={f.id}
                      className="bg-white border border-[#CFE0F2] rounded-xl p-4 flex flex-col items-center text-center gap-2"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        {schoolName}
                      </p>
                      <div className="p-2 bg-white border border-slate-200 rounded-lg">
                        <QRCodeSVG
                          value={buildRoomReportUrl(f)}
                          size={108}
                          level="M"
                          fgColor="#0F274A"
                        />
                      </div>
                      <p className="text-xs font-bold text-[#0F274A] leading-snug">{f.name}</p>
                      <p className="text-[11px] text-slate-600">{f.building} · {f.floor}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="max-w-xs mx-auto bg-white border-2 border-[#0F274A] rounded-2xl p-6 flex flex-col items-center text-center gap-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F274A]">
                    {schoolName}
                  </p>
                  <p className="text-[11px] text-slate-500 -mt-2">
                    Pindai untuk Lapor Kerusakan Fasilitas
                  </p>
                  <div className="p-3 bg-white border border-[#CFE0F2] rounded-xl">
                    <QRCodeSVG
                      value={buildRoomReportUrl(qrTarget)}
                      size={168}
                      level="M"
                      fgColor="#0F274A"
                    />
                  </div>
                  <div>
                    <p className="text-base font-bold text-[#0F274A]">{qrTarget.name}</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {qrTarget.building} · {qrTarget.floor}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Konten Khusus Cetak QR */}
          <div className="print-qr-only hidden p-6 bg-white text-[#0F274A]">
            {qrTarget === 'all' ? (
              <div className="grid grid-cols-3 gap-4">
                {facilities.map((f) => (
                  <div
                    key={f.id}
                    className="border border-slate-400 rounded-lg p-3 flex flex-col items-center text-center gap-1.5 break-inside-avoid"
                  >
                    <p className="text-[9px] font-bold uppercase tracking-wider text-slate-600">
                      {schoolName}
                    </p>
                    <QRCodeSVG
                      value={buildRoomReportUrl(f)}
                      size={104}
                      level="M"
                      fgColor="#0F274A"
                    />
                    <p className="text-xs font-bold text-[#0F274A] leading-tight">{f.name}</p>
                    <p className="text-[10px] text-slate-600">
                      {f.building} · {f.floor}
                    </p>
                    <p className="text-[9px] text-slate-500">Scan untuk lapor kerusakan</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="max-w-sm mx-auto mt-10 border-2 border-[#0F274A] rounded-2xl p-8 flex flex-col items-center text-center gap-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0F274A]">
                  {schoolName}
                </p>
                <p className="text-xs text-slate-600 -mt-2">
                  Lapor Cepat Kerusakan Fasilitas Sekolah
                </p>
                <QRCodeSVG
                  value={buildRoomReportUrl(qrTarget)}
                  size={200}
                  level="M"
                  fgColor="#0F274A"
                />
                <div>
                  <p className="text-lg font-bold text-[#0F274A]">{qrTarget.name}</p>
                  <p className="text-sm text-slate-700 mt-1">
                    {qrTarget.building} · {qrTarget.floor}
                  </p>
                </div>
                <p className="text-[11px] text-slate-500">
                  Arahkan kamera ponsel ke kode QR di atas untuk membuka formulir laporan SIMPEL.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
