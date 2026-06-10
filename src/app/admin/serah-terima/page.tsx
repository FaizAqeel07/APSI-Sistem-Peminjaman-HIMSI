"use client";

import React, { useState, useEffect } from "react";
import { Handshake, Calendar, Search, X, ShieldCheck, ChevronLeft, ChevronRight, RefreshCw, Clipboard } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { LoanRequestWithRelations } from "@/types";
import { StatusChip } from "@/components/StatusChip";
import { formatDateIndo } from "@/lib/utils";
import { toast } from "sonner";

export default function AdminSerahTerima() {
  const [loans, setLoans] = useState<LoanRequestWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Tabs
  const [activeTab, setActiveTab] = useState<"menunggu" | "diserahkan">("menunggu");

  // Filter
  const [search, setSearch] = useState("");
  const [filterDate, setFilterDate] = useState("");

  // Modal
  const [selectedLoan, setSelectedLoan] = useState<LoanRequestWithRelations | null>(null);
  const [kondisiAset, setKondisiAset] = useState("Kondisi baik dan lengkap");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const loadLoans = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("loan_requests")
        .select(`
          *,
          profiles (
            id,
            full_name,
            email
          ),
          assets (
            id,
            nama_aset
          ),
          payments (
            status
          )
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (data) {
        const formatted = data.map((item: any) => {
          const profiles = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
          const assets = Array.isArray(item.assets) ? item.assets[0] : item.assets;
          const payments = Array.isArray(item.payments) ? item.payments[0] : item.payments;
          return {
            ...item,
            profiles,
            assets,
            payments: payments || null,
          };
        }) as unknown as LoanRequestWithRelations[];
        setLoans(formatted);
      }
    } catch (err: any) {
      toast.error("Gagal memuat data: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLoans();
  }, []);

  const handleHandover = async () => {
    if (!selectedLoan) return;
    setSubmitting(true);
    try {
      const borrower = selectedLoan.profiles;
      const asset = selectedLoan.assets;

      // 1. Update loan_requests status to 'aktif' (loan starts)
      // Save handover notes in catatan_admin
      const catatanFinal = kondisiAset ? `Diserahkan: ${kondisiAset}` : "Diserahkan tanpa catatan kondisi khusus";
      
      const { error: loanError } = await supabase
        .from("loan_requests")
        .update({
          status: "aktif",
          catatan_admin: catatanFinal,
        })
        .eq("id", selectedLoan.id);

      if (loanError) throw loanError;

      // 2. Create notification for borrower
      if (borrower) {
        await supabase.from("notifications").insert({
          id_penerima: borrower.id,
          id_peminjaman: selectedLoan.id,
          jenis: "permohonan_masuk", // or active update
          pesan: `Serah terima aset ${asset?.nama_aset || "Aset"} (${selectedLoan.request_code}) telah berhasil diproses. Status peminjaman Anda kini AKTIF.`,
          status_kirim: "terkirim",
          is_read: false,
        });
      }

      toast.success("Proses serah terima berhasil diselesaikan!");
      setSelectedLoan(null);
      setKondisiAset("Kondisi baik dan lengkap");
      loadLoans();
    } catch (err: any) {
      toast.error("Gagal memproses serah terima: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Filter list based on tab & query
  const tabLoans = loans.filter((loan) => {
    const isWaiting = loan.status === "siap_serah" || loan.status === "lunas";
    const isHandedOver = ["aktif", "selesai", "terlambat"].includes(loan.status);

    if (activeTab === "menunggu") {
      return isWaiting;
    } else {
      return isHandedOver;
    }
  });

  // Apply search and date pickers
  const filteredLoans = tabLoans.filter((loan) => {
    const borrowerName = loan.profiles?.full_name || "";
    const assetName = loan.assets?.nama_aset || "";
    const matchesSearch =
      borrowerName.toLowerCase().includes(search.toLowerCase()) ||
      loan.request_code.toLowerCase().includes(search.toLowerCase()) ||
      assetName.toLowerCase().includes(search.toLowerCase());

    const matchesDate = !filterDate || loan.tgl_pinjam === filterDate;

    return matchesSearch && matchesDate;
  });

  // Pagination calculation
  const totalItems = filteredLoans.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const currentLoans = filteredLoans.slice(startIndex, endIndex);

  // Badge Counts
  const countWaiting = loans.filter((l) => l.status === "siap_serah" || l.status === "lunas").length;
  const countHandedOver = loans.filter((l) => ["aktif", "selesai", "terlambat"].includes(l.status)).length;

  return (
    <div className="space-y-6 font-body">
      
      {/* Title */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="heading-h2 text-[#0F265C]">Peminjaman Siap Serah Terima</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Kelola proses serah terima aset untuk permohonan yang telah disetujui dan dibayar.
          </p>
        </div>
        <button
          onClick={loadLoans}
          className="p-2 bg-white border border-[#E2E8F0] text-[#0F265C] hover:bg-[#F1F5F9] rounded-lg transition shadow-sm flex items-center gap-1.5 text-xs font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Tabs - customized layout styling */}
      <div className="flex items-center gap-6 border-b border-[#E2E8F0] pb-2">
        <button
          onClick={() => {
            setActiveTab("menunggu");
            setCurrentPage(1);
          }}
          className={`pb-3 text-sm font-bold transition-all relative ${
            activeTab === "menunggu"
              ? "text-[#0F265C] border-b-2 border-[#0F265C]"
              : "text-gray-400 hover:text-[#0F265C]"
          }`}
        >
          Menunggu <span className="ml-1 bg-red-100 text-red-600 px-2 py-0.5 rounded-full text-[10px]">{countWaiting}</span>
        </button>

        <button
          onClick={() => {
            setActiveTab("diserahkan");
            setCurrentPage(1);
          }}
          className={`pb-3 text-sm font-bold transition-all relative ${
            activeTab === "diserahkan"
              ? "text-[#0F265C] border-b-2 border-[#0F265C]"
              : "text-gray-400 hover:text-[#0F265C]"
          }`}
        >
          Sudah Diserahkan <span className="ml-1 bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-[10px]">{countHandedOver}</span>
        </button>
      </div>

      {/* Filter and search */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-col md:flex-row gap-3 shadow-sm justify-between items-center">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari Kode, Pemohon, Aset..."
            className="w-full border border-[#CBD5E1] rounded bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
          />
        </div>

        {/* Date Filter */}
        <div className="relative w-full md:w-48 flex items-center gap-2 self-stretch md:self-auto">
          <span className="text-xs text-gray-400 whitespace-nowrap">Pilih Tanggal:</span>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] w-full"
          />
        </div>
      </div>

      {/* Table grid */}
      {activeTab === "menunggu" ? (
        // TABLE MENUNGGU
        <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] bg-slate-50/50">
            <h3 className="font-heading font-bold text-sm text-[#0F265C] uppercase tracking-wider">
              Daftar Peminjaman Siap Serah Terima
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[#0F265C] font-semibold text-xs tracking-wide">
                  <th className="px-6 py-3 font-label-header">No Peminjaman</th>
                  <th className="px-6 py-3 font-label-header">Nama Peminjam</th>
                  <th className="px-6 py-3 font-label-header">Aset</th>
                  <th className="px-6 py-3 font-label-header">Tanggal Pinjam</th>
                  <th className="px-6 py-3 font-label-header">Status Bayar</th>
                  <th className="px-6 py-3 text-right font-label-header">Aksi Serah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {loading ? (
                  [1, 2].map((n) => (
                    <tr key={n} className="animate-pulse">
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-20"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-32"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-28"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-24"></div></td>
                      <td className="px-6 py-4"><div className="h-6 bg-gray-100 rounded w-16"></div></td>
                      <td className="px-6 py-4 text-right"><div className="h-8 bg-gray-100 rounded w-16 ml-auto"></div></td>
                    </tr>
                  ))
                ) : currentLoans.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-400 text-xs">
                      Belum ada peminjaman yang siap diserahterimakan.
                    </td>
                  </tr>
                ) : (
                  currentLoans.map((loan) => (
                    <tr key={loan.id} className="hover:bg-[#F1F5F9] transition">
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-700">
                        {loan.request_code}
                      </td>
                      <td className="px-6 py-4 text-gray-800 font-semibold">
                        loan.profiles?.full_name
                      </td>
                      <td className="px-6 py-4 text-gray-700 font-medium">
                        loan.assets?.nama_aset
                      </td>
                      <td className="px-6 py-4 text-xs text-gray-500">
                        {formatDateIndo(loan.tgl_pinjam)}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-600 px-3 py-1 text-xs font-semibold">
                          Lunas
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setSelectedLoan(loan)}
                          className="bg-[#0F265C] text-white hover:bg-[#0a1e4a] rounded-md px-4 py-1.5 text-xs font-bold transition shadow-sm"
                        >
                          ⊙ Proses
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-6 py-4 border-t border-[#E2E8F0] flex justify-between items-center bg-slate-50/50 text-xs text-gray-500">
            <span>
              {totalItems > 0 ? `Menampilkan ${startIndex + 1}-${endIndex} dari ${totalItems} data` : "Menampilkan 0-0 dari 0 data"}
            </span>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="p-1 border border-gray-200 rounded text-gray-500 hover:bg-white transition disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="bg-[#0F265C] text-white px-3 py-1 rounded-full font-semibold">{currentPage}</span>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="p-1 border border-gray-200 rounded text-gray-500 hover:bg-white transition disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        // SECTION RIWAYAT SERAH TERIMA
        <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] bg-slate-50/50">
            <h3 className="font-heading font-bold text-sm text-[#0F265C] uppercase tracking-wider">
              Riwayat Serah Terima
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[#0F265C] font-semibold text-xs tracking-wide">
                  <th className="px-6 py-3 font-label-header">Waktu Serah</th>
                  <th className="px-6 py-3 font-label-header">Penyerah (Admin)</th>
                  <th className="px-6 py-3 font-label-header">Penerima (User)</th>
                  <th className="px-6 py-3 font-label-header">Aset Diserahkan</th>
                  <th className="px-6 py-3 font-label-header">Catatan Kondisi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {loading ? (
                  [1, 2].map((n) => (
                    <tr key={n} className="animate-pulse">
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-24"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-28"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-28"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-32"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-20"></div></td>
                    </tr>
                  ))
                ) : currentLoans.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-gray-400 text-xs">
                      Belum ada riwayat serah terima yang tercatat.
                    </td>
                  </tr>
                ) : (
                  currentLoans.map((loan) => {
                    const penyerah = "Admin Sarpras"; // Default simulation admin
                    const penerima = loan.profiles?.full_name || "Anggota";
                    const aset = loan.assets?.nama_aset || "Aset";
                    const catatan = loan.catatan_admin && loan.catatan_admin.startsWith("Diserahkan: ")
                      ? loan.catatan_admin.replace("Diserahkan: ", "")
                      : "-";

                    return (
                      <tr key={loan.id} className="hover:bg-[#F1F5F9] transition">
                        <td className="px-6 py-4 text-xs text-gray-500 font-medium">
                          {formatDateIndo(loan.tgl_pinjam)}
                        </td>
                        <td className="px-6 py-4 text-gray-700 font-semibold">{penyerah}</td>
                        <td className="px-6 py-4 text-gray-700 font-semibold">{penerima}</td>
                        <td className="px-6 py-4 text-gray-700 font-medium">{aset}</td>
                        <td className="px-6 py-4 text-xs text-gray-500 italic">
                          {catatan}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-6 py-4 border-t border-[#E2E8F0] flex justify-between items-center bg-slate-50/50 text-xs text-gray-500">
            <span>
              {totalItems > 0 ? `Menampilkan ${startIndex + 1}-${endIndex} dari ${totalItems} riwayat` : "Menampilkan 0-0 dari 0 riwayat"}
            </span>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="p-1 border border-gray-200 rounded text-gray-500 hover:bg-white transition disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="bg-[#0F265C] text-white px-3 py-1 rounded-full font-semibold">{currentPage}</span>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="p-1 border border-gray-200 rounded text-gray-500 hover:bg-white transition disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Handover Dialog / Modal */}
      {selectedLoan && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
              <h3 className="font-heading font-bold text-base flex items-center gap-1.5">
                <Handshake className="w-5 h-5 text-[#F7941D]" />
                <span>Proses Serah Terima Aset</span>
              </h3>
              <button
                onClick={() => setSelectedLoan(null)}
                className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              <div className="bg-slate-50 rounded-lg p-4 border border-gray-100 text-xs leading-relaxed space-y-2 text-gray-700">
                <p>
                  <strong>No Peminjaman:</strong> {selectedLoan.request_code}
                </p>
                <p>
                  <strong>Peminjam:</strong> {selectedLoan.profiles?.full_name}
                </p>
                <p>
                  <strong>Aset Diserahkan:</strong> {selectedLoan.assets?.nama_aset}
                </p>
                <p>
                  <strong>Batas Pinjam:</strong> {formatDateIndo(selectedLoan.tgl_pinjam)} s.d {formatDateIndo(selectedLoan.tgl_kembali_rencana)}
                </p>
              </div>

              {/* Catatan Kondisi Input */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#0F265C]">Catatan Kondisi Aset</label>
                <textarea
                  value={kondisiAset}
                  onChange={(e) => setKondisiAset(e.target.value)}
                  placeholder="Contoh: Kondisi baik, baterai 100%, tas lengkap."
                  rows={3}
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] resize-none"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#E2E8F0] flex justify-end gap-3 bg-slate-50">
              <button
                onClick={() => setSelectedLoan(null)}
                className="text-xs text-gray-400 font-semibold px-4 py-2 hover:underline animate-none"
              >
                Batal
              </button>
              <button
                onClick={handleHandover}
                disabled={submitting}
                className="bg-[#0F265C] text-white hover:bg-[#0a1e4a] px-6 py-2 rounded text-sm font-semibold transition disabled:opacity-50"
              >
                {submitting ? "Memproses..." : "⊙ Konfirmasi Serah"}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
