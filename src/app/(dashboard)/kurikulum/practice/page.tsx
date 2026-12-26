"use client";

import * as React from "react";
import Link from "next/link";
import {
  Code2,
  Eye,
  EyeOff,
  Lightbulb,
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
import { MOCK_MATERIAL_AUTHORING, MOCK_PRACTICES } from "@/data/mock-studio";
import { useCurriculumSelector } from "@/hooks/useCurriculumSelector";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type {
  BloomLevelDto,
  DifficultyTypeDto,
  MaterialAuthoringDetailDto,
  PracticeCaseStudyItemDto,
  TestHintDetailDto,
} from "@/types/learning";

const DIFFICULTY_META: Record<
  DifficultyTypeDto,
  { label: string; dotClass: string; textClass: string }
> = {
  easy: { label: "Mudah", dotClass: "bg-[#00BC7D]", textClass: "text-[#008559]" },
  medium: { label: "Sedang", dotClass: "bg-[#E8A200]", textClass: "text-[#A66E00]" },
  hard: { label: "Sulit", dotClass: "bg-[#FB2C36]", textClass: "text-[#D92D20]" },
};

const BLOOM_LABELS: Record<BloomLevelDto, string> = {
  remember: "Mengingat",
  understand: "Memahami",
  apply: "Menerapkan",
  analyze: "Menganalisis",
  evaluate: "Mengevaluasi",
  create: "Mencipta",
};

const HINT_LEVEL_META: Array<{ level: 1 | 2 | 3; label: string; helper: string }> = [
  { level: 1, label: "Level 1 • Pseudocode", helper: "Langkah logika bahasa manusia" },
  { level: 2, label: "Level 2 • Cloze Code", helper: "Kerangka kode rumpang" },
  { level: 3, label: "Level 3 • Full Code", helper: "Contoh solusi lengkap" },
];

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
    activeMaterial,
    setSelectedMaterialId,
    handleSelectLevel,
    handleSelectSubject,
    handleSelectTopic,
  } = useCurriculumSelector();

  const [practices, setPractices] = React.useState<PracticeCaseStudyItemDto[]>(MOCK_PRACTICES);
  const [authoringDetail, setAuthoringDetail] = React.useState<MaterialAuthoringDetailDto | null>(
    MOCK_MATERIAL_AUTHORING["11111111-1111-4111-8111-111111111301"] ?? null,
  );
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail"; message: string } | null>(null);

  // Modal Detail Practice (inspect Hint & Test Cases secara bersih)
  const [detailTarget, setDetailTarget] = React.useState<PracticeCaseStudyItemDto | null>(null);
  const [activeHintLevel, setActiveHintLevel] = React.useState<1 | 2 | 3>(1);
  const [revealedHints, setRevealedHints] = React.useState<Record<string, string>>({});
  const [loadingHintKey, setLoadingHintKey] = React.useState<string | null>(null);

  // Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = React.useState<PracticeCaseStudyItemDto | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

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

  const visiblePractices = React.useMemo(
    () => (selectedMaterialId ? [...practices].sort((a, b) => a.number - b.number) : []),
    [selectedMaterialId, practices],
  );

  const activeAuthoring =
    selectedMaterialId && authoringDetail?.id === selectedMaterialId ? authoringDetail : null;

  const summary = React.useMemo(() => {
    const totalExp = visiblePractices.reduce((acc, p) => acc + (p.points ?? 0), 0);
    return { totalExp };
  }, [visiblePractices]);

  const nextPracticeNumber = React.useMemo(
    () => visiblePractices.reduce((max, p) => Math.max(max, p.number), 0) + 1,
    [visiblePractices],
  );

  const createPracticeHref = React.useMemo(() => {
    if (!selectedMaterialId) return "/kurikulum/practice/baru";
    const qs = new URLSearchParams({
      materialId: selectedMaterialId,
      nextNumber: String(nextPracticeNumber),
    });
    if (activeMaterial?.title) qs.set("materialTitle", activeMaterial.title);
    return `/kurikulum/practice/baru?${qs.toString()}`;
  }, [selectedMaterialId, nextPracticeNumber, activeMaterial]);

  const loadHintContent = React.useCallback(
    async (testId: string, level: 1 | 2 | 3) => {
      const cacheKey = `${testId}-${level}`;
      if (revealedHints[cacheKey]) return;

      setLoadingHintKey(cacheKey);
      try {
        const res = await apiFetch<TestHintDetailDto>(`/api/learning/tests/${testId}/hints/${level}`);
        if (res.data?.content) {
          setRevealedHints((prev) => ({ ...prev, [cacheKey]: res.data.content }));
          return;
        }
      } catch {
        // Fallback hanya untuk mode simulasi offline
        setRevealedHints((prev) => ({
          ...prev,
          [cacheKey]: STATIC_HINTS_LOOKUP[level] ?? "Isi hint belum tersedia.",
        }));
      } finally {
        setLoadingHintKey(null);
      }
    },
    [revealedHints],
  );

  const handleOpenDetail = (pr: PracticeCaseStudyItemDto) => {
    const sortedLevels = [...pr.availableHints].map((h) => h.level).sort((a, b) => a - b);
    const firstLevel = (sortedLevels[0] as 1 | 2 | 3 | undefined) ?? 1;
    setDetailTarget(pr);
    setActiveHintLevel(firstLevel);
    if (sortedLevels.length > 0) {
      void loadHintContent(pr.id, firstLevel);
    }
  };

  const handleConfirmDeletePractice = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/learning/tests/${target.id}`, { method: "DELETE" });
      setPractices((prev) => prev.filter((p) => p.id !== target.id));
      setDeleteTarget(null);
      setFeedback({ type: "success", message: `Practice "${target.title}" berhasil dihapus.` });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setPractices((prev) => prev.filter((p) => p.id !== target.id));
        setDeleteTarget(null);
        setFeedback({ type: "success", message: `Practice "${target.title}" dihapus dari sesi simulasi.` });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menghapus practice.",
        });
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const detailTestCases = React.useMemo(() => {
    if (!detailTarget) return [];
    const authoringTest = activeAuthoring?.tests?.find((t) => t.id === detailTarget.id);
    if (authoringTest?.testCases) return authoringTest.testCases;
    return detailTarget.sampleTestCases.map((tc) => ({ ...tc, weight: 1, isHidden: false }));
  }, [detailTarget, activeAuthoring]);

  const detailAvailableLevelSet = React.useMemo(
    () => new Set((detailTarget?.availableHints ?? []).map((h) => h.level)),
    [detailTarget],
  );

  return (
    <div className="space-y-5">
      {/* Header Fokus: Practice & Hint (Khusus SMA) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-encode text-2xl font-bold text-[#11181C]">Practice &amp; Hint</h1>
            <Badge color="primary-outline" size="sm">
              Khusus SMA
            </Badge>
          </div>
          <p className="mt-1 text-xs text-[#606876]">
            Khusus jenjang SMA — soal latihan studi kasus coding beserta Hint 1–3, test cases, dan sumber perhitungan Rank siswa SMA.
          </p>
        </div>

        {selectedMaterialId ? (
          <Link href={createPracticeHref} className="no-underline">
            <Button variant="primary" leftIcon={<Plus size={15} />}>
              Tambah Practice
            </Button>
          </Link>
        ) : (
          <Button variant="primary" leftIcon={<Plus size={15} />} disabled>
            Tambah Practice
          </Button>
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

      {/* Filter Bar: Terkunci SMA -> Mapel -> Bab -> Materi */}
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

      {/* Daftar Practice dalam 1 Card + Tabel Minimalis */}
      {!activeMaterial ? (
        <Card padding={36} className="border-[#E8E8E8] bg-white text-center">
          <div className="mx-auto flex max-w-md flex-col items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E9F2F9] text-[#2370AF]">
              <Code2 size={20} />
            </div>
            <h3 className="text-base font-semibold text-[#11181C]">Belum ada Materi yang dipilih</h3>
            <p className="text-xs leading-relaxed text-[#606876]">
              Buat atau pilih materi terlebih dahulu di halaman Materi &amp; Topik untuk menambahkan latihan Practice.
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
                Soal latihan coding di bawah ini muncul di menu Practice siswa beserta hint bertahapnya.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#606876] tabular-nums">
              <span className="font-medium text-[#11181C]">{visiblePractices.length} practice</span>
              <span className="text-[#CBD2DC]">•</span>
              <span className="font-semibold text-[#008559]">+{summary.totalExp} EXP</span>
            </div>
          </div>

          {visiblePractices.length === 0 ? (
            <div className="py-12 text-center">
              <Code2 size={28} className="mx-auto mb-2.5 text-[#B4BAC5]" />
              <p className="text-sm font-semibold text-[#11181C]">Belum ada soal Practice di materi ini</p>
              <p className="mt-1 text-xs text-[#606876]">
                Tambahkan soal studi kasus coding dengan 3-Level Hint dan Test Cases otomatis.
              </p>
              <div className="mt-4 flex justify-center">
                <Link href={createPracticeHref} className="no-underline">
                  <Button size="sm" variant="primary" leftIcon={<Plus size={14} />}>
                    Buat Practice Pertama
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
                    <th className="px-4 py-2.5">Soal Practice</th>
                    <th className="w-60 px-4 py-2.5">Hint &amp; Test Cases</th>
                    <th className="w-36 px-4 py-2.5">Poin &amp; Level</th>
                    <th className="w-36 px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5] bg-white">
                  {visiblePractices.map((pr) => {
                    const diff = DIFFICULTY_META[pr.difficulty] ?? DIFFICULTY_META.medium;
                    const authoringTest = activeAuthoring?.tests?.find((t) => t.id === pr.id);
                    const allCases =
                      authoringTest?.testCases ??
                      pr.sampleTestCases.map((tc) => ({ ...tc, weight: 1, isHidden: false }));
                    const hiddenCount = allCases.filter((tc) => tc.isHidden).length;
                    const publicCount = allCases.length - hiddenCount;
                    const hintCount = pr.availableHints.length;

                    return (
                      <tr key={pr.id} className="transition-colors hover:bg-[#FAFCFF]">
                        <td className="px-4 py-3.5 align-middle">
                          <span className="inline-flex rounded-md bg-[#E9F2F9] px-2 py-0.5 text-xs font-bold tabular-nums text-[#1C5788]">
                            #{pr.number}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <p className="font-semibold text-[#11181C]">{pr.title}</p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[#606876]">{pr.prompt}</p>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="space-y-1 text-xs">
                            <div className="flex items-center gap-1.5">
                              <Lightbulb
                                size={13}
                                className={hintCount > 0 ? "text-[#E8A200]" : "text-[#B4BAC5]"}
                                aria-hidden="true"
                              />
                              <span
                                className={
                                  hintCount > 0 ? "font-medium text-[#11181C]" : "text-[#888E9B]"
                                }
                              >
                                {hintCount > 0 ? `${hintCount}/3 Level Hint` : "Belum ada hint"}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#606876]">
                              <Code2 size={12} className="text-[#2370AF]" aria-hidden="true" />
                              {allCases.length > 0 ? (
                                <span>
                                  {allCases.length} kasus uji ({publicCount} publik
                                  {hiddenCount > 0 ? `, ${hiddenCount} rahasia` : ""})
                                </span>
                              ) : (
                                <span className="text-[#888E9B]">Belum ada test case</span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <p className="text-xs font-semibold tabular-nums text-[#11181C]">
                            +{pr.points} EXP
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                            <span className={`inline-flex items-center gap-1 font-medium ${diff.textClass}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${diff.dotClass}`} aria-hidden="true" />
                              {diff.label}
                            </span>
                            <span className="text-[#CBD2DC]">•</span>
                            <span className="text-[#606876]">{pr.maxAttempts ?? 3}x coba</span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right align-middle">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="neutral"
                              leftIcon={<Eye size={13} />}
                              onClick={() => handleOpenDetail(pr)}
                            >
                              Detail
                            </Button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(pr)}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] transition-colors hover:border-[#F5C2C7] hover:bg-[#FFF5F5]"
                              aria-label={`Hapus practice ${pr.title}`}
                              title="Hapus Practice"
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

      {/* Modal Detail Hint & Test Cases (Read-only inspector yang bersih) */}
      <Dialog
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        showConfirmButton={false}
        cancelText="Tutup"
        title={detailTarget ? `Practice #${detailTarget.number}: ${detailTarget.title}` : "Detail Practice"}
        description={
          detailTarget
            ? `+${detailTarget.points} EXP • ${DIFFICULTY_META[detailTarget.difficulty]?.label ?? detailTarget.difficulty} • Bloom: ${BLOOM_LABELS[detailTarget.bloomLevel] ?? detailTarget.bloomLevel} • Maks. ${detailTarget.maxAttempts ?? 3}x percobaan`
            : undefined
        }
        className="max-w-[760px]"
      >
        {detailTarget && (
          <div className="max-h-[68vh] space-y-5 overflow-y-auto pr-1">
            {/* Instruksi Soal */}
            <div className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-3.5">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#606876]">
                Instruksi Soal
              </p>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#11181C]">
                {detailTarget.prompt}
              </p>
            </div>

            {/* Hint Bertingkat (hanya tampilkan level yang benar-benar tersedia) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#11181C]">
                  <Lightbulb size={14} className="text-[#E8A200]" aria-hidden="true" />
                  <span>Hint Bertingkat</span>
                </div>
                <span className="text-[11px] text-[#606876]">
                  {detailTarget.availableHints.length}/3 level tersedia
                </span>
              </div>

              {detailTarget.availableHints.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D5DBE3] bg-[#FAFCFF] px-4 py-5 text-center text-xs text-[#888E9B]">
                  Soal ini belum memiliki hint bertingkat.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="inline-flex flex-wrap gap-1 rounded-lg border border-[#E8E8E8] bg-[#F4F6F8] p-1">
                    {HINT_LEVEL_META.map((h) => {
                      const available = detailAvailableLevelSet.has(h.level);
                      const isActive = activeHintLevel === h.level;
                      return (
                        <button
                          key={h.level}
                          type="button"
                          disabled={!available}
                          onClick={() => {
                            setActiveHintLevel(h.level);
                            void loadHintContent(detailTarget.id, h.level);
                          }}
                          className={[
                            "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                            !available
                              ? "cursor-not-allowed text-[#A0A7B4] opacity-60"
                              : isActive
                                ? "cursor-pointer bg-[#2370AF] text-white"
                                : "cursor-pointer text-[#606876] hover:bg-white hover:text-[#11181C]",
                          ].join(" ")}
                        >
                          {h.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-xl border border-[#1E2430] bg-[#11181C] p-3.5">
                    {loadingHintKey === `${detailTarget.id}-${activeHintLevel}` ? (
                      <p className="font-mono text-xs text-[#9BA1AB]">Memuat isi hint...</p>
                    ) : (
                      <pre className="m-0 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#E6F8F2]">
                        {revealedHints[`${detailTarget.id}-${activeHintLevel}`] ??
                          "Klik tab level di atas untuk melihat isi hint."}
                      </pre>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Test Cases */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#11181C]">
                  <Code2 size={14} className="text-[#2370AF]" aria-hidden="true" />
                  <span>Test Cases Evaluasi</span>
                </div>
                <span className="text-[11px] text-[#606876]">{detailTestCases.length} kasus uji</span>
              </div>

              {detailTestCases.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D5DBE3] bg-[#FAFCFF] px-4 py-5 text-center text-xs text-[#888E9B]">
                  Belum ada test case pada soal ini.
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-[#E8E8E8]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E8E8E8] bg-[#FAFCFF] text-[11px] font-semibold uppercase tracking-wide text-[#606876]">
                        <th className="px-3.5 py-2">Input</th>
                        <th className="px-3.5 py-2">Expected Output</th>
                        <th className="w-36 px-3.5 py-2 text-right">Visibilitas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF1F5] bg-white font-mono">
                      {detailTestCases.map((tc, idx) => (
                        <tr key={tc.id ?? idx}>
                          <td className="px-3.5 py-2.5 text-[#11181C]">{tc.input}</td>
                          <td className="px-3.5 py-2.5 font-semibold text-[#008559]">
                            {tc.expectedOutput}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-sans">
                            <span
                              className={[
                                "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium",
                                tc.isHidden
                                  ? "bg-[#FFF1F2] text-[#D92D20]"
                                  : "bg-[#ECFDF5] text-[#008559]",
                              ].join(" ")}
                            >
                              {tc.isHidden ? <EyeOff size={11} /> : <Eye size={11} />}
                              {tc.isHidden ? `Hidden (${tc.weight}x)` : `Publik (${tc.weight}x)`}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Dialog>

      {/* Modal Konfirmasi Hapus Practice */}
      <DialogConfirmation
        open={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDeletePractice}
        isLoading={isDeleting}
        variant="danger"
        title="Hapus Soal Practice?"
        description={
          deleteTarget
            ? `Soal "${deleteTarget.title}" beserta seluruh Hint dan Test Cases-nya akan dihapus dari materi ini.`
            : ""
        }
        confirmText="Ya, Hapus Practice"
        cancelText="Batal"
      />
    </div>
  );
}
