"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Code2, Copy, Eye, ExternalLink, Globe, Layers, Lock, Plus, Search, Trash2 } from "lucide-react";
import { SandboxPreviewPlayer } from "@/components/studio/SandboxPreviewPlayer";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import DialogConfirmation from "@/components/ui/DialogConfirmation";
import { InputField } from "@/components/ui/InputField";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { SelectField } from "@/components/ui/SelectField";
import { getTemplatePreviewFiles, MOCK_GAME_MODULES, MOCK_GAME_TEMPLATES } from "@/data/mock-studio";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import {
  CreateGameModuleSchema,
  type GameModuleDetailDto,
  type GameModuleListItemDto,
  type GamePlayerPayloadDto,
  type GameTemplateListItemDto,
  type ModuleSourceDto,
} from "@/types/game";

const MODULES_PAGE_SIZE = 9;
type ModuleListTab = "mine" | "published";

export default function ModulesManagementPage() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [activeTab, setActiveTab] = React.useState<ModuleListTab>("mine");
  const [modules, setModules] = React.useState<GameModuleListItemDto[]>(MOCK_GAME_MODULES);
  const [templates, setTemplates] = React.useState<GameTemplateListItemDto[]>(MOCK_GAME_TEMPLATES);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);
  const [duplicatingId, setDuplicatingId] = React.useState<string | null>(null);

  // Modal Preview Read-Only (Pustaka Published)
  const [previewModule, setPreviewModule] = React.useState<GameModuleListItemDto | null>(null);
  const [previewPayload, setPreviewPayload] = React.useState<GamePlayerPayloadDto | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = React.useState(false);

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
    const scopeParam = activeTab === "published" ? "published" : isAdmin ? "all" : "mine";
    try {
      const [modRes, tplRes] = await Promise.all([
        apiFetch<GameModuleListItemDto[]>(`/api/game/modules?scope=${scopeParam}&page=1&limit=100`),
        apiFetch<GameTemplateListItemDto[]>("/api/game/templates"),
      ]);
      if (Array.isArray(modRes.data)) setModules(modRes.data);
      if (Array.isArray(tplRes.data) && tplRes.data.length > 0) setTemplates(tplRes.data);
    } catch {
      // Gunakan fallback MOCK_GAME_MODULES saat mode simulasi / offline
      setModules(
        activeTab === "published"
          ? MOCK_GAME_MODULES.filter((m) => Boolean(m.publishedVersionId))
          : MOCK_GAME_MODULES,
      );
    }
  }, [activeTab, isAdmin]);

  React.useEffect(() => {
    let active = true;
    const scopeParam = activeTab === "published" ? "published" : isAdmin ? "all" : "mine";

    Promise.all([
      apiFetch<GameModuleListItemDto[]>(`/api/game/modules?scope=${scopeParam}&page=1&limit=100`),
      apiFetch<GameTemplateListItemDto[]>("/api/game/templates"),
    ])
      .then(([modRes, tplRes]) => {
        if (!active) return;
        if (Array.isArray(modRes.data)) setModules(modRes.data);
        if (Array.isArray(tplRes.data) && tplRes.data.length > 0) setTemplates(tplRes.data);
      })
      .catch(() => {
        if (!active) return;
        setModules(
          activeTab === "published"
            ? MOCK_GAME_MODULES.filter((m) => Boolean(m.publishedVersionId))
            : MOCK_GAME_MODULES,
        );
      });

    return () => {
      active = false;
    };
  }, [activeTab, isAdmin]);

  const handleDuplicateModule = async (target: GameModuleListItemDto) => {
    setFeedback(null);
    setDuplicatingId(target.id);
    try {
      const res = await apiFetch<GameModuleDetailDto>(`/api/game/modules/${target.id}/duplicate`, {
        method: "POST",
        body: {},
      });
      const draftVersionId = res.data?.versions?.[0]?.id;
      if (draftVersionId) {
        router.push(`/modules/studio/${draftVersionId}`);
        return;
      }
      setFeedback({
        type: "success",
        message: `Modul "${target.name}" berhasil diduplikasi ke daftar Modul Saya.`,
      });
      setActiveTab("mine");
      await loadModules();
    } catch (error) {
      setFeedback({
        type: "fail",
        message: error instanceof Error ? error.message : "Gagal menduplikasi modul game.",
      });
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleOpenPreview = async (target: GameModuleListItemDto) => {
    setPreviewModule(target);
    setPreviewPayload(null);
    const versionId = target.publishedVersionId ?? target.latestVersionId;
    if (!versionId) return;

    setIsLoadingPreview(true);
    try {
      const res = await apiFetch<GamePlayerPayloadDto>(`/api/game/player/${versionId}`);
      if (res.data) setPreviewPayload(res.data);
    } catch {
      // Fallback preview lokal saat offline
    } finally {
      setIsLoadingPreview(false);
    }
  };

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

  const totalItems = filteredModules.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / MODULES_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * MODULES_PAGE_SIZE;
  const paginatedModules = filteredModules.slice(startIndex, startIndex + MODULES_PAGE_SIZE);
  const startItem = totalItems === 0 ? 0 : startIndex + 1;
  const endItem = Math.min(startIndex + MODULES_PAGE_SIZE, totalItems);

  const handleCreateModule = async () => {
    setCreateError(null);

    const payload =
      newSource === "template"
        ? {
            name: newName,
            ...(newSlug.trim() ? { slug: newSlug.trim() } : {}),
            ...(newDescription.trim() ? { description: newDescription.trim() } : {}),
            source: "template" as const,
            templateId: newTemplateId,
          }
        : {
            name: newName,
            ...(newSlug.trim() ? { slug: newSlug.trim() } : {}),
            ...(newDescription.trim() ? { description: newDescription.trim() } : {}),
            source: "custom" as const,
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
          newSource === "custom"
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

  return (
    <div className="flex h-[calc(100vh-152px)] w-full flex-col gap-4 overflow-hidden">
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-4">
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
        <div className="shrink-0">
          <Alert
            variant={feedback.type}
            title={feedback.type === "success" ? "Berhasil" : "Terjadi Kesalahan"}
            description={feedback.message}
            onClose={() => setFeedback(null)}
          />
        </div>
      )}

      {/* Card Unified: Tab Scope + Filter + Tabel + Pagination */}
      <Card padding={20} className="flex min-h-0 flex-1 flex-col border-[#E8E8E8] bg-white">
        {/* Tab Scope: Modul Saya vs Pustaka Published (Read-Only) */}
        <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E8E8E8] pb-3">
          <div className="inline-flex rounded-lg border border-[#E8E8E8] bg-[#F8FAFC] p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "mine"}
              onClick={() => {
                setActiveTab("mine");
                setCurrentPage(1);
              }}
              className={[
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                activeTab === "mine"
                  ? "bg-[#2370AF] text-white"
                  : "text-[#606876] hover:text-[#11181C]",
              ].join(" ")}
            >
              <Lock size={13} aria-hidden="true" />
              <span>{isAdmin ? "Semua Modul" : "Modul Saya"}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "published"}
              onClick={() => {
                setActiveTab("published");
                setCurrentPage(1);
              }}
              className={[
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                activeTab === "published"
                  ? "bg-[#2370AF] text-white"
                  : "text-[#606876] hover:text-[#11181C]",
              ].join(" ")}
            >
              <Globe size={13} aria-hidden="true" />
              <span>Pustaka Published</span>
            </button>
          </div>

          <p className="text-[11.5px] text-[#606876]">
            {activeTab === "published"
              ? "Modul terpublikasi bersifat Read-Only bagi non-pemilik. Gunakan Duplikat untuk memodifikasi versi Anda sendiri."
              : "Hanya pemilik modul (dan Admin) yang dapat mengubah Draft atau menghapus modul."}
          </p>
        </div>

        <div className="mb-4 flex shrink-0 flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <InputField
              label="Cari Nama atau Slug Modul"
              placeholder="Ketik nama modul (contoh: array, sorting)..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              icon={<Search size={16} />}
              iconPosition="left"
              fullWidth
            />
          </div>

          <div className="w-full sm:w-52">
            <SelectField
              label="Filter Jalur (Source)"
              fullWidth
              value={sourceFilter}
              onChange={(val) => {
                setSourceFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { label: "Semua Jalur", value: "all" },
                { label: "Template (Customizer + Kode)", value: "template" },
                { label: "Custom (Monaco IDE)", value: "custom" },
              ]}
            />
          </div>

          <div className="w-full sm:w-44">
            <SelectField
              label="Filter Status Modul"
              fullWidth
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setCurrentPage(1);
              }}
              options={[
                { label: "Semua Status", value: "all" },
                { label: "Active", value: "active" },
                { label: "Draft", value: "draft" },
                { label: "Disabled", value: "disabled" },
              ]}
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-[#E8E8E8]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E8E8E8] bg-[#FAFCFF] text-xs font-semibold uppercase tracking-wide text-[#606876]">
                <th className="px-4 py-2.5">Nama &amp; Slug Modul</th>
                <th className="px-4 py-2.5">Jalur Pembuatan</th>
                <th className="px-4 py-2.5">Versi Terakhir</th>
                <th className="px-4 py-2.5">Status Modul</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E8E8]">
              {paginatedModules.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#606876]">
                    Belum ada modul game yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                paginatedModules.map((row) => {
                  const canManage = isAdmin || (row.isOwner !== undefined ? row.isOwner : row.createdBy === user?.userId);
                  const isBusyFork = duplicatingId === row.id;
                  const studioVersionId = row.latestVersionId ?? row.publishedVersionId;
                  const studioHref = studioVersionId ? `/modules/studio/${studioVersionId}` : `/modules/${row.id}`;

                  return (
                    <tr key={row.id} className="transition-colors hover:bg-[#FAFCFF]/70">
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canManage ? (
                            <Link
                              href={`/modules/${row.id}`}
                              className="font-semibold leading-tight text-[#11181C] no-underline hover:text-[#277BC0]"
                            >
                              {row.name}
                            </Link>
                          ) : (
                            <span className="font-semibold leading-tight text-[#11181C]">{row.name}</span>
                          )}
                          {!canManage && (
                            <Badge color="disabled-outline" size="sm">
                              Read-Only
                            </Badge>
                          )}
                        </div>
                        <code className="text-xs leading-tight text-[#606876]">{row.slug}</code>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge color={row.source === "custom" ? "accent-outline" : "primary-outline"} size="sm">
                          {row.source === "custom" ? "Custom (Monaco)" : `Template: ${row.templateName ?? row.templateId}`}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-[#11181C]">
                            v{row.latestVersion ?? "1.0.0"}
                          </span>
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
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          color={
                            row.status === "active"
                              ? "success-outline"
                              : row.status === "draft"
                                ? "warning-outline"
                                : "disabled"
                          }
                          size="sm"
                        >
                          {row.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-2">
                          {canManage ? (
                            <>
                              <Link href={`/modules/${row.id}`} className="no-underline">
                                <Button variant="primary-outline" size="sm">
                                  Versi
                                </Button>
                              </Link>
                              <Link href={studioHref} className="no-underline">
                                <Button variant="primary" size="sm" rightIcon={<ExternalLink size={13} />}>
                                  Studio
                                </Button>
                              </Link>
                              <button
                                type="button"
                                disabled={isBusyFork}
                                onClick={() => void handleDuplicateModule(row)}
                                title="Duplikat modul ke salinan baru"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#277BC0] transition-colors hover:border-[#277BC0]/40 hover:bg-[#F0F7FC] disabled:cursor-not-allowed disabled:opacity-50"
                                aria-label={`Duplikat modul ${row.name}`}
                              >
                                <Copy size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(row)}
                                title="Hapus modul"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] transition-colors hover:border-[#FB2C36]/40 hover:bg-[#FEF2F2]"
                                aria-label={`Hapus modul ${row.name}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant="neutral"
                                size="sm"
                                leftIcon={<Eye size={13} />}
                                onClick={() => void handleOpenPreview(row)}
                              >
                                Preview
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={isBusyFork}
                                leftIcon={<Copy size={13} />}
                                onClick={() => void handleDuplicateModule(row)}
                              >
                                {isBusyFork ? "Menduplikasi..." : "Duplikat"}
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={totalItems}
          startItem={startItem}
          endItem={endItem}
          itemLabel="modul"
          onPageChange={setCurrentPage}
        />
      </Card>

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

          {/* Pilihan Jalur Pembuatan (FR-20b: Terbuka untuk Guru, Developer, & Admin) */}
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
                  <span>Mode Template</span>
                </div>
                <p className="text-[11px] text-[#606876]">
                  Kustomisasi warna, gambar, audio &amp; soal ala WordPress + akses kode template di Monaco.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setNewSource("custom")}
                className={[
                  "flex cursor-pointer flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-colors",
                  newSource === "custom"
                    ? "border-[#277BC0] bg-[#E9F2F9]/60"
                    : "border-[#E8E8E8] bg-white hover:border-[#BABEC6]",
                ].join(" ")}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#11181C]">
                  <Code2 size={15} className="text-[#3674B5]" />
                  <span>Buat Game Custom (Monaco)</span>
                </div>
                <p className="text-[11px] text-[#606876]">
                  Bangun game HTML, CSS, &amp; JS dari kerangka kosong lengkap dengan SDK <code>window.Kabiru</code>.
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

      {/* Modal Preview Read-Only (Pustaka Published) */}
      <Dialog
        open={Boolean(previewModule)}
        onClose={() => {
          setPreviewModule(null);
          setPreviewPayload(null);
        }}
        showConfirmButton={Boolean(previewModule)}
        confirmText={duplicatingId === previewModule?.id ? "Menduplikasi..." : "Duplikat ke Modul Saya"}
        cancelText="Tutup"
        isLoading={duplicatingId === previewModule?.id}
        onConfirm={() => {
          if (previewModule) void handleDuplicateModule(previewModule);
        }}
        title={`Preview Read-Only: ${previewModule?.name ?? ""}`}
        description="Modul ini milik pengguna lain dan tidak dapat diedit langsung. Klik Duplikat jika ingin memodifikasi versi Anda sendiri."
        className="max-w-[780px]"
      >
        {previewModule &&
          (isLoadingPreview ? (
            <div className="flex h-[380px] items-center justify-center rounded-xl border border-[#E8E8E8] bg-[#F8FAFC] text-xs text-[#606876]">
              Memuat pratinjau modul terpublikasi...
            </div>
          ) : (
            (() => {
              const fallbackFiles = getTemplatePreviewFiles(previewModule.templateId ?? "multiple_choice");
              const html =
                previewPayload?.files.find((f) => f.relativePath === "index.html")?.content ??
                fallbackFiles.html;
              const css =
                previewPayload?.files.find((f) => f.relativePath === "style.css")?.content ??
                fallbackFiles.css;
              const js =
                previewPayload?.files.find((f) => f.relativePath === "script.js")?.content ??
                fallbackFiles.js;

              return (
                <SandboxPreviewPlayer
                  title={`Preview: ${previewModule.name}`}
                  html={html}
                  css={css}
                  js={js}
                  config={previewPayload?.config ?? {}}
                  maxScore={previewPayload?.maxScore ?? 100}
                  height={400}
                />
              );
            })()
          ))}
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
