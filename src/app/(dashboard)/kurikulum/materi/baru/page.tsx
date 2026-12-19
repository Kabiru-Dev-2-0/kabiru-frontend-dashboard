"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CurriculumFilterBar } from "@/components/kurikulum/CurriculumFilterBar";
import {
  MaterialEditorWorkspace,
  type MaterialWorkspaceValues,
} from "@/components/kurikulum/MaterialEditorWorkspace";
import { Alert } from "@/components/ui/Alert";
import { useCurriculumSelector } from "@/hooks/useCurriculumSelector";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { MaterialListItemDto } from "@/types/learning";

function CreateMaterialContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryTopicId = searchParams.get("topicId") ?? "";
  const queryTopicTitle = searchParams.get("topicTitle") ?? "";
  const queryNextNumber = Number(searchParams.get("nextNumber")) || 1;

  const {
    selectedLevel,
    subjects,
    topics,
    selectedSubjectId,
    selectedTopicId,
    activeTopic,
    handleSelectLevel,
    handleSelectSubject,
    handleSelectTopic,
  } = useCurriculumSelector();

  const effectiveTopicId = queryTopicId || selectedTopicId;
  const effectiveTopicTitle = queryTopicTitle || activeTopic?.title || "";

  const [isSaving, setIsSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const handleSave = async (values: MaterialWorkspaceValues) => {
    if (!effectiveTopicId) {
      setErrorMessage("Pilih Bab / Topik terlebih dahulu sebelum menyimpan materi.");
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);
    try {
      const res = await apiFetch<MaterialListItemDto>("/api/learning/materials", {
        method: "POST",
        body: {
          topicId: effectiveTopicId,
          number: values.number,
          title: values.title,
          description: values.description || null,
          learningOutcome: values.learningOutcome || null,
          summary: values.summary || null,
          content: values.content,
          status: values.status,
        },
      });
      if (res.data?.id) {
        router.push(`/kurikulum/materi/${res.data.id}`);
        return;
      }
      router.push("/kurikulum/materi");
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        router.push("/kurikulum/materi");
        return;
      }
      setErrorMessage(error instanceof Error ? error.message : "Gagal menyimpan materi baru.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Link
          href="/kurikulum/materi"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#606876] no-underline transition-colors hover:text-[#2370AF]"
        >
          <ArrowLeft size={14} />
          <span>Kembali ke Daftar Materi</span>
        </Link>

        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Tambah Materi Baru</h1>
          <p className="mt-1 text-xs text-[#606876]">
            {effectiveTopicTitle
              ? `Menambahkan materi baru pada topik "${effectiveTopicTitle}".`
              : "Pilih topik pembelajaran lalu tulis konten materi dalam format Markdown."}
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

      {/* Tampilkan pemilih topik jika halaman dibuka langsung tanpa query topicId */}
      {!queryTopicId && (
        <CurriculumFilterBar
          mode="topic"
          selectedLevel={selectedLevel}
          subjects={subjects}
          topics={topics}
          selectedSubjectId={selectedSubjectId}
          selectedTopicId={selectedTopicId}
          onSelectLevel={handleSelectLevel}
          onSelectSubject={handleSelectSubject}
          onSelectTopic={handleSelectTopic}
        />
      )}

      <MaterialEditorWorkspace
        mode="create"
        topicId={effectiveTopicId}
        initialValues={{
          number: queryNextNumber,
          title: "",
          description: "",
          learningOutcome: "",
          summary: "",
          content: "",
          status: "draft",
        }}
        isSaving={isSaving}
        onCancel={() => router.push("/kurikulum/materi")}
        onSave={handleSave}
      />
    </div>
  );
}

export default function KurikulumMateriCreatePage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-[#E8E8E8] bg-white p-8 text-center text-xs text-[#606876]">
          Memuat editor materi baru...
        </div>
      }
    >
      <CreateMaterialContent />
    </React.Suspense>
  );
}
