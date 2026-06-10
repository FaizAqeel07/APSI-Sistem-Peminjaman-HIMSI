"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, Calendar, FileText, ChevronDown, Check, ArrowRight, Eye } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusChip } from "@/components/StatusChip";
import { supabase } from "@/lib/supabase";
import { LoanRequestWithRelations } from "@/types";
import { formatDateIndo, formatRupiah, getDurationDays } from "@/lib/utils";
import { toast } from "sonner";

function RiwayatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlightedId = searchParams ? searchParams.get("id") : null;

  const [loans, setLoans] = useState<LoanRequestWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("Semua Status");
  const [selectedLoan, setSelectedLoan] = useState<LoanRequestWithRelations | null>(null);

  useEffect(() => {
    async function loadLoans() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/login");
        return;
      }

      try {
        const { data, error } = await supabase
          .from("loan_requests")
          .select(`
            *,
            assets (
              nama_aset,
              kategori,
              foto,
              biaya_harian
            ),
            payments (
              nominal,
              status,
              bukti_bayar
            )
          `)
          .eq("id_anggota", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;
        if (data) {
          const formatted = data.map((item: any) => {
            const assets = Array.isArray(item.assets) ? item.assets[0] : item.assets;
            const payments = Array.isArray(item.payments) ? item.payments[0] : item.payments;
            return {
              ...item,
              assets,
              payments: payments || null,
            };
          }) as unknown as LoanRequestWithRelations[];
          setLoans(formatted);
          
          // Open detail of highlighted ID if present
          if (highlightedId) {
            const found = formatted.find((l) => l.id === highlightedId);
            if (found) setSelectedLoan(found);
          }
        }
      } catch (err: any) {
        toast.error("Gagal memuat riwayat: " + err.message);
      } finally {
        setLoading(false);
      }
    }
    loadLoans();
  }, [router, highlightedId]);

  // Filtering logic
  const filteredLoans = loans.filter((loan) => {
    if (statusFilter === "Semua Status") return true;
    
    // Map human readable filters to DB status values
    if (statusFilter === "Menunggu") return loan.status === "menunggu";
    if (statusFilter === "Disetujui") return ["disetujui", "siap_serah"].includes(loan.status);
    if (statusFilter === "Ditolak") return loan.status === "ditolak";
    if (statusFilter === "Pembayaran") return loan.status === "menunggu_pembayaran";
    if (statusFilter === "Aktif") return loan.status === "aktif";
    if (statusFilter === "Selesai") return loan.status === "selesai";
    if (statusFilter === "Terlambat") return loan.status === "terlambat";
    return true;
  });

  const filterOptions = [
    "Semua Status",
    "Menunggu",
    "Disetujui",
    "Ditolak",
    "Pembayaran",
    "Aktif",
    "Selesai",
    "Terlambat",
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-8 py-6">
        {/* Header Section */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="font-heading font-bold text-3xl text-[#0F265C] tracking-tight">
              Permohonan Saya
            </h1>
            <p className="font-body text-gray-500 text-sm mt-0.5">
              Kelola dan pantau status permohonan peminjaman sarana prasarana Anda.
            </p>
          </div>
          
          {/* Dropdown status */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="appearance-none border border-[#CBD5E1] rounded-lg bg-white pl-4 pr-10 py-2.5 text-sm font-semibold text-[#0F265C] focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] cursor-pointer shadow-sm transition"
            >
              {filterOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === "Semua Status" ? "Semua Status ▼" : opt}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4.5 h-4.5 text-gray-400 absolute right-3 top-3.5 pointer-events-none" />
          </div>
        </div>

        {/* List Items */}
        <div className="mt-8">
          <h2 className="font-heading font-semibold text-lg text-[#0F265C] mb-4">
            List Permohonan
          </h2>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white border border-[#E2E8F0] rounded-lg p-5 h-36 animate-pulse"></div>
              ))}
            </div>
          ) : filteredLoans.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-12 text-center text-gray-400 flex flex-col items-center shadow-sm">
              <FileText className="w-12 h-12 text-gray-300 mb-2" />
              <p className="text-sm font-semibold">Belum ada permohonan peminjaman</p>
              <p className="text-xs text-gray-400 mt-0.5">Permohonan peminjaman Anda akan muncul di sini.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredLoans.map((loan) => {
                const assetData = loan.assets;
                const paymentData = loan.payments;
                const duration = getDurationDays(loan.tgl_pinjam, loan.tgl_kembali_rencana);
                const isPaid = paymentData?.status === "terkonfirmasi" || loan.status === "lunas" || loan.status === "siap_serah" || loan.status === "aktif" || loan.status === "selesai";

                return (
                  <div
                    key={loan.id}
                    className={`bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col sm:flex-row gap-5 relative hover:shadow-md transition ${
                      highlightedId === loan.id ? "ring-2 ring-[#F7941D] border-[#F7941D]" : ""
                    }`}
                  >
                    {/* Image Thumbnail */}
                    <div className="w-full sm:w-40 h-28 object-cover rounded-lg flex-shrink-0 bg-slate-100 flex items-center justify-center text-gray-400 overflow-hidden border border-[#E2E8F0]">
                      {assetData?.foto ? (
                        <img
                          src={assetData.foto}
                          alt={assetData.nama_aset}
                          className="object-cover w-full h-full"
                        />
                      ) : (
                        <Camera className="w-8 h-8 text-gray-300" />
                      )}
                    </div>

                    {/* Info Block */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        {/* Title & Request Code */}
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h3 className="text-lg font-bold text-[#0F265C] leading-snug">
                            {assetData?.nama_aset}
                          </h3>
                          <span className="font-mono text-xs text-gray-400 bg-gray-50 border border-gray-100 px-2 py-0.5 rounded">
                            {loan.request_code}
                          </span>
                        </div>

                        {/* Details */}
                        <div className="space-y-1 text-xs text-gray-600 font-body">
                          <p className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-gray-400" />
                            <span>
                              {formatDateIndo(loan.tgl_pinjam)} s.d {formatDateIndo(loan.tgl_kembali_rencana)} ({duration} Hari)
                            </span>
                          </p>
                          <p>
                            <span className="text-gray-400">Keperluan:</span> {loan.keperluan}
                          </p>
                          <p>
                            <span className="text-gray-400">Diajukan:</span> {loan.created_at ? new Date(loan.created_at).toLocaleString("id-ID") : "-"}
                          </p>
                        </div>

                        {/* Catatan Admin jika ditolak */}
                        {loan.status === "ditolak" && loan.catatan_admin && (
                          <div className="bg-red-50 border border-red-100 rounded p-3 mt-3 text-xs text-red-700">
                            <span className="font-semibold block mb-0.5">Catatan Admin:</span>
                            {loan.catatan_admin}
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-4 mt-4 border-t border-gray-100 pt-3">
                        <button
                          onClick={() => setSelectedLoan(loan)}
                          className="text-xs text-[#0F265C] underline font-semibold flex items-center gap-1 hover:text-[#3E5C9A]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat Detail</span>
                        </button>

                        {/* Lapor Pengembalian */}
                        {loan.status === "aktif" && (
                          <button
                            onClick={() => router.push(`/pengembalian/${loan.id}`)}
                            className="border border-[#0F265C] text-[#0F265C] bg-white hover:bg-slate-50 rounded px-3 py-1.5 text-xs font-semibold transition"
                          >
                            Lapor Pengembalian
                          </button>
                        )}

                        {/* Upload Bukti Bayar */}
                        {loan.status === "menunggu_pembayaran" && (
                          <button
                            onClick={() => router.push(`/pembayaran/${loan.id}`)}
                            className="bg-[#F7941D] text-white hover:bg-[#e0830f] rounded px-3 py-1.5 text-xs font-semibold transition shadow-sm"
                          >
                            Upload Bukti Bayar
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Status Chip (Absolute Top-4 Right-4) */}
                    <div className="sm:absolute top-5 right-5 mt-2 sm:mt-0 self-start">
                      <StatusChip status={loan.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Detail Permohonan */}
        {selectedLoan && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              
              {/* Header */}
              <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
                <div>
                  <h3 className="font-heading font-bold text-lg">
                    Detail Permohonan
                  </h3>
                  <span className="font-mono text-xs text-gray-300">
                    Kode: {selectedLoan.request_code}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedLoan(null)}
                  className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                {/* Aset Info */}
                <div className="bg-slate-50 rounded-lg p-4 border border-gray-100 flex items-center gap-3">
                  <div className="w-16 h-12 bg-gray-200 rounded object-cover flex items-center justify-center text-gray-400 overflow-hidden">
                    {selectedLoan.assets?.foto ? (
                      <img
                        src={selectedLoan.assets.foto}
                        alt={selectedLoan.assets.nama_aset}
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <Camera className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h4 className="font-bold text-[#0F265C] text-sm">
                      {selectedLoan.assets?.nama_aset}
                    </h4>
                    <p className="text-xs text-gray-500">
                      Kategori: {selectedLoan.assets?.kategori}
                    </p>
                  </div>
                </div>

                {/* Grid details */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs leading-relaxed">
                  <div>
                    <p className="text-gray-400">Tanggal Pinjam</p>
                    <p className="font-semibold text-gray-700">{formatDateIndo(selectedLoan.tgl_pinjam)}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Batas Kembali</p>
                    <p className="font-semibold text-gray-700">{formatDateIndo(selectedLoan.tgl_kembali_rencana)}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Durasi Peminjaman</p>
                    <p className="font-semibold text-gray-700">
                      {getDurationDays(selectedLoan.tgl_pinjam, selectedLoan.tgl_kembali_rencana)} Hari
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400">Status Peminjaman</p>
                    <div className="mt-0.5">
                      <StatusChip status={selectedLoan.status} />
                    </div>
                  </div>
                  <div>
                    <p className="text-gray-400">Diajukan Pada</p>
                    <p className="font-semibold text-gray-700">
                      {selectedLoan.created_at ? new Date(selectedLoan.created_at).toLocaleString("id-ID") : "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400">Realisasi Kembali</p>
                    <p className="font-semibold text-gray-700">
                      {selectedLoan.tgl_kembali_aktual ? formatDateIndo(selectedLoan.tgl_kembali_aktual) : "Belum Dikembalikan"}
                    </p>
                  </div>
                </div>

                {/* Keperluan */}
                <div className="text-xs">
                  <p className="text-gray-400 mb-1">Keperluan / Alasan</p>
                  <p className="bg-gray-50 border border-gray-100 rounded-lg p-3 text-gray-700 text-xs leading-relaxed">
                    {selectedLoan.keperluan}
                  </p>
                </div>

                {/* Payment Info */}
                {selectedLoan.assets?.biaya_harian > 0 && (
                  <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-xs text-blue-800">
                    <p className="font-bold text-[#0F265C] mb-2">Informasi Pembayaran</p>
                    <div className="space-y-1 leading-snug">
                      <p className="flex justify-between">
                        <span>Biaya Harian Aset:</span>
                        <span className="font-semibold">{formatRupiah(selectedLoan.assets?.biaya_harian)}/hari</span>
                      </p>
                      <p className="flex justify-between">
                        <span>Total Nominal Administrasi:</span>
                        <span className="font-semibold">
                          {formatRupiah(
                            getDurationDays(selectedLoan.tgl_pinjam, selectedLoan.tgl_kembali_rencana) *
                            selectedLoan.assets?.biaya_harian
                          )}
                        </span>
                      </p>
                      <p className="flex justify-between border-t border-blue-200/50 pt-1.5 mt-1">
                        <span>Status Bayar:</span>
                        <span className="font-bold text-[#0F265C] uppercase">
                          {selectedLoan.payments?.status === "terkonfirmasi" ? "LUNAS" : selectedLoan.payments?.status || "Belum Dibayar"}
                        </span>
                      </p>
                    </div>
                  </div>
                )}

                {/* Catatan Admin */}
                {selectedLoan.catatan_admin && (
                  <div className="bg-orange-50 border border-orange-100 rounded-lg p-3 text-xs text-orange-800">
                    <span className="font-bold block mb-1">Catatan Admin</span>
                    <p className="leading-relaxed">{selectedLoan.catatan_admin}</p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-[#E2E8F0] flex justify-end bg-slate-50">
                <button
                  onClick={() => setSelectedLoan(null)}
                  className="bg-[#0F265C] text-white hover:bg-[#0a1e4a] font-semibold py-2 px-6 rounded text-sm transition"
                >
                  Tutup
                </button>
              </div>

            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function RiwayatPermohonan() {
  return (
    <Suspense fallback={
      <div className="text-center py-20 bg-white border border-[#E2E8F0] rounded-lg shadow-sm">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#0F265C] rounded-full animate-spin mx-auto"></div>
        <p className="mt-4 text-gray-500">Memuat riwayat permohonan...</p>
      </div>
    }>
      <RiwayatContent />
    </Suspense>
  );
}
