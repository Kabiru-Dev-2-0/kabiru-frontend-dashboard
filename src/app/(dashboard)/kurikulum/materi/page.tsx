"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookOpen,
  Eye,
  FileEdit,
  FileText,
  Layers,
  Plus,
  Trash2,
} from "lucide-react";
import { CurriculumFilterBar } from "@/components/kurikulum/CurriculumFilterBar";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import DialogConfirmation from "@/components/ui/DialogConfirmation";
import { InputField } from "@/components/ui/InputField";
import { useCurriculumSelector } from "@/hooks/useCurriculumSelector";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import {
  CreateSubjectSchema,
  CreateTopicSchema,
  type ContentStatusDto,
  type MaterialListItemDto,
  type SubjectItemDto,
  type TopicItemDto,
} from "@/types/learning";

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

export default function KurikulumMateriPage() {
  const {
    selectedLevel,
    subjects,
    topics,
    materials,
    selectedSubjectId,
    selectedTopicId,
    activeSubject,
    activeTopic,
    setSubjects,
    setTopics,
    setMaterials,
    setSelectedSubjectId,
    setSelectedTopicId,
    handleSelectLevel,
    handleSelectSubject,
    handleSelectTopic,
  } = useCurriculumSelector();

  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  // Modal Mapel
  const [isSubjectModalOpen, setIsSubjectModalOpen] = React.useState(false);
  const [subjectName, setSubjectName] = React.useState("");
  const [isCreatingSubject, setIsCreatingSubject] = React.useState(false);

  // Modal Topik
  const [isTopicModalOpen, setIsTopicModalOpen] = React.useState(false);
  const [topicNumber, setTopicNumber] = React.useState(1);
  const [topicTitle, setTopicTitle] = React.useState("");
  const [topicDesc, setTopicDesc] = React.useState("");
  const [isCreatingTopic, setIsCreatingTopic] = React.useState(false);

  // Status toggle & Delete Materi
  const [togglingMaterialId, setTogglingMaterialId] = React.useState<string | null>(null);
  const [deleteMaterialTarget, setDeleteMaterialTarget] = React.useState<MaterialListItemDto | null>(null);
  const [isDeletingMaterial, setIsDeletingMaterial] = React.useState(false);

  const nextMaterialNumber = React.useMemo(
    () => materials.reduce((max, m) => Math.max(max, m.number), 0) + 1,
    [materials],
  );

  const createMaterialHref = React.useMemo(() => {
    if (!selectedTopicId) return "/kurikulum/materi/baru";
    const qs = new URLSearchParams({
      topicId: selectedTopicId,
      nextNumber: String(nextMaterialNumber),
    });
    if (activeTopic?.title) qs.set("topicTitle", activeTopic.title);
    return `/kurikulum/materi/baru?${qs.toString()}`;
  }, [selectedTopicId, nextMaterialNumber, activeTopic]);

  const handleCreateSubject = async () => {
    const parsed = CreateSubjectSchema.safeParse({
      educationLevelCode: selectedLevel,
      name: subjectName,
    });
    if (!parsed.success) {
      setFeedback({ type: "fail", message: parsed.error.issues[0]?.message ?? "Nama mata pelajaran tidak valid." });
      return;
    }

    setIsCreatingSubject(true);
    try {
      const res = await apiFetch<SubjectItemDto>("/api/learning/subjects", {
        method: "POST",
        body: parsed.data,
      });
      if (res.data) {
        setSubjects((prev) => [...prev, res.data]);
        setSelectedSubjectId(res.data.id);
      }
      setSubjectName("");
      setIsSubjectModalOpen(false);
      setFeedback({
        type: "success",
        message: `Mata pelajaran "${parsed.data.name}" (${selectedLevel}) berhasil ditambahkan.`,
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        const simSubject: SubjectItemDto = {
          id: `11111111-1111-4111-8111-${Math.floor(100000000000 + Math.random() * 899999999999)}`,
          educationLevelId: `level-${selectedLevel}`,
          educationLevelCode: selectedLevel,
          name: parsed.data.name,
          publishedTopicCount: 0,
        };
        setSubjects((prev) => [...prev, simSubject]);
        setSelectedSubjectId(simSubject.id);
        setSubjectName("");
        setIsSubjectModalOpen(false);
        setFeedback({
          type: "success",
          message: `Mata pelajaran "${parsed.data.name}" (${selectedLevel}) ditambahkan pada sesi simulasi.`,
        });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menambahkan mata pelajaran.",
        });
      }
    } finally {
      setIsCreatingSubject(false);
    }
  };

  const openCreateTopicModal = () => {
    const nextNum = topics.reduce((max, t) => Math.max(max, t.number), 0) + 1;
    setTopicNumber(nextNum);
    setTopicTitle("");
    setTopicDesc("");
    setIsTopicModalOpen(true);
  };

  const handleCreateTopic = async () => {
    const parsed = CreateTopicSchema.safeParse({
      subjectId: selectedSubjectId,
      number: topicNumber,
      title: topicTitle,
      description: topicDesc || null,
      status: "published",
    });
    if (!parsed.success) {
      setFeedback({ type: "fail", message: parsed.error.issues[0]?.message ?? "Input topik tidak valid." });
      return;
    }

    setIsCreatingTopic(true);
    try {
      const res = await apiFetch<TopicItemDto>("/api/learning/topics", {
        method: "POST",
        body: parsed.data,
      });
      if (res.data) {
        setTopics((prev) => [...prev, res.data]);
        setSelectedTopicId(res.data.id);
      }
      setIsTopicModalOpen(false);
      setFeedback({ type: "success", message: `Topik "${topicTitle}" berhasil ditambahkan.` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        const simTopic: TopicItemDto = {
          id: `11111111-1111-4111-8111-${Math.floor(100000000000 + Math.random() * 899999999999)}`,
          subjectId: selectedSubjectId,
          subjectName: activeSubject?.name ?? "Informatika",
          number: topicNumber,
          title: topicTitle,
          description: topicDesc || null,
          coverAsset: null,
          status: "published",
          publishedMaterialCount: 0,
        };
        setTopics((prev) => [...prev, simTopic]);
        setSelectedTopicId(simTopic.id);
        setIsTopicModalOpen(false);
        setFeedback({ type: "success", message: `Topik "${topicTitle}" ditambahkan pada sesi simulasi.` });
      } else {
        setFeedback({ type: "fail", message: error instanceof Error ? error.message : "Gagal membuat topik." });
      }
    } finally {
      setIsCreatingTopic(false);
    }
  };

  const handleToggleMaterialStatus = async (material: MaterialListItemDto) => {
    const nextStatus: ContentStatusDto = material.status === "published" ? "draft" : "published";
    setTogglingMaterialId(material.id);
    try {
      await apiFetch(`/api/learning/materials/${material.id}`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      const now = new Date().toISOString();
      setMaterials((prev) =>
        prev.map((m) => (m.id === material.id ? { ...m, status: nextStatus, updatedAt: now } : m)),
      );
      setFeedback({
        type: "success",
        message: `Status materi "${material.title}" diubah menjadi ${nextStatus}.`,
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setMaterials((prev) => prev.map((m) => (m.id === material.id ? { ...m, status: nextStatus } : m)));
        setFeedback({
          type: "success",
          message: `Status materi "${material.title}" diubah menjadi ${nextStatus} (simulasi).`,
        });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal mengubah status materi.",
        });
      }
    } finally {
      setTogglingMaterialId(null);
    }
  };

  const handleConfirmDeleteMaterial = async () => {
    if (!deleteMaterialTarget) return;
    const target = deleteMaterialTarget;
    setIsDeletingMaterial(true);
    try {
      await apiFetch(`/api/learning/materials/${target.id}`, { method: "DELETE" });
      setMaterials((prev) => prev.filter((m) => m.id !== target.id));
      setDeleteMaterialTarget(null);
      setFeedback({ type: "success", message: `Materi "${target.title}" berhasil dihapus.` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setMaterials((prev) => prev.filter((m) => m.id !== target.id));
        setDeleteMaterialTarget(null);
        setFeedback({ type: "success", message: `Materi "${target.title}" dihapus dari sesi simulasi.` });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menghapus materi.",
        });
      }
    } finally {
      setIsDeletingMaterial(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Fokus: Materi & Topik */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Materi &amp; Topik</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Kelola mata pelajaran, bab pembelajaran, serta susun materi bacaan dalam format Markdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="neutral" leftIcon={<Plus size={15} />} onClick={() => setIsSubjectModalOpen(true)}>
            Mapel {selectedLevel}
          </Button>
          <Button
            variant="neutral"
            leftIcon={<Plus size={15} />}
            onClick={openCreateTopicModal}
            disabled={!selectedSubjectId}
          >
            Topik Baru
          </Button>
          {selectedTopicId ? (
            <Link href={createMaterialHref} className="no-underline">
              <Button variant="primary" leftIcon={<FileText size={15} />}>
                Tambah Materi
              </Button>
            </Link>
          ) : (
            <Button variant="primary" leftIcon={<FileText size={15} />} disabled>
              Tambah Materi
            </Button>
          )}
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

      {/* Filter Bar: Jenjang -> Mapel -> Bab/Topik */}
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

      {/* Daftar Materi Full-Width */}
      {!activeSubject ? (
        <Card padding={36} className="border-[#E8E8E8] bg-white text-center">
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E9F2F9] text-[#2370AF]">
              <Layers size={20} />
            </div>
            <h3 className="text-base font-semibold text-[#11181C]">
              Belum ada Mata Pelajaran untuk jenjang {selectedLevel}
            </h3>
            <p className="text-xs leading-relaxed text-[#606876]">
              Tambahkan mata pelajaran pertama untuk mulai menyusun bab dan materi jenjang {selectedLevel}.
            </p>
            <Button variant="primary" leftIcon={<Plus size={15} />} onClick={() => setIsSubjectModalOpen(true)}>
              Tambah Mapel {selectedLevel}
            </Button>
          </div>
        </Card>
      ) : !activeTopic ? (
        <Card padding={36} className="border-[#E8E8E8] bg-white text-center">
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E9F2F9] text-[#2370AF]">
              <BookOpen size={20} />
            </div>
            <h3 className="text-base font-semibold text-[#11181C]">
              Belum ada Bab / Topik pada {activeSubject.name}
            </h3>
            <p className="text-xs leading-relaxed text-[#606876]">
              Buat bab atau topik terlebih dahulu untuk mulai menulis materi bacaan.
            </p>
            <Button variant="primary" leftIcon={<Plus size={15} />} onClick={openCreateTopicModal}>
              Tambah Topik Pertama
            </Button>
          </div>
        </Card>
      ) : (
        <Card padding={20} className="space-y-4 border-[#E8E8E8] bg-white">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EEF1F5] pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#2370AF]">
                  Bab {activeTopic.number}
                </span>
                <Badge
                  color={activeTopic.status === "published" ? "success-outline" : "warning-outline"}
                  size="sm"
                >
                  {activeTopic.status}
                </Badge>
              </div>
              <h2 className="mt-1 text-base font-bold text-[#11181C]">{activeTopic.title}</h2>
              {activeTopic.description && (
                <p className="mt-0.5 text-xs text-[#606876]">{activeTopic.description}</p>
              )}
            </div>

            <span className="text-xs font-medium text-[#888E9B]">{materials.length} materi</span>
          </div>

          {materials.length === 0 ? (
            <div className="py-12 text-center">
              <FileText size={28} className="mx-auto mb-2.5 text-[#B4BAC5]" />
              <p className="text-sm font-semibold text-[#11181C]">Belum ada materi di topik ini</p>
              <p className="mt-1 text-xs text-[#606876]">
                Mulai tulis materi bacaan dengan format Markdown.
              </p>
              <div className="mt-4 flex justify-center">
                <Link href={createMaterialHref} className="no-underline">
                  <Button size="sm" variant="primary" leftIcon={<Plus size={14} />}>
                    Tambah Materi
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E8E8E8]">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E8E8E8] bg-[#FAFCFF] text-xs font-semibold uppercase tracking-wide text-[#606876]">
                    <th className="w-16 px-4 py-2.5">No.</th>
                    <th className="px-4 py-2.5">Judul Materi &amp; Capaian Belajar</th>
                    <th className="w-28 px-4 py-2.5">Status</th>
                    <th className="w-36 px-4 py-2.5">Diperbarui</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5] bg-white">
                  {materials.map((mat) => {
                    const isPublished = mat.status === "published";
                    const isToggling = togglingMaterialId === mat.id;

                    return (
                      <tr key={mat.id} className="transition-colors hover:bg-[#FAFCFF]">
                        <td className="px-4 py-3.5 align-middle">
                          <span className="inline-flex rounded-md bg-[#E9F2F9] px-2 py-0.5 text-xs font-bold text-[#1C5788]">
                            #{mat.number}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <Link
                            href={`/kurikulum/materi/${mat.id}`}
                            className="font-semibold text-[#11181C] no-underline transition-colors hover:text-[#2370AF]"
                          >
                            {mat.title}
                          </Link>
                          {mat.learningOutcome && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-[#606876]">
                              {mat.learningOutcome}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <Badge
                            color={
                              isPublished
                                ? "success-outline"
                                : mat.status === "draft"
                                  ? "warning-outline"
                                  : "disabled"
                            }
                            size="sm"
                          >
                            {mat.status}
                          </Badge>
                        </td>

                        <td className="px-4 py-3.5 align-middle text-xs text-[#606876]">
                          {formatShortDate(mat.updatedAt)}
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link href={`/kurikulum/materi/${mat.id}`} className="no-underline">
                              <Button size="sm" variant="neutral" leftIcon={<Eye size={13} />}>
                                Detail
                              </Button>
                            </Link>
                            <Link href={`/kurikulum/materi/${mat.id}/edit`} className="no-underline">
                              <Button size="sm" variant="primary-outline" leftIcon={<FileEdit size={13} />}>
                                Edit
                              </Button>
                            </Link>
                            <Button
                              size="sm"
                              variant={isPublished ? "warning-outline" : "success-outline"}
                              disabled={isToggling}
                              onClick={() => handleToggleMaterialStatus(mat)}
                            >
                              {isToggling ? "..." : isPublished ? "Draft" : "Publish"}
                            </Button>
                            <button
                              type="button"
                              onClick={() => setDeleteMaterialTarget(mat)}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] transition-colors hover:border-[#FBC4C7] hover:bg-[#FFF5F5]"
                              aria-label={`Hapus materi ${mat.title}`}
                              title="Hapus Materi"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Modal Tambah Mata Pelajaran */}
      <Dialog
        open={isSubjectModalOpen}
        onClose={() => setIsSubjectModalOpen(false)}
        onConfirm={handleCreateSubject}
        isLoading={isCreatingSubject}
        title={`Tambah Mata Pelajaran (${selectedLevel})`}
        description={`Mata pelajaran baru akan ditambahkan pada jenjang ${selectedLevel}.`}
        confirmText="Simpan Mapel"
      >
        <InputField
          label="Nama Mata Pelajaran"
          requiredMark
          placeholder={selectedLevel === "SD" ? "Contoh: Logika & Koding Dasar" : "Contoh: Informatika"}
          value={subjectName}
          onChange={(e) => setSubjectName(e.target.value)}
          fullWidth
        />
      </Dialog>

      {/* Modal Buat Topik Baru */}
      <Dialog
        open={isTopicModalOpen}
        onClose={() => setIsTopicModalOpen(false)}
        onConfirm={handleCreateTopic}
        isLoading={isCreatingTopic}
        title={`Tambah Bab / Topik Baru (${selectedLevel})`}
        confirmText="Simpan Topik"
      >
        <div className="space-y-3">
          <InputField
            label="Nomor Urut Bab"
            type="number"
            min={1}
            value={String(topicNumber)}
            onChange={(e) => setTopicNumber(Number(e.target.value) || 1)}
            fullWidth
          />
          <InputField
            label="Judul Topik"
            requiredMark
            placeholder="Contoh: Algoritma Pencarian & Pengurutan"
            value={topicTitle}
            onChange={(e) => setTopicTitle(e.target.value)}
            fullWidth
          />
          <InputField
            label="Deskripsi Singkat"
            value={topicDesc}
            onChange={(e) => setTopicDesc(e.target.value)}
            fullWidth
          />
        </div>
      </Dialog>

      {/* Konfirmasi Hapus Materi */}
      <DialogConfirmation
        open={Boolean(deleteMaterialTarget)}
        onClose={() => setDeleteMaterialTarget(null)}
        onConfirm={handleConfirmDeleteMaterial}
        isLoading={isDeletingMaterial}
        variant="danger"
        title="Hapus Materi Bacaan?"
        description={
          deleteMaterialTarget
            ? `Materi "${deleteMaterialTarget.title}" akan dihapus dari daftar materi topik ini.`
            : ""
        }
        confirmText="Ya, Hapus Materi"
      />
    </div>
  );
}
