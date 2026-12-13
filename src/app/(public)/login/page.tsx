"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InputField } from "@/components/ui/InputField";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatZodError } from "@/lib/validation";
import { LoginFormSchema, type DashboardSessionUser } from "@/types/auth";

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
  const [showPassword, setShowPassword] = React.useState(false);

  // State untuk Login 2-Tahap MFA
  const [mfaChallenge, setMfaChallenge] = React.useState<{ mfaToken: string; email: string } | null>(null);
  const [mfaCode, setMfaCode] = React.useState("");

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
      const res = await apiFetch<
        | { user: DashboardSessionUser }
        | { mfaRequired: true; mfaToken: string; expiresIn: number }
      >("/api/auth/login", {
        method: "POST",
        body: parsed.data,
        skipUnauthorizedRedirect: true,
      });

      if (res.data && "mfaRequired" in res.data && res.data.mfaRequired && res.data.mfaToken) {
        setMfaChallenge({ mfaToken: res.data.mfaToken, email: parsed.data.email });
        setMfaCode("");
        return;
      }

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

  const handleMfaVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge) return;
    clearErrors();

    const cleaned = mfaCode.replace(/\D/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      setFieldErrors({ code: "Masukkan tepat 6 digit kode dari aplikasi Authenticator Anda." });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch<{ user: DashboardSessionUser }>("/api/auth/mfa/verify", {
        method: "POST",
        body: {
          mfaToken: mfaChallenge.mfaToken,
          code: cleaned,
          email: mfaChallenge.email,
        },
        skipUnauthorizedRedirect: true,
      });
      router.replace(redirectTarget);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
      } else {
        setFormError("Gagal memverifikasi kode OTP. Silakan coba lagi.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAFCFF] px-4 py-10">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <img src="/icons/logo.svg" alt="Kabiru Dashboard" className="-mb-2 h-[80px] w-auto object-contain" />
          <h1 className="text-xl font-bold tracking-tight text-[#11181C]">Masuk ke Dashboard</h1>
          <p className="text-xs text-[#606876]">Gunakan akun Guru, Developer, atau Admin yang telah terdaftar</p>
        </div>

        <Card padding={28} className="border-[#E8E8E8] bg-white shadow-xs">
          <div className="space-y-4">
            {formError && <Alert variant="fail" title="Autentikasi Gagal" description={formError} dismissible={false} />}

            {mfaChallenge ? (
              <form onSubmit={handleMfaVerifySubmit} className="space-y-4" noValidate>
                <div className="flex items-start gap-3 rounded-xl border border-[#277BC0]/25 bg-[#E9F2F9]/70 p-3.5 text-xs text-[#1C5788]">
                  <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#277BC0]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#11181C]">Verifikasi 2-Langkah (MFA)</p>
                    <p className="mt-0.5 leading-relaxed">
                      Masukkan 6 digit kode OTP dari aplikasi Authenticator untuk akun{" "}
                      <strong className="font-semibold">{mfaChallenge.email}</strong>.
                    </p>
                  </div>
                </div>

                <InputField
                  label="Kode Authenticator (6 Digit)"
                  requiredMark
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  state={fieldErrors.code ? "error" : "default"}
                  errorMessage={fieldErrors.code}
                  icon={<KeyRound size={16} />}
                  iconPosition="left"
                  fullWidth
                  autoComplete="one-time-code"
                  autoFocus
                />

                <div className="space-y-2 pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    disabled={isSubmitting || mfaCode.length !== 6}
                    rightIcon={<ArrowRight size={16} />}
                  >
                    {isSubmitting ? "Memverifikasi OTP..." : "Verifikasi & Masuk"}
                  </Button>

                  <Button
                    type="button"
                    variant="primary-outline"
                    fullWidth
                    disabled={isSubmitting}
                    leftIcon={<ArrowLeft size={15} />}
                    onClick={() => {
                      clearErrors();
                      setMfaChallenge(null);
                      setMfaCode("");
                    }}
                  >
                    Kembali ke Form Login
                  </Button>
                </div>
              </form>
            ) : (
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
                type={showPassword ? "text" : "password"}
                placeholder="Masukkan password akun Anda"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                state={fieldErrors.password ? "error" : "default"}
                errorMessage={fieldErrors.password}
                icon={<Lock size={16} />}
                iconPosition="left"
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    aria-pressed={showPassword}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#606876] transition-colors hover:bg-[#F0F1F3] hover:text-[#11181C] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#277BC0]"
                  >
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                }
                fullWidth
                autoComplete="current-password"
                spellCheck={false}
                autoCapitalize="none"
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
            </form>
            )}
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
