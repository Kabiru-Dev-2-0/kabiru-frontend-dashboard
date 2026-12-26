"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { MissionEditorWorkspace } from "@/components/kurikulum/MissionEditorWorkspace";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { ChallengeCatalogItemDto } from "@/types/learning";

export default function EditMisiBelajarPage() {
  const params = useParams<{ challengeId: string }>();
  const challengeId = params?.challengeId;

  const [challenge, setChallenge] = React.useState<ChallengeCatalogItemDto | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!challengeId) return;
    let active = true;
    apiFetch<ChallengeCatalogItemDto>(`/api/learning/challenges/${challengeId}`)
      .then((res) => {
        if (!active) return;
        if (res.data) {
          setChallenge(res.data);
        } else {
          setError("Data Misi Belajar tidak ditemukan.");
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiClientError ? err.message : "Gagal memuat detail Misi Belajar.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [challengeId]);

  if (isLoading) {
    return (
      <Card padding={32} className="border-[#E8E8E8] bg-white text-center text-xs text-[#606876]">
        Memuat detail Misi Belajar...
      </Card>
    );
  }

  if (error || !challenge) {
    return (
      <div className="space-y-4">
        <Link
          href="/gamifikasi/misi"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#606876] no-underline hover:text-[#11181C]"
        >
          <ArrowLeft size={14} />
          <span>Kembali ke Misi Belajar</span>
        </Link>
        <Alert
          variant="fail"
          title="Gagal Memuat Misi Belajar"
          description={error ?? "Misi Belajar tidak ditemukan."}
          dismissible={false}
        />
      </div>
    );
  }

  return (
    <MissionEditorWorkspace
      mode="edit"
      lockedMode="auto"
      backHref="/gamifikasi/misi"
      backLabel="Kembali ke Misi Belajar"
      initialChallenge={challenge}
    />
  );
}
