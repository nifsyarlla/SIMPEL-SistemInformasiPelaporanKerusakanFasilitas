# Spesifikasi Keamanan Firestore — SIMPEL

## 1. Invarian Data
1. **Isolasi PII**: Email pengguna hanya tersimpan di `/users/{userId}` dan hanya boleh dibaca oleh pemilik akun atau Admin/TU terverifikasi. Direktori `/userProfiles/{userId}` hanya menyimpan `displayName`, `role`, dan `unit`.
2. **Pencegahan Eskalasi Peran**: Pengguna baru hanya dapat membuat profil awal dengan peran `guru` (kecuali email bootstrap admin terverifikasi). Hanya Admin/TU yang dapat mengubah kolom `role`.
3. **Integritas Identitas Pelapor**: Saat membuat laporan di `/reports/{reportId}`, `reporterId` wajib sama dengan `request.auth.uid`, `status` wajib `Menunggu`, dan `priority` wajib `Belum Dinilai` (kecuali dibuat oleh Admin). `reporterId`, `reporterName`, `ticketCode`, dan `createdAt` bersifat immutable.
4. **Master Gate Riwayat**: Setiap entri `/reports/{reportId}/logs/{logId}` wajib merujuk ke laporan induk yang ada, dengan `actorId == request.auth.uid` dan bersifat append-only (tidak dapat diubah atau dihapus pengguna biasa).
5. **Penguncian Status Terminal**: Laporan berstatus `Selesai` atau `Ditolak` tidak dapat diubah statusnya lagi kecuali oleh Admin/TU (atau pelapor hanya boleh mengirim `reporterRating` & `reporterFeedback` saat status `Selesai`).
6. **Integritas Temporal**: `createdAt` dan `updatedAt` wajib menggunakan `request.time` (server timestamp).

## 2. Daftar "Dirty Dozen" Payload Uji
1. **Self-Role Escalation**: User biasa membuat `/users/{uid}` dengan `role: "admin"`.
2. **Profile Role Tampering**: User biasa update `/users/{uid}` mengubah `role` menjadi `"admin"`.
3. **PII Snooping**: User non-admin membaca `/users/{otherUid}` atau melakukan `list` seluruh `/users`.
4. **Reporter Spoofing**: User A membuat laporan dengan `reporterId: "user-b"`.
5. **State Shortcutting on Create**: Pelapor membuat laporan langsung dengan `status: "Selesai"`.
6. **Shadow Field Injection**: Menambahkan field tersembunyi `isApproved: true` saat create laporan.
7. **ID Poisoning**: Membuat dokumen dengan ID panjang >128 karakter atau berisi spasi/simbol.
8. **Guru Unauthorized Triage**: Pelapor mencoba mengubah `status` menjadi `"Diproses"` atau `priority` menjadi `"Darurat"`.
9. **Terminal State Reopening**: Petugas mencoba mengubah laporan `Selesai` kembali menjadi `"Diproses"`.
10. **Log Forgery**: User menulis log dengan `actorId` milik orang lain atau mencoba menghapus log.
11. **Value Poisoning**: Mengisi `estimatedCost` negatif atau `title` >140 karakter.
12. **Client-Side List Scraping**: User biasa melakukan `list` pada `/reports` tanpa filter `reporterId == auth.uid`.
