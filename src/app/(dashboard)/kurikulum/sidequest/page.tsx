"use client";

import * as React from "react";
import {
  ArrowRight,
  Award,
  Calendar,
  ChevronDown,
  Eye,
  Gamepad2,
  Link2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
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
  MOCK_BADGES,
  MOCK_CHALLENGES,
  MOCK_GAME_MODULES,
} from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { EducationLevelCode } from "@/types/auth";
import type { GameModuleListItemDto, GamePlayerPayloadDto } from "@/types/game";
import type {
  AssetDetailDto,
  BadgeCatalogItemDto,
  BadgeEventTypeDto,
  ChallengeCatalogItemDto,
  ChallengePeriodDto,
  RankTierNameDto,
} from "@/types/learning";

type ActiveTab = "missions" | "badges";
type MissionMode = "auto" | "game";
type BadgeSourceMode = "mission" | "auto";
type TierCode = "bronze" | "silver" | "gold";

interface EditableTierRow {
  tier: TierCode;
  threshold: number;
  rewardExp: number;
  badgeId: string;
}

const CHALLENGE_TYPE_META: Record<
  ChallengeCatalogItemDto["type"],
  { label: string; unitSingular: string; unitPlural: string; verbPhrase: (n: number) => string }
> = {
  streak: {
    label: "Streak Harian",
    unitSingular: "hari berturut-turut",
    unitPlural: "hari berturut-turut",
    verbPhrase: (n) => `mempertahankan streak belajar ${n} hari berturut-turut`,
  },
  total_exp: {
    label: "Kumpulkan EXP",
    unitSingular: "EXP",
    unitPlural: "EXP",
    verbPhrase: (n) => `mengumpulkan total ${n} EXP`,
  },
  test_count: {
    label: "Selesaikan Soal / Game",
    unitSingular: "soal selesai",
    unitPlural: "soal selesai",
    verbPhrase: (n) => `menyelesaikan ${n} soal atau mini-game`,
  },
  topic_completion: {
    label: "Tamatkan Bab / Topik",
    unitSingular: "bab tamat",
    unitPlural: "bab tamat",
    verbPhrase: (n) => `menamatkan ${n} bab pembelajaran`,
  },
};

const PERIOD_LABELS: Record<string, string> = {
  daily: "Reset harian",
  weekly: "Reset mingguan",
  monthly: "Reset bulanan",
  event: "Event terbatas",
  permanent: "Sekali selamanya",
};

const AUTO_BADGE_EVENT_OPTIONS: Array<{
  label: string;
  value: Exclude<BadgeEventTypeDto, "challenge_reward">;
}> = [
  { label: "Streak Harian (hari berturut-turut)", value: "streak" },
  { label: "Akumulasi Total EXP", value: "total_exp" },
  { label: "Jumlah Soal / Quiz Selesai", value: "test_count" },
  { label: "Jumlah Bab / Topik Tamat", value: "topic_completion" },
  { label: "Capai Tier Rank Practice (Khusus SMA)", value: "practice_rank" },
];

const RANK_TIER_OPTIONS: Array<{ label: string; value: RankTierNameDto }> = [
  { label: "Perunggu (< 2.0)", value: "Perunggu" },
  { label: "Perak (2.0 – 2.99)", value: "Perak" },
  { label: "Emas (3.0 – 3.99)", value: "Emas" },
  { label: "Platinum (4.0 – 4.99)", value: "Platinum" },
  { label: "Diamond (5.0 sempurna)", value: "Diamond" },
];

const TIER_LABEL: Record<TierCode, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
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

function formatTargetWithUnit(type: ChallengeCatalogItemDto["type"], value: number): string {
  const meta = CHALLENGE_TYPE_META[type];
  return `${value} ${value === 1 ? meta.unitSingular : meta.unitPlural}`;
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

function parseBadgeCriteria(badge: BadgeCatalogItemDto): {
  eventType: BadgeEventTypeDto;
  educationLevel: EducationLevelCode | "";
  minRankTier: RankTierNameDto;
  startsAt: string;
  endsAt: string;
} {
  const c = (badge.criteria ?? {}) as Record<string, unknown>;
  const validEvents: BadgeEventTypeDto[] = [
    "challenge_reward",
    "streak",
    "total_exp",
    "test_count",
    "topic_completion",
    "practice_rank",
  ];
  const rawEvent = typeof c.eventType === "string" ? c.eventType : "challenge_reward";
  const eventType: BadgeEventTypeDto = validEvents.includes(rawEvent as BadgeEventTypeDto)
    ? (rawEvent as BadgeEventTypeDto)
    : "challenge_reward";
  const rawLevel = typeof c.educationLevel === "string" ? c.educationLevel : "";
  const educationLevel =
    rawLevel === "SD" || rawLevel === "SMP" || rawLevel === "SMA" ? rawLevel : "";
  const rawTier = typeof c.minRankTier === "string" ? c.minRankTier : "Emas";
  const minRankTier: RankTierNameDto = (
    ["Perunggu", "Perak", "Emas", "Platinum", "Diamond"].includes(rawTier) ? rawTier : "Emas"
  ) as RankTierNameDto;

  return {
    eventType,
    educationLevel,
    minRankTier,
    startsAt: toDateInputValue(typeof c.startsAt === "string" ? c.startsAt : null),
    endsAt: toDateInputValue(typeof c.endsAt === "string" ? c.endsAt : null),
  };
}

function describeAutoBadgeRule(
  eventType: Exclude<BadgeEventTypeDto, "challenge_reward">,
  targetValue: number,
  levelLabel: string,
  minRankTier: RankTierNameDto,
): string {
  if (eventType === "practice_rank") {
    return `Otomatis diberikan saat siswa SMA mencapai Rank Practice minimal ${minRankTier}.`;
  }
  const meta = CHALLENGE_TYPE_META[eventType];
  return `Otomatis diberikan saat siswa ${levelLabel} berhasil ${meta.verbPhrase(targetValue)}.`;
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

export default function KurikulumSideQuestPage() {
  const [activeTab, setActiveTab] = React.useState<ActiveTab>("missions");
  const [selectedLevel, setSelectedLevel] = React.useState<EducationLevelCode>("SMA");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">("all");
  const [searchQuery, setSearchQuery] = React.useState("");

  const [allChallenges, setAllChallenges] =
    React.useState<ChallengeCatalogItemDto[]>(MOCK_CHALLENGES);
  const [badges, setBadges] = React.useState<BadgeCatalogItemDto[]>(MOCK_BADGES);
  const [modules, setModules] = React.useState<GameModuleListItemDto[]>(MOCK_GAME_MODULES);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "fail";
    message: string;
  } | null>(null);

  // Preview Game Side Quest
  const [previewVersionId, setPreviewVersionId] = React.useState<string | null>(null);
  const [livePlayerPayload, setLivePlayerPayload] = React.useState<GamePlayerPayloadDto | null>(
    null,
  );

  // Modal Create / Edit Misi
  const [isMissionModalOpen, setIsMissionModalOpen] = React.useState(false);
  const [editingMissionId, setEditingMissionId] = React.useState<string | null>(null);
  const [missionMode, setMissionMode] = React.useState<MissionMode>("auto");
  const [missionCodeEdited, setMissionCodeEdited] = React.useState(false);
  const [missionTitle, setMissionTitle] = React.useState("");
  const [missionCode, setMissionCode] = React.useState("");
  const [missionDesc, setMissionDesc] = React.useState("");
  const [missionType, setMissionType] =
    React.useState<ChallengeCatalogItemDto["type"]>("test_count");
  const [missionLevel, setMissionLevel] = React.useState<string>("SMA");
  const [missionPeriod, setMissionPeriod] = React.useState<ChallengePeriodDto>("weekly");
  const [missionHasSchedule, setMissionHasSchedule] = React.useState(false);
  const [missionStartsAt, setMissionStartsAt] = React.useState("");
  const [missionEndsAt, setMissionEndsAt] = React.useState("");
  const [missionGameVersionId, setMissionGameVersionId] = React.useState("");
  const [missionMaxScore, setMissionMaxScore] = React.useState(100);
  const [missionIsActive, setMissionIsActive] = React.useState(true);
  const [missionTiers, setMissionTiers] = React.useState<EditableTierRow[]>([
    { tier: "bronze", threshold: 3, rewardExp: 50, badgeId: "" },
  ]);
  const [missionFormError, setMissionFormError] = React.useState<string | null>(null);
  const [isSavingMission, setIsSavingMission] = React.useState(false);

  // Quick-Create Badge inline di dalam Modal Misi
  const [quickBadgeTierIdx, setQuickBadgeTierIdx] = React.useState<number | null>(null);
  const [quickBadgeName, setQuickBadgeName] = React.useState("");
  const [quickBadgeDesc, setQuickBadgeDesc] = React.useState("");
  const [isSavingQuickBadge, setIsSavingQuickBadge] = React.useState(false);

  // Modal Create / Edit Badge
  const [isBadgeModalOpen, setIsBadgeModalOpen] = React.useState(false);
  const [editingBadgeId, setEditingBadgeId] = React.useState<string | null>(null);
  const [badgeSourceMode, setBadgeSourceMode] = React.useState<BadgeSourceMode>("mission");
  const [badgeCodeEdited, setBadgeCodeEdited] = React.useState(false);
  const [badgeName, setBadgeName] = React.useState("");
  const [badgeCode, setBadgeCode] = React.useState("");
  const [badgeDesc, setBadgeDesc] = React.useState("");
  const [badgeAutoEvent, setBadgeAutoEvent] =
    React.useState<Exclude<BadgeEventTypeDto, "challenge_reward">>("streak");
  const [badgeTargetValue, setBadgeTargetValue] = React.useState(7);
  const [badgeEduLevel, setBadgeEduLevel] = React.useState<string>("");
  const [badgeMinRankTier, setBadgeMinRankTier] = React.useState<RankTierNameDto>("Emas");
  const [badgeHasSchedule, setBadgeHasSchedule] = React.useState(false);
  const [badgeStartsAt, setBadgeStartsAt] = React.useState("");
  const [badgeEndsAt, setBadgeEndsAt] = React.useState("");
  const [badgeIconAssetId, setBadgeIconAssetId] = React.useState<string | null>(null);
  const [badgeIconPreviewUrl, setBadgeIconPreviewUrl] = React.useState<string | null>(null);
  const [isUploadingIcon, setIsUploadingIcon] = React.useState(false);
  const [badgeFormError, setBadgeFormError] = React.useState<string | null>(null);
  const [isSavingBadge, setIsSavingBadge] = React.useState(false);

  // Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = React.useState<{
    kind: "mission" | "badge";
    id: string;
    label: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const refreshData = React.useCallback(async () => {
    const [freshChallenges, freshBadgesRes] = await Promise.all([
      fetchAllChallengesAcrossLevels(),
      apiFetch<BadgeCatalogItemDto[]>("/api/learning/badges").catch(() => null),
    ]);
    setAllChallenges(freshChallenges);
    if (freshBadgesRes && Array.isArray(freshBadgesRes.data)) {
      setBadges(freshBadgesRes.data);
    }
  }, []);

  React.useEffect(() => {
    let active = true;

    fetchAllChallengesAcrossLevels().then((list) => {
      if (active) setAllChallenges(list);
    });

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

  const publishedGameModules = React.useMemo(
    () => modules.filter((m) => Boolean(m.publishedVersionId)),
    [modules],
  );

  // Peta relasi dua arah: Badge ID -> Daftar Misi yang memberikan badge ini
  const badgeUsageMap = React.useMemo(() => {
    const map = new Map<
      string,
      Array<{
        challenge: ChallengeCatalogItemDto;
        tier: TierCode;
        threshold: number;
      }>
    >();
    for (const ch of allChallenges) {
      for (const t of ch.tiers) {
        if (!t.badge?.id) continue;
        const list = map.get(t.badge.id) ?? [];
        list.push({ challenge: ch, tier: t.tier, threshold: t.threshold });
        map.set(t.badge.id, list);
      }
    }
    return map;
  }, [allChallenges]);

  const levelChallenges = React.useMemo(
    () =>
      allChallenges.filter(
        (ch) => !ch.educationLevelCode || ch.educationLevelCode === selectedLevel,
      ),
    [allChallenges, selectedLevel],
  );

  const filteredChallenges = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return levelChallenges.filter((ch) => {
      if (statusFilter === "active" && !ch.isActive) return false;
      if (statusFilter === "inactive" && ch.isActive) return false;
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        (ch.description ?? "").toLowerCase().includes(q) ||
        ch.tiers.some((t) => (t.badge?.name ?? "").toLowerCase().includes(q))
      );
    });
  }, [levelChallenges, statusFilter, searchQuery]);

  const filteredBadges = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return badges;
    return badges.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        (b.description ?? "").toLowerCase().includes(q),
    );
  }, [badges, searchQuery]);

  const badgeSelectOptions = React.useMemo(
    () => [
      { label: "Tanpa hadiah badge", value: "" },
      ...badges.map((b) => ({
        label: b.name,
        value: b.id,
      })),
    ],
    [badges],
  );

  // ==========================================
  // TOGGLE AKTIF / NONAKTIF 1-KLIK
  // ==========================================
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
        message: `Misi "${ch.title}" ${!ch.isActive ? "diaktifkan" : "dinonaktifkan"}.`,
      });
    } catch (err) {
      setFeedback({
        type: "fail",
        message: err instanceof ApiClientError ? err.message : "Gagal mengubah status misi.",
      });
    } finally {
      setTogglingId(null);
    }
  }

  // ==========================================
  // MODAL BUAT / EDIT MISI
  // ==========================================
  function openCreateMissionModal(initialBadgeId = "") {
    setEditingMissionId(null);
    setMissionMode("auto");
    setMissionCodeEdited(false);
    setMissionTitle("");
    setMissionCode("");
    setMissionDesc("");
    setMissionType("test_count");
    setMissionLevel(selectedLevel);
    setMissionPeriod("weekly");
    setMissionHasSchedule(false);
    setMissionStartsAt("");
    setMissionEndsAt("");
    setMissionGameVersionId("");
    setMissionMaxScore(100);
    setMissionIsActive(true);
    setMissionTiers([{ tier: "bronze", threshold: 3, rewardExp: 50, badgeId: initialBadgeId }]);
    setQuickBadgeTierIdx(null);
    setQuickBadgeName("");
    setQuickBadgeDesc("");
    setMissionFormError(null);
    setIsMissionModalOpen(true);
  }

  function openEditMissionModal(ch: ChallengeCatalogItemDto) {
    setEditingMissionId(ch.id);
    setMissionMode(ch.gameModuleVersionId ? "game" : "auto");
    setMissionCodeEdited(true);
    setMissionTitle(ch.title);
    setMissionCode(ch.code);
    setMissionDesc(ch.description ?? "");
    setMissionType(ch.type);
    setMissionLevel(ch.educationLevelCode ?? "ALL");
    setMissionPeriod((ch.period as ChallengePeriodDto) || "weekly");
    const hasDates = Boolean(ch.startsAt || ch.endsAt);
    setMissionHasSchedule(hasDates);
    setMissionStartsAt(toDateInputValue(ch.startsAt));
    setMissionEndsAt(toDateInputValue(ch.endsAt));
    setMissionGameVersionId(ch.gameModuleVersionId ?? "");
    setMissionMaxScore(ch.maxScore ?? 100);
    setMissionIsActive(ch.isActive);
    setMissionTiers(
      ch.tiers.length > 0
        ? ch.tiers.map((t) => ({
            tier: t.tier,
            threshold: t.threshold,
            rewardExp: t.rewardExp,
            badgeId: t.badge?.id ?? "",
          }))
        : [{ tier: "bronze", threshold: 3, rewardExp: 50, badgeId: "" }],
    );
    setQuickBadgeTierIdx(null);
    setQuickBadgeName("");
    setQuickBadgeDesc("");
    setMissionFormError(null);
    setIsMissionModalOpen(true);
  }

  function updateTierRow(idx: number, patch: Partial<EditableTierRow>) {
    setMissionTiers((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  function addTierRow() {
    const used = new Set(missionTiers.map((t) => t.tier));
    const nextTier = (["bronze", "silver", "gold"] as TierCode[]).find((t) => !used.has(t));
    if (!nextTier) return;
    const last = missionTiers[missionTiers.length - 1];
    setMissionTiers((prev) => [
      ...prev,
      {
        tier: nextTier,
        threshold: (last?.threshold ?? 3) + 3,
        rewardExp: (last?.rewardExp ?? 50) + 50,
        badgeId: "",
      },
    ]);
  }

  function removeTierRow(idx: number) {
    if (missionTiers.length <= 1) return;
    setMissionTiers((prev) => prev.filter((_, i) => i !== idx));
    if (quickBadgeTierIdx === idx) setQuickBadgeTierIdx(null);
  }

  async function handleQuickCreateBadge(tierIdx: number) {
    const name = quickBadgeName.trim();
    if (name.length < 2) {
      setMissionFormError("Nama badge cepat minimal 2 karakter.");
      return;
    }
    setMissionFormError(null);
    setIsSavingQuickBadge(true);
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
      if (res.data) {
        setBadges((prev) => [res.data, ...prev]);
        updateTierRow(tierIdx, { badgeId: res.data.id });
        setQuickBadgeTierIdx(null);
        setQuickBadgeName("");
        setQuickBadgeDesc("");
      }
    } catch (err) {
      setMissionFormError(
        err instanceof ApiClientError ? err.message : "Gagal membuat badge cepat.",
      );
    } finally {
      setIsSavingQuickBadge(false);
    }
  }

  async function handleSaveMission() {
    setMissionFormError(null);
    const title = missionTitle.trim();
    if (title.length < 3) {
      setMissionFormError("Judul misi minimal 3 karakter.");
      return;
    }

    const resolvedCode = (missionCode.trim() || slugifyCode(title, "MISI")).toUpperCase();
    if (!/^[a-zA-Z0-9_-]{3,100}$/.test(resolvedCode)) {
      setMissionFormError(
        "Kode misi pada Opsi Lanjutan hanya boleh memuat huruf, angka, garis bawah (_), atau strip (-).",
      );
      return;
    }

    if (missionMode === "game" && !missionGameVersionId) {
      setMissionFormError("Pilih modul mini-game yang sudah dipublikasikan untuk Side Quest Game.");
      return;
    }

    if (missionHasSchedule && missionStartsAt && missionEndsAt && missionEndsAt < missionStartsAt) {
      setMissionFormError("Tanggal selesai event tidak boleh lebih awal dari tanggal mulai.");
      return;
    }

    const payload = {
      code: resolvedCode,
      title,
      description: missionDesc.trim() || null,
      type: missionType,
      educationLevelCode: missionLevel === "ALL" ? null : missionLevel,
      period: missionPeriod,
      startsAt: missionHasSchedule ? toIsoBoundary(missionStartsAt, "start") : null,
      endsAt: missionHasSchedule ? toIsoBoundary(missionEndsAt, "end") : null,
      gameModuleVersionId: missionMode === "game" ? missionGameVersionId : null,
      maxScore:
        missionMode === "game" && missionGameVersionId
          ? Math.max(1, Number(missionMaxScore) || 100)
          : null,
      isActive: missionIsActive,
      tiers: missionTiers.map((t) => ({
        tier: t.tier,
        threshold: Math.max(1, Number(t.threshold) || 1),
        rewardExp: Math.max(0, Number(t.rewardExp) || 0),
        badgeId: t.badgeId || null,
      })),
    };

    setIsSavingMission(true);
    try {
      if (editingMissionId) {
        await apiFetch<ChallengeCatalogItemDto>(`/api/learning/challenges/${editingMissionId}`, {
          method: "PATCH",
          body: payload,
        });
        setFeedback({ type: "success", message: `Misi "${title}" berhasil diperbarui.` });
      } else {
        await apiFetch<ChallengeCatalogItemDto>("/api/learning/challenges", {
          method: "POST",
          body: payload,
        });
        setFeedback({ type: "success", message: `Misi "${title}" berhasil dibuat.` });
      }
      setIsMissionModalOpen(false);
      await refreshData();
    } catch (err) {
      setMissionFormError(
        err instanceof ApiClientError ? err.message : "Gagal menyimpan data misi.",
      );
    } finally {
      setIsSavingMission(false);
    }
  }

  // ==========================================
  // MODAL BUAT / EDIT BADGE
  // ==========================================
  function openCreateBadgeModal() {
    setEditingBadgeId(null);
    setBadgeSourceMode("mission");
    setBadgeCodeEdited(false);
    setBadgeName("");
    setBadgeCode("");
    setBadgeDesc("");
    setBadgeAutoEvent("streak");
    setBadgeTargetValue(7);
    setBadgeEduLevel("");
    setBadgeMinRankTier("Emas");
    setBadgeHasSchedule(false);
    setBadgeStartsAt("");
    setBadgeEndsAt("");
    setBadgeIconAssetId(null);
    setBadgeIconPreviewUrl(null);
    setBadgeFormError(null);
    setIsBadgeModalOpen(true);
  }

  function openEditBadgeModal(b: BadgeCatalogItemDto) {
    const parsed = parseBadgeCriteria(b);
    setEditingBadgeId(b.id);
    setBadgeSourceMode(parsed.eventType === "challenge_reward" ? "mission" : "auto");
    setBadgeCodeEdited(true);
    setBadgeName(b.name);
    setBadgeCode(b.code);
    setBadgeDesc(b.description ?? "");
    setBadgeAutoEvent(parsed.eventType === "challenge_reward" ? "streak" : parsed.eventType);
    setBadgeTargetValue(b.targetValue ?? 5);
    setBadgeEduLevel(parsed.eventType === "practice_rank" ? "SMA" : parsed.educationLevel);
    setBadgeMinRankTier(parsed.minRankTier);
    const hasDates = Boolean(parsed.startsAt || parsed.endsAt);
    setBadgeHasSchedule(hasDates);
    setBadgeStartsAt(parsed.startsAt);
    setBadgeEndsAt(parsed.endsAt);
    setBadgeIconAssetId(b.iconAsset?.id ?? null);
    setBadgeIconPreviewUrl(null);
    setBadgeFormError(null);
    setIsBadgeModalOpen(true);
  }

  async function handleBadgeIconUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(file.type)) {
      setBadgeFormError("Ikon badge harus berupa PNG, JPG, WebP, atau SVG.");
      return;
    }
    if (file.size > 1024 * 1024) {
      setBadgeFormError("Ukuran file ikon maksimal 1 MB.");
      return;
    }

    setBadgeFormError(null);
    setIsUploadingIcon(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? "");
          resolve(result.includes(",") ? result.split(",")[1] : result);
        };
        reader.onerror = () => reject(new Error("Gagal membaca file ikon."));
        reader.readAsDataURL(file);
      });

      const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
      const res = await apiFetch<AssetDetailDto>("/api/learning/assets", {
        method: "POST",
        body: {
          kind: "image",
          folder: "badges",
          fileName: safeFileName,
          mimeType: file.type,
          encoding: "base64",
          content: base64,
        },
      });
      if (res.data?.id) {
        setBadgeIconAssetId(res.data.id);
        setBadgeIconPreviewUrl(res.data.publicUrl ?? null);
      }
    } catch (err) {
      setBadgeFormError(
        err instanceof ApiClientError ? err.message : "Gagal mengunggah ikon badge ke storage.",
      );
    } finally {
      setIsUploadingIcon(false);
    }
  }

  async function handleSaveBadge() {
    setBadgeFormError(null);
    const name = badgeName.trim();
    if (name.length < 2) {
      setBadgeFormError("Nama badge minimal 2 karakter.");
      return;
    }

    const resolvedCode = (badgeCode.trim() || slugifyCode(name, "BADGE")).toUpperCase();
    if (!/^[a-zA-Z0-9_-]{3,100}$/.test(resolvedCode)) {
      setBadgeFormError(
        "Kode badge pada Opsi Lanjutan hanya boleh memuat huruf, angka, garis bawah (_), atau strip (-).",
      );
      return;
    }

    if (badgeHasSchedule && badgeStartsAt && badgeEndsAt && badgeEndsAt < badgeStartsAt) {
      setBadgeFormError("Tanggal selesai event tidak boleh lebih awal dari tanggal mulai.");
      return;
    }

    const effectiveEventType: BadgeEventTypeDto =
      badgeSourceMode === "mission" ? "challenge_reward" : badgeAutoEvent;
    const needsNumericTarget =
      effectiveEventType !== "challenge_reward" && effectiveEventType !== "practice_rank";

    const payload = {
      code: resolvedCode,
      name,
      description: badgeDesc.trim() || null,
      iconAssetId: badgeIconAssetId,
      targetValue: needsNumericTarget ? Math.max(1, Number(badgeTargetValue) || 1) : null,
      criteria: {
        eventType: effectiveEventType,
        educationLevel:
          effectiveEventType === "practice_rank"
            ? "SMA"
            : badgeSourceMode === "auto" && badgeEduLevel
              ? (badgeEduLevel as EducationLevelCode)
              : null,
        minRankTier: effectiveEventType === "practice_rank" ? badgeMinRankTier : null,
        startsAt: badgeHasSchedule ? toIsoBoundary(badgeStartsAt, "start") : null,
        endsAt: badgeHasSchedule ? toIsoBoundary(badgeEndsAt, "end") : null,
      },
    };

    setIsSavingBadge(true);
    try {
      if (editingBadgeId) {
        await apiFetch<BadgeCatalogItemDto>(`/api/learning/badges/${editingBadgeId}`, {
          method: "PATCH",
          body: payload,
        });
        setFeedback({ type: "success", message: `Badge "${name}" berhasil diperbarui.` });
      } else {
        await apiFetch<BadgeCatalogItemDto>("/api/learning/badges", {
          method: "POST",
          body: payload,
        });
        setFeedback({ type: "success", message: `Badge "${name}" berhasil dibuat.` });
      }
      setIsBadgeModalOpen(false);
      await refreshData();
    } catch (err) {
      setBadgeFormError(
        err instanceof ApiClientError ? err.message : "Gagal menyimpan data badge.",
      );
    } finally {
      setIsSavingBadge(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.kind === "mission") {
        await apiFetch(`/api/learning/challenges/${deleteTarget.id}`, { method: "DELETE" });
        setFeedback({
          type: "success",
          message: `Misi "${deleteTarget.label}" berhasil dihapus.`,
        });
      } else {
        await apiFetch(`/api/learning/badges/${deleteTarget.id}`, { method: "DELETE" });
        setFeedback({
          type: "success",
          message: `Badge "${deleteTarget.label}" berhasil dihapus.`,
        });
      }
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

  // Live Preview kalimat aturan Misi (Human-Readable)
  const missionRulePreview = React.useMemo(() => {
    const levelText = missionLevel === "ALL" ? "semua jenjang" : `jenjang ${missionLevel}`;
    const firstTier = missionTiers[0];
    if (!firstTier) return "";
    const meta = CHALLENGE_TYPE_META[missionType];
    const badgeNameFound = badges.find((b) => b.id === firstTier.badgeId)?.name;
    const rewardPart = badgeNameFound
      ? `+${firstTier.rewardExp} EXP dan badge "${badgeNameFound}"`
      : `+${firstTier.rewardExp} EXP`;
    const periodPart = (PERIOD_LABELS[missionPeriod] ?? missionPeriod).toLowerCase();
    const extraStages =
      missionTiers.length > 1 ? ` (berlanjut hingga ${missionTiers.length} tahap target)` : "";
    return `Saat siswa ${levelText} ${meta.verbPhrase(firstTier.threshold)} (${periodPart}), mereka otomatis mendapat ${rewardPart}${extraStages}.`;
  }, [missionLevel, missionType, missionPeriod, missionTiers, badges]);

  // Live Preview kalimat aturan Badge
  const badgeRulePreview = React.useMemo(() => {
    if (badgeSourceMode === "mission") {
      return "Badge ini masuk ke katalog hadiah dan otomatis diberikan ketika siswa menuntaskan target Misi / Side Quest yang menautkannya.";
    }
    const levelText = badgeEduLevel ? `jenjang ${badgeEduLevel}` : "semua jenjang";
    return describeAutoBadgeRule(badgeAutoEvent, badgeTargetValue, levelText, badgeMinRankTier);
  }, [badgeSourceMode, badgeAutoEvent, badgeTargetValue, badgeEduLevel, badgeMinRankTier]);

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
      {/* Header Fokus */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Misi & Badge</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Atur target belajar harian, tantangan mini-game, serta badge penghargaan yang otomatis diterima siswa.
          </p>
        </div>

        <Button
          size="sm"
          leftIcon={<Plus size={15} />}
          onClick={() =>
            activeTab === "missions" ? openCreateMissionModal() : openCreateBadgeModal()
          }
        >
          {activeTab === "missions" ? "Buat Misi" : "Buat Badge"}
        </Button>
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

      {/* Navigasi Tab + Kontrol Filter Rapi */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEEF2] pb-3.5">
        <div
          role="tablist"
          aria-label="Navigasi Misi dan Badge"
          className="inline-flex rounded-xl border border-[#E8E8E8] bg-[#F6F8FA] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "missions"}
            onClick={() => setActiveTab("missions")}
            className={[
              "flex cursor-pointer items-center gap-2 rounded-lg border-0 px-3.5 py-1.5 text-xs font-semibold transition-colors",
              activeTab === "missions"
                ? "bg-white text-[#11181C] shadow-xs"
                : "bg-transparent text-[#606876] hover:text-[#11181C]",
            ].join(" ")}
          >
            <Trophy size={14} className={activeTab === "missions" ? "text-[#277BC0]" : ""} />
            <span>Misi & Side Quest</span>
            <span className="rounded-full bg-[#E9F2F9] px-1.5 py-0.5 text-[10px] font-bold text-[#277BC0]">
              {levelChallenges.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "badges"}
            onClick={() => setActiveTab("badges")}
            className={[
              "flex cursor-pointer items-center gap-2 rounded-lg border-0 px-3.5 py-1.5 text-xs font-semibold transition-colors",
              activeTab === "badges"
                ? "bg-white text-[#11181C] shadow-xs"
                : "bg-transparent text-[#606876] hover:text-[#11181C]",
            ].join(" ")}
          >
            <Award size={14} className={activeTab === "badges" ? "text-[#D97706]" : ""} />
            <span>Katalog Badge</span>
            <span className="rounded-full bg-[#FEF4E6] px-1.5 py-0.5 text-[10px] font-bold text-[#B45309]">
              {badges.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTab === "missions" && (
            <>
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
            </>
          )}

          <div className="w-56">
            <InputField
              fullWidth
              inputSize="sm"
              iconPosition="left"
              icon={<Search size={14} />}
              placeholder={
                activeTab === "missions" ? "Cari judul misi atau badge..." : "Cari nama badge..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* ==========================================
          TAB 1: MISI & SIDE QUEST (1-Card Clean Table)
         ========================================== */}
      {activeTab === "missions" && (
        <Card padding={0} className="overflow-hidden border-[#E8E8E8] bg-white">
          <div className="flex items-center justify-between border-b border-[#F0F1F3] px-5 py-3.5">
            <div>
              <h2 className="font-encode text-sm font-bold text-[#11181C]">
                Misi Jenjang {selectedLevel} & Umum
              </h2>
              <p className="mt-0.5 text-[11px] text-[#606876]">
                Aktifkan atau nonaktifkan misi langsung dengan 1 klik. Hadiah EXP & Badge otomatis cair saat target siswa tercapai.
              </p>
            </div>
            <span className="text-xs font-medium text-[#606876]">
              {filteredChallenges.length} misi
            </span>
          </div>

          {filteredChallenges.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-semibold text-[#11181C]">
                Belum ada misi untuk jenjang {selectedLevel}.
              </p>
              <p className="mt-1 text-xs text-[#606876]">
                Buat misi harian, event musiman, atau side quest mini-game untuk memotivasi siswa.
              </p>
              <div className="mt-4">
                <Button
                  size="sm"
                  leftIcon={<Plus size={14} />}
                  onClick={() => openCreateMissionModal()}
                >
                  Buat Misi Pertama
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F0F1F3] bg-[#FAFBFC] text-[11px] font-semibold uppercase tracking-wide text-[#606876]">
                    <th className="px-5 py-3">Misi & Ketentuan</th>
                    <th className="px-4 py-3">Target & Hadiah</th>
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
                            {ch.gameModuleVersionId && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F2F9] px-2 py-0.5 text-[10px] font-semibold text-[#1C5788]">
                                <Gamepad2 size={11} />
                                Side Quest Game
                              </span>
                            )}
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
                            <span>{CHALLENGE_TYPE_META[ch.type].label}</span>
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
                                  {formatTargetWithUnit(ch.type, t.threshold)}
                                </span>
                                <span className="text-[#888E9B]" aria-hidden="true">
                                  →
                                </span>
                                <span className="font-semibold text-[#008559]">
                                  +{t.rewardExp} EXP
                                </span>
                                {t.badge && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveTab("badges");
                                      setSearchQuery(t.badge?.name ?? "");
                                    }}
                                    title="Lihat detail badge di Katalog Badge"
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border-0 bg-[#FEF4E6] px-2 py-0.5 text-[10px] font-semibold text-[#B45309] transition-colors hover:bg-[#FDE6C4]"
                                  >
                                    <Award size={10} />
                                    {t.badge.name}
                                  </button>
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
                            {ch.gameModuleVersionId && (
                              <Button
                                size="sm"
                                variant="neutral"
                                leftIcon={<Eye size={13} />}
                                onClick={() => setPreviewVersionId(ch.gameModuleVersionId)}
                              >
                                Uji
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="primary-outline"
                              leftIcon={<Pencil size={13} />}
                              onClick={() => openEditMissionModal(ch)}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="error-outline"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: "mission",
                                  id: ch.id,
                                  label: ch.title,
                                })
                              }
                              aria-label={`Hapus misi ${ch.title}`}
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
      )}

      {/* ==========================================
          TAB 2: KATALOG BADGE (Clean 3-Column Card Grid)
         ========================================== */}
      {activeTab === "badges" && (
        <div className="space-y-4">
          {filteredBadges.length === 0 ? (
            <Card padding={40} className="border-[#E8E8E8] bg-white text-center">
              <p className="text-sm font-semibold text-[#11181C]">
                Belum ada badge di katalog.
              </p>
              <p className="mt-1 text-xs text-[#606876]">
                Buat badge penghargaan yang bisa dipasangkan ke Misi atau diberikan otomatis saat siswa mencapai target.
              </p>
              <div className="mt-4">
                <Button size="sm" leftIcon={<Plus size={14} />} onClick={openCreateBadgeModal}>
                  Buat Badge Pertama
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredBadges.map((b) => {
                const parsed = parseBadgeCriteria(b);
                const linkedMissions = badgeUsageMap.get(b.id) ?? [];
                const dateRange = formatDateRange(
                  parsed.startsAt ? `${parsed.startsAt}T00:00:00.000Z` : null,
                  parsed.endsAt ? `${parsed.endsAt}T23:59:59.000Z` : null,
                );
                const isAutoBadge = parsed.eventType !== "challenge_reward";

                return (
                  <Card
                    key={b.id}
                    padding={20}
                    className="flex flex-col justify-between gap-4 border-[#E8E8E8] bg-white transition-colors hover:border-[#CFD6DF]"
                  >
                    <div className="space-y-3">
                      {/* Header Kartu Badge */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#F5A524]/30 bg-[#FEF7EC] text-[#D97706]">
                            <Award size={20} />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-encode text-sm font-bold leading-snug text-[#11181C]">
                              {b.name}
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <Badge
                                color={isAutoBadge ? "primary-outline" : "accent-outline"}
                                size="sm"
                              >
                                {isAutoBadge ? "Otomatis (Event)" : "Hadiah Misi"}
                              </Badge>
                              {b.iconAsset && (
                                <span className="text-[10px] font-medium text-[#008559]">
                                  Ikon R2
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            size="sm"
                            variant="neutral"
                            onClick={() => openEditBadgeModal(b)}
                            aria-label={`Edit badge ${b.name}`}
                          >
                            <Pencil size={13} />
                          </Button>
                          <Button
                            size="sm"
                            variant="error-outline"
                            onClick={() =>
                              setDeleteTarget({ kind: "badge", id: b.id, label: b.name })
                            }
                            aria-label={`Hapus badge ${b.name}`}
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </div>

                      {b.description && (
                        <p className="text-xs leading-relaxed text-[#606876]">{b.description}</p>
                      )}
                    </div>

                    {/* Box Relasi & Cara Mendapatkan */}
                    <div className="space-y-2 rounded-xl border border-[#ECEEF2] bg-[#FAFBFC] p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#606876]">
                        Cara Siswa Mendapatkan
                      </p>

                      {isAutoBadge ? (
                        <div className="space-y-1.5">
                          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-[#11181C]">
                            <Sparkles size={13} className="mt-0.5 shrink-0 text-[#277BC0]" />
                            <span>
                              {describeAutoBadgeRule(
                                parsed.eventType as Exclude<
                                  BadgeEventTypeDto,
                                  "challenge_reward"
                                >,
                                b.targetValue ?? 1,
                                parsed.educationLevel
                                  ? `jenjang ${parsed.educationLevel}`
                                  : "semua jenjang",
                                parsed.minRankTier,
                              )}
                            </span>
                          </p>
                          {dateRange && (
                            <p className="inline-flex items-center gap-1 text-[11px] text-[#277BC0]">
                              <Calendar size={11} />
                              Berlaku: {dateRange}
                            </p>
                          )}
                        </div>
                      ) : linkedMissions.length > 0 ? (
                        <div className="space-y-1.5">
                          {linkedMissions.map((item) => (
                            <button
                              key={`${item.challenge.id}-${item.tier}`}
                              type="button"
                              onClick={() => {
                                if (
                                  item.challenge.educationLevelCode === "SD" ||
                                  item.challenge.educationLevelCode === "SMP" ||
                                  item.challenge.educationLevelCode === "SMA"
                                ) {
                                  setSelectedLevel(item.challenge.educationLevelCode);
                                }
                                setActiveTab("missions");
                                setSearchQuery(item.challenge.title);
                              }}
                              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#E4E9F0] bg-white px-2.5 py-1.5 text-left text-[11px] transition-colors hover:border-[#277BC0]"
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                <Link2 size={12} className="shrink-0 text-[#277BC0]" />
                                <span className="truncate font-semibold text-[#11181C]">
                                  {item.challenge.title}
                                </span>
                              </span>
                              <span className="shrink-0 text-[10px] font-medium text-[#606876]">
                                {item.challenge.educationLevelCode ?? "Umum"} •{" "}
                                {formatTargetWithUnit(item.challenge.type, item.threshold)}
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#888E9B]">
                            Belum terhubung ke misi mana pun.
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab("missions");
                              openCreateMissionModal(b.id);
                            }}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[11px] font-semibold text-[#277BC0] hover:underline"
                          >
                            <span>Pasang ke Misi</span>
                            <ArrowRight size={11} />
                          </button>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==========================================
          MODAL BUAT / EDIT MISI & SIDE QUEST
         ========================================== */}
      <Dialog
        open={isMissionModalOpen}
        onClose={() => !isSavingMission && setIsMissionModalOpen(false)}
        title={editingMissionId ? "Edit Misi / Side Quest" : "Buat Misi Baru"}
        confirmText={
          isSavingMission
            ? "Menyimpan..."
            : editingMissionId
              ? "Simpan Perubahan"
              : "Simpan Misi"
        }
        cancelText="Batal"
        onConfirm={handleSaveMission}
        className="max-w-[740px]"
      >
        <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
          {missionFormError && (
            <Alert variant="fail" title="Periksa Isian" description={missionFormError} />
          )}

          {/* 1. Pilih Jenis Misi */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-[#11181C]">1. Jenis Misi</label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setMissionMode("auto");
                  setMissionGameVersionId("");
                }}
                className={[
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-colors",
                  missionMode === "auto"
                    ? "border-[#277BC0] bg-[#F4F9FD]"
                    : "border-[#E4E7EC] bg-white hover:border-[#BABEC6]",
                ].join(" ")}
              >
                <Trophy
                  size={18}
                  className={missionMode === "auto" ? "text-[#277BC0]" : "text-[#606876]"}
                />
                <div>
                  <p className="text-xs font-bold text-[#11181C]">Misi Belajar Otomatis</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#606876]">
                    Progress terhitung otomatis dari streak, EXP, soal selesai, atau bab tamat.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMissionMode("game")}
                className={[
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-colors",
                  missionMode === "game"
                    ? "border-[#277BC0] bg-[#F4F9FD]"
                    : "border-[#E4E7EC] bg-white hover:border-[#BABEC6]",
                ].join(" ")}
              >
                <Gamepad2
                  size={18}
                  className={missionMode === "game" ? "text-[#277BC0]" : "text-[#606876]"}
                />
                <div>
                  <p className="text-xs font-bold text-[#11181C]">Side Quest Mini-Game</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#606876]">
                    Tantangan khusus yang menautkan modul mini-game dari Game Studio.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* 2. Informasi Utama */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-[#11181C]">2. Detail Misi</label>
            <InputField
              fullWidth
              requiredMark
              label="Judul Misi"
              placeholder="Contoh: Rajin Belajar 7 Hari"
              value={missionTitle}
              onChange={(e) => {
                const next = e.target.value;
                setMissionTitle(next);
                if (!missionCodeEdited) {
                  setMissionCode(slugifyCode(next, "MISI"));
                }
              }}
            />

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[#3A3F48]">
                Penjelasan untuk Siswa (Opsional)
              </label>
              <textarea
                rows={2}
                value={missionDesc}
                onChange={(e) => setMissionDesc(e.target.value)}
                placeholder="Contoh: Baca materi atau kerjakan soal setiap hari selama seminggu."
                className="w-full rounded-lg border border-[#BABEC6] px-3 py-2 text-xs text-[#3A3F48] outline-none focus:border-[#277BC0]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <SelectField
                fullWidth
                requiredMark
                label="Aktivitas yang Dihitung"
                value={missionType}
                onChange={(val) => setMissionType(val as ChallengeCatalogItemDto["type"])}
                options={[
                  { label: "Selesaikan Soal / Game", value: "test_count" },
                  { label: "Streak Harian", value: "streak" },
                  { label: "Kumpulkan EXP", value: "total_exp" },
                  { label: "Tamatkan Bab / Topik", value: "topic_completion" },
                ]}
              />

              <SelectField
                fullWidth
                label="Untuk Jenjang"
                value={missionLevel}
                onChange={setMissionLevel}
                options={[
                  { label: "Semua Jenjang", value: "ALL" },
                  { label: "SD", value: "SD" },
                  { label: "SMP", value: "SMP" },
                  { label: "SMA", value: "SMA" },
                ]}
              />

              <SelectField
                fullWidth
                label="Frekuensi Reset"
                value={missionPeriod}
                onChange={(val) => {
                  const next = val as ChallengePeriodDto;
                  setMissionPeriod(next);
                  if (next === "event") setMissionHasSchedule(true);
                }}
                options={[
                  { label: "Sekali selamanya", value: "permanent" },
                  { label: "Reset harian", value: "daily" },
                  { label: "Reset mingguan", value: "weekly" },
                  { label: "Reset bulanan", value: "monthly" },
                  { label: "Event terbatas", value: "event" },
                ]}
              />
            </div>

            {missionMode === "game" && (
              <div className="grid gap-3 rounded-xl border border-[#277BC0]/25 bg-[#F4F9FD] p-3.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <SelectField
                    fullWidth
                    requiredMark
                    label="Pilih Modul Mini-Game (Published)"
                    value={missionGameVersionId}
                    onChange={setMissionGameVersionId}
                    options={[
                      { label: "— Pilih modul game —", value: "" },
                      ...publishedGameModules.map((m) => ({
                        label: `${m.name} (v${m.latestVersion ?? "1.0.0"})`,
                        value: m.publishedVersionId ?? "",
                      })),
                    ]}
                  />
                </div>
                <InputField
                  fullWidth
                  type="number"
                  min={1}
                  max={10000}
                  label="Skor Maksimal"
                  value={missionMaxScore}
                  onChange={(e) => setMissionMaxScore(Number(e.target.value))}
                />
              </div>
            )}

            <div className="space-y-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#3A3F48]">
                <input
                  type="checkbox"
                  checked={missionHasSchedule}
                  onChange={(e) => setMissionHasSchedule(e.target.checked)}
                  className="h-4 w-4 rounded border-[#BABEC6] accent-[#277BC0]"
                />
                Batasi tanggal event (untuk misi musiman / lomba)
              </label>

              {missionHasSchedule && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <InputField
                    fullWidth
                    type="date"
                    label="Tanggal Mulai"
                    value={missionStartsAt}
                    onChange={(e) => setMissionStartsAt(e.target.value)}
                  />
                  <InputField
                    fullWidth
                    type="date"
                    label="Tanggal Selesai"
                    value={missionEndsAt}
                    onChange={(e) => setMissionEndsAt(e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* 3. Target & Hadiah */}
          <div className="space-y-3 rounded-xl border border-[#E8E8E8] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-[#11181C]">3. Target & Hadiah</h3>
                <p className="text-[11px] text-[#606876]">
                  Satuan otomatis mengikuti aktivitas:{" "}
                  <strong>{CHALLENGE_TYPE_META[missionType].unitPlural}</strong>.
                </p>
              </div>
              {missionTiers.length < 3 && (
                <Button
                  type="button"
                  size="sm"
                  variant="primary-outline"
                  leftIcon={<Plus size={12} />}
                  onClick={addTierRow}
                >
                  Tambah Tahap ({missionTiers.length === 1 ? "Silver" : "Gold"})
                </Button>
              )}
            </div>

            <div className="space-y-2.5">
              {missionTiers.map((row, idx) => (
                <div
                  key={`${row.tier}-${idx}`}
                  className="space-y-2.5 rounded-lg border border-[#ECEEF2] bg-[#FAFBFC] p-3"
                >
                  <div className="grid items-end gap-2.5 sm:grid-cols-12">
                    {missionTiers.length > 1 && (
                      <div className="sm:col-span-2">
                        <SelectField
                          fullWidth
                          selectSize="sm"
                          label="Tahap"
                          value={row.tier}
                          onChange={(val) => updateTierRow(idx, { tier: val as TierCode })}
                          options={[
                            { label: "Bronze", value: "bronze" },
                            { label: "Silver", value: "silver" },
                            { label: "Gold", value: "gold" },
                          ]}
                        />
                      </div>
                    )}

                    <div className={missionTiers.length > 1 ? "sm:col-span-3" : "sm:col-span-4"}>
                      <InputField
                        fullWidth
                        inputSize="sm"
                        type="number"
                        min={1}
                        label={`Target (${CHALLENGE_TYPE_META[missionType].unitPlural})`}
                        value={row.threshold}
                        onChange={(e) =>
                          updateTierRow(idx, { threshold: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <InputField
                        fullWidth
                        inputSize="sm"
                        type="number"
                        min={0}
                        label="Bonus EXP"
                        value={row.rewardExp}
                        onChange={(e) =>
                          updateTierRow(idx, { rewardExp: Number(e.target.value) })
                        }
                      />
                    </div>

                    <div className={missionTiers.length > 1 ? "sm:col-span-4" : "sm:col-span-5"}>
                      <SelectField
                        fullWidth
                        selectSize="sm"
                        label="Hadiah Badge (Opsional)"
                        value={row.badgeId}
                        onChange={(val) => updateTierRow(idx, { badgeId: val })}
                        options={badgeSelectOptions}
                      />
                    </div>

                    <div className="flex items-center justify-end gap-1 sm:col-span-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="neutral"
                        title="Buat badge baru langsung di sini"
                        onClick={() =>
                          setQuickBadgeTierIdx(quickBadgeTierIdx === idx ? null : idx)
                        }
                      >
                        <Award size={13} />
                      </Button>
                      {missionTiers.length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="error-outline"
                          onClick={() => removeTierRow(idx)}
                          aria-label="Hapus tahap"
                        >
                          <Trash2 size={13} />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Quick-Create Badge inline tanpa keluar dari Modal Misi */}
                  {quickBadgeTierIdx === idx && (
                    <div className="space-y-2 rounded-lg border border-[#F5A524]/40 bg-[#FFFBF2] p-3">
                      <p className="text-[11px] font-semibold text-[#92400E]">
                        Buat Badge Baru Langsung & Pasang ke Target Ini
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <InputField
                          fullWidth
                          inputSize="sm"
                          placeholder="Nama badge (mis. Pejuang 7 Hari)"
                          value={quickBadgeName}
                          onChange={(e) => setQuickBadgeName(e.target.value)}
                        />
                        <InputField
                          fullWidth
                          inputSize="sm"
                          placeholder="Deskripsi singkat (opsional)"
                          value={quickBadgeDesc}
                          onChange={(e) => setQuickBadgeDesc(e.target.value)}
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="neutral"
                          onClick={() => setQuickBadgeTierIdx(null)}
                        >
                          Batal
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isSavingQuickBadge}
                          onClick={() => handleQuickCreateBadge(idx)}
                        >
                          {isSavingQuickBadge ? "Menyimpan..." : "Simpan & Pasang Badge"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Pratinjau Aturan Natural */}
          <div className="rounded-xl border border-[#277BC0]/20 bg-[#F4F9FD] px-4 py-3 text-xs leading-relaxed text-[#1C5788]">
            <span className="font-bold">Ringkasan Aturan: </span>
            {missionRulePreview}
          </div>

          {/* Opsi Lanjutan (Kode Teknis Disembunyikan) */}
          <details className="rounded-xl border border-[#ECEEF2] bg-[#FAFBFC] px-3.5 py-2.5 text-xs">
            <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-[#606876]">
              <span>Opsi Lanjutan (Kode Internal & Status)</span>
              <ChevronDown size={14} />
            </summary>
            <div className="mt-3 space-y-3 border-t border-[#ECEEF2] pt-3">
              <InputField
                fullWidth
                inputSize="sm"
                label="Kode Internal Misi (otomatis dari judul)"
                value={missionCode}
                onChange={(e) => {
                  setMissionCodeEdited(true);
                  setMissionCode(e.target.value.toUpperCase());
                }}
              />
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#3A3F48]">
                <input
                  type="checkbox"
                  checked={missionIsActive}
                  onChange={(e) => setMissionIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#BABEC6] accent-[#277BC0]"
                />
                Langsung aktifkan misi setelah disimpan
              </label>
            </div>
          </details>
        </div>
      </Dialog>

      {/* ==========================================
          MODAL BUAT / EDIT BADGE
         ========================================== */}
      <Dialog
        open={isBadgeModalOpen}
        onClose={() => !isSavingBadge && setIsBadgeModalOpen(false)}
        title={editingBadgeId ? "Edit Badge" : "Buat Badge Baru"}
        confirmText={
          isSavingBadge
            ? "Menyimpan..."
            : editingBadgeId
              ? "Simpan Perubahan"
              : "Simpan Badge"
        }
        cancelText="Batal"
        onConfirm={handleSaveBadge}
        className="max-w-[640px]"
      >
        <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
          {badgeFormError && (
            <Alert variant="fail" title="Periksa Isian" description={badgeFormError} />
          )}

          {/* 1. Identitas & Ikon Badge */}
          <div className="space-y-3">
            <InputField
              fullWidth
              requiredMark
              label="Nama Badge"
              placeholder="Contoh: Master Struktur Data"
              value={badgeName}
              onChange={(e) => {
                const next = e.target.value;
                setBadgeName(next);
                if (!badgeCodeEdited) {
                  setBadgeCode(slugifyCode(next, "BADGE"));
                }
              }}
            />

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[#3A3F48]">
                Deskripsi Badge (Opsional)
              </label>
              <textarea
                rows={2}
                value={badgeDesc}
                onChange={(e) => setBadgeDesc(e.target.value)}
                placeholder="Ceritakan pencapaian apa yang dirayakan oleh badge ini..."
                className="w-full rounded-lg border border-[#BABEC6] px-3 py-2 text-xs text-[#3A3F48] outline-none focus:border-[#277BC0]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ECEEF2] bg-[#FAFBFC] p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-[#E8E8E8] bg-white text-[#D97706]">
                  {badgeIconPreviewUrl ? (
                    <img
                      src={badgeIconPreviewUrl}
                      alt="Preview ikon badge"
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <Award size={20} />
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#11181C]">Ikon Badge (Opsional)</p>
                  <p className="text-[11px] text-[#606876]">
                    {badgeIconAssetId
                      ? "Ikon tersimpan di Cloudflare R2."
                      : "PNG, WebP, JPG, atau SVG (maks. 1 MB)."}
                  </p>
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#BABEC6] bg-white px-3 py-1.5 text-xs font-medium text-[#3A3F48] hover:border-[#277BC0] hover:text-[#277BC0]">
                <Upload size={13} />
                <span>{isUploadingIcon ? "Mengunggah..." : "Unggah Ikon"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  disabled={isUploadingIcon}
                  onChange={handleBadgeIconUpload}
                />
              </label>
            </div>
          </div>

          {/* 2. Cara Siswa Mendapatkan Badge */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-[#11181C]">
              Cara Siswa Mendapatkan Badge Ini
            </label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setBadgeSourceMode("mission")}
                className={[
                  "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-left transition-colors",
                  badgeSourceMode === "mission"
                    ? "border-[#277BC0] bg-[#F4F9FD]"
                    : "border-[#E4E7EC] bg-white hover:border-[#BABEC6]",
                ].join(" ")}
              >
                <Trophy
                  size={16}
                  className={badgeSourceMode === "mission" ? "text-[#277BC0]" : "text-[#606876]"}
                />
                <div>
                  <p className="text-xs font-bold text-[#11181C]">Hadiah dari Misi</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#606876]">
                    Dipasang sebagai hadiah pada Misi atau Side Quest.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setBadgeSourceMode("auto")}
                className={[
                  "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-left transition-colors",
                  badgeSourceMode === "auto"
                    ? "border-[#277BC0] bg-[#F4F9FD]"
                    : "border-[#E4E7EC] bg-white hover:border-[#BABEC6]",
                ].join(" ")}
              >
                <Sparkles
                  size={16}
                  className={badgeSourceMode === "auto" ? "text-[#277BC0]" : "text-[#606876]"}
                />
                <div>
                  <p className="text-xs font-bold text-[#11181C]">Pencapaian Otomatis</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#606876]">
                    Langsung didapat saat siswa mencapai syarat event tertentu.
                  </p>
                </div>
              </button>
            </div>

            {badgeSourceMode === "auto" && (
              <div className="space-y-3 rounded-xl border border-[#E8E8E8] bg-[#FAFBFC] p-4">
                <SelectField
                  fullWidth
                  requiredMark
                  label="Syarat Event"
                  value={badgeAutoEvent}
                  onChange={(val) => {
                    const next = val as Exclude<BadgeEventTypeDto, "challenge_reward">;
                    setBadgeAutoEvent(next);
                    if (next === "practice_rank") setBadgeEduLevel("SMA");
                  }}
                  options={AUTO_BADGE_EVENT_OPTIONS}
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  {badgeAutoEvent === "practice_rank" ? (
                    <SelectField
                      fullWidth
                      label="Minimal Tier Rank SMA"
                      value={badgeMinRankTier}
                      onChange={(val) => setBadgeMinRankTier(val as RankTierNameDto)}
                      options={RANK_TIER_OPTIONS}
                    />
                  ) : (
                    <InputField
                      fullWidth
                      type="number"
                      min={1}
                      label={`Target (${CHALLENGE_TYPE_META[badgeAutoEvent].unitPlural})`}
                      value={badgeTargetValue}
                      onChange={(e) => setBadgeTargetValue(Number(e.target.value))}
                    />
                  )}

                  <SelectField
                    fullWidth
                    disabled={badgeAutoEvent === "practice_rank"}
                    label="Berlaku untuk Jenjang"
                    value={badgeAutoEvent === "practice_rank" ? "SMA" : badgeEduLevel}
                    onChange={setBadgeEduLevel}
                    options={[
                      { label: "Semua Jenjang", value: "" },
                      { label: "SD", value: "SD" },
                      { label: "SMP", value: "SMP" },
                      { label: "SMA", value: "SMA" },
                    ]}
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#3A3F48]">
                  <input
                    type="checkbox"
                    checked={badgeHasSchedule}
                    onChange={(e) => setBadgeHasSchedule(e.target.checked)}
                    className="h-4 w-4 rounded border-[#BABEC6] accent-[#277BC0]"
                  />
                  Batasi tanggal event badge ini
                </label>

                {badgeHasSchedule && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <InputField
                      fullWidth
                      type="date"
                      label="Tanggal Mulai"
                      value={badgeStartsAt}
                      onChange={(e) => setBadgeStartsAt(e.target.value)}
                    />
                    <InputField
                      fullWidth
                      type="date"
                      label="Tanggal Selesai"
                      value={badgeEndsAt}
                      onChange={(e) => setBadgeEndsAt(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Pratinjau Kalimat Badge */}
          <div className="rounded-xl border border-[#277BC0]/20 bg-[#F4F9FD] px-4 py-3 text-xs leading-relaxed text-[#1C5788]">
            <span className="font-bold">Cara Kerja: </span>
            {badgeRulePreview}
          </div>

          {/* Opsi Lanjutan */}
          <details className="rounded-xl border border-[#ECEEF2] bg-[#FAFBFC] px-3.5 py-2.5 text-xs">
            <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-[#606876]">
              <span>Opsi Lanjutan (Kode Internal Badge)</span>
              <ChevronDown size={14} />
            </summary>
            <div className="mt-3 border-t border-[#ECEEF2] pt-3">
              <InputField
                fullWidth
                inputSize="sm"
                label="Kode Internal Badge (otomatis dari nama)"
                value={badgeCode}
                onChange={(e) => {
                  setBadgeCodeEdited(true);
                  setBadgeCode(e.target.value.toUpperCase());
                }}
              />
            </div>
          </details>
        </div>
      </Dialog>

      {/* Modal Preview Game Side Quest */}
      <Dialog
        open={Boolean(previewVersionId)}
        onClose={() => {
          setPreviewVersionId(null);
          setLivePlayerPayload(null);
        }}
        showConfirmButton={false}
        cancelText="Tutup Preview"
        title={`Preview Game Side Quest: ${activeLivePayload?.moduleName ?? previewDetail?.moduleName ?? ""}`}
        className="max-w-[780px]"
      >
        {(activeLivePayload || previewDetail) && (
          <SandboxPreviewPlayer
            title={`${activeLivePayload?.moduleSlug ?? previewDetail?.moduleSlug} (v${activeLivePayload?.version ?? previewDetail?.version})`}
            versionKey={`${previewVersionId}-${Boolean(activeLivePayload)}`}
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
            maxScore={activeLivePayload?.maxScore ?? 100}
            baseStorageUrl={activeLivePayload?.baseStorageUrl}
            height={360}
          />
        )}
      </Dialog>

      {/* Dialog Konfirmasi Hapus */}
      <DialogConfirmation
        open={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        isLoading={isDeleting}
        title={deleteTarget?.kind === "mission" ? "Hapus Misi ini?" : "Hapus Badge ini?"}
        description={
          deleteTarget?.kind === "mission"
            ? `Misi "${deleteTarget?.label}" beserta seluruh target hadiahnya akan dihapus permanen.`
            : `Badge "${deleteTarget?.label}" akan dihapus dari katalog dan otomatis dilepas dari misi yang menautkannya.`
        }
        confirmText="Ya, Hapus"
        cancelText="Batal"
      />
    </div>
  );
}
