"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, MapPin, AlertCircle, Info, HelpCircle, Camera } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusChip } from "@/components/StatusChip";
import { supabase } from "@/lib/supabase";
import { LoanRequestWithRelations } from "@/types";
import { formatDateIndo } from "@/lib/utils";
import { toast } from "sonner";

export default function LaporPengembalian() {
  const router = useRouter();
  const { requestId } = useParams() as { requestId: string };
  const [loan, setLoan] = useState<LoanRequestWithRelations | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [clockTime, setClockTime] = useState("");

  useEffect(() => {
    // Clock tick
    const updateClock = () => {
      const now = new Date();
      setClockTime(now.toTimeString().split(" ")[0]);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function loadLoan() {
      if (!requestId) return;
      try {
        const { data, error } = await supabase
          .from("loan_requests")
          .select(`
            *,
            assets (
              id,
              nama_aset,
              foto,
              jumlah_tersedia,
              jumlah_total,
              biaya_harian
            ),
            payments (
              status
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

  // Calculate remaining days
  const getRemainingDays = () => {
    if (!loan) return 0;
    const now = new Date();
    // Reset time portion for pure date diff
    now.setHours(0, 0, 0, 0);
    const deadline = new Date(loan.tgl_kembali_rencana);
    deadline.setHours(0, 0, 0, 0);
    
    const diffTime = deadline.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const remainingDays = getRemainingDays();

  const handleKonfirmasi = async () => {
    if (!loan) return;
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Sesi Anda berakhir");
        router.push("/login");
        return;
      }

      // 1. Update loan request status to 'selesai' and set return date
      const { error: loanError } = await supabase
        .from("loan_requests")
        .update({
          status: "selesai",
          tgl_kembali_aktual: new Date().toISOString().split("T")[0],
        })
        .eq("id", loan.id);

      if (loanError) throw loanError;

      // 2. Increment asset ketersediaan
      const asset = loan.assets;
      if (asset) {
        const newAvailable = Math.min(asset.jumlah_total, asset.jumlah_tersedia + 1);
        const newStatus = newAvailable > 0 ? "tersedia" : "dipinjam";

        const { error: assetError } = await supabase
          .from("assets")
          .update({
            jumlah_tersedia: newAvailable,
            status: newStatus,
          })
          .eq("id", asset.id);

        if (assetError) throw assetError;
      }

      // 3. Notify Admin
      const { data: admins } = await supabase
        .from("profiles")
        .select("id")
        .eq("role", "admin");

      if (admins && admins.length > 0) {
        const adminNotifications = admins.map((adm) => ({
          id_penerima: adm.id,
          id_peminjaman: loan.id,
          jenis: "pengembalian_selesai",
          pesan: `Aset ${asset?.nama_aset || "Aset"} (${loan.request_code}) telah dikonfirmasi pengembaliannya oleh ${user.user_metadata?.full_name || "Anggota"}.`,
          status_kirim: "terkirim",
          is_read: false,
        }));
        await supabase.from("notifications").insert(adminNotifications);
      }

      toast.success("Pengembalian aset berhasil dikonfirmasi!");
      router.push("/riwayat");
    } catch (err: any) {
      toast.error("Gagal mengonfirmasi pengembalian: " + err.message);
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
            <span className="cursor-pointer hover:underline" onClick={() => router.push("/dashboard")}>Dashboard</span>
            <span>&gt;</span>
            <span className="text-gray-700 font-medium">Kembalikan Aset</span>
          </nav>
          <div className="text-gray-400 text-sm font-semibold bg-white border border-[#E2E8F0] px-3 py-1 rounded-md shadow-sm">
            [Anggota] - <span className="font-mono">{clockTime || "00:00:00"}</span>
          </div>
        </div>

        {/* Header Title */}
        <div className="mb-6 flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-2 bg-white border border-[#E2E8F0] rounded-lg text-gray-500 hover:text-[#0F265C] transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-heading font-bold text-2xl md:text-3xl text-[#0F265C] tracking-tight">
              Pengembalian Aset
            </h1>
            <p className="font-body text-gray-500 text-sm mt-0.5">
              Tinjau detail aset sebelum melakukan konfirmasi pengembalian.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="w-10 h-10 border-4 border-slate-200 border-t-[#0F265C] rounded-full animate-spin mx-auto"></div>
            <p className="mt-4 text-gray-500">Memuat rincian...</p>
          </div>
        ) : !loan ? (
          <div className="text-center py-20">
            <AlertCircle className="w-12 h-12 text-[#EF4444] mx-auto mb-2" />
            <p className="text-gray-500 font-bold">Data peminjaman tidak ditemukan</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-10 gap-6">
            
            {/* Kolom Kiri - 65% (span 6 or 7) */}
            <div className="md:col-span-7 space-y-4">
              
              {/* Card Aset & Rincian */}
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm flex flex-col sm:flex-row gap-6">
                <div className="w-full sm:w-48 h-36 object-cover rounded-lg bg-slate-100 flex items-center justify-center text-gray-400 overflow-hidden border border-gray-100">
                  {loan.assets?.foto ? (
                    <img
                      src={loan.assets.foto}
                      alt={loan.assets.nama_aset}
                      className="object-cover w-full h-full"
                    />
                  ) : (
                    <Camera className="w-10 h-10 text-gray-300" />
                  )}
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <h2 className="font-heading font-bold text-xl text-[#0F265C] leading-snug mb-1">
                      {loan.assets?.nama_aset}
                    </h2>
                    
                    {/* Payment chip status */}
                    <div className="mb-4">
                      {Number(loan.assets?.biaya_harian) > 0 ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-600 px-3 py-1 text-xs font-semibold">
                          Pembayaran: Lunas
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-gray-100 text-gray-600 px-3 py-1 text-xs font-semibold">
                          Aset Organisasi (Gratis)
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs font-body text-gray-600">
                      <div>
                        <p className="text-gray-400 font-medium">Tanggal Pinjam</p>
                        <p className="font-semibold text-gray-800 text-sm mt-0.5">
                          {formatDateIndo(loan.tgl_pinjam)}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-400 font-medium">Batas Kembali</p>
                        <p className="font-semibold text-gray-800 text-sm mt-0.5">
                          {formatDateIndo(loan.tgl_kembali_rencana)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Sisa Waktu */}
                  <div className="mt-4 pt-3 border-t border-gray-50 flex items-center gap-1.5 text-xs">
                    <span className="text-gray-400">Sisa Waktu:</span>
                    <span
                      className={`font-bold flex items-center gap-1 ${
                        remainingDays <= 3 ? "text-[#F7941D]" : "text-gray-700"
                      }`}
                    >
                      {remainingDays > 0 ? `${remainingDays} Hari` : remainingDays === 0 ? "Hari Ini" : `Terlambat ${Math.abs(remainingDays)} Hari`}
                      <span title="Batas waktu pengembalian yang disetujui">
                        <HelpCircle className="w-3.5 h-3.5 text-gray-400 cursor-pointer" />
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Card Lokasi Pengembalian */}
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                  <MapPin className="w-5 h-5 text-[#F7941D]" />
                  <h3 className="font-heading font-bold text-base text-[#0F265C]">
                    Konfirmasi Lokasi Pengembalian
                  </h3>
                </div>

                <div className="bg-blue-50 border-l-4 border-blue-400 rounded-r-lg p-4 text-xs text-blue-700 leading-relaxed flex items-start gap-2">
                  <Info className="w-4.5 h-4.5 text-blue-500 flex-shrink-0 mt-0.5" />
                  <span>
                    Silakan serahkan aset ini ke <strong>Ruang Sekretariat HIMSI (Lt. 2, Gedung FST)</strong> pada pukul <strong>09:00 - 15:00 WIB</strong> di hari kerja.
                  </span>
                </div>
              </div>

            </div>

            {/* Kolom Kanan - 35% (span 3) */}
            <div className="md:col-span-3">
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm sticky top-6">
                <h3 className="font-heading font-bold text-lg text-[#0F265C] mb-3">
                  Aksi
                </h3>
                <p className="font-body text-xs text-gray-500 leading-relaxed mb-6">
                  Pastikan aset dalam kondisi baik dan lengkap sebelum melakukan konfirmasi pengembalian. Tindakan ini tidak dapat dibatalkan.
                </p>

                <button
                  onClick={handleKonfirmasi}
                  disabled={submitting}
                  className="w-full bg-[#F7941D] text-white hover:bg-[#e0830f] font-semibold py-3 rounded text-sm transition shadow-sm mb-2 flex items-center justify-center gap-1.5"
                >
                  <span>⊙ Konfirmasi Pengembalian</span>
                </button>
                
                <button
                  onClick={() => router.back()}
                  className="w-full border border-[#0F265C] text-[#0F265C] hover:bg-slate-50 font-semibold py-2.5 rounded text-sm transition"
                >
                  Batal
                </button>
              </div>
            </div>

          </div>
        )}
      </main>
    </div>
  );
}
