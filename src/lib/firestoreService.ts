import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_SCHOOL_SETTINGS,
  LIMITS,
  sanitizeText,
  type FacilityLocation,
  type FacilityReport,
  type FacilityType,
  type PhotoKind,
  type PriorityLevel,
  type ReportCategory,
  type ReportLog,
  type ReportPhoto,
  type ReportStatus,
  type SchoolSettings,
  type UrgencyLevel,
  type UserPrivate,
  type UserProfile,
  type UserRole,
} from '../types';
import { generateTicketCode } from './format';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

export async function ensureUserAccount(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<UserPrivate> {
  const userPath = `users/${params.uid}`;
  const profilePath = `userProfiles/${params.uid}`;
  const userRef = doc(db, 'users', params.uid);
  const profileRef = doc(db, 'userProfiles', params.uid);

  let existingSnap;
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        existingSnap = await getDoc(userRef);
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
        const isTransient =
          msg.includes('client is offline') ||
          msg.includes('unavailable') ||
          msg.includes('could not reach');
        if (!isTransient || attempt === 2) throw err;
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
    }
    if (!existingSnap) {
      throw new Error('Tidak dapat membaca dokumen profil pengguna.');
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data() as UserPrivate;
    // Pastikan profil direktori juga ada
    try {
      const pSnap = await getDoc(profileRef);
      if (!pSnap.exists()) {
        await setDoc(profileRef, {
          uid: data.uid,
          displayName: data.displayName,
          role: data.role,
          unit: data.unit || '',
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Abaikan jika gagal sinkron non-kritis saat cek awal
    }
    return data;
  }

  const isBootstrapAdmin = params.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const initialRole: UserRole = isBootstrapAdmin ? 'admin' : 'guru';
  const safeName = sanitizeText(params.displayName || params.email.split('@')[0] || 'Pengguna', LIMITS.DISPLAY_NAME_MAX);
  const safeEmail = sanitizeText(params.email, LIMITS.EMAIL_MAX);
  const defaultUnit = isBootstrapAdmin ? 'Tata Usaha / Pengelola' : 'Guru & Pegawai';

  const batch = writeBatch(db);
  batch.set(userRef, {
    uid: params.uid,
    email: safeEmail,
    displayName: safeName,
    role: initialRole,
    unit: defaultUnit,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(profileRef, {
    uid: params.uid,
    displayName: safeName,
    role: initialRole,
    unit: defaultUnit,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  try {
    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserPrivate;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }
}

export async function updateOwnProfile(uid: string, displayName: string, unit: string): Promise<void> {
  const safeName = sanitizeText(displayName, LIMITS.DISPLAY_NAME_MAX);
  const safeUnit = sanitizeText(unit, LIMITS.UNIT_MAX);
  if (!safeName) throw new Error('Nama lengkap wajib diisi.');

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    displayName: safeName,
    unit: safeUnit,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'userProfiles', uid), {
    displayName: safeName,
    unit: safeUnit,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminUpdateUserRole(params: {
  targetUid: string;
  role: UserRole;
  unit: string;
  displayName: string;
}): Promise<void> {
  const safeName = sanitizeText(params.displayName, LIMITS.DISPLAY_NAME_MAX);
  const safeUnit = sanitizeText(params.unit, LIMITS.UNIT_MAX);

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', params.targetUid), {
    role: params.role,
    unit: safeUnit,
    displayName: safeName,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'userProfiles', params.targetUid), {
    role: params.role,
    unit: safeUnit,
    displayName: safeName,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.targetUid}`);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserPrivate[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserPrivate);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchPetugasDirectory(): Promise<UserProfile[]> {
  try {
    const q = query(
      collection(db, 'userProfiles'),
      where('role', '==', 'petugas'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'userProfiles');
  }
}

export async function fetchFacilities(): Promise<FacilityLocation[]> {
  try {
    const q = query(
      collection(db, 'facilities'),
      where('assetCount', '>=', 0),
      limit(100)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FacilityLocation, 'id'>),
    }));
    return list.sort((a, b) => a.building.localeCompare(b.building) || a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'facilities');
  }
}

export async function createFacility(input: {
  name: string;
  building: string;
  floor: string;
  type: FacilityType;
  assetCount: number;
}): Promise<void> {
  const id = makeSafeId('fac');
  const safeCost = Math.min(Math.max(0, Math.round(input.assetCount || 0)), LIMITS.ASSET_COUNT_MAX);
  try {
    await setDoc(doc(db, 'facilities', id), {
      name: sanitizeText(input.name, LIMITS.LOCATION_MAX),
      building: sanitizeText(input.building, LIMITS.BUILDING_MAX),
      floor: sanitizeText(input.floor, LIMITS.FLOOR_MAX),
      type: input.type,
      assetCount: safeCost,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `facilities/${id}`);
  }
}

export async function updateFacility(
  id: string,
  input: {
    name: string;
    building: string;
    floor: string;
    type: FacilityType;
    assetCount: number;
  }
): Promise<void> {
  const safeCount = Math.min(Math.max(0, Math.round(input.assetCount || 0)), LIMITS.ASSET_COUNT_MAX);
  try {
    await updateDoc(doc(db, 'facilities', id), {
      name: sanitizeText(input.name, LIMITS.LOCATION_MAX),
      building: sanitizeText(input.building, LIMITS.BUILDING_MAX),
      floor: sanitizeText(input.floor, LIMITS.FLOOR_MAX),
      type: input.type,
      assetCount: safeCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `facilities/${id}`);
  }
}

export async function deleteFacility(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'facilities', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `facilities/${id}`);
  }
}

export async function fetchReportsByRole(uid: string, role: UserRole): Promise<FacilityReport[]> {
  const reportsCol = collection(db, 'reports');
  const sortByCreatedDesc = (items: FacilityReport[]) =>
    items.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });

  try {
    if (role === 'admin' || role === 'kepala_sekolah') {
      const q = query(reportsCol, orderBy('createdAt', 'desc'), limit(120));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FacilityReport, 'id'>),
      }));
    }

    if (role === 'petugas') {
      // Dua query terpisah agar memenuhi aturan keamanan Firestore secara statis
      const qQueue = query(
        reportsCol,
        where('status', 'in', ['Diverifikasi', 'Diproses', 'Selesai']),
        limit(100)
      );
      const qAssigned = query(reportsCol, where('assignedToId', '==', uid), limit(80));
      const [queueSnap, assignedSnap] = await Promise.all([getDocs(qQueue), getDocs(qAssigned)]);
      const map = new Map<string, FacilityReport>();
      for (const d of [...queueSnap.docs, ...assignedSnap.docs]) {
        map.set(d.id, {
          id: d.id,
          ...(d.data() as Omit<FacilityReport, 'id'>),
        });
      }
      return sortByCreatedDesc(Array.from(map.values()));
    }

    // Peran guru/pegawai hanya memuat laporan miliknya
    const constraints: QueryConstraint[] = [where('reporterId', '==', uid), limit(100)];
    const snap = await getDocs(query(reportsCol, ...constraints));
    return sortByCreatedDesc(
      snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FacilityReport, 'id'>),
      }))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export function subscribeReportsByRole(
  uid: string,
  role: UserRole,
  onData: (reports: FacilityReport[]) => void,
  onError: (err: unknown) => void
): () => void {
  const reportsCol = collection(db, 'reports');
  const sortDesc = (items: FacilityReport[]) =>
    items.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });

  if (role === 'admin' || role === 'kepala_sekolah') {
    const q = query(reportsCol, orderBy('createdAt', 'desc'), limit(120));
    return onSnapshot(
      q,
      (snap) => {
        onData(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FacilityReport, 'id'>),
          }))
        );
      },
      (error) => {
        onError(error);
      }
    );
  }

  if (role === 'petugas') {
    const queueMap = new Map<string, FacilityReport>();
    const assignedMap = new Map<string, FacilityReport>();
    const emit = () => {
      const merged = new Map<string, FacilityReport>();
      queueMap.forEach((v, k) => merged.set(k, v));
      assignedMap.forEach((v, k) => merged.set(k, v));
      onData(sortDesc(Array.from(merged.values())));
    };
    const unsub1 = onSnapshot(
      query(
        reportsCol,
        where('status', 'in', ['Diverifikasi', 'Diproses', 'Selesai']),
        limit(100)
      ),
      (snap) => {
        queueMap.clear();
        snap.docs.forEach((d) =>
          queueMap.set(d.id, { id: d.id, ...(d.data() as Omit<FacilityReport, 'id'>) })
        );
        emit();
      },
      (error) => onError(error)
    );
    const unsub2 = onSnapshot(
      query(reportsCol, where('assignedToId', '==', uid), limit(80)),
      (snap) => {
        assignedMap.clear();
        snap.docs.forEach((d) =>
          assignedMap.set(d.id, { id: d.id, ...(d.data() as Omit<FacilityReport, 'id'>) })
        );
        emit();
      },
      (error) => onError(error)
    );
    return () => {
      unsub1();
      unsub2();
    };
  }

  const q = query(reportsCol, where('reporterId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        sortDesc(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FacilityReport, 'id'>),
          }))
        )
      );
    },
    (error) => onError(error)
  );
}

export async function createReportWithLog(params: {
  actor: UserPrivate;
  title: string;
  description: string;
  category: ReportCategory;
  location: string;
  building: string;
  facilityNote: string;
  urgency: UrgencyLevel;
  beforePhotoDataUrl?: string;
}): Promise<string> {
  const reportId = makeSafeId('rep');
  const logId = makeSafeId('log');
  const ticketCode = generateTicketCode();

  const reportPayload = {
    ticketCode,
    title: sanitizeText(params.title, LIMITS.TITLE_MAX),
    description: sanitizeText(params.description, LIMITS.DESCRIPTION_MAX),
    category: params.category,
    location: sanitizeText(params.location, LIMITS.LOCATION_MAX),
    building: sanitizeText(params.building, LIMITS.BUILDING_MAX),
    facilityNote: sanitizeText(params.facilityNote, LIMITS.FACILITY_NOTE_MAX),
    urgency: params.urgency,
    priority: 'Belum Dinilai' as PriorityLevel,
    status: 'Menunggu' as ReportStatus,
    reporterId: params.actor.uid,
    reporterName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
    reporterUnit: sanitizeText(params.actor.unit || 'Umum', LIMITS.UNIT_MAX),
    assignedToId: '',
    assignedToName: '',
    adminNote: '',
    resolutionNote: '',
    estimatedCost: 0,
    reporterRating: 0,
    reporterFeedback: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const logPayload = {
    reportId,
    actorId: params.actor.uid,
    actorName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
    actorRole: params.actor.role,
    action: 'Laporan Dikirim',
    fromStatus: '',
    toStatus: 'Menunggu',
    note: sanitizeText(
      `Laporan kerusakan diajukan untuk ${params.location} (${params.building}).`,
      LIMITS.LOG_NOTE_MAX
    ),
    createdAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'reports', reportId), reportPayload);
  batch.set(doc(db, 'reports', reportId, 'logs', logId), logPayload);
  if (
    params.beforePhotoDataUrl &&
    params.beforePhotoDataUrl.startsWith('data:image/jpeg;base64,') &&
    params.beforePhotoDataUrl.length <= LIMITS.PHOTO_DATA_URL_MAX
  ) {
    batch.set(doc(db, 'reports', reportId, 'photos', 'before'), {
      reportId,
      kind: 'before' as PhotoKind,
      dataUrl: params.beforePhotoDataUrl,
      uploadedBy: params.actor.uid,
      uploadedByName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function fetchReportPhotos(
  reportId: string
): Promise<{ before?: ReportPhoto; after?: ReportPhoto }> {
  const path = `reports/${reportId}/photos`;
  try {
    const snap = await getDocs(query(collection(db, 'reports', reportId, 'photos'), limit(4)));
    const result: { before?: ReportPhoto; after?: ReportPhoto } = {};
    for (const d of snap.docs) {
      const data = d.data() as ReportPhoto;
      if (d.id === 'before') result.before = data;
      if (d.id === 'after') result.after = data;
    }
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveReportPhoto(params: {
  reportId: string;
  kind: PhotoKind;
  dataUrl: string;
  actor: UserPrivate;
}): Promise<void> {
  const path = `reports/${params.reportId}/photos/${params.kind}`;
  if (
    !params.dataUrl.startsWith('data:image/jpeg;base64,') ||
    params.dataUrl.length > LIMITS.PHOTO_DATA_URL_MAX
  ) {
    throw new Error('Format atau ukuran foto bukti tidak valid.');
  }
  try {
    await setDoc(doc(db, 'reports', params.reportId, 'photos', params.kind), {
      reportId: params.reportId,
      kind: params.kind,
      dataUrl: params.dataUrl,
      uploadedBy: params.actor.uid,
      uploadedByName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchReportLogs(reportId: string): Promise<ReportLog[]> {
  const path = `reports/${reportId}/logs`;
  try {
    const q = query(collection(db, 'reports', reportId, 'logs'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ReportLog, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addReportComment(params: {
  reportId: string;
  actor: UserPrivate;
  currentStatus: ReportStatus;
  note: string;
  actionLabel?: string;
}): Promise<void> {
  const logId = makeSafeId('log');
  const safeNote = sanitizeText(params.note, LIMITS.LOG_NOTE_MAX);
  if (!safeNote) throw new Error('Catatan tidak boleh kosong.');

  try {
    await setDoc(doc(db, 'reports', params.reportId, 'logs', logId), {
      reportId: params.reportId,
      actorId: params.actor.uid,
      actorName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
      actorRole: params.actor.role,
      action: sanitizeText(params.actionLabel || 'Catatan Tindak Lanjut', LIMITS.LOG_ACTION_MAX),
      fromStatus: params.currentStatus,
      toStatus: params.currentStatus,
      note: safeNote,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${params.reportId}/logs/${logId}`);
  }
}

export async function adminTriageReport(params: {
  report: FacilityReport;
  actor: UserPrivate;
  status: ReportStatus;
  priority: PriorityLevel;
  assignedToId: string;
  assignedToName: string;
  adminNote: string;
  resolutionNote?: string;
  estimatedCost?: number;
}): Promise<void> {
  const logId = makeSafeId('log');
  const safeCost = Math.min(Math.max(0, Math.round(params.estimatedCost ?? params.report.estimatedCost ?? 0)), LIMITS.COST_MAX);
  const updateData: Record<string, unknown> = {
    status: params.status,
    priority: params.priority,
    assignedToId: params.assignedToId,
    assignedToName: sanitizeText(params.assignedToName, LIMITS.DISPLAY_NAME_MAX),
    adminNote: sanitizeText(params.adminNote, LIMITS.ADMIN_NOTE_MAX),
    resolutionNote: sanitizeText(params.resolutionNote ?? params.report.resolutionNote, LIMITS.RESOLUTION_NOTE_MAX),
    estimatedCost: safeCost,
    updatedAt: serverTimestamp(),
  };

  if (params.status === 'Diverifikasi' && !params.report.verifiedAt) {
    updateData.verifiedAt = serverTimestamp();
  }
  if (params.status === 'Selesai') {
    updateData.completedAt = serverTimestamp();
  }

  let actionLabel = 'Diperbarui Admin/TU';
  if (params.status === 'Diverifikasi' && params.report.status === 'Menunggu') {
    actionLabel = params.assignedToName
      ? `Diverifikasi & Ditugaskan ke ${params.assignedToName}`
      : 'Laporan Diverifikasi';
  } else if (params.status === 'Ditolak') {
    actionLabel = 'Laporan Ditolak';
  } else if (params.status === 'Selesai') {
    actionLabel = 'Ditutup / Selesai oleh Admin';
  } else if (params.status === 'Diproses') {
    actionLabel = 'Status Diubah ke Diproses';
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', params.report.id), updateData);
  batch.set(doc(db, 'reports', params.report.id, 'logs', logId), {
    reportId: params.report.id,
    actorId: params.actor.uid,
    actorName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
    actorRole: params.actor.role,
    action: sanitizeText(actionLabel, LIMITS.LOG_ACTION_MAX),
    fromStatus: params.report.status,
    toStatus: params.status,
    note: sanitizeText(
      params.adminNote ||
        (params.assignedToName ? `Prioritas: ${params.priority}. Ditugaskan kepada ${params.assignedToName}.` : `Prioritas ditetapkan: ${params.priority}.`),
      LIMITS.LOG_NOTE_MAX
    ),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${params.report.id}`);
  }
}

export async function petugasUpdateReport(params: {
  report: FacilityReport;
  actor: UserPrivate;
  status: 'Diproses' | 'Selesai';
  resolutionNote: string;
  estimatedCost: number;
}): Promise<void> {
  const logId = makeSafeId('log');
  const safeCost = Math.min(Math.max(0, Math.round(params.estimatedCost || 0)), LIMITS.COST_MAX);
  const safeNote = sanitizeText(params.resolutionNote, LIMITS.RESOLUTION_NOTE_MAX);

  const updateData: Record<string, unknown> = {
    status: params.status,
    assignedToId: params.actor.uid,
    assignedToName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
    resolutionNote: safeNote,
    estimatedCost: safeCost,
    updatedAt: serverTimestamp(),
  };

  if (params.status === 'Selesai') {
    updateData.completedAt = serverTimestamp();
  }

  const actionLabel =
    params.status === 'Selesai'
      ? 'Perbaikan Diselesaikan'
      : params.report.status === 'Diverifikasi'
      ? 'Mulai Penanganan Perbaikan'
      : 'Pembaruan Progres Teknis';

  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', params.report.id), updateData);
  batch.set(doc(db, 'reports', params.report.id, 'logs', logId), {
    reportId: params.report.id,
    actorId: params.actor.uid,
    actorName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
    actorRole: params.actor.role,
    action: actionLabel,
    fromStatus: params.report.status,
    toStatus: params.status,
    note: safeNote || (params.status === 'Diproses' ? 'Petugas mulai memeriksa dan menangani fasilitas.' : 'Perbaikan selesai dilakukan.'),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${params.report.id}`);
  }
}

export async function reporterSubmitFeedback(params: {
  report: FacilityReport;
  actor: UserPrivate;
  rating: number;
  feedback: string;
}): Promise<void> {
  const logId = makeSafeId('log');
  const clampedRating = Math.min(5, Math.max(1, Math.round(params.rating)));
  const safeFeedback = sanitizeText(params.feedback, LIMITS.FEEDBACK_MAX);

  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', params.report.id), {
    reporterRating: clampedRating,
    reporterFeedback: safeFeedback,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'reports', params.report.id, 'logs', logId), {
    reportId: params.report.id,
    actorId: params.actor.uid,
    actorName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
    actorRole: params.actor.role,
    action: 'Konfirmasi Pelapor',
    fromStatus: 'Selesai',
    toStatus: 'Selesai',
    note: sanitizeText(
      `Penilaian kepuasan: ${clampedRating}/5.${safeFeedback ? ` "${safeFeedback}"` : ''}`,
      LIMITS.LOG_NOTE_MAX
    ),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${params.report.id}`);
  }
}

export async function reporterEditPendingReport(params: {
  report: FacilityReport;
  actor: UserPrivate;
  title: string;
  description: string;
  category: ReportCategory;
  urgency: UrgencyLevel;
  location: string;
  building: string;
  facilityNote: string;
}): Promise<void> {
  const logId = makeSafeId('log');
  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', params.report.id), {
    title: sanitizeText(params.title, LIMITS.TITLE_MAX),
    description: sanitizeText(params.description, LIMITS.DESCRIPTION_MAX),
    category: params.category,
    urgency: params.urgency,
    location: sanitizeText(params.location, LIMITS.LOCATION_MAX),
    building: sanitizeText(params.building, LIMITS.BUILDING_MAX),
    facilityNote: sanitizeText(params.facilityNote, LIMITS.FACILITY_NOTE_MAX),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'reports', params.report.id, 'logs', logId), {
    reportId: params.report.id,
    actorId: params.actor.uid,
    actorName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
    actorRole: params.actor.role,
    action: 'Revisi Laporan Pelapor',
    fromStatus: 'Menunggu',
    toStatus: 'Menunggu',
    note: 'Pelapor memperbarui detail laporan sebelum diverifikasi Admin/TU.',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${params.report.id}`);
  }
}

export async function reporterCancelReport(params: {
  report: FacilityReport;
  actor: UserPrivate;
  reason: string;
}): Promise<void> {
  const logId = makeSafeId('log');
  const safeReason = sanitizeText(
    params.reason || 'Dibatalkan oleh pelapor sebelum diverifikasi Admin/TU.',
    LIMITS.RESOLUTION_NOTE_MAX
  );
  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', params.report.id), {
    status: 'Dibatalkan',
    resolutionNote: safeReason,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'reports', params.report.id, 'logs', logId), {
    reportId: params.report.id,
    actorId: params.actor.uid,
    actorName: sanitizeText(params.actor.displayName, LIMITS.DISPLAY_NAME_MAX),
    actorRole: params.actor.role,
    action: 'Laporan Dibatalkan Pelapor',
    fromStatus: 'Menunggu',
    toStatus: 'Dibatalkan',
    note: sanitizeText(safeReason, LIMITS.LOG_NOTE_MAX),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${params.report.id}`);
  }
}

export async function deleteReportAdmin(reportId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reports/${reportId}`);
  }
}

export async function checkSeedStatus(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'schoolSeedV3_smk'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch {
    return false;
  }
}

export async function seedSampleSchoolData(actor: UserPrivate): Promise<void> {
  const alreadySeeded = await checkSeedStatus();
  if (alreadySeeded) return;

  // Bersihkan data contoh lama (SMA IPA/IPS) jika sempat tersimpan sebelumnya
  const legacyFacilityIds = [
    'fac-kelas-x-a',
    'fac-kelas-xi-ipa-2',
    'fac-kelas-xii-ips-1',
    'fac-lab-komp-1',
    'fac-lab-fisika',
    'fac-toilet-putra-a',
  ];
  const legacyReportIds = [
    'rep-ex-01',
    'rep-ex-02',
    'rep-ex-03',
    'rep-ex-04',
    'rep-ex-05',
    'rep-ex-06',
    'rep-ex-07',
    'rep-ex-08',
    'rep-ex-09',
    'rep-ex-10',
  ];

  const sampleFacilities: Array<{
    id: string;
    name: string;
    building: string;
    floor: string;
    type: FacilityType;
    assetCount: number;
  }> = [
    { id: 'fac-mplb-1', name: 'Ruang Kelas XI MPLB 1', building: 'Gedung MPLB', floor: 'Lantai 2', type: 'Ruang Kelas', assetCount: 44 },
    { id: 'fac-mplb-2', name: 'Ruang Kelas X MPLB 2', building: 'Gedung MPLB', floor: 'Lantai 1', type: 'Ruang Kelas', assetCount: 42 },
    { id: 'fac-akl-2', name: 'Ruang Kelas XII AKL 2', building: 'Gedung AKL', floor: 'Lantai 2', type: 'Ruang Kelas', assetCount: 40 },
    { id: 'fac-pplg-lab', name: 'Lab Komputer PPLG 1', building: 'Gedung PPLG', floor: 'Lantai 2', type: 'Laboratorium', assetCount: 38 },
    { id: 'fac-tjkt-lab', name: 'Lab Jaringan TJKT', building: 'Gedung TJKT', floor: 'Lantai 1', type: 'Laboratorium', assetCount: 34 },
    { id: 'fac-pemasaran-lab', name: 'Lab Praktik Pemasaran', building: 'Gedung Pemasaran', floor: 'Lantai 1', type: 'Laboratorium', assetCount: 28 },
    { id: 'fac-ulp-lab', name: 'Ruang Praktik ULP', building: 'Gedung ULP', floor: 'Lantai 1', type: 'Ruang Kelas', assetCount: 32 },
    { id: 'fac-perpus', name: 'Perpustakaan Sekolah', building: 'Gedung Utama', floor: 'Lantai 2', type: 'Fasilitas Umum', assetCount: 60 },
    { id: 'fac-ruang-guru', name: 'Ruang Guru Utama', building: 'Gedung Utama', floor: 'Lantai 1', type: 'Perkantoran', assetCount: 54 },
    { id: 'fac-toilet-mplb', name: 'Toilet Putra Lt. 1', building: 'Gedung MPLB', floor: 'Lantai 1', type: 'Toilet & Sanitasi', assetCount: 12 },
  ];

  const sampleReports: Array<{
    id: string;
    ticketCode: string;
    title: string;
    description: string;
    category: ReportCategory;
    location: string;
    building: string;
    facilityNote: string;
    urgency: UrgencyLevel;
    priority: PriorityLevel;
    status: ReportStatus;
    adminNote: string;
    resolutionNote: string;
    estimatedCost: number;
    reporterRating: number;
    reporterFeedback: string;
  }> = [
    {
      id: 'rep-smk-01',
      ticketCode: 'SMP-2026-3001',
      title: 'Proyektor kelas redup dan berkedip saat jam pertama',
      description: 'Lampu proyektor menampilkan gambar sangat redup disertai kedipan warna kuning sehingga materi praktik MPLB tidak terbaca dari bangku belakang.',
      category: 'Proyektor & Audio',
      location: 'Ruang Kelas XI MPLB 1',
      building: 'Gedung MPLB',
      facilityNote: 'INV-PRJ-014',
      urgency: 'Tinggi',
      priority: 'Belum Dinilai',
      status: 'Menunggu',
      adminNote: '',
      resolutionNote: '',
      estimatedCost: 0,
      reporterRating: 0,
      reporterFeedback: '',
    },
    {
      id: 'rep-smk-02',
      ticketCode: 'SMP-2026-3002',
      title: 'AC meneteskan air di dekat baris komputer praktik',
      description: 'Unit AC dinding sebelah timur meneteskan air cukup deras ke area meja komputer siswa nomor 5 sampai 8. Sudah ditadah sementara menggunakan ember.',
      category: 'AC & Kelistrikan',
      location: 'Lab Komputer PPLG 1',
      building: 'Gedung PPLG',
      facilityNote: 'INV-AC-022',
      urgency: 'Darurat',
      priority: 'Darurat',
      status: 'Diproses',
      adminNote: 'Segera cek saluran pembuangan dan amankan stop kontak terdekat.',
      resolutionNote: 'Pipa drainase tersumbat lumut, sedang dibersihkan dan dicek ulang.',
      estimatedCost: 0,
      reporterRating: 0,
      reporterFeedback: '',
    },
    {
      id: 'rep-smk-03',
      ticketCode: 'SMP-2026-3003',
      title: 'Keran wastafel patah dan air terus mengalir',
      description: 'Tuas keran pada wastafel bilik kedua patah sehingga aliran air tidak dapat ditutup penuh dan membuat lantai licin.',
      category: 'Toilet & Sanitasi',
      location: 'Toilet Putra Lt. 1',
      building: 'Gedung MPLB',
      facilityNote: 'SAN-MPLB-02',
      urgency: 'Tinggi',
      priority: 'Tinggi',
      status: 'Diverifikasi',
      adminNote: 'Dijadwalkan penggantian keran stainless standar oleh tim sarpras.',
      resolutionNote: '',
      estimatedCost: 0,
      reporterRating: 0,
      reporterFeedback: '',
    },
    {
      id: 'rep-smk-04',
      ticketCode: 'SMP-2026-3004',
      title: 'Tiga kursi siswa memiliki baut sandaran longgar',
      description: 'Sandaran kursi di baris tengah berbunyi dan goyang saat digunakan. Perlu pengencangan ulang atau penggantian mur baut.',
      category: 'Meja & Kursi',
      location: 'Ruang Kelas XII AKL 2',
      building: 'Gedung AKL',
      facilityNote: 'INV-KRS-118',
      urgency: 'Sedang',
      priority: 'Sedang',
      status: 'Selesai',
      adminNote: 'Masuk jadwal perawatan rutin mingguan.',
      resolutionNote: 'Seluruh baut sandaran telah diganti dengan mur pengunci baru dan sudah kokoh.',
      estimatedCost: 0,
      reporterRating: 5,
      reporterFeedback: 'Respons cepat dan kursi sudah nyaman dipakai lagi.',
    },
    {
      id: 'rep-smk-05',
      ticketCode: 'SMP-2026-3005',
      title: 'PC praktik nomor 12 gagal masuk sistem operasi',
      description: 'Komputer menampilkan pesan boot device tidak ditemukan saat praktikum jaringan dan administrasi server TJKT.',
      category: 'Komputer & IT',
      location: 'Lab Jaringan TJKT',
      building: 'Gedung TJKT',
      facilityNote: 'INV-PC-TJKT-12',
      urgency: 'Sedang',
      priority: 'Sedang',
      status: 'Selesai',
      adminNote: 'Periksa kabel SATA dan koneksi SSD.',
      resolutionNote: 'Kabel daya SSD longgar sudah dipasang ulang dan komputer berjalan normal.',
      estimatedCost: 0,
      reporterRating: 4,
      reporterFeedback: 'Sudah bisa digunakan siswa pada jam praktik berikutnya.',
    },
    {
      id: 'rep-smk-06',
      ticketCode: 'SMP-2026-3006',
      title: 'Gagang pintu ruang praktikum macet dari dalam',
      description: 'Kunci slot pintu terasa sangat keras saat dibuka sehingga harus didorong kuat.',
      category: 'Bangunan & Pintu',
      location: 'Lab Praktik Pemasaran',
      building: 'Gedung Pemasaran',
      facilityNote: 'PNT-PMS-01',
      urgency: 'Tinggi',
      priority: 'Belum Dinilai',
      status: 'Menunggu',
      adminNote: '',
      resolutionNote: '',
      estimatedCost: 0,
      reporterRating: 0,
      reporterFeedback: '',
    },
    {
      id: 'rep-smk-07',
      ticketCode: 'SMP-2026-3007',
      title: 'Speaker ruang simulasi wisata berdengung saat dinyalakan',
      description: 'Suara dengung muncul terus-menerus meski kabel audio sudah dilepas dari laptop presentasi.',
      category: 'Proyektor & Audio',
      location: 'Ruang Praktik ULP',
      building: 'Gedung ULP',
      facilityNote: 'INV-SPK-ULP-04',
      urgency: 'Rendah',
      priority: 'Rendah',
      status: 'Diverifikasi',
      adminNote: 'Dijadwalkan pengecekan kabel grounding minggu ini.',
      resolutionNote: '',
      estimatedCost: 0,
      reporterRating: 0,
      reporterFeedback: '',
    },
    {
      id: 'rep-smk-08',
      ticketCode: 'SMP-2026-3008',
      title: 'Stop kontak meja guru bagian sudut tidak berarus',
      description: 'Dua lubang stop kontak di sudut timur ruangan tidak mengalirkan listrik untuk printer.',
      category: 'AC & Kelistrikan',
      location: 'Ruang Guru Utama',
      building: 'Gedung Utama',
      facilityNote: 'STK-RG-03',
      urgency: 'Sedang',
      priority: 'Sedang',
      status: 'Diproses',
      adminNote: 'Pastikan MCB dimatikan saat pembongkaran.',
      resolutionNote: 'Terminal kabel longgar, sedang diganti rumah stop kontak baru.',
      estimatedCost: 0,
      reporterRating: 0,
      reporterFeedback: '',
    },
    {
      id: 'rep-smk-09',
      ticketCode: 'SMP-2026-3009',
      title: 'Penggantian gorden baru warna berbeda untuk kelas',
      description: 'Mengusulkan penggantian seluruh gorden ruang kelas karena warnanya sudah kurang serasi.',
      category: 'Lainnya',
      location: 'Ruang Kelas X MPLB 2',
      building: 'Gedung MPLB',
      facilityNote: '',
      urgency: 'Rendah',
      priority: 'Rendah',
      status: 'Ditolak',
      adminNote: 'Gorden masih berfungsi baik. Penggantian estetika diajukan melalui rencana sekolah semester depan.',
      resolutionNote: '',
      estimatedCost: 0,
      reporterRating: 0,
      reporterFeedback: '',
    },
    {
      id: 'rep-smk-10',
      ticketCode: 'SMP-2026-3010',
      title: 'Engsel lemari buku referensi kiri patah',
      description: 'Pintu lemari kaca sebelah kiri miring dan sulit ditutup rapat sehingga berisiko jatuh.',
      category: 'Meja & Kursi',
      location: 'Perpustakaan Sekolah',
      building: 'Gedung Utama',
      facilityNote: 'INV-LMR-009',
      urgency: 'Sedang',
      priority: 'Sedang',
      status: 'Selesai',
      adminNote: 'Segera pasang engsel pengganti agar aman bagi siswa.',
      resolutionNote: 'Dua engsel sendok sudah diganti baru dan pintu lemari kembali rata.',
      estimatedCost: 0,
      reporterRating: 5,
      reporterFeedback: 'Sudah rapi dan aman digunakan kembali.',
    },
  ];

  // Cek ID yang sudah ada agar tidak memicu update dengan createdAt baru (dilarang rules)
  let existingFacilityIds = new Set<string>();
  let existingReportIds = new Set<string>();
  try {
    const [facSnap, repSnap] = await Promise.all([
      getDocs(query(collection(db, 'facilities'), where('assetCount', '>=', 0), limit(200))),
      getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(200))),
    ]);
    existingFacilityIds = new Set(facSnap.docs.map((d) => d.id));
    existingReportIds = new Set(repSnap.docs.map((d) => d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }

  const batch = writeBatch(db);

  for (const oldFacId of legacyFacilityIds) {
    if (existingFacilityIds.has(oldFacId)) {
      batch.delete(doc(db, 'facilities', oldFacId));
    }
  }
  for (const oldRepId of legacyReportIds) {
    if (existingReportIds.has(oldRepId)) {
      batch.delete(doc(db, 'reports', oldRepId, 'logs', `log-${oldRepId}-init`));
      batch.delete(doc(db, 'reports', oldRepId));
    }
  }

  for (const f of sampleFacilities) {
    if (existingFacilityIds.has(f.id)) continue;
    batch.set(doc(db, 'facilities', f.id), {
      name: f.name,
      building: f.building,
      floor: f.floor,
      type: f.type,
      assetCount: f.assetCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const r of sampleReports) {
    if (existingReportIds.has(r.id)) continue;
    const payload: Record<string, unknown> = {
      ticketCode: r.ticketCode,
      title: r.title,
      description: r.description,
      category: r.category,
      location: r.location,
      building: r.building,
      facilityNote: r.facilityNote,
      urgency: r.urgency,
      priority: r.priority,
      status: r.status,
      reporterId: actor.uid,
      reporterName: sanitizeText(actor.displayName, LIMITS.DISPLAY_NAME_MAX),
      reporterUnit: sanitizeText(actor.unit || 'Tata Usaha', LIMITS.UNIT_MAX),
      assignedToId: '',
      assignedToName:
        r.status === 'Diproses' || r.status === 'Selesai'
          ? 'Tim Sarpras Sekolah'
          : '',
      adminNote: r.adminNote,
      resolutionNote: r.resolutionNote,
      estimatedCost: r.estimatedCost,
      reporterRating: r.reporterRating,
      reporterFeedback: r.reporterFeedback,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (r.status === 'Diverifikasi' || r.status === 'Diproses' || r.status === 'Selesai') {
      payload.verifiedAt = serverTimestamp();
    }
    if (r.status === 'Selesai') {
      payload.completedAt = serverTimestamp();
    }
    batch.set(doc(db, 'reports', r.id), payload);
    batch.set(doc(db, 'reports', r.id, 'logs', `log-${r.id}-init`), {
      reportId: r.id,
      actorId: actor.uid,
      actorName: sanitizeText(actor.displayName, LIMITS.DISPLAY_NAME_MAX),
      actorRole: actor.role,
      action: 'Laporan Awal Dimuat',
      fromStatus: '',
      toStatus: r.status,
      note: `Status: ${r.status}. ${r.resolutionNote || r.adminNote || 'Menunggu verifikasi Admin/TU.'}`,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'meta', 'schoolSeedV3_smk'), {
    seeded: true,
    seededBy: actor.uid,
    seededAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'reports');
  }
}

export async function fetchSchoolSettings(): Promise<SchoolSettings> {
  const path = 'settings/school';
  try {
    const snap = await getDoc(doc(db, 'settings', 'school'));
    if (!snap.exists()) return DEFAULT_SCHOOL_SETTINGS;
    const data = snap.data() as SchoolSettings;
    if (!data.schoolName || data.schoolName.trim() === 'SMA Negeri 1 Harapan') {
      return { ...data, schoolName: DEFAULT_SCHOOL_SETTINGS.schoolName };
    }
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSchoolSettings(params: {
  actorUid: string;
  schoolName: string;
  academicYear: string;
  targetResolutionDays: number;
}): Promise<void> {
  const path = 'settings/school';
  const safeDays = Math.min(90, Math.max(1, Math.round(params.targetResolutionDays || 3)));
  try {
    await setDoc(doc(db, 'settings', 'school'), {
      schoolName: sanitizeText(params.schoolName || DEFAULT_SCHOOL_SETTINGS.schoolName, 120),
      academicYear: sanitizeText(params.academicYear || DEFAULT_SCHOOL_SETTINGS.academicYear, 20),
      targetResolutionDays: safeDays,
      updatedBy: params.actorUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
