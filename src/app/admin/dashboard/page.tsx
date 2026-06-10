"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Package, CalendarClock, AlertCircle, Wallet, ArrowRight, Eye, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Asset, LoanRequest, Payment } from "@/types";
import { StatusChip } from "@/components/StatusChip";
import { formatDateIndo, formatRupiah } from "@/lib/utils";
import { toast } from "sonner";

export default function AdminDashboard() {
  const router = useRouter();
  
  // Stats
  const [totalAssets, setTotalAssets] = useState(0);
  const [activeLoans, setActiveLoans] = useState(0);
  const [pendingLoans, setPendingLoans] = useState(0);
  const [pendingPayments, setPendingPayments] = useState(0);

  // Lists
  const [recentRequests, setRecentRequests] = useState<LoanRequest[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [monthlyEarnings, setMonthlyEarnings] = useState(0);
  
  const [loading, setLoading] = useState(true);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Total Assets count
      const { count: assetsCount, error: assetsErr } = await supabase
        .from("assets")
        .select("*", { count: "exact", head: true });
      if (assetsErr) throw assetsErr;
      setTotalAssets(assetsCount || 0);

      // 2. Fetch Active Loans count (status in dipinjam, siap_serah, aktif)
      const { count: activeCount, error: activeErr } = await supabase
        .from("loan_requests")
        .select("*", { count: "exact", head: true })
        .in("status", ["dipinjam", "siap_serah", "aktif"]);
      if (activeErr) throw activeErr;
      setActiveLoans(activeCount || 0);

      // 3. Fetch Pending Loans count (status = menunggu)
      const { count: pendingCount, error: pendingErr } = await supabase
        .from("loan_requests")
        .select("*", { count: "exact", head: true })
        .eq("status", "menunggu");
      if (pendingErr) throw pendingErr;
      setPendingLoans(pendingCount || 0);

      // 4. Fetch Pending Payments count (payments status = menunggu)
      const { count: paymentsCount, error: paymentsErr } = await supabase
        .from("payments")
        .select("*", { count: "exact", head: true })
        .eq("status", "menunggu");
      if (paymentsErr) throw paymentsErr;
      setPendingPayments(paymentsCount || 0);

      // 5. Fetch Recent Activities (top 5 loan requests)
      const { data: recentData, error: recentErr } = await supabase
        .from("loan_requests")
        .select(`
          *,
          profiles (
            full_name
          ),
          assets (
            nama_aset
          )
        `)
        .order("created_at", { ascending: false })
        .limit(5);
      if (recentErr) throw recentErr;
      if (recentData) setRecentRequests(recentData);

      // 6. Quick Stats - Assets by category
      const { data: catData, error: catErr } = await supabase
        .from("assets")
        .select("kategori");
      if (catErr) throw catErr;
      if (catData) {
        const counts: Record<string, number> = {};
        catData.forEach((item) => {
          counts[item.kategori] = (counts[item.kategori] || 0) + 1;
        });
        setCategoryCounts(counts);
      }

      // 7. Quick Stats - Total earnings this month (sum of payments where status is terkonfirmasi)
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const { data: earningsData, error: earningsErr } = await supabase
        .from("payments")
        .select("nominal")
        .eq("status", "terkonfirmasi")
        .gte("tgl_konfirmasi", startOfMonth.toISOString());
      
      if (earningsErr) throw earningsErr;
      if (earningsData) {
        const total = earningsData.reduce((sum, item) => sum + Number(item.nominal), 0);
        setMonthlyEarnings(total);
      }

    } catch (err: any) {
      toast.error("Gagal memuat data admin dashboard: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();

    // Setup realtime subscriptions to refresh dashboard stats automatically
    const requestSub = supabase
      .channel("admin-db-requests")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "loan_requests" },
        () => {
          loadDashboardData();
        }
      )
      .subscribe();

    const paymentSub = supabase
      .channel("admin-db-payments")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payments" },
        () => {
          loadDashboardData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(requestSub);
      supabase.removeChannel(paymentSub);
    };
  }, []);

  return (
    <div className="space-y-8">
      {/* Welcome Title */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="heading-h2 text-[#0F265C]">Dashboard Ringkasan</h1>
          <p className="font-body text-gray-500 text-sm mt-0.5">
            Ikhtisar aktivitas peminjaman sarana & prasarana HIMSI UIN Jakarta.
          </p>
        </div>
        <button
          onClick={loadDashboardData}
          className="p-2 bg-white border border-[#E2E8F0] text-[#0F265C] hover:bg-[#F1F5F9] rounded-lg transition hover:shadow-sm flex items-center gap-1.5 text-xs font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Segarkan Data</span>
        </button>
      </div>

      {/* Stats Grid (4 kolom) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
        
        {/* KPI 1: Total Aset */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-[#0F265C]">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <p className="text-gray-400 text-xs font-semibold font-body uppercase tracking-wider">
              Total Aset
            </p>
            <p className="text-2xl font-bold text-[#0F265C] mt-0.5">
              {loading ? "..." : totalAssets}
            </p>
          </div>
        </div>

        {/* KPI 2: Peminjaman Aktif */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100/50 flex items-center justify-center text-[#3E5C9A]">
            <CalendarClock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-gray-400 text-xs font-semibold font-body uppercase tracking-wider">
              Peminjaman Aktif
            </p>
            <p className="text-2xl font-bold text-[#0F265C] mt-0.5">
              {loading ? "..." : activeLoans}
            </p>
          </div>
        </div>

        {/* KPI 3: Permohonan Pending */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm flex items-center gap-4 relative">
          <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-100/50 flex items-center justify-center text-[#F7941D]">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-gray-400 text-xs font-semibold font-body uppercase tracking-wider">
              Permohonan Pending
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="text-2xl font-bold text-[#0F265C]">
                {loading ? "..." : pendingLoans}
              </p>
              {!loading && pendingLoans > 0 && (
                <span className="inline-flex items-center justify-center w-5 h-5 text-[10px] font-bold text-white bg-red-500 rounded-full animate-bounce">
                  {pendingLoans}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 4: Pembayaran Pending */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-100/50 flex items-center justify-center text-emerald-600">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-gray-400 text-xs font-semibold font-body uppercase tracking-wider">
              Pembayaran Pending
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="text-2xl font-bold text-[#0F265C]">
                {loading ? "..." : pendingPayments}
              </p>
              {!loading && pendingPayments > 0 && (
                <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold text-white bg-orange-500 rounded-full">
                  {pendingPayments}
                </span>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* Main Grid: Recent activities & Quick stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left column: Recent Activity Table (2/3 width / span 2) */}
        <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex justify-between items-center">
            <h3 className="font-heading font-semibold text-[#0F265C] text-sm uppercase tracking-wider">
              Permohonan Terbaru
            </h3>
            <button
              onClick={() => router.push("/admin/permohonan")}
              className="text-xs font-semibold text-[#F7941D] hover:text-[#e0830f] flex items-center gap-0.5"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[#0F265C] font-semibold text-xs tracking-wide">
                  <th className="px-6 py-3 font-label-header">No Permohonan</th>
                  <th className="px-6 py-3 font-label-header">Pemohon</th>
                  <th className="px-6 py-3 font-label-header">Aset</th>
                  <th className="px-6 py-3 font-label-header">Tanggal Pinjam</th>
                  <th className="px-6 py-3 font-label-header">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {loading ? (
                  [1, 2, 3].map((n) => (
                    <tr key={n} className="animate-pulse">
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-20"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-28"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-32"></div></td>
                      <td className="px-6 py-4"><div className="h-4 bg-gray-100 rounded w-24"></div></td>
                      <td className="px-6 py-4"><div className="h-6 bg-gray-100 rounded w-16"></div></td>
                    </tr>
                  ))
                ) : recentRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-gray-400 text-xs">
                      Belum ada permohonan peminjaman masuk.
                    </td>
                  </tr>
                ) : (
                  recentRequests.map((loan) => (
                    <tr key={loan.id} className="hover:bg-[#F1F5F9] transition">
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-gray-700">
                        {loan.request_code}
                      </td>
                      <td className="px-6 py-4 text-gray-700 font-medium">
                        {(loan as any).profiles?.full_name || "Anggota"}
                      </td>
                      <td className="px-6 py-4 text-gray-700 font-medium">
                        {(loan as any).assets?.nama_aset}
                      </td>
                      <td className="px-6 py-4 text-gray-500 text-xs">
                        {formatDateIndo(loan.tgl_pinjam)}
                      </td>
                      <td className="px-6 py-4">
                        <StatusChip status={loan.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right column: Quick Stats (1/3 width) */}
        <div className="space-y-6">
          
          {/* Quick Stats: Earnings Card */}
          <div className="bg-gradient-to-br from-[#0F265C] to-[#1a3a7a] text-white rounded-lg p-6 shadow-md">
            <h4 className="font-heading font-semibold text-gray-300 text-xs uppercase tracking-wider mb-2">
              Pendapatan Bulan Ini
            </h4>
            <p className="text-3xl font-bold font-heading">
              {loading ? "Rp ..." : formatRupiah(monthlyEarnings)}
            </p>
            <p className="text-[10px] text-gray-400 mt-2">
              * Diambil dari total nominal pembayaran yang dikonfirmasi dalam bulan berjalan.
            </p>
          </div>

          {/* Quick Stats: Aset per kategori */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 shadow-sm">
            <h4 className="font-heading font-semibold text-[#0F265C] text-sm uppercase tracking-wider mb-4 pb-2 border-b border-gray-50">
              Aset Per Kategori
            </h4>
            
            <div className="space-y-3">
              {["Elektronik", "Fasilitas", "Digital", "Akun", "Perlengkapan"].map((cat) => {
                const count = categoryCounts[cat] || 0;
                return (
                  <div key={cat} className="flex justify-between items-center text-xs">
                    <span className="text-gray-500 font-medium">{cat}</span>
                    <span className="font-bold text-[#0F265C] bg-slate-50 border border-slate-100 px-2.5 py-0.5 rounded-full">
                      {count} Aset
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
