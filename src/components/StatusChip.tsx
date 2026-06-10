import React from "react";

interface StatusChipProps {
  status: string;
}

export function StatusChip({ status }: StatusChipProps) {
  let classes = "";
  let label = status;

  switch (status.toLowerCase()) {
    case "tersedia":
      classes = "bg-green-50 text-green-700";
      label = "Tersedia";
      break;
    case "dipinjam":
    case "aktif":
      classes = "bg-blue-50 text-blue-700";
      label = status.toLowerCase() === "aktif" ? "Aktif" : "Dipinjam";
      break;
    case "menunggu":
      classes = "bg-orange-50 text-[#F7941D]";
      label = "Menunggu";
      break;
    case "ditolak":
      classes = "bg-red-50 text-red-500";
      label = "Ditolak";
      break;
    case "selesai":
      classes = "bg-gray-100 text-gray-500";
      label = "Selesai";
      break;
    case "lunas":
    case "disetujui":
      classes = "bg-emerald-50 text-emerald-600";
      label = status.toLowerCase() === "lunas" ? "Lunas" : "Disetujui";
      break;
    case "menunggu_pembayaran":
      classes = "bg-orange-50 text-[#F7941D]";
      label = "Menunggu Pembayaran";
      break;
    case "siap_serah":
      classes = "bg-emerald-50 text-emerald-600";
      label = "Siap Serah";
      break;
    case "terlambat":
      classes = "bg-red-50 text-red-500";
      label = "Terlambat";
      break;
    case "dalam_perbaikan":
      classes = "bg-gray-100 text-gray-500";
      label = "Dalam Perbaikan";
      break;
    case "terkonfirmasi":
      classes = "bg-emerald-50 text-emerald-600";
      label = "Terkonfirmasi";
      break;
    default:
      classes = "bg-gray-100 text-gray-500";
  }

  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${classes}`}>
      {label}
    </span>
  );
}
