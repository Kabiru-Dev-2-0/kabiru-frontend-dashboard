"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Circle,
  Eye,
  Gamepad2,
  Play,
  Plus,
  Save,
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
import {
  getMockVersionDetail,
  getTemplatePreviewFiles,
  MOCK_BADGES,
  MOCK_GAME_MODULES,
} from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { EducationLevelCode } from "@/types/auth";
import type { GameModuleListItemDto, GamePlayerPayloadDto } from "@/types/game";
import type {
  BadgeCatalogItemDto,
  ChallengeCatalogItemDto,
  ChallengePeriodDto,
} from "@/types/learning";

type MissionMode = "auto" | "game";
type TierCode = "bronze" | "silver" | "gold";

interface EditableTierRow {
  tier: TierCode;
  threshold: number;
  rewardExp: number;
  badgeId: string;
}

const CHALLENGE_TYPE_META: Record<
  ChallengeCatalogItemDto["type"],
  { label: string; shortLabel: string; unit: string; verbPhrase: (n: number) => string }
> = {
  streak: {
    label: "Streak Harian (hari berturut-turut)",
    shortLabel: "Streak Harian",
    unit: "hari berturut-turut",
    verbPhrase: (n) => `mempertahankan streak belajar ${n} hari berturut-turut`,
  },
  total_exp: {
    label: "Kumpulkan Total EXP",
    shortLabel: "Kumpulkan EXP",
    unit: "EXP",
    verbPhrase: (n) => `mengumpulkan total ${n} EXP`,
  },
  test_count: {
    label: "Selesaikan Soal / Mini-Game",
    shortLabel: "Selesaikan Soal",
    unit: "soal selesai",
    verbPhrase: (n) => `menyelesaikan ${n} soal atau mini-game`,
  },
  topic_completion: {
    label: "Tamatkan Bab / Topik Pembelajaran",
    shortLabel: "Tamatkan Bab",
    unit: "bab tamat",
    verbPhrase: (n) => `menamatkan ${n} bab pembelajaran`,
  },
};

const PERIOD_LABELS: Record<ChallengePeriodDto, string> = {
  daily: "Reset harian",
  weekly: "Reset mingguan",
  monthly: "Reset bulanan",
  event: "Event terbatas",
  permanent: "Sekali selamanya",
};

const TIER_META: Record<TierCode, { label: string; pillClass: string }> = {
  bronze: { label: "Bronze", pillClass: "bg-[#FFEDD5] text-[#9A3412]" },
  silver: { label: "Silver", pillClass: "bg-[#E2E8F0] text-[#475569]" },
  gold: { label: "Gold", pillClass: "bg-[#FEF3C7] text-[#B45309]" },
};

function slugifyCode(raw: string, prefix: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 55);
  return cleaned ? `${prefix}_${cleaned}` : `${prefix}_${Date.now().toString().slice(-5)}`;
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function toIsoBoundary(dateStr: string, boundary: "start" | "end"): string | null {
  if (!dateStr.trim()) return null;
  return boundary === "start"
    ? `${dateStr.trim()}T00:00:00.000Z`
    : `${dateStr.trim()}T23:59:59.000Z`;
}

function formatPreviewDateRange(startsAt: string, endsAt: string): string | null {
  if (!startsAt && !endsAt) return null;
  const fmt = (val: string) =>
    new Date(`${val}T00:00:00.000Z`).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
    });
  if (startsAt && endsAt) return `${fmt(startsAt)} – ${fmt(endsAt)}`;
  if (startsAt) return `Mulai ${fmt(startsAt)}`;
  return `Sampai ${fmt(endsAt)}`;
}

export interface MissionEditorWorkspaceProps {
  mode: "create" | "edit";
  initialChallenge?: ChallengeCatalogItemDto | null;
  defaultLevel?: EducationLevelCode | "";
  defaultMissionMode?: MissionMode;
  /** Jika diisi, kunci jenis editor (khusus Side Quest Game atau khusus Misi Belajar Otomatis) */
  lockedMode?: MissionMode;
  backHref?: string;
  backLabel?: string;
  defaultBadgeId?: string;
}

export function MissionEditorWorkspace({
  mode,
  initialChallenge = null,
  defaultLevel = "SMA",
  defaultMissionMode = "auto",
  lockedMode,
  backHref,
  backLabel,
  defaultBadgeId = "",
}: MissionEditorWorkspaceProps) {
  const router = useRouter();

  const [badges, setBadges] = React.useState<BadgeCatalogItemDto[]>(MOCK_BADGES);
  const [modules, setModules] = React.useState<GameModuleListItemDto[]>(MOCK_GAME_MODULES);

  const initialIsGame = Boolean(initialChallenge?.gameModuleVersionId);
  const [missionMode, setMissionMode] = React.useState<MissionMode>(
    lockedMode ?? (mode === "edit" ? (initialIsGame ? "game" : "auto") : defaultMissionMode),
  );

  const isGame = missionMode === "game";
  const entityLabel = isGame ? "Side Quest" : "Misi";
  const resolvedBackHref = backHref ?? (isGame ? "/gamifikasi/side-quest" : "/gamifikasi/misi");
  const resolvedBackLabel =
    backLabel ?? (isGame ? "Kembali ke Side Quest Game" : "Kembali ke Misi Belajar");

  const [title, setTitle] = React.useState(initialChallenge?.title ?? "");
  const [code, setCode] = React.useState(initialChallenge?.code ?? "");
  const [codeEdited, setCodeEdited] = React.useState(mode === "edit");
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const [description, setDescription] = React.useState(initialChallenge?.description ?? "");
  const [type, setType] = React.useState<ChallengeCatalogItemDto["type"]>(
    initialChallenge?.type ?? "test_count",
  );
  const [level, setLevel] = React.useState<EducationLevelCode | "">(
    mode === "edit"
      ? ((initialChallenge?.educationLevelCode as EducationLevelCode | null) ?? "")
      : defaultLevel,
  );
  const [period, setPeriod] = React.useState<ChallengePeriodDto>(
    (initialChallenge?.period as ChallengePeriodDto | null) ?? (isGame ? "event" : "weekly"),
  );
  const [hasSchedule, setHasSchedule] = React.useState(
    Boolean(initialChallenge?.startsAt || initialChallenge?.endsAt),
  );
  const [startsAt, setStartsAt] = React.useState(toDateInputValue(initialChallenge?.startsAt));
  const [endsAt, setEndsAt] = React.useState(toDateInputValue(initialChallenge?.endsAt));
  const [gameVersionId, setGameVersionId] = React.useState(
    initialChallenge?.gameModuleVersionId ?? "",
  );
  const [maxScore, setMaxScore] = React.useState(initialChallenge?.maxScore ?? 100);
  const [isActive, setIsActive] = React.useState(initialChallenge?.isActive ?? true);
  const [tiers, setTiers] = React.useState<EditableTierRow[]>(() => {
    if (initialChallenge?.tiers?.length) {
      return initialChallenge.tiers.map((t) => ({
        tier: t.tier,
        threshold: t.threshold,
        rewardExp: t.rewardExp,
        badgeId: t.badge?.id ?? "",
      }));
    }
    return [
      {
        tier: "bronze",
        threshold: isGame ? 70 : 3,
        rewardExp: 50,
        badgeId: defaultBadgeId,
      },
    ];
  });

  // Inline Preview Mini-Game langsung dari halaman editor
  const [isGamePreviewOpen, setIsGamePreviewOpen] = React.useState(false);
  const [livePlayerPayload, setLivePlayerPayload] = React.useState<GamePlayerPayloadDto | null>(
    null,
  );

  // Inline Buat Badge Cepat
  const [quickBadgeTierIdx, setQuickBadgeTierIdx] = React.useState<number | null>(null);
  const [quickBadgeName, setQuickBadgeName] = React.useState("");
  const [quickBadgeDesc, setQuickBadgeDesc] = React.useState("");
  const [isCreatingQuickBadge, setIsCreatingQuickBadge] = React.useState(false);

  const [isSaving, setIsSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    apiFetch<BadgeCatalogItemDto[]>("/api/learning/badges")
      .then((res) => {
        if (active && Array.isArray(res.data)) setBadges(res.data);
      })
      .catch(() => {});

    apiFetch<GameModuleListItemDto[]>("/api/game/modules")
      .then((res) => {
        if (active && Array.isArray(res.data)) setModules(res.data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!isGamePreviewOpen || !gameVersionId) return;
    let active = true;
    apiFetch<GamePlayerPayloadDto>(`/api/game/player/${gameVersionId}`)
      .then((res) => {
        if (active && res.data) setLivePlayerPayload(res.data);
      })
      .catch(() => {
        if (active) setLivePlayerPayload(null);
      });
    return () => {
      active = false;
    };
  }, [isGamePreviewOpen, gameVersionId]);

  const publishedGameModules = React.useMemo(
    () => modules.filter((m) => Boolean(m.publishedVersionId)),
    [modules],
  );

  const selectedGameModule = React.useMemo(
    () => publishedGameModules.find((m) => m.publishedVersionId === gameVersionId) ?? null,
    [publishedGameModules, gameVersionId],
  );

  const activeLivePayload =
    livePlayerPayload && gameVersionId && livePlayerPayload.versionId === gameVersionId
      ? livePlayerPayload
      : null;

  const previewDetail = React.useMemo(
    () => (gameVersionId ? getMockVersionDetail(gameVersionId) : null),
    [gameVersionId],
  );
  const previewFiles = React.useMemo(
    () => getTemplatePreviewFiles(previewDetail?.templateId ?? "multiple_choice"),
    [previewDetail],
  );

  const badgeSelectOptions = React.useMemo(
    () => [
      { label: "Tanpa hadiah badge", value: "" },
      ...badges.map((b) => ({ label: b.name, value: b.id })),
    ],
    [badges],
  );

  const handleSelectMode = (nextMode: MissionMode) => {
    setMissionMode(nextMode);
    if (nextMode === "game") {
      setType("test_count");
      if (mode === "create" && tiers.length === 1 && tiers[0].threshold <= 10) {
        setTiers([{ ...tiers[0], threshold: 70 }]);
      }
    } else if (mode === "create" && tiers.length === 1 && tiers[0].threshold >= 50) {
      setTiers([{ ...tiers[0], threshold: 3 }]);
    }
  };

  // Preset 1-Klik untuk Target & Hadiah
  const applyPresetSingle = () => {
    const keepBadge = tiers[0]?.badgeId ?? defaultBadgeId;
    setTiers([
      {
        tier: "bronze",
        threshold: isGame ? Math.round(maxScore * 0.7) : 3,
        rewardExp: 50,
        badgeId: keepBadge,
      },
    ]);
  };

  const applyPresetThreeTiers = () => {
    const keepBadge = tiers[tiers.length - 1]?.badgeId ?? tiers[0]?.badgeId ?? defaultBadgeId;
    if (isGame) {
      setTiers([
        { tier: "bronze", threshold: Math.max(1, Math.round(maxScore * 0.5)), rewardExp: 50, badgeId: "" },
        { tier: "silver", threshold: Math.max(2, Math.round(maxScore * 0.75)), rewardExp: 100, badgeId: "" },
        { tier: "gold", threshold: Math.max(3, Math.round(maxScore * 0.9)), rewardExp: 200, badgeId: keepBadge },
      ]);
    } else {
      setTiers([
        { tier: "bronze", threshold: 1, rewardExp: 30, badgeId: "" },
        { tier: "silver", threshold: 3, rewardExp: 75, badgeId: "" },
        { tier: "gold", threshold: 7, rewardExp: 150, badgeId: keepBadge },
      ]);
    }
  };

  const handleAddTier = () => {
    const used = new Set(tiers.map((t) => t.tier));
    const nextTier: TierCode | undefined = (["bronze", "silver", "gold"] as TierCode[]).find(
      (c) => !used.has(c),
    );
    if (!nextTier) return;
    const prev = tiers[tiers.length - 1];
    const nextThreshold = isGame
      ? Math.min(maxScore, (prev?.threshold ?? 50) + 15)
      : (prev?.threshold ?? 1) + 2;
    setTiers((curr) => [
      ...curr,
      {
        tier: nextTier,
        threshold: nextThreshold,
        rewardExp: (prev?.rewardExp ?? 50) + 50,
        badgeId: "",
      },
    ]);
  };

  const handleUpdateTier = (index: number, patch: Partial<EditableTierRow>) => {
    setTiers((curr) => curr.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const handleRemoveTier = (index: number) => {
    if (tiers.length <= 1) return;
    setTiers((curr) => curr.filter((_, i) => i !== index));
    if (quickBadgeTierIdx === index) setQuickBadgeTierIdx(null);
  };

  const handleQuickCreateBadge = async () => {
    const name = quickBadgeName.trim();
    if (!name) {
      setFormError("Nama badge cepat wajib diisi.");
      return;
    }

    setIsCreatingQuickBadge(true);
    setFormError(null);
    try {
      const res = await apiFetch<BadgeCatalogItemDto>("/api/learning/badges", {
        method: "POST",
        body: {
          code: slugifyCode(name, "BADGE"),
          name,
          description: quickBadgeDesc.trim() || null,
          criteria: { eventType: "challenge_reward" },
        },
      });

      const created = res.data;
      if (created) {
        setBadges((prev) => [created, ...prev]);
        if (quickBadgeTierIdx !== null) {
          handleUpdateTier(quickBadgeTierIdx, { badgeId: created.id });
        }
      }
      setQuickBadgeTierIdx(null);
      setQuickBadgeName("");
      setQuickBadgeDesc("");
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : "Gagal membuat badge baru.");
    } finally {
      setIsCreatingQuickBadge(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTitle = title.trim();
    const resolvedCode = (code.trim() || slugifyCode(trimmedTitle, isGame ? "SQ" : "MISI")).toUpperCase();

    if (trimmedTitle.length < 3) {
      setFormError(`Judul ${entityLabel} minimal 3 karakter.`);
      return;
    }
    if (isGame && !gameVersionId) {
      setFormError("Pilih Modul Mini-Game (Published) yang akan dimainkan siswa.");
      return;
    }
    if (hasSchedule && startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
      setFormError("Tanggal berakhir event harus setelah tanggal mulai.");
      return;
    }
    if (tiers.some((t) => t.threshold < 1 || t.rewardExp < 0)) {
      setFormError("Target minimal 1 dan bonus EXP tidak boleh negatif.");
      return;
    }
    if (isGame && tiers.some((t) => t.threshold > maxScore)) {
      setFormError(`Skor minimal tier tidak boleh melebihi skor maksimal (${maxScore}).`);
      return;
    }

    const payload = {
      code: resolvedCode,
      title: trimmedTitle,
      description: description.trim() || null,
      type: isGame ? "test_count" : type,
      educationLevelCode: level || null,
      period,
      startsAt: hasSchedule ? toIsoBoundary(startsAt, "start") : null,
      endsAt: hasSchedule ? toIsoBoundary(endsAt, "end") : null,
      gameModuleVersionId: isGame ? gameVersionId : null,
      maxScore: isGame ? maxScore : null,
      isActive,
      tiers: tiers.map((t) => ({
        tier: t.tier,
        threshold: Math.round(t.threshold),
        rewardExp: Math.round(t.rewardExp),
        badgeId: t.badgeId || null,
      })),
    };

    setIsSaving(true);
    try {
      if (mode === "edit" && initialChallenge) {
        await apiFetch<ChallengeCatalogItemDto>(`/api/learning/challenges/${initialChallenge.id}`, {
          method: "PATCH",
          body: payload,
        });
      } else {
        await apiFetch<ChallengeCatalogItemDto>("/api/learning/challenges", {
          method: "POST",
          body: payload,
        });
      }
      router.push(resolvedBackHref);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : `Gagal menyimpan ${entityLabel}.`);
    } finally {
      setIsSaving(false);
    }
  };

  // Hitung nomor langkah berurutan agar selalu mulai dari 1
  const stepOffset = lockedMode ? 0 : 1;
  const stepInfo = 1 + stepOffset;
  const stepMechanic = 2 + stepOffset;
  const stepRewards = 3 + stepOffset;

  // Checklist kesiapan untuk panel kanan
  const hasValidTitle = title.trim().length >= 3;
  const hasValidMechanic = isGame ? Boolean(gameVersionId) : true;
  const hasValidTargets =
    tiers.length > 0 &&
    tiers.every((t) => t.threshold >= 1 && t.rewardExp >= 0 && (!isGame || t.threshold <= maxScore));
  const isReadyToSave = hasValidTitle && hasValidMechanic && hasValidTargets;

  const totalMaxExp = tiers.reduce((acc, t) => acc + (Number(t.rewardExp) || 0), 0);
  const previewBadges = tiers
    .map((t) => badges.find((b) => b.id === t.badgeId))
    .filter((b): b is BadgeCatalogItemDto => Boolean(b));
  const previewDateRange = hasSchedule ? formatPreviewDateRange(startsAt, endsAt) : null;

  return (
    <form onSubmit={handleSubmit} className="-mt-3 space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E8E8] pb-3">
        <div className="space-y-0.5">
          <Link
            href={resolvedBackHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#606876] no-underline hover:text-[#11181C]"
          >
            <ArrowLeft size={13} />
            <span>{resolvedBackLabel}</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <h1 className="font-encode text-lg font-bold tracking-tight text-[#11181C]">
              {mode === "edit"
                ? isGame
                  ? "Edit Side Quest Game"
                  : "Edit Misi Belajar"
                : isGame
                  ? "Buat Side Quest Game"
                  : "Buat Misi Belajar"}
            </h1>
            <Badge color={isGame ? "primary" : "accent-outline"} size="sm">
              {isGame ? "Event Mini-Game" : "Misi Otomatis"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href={resolvedBackHref} className="no-underline">
            <Button type="button" variant="neutral">
              Batal
            </Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            leftIcon={<Save size={14} />}
            disabled={isSaving}
          >
            {isSaving
              ? "Menyimpan..."
              : mode === "edit"
                ? "Simpan Perubahan"
                : `Simpan ${entityLabel}`}
          </Button>
        </div>
      </div>

      {formError && (
        <Alert
          variant="fail"
          title="Periksa Isian"
          description={formError}
          dismissible
          onClose={() => setFormError(null)}
        />
      )}

      {/* 2-Column Workspace (Stripe / Kahoot Creator Pattern) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* KIRI (8 kolom): Langkah Berurutan 1 -> 2 -> 3 */}
        <div className="space-y-3.5 lg:col-span-8">
          {/* Opsional: Pilih Jenis jika tidak dikunci */}
          {!lockedMode && (
            <Card padding={20} className="space-y-3 border-[#E8E8E8] bg-white">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E9F2F9] text-xs font-bold text-[#1C5788]">
                  1
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#11181C]">Pilih Jenis Tantangan</h2>
                  <p className="text-xs text-[#606876]">
                    Tentukan apakah target dihitung otomatis atau dimainkan sebagai Side Quest Mini-Game.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleSelectMode("auto")}
                  className={[
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition-all",
                    !isGame
                      ? "border-[#2370AF] bg-[#F4F9FD] ring-1 ring-[#2370AF]/30"
                      : "border-[#E4E7EC] bg-white hover:border-[#C7CFD9]",
                  ].join(" ")}
                >
                  <div className="rounded-lg bg-[#E9F2F9] p-2 text-[#1C5788]">
                    <Trophy size={16} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#11181C]">Misi Belajar Otomatis</div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#606876]">
                      Streak harian, total EXP, soal selesai, atau bab tamat.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectMode("game")}
                  className={[
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition-all",
                    isGame
                      ? "border-[#2370AF] bg-[#F4F9FD] ring-1 ring-[#2370AF]/30"
                      : "border-[#E4E7EC] bg-white hover:border-[#C7CFD9]",
                  ].join(" ")}
                >
                  <div className="rounded-lg bg-[#E9F2F9] p-2 text-[#1C5788]">
                    <Gamepad2 size={16} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#11181C]">Side Quest Mini-Game</div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#606876]">
                      Event mini-game mandiri dari Game Studio tanpa terikat materi.
                    </p>
                  </div>
                </button>
              </div>
            </Card>
          )}

          {/* Langkah 1: Informasi Dasar */}
          <Card padding={16} className="space-y-3 border-[#E8E8E8] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E9F2F9] text-[11px] font-bold text-[#1C5788]">
                  {stepInfo}
                </span>
                <h2 className="text-sm font-bold text-[#11181C]">Informasi {entityLabel}</h2>
              </div>

              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[11px] font-medium text-[#606876] hover:text-[#11181C]"
              >
                <ChevronDown
                  size={13}
                  className={showAdvanced ? "rotate-180 transition-transform" : "transition-transform"}
                />
                <span>Kode Internal</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className={showAdvanced ? "sm:col-span-7" : "sm:col-span-12"}>
                <InputField
                  label={`Judul ${entityLabel}`}
                  requiredMark
                  inputSize="sm"
                  placeholder={
                    isGame
                      ? "Contoh: Event Mingguan — Tantangan Binary Search"
                      : "Contoh: Rajin Belajar 7 Hari Berturut-turut"
                  }
                  value={title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTitle(val);
                    if (!codeEdited) setCode(slugifyCode(val, isGame ? "SQ" : "MISI"));
                  }}
                  fullWidth
                />
              </div>

              {showAdvanced && (
                <div className="sm:col-span-5">
                  <InputField
                    label="Kode Internal (auto)"
                    inputSize="sm"
                    value={code}
                    onChange={(e) => {
                      setCodeEdited(true);
                      setCode(e.target.value.toUpperCase());
                    }}
                    placeholder={isGame ? "SQ_EVENT_BINARY_SEARCH" : "MISI_STREAK_7_HARI"}
                    fullWidth
                  />
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#3A3F48]">
                Deskripsi untuk Siswa <span className="font-normal text-[#888E9B]">(Opsional)</span>
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isGame
                    ? "Contoh: Mainkan mini-game ini dan raih skor minimal 70 untuk mengklaim bonus EXP & Badge!"
                    : "Contoh: Baca materi atau kerjakan soal setiap hari selama seminggu tanpa putus."
                }
                className="w-full rounded-lg border border-[#D5DBE3] bg-white px-3 py-1.5 text-xs text-[#11181C] outline-none transition-colors focus:border-[#2370AF]"
              />
            </div>
          </Card>

          {/* Langkah 2: Pilih Mini-Game (Side Quest) ATAU Aktivitas (Misi Belajar) */}
          <Card padding={16} className="space-y-3 border-[#E8E8E8] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E9F2F9] text-[11px] font-bold text-[#1C5788]">
                  {stepMechanic}
                </span>
                <h2 className="text-sm font-bold text-[#11181C]">
                  {isGame ? "Pilih Mini-Game dari Game Studio" : "Aktivitas yang Dihitung"}
                </h2>
              </div>

              {isGame && (
                <Link
                  href="/modules"
                  className="text-xs font-semibold text-[#2370AF] no-underline hover:underline"
                >
                  Kelola di Game Studio →
                </Link>
              )}
            </div>

            {isGame ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-8">
                    <SelectField
                      label="Modul Mini-Game (Published)"
                      requiredMark
                      selectSize="sm"
                      fullWidth
                      value={gameVersionId}
                      onChange={setGameVersionId}
                      options={[
                        { label: "— Pilih modul mini-game —", value: "" },
                        ...publishedGameModules.map((m) => ({
                          label: m.name,
                          value: m.publishedVersionId ?? "",
                        })),
                      ]}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <InputField
                      label="Skor Maksimal"
                      inputSize="sm"
                      type="number"
                      min={1}
                      max={10000}
                      value={String(maxScore)}
                      onChange={(e) => setMaxScore(Math.max(1, Number(e.target.value) || 100))}
                      fullWidth
                    />
                  </div>
                </div>

                {/* Kartu Info Modul Terpilih + Tombol Preview Langsung */}
                {selectedGameModule ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2370AF]/25 bg-[#F4F9FD] px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#2370AF] shadow-xs">
                        <Gamepad2 size={18} />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#11181C]">
                            {selectedGameModule.name}
                          </span>
                          <Badge color="success-outline" size="sm">
                            Published
                          </Badge>
                          <Badge color="primary-outline" size="sm">
                            {selectedGameModule.source === "custom" ? "Custom IDE" : "Template"}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#4E6478]">
                          Skor siswa dinormalisasi otomatis ke skala 0 – {maxScore}.
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="neutral"
                      leftIcon={<Eye size={13} />}
                      onClick={() => setIsGamePreviewOpen(true)}
                    >
                      Coba Main (Preview)
                    </Button>
                  </div>
                ) : (
                  publishedGameModules.length === 0 && (
                    <div className="rounded-xl border border-[#F5A524]/40 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                      Belum ada modul game berstatus <strong>Published</strong>. Publikasikan minimal 1 versi modul di{" "}
                      <Link href="/modules" className="font-semibold underline">
                        Game Studio
                      </Link>{" "}
                      terlebih dahulu.
                    </div>
                  )
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(
                  ["streak", "test_count", "total_exp", "topic_completion"] as Array<
                    ChallengeCatalogItemDto["type"]
                  >
                ).map((itemType) => {
                  const selected = type === itemType;
                  return (
                    <button
                      key={itemType}
                      type="button"
                      onClick={() => setType(itemType)}
                      className={[
                        "flex cursor-pointer flex-col gap-0.5 rounded-xl border p-3.5 text-left transition-all",
                        selected
                          ? "border-[#2370AF] bg-[#F4F9FD] ring-1 ring-[#2370AF]/30"
                          : "border-[#E4E7EC] bg-white hover:border-[#C7CFD9]",
                      ].join(" ")}
                    >
                      <span className="text-xs font-bold text-[#11181C]">
                        {CHALLENGE_TYPE_META[itemType].shortLabel}
                      </span>
                      <span className="text-[11px] text-[#606876]">
                        Satuan target: {CHALLENGE_TYPE_META[itemType].unit}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Langkah 3: Target & Hadiah + Preset 1-Klik */}
          <Card padding={16} className="space-y-3 border-[#E8E8E8] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E9F2F9] text-[11px] font-bold text-[#1C5788]">
                  {stepRewards}
                </span>
                <h2 className="text-sm font-bold text-[#11181C]">
                  {isGame ? "Target Skor & Hadiah" : "Target & Hadiah"}
                </h2>
              </div>

              {/* Quick Presets + Tambah Tahap */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={applyPresetSingle}
                  className={[
                    "cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    tiers.length === 1
                      ? "border-[#2370AF] bg-[#E9F2F9] text-[#1C5788]"
                      : "border-[#E4E7EC] bg-white text-[#606876] hover:border-[#C7CFD9]",
                  ].join(" ")}
                >
                  1 Target Lulus
                </button>
                <button
                  type="button"
                  onClick={applyPresetThreeTiers}
                  className={[
                    "cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    tiers.length === 3
                      ? "border-[#2370AF] bg-[#E9F2F9] text-[#1C5788]"
                      : "border-[#E4E7EC] bg-white text-[#606876] hover:border-[#C7CFD9]",
                  ].join(" ")}
                >
                  3 Tahap (Bronze–Gold)
                </button>
                {tiers.length < 3 && (
                  <button
                    type="button"
                    onClick={handleAddTier}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D5DBE3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3A3F48] transition-colors hover:border-[#2370AF] hover:text-[#2370AF]"
                  >
                    <Plus size={11} />
                    <span>Tahap {tiers.length === 1 ? "Silver" : "Gold"}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              {tiers.map((row, idx) => (
                <div
                  key={row.tier}
                  className="space-y-2.5 rounded-xl border border-[#E6E9EE] bg-[#FAFBFC] p-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {tiers.length > 1 ? (
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${TIER_META[row.tier].pillClass}`}
                        >
                          {TIER_META[row.tier].label}
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-[#11181C]">Target Utama</span>
                      )}
                      {isGame && (
                        <span className="text-[11px] text-[#606876]">
                          Skor minimal {row.threshold} dari {maxScore}
                        </span>
                      )}
                    </div>

                    {tiers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTier(idx)}
                        className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-xs font-medium text-[#B21F26] hover:underline"
                      >
                        <Trash2 size={12} />
                        <span>Hapus tahap</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <InputField
                        label={
                          isGame
                            ? `Skor Minimal (maks ${maxScore})`
                            : `Target (${CHALLENGE_TYPE_META[type].unit})`
                        }
                        inputSize="sm"
                        type="number"
                        min={1}
                        max={isGame ? maxScore : undefined}
                        value={String(row.threshold)}
                        onChange={(e) =>
                          handleUpdateTier(idx, {
                            threshold: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        fullWidth
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <InputField
                        label="Bonus EXP"
                        inputSize="sm"
                        type="number"
                        min={0}
                        value={String(row.rewardExp)}
                        onChange={(e) =>
                          handleUpdateTier(idx, {
                            rewardExp: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        fullWidth
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#3A3F48]">
                          Hadiah Badge <span className="font-normal text-[#888E9B]">(Opsional)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickBadgeTierIdx((curr) => (curr === idx ? null : idx));
                            setQuickBadgeName("");
                            setQuickBadgeDesc("");
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[11px] font-semibold text-[#2370AF] hover:underline"
                        >
                          <Plus size={11} />
                          <span>Buat Badge Baru</span>
                        </button>
                      </div>
                      <SelectField
                        fullWidth
                        selectSize="sm"
                        value={row.badgeId}
                        onChange={(val) => handleUpdateTier(idx, { badgeId: val })}
                        options={badgeSelectOptions}
                      />
                    </div>
                  </div>

                  {/* Form inline Buat Badge Cepat */}
                  {quickBadgeTierIdx === idx && (
                    <div className="space-y-2.5 rounded-xl border border-[#2370AF]/30 bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C5788]">
                          <Award size={13} />
                          Buat Badge Hadiah Baru (Langsung Terpasang)
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuickBadgeTierIdx(null)}
                          className="cursor-pointer border-0 bg-transparent p-0 text-[11px] text-[#606876] hover:text-[#11181C]"
                        >
                          Tutup
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <InputField
                          label="Nama Badge"
                          requiredMark
                          placeholder="Contoh: Juara Event Binary Search"
                          value={quickBadgeName}
                          onChange={(e) => setQuickBadgeName(e.target.value)}
                          fullWidth
                        />
                        <InputField
                          label="Deskripsi Singkat"
                          placeholder="Opsional..."
                          value={quickBadgeDesc}
                          onChange={(e) => setQuickBadgeDesc(e.target.value)}
                          fullWidth
                        />
                      </div>
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={handleQuickCreateBadge}
                          disabled={isCreatingQuickBadge}
                        >
                          {isCreatingQuickBadge ? "Membuat..." : "Buat & Pasang Badge"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* KANAN (4 kolom, sticky): Live Student Card Preview + Pengaturan Tayang */}
        <div className="space-y-3.5 lg:col-span-4">
          <div className="sticky top-20 space-y-3.5">
            {/* 1. Live Student Card Preview */}
            <Card padding={14} className="space-y-2.5 border-[#E8E8E8] bg-white">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#606876]">
                  <Sparkles size={13} className="text-[#2370AF]" />
                  Pratinjau Kartu Siswa
                </span>
                <Badge color={isActive ? "success-outline" : "disabled"} size="sm">
                  {isActive ? "Tayang" : "Draft"}
                </Badge>
              </div>

              <div className="space-y-3 rounded-xl border border-[#DCE6F2] bg-gradient-to-b from-[#F8FBFF] to-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2370AF] text-white">
                      {isGame ? <Gamepad2 size={17} /> : <Trophy size={17} />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#11181C]">
                        {title.trim() || `Judul ${entityLabel} Anda`}
                      </p>
                      <p className="text-[11px] text-[#606876]">
                        {level ? `Jenjang ${level}` : "Semua Jenjang"} • {PERIOD_LABELS[period]}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="line-clamp-2 text-[11px] leading-relaxed text-[#4E6478]">
                  {description.trim() ||
                    (isGame
                      ? "Mainkan mini-game ini dan tembus target skor untuk mendapatkan bonus EXP & Badge!"
                      : `Selesaikan target ${CHALLENGE_TYPE_META[type].shortLabel.toLowerCase()} untuk mengklaim hadiah.`)}
                </p>

                {previewDateRange && (
                  <div className="inline-flex items-center gap-1 rounded-md bg-[#E9F2F9] px-2 py-0.5 text-[10px] font-semibold text-[#1C5788]">
                    <Calendar size={11} />
                    <span>Event: {previewDateRange}</span>
                  </div>
                )}

                {/* Target & Hadiah Pills */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-[#EDF2F7] pt-2.5">
                  <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#008559]">
                    Hingga +{totalMaxExp} EXP
                  </span>
                  {previewBadges.slice(0, 2).map((b) => (
                    <span
                      key={b.id}
                      className="inline-flex items-center gap-1 rounded-md bg-[#FEF4E6] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]"
                    >
                      <Award size={10} />
                      {b.name}
                    </span>
                  ))}
                </div>

                {isGame && (
                  <div className="flex items-center justify-between rounded-lg bg-[#2370AF] px-3 py-2 text-[11px] font-semibold text-white">
                    <span>{selectedGameModule?.name ?? "Belum pilih mini-game"}</span>
                    <span className="inline-flex items-center gap-1">
                      <Play size={11} />
                      Mainkan
                    </span>
                  </div>
                )}
              </div>

              {/* Checklist Kesiapan */}
              <div className="space-y-1.5 border-t border-[#F0F2F5] pt-3">
                <p className="text-[11px] font-semibold text-[#606876]">Checklist Kesiapan:</p>
                <div className="space-y-1 text-[11px]">
                  <div className="flex items-center gap-1.5 text-[#3A3F48]">
                    {hasValidTitle ? (
                      <CheckCircle2 size={13} className="text-[#008559]" />
                    ) : (
                      <Circle size={13} className="text-[#CBD2DC]" />
                    )}
                    <span>Judul {entityLabel} terisi (min. 3 karakter)</span>
                  </div>
                  {isGame && (
                    <div className="flex items-center gap-1.5 text-[#3A3F48]">
                      {hasValidMechanic ? (
                        <CheckCircle2 size={13} className="text-[#008559]" />
                      ) : (
                        <Circle size={13} className="text-[#CBD2DC]" />
                      )}
                      <span>Modul Mini-Game (Published) dipilih</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-[#3A3F48]">
                    {hasValidTargets ? (
                      <CheckCircle2 size={13} className="text-[#008559]" />
                    ) : (
                      <Circle size={13} className="text-[#CBD2DC]" />
                    )}
                    <span>
                      {tiers.length} target hadiah valid{" "}
                      {isReadyToSave && <strong className="text-[#008559]">• Siap disimpan</strong>}
                    </span>
                  </div>
                </div>
              </div>
            </Card>

            {/* 2. Pengaturan Tayang */}
            <Card padding={14} className="space-y-3 border-[#E8E8E8] bg-white">
              <h2 className="text-sm font-bold text-[#11181C]">Pengaturan Tayang</h2>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <SelectField
                  label="Jenjang"
                  selectSize="sm"
                  fullWidth
                  value={level}
                  onChange={(val) => setLevel(val as EducationLevelCode | "")}
                  options={[
                    { label: "Semua Jenjang", value: "" },
                    { label: "Khusus SD", value: "SD" },
                    { label: "Khusus SMP", value: "SMP" },
                    { label: "Khusus SMA", value: "SMA" },
                  ]}
                />

                <SelectField
                  label="Frekuensi Reset"
                  selectSize="sm"
                  fullWidth
                  value={period}
                  onChange={(val) => {
                    const next = val as ChallengePeriodDto;
                    setPeriod(next);
                    if (next === "event") setHasSchedule(true);
                  }}
                  options={[
                    { label: "Event terbatas", value: "event" },
                    { label: "Reset harian", value: "daily" },
                    { label: "Reset mingguan", value: "weekly" },
                    { label: "Reset bulanan", value: "monthly" },
                    { label: "Sekali selamanya", value: "permanent" },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#ECEEF2] bg-[#FAFBFC] px-3 py-2">
                <div>
                  <div className="text-xs font-semibold text-[#11181C]">Status Aktif</div>
                  <div className="text-[11px] text-[#606876]">
                    {isActive ? "Tampil & bisa dikerjakan siswa" : "Disembunyikan (draft)"}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isActive}
                  onClick={() => setIsActive((v) => !v)}
                  className={[
                    "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-0 transition-colors",
                    isActive ? "bg-[#00BC7D]" : "bg-[#CBD2DC]",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform",
                      isActive ? "translate-x-[18px]" : "translate-x-[3px]",
                    ].join(" ")}
                  />
                </button>
              </div>

              <div className="space-y-3 border-t border-[#F0F2F5] pt-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#3A3F48]">
                  <input
                    type="checkbox"
                    checked={hasSchedule}
                    onChange={(e) => setHasSchedule(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD2DC] accent-[#2370AF]"
                  />
                  <Calendar size={13} className="text-[#606876]" />
                  <span>Batasi tanggal event (musiman / lomba)</span>
                </label>

                {hasSchedule && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    <InputField
                      label="Tanggal Mulai"
                      type="date"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                      fullWidth
                    />
                    <InputField
                      label="Tanggal Berakhir"
                      type="date"
                      value={endsAt}
                      onChange={(e) => setEndsAt(e.target.value)}
                      fullWidth
                    />
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Modal Preview Mini-Game Langsung di Halaman Editor */}
      {isGame && (
        <Dialog
          open={isGamePreviewOpen}
          onClose={() => setIsGamePreviewOpen(false)}
          showConfirmButton={false}
          cancelText="Tutup Preview"
          title={`Preview Mini-Game: ${selectedGameModule?.name ?? ""}`}
          className="max-w-[800px]"
        >
          {(activeLivePayload || previewDetail) && (
            <SandboxPreviewPlayer
              title={`${activeLivePayload?.moduleSlug ?? previewDetail?.moduleSlug} (v${activeLivePayload?.version ?? previewDetail?.version})`}
              versionKey={`${gameVersionId}-${Boolean(activeLivePayload)}`}
              mode="preview"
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
              maxScore={maxScore}
              baseStorageUrl={activeLivePayload?.baseStorageUrl}
              height={360}
            />
          )}
        </Dialog>
      )}
    </form>
  );
}
