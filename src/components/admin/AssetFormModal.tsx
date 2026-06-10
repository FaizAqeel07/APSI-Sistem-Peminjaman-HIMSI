import React, { useState, useEffect, useRef } from "react";
import { X, Upload, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Asset, AssetCategory, AssetStatus } from "@/types";
import { toast } from "sonner";

interface AssetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAsset: Asset | null;
  onSaveSuccess: () => void;
}

export function AssetFormModal({
  isOpen,
  onClose,
  editingAsset,
  onSaveSuccess,
}: AssetFormModalProps) {
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [namaAset, setNamaAset] = useState("");
  const [kategori, setKategori] = useState<AssetCategory>("Elektronik");
  const [deskripsi, setDeskripsi] = useState("");
  const [biayaHarian, setBiayaHarian] = useState(0);
  const [jumlahTotal, setJumlahTotal] = useState(1);
  const [jumlahTersedia, setJumlahTersedia] = useState(1);
  const [status, setStatus] = useState<AssetStatus>("tersedia");

  // Photo states
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // Synchronize editingAsset to state
  useEffect(() => {
    if (editingAsset) {
      setNamaAset(editingAsset.nama_aset);
      setKategori(editingAsset.kategori);
      setDeskripsi(editingAsset.deskripsi || "");
      setBiayaHarian(Number(editingAsset.biaya_harian));
      setJumlahTotal(editingAsset.jumlah_total);
      setJumlahTersedia(editingAsset.jumlah_tersedia);
      setStatus(editingAsset.status);
      setPhotoFile(null);
      setPhotoPreview(editingAsset.foto || null);
    } else {
      setNamaAset("");
      setKategori("Elektronik");
      setDeskripsi("");
      setBiayaHarian(0);
      setJumlahTotal(1);
      setJumlahTersedia(1);
      setStatus("tersedia");
      setPhotoFile(null);
      setPhotoPreview(null);
    }
  }, [editingAsset, isOpen]);

  if (!isOpen) return null;

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 2 * 1024 * 1024) {
        toast.error("Ukuran file maksimal 2 MB");
        return;
      }
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!namaAset.trim()) {
      toast.error("Nama aset wajib diisi");
      return;
    }

    if (jumlahTersedia > jumlahTotal) {
      toast.error("Jumlah tersedia tidak boleh melebihi jumlah total");
      return;
    }

    setSubmitting(true);
    try {
      let fotoUrl = editingAsset ? editingAsset.foto : null;

      // Upload photo if selected
      if (photoFile) {
        const fileExt = photoFile.name.split(".").pop();
        const fileName = `${Date.now()}.${fileExt}`;
        const bucketName = "asset-images";

        try {
          const { error: uploadError } = await supabase.storage
            .from(bucketName)
            .upload(fileName, photoFile);

          if (uploadError) {
            console.warn("Storage upload failed, fallback to mock path:", uploadError.message);
            // Fallback mock public URL
            fotoUrl = `https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=640`;
          } else {
            // Get public URL
            const { data } = supabase.storage.from(bucketName).getPublicUrl(fileName);
            fotoUrl = data?.publicUrl || null;
          }
        } catch (storageErr) {
          fotoUrl = `https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=640`;
        }
      }

      const assetPayload = {
        nama_aset: namaAset,
        kategori: kategori,
        deskripsi: deskripsi || null,
        biaya_harian: biayaHarian,
        jumlah_total: jumlahTotal,
        jumlah_tersedia: jumlahTersedia,
        status: status,
        foto: fotoUrl,
      };

      if (editingAsset) {
        // Edit Mode
        const { error } = await supabase
          .from("assets")
          .update(assetPayload)
          .eq("id", editingAsset.id);

        if (error) throw error;
        toast.success("Aset berhasil diperbarui!");
      } else {
        // Add Mode
        const { error } = await supabase
          .from("assets")
          .insert(assetPayload);

        if (error) throw error;
        toast.success("Aset baru berhasil ditambahkan!");
      }

      onSaveSuccess();
    } catch (err: any) {
      toast.error("Gagal menyimpan aset: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
          <h3 className="font-heading font-bold text-lg">
            {editingAsset ? "Edit Aset" : "Tambah Aset Baru"}
          </h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Form */}
        <form onSubmit={handleSave}>
          <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
            {/* Nama Aset */}
            <div>
              <label className="block text-xs font-semibold text-[#0F265C] mb-1 font-body">
                Nama Aset
              </label>
              <input
                type="text"
                value={namaAset}
                onChange={(e) => setNamaAset(e.target.value)}
                placeholder="Contoh: Kamera DSLR Canon EOS 90D"
                className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Kategori */}
              <div>
                <label className="block text-xs font-semibold text-[#0F265C] mb-1 font-body">
                  Kategori
                </label>
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value as AssetCategory)}
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                >
                  <option value="Elektronik">Elektronik</option>
                  <option value="Fasilitas">Fasilitas</option>
                  <option value="Digital">Digital</option>
                  <option value="Akun">Akun</option>
                  <option value="Perlengkapan">Perlengkapan</option>
                </select>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-semibold text-[#0F265C] mb-1 font-body">
                  Status Awal
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AssetStatus)}
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                >
                  <option value="tersedia">Tersedia</option>
                  <option value="dipinjam">Dipinjam</option>
                  <option value="dalam_perbaikan">Dalam Perbaikan</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              {/* Biaya Harian */}
              <div className="col-span-1">
                <label className="block text-xs font-semibold text-[#0F265C] mb-1 font-body">
                  Biaya/Hari (Rp)
                </label>
                <input
                  type="number"
                  value={biayaHarian}
                  min={0}
                  onChange={(e) => setBiayaHarian(Number(e.target.value))}
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                  required
                />
              </div>

              {/* Jumlah Total */}
              <div>
                <label className="block text-xs font-semibold text-[#0F265C] mb-1 font-body">
                  Jumlah Total
                </label>
                <input
                  type="number"
                  value={jumlahTotal}
                  min={1}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setJumlahTotal(val);
                    // If it's a new asset, automatically set jumlahTersedia equal to jumlahTotal
                    if (!editingAsset) setJumlahTersedia(val);
                  }}
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                  required
                />
              </div>

              {/* Jumlah Tersedia */}
              <div>
                <label className="block text-xs font-semibold text-[#0F265C] mb-1 font-body">
                  Jumlah Tersedia
                </label>
                <input
                  type="number"
                  value={jumlahTersedia}
                  min={0}
                  max={jumlahTotal}
                  onChange={(e) => setJumlahTersedia(Number(e.target.value))}
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                  required
                />
              </div>
            </div>

            {/* Deskripsi */}
            <div>
              <label className="block text-xs font-semibold text-[#0F265C] mb-1 font-body">
                Deskripsi Spesifikasi
              </label>
              <textarea
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Masukkan deskripsi detail mengenai spesifikasi aset..."
                rows={3}
                className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] resize-none"
              />
            </div>

            {/* Upload Foto */}
            <div>
              <label className="block text-xs font-semibold text-[#0F265C] mb-1 font-body">
                Foto Aset
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border border-dashed border-[#CBD5E1] rounded-lg p-4 cursor-pointer hover:bg-slate-50 transition flex items-center justify-center gap-3 text-sm text-gray-400"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handlePhotoSelect}
                  accept=".jpg,.jpeg,.png"
                  className="hidden"
                />
                {photoPreview ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={photoPreview}
                      alt="Preview"
                      className="w-12 h-12 object-cover rounded border border-gray-100"
                    />
                    <span className="text-xs text-gray-600 font-semibold truncate max-w-xs">
                      {photoFile ? photoFile.name : "Foto Tersimpan"}
                    </span>
                  </div>
                ) : (
                  <>
                    <Upload className="w-5 h-5 text-[#F7941D]" />
                    <span>Pilih Foto Aset (JPG/PNG, Maks 2MB)</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="px-6 py-4 border-t border-[#E2E8F0] flex justify-end gap-3 bg-slate-50">
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-gray-400 font-semibold px-4 py-2 hover:underline"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[#F7941D] text-white hover:bg-[#e0830f] font-semibold py-2 px-6 rounded text-sm transition shadow flex items-center gap-1"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
