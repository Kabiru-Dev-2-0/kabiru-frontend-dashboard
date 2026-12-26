"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  Calendar,
  Eye,
  Gamepad2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Trophy,
} from "lucide-react";
import { LevelSegmentedControl } from "@/components/kurikulum/CurriculumFilterBar";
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
  MOCK_CHALLENGES,
} from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { EducationLevelCode } from "@/types/auth";
import type { GamePlayerPayloadDto } from "@/types/game";
import type { ChallengeCatalogItemDto } from "@/types/learning";

type TierCode = "bronze" | "silver" | "gold";

const CHALLENGE_TYPE_META: Record<
  ChallengeCatalogItemDto["type"],
  { label: string; unitSingular: string; unitPlural: string }
> = {
  streak: {
    label: "Streak Harian",
    unitSingular: "hari berturut-turut",
    unitPlural: "hari berturut-turut",
  },
  total_exp: {
    label: "Kumpulkan EXP",
    unitSingular: "EXP",
    unitPlural: "EXP",
  },
  test_count: {
    label: "Selesaikan Soal / Game",
    unitSingular: "soal selesai",
    unitPlural: "soal selesai",
  },
  topic_completion: {
    label: "Tamatkan Bab / Topik",
    unitSingular: "bab tamat",
    unitPlural: "bab tamat",
  },
};

const PERIOD_LABELS: Record<string, string> = {
  daily: "Reset harian",
  weekly: "Reset mingguan",
  monthly: "Reset bulanan",
  event: "Event terbatas",
  permanent: "Sekali selamanya",
};

const TIER_LABEL: Record<TierCode, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
};

function formatTargetWithUnit(type: ChallengeCatalogItemDto["type"], value: number): string {
  const meta = CHALLENGE_TYPE_META[type];
  return `${value} ${value === 1 ? meta.unitSingular : meta.unitPlural}`;
}

function formatDateRange(startsAt?: string | null, endsAt?: string | null): string | null {
  if (!startsAt && !endsAt) return null;
  const fmt = (val: string) =>
    new Date(val).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  if (startsAt && endsAt) return `${fmt(startsAt)} – ${fmt(endsAt)}`;
  if (startsAt) return `Mulai ${fmt(startsAt)}`;
  return `Sampai ${fmt(endsAt!)}`;
}

function resolveScheduleBadge(ch: ChallengeCatalogItemDto): {
  label: string;
  color: "warning-outline" | "disabled";
} | null {
  if (!ch.isActive) return null;
  const now = Date.now();
  if (ch.startsAt && new Date(ch.startsAt).getTime() > now) {
    return { label: "Belum Mulai", color: "warning-outline" };
  }
  if (ch.endsAt && new Date(ch.endsAt).getTime() < now) {
    return { label: "Berakhir", color: "disabled" };
  }
  return null;
}

async function fetchAllChallengesAcrossLevels(): Promise<ChallengeCatalogItemDto[]> {
  const levels: EducationLevelCode[] = ["SD", "SMP", "SMA"];
  const results = await Promise.allSettled(
    levels.map((lvl) =>
      apiFetch<ChallengeCatalogItemDto[]>(
        `/api/learning/challenges?level=${lvl}&onlyActive=false`,
      ),
    ),
  );

  const byId = new Map<string, ChallengeCatalogItemDto>();
  let anySucceeded = false;
  for (const res of results) {
    if (res.status === "fulfilled" && Array.isArray(res.value.data)) {
      anySucceeded = true;
      for (const item of res.value.data) {
        byId.set(item.id, item);
      }
    }
  }
  return anySucceeded ? Array.from(byId.values()) : MOCK_CHALLENGES;
}

export interface ChallengeListWorkspaceProps {
  kind: "side-quest" | "misi";
  initialQuery?: string;
}

export function ChallengeListWorkspace({
  kind,
  initialQuery = "",
}: ChallengeListWorkspaceProps) {
  const isSideQuest = kind === "side-quest";
  const basePath = isSideQuest ? "/gamifikasi/side-quest" : "/gamifikasi/misi";

  const [selectedLevel, setSelectedLevel] = React.useState<EducationLevelCode>("SMA");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">("all");
  const [searchQuery, setSearchQuery] = React.useState(initialQuery);

  const [allChallenges, setAllChallenges] =
    React.useState<ChallengeCatalogItemDto[]>(MOCK_CHALLENGES);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "fail";
    message: string;
  } | null>(null);

  // Preview Game Side Quest (Mode Preview vs Mode Siswa Submit EXP & Badge)
  const [previewTarget, setPreviewTarget] = React.useState<{
    versionId: string;
    challengeId: string;
    title: string;
    maxScore: number;
  } | null>(null);
  const [playerMode, setPlayerMode] = React.useState<"preview" | "student-play">("preview");
  const [livePlayerPayload, setLivePlayerPayload] = React.useState<GamePlayerPayloadDto | null>(
    null,
  );

  // Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; label: string } | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = React.useState(false);

  const refreshData = React.useCallback(async () => {
    const freshChallenges = await fetchAllChallengesAcrossLevels();
    setAllChallenges(freshChallenges);
  }, []);

  React.useEffect(() => {
    let active = true;
    fetchAllChallengesAcrossLevels().then((list) => {
      if (active) setAllChallenges(list);
    });
    return () => {
      active = false;
    };
  }, []);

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

  const scopedChallenges = React.useMemo(
    () =>
      allChallenges.filter((ch) => {
        const matchesKind = isSideQuest
          ? Boolean(ch.gameModuleVersionId)
          : !ch.gameModuleVersionId;
        if (!matchesKind) return false;
        return !ch.educationLevelCode || ch.educationLevelCode === selectedLevel;
      }),
    [allChallenges, isSideQuest, selectedLevel],
  );

  const filteredChallenges = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedChallenges.filter((ch) => {
      if (statusFilter === "active" && !ch.isActive) return false;
      if (statusFilter === "inactive" && ch.isActive) return false;
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        (ch.description ?? "").toLowerCase().includes(q) ||
        ch.tiers.some((t) => (t.badge?.name ?? "").toLowerCase().includes(q))
      );
    });
  }, [scopedChallenges, statusFilter, searchQuery]);

  async function handleQuickToggleActive(ch: ChallengeCatalogItemDto) {
    setTogglingId(ch.id);
    try {
      await apiFetch(`/api/learning/challenges/${ch.id}`, {
        method: "PATCH",
        body: { isActive: !ch.isActive },
      });
      setAllChallenges((prev) =>
        prev.map((item) => (item.id === ch.id ? { ...item, isActive: !ch.isActive } : item)),
      );
      setFeedback({
        type: "success",
        message: `${isSideQuest ? "Side Quest" : "Misi"} "${ch.title}" ${
          !ch.isActive ? "diaktifkan" : "dinonaktifkan"
        }.`,
      });
    } catch (err) {
      setFeedback({
        type: "fail",
        message: err instanceof ApiClientError ? err.message : "Gagal mengubah status.",
      });
    } finally {
      setTogglingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/learning/challenges/${deleteTarget.id}`, { method: "DELETE" });
      setFeedback({
        type: "success",
        message: `${isSideQuest ? "Side Quest" : "Misi"} "${deleteTarget.label}" berhasil dihapus.`,
      });
      setDeleteTarget(null);
      await refreshData();
    } catch (err) {
      setFeedback({
        type: "fail",
        message: err instanceof ApiClientError ? err.message : "Gagal menghapus item.",
      });
    } finally {
      setIsDeleting(false);
    }
  }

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

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">
            {isSideQuest ? "Side Quest Game" : "Misi Belajar"}
          </h1>
          <p className="mt-1 text-xs text-[#606876]">
            {isSideQuest
              ? "Kelola tantangan event mini-game mandiri (tanpa terikat materi) dari Game Studio berhadiah EXP & Badge."
              : "Atur misi belajar otomatis harian, mingguan, atau permanen berdasarkan streak, EXP, soal, dan bab."}
          </p>
        </div>

        <Link href={`${basePath}/baru?level=${selectedLevel}`} className="no-underline">
          <Button size="sm" leftIcon={<Plus size={15} />}>
            {isSideQuest ? "Buat Side Quest" : "Buat Misi"}
          </Button>
        </Link>
      </div>

      {feedback && (
        <Alert
          variant={feedback.type}
          title={feedback.type === "success" ? "Berhasil" : "Terjadi Kesalahan"}
          description={feedback.message}
          dismissible
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEEF2] pb-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-44">
            <LevelSegmentedControl value={selectedLevel} onChange={setSelectedLevel} />
          </div>
          <div className="w-36">
            <SelectField
              fullWidth
              selectSize="sm"
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as "all" | "active" | "inactive")}
              options={[
                { label: "Semua Status", value: "all" },
                { label: "Hanya Aktif", value: "active" },
                { label: "Nonaktif", value: "inactive" },
              ]}
            />
          </div>
        </div>

        <div className="w-64">
          <InputField
            fullWidth
            inputSize="sm"
            iconPosition="left"
            icon={<Search size={14} />}
            placeholder={
              isSideQuest ? "Cari judul side quest atau badge..." : "Cari judul misi atau badge..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Tabel Daftar */}
      <Card padding={0} className="overflow-hidden border-[#E8E8E8] bg-white">
        <div className="flex items-center justify-between border-b border-[#F0F1F3] px-5 py-3.5">
          <div className="flex items-center gap-2">
            {isSideQuest ? (
              <Gamepad2 size={15} className="text-[#2370AF]" />
            ) : (
              <Trophy size={15} className="text-[#2370AF]" />
            )}
            <div>
              <h2 className="font-encode text-sm font-bold text-[#11181C]">
                {isSideQuest
                  ? `Side Quest Mini-Game (${selectedLevel} & Umum)`
                  : `Misi Belajar Otomatis (${selectedLevel} & Umum)`}
              </h2>
              <p className="mt-0.5 text-[11px] text-[#606876]">
                Aktifkan atau nonaktifkan langsung dengan 1 klik. Hadiah EXP &amp; Badge cair otomatis (anti-farming).
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-[#606876]">
            {filteredChallenges.length} {isSideQuest ? "side quest" : "misi"}
          </span>
        </div>

        {filteredChallenges.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-[#11181C]">
              {isSideQuest
                ? `Belum ada Side Quest Mini-Game untuk jenjang ${selectedLevel}.`
                : `Belum ada Misi Belajar untuk jenjang ${selectedLevel}.`}
            </p>
            <p className="mt-1 text-xs text-[#606876]">
              {isSideQuest
                ? "Pasang modul game terpublikasi dari Game Studio untuk membuat event tantangan berhadiah EXP & Badge."
                : "Buat misi streak harian, target EXP, atau penamatan bab untuk memotivasi siswa."}
            </p>
            <div className="mt-4">
              <Link href={`${basePath}/baru?level=${selectedLevel}`} className="no-underline">
                <Button size="sm" leftIcon={<Plus size={14} />}>
                  {isSideQuest ? "Buat Side Quest Pertama" : "Buat Misi Pertama"}
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#F0F1F3] bg-[#FAFBFC] text-[11px] font-semibold uppercase tracking-wide text-[#606876]">
                  <th className="px-5 py-3">{isSideQuest ? "Side Quest & Event" : "Misi & Ketentuan"}</th>
                  <th className="px-4 py-3">Target &amp; Hadiah</th>
                  <th className="px-4 py-3">Aktif</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1F3]">
                {filteredChallenges.map((ch) => {
                  const scheduleBadge = resolveScheduleBadge(ch);
                  const dateRange = formatDateRange(ch.startsAt, ch.endsAt);
                  const isMultiTier = ch.tiers.length > 1;
                  return (
                    <tr
                      key={ch.id}
                      className={[
                        "align-top transition-colors hover:bg-[#FAFCFF]",
                        !ch.isActive ? "opacity-70" : "",
                      ].join(" ")}
                    >
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-[#11181C]">
                            {ch.title}
                          </span>
                          <Badge color="primary-outline" size="sm">
                            {ch.educationLevelCode ?? "Semua Jenjang"}
                          </Badge>
                          {scheduleBadge && (
                            <Badge color={scheduleBadge.color} size="sm">
                              {scheduleBadge.label}
                            </Badge>
                          )}
                        </div>

                        {ch.description && (
                          <p className="mt-1 max-w-lg text-[11px] leading-relaxed text-[#606876]">
                            {ch.description}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#606876]">
                          <span>
                            {isSideQuest
                              ? `Mini-Game • Skor Maks ${ch.maxScore ?? 100}`
                              : CHALLENGE_TYPE_META[ch.type].label}
                          </span>
                          <span aria-hidden="true">•</span>
                          <span>{PERIOD_LABELS[ch.period ?? "permanent"] ?? ch.period}</span>
                          {dateRange && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span className="inline-flex items-center gap-1 text-[#277BC0]">
                                <Calendar size={11} />
                                {dateRange}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-col gap-1.5">
                          {ch.tiers.map((t) => (
                            <div
                              key={t.id}
                              className="flex flex-wrap items-center gap-2 rounded-lg border border-[#ECEEF2] bg-[#FAFBFC] px-2.5 py-1.5 text-[11px]"
                            >
                              {isMultiTier && (
                                <span
                                  className={[
                                    "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                                    t.tier === "gold"
                                      ? "bg-[#FEF3C7] text-[#B45309]"
                                      : t.tier === "silver"
                                        ? "bg-[#E2E8F0] text-[#475569]"
                                        : "bg-[#FFEDD5] text-[#9A3412]",
                                  ].join(" ")}
                                >
                                  {TIER_LABEL[t.tier]}
                                </span>
                              )}
                              <span className="font-semibold text-[#11181C]">
                                {isSideQuest
                                  ? `Skor ≥ ${t.threshold}/${ch.maxScore ?? 100}`
                                  : formatTargetWithUnit(ch.type, t.threshold)}
                              </span>
                              <span className="text-[#888E9B]" aria-hidden="true">
                                →
                              </span>
                              <span className="font-semibold text-[#008559]">
                                +{t.rewardExp} EXP
                              </span>
                              {t.badge && (
                                <Link
                                  href={`/gamifikasi/badge?q=${encodeURIComponent(t.badge.name)}`}
                                  title="Lihat detail badge di Katalog Badge"
                                  className="inline-flex items-center gap-1 rounded-full bg-[#FEF4E6] px-2 py-0.5 text-[10px] font-semibold text-[#B45309] no-underline transition-colors hover:bg-[#FDE6C4]"
                                >
                                  <Award size={10} />
                                  {t.badge.name}
                                </Link>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-4">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={ch.isActive}
                          disabled={togglingId === ch.id}
                          onClick={() => handleQuickToggleActive(ch)}
                          title={ch.isActive ? "Klik untuk menonaktifkan" : "Klik untuk mengaktifkan"}
                          className={[
                            "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-0 transition-colors",
                            ch.isActive ? "bg-[#00BC7D]" : "bg-[#D1D5DB]",
                            togglingId === ch.id ? "opacity-50" : "",
                          ].join(" ")}
                        >
                          <span
                            className={[
                              "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform",
                              ch.isActive ? "translate-x-[18px]" : "translate-x-[3px]",
                            ].join(" ")}
                          />
                        </button>
                        <div className="mt-1 text-[10px] font-medium text-[#606876]">
                          {ch.isActive ? "Aktif" : "Nonaktif"}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isSideQuest && ch.gameModuleVersionId && (
                            <Button
                              size="sm"
                              variant="neutral"
                              leftIcon={<Eye size={13} />}
                              onClick={() => {
                                setPlayerMode("preview");
                                setPreviewTarget({
                                  versionId: ch.gameModuleVersionId!,
                                  challengeId: ch.id,
                                  title: ch.title,
                                  maxScore: ch.maxScore ?? 100,
                                });
                              }}
                            >
                              Uji
                            </Button>
                          )}
                          <Link href={`${basePath}/${ch.id}/edit`} className="no-underline">
                            <Button size="sm" variant="primary-outline" leftIcon={<Pencil size={13} />}>
                              Edit
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="error-outline"
                            onClick={() => setDeleteTarget({ id: ch.id, label: ch.title })}
                            aria-label={`Hapus ${ch.title}`}
                          >
                            <Trash2 size={13} />
                          </Button>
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

      {/* Modal Uji Side Quest Game */}
      {isSideQuest && (
        <Dialog
          open={Boolean(previewTarget)}
          onClose={() => {
            setPreviewTarget(null);
            setLivePlayerPayload(null);
          }}
          showConfirmButton={false}
          cancelText="Tutup Preview"
          title={`Uji Side Quest Game: ${previewTarget?.title ?? activeLivePayload?.moduleName ?? ""}`}
          className="max-w-[820px]"
        >
          {(activeLivePayload || previewDetail) && previewTarget && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECEEF2] bg-[#FAFBFC] px-3.5 py-2.5">
                <span className="text-xs font-medium text-[#606876]">
                  Mode Eksekusi Sandbox:
                </span>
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
                    Mode Siswa (Submit EXP &amp; Badge)
                  </Button>
                </div>
              </div>

              <SandboxPreviewPlayer
                title={`${activeLivePayload?.moduleSlug ?? previewDetail?.moduleSlug} (v${activeLivePayload?.version ?? previewDetail?.version})`}
                versionKey={`${previewTarget.versionId}-${playerMode}-${Boolean(activeLivePayload)}`}
                mode={playerMode}
                challengeId={previewTarget.challengeId}
                customResultScreen={Boolean(
                  ((activeLivePayload?.manifest ?? previewDetail?.manifest) as Record<
                    string,
                    unknown
                  > | null)?.custom_result_screen,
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
                maxScore={previewTarget.maxScore ?? activeLivePayload?.maxScore ?? 100}
                baseStorageUrl={activeLivePayload?.baseStorageUrl}
                height={360}
              />
            </div>
          )}
        </Dialog>
      )}

      {/* Dialog Konfirmasi Hapus */}
      <DialogConfirmation
        open={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        isLoading={isDeleting}
        title={isSideQuest ? "Hapus Side Quest ini?" : "Hapus Misi ini?"}
        description={`${isSideQuest ? "Side Quest" : "Misi"} "${deleteTarget?.label}" beserta seluruh target hadiahnya akan dihapus permanen.`}
        confirmText="Ya, Hapus"
        cancelText="Batal"
      />
    </div>
  );
}
