"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { BadgeCatalogWorkspace } from "@/components/gamifikasi/BadgeCatalogWorkspace";

function BadgeCatalogContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? "";
  return <BadgeCatalogWorkspace initialQuery={q} />;
}

export default function GamifikasiBadgePage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-[#E8E8E8] bg-white p-8 text-center text-xs text-[#606876]">
          Memuat Katalog Badge...
        </div>
      }
    >
      <BadgeCatalogContent />
    </React.Suspense>
  );
}
