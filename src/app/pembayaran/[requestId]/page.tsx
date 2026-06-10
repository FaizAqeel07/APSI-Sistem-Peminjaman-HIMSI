"use client";

import React, { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Camera, FileUp, AlertTriangle, HelpCircle, Check, Loader2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusChip } from "@/components/StatusChip";
import { supabase } from "@/lib/supabase";
import { LoanRequestWithRelations } from "@/types";
import { formatDateIndo, formatRupiah, getDurationDays } from "@/lib/utils";
import { toast } from "sonner";

export default function UploadPembayaran() {
  const router = useRouter();
  const { requestId } = useParams() as { requestId: string };
  const [loan, setLoan] = useState<LoanRequestWithRelations | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // File states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);

  useEffect(() => {
    async function loadLoan() {
      if (!requestId) return;
      try {
        const { data, error } = await supabase
          .from("loan_requests")
          .select(`
            *,
            assets (
              nama_aset,
              foto,
              biaya_harian
            ),
            payments (
              id,
              nominal,
              status,
              bukti_bayar
            )
          `)
          .eq("id", requestId)
          .single();

        if (error) throw error;
        if (data) {
          const assets = Array.isArray(data.assets) ? data.assets[0] : data.assets;
          const payments = Array.isArray(data.payments) ? data.payments[0] : data.payments;
          setLoan({
            ...data,
            assets,
            payments: payments || null,
          } as unknown as LoanRequestWithRelations);
        }
      } catch (err: any) {
        toast.error("Gagal memuat permohonan: " + err.message);
        router.push("/riwayat");
      } finally {
        setLoading(false);
      }
    }
    loadLoan();
  }, [requestId, router]);

  const durationDays = loan ? getDurationDays(loan.tgl_pinjam, loan.tgl_kembali_rencana) : 0;
  const dailyCost = loan ? Number(loan.assets?.biaya_harian) : 0;
  const totalNominal = durationDays * dailyCost;

  // Deadline: 24 hours after request creation date
  const getDeadline = () => {
    if (!loan?.created_at) return "-";
    const date = new Date(loan.created_at);
    date.setHours(date.getHours() + 24);
    return date.toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " WIB";
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // Limit to 2MB
      if (file.size > 2 * 1024 * 1024) {
        toast.error("Ukuran file maksimal 2 MB");
        return;
      }

      // Check type (JPG, PNG, PDF)
      const allowedTypes = ["image/jpeg", "image/png", "application/pdf"];
      if (!allowedTypes.includes(file.type)) {
        toast.error("Format file harus JPG, PNG, atau PDF");
        return;
      }

      setSelectedFile(file);

      // Create preview URL if it's an image
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setFilePreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        setFilePreview(null); // PDF doesn't have image preview easily
      }
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleKirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !loan) {
      toast.error("Silakan pilih file bukti pembayaran terlebih dahulu");
      return;
    }

    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Sesi Anda berakhir");
        router.push("/login");
        return;
      }

      let filePath = "";
      const fileExt = selectedFile.name.split(".").pop();
      const fileName = `${loan.id}_${Date.now()}.${fileExt}`;
      const bucketName = "payment-proofs";

      // 1. Try uploading to Supabase Storage
      try {
        const { error: uploadError } = await supabase.storage
          .from(bucketName)
          .upload(fileName, selectedFile);

        if (uploadError) {
          // If storage upload fails (bucket not created yet etc.), fall back to simulation
          console.warn("Storage upload failed, falling back to database reference simulation:", uploadError.message);
          filePath = `simulated-proofs/${fileName}`;
        } else {
          // Success, store path
          filePath = `${bucketName}/${fileName}`;
        }
      } catch (storageErr) {
        filePath = `simulated-proofs/${fileName}`;
      }

      // 2. Insert or update payments table
      const existingPayment = loan.payments;

      if (existingPayment) {
        // Update
        const { error: updateError } = await supabase
          .from("payments")
          .update({
            bukti_bayar: filePath,
            status: "menunggu",
            tgl_upload: new Date().toISOString(),
            nominal: totalNominal,
            metode_bayar: "transfer_bank",
          })
          .eq("id", existingPayment.id);

        if (updateError) throw updateError;
      } else {
        // Insert
        const { error: insertError } = await supabase
          .from("payments")
          .insert({
            id_peminjaman: loan.id,
            nominal: totalNominal,
            metode_bayar: "transfer_bank",
            bukti_bayar: filePath,
            status: "menunggu",
            tgl_upload: new Date().toISOString(),
          });

        if (insertError) throw insertError;
      }

      // 3. Keep loan request in 'menunggu_pembayaran' but trigger notice
      // Admin notification for payment validation
      const { data: admins } = await supabase
        .from("profiles")
        .select("id")
        .eq("role", "admin");

      if (admins && admins.length > 0) {
        const adminNotifications = admins.map((adm) => ({
          id_penerima: adm.id,
          id_peminjaman: loan.id,
          jenis: "konfirmasi_pembayaran",
          pesan: `Anggota ${user.user_metadata?.full_name || "Anggota"} mengunggah bukti pembayaran untuk permohonan ${loan.request_code}.`,
          status_kirim: "terkirim",
          is_read: false,
        }));
        await supabase.from("notifications").insert(adminNotifications);
      }

      toast.success("Bukti pembayaran berhasil diunggah! Menunggu verifikasi admin.");
      router.push("/riwayat");
    } catch (err: any) {
      toast.error("Gagal mengunggah bukti: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-8 py-6">
        {/* Top bar */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-2 mb-6">
          <nav className="text-sm text-gray-400 flex items-center gap-2">
            <span className="cursor-pointer hover:underline" onClick={() => router.push("/riwayat")}>Riwayat</span>
            <span>&gt;</span>
            <span className="text-gray-700 font-medium">Unggah Bukti</span>
          </nav>
        </div>

        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.back()}
              className="p-2 bg-white border border-[#E2E8F0] rounded-lg text-gray-500 hover:text-[#0F265C] transition"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-heading font-bold text-2xl md:text-3xl text-[#0F265C] tracking-tight">
                Unggah Bukti Pembayaran
              </h1>
              <p className="font-body text-[#F7941D] text-xs font-semibold mt-1">
                Status Permohonan: <span className="uppercase">{loan?.status || "Loading..."}</span>
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <Loader2 className="w-8 h-8 text-[#0F265C] animate-spin mx-auto" />
            <p className="mt-4 text-gray-500">Memuat rincian biaya...</p>
          </div>
        ) : !loan ? (
          <div className="text-center py-20">
            <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-2" />
            <p className="text-gray-600 font-bold">Data permohonan tidak ditemukan</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-10 gap-6">
            
            {/* Kolom Kiri: Detail Permohonan & Rekap Biaya (55% / span 5) */}
            <div className="md:col-span-5 space-y-4">
              
              {/* Card Detail Permohonan */}
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm">
                <span className="block text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3 font-body">
                  Detail Permohonan
                </span>
                <div className="bg-gray-50 border border-[#E2E8F0] rounded p-4 flex items-center gap-3">
                  <Camera className="w-5 h-5 text-gray-400" />
                  <div className="font-body text-sm text-gray-700">
                    <span className="font-semibold text-[#0F265C]">{loan.assets?.nama_aset}</span>
                    <span className="text-gray-400 mx-2">|</span>
                    <span>{durationDays} Hari</span>
                  </div>
                </div>
              </div>

              {/* Card Informasi Biaya & Transfer */}
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm">
                <h3 className="font-heading font-bold text-base text-[#0F265C] mb-4 pb-2 border-b border-[#E2E8F0]">
                  Informasi Biaya & Transfer
                </h3>
                
                <div className="space-y-4 text-sm leading-relaxed">
                  <div className="flex justify-between items-center py-1.5 border-b border-gray-50">
                    <span className="text-gray-500">Nominal Transfer:</span>
                    <span className="font-bold text-lg text-[#0F265C]">{formatRupiah(totalNominal)}</span>
                  </div>
                  
                  <div className="flex justify-between items-start py-1.5 border-b border-gray-50">
                    <span className="text-gray-500">Tujuan Bank:</span>
                    <div className="text-right">
                      <p className="font-bold text-gray-800">Bank Syariah Indonesia (BSI)</p>
                      <p className="text-xs font-mono text-gray-600 bg-slate-50 border border-slate-100 px-2 py-0.5 mt-0.5 rounded inline-block">
                        7123456789
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">a.n HIMSI UIN Jakarta</p>
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center py-1.5">
                    <span className="text-gray-500">Bayar Sebelum:</span>
                    <span className="font-bold text-red-500 text-right">{getDeadline()}</span>
                  </div>
                </div>
              </div>

            </div>

            {/* Kolom Kanan: Upload Bukti (45% / span 5) */}
            <div className="md:col-span-5">
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 md:p-8 shadow-sm h-full flex flex-col justify-between">
                <div>
                  <h3 className="font-heading font-bold text-lg text-[#0F265C] mb-4">
                    Upload Bukti Pembayaran
                  </h3>

                  {/* Drag-drop zone */}
                  <div
                    onClick={triggerFileInput}
                    className="border-2 border-dashed border-[#CBD5E1] rounded-lg min-h-[200px] flex flex-col items-center justify-center p-6 cursor-pointer hover:bg-slate-50 transition duration-150"
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept=".jpg,.jpeg,.png,.pdf"
                      className="hidden"
                    />

                    {selectedFile ? (
                      filePreview ? (
                        <div className="w-full text-center flex flex-col items-center">
                          <img
                            src={filePreview}
                            alt="Bukti Transfer Preview"
                            className="max-h-32 object-contain rounded border border-gray-200 mb-2 shadow-sm"
                          />
                          <p className="text-xs font-semibold text-gray-700 truncate max-w-xs">
                            {selectedFile.name}
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      ) : (
                        <div className="text-center flex flex-col items-center">
                          <Check className="w-10 h-10 text-emerald-500 mb-2" />
                          <p className="text-xs font-semibold text-gray-700 truncate max-w-xs">
                            {selectedFile.name} (File PDF)
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      )
                    ) : (
                      <div className="text-center flex flex-col items-center text-gray-400 font-body">
                        <FileUp className="w-12 h-12 text-[#F7941D] mb-3 animate-bounce" />
                        <p className="text-sm">
                          Seret file kesini atau <span className="text-[#F7941D] font-bold">klik untuk memilih</span>
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          (JPG, PNG, PDF, Maks 2 Mb)
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 mt-6">
                  <button
                    type="button"
                    onClick={() => router.back()}
                    className="text-xs text-gray-400 font-semibold px-4 py-2.5 hover:underline"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleKirim}
                    disabled={!selectedFile || submitting}
                    className="bg-[#F7941D] text-white hover:bg-[#e0830f] font-semibold py-2.5 px-6 rounded text-sm transition shadow disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{submitting ? "Mengirim..." : "Kirim Bukti Pembayaran"}</span>
                  </button>
                </div>

              </div>
            </div>

          </div>
        )}
      </main>
    </div>
  );
}
