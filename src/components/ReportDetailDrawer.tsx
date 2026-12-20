import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  MessageSquare,
  Pencil,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  addReportComment,
  adminTriageReport,
  deleteReportAdmin,
  fetchReportLogs,
  fetchReportPhotos,
  petugasUpdateReport,
  reporterCancelReport,
  reporterEditPendingReport,
  saveReportPhoto,
} from '../lib/firestoreService';
import { compressImageToDataUrl } from '../lib/image';
import {
  calculateResolutionHours,
  extractErrorMessage,
  formatDuration,
  formatTanggal,
  priorityTextColor,
  statusTextColor,
} from '../lib/format';
import {
  LIMITS,
  PRIORITY_LEVELS,
  REPORT_CATEGORIES,
  ROLE_LABELS,
  STATUS_DESCRIPTIONS,
  URGENCY_LEVELS,
  type FacilityReport,
  type PhotoKind,
  type PriorityLevel,
  type ReportCategory,
  type ReportLog,
  type ReportPhoto,
  type ReportStatus,
  type UrgencyLevel,
  type UserPrivate,
  type UserProfile,
  type UserRole,
} from '../types';
import { StatusStepper } from './StatusStepper';

interface ReportDetailDrawerProps {
  report: FacilityReport;
  schoolName: string;
  user: UserPrivate;
  activeRole: UserRole;
  petugasList: UserProfile[];
  onClose: () => void;
  onUpdated: () => Promise<void>;
  onDeleted: () => Promise<void>;
}

export function ReportDetailDrawer({
  report,
  schoolName,
  user,
  activeRole,
  petugasList,
  onClose,
  onUpdated,
  onDeleted,
}: ReportDetailDrawerProps) {
  const [logs, setLogs] = useState<ReportLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [photos, setPhotos] = useState<{ before?: ReportPhoto; after?: ReportPhoto }>({});
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState<PhotoKind | null>(null);
  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; label: string } | null>(null);
  const beforeInputRef = useRef<HTMLInputElement | null>(null);
  const afterInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Admin triage state (tanpa biaya)
  const DEFAULT_PETUGAS_TEAMS = [
    'Petugas Sarpras',
    'Tim Teknisi Listrik & AC',
    'Tim Jaringan & Lab',
    'Tim Kebersihan & Perawatan',
  ];
  const resolveInitialAssigneeKey = (r: FacilityReport) => {
    if (r.assignedToId) return `uid:${r.assignedToId}`;
    if (r.assignedToName) return `team:${r.assignedToName}`;
    return 'team:Petugas Sarpras';
  };

  const [adminPriority, setAdminPriority] = useState<PriorityLevel>(
    report.priority !== 'Belum Dinilai' ? report.priority : report.urgency
  );
  const [adminAssigneeKey, setAdminAssigneeKey] = useState(() =>
    resolveInitialAssigneeKey(report)
  );
  const [adminNote, setAdminNote] = useState(report.adminNote);
  const [adminResolution, setAdminResolution] = useState(report.resolutionNote);
  const [confirmReject, setConfirmReject] = useState(false);

  // Petugas state (tanpa biaya & status otomatis)
  const [petugasNote, setPetugasNote] = useState(report.resolutionNote);

  // Reporter edit / cancel while pending
  const [editingPending, setEditingPending] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [editTitle, setEditTitle] = useState(report.title);
  const [editCategory, setEditCategory] = useState<ReportCategory>(report.category);
  const [editUrgency, setEditUrgency] = useState<UrgencyLevel>(report.urgency);
  const [editLocation, setEditLocation] = useState(report.location);
  const [editBuilding, setEditBuilding] = useState(report.building);
  const [editAsset, setEditAsset] = useState(report.facilityNote);
  const [editDesc, setEditDesc] = useState(report.description);

  // Comment state
  const [comment, setComment] = useState('');

  const isRealAdmin = user.role === 'admin';
  const showAdminPanel = isRealAdmin && activeRole === 'admin';
  const showPetugasPanel =
    user.role === 'petugas' &&
    report.status !== 'Selesai' &&
    report.status !== 'Ditolak' &&
    report.status !== 'Dibatalkan' &&
    report.status !== 'Menunggu' &&
    (report.assignedToId === user.uid || report.assignedToId === '');
  const canEditPending =
    report.reporterId === user.uid && report.status === 'Menunggu';

  const canUploadBefore =
    user.role === 'admin' || report.reporterId === user.uid;
  const canUploadAfter =
    user.role === 'admin' ||
    (user.role === 'petugas' &&
      (report.assignedToId === user.uid ||
        report.status === 'Diverifikasi' ||
        report.status === 'Diproses' ||
        report.status === 'Selesai'));

  // Tutup lightbox atau drawer dengan tombol Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomPhoto) {
          setZoomPhoto(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, zoomPhoto]);

  useEffect(() => {
    setAdminPriority(report.priority !== 'Belum Dinilai' ? report.priority : report.urgency);
    setAdminAssigneeKey(resolveInitialAssigneeKey(report));
    setAdminNote(report.adminNote);
    setAdminResolution(report.resolutionNote);
    setConfirmReject(false);
    setPetugasNote(report.resolutionNote);
    setEditTitle(report.title);
    setEditCategory(report.category);
    setEditUrgency(report.urgency);
    setEditLocation(report.location);
    setEditBuilding(report.building);
    setEditAsset(report.facilityNote);
    setEditDesc(report.description);
    setEditingPending(false);
    setConfirmCancel(false);
    setCancelReason('');
    setConfirmDelete(false);
    setNotice(null);
  }, [report]);

  useEffect(() => {
    let active = true;
    const loadLogs = async () => {
      setLoadingLogs(true);
      try {
        const data = await fetchReportLogs(report.id);
        if (active) setLogs(data);
      } catch (err) {
        if (active) {
          setNotice({ type: 'err', text: extractErrorMessage(err, 'Gagal memuat riwayat.') });
        }
      } finally {
        if (active) setLoadingLogs(false);
      }
    };
    loadLogs();
    return () => {
      active = false;
    };
  }, [report.id, report.updatedAt]);

  useEffect(() => {
    let active = true;
    const loadPhotos = async () => {
      setLoadingPhotos(true);
      try {
        const data = await fetchReportPhotos(report.id);
        if (active) setPhotos(data);
      } catch {
        // Biarkan kosong jika foto belum tersedia / gagal dimuat
        if (active) setPhotos({});
      } finally {
        if (active) setLoadingPhotos(false);
      }
    };
    loadPhotos();
    return () => {
      active = false;
    };
  }, [report.id]);

  const handleUploadPhoto = async (kind: PhotoKind, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(kind);
    setNotice(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await saveReportPhoto({
        reportId: report.id,
        kind,
        dataUrl,
        actor: user,
      });
      const fresh = await fetchReportPhotos(report.id);
      setPhotos(fresh);

      // Naikkan status otomatis menjadi Selesai ketika foto sesudah perbaikan diunggah
      const canAutoComplete =
        kind === 'after' &&
        (report.status === 'Menunggu' ||
          report.status === 'Diverifikasi' ||
          report.status === 'Diproses');

      if (canAutoComplete) {
        if (isRealAdmin) {
          const { id: nextAssigneeId, name: nextAssigneeName } = resolveAdminAssignee();
          await adminTriageReport({
            report,
            actor: user,
            status: 'Selesai',
            priority: adminPriority,
            assignedToId: nextAssigneeId,
            assignedToName: nextAssigneeName,
            adminNote,
            resolutionNote:
              adminResolution.trim() || 'Perbaikan selesai (dilengkapi foto bukti sesudah perbaikan).',
            estimatedCost: 0,
          });
        } else if (user.role === 'petugas' && report.status !== 'Menunggu') {
          await petugasUpdateReport({
            report,
            actor: user,
            status: 'Selesai',
            resolutionNote:
              petugasNote.trim() || 'Perbaikan selesai (dilengkapi foto bukti sesudah perbaikan).',
            estimatedCost: 0,
          });
        }
        await reloadAll('Foto hasil perbaikan disimpan & status otomatis menjadi Selesai.');
      } else {
        setNotice({
          type: 'ok',
          text:
            kind === 'before'
              ? 'Foto kondisi awal berhasil disimpan.'
              : 'Foto hasil perbaikan berhasil disimpan.',
        });
      }
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err, 'Gagal mengunggah foto.') });
    } finally {
      setUploadingPhoto(null);
      if (e.target) e.target.value = '';
    }
  };

  const handlePrintReceipt = () => {
    const cleanup = () => {
      document.body.classList.remove('printing-receipt');
      window.removeEventListener('afterprint', cleanup);
    };
    document.body.classList.remove('printing-qr');
    document.body.classList.add('printing-receipt');
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 60);
  };

  const ticketUrl = `${window.location.origin}/?tiket=${encodeURIComponent(report.ticketCode)}`;

  const reloadAll = async (successText: string) => {
    setNotice({ type: 'ok', text: successText });
    await onUpdated();
    const freshLogs = await fetchReportLogs(report.id);
    setLogs(freshLogs);
  };

  const resolveAdminAssignee = () => {
    if (adminAssigneeKey.startsWith('uid:')) {
      const uid = adminAssigneeKey.slice(4);
      const selectedPetugas = petugasList.find((p) => p.uid === uid);
      return {
        id: uid,
        name: selectedPetugas
          ? selectedPetugas.displayName
          : uid === report.assignedToId
          ? report.assignedToName
          : 'Petugas Sarpras',
      };
    }
    if (adminAssigneeKey.startsWith('team:')) {
      return {
        id: '',
        name: adminAssigneeKey.slice(5) || 'Petugas Sarpras',
      };
    }
    return { id: '', name: 'Petugas Sarpras' };
  };

  const computeAutoAdminStatus = (): ReportStatus => {
    if (report.status === 'Ditolak' || report.status === 'Dibatalkan' || report.status === 'Selesai') {
      return report.status;
    }
    const hasResolution = adminResolution.trim().length > 0;
    const resolutionChanged = adminResolution.trim() !== (report.resolutionNote || '').trim();
    if (hasResolution && photos.after) {
      return 'Selesai';
    }
    if (hasResolution && (resolutionChanged || report.status === 'Menunggu' || report.status === 'Diverifikasi')) {
      return 'Diproses';
    }
    if (report.status === 'Menunggu') {
      return 'Diverifikasi';
    }
    return report.status;
  };

  const applyAdminQuickStatus = async (nextStatus: ReportStatus) => {
    setBusy(true);
    setNotice(null);
    try {
      const { id: nextAssigneeId, name: nextAssigneeName } = resolveAdminAssignee();

      await adminTriageReport({
        report,
        actor: user,
        status: nextStatus,
        priority: adminPriority,
        assignedToId: nextAssigneeId,
        assignedToName: nextAssigneeName,
        adminNote,
        resolutionNote: adminResolution,
        estimatedCost: 0,
      });
      setConfirmReject(false);
      await reloadAll(
        nextStatus !== report.status
          ? `Perubahan disimpan & status otomatis menjadi ${nextStatus}.`
          : 'Perubahan berhasil disimpan.'
      );
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const autoStatus = computeAutoAdminStatus();
    await applyAdminQuickStatus(autoStatus);
  };

  const handlePetugasQuickStatus = async (nextStatus: 'Diproses' | 'Selesai') => {
    setBusy(true);
    setNotice(null);
    try {
      await petugasUpdateReport({
        report,
        actor: user,
        status: nextStatus,
        resolutionNote: petugasNote,
        estimatedCost: 0,
      });
      await reloadAll(
        nextStatus !== report.status
          ? `Progres disimpan & status otomatis menjadi ${nextStatus}.`
          : 'Catatan progres berhasil disimpan.'
      );
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const handlePetugasSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const autoStatus: 'Diproses' | 'Selesai' =
      photos.after && petugasNote.trim() ? 'Selesai' : 'Diproses';
    await handlePetugasQuickStatus(autoStatus);
  };

  const handleSaveEditPending = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await reporterEditPendingReport({
        report,
        actor: user,
        title: editTitle,
        description: editDesc,
        category: editCategory,
        urgency: editUrgency,
        location: editLocation,
        building: editBuilding,
        facilityNote: editAsset,
      });
      setEditingPending(false);
      await reloadAll('Detail laporan berhasil diperbarui.');
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleCancelReport = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await reporterCancelReport({
        report,
        actor: user,
        reason: cancelReason,
      });
      setConfirmCancel(false);
      setCancelReason('');
      await reloadAll('Laporan berhasil dibatalkan.');
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      await addReportComment({
        reportId: report.id,
        actor: user,
        currentStatus: report.status,
        note: comment,
      });
      setComment('');
      const freshLogs = await fetchReportLogs(report.id);
      setLogs(freshLogs);
      setNotice({ type: 'ok', text: 'Catatan ditambahkan.' });
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await deleteReportAdmin(report.id);
      await onDeleted();
    } catch (err) {
      setNotice({ type: 'err', text: extractErrorMessage(err) });
      setBusy(false);
    }
  };

  const resolutionHours = calculateResolutionHours(report);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="drawer-backdrop fixed inset-0 bg-slate-900/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="drawer-chrome relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl border-l border-[#CFE0F2] flex flex-col">
        {/* Top Navigasi Kembali & Tutup */}
        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#0F274A] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Kembali ke Daftar Laporan</span>
            <span className="sm:hidden">Kembali</span>
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrintReceipt}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#0F274A] bg-[#EAF3FC] hover:bg-[#DCEBFA] border border-[#CFE0F2] rounded-md transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Bukti
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail laporan"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition-colors cursor-pointer"
            >
              <span className="hidden sm:inline">Tutup</span>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Header Judul Laporan */}
        <div className="px-6 py-4 border-b border-[#CFE0F2] shrink-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-medium text-slate-700">{report.ticketCode}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusTextColor(report.status)}`}>
              {report.status}
            </span>
            <span aria-hidden="true">·</span>
            <span>{report.category}</span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mt-1 leading-snug">
            {report.title}
          </h2>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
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

          {/* 1. Tahapan */}
          <section className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">Tahapan Penanganan</span>
              <span className="text-slate-500">{STATUS_DESCRIPTIONS[report.status]}</span>
            </div>
            <div className="pt-2">
              <StatusStepper status={report.status} />
            </div>
          </section>

          {/* 2. Detail Laporan atau Mode Edit Pelapor */}
          <section className="border-t border-b border-slate-100 py-5 space-y-4">
            {editingPending ? (
              <form onSubmit={handleSaveEditPending} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Ubah Laporan Anda</h3>
                  <button
                    type="button"
                    onClick={() => setEditingPending(false)}
                    className="text-xs text-slate-500 hover:underline cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.TITLE_MAX}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as ReportCategory)}
                    className="px-3 py-2 text-xs border border-[#CFE0F2] rounded-lg"
                  >
                    {REPORT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    value={editUrgency}
                    onChange={(e) => setEditUrgency(e.target.value as UrgencyLevel)}
                    className="px-3 py-2 text-xs border border-[#CFE0F2] rounded-lg"
                  >
                    {URGENCY_LEVELS.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    placeholder="Ruangan"
                    className="px-3 py-2 text-xs border border-[#CFE0F2] rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    value={editBuilding}
                    onChange={(e) => setEditBuilding(e.target.value)}
                    placeholder="Gedung"
                    className="px-3 py-2 text-xs border border-[#CFE0F2] rounded-lg"
                  />
                  <input
                    type="text"
                    value={editAsset}
                    onChange={(e) => setEditAsset(e.target.value)}
                    placeholder="Kode aset"
                    className="px-3 py-2 text-xs font-mono border border-[#CFE0F2] rounded-lg"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  maxLength={LIMITS.DESCRIPTION_MAX}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#CFE0F2] rounded-lg"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Revisi'}
                </button>
              </form>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4">
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {report.description}
                  </p>
                  {canEditPending && (
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmCancel(false);
                          setEditingPending(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F274A] hover:underline cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancel((prev) => !prev)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Batalkan
                      </button>
                    </div>
                  )}
                </div>

                {canEditPending && confirmCancel && (
                  <form
                    onSubmit={handleCancelReport}
                    className="p-3.5 bg-red-50 border border-red-200 rounded-xl space-y-2.5"
                  >
                    <p className="text-xs font-semibold text-red-800">
                      Batalkan laporan ini?
                    </p>
                    <input
                      type="text"
                      maxLength={LIMITS.RESOLUTION_NOTE_MAX}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Alasan pembatalan (opsional, mis. sudah diperbaiki sendiri)"
                      className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-red-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-300"
                    />
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmCancel(false);
                          setCancelReason('');
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#CFE0F2] rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        Kembali
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                      >
                        {busy ? 'Membatalkan...' : 'Ya, Batalkan'}
                      </button>
                    </div>
                  </form>
                )}

                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 text-xs pt-2">
                  <div>
                    <dt className="text-slate-500">Lokasi</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {report.location}, {report.building}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Kode Aset</dt>
                    <dd className="font-mono text-slate-800 mt-0.5">
                      {report.facilityNote || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Pelapor</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{report.reporterName}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Prioritas</dt>
                    <dd
                      className={`mt-0.5 ${priorityTextColor(
                        report.priority !== 'Belum Dinilai' ? report.priority : report.urgency
                      )}`}
                    >
                      {report.priority !== 'Belum Dinilai'
                        ? report.priority
                        : `${report.urgency} (Usulan)`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Petugas</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {report.assignedToName || 'Petugas Sarpras'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Waktu Lapor</dt>
                    <dd className="font-mono text-slate-800 mt-0.5 tabular-nums">
                      {formatTanggal(report.createdAt)}
                      {report.status === 'Selesai'
                        ? ` · ${formatDuration(resolutionHours)}`
                        : ''}
                    </dd>
                  </div>
                </dl>

                {(report.adminNote || report.resolutionNote) && (
                  <div className="pt-3 space-y-2.5 border-t border-slate-100 text-xs">
                    {report.adminNote && (
                      <div>
                        <p className="font-semibold text-slate-700">Catatan Admin/TU</p>
                        <p className="mt-0.5 text-slate-600 leading-relaxed">{report.adminNote}</p>
                      </div>
                    )}
                    {report.resolutionNote && (
                      <div>
                        <p className="font-semibold text-slate-700">
                          {report.status === 'Dibatalkan'
                            ? 'Alasan Pembatalan'
                            : 'Hasil Perbaikan'}
                        </p>
                        <p className="mt-0.5 text-slate-600 leading-relaxed">
                          {report.resolutionNote}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>

          {/* 2b. Foto Bukti (Sebelum & Sesudah Perbaikan) */}
          <section className="pb-6 border-b border-slate-100 space-y-3">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#0F274A]" />
              <h3 className="text-sm font-semibold text-slate-900">Foto Bukti</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(['before', 'after'] as const).map((kind) => {
                const photo = photos[kind];
                const canUpload = kind === 'before' ? canUploadBefore : canUploadAfter;
                const inputRef = kind === 'before' ? beforeInputRef : afterInputRef;
                const label = kind === 'before' ? 'Sebelum Perbaikan' : 'Sesudah Perbaikan';
                return (
                  <div
                    key={kind}
                    className="border border-[#CFE0F2] rounded-xl bg-[#EAF3FC]/40 p-3 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F274A]">{label}</span>
                      {canUpload && (
                        <button
                          type="button"
                          disabled={uploadingPhoto !== null}
                          onClick={() => inputRef.current?.click()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F274A] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          {uploadingPhoto === kind
                            ? 'Mengunggah...'
                            : photo
                            ? 'Ganti Foto'
                            : 'Unggah'}
                        </button>
                      )}
                      <input
                        ref={inputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => handleUploadPhoto(kind, e)}
                        className="hidden"
                      />
                    </div>

                    {loadingPhotos ? (
                      <div className="h-36 rounded-lg bg-[#DCEBFA]/70 animate-pulse" />
                    ) : photo ? (
                      <button
                        type="button"
                        onClick={() => setZoomPhoto({ src: photo.dataUrl, label })}
                        className="group relative block overflow-hidden rounded-lg border border-[#CFE0F2] bg-white cursor-zoom-in"
                      >
                        <img
                          src={photo.dataUrl}
                          alt={label}
                          className="w-full h-36 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                        />
                        <span className="sr-only">Perbesar foto {label}</span>
                      </button>
                    ) : (
                      <div className="h-36 rounded-lg border border-dashed border-[#CFE0F2] bg-white/70 flex flex-col items-center justify-center text-center px-3">
                        <ImageIcon className="w-5 h-5 text-slate-300 mb-1" />
                        <p className="text-[11px] text-slate-500">
                          {kind === 'before'
                            ? 'Belum ada foto kerusakan'
                            : 'Belum ada foto hasil perbaikan'}
                        </p>
                      </div>
                    )}

                    {photo && (
                      <p className="text-[11px] text-slate-500 truncate">
                        Oleh {photo.uploadedByName}
                        {photo.createdAt ? ` · ${formatTanggal(photo.createdAt)}` : ''}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. Aksi Admin/TU (tanpa kolom biaya) */}
          {showAdminPanel && (
            <form onSubmit={handleAdminSubmit} className="space-y-4 pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Tindak Lanjut Admin / TU</h3>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-red-700">Hapus laporan?</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDelete}
                      className="text-white bg-red-600 px-2 py-1 rounded hover:bg-red-700 cursor-pointer"
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-slate-600 hover:underline cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-600 bg-[#EAF3FC]/70 border border-[#CFE0F2] rounded-lg px-3 py-2 leading-relaxed">
                Status berjalan otomatis: simpan prioritas/arahan →{' '}
                <strong className="text-[#0F274A]">Diverifikasi</strong>, isi hasil perbaikan →{' '}
                <strong className="text-[#0F274A]">Diproses</strong>, unggah foto sesudah perbaikan →{' '}
                <strong className="text-[#0F274A]">Selesai</strong>.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Prioritas</label>
                  <select
                    value={adminPriority}
                    onChange={(e) => setAdminPriority(e.target.value as PriorityLevel)}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
                  >
                    {PRIORITY_LEVELS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Petugas Sarpras
                  </label>
                  <select
                    value={adminAssigneeKey}
                    onChange={(e) => setAdminAssigneeKey(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
                  >
                    <optgroup label="Unit / Tim Sarpras">
                      {DEFAULT_PETUGAS_TEAMS.map((team) => (
                        <option key={team} value={`team:${team}`}>
                          {team}
                        </option>
                      ))}
                      {!report.assignedToId &&
                        report.assignedToName &&
                        !DEFAULT_PETUGAS_TEAMS.includes(report.assignedToName) && (
                          <option value={`team:${report.assignedToName}`}>
                            {report.assignedToName}
                          </option>
                        )}
                    </optgroup>
                    {petugasList.length > 0 && (
                      <optgroup label="Akun Petugas Terdaftar">
                        {petugasList.map((p) => (
                          <option key={p.uid} value={`uid:${p.uid}`}>
                            {p.displayName}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Catatan Verifikasi / Instruksi
                </label>
                <textarea
                  rows={2}
                  maxLength={LIMITS.ADMIN_NOTE_MAX}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Tambahkan arahan singkat atau alasan penolakan..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Catatan Hasil Perbaikan
                </label>
                <textarea
                  rows={2}
                  maxLength={LIMITS.RESOLUTION_NOTE_MAX}
                  value={adminResolution}
                  onChange={(e) => setAdminResolution(e.target.value)}
                  placeholder="Isi progres atau ringkasan hasil perbaikan (status otomatis naik ke Diproses)..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] disabled:opacity-60 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {busy ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
                {report.status !== 'Selesai' &&
                  report.status !== 'Ditolak' &&
                  report.status !== 'Dibatalkan' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => applyAdminQuickStatus('Selesai')}
                      className="px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg disabled:opacity-60 cursor-pointer"
                    >
                      Selesai (Tanpa Foto)
                    </button>
                  )}
                {report.status !== 'Selesai' &&
                  report.status !== 'Ditolak' &&
                  report.status !== 'Dibatalkan' &&
                  (!confirmReject ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmReject(true)}
                      className="px-3 py-2 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                    >
                      Tolak Laporan
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-lg">
                      <span className="text-red-700 font-medium">Yakin tolak?</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => applyAdminQuickStatus('Ditolak')}
                        className="font-semibold text-white bg-red-600 px-2 py-0.5 rounded hover:bg-red-700 cursor-pointer"
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReject(false)}
                        className="text-slate-600 hover:underline cursor-pointer"
                      >
                        Batal
                      </button>
                    </span>
                  ))}
              </div>
            </form>
          )}

          {/* 3b. Aksi Petugas Sarpras (status otomatis) */}
          {showPetugasPanel && (
            <form onSubmit={handlePetugasSubmit} className="space-y-4 pb-6 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                Pembaruan Petugas Sarpras
              </h3>
              <p className="text-[11px] text-slate-600 bg-[#EAF3FC]/70 border border-[#CFE0F2] rounded-lg px-3 py-2 leading-relaxed">
                Status otomatis berubah ke <strong className="text-[#0F274A]">Diproses</strong> saat menyimpan catatan progres, dan ke{' '}
                <strong className="text-[#0F274A]">Selesai</strong> saat mengunggah foto sesudah perbaikan.
              </p>
              <textarea
                rows={2}
                maxLength={LIMITS.RESOLUTION_NOTE_MAX}
                value={petugasNote}
                onChange={(e) => setPetugasNote(e.target.value)}
                placeholder="Catatan pengerjaan atau hasil perbaikan..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] disabled:opacity-60 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {busy ? 'Menyimpan...' : 'Simpan Progres'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePetugasQuickStatus('Selesai')}
                  className="px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  Selesai (Tanpa Foto)
                </button>
              </div>
            </form>
          )}

          {/* 4. Riwayat */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <h3 className="text-sm font-semibold text-slate-900">Riwayat &amp; Catatan</h3>
            </div>

            <form onSubmit={handleCommentSubmit} className="flex gap-2">
              <input
                type="text"
                maxLength={LIMITS.LOG_NOTE_MAX}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tulis catatan atau update singkat..."
                className="flex-1 px-3 py-2 text-xs bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
              />
              <button
                type="submit"
                disabled={busy || !comment.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Kirim
              </button>
            </form>

            {loadingLogs ? (
              <div className="space-y-2.5">
                {[1, 2].map((i) => (
                  <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : logs.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada riwayat.</p>
            ) : (
              <ol className="relative border-l border-[#CFE0F2] ml-2 pl-5 space-y-4">
                {logs.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span className="absolute -left-[25px] top-1 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#0F274A]" />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">{entry.action}</p>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatTanggal(entry.createdAt, true)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {entry.actorName} · {ROLE_LABELS[entry.actorRole]}
                      {entry.fromStatus && entry.toStatus && entry.fromStatus !== entry.toStatus
                        ? ` · ${entry.fromStatus} → ${entry.toStatus}`
                        : ''}
                    </p>
                    {entry.note && (
                      <p className="text-xs text-slate-700 mt-1 leading-relaxed">{entry.note}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* Sticky Footer Kembali */}
        <div className="px-6 py-3.5 border-t border-[#CFE0F2] bg-slate-50/70 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#CFE0F2] rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Daftar
          </button>
        </div>
      </div>

      {/* Lightbox Perbesar Foto */}
      {zoomPhoto && (
        <div
          className="drawer-backdrop fixed inset-0 z-[60] bg-slate-950/80 flex items-center justify-center p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#CFE0F2] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F274A]">
                {zoomPhoto.label} · {report.ticketCode}
              </span>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                aria-label="Tutup pratinjau foto"
                className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-100 flex items-center justify-center p-2">
              <img
                src={zoomPhoto.src}
                alt={zoomPhoto.label}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tampilan Cetak Bukti Laporan (hanya tampil saat mencetak bukti) */}
      <div className="print-receipt-only hidden p-8 text-[#0F274A] bg-white">
        <div className="max-w-xl mx-auto border border-slate-300 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Bukti Pelaporan Fasilitas Sekolah
              </p>
              <h1 className="text-xl font-bold text-[#0F274A] mt-0.5">{schoolName}</h1>
              <p className="text-xs text-slate-600 mt-0.5">SIMPEL — Sistem Pelaporan Sarpras</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500">Kode Tiket</p>
              <p className="text-sm font-mono font-bold text-[#0F274A]">{report.ticketCode}</p>
              <p className="text-xs font-semibold mt-1 text-slate-800">{report.status}</p>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] text-slate-500">Judul Laporan</p>
            <p className="text-base font-semibold text-slate-900">{report.title}</p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs border-y border-slate-200 py-4">
            <div>
              <dt className="text-slate-500">Lokasi</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {report.location}, {report.building}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Kategori</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{report.category}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Pelapor</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{report.reporterName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Waktu Lapor</dt>
              <dd className="font-mono text-slate-900 mt-0.5">
                {formatTanggal(report.createdAt, true)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Prioritas</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {report.priority !== 'Belum Dinilai'
                  ? report.priority
                  : `${report.urgency} (Usulan)`}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Petugas Sarpras</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {report.assignedToName || 'Petugas Sarpras'}
              </dd>
            </div>
          </dl>

          <div className="space-y-1 text-xs">
            <p className="font-semibold text-slate-700">Uraian Kerusakan</p>
            <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">
              {report.description}
            </p>
          </div>

          {report.resolutionNote && (
            <div className="space-y-1 text-xs pt-2 border-t border-slate-200">
              <p className="font-semibold text-slate-700">
                {report.status === 'Dibatalkan' ? 'Alasan Pembatalan' : 'Hasil Penanganan'}
              </p>
              <p className="text-slate-800 leading-relaxed">{report.resolutionNote}</p>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <div className="text-[11px] text-slate-500 space-y-1">
              <p>Pindai kode QR di samping untuk membuka</p>
              <p>status terbaru laporan ini di aplikasi SIMPEL.</p>
              <p className="font-mono text-[10px] text-slate-400 break-all pt-1">
                {ticketUrl}
              </p>
            </div>
            <div className="p-2 border border-slate-200 rounded-lg bg-white shrink-0">
              <QRCodeSVG value={ticketUrl} size={88} level="M" fgColor="#0F274A" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
