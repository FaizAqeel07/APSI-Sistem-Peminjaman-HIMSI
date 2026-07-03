"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, User, LogOut, FileText, Settings, X, Key, ShieldAlert } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { eraseCookie } from "@/lib/utils";
import { Notification } from "@/types";
import { toast } from "sonner";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("");

  // Settings Modal states
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [submittingSettings, setSubmittingSettings] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let channel: any = null;

    async function getUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!isMounted || !user) return;

      setUserId(user.id);

      // Fetch corrected full name from profiles table
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single();

      if (isMounted) {
        const resolvedName = profile?.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "User";
        setUserName(resolvedName);
        setNewName(resolvedName);
        fetchNotifications(user.id);
      }

      // Setup dynamic realtime subscription only if component is still mounted
      channel = supabase
        .channel(`realtime-notifications-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `id_penerima=eq.${user.id}`,
          },
          (payload) => {
            setNotifications((prev) => [payload.new as Notification, ...prev]);
          }
        )
        .subscribe();
    }
    getUser();

    // Re-fetch profile details when profileUpdated custom event is dispatched
    const handleProfileUpdated = () => {
      getUser();
    };
    window.addEventListener("profileUpdated", handleProfileUpdated);

    return () => {
      isMounted = false;
      window.removeEventListener("profileUpdated", handleProfileUpdated);
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, []);

  const fetchNotifications = async (uid: string) => {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("id_penerima", uid)
      .order("tgl_kirim", { ascending: false });

    if (!error && data) {
      setNotifications(data);
    }
  };

  const markAsRead = async (notificationId: string) => {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notificationId);

    if (!error) {
      setNotifications((prev) =>
        prev.map((notif) =>
          notif.id === notificationId ? { ...notif, is_read: true } : notif
        )
      );
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    eraseCookie("sb-token");
    eraseCookie("sb-role");
    router.replace("/login");
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    if (!newName.trim()) {
      toast.error("Nama lengkap tidak boleh kosong!");
      return;
    }

    setSubmittingSettings(true);
    try {
      // 1. Update Name in profiles table
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: newName,
        })
        .eq("id", userId);

      if (profileError) throw profileError;

      // 2. If password field is filled, update it in auth
      if (newPassword) {
        if (newPassword.length < 6) {
          toast.error("Password baru minimal harus 6 karakter!");
          setSubmittingSettings(false);
          return;
        }
        if (newPassword !== confirmNewPassword) {
          toast.error("Konfirmasi password baru tidak cocok!");
          setSubmittingSettings(false);
          return;
        }

        const { error: authError } = await supabase.auth.updateUser({
          password: newPassword,
        });

        if (authError) throw authError;
      }

      toast.success("Pengaturan akun berhasil diperbarui!");
      setShowSettingsModal(false);
      setNewPassword("");
      setConfirmNewPassword("");

      // Dispatch custom event to notify parent components (like Dashboard) to refresh name
      window.dispatchEvent(new Event("profileUpdated"));
    } catch (error: any) {
      toast.error("Gagal memperbarui pengaturan: " + error.message);
    } finally {
      setSubmittingSettings(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const getNavLinkClass = (path: string) => {
    const isActive = pathname === path || pathname.startsWith(path + "/");
    return isActive
      ? "border-b-2 border-[#0F265C] text-[#0F265C] font-semibold px-1 py-4 text-sm"
      : "text-gray-500 hover:text-[#0F265C] hover:border-gray-300 px-1 py-4 text-sm font-medium transition-all";
  };

  return (
    <nav className="bg-white border-b border-[#E2E8F0] sticky top-0 z-40 shadow-sm">
      <div className="max-w-[1280px] mx-auto px-8">
        <div className="flex justify-between h-16">
          {/* Left: Logo */}
          <div className="flex items-center">
            <Link href="/dashboard" className="flex-shrink-0 flex items-center">
              <span className="font-heading font-bold text-xl text-[#0F265C] tracking-tight">
                SARPRAS HIMSI
              </span>
            </Link>
          </div>

          {/* Middle: Links */}
          <div className="flex space-x-8 items-center h-full">
            <Link href="/dashboard" className={getNavLinkClass("/dashboard")}>
              Dashboard
            </Link>
            <Link href="/katalog" className={pathname.startsWith("/katalog") ? "border-b-2 border-[#0F265C] text-[#0F265C] font-semibold px-1 py-4 text-sm" : "text-gray-500 hover:text-[#0F265C] hover:border-gray-300 px-1 py-4 text-sm font-medium transition-all"}>
              Katalog
            </Link>
            <Link href="/riwayat" className={getNavLinkClass("/riwayat")}>
              Riwayat
            </Link>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center space-x-4 relative">
            {/* Notifications Bell */}
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowUserDropdown(false);
              }}
              className="p-2 text-gray-500 hover:text-[#0F265C] rounded-full hover:bg-slate-100 transition relative"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold leading-none text-white bg-red-500 rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* User Dropdown Profile */}
            <button
              onClick={() => {
                setShowUserDropdown(!showUserDropdown);
                setShowNotifications(false);
              }}
              className="p-2 text-gray-500 hover:text-[#0F265C] rounded-full hover:bg-slate-100 transition flex items-center space-x-1"
            >
              <User className="h-5 w-5" />
            </button>

            {/* Notification List Dropdown */}
            {showNotifications && (
              <div className="absolute right-12 top-14 w-80 bg-white rounded-lg border border-[#E2E8F0] shadow-custom py-2 z-50">
                <div className="px-4 py-2 border-b border-[#E2E8F0] font-heading font-semibold text-sm text-[#0F265C] flex justify-between items-center">
                  <span>Notifikasi</span>
                  {unreadCount > 0 && (
                    <span className="text-xs bg-orange-100 text-[#F7941D] px-2 py-0.5 rounded-full font-bold">
                      {unreadCount} Baru
                    </span>
                  )}
                </div>
                <div className="max-h-60 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-gray-400">
                      Tidak ada notifikasi.
                    </div>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => {
                          markAsRead(notif.id);
                          if (notif.id_peminjaman) {
                            router.push(`/riwayat?id=${notif.id_peminjaman}`);
                          }
                          setShowNotifications(false);
                        }}
                        className={`px-4 py-3 border-b border-[#F1F5F9] text-xs cursor-pointer hover:bg-slate-50 transition ${!notif.is_read ? "bg-blue-50/50 font-medium" : "text-gray-600"
                          }`}
                      >
                        <p className="mb-1 text-gray-800">{notif.pesan}</p>
                        <p className="text-[10px] text-gray-400">
                          {notif.tgl_kirim ? new Date(notif.tgl_kirim).toLocaleString("id-ID") : ""}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* User Option Dropdown */}
            {showUserDropdown && (
              <div className="absolute right-0 top-14 w-48 bg-white rounded-lg border border-[#E2E8F0] shadow-custom py-1 z-50">
                <div className="px-4 py-2 border-b border-[#E2E8F0]">
                  <p className="text-xs text-gray-400">Masuk sebagai</p>
                  <p className="text-sm font-semibold text-[#0F265C] truncate">{userName}</p>
                </div>
                <button
                  onClick={() => {
                    setShowSettingsModal(true);
                    setShowUserDropdown(false);
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-[#0F265C] hover:bg-slate-50 flex items-center space-x-2 transition border-b border-[#F1F5F9]"
                >
                  <Settings className="h-4 w-4 text-[#F7941D]" />
                  <span>Pengaturan Akun</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-50 flex items-center space-x-2 transition"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Pengaturan Akun Anggota */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-custom max-w-sm w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center bg-[#0F265C] text-white">
              <h3 className="font-heading font-bold text-base flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#F7941D]" />
                <span>Pengaturan Akun</span>
              </h3>
              <button
                onClick={() => {
                  setShowSettingsModal(false);
                  setNewPassword("");
                  setConfirmNewPassword("");
                }}
                className="p-1 hover:bg-white/10 rounded text-gray-300 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="p-6 space-y-4 font-body">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition text-gray-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Password Baru (Kosongkan jika tidak ingin mengubah)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  autoComplete="new-password"
                  className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition text-gray-800"
                />
              </div>

              {newPassword && (
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Konfirmasi Password Baru</label>
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Ketik ulang password baru"
                    required
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] transition text-gray-800"
                  />
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsModal(false);
                    setNewPassword("");
                    setConfirmNewPassword("");
                  }}
                  className="px-4 py-2 border border-gray-300 text-gray-700 bg-white hover:bg-slate-50 font-semibold rounded text-xs transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingSettings}
                  className="px-4 py-2 bg-[#F7941D] text-white hover:bg-[#e0830f] font-semibold rounded text-xs shadow-sm transition disabled:opacity-50"
                >
                  {submittingSettings ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </nav>
  );
}
