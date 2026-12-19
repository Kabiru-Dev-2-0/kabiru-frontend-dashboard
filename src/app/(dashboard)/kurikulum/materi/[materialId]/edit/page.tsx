"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  MaterialEditorWorkspace,
  type MaterialWorkspaceValues,
} from "@/components/kurikulum/MaterialEditorWorkspace";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MOCK_MATERIAL_AUTHORING } from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { MaterialAuthoringDetailDto } from "@/types/learning";

export default function KurikulumMateriEditPage() {
  const params = useParams<{ materialId: string }>();
  const router = useRouter();
  const materialId = params.materialId;

  const [detail, setDetail] = React.useState<MaterialAuthoringDetailDto | null>(null);
  const [loadedId, setLoadedId] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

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

  const handleSave = async (values: MaterialWorkspaceValues) => {
    if (!detail) return;
    setErrorMessage(null);
    setIsSaving(true);
    try {
      await apiFetch(`/api/learning/materials/${detail.id}`, {
        method: "PATCH",
        body: {
          topicId: detail.topicId,
          number: values.number,
          title: values.title,
          description: values.description || null,
          learningOutcome: values.learningOutcome || null,
          summary: values.summary || null,
          content: values.content,
          status: values.status,
        },
      });
      router.push(`/kurikulum/materi/${detail.id}`);
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        router.push(`/kurikulum/materi/${detail.id}`);
        return;
      }
      setErrorMessage(error instanceof Error ? error.message : "Gagal menyimpan perubahan materi.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Link
          href={`/kurikulum/materi/${materialId}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#606876] no-underline transition-colors hover:text-[#2370AF]"
        >
          <ArrowLeft size={14} />
          <span>Kembali ke Detail Materi</span>
        </Link>

        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Edit Materi Bacaan</h1>
          <p className="mt-1 text-xs text-[#606876]">
            {detail ? `Mengubah konten "${detail.title}".` : "Perbarui metadata dan konten Markdown materi."}
          </p>
        </div>
      </div>

      {errorMessage && (
        <Alert
          variant="fail"
          title="Gagal Menyimpan"
          description={errorMessage}
          onClose={() => setErrorMessage(null)}
        />
      )}

      {isLoading ? (
        <Card padding={40} className="border-[#E8E8E8] bg-white text-center text-xs text-[#888E9B]">
          Memuat editor materi...
        </Card>
      ) : !detail ? (
        <Card padding={40} className="border-[#E8E8E8] bg-white text-center">
          <p className="text-sm font-semibold text-[#11181C]">Materi tidak ditemukan</p>
          <div className="mt-4 flex justify-center">
            <Link href="/kurikulum/materi" className="no-underline">
              <Button size="sm" variant="primary">
                Kembali ke Daftar Materi
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <MaterialEditorWorkspace
          key={detail.id}
          mode="edit"
          topicId={detail.topicId}
          initialValues={{
            id: detail.id,
            number: detail.number,
            title: detail.title,
            description: detail.description ?? "",
            learningOutcome: detail.learningOutcome ?? "",
            summary: detail.summary ?? "",
            content: detail.content,
            status: detail.status,
          }}
          isSaving={isSaving}
          onCancel={() => router.push(`/kurikulum/materi/${detail.id}`)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
