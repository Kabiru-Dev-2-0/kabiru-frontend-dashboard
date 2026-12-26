"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Calendar,
  ChevronDown,
  Link2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import DialogConfirmation from "@/components/ui/DialogConfirmation";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import { MOCK_BADGES, MOCK_CHALLENGES } from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { EducationLevelCode } from "@/types/auth";
import type {
  AssetDetailDto,
  BadgeCatalogItemDto,
  BadgeEventTypeDto,
  ChallengeCatalogItemDto,
  RankTierNameDto,
} from "@/types/learning";

type BadgeSourceMode = "mission" | "auto";
type TierCode = "bronze" | "silver" | "gold";

const CHALLENGE_TYPE_META: Record<
  ChallengeCatalogItemDto["type"],
  { unitPlural: string; verbPhrase: (n: number) => string }
> = {
  streak: {
    unitPlural: "hari berturut-turut",
    verbPhrase: (n) => `mempertahankan streak belajar ${n} hari berturut-turut`,
  },
  total_exp: {
    unitPlural: "EXP",
    verbPhrase: (n) => `mengumpulkan total ${n} EXP`,
  },
  test_count: {
    unitPlural: "soal selesai",
    verbPhrase: (n) => `menyelesaikan ${n} soal atau mini-game`,
  },
  topic_completion: {
    unitPlural: "bab tamat",
    verbPhrase: (n) => `menamatkan ${n} bab pembelajaran`,
  },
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

export function BadgeCatalogWorkspace({ initialQuery = "" }: { initialQuery?: string }) {
  const [searchQuery, setSearchQuery] = React.useState(initialQuery);
  const [badges, setBadges] = React.useState<BadgeCatalogItemDto[]>(MOCK_BADGES);
  const [allChallenges, setAllChallenges] =
    React.useState<ChallengeCatalogItemDto[]>(MOCK_CHALLENGES);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "fail";
    message: string;
  } | null>(null);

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

  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; label: string } | null>(
    null,
  );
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
    return () => {
      active = false;
    };
  }, []);

  const badgeUsageMap = React.useMemo(() => {
    const map = new Map<
      string,
      Array<{ challenge: ChallengeCatalogItemDto; tier: TierCode; threshold: number }>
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

  const filteredBadges = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return badges;
    return badges.filter(
      (b) =>
        b.name.toLowerCase().includes(q) || (b.description ?? "").toLowerCase().includes(q),
    );
  }, [badges, searchQuery]);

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
    setBadgeHasSchedule(Boolean(parsed.startsAt || parsed.endsAt));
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
      await apiFetch(`/api/learning/badges/${deleteTarget.id}`, { method: "DELETE" });
      setFeedback({ type: "success", message: `Badge "${deleteTarget.label}" berhasil dihapus.` });
      setDeleteTarget(null);
      await refreshData();
    } catch (err) {
      setFeedback({
        type: "fail",
        message: err instanceof ApiClientError ? err.message : "Gagal menghapus badge.",
      });
    } finally {
      setIsDeleting(false);
    }
  }

  const badgeRulePreview = React.useMemo(() => {
    if (badgeSourceMode === "mission") {
      return "Badge ini masuk ke katalog hadiah dan otomatis diberikan ketika siswa menuntaskan target Side Quest atau Misi Belajar yang menautkannya.";
    }
    const levelText = badgeEduLevel ? `jenjang ${badgeEduLevel}` : "semua jenjang";
    return describeAutoBadgeRule(badgeAutoEvent, badgeTargetValue, levelText, badgeMinRankTier);
  }, [badgeSourceMode, badgeAutoEvent, badgeTargetValue, badgeEduLevel, badgeMinRankTier]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Katalog Badge</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Kelola koleksi lencana penghargaan yang dipasang pada Side Quest / Misi Belajar atau diberikan otomatis dari milestone siswa.
          </p>
        </div>

        <Button size="sm" leftIcon={<Plus size={15} />} onClick={openCreateBadgeModal}>
          Buat Badge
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

      {/* Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEEF2] pb-3.5">
        <span className="text-xs font-medium text-[#606876]">
          Menampilkan {filteredBadges.length} dari {badges.length} badge
        </span>
        <div className="w-64">
          <InputField
            fullWidth
            inputSize="sm"
            iconPosition="left"
            icon={<Search size={14} />}
            placeholder="Cari nama atau deskripsi badge..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Grid Kartu Badge */}
      {filteredBadges.length === 0 ? (
        <Card padding={40} className="border-[#E8E8E8] bg-white text-center">
          <p className="text-sm font-semibold text-[#11181C]">Belum ada badge di katalog.</p>
          <p className="mt-1 text-xs text-[#606876]">
            Buat badge penghargaan yang bisa dipasangkan ke Side Quest, Misi Belajar, atau event otomatis.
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
                            {isAutoBadge ? "Otomatis (Event)" : "Hadiah Misi / Side Quest"}
                          </Badge>
                          {b.iconAsset && (
                            <span className="text-[10px] font-medium text-[#008559]">Ikon R2</span>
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
                        onClick={() => setDeleteTarget({ id: b.id, label: b.name })}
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
                            parsed.eventType as Exclude<BadgeEventTypeDto, "challenge_reward">,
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
                      {linkedMissions.map((item) => {
                        const targetPath = item.challenge.gameModuleVersionId
                          ? `/gamifikasi/side-quest?q=${encodeURIComponent(item.challenge.title)}`
                          : `/gamifikasi/misi?q=${encodeURIComponent(item.challenge.title)}`;
                        return (
                          <Link
                            key={`${item.challenge.id}-${item.tier}`}
                            href={targetPath}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E4E9F0] bg-white px-2.5 py-1.5 text-left text-[11px] no-underline transition-colors hover:border-[#277BC0]"
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <Link2 size={12} className="shrink-0 text-[#277BC0]" />
                              <span className="truncate font-semibold text-[#11181C]">
                                {item.challenge.title}
                              </span>
                            </span>
                            <span className="shrink-0 text-[10px] font-medium text-[#606876]">
                              {item.challenge.gameModuleVersionId ? "Side Quest" : "Misi"} •{" "}
                              {item.challenge.educationLevelCode ?? "Umum"}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#888E9B]">
                        Belum terhubung ke misi mana pun.
                      </span>
                      <div className="flex items-center gap-2.5">
                        <Link
                          href={`/gamifikasi/side-quest/baru?attachBadge=${b.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#277BC0] no-underline hover:underline"
                        >
                          <span>Side Quest</span>
                          <ArrowRight size={11} />
                        </Link>
                        <Link
                          href={`/gamifikasi/misi/baru?attachBadge=${b.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#277BC0] no-underline hover:underline"
                        >
                          <span>Misi</span>
                          <ArrowRight size={11} />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Buat / Edit Badge */}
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
                  <p className="text-xs font-bold text-[#11181C]">Hadiah Misi / Side Quest</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#606876]">
                    Dipasang sebagai hadiah pada Side Quest atau Misi Belajar.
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

          <div className="rounded-xl border border-[#277BC0]/20 bg-[#F4F9FD] px-4 py-3 text-xs leading-relaxed text-[#1C5788]">
            <span className="font-bold">Cara Kerja: </span>
            {badgeRulePreview}
          </div>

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

      <DialogConfirmation
        open={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        isLoading={isDeleting}
        title="Hapus Badge ini?"
        description={`Badge "${deleteTarget?.label}" akan dihapus dari katalog dan otomatis dilepas dari misi yang menautkannya.`}
        confirmText="Ya, Hapus"
        cancelText="Batal"
      />
    </div>
  );
}
