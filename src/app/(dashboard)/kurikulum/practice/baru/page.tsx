"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Code2,
  Eye,
  EyeOff,
  Lightbulb,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { CurriculumFilterBar } from "@/components/kurikulum/CurriculumFilterBar";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import { useCurriculumSelector } from "@/hooks/useCurriculumSelector";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import {
  CreateTestSchema,
  type BloomLevelDto,
  type ContentStatusDto,
  type DifficultyTypeDto,
} from "@/types/learning";

interface TestCaseDraft {
  id: string;
  input: string;
  expectedOutput: string;
  weight: number;
  isHidden: boolean;
}

const HINT_TABS: Array<{
  level: 1 | 2 | 3;
  type: "pseudocode" | "cloze_code" | "full_code";
  shortLabel: string;
  title: string;
  description: string;
  placeholder: string;
}> = [
  {
    level: 1,
    type: "pseudocode",
    shortLabel: "Level 1 • Pseudocode",
    title: "Hint Level 1 — Alur Logika (Pseudocode)",
    description: "Berikan langkah penyelesaian dalam bahasa manusia tanpa membocorkan sintaks kode.",
    placeholder:
      "Langkah 1: Simpan elemen pertama sebagai nilai sementara.\nLangkah 2: Ulangi tiap elemen dan bandingkan satu per satu.",
  },
  {
    level: 2,
    type: "cloze_code",
    shortLabel: "Level 2 • Cloze Code",
    title: "Hint Level 2 — Kerangka Kode Rumpang",
    description: "Berikan struktur kode dengan bagian penting dikosongkan (___) agar siswa melengkapi sendiri.",
    placeholder:
      "def find_max(arr):\n    maks = arr[0]\n    for x in arr:\n        if x > ___:\n            maks = x\n    return maks",
  },
  {
    level: 3,
    type: "full_code",
    shortLabel: "Level 3 • Full Code",
    title: "Hint Level 3 — Solusi Referensi Lengkap",
    description: "Bantuan terakhir berupa kode lengkap jika siswa masih belum berhasil menemukan solusi.",
    placeholder:
      "def find_max(arr):\n    maks = arr[0]\n    for x in arr:\n        if x > maks:\n            maks = x\n    return maks",
  },
];

function createEmptyTestCase(isHidden: boolean): TestCaseDraft {
  return {
    id: `tc-${Math.random().toString(36).slice(2, 10)}`,
    input: "",
    expectedOutput: "",
    weight: isHidden ? 2 : 1,
    isHidden,
  };
}

function CreatePracticeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryMaterialId = searchParams.get("materialId") ?? "";
  const queryMaterialTitle = searchParams.get("materialTitle") ?? "";
  const queryNextNumber = Number(searchParams.get("nextNumber")) || 1;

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

  const effectiveMaterialId = queryMaterialId || selectedMaterialId;
  const effectiveMaterialTitle = queryMaterialTitle || activeMaterial?.title || "";

  // Detail Soal
  const [number, setNumber] = React.useState(queryNextNumber);
  const [title, setTitle] = React.useState("");
  const [prompt, setPrompt] = React.useState("");
  const [points, setPoints] = React.useState(20);
  const [difficulty, setDifficulty] = React.useState<DifficultyTypeDto>("medium");
  const [bloomLevel, setBloomLevel] = React.useState<BloomLevelDto>("apply");
  const [maxAttempts, setMaxAttempts] = React.useState(3);
  const [status, setStatus] = React.useState<ContentStatusDto>("published");

  // 3-Level Hint (fokus 1 tab per waktu agar bebas scroll bertumpuk)
  const [activeHintTab, setActiveHintTab] = React.useState<1 | 2 | 3>(1);
  const [hints, setHints] = React.useState<Record<1 | 2 | 3, string>>({
    1: "",
    2: "",
    3: "",
  });

  // Test Cases dinamis (maks 20)
  const [testCases, setTestCases] = React.useState<TestCaseDraft[]>([
    { id: "tc-initial-1", input: "", expectedOutput: "", weight: 1, isHidden: false },
    { id: "tc-initial-2", input: "", expectedOutput: "", weight: 2, isHidden: true },
  ]);

  const [isSaving, setIsSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const activeHintMeta = HINT_TABS.find((t) => t.level === activeHintTab) ?? HINT_TABS[0];

  const filledHintsCount = ([1, 2, 3] as const).filter((lvl) => hints[lvl].trim().length > 0).length;
  const validTestCases = testCases.filter(
    (tc) => tc.input.trim().length > 0 && tc.expectedOutput.trim().length > 0,
  );
  const publicCasesCount = validTestCases.filter((tc) => !tc.isHidden).length;
  const hiddenCasesCount = validTestCases.filter((tc) => tc.isHidden).length;

  const handleApplySampleTemplate = () => {
    setTitle((prev) => prev.trim() || "Mencari Nilai Maksimum dalam Array");
    setPrompt(
      (prev) =>
        prev.trim() ||
        "Buat fungsi `find_max(arr)` di Python yang menerima daftar bilangan bulat tidak kosong dan mengembalikan angka terbesarnya tanpa memakai fungsi bawaan `max()`.",
    );
    setHints({
      1: "Langkah 1: Inisialisasi variabel `maks` dengan elemen pertama `arr[0]`.\nLangkah 2: Telusuri tiap elemen dalam array menggunakan perulangan `for`.\nLangkah 3: Jika elemen saat ini lebih besar dari `maks`, perbarui nilai `maks`.",
      2: "def find_max(arr):\n    maks = arr[0]\n    for x in arr:\n        if x > ___:\n            maks = ___\n    return maks",
      3: "def find_max(arr):\n    maks = arr[0]\n    for x in arr:\n        if x > maks:\n            maks = x\n    return maks",
    });
    setTestCases([
      { id: "tc-tpl-1", input: "find_max([3, 9, 1, 5])", expectedOutput: "9", weight: 1, isHidden: false },
      { id: "tc-tpl-2", input: "find_max([-10, -3, -50])", expectedOutput: "-3", weight: 2, isHidden: true },
    ]);
  };

  const handleUpdateTestCase = (id: string, patch: Partial<TestCaseDraft>) => {
    setTestCases((prev) => prev.map((tc) => (tc.id === id ? { ...tc, ...patch } : tc)));
  };

  const handleAddTestCase = (isHidden: boolean) => {
    if (testCases.length >= 20) return;
    setTestCases((prev) => [...prev, createEmptyTestCase(isHidden)]);
  };

  const handleRemoveTestCase = (id: string) => {
    setTestCases((prev) => (prev.length > 1 ? prev.filter((tc) => tc.id !== id) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!effectiveMaterialId) {
      setErrorMessage("Pilih Materi Bacaan terlebih dahulu sebelum menyimpan soal Practice.");
      return;
    }

    // Pastikan tidak ada test case terisi setengah (hanya input atau hanya output)
    const partialRow = testCases.find(
      (tc) =>
        (tc.input.trim().length > 0 && tc.expectedOutput.trim().length === 0) ||
        (tc.input.trim().length === 0 && tc.expectedOutput.trim().length > 0),
    );
    if (partialRow) {
      setErrorMessage("Lengkapi kolom Input dan Expected Output pada setiap Test Case yang diisi, atau hapus baris kosong.");
      return;
    }

    const preparedHints = HINT_TABS.filter((t) => hints[t.level].trim().length > 0).map((t) => ({
      level: t.level,
      type: t.type,
      content: hints[t.level].trim(),
    }));

    const preparedTestCases = validTestCases.map((tc) => ({
      input: tc.input.trim(),
      expectedOutput: tc.expectedOutput.trim(),
      weight: Math.max(1, Math.min(100, Number(tc.weight) || 1)),
      isHidden: tc.isHidden,
    }));

    const parsed = CreateTestSchema.safeParse({
      materialId: effectiveMaterialId,
      gameModuleVersionId: null,
      number,
      title,
      questionType: "case_study" as const,
      prompt,
      points,
      difficulty,
      bloomLevel,
      maxAttempts,
      status,
      hints: preparedHints.length > 0 ? preparedHints : undefined,
      testCases: preparedTestCases.length > 0 ? preparedTestCases : undefined,
    });

    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Periksa kembali isian soal Practice.");
      return;
    }

    setIsSaving(true);
    try {
      await apiFetch("/api/learning/tests", { method: "POST", body: parsed.data });
      router.push("/kurikulum/practice");
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        router.push("/kurikulum/practice");
      } else {
        setErrorMessage(error instanceof Error ? error.message : "Gagal menyimpan soal Practice.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Top Bar Fokus */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/kurikulum/practice"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#606876] no-underline transition-colors hover:text-[#2370AF]"
          >
            <ArrowLeft size={14} />
            <span>Kembali ke Practice &amp; Hint</span>
          </Link>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Buat Soal Practice SMA Baru</h1>
          {effectiveMaterialTitle && (
            <p className="text-xs text-[#606876]">
              Target materi SMA: <strong className="font-semibold text-[#11181C]">{effectiveMaterialTitle}</strong>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="neutral"
            leftIcon={<Sparkles size={14} />}
            onClick={handleApplySampleTemplate}
          >
            Isi Contoh Soal
          </Button>
          <Link href="/kurikulum/practice" className="no-underline">
            <Button type="button" variant="neutral" disabled={isSaving}>
              Batal
            </Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            disabled={isSaving || !effectiveMaterialId}
            leftIcon={<Save size={15} />}
          >
            {isSaving ? "Menyimpan..." : "Simpan Practice"}
          </Button>
        </div>
      </div>

      {/* Jika dibuka langsung tanpa query materialId, tampilkan pemilih materi SMA */}
      {!queryMaterialId && (
        <CurriculumFilterBar
          mode="material"
          selectedLevel={selectedLevel}
          lockedLevel="SMA"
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
      )}

      {errorMessage && (
        <Alert
          variant="fail"
          title="Gagal Menyimpan Practice"
          description={errorMessage}
          onClose={() => setErrorMessage(null)}
        />
      )}

      {/* Workspace 2 Kolom Lega (tanpa modal sempit / scroll bertumpuk) */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* Kolom Utama (8 kolom): Detail Soal -> Hint Bertingkat -> Test Cases */}
        <div className="space-y-5 lg:col-span-8">
          {/* 1. Deskripsi Soal */}
          <Card padding={22} className="space-y-4 border-[#E8E8E8] bg-white">
            <div className="border-b border-[#EEF1F5] pb-3">
              <h2 className="text-sm font-bold text-[#11181C]">1. Detail Soal Studi Kasus</h2>
              <p className="mt-0.5 text-xs text-[#606876]">
                Tuliskan judul dan skenario pemrograman yang harus diselesaikan siswa.
              </p>
            </div>

            <InputField
              label="Judul Soal"
              requiredMark
              placeholder="Contoh: Mencari Nilai Maksimum dalam Array"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              fullWidth
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3A3F48]">
                Instruksi &amp; Skenario Soal <span className="text-[#FB2C36]">*</span>
              </label>
              <textarea
                rows={5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Jelaskan masalah, nama fungsi atau format input/output yang diharapkan dari kode siswa..."
                className="w-full resize-y rounded-lg border border-[#D5DBE3] bg-white p-3 text-xs leading-relaxed text-[#11181C] placeholder:text-[#888E9B] focus:border-[#277BC0] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#277BC0]"
              />
            </div>
          </Card>

          {/* 2. Hint Bertingkat (Tabbed — 1 level fokus per waktu) */}
          <Card padding={22} className="space-y-4 border-[#E8E8E8] bg-white">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EEF1F5] pb-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <Lightbulb size={15} className="text-[#E8A200]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-[#11181C]">2. Hint Bertingkat (Opsional)</h2>
                </div>
                <p className="mt-0.5 text-xs text-[#606876]">
                  Bantuan bertahap saat siswa kesulitan: dari logika umum sampai kode lengkap.
                </p>
              </div>
              <span className="text-xs font-medium text-[#606876] tabular-nums">
                {filledHintsCount}/3 level terisi
              </span>
            </div>

            {/* Tab Selector Level 1 | 2 | 3 */}
            <div className="grid gap-2 sm:grid-cols-3" role="tablist" aria-label="Pilih Level Hint">
              {HINT_TABS.map((tab) => {
                const isActive = activeHintTab === tab.level;
                const isFilled = hints[tab.level].trim().length > 0;
                return (
                  <button
                    key={tab.level}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveHintTab(tab.level)}
                    className={[
                      "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-colors",
                      isActive
                        ? "border-[#2370AF] bg-[#EFF6FC] text-[#2370AF]"
                        : "border-[#E8E8E8] bg-white text-[#606876] hover:border-[#CBD2DC] hover:text-[#11181C]",
                    ].join(" ")}
                  >
                    <span className="truncate">{tab.shortLabel}</span>
                    {isFilled ? (
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#00BC7D] text-white">
                        <Check size={10} strokeWidth={3} />
                      </span>
                    ) : (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#D5DBE3]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label className="text-xs font-semibold text-[#11181C]">{activeHintMeta.title}</label>
                <span className="text-[11px] text-[#606876]">{activeHintMeta.description}</span>
              </div>
              <textarea
                rows={6}
                value={hints[activeHintTab]}
                onChange={(e) =>
                  setHints((prev) => ({
                    ...prev,
                    [activeHintTab]: e.target.value,
                  }))
                }
                placeholder={activeHintMeta.placeholder}
                className="w-full resize-y rounded-lg border border-[#D5DBE3] bg-[#FAFCFF] p-3 font-mono text-xs leading-relaxed text-[#11181C] placeholder:text-[#9BA1AB] focus:border-[#277BC0] focus:bg-white focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#277BC0]"
              />
            </div>
          </Card>

          {/* 3. Test Cases Evaluasi Dinamis */}
          <Card padding={22} className="space-y-4 border-[#E8E8E8] bg-white">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EEF1F5] pb-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <Code2 size={15} className="text-[#2370AF]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-[#11181C]">3. Test Cases Evaluasi Kode</h2>
                </div>
                <p className="mt-0.5 text-xs text-[#606876]">
                  <strong>Sample Publik</strong> terlihat oleh siswa sebagai contoh; <strong>Hidden</strong> dipakai diam-diam untuk menilai kode.
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="neutral"
                  leftIcon={<Plus size={13} />}
                  onClick={() => handleAddTestCase(false)}
                  disabled={testCases.length >= 20}
                >
                  Sample Publik
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="neutral"
                  leftIcon={<Plus size={13} />}
                  onClick={() => handleAddTestCase(true)}
                  disabled={testCases.length >= 20}
                >
                  Hidden
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {testCases.map((tc, index) => (
                <div
                  key={tc.id}
                  className="space-y-3 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#11181C]">Kasus Uji #{index + 1}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateTestCase(tc.id, {
                            isHidden: !tc.isHidden,
                            weight: !tc.isHidden ? 2 : 1,
                          })
                        }
                        className={[
                          "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors",
                          tc.isHidden
                            ? "border-[#F5C2C7] bg-[#FFF1F2] text-[#D92D20]"
                            : "border-[#A7F3D0] bg-[#ECFDF5] text-[#008559]",
                        ].join(" ")}
                        title="Klik untuk mengganti Publik / Hidden"
                      >
                        {tc.isHidden ? <EyeOff size={11} /> : <Eye size={11} />}
                        {tc.isHidden ? "Hidden (Rahasia)" : "Sample Publik"}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 text-[11px] text-[#606876]">
                        <span>Bobot</span>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={tc.weight}
                          onChange={(e) =>
                            handleUpdateTestCase(tc.id, {
                              weight: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="h-7 w-14 rounded-md border border-[#D5DBE3] bg-white px-2 text-center text-xs font-semibold text-[#11181C] focus:border-[#277BC0] focus:outline-none"
                        />
                      </label>

                      {testCases.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTestCase(tc.id)}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#E8E8E8] bg-white text-[#FB2C36] transition-colors hover:bg-[#FFF5F5]"
                          aria-label={`Hapus kasus uji #${index + 1}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#606876]">Input</label>
                      <input
                        type="text"
                        value={tc.input}
                        onChange={(e) => handleUpdateTestCase(tc.id, { input: e.target.value })}
                        placeholder={tc.isHidden ? "Contoh: [-10, -3, -50]" : "Contoh: [3, 9, 1, 5]"}
                        className="h-9 w-full rounded-lg border border-[#D5DBE3] bg-white px-3 font-mono text-xs text-[#11181C] placeholder:text-[#9BA1AB] focus:border-[#277BC0] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#277BC0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#606876]">
                        Expected Output
                      </label>
                      <input
                        type="text"
                        value={tc.expectedOutput}
                        onChange={(e) => handleUpdateTestCase(tc.id, { expectedOutput: e.target.value })}
                        placeholder={tc.isHidden ? "Contoh: -3" : "Contoh: 9"}
                        className="h-9 w-full rounded-lg border border-[#D5DBE3] bg-white px-3 font-mono text-xs text-[#008559] placeholder:text-[#9BA1AB] focus:border-[#277BC0] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#277BC0]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Kolom Kanan (4 kolom): Pengaturan & Checklist Kelengkapan */}
        <div className="space-y-5 lg:sticky lg:top-[88px] lg:col-span-4">
          <Card padding={20} className="space-y-4 border-[#E8E8E8] bg-white">
            <h2 className="border-b border-[#EEF1F5] pb-2.5 text-sm font-bold text-[#11181C]">
              Pengaturan Soal
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Urutan Soal"
                type="number"
                min={1}
                value={String(number)}
                onChange={(e) => setNumber(Math.max(1, Number(e.target.value) || 1))}
                fullWidth
              />
              <InputField
                label="Hadiah EXP"
                type="number"
                min={1}
                max={1000}
                value={String(points)}
                onChange={(e) => setPoints(Math.max(1, Number(e.target.value) || 10))}
                fullWidth
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Kesulitan"
                fullWidth
                value={difficulty}
                onChange={(v) => setDifficulty(v as DifficultyTypeDto)}
                options={[
                  { label: "Mudah", value: "easy" },
                  { label: "Sedang", value: "medium" },
                  { label: "Sulit", value: "hard" },
                ]}
              />
              <InputField
                label="Maks. Percobaan"
                type="number"
                min={1}
                max={100}
                value={String(maxAttempts)}
                onChange={(e) => setMaxAttempts(Math.max(1, Number(e.target.value) || 3))}
                fullWidth
              />
            </div>

            <SelectField
              label="Level Kognitif (Bloom)"
              fullWidth
              value={bloomLevel}
              onChange={(v) => setBloomLevel(v as BloomLevelDto)}
              options={[
                { label: "Mengingat (Remember)", value: "remember" },
                { label: "Memahami (Understand)", value: "understand" },
                { label: "Menerapkan (Apply)", value: "apply" },
                { label: "Menganalisis (Analyze)", value: "analyze" },
                { label: "Mengevaluasi (Evaluate)", value: "evaluate" },
                { label: "Mencipta (Create)", value: "create" },
              ]}
            />

            <SelectField
              label="Status Publikasi"
              fullWidth
              value={status}
              onChange={(v) => setStatus(v as ContentStatusDto)}
              options={[
                { label: "Published (Langsung tampil ke siswa)", value: "published" },
                { label: "Draft (Disimpan dulu)", value: "draft" },
              ]}
            />
          </Card>

          <Card padding={20} className="space-y-3 border-[#E8E8E8] bg-white">
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#606876]">
              Ringkasan Kelengkapan
            </h2>
            <ul className="m-0 list-none space-y-2 p-0 text-xs">
              <li className="flex items-center gap-2 text-[#11181C]">
                {title.trim().length >= 3 && prompt.trim().length > 0 ? (
                  <CheckCircle2 size={14} className="shrink-0 text-[#00BC7D]" />
                ) : (
                  <Circle size={14} className="shrink-0 text-[#CBD2DC]" />
                )}
                <span>Judul &amp; instruksi soal wajib diisi</span>
              </li>
              <li className="flex items-center gap-2 text-[#11181C]">
                {filledHintsCount > 0 ? (
                  <CheckCircle2 size={14} className="shrink-0 text-[#00BC7D]" />
                ) : (
                  <Circle size={14} className="shrink-0 text-[#CBD2DC]" />
                )}
                <span>Hint bertingkat terisi ({filledHintsCount}/3 level)</span>
              </li>
              <li className="flex items-center gap-2 text-[#11181C]">
                {validTestCases.length > 0 ? (
                  <CheckCircle2 size={14} className="shrink-0 text-[#00BC7D]" />
                ) : (
                  <Circle size={14} className="shrink-0 text-[#CBD2DC]" />
                )}
                <span>
                  Test cases ({publicCasesCount} publik, {hiddenCasesCount} rahasia)
                </span>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </form>
  );
}

export default function KurikulumPracticeBaruPage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-[#E8E8E8] bg-white p-8 text-center text-xs text-[#606876]">
          Memuat editor soal Practice...
        </div>
      }
    >
      <CreatePracticeContent />
    </React.Suspense>
  );
}
