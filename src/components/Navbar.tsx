"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, User, LogOut, FileText } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { eraseCookie } from "@/lib/utils";
import { Notification } from "@/types";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("");

  useEffect(() => {
    let isMounted = true;
    let channel: any = null;

    async function getUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!isMounted || !user) return;

      setUserId(user.id);
      setUserName(user.user_metadata?.full_name || user.email?.split("@")[0] || "User");
      fetchNotifications(user.id);
      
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

    return () => {
      isMounted = false;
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
                        className={`px-4 py-3 border-b border-[#F1F5F9] text-xs cursor-pointer hover:bg-slate-50 transition ${
                          !notif.is_read ? "bg-blue-50/50 font-medium" : "text-gray-600"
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
    </nav>
  );
}
