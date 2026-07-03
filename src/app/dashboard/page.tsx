"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Hourglass, History, Search, Image as ImageIcon } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusChip } from "@/components/StatusChip";
import { supabase } from "@/lib/supabase";
import { Asset, LoanRequest } from "@/types";
import { toast } from "sonner";
import { getAssetImage } from "@/lib/utils";

export default function MemberDashboard() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  
  // Realtime clock
  const [time, setTime] = useState("");
  
  // Data states
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loans, setLoans] = useState<LoanRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua Kategori");

  useEffect(() => {
    // Clock tick
    const updateClock = () => {
      const now = new Date();
      setTime(now.toTimeString().split(" ")[0]);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function loadData() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/login");
        return;
      }
      setUserId(user.id);
      
      // Fetch profile data to get the corrected user name
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single();
      
      setUserName(profile?.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Anggota");

      try {
        // Fetch Assets
        const { data: assetsData, error: assetsError } = await supabase
          .from("assets")
          .select("*")
          .order("nama_aset", { ascending: true });
        
        if (assetsError) throw assetsError;
        if (assetsData) setAssets(assetsData);

        // Fetch user's loan requests
        const { data: loansData, error: loansError } = await supabase
          .from("loan_requests")
          .select("*")
          .eq("id_anggota", user.id);

        if (loansError) throw loansError;
        if (loansData) setLoans(loansData);

      } catch (err: any) {
        toast.error("Gagal memuat data: " + err.message);
      } finally {
        setLoading(false);
      }
    }

    loadData();

    // Event listener for profile changes to reload member details reactively
    window.addEventListener("profileUpdated", loadData);
    return () => window.removeEventListener("profileUpdated", loadData);
  }, [router]);

  // Statistics calculation
  const activeLoansCount = loans.filter((l) =>
    ["aktif", "siap_serah", "dipinjam"].includes(l.status)
  ).length;

  const pendingLoansCount = loans.filter((l) =>
    ["menunggu", "menunggu_pembayaran"].includes(l.status)
  ).length;

  const finishedLoansCount = loans.filter((l) =>
    ["selesai"].includes(l.status)
  ).length;

  // Filtered Assets
  const filteredAssets = assets.filter((asset) => {
    const matchesSearch = asset.nama_aset.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      category === "Semua Kategori" || asset.kategori === category;
    return matchesSearch && matchesCategory;
  });

  const categories = ["Semua Kategori", "Elektronik", "Fasilitas", "Digital", "Akun", "Perlengkapan"];

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-8 py-6">
        {/* Top bar: Breadcrumb & Role/Clock */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-2 mb-6">
          <nav className="text-sm text-gray-400">
            Sistem Informasi Sarpras HIMSI UIN Jakarta &gt; <span className="text-gray-700 font-medium">Dashboard Anggota</span>
          </nav>
          <div className="flex items-center gap-2 text-gray-500 text-xs font-semibold self-end md:self-auto bg-white border border-[#E2E8F0] px-3 py-1.5 rounded-full shadow-sm">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-[#0F265C] font-semibold">Anggota</span>
            <span className="text-gray-300">|</span>
            <span className="font-mono text-gray-400">{time || "00:00:00"}</span>
          </div>
        </div>

        {/* Welcome message */}
        <div className="mb-8">
          <h1 className="font-heading font-bold text-3xl text-[#0F265C] tracking-tight">
            Selamat Datang, {userName}!
          </h1>
          <p className="font-body text-gray-500 mt-1">
            Anda Memiliki <span className="font-bold text-[#F7941D]">{activeLoansCount}</span> Peminjaman Aktif saat ini
          </p>
        </div>

        {/* Stats Grid (3 kolom) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {/* Stats Card 1: Peminjaman Aktif */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center mb-4 text-[#0F265C]">
              <ClipboardList className="w-6 h-6" />
            </div>
            <span className="text-4xl font-bold text-[#0F265C] mb-1">
              {loading ? "..." : activeLoansCount}
            </span>
            <span className="uppercase text-xs font-semibold tracking-wide text-gray-500 font-body">
              Peminjaman Aktif
            </span>
          </div>

          {/* Stats Card 2: Menunggu Persetujuan */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center mb-4 text-[#F7941D]">
              <Hourglass className="w-6 h-6" />
            </div>
            <span className="text-4xl font-bold text-[#0F265C] mb-1">
              {loading ? "..." : pendingLoansCount}
            </span>
            <span className="uppercase text-xs font-semibold tracking-wide text-gray-500 font-body">
              Menunggu Persetujuan
            </span>
          </div>

          {/* Stats Card 3: Riwayat Selesai */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-4 text-gray-500">
              <History className="w-6 h-6" />
            </div>
            <span className="text-4xl font-bold text-[#0F265C] mb-1">
              {loading ? "..." : finishedLoansCount}
            </span>
            <span className="uppercase text-xs font-semibold tracking-wide text-gray-500 font-body">
              Riwayat Selesai
            </span>
          </div>
        </div>

        {/* Katalog Aset Tersedia Section */}
        <section className="mt-8 bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm">
          {/* Section Header with filters */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b border-[#E2E8F0] pb-4">
            <h2 className="font-heading font-bold text-2xl text-[#F7941D] tracking-tight">
              Katalog Aset Tersedia
            </h2>
            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
              {/* Search input */}
              <div className="relative flex-1 sm:w-60">
                <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari Aset..."
                  className="w-full border border-[#CBD5E1] rounded bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A]"
                />
              </div>

              {/* Category dropdown */}
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] w-full sm:w-auto"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Grid Katalog */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="border border-[#E2E8F0] rounded-lg h-64 animate-pulse bg-gray-100"></div>
              ))}
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="text-center py-16 text-gray-400 flex flex-col items-center">
              <ImageIcon className="w-12 h-12 text-gray-300 mb-2" />
              <p className="text-sm">Tidak ada aset yang ditemukan.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {filteredAssets.map((asset) => {
                const isAvailable = asset.jumlah_tersedia > 0 && asset.status === "tersedia";
                return (
                  <div
                    key={asset.id}
                    className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden flex flex-col relative group hover:shadow-md transition"
                  >
                    {/* Status Chip (Absolute Top-3 Right-3) */}
                    <div className="absolute top-3 right-3 z-10">
                      <StatusChip status={asset.jumlah_tersedia > 0 ? asset.status : "dipinjam"} />
                    </div>

                    {/* Image */}
                    <div className="aspect-video w-full bg-slate-100 relative overflow-hidden flex items-center justify-center">
                      <img
                        src={getAssetImage(asset.foto, asset.kategori, asset.nama_aset)}
                        alt={asset.nama_aset}
                        className="object-cover w-full h-full"
                      />
                    </div>

                    {/* Body */}
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="font-bold text-[#0F265C] text-sm line-clamp-1">
                          {asset.nama_aset}
                        </h4>
                        <p className="text-gray-500 text-xs mt-0.5">{asset.kategori}</p>
                        <p className="text-gray-400 text-xs mt-2 line-clamp-2">
                          {asset.deskripsi || "Tidak ada deskripsi."}
                        </p>
                      </div>

                      {/* Borrow Button */}
                      <button
                        onClick={() => {
                          if (isAvailable) {
                            router.push(`/katalog/${asset.id}/pinjam`);
                          }
                        }}
                        disabled={!isAvailable}
                        className={`w-full mt-4 py-2 text-xs font-semibold rounded text-center transition-all ${
                          isAvailable
                            ? "border border-[#0F265C] text-[#0F265C] bg-white hover:bg-slate-50 cursor-pointer"
                            : "bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed"
                        }`}
                      >
                        {isAvailable ? "Pinjam" : "Tidak Tersedia"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
