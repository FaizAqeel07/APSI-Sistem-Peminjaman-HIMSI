"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Archive,
  CreditCard,
  Handshake,
  BarChart2,
  Settings,
  LogOut,
  Plus,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { eraseCookie } from "@/lib/utils";

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    eraseCookie("sb-token");
    eraseCookie("sb-role");
    router.replace("/login");
  };

  const navItems = [
    { label: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Permohonan", path: "/admin/permohonan", icon: ClipboardList },
    { label: "Inventaris", path: "/admin/inventaris", icon: Archive },
    { label: "Pembayaran", path: "/admin/pembayaran", icon: CreditCard },
    { label: "Serah Terima", path: "/admin/serah-terima", icon: Handshake },
    { label: "Laporan", path: "/admin/laporan", icon: BarChart2 },
    { label: "Pengaturan", path: "/admin/pengaturan", icon: Settings },
  ];

  return (
    <aside className="bg-[#0F265C] w-60 min-h-screen flex flex-col fixed left-0 top-0 text-white z-20">
      {/* Header */}
      <div className="p-4 pb-0 flex items-center gap-3">
        <div className="w-10 h-10 bg-[#F7941D] rounded-lg flex items-center justify-center text-white font-bold text-xl">
          H
        </div>
        <div>
          <h2 className="font-heading font-bold text-[#F7941D] leading-tight">
            Admin Sarpras
          </h2>
          <p className="font-body text-xs text-gray-400">HIMSI UIN Jakarta</p>
        </div>
      </div>

      {/* Add Asset Button */}
      <button
        onClick={() => router.push("/admin/inventaris?action=add")}
        className="bg-[#F7941D] text-white hover:bg-[#e0830f] rounded py-2.5 px-4 flex items-center justify-center gap-2 mx-4 mt-6 text-sm font-semibold transition shadow-md"
      >
        <Plus className="w-4 h-4" />
        <span>Tambah Aset</span>
      </button>

      {/* Navigation Links */}
      <nav className="flex-1 mt-6 space-y-1">
        {navItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = pathname === item.path || pathname.startsWith(item.path + "/");
          return (
            <Link
              key={item.path}
              href={item.path}
              className={`flex items-center gap-3 px-4 py-2.5 mx-2 rounded-md text-sm font-medium transition ${
                isActive
                  ? "bg-[#F7941D] text-white shadow"
                  : "text-gray-300 hover:text-white hover:bg-white/10"
              }`}
            >
              <IconComponent className="w-5 h-5 flex-shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Profile / Logout */}
      <div className="p-4 border-t border-white/10">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-300 hover:text-red-400 hover:bg-white/5 rounded-md transition"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          <span>Keluar</span>
        </button>
      </div>
    </aside>
  );
}
