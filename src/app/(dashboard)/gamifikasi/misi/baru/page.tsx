"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { MissionEditorWorkspace } from "@/components/kurikulum/MissionEditorWorkspace";
import type { EducationLevelCode } from "@/types/auth";

function BuatMisiBelajarContent() {
  const searchParams = useSearchParams();
  const rawLevel = (searchParams.get("level") ?? "SMA").toUpperCase();
  const defaultLevel: EducationLevelCode | "" =
    rawLevel === "SD" || rawLevel === "SMP" || rawLevel === "SMA" ? rawLevel : "SMA";
  const defaultBadgeId = searchParams.get("attachBadge") ?? "";

  return (
    <MissionEditorWorkspace
      mode="create"
      lockedMode="auto"
      backHref="/gamifikasi/misi"
      backLabel="Kembali ke Misi Belajar"
      defaultLevel={defaultLevel}
      defaultMissionMode="auto"
      defaultBadgeId={defaultBadgeId}
    />
  );
}

export default function BuatMisiBelajarPage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-[#E8E8E8] bg-white p-8 text-center text-xs text-[#606876]">
          Memuat editor Misi Belajar...
        </div>
      }
    >
      <BuatMisiBelajarContent />
    </React.Suspense>
  );
}
