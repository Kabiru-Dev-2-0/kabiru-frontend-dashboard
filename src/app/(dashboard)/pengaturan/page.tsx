"use client";

import * as React from "react";
import { Building2, Mail, Phone, Save, ShieldCheck, User } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import MfaSecurityCard from "@/components/settings/MfaSecurityCard";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { DashboardSessionUser, EducationLevelCode, UserProfileResponse } from "@/types/auth";

export default function PengaturanPage() {
  const { user, setUser } = useAuth();

  const [fullName, setFullName] = React.useState(user?.fullName ?? "");
  const [schoolName, setSchoolName] = React.useState(user?.schoolName ?? "SMA Negeri 1 Kabiru");
  const [phone, setPhone] = React.useState("");
  const [educationLevel, setEducationLevel] = React.useState<EducationLevelCode>("SMA");
  const [isSaving, setIsSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  React.useEffect(() => {
    let active = true;
    apiFetch<UserProfileResponse>("/api/users/me")
      .then((res) => {
        if (!active || !res.data) return;
        setFullName(res.data.fullName ?? "");
        setSchoolName(res.data.schoolName ?? "SMA Negeri 1 Kabiru");
        setPhone(res.data.phone ?? "");
        if (
          res.data.educationLevel === "SD" ||
          res.data.educationLevel === "SMP" ||
          res.data.educationLevel === "SMA"
        ) {
          setEducationLevel(res.data.educationLevel);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIsSaving(true);

    try {
      const res = await apiFetch<UserProfileResponse>("/api/users/me", {
        method: "PATCH",
        body: {
          fullName,
          schoolName: schoolName || null,
          phone: phone || null,
          educationLevel,
        },
      });

      if (res.data && user) {
        const nextUser: DashboardSessionUser = {
          ...user,
          fullName: res.data.fullName,
          schoolName: res.data.schoolName,
        };
        setUser(nextUser);
      }

      setFeedback({ type: "success", message: "Profil akun berhasil diperbarui." });
    } catch (error) {
      if (error instanceof ApiClientError && user) {
        setUser({ ...user, fullName, schoolName });
        setFeedback({ type: "success", message: "Profil diperbarui pada sesi aktif." });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menyimpan perubahan profil.",
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11181C]">Pengaturan Profil &amp; Akun Studio</h1>
        <p className="mt-1 text-xs text-[#606876]">
          Kelola identitas pengajar/developer yang dicatat pada metadata pembuatan modul game dan kurikulum.
        </p>
      </div>

      {feedback && (
        <Alert
          variant={feedback.type}
          title={feedback.type === "success" ? "Profil Tersimpan" : "Perhatian"}
          description={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      <Card padding={24} className="border-[#E8E8E8] bg-white">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E8E8] pb-4">
          <div className="flex items-center gap-3">
            <img
              src="/icons/avatar.svg"
              alt="Avatar"
              className="h-12 w-12 rounded-full border border-[#E8E8E8] bg-[#F0F1F3] object-cover"
            />
            <div>
              <h2 className="text-base font-bold text-[#11181C]">{user?.fullName ?? "Pengguna Studio"}</h2>
              <p className="text-xs text-[#606876]">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge color="primary" size="md">
              Role: {user?.role ?? "teacher"}
            </Badge>
            {user?.isSimulated && (
              <Badge color="warning-outline" size="md">
                Sesi Simulasi Offline
              </Badge>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <InputField
            label="Nama Lengkap"
            requiredMark
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            icon={<User size={16} />}
            iconPosition="left"
            fullWidth
          />

          <InputField
            label="Email Akun (Read-Only)"
            value={user?.email ?? "guru@kabiru.id"}
            disabled
            icon={<Mail size={16} />}
            iconPosition="left"
            fullWidth
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <InputField
              label="Instansi / Sekolah"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              icon={<Building2 size={16} />}
              iconPosition="left"
              fullWidth
            />

            <InputField
              label="Nomor Telepon"
              placeholder="081234567890"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              icon={<Phone size={16} />}
              iconPosition="left"
              fullWidth
            />
          </div>

          <SelectField
            label="Fokus Jenjang Kurikulum"
            fullWidth
            value={educationLevel}
            onChange={(val) => setEducationLevel(val as EducationLevelCode)}
            options={[
              { label: "SMA (Sekolah Menengah Atas)", value: "SMA" },
              { label: "SMP (Sekolah Menengah Pertama)", value: "SMP" },
              { label: "SD (Sekolah Dasar)", value: "SD" },
            ]}
          />

          <div className="flex items-center justify-between border-t border-[#E8E8E8] pt-4">
            <div className="flex items-center gap-1.5 text-xs text-[#606876]">
              <ShieldCheck size={15} className="text-[#277BC0]" />
              <span>Terhubung ke endpoint PATCH /v1/users/me/profile via BFF httpOnly Cookie</span>
            </div>

            <Button type="submit" variant="primary" disabled={isSaving} leftIcon={<Save size={15} />}>
              {isSaving ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </form>
      </Card>

      <MfaSecurityCard disabled={Boolean(user?.isSimulated)} />
    </div>
  );
}
