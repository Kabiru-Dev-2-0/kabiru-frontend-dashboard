"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { ChallengeListWorkspace } from "@/components/gamifikasi/ChallengeListWorkspace";

function SideQuestContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? "";
  return <ChallengeListWorkspace kind="side-quest" initialQuery={q} />;
}

export default function GamifikasiSideQuestPage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-[#E8E8E8] bg-white p-8 text-center text-xs text-[#606876]">
          Memuat Side Quest Game...
        </div>
      }
    >
      <SideQuestContent />
    </React.Suspense>
  );
}
