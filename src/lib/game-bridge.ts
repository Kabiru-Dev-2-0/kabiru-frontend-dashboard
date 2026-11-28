import { z } from "zod";
import type { GameSubmissionResultDto } from "@/types/game";

export const CompleteMessageSchema = z.object({
  type: z.literal("kabiru:complete"),
  nonce: z.string().min(1),
  score: z.number().finite().min(0).optional(),
  rawScore: z.number().finite().min(0).optional(),
  rawMax: z.number().finite().positive().optional(),
  unit: z.string().max(30).nullable().optional(),
  durationSeconds: z.number().finite().min(0).optional(),
  hintsUsed: z.number().int().min(0).optional(),
  answers: z.record(z.string(), z.unknown()).optional(),
});

export type CompleteMessagePayload = z.infer<typeof CompleteMessageSchema>;

export const ChildMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("kabiru:ready"),
    nonce: z.string().min(1),
  }),
  z.object({
    type: z.literal("kabiru:score"),
    nonce: z.string().min(1),
    score: z.number().finite(),
  }),
  CompleteMessageSchema,
  z.object({
    type: z.literal("kabiru:error"),
    nonce: z.string().min(1),
    message: z.string().max(1000),
  }),
]);

export type ChildMessage = z.infer<typeof ChildMessageSchema>;

export interface BridgeEventLog {
  id: string;
  timestamp: string;
  direction: "host->iframe" | "iframe->host";
  type: string;
  summary: string;
  payload?: unknown;
}

export interface VirtualStudioFile {
  relativePath: string;
  content: string;
  mimeType: string;
  isEntrypoint: boolean;
}

export interface BuildSandboxSrcdocOptions {
  html: string;
  css?: string;
  js?: string;
  files?: VirtualStudioFile[];
  config: Record<string, unknown>;
  maxScore: number;
  nonce: string;
  baseStorageUrl?: string;
}

function escapeJsonForInlineScript(value: unknown): string {
  return JSON.stringify(value ?? {})
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

function normalizeRelativeRef(ref: string): string {
  return ref.trim().replace(/^\.\//, "").replace(/^\/+/, "");
}

function resolveAllowedR2CspDomain(): string {
  const raw = (
    process.env.NEXT_PUBLIC_R2_PUBLIC_DOMAIN ??
    process.env.NEXT_PUBLIC_R2_DOMAIN ??
    ""
  ).trim();
  if (!raw) return "";
  const cleaned = raw.replace(/["'<>;\s]/g, "");
  return cleaned ? ` ${cleaned}` : "";
}

/**
 * Merakit dokumen HTML lengkap untuk `<iframe sandbox="allow-scripts" srcdoc="...">`
 * dengan Content-Security-Policy (CSP) ketat (whitelist R2, connect-src 'none'),
 * injeksi SDK `window.Kabiru` v1.1.0 (onInit, onConfigUpdate, Promise complete),
 * serta multi-file virtual bundler (me-resolve semua file CSS, JS, JSON di workspace).
 */
export function buildSandboxSrcdoc(options: BuildSandboxSrcdocOptions): string {
  const { html, css = "", js = "", files, config, maxScore, nonce, baseStorageUrl } = options;

  const fileMap = new Map<string, VirtualStudioFile>();
  if (Array.isArray(files) && files.length > 0) {
    for (const f of files) {
      fileMap.set(normalizeRelativeRef(f.relativePath), f);
    }
  }

  const entryFile =
    files?.find((f) => f.isEntrypoint && f.relativePath.endsWith(".html")) ??
    files?.find((f) => f.relativePath === "index.html") ??
    files?.find((f) => f.relativePath.endsWith(".html"));

  const rawHtml = entryFile ? entryFile.content : html;

  // Bangun dictionary seluruh file virtual agar script di dalam sandbox bisa membaca JSON/tekstual via window.Kabiru.readFile(path)
  const virtualFileContents: Record<string, string> = {};
  for (const [relPath, fileObj] of fileMap.entries()) {
    virtualFileContents[relPath] = fileObj.content;
  }

  const safeConfigJson = escapeJsonForInlineScript(config);
  const safeNonceJson = escapeJsonForInlineScript(nonce);
  const safeVirtualFilesJson = escapeJsonForInlineScript(virtualFileContents);
  const safeMaxScore = Number.isFinite(maxScore) && maxScore > 0 ? Math.min(Math.round(maxScore), 1000) : 100;
  const r2DomainToken = resolveAllowedR2CspDomain();

  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob: https://*.r2.dev${r2DomainToken}; media-src data: blob: https://*.r2.dev${r2DomainToken}; font-src data: https://fonts.gstatic.com; connect-src 'none';" />`;
  const baseTag = baseStorageUrl ? `<base href="${baseStorageUrl.replace(/"/g, "&quot;")}" />` : "";

  const sdkScript = `<script>
(function () {
  var initListeners = [];
  var updateListeners = [];
  var pendingCompleteResolve = null;
  var activeNonce = ${safeNonceJson};
  var INITIAL_CONFIG = ${safeConfigJson};
  var MAX_SCORE = ${safeMaxScore};
  var VIRTUAL_FILES = ${safeVirtualFilesJson};
  var isInitialized = false;
  var currentState = { type: "kabiru:init", nonce: activeNonce, config: INITIAL_CONFIG, maxScore: MAX_SCORE };

  window.__KABIRU_INITIAL_CONFIG__ = INITIAL_CONFIG;
  window.__KABIRU_FILES__ = VIRTUAL_FILES;

  function applyCssVars(cfg) {
    var t = (cfg && cfg.theme) || {};
    var r = document.documentElement.style;
    if (t.primaryColor) r.setProperty("--kabiru-primary", t.primaryColor);
    if (t.backgroundColor) r.setProperty("--kabiru-bg", t.backgroundColor);
    if (t.surfaceColor) r.setProperty("--kabiru-surface", t.surfaceColor);
    if (t.textColor) r.setProperty("--kabiru-text", t.textColor);
    if (t.accentColor) r.setProperty("--kabiru-accent", t.accentColor);
  }

  function postToHost(payload) {
    try {
      parent.postMessage(payload, "*");
    } catch (err) {}
  }

  window.addEventListener("error", function (e) {
    postToHost({
      type: "kabiru:error",
      nonce: activeNonce,
      message: String((e && e.message) || "Uncaught script error").slice(0, 500)
    });
  });

  window.addEventListener("message", function (e) {
    var d = e && e.data;
    if (!d || d.nonce !== activeNonce) return;

    if (d.type === "kabiru:init") {
      currentState = {
        type: "kabiru:init",
        nonce: activeNonce,
        config: d.config || INITIAL_CONFIG,
        maxScore: typeof d.maxScore === "number" ? d.maxScore : MAX_SCORE
      };
      window.__KABIRU_INITIAL_CONFIG__ = currentState.config;
      isInitialized = true;
      applyCssVars(currentState.config);
      initListeners.forEach(function (fn) {
        try {
          fn(currentState);
        } catch (err) {
          postToHost({ type: "kabiru:error", nonce: activeNonce, message: String(err && err.message ? err.message : err) });
        }
      });
    } else if (d.type === "kabiru:config_update") {
      currentState = {
        type: "kabiru:config_update",
        nonce: activeNonce,
        config: d.config || currentState.config,
        maxScore: typeof d.maxScore === "number" ? d.maxScore : currentState.maxScore
      };
      window.__KABIRU_INITIAL_CONFIG__ = currentState.config;
      applyCssVars(currentState.config);
      updateListeners.forEach(function (fn) {
        try {
          fn(currentState);
        } catch (err) {
          postToHost({ type: "kabiru:error", nonce: activeNonce, message: String(err && err.message ? err.message : err) });
        }
      });
    } else if (d.type === "kabiru:result" && pendingCompleteResolve) {
      var resolve = pendingCompleteResolve;
      pendingCompleteResolve = null;
      resolve(d.result);
    }
  });

  window.Kabiru = {
    onInit: function (cb) {
      if (typeof cb !== "function") return;
      initListeners.push(cb);
      if (isInitialized) {
        try {
          cb(currentState);
        } catch (err) {
          postToHost({ type: "kabiru:error", nonce: activeNonce, message: String(err && err.message ? err.message : err) });
        }
      }
    },
    onConfigUpdate: function (cb) {
      if (typeof cb !== "function") return;
      updateListeners.push(cb);
    },
    submitScore: function (score) {
      var numeric = Number(score);
      if (!Number.isFinite(numeric)) numeric = 0;
      postToHost({ type: "kabiru:score", nonce: activeNonce, score: numeric });
    },
    complete: function (payload) {
      var body = payload && typeof payload === "object" ? payload : {};
      return new Promise(function (resolve) {
        pendingCompleteResolve = resolve;
        postToHost(Object.assign({ type: "kabiru:complete", nonce: activeNonce }, body));
      });
    },
    reportError: function (message) {
      postToHost({ type: "kabiru:error", nonce: activeNonce, message: String(message || "Runtime error").slice(0, 500) });
    },
    getConfig: function () {
      return currentState.config;
    },
    getMaxScore: function () {
      return currentState.maxScore;
    },
    readFile: function (relativePath) {
      var key = String(relativePath || "").replace(/^\\.\\//, "").replace(/^\\/+/, "");
      return VIRTUAL_FILES[key] !== undefined ? VIRTUAL_FILES[key] : null;
    },
    readJson: function (relativePath) {
      var raw = this.readFile(relativePath);
      if (!raw) return null;
      try { return JSON.parse(raw); } catch (e) { return null; }
    }
  };

  function boot() {
    applyCssVars(INITIAL_CONFIG);
    postToHost({ type: "kabiru:ready", nonce: activeNonce });
    setTimeout(function () {
      if (!isInitialized) {
        isInitialized = true;
        initListeners.forEach(function (fn) {
          try {
            fn(currentState);
          } catch (err) {
            postToHost({ type: "kabiru:error", nonce: activeNonce, message: String(err && err.message ? err.message : err) });
          }
        });
      }
    }, 200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
</script>`;

  // Jika mode multi-file aktif (files disertakan), resolve <link rel="stylesheet" href="..."> & <script src="...">
  if (fileMap.size > 0) {
    const inlinedCssPaths = new Set<string>();
    const inlinedJsPaths = new Set<string>();

    let processedHtml = rawHtml.replace(
      /<link\b[^>]*href=["']([^"']+\.css)["'][^>]*\/?>/gi,
      (fullMatch, href: string) => {
        const key = normalizeRelativeRef(href);
        const target = fileMap.get(key);
        if (target) {
          inlinedCssPaths.add(key);
          return `<style data-file="${key}">\n${target.content}\n</style>`;
        }
        return fullMatch;
      },
    );

    processedHtml = processedHtml.replace(
      /<script\b[^>]*src=["']([^"']+\.m?js)["'][^>]*><\/script>/gi,
      (fullMatch, src: string) => {
        const key = normalizeRelativeRef(src);
        const target = fileMap.get(key);
        if (target) {
          inlinedJsPaths.add(key);
          return `<script data-file="${key}">\n${target.content}\n</script>`;
        }
        return fullMatch;
      },
    );

    // Suntikkan juga file .css dan .js lain di workspace yang belum dipanggil lewat tag <link>/<script>
    const remainingCssBlocks: string[] = [];
    const remainingJsBlocks: string[] = [];

    for (const [relPath, fileObj] of fileMap.entries()) {
      if (relPath.endsWith(".css") && !inlinedCssPaths.has(relPath)) {
        remainingCssBlocks.push(`<style data-file="${relPath}">\n${fileObj.content}\n</style>`);
      } else if ((relPath.endsWith(".js") || relPath.endsWith(".mjs")) && !inlinedJsPaths.has(relPath)) {
        remainingJsBlocks.push(`<script data-file="${relPath}">\n${fileObj.content}\n</script>`);
      }
    }

    const extraStyles = remainingCssBlocks.join("\n");
    const extraScripts = remainingJsBlocks.join("\n");

    if (/<head[^>]*>/i.test(processedHtml) && /<\/body>/i.test(processedHtml)) {
      return processedHtml
        .replace(/<head[^>]*>/i, (match) => `${match}\n${cspMeta}\n${baseTag}\n${sdkScript}\n${extraStyles}`)
        .replace(/<\/body>/i, `${extraScripts}\n</body>`);
    }

    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${cspMeta}
  ${baseTag}
  ${sdkScript}
  ${extraStyles}
</head>
<body>
  ${processedHtml}
  ${extraScripts}
</body>
</html>`;
  }

  // Fallback legacy 3-string (html, css, js)
  const cleanHtml = rawHtml
    .replace(/<link[^>]*href=["'](?:\.\/)?style\.css["'][^>]*>/gi, "")
    .replace(/<script[^>]*src=["'](?:\.\/)?script\.js["'][^>]*><\/script>/gi, "");

  const styleBlock = css ? `<style>\n${css}\n</style>` : "";
  const userScriptBlock = js ? `<script>\n${js}\n</script>` : "";

  if (/<head[^>]*>/i.test(cleanHtml) && /<\/body>/i.test(cleanHtml)) {
    return cleanHtml
      .replace(/<head[^>]*>/i, (match) => `${match}\n${cspMeta}\n${baseTag}\n${styleBlock}\n${sdkScript}`)
      .replace(/<\/body>/i, `${userScriptBlock}\n</body>`);
  }

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${cspMeta}
  ${baseTag}
  ${styleBlock}
  ${sdkScript}
</head>
<body>
  ${cleanHtml}
  ${userScriptBlock}
</body>
</html>`;
}

export interface CreateBridgeOptions {
  getFrameWindow: () => Window | null;
  nonce: string;
  getMaxScore: () => number;
  getConfig: () => Record<string, unknown>;
  onReady?: () => void;
  onScore?: (clampedScore: number, rawScore: number) => void;
  onComplete?: (
    payload: CompleteMessagePayload,
    replyResult: (result: GameSubmissionResultDto) => void,
  ) => void | Promise<void>;
  onError?: (message: string) => void;
  onEventLog?: (entry: BridgeEventLog) => void;
}

/**
 * Mendaftarkan listener `window.addEventListener("message")` yang aman:
 * - Memeriksa `e.source === iframe.contentWindow`
 * - Memvalidasi struktur pesan & `nonce` menggunakan Zod
 * - Mendukung balasan dua arah `kabiru:complete` -> `kabiru:result`
 */
export function createGameBridge(opts: CreateBridgeOptions): () => void {
  const pushLog = (direction: BridgeEventLog["direction"], type: string, summary: string, payload?: unknown) => {
    opts.onEventLog?.({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toLocaleTimeString("id-ID", { hour12: false }),
      direction,
      type,
      summary,
      payload,
    });
  };

  const handler = (event: MessageEvent) => {
    const targetWindow = opts.getFrameWindow();
    if (!targetWindow || event.source !== targetWindow) {
      return;
    }

    const parsed = ChildMessageSchema.safeParse(event.data);
    if (!parsed.success || parsed.data.nonce !== opts.nonce) {
      return;
    }

    const msg = parsed.data;
    const activeMaxScore = opts.getMaxScore();
    const activeConfig = opts.getConfig();

    switch (msg.type) {
      case "kabiru:ready": {
        pushLog("iframe->host", "kabiru:ready", "Runtime game siap menerima konfigurasi awal");
        opts.onReady?.();
        try {
          const initMsg = {
            type: "kabiru:init",
            nonce: opts.nonce,
            config: activeConfig,
            maxScore: activeMaxScore,
          };
          targetWindow.postMessage(initMsg, "*");
          pushLog("host->iframe", "kabiru:init", `Mengirim config & maxScore (${activeMaxScore})`, initMsg);
        } catch {
          // Abaikan jika frame sudah di-unmount
        }
        break;
      }
      case "kabiru:score": {
        const clamped = Math.max(0, Math.min(Math.round(msg.score), activeMaxScore));
        pushLog("iframe->host", "kabiru:score", `Skor diterima: ${clamped} / ${activeMaxScore} (raw: ${msg.score})`, msg);
        opts.onScore?.(clamped, msg.score);
        break;
      }
      case "kabiru:complete": {
        const rawSummary =
          msg.rawScore !== undefined && msg.rawMax !== undefined
            ? `raw: ${msg.rawScore}/${msg.rawMax}${msg.unit ? ` ${msg.unit}` : ""}`
            : msg.score !== undefined
              ? `score: ${msg.score}`
              : "tanpa skor mentah";
        pushLog("iframe->host", "kabiru:complete", `Sesi permainan selesai (${rawSummary})`, msg);

        const replyResult = (result: GameSubmissionResultDto) => {
          const frameWin = opts.getFrameWindow();
          if (!frameWin) return;
          const resultMsg = {
            type: "kabiru:result",
            nonce: opts.nonce,
            result,
          };
          try {
            frameWin.postMessage(resultMsg, "*");
            pushLog(
              "host->iframe",
              "kabiru:result",
              `Balasan hasil: finalScore=${result.finalScore}, EXP=+${result.expEarned}, preview=${result.isPreview}`,
              resultMsg,
            );
          } catch {
            // Abaikan jika frame sudah di-unmount
          }
        };

        void opts.onComplete?.(msg, replyResult);
        break;
      }
      case "kabiru:error": {
        pushLog("iframe->host", "kabiru:error", `Error runtime: ${msg.message}`, msg);
        opts.onError?.(msg.message);
        break;
      }
    }
  };

  window.addEventListener("message", handler);
  return () => window.removeEventListener("message", handler);
}
