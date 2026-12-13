"use client";

import * as React from "react";
import QRCode from "qrcode";
import { Check, Copy, KeyRound, Lock, ShieldAlert, ShieldCheck, Smartphone } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import { InputField } from "@/components/ui/InputField";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { MfaSetupResponse } from "@/types/auth";

export default function MfaSecurityCard({ disabled = false }: { disabled?: boolean }) {
  const [mfaStatus, setMfaStatus] = React.useState<"unknown" | "enabled" | "disabled">("unknown");
  const [setupData, setSetupData] = React.useState<MfaSetupResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const [enableCode, setEnableCode] = React.useState("");
  const [isBusy, setIsBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  // Dialog Disable MFA
  const [disableOpen, setDisableOpen] = React.useState(false);
  const [disablePassword, setDisablePassword] = React.useState("");
  const [disableCode, setDisableCode] = React.useState("");
  const [disableError, setDisableError] = React.useState<string | null>(null);

  const handleStartSetup = async () => {
    setFeedback(null);
    setIsBusy(true);
    try {
      const res = await apiFetch<MfaSetupResponse>("/api/auth/mfa/setup", {
        method: "POST",
      });
      if (!res.data?.otpauthUrl || !res.data?.secret) {
        throw new Error("Respons setup MFA tidak lengkap.");
      }

      // Render QR Code secara lokal di browser (tidak mengirim secret TOTP ke pihak ketiga)
      const dataUrl = await QRCode.toDataURL(res.data.otpauthUrl, {
        width: 200,
        margin: 2,
        color: { dark: "#11181C", light: "#FFFFFF" },
      });

      setSetupData(res.data);
      setQrDataUrl(dataUrl);
      setEnableCode("");
      setMfaStatus("disabled");
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "AUTH_MFA_ALREADY_ENABLED") {
        setMfaStatus("enabled");
        setFeedback({ type: "success", message: "MFA (Authenticator App) sudah aktif pada akun Anda." });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal memulai setup MFA.",
        });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleEnableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const cleaned = enableCode.replace(/\D/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      setFeedback({ type: "fail", message: "Masukkan tepat 6 digit kode dari aplikasi Authenticator." });
      return;
    }

    setIsBusy(true);
    try {
      await apiFetch<{ mfaEnabled: boolean }>("/api/auth/mfa/enable", {
        method: "POST",
        body: { code: cleaned },
      });
      setSetupData(null);
      setQrDataUrl(null);
      setEnableCode("");
      setMfaStatus("enabled");
      setFeedback({
        type: "success",
        message: "MFA berhasil diaktifkan! Mulai login berikutnya, Anda akan diminta memasukkan kode OTP 6 digit.",
      });
    } catch (error) {
      setFeedback({
        type: "fail",
        message: error instanceof Error ? error.message : "Kode OTP tidak valid. Pastikan waktu perangkat Anda sinkron.",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!setupData?.secret) return;
    try {
      await navigator.clipboard.writeText(setupData.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const handleDisableConfirm = async () => {
    setDisableError(null);
    const cleaned = disableCode.replace(/\D/g, "");
    if (!disablePassword || !/^\d{6}$/.test(cleaned)) {
      setDisableError("Password akun dan 6 digit kode OTP wajib diisi.");
      return;
    }

    setIsBusy(true);
    try {
      await apiFetch<{ mfaEnabled: boolean }>("/api/auth/mfa/disable", {
        method: "POST",
        body: { password: disablePassword, code: cleaned },
      });
      setDisableOpen(false);
      setDisablePassword("");
      setDisableCode("");
      setMfaStatus("disabled");
      setFeedback({ type: "success", message: "MFA telah dinonaktifkan pada akun Anda." });
    } catch (error) {
      setDisableError(error instanceof Error ? error.message : "Gagal menonaktifkan MFA.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Card padding={24} className="border-[#E8E8E8] bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E8E8] pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9F2F9] text-[#277BC0]">
            <Smartphone size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#11181C]">Autentikasi 2-Langkah (TOTP MFA)</h2>
            <p className="mt-0.5 text-xs text-[#606876]">
              Lindungi akun Dashboard dengan kode 6 digit dari Google Authenticator, Authy, atau 1Password.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {mfaStatus === "enabled" && (
            <Badge color="success" size="md">
              MFA Aktif
            </Badge>
          )}
          {mfaStatus === "disabled" && (
            <Badge color="warning-outline" size="md">
              MFA Belum Aktif
            </Badge>
          )}
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {feedback && (
          <Alert
            variant={feedback.type}
            title={feedback.type === "success" ? "Keamanan Akun Diperbarui" : "Perhatian"}
            description={feedback.message}
            onClose={() => setFeedback(null)}
          />
        )}

        {disabled && (
          <Alert
            variant="warning"
            title="Mode Simulasi Offline"
            description="Pengaturan MFA hanya tersedia saat login menggunakan akun backend asli."
            dismissible={false}
          />
        )}

        {setupData && qrDataUrl ? (
          <div className="space-y-5 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-5">
            <div className="grid gap-6 sm:grid-cols-[200px_1fr]">
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#E8E8E8] bg-white p-3">
                <img src={qrDataUrl} alt="QR Code Setup MFA Kabiru" width={180} height={180} className="block" />
              </div>

              <div className="space-y-3">
                <div>
                  <span className="inline-block rounded-md bg-[#E9F2F9] px-2 py-0.5 text-[11px] font-semibold text-[#1C5788]">
                    Langkah 1 — Pindai QR Code
                  </span>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#606876]">
                    Buka aplikasi Authenticator di ponsel Anda, pilih <strong>Scan QR Code</strong>, atau masukkan
                    kode rahasia berikut secara manual:
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E8E8E8] bg-white px-3 py-2">
                  <code className="truncate font-mono text-xs font-semibold tracking-wider text-[#11181C]">
                    {setupData.secret}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopySecret}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#E8E8E8] bg-[#FAFCFF] px-2.5 py-1 text-[11px] font-semibold text-[#11181C] hover:bg-[#F0F1F3]"
                  >
                    {copied ? <Check size={13} className="text-[#008559]" /> : <Copy size={13} />}
                    <span>{copied ? "Tersalin" : "Salin"}</span>
                  </button>
                </div>

                <form onSubmit={handleEnableSubmit} className="space-y-3 pt-1">
                  <InputField
                    label="Langkah 2 — Konfirmasi Kode 6 Digit"
                    requiredMark
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Masukkan 6 digit kode OTP"
                    value={enableCode}
                    onChange={(e) => setEnableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    icon={<KeyRound size={16} />}
                    iconPosition="left"
                    fullWidth
                    autoComplete="one-time-code"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={isBusy || enableCode.length !== 6}
                      leftIcon={<ShieldCheck size={15} />}
                    >
                      {isBusy ? "Memverifikasi..." : "Konfirmasi & Aktifkan MFA"}
                    </Button>
                    <Button
                      type="button"
                      variant="primary-outline"
                      disabled={isBusy}
                      onClick={() => {
                        setSetupData(null);
                        setQrDataUrl(null);
                      }}
                    >
                      Batal
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-lg text-xs leading-relaxed text-[#606876]">
              MFA sangat disarankan untuk seluruh akun Guru, Developer, dan Admin. Jika Anda kehilangan perangkat
              Authenticator, hubungi Admin untuk melakukan reset MFA.
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {mfaStatus !== "enabled" && (
                <Button
                  type="button"
                  variant="primary"
                  disabled={disabled || isBusy}
                  onClick={handleStartSetup}
                  leftIcon={<ShieldCheck size={15} />}
                >
                  {isBusy ? "Menyiapkan QR..." : "Aktifkan MFA"}
                </Button>
              )}

              <Button
                type="button"
                variant="error-outline"
                disabled={disabled || isBusy}
                onClick={() => {
                  setDisableError(null);
                  setDisablePassword("");
                  setDisableCode("");
                  setDisableOpen(true);
                }}
                leftIcon={<ShieldAlert size={15} />}
              >
                Nonaktifkan MFA
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={disableOpen}
        onClose={() => !isBusy && setDisableOpen(false)}
        onConfirm={handleDisableConfirm}
        title="Nonaktifkan Autentikasi 2-Langkah (MFA)"
        description="Untuk keamanan, masukkan password akun dan 6 digit kode OTP aktif Anda untuk menonaktifkan MFA."
        confirmText={isBusy ? "Memproses..." : "Nonaktifkan MFA"}
        cancelText="Batal"
        isLoading={isBusy}
        disabled={!disablePassword || disableCode.length !== 6}
      >
        <div className="space-y-3 pt-2">
          {disableError && <Alert variant="fail" title="Gagal" description={disableError} dismissible={false} />}

          <InputField
            label="Password Akun"
            requiredMark
            type="password"
            placeholder="Masukkan password akun Anda"
            value={disablePassword}
            onChange={(e) => setDisablePassword(e.target.value)}
            icon={<Lock size={16} />}
            iconPosition="left"
            fullWidth
          />

          <InputField
            label="Kode OTP (6 Digit)"
            requiredMark
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            value={disableCode}
            onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            icon={<KeyRound size={16} />}
            iconPosition="left"
            fullWidth
          />
        </div>
      </Dialog>
    </Card>
  );
}
