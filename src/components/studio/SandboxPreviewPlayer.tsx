"use client";

import * as React from "react";
import {
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  ShieldCheck,
  Terminal,
  TriangleAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  buildSandboxSrcdoc,
  createGameBridge,
  type BridgeEventLog,
  type VirtualStudioFile,
} from "@/lib/game-bridge";

export interface SandboxPreviewPlayerProps {
  title?: string;
  html: string;
  css?: string;
  js?: string;
  files?: VirtualStudioFile[];
  config: Record<string, unknown>;
  maxScore: number;
  baseStorageUrl?: string;
  height?: number;
  showEventLog?: boolean;
}

export function SandboxPreviewPlayer({
  title = "Live Iframe Sandbox Preview",
  html,
  css = "",
  js = "",
  files,
  config,
  maxScore = 100,
  baseStorageUrl,
  height = 410,
  showEventLog = true,
}: SandboxPreviewPlayerProps) {
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const [nonce, setNonce] = React.useState<string>(() => `kabiru-nonce-${Date.now()}`);
  const [isReady, setIsReady] = React.useState(false);
  const [isCompleted, setIsCompleted] = React.useState(false);
  const [currentScore, setCurrentScore] = React.useState<number | null>(null);
  const [runtimeError, setRuntimeError] = React.useState<string | null>(null);
  const [logs, setLogs] = React.useState<BridgeEventLog[]>([]);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [showLogInFullscreen, setShowLogInFullscreen] = React.useState(true);

  React.useEffect(() => {
    if (!isFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsFullscreen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  const srcdoc = React.useMemo(
    () =>
      buildSandboxSrcdoc({
        html,
        css,
        js,
        files,
        config,
        maxScore,
        nonce,
        baseStorageUrl,
      }),
    [html, css, js, files, config, maxScore, nonce, baseStorageUrl],
  );

  React.useEffect(() => {
    setIsReady(false);
    setIsCompleted(false);
    setCurrentScore(null);
    setRuntimeError(null);

    const cleanup = createGameBridge({
      getFrameWindow: () => iframeRef.current?.contentWindow ?? null,
      nonce,
      maxScore,
      config,
      onReady: () => setIsReady(true),
      onScore: (clamped) => setCurrentScore(clamped),
      onComplete: () => setIsCompleted(true),
      onError: (msg) => setRuntimeError(msg),
      onEventLog: (entry) => {
        setLogs((prev) => [entry, ...prev].slice(0, 30));
      },
    });

    return cleanup;
  }, [nonce, maxScore, config]);

  const handleReload = () => {
    setLogs([]);
    setNonce(`kabiru-nonce-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  };

  const handleReinjectConfig = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const initPayload = {
      type: "kabiru:init",
      nonce,
      config,
      maxScore,
    };
    win.postMessage(initPayload, "*");
    setLogs((prev) =>
      [
        {
          id: `${Date.now()}-manual`,
          timestamp: new Date().toLocaleTimeString("id-ID", { hour12: false }),
          direction: "host->iframe" as const,
          type: "kabiru:init",
          summary: `Hot-reload config & maxScore (${maxScore}) dikirim ke iframe`,
          payload: initPayload,
        },
        ...prev,
      ].slice(0, 30),
    );
  };

  const scorePercent = currentScore !== null && maxScore > 0 ? Math.round((currentScore / maxScore) * 100) : 0;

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
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-[#277BC0]" aria-hidden="true" />
            <span className="text-sm font-bold text-[#11181C]">{title}</span>
            <Badge color={isReady ? "success-outline" : "warning-outline"} size="sm">
              {isReady ? "Bridge Ready" : "Booting..."}
            </Badge>
            {isCompleted && (
              <Badge color="success" size="sm">
                Selesai
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary-outline" onClick={handleReinjectConfig} leftIcon={<Play size={14} />}>
              Kirim Ulang Config
            </Button>
            <Button variant="accent-outline" onClick={handleReload} leftIcon={<RotateCcw size={14} />}>
              Reset Sandbox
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
              Skor Diterima:{" "}
              <strong className="text-[#277BC0]">
                {currentScore !== null ? `${currentScore} / ${maxScore}` : `— / ${maxScore}`}
              </strong>
            </span>
            <ProgressBar
              size="md"
              variant={isCompleted ? "success" : "primary"}
              value={scorePercent}
              width={130}
              showPercentage={false}
              showDetail={false}
            />
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#606876]">
            <code>sandbox=&quot;allow-scripts&quot;</code>
            <span>•</span>
            <code>connect-src &apos;none&apos;</code>
          </div>
        </div>

        {runtimeError && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-[#B21F26] bg-[#FFEAEB] px-3 py-2 text-xs font-semibold text-[#B21F26]">
            <TriangleAlert size={15} className="shrink-0" />
            <span>Runtime Error: {runtimeError}</span>
          </div>
        )}

        {/* Iframe Container */}
        <div
          className={
            isFullscreen
              ? "flex-1 overflow-hidden rounded-xl border-2 border-[#D1D3D8] bg-[#FAFCFF]"
              : "overflow-hidden rounded-xl border-2 border-[#D1D3D8] bg-[#FAFCFF]"
          }
        >
          <iframe
            ref={iframeRef}
            key={nonce}
            title={title}
            sandbox="allow-scripts"
            srcDoc={srcdoc}
            style={{
              height: isFullscreen ? (showLogInFullscreen && showEventLog ? "calc(100vh - 360px)" : "calc(100vh - 195px)") : height,
            }}
            className="block w-full border-0 bg-white"
          />
        </div>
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
              <code>kabiru:score</code> dan <code>kabiru:complete</code>.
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
