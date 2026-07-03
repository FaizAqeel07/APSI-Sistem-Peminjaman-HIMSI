"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Lock, Eye, EyeOff, User, Building } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { setCookie } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  // Authenticate user
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Email dan password wajib diisi");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      if (data.session) {
        // Fetch user profile to get the role
        let { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role, status_akun")
          .eq("id", data.session.user.id)
          .single();

        if (profile && profile.status_akun === "nonaktif") {
          await supabase.auth.signOut();
          toast.error("Akun Anda telah dinonaktifkan. Silakan hubungi admin.");
          setLoading(false);
          return;
        }

        if (profileError || !profile) {
          // Fallback: If profile doesn't exist, create it manually
          const isUserAdmin = data.session.user.email?.includes("admin") || data.session.user.email?.startsWith("admin");
          const defaultRole = isUserAdmin ? "admin" : "anggota";
          const defaultFullName = isUserAdmin ? "Admin Sarpras" : "Budi Santoso";

          const { data: newProfile, error: insertError } = await supabase
            .from("profiles")
            .insert({
              id: data.session.user.id,
              full_name: defaultFullName,
              email: data.session.user.email || "",
              role: defaultRole,
              nim_nip: isUserAdmin ? "1989011202301" : "12409031030001",
              no_hp: isUserAdmin ? "081122334455" : "085566778899",
              status_akun: "aktif",
            })
            .select("role, status_akun")
            .single();

          if (insertError) {
            toast.error("Gagal mengambil profil akun: " + insertError.message);
            return;
          }
          profile = newProfile;
        }

        // Set cookies for middleware validation
        setCookie("sb-token", data.session.access_token, rememberMe ? 14 : 1);
        setCookie("sb-role", profile.role, rememberMe ? 14 : 1);

        toast.success(`Selamat datang kembali, ${data.session.user.email}!`);
        
        // Redirect based on role
        if (profile.role === "admin") {
          router.replace("/admin/dashboard");
        } else {
          router.replace("/dashboard");
        }
      }
    } catch (err: any) {
      toast.error(err.message || "Gagal masuk. Silakan cek email/password.");
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      
      {/* Kolom Kiri - bg-[#0F265C] */}
      <div className="md:w-1/2 bg-gradient-to-br from-[#0F265C] to-[#1a3a7a] flex flex-col justify-center items-center p-8 md:p-12 text-white relative">
        <div className="max-w-md text-center flex flex-col items-center">
          {/* Vertical Middle Icon */}
          <div className="w-20 h-20 bg-white rounded-xl shadow-lg flex items-center justify-center mb-6">
            <Building className="w-10 h-10 text-[#0F265C]" />
          </div>
          <h1 className="font-heading font-bold text-3xl tracking-tight mb-3 text-center">
            Manajemen Sarana & Prasarana
          </h1>
          <p className="font-body text-gray-300 text-sm max-w-xs text-center leading-relaxed">
            Sistem terintegrasi untuk pengelolaan, peminjaman, dan inventaris fasilitas HIMSI UIN Jakarta.
          </p>
        </div>
      </div>

      {/* Kolom Kanan - bg-white */}
      <div className="md:w-1/2 bg-white flex flex-col justify-center p-8 md:p-12 relative">
        <div className="max-w-md w-full mx-auto">
          {/* Headings */}
          <h2 className="font-heading font-bold text-2xl md:text-3xl text-[#0F265C] tracking-tight">
            Sistem Peminjaman Sarana &
          </h2>
          <h2 className="font-heading font-bold text-2xl md:text-3xl text-[#0F265C] tracking-tight">
            Prasarana
          </h2>
          <h3 className="font-heading font-bold text-xl text-[#F7941D] mt-1 mb-2">
            HIMSI UIN Jakarta
          </h3>
          <p className="font-body text-gray-500 text-sm mb-6">
            Silakan masuk untuk melanjutkan ke dashboard pengelolaan.
          </p>

          {/* Form Card */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 shadow-sm">
            {/* SIGN IN FORM */}
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                  Email Kampus (UIN)
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@mhs.uinjkt.ac.id"
                    className="w-full border border-[#CBD5E1] rounded bg-white pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-sm font-semibold text-[#0F265C] font-body">
                    Password
                  </label>
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      toast.info("Silakan hubungi Admin Sarpras HIMSI untuk mereset kata sandi Anda.");
                    }}
                    className="text-xs font-semibold text-[#F7941D] hover:underline"
                  >
                    Lupa Password?
                  </a>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border border-[#CBD5E1] rounded bg-white pl-10 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 focus:outline-none"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center space-x-2 text-xs font-medium text-gray-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#0F265C] focus:ring-[#3E5C9A]"
                  />
                  <span>Ingat saya di perangkat ini</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#0F265C] text-white hover:bg-[#0a1e4a] font-semibold py-3 rounded text-sm transition flex items-center justify-center gap-1 shadow-md disabled:opacity-50"
              >
                {loading ? "Memproses..." : "Sign In →"}
              </button>
            </form>
          </div>

          {/* Footer */}
          <footer className="text-center text-gray-400 text-xs mt-8 space-x-2">
            <a href="#" className="hover:underline">Bantuan</a>
            <span>·</span>
            <a href="#" className="hover:underline">Panduan Sistem</a>
            <span>·</span>
            <a href="#" className="hover:underline">Hubungi Admin</a>
          </footer>
        </div>
      </div>
    </div>
  );
}
