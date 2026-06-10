"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Plus, Search, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Asset } from "@/types";
import { toast } from "sonner";
import { AssetTable } from "@/components/admin/AssetTable";
import { AssetFormModal } from "@/components/admin/AssetFormModal";
import { ConfirmDeleteDialog } from "@/components/admin/ConfirmDeleteDialog";

function InventarisContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const actionParam = searchParams ? searchParams.get("action") : null;

  // Lists
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Modal and Dialog visibility states
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [deletingAssetId, setDeletingAssetId] = useState<string | null>(null);

  const loadAssets = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("assets")
        .select("*")
        .order("nama_aset", { ascending: sortOrder === "asc" });

      if (error) throw error;
      if (data) setAssets(data);
    } catch (err: any) {
      toast.error("Gagal memuat data aset: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssets();
  }, [sortOrder]);

  // Handle open modal automatically from query action
  useEffect(() => {
    if (actionParam === "add") {
      openAddModal();
      router.replace("/admin/inventaris");
    }
  }, [actionParam, router]);

  const openAddModal = () => {
    setEditingAsset(null);
    setShowFormModal(true);
  };

  const openEditModal = (asset: Asset) => {
    setEditingAsset(asset);
    setShowFormModal(true);
  };

  const handleDelete = async () => {
    if (!deletingAssetId) return;

    try {
      const { error } = await supabase
        .from("assets")
        .delete()
        .eq("id", deletingAssetId);

      if (error) throw error;
      toast.success("Aset berhasil dihapus!");
      setDeletingAssetId(null);
      loadAssets();
    } catch (err: any) {
      toast.error("Gagal menghapus aset: " + err.message);
    }
  };

  const handleSaveSuccess = () => {
    setShowFormModal(false);
    loadAssets();
  };

  // Filtered lists
  const filteredAssets = assets.filter((asset) =>
    asset.nama_aset.toLowerCase().includes(search.toLowerCase()) ||
    asset.kategori.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 font-body">
      {/* Header with Add Button */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="heading-h2 text-[#0F265C]">Manajemen Aset / Inventaris</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Daftar inventaris sarana dan prasarana organisasi HIMSI UIN Jakarta.
          </p>
        </div>
        
        <div className="flex gap-2">
          <button
            onClick={openAddModal}
            className="bg-[#F7941D] text-white hover:bg-[#e0830f] py-2.5 px-4 rounded text-sm font-semibold transition flex items-center gap-1.5 shadow"
          >
            <Plus className="w-4.5 h-4.5" />
            <span>Tambah Aset</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex flex-col md:flex-row gap-3 justify-between items-center shadow-sm">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari Aset atau Kategori..."
            className="w-full border border-[#CBD5E1] rounded bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
          />
        </div>

        {/* Refresh button */}
        <button
          onClick={loadAssets}
          className="p-2 bg-white border border-[#E2E8F0] text-[#0F265C] hover:bg-[#F1F5F9] rounded-lg transition text-xs font-semibold flex items-center gap-1"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Asset Table component */}
      <AssetTable
        assets={filteredAssets}
        loading={loading}
        sortOrder={sortOrder}
        onSortToggle={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
        onEdit={openEditModal}
        onDelete={(id) => setDeletingAssetId(id)}
      />

      {/* Asset Form Modal component */}
      <AssetFormModal
        isOpen={showFormModal}
        onClose={() => setShowFormModal(false)}
        editingAsset={editingAsset}
        onSaveSuccess={handleSaveSuccess}
      />

      {/* Confirm Delete Dialog component */}
      <ConfirmDeleteDialog
        isOpen={deletingAssetId !== null}
        onClose={() => setDeletingAssetId(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default function AdminInventaris() {
  return (
    <Suspense fallback={
      <div className="text-center py-20 bg-white border border-[#E2E8F0] rounded-lg shadow-sm">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#0F265C] rounded-full animate-spin mx-auto"></div>
        <p className="mt-4 text-gray-500">Memuat inventaris...</p>
      </div>
    }>
      <InventarisContent />
    </Suspense>
  );
}
