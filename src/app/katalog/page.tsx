"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Search, Image as ImageIcon, Video, Monitor } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StatusChip } from "@/components/StatusChip";
import { supabase } from "@/lib/supabase";
import { Asset } from "@/types";
import { toast } from "sonner";
import { getAssetImage } from "@/lib/utils";

export default function KatalogPage() {
  const router = useRouter();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua Kategori");

  // Realtime clock helper
  const [time, setTime] = useState("");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTime(now.toTimeString().split(" ")[0]);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function loadAssets() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.replace("/login");
          return;
        }

        const { data, error } = await supabase
          .from("assets")
          .select("*")
          .order("nama_aset", { ascending: true });

        if (error) throw error;
        if (data) setAssets(data);
      } catch (err: any) {
        toast.error("Gagal memuat katalog: " + err.message);
      } finally {
        setLoading(false);
      }
    }

    loadAssets();
  }, [router]);

  // Filtered Assets
  const filteredAssets = assets.filter((asset) => {
    const matchesSearch = asset.nama_aset.toLowerCase().includes(search.toLowerCase()) ||
      asset.deskripsi?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      category === "Semua Kategori" || asset.kategori === category;
    return matchesSearch && matchesCategory;
  });

  const categories = ["Semua Kategori", "Elektronik", "Fasilitas", "Digital", "Akun", "Perlengkapan"];

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col font-body">
      <Navbar />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-8 py-6">
        {/* Breadcrumbs & Clock */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-2 mb-6">
          <nav className="text-sm text-gray-400">
            Sistem Informasi Sarpras HIMSI UIN Jakarta &gt; <span className="text-gray-700 font-medium">Katalog Aset</span>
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

        {/* Title */}
        <div className="mb-8">
          <h1 className="font-heading font-bold text-3xl text-[#0F265C] tracking-tight">
            Katalog Aset Organisasi
          </h1>
          <p className="font-body text-gray-500 mt-1">
            Cari, temukan, dan ajukan peminjaman fasilitas atau perlengkapan HIMSI.
          </p>
        </div>

        {/* Catalog Container Card */}
        <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm">
          {/* Header Controls */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b border-[#E2E8F0] pb-4">
            <h2 className="font-heading font-bold text-lg text-[#0F265C] uppercase tracking-wider">
              Daftar Sarpras
            </h2>
            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
              {/* Search */}
              <div className="relative flex-1 sm:w-60">
                <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari Aset..."
                  className="w-full border border-[#CBD5E1] rounded bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] transition"
                />
              </div>

              {/* Category */}
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] w-full sm:w-auto cursor-pointer font-medium"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Grid View */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="border border-[#E2E8F0] rounded-lg h-72 animate-pulse bg-gray-100"></div>
              ))}
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="text-center py-16 text-gray-400 flex flex-col items-center">
              <ImageIcon className="w-12 h-12 text-gray-300 mb-2" />
              <p className="text-sm">Tidak ada aset yang ditemukan.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
              {filteredAssets.map((asset) => {
                const isAvailable = asset.jumlah_tersedia > 0 && asset.status === "tersedia";
                return (
                  <div
                    key={asset.id}
                    className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden flex flex-col relative group hover:shadow-md transition"
                  >
                    {/* Status Chip */}
                    <div className="absolute top-3 right-3 z-10">
                      <StatusChip status={asset.jumlah_tersedia > 0 ? asset.status : "dipinjam"} />
                    </div>

                    {/* Image Box */}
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
                        <div className="flex justify-between items-center mt-1">
                          <p className="text-gray-400 text-xs">{asset.kategori}</p>
                          <p className="text-[#0F265C] font-semibold text-xs">
                            Stok: {asset.jumlah_tersedia}/{asset.jumlah_total}
                          </p>
                        </div>
                        <p className="text-gray-500 text-xs mt-3 line-clamp-2 leading-relaxed">
                          {asset.deskripsi || "Tidak ada deskripsi spesifikasi."}
                        </p>
                      </div>

                      {/* Action */}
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
                        {isAvailable ? "Ajukan Pinjam" : "Tidak Tersedia"}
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
