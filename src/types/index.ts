export type UserRole = "anggota" | "admin";
export type AccountStatus = "aktif" | "nonaktif";
export type AssetCategory = "Elektronik" | "Fasilitas" | "Digital" | "Akun" | "Perlengkapan";
export type AssetStatus = "tersedia" | "dipinjam" | "dalam_perbaikan";

export type LoanStatus =
  | "menunggu"
  | "disetujui"
  | "ditolak"
  | "menunggu_pembayaran"
  | "lunas"
  | "siap_serah"
  | "aktif"
  | "selesai"
  | "terlambat";

export type PaymentMethod = "transfer_bank" | "tunai";
export type PaymentStatus = "menunggu" | "terkonfirmasi" | "ditolak";

export type NotificationType =
  | "permohonan_masuk"
  | "validasi_disetujui"
  | "validasi_ditolak"
  | "konfirmasi_pembayaran"
  | "pengingat_pengembalian"
  | "pengembalian_selesai";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  nim_nip: string | null;
  no_hp: string | null;
  status_akun: AccountStatus;
  avatar_url: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Asset {
  id: string;
  nama_aset: string;
  kategori: AssetCategory;
  jumlah_total: number;
  jumlah_tersedia: number;
  status: AssetStatus;
  biaya_harian: number;
  deskripsi: string | null;
  foto: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface LoanRequest {
  id: string;
  request_code: string;
  id_anggota: string;
  id_aset: string;
  tgl_permohonan?: string;
  tgl_pinjam: string;
  tgl_kembali_rencana: string;
  tgl_kembali_aktual: string | null;
  keperluan: string;
  status: LoanStatus;
  catatan_admin: string | null;
  created_at?: string;
  
  // Joined fields
  profiles?: Profile;
  assets?: Asset;
  payments?: Payment | null;
}

export interface Payment {
  id: string;
  id_peminjaman: string;
  nominal: number;
  metode_bayar: PaymentMethod | null;
  bukti_bayar: string | null;
  status: PaymentStatus;
  tgl_upload: string | null;
  tgl_konfirmasi: string | null;
  id_admin_konfirmasi: string | null;
  catatan_tambahan: string | null;

  // Joined fields
  loan_requests?: LoanRequest;
}

export interface Notification {
  id: string;
  id_peminjaman: string | null;
  id_penerima: string;
  jenis: NotificationType;
  pesan: string;
  status_kirim: "terkirim" | "gagal" | "pending";
  tgl_kirim?: string;
  retry_count: number;
  is_read: boolean;
}

export interface Report {
  id: string;
  id_admin: string;
  periode_awal: string;
  periode_akhir: string;
  filter_kategori: string | null;
  total_transaksi: number | null;
  total_aset_dipinjam: number | null;
  generated_at?: string;
  file_pdf: string | null;
}

export type LoanRequestWithRelations = LoanRequest & {
  profiles: Profile;
  assets: Asset;
  payments?: Payment | null;
};

