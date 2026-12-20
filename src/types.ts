import { Timestamp } from 'firebase/firestore';

export type UserRole = 'guru' | 'admin' | 'petugas' | 'kepala_sekolah';

export type ReportCategory =
  | 'Meja & Kursi'
  | 'Komputer & IT'
  | 'Proyektor & Audio'
  | 'AC & Kelistrikan'
  | 'Toilet & Sanitasi'
  | 'Bangunan & Pintu'
  | 'Lainnya';

export type UrgencyLevel = 'Rendah' | 'Sedang' | 'Tinggi' | 'Darurat';

export type PriorityLevel = 'Belum Dinilai' | 'Rendah' | 'Sedang' | 'Tinggi' | 'Darurat';

export type ReportStatus =
  | 'Menunggu'
  | 'Diverifikasi'
  | 'Diproses'
  | 'Selesai'
  | 'Ditolak'
  | 'Dibatalkan';

export type FacilityType =
  | 'Ruang Kelas'
  | 'Laboratorium'
  | 'Perkantoran'
  | 'Toilet & Sanitasi'
  | 'Fasilitas Umum';

export type AppView =
  | 'ringkasan'
  | 'laporan'
  | 'buat_laporan'
  | 'evaluasi'
  | 'fasilitas'
  | 'pengguna';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'nurnifsya@gmail.com';

export const LIMITS = {
  UID_MAX: 128,
  EMAIL_MAX: 200,
  DISPLAY_NAME_MAX: 100,
  UNIT_MAX: 100,
  TICKET_CODE_MAX: 32,
  TITLE_MIN: 3,
  TITLE_MAX: 140,
  DESCRIPTION_MIN: 5,
  DESCRIPTION_MAX: 1200,
  LOCATION_MIN: 2,
  LOCATION_MAX: 120,
  BUILDING_MIN: 2,
  BUILDING_MAX: 80,
  FACILITY_NOTE_MAX: 160,
  ADMIN_NOTE_MAX: 600,
  RESOLUTION_NOTE_MAX: 800,
  FEEDBACK_MAX: 400,
  LOG_ACTION_MAX: 80,
  LOG_NOTE_MAX: 800,
  FLOOR_MAX: 20,
  COST_MAX: 500000000,
  ASSET_COUNT_MAX: 5000,
  PHOTO_DATA_URL_MAX: 180000,
} as const;

export const REPORT_CATEGORIES: ReportCategory[] = [
  'Meja & Kursi',
  'Komputer & IT',
  'Proyektor & Audio',
  'AC & Kelistrikan',
  'Toilet & Sanitasi',
  'Bangunan & Pintu',
  'Lainnya',
];

export const URGENCY_LEVELS: UrgencyLevel[] = ['Rendah', 'Sedang', 'Tinggi', 'Darurat'];

export const PRIORITY_LEVELS: PriorityLevel[] = [
  'Belum Dinilai',
  'Rendah',
  'Sedang',
  'Tinggi',
  'Darurat',
];

export const REPORT_STATUSES: ReportStatus[] = [
  'Menunggu',
  'Diverifikasi',
  'Diproses',
  'Selesai',
  'Ditolak',
  'Dibatalkan',
];

export const FACILITY_TYPES: FacilityType[] = [
  'Ruang Kelas',
  'Laboratorium',
  'Perkantoran',
  'Toilet & Sanitasi',
  'Fasilitas Umum',
];

export const ROLE_LABELS: Record<UserRole, string> = {
  guru: 'Guru / Pegawai',
  admin: 'Admin / TU',
  petugas: 'Petugas Sarpras',
  kepala_sekolah: 'Kepala Sekolah',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  guru: 'Mengirim laporan kerusakan dan memantau status tindak lanjut.',
  admin: 'Memverifikasi laporan, menentukan prioritas, dan menugaskan petugas.',
  petugas: 'Menindaklanjuti perbaikan lapangan dan memperbarui progres teknis.',
  kepala_sekolah: 'Memantau seluruh laporan dan meninjau evaluasi perawatan fasilitas.',
};

export const STATUS_DESCRIPTIONS: Record<ReportStatus, string> = {
  Menunggu: 'Menunggu verifikasi Admin/TU',
  Diverifikasi: 'Telah diterima & siap ditindaklanjuti',
  Diproses: 'Sedang dalam penanganan Petugas Sarpras',
  Selesai: 'Perbaikan telah diselesaikan',
  Ditolak: 'Laporan tidak dapat diproses',
  Dibatalkan: 'Laporan dibatalkan oleh pelapor',
};

export const URGENCY_DESCRIPTIONS: Record<UrgencyLevel, string> = {
  Rendah: 'Tidak mengganggu kegiatan belajar mengajar secara langsung.',
  Sedang: 'Mengurangi kenyamanan, perlu dijadwalkan perbaikan.',
  Tinggi: 'Mengganggu kegiatan kelas atau layanan administrasi.',
  Darurat: 'Berisiko keselamatan atau menghentikan total aktivitas ruang.',
};

export interface UserPrivate {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  unit: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  unit: string;
  updatedAt?: Timestamp | null;
}

export interface FacilityReport {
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
  reporterId: string;
  reporterName: string;
  reporterUnit: string;
  assignedToId: string;
  assignedToName: string;
  adminNote: string;
  resolutionNote: string;
  estimatedCost: number;
  reporterRating: number;
  reporterFeedback: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  verifiedAt?: Timestamp | null;
  completedAt?: Timestamp | null;
}

export interface ReportLog {
  id: string;
  reportId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  fromStatus: string;
  toStatus: string;
  note: string;
  createdAt?: Timestamp | null;
}

export type PhotoKind = 'before' | 'after';

export interface ReportPhoto {
  reportId: string;
  kind: PhotoKind;
  dataUrl: string;
  uploadedBy: string;
  uploadedByName: string;
  createdAt?: Timestamp | null;
}

export interface AppNotification {
  id: string;
  reportId: string;
  ticketCode: string;
  title: string;
  message: string;
  createdAt: number;
  read: boolean;
}

export interface FacilityLocation {
  id: string;
  name: string;
  building: string;
  floor: string;
  type: FacilityType;
  assetCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SchoolSettings {
  schoolName: string;
  academicYear: string;
  targetResolutionDays: number;
  updatedBy?: string;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_SCHOOL_SETTINGS: SchoolSettings = {
  schoolName: 'SMKN 8 Padjajaran',
  academicYear: '2026/2027',
  targetResolutionDays: 3,
};

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}
