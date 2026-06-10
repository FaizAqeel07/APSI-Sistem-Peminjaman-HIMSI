import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const token = request.cookies.get("sb-token")?.value;
  const role = request.cookies.get("sb-role")?.value;
  const { pathname } = request.nextUrl;

  const isMemberRoute =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/katalog") ||
    pathname.startsWith("/riwayat") ||
    pathname.startsWith("/pembayaran") ||
    pathname.startsWith("/pengembalian");

  const isAdminRoute = pathname.startsWith("/admin");

  // If user is accessing protected routes and is not logged in
  if (isMemberRoute || isAdminRoute) {
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  // If user is accessing admin routes but role is not admin
  if (isAdminRoute) {
    if (role !== "admin") {
      const dashboardUrl = new URL("/dashboard", request.url);
      return NextResponse.redirect(dashboardUrl);
    }
  }

  // If user is logged in and tries to access login page
  if (pathname === "/login" && token) {
    const redirectUrl =
      role === "admin"
        ? new URL("/admin/dashboard", request.url)
        : new URL("/dashboard", request.url);
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/katalog/:path*",
    "/riwayat/:path*",
    "/pembayaran/:path*",
    "/pengembalian/:path*",
    "/admin/:path*",
    "/login",
  ],
};
