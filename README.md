# SIP-SARPRAS HIMSI — Sistem Peminjaman Sarana & Prasarana

Aplikasi web untuk mengelola peminjaman sarana dan prasarana milik Himpunan Mahasiswa Sistem Informasi (HIMSI) UIN Syarif Hidayatullah Jakarta. Dibangun sebagai tugas mata kuliah Analisis dan Perancangan Sistem Informasi (APSI).

**Live Demo:** https://apsi-sistem-peminjaman-himsi.vercel.app/

## Fitur Utama

### Mahasiswa
- Melihat katalog sarana & prasarana yang tersedia
- Mengajukan peminjaman dengan perhitungan durasi & tarif sewa otomatis
- Mengunggah bukti pembayaran untuk aset berbayar
- Memantau status peminjaman (Menunggu, Disetujui, Ditolak, Aktif, Selesai, Terlambat)
- Konfirmasi pengembalian aset secara mandiri

### Admin
- Dashboard statistik (peminjaman aktif, pengajuan masuk, total inventaris)
- Validasi pengajuan peminjaman (setuju/tolak dengan catatan)
- Validasi & konfirmasi pembayaran
- Manajemen inventaris (CRUD aset: foto, kategori, tarif sewa, stok)
- Pencatatan log serah terima aset (handover)
- Ekspor rekap transaksi ke PDF

## Tech Stack

- **Framework:** Next.js (App Router) + TypeScript
- **Styling:** Tailwind CSS, Lucide Icons
- **Backend & Database:** Supabase (PostgreSQL, Auth, Storage, Realtime)
- **Notifikasi:** Sonner Toasts

## Menjalankan Secara Lokal

### Prasyarat
- Node.js 18+
- Akun Supabase (gratis)

### Langkah-langkah

1. Clone repositori:
   ```bash
   git clone https://github.com/QelIz/APSI-Sistem-Peminjaman-HIMSI.git
   cd APSI-Sistem-Peminjaman-HIMSI
Install dependensi:
bash


npm install
Buat file .env.local di root folder:
env


NEXT_PUBLIC_SUPABASE_URL=https://<PROJECT-ID>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<YOUR-ANON-KEY>
Setup database: jalankan isi supabase/schema.sql di SQL Editor Supabase. Ini otomatis membuat tabel, RLS policies, trigger penomoran kode peminjaman, dan storage buckets (asset-images, payment-proofs).
Jalankan server:
bash


npm run dev
Buka http://localhost:3000 di browser.

📝 Catatan
Dibuat untuk keperluan akademis — tugas mata kuliah APSI, HIMSI UIN Syarif Hidayatullah Jakarta.
