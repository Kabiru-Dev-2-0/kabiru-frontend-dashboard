"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy, ExternalLink, GitBranch, Plus, Save } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Breadcrumbs } from "@/components/ui/BreadCrumbs";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import Dialog from "@/components/ui/Dialog";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import { MOCK_MODULE_DETAILS } from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type {
  GameModuleDetailDto,
  GameModuleVersionDetailDto,
  GameModuleVersionSummaryDto,
  ModuleStatusDto,
} from "@/types/game";

function suggestNextSemver(latestVersion?: string): string {
  if (!latestVersion) return "1.0.0";
  const parts = latestVersion.split(".").map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return "1.0.1";
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

export default function ModuleDetailPage() {
  const params = useParams<{ moduleId: string }>();
  const router = useRouter();
  const moduleId = params.moduleId;

  const fallbackDetail =
    MOCK_MODULE_DETAILS[moduleId] ?? MOCK_MODULE_DETAILS["11111111-1111-4111-8111-111111111701"];

  const [detail, setDetail] = React.useState<GameModuleDetailDto>(fallbackDetail);
  const [editName, setEditName] = React.useState(fallbackDetail.name);
  const [editDesc, setEditDesc] = React.useState(fallbackDetail.description ?? "");
  const [editStatus, setEditStatus] = React.useState<ModuleStatusDto>(fallbackDetail.status);
  const [isSavingMeta, setIsSavingMeta] = React.useState(false);
  const [copiedVersionId, setCopiedVersionId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  // Modal Buat Draft Versi Baru
  const [isVersionModalOpen, setIsVersionModalOpen] = React.useState(false);
  const [newVersionSemver, setNewVersionSemver] = React.useState("1.1.0");
  const [isCreatingVersion, setIsCreatingVersion] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    apiFetch<GameModuleDetailDto>(`/api/game/modules/${moduleId}`)
      .then((res) => {
        if (active && res.data) {
          setDetail(res.data);
          setEditName(res.data.name);
          setEditDesc(res.data.description ?? "");
          setEditStatus(res.data.status);
        }
      })
      .catch(() => {
        // Gunakan fallbackDetail
      });
    return () => {
      active = false;
    };
  }, [moduleId]);

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIsSavingMeta(true);
    try {
      const res = await apiFetch<GameModuleDetailDto>(`/api/game/modules/${moduleId}`, {
        method: "PATCH",
        body: {
          name: editName,
          description: editDesc || null,
          status: editStatus,
        },
      });
      if (res.data) setDetail(res.data);
      setFeedback({ type: "success", message: "Metadata modul berhasil diperbarui." });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setDetail((prev) => ({
          ...prev,
          name: editName,
          description: editDesc || null,
          status: editStatus,
        }));
        setFeedback({ type: "success", message: "Metadata modul diperbarui pada sesi simulasi." });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal memperbarui metadata modul.",
        });
      }
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handleCreateDraftVersion = async () => {
    if (!/^\d+\.\d+\.\d+$/.test(newVersionSemver.trim())) {
      setFeedback({ type: "fail", message: "Versi harus berformat semver x.y.z (contoh: 1.1.0)." });
      return;
    }

    setIsCreatingVersion(true);
    try {
      const res = await apiFetch<GameModuleVersionDetailDto>(`/api/game/modules/${moduleId}/versions`, {
        method: "POST",
        body: {
          version: newVersionSemver.trim(),
          config: {},
        },
      });
      setIsVersionModalOpen(false);
      if (res.data?.id) {
        router.push(`/modules/studio/${res.data.id}`);
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        const simId = detail.versions[0]?.id ?? "11111111-1111-4111-8111-111111111702";
        setIsVersionModalOpen(false);
        router.push(`/modules/studio/${simId}`);
        return;
      }
      setFeedback({
        type: "fail",
        message: error instanceof Error ? error.message : "Gagal membuat draft versi baru.",
      });
    } finally {
      setIsCreatingVersion(false);
    }
  };

  const copyVersionId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedVersionId(id);
    setTimeout(() => setCopiedVersionId(null), 2000);
  };

  const versionColumns: DataTableColumn<GameModuleVersionSummaryDto>[] = [
    {
      key: "version",
      header: "Versi (Semver)",
      rowHeader: true,
      width: "16%",
      render: (row) => <span className="font-mono text-xs font-bold text-[#11181C]">v{row.version}</span>,
    },
    {
      key: "status",
      header: "Status Versi",
      width: "16%",
      render: (row) => (
        <Badge
          color={row.status === "published" ? "success" : row.status === "draft" ? "warning" : "disabled"}
          size="sm"
        >
          {row.status === "published" ? "Published (Immutable)" : row.status}
        </Badge>
      ),
    },
    {
      key: "id",
      header: "gameModuleVersionId (Untuk Quiz / Side Quest)",
      width: "34%",
      render: (row) => (
        <div className="flex items-center gap-2">
          <code className="rounded bg-[#F0F1F3] px-2 py-0.5 text-[11px] text-[#3A3F48]">{row.id}</code>
          <button
            type="button"
            onClick={() => copyVersionId(row.id)}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#D1D3D8] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#277BC0] hover:bg-[#E9F2F9]"
          >
            {copiedVersionId === row.id ? <Check size={12} /> : <Copy size={12} />}
            <span>{copiedVersionId === row.id ? "Tersalin" : "Salin ID"}</span>
          </button>
        </div>
      ),
    },
    {
      key: "publishedAt",
      header: "Waktu Publikasi",
      width: "16%",
      render: (row) => (
        <span className="text-xs text-[#606876]">
          {row.publishedAt ? new Date(row.publishedAt).toLocaleDateString("id-ID") : "Belum dipublikasikan"}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Aksi",
      align: "right",
      width: "18%",
      render: (row) => (
        <Link href={`/modules/studio/${row.id}`} className="no-underline">
          <Button variant="primary" rightIcon={<ExternalLink size={13} />}>
            {row.status === "draft" ? "Edit di Studio" : "Buka & Preview"}
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Breadcrumbs
            items={[
              { label: "Dashboard", href: "/dashboard" },
              { label: "Modul Game", href: "/modules" },
              { label: detail.name },
            ]}
          />
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-[#11181C]">{detail.name}</h1>
            <Badge color={detail.source === "custom" ? "accent-outline" : "primary-outline"} size="sm">
              {detail.source === "custom" ? "Custom Code" : `Template: ${detail.templateName ?? detail.templateId}`}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link href="/modules" className="no-underline">
            <Button variant="primary-outline" leftIcon={<ArrowLeft size={15} />}>
              Kembali
            </Button>
          </Link>
          <Button
            variant="primary"
            leftIcon={<Plus size={15} />}
            onClick={() => {
              setNewVersionSemver(suggestNextSemver(detail.versions[0]?.version));
              setIsVersionModalOpen(true);
            }}
          >
            Buat Draft Versi Baru
          </Button>
        </div>
      </div>

      {feedback && (
        <Alert
          variant={feedback.type}
          title={feedback.type === "success" ? "Berhasil" : "Perhatian"}
          description={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Form Metadata Modul */}
      <Card padding={22} className="border-[#E8E8E8] bg-white">
        <h2 className="mb-4 text-base font-bold text-[#11181C]">Metadata Modul Game</h2>
        <form onSubmit={handleSaveMetadata} className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <InputField
              label="Nama Modul"
              requiredMark
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              fullWidth
            />
          </div>
          <div className="md:col-span-4">
            <InputField
              label="Deskripsi Singkat"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              fullWidth
            />
          </div>
          <div className="md:col-span-3">
            <SelectField
              label="Status Modul"
              fullWidth
              value={editStatus}
              onChange={(val) => setEditStatus(val as ModuleStatusDto)}
              options={[
                { label: "Active (Dapat Dipakai)", value: "active" },
                { label: "Draft", value: "draft" },
                { label: "Disabled", value: "disabled" },
              ]}
            />
          </div>
          <div className="flex justify-end md:col-span-12">
            <Button type="submit" variant="primary" disabled={isSavingMeta} leftIcon={<Save size={15} />}>
              {isSavingMeta ? "Menyimpan..." : "Simpan Perubahan Metadata"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Tabel Riwayat Versi Semver */}
      <Card padding={22} className="border-[#E8E8E8] bg-white">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <GitBranch size={18} className="text-[#277BC0]" />
              <h2 className="text-base font-bold text-[#11181C]">Riwayat Versi Modul (Immutable Versioning)</h2>
            </div>
            <p className="mt-0.5 text-xs text-[#606876]">
              Salin <code>gameModuleVersionId</code> dari versi berstatus <strong>Published</strong> untuk dipasang pada soal Quiz di menu Kurikulum SMA.
            </p>
          </div>
        </div>

        <DataTable columns={versionColumns} data={detail.versions} emptyMessage="Belum ada versi untuk modul ini." />
      </Card>

      {/* Modal Buat Draft Versi Baru */}
      <Dialog
        open={isVersionModalOpen}
        onClose={() => setIsVersionModalOpen(false)}
        onConfirm={handleCreateDraftVersion}
        isLoading={isCreatingVersion}
        title="Buat Draft Versi Baru"
        description="Versi baru akan menyalin konfigurasi/kode dari versi terakhir sebagai draft yang dapat Anda edit di Studio."
        confirmText="Buat Draft & Buka Studio"
      >
        <InputField
          label="Nomor Versi Semver (x.y.z)"
          requiredMark
          placeholder="1.1.0"
          value={newVersionSemver}
          onChange={(e) => setNewVersionSemver(e.target.value)}
          fullWidth
        />
      </Dialog>
    </div>
  );
}
