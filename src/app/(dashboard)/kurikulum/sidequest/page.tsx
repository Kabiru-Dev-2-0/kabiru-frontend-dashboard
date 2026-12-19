"use client";

import * as React from "react";
import { Award, Eye, Gamepad2 } from "lucide-react";
import { LevelSegmentedControl } from "@/components/kurikulum/CurriculumFilterBar";
import { SandboxPreviewPlayer } from "@/components/studio/SandboxPreviewPlayer";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import {
  getMockVersionDetail,
  getTemplatePreviewFiles,
  MOCK_BADGES,
  MOCK_CHALLENGES,
} from "@/data/mock-studio";
import { apiFetch } from "@/lib/api-client";
import type { EducationLevelCode } from "@/types/auth";
import type { GamePlayerPayloadDto } from "@/types/game";
import type { BadgeCatalogItemDto, ChallengeCatalogItemDto } from "@/types/learning";

export default function KurikulumSideQuestPage() {
  const [selectedLevel, setSelectedLevel] = React.useState<EducationLevelCode>("SMA");
  const [challenges, setChallenges] = React.useState<ChallengeCatalogItemDto[]>(MOCK_CHALLENGES);
  const [badges, setBadges] = React.useState<BadgeCatalogItemDto[]>(MOCK_BADGES);

  const [previewVersionId, setPreviewVersionId] = React.useState<string | null>(null);
  const [livePlayerPayload, setLivePlayerPayload] = React.useState<GamePlayerPayloadDto | null>(null);

  React.useEffect(() => {
    let active = true;
    apiFetch<BadgeCatalogItemDto[]>("/api/learning/badges")
      .then((res) => {
        if (active && Array.isArray(res.data)) setBadges(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    let active = true;
    apiFetch<ChallengeCatalogItemDto[]>(`/api/learning/challenges?level=${selectedLevel}`)
      .then((res) => {
        if (active && Array.isArray(res.data)) setChallenges(res.data);
      })
      .catch(() => {
        if (!active) return;
        setChallenges(selectedLevel === "SMA" ? MOCK_CHALLENGES : []);
      });
    return () => {
      active = false;
    };
  }, [selectedLevel]);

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
      {/* Header Fokus: Side Quest + Pemilih Jenjang Ringkas */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-encode text-2xl font-bold text-[#11181C]">Side Quest</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Pantau misi gamifikasi harian/topik, target tier Bronze–Gold, serta katalog badge hadiah siswa.
          </p>
        </div>

        <div className="w-52">
          <LevelSegmentedControl value={selectedLevel} onChange={setSelectedLevel} />
        </div>
      </div>

      {/* Daftar Side Quest & Katalog Badge */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {challenges.length === 0 ? (
            <Card padding={32} className="border-[#E8E8E8] bg-white text-center">
              <p className="text-sm font-semibold text-[#11181C]">
                Belum ada Side Quest untuk jenjang {selectedLevel}.
              </p>
              <p className="mt-1 text-xs text-[#606876]">
                Side Quest membantu menjaga motivasi belajar siswa melalui target streak dan bonus EXP.
              </p>
            </Card>
          ) : (
            challenges.map((ch) => (
              <Card key={ch.id} padding={20} className="space-y-4 border-[#E8E8E8] bg-white">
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
                    <Button
                      size="sm"
                      variant="primary-outline"
                      leftIcon={<Eye size={14} />}
                      onClick={() => setPreviewVersionId(ch.gameModuleVersionId)}
                    >
                      Preview Game
                    </Button>
                  )}
                </div>

                {ch.gameModuleVersionId && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#277BC0]/25 bg-[#F4F9FD] px-3 py-2 text-xs text-[#1C5788]">
                    <Gamepad2 size={14} />
                    <span>
                      Terhubung ke Modul Game (Max Skor: <strong>{ch.maxScore ?? 100}</strong>)
                    </span>
                  </div>
                )}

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
            ))
          )}
        </div>

        <div className="space-y-4 lg:col-span-4">
          <Card padding={20} className="border-[#E8E8E8] bg-white">
            <div className="mb-3 flex items-center gap-2">
              <Award size={18} className="text-[#F5A524]" />
              <h3 className="text-base font-bold text-[#11181C]">Katalog Badge</h3>
            </div>
            <p className="mb-4 text-xs text-[#606876]">
              Badge yang otomatis diperoleh siswa saat menyelesaikan target Side Quest.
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
              ((activeLivePayload?.manifest ?? previewDetail?.manifest) as Record<string, unknown> | null)
                ?.custom_result_screen,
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
    </div>
  );
}
