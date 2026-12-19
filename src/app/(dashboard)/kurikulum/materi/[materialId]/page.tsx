"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  FileEdit,
  Globe,
  Trash2,
} from "lucide-react";
import { MarkdownPreview } from "@/components/kurikulum/MarkdownPreview";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DialogConfirmation from "@/components/ui/DialogConfirmation";
import { MOCK_MATERIAL_AUTHORING } from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { ContentStatusDto, MaterialAuthoringDetailDto } from "@/types/learning";

function formatShortDate(iso?: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function KurikulumMateriDetailPage() {
  const params = useParams<{ materialId: string }>();
  const router = useRouter();
  const materialId = params.materialId;

  const [detail, setDetail] = React.useState<MaterialAuthoringDetailDto | null>(null);
  const [loadedId, setLoadedId] = React.useState<string | null>(null);
  const [isToggling, setIsToggling] = React.useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  React.useEffect(() => {
    if (!materialId) return;
    let active = true;

    apiFetch<MaterialAuthoringDetailDto>(`/api/learning/materials/${materialId}/authoring`)
      .then((res) => {
        if (!active) return;
        setDetail(res.data ?? null);
        setLoadedId(materialId);
      })
      .catch(() => {
        if (!active) return;
        setDetail(MOCK_MATERIAL_AUTHORING[materialId] ?? null);
        setLoadedId(materialId);
      });

    return () => {
      active = false;
    };
  }, [materialId]);

  const isLoading = loadedId !== materialId;

  const handleToggleStatus = async () => {
    if (!detail) return;
    const nextStatus: ContentStatusDto = detail.status === "published" ? "draft" : "published";
    setIsToggling(true);
    try {
      await apiFetch(`/api/learning/materials/${detail.id}`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      setDetail((prev) => (prev ? { ...prev, status: nextStatus, updatedAt: new Date().toISOString() } : prev));
      setFeedback({
        type: "success",
        message: `Status materi diubah menjadi ${nextStatus}.`,
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setDetail((prev) => (prev ? { ...prev, status: nextStatus } : prev));
        setFeedback({ type: "success", message: `Status materi diubah menjadi ${nextStatus} (simulasi).` });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal mengubah status materi.",
        });
      }
    } finally {
      setIsToggling(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!detail) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/learning/materials/${detail.id}`, { method: "DELETE" });
      router.push("/kurikulum/materi");
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        router.push("/kurikulum/materi");
        return;
      }
      setIsDeleteOpen(false);
      setFeedback({
        type: "fail",
        message: error instanceof Error ? error.message : "Gagal menghapus materi.",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Bar Navigasi Kembali & Aksi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/kurikulum/materi"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#606876] no-underline transition-colors hover:text-[#2370AF]"
        >
          <ArrowLeft size={14} />
          <span>Kembali ke Daftar Materi</span>
        </Link>

        {detail && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={detail.status === "published" ? "warning-outline" : "success-outline"}
              disabled={isToggling}
              onClick={handleToggleStatus}
            >
              {isToggling ? "Menyimpan..." : detail.status === "published" ? "Jadikan Draft" : "Publish"}
            </Button>
            <Link href={`/kurikulum/materi/${detail.id}/edit`} className="no-underline">
              <Button size="sm" variant="primary" leftIcon={<FileEdit size={14} />}>
                Edit Markdown
              </Button>
            </Link>
            <Button
              size="sm"
              variant="error-outline"
              leftIcon={<Trash2 size={14} />}
              onClick={() => setIsDeleteOpen(true)}
            >
              Hapus
            </Button>
          </div>
        )}
      </div>

      {feedback && (
        <Alert
          variant={feedback.type}
          title={feedback.type === "success" ? "Berhasil" : "Perhatian"}
          description={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {isLoading ? (
        <Card padding={40} className="border-[#E8E8E8] bg-white text-center text-xs text-[#888E9B]">
          Memuat detail materi...
        </Card>
      ) : !detail ? (
        <Card padding={40} className="border-[#E8E8E8] bg-white text-center">
          <p className="text-sm font-semibold text-[#11181C]">Materi tidak ditemukan</p>
          <p className="mt-1 text-xs text-[#606876]">
            Materi mungkin sudah dihapus atau ID tidak valid.
          </p>
          <div className="mt-4 flex justify-center">
            <Link href="/kurikulum/materi" className="no-underline">
              <Button size="sm" variant="primary">
                Kembali ke Daftar Materi
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card padding={28} className="space-y-6 border-[#E8E8E8] bg-white">
          {/* Header Metadata Materi */}
          <div className="space-y-3 border-b border-[#EEF1F5] pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge color="primary-outline" size="sm">
                Materi #{detail.number}
              </Badge>
              <Badge color={detail.status === "published" ? "success" : "warning"} size="sm">
                {detail.status === "published" ? (
                  <span className="inline-flex items-center gap-1">
                    <Globe size={11} /> Published
                  </span>
                ) : (
                  detail.status
                )}
              </Badge>
              <span className="text-xs text-[#888E9B]">
                Diperbarui {formatShortDate(detail.updatedAt)}
              </span>
            </div>

            <h1 className="font-encode text-2xl font-bold text-[#11181C]">{detail.title}</h1>

            {detail.description && (
              <p className="text-sm leading-relaxed text-[#606876]">{detail.description}</p>
            )}

            {detail.learningOutcome && (
              <div className="flex items-start gap-2 rounded-xl border border-[#D8F3E8] bg-[#F3FCF8] px-4 py-3 text-xs text-[#1D5C46]">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#00BC7D]" />
                <div>
                  <strong className="font-semibold">Capaian Pembelajaran:</strong> {detail.learningOutcome}
                </div>
              </div>
            )}
          </div>

          {/* Konten Markdown Lega */}
          <div className="max-w-4xl">
            <MarkdownPreview content={detail.content} />
          </div>

          {detail.summary && (
            <div className="max-w-4xl rounded-xl border border-[#D8E7F5] bg-[#F5F9FD] px-4 py-3.5 text-xs leading-relaxed text-[#3A3F48]">
              <span className="font-semibold text-[#1C5788]">Ringkasan Materi: </span>
              {detail.summary}
            </div>
          )}
        </Card>
      )}

      <DialogConfirmation
        open={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
        variant="danger"
        title="Hapus Materi Bacaan?"
        description={
          detail ? `Materi "${detail.title}" akan dihapus dari topik ini.` : ""
        }
        confirmText="Ya, Hapus Materi"
      />
    </div>
  );
}
