"use client";

import * as React from "react";
import Link from "next/link";
import {
  ExternalLink,
  Gamepad2,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { CurriculumFilterBar } from "@/components/kurikulum/CurriculumFilterBar";
import { SandboxPreviewPlayer } from "@/components/studio/SandboxPreviewPlayer";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import DialogConfirmation from "@/components/ui/DialogConfirmation";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import {
  getMockVersionDetail,
  getTemplatePreviewFiles,
  MOCK_GAME_MODULES,
  MOCK_QUIZZES,
} from "@/data/mock-studio";
import { useCurriculumSelector } from "@/hooks/useCurriculumSelector";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { GameModuleListItemDto, GamePlayerPayloadDto } from "@/types/game";
import {
  CreateTestSchema,
  type BloomLevelDto,
  type DifficultyTypeDto,
  type QuestionTypeDto,
  type QuizItemDto,
} from "@/types/learning";

const QUESTION_TYPE_LABELS: Record<string, string> = {
  multiple_choice: "Pilihan Ganda",
  sorting: "Urutkan Langkah",
  drag_drop: "Seret & Letakkan",
  fill_blank: "Isi Celah",
  checkbox: "Multi-Pilihan",
  multi_select: "Multi-Pilihan",
  code_debugger: "Cari Bug Kode",
  true_false: "Benar / Salah",
  case_study: "Studi Kasus",
  pattern_painter: "Pola Grid",
  maze_runner: "Labirin",
};

const DIFFICULTY_META: Record<
  DifficultyTypeDto,
  { label: string; dotClass: string; textClass: string }
> = {
  easy: { label: "Mudah", dotClass: "bg-[#00BC7D]", textClass: "text-[#008559]" },
  medium: { label: "Sedang", dotClass: "bg-[#E8A200]", textClass: "text-[#A66E00]" },
  hard: { label: "Sulit", dotClass: "bg-[#FB2C36]", textClass: "text-[#D92D20]" },
};

const VALID_QUIZ_TYPES = new Set<QuestionTypeDto>([
  "multiple_choice",
  "sorting",
  "drag_drop",
  "fill_blank",
  "checkbox",
  "code_debugger",
  "true_false",
]);

function formatQuestionType(type: string): string {
  return QUESTION_TYPE_LABELS[type] ?? type;
}

function resolveQuestionTypeFromTemplate(templateId?: string | null): QuestionTypeDto {
  if (templateId && VALID_QUIZ_TYPES.has(templateId as QuestionTypeDto)) {
    return templateId as QuestionTypeDto;
  }
  return "multiple_choice";
}

export default function KurikulumQuizPage() {
  const {
    selectedLevel,
    subjects,
    topics,
    materials,
    selectedSubjectId,
    selectedTopicId,
    selectedMaterialId,
    activeMaterial,
    setSelectedMaterialId,
    handleSelectLevel,
    handleSelectSubject,
    handleSelectTopic,
  } = useCurriculumSelector();

  const [modules, setModules] = React.useState<GameModuleListItemDto[]>(MOCK_GAME_MODULES);
  const [quizzes, setQuizzes] = React.useState<QuizItemDto[]>(MOCK_QUIZZES);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  // Modal Preview Runtime
  const [previewTarget, setPreviewTarget] = React.useState<{ versionId: string; testId?: string } | null>(null);
  const [playerMode, setPlayerMode] = React.useState<"preview" | "student-play">("preview");
  const [livePlayerPayload, setLivePlayerPayload] = React.useState<GamePlayerPayloadDto | null>(null);

  // Modal Pasang Quiz
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [testNumber, setTestNumber] = React.useState(1);
  const [testTitle, setTestTitle] = React.useState("");
  const [testQuestionType, setTestQuestionType] = React.useState<QuestionTypeDto>("multiple_choice");
  const [testPrompt, setTestPrompt] = React.useState("");
  const [testPoints, setTestPoints] = React.useState(20);
  const [testDifficulty, setTestDifficulty] = React.useState<DifficultyTypeDto>("medium");
  const [testBloom, setTestBloom] = React.useState<BloomLevelDto>("apply");
  const [testGameVersionId, setTestGameVersionId] = React.useState("");
  const [isCreating, setIsCreating] = React.useState(false);

  // Konfirmasi Hapus Quiz
  const [deleteTarget, setDeleteTarget] = React.useState<QuizItemDto | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Daftar modul game published untuk dropdown penautan
  React.useEffect(() => {
    let active = true;
    apiFetch<GameModuleListItemDto[]>("/api/game/modules?scope=published&page=1&limit=100")
      .then((res) => {
        if (active && Array.isArray(res.data) && res.data.length > 0) {
          setModules(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load quizzes saat materi berubah
  React.useEffect(() => {
    if (!selectedMaterialId) return;
    let active = true;
    apiFetch<QuizItemDto[]>(`/api/learning/materials/${selectedMaterialId}/quizzes`)
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setQuizzes(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedMaterialId]);

  const visibleQuizzes = React.useMemo(
    () => (selectedMaterialId ? [...quizzes].sort((a, b) => a.number - b.number) : []),
    [selectedMaterialId, quizzes],
  );

  const summary = React.useMemo(() => {
    const totalExp = visibleQuizzes.reduce((acc, q) => acc + (q.points ?? 0), 0);
    const linkedCount = visibleQuizzes.filter((q) => Boolean(q.gameModuleVersionId)).length;
    return { totalExp, linkedCount };
  }, [visibleQuizzes]);

  const publishedModules = React.useMemo(
    () => modules.filter((m) => Boolean(m.publishedVersionId)),
    [modules],
  );

  const publishedVersionOptions = React.useMemo(() => {
    if (publishedModules.length === 0) {
      return [
        {
          label: "Kuis Interaktif Akses Array — v1.0.0 (Pilihan Ganda)",
          value: "11111111-1111-4111-8111-111111111702",
        },
        {
          label: "Simulasi Urutan Langkah Bubble Sort — v1.0.0 (Urutkan Langkah)",
          value: "11111111-1111-4111-8111-111111111704",
        },
      ];
    }

    return publishedModules.map((m) => {
      const typeLabel = m.templateId ? formatQuestionType(m.templateId) : "Game Custom";
      return {
        label: `${m.name} — v${m.latestVersion ?? "1.0.0"} (${typeLabel})`,
        value: m.publishedVersionId!,
      };
    });
  }, [publishedModules]);

  const selectedModalModule = React.useMemo(
    () => publishedModules.find((m) => m.publishedVersionId === testGameVersionId) ?? null,
    [publishedModules, testGameVersionId],
  );

  const previewVersionId = previewTarget?.versionId ?? null;

  React.useEffect(() => {
    if (!previewVersionId) return;
    let active = true;
    apiFetch<GamePlayerPayloadDto>(`/api/game/player/${previewVersionId}`)
      .then((res) => {
        if (active && res.data) setLivePlayerPayload(res.data);
      })
      .catch(() => {
        if (active) setLivePlayerPayload(null);
      });
    return () => {
      active = false;
    };
  }, [previewVersionId]);

  const activeLivePayload =
    livePlayerPayload && previewVersionId && livePlayerPayload.versionId === previewVersionId
      ? livePlayerPayload
      : null;

  const previewDetail = React.useMemo(
    () => (previewVersionId ? getMockVersionDetail(previewVersionId) : null),
    [previewVersionId],
  );
  const previewFiles = React.useMemo(
    () => getTemplatePreviewFiles(previewDetail?.templateId ?? "multiple_choice"),
    [previewDetail],
  );

  const handleSelectModalGameVersion = (nextVersionId: string) => {
    const prevMod = publishedModules.find((m) => m.publishedVersionId === testGameVersionId);
    const nextMod = publishedModules.find((m) => m.publishedVersionId === nextVersionId);
    setTestGameVersionId(nextVersionId);

    if (nextMod) {
      setTestQuestionType(resolveQuestionTypeFromTemplate(nextMod.templateId));
      // Isi otomatis judul jika masih kosong atau masih mengikuti judul modul sebelumnya
      if (!testTitle.trim() || (prevMod && testTitle.trim() === prevMod.name)) {
        setTestTitle(nextMod.name);
      }
    }
  };

  const openCreateModal = () => {
    if (!selectedMaterialId) {
      setFeedback({ type: "fail", message: "Pilih Materi Bacaan terlebih dahulu." });
      return;
    }
    const nextNum = visibleQuizzes.reduce((max, q) => Math.max(max, q.number), 0) + 1;
    const firstMod = publishedModules[0] ?? null;
    const defaultVersionId = publishedVersionOptions[0]?.value ?? "";

    setFormError(null);
    setTestNumber(nextNum);
    setTestGameVersionId(defaultVersionId);
    setTestTitle(firstMod?.name ?? "");
    setTestQuestionType(resolveQuestionTypeFromTemplate(firstMod?.templateId));
    setTestPrompt("");
    setTestPoints(20);
    setTestDifficulty("medium");
    setTestBloom("apply");
    setIsModalOpen(true);
  };

  const handleCreateQuiz = async () => {
    setFormError(null);
    const parsed = CreateTestSchema.safeParse({
      materialId: selectedMaterialId,
      gameModuleVersionId: testGameVersionId || null,
      number: testNumber,
      title: testTitle,
      questionType: testQuestionType,
      prompt: testPrompt,
      points: testPoints,
      difficulty: testDifficulty,
      bloomLevel: testBloom,
      maxAttempts: 3,
      status: "published" as const,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Periksa kembali data quiz yang diisi.");
      return;
    }

    setIsCreating(true);
    try {
      await apiFetch("/api/learning/tests", { method: "POST", body: parsed.data });
      const refreshed = await apiFetch<QuizItemDto[]>(`/api/learning/materials/${selectedMaterialId}/quizzes`);
      if (Array.isArray(refreshed.data)) setQuizzes(refreshed.data);
      setIsModalOpen(false);
      setFeedback({ type: "success", message: `Quiz "${testTitle}" berhasil dipasang ke materi ini.` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        const newId = `11111111-1111-4111-8111-${Math.floor(100000000000 + Math.random() * 899999999999)}`;
        const linkedVer = getMockVersionDetail(testGameVersionId);
        setQuizzes((prev) => [
          ...prev,
          {
            id: newId,
            materialId: selectedMaterialId,
            number: testNumber,
            title: testTitle,
            questionType: testQuestionType,
            prompt: testPrompt,
            points: testPoints,
            difficulty: testDifficulty,
            bloomLevel: testBloom,
            maxAttempts: 3,
            gameModuleVersionId: testGameVersionId,
            gameModule: linkedVer
              ? {
                  versionId: linkedVer.id,
                  gameModuleId: linkedVer.gameModuleId,
                  moduleSlug: linkedVer.moduleSlug,
                  moduleName: linkedVer.moduleName,
                  source: linkedVer.source,
                  templateId: linkedVer.templateId,
                  version: linkedVer.version,
                  maxScore: 100,
                  config: linkedVer.config,
                }
              : null,
            payload: null,
          },
        ]);
        setIsModalOpen(false);
        setFeedback({ type: "success", message: `Quiz "${testTitle}" ditambahkan (simulasi).` });
      } else {
        setFormError(error instanceof Error ? error.message : "Gagal menyimpan quiz.");
      }
    } finally {
      setIsCreating(false);
    }
  };

  const handleConfirmDeleteQuiz = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/learning/tests/${target.id}`, { method: "DELETE" });
      setQuizzes((prev) => prev.filter((q) => q.id !== target.id));
      setDeleteTarget(null);
      setFeedback({ type: "success", message: `Quiz "${target.title}" berhasil dihapus dari materi.` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setQuizzes((prev) => prev.filter((q) => q.id !== target.id));
        setDeleteTarget(null);
        setFeedback({ type: "success", message: `Quiz "${target.title}" dihapus dari sesi simulasi.` });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menghapus quiz.",
        });
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Fokus: Quiz & Game */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Quiz &amp; Game</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Atur mini-game dari Game Studio yang dimainkan siswa sebagai Quiz pada setiap materi.
          </p>
        </div>

        <Button
          variant="primary"
          leftIcon={<Plus size={15} />}
          onClick={openCreateModal}
          disabled={!selectedMaterialId}
        >
          Pasang Quiz
        </Button>
      </div>

      {feedback && (
        <Alert
          variant={feedback.type}
          title={feedback.type === "success" ? "Berhasil" : "Perhatian"}
          description={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Filter Bar: Jenjang -> Mapel -> Bab -> Materi */}
      <CurriculumFilterBar
        mode="material"
        selectedLevel={selectedLevel}
        subjects={subjects}
        topics={topics}
        materials={materials}
        selectedSubjectId={selectedSubjectId}
        selectedTopicId={selectedTopicId}
        selectedMaterialId={selectedMaterialId}
        onSelectLevel={handleSelectLevel}
        onSelectSubject={handleSelectSubject}
        onSelectTopic={handleSelectTopic}
        onSelectMaterial={setSelectedMaterialId}
      />

      {/* Daftar Quiz dalam 1 Card + Tabel Minimalis (konsisten dengan Materi & Topik) */}
      {!activeMaterial ? (
        <Card padding={36} className="border-[#E8E8E8] bg-white text-center">
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E9F2F9] text-[#2370AF]">
              <Gamepad2 size={20} />
            </div>
            <h3 className="text-base font-semibold text-[#11181C]">Belum ada Materi yang dipilih</h3>
            <p className="text-xs leading-relaxed text-[#606876]">
              Buat atau pilih materi terlebih dahulu di halaman Materi &amp; Topik untuk memasang Quiz Game.
            </p>
            <Link href="/kurikulum/materi" className="no-underline">
              <Button variant="primary" size="sm">
                Buka Materi &amp; Topik
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card padding={20} className="space-y-4 border-[#E8E8E8] bg-white">
          {/* Header Konteks Materi */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EEF1F5] pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#2370AF]">
                  Materi {activeMaterial.number}
                </span>
                <Badge
                  color={activeMaterial.status === "published" ? "success-outline" : "warning-outline"}
                  size="sm"
                >
                  {activeMaterial.status}
                </Badge>
              </div>
              <h2 className="mt-1 text-base font-bold text-[#11181C]">{activeMaterial.title}</h2>
              <p className="mt-0.5 text-xs text-[#606876]">
                Siswa akan memainkan quiz di bawah ini secara berurutan setelah membaca materi ini.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#606876] tabular-nums">
              <span className="font-medium text-[#11181C]">{visibleQuizzes.length} quiz</span>
              <span className="text-[#CBD2DC]">•</span>
              <span>{summary.linkedCount} game terpasang</span>
              <span className="text-[#CBD2DC]">•</span>
              <span className="font-semibold text-[#008559]">+{summary.totalExp} EXP</span>
            </div>
          </div>

          {visibleQuizzes.length === 0 ? (
            <div className="py-12 text-center">
              <Gamepad2 size={28} className="mx-auto mb-2.5 text-[#B4BAC5]" />
              <p className="text-sm font-semibold text-[#11181C]">Belum ada Quiz di materi ini</p>
              <p className="mt-1 text-xs text-[#606876]">
                Pasang mini-game yang sudah dipublikasikan dari Game Studio agar muncul di LMS siswa.
              </p>
              <div className="mt-4 flex justify-center">
                <Button size="sm" variant="primary" leftIcon={<Plus size={14} />} onClick={openCreateModal}>
                  Pasang Quiz Pertama
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E8E8E8]">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E8E8E8] bg-[#FAFCFF] text-xs font-semibold uppercase tracking-wide text-[#606876]">
                    <th className="w-16 px-4 py-2.5">No.</th>
                    <th className="px-4 py-2.5">Quiz &amp; Instruksi</th>
                    <th className="w-[270px] px-4 py-2.5">Game Terpasang</th>
                    <th className="w-32 px-4 py-2.5">Poin &amp; Level</th>
                    <th className="w-48 px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5] bg-white">
                  {visibleQuizzes.map((qz) => {
                    const diff = DIFFICULTY_META[qz.difficulty] ?? DIFFICULTY_META.medium;
                    const typeLabel = formatQuestionType(qz.questionType);

                    return (
                      <tr key={qz.id} className="transition-colors hover:bg-[#FAFCFF]">
                        <td className="px-4 py-3.5 align-middle">
                          <span className="inline-flex rounded-md bg-[#E9F2F9] px-2 py-0.5 text-xs font-bold tabular-nums text-[#1C5788]">
                            #{qz.number}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <p className="font-semibold text-[#11181C]">{qz.title}</p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[#606876]">{qz.prompt}</p>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          {qz.gameModule ? (
                            <div className="flex items-start gap-2">
                              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#E9F2F9] text-[#2370AF]">
                                <Gamepad2 size={13} aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-[#11181C]">
                                  {qz.gameModule.moduleName}
                                </p>
                                <p className="text-[11px] text-[#606876]">
                                  {typeLabel} • v{qz.gameModule.version}
                                </p>
                              </div>
                            </div>
                          ) : qz.gameModuleVersionId ? (
                            <div className="flex items-start gap-2">
                              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#E9F2F9] text-[#2370AF]">
                                <Gamepad2 size={13} aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#11181C]">Game Tertaut</p>
                                <p className="text-[11px] text-[#606876]">{typeLabel}</p>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <p className="text-xs font-medium text-[#888E9B]">Belum dipasang game</p>
                              <p className="text-[11px] text-[#A0A7B4]">{typeLabel}</p>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <p className="text-xs font-semibold tabular-nums text-[#11181C]">
                            +{qz.points} EXP
                          </p>
                          <span className={`mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium ${diff.textClass}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${diff.dotClass}`} aria-hidden="true" />
                            {diff.label}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right align-middle">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {qz.gameModuleVersionId && (
                              <>
                                <Button
                                  size="sm"
                                  variant="neutral"
                                  leftIcon={<Play size={12} />}
                                  onClick={() => {
                                    setPlayerMode("preview");
                                    setPreviewTarget({ versionId: qz.gameModuleVersionId!, testId: qz.id });
                                  }}
                                >
                                  Coba
                                </Button>
                                <Link href={`/modules/studio/${qz.gameModuleVersionId}`} className="no-underline">
                                  <Button
                                    size="sm"
                                    variant="primary-outline"
                                    rightIcon={<ExternalLink size={12} />}
                                  >
                                    Studio
                                  </Button>
                                </Link>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(qz)}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] transition-colors hover:border-[#F5C2C7] hover:bg-[#FFF5F5]"
                              aria-label={`Hapus quiz ${qz.title}`}
                              title="Hapus Quiz"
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

      {/* Modal Pasang Quiz ke Materi */}
      <Dialog
        open={isModalOpen}
        onClose={() => !isCreating && setIsModalOpen(false)}
        onConfirm={handleCreateQuiz}
        isLoading={isCreating}
        title="Pasang Quiz Baru"
        description={
          activeMaterial
            ? `Hubungkan mini-game dari Game Studio ke Materi ${activeMaterial.number}: ${activeMaterial.title}.`
            : "Pilih mini-game yang sudah dipublikasikan dan lengkapi detail soal."
        }
        confirmText="Pasang Quiz"
        className="max-w-[600px]"
      >
        <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
          {formError && (
            <Alert variant="fail" title="Periksa Input" description={formError} dismissible={false} />
          )}

          {/* Langkah 1: Pilih Mini-Game */}
          <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#FAFCFF] p-3.5">
            <SelectField
              label="1. Pilih Mini-Game (Published)"
              requiredMark
              fullWidth
              value={testGameVersionId}
              onChange={handleSelectModalGameVersion}
              options={publishedVersionOptions}
            />

            {selectedModalModule?.templateId ? (
              <p className="text-[11px] text-[#606876]">
                Tipe interaksi terdeteksi otomatis:{" "}
                <strong className="font-semibold text-[#11181C]">
                  {formatQuestionType(testQuestionType)}
                </strong>
              </p>
            ) : (
              <SelectField
                label="Tipe Interaksi Game"
                requiredMark
                fullWidth
                value={testQuestionType}
                onChange={(val) => setTestQuestionType(val as QuestionTypeDto)}
                options={[
                  { label: "Pilihan Ganda", value: "multiple_choice" },
                  { label: "Urutkan Langkah", value: "sorting" },
                  { label: "Seret & Letakkan", value: "drag_drop" },
                  { label: "Isi Celah", value: "fill_blank" },
                  { label: "Multi-Pilihan", value: "checkbox" },
                  { label: "Cari Bug Kode", value: "code_debugger" },
                  { label: "Benar / Salah", value: "true_false" },
                ]}
              />
            )}
          </div>

          {/* Langkah 2: Detail Soal di Materi */}
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <InputField
                label="Urutan"
                type="number"
                min={1}
                value={String(testNumber)}
                onChange={(e) => setTestNumber(Number(e.target.value) || 1)}
                fullWidth
              />
            </div>
            <div className="sm:col-span-9">
              <InputField
                label="2. Judul Quiz"
                requiredMark
                placeholder="Contoh: Kuis Pemahaman Array"
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                fullWidth
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3A3F48]">
              Instruksi Singkat untuk Siswa <span className="text-[#FB2C36]">*</span>
            </label>
            <textarea
              rows={2}
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              placeholder="Contoh: Jawab pertanyaan berikut setelah mempelajari materi akses indeks array."
              className="w-full rounded-lg border border-[#D5DBE3] bg-white p-2.5 text-xs text-[#11181C] placeholder:text-[#888E9B] focus:border-[#277BC0] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#277BC0]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <InputField
              label="Hadiah EXP"
              type="number"
              min={1}
              max={1000}
              value={String(testPoints)}
              onChange={(e) => setTestPoints(Number(e.target.value) || 10)}
              fullWidth
            />
            <SelectField
              label="Kesulitan"
              fullWidth
              value={testDifficulty}
              onChange={(v) => setTestDifficulty(v as DifficultyTypeDto)}
              options={[
                { label: "Mudah", value: "easy" },
                { label: "Sedang", value: "medium" },
                { label: "Sulit", value: "hard" },
              ]}
            />
            <SelectField
              label="Level Kognitif (Bloom)"
              fullWidth
              value={testBloom}
              onChange={(v) => setTestBloom(v as BloomLevelDto)}
              options={[
                { label: "Mengingat", value: "remember" },
                { label: "Memahami", value: "understand" },
                { label: "Menerapkan", value: "apply" },
                { label: "Menganalisis", value: "analyze" },
                { label: "Mengevaluasi", value: "evaluate" },
                { label: "Mencipta", value: "create" },
              ]}
            />
          </div>
        </div>
      </Dialog>

      {/* Modal Konfirmasi Hapus Quiz */}
      <DialogConfirmation
        open={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteQuiz}
        isLoading={isDeleting}
        variant="danger"
        title="Hapus Quiz dari Materi?"
        description={
          deleteTarget
            ? `Quiz "${deleteTarget.title}" akan dilepas dan dihapus dari materi ini. Modul game asli di Game Studio tetap aman dan tidak ikut terhapus.`
            : ""
        }
        confirmText="Ya, Hapus Quiz"
        cancelText="Batal"
      />

      {/* Modal Coba Main Quiz */}
      <Dialog
        open={Boolean(previewTarget)}
        onClose={() => {
          setPreviewTarget(null);
          setLivePlayerPayload(null);
        }}
        showConfirmButton={false}
        cancelText="Tutup"
        title={`Coba Main: ${activeLivePayload?.moduleName ?? previewDetail?.moduleName ?? ""}`}
        description="Uji tampilan dan alur game persis seperti yang dilihat siswa di LMS."
        className="max-w-[780px]"
      >
        {(activeLivePayload || previewDetail) && (
          <div className="space-y-3">
            {previewTarget?.testId && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[#3A3F48]">Mode Uji:</span>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant={playerMode === "preview" ? "primary" : "neutral"}
                    onClick={() => setPlayerMode("preview")}
                  >
                    Simulasi (Tanpa Simpan Skor)
                  </Button>
                  <Button
                    size="sm"
                    variant={playerMode === "student-play" ? "success" : "neutral"}
                    onClick={() => setPlayerMode("student-play")}
                  >
                    Mode Siswa (Simpan Skor &amp; EXP)
                  </Button>
                </div>
              </div>
            )}

            <SandboxPreviewPlayer
              title={`${activeLivePayload?.moduleSlug ?? previewDetail?.moduleSlug} (v${activeLivePayload?.version ?? previewDetail?.version})`}
              versionKey={`${previewTarget?.versionId}-${playerMode}-${Boolean(activeLivePayload)}`}
              mode={previewTarget?.testId ? playerMode : "preview"}
              testId={previewTarget?.testId}
              customResultScreen={Boolean(
                ((activeLivePayload?.manifest ?? previewDetail?.manifest) as Record<string, unknown> | null)
                  ?.custom_result_screen,
              )}
              html={previewFiles.html}
              css={previewFiles.css}
              js={previewFiles.js}
              files={
                activeLivePayload?.files?.length
                  ? activeLivePayload.files.map((f) => ({
                      relativePath: f.relativePath,
                      content: f.content ?? "",
                      mimeType: f.mimeType,
                      isEntrypoint: f.isEntrypoint,
                    }))
                  : undefined
              }
              config={activeLivePayload?.config ?? previewDetail?.config ?? {}}
              maxScore={activeLivePayload?.maxScore ?? 100}
              baseStorageUrl={activeLivePayload?.baseStorageUrl}
              height={360}
            />
          </div>
        )}
      </Dialog>
    </div>
  );
}
