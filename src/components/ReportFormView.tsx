import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowLeft, Camera, Send, Trash2, X } from 'lucide-react';
import { createReportWithLog } from '../lib/firestoreService';
import { extractErrorMessage } from '../lib/format';
import { compressImageToDataUrl } from '../lib/image';
import {
  LIMITS,
  REPORT_CATEGORIES,
  URGENCY_DESCRIPTIONS,
  URGENCY_LEVELS,
  type ReportCategory,
  type UrgencyLevel,
  type UserPrivate,
} from '../types';

interface ReportFormViewProps {
  user: UserPrivate;
  initialLocation?: string;
  initialBuilding?: string;
  locationSuggestions?: string[];
  buildingSuggestions?: string[];
  onCancel: () => void;
  onCreated: (reportId: string) => void;
}

export function ReportFormView({
  user,
  initialLocation = '',
  initialBuilding = '',
  locationSuggestions = [],
  buildingSuggestions = [],
  onCancel,
  onCreated,
}: ReportFormViewProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ReportCategory>('AC & Kelistrikan');
  const [location, setLocation] = useState(initialLocation);
  const [building, setBuilding] = useState(initialBuilding);
  const [facilityNote, setFacilityNote] = useState('');
  const [urgency, setUrgency] = useState<UrgencyLevel>('Sedang');
  const [description, setDescription] = useState('');
  const [beforePhoto, setBeforePhoto] = useState<string | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCompressingPhoto(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setBeforePhoto(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setCompressingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (title.trim().length < LIMITS.TITLE_MIN) {
      setErrorMsg(`Judul minimal ${LIMITS.TITLE_MIN} karakter.`);
      return;
    }
    if (location.trim().length < LIMITS.LOCATION_MIN) {
      setErrorMsg('Ruangan atau lokasi wajib diisi.');
      return;
    }
    if (building.trim().length < LIMITS.BUILDING_MIN) {
      setErrorMsg('Nama gedung atau area wajib diisi.');
      return;
    }
    if (description.trim().length < LIMITS.DESCRIPTION_MIN) {
      setErrorMsg(`Deskripsi minimal ${LIMITS.DESCRIPTION_MIN} karakter.`);
      return;
    }

    setSubmitting(true);
    try {
      const id = await createReportWithLog({
        actor: user,
        title,
        description,
        category,
        location,
        building,
        facilityNote,
        urgency,
        beforePhotoDataUrl: beforePhoto || undefined,
      });
      onCreated(id);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Gagal mengirim laporan.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0F274A] mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali
          </button>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Lapor Kerusakan Fasilitas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Lengkapi formulir singkat di bawah ini agar Admin/TU dapat segera memverifikasi dan menugaskan petugas.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Tutup formulir laporan"
          className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#CFE0F2] rounded-xl p-6 sm:p-7 space-y-6"
      >
        {errorMsg && (
          <div className="p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {errorMsg}
          </div>
        )}

        {/* Judul & Kategori */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-8">
            <label htmlFor="report-title" className="block text-xs font-semibold text-slate-800 mb-1.5">
              Judul Kerusakan <span className="text-red-600">*</span>
            </label>
            <input
              id="report-title"
              type="text"
              required
              maxLength={LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Lampu kelas padam di barisan depan"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="report-category" className="block text-xs font-semibold text-slate-800 mb-1.5">
              Kategori <span className="text-red-600">*</span>
            </label>
            <select
              id="report-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ReportCategory)}
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
            >
              {REPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Lokasi, Gedung, Kode Inventaris (manual + auto-saran datalist) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="report-location" className="block text-xs font-semibold text-slate-800 mb-1.5">
              Ruangan / Lokasi <span className="text-red-600">*</span>
            </label>
            <input
              id="report-location"
              list="simpel-location-suggestions"
              type="text"
              required
              maxLength={LIMITS.LOCATION_MAX}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Mis. Lab Komputer PPLG 1"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
            />
            {locationSuggestions.length > 0 && (
              <datalist id="simpel-location-suggestions">
                {locationSuggestions.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            )}
          </div>

          <div>
            <label htmlFor="report-building" className="block text-xs font-semibold text-slate-800 mb-1.5">
              Gedung / Area <span className="text-red-600">*</span>
            </label>
            <input
              id="report-building"
              list="simpel-building-suggestions"
              type="text"
              required
              maxLength={LIMITS.BUILDING_MAX}
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              placeholder="Mis. Gedung PPLG"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
            />
            {buildingSuggestions.length > 0 && (
              <datalist id="simpel-building-suggestions">
                {buildingSuggestions.map((bld) => (
                  <option key={bld} value={bld} />
                ))}
              </datalist>
            )}
          </div>

          <div>
            <label htmlFor="report-asset" className="block text-xs font-semibold text-slate-800 mb-1.5">
              Kode Aset (opsional)
            </label>
            <input
              id="report-asset"
              type="text"
              maxLength={LIMITS.FACILITY_NOTE_MAX}
              value={facilityNote}
              onChange={(e) => setFacilityNote(e.target.value)}
              placeholder="Mis. INV-AC-02"
              className="w-full px-3.5 py-2.5 text-sm font-mono text-slate-900 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A]"
            />
          </div>
        </div>

        {/* Tingkat Urgensi */}
        <div>
          <span className="block text-xs font-semibold text-slate-800 mb-2">
            Tingkat Urgensi <span className="text-red-600">*</span>
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {URGENCY_LEVELS.map((lvl) => {
              const active = urgency === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setUrgency(lvl)}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#DCEBFA] border-[#0F274A] text-[#0F274A]'
                      : 'bg-white border-[#CFE0F2] text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold">{lvl}</p>
                  <p
                    className={`mt-1 text-[11px] leading-snug ${
                      active ? 'text-[#163868]/85' : 'text-slate-500'
                    }`}
                  >
                    {URGENCY_DESCRIPTIONS[lvl]}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Deskripsi */}
        <div>
          <label htmlFor="report-desc" className="block text-xs font-semibold text-slate-800 mb-1.5">
            Keterangan Kerusakan <span className="text-red-600">*</span>
          </label>
          <textarea
            id="report-desc"
            required
            rows={4}
            maxLength={LIMITS.DESCRIPTION_MAX}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan kondisi kerusakan dan dampaknya pada kegiatan sekolah..."
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#CFE0F2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F274A]/20 focus:border-[#0F274A] resize-y"
          />
          <p className="mt-1 text-[11px] text-slate-400 text-right tabular-nums">
            {description.length}/{LIMITS.DESCRIPTION_MAX}
          </p>
        </div>

        {/* Lampiran Foto Bukti */}
        <div>
          <span className="block text-xs font-semibold text-slate-800 mb-1.5">
            Foto Bukti Kerusakan (opsional)
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="sr-only"
            id="report-photo-input"
          />
          {beforePhoto ? (
            <div className="relative inline-block rounded-xl overflow-hidden border border-[#CFE0F2] bg-slate-50">
              <img
                src={beforePhoto}
                alt="Pratinjau foto kerusakan"
                className="max-h-56 w-auto object-contain block"
              />
              <button
                type="button"
                onClick={() => setBeforePhoto(null)}
                aria-label="Hapus foto bukti"
                className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-red-600/90 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Hapus
              </button>
            </div>
          ) : (
            <label
              htmlFor="report-photo-input"
              className="flex items-center justify-center gap-2.5 px-4 py-5 border border-dashed border-[#A6C4E4] bg-[#F5F9FE] hover:bg-[#EAF3FC] rounded-xl text-xs font-medium text-[#0F274A] transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#1E4D8C]" />
              <span>
                {compressingPhoto
                  ? 'Mengompres foto...'
                  : 'Ambil foto atau pilih gambar dari perangkat'}
              </span>
            </label>
          )}
          <p className="mt-1.5 text-[11px] text-slate-400">
            Foto otomatis diperkecil agar cepat diunggah dan hemat kuota.
          </p>
        </div>

        {/* Submit */}
        <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Pelapor: <span className="font-medium text-slate-800">{user.displayName}</span>
          </p>
          <div className="flex items-center gap-3 justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-[#CFE0F2] rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || compressingPhoto}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F274A] rounded-lg hover:bg-[#163868] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Mengirim...' : 'Kirim Laporan'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
