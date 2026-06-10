import React from "react";

interface ConfirmDeleteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteDialog({
  isOpen,
  onClose,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-sm w-full p-6 animate-in fade-in zoom-in-95 duration-100">
        <h3 className="font-heading font-bold text-lg text-[#0F265C] mb-2">
          Konfirmasi Hapus
        </h3>
        <p className="text-sm text-gray-500 mb-6 leading-relaxed font-body">
          Apakah Anda yakin ingin menghapus aset ini secara permanen dari daftar inventaris? Tindakan ini tidak dapat dibatalkan.
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="text-xs text-gray-400 font-semibold px-4 py-2 hover:underline"
          >
            Batal
          </button>
          <button
            onClick={onConfirm}
            className="bg-red-500 hover:bg-red-600 text-white font-semibold py-2 px-6 rounded text-sm transition"
          >
            Hapus
          </button>
        </div>
      </div>
    </div>
  );
}
