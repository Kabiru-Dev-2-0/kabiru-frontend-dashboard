"use client";

import * as React from "react";
import {
  ArrowRight,
  Award,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Terminal,
  TriangleAlert,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { apiFetch } from "@/lib/api-client";
import {
  buildSandboxSrcdoc,
  createGameBridge,
  type BridgeEventLog,
  type CompleteMessagePayload,
  type VirtualStudioFile,
} from "@/lib/game-bridge";
import type { GameSubmissionResultDto } from "@/types/game";

export interface SandboxPreviewPlayerProps {
  title?: string;
  versionKey?: string;
  mode?: "preview" | "student-play";
  testId?: string;
  challengeId?: string;
  customResultScreen?: boolean;
  html: string;
  css?: string;
  js?: string;
  files?: VirtualStudioFile[];
  config: Record<string, unknown>;
  maxScore: number;
  baseStorageUrl?: string;
  height?: number;
  showEventLog?: boolean;
  onNavigateNextMaterial?: () => void;
  onSubmissionResult?: (result: GameSubmissionResultDto) => void;
  onFullscreenChange?: (fullscreen: boolean) => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

function computeBundleSignature(html: string, css: string, js: string, files?: VirtualStudioFile[]): string {
  if (Array.isArray(files) && files.length > 0) {
    return files.map((f) => `${f.relativePath}:${f.isEntrypoint ? 1 : 0}:${f.content}`).join("|~|");
  }
  return `${html}|~|${css}|~|${js}`;
}

function generateSessionNonce(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `kabiru-nonce-${crypto.randomUUID()}`;
  }
  return `kabiru-nonce-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const emptySubscribe = () => () => {};

function SandboxPreviewPlayerInner({
  title = "Live Iframe Sandbox Preview",
  mode = "preview",
  testId,
  challengeId,
  customResultScreen = false,
  html,
  css = "",
  js = "",
  files,
  config,
  maxScore = 100,
  baseStorageUrl,
  height = 410,
  showEventLog = true,
  onNavigateNextMaterial,
  onSubmissionResult,
  onFullscreenChange,
}: SandboxPreviewPlayerProps) {
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const configRef = React.useRef<Record<string, unknown>>(config);
  const maxScoreRef = React.useRef<number>(maxScore);
  const latestSubmittedScoreRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    configRef.current = config;
    maxScoreRef.current = maxScore;
  }, [config, maxScore]);

  // Nonce hanya aktif di client (SSR-safe via useSyncExternalStore tanpa setState di dalam effect)
  const isClient = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [clientNonce, setClientNonce] = React.useState<string>(() => generateSessionNonce());
  const sessionNonce = isClient ? clientNonce : null;

  // Snapshot kode yang saat ini sedang terpasang di srcdoc (agar ketikan di Monaco atau geser warna tidak me-remount iframe)
  const [committedBundle, setCommittedBundle] = React.useState(() => ({
    html,
    css,
    js,
    files,
    initialConfig: config,
    initialMaxScore: maxScore,
    signature: computeBundleSignature(html, css, js, files),
  }));

  const liveCodeSignature = React.useMemo(
    () => computeBundleSignature(html, css, js, files),
    [html, css, js, files],
  );
  const hasPendingCodeChanges = liveCodeSignature !== committedBundle.signature;

  const [isReady, setIsReady] = React.useState(false);
  const [isCompleted, setIsCompleted] = React.useState(false);
  const [currentScore, setCurrentScore] = React.useState<number | null>(null);
  const [lastResult, setLastResult] = React.useState<GameSubmissionResultDto | null>(null);
  const [isResultModalOpen, setIsResultModalOpen] = React.useState(false);
  const [runtimeError, setRuntimeError] = React.useState<string | null>(null);
  const [logs, setLogs] = React.useState<BridgeEventLog[]>([]);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [showLogInFullscreen, setShowLogInFullscreen] = React.useState(true);

  const rebuildSrcdocPreview = React.useCallback(() => {
    latestSubmittedScoreRef.current = null;
    setIsReady(false);
    setIsCompleted(false);
    setCurrentScore(null);
    setRuntimeError(null);
    setLogs([]);
    setLastResult(null);
    setIsResultModalOpen(false);
    setCommittedBundle({
      html,
      css,
      js,
      files,
      initialConfig: configRef.current,
      initialMaxScore: maxScoreRef.current,
      signature: computeBundleSignature(html, css, js, files),
    });
    setClientNonce(generateSessionNonce());
  }, [html, css, js, files]);

  React.useEffect(() => {
    onFullscreenChange?.(isFullscreen);
    return () => {
      if (isFullscreen) onFullscreenChange?.(false);
    };
  }, [isFullscreen, onFullscreenChange]);

  React.useEffect(() => {
    if (!isFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  React.useEffect(() => {
    if (!isFullscreen && !isResultModalOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isResultModalOpen) {
        setIsResultModalOpen(false);
        return;
      }
      if (isFullscreen) {
        setIsFullscreen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullscreen, isResultModalOpen]);

  // srcdoc HANYA dihitung ulang saat committedBundle / sessionNonce berubah (BUKAN saat config berubah!)
  const srcdoc = React.useMemo(() => {
    if (!sessionNonce) return null;
    return buildSandboxSrcdoc({
      html: committedBundle.html,
      css: committedBundle.css,
      js: committedBundle.js,
      files: committedBundle.files,
      config: committedBundle.initialConfig,
      maxScore: committedBundle.initialMaxScore,
      nonce: sessionNonce,
      baseStorageUrl,
    });
  }, [committedBundle, sessionNonce, baseStorageUrl]);

  // Kirim kabiru:config_update secara instan tanpa reload iframe saat warna/aset/soal berubah
  React.useEffect(() => {
    if (!isReady || !sessionNonce) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;

    const updatePayload = {
      type: "kabiru:config_update",
      nonce: sessionNonce,
      config,
      maxScore,
    };

    win.postMessage(updatePayload, "*");
    setLogs((prev) =>
      [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString("id-ID", { hour12: false }),
          direction: "host->iframe" as const,
          type: "kabiru:config_update",
          summary: `Live config update dikirim tanpa reload (maxScore: ${maxScore})`,
          payload: updatePayload,
        },
        ...prev,
      ].slice(0, 30),
    );
  }, [config, maxScore, isReady, sessionNonce]);

  const handleCompleteFromIframe = React.useCallback(
    async (msg: CompleteMessagePayload, replyResult: (result: GameSubmissionResultDto) => void) => {
      const limitScore = maxScoreRef.current > 0 ? maxScoreRef.current : 100;
      const rawMax = msg.rawMax && msg.rawMax > 0 ? msg.rawMax : limitScore;
      const rawScore = clamp(msg.rawScore ?? msg.score ?? latestSubmittedScoreRef.current ?? 0, 0, rawMax);
      const simulatedFinalScore = Number(((rawScore / rawMax) * limitScore).toFixed(2));
      const simulatedPassed = (rawScore / rawMax) * 100 >= 70;

      // 1. Mode Preview (teacher-preview / dev-preview): JANGAN panggil endpoint submit server
      if (mode === "preview" || (!testId && !challengeId)) {
        const previewResult: GameSubmissionResultDto = {
          finalScore: simulatedFinalScore,
          rawScore,
          rawMax,
          unit: msg.unit ?? null,
          passed: simulatedPassed,
          expEarned: 0,
          leveledUp: false,
          isPreview: true,
        };

        setCurrentScore(simulatedFinalScore);
        setIsCompleted(true);
        setLastResult(previewResult);
        replyResult(previewResult);
        onSubmissionResult?.(previewResult);

        if (!customResultScreen) {
          setIsResultModalOpen(true);
        }
        return;
      }

      // 2. Mode Siswa (student-play):
      //    - Jika challengeId ada (Side Quest / Event Game) -> POST /api/learning/challenges/:challengeId/submit
      //    - Jika testId ada (Quiz Materi) -> POST /api/progress/submissions
      try {
        const normalized100 = Number(((rawScore / rawMax) * 100).toFixed(2));
        const res = challengeId && !testId
          ? await apiFetch<GameSubmissionResultDto>(`/api/learning/challenges/${challengeId}/submit`, {
              method: "POST",
              body: {
                score: simulatedFinalScore,
                rawScore,
                rawMax,
                ...(msg.unit ? { unit: msg.unit } : {}),
                durationSeconds: Math.max(0, Math.round(msg.durationSeconds ?? 0)),
                hintsUsed: msg.hintsUsed ?? 0,
                answers: msg.answers ?? {},
              },
            })
          : await apiFetch<GameSubmissionResultDto>("/api/progress/submissions", {
              method: "POST",
              body: {
                testId,
                score: normalized100,
                rawScore,
                rawMax,
                ...(msg.unit ? { unit: msg.unit } : {}),
                durationSeconds: Math.max(0, Math.round(msg.durationSeconds ?? 0)),
                hintsUsed: msg.hintsUsed ?? 0,
                answers: msg.answers ?? {},
              },
            });

        const officialResult: GameSubmissionResultDto = res.data ?? {
          finalScore: normalized100,
          rawScore,
          rawMax,
          unit: msg.unit ?? null,
          passed: simulatedPassed,
          expEarned: 0,
          leveledUp: false,
          isPreview: false,
        };

        setCurrentScore(officialResult.finalScore);
        setIsCompleted(true);
        setLastResult(officialResult);
        replyResult(officialResult);
        onSubmissionResult?.(officialResult);

        if (!customResultScreen) {
          setIsResultModalOpen(true);
        }
      } catch (err) {
        setRuntimeError(err instanceof Error ? err.message : "Gagal menyimpan skor ke server.");
        const fallbackResult: GameSubmissionResultDto = {
          finalScore: simulatedFinalScore,
          rawScore,
          rawMax,
          unit: msg.unit ?? null,
          passed: simulatedPassed,
          expEarned: 0,
          leveledUp: false,
          isPreview: true,
        };
        replyResult(fallbackResult);
      }
    },
    [mode, testId, challengeId, customResultScreen, onSubmissionResult],
  );

  React.useEffect(() => {
    if (!sessionNonce) return;

    latestSubmittedScoreRef.current = null;

    const cleanup = createGameBridge({
      getFrameWindow: () => iframeRef.current?.contentWindow ?? null,
      nonce: sessionNonce,
      getMaxScore: () => maxScoreRef.current,
      getConfig: () => configRef.current,
      onReady: () => setIsReady(true),
      onScore: (clamped) => {
        latestSubmittedScoreRef.current = clamped;
        setCurrentScore(clamped);
      },
      onComplete: handleCompleteFromIframe,
      onError: (msg) => setRuntimeError(msg),
      onEventLog: (entry) => {
        setLogs((prev) => [entry, ...prev].slice(0, 30));
      },
    });

    return cleanup;
  }, [sessionNonce, handleCompleteFromIframe]);

  const scorePercent = currentScore !== null && maxScore > 0 ? Math.round((currentScore / maxScore) * 100) : 0;

  // Render barisan bintang jika unit === 'stars' (dibatasi visual maks 15 ikon bintang agar rapi)
  const renderStarRating = (result: GameSubmissionResultDto) => {
    if (result.unit !== "stars" || result.rawMax <= 0) return null;
    const visualTotal = Math.min(result.rawMax, 15);
    const filledCount = Math.round((result.rawScore / result.rawMax) * visualTotal);

    return (
      <div className="flex flex-col items-center gap-1.5 rounded-xl border border-[#F5A524]/30 bg-[#FFF7E6] px-4 py-3">
        <div className="flex flex-wrap items-center justify-center gap-1">
          {Array.from({ length: visualTotal }).map((_, idx) => (
            <Star
              key={idx}
              size={20}
              className={idx < filledCount ? "fill-[#F5A524] text-[#F5A524]" : "text-[#D1D3D8]"}
            />
          ))}
        </div>
        <span className="text-xs font-bold text-[#7D5700]">
          Perolehan Bintang: {result.rawScore} / {result.rawMax} Bintang
        </span>
      </div>
    );
  };

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-[120] flex flex-col gap-4 overflow-y-auto bg-[#11181C]/85 p-6 backdrop-blur-xs"
          : "flex flex-col gap-4"
      }
    >
      <Card
        padding={16}
        className={
          isFullscreen
            ? "mx-auto flex w-full max-w-[1440px] flex-1 flex-col border-[#E8E8E8] bg-white shadow-2xl"
            : "border-[#E8E8E8] bg-white"
        }
      >
        {/* Header Bar Sandbox */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E8E8] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck size={18} className="text-[#277BC0]" aria-hidden="true" />
            <span className="text-sm font-bold text-[#11181C]">{title}</span>
            <Badge color={isReady ? "success-outline" : "warning-outline"} size="sm">
              {isReady ? "Bridge Ready" : "Booting..."}
            </Badge>
            {mode === "student-play" ? (
              <Badge color="primary" size="sm">
                Mode Siswa
              </Badge>
            ) : (
              <Badge color="primary-outline" size="sm">
                Mode Preview
              </Badge>
            )}
            {isCompleted && (
              <Badge color="success" size="sm">
                Selesai
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={hasPendingCodeChanges ? "warning" : "primary-outline"}
              onClick={rebuildSrcdocPreview}
              leftIcon={<RefreshCw size={14} />}
              title="Rebuild srcdoc setelah mengubah kode HTML/CSS/JS di Monaco Editor"
            >
              {hasPendingCodeChanges ? "Muat Ulang Preview (Kode Berubah)" : "Muat Ulang Preview"}
            </Button>
            {isFullscreen && showEventLog && (
              <Button
                variant="primary-outline"
                onClick={() => setShowLogInFullscreen((prev) => !prev)}
                leftIcon={<Terminal size={14} />}
              >
                {showLogInFullscreen ? "Sembunyikan Log" : "Tampilkan Log"}
              </Button>
            )}
            <Button
              variant={isFullscreen ? "warning" : "primary"}
              onClick={() => setIsFullscreen((prev) => !prev)}
              leftIcon={isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              title={isFullscreen ? "Perkecil Sandbox (Esc)" : "Perbesar Sandbox Fullscreen"}
            >
              {isFullscreen ? "Perkecil (Esc)" : "Fullscreen"}
            </Button>
          </div>
        </div>

        {/* Score & Security Meta Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E8E8E8] bg-[#FAFCFF] px-3.5 py-2.5">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#3A3F48]">
              Skor Akhir:{" "}
              <strong className="text-[#277BC0]">
                {currentScore !== null ? `${currentScore} / ${maxScore}` : `— / ${maxScore}`}
              </strong>
            </span>
            <ProgressBar
              size="md"
              variant={isCompleted ? "success" : "primary"}
              value={scorePercent}
              width={120}
              showPercentage={false}
              showDetail={false}
            />
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#606876]">
            <code>sandbox=&quot;allow-scripts&quot;</code>
            <span>•</span>
            <code>{customResultScreen ? "Custom Result UI" : "LMS Result Modal"}</code>
          </div>
        </div>

        {runtimeError && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-[#B21F26] bg-[#FFEAEB] px-3 py-2 text-xs font-semibold text-[#B21F26]">
            <TriangleAlert size={15} className="shrink-0" />
            <span>Runtime Error: {runtimeError}</span>
          </div>
        )}

        {/* Iframe Container (Tetap sandbox="allow-scripts" tanpa allow-same-origin) */}
        <div
          className={
            isFullscreen
              ? "relative flex-1 overflow-hidden rounded-xl border-2 border-[#D1D3D8] bg-[#FAFCFF]"
              : "relative overflow-hidden rounded-xl border-2 border-[#D1D3D8] bg-[#FAFCFF]"
          }
        >
          {sessionNonce && srcdoc !== null ? (
            <iframe
              ref={iframeRef}
              key={sessionNonce}
              title={title}
              sandbox="allow-scripts"
              srcDoc={srcdoc}
              style={{
                height: isFullscreen
                  ? showLogInFullscreen && showEventLog
                    ? "calc(100vh - 360px)"
                    : "calc(100vh - 195px)"
                  : height,
              }}
              className="block w-full border-0 bg-white"
            />
          ) : (
            <div
              style={{
                height: isFullscreen
                  ? showLogInFullscreen && showEventLog
                    ? "calc(100vh - 360px)"
                    : "calc(100vh - 195px)"
                  : height,
              }}
              className="flex w-full items-center justify-center bg-white text-xs text-[#606876]"
            >
              Menyiapkan sandbox preview…
            </div>
          )}

          {/* Scoped Result Overlay: terkunci di dalam window preview agar tidak keluar ke halaman Studio / ketembus Minimap */}
          {isResultModalOpen && lastResult && !customResultScreen && (
            <div
              className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-[#11181C]/60 p-3 backdrop-blur-[2px]"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setIsResultModalOpen(false);
                }
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={lastResult.passed ? "Tantangan Berhasil Diselesaikan!" : "Hasil Penyelesaian Permainan"}
                className="relative my-auto w-full max-w-[380px] rounded-2xl border border-[#E8E8E8] bg-white p-4 shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-base font-bold text-[#11181C]">
                      {lastResult.passed ? "Tantangan Berhasil Diselesaikan!" : "Hasil Penyelesaian Permainan"}
                    </h4>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#606876]">
                      {lastResult.isPreview
                        ? "Simulasi hasil pada Mode Preview Studio (tidak disimpan ke riwayat nilai siswa)."
                        : "Skor dan perolehan EXP telah disinkronkan ke server Kabiru."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsResultModalOpen(false)}
                    aria-label="Tutup hasil permainan"
                    className="shrink-0 rounded-lg p-1 text-[#606876] transition-colors hover:bg-[#F0F1F3] hover:text-[#11181C]"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {/* Kartu Skor Utama */}
                  <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-3.5 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <Badge color={lastResult.passed ? "success" : "warning"} size="sm">
                        {lastResult.passed ? "LULUS KKM (>= 70%)" : "BELUM LULUS KKM"}
                      </Badge>
                      {lastResult.isPreview && (
                        <Badge color="primary-outline" size="sm">
                          Simulasi Preview
                        </Badge>
                      )}
                    </div>

                    <div className="mt-0.5 text-3xl font-extrabold text-[#11181C]">
                      {lastResult.finalScore}
                      <span className="text-base font-semibold text-[#606876]"> / {maxScore}</span>
                    </div>

                    {lastResult.unit && lastResult.unit !== "stars" && (
                      <p className="text-xs text-[#606876]">
                        Skor Mentah: <strong>{lastResult.rawScore}</strong> dari <strong>{lastResult.rawMax}</strong> (
                        {lastResult.unit})
                      </p>
                    )}
                  </div>

                  {/* Visualisasi Bintang jika unit === 'stars' */}
                  {renderStarRating(lastResult)}

                  {/* Informasi Perolehan EXP & Level Up */}
                  <div className="flex items-center justify-between rounded-xl border border-[#008559]/30 bg-[#E6F8F2] px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <Sparkles size={15} className="text-[#008559]" />
                      <span className="text-xs font-semibold text-[#11181C]">Perolehan Gamifikasi EXP</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-[#008559]">+{lastResult.expEarned} EXP</span>
                      {lastResult.leveledUp && (
                        <Badge color="warning" size="sm">
                          <Award size={12} className="mr-1 inline" />
                          LEVEL UP!
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2">
                  <Button variant="primary-outline" onClick={() => setIsResultModalOpen(false)}>
                    Tutup
                  </Button>
                  <Button
                    variant="primary"
                    onClick={
                      onNavigateNextMaterial
                        ? () => {
                            setIsResultModalOpen(false);
                            onNavigateNextMaterial();
                          }
                        : () => {
                            setIsResultModalOpen(false);
                            rebuildSrcdocPreview();
                          }
                    }
                  >
                    {onNavigateNextMaterial ? "Lanjut ke Materi Berikutnya" : "Mainkan Ulang"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navigasi Luar Iframe khusus saat custom_result_screen === true (Anti Dobel Pop-Up) */}
        {isCompleted && customResultScreen && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#008559]/30 bg-[#E6F8F2] px-4 py-2.5">
            <span className="text-xs font-semibold text-[#008559]">
              Permainan selesai (Skor: {lastResult?.finalScore ?? currentScore ?? 0}). Layar hasil ditampilkan langsung di dalam game.
            </span>
            <div className="flex items-center gap-2">
              <Button variant="primary-outline" leftIcon={<RotateCcw size={14} />} onClick={rebuildSrcdocPreview}>
                Ulangi
              </Button>
              {onNavigateNextMaterial && (
                <Button variant="success" rightIcon={<ArrowRight size={14} />} onClick={onNavigateNextMaterial}>
                  Lanjut ke Materi Berikutnya
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Event Console Log */}
      {showEventLog && (!isFullscreen || showLogInFullscreen) && (
        <Card
          padding={16}
          className={
            isFullscreen
              ? "mx-auto w-full max-w-[1440px] border-[#E8E8E8] bg-white shadow-xl"
              : "border-[#E8E8E8] bg-white"
          }
        >
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-[#11181C]">
              <Terminal size={15} className="text-[#277BC0]" />
              <span>Log Event Bridge (postMessage + Nonce Validator)</span>
            </div>
            <span className="text-[11px] text-[#606876]">{logs.length} event tercatat</span>
          </div>

          {logs.length === 0 ? (
            <p className="rounded-lg bg-[#F0F1F3]/60 px-3 py-4 text-center text-xs text-[#606876]">
              Belum ada pesan postMessage dari iframe. Mainkan game di atas untuk menguji event{" "}
              <code>kabiru:complete</code> dan balasan <code>kabiru:result</code>.
            </p>
          ) : (
            <div className="max-h-[160px] space-y-1.5 overflow-y-auto rounded-lg border border-[#E8E8E8] bg-[#11181C] p-3 font-mono text-[11px] text-[#E6F8F2]">
              {logs.map((item) => (
                <div key={item.id} className="flex items-start gap-2 border-b border-white/10 pb-1 last:border-b-0">
                  <span className="shrink-0 text-[#888E9B]">[{item.timestamp}]</span>
                  <span
                    className={
                      item.direction === "iframe->host"
                        ? "shrink-0 font-bold text-[#00BC7D]"
                        : "shrink-0 font-bold text-[#6ADCFC]"
                    }
                  >
                    {item.direction === "iframe->host" ? "← IFRAME" : "→ HOST"}
                  </span>
                  <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#FFCC00]">
                    {item.type}
                  </span>
                  <span className="text-white/90">{item.summary}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export function SandboxPreviewPlayer(props: SandboxPreviewPlayerProps) {
  return <SandboxPreviewPlayerInner key={props.versionKey ?? "default"} {...props} />;
}
