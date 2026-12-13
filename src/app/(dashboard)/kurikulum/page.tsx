"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Award,
  BookOpen,
  Code2,
  Eye,
  Gamepad2,
  HelpCircle,
  Lightbulb,
  Link2,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
} from "lucide-react";
import { SandboxPreviewPlayer } from "@/components/studio/SandboxPreviewPlayer";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import { SwitchButton } from "@/components/ui/SwitchButton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import {
  getMockVersionDetail,
  getTemplatePreviewFiles,
  MOCK_BADGES,
  MOCK_CHALLENGES,
  MOCK_GAME_MODULES,
  MOCK_MATERIAL_AUTHORING,
  MOCK_MATERIALS,
  MOCK_PRACTICES,
  MOCK_QUIZZES,
  MOCK_SUBJECTS,
  MOCK_TOPICS,
} from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { GameModuleListItemDto, GamePlayerPayloadDto } from "@/types/game";
import {
  CreateMaterialSchema,
  CreateTestSchema,
  CreateTopicSchema,
  type BadgeCatalogItemDto,
  type BloomLevelDto,
  type ChallengeCatalogItemDto,
  type DifficultyTypeDto,
  type MaterialAuthoringDetailDto,
  type MaterialListItemDto,
  type PracticeCaseStudyItemDto,
  type QuestionTypeDto,
  type QuizItemDto,
  type SubjectItemDto,
  type TestHintDetailDto,
  type TopicItemDto,
} from "@/types/learning";

const STATIC_HINTS_LOOKUP: Record<number, string> = {
  1: "Langkah 1: Hitung alamat memori elemen ke-i dengan rumus base_address + (i * ukuran_elemen).\nLangkah 2: Karena operasi aritmatika ini hanya 1 langkah konstan, tentukan notasinya.",
  2: "def get_element(arr, i):\n    # Akses langsung tanpa perulangan membutuhkan waktu O(___)\n    return arr[i]",
  3: "def get_element(arr, i):\n    # Kompleksitas waktu: O(1) karena tidak bergantung pada jumlah elemen n\n    return arr[i]",
};

function KurikulumIntegrationContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") ?? "quiz";

  const [activeTab, setActiveTab] = React.useState<string>(initialTab);
  const [subjects, setSubjects] = React.useState<SubjectItemDto[]>(MOCK_SUBJECTS);
  const [topics, setTopics] = React.useState<TopicItemDto[]>(MOCK_TOPICS);
  const [materials, setMaterials] = React.useState<MaterialListItemDto[]>(MOCK_MATERIALS);
  const [modules, setModules] = React.useState<GameModuleListItemDto[]>(MOCK_GAME_MODULES);

  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>(MOCK_SUBJECTS[0]?.id ?? "");
  const [selectedTopicId, setSelectedTopicId] = React.useState<string>(MOCK_TOPICS[0]?.id ?? "");
  const [selectedMaterialId, setSelectedMaterialId] = React.useState<string>(MOCK_MATERIALS[0]?.id ?? "");

  const [authoringDetail, setAuthoringDetail] = React.useState<MaterialAuthoringDetailDto | null>(
    MOCK_MATERIAL_AUTHORING["11111111-1111-4111-8111-111111111301"] ?? null,
  );
  const [quizzes, setQuizzes] = React.useState<QuizItemDto[]>(MOCK_QUIZZES);
  const [practices, setPractices] = React.useState<PracticeCaseStudyItemDto[]>(MOCK_PRACTICES);
  const [challenges, setChallenges] = React.useState<ChallengeCatalogItemDto[]>(MOCK_CHALLENGES);
  const [badges, setBadges] = React.useState<BadgeCatalogItemDto[]>(MOCK_BADGES);

  const [revealedHints, setRevealedHints] = React.useState<Record<string, string>>({});
  const [previewTarget, setPreviewTarget] = React.useState<{ versionId: string; testId?: string } | null>(null);
  const [playerMode, setPlayerMode] = React.useState<"preview" | "student-play">("preview");
  const [livePlayerPayload, setLivePlayerPayload] = React.useState<GamePlayerPayloadDto | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  // Modal Buat Topik Baru
  const [isTopicModalOpen, setIsTopicModalOpen] = React.useState(false);
  const [topicNumber, setTopicNumber] = React.useState(3);
  const [topicTitle, setTopicTitle] = React.useState("");
  const [topicDesc, setTopicDesc] = React.useState("");
  const [isCreatingTopic, setIsCreatingTopic] = React.useState(false);

  // Modal Buat Materi Baru
  const [isMaterialModalOpen, setIsMaterialModalOpen] = React.useState(false);
  const [matNumber, setMatNumber] = React.useState(4);
  const [matTitle, setMatTitle] = React.useState("");
  const [matOutcome, setMatOutcome] = React.useState("");
  const [matContent, setMatContent] = React.useState("# Judul Materi\n\nIsi pembahasan materi...");
  const [isCreatingMaterial, setIsCreatingMaterial] = React.useState(false);

  // Modal Buat Quiz (Link ke GameModuleVersion) ATAU Practice Studi Kasus (3-Level Hint & TestCase)
  const [testModalMode, setTestModalMode] = React.useState<"quiz" | "practice" | null>(null);
  const [testNumber, setTestNumber] = React.useState(3);
  const [testTitle, setTestTitle] = React.useState("");
  const [testQuestionType, setTestQuestionType] = React.useState<QuestionTypeDto>("multiple_choice");
  const [testPrompt, setTestPrompt] = React.useState("");
  const [testPoints, setTestPoints] = React.useState(20);
  const [testDifficulty, setTestDifficulty] = React.useState<DifficultyTypeDto>("medium");
  const [testBloom, setTestBloom] = React.useState<BloomLevelDto>("apply");
  const [testGameVersionId, setTestGameVersionId] = React.useState<string>(
    "11111111-1111-4111-8111-111111111702",
  );
  const [hint1Pseudocode, setHint1Pseudocode] = React.useState(
    "Langkah 1: Inisialisasi variabel penyimpan nilai maksimum dengan elemen indeks ke-0.\nLangkah 2: Bandingkan tiap elemen berikutnya dalam perulangan.",
  );
  const [hint2Cloze, setHint2Cloze] = React.useState(
    "def find_max(arr):\n    maks = arr[0]\n    for x in arr:\n        if x > ___:\n            maks = x\n    return maks",
  );
  const [hint3Full, setHint3Full] = React.useState(
    "def find_max(arr):\n    maks = arr[0]\n    for x in arr:\n        if x > maks:\n            maks = x\n    return maks",
  );
  const [sampleInput, setSampleInput] = React.useState("[3, 9, 1, 5]");
  const [sampleOutput, setSampleOutput] = React.useState("9");
  const [hiddenInput, setHiddenInput] = React.useState("[-10, -3, -50]");
  const [hiddenOutput, setHiddenOutput] = React.useState("-3");
  const [includeHiddenCase, setIncludeHiddenCase] = React.useState(true);
  const [isCreatingTest, setIsCreatingTest] = React.useState(false);

  // Load initial curriculum & gamification data from BFF /api/learning/*
  React.useEffect(() => {
    let active = true;

    async function fetchInitialData() {
      try {
        const [subjRes, modRes, chRes, bdgRes] = await Promise.all([
          apiFetch<SubjectItemDto[]>("/api/learning/subjects?level=SMA"),
          apiFetch<GameModuleListItemDto[]>("/api/game/modules?page=1&limit=50"),
          apiFetch<ChallengeCatalogItemDto[]>("/api/learning/challenges?level=SMA"),
          apiFetch<BadgeCatalogItemDto[]>("/api/learning/badges"),
        ]);

        if (!active) return;
        if (Array.isArray(subjRes.data) && subjRes.data.length > 0) {
          setSubjects(subjRes.data);
          setSelectedSubjectId(subjRes.data[0].id);
        }
        if (Array.isArray(modRes.data) && modRes.data.length > 0) setModules(modRes.data);
        if (Array.isArray(chRes.data)) setChallenges(chRes.data);
        if (Array.isArray(bdgRes.data)) setBadges(bdgRes.data);
      } catch {
        // Gunakan fallback data seed
      }
    }

    fetchInitialData();
    return () => {
      active = false;
    };
  }, []);

  // Load topics when subject changes
  React.useEffect(() => {
    if (!selectedSubjectId) return;
    let active = true;
    apiFetch<TopicItemDto[]>(`/api/learning/topics?level=SMA&subjectId=${selectedSubjectId}`)
      .then((res) => {
        if (active && Array.isArray(res.data) && res.data.length > 0) {
          setTopics(res.data);
          setSelectedTopicId(res.data[0].id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedSubjectId]);

  // Load materials when topic changes
  React.useEffect(() => {
    if (!selectedTopicId) return;
    let active = true;
    apiFetch<MaterialListItemDto[]>(`/api/learning/materials?topicId=${selectedTopicId}`)
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setMaterials(res.data);
          if (res.data.length > 0) setSelectedMaterialId(res.data[0].id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedTopicId]);

  // Load material authoring detail, quizzes, & practices when material changes
  const loadMaterialTests = React.useCallback(async (materialId: string) => {
    if (!materialId) return;
    try {
      const [authRes, qzRes, prRes] = await Promise.all([
        apiFetch<MaterialAuthoringDetailDto>(`/api/learning/materials/${materialId}/authoring`),
        apiFetch<QuizItemDto[]>(`/api/learning/materials/${materialId}/quizzes`),
        apiFetch<PracticeCaseStudyItemDto[]>(`/api/learning/materials/${materialId}/practices`),
      ]);
      if (authRes.data) setAuthoringDetail(authRes.data);
      if (Array.isArray(qzRes.data)) setQuizzes(qzRes.data);
      if (Array.isArray(prRes.data)) setPractices(prRes.data);
    } catch {
      setAuthoringDetail(
        MOCK_MATERIAL_AUTHORING[materialId] ?? MOCK_MATERIAL_AUTHORING["11111111-1111-4111-8111-111111111301"],
      );
    }
  }, []);

  React.useEffect(() => {
    loadMaterialTests(selectedMaterialId);
  }, [selectedMaterialId, loadMaterialTests]);

  const handleOpenHint = async (testId: string, level: number) => {
    const cacheKey = `${testId}-${level}`;
    try {
      const res = await apiFetch<TestHintDetailDto>(`/api/learning/tests/${testId}/hints/${level}`);
      if (res.data?.content) {
        setRevealedHints((prev) => ({ ...prev, [cacheKey]: res.data.content }));
        return;
      }
    } catch {
      // Fallback ke seed static hint
    }
    setRevealedHints((prev) => ({
      ...prev,
      [cacheKey]: STATIC_HINTS_LOOKUP[level] ?? "Isi hint tersedia.",
    }));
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
          subjectName: "Informatika",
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

  const handleCreateMaterial = async () => {
    const parsed = CreateMaterialSchema.safeParse({
      topicId: selectedTopicId,
      number: matNumber,
      title: matTitle,
      learningOutcome: matOutcome || null,
      content: matContent,
      status: "published",
    });

    if (!parsed.success) {
      setFeedback({ type: "fail", message: parsed.error.issues[0]?.message ?? "Input materi tidak valid." });
      return;
    }

    setIsCreatingMaterial(true);
    try {
      const res = await apiFetch<MaterialListItemDto>("/api/learning/materials", {
        method: "POST",
        body: parsed.data,
      });
      if (res.data) {
        setMaterials((prev) => [...prev, res.data]);
        setSelectedMaterialId(res.data.id);
      }
      setIsMaterialModalOpen(false);
      setFeedback({ type: "success", message: `Materi "${matTitle}" berhasil dibuat.` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        const simMat: MaterialListItemDto = {
          id: `11111111-1111-4111-8111-${Math.floor(100000000000 + Math.random() * 899999999999)}`,
          topicId: selectedTopicId,
          number: matNumber,
          title: matTitle,
          description: null,
          learningOutcome: matOutcome || null,
          summary: null,
          coverAsset: null,
          status: "published",
          publishedTestCount: 0,
          updatedAt: new Date().toISOString(),
        };
        setMaterials((prev) => [...prev, simMat]);
        setSelectedMaterialId(simMat.id);
        setIsMaterialModalOpen(false);
        setFeedback({ type: "success", message: `Materi "${matTitle}" dibuat pada sesi simulasi.` });
      } else {
        setFeedback({ type: "fail", message: error instanceof Error ? error.message : "Gagal membuat materi." });
      }
    } finally {
      setIsCreatingMaterial(false);
    }
  };

  const openCreateTestModal = (mode: "quiz" | "practice") => {
    setTestModalMode(mode);
    setTestNumber((authoringDetail?.tests?.length ?? 2) + 1);
    if (mode === "quiz") {
      setTestTitle("Kuis Interaktif Pengurutan Bubble Sort");
      setTestQuestionType("sorting");
      setTestPrompt("Susun langkah-langkah pertukaran elemen Bubble Sort di dalam mini-game berikut!");
      setTestGameVersionId("11111111-1111-4111-8111-111111111704");
    } else {
      setTestTitle("Studi Kasus Pencarian Nilai Maksimum Array");
      setTestQuestionType("case_study");
      setTestPrompt("Buatlah fungsi find_max(arr) yang mengembalikan nilai terbesar dari sebuah array bilangan bulat.");
      setTestGameVersionId("");
    }
  };

  const handleCreateTest = async () => {
    if (!testModalMode) return;

    const payloadToValidate = {
      materialId: selectedMaterialId,
      gameModuleVersionId: testModalMode === "quiz" && testGameVersionId ? testGameVersionId : null,
      number: testNumber,
      title: testTitle,
      questionType: testModalMode === "practice" ? ("case_study" as const) : testQuestionType,
      prompt: testPrompt,
      points: testPoints,
      difficulty: testDifficulty,
      bloomLevel: testBloom,
      maxAttempts: 3,
      status: "published" as const,
      hints:
        testModalMode === "practice"
          ? [
              { level: 1, type: "pseudocode" as const, content: hint1Pseudocode },
              { level: 2, type: "cloze_code" as const, content: hint2Cloze },
              { level: 3, type: "full_code" as const, content: hint3Full },
            ]
          : undefined,
      testCases:
        testModalMode === "practice"
          ? [
              { input: sampleInput, expectedOutput: sampleOutput, weight: 1, isHidden: false },
              ...(includeHiddenCase
                ? [{ input: hiddenInput, expectedOutput: hiddenOutput, weight: 2, isHidden: true }]
                : []),
            ]
          : undefined,
    };

    const parsed = CreateTestSchema.safeParse(payloadToValidate);
    if (!parsed.success) {
      setFeedback({ type: "fail", message: parsed.error.issues[0]?.message ?? "Data soal tidak valid." });
      return;
    }

    setIsCreatingTest(true);
    try {
      await apiFetch("/api/learning/tests", {
        method: "POST",
        body: parsed.data,
      });
      setTestModalMode(null);
      await loadMaterialTests(selectedMaterialId);
      setFeedback({
        type: "success",
        message:
          testModalMode === "quiz"
            ? `Quiz "${testTitle}" berhasil dibuat dan ditautkan ke GameModuleVersion (${testGameVersionId})!`
            : `Practice Studi Kasus "${testTitle}" lengkap dengan 3-Level Hint & Test Cases berhasil disimpan!`,
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        const newId = `11111111-1111-4111-8111-${Math.floor(100000000000 + Math.random() * 899999999999)}`;
        const linkedVer = testModalMode === "quiz" ? getMockVersionDetail(testGameVersionId) : null;

        if (testModalMode === "quiz") {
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
        } else {
          setPractices((prev) => [
            ...prev,
            {
              id: newId,
              materialId: selectedMaterialId,
              number: testNumber,
              title: testTitle,
              questionType: "case_study",
              prompt: testPrompt,
              points: testPoints,
              difficulty: testDifficulty,
              bloomLevel: testBloom,
              maxAttempts: 3,
              gameModuleVersionId: null,
              gameModule: null,
              payload: null,
              sampleTestCases: [{ id: "tc-sample", input: sampleInput, expectedOutput: sampleOutput }],
              availableHints: [
                { id: "h-1", level: 1, type: "pseudocode" },
                { id: "h-2", level: 2, type: "cloze_code" },
                { id: "h-3", level: 3, type: "full_code" },
              ],
            },
          ]);
        }

        setTestModalMode(null);
        setFeedback({
          type: "success",
          message: `Simulasi pembuatan ${testModalMode === "quiz" ? "Quiz Game" : "Practice Studi Kasus"} "${testTitle}" berhasil!`,
        });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menyimpan soal.",
        });
      }
    } finally {
      setIsCreatingTest(false);
    }
  };

  const handleDeleteTest = async (testId: string, title: string) => {
    try {
      await apiFetch(`/api/learning/tests/${testId}`, {
        method: "DELETE",
      });
      await loadMaterialTests(selectedMaterialId);
      setFeedback({ type: "success", message: `Soal "${title}" berhasil dihapus (soft-delete).` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setQuizzes((prev) => prev.filter((q) => q.id !== testId));
        setPractices((prev) => prev.filter((p) => p.id !== testId));
        setFeedback({ type: "success", message: `Soal "${title}" dihapus dari sesi simulasi.` });
      } else {
        setFeedback({ type: "fail", message: "Gagal menghapus soal." });
      }
    }
  };

  // Daftar opsi versi modul game yang sudah published untuk dropdown penautan Quiz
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

  React.useEffect(() => {
    if (!previewTarget?.versionId) {
      setLivePlayerPayload(null);
      return;
    }
    let active = true;
    apiFetch<GamePlayerPayloadDto>(`/api/game/player/${previewTarget.versionId}`)
      .then((res) => {
        if (active && res.data) {
          setLivePlayerPayload(res.data);
        }
      })
      .catch(() => {
        if (active) setLivePlayerPayload(null);
      });
    return () => {
      active = false;
    };
  }, [previewTarget?.versionId]);

  const previewDetail = React.useMemo(
    () => (previewTarget?.versionId ? getMockVersionDetail(previewTarget.versionId) : null),
    [previewTarget?.versionId],
  );
  const previewFiles = React.useMemo(
    () => getTemplatePreviewFiles(previewDetail?.templateId ?? "multiple_choice"),
    [previewDetail],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Badge color="primary-outline" size="sm">
              Integrasi learning-service &amp; game-module
            </Badge>
          </div>
          <h1 className="text-2xl font-bold text-[#11181C]">
            Integrasi Kurikulum SMA: Quiz Game, Practice &amp; Side Quest
          </h1>
          <p className="mt-1 text-xs text-[#606876]">
            Kelola topik dan materi SMA, tautkan <code>gameModuleVersionId</code> ke soal Quiz, atur 3-Level Hint pada Practice Studi Kasus, serta pantau Side Quest.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="primary-outline"
            leftIcon={<Plus size={15} />}
            onClick={() => openCreateTestModal("practice")}
          >
            Tambah Practice Studi Kasus
          </Button>
          <Button variant="primary" leftIcon={<Gamepad2 size={15} />} onClick={() => openCreateTestModal("quiz")}>
            Tautkan Quiz ke Game Module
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

      {/* Selector Hierarki: Subject -> Topic -> Material */}
      <Card padding={20} className="border-[#E8E8E8] bg-white">
        <div className="grid items-end gap-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <SelectField
              label="1. Mata Pelajaran (SMA)"
              fullWidth
              value={selectedSubjectId}
              onChange={setSelectedSubjectId}
              options={subjects.map((s) => ({
                label: `${s.name} (${s.educationLevelCode})`,
                value: s.id,
              }))}
            />
          </div>

          <div className="md:col-span-4">
            <SelectField
              label="2. Bab / Topik Pembelajaran"
              fullWidth
              value={selectedTopicId}
              onChange={setSelectedTopicId}
              options={topics.map((t) => ({
                label: `Bab ${t.number}: ${t.title} (${t.status})`,
                value: t.id,
              }))}
            />
          </div>

          <div className="md:col-span-5">
            <SelectField
              label="3. Materi Bacaan (Tempat Quiz & Practice)"
              fullWidth
              value={selectedMaterialId}
              onChange={setSelectedMaterialId}
              options={materials.map((m) => ({
                label: `Materi ${m.number}: ${m.title} (${m.status})`,
                value: m.id,
              }))}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E8E8] pt-3">
          <div className="text-xs text-[#606876]">
            {authoringDetail ? (
              <span>
                Capaian Belajar: <strong className="text-[#11181C]">{authoringDetail.learningOutcome ?? "—"}</strong>
              </span>
            ) : (
              <span>Pilih materi untuk mengelola soal Quiz dan Practice.</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="primary-outline" leftIcon={<Plus size={14} />} onClick={() => setIsTopicModalOpen(true)}>
              Topik Baru
            </Button>
            <Button
              variant="primary-outline"
              leftIcon={<Plus size={14} />}
              onClick={() => setIsMaterialModalOpen(true)}
            >
              Materi Baru
            </Button>
          </div>
        </div>
      </Card>

      {/* 3 Tab Integrasi Utama: Quiz Game | Practice Studi Kasus | Side Quest & Badge */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="quiz">
            <Gamepad2 size={14} />
            <span>1. Quiz Interaktif &amp; Game Module ({quizzes.length})</span>
          </TabsTrigger>
          <TabsTrigger value="practice">
            <Code2 size={14} />
            <span>2. Practice Studi Kasus &amp; 3-Level Hint ({practices.length})</span>
          </TabsTrigger>
          <TabsTrigger value="sidequest">
            <Trophy size={14} />
            <span>3. Side Quest (Challenges &amp; Badges) ({challenges.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: QUIZ INTERAKTIF (TERTAUT KE GAME MODULE VERSION) */}
        <TabsContent value="quiz">
          <div className="space-y-4">
            {quizzes.length === 0 ? (
              <Card padding={28} className="border-[#E8E8E8] bg-white text-center">
                <p className="text-sm font-semibold text-[#11181C]">Belum ada Quiz yang tertaut pada materi ini.</p>
                <p className="mt-1 text-xs text-[#606876]">
                  Klik tombol &quot;Tautkan Quiz ke Game Module&quot; di kanan atas untuk menghubungkan versi modul game dari Studio.
                </p>
              </Card>
            ) : (
              quizzes.map((qz) => (
                <Card key={qz.id} padding={22} className="border-[#E8E8E8] bg-white">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge color="primary" size="sm">
                          Quiz #{qz.number}
                        </Badge>
                        <h3 className="text-base font-bold text-[#11181C]">{qz.title}</h3>
                        <Badge color="accent-outline" size="sm">
                          questionType: {qz.questionType}
                        </Badge>
                        <Badge color="success-outline" size="sm">
                          +{qz.points} EXP • {qz.difficulty}
                        </Badge>
                      </div>

                      <p className="text-xs text-[#3A3F48]">{qz.prompt}</p>

                      {/* Box Relasi GameModuleVersion */}
                      <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl border border-[#277BC0]/30 bg-[#E9F2F9]/60 px-3.5 py-2.5 text-xs">
                        <div className="flex items-center gap-1.5 font-bold text-[#1C5788]">
                          <Link2 size={15} />
                          <span>Tertaut ke GameModuleVersion:</span>
                        </div>
                        <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-[#11181C]">
                          {qz.gameModuleVersionId ?? "Belum ditautkan"}
                        </code>
                        {qz.gameModule && (
                          <span className="text-[#3A3F48]">
                            ({qz.gameModule.moduleName} • v{qz.gameModule.version} • Max Skor {qz.gameModule.maxScore})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {qz.gameModuleVersionId && (
                        <>
                          <Button
                            variant="primary-outline"
                            leftIcon={<Eye size={14} />}
                            onClick={() => {
                              setPlayerMode("preview");
                              setPreviewTarget({ versionId: qz.gameModuleVersionId!, testId: qz.id });
                            }}
                          >
                            Uji Runtime Quiz
                          </Button>
                          <Link href={`/modules/studio/${qz.gameModuleVersionId}`} className="no-underline">
                            <Button variant="primary">Buka di Studio</Button>
                          </Link>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteTest(qz.id, qz.title)}
                        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] hover:bg-[#FFEAEB]"
                        aria-label="Hapus Quiz"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* TAB 2: PRACTICE STUDI KASUS (3-LEVEL HINTS & TEST CASES) */}
        <TabsContent value="practice">
          <div className="space-y-4">
            {practices.map((pr) => {
              const authoringTest = authoringDetail?.tests?.find((t) => t.id === pr.id);

              return (
                <Card key={pr.id} padding={22} className="space-y-4 border-[#E8E8E8] bg-white">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge color="success" size="sm">
                          Practice #{pr.number}
                        </Badge>
                        <h3 className="text-base font-bold text-[#11181C]">{pr.title}</h3>
                        <Badge color="primary-outline" size="sm">
                          Bloom: {pr.bloomLevel}
                        </Badge>
                        <Badge color="warning-outline" size="sm">
                          {pr.points} Poin • Max {pr.maxAttempts ?? 3}x Percobaan
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-[#3A3F48]">{pr.prompt}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteTest(pr.id, pr.title)}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] hover:bg-[#FFEAEB]"
                      aria-label="Hapus Practice"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  {/* Panel 3-Level Static Hints & Test Cases */}
                  <div className="grid gap-4 lg:grid-cols-2">
                    {/* Kolom Kiri: 3-Level Hint Bertingkat */}
                    <div className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-4">
                      <div className="mb-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#11181C]">
                          <Lightbulb size={15} className="text-[#F5A524]" />
                          <span>Hint Bertingkat (GET /learning/tests/:id/hints/:level)</span>
                        </div>
                        <Badge color="warning-outline" size="sm">
                          {pr.availableHints.length} Level Tersedia
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {[
                          { level: 1, label: "Level 1: Pseudocode" },
                          { level: 2, label: "Level 2: Cloze Code" },
                          { level: 3, label: "Level 3: Full Code" },
                        ].map((h) => {
                          const key = `${pr.id}-${h.level}`;
                          return (
                            <Button
                              key={h.level}
                              variant={revealedHints[key] ? "primary" : "primary-outline"}
                              onClick={() => handleOpenHint(pr.id, h.level)}
                            >
                              {h.label}
                            </Button>
                          );
                        })}
                      </div>

                      <div className="mt-3 space-y-2">
                        {[1, 2, 3].map((lvl) => {
                          const content = revealedHints[`${pr.id}-${lvl}`];
                          if (!content) return null;
                          return (
                            <div key={lvl} className="rounded-lg border border-[#D1D3D8] bg-[#11181C] p-3 text-xs">
                              <div className="mb-1 font-bold text-[#6ADCFC]">Isi Hint Level {lvl}:</div>
                              <pre className="m-0 overflow-x-auto whitespace-pre-wrap font-mono text-[11px] text-[#E6F8F2]">
                                {content}
                              </pre>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Kolom Kanan: Sample & Hidden Test Cases (Khusus Authoring Guru) */}
                    <div className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-4">
                      <div className="mb-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#11181C]">
                          <Code2 size={15} className="text-[#277BC0]" />
                          <span>Test Cases Evaluasi Kode (Sample &amp; Hidden)</span>
                        </div>
                        <Badge color="primary-outline" size="sm">
                          Authoring View
                        </Badge>
                      </div>

                      <div className="space-y-2">
                        {(authoringTest?.testCases ?? pr.sampleTestCases.map((tc) => ({ ...tc, weight: 1, isHidden: false }))).map(
                          (tc, idx) => (
                            <div
                              key={tc.id ?? idx}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E8E8E8] bg-white px-3 py-2 font-mono text-[11px]"
                            >
                              <div>
                                <span className="text-[#606876]">Input:</span>{" "}
                                <strong className="text-[#11181C]">{tc.input}</strong>{" "}
                                <span className="mx-1 text-[#606876]">→</span>{" "}
                                <span className="text-[#606876]">Output:</span>{" "}
                                <strong className="text-[#008559]">{tc.expectedOutput}</strong>
                              </div>
                              <Badge color={tc.isHidden ? "error-outline" : "success-outline"} size="sm">
                                {tc.isHidden ? `Hidden (Bobot ${tc.weight})` : `Sample Publik (Bobot ${tc.weight})`}
                              </Badge>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* TAB 3: SIDE QUEST (CHALLENGES & BADGES SMA) */}
        <TabsContent value="sidequest">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Daftar Side Quest / Challenge */}
            <div className="space-y-4 lg:col-span-8">
              {challenges.map((ch) => (
                <Card key={ch.id} padding={22} className="space-y-4 border-[#E8E8E8] bg-white">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge color="accent" size="sm">
                          {ch.code}
                        </Badge>
                        <Badge color="primary-outline" size="sm">
                          Tipe: {ch.type}
                        </Badge>
                        <Badge color={ch.isActive ? "success-outline" : "disabled"} size="sm">
                          Periode: {ch.period ?? "permanent"}
                        </Badge>
                      </div>
                      <h3 className="mt-2 text-base font-bold text-[#11181C]">{ch.title}</h3>
                      <p className="mt-1 text-xs text-[#606876]">{ch.description}</p>
                    </div>

                    {ch.gameModuleVersionId && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="primary-outline"
                          leftIcon={<Eye size={14} />}
                          onClick={() => {
                            setPlayerMode("preview");
                            setPreviewTarget({ versionId: ch.gameModuleVersionId! });
                          }}
                        >
                          Preview Game Side Quest
                        </Button>
                      </div>
                    )}
                  </div>

                  {ch.gameModuleVersionId && (
                    <div className="flex items-center gap-2 rounded-lg border border-[#277BC0]/30 bg-[#E9F2F9]/60 px-3 py-2 text-xs text-[#1C5788]">
                      <Gamepad2 size={15} />
                      <span>
                        Side Quest ini terhubung ke <code>gameModuleVersionId</code>:{" "}
                        <strong>{ch.gameModuleVersionId}</strong> (Max Skor: {ch.maxScore ?? 100})
                      </span>
                    </div>
                  )}

                  {/* Tier Bronze / Silver / Gold */}
                  <div className="grid gap-3 sm:grid-cols-3">
                    {ch.tiers.map((tier) => (
                      <div
                        key={tier.id}
                        className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <Badge
                            color={
                              tier.tier === "gold"
                                ? "warning"
                                : tier.tier === "silver"
                                  ? "primary-outline"
                                  : "accent-outline"
                            }
                            size="sm"
                          >
                            TIER {tier.tier.toUpperCase()}
                          </Badge>
                          <span className="text-xs font-bold text-[#008559]">+{tier.rewardExp} EXP</span>
                        </div>
                        <p className="mt-2 text-xs font-semibold text-[#11181C]">
                          Target Threshold: {tier.threshold}x
                        </p>
                        {tier.badge && (
                          <p className="mt-1 text-[11px] text-[#277BC0]">
                            Hadiah Badge: <strong>{tier.badge.name}</strong>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>

            {/* Katalog Badge Hadiah */}
            <div className="space-y-4 lg:col-span-4">
              <Card padding={22} className="border-[#E8E8E8] bg-white">
                <div className="mb-3 flex items-center gap-2">
                  <Award size={18} className="text-[#F5A524]" />
                  <h3 className="text-base font-bold text-[#11181C]">Katalog Badge SMA</h3>
                </div>
                <p className="mb-4 text-xs text-[#606876]">
                  Badge yang otomatis diperoleh siswa saat menyelesaikan threshold Side Quest / Challenge.
                </p>

                <div className="space-y-3">
                  {badges.map((b) => (
                    <div key={b.id} className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#11181C]">{b.name}</span>
                        <code className="rounded bg-white px-1.5 py-0.5 text-[10px] text-[#277BC0]">{b.code}</code>
                      </div>
                      <p className="mt-1.5 text-xs text-[#606876]">{b.description}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal Tambah Quiz (Link GameModuleVersion) / Practice Studi Kasus */}
      <Dialog
        open={Boolean(testModalMode)}
        onClose={() => setTestModalMode(null)}
        onConfirm={handleCreateTest}
        isLoading={isCreatingTest}
        title={
          testModalMode === "quiz"
            ? "Tautkan Quiz Baru ke Versi Modul Game"
            : "Tambah Practice Studi Kasus & 3-Level Hint"
        }
        description={
          testModalMode === "quiz"
            ? "Membuat entri soal Quiz pada materi aktif dan menghubungkannya dengan gameModuleVersionId dari Game Module Studio."
            : "Membuat soal latihan pemrograman/studi kasus lengkap dengan 3 tingkat Hint (Pseudocode, Cloze Code, Full Code) dan Test Cases."
        }
        confirmText={testModalMode === "quiz" ? "Simpan & Tautkan Quiz" : "Simpan Practice & Hint"}
        className="max-w-[680px]"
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
                label="Judul Soal / Tantangan"
                requiredMark
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                fullWidth
              />
            </div>
          </div>

          {testModalMode === "quiz" && (
            <div className="space-y-3 rounded-xl border border-[#277BC0]/30 bg-[#E9F2F9]/50 p-4">
              <SelectField
                label="Pilih Versi Modul Game yang Sudah Published (gameModuleVersionId)"
                requiredMark
                fullWidth
                value={testGameVersionId}
                onChange={setTestGameVersionId}
                options={publishedVersionOptions}
              />

              <SelectField
                label="Tipe Pertanyaan Game (questionType)"
                requiredMark
                fullWidth
                value={testQuestionType}
                onChange={(val) => setTestQuestionType(val as QuestionTypeDto)}
                options={[
                  { label: "Multiple Choice (multiple_choice)", value: "multiple_choice" },
                  { label: "Sorting (sorting)", value: "sorting" },
                  { label: "Drag & Drop (drag_drop)", value: "drag_drop" },
                  { label: "Fill in the Blank (fill_blank)", value: "fill_blank" },
                  { label: "Checkbox Multi-Select (checkbox)", value: "checkbox" },
                  { label: "Pattern Painter (pattern_painter)", value: "pattern_painter" },
                  { label: "Maze Runner (maze_runner)", value: "maze_runner" },
                  { label: "Code Debugger (code_debugger)", value: "code_debugger" },
                ]}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3A3F48]">
              Instruksi / Prompt Soal <span className="text-[#FB2C36]">*</span>
            </label>
            <textarea
              rows={3}
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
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

          {testModalMode === "practice" && (
            <div className="space-y-4 border-t border-[#E8E8E8] pt-4">
              <h4 className="text-xs font-bold text-[#11181C]">Konfigurasi 3-Level Hint Bertingkat</h4>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#3A3F48]">
                  Hint Level 1 — Pseudocode (Langkah Algoritma)
                </label>
                <textarea
                  rows={2}
                  value={hint1Pseudocode}
                  onChange={(e) => setHint1Pseudocode(e.target.value)}
                  className="w-full rounded-lg border border-[#BABEC6] bg-white p-2 font-mono text-xs text-[#3A3F48]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#3A3F48]">
                  Hint Level 2 — Cloze Code (Kerangka Kode Rumpang)
                </label>
                <textarea
                  rows={3}
                  value={hint2Cloze}
                  onChange={(e) => setHint2Cloze(e.target.value)}
                  className="w-full rounded-lg border border-[#BABEC6] bg-white p-2 font-mono text-xs text-[#3A3F48]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#3A3F48]">
                  Hint Level 3 — Full Code (Solusi Referensi Lengkap)
                </label>
                <textarea
                  rows={3}
                  value={hint3Full}
                  onChange={(e) => setHint3Full(e.target.value)}
                  className="w-full rounded-lg border border-[#BABEC6] bg-white p-2 font-mono text-xs text-[#3A3F48]"
                />
              </div>

              <h4 className="pt-2 text-xs font-bold text-[#11181C]">Test Cases Evaluasi</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <InputField
                  label="Sample Input (Publik)"
                  value={sampleInput}
                  onChange={(e) => setSampleInput(e.target.value)}
                  fullWidth
                />
                <InputField
                  label="Sample Expected Output"
                  value={sampleOutput}
                  onChange={(e) => setSampleOutput(e.target.value)}
                  fullWidth
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#E8E8E8] bg-[#FAFCFF] px-3 py-2">
                <span className="text-xs font-semibold text-[#3A3F48]">Sertakan Hidden Test Case (Bobot 2x)</span>
                <SwitchButton checked={includeHiddenCase} onChange={setIncludeHiddenCase} />
              </div>

              {includeHiddenCase && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <InputField
                    label="Hidden Input (Rahasia)"
                    value={hiddenInput}
                    onChange={(e) => setHiddenInput(e.target.value)}
                    fullWidth
                  />
                  <InputField
                    label="Hidden Expected Output"
                    value={hiddenOutput}
                    onChange={(e) => setHiddenOutput(e.target.value)}
                    fullWidth
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>

      {/* Modal Buat Topik Baru */}
      <Dialog
        open={isTopicModalOpen}
        onClose={() => setIsTopicModalOpen(false)}
        onConfirm={handleCreateTopic}
        isLoading={isCreatingTopic}
        title="Tambah Bab / Topik SMA Baru"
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

      {/* Modal Buat Materi Baru */}
      <Dialog
        open={isMaterialModalOpen}
        onClose={() => setIsMaterialModalOpen(false)}
        onConfirm={handleCreateMaterial}
        isLoading={isCreatingMaterial}
        title="Tambah Materi Bacaan Baru"
        confirmText="Simpan Materi"
      >
        <div className="space-y-3">
          <InputField
            label="Nomor Urut Materi"
            type="number"
            min={1}
            value={String(matNumber)}
            onChange={(e) => setMatNumber(Number(e.target.value) || 1)}
            fullWidth
          />
          <InputField
            label="Judul Materi"
            requiredMark
            placeholder="Contoh: Implementasi Bubble Sort & Selection Sort"
            value={matTitle}
            onChange={(e) => setMatTitle(e.target.value)}
            fullWidth
          />
          <InputField
            label="Capaian Pembelajaran (Learning Outcome)"
            value={matOutcome}
            onChange={(e) => setMatOutcome(e.target.value)}
            fullWidth
          />
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#3A3F48]">Konten Materi (Markdown)</label>
            <textarea
              rows={4}
              value={matContent}
              onChange={(e) => setMatContent(e.target.value)}
              className="w-full rounded-lg border border-[#BABEC6] bg-white p-2.5 font-mono text-xs text-[#3A3F48]"
            />
          </div>
        </div>
      </Dialog>

      {/* Modal Preview Runtime Quiz / Side Quest */}
      <Dialog
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        showConfirmButton={false}
        cancelText="Tutup Preview"
        title={`Runtime Player Quiz: ${livePlayerPayload?.moduleName ?? previewDetail?.moduleName ?? ""}`}
        description="Uji runtime game dalam Mode Preview (simulasi lokal) atau Mode Siswa (POST /v1/progress/submissions + EXP)."
        className="max-w-[780px]"
      >
        {(livePlayerPayload || previewDetail) && (
          <div className="space-y-3">
            {previewTarget?.testId && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[#3A3F48]">
                  Mode Eksekusi Host (<code>testId: {previewTarget.testId.slice(0, 8)}...</code>):
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant={playerMode === "preview" ? "primary" : "primary-outline"}
                    onClick={() => setPlayerMode("preview")}
                  >
                    Mode Preview (Simulasi)
                  </Button>
                  <Button
                    variant={playerMode === "student-play" ? "success" : "primary-outline"}
                    onClick={() => setPlayerMode("student-play")}
                  >
                    Mode Siswa (Submit Skor &amp; EXP)
                  </Button>
                </div>
              </div>
            )}

            <SandboxPreviewPlayer
              title={`${livePlayerPayload?.moduleSlug ?? previewDetail?.moduleSlug} (v${livePlayerPayload?.version ?? previewDetail?.version})`}
              versionKey={`${previewTarget?.versionId}-${playerMode}-${Boolean(livePlayerPayload)}`}
              mode={previewTarget?.testId ? playerMode : "preview"}
              testId={previewTarget?.testId}
              customResultScreen={Boolean(
                ((livePlayerPayload?.manifest ?? previewDetail?.manifest) as Record<string, unknown> | null)
                  ?.custom_result_screen,
              )}
              html={previewFiles.html}
              css={previewFiles.css}
              js={previewFiles.js}
              files={
                livePlayerPayload?.files?.length
                  ? livePlayerPayload.files.map((f) => ({
                      relativePath: f.relativePath,
                      content: f.content ?? "",
                      mimeType: f.mimeType,
                      isEntrypoint: f.isEntrypoint,
                    }))
                  : undefined
              }
              config={livePlayerPayload?.config ?? previewDetail?.config ?? {}}
              maxScore={livePlayerPayload?.maxScore ?? 100}
              baseStorageUrl={livePlayerPayload?.baseStorageUrl}
              height={360}
            />
          </div>
        )}
      </Dialog>
    </div>
  );
}

export default function KurikulumPage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-[#E8E8E8] bg-white p-8 text-center text-xs text-[#606876]">
          Memuat modul integrasi Kurikulum SMA...
        </div>
      }
    >
      <KurikulumIntegrationContent />
    </React.Suspense>
  );
}
