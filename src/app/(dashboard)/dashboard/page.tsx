"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Gamepad2,
  Layers,
  Plus,
  Trophy,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  MOCK_BADGES,
  MOCK_CHALLENGES,
  MOCK_GAME_MODULES,
  MOCK_GAME_TEMPLATES,
  MOCK_MATERIALS,
  MOCK_SUBJECTS,
  MOCK_TOPICS,
} from "@/data/mock-studio";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api-client";
import type { AdminUserItem, EducationLevelCode } from "@/types/auth";
import type { GameModuleListItemDto, GameTemplateListItemDto } from "@/types/game";
import type {
  BadgeCatalogItemDto,
  ChallengeCatalogItemDto,
  MaterialListItemDto,
  SubjectItemDto,
  TopicItemDto,
} from "@/types/learning";

interface LeaderboardEntryItem {
  userId: string;
  position: number;
  totalExp: string | number;
  fullName?: string | null;
  avatarUrl?: string | null;
}

interface LevelCurriculumStat {
  level: EducationLevelCode;
  subjects: number;
  topics: number;
  materialsPublished: number;
  materialsDraft: number;
  totalMaterials: number;
}

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

/**
 * Pure SVG Donut Chart (zero extra bundle dependency, crisp retina rendering).
 */
function StatusDonutChart({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: DonutSegment[];
  centerValue: number;
  centerLabel: string;
}) {
  const size = 148;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((acc, s) => acc + s.value, 0);

  const computedArcs = React.useMemo(() => {
    if (total <= 0) return [];
    let accumulated = 0;
    return segments
      .filter((s) => s.value > 0)
      .map((seg) => {
        const fraction = seg.value / total;
        const dash = fraction * circumference;
        const offset = -accumulated * circumference;
        accumulated += fraction;
        return { ...seg, dash, offset };
      });
  }, [segments, total, circumference]);

  return (
    <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EEF1F5"
          strokeWidth={strokeWidth}
        />
        {computedArcs.map((arc) => (
          <circle
            key={arc.label}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={arc.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${arc.dash} ${circumference}`}
            strokeDashoffset={arc.offset}
            strokeLinecap="butt"
          />
        ))}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-encode text-2xl font-bold leading-none tabular-nums text-[#11181C]">
          {centerValue}
        </span>
        <span className="mt-1 text-[10px] font-medium uppercase tracking-wide text-[#606876]">
          {centerLabel}
        </span>
      </div>
    </div>
  );
}

const LEVELS: EducationLevelCode[] = ["SD", "SMP", "SMA"];

export default function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [templates, setTemplates] = React.useState<GameTemplateListItemDto[]>(MOCK_GAME_TEMPLATES);
  const [modules, setModules] = React.useState<GameModuleListItemDto[]>(MOCK_GAME_MODULES);
  const [challenges, setChallenges] = React.useState<ChallengeCatalogItemDto[]>(MOCK_CHALLENGES);
  const [badges, setBadges] = React.useState<BadgeCatalogItemDto[]>(MOCK_BADGES);
  const [users, setUsers] = React.useState<AdminUserItem[]>([]);
  const [leaderboard, setLeaderboard] = React.useState<LeaderboardEntryItem[]>([]);
  const [leaderboardTotal, setLeaderboardTotal] = React.useState<number>(0);

  const [curriculumStats, setCurriculumStats] = React.useState<LevelCurriculumStat[]>(() => [
    { level: "SD", subjects: 0, topics: 0, materialsPublished: 0, materialsDraft: 0, totalMaterials: 0 },
    { level: "SMP", subjects: 1, topics: 0, materialsPublished: 0, materialsDraft: 0, totalMaterials: 0 },
    {
      level: "SMA",
      subjects: MOCK_SUBJECTS.length,
      topics: MOCK_TOPICS.length,
      materialsPublished: MOCK_MATERIALS.filter((m) => m.status === "published").length,
      materialsDraft: MOCK_MATERIALS.filter((m) => m.status !== "published").length,
      totalMaterials: MOCK_MATERIALS.length,
    },
  ]);

  const [isUsingFallback, setIsUsingFallback] = React.useState(false);

  React.useEffect(() => {
    let active = true;

    async function loadOverview() {
      const [
        tplRes,
        modRes,
        badgeRes,
        lbRes,
        chSdRes,
        chSmpRes,
        chSmaRes,
        subSdRes,
        subSmpRes,
        subSmaRes,
        usersRes,
      ] = await Promise.allSettled([
        apiFetch<GameTemplateListItemDto[]>("/api/game/templates"),
        apiFetch<GameModuleListItemDto[]>("/api/game/modules?page=1&limit=100"),
        apiFetch<BadgeCatalogItemDto[]>("/api/learning/badges"),
        apiFetch<LeaderboardEntryItem[] | { items?: LeaderboardEntryItem[] }>(
          "/api/progress/leaderboard?page=1&limit=5",
        ),
        apiFetch<ChallengeCatalogItemDto[]>("/api/learning/challenges?level=SD&onlyActive=false"),
        apiFetch<ChallengeCatalogItemDto[]>("/api/learning/challenges?level=SMP&onlyActive=false"),
        apiFetch<ChallengeCatalogItemDto[]>("/api/learning/challenges?level=SMA&onlyActive=false"),
        apiFetch<SubjectItemDto[]>("/api/learning/subjects?level=SD"),
        apiFetch<SubjectItemDto[]>("/api/learning/subjects?level=SMP"),
        apiFetch<SubjectItemDto[]>("/api/learning/subjects?level=SMA"),
        isAdmin ? apiFetch<AdminUserItem[]>("/api/users") : Promise.resolve(null),
      ]);

      if (!active) return;

      let anyLive = false;

      if (tplRes.status === "fulfilled" && Array.isArray(tplRes.value.data)) {
        anyLive = true;
        setTemplates(tplRes.value.data);
      }
      if (modRes.status === "fulfilled" && Array.isArray(modRes.value.data)) {
        anyLive = true;
        setModules(modRes.value.data);
      }
      if (badgeRes.status === "fulfilled" && Array.isArray(badgeRes.value.data)) {
        anyLive = true;
        setBadges(badgeRes.value.data);
      }
      if (lbRes.status === "fulfilled" && lbRes.value) {
        const raw = lbRes.value.data;
        const items = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
        setLeaderboard(items);
        setLeaderboardTotal(
          Number(lbRes.value.meta?.pagination?.totalItems ?? items.length),
        );
      }
      if (usersRes.status === "fulfilled" && usersRes.value && Array.isArray(usersRes.value.data)) {
        setUsers(usersRes.value.data);
      }

      // Gabungkan & deduplikasi Challenges lintas jenjang
      const chMap = new Map<string, ChallengeCatalogItemDto>();
      let chLoaded = false;
      for (const r of [chSdRes, chSmpRes, chSmaRes]) {
        if (r.status === "fulfilled" && Array.isArray(r.value.data)) {
          chLoaded = true;
          anyLive = true;
          for (const ch of r.value.data) chMap.set(ch.id, ch);
        }
      }
      if (chLoaded) {
        setChallenges(Array.from(chMap.values()));
      }

      // Hitung statistik Kurikulum SD / SMP / SMA secara paralel
      const subjectResults: Array<{
        level: EducationLevelCode;
        subjects: SubjectItemDto[];
      }> = [
        {
          level: "SD",
          subjects:
            subSdRes.status === "fulfilled" && Array.isArray(subSdRes.value.data)
              ? subSdRes.value.data
              : [],
        },
        {
          level: "SMP",
          subjects:
            subSmpRes.status === "fulfilled" && Array.isArray(subSmpRes.value.data)
              ? subSmpRes.value.data
              : [],
        },
        {
          level: "SMA",
          subjects:
            subSmaRes.status === "fulfilled" && Array.isArray(subSmaRes.value.data)
              ? subSmaRes.value.data
              : [],
        },
      ];

      const hasSubjectLive =
        subSdRes.status === "fulfilled" ||
        subSmpRes.status === "fulfilled" ||
        subSmaRes.status === "fulfilled";

      if (hasSubjectLive) {
        anyLive = true;
        const computedLevels = await Promise.all(
          subjectResults.map(async ({ level, subjects }) => {
            if (subjects.length === 0) {
              return {
                level,
                subjects: 0,
                topics: 0,
                materialsPublished: 0,
                materialsDraft: 0,
                totalMaterials: 0,
              };
            }

            const topicResponses = await Promise.allSettled(
              subjects.map((s) =>
                apiFetch<TopicItemDto[]>(`/api/learning/topics?subjectId=${s.id}`),
              ),
            );
            const allTopics: TopicItemDto[] = [];
            for (const tr of topicResponses) {
              if (tr.status === "fulfilled" && Array.isArray(tr.value.data)) {
                allTopics.push(...tr.value.data);
              }
            }

            const matResponses = await Promise.allSettled(
              allTopics.map((t) =>
                apiFetch<MaterialListItemDto[]>(`/api/learning/materials?topicId=${t.id}`),
              ),
            );
            let materialsPublished = 0;
            let materialsDraft = 0;
            for (const mr of matResponses) {
              if (mr.status === "fulfilled" && Array.isArray(mr.value.data)) {
                for (const m of mr.value.data) {
                  if (m.status === "published") materialsPublished += 1;
                  else materialsDraft += 1;
                }
              }
            }

            return {
              level,
              subjects: subjects.length,
              topics: allTopics.length,
              materialsPublished,
              materialsDraft,
              totalMaterials: materialsPublished + materialsDraft,
            };
          }),
        );

        if (active) setCurriculumStats(computedLevels);
      }

      if (active) setIsUsingFallback(!anyLive);
    }

    void loadOverview();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  // Agregasi Game Studio
  const publishedModules = modules.filter(
    (m) => Boolean(m.publishedVersionId) || m.latestVersionStatus === "published",
  ).length;
  const disabledModules = modules.filter((m) => m.status === "disabled").length;
  const draftModules = Math.max(0, modules.length - publishedModules - disabledModules);
  const templateModulesCount = modules.filter((m) => m.source === "template").length;
  const customModulesCount = modules.filter((m) => m.source === "custom").length;
  const templatePct =
    modules.length > 0 ? Math.round((templateModulesCount / modules.length) * 100) : 0;

  // Agregasi Kurikulum
  const totalSubjects = curriculumStats.reduce((a, b) => a + b.subjects, 0);
  const totalTopics = curriculumStats.reduce((a, b) => a + b.topics, 0);
  const totalMaterials = curriculumStats.reduce((a, b) => a + b.totalMaterials, 0);
  const totalMaterialsPublished = curriculumStats.reduce((a, b) => a + b.materialsPublished, 0);
  const maxCurriculumMetric = Math.max(
    1,
    ...curriculumStats.map((s) => Math.max(s.subjects, s.topics, s.totalMaterials)),
  );

  // Agregasi Gamifikasi (Side Quest Game vs Misi Belajar vs Badge)
  const sideQuestList = challenges.filter((c) => Boolean(c.gameModuleVersionId));
  const misiList = challenges.filter((c) => !c.gameModuleVersionId);
  const activeSideQuests = sideQuestList.filter((c) => c.isActive).length;
  const activeMisi = misiList.filter((c) => c.isActive).length;
  const autoBadgesCount = badges.filter((b) => {
    const ev = (b.criteria as Record<string, unknown> | null)?.eventType;
    return typeof ev === "string" && ev !== "challenge_reward";
  }).length;
  const rewardBadgesCount = badges.length - autoBadgesCount;

  // Agregasi Pengguna (Admin)
  const userRoleCounts = React.useMemo(() => {
    const counts = { student: 0, teacher: 0, developer: 0, admin: 0 };
    for (const u of users) {
      if (u.role in counts) counts[u.role] += 1;
    }
    return counts;
  }, [users]);

  const maxLeaderboardExp = Math.max(
    1,
    ...leaderboard.map((entry) => Number(entry.totalExp) || 0),
  );

  const maxGamificationItem = Math.max(
    1,
    sideQuestList.length,
    misiList.length,
    badges.length,
  );

  return (
    <div className="-mt-2 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E8E8E8] pb-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Badge color="primary-outline" size="sm">
              Ringkasan Ekosistem Kabiru
            </Badge>
            {isUsingFallback && (
              <Badge color="warning-outline" size="sm">
                Mode Pratinjau Lokal
              </Badge>
            )}
          </div>
          <h1 className="font-encode text-2xl font-bold tracking-tight text-[#11181C]">
            Selamat datang, {user?.fullName ?? "Pengajar"}
          </h1>
          <p className="mt-0.5 text-xs text-[#606876]">
            Pantau status Game Studio, struktur Kurikulum SD–SMA, Gamifikasi (Side Quest, Misi, Badge), dan progres siswa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/gamifikasi/side-quest/baru?level=SMA" className="no-underline">
            <Button size="sm" variant="neutral" leftIcon={<Trophy size={14} />}>
              Buat Side Quest
            </Button>
          </Link>
          <Link href="/modules" className="no-underline">
            <Button size="sm" variant="primary" leftIcon={<Plus size={14} />}>
              Buat Modul Game
            </Button>
          </Link>
        </div>
      </div>

      {/* ROW 1: 4 Kartu KPI Lintas Semua Menu Sidebar */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/modules" className="no-underline">
          <Card
            padding={18}
            className="h-full border-[#E8E8E8] bg-white transition-colors hover:border-[#2370AF]/50"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#606876]">Game Studio</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E9F2F9] text-[#2370AF]">
                <Gamepad2 size={16} />
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-encode text-2xl font-bold tabular-nums text-[#11181C]">
                {modules.length}
              </span>
              <span className="text-xs text-[#606876]">Modul Game</span>
            </div>
            <p className="mt-1 text-[11px] text-[#606876]">
              <strong className="text-[#008559]">{publishedModules} Published</strong> • {draftModules} Draft • {templates.length} Template
            </p>
          </Card>
        </Link>

        <Link href="/kurikulum/materi" className="no-underline">
          <Card
            padding={18}
            className="h-full border-[#E8E8E8] bg-white transition-colors hover:border-[#2370AF]/50"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#606876]">Kurikulum SD–SMA</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#008559]">
                <BookOpen size={16} />
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-encode text-2xl font-bold tabular-nums text-[#11181C]">
                {totalMaterials}
              </span>
              <span className="text-xs text-[#606876]">Materi</span>
            </div>
            <p className="mt-1 text-[11px] text-[#606876]">
              {totalSubjects} Mapel • {totalTopics} Bab • <strong className="text-[#008559]">{totalMaterialsPublished} Tayang</strong>
            </p>
          </Card>
        </Link>

        <Link href="/gamifikasi/side-quest" className="no-underline">
          <Card
            padding={18}
            className="h-full border-[#E8E8E8] bg-white transition-colors hover:border-[#2370AF]/50"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#606876]">Gamifikasi</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF4E6] text-[#B45309]">
                <Trophy size={16} />
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-encode text-2xl font-bold tabular-nums text-[#11181C]">
                {challenges.length}
              </span>
              <span className="text-xs text-[#606876]">Tantangan</span>
            </div>
            <p className="mt-1 text-[11px] text-[#606876]">
              {sideQuestList.length} Side Quest • {misiList.length} Misi • {badges.length} Badge
            </p>
          </Card>
        </Link>

        <Link href={isAdmin ? "/users" : "/gamifikasi/badge"} className="no-underline">
          <Card
            padding={18}
            className="h-full border-[#E8E8E8] bg-white transition-colors hover:border-[#2370AF]/50"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#606876]">
                {isAdmin ? "Pengguna Terdaftar" : "Siswa di Leaderboard"}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3F0FF] text-[#6366F1]">
                {isAdmin ? <Users size={16} /> : <Award size={16} />}
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-encode text-2xl font-bold tabular-nums text-[#11181C]">
                {isAdmin ? users.length : leaderboardTotal}
              </span>
              <span className="text-xs text-[#606876]">
                {isAdmin ? "Akun" : "Siswa Aktif"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#606876]">
              {isAdmin
                ? `${userRoleCounts.student} Siswa • ${userRoleCounts.teacher + userRoleCounts.developer + userRoleCounts.admin} Pengelola`
                : `${badges.length} Badge siap diraih siswa`}
            </p>
          </Card>
        </Link>
      </div>

      {/* ROW 2: Diagram Utama — Donut Modul Game + Bar Kurikulum per Jenjang */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Donut Chart: Game Studio */}
        <Card padding={20} className="flex flex-col justify-between gap-4 border-[#E8E8E8] bg-white lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-encode text-sm font-bold text-[#11181C]">
                Distribusi Modul Game
              </h2>
              <p className="text-[11px] text-[#606876]">
                Proporsi status publikasi &amp; jalur authoring Game Studio.
              </p>
            </div>
            <Link
              href="/templates"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2370AF] no-underline hover:underline"
            >
              <Layers size={12} />
              <span>{templates.length} Template</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 py-1 sm:justify-start">
            <StatusDonutChart
              centerValue={modules.length}
              centerLabel="Modul"
              segments={[
                { label: "Published", value: publishedModules, color: "#008559" },
                { label: "Draft", value: draftModules, color: "#F5A524" },
                { label: "Disabled", value: disabledModules, color: "#CBD2DC" },
              ]}
            />

            <div className="min-w-[150px] flex-1 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#3A3F48]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#008559]" />
                  Published
                </span>
                <span className="font-bold tabular-nums text-[#11181C]">{publishedModules}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#3A3F48]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F5A524]" />
                  Draft
                </span>
                <span className="font-bold tabular-nums text-[#11181C]">{draftModules}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#3A3F48]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#CBD2DC]" />
                  Disabled
                </span>
                <span className="font-bold tabular-nums text-[#11181C]">{disabledModules}</span>
              </div>
            </div>
          </div>

          {/* Stacked Bar: Template vs Custom IDE */}
          <div className="space-y-1.5 border-t border-[#F0F2F5] pt-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#3A3F48]">Jalur Authoring</span>
              <span className="tabular-nums text-[#606876]">
                Template {templateModulesCount} ({templatePct}%) • Custom IDE {customModulesCount} ({100 - templatePct}%)
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
              <div
                className="h-full bg-[#2370AF] transition-all"
                style={{ width: `${templatePct}%` }}
              />
              <div
                className="h-full bg-[#F5A524] transition-all"
                style={{ width: `${100 - templatePct}%` }}
              />
            </div>
          </div>
        </Card>

        {/* Grouped Bar Chart: Kurikulum per Jenjang */}
        <Card padding={20} className="flex flex-col justify-between gap-4 border-[#E8E8E8] bg-white lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-encode text-sm font-bold text-[#11181C]">
                Sebaran Kurikulum per Jenjang (SD • SMP • SMA)
              </h2>
              <p className="text-[11px] text-[#606876]">
                Perbandingan jumlah Mata Pelajaran, Bab/Topik, dan Materi di setiap jenjang.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#606876]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#2370AF]" /> Mapel
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#6366F1]" /> Bab
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#008559]" /> Materi
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {LEVELS.map((lvl) => {
              const stat = curriculumStats.find((s) => s.level === lvl) ?? {
                level: lvl,
                subjects: 0,
                topics: 0,
                materialsPublished: 0,
                materialsDraft: 0,
                totalMaterials: 0,
              };
              const subW = Math.round((stat.subjects / maxCurriculumMetric) * 100);
              const topW = Math.round((stat.topics / maxCurriculumMetric) * 100);
              const matW = Math.round((stat.totalMaterials / maxCurriculumMetric) * 100);

              return (
                <div key={lvl} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex w-11 justify-center rounded-md bg-[#F0F4F8] px-1.5 py-0.5 text-[11px] font-bold text-[#1C5788]">
                        {lvl}
                      </span>
                      <span className="text-[11px] text-[#606876]">
                        {stat.materialsPublished} tayang
                        {stat.materialsDraft > 0 ? ` • ${stat.materialsDraft} draft` : ""}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold tabular-nums text-[#3A3F48]">
                      {stat.subjects} Mapel • {stat.topics} Bab • {stat.totalMaterials} Materi
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
                      <div
                        className="h-full rounded-full bg-[#2370AF] transition-all"
                        style={{ width: `${stat.subjects > 0 ? Math.max(6, subW) : 0}%` }}
                      />
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
                      <div
                        className="h-full rounded-full bg-[#6366F1] transition-all"
                        style={{ width: `${stat.topics > 0 ? Math.max(6, topW) : 0}%` }}
                      />
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
                      <div
                        className="h-full rounded-full bg-[#008559] transition-all"
                        style={{ width: `${stat.totalMaterials > 0 ? Math.max(6, matW) : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#F0F2F5] pt-3">
            <Link href="/kurikulum/materi" className="no-underline">
              <Button size="sm" variant="neutral">
                Materi &amp; Topik
              </Button>
            </Link>
            <Link href="/kurikulum/quiz" className="no-underline">
              <Button size="sm" variant="neutral">
                Quiz &amp; Game
              </Button>
            </Link>
            <Link href="/kurikulum/practice" className="no-underline">
              <Button size="sm" variant="neutral">
                Practice &amp; Hint (SMA)
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      {/* ROW 3: Ringkasan Gamifikasi & Pengguna + Top 5 Leaderboard Siswa */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Gamifikasi & Pengguna Breakdown */}
        <Card padding={20} className="space-y-4 border-[#E8E8E8] bg-white lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-encode text-sm font-bold text-[#11181C]">
                Ringkasan Gamifikasi{isAdmin ? " & Pengguna" : ""}
              </h2>
              <p className="text-[11px] text-[#606876]">
                Status aktif Side Quest Mini-Game, Misi Belajar, dan Katalog Badge.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {[
              {
                label: "Side Quest Mini-Game",
                href: "/gamifikasi/side-quest",
                count: sideQuestList.length,
                detail: `${activeSideQuests} aktif • ${sideQuestList.length - activeSideQuests} nonaktif`,
                color: "bg-[#2370AF]",
              },
              {
                label: "Misi Belajar Otomatis",
                href: "/gamifikasi/misi",
                count: misiList.length,
                detail: `${activeMisi} aktif • ${misiList.length - activeMisi} nonaktif`,
                color: "bg-[#008559]",
              },
              {
                label: "Katalog Badge",
                href: "/gamifikasi/badge",
                count: badges.length,
                detail: `${rewardBadgesCount} hadiah misi • ${autoBadgesCount} event otomatis`,
                color: "bg-[#D97706]",
              },
            ].map((row) => {
              const widthPct = Math.round((row.count / maxGamificationItem) * 100);
              return (
                <Link
                  key={row.label}
                  href={row.href}
                  className="block rounded-xl border border-[#ECEEF2] bg-[#FAFBFC] p-3 no-underline transition-colors hover:border-[#2370AF]/50"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#11181C]">{row.label}</span>
                    <span className="font-bold tabular-nums text-[#11181C]">{row.count}</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E8ECF2]">
                    <div
                      className={`h-full rounded-full ${row.color} transition-all`}
                      style={{ width: `${row.count > 0 ? Math.max(8, widthPct) : 0}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#606876]">{row.detail}</p>
                </Link>
              );
            })}
          </div>

          {isAdmin && users.length > 0 && (
            <div className="space-y-2 border-t border-[#F0F2F5] pt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#11181C]">Komposisi Role Pengguna</span>
                <Link
                  href="/users"
                  className="text-[11px] font-semibold text-[#2370AF] no-underline hover:underline"
                >
                  Kelola Pengguna →
                </Link>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
                <div
                  className="h-full bg-[#2370AF]"
                  style={{ width: `${(userRoleCounts.student / users.length) * 100}%` }}
                  title={`Siswa: ${userRoleCounts.student}`}
                />
                <div
                  className="h-full bg-[#008559]"
                  style={{ width: `${(userRoleCounts.teacher / users.length) * 100}%` }}
                  title={`Guru: ${userRoleCounts.teacher}`}
                />
                <div
                  className="h-full bg-[#F5A524]"
                  style={{ width: `${(userRoleCounts.developer / users.length) * 100}%` }}
                  title={`Developer: ${userRoleCounts.developer}`}
                />
                <div
                  className="h-full bg-[#6366F1]"
                  style={{ width: `${(userRoleCounts.admin / users.length) * 100}%` }}
                  title={`Admin: ${userRoleCounts.admin}`}
                />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#606876]">
                <span>Siswa: <strong className="text-[#11181C]">{userRoleCounts.student}</strong></span>
                <span>Guru: <strong className="text-[#11181C]">{userRoleCounts.teacher}</strong></span>
                <span>Dev: <strong className="text-[#11181C]">{userRoleCounts.developer}</strong></span>
                <span>Admin: <strong className="text-[#11181C]">{userRoleCounts.admin}</strong></span>
              </div>
            </div>
          )}
        </Card>

        {/* Top 5 Peringkat Siswa (Bar Chart EXP) */}
        <Card padding={20} className="flex flex-col justify-between gap-4 border-[#E8E8E8] bg-white lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-encode text-sm font-bold text-[#11181C]">
                Top 5 Peringkat Siswa (EXP Live)
              </h2>
              <p className="text-[11px] text-[#606876]">
                Akumulasi EXP siswa aktif dari Leaderboard LMS Kabiru.
              </p>
            </div>
            <Badge color="primary-outline" size="sm">
              {leaderboardTotal} Siswa Ber-EXP
            </Badge>
          </div>

          {leaderboard.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#DCE2EA] bg-[#FAFBFC] py-10 text-center">
              <Trophy size={22} className="text-[#94A3B8]" />
              <p className="mt-2 text-xs font-semibold text-[#11181C]">
                Belum ada data EXP di Leaderboard
              </p>
              <p className="mt-0.5 max-w-xs text-[11px] text-[#606876]">
                Data akan muncul otomatis saat siswa menyelesaikan materi, Quiz, Practice, atau Side Quest.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {leaderboard.map((entry, idx) => {
                const expVal = Number(entry.totalExp) || 0;
                const pct = Math.max(10, Math.round((expVal / maxLeaderboardExp) * 100));
                const barColor =
                  idx === 0
                    ? "bg-[#F5A524]"
                    : idx === 1
                      ? "bg-[#2370AF]"
                      : idx === 2
                        ? "bg-[#008559]"
                        : "bg-[#94A3B8]";

                return (
                  <div key={entry.userId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={[
                            "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                            idx === 0
                              ? "bg-[#FEF3C7] text-[#B45309]"
                              : "bg-[#F0F4F8] text-[#475569]",
                          ].join(" ")}
                        >
                          #{entry.position}
                        </span>
                        <span className="truncate font-semibold text-[#11181C]">
                          {entry.fullName?.trim() || "Siswa Kabiru"}
                        </span>
                      </div>
                      <span className="shrink-0 font-bold tabular-nums text-[#2370AF]">
                        {expVal.toLocaleString("id-ID")} EXP
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
                      <div
                        className={`h-full rounded-full ${barColor} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[#F0F2F5] pt-3 text-[11px] text-[#606876]">
            <span>Peringkat diperbarui real-time dari progress-service</span>
            <Link
              href="/gamifikasi/misi"
              className="font-semibold text-[#2370AF] no-underline hover:underline"
            >
              Atur Misi EXP →
            </Link>
          </div>
        </Card>
      </div>

      {/* ROW 4: Tabel Ringkas Modul Game Terbaru */}
      <Card padding={0} className="overflow-hidden border-[#E8E8E8] bg-white">
        <div className="flex items-center justify-between border-b border-[#F0F1F3] px-5 py-3.5">
          <div>
            <h2 className="font-encode text-sm font-bold text-[#11181C]">Modul Game Terbaru</h2>
            <p className="text-[11px] text-[#606876]">
              Akses cepat ke Game Studio untuk mengedit atau menautkan modul ke Quiz &amp; Side Quest.
            </p>
          </div>
          <Link
            href="/modules"
            className="text-xs font-semibold text-[#2370AF] no-underline hover:underline"
          >
            Lihat Semua ({modules.length}) →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#F0F1F3] bg-[#FAFBFC] text-[11px] font-semibold uppercase tracking-wide text-[#606876]">
                <th className="px-5 py-2.5">Nama Modul</th>
                <th className="px-4 py-2.5">Jalur</th>
                <th className="px-4 py-2.5">Versi Terbaru</th>
                <th className="px-5 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1F3]">
              {modules.slice(0, 5).map((mod) => (
                <tr key={mod.id} className="transition-colors hover:bg-[#FAFCFF]">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-[#11181C]">{mod.name}</div>
                    <div className="line-clamp-1 text-[11px] text-[#606876]">
                      {mod.description || "Tanpa deskripsi"}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Badge
                      color={mod.source === "custom" ? "accent-outline" : "primary-outline"}
                      size="sm"
                    >
                      {mod.source === "custom"
                        ? "Custom IDE"
                        : mod.templateName ?? mod.templateId ?? "Template"}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Badge
                      color={mod.latestVersionStatus === "published" ? "success" : "warning"}
                      size="sm"
                    >
                      v{mod.latestVersion ?? "1.0.0"} ({mod.latestVersionStatus ?? "draft"})
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link href={`/modules/${mod.id}`} className="no-underline">
                        <Button size="sm" variant="neutral">
                          Detail
                        </Button>
                      </Link>
                      {(mod.latestVersionId ?? mod.publishedVersionId) && (
                        <Link
                          href={`/modules/studio/${mod.latestVersionId ?? mod.publishedVersionId}`}
                          className="no-underline"
                        >
                          <Button size="sm" variant="primary" rightIcon={<ArrowRight size={13} />}>
                            Studio
                          </Button>
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
