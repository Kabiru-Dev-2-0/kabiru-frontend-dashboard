"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import Sidebar from "@/components/layout/Sidebar";
import TopBar from "@/components/layout/TopBar";
import { AuthProvider, useAuth } from "@/hooks/useAuth";

function DashboardShellInner({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const pathname = usePathname();
  const isStudioFullscreen = pathname.startsWith("/modules/studio/");

  return (
    <div className="min-h-screen bg-[#F0F1F3]/40">
      {!isStudioFullscreen && <Sidebar onLogout={logout} role={user?.role} />}

      <div className={isStudioFullscreen ? "min-h-screen pt-[72px]" : "ml-[306px] min-h-screen pt-[72px]"}>
        <div
          className={
            isStudioFullscreen
              ? "fixed left-0 right-0 top-0 z-40"
              : "fixed left-[306px] right-0 top-0 z-40"
          }
        >
          <TopBar name={user?.fullName ?? "Memuat Sesi..."} role={user?.role ?? "teacher"} />
        </div>

        <main
          className={
            isStudioFullscreen
              ? "h-full overflow-y-auto px-6 py-5"
              : "h-full overflow-y-auto p-10"
          }
        >
          {isLoading && (
            <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-[#E8E8E8] bg-white px-4 py-3 text-xs text-[#606876]">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#E9F2F9] border-t-[#277BC0]" />
              <span>Memverifikasi sesi Dashboard Kabiru ke BFF Proxy...</span>
            </div>
          )}

          {user?.isSimulated && !isStudioFullscreen && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#277BC0]/30 bg-[#E9F2F9] px-4 py-3 text-xs text-[#1C5788]">
              <div className="flex items-center gap-2.5">
                <ShieldAlert size={18} className="shrink-0 text-[#277BC0]" aria-hidden="true" />
                <span>
                  <strong>Sesi Dev Actor ({user.role.toUpperCase()}):</strong> Terhubung ke API Gateway (
                  <code>localhost:3000/v1</code>) menggunakan header <code>x-dev-role: {user.role}</code>.
                </span>
              </div>
              <button
                type="button"
                onClick={logout}
                className="cursor-pointer rounded-md border border-[#277BC0]/40 bg-white px-2.5 py-1 font-semibold text-[#1C5788] transition-colors hover:bg-[#D5E8F7]"
              >
                Ganti Akun
              </button>
            </div>
          )}

          <React.Suspense fallback={<div className="min-h-[240px]" />}>
            {children}
          </React.Suspense>
        </main>
      </div>
    </div>
  );
}

export default function DashboardShell({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: import("@/types/auth").DashboardSessionUser | null;
}) {
  return (
    <AuthProvider requireAuth={true} initialUser={initialUser}>
      <DashboardShellInner>{children}</DashboardShellInner>
    </AuthProvider>
  );
}
