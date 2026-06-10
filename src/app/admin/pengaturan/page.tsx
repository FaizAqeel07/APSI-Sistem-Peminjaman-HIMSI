"use client";

import React, { useState, useEffect } from "react";
import { Settings, User, Building, Bell, Save, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Profile } from "@/types";
import { toast } from "sonner";

export default function AdminPengaturan() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Profile forms
  const [fullName, setFullName] = useState("");
  const [nimNip, setNimNip] = useState("");
  const [noHp, setNoHp] = useState("");

  // System settings
  const [bankName, setBankName] = useState("Bank Syariah Indonesia (BSI)");
  const [bankAccount, setBankAccount] = useState("7123456789");
  const [bankOwner, setBankOwner] = useState("HIMSI UIN Jakarta");
  
  // Notification toggle simulator
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [realtimePush, setRealtimePush] = useState(true);

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        if (error) throw error;
        if (data) {
          setProfile(data);
          setFullName(data.full_name);
          setNimNip(data.nim_nip || "");
          setNoHp(data.no_hp || "");
        }
      } catch (err: any) {
        toast.error("Gagal memuat profil: " + err.message);
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName,
          nim_nip: nimNip,
          no_hp: noHp,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id);

      if (error) throw error;

      // Update user metadata in auth for synchronization
      await supabase.auth.updateUser({
        data: { full_name: fullName }
      });

      toast.success("Profil admin berhasil disimpan!");
    } catch (err: any) {
      toast.error("Gagal menyimpan profil: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSystem = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success("Pengaturan sistem berhasil disimpan!");
  };

  return (
    <div className="space-y-6 font-body">
      
      {/* Title */}
      <div>
        <h1 className="heading-h2 text-[#0F265C]">Pengaturan</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          Kelola informasi profil, rekening pembayaran, dan konfigurasi sistem.
        </p>
      </div>

      {loading ? (
        <div className="text-center py-20 bg-white border border-[#E2E8F0] rounded-lg shadow-sm">
          <div className="w-10 h-10 border-4 border-slate-200 border-t-[#0F265C] rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-gray-500">Memuat pengaturan...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-10 gap-6">
          
          {/* Left: Profile Settings (span 5) */}
          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg shadow-sm p-6 flex flex-col justify-between">
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <h3 className="font-heading font-bold text-base text-[#0F265C] border-b border-[#E2E8F0] pb-2 flex items-center gap-1.5">
                <User className="w-5 h-5 text-[#F7941D]" />
                <span>Pengaturan Profil</span>
              </h3>

              <div>
                <label className="block text-xs font-semibold text-[#0F265C] mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F265C] mb-1">Email (Read Only)</label>
                <input
                  type="email"
                  value={profile?.email || ""}
                  className="w-full border border-gray-200 bg-gray-50 text-gray-400 rounded px-3 py-2 text-sm focus:outline-none cursor-not-allowed"
                  readOnly
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F265C] mb-1">NIP Admin</label>
                  <input
                    type="text"
                    value={nimNip}
                    onChange={(e) => setNimNip(e.target.value)}
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                  />
                </div>
                
                <div>
                  <label className="block text-xs font-semibold text-[#0F265C] mb-1">No Handphone</label>
                  <input
                    type="text"
                    value={noHp}
                    onChange={(e) => setNoHp(e.target.value)}
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F265C] mb-1">Role Akun</label>
                <span className="inline-flex items-center rounded-full bg-indigo-50 text-indigo-700 px-3 py-1 text-xs font-semibold uppercase">
                  {profile?.role}
                </span>
              </div>

              <div className="border-t border-[#E2E8F0] pt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#0F265C] text-white hover:bg-[#0a1e4a] py-2.5 px-6 rounded text-sm font-semibold transition flex items-center gap-1.5 shadow"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? "Menyimpan..." : "Simpan Profil"}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right: System Settings & Configurations (span 5) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Bank Transfer Config */}
            <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm p-6">
              <form onSubmit={handleSaveSystem} className="space-y-4">
                <h3 className="font-heading font-bold text-base text-[#0F265C] border-b border-[#E2E8F0] pb-2 flex items-center gap-1.5">
                  <Building className="w-5 h-5 text-[#F7941D]" />
                  <span>Rekening Transfer Pembayaran</span>
                </h3>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F265C] mb-1">Nama Bank</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F265C] mb-1">Nomor Rekening</label>
                    <input
                      type="text"
                      value={bankAccount}
                      onChange={(e) => setBankAccount(e.target.value)}
                      className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F265C] mb-1">Atas Nama Rekening</label>
                  <input
                    type="text"
                    value={bankOwner}
                    onChange={(e) => setBankOwner(e.target.value)}
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A]"
                    required
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="bg-[#F7941D] text-white hover:bg-[#e0830f] py-2 px-5 rounded text-xs font-semibold transition flex items-center gap-1.5 shadow"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan Rekening</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Notification Simulator System Toggles */}
            <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm p-6 space-y-4">
              <h3 className="font-heading font-bold text-base text-[#0F265C] border-b border-[#E2E8F0] pb-2 flex items-center gap-1.5">
                <Bell className="w-5 h-5 text-[#F7941D]" />
                <span>Simulasi Notifikasi Sistem</span>
              </h3>

              <div className="space-y-4 text-xs font-body leading-relaxed">
                <label className="flex items-center justify-between cursor-pointer py-1.5">
                  <div>
                    <p className="font-semibold text-gray-700">Kirim Email Otomatis</p>
                    <p className="text-gray-400 text-[10px]">Kirim email ke peminjam saat permohonan divalidasi admin.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailAlerts}
                    onChange={(e) => setEmailAlerts(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#0F265C] focus:ring-[#3E5C9A]"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer py-1.5 border-t border-gray-50">
                  <div>
                    <p className="font-semibold text-gray-700">Realtime Push Notifications</p>
                    <p className="text-gray-400 text-[10px]">Aktifkan langganan realtime Supabase untuk notifikasi instan.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={realtimePush}
                    onChange={(e) => setRealtimePush(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#0F265C] focus:ring-[#3E5C9A]"
                  />
                </label>
              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}
