"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Image as ImageIcon, Calendar, Clock, AlertCircle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusChip } from "@/components/StatusChip";
import { supabase } from "@/lib/supabase";
import { Asset } from "@/types";
import { formatDateIndo, formatRupiah, getDurationDays, getAssetImage } from "@/lib/utils";
import { toast } from "sonner";

export default function PinjamAsetPage() {
  const router = useRouter();
  const { assetId } = useParams() as { assetId: string };
  const [asset, setAsset] = useState<Asset | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [tglPinjam, setTglPinjam] = useState("");
  const [tglKembali, setTglKembali] = useState("");
  const [keperluan, setKeperluan] = useState("");
  const [clockTime, setClockTime] = useState("");

  // Tomorrow's date helper for date constraints
  const [minPinjamDate, setMinPinjamDate] = useState("");

  useEffect(() => {
    // Realtime clock
    const updateClock = () => {
      const now = new Date();
      setClockTime(now.toTimeString().split(" ")[0]);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);

    // Calculate tomorrow's date string YYYY-MM-DD
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];
    setMinPinjamDate(tomorrowStr);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function loadAsset() {
      if (!assetId) return;
      try {
        const { data, error } = await supabase
          .from("assets")
          .select("*")
          .eq("id", assetId)
          .single();

        if (error) throw error;
        setAsset(data);
      } catch (err: any) {
        toast.error("Gagal memuat data aset: " + err.message);
        router.push("/dashboard");
      } finally {
        setLoading(false);
      }
    }
    loadAsset();
  }, [assetId, router]);

  // Calculations
  const durationDays = getDurationDays(tglPinjam, tglKembali);
  const dailyCost = asset ? Number(asset.biaya_harian) : 0;
  const estimatedCost = durationDays * dailyCost;

  // Validation limits
  const maxKembaliDate = () => {
    if (!tglPinjam) return "";
    const start = new Date(tglPinjam);
    start.setDate(start.getDate() + 14);
    return start.toISOString().split("T")[0];
  };

  const handleKirim = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!tglPinjam || !tglKembali || !keperluan) {
      toast.error("Semua kolom wajib diisi");
      return;
    }

    if (new Date(tglPinjam) < new Date(minPinjamDate)) {
      toast.error("Tanggal pinjam minimal H+1 dari hari ini");
      return;
    }

    if (new Date(tglKembali) < new Date(tglPinjam)) {
      toast.error("Tanggal kembali tidak boleh mendahului tanggal pinjam");
      return;
    }

    if (durationDays > 14) {
      toast.error("Maksimal durasi peminjaman adalah 14 hari");
      return;
    }

    if (keperluan.length < 20) {
      toast.error("Keperluan/Alasan minimal harus 20 karakter");
      return;
    }

    if (keperluan.length > 500) {
      toast.error("Keperluan/Alasan maksimal 500 karakter");
      return;
    }

    setSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Sesi Anda telah berakhir. Silakan login kembali.");
        router.push("/login");
        return;
      }

      // 1. Conflict Check: check if another request overlaps with this date range
      const { data: overlappingLoans, error: conflictError } = await supabase
        .from("loan_requests")
        .select("id, request_code, tgl_pinjam, tgl_kembali_rencana")
        .eq("id_aset", assetId)
        .not("status", "in", '("ditolak","selesai")')
        .or(`and(tgl_pinjam.lte.${tglKembali},tgl_kembali_rencana.gte.${tglPinjam})`);

      if (conflictError) throw conflictError;

      // Generate dates in the requested range to check daily availability
      const datesInRange: string[] = [];
      let currentDate = new Date(tglPinjam);
      const endDate = new Date(tglKembali);
      
      while (currentDate <= endDate) {
        datesInRange.push(currentDate.toISOString().split("T")[0]);
        currentDate.setDate(currentDate.getDate() + 1);
      }

      if (!asset) {
        toast.error("Data aset tidak ditemukan.");
        setSubmitting(false);
        return;
      }

      // Check if the asset has enough quantity on each day in the range
      const maxAllowed = asset.jumlah_total;
      let conflictFound = false;
      let conflictDate = "";

      for (const dateStr of datesInRange) {
        const activeCount = (overlappingLoans || []).filter((loan) => {
          const start = loan.tgl_pinjam;
          const end = loan.tgl_kembali_rencana;
          return dateStr >= start && dateStr <= end;
        }).length;

        if (activeCount >= maxAllowed) {
          conflictFound = true;
          conflictDate = dateStr;
          break;
        }
      }

      if (conflictFound) {
        toast.error(
          `Stok aset tidak tersedia pada tanggal ${formatDateIndo(conflictDate)} karena sudah dipinjam sepenuhnya oleh peminjaman lain.`
        );
        setSubmitting(false);
        return;
      }

      // Determine initial status based on nominal cost
      // status: menunggu -> disetujui (if nominal = 0 -> siap_serah, if nominal > 0 -> menunggu_pembayaran)
      // Actually, when user first submits, the status is ALWAYS 'menunggu' (waiting for admin validation)
      const { data: newLoan, error: insertError } = await supabase
        .from("loan_requests")
        .insert({
          id_anggota: user.id,
          id_aset: assetId,
          tgl_pinjam: tglPinjam,
          tgl_kembali_rencana: tglKembali,
          keperluan: keperluan,
          status: "menunggu",
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // 2. Notify Admin
      // Get all admin users
      const { data: admins } = await supabase
        .from("profiles")
        .select("id")
        .eq("role", "admin");

      if (admins && admins.length > 0 && newLoan) {
        const adminNotifications = admins.map((adm) => ({
          id_peminjaman: newLoan.id,
          id_penerima: adm.id,
          jenis: "permohonan_masuk",
          pesan: `Permohonan baru ${newLoan.request_code} diajukan oleh ${user.user_metadata?.full_name || "Anggota"} untuk aset ${asset?.nama_aset}.`,
          status_kirim: "terkirim",
          is_read: false,
        }));

        await supabase.from("notifications").insert(adminNotifications);
      }

      toast.success("Permohonan berhasil dikirim!");
      router.push("/riwayat");
    } catch (err: any) {
      toast.error("Gagal mengirim permohonan: " + err.message);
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
            <span className="cursor-pointer hover:underline" onClick={() => router.back()}>Katalog Aset</span>
            <span>&gt;</span>
            <span className="text-gray-700 font-medium">Ajukan Permohonan</span>
          </nav>
          <div className="flex items-center gap-2 text-gray-500 text-xs font-semibold self-end md:self-auto bg-white border border-[#E2E8F0] px-3 py-1.5 rounded-full shadow-sm">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-[#0F265C] font-semibold">Anggota</span>
            <span className="text-gray-300">|</span>
            <span className="font-mono text-gray-400">{clockTime || "00:00:00"}</span>
          </div>
        </div>

        {/* Header Title */}
        <div className="mb-6 flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-2 bg-white border border-[#E2E8F0] rounded-lg text-gray-500 hover:text-[#0F265C] transition hover:shadow-sm"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-heading font-bold text-2xl md:text-3xl text-[#0F265C] tracking-tight">
            Form Permohonan Peminjaman Aset
          </h1>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="w-10 h-10 border-4 border-slate-200 border-t-[#0F265C] rounded-full animate-spin mx-auto"></div>
            <p className="mt-4 text-gray-500">Memuat aset...</p>
          </div>
        ) : !asset ? (
          <div className="text-center py-20">
            <AlertCircle className="w-12 h-12 text-[#EF4444] mx-auto mb-4" />
            <p className="text-gray-500 font-semibold">Aset tidak ditemukan</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-10 gap-6">
            
            {/* Kolom Kiri - 40% (span 4) */}
            <div className="md:col-span-4 space-y-4">
              
              {/* Card Informasi Aset */}
              <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E2E8F0]">
                  <h3 className="font-heading font-semibold text-[#0F265C] text-sm uppercase tracking-wider">
                    Informasi Aset Dipilih
                  </h3>
                </div>
                <div className="p-6">
                  {/* Photo */}
                  <div className="aspect-video w-full bg-slate-100 rounded-lg overflow-hidden flex items-center justify-center mb-4">
                    <img
                      src={getAssetImage(asset.foto, asset.kategori, asset.nama_aset)}
                      alt={asset.nama_aset}
                      className="object-cover w-full h-full"
                    />
                  </div>
                  
                  {/* Info table style rows */}
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between items-center py-1 border-b border-gray-50">
                      <span className="text-gray-400">Nama Aset:</span>
                      <span className="font-semibold text-[#0F265C] text-right">{asset.nama_aset}</span>
                    </div>
                    <div className="flex justify-between items-center py-1 border-b border-gray-50">
                      <span className="text-gray-400">Kategori:</span>
                      <span className="font-semibold text-gray-700 text-right">{asset.kategori}</span>
                    </div>
                    <div className="flex justify-between items-center py-1 border-b border-gray-50">
                      <span className="text-gray-400">Tarif Sewa:</span>
                      <span className="font-semibold text-gray-700 text-right">
                        {dailyCost > 0 ? `${formatRupiah(dailyCost)}/hari` : "Gratis"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-gray-400">Status:</span>
                      <span className="text-right">
                        <StatusChip status={asset.status} />
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card Ringkasan Permohonan */}
              <div className="bg-slate-50 border border-[#E2E8F0] rounded-lg p-6 shadow-sm">
                <h3 className="font-heading font-semibold text-[#0F265C] border-b border-[#E2E8F0] pb-2 mb-4">
                  Ringkasan Permohonan
                </h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500">Durasi Peminjaman:</span>
                    <span className="font-bold text-[#0F265C]">
                      {durationDays > 0 ? `${durationDays} Hari` : "— Hari"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500">Estimasi Biaya:</span>
                    <span className="font-bold text-[#F7941D] text-lg">
                      {estimatedCost > 0 ? formatRupiah(estimatedCost) : "Rp 0 (Gratis)"}
                    </span>
                  </div>
                  {dailyCost > 0 && durationDays > 0 && (
                    <div className="p-3 bg-orange-50 border-l-4 border-[#F7941D] rounded-r text-xs text-orange-700 leading-relaxed">
                      * Peminjaman berbayar. Konfirmasi persetujuan admin akan mewajibkan pembayaran administrasi sebelum serah terima.
                    </div>
                  )}
                </div>
              </div>

            </div>

            {/* Kolom Kanan - 60% (span 6) */}
            <div className="md:col-span-6">
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 md:p-8 shadow-sm h-full flex flex-col justify-between">
                <form onSubmit={handleKirim} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Tanggal Pinjam */}
                    <div>
                      <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                        Tanggal Pinjam
                      </label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-3 h-4.5 w-4.5 text-gray-400" />
                        <input
                          type="date"
                          value={tglPinjam}
                          min={minPinjamDate}
                          onChange={(e) => {
                            setTglPinjam(e.target.value);
                            setTglKembali(""); // Reset kembali date to avoid invalid state
                          }}
                          className="w-full border border-[#CBD5E1] rounded bg-white pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A]"
                          required
                        />
                      </div>
                    </div>

                    {/* Tanggal Kembali */}
                    <div>
                      <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                        Tanggal Kembali
                      </label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-3 h-4.5 w-4.5 text-gray-400" />
                        <input
                          type="date"
                          value={tglKembali}
                          min={tglPinjam || minPinjamDate}
                          max={maxKembaliDate()}
                          onChange={(e) => setTglKembali(e.target.value)}
                          disabled={!tglPinjam}
                          className="w-full border border-[#CBD5E1] rounded bg-white pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] disabled:bg-gray-50 disabled:cursor-not-allowed"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Keperluan/Alasan */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-sm font-semibold text-[#0F265C] font-body">
                        Keperluan / Alasan Peminjaman
                      </label>
                      <span className="text-[10px] text-gray-400">Min. 20 karakter</span>
                    </div>
                    <div className="relative">
                      <textarea
                        value={keperluan}
                        onChange={(e) => setKeperluan(e.target.value)}
                        placeholder="Tuliskan alasan peminjaman aset ini secara detail..."
                        rows={6}
                        maxLength={500}
                        className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] resize-none"
                        required
                      />
                      <span className="absolute bottom-2 right-3 text-xs text-gray-400">
                        {keperluan.length}/500
                      </span>
                    </div>
                  </div>

                  <div className="p-4 bg-blue-50 border-l-4 border-blue-400 rounded-r-lg text-xs text-blue-700 flex items-start gap-2.5">
                    <Clock className="w-4.5 h-4.5 text-blue-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold mb-0.5">Ketentuan Peminjaman:</p>
                      <p>Pengajuan dilakukan paling lambat H-1. Maksimal durasi pinjam adalah 14 hari. Mohon kembalikan aset tepat waktu sesuai dengan rencana untuk menghindari denda dsb.</p>
                    </div>
                  </div>

                  {/* Buttons Row */}
                  <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 mt-6">
                    <button
                      type="button"
                      onClick={() => router.back()}
                      className="border border-[#0F265C] text-[#0F265C] bg-white hover:bg-slate-50 font-semibold py-2 px-6 rounded text-sm transition"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="bg-[#F7941D] text-white hover:bg-[#e0830f] font-semibold py-2 px-6 rounded text-sm transition shadow disabled:opacity-50"
                    >
                      {submitting ? "Mengirim..." : "Kirim Permohonan"}
                    </button>
                  </div>
                </form>
              </div>
            </div>

          </div>
        )}
      </main>
    </div>
  );
}
