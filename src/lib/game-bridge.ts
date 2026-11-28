import { z } from "zod";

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
  z.object({
    type: z.literal("kabiru:complete"),
    nonce: z.string().min(1),
  }),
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

/**
 * Merakit dokumen HTML lengkap untuk `<iframe sandbox="allow-scripts" srcdoc="...">`
 * dengan Content-Security-Policy (CSP) ketat (connect-src 'none'), injeksi SDK `window.Kabiru`,
 * serta multi-file virtual bundler (me-resolve semua file CSS, JS, JSON, SVG di workspace).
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

  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob: https: http:; font-src data: https: http:; media-src data: blob: https: http:; connect-src 'none';" />`;
  const baseTag = baseStorageUrl ? `<base href="${baseStorageUrl.replace(/"/g, "&quot;")}" />` : "";

  const sdkScript = `<script>
(function () {
  var NONCE = ${safeNonceJson};
  var INITIAL_CONFIG = ${safeConfigJson};
  var MAX_SCORE = ${safeMaxScore};
  var VIRTUAL_FILES = ${safeVirtualFilesJson};
  var initCallbacks = [];
  var isInitialized = false;
  var currentPayload = { config: INITIAL_CONFIG, maxScore: MAX_SCORE };

  window.__KABIRU_INITIAL_CONFIG__ = INITIAL_CONFIG;
  window.__KABIRU_FILES__ = VIRTUAL_FILES;

  function postToHost(type, extra) {
    try {
      var msg = Object.assign({ type: type, nonce: NONCE }, extra || {});
      window.parent.postMessage(msg, "*");
    } catch (err) {}
  }

  window.Kabiru = {
    onInit: function (cb) {
      if (typeof cb !== "function") return;
      initCallbacks.push(cb);
      if (isInitialized) {
        try { cb(currentPayload); } catch (e) { postToHost("kabiru:error", { message: String(e && e.message ? e.message : e) }); }
      }
    },
    submitScore: function (score) {
      var numeric = Number(score);
      if (!Number.isFinite(numeric)) numeric = 0;
      var clamped = Math.max(0, Math.min(numeric, currentPayload.maxScore));
      postToHost("kabiru:score", { score: clamped });
    },
    complete: function () {
      postToHost("kabiru:complete", {});
    },
    reportError: function (message) {
      postToHost("kabiru:error", { message: String(message || "Runtime error").slice(0, 500) });
    },
    getConfig: function () {
      return currentPayload.config;
    },
    getMaxScore: function () {
      return currentPayload.maxScore;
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

  window.addEventListener("error", function (e) {
    postToHost("kabiru:error", { message: String(e.message || "Uncaught script error") });
  });

  window.addEventListener("message", function (e) {
    var data = e && e.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "kabiru:init" && data.nonce === NONCE) {
      currentPayload = {
        config: data.config || INITIAL_CONFIG,
        maxScore: typeof data.maxScore === "number" ? data.maxScore : MAX_SCORE
      };
      window.__KABIRU_INITIAL_CONFIG__ = currentPayload.config;
      isInitialized = true;
      for (var i = 0; i < initCallbacks.length; i++) {
        try {
          initCallbacks[i](currentPayload);
        } catch (err) {
          postToHost("kabiru:error", { message: String(err && err.message ? err.message : err) });
        }
      }
    }
  });

  function boot() {
    postToHost("kabiru:ready", {});
    setTimeout(function () {
      if (!isInitialized) {
        isInitialized = true;
        for (var i = 0; i < initCallbacks.length; i++) {
          try {
            initCallbacks[i](currentPayload);
          } catch (err) {
            postToHost("kabiru:error", { message: String(err && err.message ? err.message : err) });
          }
        }
      }
    }, 120);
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
  maxScore: number;
  config: Record<string, unknown>;
  onReady?: () => void;
  onScore?: (clampedScore: number, rawScore: number) => void;
  onComplete?: () => void;
  onError?: (message: string) => void;
  onEventLog?: (entry: BridgeEventLog) => void;
}

/**
 * Mendaftarkan listener `window.addEventListener("message")` yang aman:
 * - Memeriksa `e.source === iframe.contentWindow`
 * - Memvalidasi struktur pesan & `nonce` menggunakan Zod
 * - Melakukan clamping skor `0..maxScore`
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
    switch (msg.type) {
      case "kabiru:ready": {
        pushLog("iframe->host", "kabiru:ready", "Runtime game siap menerima konfigurasi awal");
        opts.onReady?.();
        try {
          const initMsg = {
            type: "kabiru:init",
            nonce: opts.nonce,
            config: opts.config,
            maxScore: opts.maxScore,
          };
          targetWindow.postMessage(initMsg, "*");
          pushLog("host->iframe", "kabiru:init", `Mengirim config & maxScore (${opts.maxScore})`, initMsg);
        } catch {
          // Abaikan jika frame sudah di-unmount
        }
        break;
      }
      case "kabiru:score": {
        const clamped = Math.max(0, Math.min(Math.round(msg.score), opts.maxScore));
        pushLog("iframe->host", "kabiru:score", `Skor diterima: ${clamped} / ${opts.maxScore} (raw: ${msg.score})`, msg);
        opts.onScore?.(clamped, msg.score);
        break;
      }
      case "kabiru:complete": {
        pushLog("iframe->host", "kabiru:complete", "Sesi permainan selesai (kabiru:complete)");
        opts.onComplete?.();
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
