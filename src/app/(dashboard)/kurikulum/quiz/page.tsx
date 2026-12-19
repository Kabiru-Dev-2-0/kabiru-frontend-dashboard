"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, Gamepad2, Link2, Trash2 } from "lucide-react";
import { CurriculumFilterBar } from "@/components/kurikulum/CurriculumFilterBar";
import { SandboxPreviewPlayer } from "@/components/studio/SandboxPreviewPlayer";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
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

export default function KurikulumQuizPage() {
  const {
    selectedLevel,
    subjects,
    topics,
    materials,
    selectedSubjectId,
    selectedTopicId,
    selectedMaterialId,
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

  // Modal Tambah Quiz
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [testNumber, setTestNumber] = React.useState(1);
  const [testTitle, setTestTitle] = React.useState("");
  const [testQuestionType, setTestQuestionType] = React.useState<QuestionTypeDto>("multiple_choice");
  const [testPrompt, setTestPrompt] = React.useState("");
  const [testPoints, setTestPoints] = React.useState(20);
  const [testDifficulty, setTestDifficulty] = React.useState<DifficultyTypeDto>("medium");
  const [testBloom, setTestBloom] = React.useState<BloomLevelDto>("apply");
  const [testGameVersionId, setTestGameVersionId] = React.useState("");
  const [isCreating, setIsCreating] = React.useState(false);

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

  const visibleQuizzes = selectedMaterialId ? quizzes : [];

  const publishedVersionOptions = React.useMemo(() => {
    const opts = modules
      .filter((m) => Boolean(m.publishedVersionId))
      .map((m) => ({
        label: `${m.name} — v${m.latestVersion ?? "1.0.0"} (${m.templateName ?? m.source})`,
        value: m.publishedVersionId!,
      }));

    if (opts.length === 0) {
      return [
        {
          label: "Kuis Interaktif Akses Array — v1.0.0 (Multiple Choice)",
          value: "11111111-1111-4111-8111-111111111702",
        },
        {
          label: "Simulasi Urutan Langkah Bubble Sort — v1.0.0 (Sorting)",
          value: "11111111-1111-4111-8111-111111111704",
        },
      ];
    }
    return opts;
  }, [modules]);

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

  const openCreateModal = () => {
    if (!selectedMaterialId) {
      setFeedback({ type: "fail", message: "Pilih Materi Bacaan terlebih dahulu." });
      return;
    }
    const nextNum = visibleQuizzes.reduce((max, q) => Math.max(max, q.number), 0) + 1;
    setTestNumber(nextNum);
    setTestTitle("");
    setTestQuestionType("multiple_choice");
    setTestPrompt("");
    setTestPoints(20);
    setTestDifficulty("medium");
    setTestBloom("apply");
    setTestGameVersionId(publishedVersionOptions[0]?.value ?? "");
    setIsModalOpen(true);
  };

  const handleCreateQuiz = async () => {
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
      setFeedback({ type: "fail", message: parsed.error.issues[0]?.message ?? "Data quiz tidak valid." });
      return;
    }

    setIsCreating(true);
    try {
      await apiFetch("/api/learning/tests", { method: "POST", body: parsed.data });
      const refreshed = await apiFetch<QuizItemDto[]>(`/api/learning/materials/${selectedMaterialId}/quizzes`);
      if (Array.isArray(refreshed.data)) setQuizzes(refreshed.data);
      setIsModalOpen(false);
      setFeedback({ type: "success", message: `Quiz "${testTitle}" berhasil ditautkan ke modul game.` });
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
        setFeedback({ type: "fail", message: error instanceof Error ? error.message : "Gagal menyimpan quiz." });
      }
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteQuiz = async (testId: string, title: string) => {
    try {
      await apiFetch(`/api/learning/tests/${testId}`, { method: "DELETE" });
      setQuizzes((prev) => prev.filter((q) => q.id !== testId));
      setFeedback({ type: "success", message: `Quiz "${title}" berhasil dihapus.` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setQuizzes((prev) => prev.filter((q) => q.id !== testId));
        setFeedback({ type: "success", message: `Quiz "${title}" dihapus dari sesi simulasi.` });
      } else {
        setFeedback({ type: "fail", message: "Gagal menghapus quiz." });
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Fokus: Quiz & Game */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Quiz &amp; Game</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Tautkan modul mini-game yang sudah dipublikasikan ke soal Quiz pada setiap materi pembelajaran.
          </p>
        </div>

        <Button
          variant="primary"
          leftIcon={<Gamepad2 size={15} />}
          onClick={openCreateModal}
          disabled={!selectedMaterialId}
        >
          Tautkan Quiz Game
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

      {/* Daftar Quiz */}
      <div className="space-y-4">
        {visibleQuizzes.length === 0 ? (
          <Card padding={32} className="border-[#E8E8E8] bg-white text-center">
            <p className="text-sm font-semibold text-[#11181C]">Belum ada Quiz yang tertaut pada materi ini.</p>
            <p className="mt-1 text-xs text-[#606876]">
              Klik &quot;Tautkan Quiz Game&quot; di kanan atas untuk menghubungkan modul game dari Game Studio.
            </p>
          </Card>
        ) : (
          visibleQuizzes.map((qz) => (
            <Card key={qz.id} padding={20} className="border-[#E8E8E8] bg-white">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge color="primary" size="sm">
                      Quiz #{qz.number}
                    </Badge>
                    <h3 className="text-base font-bold text-[#11181C]">{qz.title}</h3>
                    <Badge color="accent-outline" size="sm">
                      {qz.questionType}
                    </Badge>
                    <Badge color="success-outline" size="sm">
                      +{qz.points} EXP • {qz.difficulty}
                    </Badge>
                  </div>

                  <p className="text-xs text-[#3A3F48]">{qz.prompt}</p>

                  <div className="mt-2 flex flex-wrap items-center gap-2.5 rounded-xl border border-[#277BC0]/25 bg-[#F4F9FD] px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[#1C5788]">
                      <Link2 size={14} />
                      <span>Modul Game Tertaut:</span>
                    </div>
                    {qz.gameModule ? (
                      <span className="font-medium text-[#11181C]">
                        {qz.gameModule.moduleName} • v{qz.gameModule.version} • Max Skor {qz.gameModule.maxScore}
                      </span>
                    ) : (
                      <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-[#3A3F48]">
                        {qz.gameModuleVersionId ?? "Belum ditautkan"}
                      </code>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {qz.gameModuleVersionId && (
                    <>
                      <Button
                        size="sm"
                        variant="neutral"
                        leftIcon={<Eye size={14} />}
                        onClick={() => {
                          setPlayerMode("preview");
                          setPreviewTarget({ versionId: qz.gameModuleVersionId!, testId: qz.id });
                        }}
                      >
                        Uji Runtime
                      </Button>
                      <Link href={`/modules/studio/${qz.gameModuleVersionId}`} className="no-underline">
                        <Button size="sm" variant="primary">
                          Buka Studio
                        </Button>
                      </Link>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteQuiz(qz.id, qz.title)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] hover:bg-[#FFF5F5]"
                    aria-label="Hapus Quiz"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Modal Tautkan Quiz ke Modul Game */}
      <Dialog
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={handleCreateQuiz}
        isLoading={isCreating}
        title="Tautkan Quiz Baru ke Modul Game"
        description="Pilih modul game yang sudah dipublikasikan dan hubungkan ke materi aktif."
        confirmText="Simpan & Tautkan Quiz"
        className="max-w-[640px]"
      >
        <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <InputField
                label="No. Urut"
                type="number"
                min={1}
                value={String(testNumber)}
                onChange={(e) => setTestNumber(Number(e.target.value) || 1)}
                fullWidth
              />
            </div>
            <div className="sm:col-span-9">
              <InputField
                label="Judul Quiz"
                requiredMark
                placeholder="Contoh: Kuis Interaktif Pengurutan Bubble Sort"
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                fullWidth
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#277BC0]/25 bg-[#F4F9FD] p-4">
            <SelectField
              label="Pilih Modul Game Published"
              requiredMark
              fullWidth
              value={testGameVersionId}
              onChange={setTestGameVersionId}
              options={publishedVersionOptions}
            />

            <SelectField
              label="Tipe Interaksi Game"
              requiredMark
              fullWidth
              value={testQuestionType}
              onChange={(val) => setTestQuestionType(val as QuestionTypeDto)}
              options={[
                { label: "Multiple Choice (Pilihan Ganda)", value: "multiple_choice" },
                { label: "Sorting (Urutkan Langkah)", value: "sorting" },
                { label: "Drag & Drop (Kelompokkan ke Bucket)", value: "drag_drop" },
                { label: "Fill in the Blank (Isi Celah)", value: "fill_blank" },
                { label: "Checkbox (Multi-Pilihan)", value: "checkbox" },
                { label: "Code Debugger (Temukan Bug)", value: "code_debugger" },
                { label: "True / False (Benar atau Salah)", value: "true_false" },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3A3F48]">
              Instruksi / Prompt Soal <span className="text-[#FB2C36]">*</span>
            </label>
            <textarea
              rows={3}
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              placeholder="Tuliskan instruksi singkat yang akan dibaca siswa sebelum memainkan game..."
              className="w-full rounded-lg border border-[#BABEC6] bg-white p-2.5 text-xs text-[#3A3F48] focus:border-[#277BC0] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <InputField
              label="Poin / EXP"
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
                { label: "Easy", value: "easy" },
                { label: "Medium", value: "medium" },
                { label: "Hard", value: "hard" },
              ]}
            />
            <SelectField
              label="Taksonomi Bloom"
              fullWidth
              value={testBloom}
              onChange={(v) => setTestBloom(v as BloomLevelDto)}
              options={[
                { label: "Remember", value: "remember" },
                { label: "Understand", value: "understand" },
                { label: "Apply", value: "apply" },
                { label: "Analyze", value: "analyze" },
                { label: "Evaluate", value: "evaluate" },
                { label: "Create", value: "create" },
              ]}
            />
          </div>
        </div>
      </Dialog>

      {/* Modal Preview Runtime Quiz */}
      <Dialog
        open={Boolean(previewTarget)}
        onClose={() => {
          setPreviewTarget(null);
          setLivePlayerPayload(null);
        }}
        showConfirmButton={false}
        cancelText="Tutup Preview"
        title={`Runtime Player Quiz: ${activeLivePayload?.moduleName ?? previewDetail?.moduleName ?? ""}`}
        description="Uji runtime game dalam Mode Preview (simulasi lokal) atau Mode Siswa (submit skor dan EXP)."
        className="max-w-[780px]"
      >
        {(activeLivePayload || previewDetail) && (
          <div className="space-y-3">
            {previewTarget?.testId && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[#3A3F48]">Mode Eksekusi Player:</span>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant={playerMode === "preview" ? "primary" : "neutral"}
                    onClick={() => setPlayerMode("preview")}
                  >
                    Mode Preview (Simulasi)
                  </Button>
                  <Button
                    size="sm"
                    variant={playerMode === "student-play" ? "success" : "neutral"}
                    onClick={() => setPlayerMode("student-play")}
                  >
                    Mode Siswa (Submit Skor &amp; EXP)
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
