"use client";

import * as React from "react";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  User,
  UserPlus,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import DialogConfirmation from "@/components/ui/DialogConfirmation";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatZodError } from "@/lib/validation";
import {
  AdminCreateUserSchema,
  type AdminCreateUserResponse,
  type AdminUserItem,
  type AuthorRole,
} from "@/types/auth";

const PAGE_SIZE = 7;

function roleBadgeColor(role: string): "primary" | "success" | "warning" | "primary-outline" {
  if (role === "admin") return "primary";
  if (role === "developer") return "warning";
  if (role === "teacher") return "success";
  return "primary-outline";
}

export default function AdminUsersPage() {
  const { user, isLoading: isAuthLoading } = useAuth();

  const [users, setUsers] = React.useState<AdminUserItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [roleFilter, setRoleFilter] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  // Create User Dialog
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newFullName, setNewFullName] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [newRole, setNewRole] = React.useState<AuthorRole>("teacher");
  const [newSchool, setNewSchool] = React.useState("");
  const [createErrors, setCreateErrors] = React.useState<Record<string, string>>({});
  const [createFormError, setCreateFormError] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

  // Action states
  const [busyUserId, setBusyUserId] = React.useState<string | null>(null);
  const [resetTarget, setResetTarget] = React.useState<AdminUserItem | null>(null);

  const loadUsers = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (roleFilter !== "all") params.set("role", roleFilter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      const qs = params.toString() ? `?${params.toString()}` : "";

      const res = await apiFetch<AdminUserItem[]>(`/api/users${qs}`);
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      setFeedback({
        type: "fail",
        message: error instanceof Error ? error.message : "Gagal memuat daftar pengguna.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [roleFilter, searchQuery]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [roleFilter, searchQuery]);

  React.useEffect(() => {
    if (user?.role === "admin") {
      void loadUsers();
    } else if (!isAuthLoading) {
      setIsLoading(false);
    }
  }, [user?.role, isAuthLoading, loadUsers]);

  const totalItems = users.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedUsers = users.slice(startIndex, startIndex + PAGE_SIZE);
  const startItem = totalItems === 0 ? 0 : startIndex + 1;
  const endItem = Math.min(startIndex + PAGE_SIZE, totalItems);

  const handleCreateSubmit = async () => {
    setCreateErrors({});
    setCreateFormError(null);

    const parsed = AdminCreateUserSchema.safeParse({
      fullName: newFullName,
      email: newEmail,
      role: newRole,
      schoolName: newSchool.trim() || null,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of formatZodError(parsed.error)) {
        if (!next[issue.field]) next[issue.field] = issue.reason;
      }
      setCreateErrors(next);
      return;
    }

    setIsCreating(true);
    try {
      const res = await apiFetch<AdminCreateUserResponse>("/api/users", {
        method: "POST",
        body: parsed.data,
      });

      setCreateOpen(false);
      setNewFullName("");
      setNewEmail("");
      setNewRole("teacher");
      setNewSchool("");
      setFeedback({
        type: "success",
        message: `Akun ${res.data?.email ?? parsed.data.email} berhasil dibuat. Tautan aktivasi sekali pakai (24 jam) telah dikirim.`,
      });
      await loadUsers();
    } catch (error) {
      setCreateFormError(error instanceof ApiClientError ? error.message : "Gagal membuat akun pengguna baru.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleResendActivation = async (target: AdminUserItem) => {
    setFeedback(null);
    setBusyUserId(target.userId);
    try {
      await apiFetch(`/api/users/${encodeURIComponent(target.userId)}/resend-activation`, {
        method: "POST",
      });
      setFeedback({
        type: "success",
        message: `Tautan aktivasi baru (24 jam) telah dikirim ulang untuk ${target.email}. Tautan lama otomatis hangus.`,
      });
    } catch (error) {
      setFeedback({
        type: "fail",
        message: error instanceof Error ? error.message : "Gagal mengirim ulang tautan aktivasi.",
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmResetMfa = async () => {
    if (!resetTarget) return;
    setFeedback(null);
    setBusyUserId(resetTarget.userId);
    try {
      await apiFetch(`/api/users/${encodeURIComponent(resetTarget.userId)}/mfa/reset`, {
        method: "POST",
      });
      setFeedback({
        type: "success",
        message: `MFA untuk ${resetTarget.email} berhasil di-reset dan seluruh sesi refresh token lamanya telah dicabut.`,
      });
      setResetTarget(null);
      await loadUsers();
    } catch (error) {
      setFeedback({
        type: "fail",
        message: error instanceof Error ? error.message : "Gagal mereset MFA pengguna.",
      });
    } finally {
      setBusyUserId(null);
    }
  };

  if (!isAuthLoading && user && user.role !== "admin") {
    return (
      <div className="mx-auto max-w-3xl">
        <Alert
          variant="fail"
          title="Akses Ditolak (Khusus Admin)"
          description="Halaman manajemen pengguna dan aktivasi akun hanya dapat diakses oleh role Admin."
          dismissible={false}
        />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-152px)] w-full flex-col gap-4 overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#11181C]">Manajemen Pengguna</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Buat akun Guru, Developer, atau Admin menggunakan One-Time Activation Link, kirim ulang aktivasi, atau reset MFA.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="primary-outline"
            disabled={isLoading}
            onClick={() => void loadUsers()}
            leftIcon={<RefreshCw size={15} className={isLoading ? "animate-spin" : ""} />}
          >
            Muat Ulang
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setCreateErrors({});
              setCreateFormError(null);
              setCreateOpen(true);
            }}
            leftIcon={<UserPlus size={15} />}
          >
            Tambah Akun
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="shrink-0">
          <Alert
            variant={feedback.type}
            title={feedback.type === "success" ? "Berhasil" : "Perhatian"}
            description={feedback.message}
            onClose={() => setFeedback(null)}
          />
        </div>
      )}

      <Card padding={20} className="flex min-h-0 flex-1 flex-col border-[#E8E8E8] bg-white">
        <div className="mb-4 flex shrink-0 flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <InputField
              label="Cari Pengguna"
              placeholder="Cari nama atau email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              icon={<Search size={16} />}
              iconPosition="left"
              fullWidth
            />
          </div>

          <div className="w-full sm:w-52">
            <SelectField
              label="Filter Role"
              fullWidth
              value={roleFilter}
              onChange={(val) => setRoleFilter(val)}
              options={[
                { label: "Semua Role", value: "all" },
                { label: "Admin", value: "admin" },
                { label: "Guru (Teacher)", value: "teacher" },
                { label: "Developer", value: "developer" },
                { label: "Siswa (Student)", value: "student" },
              ]}
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-[#E8E8E8]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E8E8E8] bg-[#FAFCFF] text-xs font-semibold uppercase tracking-wide text-[#606876]">
                <th className="px-4 py-2.5">Pengguna</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Instansi</th>
                <th className="px-4 py-2.5 text-right">Aksi Keamanan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E8E8]">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-xs text-[#606876]">
                    Memuat daftar pengguna...
                  </td>
                </tr>
              ) : paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-xs text-[#606876]">
                    Tidak ada pengguna yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((item) => {
                  const isBusy = busyUserId === item.userId;
                  return (
                    <tr key={item.userId} className="transition-colors hover:bg-[#FAFCFF]/70">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold leading-tight text-[#11181C]">{item.fullName}</div>
                        <div className="text-xs leading-tight text-[#606876]">{item.email}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge color={roleBadgeColor(item.role)} size="sm">
                          {item.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#606876]">
                        {item.schoolName || "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            type="button"
                            variant="primary-outline"
                            className="px-3 py-1 text-xs"
                            disabled={isBusy}
                            onClick={() => void handleResendActivation(item)}
                            leftIcon={<Send size={13} />}
                          >
                            Kirim Ulang Aktivasi
                          </Button>
                          <Button
                            type="button"
                            variant="error-outline"
                            className="px-3 py-1 text-xs"
                            disabled={isBusy}
                            onClick={() => setResetTarget(item)}
                            leftIcon={<ShieldAlert size={13} />}
                          >
                            Reset MFA
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[#606876]">
            {totalItems === 0 ? (
              "Menampilkan 0 pengguna"
            ) : (
              <>
                Menampilkan <strong className="font-semibold text-[#11181C]">{startItem}–{endItem}</strong> dari{" "}
                <strong className="font-semibold text-[#11181C]">{totalItems}</strong> pengguna
              </>
            )}
          </p>

          {totalPages > 1 && (
            <nav aria-label="Navigasi halaman pengguna" className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E8E8E8] bg-white px-2.5 text-xs font-medium text-[#11181C] transition-colors hover:bg-[#FAFCFF] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft size={14} aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                const isActive = pageNum === safePage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setCurrentPage(pageNum)}
                    className={[
                      "inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-colors",
                      isActive
                        ? "border-[#277BC0] bg-[#277BC0] text-white"
                        : "border-[#E8E8E8] bg-white text-[#606876] hover:bg-[#FAFCFF] hover:text-[#11181C]",
                    ].join(" ")}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E8E8E8] bg-white px-2.5 text-xs font-medium text-[#11181C] transition-colors hover:bg-[#FAFCFF] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span>Berikutnya</span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      </Card>

      {/* Modal Tambah Akun Baru */}
      <Dialog
        open={createOpen}
        onClose={() => !isCreating && setCreateOpen(false)}
        onConfirm={() => void handleCreateSubmit()}
        title="Tambah Akun Dashboard Baru"
        description="Akun dibuat tanpa kata sandi plaintext. Pengguna akan menerima tautan aktivasi sekali pakai (24 jam) untuk menyetel password sendiri."
        confirmText={isCreating ? "Membuat Akun..." : "Buat & Kirim Aktivasi"}
        cancelText="Batal"
        isLoading={isCreating}
      >
        <div className="space-y-3.5 pt-2">
          {createFormError && <Alert variant="fail" title="Gagal Membuat Akun" description={createFormError} dismissible={false} />}

          <div className="flex items-start gap-2 rounded-lg border border-[#277BC0]/25 bg-[#E9F2F9]/60 p-3 text-xs text-[#1C5788]">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#277BC0]" aria-hidden="true" />
            <span>Di mode development, tautan aktivasi dapat dilihat langsung pada log terminal <code>auth-service</code>.</span>
          </div>

          <InputField
            label="Nama Lengkap"
            requiredMark
            placeholder="Contoh: Rina Kartika"
            value={newFullName}
            onChange={(e) => setNewFullName(e.target.value)}
            state={createErrors.fullName ? "error" : "default"}
            errorMessage={createErrors.fullName}
            icon={<User size={16} />}
            iconPosition="left"
            fullWidth
          />

          <InputField
            label="Email Akun"
            requiredMark
            type="email"
            placeholder="nama@kabiru.id"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            state={createErrors.email ? "error" : "default"}
            errorMessage={createErrors.email}
            icon={<Mail size={16} />}
            iconPosition="left"
            fullWidth
          />

          <SelectField
            label="Role Akses"
            fullWidth
            value={newRole}
            onChange={(val) => setNewRole(val as AuthorRole)}
            options={[
              { label: "Guru (Teacher)", value: "teacher" },
              { label: "Developer", value: "developer" },
              { label: "Admin", value: "admin" },
            ]}
          />

          <InputField
            label="Instansi / Sekolah (Opsional)"
            placeholder="SMA Negeri 1 Kabiru"
            value={newSchool}
            onChange={(e) => setNewSchool(e.target.value)}
            icon={<Building2 size={16} />}
            iconPosition="left"
            fullWidth
          />
        </div>
      </Dialog>

      {/* Konfirmasi Reset MFA */}
      <DialogConfirmation
        open={Boolean(resetTarget)}
        onClose={() => !busyUserId && setResetTarget(null)}
        onConfirm={() => void handleConfirmResetMfa()}
        variant="danger"
        title="Reset MFA Pengguna?"
        description={`Tindakan ini akan menonaktifkan MFA untuk ${resetTarget?.email ?? "pengguna ini"} dan mencabut seluruh sesi login aktifnya. Pengguna harus login ulang dan mengatur MFA dari awal.`}
        confirmText={busyUserId ? "Mereset..." : "Ya, Reset MFA"}
        cancelText="Batal"
        isLoading={Boolean(busyUserId)}
      />
    </div>
  );
}
