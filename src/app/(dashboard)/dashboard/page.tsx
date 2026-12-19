"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Code2,
  Gamepad2,
  Layers,
  Plus,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  MOCK_CHALLENGES,
  MOCK_GAME_MODULES,
  MOCK_GAME_TEMPLATES,
  MOCK_QUIZZES,
} from "@/data/mock-studio";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api-client";
import type { GameModuleListItemDto, GameTemplateListItemDto } from "@/types/game";
import type { ChallengeCatalogItemDto } from "@/types/learning";

export default function DashboardPage() {
  const { user } = useAuth();
  const [templates, setTemplates] = React.useState<GameTemplateListItemDto[]>(MOCK_GAME_TEMPLATES);
  const [modules, setModules] = React.useState<GameModuleListItemDto[]>(MOCK_GAME_MODULES);
  const [challenges, setChallenges] = React.useState<ChallengeCatalogItemDto[]>(MOCK_CHALLENGES);
  const [isUsingFallback, setIsUsingFallback] = React.useState(false);

  React.useEffect(() => {
    let active = true;

    async function loadDashboardSummary() {
      try {
        const [tplRes, modRes, chRes] = await Promise.all([
          apiFetch<GameTemplateListItemDto[]>("/api/game/templates"),
          apiFetch<GameModuleListItemDto[]>("/api/game/modules?page=1&limit=10"),
          apiFetch<ChallengeCatalogItemDto[]>("/api/learning/challenges?level=SMA"),
        ]);

        if (!active) return;
        if (Array.isArray(tplRes.data) && tplRes.data.length > 0) setTemplates(tplRes.data);
        if (Array.isArray(modRes.data)) setModules(modRes.data);
        if (Array.isArray(chRes.data)) setChallenges(chRes.data);
        setIsUsingFallback(false);
      } catch {
        if (!active) return;
        setIsUsingFallback(true);
      }
    }

    loadDashboardSummary();
    return () => {
      active = false;
    };
  }, []);

  const publishedModulesCount = modules.filter((m) => m.latestVersionStatus === "published").length;
  const draftModulesCount = modules.filter((m) => m.latestVersionStatus === "draft").length;

  return (
    <div className="space-y-8">
      {/* Header Selamat Datang */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <Badge color="primary-outline" size="sm">
              Kabiru Game Studio &amp; Kurikulum
            </Badge>
            {isUsingFallback && (
              <Badge color="warning-outline" size="sm">
                Data Pratinjau Seed Lokal
              </Badge>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#11181C]">
            Selamat datang, {user?.fullName ?? "Pengajar"}
          </h1>
          <p className="mt-1 text-xs text-[#606876]">
            Kelola modul mini-game interaktif, tautkan ke Quiz &amp; Practice Studi Kasus SMA, serta pantau Side Quest gamifikasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/templates" className="no-underline">
            <Button variant="primary-outline" leftIcon={<Layers size={16} />}>
              Katalog {templates.length} Template
            </Button>
          </Link>
          <Link href="/modules" className="no-underline">
            <Button variant="primary" leftIcon={<Plus size={16} />}>
              Buat Modul Game
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Kartu Statistik Utama */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding={20} className="border-[#E8E8E8] bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#606876]">Katalog Template</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E9F2F9] text-[#277BC0]">
              <Layers size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#11181C]">{templates.length}</p>
          <p className="mt-1 text-[11px] text-[#606876]">Template JSON Schema siap pakai</p>
        </Card>

        <Card padding={20} className="border-[#E8E8E8] bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#606876]">Total Modul Game</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E6F8F2] text-[#008559]">
              <Gamepad2 size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#11181C]">{modules.length}</p>
          <p className="mt-1 text-[11px] text-[#606876]">
            {publishedModulesCount} Published • {draftModulesCount} Draft
          </p>
        </Card>

        <Card padding={20} className="border-[#E8E8E8] bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#606876]">Quiz &amp; Practice SMA</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFF7E6] text-[#B57E00]">
              <BookOpen size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#11181C]">{MOCK_QUIZZES.length + 1}</p>
          <p className="mt-1 text-[11px] text-[#606876]">Tertaut ke GameModuleVersion &amp; 3-Level Hint</p>
        </Card>

        <Card padding={20} className="border-[#E8E8E8] bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#606876]">Side Quest &amp; Tantangan</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E9F2F9] text-[#3674B5]">
              <Trophy size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#11181C]">{challenges.length}</p>
          <p className="mt-1 text-[11px] text-[#606876]">Tier Bronze, Silver, Gold &amp; Badge</p>
        </Card>
      </div>

      {/* Alur Integrasi End-to-End */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Daftar Modul Game Terbaru */}
        <Card padding={24} className="border-[#E8E8E8] bg-white lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#11181C]">Modul Game Terbaru</h2>
              <p className="text-xs text-[#606876]">
                Modul yang sudah berstatus Published dapat langsung ditautkan ke Quiz Materi atau Side Quest.
              </p>
            </div>
            <Link href="/modules" className="text-xs font-semibold text-[#277BC0] no-underline hover:underline">
              Lihat Semua →
            </Link>
          </div>

          <div className="space-y-3">
            {modules.slice(0, 4).map((mod) => (
              <div
                key={mod.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#11181C]">{mod.name}</span>
                    <Badge color={mod.source === "custom" ? "accent-outline" : "primary-outline"} size="sm">
                      {mod.source === "custom" ? "Custom Code" : `Template: ${mod.templateName ?? mod.templateId}`}
                    </Badge>
                    <Badge color={mod.latestVersionStatus === "published" ? "success" : "warning"} size="sm">
                      v{mod.latestVersion ?? "1.0.0"} ({mod.latestVersionStatus ?? "draft"})
                    </Badge>
                  </div>
                  <p className="text-xs text-[#606876]">{mod.description || "Tanpa deskripsi"}</p>
                </div>

                <div className="flex items-center gap-2">
                  <Link href={`/modules/${mod.id}`} className="no-underline">
                    <Button variant="primary-outline">Detail Versi</Button>
                  </Link>
                  {(mod.latestVersionId ?? mod.publishedVersionId) && (
                    <Link
                      href={`/modules/studio/${mod.latestVersionId ?? mod.publishedVersionId}`}
                      className="no-underline"
                    >
                      <Button variant="primary" rightIcon={<ArrowRight size={14} />}>
                        Buka Studio
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Pintasan Integrasi Quiz, Practice, & Side Quest */}
        <Card padding={24} className="border-[#E8E8E8] bg-white lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#11181C]">Integrasi Soal &amp; Gamifikasi SMA</h2>
            <p className="text-xs text-[#606876]">
              Hubungkan versi modul game ke dalam alur belajar siswa di halaman Kurikulum.
            </p>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-4">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-bold text-[#277BC0]">1. Quiz Interaktif (Iframe Sandbox)</span>
                <Badge color="success-outline" size="sm">
                  Ready
                </Badge>
              </div>
              <p className="mb-3 text-xs text-[#606876]">
                Tautkan <code>gameModuleVersionId</code> yang sudah dipublikasikan ke soal Quiz pada Materi SMA.
              </p>
              <Link href="/kurikulum/quiz" className="no-underline">
                <Button variant="primary-outline" fullWidth rightIcon={<ArrowRight size={14} />}>
                  Kelola Quiz &amp; Game
                </Button>
              </Link>
            </div>

            <div className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-4">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-bold text-[#008559]">2. Practice Studi Kasus &amp; 3-Level Hint</span>
                <Badge color="success-outline" size="sm">
                  Ready
                </Badge>
              </div>
              <p className="mb-3 text-xs text-[#606876]">
                Susun soal pemrograman lengkap dengan Hint Bertingkat (<em>Pseudocode, Cloze Code, Full Code</em>) &amp; Test Cases.
              </p>
              <Link href="/kurikulum/practice" className="no-underline">
                <Button variant="success-outline" fullWidth rightIcon={<Sparkles size={14} />}>
                  Atur Practice &amp; Hint Bertingkat
                </Button>
              </Link>
            </div>

            <div className="rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-4">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-bold text-[#3674B5]">3. Side Quest (Challenges &amp; Badges)</span>
                <Badge color="accent-outline" size="sm">
                  {challenges.length} Quest Aktif
                </Badge>
              </div>
              <p className="mb-3 text-xs text-[#606876]">
                Lihat daftar misi <code>SMA_DAILY_STREAK</code> &amp; <code>SMA_TOPIC_1_COMPLETION</code> beserta hadiah EXP &amp; Badge.
              </p>
              <Link href="/kurikulum/sidequest" className="no-underline">
                <Button variant="accent-outline" fullWidth rightIcon={<Trophy size={14} />}>
                  Buka Katalog Side Quest
                </Button>
              </Link>
            </div>

            <div className="rounded-xl border border-[#277BC0]/30 bg-[#E9F2F9]/60 p-3.5 text-xs text-[#1C5788]">
              <div className="flex items-center gap-1.5 font-bold">
                <Code2 size={15} />
                <span>Game Studio v1.1.0 Aktif</span>
              </div>
              <p className="mt-1">
                Anda dapat membuat game melalui <strong>Mode Template (Customizer + Kode)</strong> maupun{" "}
                <strong>Mode Custom (Monaco Editor)</strong>.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
