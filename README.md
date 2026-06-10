# Sistem Peminjaman Sarana & Prasarana HIMSI UIN Jakarta (SIP-SARPRAS HIMSI)

SIP-SARPRAS HIMSI adalah aplikasi berbasis web yang dirancang khusus untuk memfasilitasi dan mengelola proses peminjaman sarana serta prasarana milik Himpunan Mahasiswa Sistem Informasi (HIMSI) UIN Syarif Hidayatullah Jakarta. 

Aplikasi ini dikembangkan sebagai purwarupa (prototype) untuk memenuhi tugas kuliah mata kuliah **Analisis dan Perancangan Sistem**.

---

## 🚀 Fitur Utama

### 👥 Peran Pengguna (Role-Based Access)
1. **Anggota (Mahasiswa):**
   - Melihat katalog sarana & prasarana yang tersedia secara aktual.
   - Mengajukan permohonan peminjaman dengan perhitungan durasi dan tarif sewa otomatis.
   - Mengunggah bukti pembayaran untuk aset berbayar.
   - Memantau riwayat status peminjaman (Menunggu persetujuan, Disetujui, Ditolak, Aktif, Selesai, Terlambat).
   - Melakukan konfirmasi pengembalian aset mandiri.
2. **Admin (Pengelola Sarpras):**
   - Dashboard statistik peminjaman aktif, pengajuan masuk, dan total inventaris.
   - Validasi dan verifikasi permohonan peminjaman (Setuju/Tolak dengan catatan).
   - Validasi dan konfirmasi pembayaran dari anggota.
   - Manajemen Inventaris penuh (CRUD Aset dengan foto, kategori, biaya sewa harian, dan jumlah stok).
   - Pencatatan log serah terima aset (handover).
   - Ekspor laporan rekapitulasi transaksi peminjaman dalam format PDF.

---

## 🛠️ Tech Stack

- **Frontend Framework:** [Next.js](https://nextjs.org) (App Router, TypeScript)
- **Styling:** Tailwind CSS & Lucide Icons
- **Backend & Database:** [Supabase](https://supabase.com) (PostgreSQL, Auth, Storage Bucket untuk gambar aset & bukti bayar, Real-time Channels)
- **Notification & Interactivity:** Sonner Toasts & Real-time Client Subscriptions

---

## 📦 Jalankan Proyek Secara Lokal

### 1. Prasyarat
Pastikan Anda sudah menginstal:
- [Node.js](https://nodejs.org) (Versi 18 ke atas direkomendasikan)
- Akun [Supabase](https://supabase.com) (untuk database dan storage)

### 2. Klon Repositori
```bash
git clone https://github.com/FaizAqeel07/APSI-Sistem-Peminjaman-HIMSI.git
cd APSI-Sistem-Peminjaman-HIMSI
```

### 3. Instal Dependensi
```bash
npm install
```

### 4. Konfigurasi Environment Variables
Buat berkas `.env.local` di root folder proyek dan masukkan kredensial Supabase Anda:
```env
NEXT_PUBLIC_SUPABASE_URL=https://<PROJECT-ID>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<YOUR-ANON-KEY>

```

### 5. Setup Database Supabase
Jalankan isi query dari berkas `supabase/schema.sql` di **SQL Editor** pada dashboard Supabase Anda. Query ini akan otomatis membuat:
- Tabel-tabel yang dibutuhkan (`profiles`, `assets`, `loan_requests`, `payments`, `notifications`, `reports`).
- RLS (Row Level Security) policies untuk keamanan data.
- Trigger database untuk penomoran otomatis kode peminjaman (`generate_request_code`).
- Storage buckets (`asset-images` dan `payment-proofs`) dengan akses publik.

### 6. Jalankan Server Pengembangan
```bash
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) di browser untuk melihat aplikasi berjalan.

---

## 📝 Lisensi
Proyek ini dibuat untuk keperluan akademis dan pembelajaran internal HIMSI UIN Syarif Hidayatullah Jakarta.
