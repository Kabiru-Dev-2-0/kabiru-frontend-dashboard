"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock, Mail, ShieldCheck, Users } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InputField } from "@/components/ui/InputField";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatZodError } from "@/lib/validation";
import { LoginFormSchema, type AuthorRole, type DashboardSessionUser } from "@/types/auth";

/**
 * Mencegah Open Redirect (OWASP): hanya izinkan path internal yang dimulai '/' tunggal.
 */
function sanitizeRedirectPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/login")) {
    return "/dashboard";
  }
  return raw;
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = sanitizeRedirectPath(searchParams.get("redirect"));
  const reason = searchParams.get("reason");

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(
    reason === "session_expired"
      ? "Sesi 7 hari Anda telah berakhir. Silakan login kembali untuk melanjutkan pekerjaan."
      : null,
  );
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");

  // Jika sudah punya session cookie aktif (< 7 hari), langsung masuk ke dashboard
  React.useEffect(() => {
    let mounted = true;
    apiFetch<{ user: DashboardSessionUser }>("/api/auth/session", {
      method: "GET",
      skipUnauthorizedRedirect: true,
    })
      .then((res) => {
        if (mounted && res.data?.user) {
          router.replace(redirectTarget);
        }
      })
      .catch(() => {
        // Belum login atau sesi sudah kedaluwarsa — tetap di /login
      });

    return () => {
      mounted = false;
    };
  }, [router, redirectTarget]);

  const clearErrors = () => {
    setFormError(null);
    setFieldErrors({});
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErrors();

    const parsed = LoginFormSchema.safeParse({ email: loginEmail, password: loginPassword });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of formatZodError(parsed.error)) {
        if (!nextErrors[issue.field]) nextErrors[issue.field] = issue.reason;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch<{ user: DashboardSessionUser }>("/api/auth/login", {
        method: "POST",
        body: parsed.data,
        skipUnauthorizedRedirect: true,
      });
      router.replace(redirectTarget);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
        if (error.details) {
          const nextErrors: Record<string, string> = {};
          for (const d of error.details) {
            nextErrors[d.field] = d.reason;
          }
          setFieldErrors(nextErrors);
        }
      } else {
        setFormError("Terjadi kesalahan saat menghubungi server autentikasi.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: AuthorRole) => {
    clearErrors();
    setIsSubmitting(true);
    try {
      await apiFetch<{ user: DashboardSessionUser }>("/api/auth/login", {
        method: "POST",
        body: { mode: "demo", role },
        skipUnauthorizedRedirect: true,
      });
      router.replace(redirectTarget);
    } catch {
      setFormError("Gagal mengaktifkan Mode Simulasi Dev Actor.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAFCFF] px-4 py-10">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <img src="/icons/logo.svg" alt="Kabiru Dashboard" className="h-[44px] w-[148px] object-contain" />
          <h1 className="text-xl font-bold tracking-tight text-[#11181C]">Masuk ke Dashboard</h1>
          <p className="text-xs text-[#606876]">Gunakan akun Guru, Developer, atau Admin yang telah terdaftar</p>
        </div>

        <Card padding={28} className="border-[#E8E8E8] bg-white shadow-xs">
          <div className="space-y-4">
            {formError && <Alert variant="fail" title="Autentikasi Gagal" description={formError} dismissible={false} />}

            <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
              <InputField
                label="Email Akun"
                requiredMark
                type="email"
                placeholder="nama@kabiru.id"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                state={fieldErrors.email ? "error" : "default"}
                errorMessage={fieldErrors.email}
                icon={<Mail size={16} />}
                iconPosition="left"
                fullWidth
                autoComplete="email"
              />

              <InputField
                label="Password"
                requiredMark
                type="password"
                placeholder="Masukkan password akun Anda"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                state={fieldErrors.password ? "error" : "default"}
                errorMessage={fieldErrors.password}
                icon={<Lock size={16} />}
                iconPosition="left"
                fullWidth
                autoComplete="current-password"
              />

              <div className="pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  disabled={isSubmitting}
                  rightIcon={<ArrowRight size={16} />}
                >
                  {isSubmitting ? "Memproses Autentikasi..." : "Masuk ke Dashboard"}
                </Button>
              </div>

              {/* Informasi Kebijakan Pembuatan Akun oleh Admin */}
              <div className="flex items-start gap-2 rounded-lg border border-[#E8E8E8] bg-[#FAFCFF] px-3 py-2.5 text-[11px] leading-relaxed text-[#606876]">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#277BC0]" aria-hidden="true" />
                <span>
                  Pendaftaran mandiri dinonaktifkan. Akun <strong>Guru</strong> dan <strong>Developer</strong> dibuatkan
                  melalui persetujuan <strong>Admin LMS</strong>.
                </span>
              </div>

              {/* Quick-Fill Akun Seed Backend (password123) */}
              <div className="rounded-lg border border-[#E8E8E8] bg-[#FAFCFF] p-3">
                <p className="mb-2 text-[11px] font-semibold text-[#606876]">
                  Isi Cepat Akun Seed Backend (<code>password123</code>):
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: "Guru", email: "guru@kabiru.id" },
                    { label: "Developer", email: "dev@kabiru.id" },
                    { label: "Admin", email: "admin@kabiru.id" },
                  ].map((seed) => (
                    <button
                      key={seed.email}
                      type="button"
                      onClick={() => {
                        clearErrors();
                        setLoginEmail(seed.email);
                        setLoginPassword("password123");
                      }}
                      className="cursor-pointer rounded-md border border-[#D1D3D8] bg-white px-2 py-1 text-[11px] font-semibold text-[#277BC0] transition-colors hover:border-[#277BC0] hover:bg-[#E9F2F9]"
                    >
                      {seed.label}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          </div>

          {/* Footer Sesi Dev Actor */}
          <div className="mt-6 border-t border-[#E8E8E8] pt-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3A3F48]">
                <Users size={14} className="text-[#277BC0]" aria-hidden="true" />
                <span>Simulasi Role Cepat (Dev Actor)</span>
              </div>
              <span className="text-[11px] text-[#606876]">Sesi aktif 7 hari</span>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <Button variant="primary-outline" fullWidth disabled={isSubmitting} onClick={() => handleDemoLogin("teacher")}>
                Guru
              </Button>
              <Button variant="accent-outline" fullWidth disabled={isSubmitting} onClick={() => handleDemoLogin("developer")}>
                Developer
              </Button>
              <Button variant="success-outline" fullWidth disabled={isSubmitting} onClick={() => handleDemoLogin("admin")}>
                Admin
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAFCFF] p-6">
          <p className="text-sm font-medium text-[#606876]">Memuat halaman login Kabiru Dashboard...</p>
        </div>
      }
    >
      <LoginPageContent />
    </React.Suspense>
  );
}
