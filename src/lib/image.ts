import { LIMITS } from '../types';

/**
 * Kompres foto bukti ke JPEG ringkas agar aman dan cepat dimuat di Firestore.
 */
export async function compressImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 15 MB sebelum kompresi).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = bitmapUrl;
    });

    const attempts = [
      { maxDim: 760, quality: 0.68 },
      { maxDim: 640, quality: 0.56 },
      { maxDim: 520, quality: 0.46 },
    ];

    for (const { maxDim, quality } of attempts) {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= LIMITS.PHOTO_DATA_URL_MAX) {
        return dataUrl;
      }
    }

    throw new Error('Gambar masih terlalu besar setelah dikompresi. Coba pilih foto lain.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
