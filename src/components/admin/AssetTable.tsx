import React from "react";
import { Image as ImageIcon, Edit2, Trash2 } from "lucide-react";
import { Asset } from "@/types";
import { StatusChip } from "@/components/StatusChip";
import { formatRupiah } from "@/lib/utils";

interface AssetTableProps {
  assets: Asset[];
  loading: boolean;
  sortOrder: "asc" | "desc";
  onSortToggle: () => void;
  onEdit: (asset: Asset) => void;
  onDelete: (id: string) => void;
}

export function AssetTable({
  assets,
  loading,
  sortOrder,
  onSortToggle,
  onEdit,
  onDelete,
}: AssetTableProps) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[#0F265C] font-semibold text-xs tracking-wide">
              <th className="px-6 py-3 font-label-header w-12">No</th>
              <th className="px-6 py-3 font-label-header w-20">Gambar</th>
              <th
                className="px-6 py-3 font-label-header cursor-pointer select-none"
                onClick={onSortToggle}
              >
                Nama Aset {sortOrder === "asc" ? "▲" : "▼"}
              </th>
              <th className="px-6 py-3 font-label-header">Kategori</th>
              <th className="px-6 py-3 font-label-header">Status</th>
              <th className="px-6 py-3 font-label-header">Tersedia / Total</th>
              <th className="px-6 py-3 font-label-header">Biaya/Hari</th>
              <th className="px-6 py-3 font-label-header text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {loading ? (
              [1, 2, 3, 4].map((n) => (
                <tr key={n} className="animate-pulse">
                  <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-6"></div></td>
                  <td className="px-6 py-4"><div className="h-10 w-10 bg-gray-100 rounded"></div></td>
                  <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-40"></div></td>
                  <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-20"></div></td>
                  <td className="px-6 py-4"><div className="h-6 bg-gray-100 rounded w-16"></div></td>
                  <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-12"></div></td>
                  <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-20"></div></td>
                  <td className="px-6 py-4 text-right"><div className="h-8 bg-gray-100 rounded w-24 ml-auto"></div></td>
                </tr>
              ))
            ) : assets.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-gray-400 text-xs">
                  Belum ada aset dalam inventaris.
                </td>
              </tr>
            ) : (
              assets.map((asset, index) => (
                <tr key={asset.id} className="hover:bg-[#F1F5F9] transition">
                  <td className="px-6 py-4 text-gray-400 font-mono text-xs">{index + 1}</td>
                  <td className="px-6 py-4">
                    <div className="w-10 h-10 rounded bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center text-gray-300">
                      {asset.foto ? (
                        <img
                          src={asset.foto}
                          alt={asset.nama_aset}
                          className="object-cover w-full h-full"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5" />
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-800 font-semibold">{asset.nama_aset}</td>
                  <td className="px-6 py-4 text-gray-500 font-medium">{asset.kategori}</td>
                  <td className="px-6 py-4">
                    <StatusChip status={asset.status} />
                  </td>
                  <td className="px-6 py-4 text-gray-700 font-medium">
                    {asset.jumlah_tersedia} / {asset.jumlah_total}
                  </td>
                  <td className="px-6 py-4 text-gray-700 font-semibold">
                    {Number(asset.biaya_harian) > 0 ? formatRupiah(asset.biaya_harian) : "Gratis"}
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <button
                      onClick={() => onEdit(asset)}
                      className="p-1 border border-gray-200 text-gray-500 hover:text-[#0F265C] hover:border-[#0F265C] rounded transition inline-flex items-center"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDelete(asset.id)}
                      className="p-1 border border-gray-200 text-red-400 hover:text-red-600 hover:border-red-200 rounded transition inline-flex items-center"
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
    </div>
  );
}
