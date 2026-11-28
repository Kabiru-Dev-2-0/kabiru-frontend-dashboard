"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Code2, ExternalLink, FolderKanban, Layers, Plus, Search, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import Dialog from "@/components/ui/Dialog";
import DialogConfirmation from "@/components/ui/DialogConfirmation";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import { MOCK_GAME_MODULES, MOCK_GAME_TEMPLATES } from "@/data/mock-studio";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import {
  CreateGameModuleSchema,
  type GameModuleDetailDto,
  type GameModuleListItemDto,
  type GameTemplateListItemDto,
  type ModuleSourceDto,
} from "@/types/game";

export default function ModulesManagementPage() {
  const router = useRouter();
  const { canCreateCustomModule } = useAuth();

  const [modules, setModules] = React.useState<GameModuleListItemDto[]>(MOCK_GAME_MODULES);
  const [templates, setTemplates] = React.useState<GameTemplateListItemDto[]>(MOCK_GAME_TEMPLATES);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  // Modal Create Module
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newSlug, setNewSlug] = React.useState("");
  const [newDescription, setNewDescription] = React.useState("");
  const [newSource, setNewSource] = React.useState<ModuleSourceDto>("template");
  const [newTemplateId, setNewTemplateId] = React.useState<string>("multiple_choice");
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Modal Delete Confirmation
  const [deleteTarget, setDeleteTarget] = React.useState<GameModuleListItemDto | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const loadModules = React.useCallback(async () => {
    try {
      const [modRes, tplRes] = await Promise.all([
        apiFetch<GameModuleListItemDto[]>("/api/game/modules?page=1&limit=50"),
        apiFetch<GameTemplateListItemDto[]>("/api/game/templates"),
      ]);
      if (Array.isArray(modRes.data)) setModules(modRes.data);
      if (Array.isArray(tplRes.data) && tplRes.data.length > 0) setTemplates(tplRes.data);
    } catch {
      // Gunakan fallback MOCK_GAME_MODULES saat mode simulasi / offline
    }
  }, []);

  React.useEffect(() => {
    loadModules();
  }, [loadModules]);

  const filteredModules = React.useMemo(() => {
    return modules.filter((m) => {
      const matchSearch =
        !searchQuery.trim() ||
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.slug.toLowerCase().includes(searchQuery.toLowerCase());
      const matchSource = sourceFilter === "all" || m.source === sourceFilter;
      const matchStatus = statusFilter === "all" || m.status === statusFilter;
      return matchSearch && matchSource && matchStatus;
    });
  }, [modules, searchQuery, sourceFilter, statusFilter]);

  const handleCreateModule = async () => {
    setCreateError(null);
    const effectiveSource: ModuleSourceDto = canCreateCustomModule ? newSource : "template";

    const payload = {
      name: newName,
      slug: newSlug.trim() ? newSlug.trim() : undefined,
      description: newDescription.trim() ? newDescription.trim() : null,
      source: effectiveSource,
      templateId: effectiveSource === "template" ? newTemplateId : null,
    };

    const parsed = CreateGameModuleSchema.safeParse(payload);
    if (!parsed.success) {
      setCreateError(parsed.error.issues[0]?.message ?? "Input modul tidak valid.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiFetch<GameModuleDetailDto>("/api/game/modules", {
        method: "POST",
        body: parsed.data,
      });
      setIsCreateOpen(false);
      const draftVersionId = res.data?.versions?.[0]?.id;
      if (draftVersionId) {
        router.push(`/modules/studio/${draftVersionId}`);
      } else if (res.data?.id) {
        router.push(`/modules/${res.data.id}`);
      } else {
        await loadModules();
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        // Tambahkan ke state lokal saat simulasi offline
        const mockVersionId =
          effectiveSource === "custom"
            ? "11111111-1111-4111-8111-111111111706"
            : newTemplateId === "sorting"
              ? "11111111-1111-4111-8111-111111111704"
              : "11111111-1111-4111-8111-111111111702";
        setIsCreateOpen(false);
        router.push(`/modules/studio/${mockVersionId}`);
        return;
      }
      setCreateError(error instanceof Error ? error.message : "Gagal membuat modul game.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/game/modules/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setModules((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setFeedback({ type: "success", message: `Modul "${deleteTarget.name}" berhasil dihapus.` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setModules((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        setFeedback({ type: "success", message: `Modul "${deleteTarget.name}" dihapus dari sesi simulasi.` });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menghapus modul.",
        });
      }
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  const columns: DataTableColumn<GameModuleListItemDto>[] = [
    {
      key: "name",
      header: "Nama & Slug Modul",
      rowHeader: true,
      width: "28%",
      render: (row) => (
        <div className="flex flex-col">
          <Link href={`/modules/${row.id}`} className="font-bold text-[#11181C] no-underline hover:text-[#277BC0]">
            {row.name}
          </Link>
          <code className="text-[11px] text-[#606876]">{row.slug}</code>
        </div>
      ),
    },
    {
      key: "source",
      header: "Jalur Pembuatan",
      width: "18%",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Badge color={row.source === "custom" ? "accent-outline" : "primary-outline"} size="sm">
            {row.source === "custom" ? "Custom (Monaco)" : `Template: ${row.templateName ?? row.templateId}`}
          </Badge>
        </div>
      ),
    },
    {
      key: "latestVersion",
      header: "Versi Terakhir",
      width: "16%",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-xs font-semibold text-[#11181C]">v{row.latestVersion ?? "1.0.0"}</span>
          <Badge
            color={
              row.latestVersionStatus === "published"
                ? "success"
                : row.latestVersionStatus === "draft"
                  ? "warning"
                  : "disabled"
            }
            size="sm"
          >
            {row.latestVersionStatus ?? "draft"}
          </Badge>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status Modul",
      width: "13%",
      render: (row) => (
        <Badge
          color={row.status === "active" ? "success-outline" : row.status === "draft" ? "warning-outline" : "disabled"}
          size="sm"
        >
          {row.status}
        </Badge>
      ),
    },
    {
      key: "id",
      header: "Aksi",
      align: "right",
      width: "25%",
      render: (row) => {
        const studioTargetId =
          row.publishedVersionId ??
          (row.id === "11111111-1111-4111-8111-111111111705"
            ? "11111111-1111-4111-8111-111111111706"
            : row.id);

        return (
          <div className="inline-flex items-center justify-end gap-2">
            <Link href={`/modules/${row.id}`} className="no-underline">
              <Button variant="primary-outline">Versi</Button>
            </Link>
            <Link href={`/modules/studio/${studioTargetId}`} className="no-underline">
              <Button variant="primary" rightIcon={<ExternalLink size={13} />}>
                Studio
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setDeleteTarget(row)}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] hover:bg-[#FFEAEB]"
              aria-label={`Hapus modul ${row.name}`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#11181C]">Manajemen Modul Game</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Kelola katalog modul game berbasis template maupun kode custom. Versi yang sudah dipublikasikan dapat dipasang pada Quiz &amp; Side Quest SMA.
          </p>
        </div>

        <Button
          variant="primary"
          leftIcon={<Plus size={16} />}
          onClick={() => {
            setNewName("");
            setNewSlug("");
            setNewDescription("");
            setNewSource("template");
            setCreateError(null);
            setIsCreateOpen(true);
          }}
        >
          Buat Modul Game Baru
        </Button>
      </div>

      {feedback && (
        <Alert
          variant={feedback.type}
          title={feedback.type === "success" ? "Berhasil" : "Terjadi Kesalahan"}
          description={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Filter Bar */}
      <Card padding={18} className="border-[#E8E8E8] bg-white">
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-6">
            <InputField
              label="Cari Nama atau Slug Modul"
              placeholder="Ketik nama modul (contoh: array, sorting)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              icon={<Search size={16} />}
              iconPosition="left"
              fullWidth
            />
          </div>

          <div className="md:col-span-3">
            <SelectField
              label="Filter Jalur (Source)"
              fullWidth
              value={sourceFilter}
              onChange={setSourceFilter}
              options={[
                { label: "Semua Jalur", value: "all" },
                { label: "Template (Form Guru)", value: "template" },
                { label: "Custom (Monaco Dev)", value: "custom" },
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <SelectField
              label="Filter Status Modul"
              fullWidth
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { label: "Semua Status", value: "all" },
                { label: "Active", value: "active" },
                { label: "Draft", value: "draft" },
                { label: "Disabled", value: "disabled" },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* Tabel Modul */}
      <DataTable
        columns={columns}
        data={filteredModules}
        emptyMessage="Belum ada modul game yang sesuai dengan filter pencarian."
      />

      {/* Modal Buat Modul Baru */}
      <Dialog
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onConfirm={handleCreateModule}
        isLoading={isSubmitting}
        title="Buat Modul Game Baru"
        description="Pilih jalur pembuatan modul. Setiap modul baru akan otomatis dibuatkan draft versi 1.0.0."
        confirmText="Buat Modul & Buka Studio"
      >
        <div className="space-y-4">
          {createError && <Alert variant="fail" title="Validasi Gagal" description={createError} dismissible={false} />}

          {/* Pilihan Jalur Pembuatan (RBAC Guard) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3A3F48]">Jalur Pembuatan Modul</label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setNewSource("template")}
                className={[
                  "flex cursor-pointer flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-colors",
                  newSource === "template"
                    ? "border-[#277BC0] bg-[#E9F2F9]/60"
                    : "border-[#E8E8E8] bg-white hover:border-[#BABEC6]",
                ].join(" ")}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#11181C]">
                  <Layers size={15} className="text-[#277BC0]" />
                  <span>Jalur Template</span>
                </div>
                <p className="text-[11px] text-[#606876]">Pilih dari 8 template &amp; isi form konfigurasi tanpa koding.</p>
              </button>

              <button
                type="button"
                disabled={!canCreateCustomModule}
                onClick={() => canCreateCustomModule && setNewSource("custom")}
                className={[
                  "flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-colors",
                  !canCreateCustomModule
                    ? "cursor-not-allowed border-[#E8E8E8] bg-[#F0F1F3] opacity-60"
                    : newSource === "custom"
                      ? "cursor-pointer border-[#277BC0] bg-[#E9F2F9]/60"
                      : "cursor-pointer border-[#E8E8E8] bg-white hover:border-[#BABEC6]",
                ].join(" ")}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#11181C]">
                  <Code2 size={15} className="text-[#3674B5]" />
                  <span>Jalur Custom (Monaco)</span>
                </div>
                <p className="text-[11px] text-[#606876]">
                  {canCreateCustomModule
                    ? "Tulis HTML, CSS, & JS bebas di dalam Monaco Editor."
                    : "Khusus role Developer atau Admin."}
                </p>
              </button>
            </div>
          </div>

          {newSource === "template" && (
            <SelectField
              label="Pilih Template Dasar"
              requiredMark
              fullWidth
              value={newTemplateId}
              onChange={setNewTemplateId}
              options={templates.map((t) => ({
                label: `${t.name} (${t.id})`,
                value: t.id,
              }))}
            />
          )}

          <InputField
            label="Nama Modul Game"
            requiredMark
            placeholder="Contoh: Kuis Pemahaman Struktur Data Stack"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            fullWidth
          />

          <InputField
            label="Slug Modul (Opsional)"
            placeholder="kuis-pemahaman-stack"
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
            fullWidth
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3A3F48]">Deskripsi Modul</label>
            <textarea
              rows={3}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Deskripsi singkat modul game..."
              className="w-full rounded-lg border border-[#BABEC6] bg-white p-2.5 text-xs text-[#3A3F48] focus:border-[#277BC0] focus:outline-none"
            />
          </div>
        </div>
      </Dialog>

      {/* Dialog Konfirmasi Hapus */}
      <DialogConfirmation
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
        variant="danger"
        title="Hapus Modul Game?"
        description={`Apakah Anda yakin ingin menghapus modul "${deleteTarget?.name ?? ""}"? Versi yang sudah tertaut ke riwayat tantangan tetap terjaga.`}
        confirmText="Ya, Hapus"
      />
    </div>
  );
}
