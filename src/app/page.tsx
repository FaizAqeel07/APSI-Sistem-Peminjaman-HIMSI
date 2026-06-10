"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getCookie } from "@/lib/utils";

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    async function checkAuth() {
      const { data: { session } } = await supabase.auth.getSession();
      const role = getCookie("sb-role");
      
      if (session) {
        if (role === "admin") {
          router.replace("/admin/dashboard");
        } else {
          router.replace("/dashboard");
        }
      } else {
        router.replace("/login");
      }
    }
    checkAuth();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
      <div className="text-center">
        {/* Simple elegant loading spinner */}
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#0F265C] rounded-full animate-spin mx-auto"></div>
        <p className="mt-4 text-[#0F265C] font-semibold text-sm">Memuat halaman...</p>
      </div>
    </div>
  );
}
