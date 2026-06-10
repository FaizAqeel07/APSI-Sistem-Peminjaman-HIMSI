"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { AdminSidebar } from "@/components/AdminSidebar";
import { AdminTopbar } from "@/components/AdminTopbar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function checkAdmin() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!isMounted) return;

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (!isMounted) return;

      if (error || !profile || profile.role !== "admin") {
        router.replace("/dashboard");
        return;
      }

      setChecking(false);
    }

    checkAdmin();

    return () => {
      isMounted = false;
    };
  }, [router]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-slate-200 border-t-[#0F265C] rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-[#0F265C] font-semibold text-sm font-heading">Memverifikasi hak akses admin...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex">
      {/* Sidebar - fixed width 60 (240px) */}
      <AdminSidebar />
      
      {/* Main Content Area */}
      <div className="flex-1 pl-60 flex flex-col min-h-screen">
        {/* Topbar */}
        <AdminTopbar />
        
        {/* Main Content Container */}
        <main className="flex-1 p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
