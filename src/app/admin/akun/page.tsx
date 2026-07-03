"use client";

import React, { useState, useEffect } from "react";
import { 
  Search, 
  UserPlus, 
  Eye, 
  Edit2, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  RefreshCw, 
  User,
  History,
  Trash2
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { Profile } from "@/types";
import { StatusChip } from "@/components/StatusChip";
import { formatDateIndo } from "@/lib/utils";
import { toast } from "sonner";

// Retrieve credential configuration for temp Supabase client creation
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

type SortField = "full_name" | "nim_nip" | "email" | "created_at";
type SortOrder = "asc" | "desc";

export default function AdminAkun() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("Semua Status");
  const [roleFilter, setRoleFilter] = useState<string>("Semua Role");

  // Sorting
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [profileToDelete, setProfileToDelete] = useState<Profile | null>(null);
  const [userLoans, setUserLoans] = useState<any[]>([]);
  const [loadingLoans, setLoadingLoans] = useState(false);

  // Form states (Add/Edit)
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [nimNip, setNimNip] = useState("");
  const [noHp, setNoHp] = useState("");
  const [password, setPassword] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [role, setRole] = useState<"anggota" | "admin">("anggota");
  const [statusAkun, setStatusAkun] = useState<"aktif" | "nonaktif">("aktif");

  const loadProfiles = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (data) setProfiles(data);
    } catch (err: any) {
      toast.error("Gagal memuat data akun: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  // Fetch loan history for a specific user
  const fetchUserLoans = async (userId: string) => {
    setLoadingLoans(true);
    try {
      const { data, error } = await supabase
        .from("loan_requests")
        .select(`
          id,
          request_code,
          tgl_pinjam,
          tgl_kembali_rencana,
          status,
          assets (
            nama_aset,
            kategori
          )
        `)
        .eq("id_anggota", userId)
        .order("tgl_permohonan", { ascending: false })
        .limit(5);

      if (error) throw error;
      setUserLoans(data || []);
    } catch (err: any) {
      toast.error("Gagal memuat riwayat peminjaman: " + err.message);
    } finally {
      setLoadingLoans(false);
    }
  };

  const handleOpenDetail = (profile: Profile) => {
    setSelectedProfile(profile);
    setUserLoans([]);
    setShowDetailModal(true);
    fetchUserLoans(profile.id);
  };

  const handleOpenEdit = (profile: Profile) => {
    setSelectedProfile(profile);
    setFullName(profile.full_name || "");
    setEmail(profile.email || "");
    setNimNip(profile.nim_nip || "");
    setNoHp(profile.no_hp || "");
    setRole(profile.role as "anggota" | "admin");
    setStatusAkun(profile.status_akun as "aktif" | "nonaktif");
    setEditPassword("");
    setShowEditModal(true);
  };

  const handleCloseAddModal = () => {
    setShowAddModal(false);
    setFullName("");
    setEmail("");
    setNimNip("");
    setNoHp("");
    setPassword("");
    setRole("anggota");
    setStatusAkun("aktif");
  };

  const handleCloseEditModal = () => {
    setShowEditModal(false);
    setSelectedProfile(null);
    setFullName("");
    setEmail("");
    setNimNip("");
    setNoHp("");
    setEditPassword("");
    setRole("anggota");
    setStatusAkun("aktif");
  };

  // Create user using non-persisting client bypass
  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !email || !nimNip || !noHp || !password) {
      toast.error("Semua kolom isian wajib diisi!");
      return;
    }

    if (!email.endsWith("uinjkt.ac.id") && !email.includes("admin")) {
      toast.error("Email harus menggunakan domain resmi UIN Jakarta (*.uinjkt.ac.id)!");
      return;
    }

    setSubmitting(true);
    try {
      // Temporary Supabase client with persistSession: false to avoid logging current admin out
      const tempClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: false,
        },
      });

      const { data: signUpData, error: signUpError } = await tempClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: role,
            nim_nip: nimNip,
            no_hp: noHp,
          },
        },
      });

      if (signUpError) throw signUpError;

      const newUserId = signUpData.user?.id;
      if (newUserId) {
        // Upsert user profile properties to handle both trigger-created and missing cases safely
        const { error: upsertError } = await supabase
          .from("profiles")
          .upsert({
            id: newUserId,
            email: email,
            role: role,
            status_akun: statusAkun,
            full_name: fullName,
            nim_nip: nimNip,
            no_hp: noHp,
          });

        if (upsertError) throw upsertError;
      }

      toast.success("Akun baru berhasil didaftarkan!");
      handleCloseAddModal();
      loadProfiles();
    } catch (err: any) {
      toast.error("Gagal mendaftarkan akun: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Update profile details
  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile) return;
    if (!fullName || !email || !nimNip || !noHp) {
      toast.error("Kolom nama, email, NIM, dan No HP tidak boleh kosong!");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName,
          nim_nip: nimNip,
          no_hp: noHp,
          role,
          status_akun: statusAkun,
        })
        .eq("id", selectedProfile.id);

      if (error) throw error;

      let passwordResetSuccess = false;
      if (editPassword) {
        if (editPassword.length < 6) {
          toast.error("Password baru minimal harus 6 karakter!");
          setSubmitting(false);
          return;
        }
        const { error: pwdError } = await supabase.rpc("reset_user_password", {
          p_user_id: selectedProfile.id,
          p_new_password: editPassword,
        });
        if (pwdError) throw pwdError;
        passwordResetSuccess = true;
      }

      toast.success(passwordResetSuccess ? "Data akun & password berhasil diperbarui!" : "Data akun berhasil diperbarui!");
      handleCloseEditModal();
      loadProfiles();
    } catch (err: any) {
      toast.error("Gagal menyimpan perubahan: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClick = (profile: Profile) => {
    setProfileToDelete(profile);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (!profileToDelete) return;
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && profileToDelete.id === user.id) {
        toast.error("Anda tidak dapat menghapus akun Anda sendiri!");
        setShowDeleteModal(false);
        return;
      }

      // Call secure delete_user RPC bypassing client RLS limits
      const { error } = await supabase.rpc("delete_user", {
        p_user_id: profileToDelete.id,
      });

      if (error) throw error;

      toast.success("Akun berhasil dihapus permanen!");
      setShowDeleteModal(false);
      setProfileToDelete(null);
      loadProfiles();
    } catch (err: any) {
      toast.error("Gagal menghapus akun: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  // Reset Filters
  const handleResetFilters = () => {
    setSearchQuery("");
    setStatusFilter("Semua Status");
    setRoleFilter("Semua Role");
    setCurrentPage(1);
  };

  // Filtered List
  const filteredProfiles = profiles.filter((p) => {
    const matchesSearch = 
      (p.full_name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.nim_nip || "").toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = 
      statusFilter === "Semua Status" || 
      (statusFilter === "Aktif" && p.status_akun === "aktif") ||
      (statusFilter === "Nonaktif" && p.status_akun === "nonaktif");

    const matchesRole = 
      roleFilter === "Semua Role" ||
      (roleFilter === "Anggota" && p.role === "anggota") ||
      (roleFilter === "Admin" && p.role === "admin");

    return matchesSearch && matchesStatus && matchesRole;
  });

  // Sorting list
  const sortedProfiles = [...filteredProfiles].sort((a, b) => {
    let aVal: any = a[sortField] || "";
    let bVal: any = b[sortField] || "";

    if (sortField === "created_at") {
      aVal = a.created_at || "";
      bVal = b.created_at || "";
    }

    if (aVal < bVal) return sortOrder === "asc" ? -1 : 1;
    if (aVal > bVal) return sortOrder === "asc" ? 1 : -1;
    return 0;
  });

  // Pagination calculation
  const totalItems = sortedProfiles.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const currentProfiles = sortedProfiles.slice(startIndex, endIndex);

  return (
    <div className="space-y-6 font-body">
      {/* Title */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="heading-h2 text-[#0F265C]">Manajemen Akun Anggota</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Kelola data akun anggota beserta status (aktivasi/nonaktif).
          </p>
        </div>
        <button
          onClick={loadProfiles}
          className="p-2 bg-white border border-[#E2E8F0] text-[#0F265C] hover:bg-[#F1F5F9] rounded-lg transition shadow-sm flex items-center gap-1.5 text-xs font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Section 1: Filter & Pencarian */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 shadow-sm">
        <h3 className="text-xs font-bold uppercase text-[#0F265C] tracking-wider mb-4">
          Filter & Pencarian
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nama / email / NIM..."
              className="w-full border border-[#CBD5E1] rounded bg-white pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
            />
          </div>

          {/* Status filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
            >
              <option>Semua Status</option>
              <option>Aktif</option>
              <option>Nonaktif</option>
            </select>
          </div>

          {/* Role filter */}
          <div>
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
            >
              <option>Semua Role</option>
              <option>Anggota</option>
              <option>Admin</option>
            </select>
          </div>

          {/* Reset button */}
          <button
            onClick={handleResetFilters}
            className="w-full border border-gray-300 text-gray-700 bg-white hover:bg-slate-50 font-bold py-2.5 rounded text-xs transition shadow-sm"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Section 2: Daftar Akun Anggota */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-slate-50/50">
          <h3 className="font-heading font-bold text-sm text-[#0F265C] uppercase tracking-wider">
            Daftar Akun Anggota
          </h3>
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-[#0F265C] hover:bg-[#0a1e4a] text-white px-4 py-2 rounded text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Tambah Akun</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[#0F265C] font-semibold text-xs tracking-wide">
                <th className="px-6 py-3 w-12 font-label-header">No</th>
                <th
                  className="px-6 py-3 cursor-pointer select-none font-label-header"
                  onClick={() => handleSort("full_name")}
                >
                  Nama Lengkap {sortField === "full_name" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th
                  className="px-6 py-3 cursor-pointer select-none font-label-header"
                  onClick={() => handleSort("nim_nip")}
                >
                  NIM {sortField === "nim_nip" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th
                  className="px-6 py-3 cursor-pointer select-none font-label-header"
                  onClick={() => handleSort("email")}
                >
                  Email {sortField === "email" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th className="px-6 py-3 font-label-header">Role</th>
                <th className="px-6 py-3 font-label-header">Status</th>
                <th
                  className="px-6 py-3 cursor-pointer select-none font-label-header"
                  onClick={() => handleSort("created_at")}
                >
                  Tanggal Buat {sortField === "created_at" ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}
                </th>
                <th className="px-6 py-3 text-right font-label-header w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                [1, 2, 3].map((n) => (
                  <tr key={n} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-6"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-28"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-20"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-36"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-16"></div></td>
                    <td className="px-6 py-4"><div className="h-6 bg-gray-100 rounded w-12"></div></td>
                    <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-24"></div></td>
                    <td className="px-6 py-4 text-right"><div className="h-6 bg-gray-100 rounded w-16 ml-auto"></div></td>
                  </tr>
                ))
              ) : currentProfiles.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-400 text-xs">
                    Tidak ada data akun anggota yang cocok.
                  </td>
                </tr>
              ) : (
                currentProfiles.map((p, index) => (
                  <tr key={p.id} className="hover:bg-[#F1F5F9] transition">
                    <td className="px-6 py-4 font-mono text-xs text-gray-400">
                      {startIndex + index + 1}
                    </td>
                    <td className="px-6 py-4 text-[#0F265C] font-semibold">
                      {p.full_name}
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-600">
                      {p.nim_nip || "-"}
                    </td>
                    <td className="px-6 py-4 text-gray-500 font-mono text-xs">
                      {p.email}
                    </td>
                    <td className="px-6 py-4 text-gray-600 font-medium">
                      {p.role === "admin" ? "Admin" : "Anggota"}
                    </td>
                    <td className="px-6 py-4">
                      {p.status_akun === "aktif" ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-600 px-2.5 py-0.5 text-xs font-semibold">
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-red-50 text-red-600 px-2.5 py-0.5 text-xs font-semibold">
                          Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-400">
                      {p.created_at ? new Date(p.created_at).toLocaleString("id-ID") : "-"}
                    </td>
                    <td className="px-6 py-4 text-right space-x-1">
                      {/* View Action */}
                      <button
                        onClick={() => handleOpenDetail(p)}
                        className="p-1 border border-gray-200 text-gray-500 hover:text-[#0F265C] hover:border-[#0F265C] rounded transition inline-flex items-center"
                        title="Lihat Detail & Riwayat"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {/* Edit Action */}
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="p-1 border border-gray-200 text-gray-500 hover:text-[#F7941D] hover:border-[#F7941D] rounded transition inline-flex items-center"
                        title="Edit Akun"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete Action */}
                      <button
                        onClick={() => handleDeleteClick(p)}
                        className="p-1 border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-600 rounded transition inline-flex items-center"
                        title="Hapus Akun"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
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

      {/* Section 3: Keterangan Status */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 shadow-sm space-y-3 font-body">
        <h4 className="font-heading font-bold text-sm text-[#0F265C]">Keterangan Status</h4>
        <div className="space-y-2.5 text-xs text-gray-600">
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center rounded-full bg-emerald-50 text-emerald-600 px-3 py-0.5 font-semibold w-20 flex-shrink-0 text-center">
              Aktif
            </span>
            <span>: Akun aktif, dapat login dan mengakses sistem peminjaman sarana prasarana.</span>
          </div>
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center rounded-full bg-red-50 text-red-600 px-3 py-0.5 font-semibold w-20 flex-shrink-0 text-center">
              Nonaktif
            </span>
            <span>: Akun dinonaktifkan secara manual oleh admin. Pengguna tersebut tidak dapat lagi masuk/login ke dalam sistem.</span>
          </div>
        </div>
      </div>

      {/* Modal 1: Tambah Akun Baru */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
              <h3 className="font-heading font-bold text-base flex items-center gap-2">
                <UserPlus className="w-5 h-5 animate-pulse" />
                <span>Tambah Akun Baru</span>
              </h3>
              <button
                onClick={handleCloseAddModal}
                className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Andi Pratama"
                  required
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">NIM / NIP</label>
                  <input
                    type="text"
                    value={nimNip}
                    onChange={(e) => setNimNip(e.target.value)}
                    placeholder="2201234567"
                    required
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">No. Handphone</label>
                  <input
                    type="text"
                    value={noHp}
                    onChange={(e) => setNoHp(e.target.value)}
                    placeholder="08123456789"
                    required
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Email Kampus (UIN)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="andi.pratama@mhs.uinjkt.ac.id"
                  required
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  required
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Role Akun</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as "anggota" | "admin")}
                    className="w-full border border-[#CBD5E1] rounded bg-white px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                  >
                    <option value="anggota">Anggota</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Status Awal</label>
                  <select
                    value={statusAkun}
                    onChange={(e) => setStatusAkun(e.target.value as "aktif" | "nonaktif")}
                    className="w-full border border-[#CBD5E1] rounded bg-white px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseAddModal}
                  className="px-4 py-2 border border-gray-300 text-gray-700 bg-white hover:bg-slate-50 font-semibold rounded text-xs transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#F7941D] text-white hover:bg-[#e0830f] font-semibold rounded text-xs shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? "Mendaftar..." : "Daftarkan Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Edit Akun Anggota */}
      {showEditModal && selectedProfile && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
              <h3 className="font-heading font-bold text-base flex items-center gap-2">
                <Edit2 className="w-4 h-4" />
                <span>Edit Informasi Akun</span>
              </h3>
              <button
                onClick={handleCloseEditModal}
                className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateAccount} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">NIM / NIP</label>
                  <input
                    type="text"
                    value={nimNip}
                    onChange={(e) => setNimNip(e.target.value)}
                    required
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">No. Handphone</label>
                  <input
                    type="text"
                    value={noHp}
                    onChange={(e) => setNoHp(e.target.value)}
                    required
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1">Email (Tidak dapat diubah)</label>
                <input
                  type="email"
                  value={email}
                  disabled
                  className="w-full border border-gray-100 bg-gray-50 text-gray-400 rounded px-3 py-2 text-xs cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Password Baru (Kosongkan jika tidak ingin mengubah)
                </label>
                <input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  autoComplete="new-password"
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Role Akun</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as "anggota" | "admin")}
                    className="w-full border border-[#CBD5E1] rounded bg-white px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                  >
                    <option value="anggota">Anggota</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Status Keaktifan</label>
                  <select
                    value={statusAkun}
                    onChange={(e) => setStatusAkun(e.target.value as "aktif" | "nonaktif")}
                    className="w-full border border-[#CBD5E1] rounded bg-white px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseEditModal}
                  className="px-4 py-2 border border-gray-300 text-gray-700 bg-white hover:bg-slate-50 font-semibold rounded text-xs transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#F7941D] text-white hover:bg-[#e0830f] font-semibold rounded text-xs shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Rincian Detail Akun & Riwayat Peminjaman */}
      {showDetailModal && selectedProfile && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
              <h3 className="font-heading font-bold text-base flex items-center gap-2">
                <User className="w-5 h-5 text-[#F7941D]" />
                <span>Rincian Profil Anggota</span>
              </h3>
              <button
                onClick={() => {
                  setShowDetailModal(false);
                  setSelectedProfile(null);
                  setUserLoans([]);
                }}
                className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Profil Detail Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs font-body">
                <div className="bg-slate-50 border border-gray-100 rounded-lg p-3">
                  <p className="text-gray-400 font-medium">Nama Lengkap</p>
                  <p className="font-bold text-[#0F265C] text-sm mt-0.5">{selectedProfile.full_name}</p>
                </div>
                <div className="bg-slate-50 border border-gray-100 rounded-lg p-3">
                  <p className="text-gray-400 font-medium">NIM / NIP</p>
                  <p className="font-bold text-gray-800 text-sm mt-0.5">{selectedProfile.nim_nip || "-"}</p>
                </div>
                <div className="bg-slate-50 border border-gray-100 rounded-lg p-3 col-span-2">
                  <p className="text-gray-400 font-medium">Email Kampus</p>
                  <p className="font-semibold text-gray-700 text-xs mt-0.5">{selectedProfile.email}</p>
                </div>
                <div className="bg-slate-50 border border-gray-100 rounded-lg p-3">
                  <p className="text-gray-400 font-medium">No. HP</p>
                  <p className="font-semibold text-gray-800 mt-0.5">{selectedProfile.no_hp || "-"}</p>
                </div>
                <div className="bg-slate-50 border border-gray-100 rounded-lg p-3 flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 font-medium">Role / Status</p>
                    <p className="font-bold text-gray-800 mt-0.5 capitalize">{selectedProfile.role}</p>
                  </div>
                  <div>
                    {selectedProfile.status_akun === "aktif" ? (
                      <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-600 px-2 py-0.5 text-[10px] font-bold">
                        Aktif
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-red-50 text-red-600 px-2 py-0.5 text-[10px] font-bold">
                        Nonaktif
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Riwayat Peminjaman (Maximum 5 items) */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-[#0F265C]">
                  <History className="w-4 h-4 text-[#F7941D]" />
                  <h4 className="font-heading font-bold text-sm">5 Riwayat Peminjaman Terakhir</h4>
                </div>

                <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                  {loadingLoans ? (
                    <div className="p-8 text-center text-xs text-gray-400 animate-pulse flex justify-center items-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Memuat riwayat peminjaman...</span>
                    </div>
                  ) : userLoans.length === 0 ? (
                    <div className="p-8 text-center text-xs text-gray-400">
                      Anggota belum pernah melakukan pengajuan peminjaman aset.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[#0F265C] font-semibold">
                            <th className="px-4 py-2">Kode</th>
                            <th className="px-4 py-2">Aset</th>
                            <th className="px-4 py-2">Tanggal Pinjam</th>
                            <th className="px-4 py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0]">
                          {userLoans.map((loan) => (
                            <tr key={loan.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2 font-mono font-bold text-[#0F265C]">
                                {loan.request_code}
                              </td>
                              <td className="px-4 py-2 text-gray-700 font-medium">
                                {loan.assets?.nama_aset || "Aset"}
                              </td>
                              <td className="px-4 py-2 text-gray-500">
                                {formatDateIndo(loan.tgl_pinjam)}
                              </td>
                              <td className="px-4 py-2">
                                <StatusChip status={loan.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Close button */}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailModal(false);
                    setSelectedProfile(null);
                    setUserLoans([]);
                  }}
                  className="px-5 py-2 bg-[#0F265C] text-white hover:bg-[#0a1e4a] font-semibold rounded text-xs transition"
                >
                  Tutup Rincian
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Konfirmasi Hapus Akun */}
      {showDeleteModal && profileToDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-sm w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
              <h3 className="font-heading font-bold text-base flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-red-400" />
                <span>Hapus Akun Permanen</span>
              </h3>
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setProfileToDelete(null);
                }}
                className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="text-center">
                <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-3 border border-red-100">
                  <Trash2 className="w-6 h-6" />
                </div>
                <p className="font-heading font-bold text-sm text-[#0F265C]">
                  Apakah Anda yakin ingin menghapus akun ini?
                </p>
                <p className="font-body text-xs text-gray-500 mt-2 leading-relaxed">
                  Tindakan ini akan menghapus data login dan profil milik <strong className="text-gray-700 font-semibold">{profileToDelete.full_name}</strong> secara permanen dari database. Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setProfileToDelete(null);
                  }}
                  className="px-4 py-2 border border-gray-300 text-gray-700 bg-white hover:bg-slate-50 font-semibold rounded text-xs transition"
                >
                  Batal
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  disabled={submitting}
                  className="px-4 py-2 bg-red-600 text-white hover:bg-red-700 font-semibold rounded text-xs shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? "Menghapus..." : "Hapus Akun"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
