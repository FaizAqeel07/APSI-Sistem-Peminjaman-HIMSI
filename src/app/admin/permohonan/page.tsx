"use client";

import React, { useState, useEffect } from "react";
import { Search, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { LoanRequestWithRelations } from "@/types";
import { StatusChip } from "@/components/StatusChip";
import { formatDateIndo } from "@/lib/utils";
import { toast } from "sonner";
import { LoanDetailModal } from "@/components/admin/LoanDetailModal";

type SortField = "request_code" | "profiles.full_name" | "assets.nama_aset" | "tgl_pinjam" | "status";
type SortOrder = "asc" | "desc";

export default function AdminPermohonan() {
  const [loans, setLoans] = useState<LoanRequestWithRelations[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua Status");
  const [categoryFilter, setCategoryFilter] = useState("Semua Kategori");

  // Sorting
  const [sortField, setSortField] = useState<SortField>("request_code");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  // Modal
  const [selectedLoan, setSelectedLoan] = useState<LoanRequestWithRelations | null>(null);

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
            email,
            nim_nip,
            no_hp
          ),
          assets (
            id,
            nama_aset,
            kategori,
            jumlah_total,
            jumlah_tersedia,
            status,
            biaya_harian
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
      toast.error("Gagal memuat permohonan: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLoans();
  }, []);

  // Sort helper
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const handleActionSuccess = () => {
    setSelectedLoan(null);
    loadLoans();
  };

  // Sort & Filter logic
  const filteredLoans = loans
    .filter((loan) => {
      const borrowerName = loan.profiles?.full_name || "";
      const assetName = loan.assets?.nama_aset || "";
      const matchesSearch =
        borrowerName.toLowerCase().includes(search.toLowerCase()) ||
        loan.request_code.toLowerCase().includes(search.toLowerCase()) ||
        assetName.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "Semua Status" || loan.status === statusFilter.toLowerCase();

      const matchesCategory =
        categoryFilter === "Semua Kategori" ||
        loan.assets?.kategori === categoryFilter;

      return matchesSearch && matchesStatus && matchesCategory;
    })
    .sort((a, b) => {
      let aVal: any = "";
      let bVal: any = "";

      if (sortField === "request_code") {
        aVal = a.request_code;
        bVal = b.request_code;
      } else if (sortField === "profiles.full_name") {
        aVal = a.profiles?.full_name || "";
        bVal = b.profiles?.full_name || "";
      } else if (sortField === "assets.nama_aset") {
        aVal = a.assets?.nama_aset || "";
        bVal = b.assets?.nama_aset || "";
      } else if (sortField === "tgl_pinjam") {
        aVal = a.tgl_pinjam;
        bVal = b.tgl_pinjam;
      } else if (sortField === "status") {
        aVal = a.status;
        bVal = b.status;
      }

      if (aVal < bVal) return sortOrder === "asc" ? -1 : 1;
      if (aVal > bVal) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

  const categories = ["Semua Kategori", "Elektronik", "Fasilitas", "Digital", "Akun", "Perlengkapan"];
  const statuses = ["Semua Status", "Menunggu", "Disetujui", "Ditolak", "Menunggu_Pembayaran", "Lunas", "Siap_Serah", "Aktif", "Selesai", "Terlambat"];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="heading-h2 text-[#0F265C]">Daftar Permohonan</h1>
          <p className="font-body text-gray-500 text-sm mt-0.5">
            Validasi, tinjau, setujui, atau tolak pengajuan peminjaman aset.
          </p>
        </div>
        <button
          onClick={loadLoans}
          className="p-2 bg-white border border-[#E2E8F0] text-[#0F265C] hover:bg-[#F1F5F9] rounded-lg transition shadow-sm flex items-center gap-1.5 text-xs font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Segarkan</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-col md:flex-row gap-3 shadow-sm">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari Kode, Pemohon, Aset..."
            className="w-full border border-[#CBD5E1] rounded bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
          />
        </div>

        {/* Dropdown status */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] w-full md:w-44"
        >
          {statuses.map((st) => (
            <option key={st} value={st}>
              {st.replace("_", " ")}
            </option>
          ))}
        </select>

        {/* Dropdown kategori */}
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] w-full md:w-44"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[#0F265C] font-semibold text-xs tracking-wide">
                <th className="px-6 py-3 cursor-pointer select-none" onClick={() => handleSort("request_code")}>
                  No Permohonan {sortField === "request_code" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th className="px-6 py-3 cursor-pointer select-none" onClick={() => handleSort("profiles.full_name")}>
                  Nama Pemohon {sortField === "profiles.full_name" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th className="px-6 py-3 cursor-pointer select-none" onClick={() => handleSort("assets.nama_aset")}>
                  Aset {sortField === "assets.nama_aset" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th className="px-6 py-3 cursor-pointer select-none" onClick={() => handleSort("tgl_pinjam")}>
                  Tanggal Pinjam {sortField === "tgl_pinjam" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th className="px-6 py-3 cursor-pointer select-none" onClick={() => handleSort("status")}>
                  Status {sortField === "status" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                [1, 2, 3, 4, 5].map((n) => (
                  <tr key={n} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-20"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-28"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-32"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-24"></div></td>
                    <td className="px-6 py-4"><div className="h-6 bg-gray-100 rounded w-16"></div></td>
                    <td className="px-6 py-4 text-right"><div className="h-8 bg-gray-100 rounded w-16 ml-auto"></div></td>
                  </tr>
                ))
              ) : filteredLoans.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400 text-xs">
                    Tidak ada permohonan peminjaman yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filteredLoans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-[#F1F5F9] transition">
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-700">
                      {loan.request_code}
                    </td>
                    <td className="px-6 py-4 text-gray-700 font-semibold">
                      {loan.profiles?.full_name || "Anggota"}
                    </td>
                    <td className="px-6 py-4 text-gray-700 font-semibold">
                      {loan.assets?.nama_aset}
                    </td>
                    <td className="px-6 py-4 text-gray-500 text-xs">
                      {formatDateIndo(loan.tgl_pinjam)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusChip status={loan.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setSelectedLoan(loan)}
                        className="text-[#0F265C] hover:text-[#3E5C9A] text-xs font-bold underline transition"
                      >
                        Lihat Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Loan Detail Modal Component */}
      <LoanDetailModal
        isOpen={selectedLoan !== null}
        onClose={() => setSelectedLoan(null)}
        loan={selectedLoan}
        onActionSuccess={handleActionSuccess}
      />
    </div>
  );
}
