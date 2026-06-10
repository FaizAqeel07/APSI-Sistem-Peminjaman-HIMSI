"use client";

import React, { useState, useEffect } from "react";
import { Eye, Check, X, ShieldCheck, ChevronLeft, ChevronRight, RefreshCw, AlertTriangle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Payment } from "@/types";
import { StatusChip } from "@/components/StatusChip";
import { formatDateIndo, formatRupiah } from "@/lib/utils";
import { toast } from "sonner";

type SortField = "profiles.full_name" | "assets.nama_aset" | "nominal" | "tgl_upload";
type SortOrder = "asc" | "desc";

export default function AdminPembayaran() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Tab state: "menunggu" or "terkonfirmasi" (or "ditolak")
  const [activeTab, setActiveTab] = useState<"menunggu" | "terkonfirmasi">("menunggu");

  // Selection for bulk confirmation
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Sorting
  const [sortField, setSortField] = useState<SortField>("tgl_upload");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  // Preview Modal
  const [previewPayment, setPreviewPayment] = useState<Payment | null>(null);
  const [catatanTolak, setCatatanTolak] = useState("");
  const [showTolakInput, setShowTolakInput] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const loadPayments = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("payments")
        .select(`
          *,
          loan_requests (
            id,
            request_code,
            status,
            tgl_pinjam,
            tgl_kembali_rencana,
            profiles (
              id,
              full_name,
              email
            ),
            assets (
              id,
              nama_aset,
              foto
            )
          )
        `)
        .order("tgl_upload", { ascending: false });

      if (error) throw error;
      if (data) setPayments(data);
    } catch (err: any) {
      toast.error("Gagal memuat data pembayaran: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const handleConfirmPayment = async (payment: Payment) => {
    setSubmitting(true);
    try {
      const loan = (payment as any).loan_requests;
      const borrowerId = loan?.profiles?.id;
      const { data: { user } } = await supabase.auth.getUser();

      // 1. Update payment to 'terkonfirmasi'
      const { error: paymentError } = await supabase
        .from("payments")
        .update({
          status: "terkonfirmasi",
          tgl_konfirmasi: new Date().toISOString(),
          id_admin_konfirmasi: user?.id || null,
        })
        .eq("id", payment.id);

      if (paymentError) throw paymentError;

      // 2. Update loan request status to 'siap_serah' (since it is paid, direct transition to siap_serah)
      if (loan) {
        const { error: loanError } = await supabase
          .from("loan_requests")
          .update({
            status: "siap_serah",
          })
          .eq("id", loan.id);

        if (loanError) throw loanError;
      }

      // 3. Send notification to member
      if (borrowerId && loan) {
        await supabase.from("notifications").insert({
          id_penerima: borrowerId,
          id_peminjaman: loan.id,
          jenis: "konfirmasi_pembayaran",
          pesan: `Pembayaran nominal ${formatRupiah(payment.nominal)} untuk peminjaman ${loan.request_code} telah TERKONFIRMASI. Aset siap diserahterimakan!`,
          status_kirim: "terkirim",
          is_read: false,
        });
      }

      toast.success("Pembayaran berhasil dikonfirmasi!");
      setPreviewPayment(null);
      loadPayments();
    } catch (err: any) {
      toast.error("Gagal mengonfirmasi: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectPayment = async (payment: Payment) => {
    if (!catatanTolak.trim()) {
      toast.error("Alasan penolakan wajib diisi");
      return;
    }

    setSubmitting(true);
    try {
      const loan = (payment as any).loan_requests;
      const borrowerId = loan?.profiles?.id;

      // 1. Update payment to 'ditolak'
      const { error: paymentError } = await supabase
        .from("payments")
        .update({
          status: "ditolak",
          catatan_tambahan: `Ditolak admin: ${catatanTolak}`,
        })
        .eq("id", payment.id);

      if (paymentError) throw paymentError;

      // 2. We keep the loan request in 'menunggu_pembayaran' so they can re-upload proof,
      // but send notifications
      if (borrowerId && loan) {
        await supabase.from("notifications").insert({
          id_penerima: borrowerId,
          id_peminjaman: loan.id,
          jenis: "validasi_ditolak", // or payment rejected notice
          pesan: `Bukti transfer untuk peminjaman ${loan.request_code} DITOLAK. Alasan: ${catatanTolak}. Silakan unggah bukti transfer yang valid.`,
          status_kirim: "terkirim",
          is_read: false,
        });
      }

      toast.success("Pembayaran ditolak. Notifikasi telah dikirim ke peminjam.");
      setPreviewPayment(null);
      setCatatanTolak("");
      setShowTolakInput(false);
      loadPayments();
    } catch (err: any) {
      toast.error("Gagal menolak pembayaran: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Bulk confirmation
  const handleBulkConfirm = async () => {
    if (selectedIds.length === 0) return;
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const selectedPayments = payments.filter((p) => selectedIds.includes(p.id));

      for (const p of selectedPayments) {
        const loan = (p as any).loan_requests;
        
        // Confirm payment record
        await supabase
          .from("payments")
          .update({
            status: "terkonfirmasi",
            tgl_konfirmasi: new Date().toISOString(),
            id_admin_konfirmasi: user?.id || null,
          })
          .eq("id", p.id);

        // Update loan status
        if (loan) {
          await supabase
            .from("loan_requests")
            .update({ status: "siap_serah" })
            .eq("id", loan.id);

          // Notify member
          if (loan.profiles?.id) {
            await supabase.from("notifications").insert({
              id_penerima: loan.profiles.id,
              id_peminjaman: loan.id,
              jenis: "konfirmasi_pembayaran",
              pesan: `Pembayaran nominal ${formatRupiah(p.nominal)} untuk peminjaman ${loan.request_code} telah TERKONFIRMASI. Aset siap diserahterimakan!`,
              status_kirim: "terkirim",
              is_read: false,
            });
          }
        }
      }

      toast.success(`Berhasil mengonfirmasi ${selectedIds.length} pembayaran sekaligus!`);
      setSelectedIds([]);
      loadPayments();
    } catch (err: any) {
      toast.error("Gagal melakukan konfirmasi massal: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle select all checkbox
  const handleSelectAll = (checked: boolean, list: Payment[]) => {
    if (checked) {
      setSelectedIds(list.map((p) => p.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (checked: boolean, id: string) => {
    if (checked) {
      setSelectedIds((prev) => [...prev, id]);
    } else {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    }
  };

  // Filter lists based on tab
  const tabPayments = payments.filter((p) => {
    if (activeTab === "menunggu") {
      return p.status === "menunggu";
    } else {
      return p.status === "terkonfirmasi" || p.status === "ditolak";
    }
  });

  const sortedPayments = [...tabPayments].sort((a, b) => {
    let aVal: any = "";
    let bVal: any = "";

    const aLoan = (a as any).loan_requests;
    const bLoan = (b as any).loan_requests;

    if (sortField === "profiles.full_name") {
      aVal = aLoan?.profiles?.full_name || "";
      bVal = bLoan?.profiles?.full_name || "";
    } else if (sortField === "assets.nama_aset") {
      aVal = aLoan?.assets?.nama_aset || "";
      bVal = bLoan?.assets?.nama_aset || "";
    } else if (sortField === "nominal") {
      aVal = Number(a.nominal);
      bVal = Number(b.nominal);
    } else if (sortField === "tgl_upload") {
      aVal = a.tgl_upload || "";
      bVal = b.tgl_upload || "";
    }

    if (aVal < bVal) return sortOrder === "asc" ? -1 : 1;
    if (aVal > bVal) return sortOrder === "asc" ? 1 : -1;
    return 0;
  });

  // Pagination calculation
  const totalItems = sortedPayments.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const currentPayments = sortedPayments.slice(startIndex, endIndex);

  // Tab Badge counts
  const countWaiting = payments.filter((p) => p.status === "menunggu").length;
  const countConfirmed = payments.filter((p) => p.status === "terkonfirmasi" || p.status === "ditolak").length;

  return (
    <div className="space-y-6 font-body">
      {/* Title */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="heading-h2 text-[#0F265C]">Konfirmasi Pembayaran</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Tinjau bukti transfer mahasiswa untuk permohonan peminjaman berbayar.
          </p>
        </div>
        <button
          onClick={loadPayments}
          className="p-2 bg-white border border-[#E2E8F0] text-[#0F265C] hover:bg-[#F1F5F9] rounded-lg transition shadow-sm flex items-center gap-1.5 text-xs font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4">
        {/* Tab Menunggu */}
        <button
          onClick={() => {
            setActiveTab("menunggu");
            setCurrentPage(1);
            setSelectedIds([]);
          }}
          className={`px-4 py-2 text-sm font-semibold rounded-full transition-all ${
            activeTab === "menunggu"
              ? "bg-[#0F265C] text-white shadow-sm"
              : "border border-[#0F265C] text-[#0F265C] bg-white hover:bg-slate-50"
          }`}
        >
          Menunggu ({countWaiting})
        </button>

        {/* Tab Sudah Dikonfirmasi */}
        <button
          onClick={() => {
            setActiveTab("terkonfirmasi");
            setCurrentPage(1);
            setSelectedIds([]);
          }}
          className={`px-4 py-2 text-sm font-semibold rounded-full transition-all ${
            activeTab === "terkonfirmasi"
              ? "bg-[#0F265C] text-white shadow-sm"
              : "border border-[#0F265C] text-[#0F265C] bg-white hover:bg-slate-50"
          }`}
        >
          Sudah Dikonfirmasi ({countConfirmed})
        </button>
      </div>

      {/* Table Section */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-slate-50/50">
          <h3 className="font-heading font-bold text-sm text-[#0F265C] uppercase tracking-wider">
            Daftar Pembayaran Masuk
          </h3>

          {/* Bulk Confirm Option */}
          {activeTab === "menunggu" && selectedIds.length > 0 && (
            <button
              onClick={handleBulkConfirm}
              disabled={submitting}
              className="bg-[#0F265C] text-white hover:bg-[#0a1e4a] px-4 py-2 rounded text-xs font-bold transition flex items-center gap-1 shadow-sm disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Konfirmasi Terpilih ({selectedIds.length})</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[#0F265C] font-semibold text-xs tracking-wide">
                <th className="px-6 py-3 w-12 font-label-header">No</th>
                <th
                  className="px-6 py-3 cursor-pointer select-none font-label-header"
                  onClick={() => handleSort("profiles.full_name")}
                >
                  Nama {sortField === "profiles.full_name" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th
                  className="px-6 py-3 cursor-pointer select-none font-label-header"
                  onClick={() => handleSort("assets.nama_aset")}
                >
                  Aset {sortField === "assets.nama_aset" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th
                  className="px-6 py-3 cursor-pointer select-none font-label-header"
                  onClick={() => handleSort("nominal")}
                >
                  Nominal {sortField === "nominal" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th
                  className="px-6 py-3 cursor-pointer select-none font-label-header"
                  onClick={() => handleSort("tgl_upload")}
                >
                  Tanggal Upload {sortField === "tgl_upload" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                {activeTab === "menunggu" ? (
                  <th className="px-6 py-3 w-20 text-center font-label-header">
                    <input
                      type="checkbox"
                      className="rounded border-[#CBD5E1] text-[#0F265C] focus:ring-[#3E5C9A]"
                      checked={currentPayments.length > 0 && selectedIds.length === currentPayments.length}
                      onChange={(e) => handleSelectAll(e.target.checked, currentPayments)}
                    />
                  </th>
                ) : (
                  <th className="px-6 py-3 font-label-header">Status</th>
                )}
                <th className="px-6 py-3 text-right font-label-header">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                [1, 2, 3].map((n) => (
                  <tr key={n} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-6"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-28"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-36"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-20"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-24"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-8 mx-auto"></div></td>
                    <td className="px-6 py-4 text-right"><div className="h-4 bg-gray-100 rounded w-16 ml-auto"></div></td>
                  </tr>
                ))
              ) : currentPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-400 text-xs">
                    Tidak ada data pembayaran masuk.
                  </td>
                </tr>
              ) : (
                currentPayments.map((p, index) => {
                  const loan = (p as any).loan_requests;
                  const borrower = loan?.profiles;
                  const asset = loan?.assets;
                  
                  return (
                    <tr key={p.id} className="hover:bg-[#F1F5F9] transition">
                      <td className="px-6 py-4 font-mono text-xs text-gray-400">
                        {startIndex + index + 1}
                      </td>
                      <td className="px-6 py-4 text-gray-800 font-semibold">
                        {borrower?.full_name || "Anggota"}
                      </td>
                      <td className="px-6 py-4 text-gray-800 font-semibold">
                        {asset?.nama_aset || "Aset"}
                      </td>
                      <td className="px-6 py-4 text-gray-800 font-bold">
                        {formatRupiah(p.nominal)}
                      </td>
                      <td className="px-6 py-4 text-xs text-gray-500">
                        {p.tgl_upload ? new Date(p.tgl_upload).toLocaleString("id-ID") : "-"}
                      </td>
                      {activeTab === "menunggu" ? (
                        <td className="px-6 py-4 text-center">
                          <input
                            type="checkbox"
                            className="rounded border-[#CBD5E1] text-[#0F265C] focus:ring-[#3E5C9A]"
                            checked={selectedIds.includes(p.id)}
                            onChange={(e) => handleSelectOne(e.target.checked, p.id)}
                          />
                        </td>
                      ) : (
                        <td className="px-6 py-4">
                          <StatusChip status={p.status} />
                        </td>
                      )}
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setPreviewPayment(p)}
                          className="text-[#0F265C] hover:text-[#3E5C9A] text-xs font-bold underline transition"
                        >
                          Lihat Bukti
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="px-6 py-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row justify-between items-center gap-4 bg-slate-50/50 text-xs text-gray-500 font-body">
          <span>
            {totalItems > 0
              ? `Menampilkan ${startIndex + 1}-${endIndex} dari ${totalItems} data`
              : "Menampilkan 0-0 dari 0 data"}
          </span>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="p-1 border border-gray-200 rounded text-gray-500 hover:bg-white transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            
            {/* Page number pill */}
            <span className="bg-[#0F265C] text-white px-3 py-1 rounded-full font-semibold">
              {currentPage}
            </span>
            
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="p-1 border border-gray-200 rounded text-gray-500 hover:bg-white transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal Preview Bukti Pembayaran */}
      {previewPayment && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
              <h3 className="font-heading font-bold text-lg">
                Preview Bukti Pembayaran
              </h3>
              <button
                onClick={() => {
                  setPreviewPayment(null);
                  setShowTolakInput(false);
                  setCatatanTolak("");
                }}
                className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              
              {/* Image Preview Container */}
              <div className="border border-gray-100 rounded-lg overflow-hidden bg-slate-900 flex justify-center items-center min-h-[200px]">
                {previewPayment.bukti_bayar ? (
                  previewPayment.bukti_bayar.endsWith(".pdf") ? (
                    <div className="text-white text-center p-8">
                      <p className="font-bold text-sm">Dokumen Bukti PDF</p>
                      <a
                        href={previewPayment.bukti_bayar}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#F7941D] font-bold text-xs underline mt-2 block"
                      >
                        Buka PDF di Tab Baru
                      </a>
                    </div>
                  ) : (
                    <img
                      src={previewPayment.bukti_bayar}
                      alt="Bukti Transfer Mahasiswa"
                      className="max-h-80 object-contain w-full"
                    />
                  )
                ) : (
                  <div className="text-gray-400 py-8 flex flex-col items-center">
                    <AlertTriangle className="w-10 h-10 text-orange-500 mb-2" />
                    <span>Gambar bukti bayar rusak / tidak ada</span>
                  </div>
                )}
              </div>

              {/* Details Info */}
              <div className="bg-slate-50 border border-gray-100 rounded-lg p-4 text-xs leading-relaxed space-y-1 text-gray-700">
                <div className="flex justify-between">
                  <span className="text-gray-400">Pemohon:</span>
                  <span className="font-semibold">{(previewPayment as any).loan_requests?.profiles?.full_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Aset Dipinjam:</span>
                  <span className="font-semibold">{(previewPayment as any).loan_requests?.assets?.nama_aset}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Nominal:</span>
                  <span className="font-bold text-[#0F265C]">{formatRupiah(previewPayment.nominal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Tanggal Upload:</span>
                  <span>{previewPayment.tgl_upload ? new Date(previewPayment.tgl_upload).toLocaleString("id-ID") : "-"}</span>
                </div>
              </div>

              {/* Optional Reject Textarea */}
              {showTolakInput && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-red-500">Alasan Tolak Pembayaran (Wajib)</label>
                  <textarea
                    value={catatanTolak}
                    onChange={(e) => setCatatanTolak(e.target.value)}
                    placeholder="Contoh: Bukti transfer tidak terbaca / nominal tidak sesuai."
                    rows={2}
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                    required
                  />
                </div>
              )}

            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#E2E8F0] flex justify-between bg-slate-50">
              {previewPayment.status === "menunggu" ? (
                <>
                  {showTolakInput ? (
                    <>
                      <button
                        onClick={() => {
                          setShowTolakInput(false);
                          setCatatanTolak("");
                        }}
                        className="text-xs text-gray-400 font-semibold py-2"
                      >
                        Batal
                      </button>
                      <button
                        onClick={() => handleRejectPayment(previewPayment)}
                        disabled={submitting}
                        className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded text-xs font-semibold transition disabled:opacity-50"
                      >
                        Kirim Penolakan
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => setShowTolakInput(true)}
                        className="text-xs text-red-500 font-semibold hover:underline"
                      >
                        Tolak Pembayaran
                      </button>

                      <button
                        onClick={() => handleConfirmPayment(previewPayment)}
                        disabled={submitting}
                        className="bg-[#0F265C] text-white hover:bg-[#0a1e4a] px-5 py-2 rounded text-xs font-bold transition flex items-center gap-1 disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" />
                        <span>Konfirmasi Pembayaran</span>
                      </button>
                    </>
                  )}
                </>
              ) : (
                <div className="w-full flex justify-end">
                  <button
                    onClick={() => {
                      setPreviewPayment(null);
                      setShowTolakInput(false);
                      setCatatanTolak("");
                    }}
                    className="bg-[#0F265C] text-white hover:bg-[#0a1e4a] px-5 py-2 rounded text-xs font-semibold"
                  >
                    Tutup
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
