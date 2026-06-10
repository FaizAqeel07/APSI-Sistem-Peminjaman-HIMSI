"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Lock, Eye, EyeOff, User, Smartphone, Building, Key } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { setCookie } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [nimNip, setNimNip] = useState("");
  const [noHp, setNoHp] = useState("");
  const [role, setRole] = useState("anggota"); // 'anggota' or 'admin'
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
          .select("role")
          .eq("id", data.session.user.id)
          .single();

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
            .select("role")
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

  // Register user
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !fullName || !nimNip || !noHp) {
      toast.error("Semua kolom registrasi wajib diisi");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: role,
            nim_nip: nimNip,
            no_hp: noHp,
          },
        },
      });

      if (error) throw error;

      if (data.user) {
        toast.success("Registrasi berhasil! Silakan masuk dengan akun Anda.");
        setIsSignUp(false);
        setPassword("");
      }
    } catch (err: any) {
      toast.error(err.message || "Gagal registrasi. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  // SSO Login Simulation
  const handleSSOLogin = async () => {
    toast.info("Simulasi masuk via SSO UIN...");
    // Direct log in with seeded admin/member accounts
    const targetEmail = role === "admin" 
      ? (process.env.NEXT_PUBLIC_ADMIN_EMAIL || "") 
      : (process.env.NEXT_PUBLIC_MEMBER_EMAIL || "");
    const targetPassword = process.env.NEXT_PUBLIC_DEMO_PASSWORD || "";

    if (!targetEmail || !targetPassword) {
      toast.error("Gagal Masuk: Kredensial demo belum dikonfigurasi di .env.local");
      return;
    }
    
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: targetEmail,
        password: targetPassword,
      });

      if (error) {
        // If account does not exist, attempt to sign up first
        toast.info("Mempersiapkan akun simulasi di database...");
        const signUpRes = await supabase.auth.signUp({
          email: targetEmail,
          password: targetPassword,
          options: {
            data: {
              full_name: role === "admin" ? "Admin Sarpras" : "Budi Santoso",
              role: role,
              nim_nip: role === "admin" ? "1989011202301" : "12409031030001",
              no_hp: role === "admin" ? "081122334455" : "085566778899",
            }
          }
        });
        
        if (signUpRes.error) throw signUpRes.error;
        
        // Re-login
        const retryLogin = await supabase.auth.signInWithPassword({
          email: targetEmail,
          password: targetPassword,
        });
        
        if (retryLogin.error) throw retryLogin.error;
        
        let { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", retryLogin.data.session?.user.id)
          .single();

        if (profileError || !profile) {
          // Create profile if missing
          const { data: newProfile } = await supabase
            .from("profiles")
            .insert({
              id: retryLogin.data.session?.user.id,
              full_name: role === "admin" ? "Admin Sarpras" : "Budi Santoso",
              email: targetEmail,
              role: role,
              nim_nip: role === "admin" ? "1989011202301" : "12409031030001",
              no_hp: role === "admin" ? "081122334455" : "085566778899",
              status_akun: "aktif",
            })
            .select("role")
            .single();
          profile = newProfile;
        }

        setCookie("sb-token", retryLogin.data.session?.access_token || "", 1);
        setCookie("sb-role", profile?.role || role, 1);
        
        toast.success(`[SSO] Berhasil masuk sebagai ${role === "admin" ? "Admin" : "Anggota"}`);
        router.replace(role === "admin" ? "/admin/dashboard" : "/dashboard");
      } else {
        let { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.session?.user.id)
          .single();

        if (profileError || !profile) {
          // Create profile if missing
          const { data: newProfile } = await supabase
            .from("profiles")
            .insert({
              id: data.session?.user.id,
              full_name: role === "admin" ? "Admin Sarpras" : "Budi Santoso",
              email: targetEmail,
              role: role,
              nim_nip: role === "admin" ? "1989011202301" : "12409031030001",
              no_hp: role === "admin" ? "081122334455" : "085566778899",
              status_akun: "aktif",
            })
            .select("role")
            .single();
          profile = newProfile;
        }

        setCookie("sb-token", data.session?.access_token || "", 1);
        setCookie("sb-role", profile?.role || role, 1);
        
        toast.success(`[SSO] Berhasil masuk sebagai ${role === "admin" ? "Admin" : "Anggota"}`);
        router.replace(role === "admin" ? "/admin/dashboard" : "/dashboard");
      }
    } catch (err: any) {
      toast.error("SSO Simulation error: " + err.message);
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
            {isSignUp
              ? "Silakan buat akun baru untuk mulai meminjam aset organisasi."
              : "Silakan masuk untuk melanjutkan ke dashboard pengelolaan."}
          </p>

          {/* Form Card */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 shadow-sm">
            {!isSignUp ? (
              // SIGN IN FORM
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                    Email SSO UIN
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
                        toast.info("Gunakan tombol SSO untuk login bypass.");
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
            ) : (
              // SIGN UP FORM
              <form onSubmit={handleSignUp} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Budi Santoso"
                      className="w-full border border-[#CBD5E1] rounded bg-white pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                    Email Kampus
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

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                      NIM / NIP
                    </label>
                    <div className="relative">
                      <Key className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                      <input
                        type="text"
                        value={nimNip}
                        onChange={(e) => setNimNip(e.target.value)}
                        placeholder="1240903103..."
                        className="w-full border border-[#CBD5E1] rounded bg-white pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] transition"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                      No Handphone
                    </label>
                    <div className="relative">
                      <Smartphone className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                      <input
                        type="text"
                        value={noHp}
                        onChange={(e) => setNoHp(e.target.value)}
                        placeholder="081234567..."
                        className="w-full border border-[#CBD5E1] rounded bg-white pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] transition"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                    Role (Untuk Pilihan Demo)
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] transition"
                  >
                    <option value="anggota">Anggota (Mahasiswa)</option>
                    <option value="admin">Admin (Pengelola)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#0F265C] mb-1 font-body">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full border border-[#CBD5E1] rounded bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#3E5C9A] focus:border-[#3E5C9A] transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#F7941D] text-white hover:bg-[#e0830f] font-semibold py-3 rounded text-sm transition shadow-md disabled:opacity-50"
                >
                  {loading ? "Mendaftar..." : "Sign Up →"}
                </button>
              </form>
            )}

            {/* Divider */}
            <div className="relative my-6 text-center">
              <span className="absolute inset-x-0 top-1/2 border-t border-[#E2E8F0]"></span>
              <span className="relative bg-white px-3 text-xs text-gray-400 uppercase font-semibold font-body tracking-wider">
                Atau masuk dengan
              </span>
            </div>

            {/* SSO Google / Quick login simulation */}
            <div className="space-y-3">
              <div className="flex gap-2">
                <label className="text-xs font-semibold text-gray-500 flex items-center gap-1">
                  Pilih Role SSO:
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="border border-[#CBD5E1] rounded text-xs px-2 py-0.5 bg-gray-50"
                >
                  <option value="anggota">Simulasi Anggota (Budi)</option>
                  <option value="admin">Simulasi Admin (Admin Sarpras)</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleSSOLogin}
                disabled={loading}
                className="w-full border border-[#0F265C] text-[#0F265C] bg-white hover:bg-slate-50 font-semibold py-2.5 rounded text-sm flex items-center justify-center gap-2 transition"
              >
                {/* Standard Google Workspace Icon SVG */}
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.53-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-8.7c0-.47-.02-.94-.09-1.47z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16c-3.11 0-5.74-2.11-6.68-4.96H1.21v3.15C3.18 21.88 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.32 14.24A7.16 7.16 0 0 1 4.9 12c0-.79.13-1.57.38-2.31V6.54H1.21A11.94 11.94 0 0 0 0 12c0 1.92.45 3.74 1.21 5.46l4.11-3.22z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0C7.31 0 3.18 2.12 1.21 5.46l4.11 3.22c.94-2.85 3.57-4.93 6.68-4.93z"
                  />
                </svg>
                <span>SSO Google Workspace</span>
              </button>
            </div>

            {/* Toggle Sign Up / Sign In */}
            <p className="text-center text-xs text-gray-500 mt-6">
              {isSignUp ? "Sudah memiliki akun?" : "Belum memiliki akun?"}{" "}
              <button
                type="button"
                onClick={() => setIsSignUp(!isSignUp)}
                className="text-[#F7941D] font-bold hover:underline"
              >
                {isSignUp ? "Masuk Sekarang" : "Daftar Akun Baru"}
              </button>
            </p>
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
