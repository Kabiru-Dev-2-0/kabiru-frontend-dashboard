"use client";

import * as React from "react";
import { Code2, Lightbulb, Plus, Trash2 } from "lucide-react";
import { CurriculumFilterBar } from "@/components/kurikulum/CurriculumFilterBar";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import { SwitchButton } from "@/components/ui/SwitchButton";
import { MOCK_MATERIAL_AUTHORING, MOCK_PRACTICES } from "@/data/mock-studio";
import { useCurriculumSelector } from "@/hooks/useCurriculumSelector";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import {
  CreateTestSchema,
  type BloomLevelDto,
  type DifficultyTypeDto,
  type MaterialAuthoringDetailDto,
  type PracticeCaseStudyItemDto,
  type TestHintDetailDto,
} from "@/types/learning";

const STATIC_HINTS_LOOKUP: Record<number, string> = {
  1: "Langkah 1: Hitung alamat memori elemen ke-i dengan rumus base_address + (i * ukuran_elemen).\nLangkah 2: Karena operasi aritmatika ini hanya 1 langkah konstan, tentukan notasinya.",
  2: "def get_element(arr, i):\n    # Akses langsung tanpa perulangan membutuhkan waktu O(___)\n    return arr[i]",
  3: "def get_element(arr, i):\n    # Kompleksitas waktu: O(1) karena tidak bergantung pada jumlah elemen n\n    return arr[i]",
};

export default function KurikulumPracticePage() {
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

  const [practices, setPractices] = React.useState<PracticeCaseStudyItemDto[]>(MOCK_PRACTICES);
  const [authoringDetail, setAuthoringDetail] = React.useState<MaterialAuthoringDetailDto | null>(
    MOCK_MATERIAL_AUTHORING["11111111-1111-4111-8111-111111111301"] ?? null,
  );
  const [revealedHints, setRevealedHints] = React.useState<Record<string, string>>({});
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  // Modal Tambah Practice
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [testNumber, setTestNumber] = React.useState(1);
  const [testTitle, setTestTitle] = React.useState("");
  const [testPrompt, setTestPrompt] = React.useState("");
  const [testPoints, setTestPoints] = React.useState(20);
  const [testDifficulty, setTestDifficulty] = React.useState<DifficultyTypeDto>("medium");
  const [testBloom, setTestBloom] = React.useState<BloomLevelDto>("apply");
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
  const [isCreating, setIsCreating] = React.useState(false);

  // Load practices & authoring detail saat materi berubah
  React.useEffect(() => {
    if (!selectedMaterialId) return;
    let active = true;

    Promise.all([
      apiFetch<PracticeCaseStudyItemDto[]>(`/api/learning/materials/${selectedMaterialId}/practices`),
      apiFetch<MaterialAuthoringDetailDto>(`/api/learning/materials/${selectedMaterialId}/authoring`),
    ])
      .then(([prRes, authRes]) => {
        if (!active) return;
        if (Array.isArray(prRes.data)) setPractices(prRes.data);
        if (authRes.data) setAuthoringDetail(authRes.data);
      })
      .catch(() => {
        if (!active) return;
        setAuthoringDetail(MOCK_MATERIAL_AUTHORING[selectedMaterialId] ?? null);
      });

    return () => {
      active = false;
    };
  }, [selectedMaterialId]);

  const visiblePractices = selectedMaterialId ? practices : [];
  const activeAuthoring =
    selectedMaterialId && authoringDetail?.id === selectedMaterialId ? authoringDetail : null;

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

  const openCreateModal = () => {
    if (!selectedMaterialId) {
      setFeedback({ type: "fail", message: "Pilih Materi Bacaan terlebih dahulu." });
      return;
    }
    const nextNum = visiblePractices.reduce((max, p) => Math.max(max, p.number), 0) + 1;
    setTestNumber(nextNum);
    setTestTitle("");
    setTestPrompt("");
    setTestPoints(20);
    setTestDifficulty("medium");
    setTestBloom("apply");
    setIsModalOpen(true);
  };

  const handleCreatePractice = async () => {
    const parsed = CreateTestSchema.safeParse({
      materialId: selectedMaterialId,
      gameModuleVersionId: null,
      number: testNumber,
      title: testTitle,
      questionType: "case_study" as const,
      prompt: testPrompt,
      points: testPoints,
      difficulty: testDifficulty,
      bloomLevel: testBloom,
      maxAttempts: 3,
      status: "published" as const,
      hints: [
        { level: 1, type: "pseudocode" as const, content: hint1Pseudocode },
        { level: 2, type: "cloze_code" as const, content: hint2Cloze },
        { level: 3, type: "full_code" as const, content: hint3Full },
      ],
      testCases: [
        { input: sampleInput, expectedOutput: sampleOutput, weight: 1, isHidden: false },
        ...(includeHiddenCase
          ? [{ input: hiddenInput, expectedOutput: hiddenOutput, weight: 2, isHidden: true }]
          : []),
      ],
    });

    if (!parsed.success) {
      setFeedback({ type: "fail", message: parsed.error.issues[0]?.message ?? "Data practice tidak valid." });
      return;
    }

    setIsCreating(true);
    try {
      await apiFetch("/api/learning/tests", { method: "POST", body: parsed.data });
      const [prRes, authRes] = await Promise.all([
        apiFetch<PracticeCaseStudyItemDto[]>(`/api/learning/materials/${selectedMaterialId}/practices`),
        apiFetch<MaterialAuthoringDetailDto>(`/api/learning/materials/${selectedMaterialId}/authoring`),
      ]);
      if (Array.isArray(prRes.data)) setPractices(prRes.data);
      if (authRes.data) setAuthoringDetail(authRes.data);
      setIsModalOpen(false);
      setFeedback({
        type: "success",
        message: `Practice "${testTitle}" lengkap dengan 3-Level Hint & Test Cases berhasil disimpan.`,
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        const newId = `11111111-1111-4111-8111-${Math.floor(100000000000 + Math.random() * 899999999999)}`;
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
        setIsModalOpen(false);
        setFeedback({ type: "success", message: `Practice "${testTitle}" ditambahkan (simulasi).` });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menyimpan practice.",
        });
      }
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeletePractice = async (testId: string, title: string) => {
    try {
      await apiFetch(`/api/learning/tests/${testId}`, { method: "DELETE" });
      setPractices((prev) => prev.filter((p) => p.id !== testId));
      setFeedback({ type: "success", message: `Practice "${title}" berhasil dihapus.` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setPractices((prev) => prev.filter((p) => p.id !== testId));
        setFeedback({ type: "success", message: `Practice "${title}" dihapus dari sesi simulasi.` });
      } else {
        setFeedback({ type: "fail", message: "Gagal menghapus practice." });
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Fokus: Practice & Hint */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Practice &amp; Hint</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Kelola soal latihan studi kasus coding beserta 3 tingkat Hint bertingkat dan test cases evaluasi otomatis.
          </p>
        </div>

        <Button
          variant="primary"
          leftIcon={<Plus size={15} />}
          onClick={openCreateModal}
          disabled={!selectedMaterialId}
        >
          Tambah Practice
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

      {/* Daftar Practice */}
      <div className="space-y-4">
        {visiblePractices.length === 0 ? (
          <Card padding={32} className="border-[#E8E8E8] bg-white text-center">
            <p className="text-sm font-semibold text-[#11181C]">Belum ada Practice Studi Kasus pada materi ini.</p>
            <p className="mt-1 text-xs text-[#606876]">
              Klik &quot;Tambah Practice&quot; di kanan atas untuk membuat soal coding dengan 3-Level Hint.
            </p>
          </Card>
        ) : (
          visiblePractices.map((pr) => {
            const authoringTest = activeAuthoring?.tests?.find((t) => t.id === pr.id);

            return (
              <Card key={pr.id} padding={20} className="space-y-4 border-[#E8E8E8] bg-white">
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
                    onClick={() => handleDeletePractice(pr.id, pr.title)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] hover:bg-[#FFF5F5]"
                    aria-label="Hapus Practice"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  {/* 3-Level Hint */}
                  <div className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#11181C]">
                        <Lightbulb size={15} className="text-[#F5A524]" />
                        <span>Hint Bertingkat (3 Level)</span>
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
                            size="sm"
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

                  {/* Test Cases */}
                  <div className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#11181C]">
                        <Code2 size={15} className="text-[#277BC0]" />
                        <span>Test Cases Evaluasi Kode</span>
                      </div>
                      <Badge color="primary-outline" size="sm">
                        Sample &amp; Hidden
                      </Badge>
                    </div>

                    <div className="space-y-2">
                      {(
                        authoringTest?.testCases ??
                        pr.sampleTestCases.map((tc) => ({ ...tc, weight: 1, isHidden: false }))
                      ).map((tc, idx) => (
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
                      ))}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal Tambah Practice */}
      <Dialog
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={handleCreatePractice}
        isLoading={isCreating}
        title="Tambah Practice Studi Kasus & 3-Level Hint"
        description="Buat soal latihan coding lengkap dengan 3 tingkat bantuan bertingkat dan test cases."
        confirmText="Simpan Practice & Hint"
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
                label="Judul Soal Practice"
                requiredMark
                placeholder="Contoh: Studi Kasus Pencarian Nilai Maksimum Array"
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                fullWidth
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3A3F48]">
              Instruksi / Prompt Soal <span className="text-[#FB2C36]">*</span>
            </label>
            <textarea
              rows={3}
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              placeholder="Tuliskan skenario soal dan fungsi yang harus dibuat siswa..."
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
        </div>
      </Dialog>
    </div>
  );
}
