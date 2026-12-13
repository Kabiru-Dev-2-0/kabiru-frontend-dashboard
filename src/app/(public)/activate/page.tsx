"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InputField } from "@/components/ui/InputField";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatZodError } from "@/lib/validation";
import { ActivateAccountSchema } from "@/types/auth";

function ActivatePageContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [activatedEmail, setActivatedEmail] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = ActivateAccountSchema.safeParse({ token, password, confirmPassword });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of formatZodError(parsed.error)) {
        if (!nextErrors[issue.field]) nextErrors[issue.field] = issue.reason;
      }
      setFieldErrors(nextErrors);
      if (nextErrors.token) {
        setFormError(nextErrors.token);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiFetch<{ userId: string; email: string; activated: true }>("/api/auth/activate", {
        method: "POST",
        body: { token: parsed.data.token, password: parsed.data.password },
        skipUnauthorizedRedirect: true,
      });
      setActivatedEmail(res.data?.email ?? "akun Anda");
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
      } else {
        setFormError("Gagal mengaktifkan akun. Silakan coba lagi atau minta Admin mengirim ulang tautan.");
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
          <h1 className="text-xl font-bold tracking-tight text-[#11181C]">Aktivasi Akun Dashboard</h1>
          <p className="text-xs text-[#606876]">Buat kata sandi pribadi untuk mengaktifkan akun Kabiru Studio Anda</p>
        </div>

        <Card padding={28} className="border-[#E8E8E8] bg-white shadow-xs">
          {activatedEmail ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E6F8F2] text-[#008559]">
                <CheckCircle2 size={24} aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-[#11181C]">Akun Berhasil Diaktifkan</h2>
                <p className="text-xs leading-relaxed text-[#606876]">
                  Kata sandi untuk <strong className="text-[#11181C]">{activatedEmail}</strong> sudah tersimpan.
                  Anda sekarang dapat masuk ke Dashboard dan mengaktifkan MFA di menu Pengaturan.
                </p>
              </div>
              <Link href="/login" className="block no-underline">
                <Button type="button" variant="primary" fullWidth rightIcon={<ArrowRight size={16} />}>
                  Masuk ke Dashboard
                </Button>
              </Link>
            </div>
          ) : !token ? (
            <div className="space-y-4">
              <Alert
                variant="fail"
                title="Tautan Aktivasi Tidak Valid"
                description="Parameter token tidak ditemukan pada URL ini. Pastikan Anda membuka tautan lengkap dari Admin atau minta pengiriman ulang."
                dismissible={false}
              />
              <Link href="/login" className="block no-underline">
                <Button type="button" variant="primary-outline" fullWidth>
                  Kembali ke Halaman Login
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {formError && <Alert variant="fail" title="Aktivasi Gagal" description={formError} dismissible={false} />}

              <div className="flex items-start gap-2.5 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-3 text-xs text-[#606876]">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#277BC0]" aria-hidden="true" />
                <span>Tautan aktivasi hanya dapat digunakan satu kali dan berlaku selama 24 jam.</span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <InputField
                  label="Password Baru"
                  requiredMark
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimal 8 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  state={fieldErrors.password ? "error" : "default"}
                  errorMessage={fieldErrors.password}
                  icon={<Lock size={16} />}
                  iconPosition="left"
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#606876] hover:bg-[#F0F1F3] hover:text-[#11181C]"
                    >
                      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  }
                  fullWidth
                  autoComplete="new-password"
                />

                <InputField
                  label="Konfirmasi Password Baru"
                  requiredMark
                  type={showConfirm ? "text" : "password"}
                  placeholder="Ulangi password baru Anda"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  state={fieldErrors.confirmPassword ? "error" : "default"}
                  errorMessage={fieldErrors.confirmPassword}
                  icon={<Lock size={16} />}
                  iconPosition="left"
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={showConfirm ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#606876] hover:bg-[#F0F1F3] hover:text-[#11181C]"
                    >
                      {showConfirm ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  }
                  fullWidth
                  autoComplete="new-password"
                />

                <div className="pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    disabled={isSubmitting}
                    rightIcon={<ArrowRight size={16} />}
                  >
                    {isSubmitting ? "Mengaktifkan Akun..." : "Aktifkan Akun"}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}

export default function ActivatePage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAFCFF] p-6">
          <p className="text-sm font-medium text-[#606876]">Memuat halaman aktivasi akun...</p>
        </div>
      }
    >
      <ActivatePageContent />
    </React.Suspense>
  );
}
