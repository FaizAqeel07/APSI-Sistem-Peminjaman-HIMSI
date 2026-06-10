import React, { useState, useEffect } from "react";
import { X, Video, Monitor, Clock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { LoanRequestWithRelations } from "@/types";
import { StatusChip } from "@/components/StatusChip";
import { formatDateIndo, formatRupiah, getDurationDays } from "@/lib/utils";
import { toast } from "sonner";

interface LoanDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  loan: LoanRequestWithRelations | null;
  onActionSuccess: () => void;
}

export function LoanDetailModal({
  isOpen,
  onClose,
  loan,
  onActionSuccess,
}: LoanDetailModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [catatanAdmin, setCatatanAdmin] = useState("");

  useEffect(() => {
    if (loan) {
      setCatatanAdmin(loan.catatan_admin || "");
    } else {
      setCatatanAdmin("");
    }
  }, [loan, isOpen]);

  if (!isOpen || !loan) return null;

  const asset = loan.assets;
  const borrower = loan.profiles;

  const handleApprove = async () => {
    if (!asset) return;

    if (asset.jumlah_tersedia <= 0) {
      toast.error("Stok unit aset ini sedang kosong. Tidak dapat menyetujui.");
      return;
    }

    setSubmitting(true);
    try {
      const duration = getDurationDays(loan.tgl_pinjam, loan.tgl_kembali_rencana);
      const dailyCost = Number(asset.biaya_harian);
      const nominal = duration * dailyCost;

      // Determine next status: disetujui -> jika biaya > 0 -> menunggu_pembayaran, jika biaya = 0 -> siap_serah
      const nextStatus = nominal > 0 ? "menunggu_pembayaran" : "siap_serah";

      // Update loan request status and catatan
      const { error: loanError } = await supabase
        .from("loan_requests")
        .update({
          status: nextStatus,
          catatan_admin: catatanAdmin || null,
        })
        .eq("id", loan.id);

      if (loanError) throw loanError;

      // Decrement asset ketersediaan (jumlah_tersedia -= 1)
      const newAvailable = asset.jumlah_tersedia - 1;
      const newAssetStatus = newAvailable > 0 ? "tersedia" : "dipinjam";
      
      const { error: assetError } = await supabase
        .from("assets")
        .update({
          jumlah_tersedia: newAvailable,
          status: newAssetStatus,
        })
        .eq("id", asset.id);

      if (assetError) throw assetError;

      // Create payment record if nominal > 0
      if (nominal > 0) {
        const { error: paymentError } = await supabase
          .from("payments")
          .insert({
            id_peminjaman: loan.id,
            nominal: nominal,
            status: "menunggu",
          });
        if (paymentError) throw paymentError;
      }

      // Send notification to member
      await supabase.from("notifications").insert({
        id_penerima: borrower.id,
        id_peminjaman: loan.id,
        jenis: "validasi_disetujui",
        pesan: `Permohonan Anda (${loan.request_code}) untuk ${asset.nama_aset} telah DISETUJUI. ${
          nominal > 0 ? "Silakan lakukan pembayaran administrasi." : "Silakan ambil aset di Sekretariat."
        }`,
        status_kirim: "terkirim",
        is_read: false,
      });

      toast.success("Permohonan berhasil disetujui!");
      onActionSuccess();
    } catch (err: any) {
      toast.error("Gagal memproses persetujuan: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!catatanAdmin.trim()) {
      toast.error("Catatan admin wajib diisi jika menolak permohonan");
      return;
    }

    setSubmitting(true);
    try {
      // Update status to 'ditolak'
      const { error: loanError } = await supabase
        .from("loan_requests")
        .update({
          status: "ditolak",
          catatan_admin: catatanAdmin,
        })
        .eq("id", loan.id);

      if (loanError) throw loanError;

      // Send notification to member
      await supabase.from("notifications").insert({
        id_penerima: borrower.id,
        id_peminjaman: loan.id,
        jenis: "validasi_ditolak",
        pesan: `Permohonan Anda (${loan.request_code}) untuk ${asset?.nama_aset || "Aset"} telah DITOLAK. Catatan: ${catatanAdmin}`,
        status_kirim: "terkirim",
        is_read: false,
      });

      toast.success("Permohonan berhasil ditolak.");
      onActionSuccess();
    } catch (err: any) {
      toast.error("Gagal menolak permohonan: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
          <h3 className="font-heading font-bold text-lg">
            Detail Permohonan [{loan.request_code}]
          </h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto text-left">
          {/* Pemohon Row */}
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              Pemohon
            </p>
            <div className="flex items-center gap-2.5">
              <div className="circle bg-indigo-100 text-indigo-700 w-8 h-8 font-bold rounded-full flex items-center justify-center text-sm">
                {(borrower?.full_name || "A")[0].toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800">
                  {borrower?.full_name}
                </p>
                <p className="text-[10px] text-gray-400">
                  NIM: {borrower?.nim_nip || "-"} · Telp: {borrower?.no_hp || "-"}
                </p>
              </div>
            </div>
          </div>

          {/* Aset Row */}
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              Aset
            </p>
            <div className="flex items-center gap-2 text-sm text-gray-700 font-semibold bg-gray-50 border border-gray-100 p-2.5 rounded-lg">
              {asset?.kategori === "Elektronik" ? (
                <Video className="w-4 h-4 text-gray-500" />
              ) : (
                <Monitor className="w-4 h-4 text-gray-500" />
              )}
              <span>{asset?.nama_aset}</span>
            </div>
          </div>

          {/* Durasi Row */}
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              Durasi
            </p>
            <div className="flex items-center gap-2 text-sm text-gray-700 font-medium">
              <Clock className="w-4 h-4 text-gray-400" />
              <span>
                {formatDateIndo(loan.tgl_pinjam)} - {formatDateIndo(loan.tgl_kembali_rencana)} ({getDurationDays(loan.tgl_pinjam, loan.tgl_kembali_rencana)} Hari)
              </span>
            </div>
          </div>

          {/* Alasan Row */}
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              Alasan / Keperluan
            </p>
            <textarea
              readOnly
              value={loan.keperluan}
              rows={4}
              className="w-full border border-gray-200 bg-gray-50 rounded-lg px-3 py-2 text-xs leading-relaxed text-gray-600 focus:outline-none resize-none"
            />
          </div>

          {/* Rincian Biaya */}
          {Number(asset?.biaya_harian) > 0 && (
            <div className="bg-slate-50 border border-gray-100 rounded-lg p-3 text-xs leading-relaxed">
              <div className="flex justify-between">
                <span className="text-gray-400">Tarif Sewa Harian:</span>
                <span className="font-semibold">{formatRupiah(asset.biaya_harian)}/hari</span>
              </div>
              <div className="flex justify-between border-t border-gray-200/50 pt-1.5 mt-1.5">
                <span className="text-gray-500 font-semibold">Total Estimasi Nominal:</span>
                <span className="font-bold text-[#0F265C]">
                  {formatRupiah(
                    getDurationDays(loan.tgl_pinjam, loan.tgl_kembali_rencana) *
                    asset.biaya_harian
                  )}
                </span>
              </div>
            </div>
          )}

          <hr className="border-t border-gray-100 my-2" />

          {/* Catatan Admin Input */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-semibold text-gray-700">Catatan Admin</label>
              <span className="text-[#F7941D] text-[10px] font-semibold">(wajib diisi jika menolak)</span>
            </div>
            <textarea
              value={catatanAdmin}
              onChange={(e) => setCatatanAdmin(e.target.value)}
              placeholder="Masukkan Catatan....."
              rows={3}
              className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E2E8F0] flex justify-between items-center bg-slate-50">
          {loan.status === "menunggu" ? (
            <>
              <button
                onClick={handleReject}
                disabled={submitting}
                className="text-[#EF4444] hover:underline font-semibold text-sm disabled:opacity-50"
              >
                Tolak
              </button>

              <button
                onClick={handleApprove}
                disabled={submitting}
                className="bg-[#0F265C] text-white hover:bg-[#0a1e4a] px-6 py-2 rounded text-sm font-semibold transition disabled:opacity-50"
              >
                {submitting ? "Memproses..." : "⊙ Setujui"}
              </button>
            </>
          ) : (
            <div className="w-full flex justify-end">
              <button
                onClick={onClose}
                className="bg-[#0F265C] text-white hover:bg-[#0a1e4a] px-6 py-2 rounded text-sm font-semibold transition"
              >
                Tutup
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
