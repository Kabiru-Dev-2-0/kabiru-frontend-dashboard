"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  FileCode,
  FileJson,
  FilePlus,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LoaderCircle,
  Lock,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Rocket,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DynamicSchemaFormBuilder, uploadGameMediaAsset } from "@/components/studio/DynamicSchemaFormBuilder";
import { SandboxPreviewPlayer } from "@/components/studio/SandboxPreviewPlayer";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Breadcrumbs } from "@/components/ui/BreadCrumbs";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import Dialog from "@/components/ui/Dialog";
import DialogConfirmation from "@/components/ui/DialogConfirmation";
import { InputField } from "@/components/ui/InputField";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import {
  DEFAULT_CUSTOM_STARTER_FILES,
  getMockVersionDetail,
  MOCK_GAME_TEMPLATES,
} from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { VirtualStudioFile } from "@/lib/game-bridge";
import {
  MAX_MODULE_VERSION_BYTES,
  RelativeFilePathSchema,
  type GameModuleFileItemDto,
  type GameModuleVersionDetailDto,
  type GameTemplateDetailDto,
} from "@/types/game";
import type { AssetDetailDto } from "@/types/learning";

const MonacoCodeEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[580px] items-center justify-center bg-[#1E1E1E] font-mono text-xs text-[#9CA3AF]">
      Memuat Monaco Code Editor...
    </div>
  ),
});

function inferMimeType(relativePath: string): string {
  const lower = relativePath.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
  if (lower.endsWith(".css")) return "text/css";
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
  if (lower.endsWith(".json")) return "application/json";
  if (lower.endsWith(".md")) return "text/markdown";
  return "text/plain";
}

function inferMonacoLanguage(relativePath: string): string {
  const lower = relativePath.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (lower.endsWith(".css")) return "css";
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "javascript";
  if (lower.endsWith(".ts")) return "typescript";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".xml")) return "xml";
  if (lower.endsWith(".md")) return "markdown";
  return "plaintext";
}

function getDefaultContentForNewFile(relativePath: string): string {
  const lower = relativePath.toLowerCase();
  if (lower.endsWith(".html")) {
    return `<!DOCTYPE html>\n<html lang="id">\n<head>\n  <meta charset="UTF-8" />\n  <title>${relativePath}</title>\n  <link rel="stylesheet" href="style.css" />\n</head>\n<body>\n  <div id="app"></div>\n  <script src="script.js"></script>\n</body>\n</html>\n`;
  }
  if (lower.endsWith(".css")) {
    return `/* Stylesheet: ${relativePath} */\n`;
  }
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) {
    return `// Script module: ${relativePath}\n(function () {\n  \n})();\n`;
  }
  if (lower.endsWith(".json")) {
    return `{\n  "levels": []\n}\n`;
  }
  return "";
}

function buildStarterWorkspaceFiles(): VirtualStudioFile[] {
  return [
    {
      relativePath: "index.html",
      content: DEFAULT_CUSTOM_STARTER_FILES.html,
      mimeType: "text/html",
      isEntrypoint: true,
    },
    {
      relativePath: "style.css",
      content: DEFAULT_CUSTOM_STARTER_FILES.css,
      mimeType: "text/css",
      isEntrypoint: false,
    },
    {
      relativePath: "script.js",
      content: DEFAULT_CUSTOM_STARTER_FILES.js,
      mimeType: "application/javascript",
      isEntrypoint: false,
    },
  ];
}

function mapDtoFilesToWorkspace(files: GameModuleFileItemDto[]): VirtualStudioFile[] {
  const mapped: VirtualStudioFile[] = files.map((f) => ({
    relativePath: f.relativePath,
    content:
      typeof f.content === "string"
        ? f.content
        : f.relativePath === "index.html"
          ? DEFAULT_CUSTOM_STARTER_FILES.html
          : f.relativePath === "style.css"
            ? DEFAULT_CUSTOM_STARTER_FILES.css
            : f.relativePath === "script.js"
              ? DEFAULT_CUSTOM_STARTER_FILES.js
              : "",
    mimeType: f.mimeType || inferMimeType(f.relativePath),
    isEntrypoint: Boolean(f.isEntrypoint),
  }));

  if (mapped.length > 0 && !mapped.some((f) => f.isEntrypoint)) {
    const idxHtml = mapped.find((f) => f.relativePath === "index.html" || f.relativePath.endsWith(".html"));
    if (idxHtml) idxHtml.isEntrypoint = true;
  }
  return mapped;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function StudioWorkspaceContent() {
  const params = useParams<{ versionId: string }>();
  const searchParams = useSearchParams();

  const versionId = params.versionId;
  const overrideTemplateId = searchParams.get("templateId");
  const uploadInputRef = React.useRef<HTMLInputElement | null>(null);
  const supportImageRef = React.useRef<HTMLInputElement | null>(null);
  const supportAudioRef = React.useRef<HTMLInputElement | null>(null);

  const initialDetail = React.useMemo(() => {
    const base = getMockVersionDetail(versionId);
    if (overrideTemplateId) {
      const tpl = MOCK_GAME_TEMPLATES.find((t) => t.id === overrideTemplateId);
      if (tpl) {
        return {
          ...base,
          templateId: tpl.id,
          moduleName: `Draft ${tpl.name}`,
          status: "draft" as const,
          config: tpl.defaultConfig,
        };
      }
    }
    return base;
  }, [versionId, overrideTemplateId]);

  const [versionDetail, setVersionDetail] = React.useState<GameModuleVersionDetailDto>(initialDetail);
  const [templateMeta, setTemplateMeta] = React.useState<GameTemplateDetailDto | null>(() => {
    const found = MOCK_GAME_TEMPLATES.find((t) => t.id === initialDetail.templateId) ?? MOCK_GAME_TEMPLATES[0];
    return found ? { ...found, createdAt: new Date().toISOString() } : null;
  });

  // Tab Panel Kiri khusus Mode Template ("customize" default aktif | "code")
  const [activeLeftTab, setActiveLeftTab] = React.useState<"customize" | "code">("customize");

  // State Form Konfigurasi & Manifest
  const [configState, setConfigState] = React.useState<Record<string, unknown>>(initialDetail.config);
  const [maxScore, setMaxScore] = React.useState<number>(() => {
    const m = initialDetail.manifest as Record<string, unknown> | null;
    return typeof m?.max_score === "number" ? m.max_score : 100;
  });
  const [customResultScreen, setCustomResultScreen] = React.useState<boolean>(() => {
    const m = initialDetail.manifest as Record<string, unknown> | null;
    return Boolean(m?.custom_result_screen);
  });

  // State VS Code Multi-File Workspace (hingga 50 file, diisi dari data.files baik untuk template maupun custom)
  const [workspaceFiles, setWorkspaceFiles] = React.useState<VirtualStudioFile[]>(() =>
    initialDetail.files?.length ? mapDtoFilesToWorkspace(initialDetail.files) : buildStarterWorkspaceFiles(),
  );
  const [openTabs, setOpenTabs] = React.useState<string[]>(["index.html", "style.css", "script.js"]);
  const [activeFilePath, setActiveFilePath] = React.useState<string>("index.html");
  const [isExplorerOpen, setIsExplorerOpen] = React.useState<boolean>(true);
  const [previewReloadTick, setPreviewReloadTick] = React.useState<number>(0);
  const [isPreviewFullscreen, setIsPreviewFullscreen] = React.useState<boolean>(false);

  // Panel Upload Asset Pendukung (Mode Custom)
  const [supportAssets, setSupportAssets] = React.useState<AssetDetailDto[]>([]);
  const [isUploadingAsset, setIsUploadingAsset] = React.useState(false);
  const [copiedAssetUrl, setCopiedAssetUrl] = React.useState<string | null>(null);

  // Modal Tambah / Rename File
  const [fileModalMode, setFileModalMode] = React.useState<"create" | "rename" | null>(null);
  const [filePathInput, setFilePathInput] = React.useState<string>("");
  const [renameSourcePath, setRenameSourcePath] = React.useState<string | null>(null);
  const [fileModalError, setFileModalError] = React.useState<string | null>(null);

  // Status operasi
  const [isSavingConfig, setIsSavingConfig] = React.useState(false);
  const [isSavingCode, setIsSavingCode] = React.useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = React.useState(false);
  const [isResettingFiles, setIsResettingFiles] = React.useState(false);
  const [isPublishing, setIsPublishing] = React.useState(false);
  const [isPublishConfirmOpen, setIsPublishConfirmOpen] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail" | "warning"; message: string } | null>(
    null,
  );

  const applyLoadedVersionFiles = React.useCallback((files: GameModuleFileItemDto[]) => {
    if (!Array.isArray(files) || files.length === 0) return;
    const loadedFiles = mapDtoFilesToWorkspace(files);
    setWorkspaceFiles(loadedFiles);
    setOpenTabs(loadedFiles.slice(0, 5).map((f) => f.relativePath));
    setActiveFilePath(loadedFiles.find((f) => f.isEntrypoint)?.relativePath ?? loadedFiles[0].relativePath);
    setPreviewReloadTick((t) => t + 1);
  }, []);

  React.useEffect(() => {
    let active = true;

    async function loadVersionFromGateway() {
      try {
        const res = await apiFetch<GameModuleVersionDetailDto>(`/api/game/versions/${versionId}`);
        if (!active || !res.data) return;

        const v = res.data;
        setVersionDetail(v);
        setConfigState(v.config ?? {});

        const manifestObj = v.manifest as Record<string, unknown> | null;
        if (typeof manifestObj?.max_score === "number") setMaxScore(manifestObj.max_score);
        setCustomResultScreen(Boolean(manifestObj?.custom_result_screen));

        if (Array.isArray(v.files) && v.files.length > 0) {
          applyLoadedVersionFiles(v.files);
        }

        if (v.templateId) {
          const localTpl = MOCK_GAME_TEMPLATES.find((t) => t.id === v.templateId);
          if (localTpl) {
            setTemplateMeta({ ...localTpl, createdAt: new Date().toISOString() });
          }

          const tplRes = await apiFetch<GameTemplateDetailDto>(`/api/game/templates/${v.templateId}`).catch(() => null);
          if (active && tplRes?.data) {
            setTemplateMeta(tplRes.data);
          }
        }
      } catch {
        // Gunakan fallback state
      }
    }

    loadVersionFromGateway();
    return () => {
      active = false;
    };
  }, [versionId, applyLoadedVersionFiles]);

  const isPublished = versionDetail.status === "published";
  const isCustomMode = versionDetail.source === "custom";

  const activeFile = React.useMemo(
    () => workspaceFiles.find((f) => f.relativePath === activeFilePath) ?? workspaceFiles[0] ?? null,
    [workspaceFiles, activeFilePath],
  );

  const totalWorkspaceBytes = React.useMemo(
    () => workspaceFiles.reduce((acc, f) => acc + new Blob([f.content]).size, 0),
    [workspaceFiles],
  );

  const entrypointHtmlFile = React.useMemo(
    () =>
      workspaceFiles.find((f) => f.isEntrypoint && f.relativePath.endsWith(".html")) ??
      workspaceFiles.find((f) => f.relativePath === "index.html") ??
      workspaceFiles[0],
    [workspaceFiles],
  );

  // Handler file explorer & multi-tab
  const handleSelectFile = (relativePath: string) => {
    if (!openTabs.includes(relativePath)) {
      setOpenTabs((prev) => [...prev, relativePath]);
    }
    setActiveFilePath(relativePath);
  };

  const handleCloseTab = (relativePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextTabs = openTabs.filter((t) => t !== relativePath);
    setOpenTabs(nextTabs);
    if (activeFilePath === relativePath) {
      const nextActive = nextTabs[nextTabs.length - 1] ?? workspaceFiles[0]?.relativePath ?? "";
      setActiveFilePath(nextActive);
    }
  };

  const handleUpdateActiveFileContent = (nextContent: string) => {
    if (!activeFile) return;
    setWorkspaceFiles((prev) =>
      prev.map((f) => (f.relativePath === activeFile.relativePath ? { ...f, content: nextContent } : f)),
    );
  };

  const openCreateFileModal = () => {
    setFileModalMode("create");
    setFilePathInput("");
    setRenameSourcePath(null);
    setFileModalError(null);
  };

  const openRenameFileModal = (sourcePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFileModalMode("rename");
    setFilePathInput(sourcePath);
    setRenameSourcePath(sourcePath);
    setFileModalError(null);
  };

  const handleConfirmFileModal = () => {
    setFileModalError(null);
    const cleanedPath = filePathInput.trim().replace(/^\/+/, "");

    const parsedPath = RelativeFilePathSchema.safeParse(cleanedPath);
    if (!parsedPath.success) {
      setFileModalError(parsedPath.error.issues[0]?.message ?? "Path file tidak valid.");
      return;
    }

    if (fileModalMode === "create") {
      if (workspaceFiles.length >= 50) {
        setFileModalError("Maksimal 50 file dalam satu versi modul game.");
        return;
      }
      if (workspaceFiles.some((f) => f.relativePath.toLowerCase() === cleanedPath.toLowerCase())) {
        setFileModalError(`File "${cleanedPath}" sudah ada di dalam workspace.`);
        return;
      }

      const newFile: VirtualStudioFile = {
        relativePath: cleanedPath,
        content: getDefaultContentForNewFile(cleanedPath),
        mimeType: inferMimeType(cleanedPath),
        isEntrypoint: workspaceFiles.length === 0 && cleanedPath.endsWith(".html"),
      };

      setWorkspaceFiles((prev) => [...prev, newFile]);
      setOpenTabs((prev) => (prev.includes(cleanedPath) ? prev : [...prev, cleanedPath]));
      setActiveFilePath(cleanedPath);
      setFileModalMode(null);
      return;
    }

    if (fileModalMode === "rename" && renameSourcePath) {
      if (cleanedPath === renameSourcePath) {
        setFileModalMode(null);
        return;
      }
      if (
        workspaceFiles.some(
          (f) => f.relativePath.toLowerCase() === cleanedPath.toLowerCase() && f.relativePath !== renameSourcePath,
        )
      ) {
        setFileModalError(`File dengan nama "${cleanedPath}" sudah digunakan.`);
        return;
      }

      setWorkspaceFiles((prev) =>
        prev.map((f) =>
          f.relativePath === renameSourcePath
            ? {
                ...f,
                relativePath: cleanedPath,
                mimeType: inferMimeType(cleanedPath),
              }
            : f,
        ),
      );
      setOpenTabs((prev) => prev.map((t) => (t === renameSourcePath ? cleanedPath : t)));
      if (activeFilePath === renameSourcePath) {
        setActiveFilePath(cleanedPath);
      }
      setFileModalMode(null);
    }
  };

  const handleSetEntrypoint = (relativePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!relativePath.toLowerCase().endsWith(".html")) {
      setFeedback({ type: "warning", message: "Hanya file .html yang dapat dijadikan entrypoint utama." });
      return;
    }
    setWorkspaceFiles((prev) =>
      prev.map((f) => ({
        ...f,
        isEntrypoint: f.relativePath === relativePath,
      })),
    );
  };

  const handleDeleteFile = (relativePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (workspaceFiles.length <= 1) {
      setFeedback({ type: "warning", message: "Minimal harus ada 1 file di dalam modul game." });
      return;
    }

    const target = workspaceFiles.find((f) => f.relativePath === relativePath);
    const remaining = workspaceFiles.filter((f) => f.relativePath !== relativePath);

    if (target?.isEntrypoint) {
      const nextHtml = remaining.find((f) => f.relativePath.endsWith(".html")) ?? remaining[0];
      if (nextHtml) nextHtml.isEntrypoint = true;
    }

    setWorkspaceFiles(remaining);
    const nextTabs = openTabs.filter((t) => t !== relativePath);
    setOpenTabs(nextTabs.length > 0 ? nextTabs : [remaining[0].relativePath]);
    if (activeFilePath === relativePath) {
      setActiveFilePath(nextTabs[nextTabs.length - 1] ?? remaining[0].relativePath);
    }
  };

  const handleUploadLocalFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const uploaded: VirtualStudioFile[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (file.name.toLowerCase().endsWith(".svg")) continue;
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const text = await file.text();
      uploaded.push({
        relativePath: cleanName,
        content: text,
        mimeType: file.type || inferMimeType(cleanName),
        isEntrypoint: false,
      });
    }

    if (uploaded.length === 0) {
      event.target.value = "";
      return;
    }

    setWorkspaceFiles((prev) => {
      const map = new Map(prev.map((f) => [f.relativePath, f]));
      for (const item of uploaded) {
        if (map.size < 50 || map.has(item.relativePath)) {
          const existing = map.get(item.relativePath);
          map.set(item.relativePath, {
            ...item,
            isEntrypoint: existing?.isEntrypoint ?? false,
          });
        }
      }
      return Array.from(map.values());
    });

    if (uploaded[0]) {
      const firstPath = uploaded[0].relativePath;
      setOpenTabs((prev) => (prev.includes(firstPath) ? prev : [...prev, firstPath]));
      setActiveFilePath(firstPath);
    }

    event.target.value = "";
    setFeedback({
      type: "success",
      message: `${uploaded.length} file kode berhasil diimpor ke workspace Monaco Editor.`,
    });
  };

  const handleSaveConfig = async () => {
    setFeedback(null);
    setIsSavingConfig(true);
    try {
      const res = await apiFetch<GameModuleVersionDetailDto>(`/api/game/versions/${versionId}/config`, {
        method: "PATCH",
        body: { config: configState },
      });
      if (res.data) setVersionDetail(res.data);
      setFeedback({ type: "success", message: "Konfigurasi kustomisasi (warna, aset, & soal) berhasil disimpan." });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setFeedback({
          type: "success",
          message: "Perubahan konfigurasi tersimpan pada sesi aktif & telah dikirim ke Live Preview.",
        });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menyimpan konfigurasi template.",
        });
      }
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSaveCodeFiles = async () => {
    setFeedback(null);
    if (totalWorkspaceBytes > MAX_MODULE_VERSION_BYTES) {
      setFeedback({
        type: "fail",
        message: "Total ukuran seluruh file melebihi batas 5 MB per versi modul.",
      });
      return;
    }

    setIsSavingCode(true);
    try {
      const entryHtml =
        workspaceFiles.find((f) => f.isEntrypoint && f.relativePath.endsWith(".html"))?.relativePath ??
        workspaceFiles.find((f) => f.relativePath.endsWith(".html"))?.relativePath ??
        "index.html";
      const firstCss = workspaceFiles.find((f) => f.relativePath.endsWith(".css"))?.relativePath;
      const firstJs = workspaceFiles.find((f) => f.relativePath.endsWith(".js"))?.relativePath;

      const res = await apiFetch<GameModuleVersionDetailDto>(`/api/game/versions/${versionId}/files`, {
        method: "PUT",
        body: {
          manifest: {
            schema_version: 1,
            name: versionDetail.moduleName,
            slug: versionDetail.moduleSlug,
            version: versionDetail.version,
            source: versionDetail.source,
            template_id: versionDetail.source === "template" ? versionDetail.templateId : null,
            entry: {
              html: entryHtml,
              ...(firstCss ? { css: firstCss } : {}),
              ...(firstJs ? { js: firstJs } : {}),
            },
            max_score: maxScore,
            custom_result_screen: customResultScreen,
          },
          files: workspaceFiles.map((f) => ({
            relativePath: f.relativePath,
            mimeType: f.mimeType || inferMimeType(f.relativePath),
            encoding: "utf8" as const,
            content: f.content,
            isEntrypoint: f.relativePath === entryHtml,
          })),
        },
      });

      if (res.data) setVersionDetail(res.data);
      setPreviewReloadTick((t) => t + 1);
      setFeedback({
        type: "success",
        message: `${workspaceFiles.length} file kode & manifest berhasil disimpan dan diterapkan ke Preview.`,
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setPreviewReloadTick((t) => t + 1);
        setFeedback({
          type: "success",
          message: "Kode & manifest disimpan pada sesi aktif dan srcdoc Live Preview telah diperbarui.",
        });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menyimpan kode ke server.",
        });
      }
    } finally {
      setIsSavingCode(false);
    }
  };

  const handleResetTemplateFiles = async () => {
    setFeedback(null);
    setIsResettingFiles(true);
    try {
      const res = await apiFetch<GameModuleVersionDetailDto>(
        `/api/game/versions/${versionId}/reset-template-files`,
        { method: "POST" },
      );
      if (res.data) {
        setVersionDetail(res.data);
        if (Array.isArray(res.data.files) && res.data.files.length > 0) {
          applyLoadedVersionFiles(res.data.files);
        }
      }
      setFeedback({
        type: "success",
        message:
          "Kode berhasil dikembalikan ke starter code template awal. Konfigurasi warna, aset, & soal Anda tetap utuh.",
      });
    } catch (error) {
      setFeedback({
        type: "fail",
        message: error instanceof Error ? error.message : "Gagal mereset kode template.",
      });
    } finally {
      setIsResettingFiles(false);
      setIsResetConfirmOpen(false);
    }
  };

  const handleSupportAssetUpload = async (e: React.ChangeEvent<HTMLInputElement>, kind: "image" | "audio") => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setFeedback(null);
    setIsUploadingAsset(true);
    try {
      const uploaded = await uploadGameMediaAsset(file, kind);
      setSupportAssets((prev) => [uploaded, ...prev]);
      setFeedback({
        type: "success",
        message: `Aset "${file.name}" berhasil diunggah ke R2. Salin URL publiknya untuk digunakan di kode game.`,
      });
    } catch (err) {
      setFeedback({
        type: "fail",
        message: err instanceof Error ? err.message : "Gagal mengunggah aset pendukung.",
      });
    } finally {
      setIsUploadingAsset(false);
    }
  };

  const handlePublishVersion = async () => {
    setFeedback(null);
    setIsPublishing(true);

    try {
      if (!isPublished) {
        if (!isCustomMode) {
          await apiFetch<GameModuleVersionDetailDto>(`/api/game/versions/${versionId}/config`, {
            method: "PATCH",
            body: { config: configState },
          });
        }
        await handleSaveCodeFiles();
      }

      const res = await apiFetch<GameModuleVersionDetailDto>(`/api/game/versions/${versionId}/publish`, {
        method: "POST",
        body: { maxScore },
      });

      if (res.data) {
        setVersionDetail(res.data);
      } else {
        setVersionDetail((prev) => ({
          ...prev,
          status: "published",
          publishedAt: new Date().toISOString(),
        }));
      }

      setFeedback({
        type: "success",
        message: `Versi v${versionDetail.version} berhasil dipublikasikan! Sekarang ID versi ini siap ditautkan ke Quiz Materi atau Side Quest SMA.`,
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setVersionDetail((prev) => ({
          ...prev,
          status: "published",
          publishedAt: new Date().toISOString(),
        }));
        setFeedback({
          type: "success",
          message: `Simulasi Publish v${versionDetail.version} berhasil! Versi kini berstatus Published (Immutable).`,
        });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal mempublikasikan versi modul.",
        });
      }
    } finally {
      setIsPublishing(false);
      setIsPublishConfirmOpen(false);
    }
  };

  const handleCopyVersionId = () => {
    navigator.clipboard.writeText(versionDetail.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const renderFileIcon = (relativePath: string) => {
    const lower = relativePath.toLowerCase();
    if (lower.endsWith(".json")) return <FileJson size={14} className="shrink-0 text-[#F5A524]" />;
    if (lower.endsWith(".html") || lower.endsWith(".css") || lower.endsWith(".js") || lower.endsWith(".mjs")) {
      return <FileCode size={14} className="shrink-0 text-[#6ADCFC]" />;
    }
    return <FileText size={14} className="shrink-0 text-[#9CA3AF]" />;
  };

  const renderMonacoWorkspace = () => (
    <div className="flex overflow-hidden rounded-xl border border-[#2D3139] bg-[#1E1E1E]">
      {/* Sidebar File Explorer */}
      {isExplorerOpen && (
        <aside className="flex w-[210px] shrink-0 flex-col border-r border-[#2D3139] bg-[#181A1F]">
          <div className="flex items-center justify-between border-b border-[#2D3139] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            <div className="flex items-center gap-1.5">
              <FolderOpen size={13} className="text-[#6ADCFC]" />
              <span>Files ({workspaceFiles.length}/50)</span>
            </div>
            {!isPublished && (
              <button
                type="button"
                onClick={openCreateFileModal}
                title="Tambah File Baru"
                className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#277BC0] px-1.5 py-0.5 text-[10px] font-semibold normal-case text-white hover:bg-[#2370AF]"
              >
                <FilePlus size={11} />
                <span>Baru</span>
              </button>
            )}
          </div>

          <ul className="m-0 max-h-[580px] flex-1 list-none space-y-0.5 overflow-y-auto p-1.5">
            {workspaceFiles.map((file) => {
              const isSelected = activeFile?.relativePath === file.relativePath;
              const isHtml = file.relativePath.toLowerCase().endsWith(".html");

              return (
                <li key={file.relativePath}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectFile(file.relativePath)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") handleSelectFile(file.relativePath);
                    }}
                    className={[
                      "group flex cursor-pointer items-center justify-between gap-1.5 rounded-md px-2 py-1.5 text-xs transition-colors",
                      isSelected ? "bg-[#277BC0]/25 font-semibold text-white" : "text-[#D1D5DB] hover:bg-white/5",
                    ].join(" ")}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      {renderFileIcon(file.relativePath)}
                      <span className="truncate font-mono text-[11px]" title={file.relativePath}>
                        {file.relativePath}
                      </span>
                      {file.isEntrypoint && (
                        <span
                          title="Entrypoint HTML Utama"
                          className="rounded bg-[#00BC7D]/20 px-1 py-0.2 text-[9px] font-bold text-[#00BC7D]"
                        >
                          ENTRY
                        </span>
                      )}
                    </div>

                    {!isPublished && (
                      <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                        {isHtml && !file.isEntrypoint && (
                          <button
                            type="button"
                            title="Jadikan Entrypoint HTML"
                            onClick={(e) => handleSetEntrypoint(file.relativePath, e)}
                            className="cursor-pointer rounded p-0.5 text-[#9CA3AF] hover:bg-white/10 hover:text-[#FFCC00]"
                          >
                            <Star size={11} />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Ubah Nama / Path File"
                          onClick={(e) => openRenameFileModal(file.relativePath, e)}
                          className="cursor-pointer rounded p-0.5 text-[#9CA3AF] hover:bg-white/10 hover:text-white"
                        >
                          <Pencil size={11} />
                        </button>
                        {workspaceFiles.length > 1 && (
                          <button
                            type="button"
                            title="Hapus File"
                            onClick={(e) => handleDeleteFile(file.relativePath, e)}
                            className="cursor-pointer rounded p-0.5 text-[#9CA3AF] hover:bg-white/10 hover:text-[#FB2C36]"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-[#2D3139] px-3 py-2 text-[10px] text-[#9CA3AF]">
            <div>
              Entry: <code className="text-[#00BC7D]">{entrypointHtmlFile?.relativePath ?? "index.html"}</code>
            </div>
            <div>Bundle: {formatByteSize(totalWorkspaceBytes)} / 5 MB</div>
          </div>
        </aside>
      )}

      {/* Area Kanan: Open Tabs Bar + Monaco Editor */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center overflow-x-auto border-b border-[#2D3139] bg-[#14161A]">
          {openTabs.map((tabPath) => {
            const isTabActive = activeFile?.relativePath === tabPath;
            return (
              <div
                key={tabPath}
                role="button"
                tabIndex={0}
                onClick={() => setActiveFilePath(tabPath)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setActiveFilePath(tabPath);
                }}
                className={[
                  "flex shrink-0 cursor-pointer items-center gap-2 border-r border-[#2D3139] px-3.5 py-2 font-mono text-xs transition-colors",
                  isTabActive
                    ? "border-t-2 border-t-[#277BC0] bg-[#1E1E1E] font-semibold text-white"
                    : "bg-[#14161A] text-[#9CA3AF] hover:bg-[#1B1D22] hover:text-white",
                ].join(" ")}
              >
                {renderFileIcon(tabPath)}
                <span>{tabPath}</span>
                {openTabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleCloseTab(tabPath, e)}
                    className="cursor-pointer rounded p-0.5 text-[#9CA3AF] hover:bg-white/10 hover:text-white"
                    aria-label={`Tutup tab ${tabPath}`}
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {activeFile && (
          <div className="flex items-center justify-between border-b border-[#2D3139] bg-[#1E1E1E] px-3.5 py-1.5 text-[11px] text-[#9CA3AF]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsExplorerOpen((prev) => !prev)}
                title={isExplorerOpen ? "Sembunyikan Explorer" : "Tampilkan Explorer"}
                className="inline-flex cursor-pointer items-center text-[#6ADCFC] hover:text-white"
              >
                {isExplorerOpen ? <PanelLeftClose size={13} /> : <PanelLeftOpen size={13} />}
              </button>
              <span className="font-mono">{activeFile.relativePath}</span>
            </div>
            <span>
              Bahasa: <strong className="text-[#6ADCFC]">{inferMonacoLanguage(activeFile.relativePath)}</strong> •{" "}
              {formatByteSize(new Blob([activeFile.content]).size)}
            </span>
          </div>
        )}

        {activeFile ? (
          <MonacoCodeEditor
            height="580px"
            path={activeFile.relativePath}
            language={inferMonacoLanguage(activeFile.relativePath)}
            theme="vs-dark"
            value={activeFile.content}
            onChange={(val) => handleUpdateActiveFileContent(val ?? "")}
            options={{
              readOnly: isPublished,
              minimap: { enabled: true },
              fontSize: 13,
              wordWrap: "on",
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
            }}
          />
        ) : (
          <div className="flex h-[580px] items-center justify-center text-xs text-[#9CA3AF]">
            Pilih atau buat file di Explorer sebelah kiri.
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8E8E8] bg-white px-5 py-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/modules" className="no-underline">
            <Button variant="primary-outline" leftIcon={<ArrowLeft size={15} />}>
              Modul Game
            </Button>
          </Link>

          <div className="space-y-1">
            <Breadcrumbs
              items={[
                { label: "Modul Game", href: "/modules" },
                { label: versionDetail.moduleName, href: `/modules/${versionDetail.gameModuleId}` },
                { label: `Studio v${versionDetail.version}` },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-[#11181C]">{versionDetail.moduleName}</h1>
              <Badge color={isCustomMode ? "accent-outline" : "primary-outline"} size="sm">
                {isCustomMode
                  ? `Mode Custom (${workspaceFiles.length}/50 File)`
                  : `Mode Template (${versionDetail.templateId})`}
              </Badge>
              <Badge color={isPublished ? "success" : "warning"} size="sm">
                v{versionDetail.version} • {isPublished ? "PUBLISHED" : "DRAFT"}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyVersionId}
            className="inline-flex h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#D1D3D8] bg-white px-3 text-xs font-semibold text-[#3A3F48] hover:border-[#277BC0]"
          >
            {copiedId ? <Check size={14} className="text-[#008559]" /> : <Copy size={14} className="text-[#277BC0]" />}
            <span>{copiedId ? "Version ID Tersalin!" : "Salin gameModuleVersionId"}</span>
          </button>

          {!isPublished ? (
            <>
              {!isCustomMode && activeLeftTab === "customize" ? (
                <Button
                  variant="primary-outline"
                  disabled={isSavingConfig}
                  onClick={handleSaveConfig}
                  leftIcon={<Save size={15} />}
                >
                  {isSavingConfig ? "Menyimpan..." : "Simpan Config"}
                </Button>
              ) : (
                <Button
                  variant="primary-outline"
                  disabled={isSavingCode}
                  onClick={handleSaveCodeFiles}
                  leftIcon={<Save size={15} />}
                >
                  {isSavingCode ? "Menyimpan..." : "Simpan Kode"}
                </Button>
              )}
              <Button
                variant="success"
                disabled={isPublishing}
                onClick={() => setIsPublishConfirmOpen(true)}
                leftIcon={<Rocket size={15} />}
              >
                Publikasikan Game
              </Button>
            </>
          ) : (
            <Link href="/kurikulum" className="no-underline">
              <Button variant="primary" leftIcon={<Sparkles size={15} />}>
                Tautkan ke Quiz / Side Quest SMA
              </Button>
            </Link>
          )}
        </div>
      </div>

      {feedback && (
        <Alert
          variant={feedback.type}
          title={feedback.type === "success" ? "Status Studio" : "Perhatian"}
          description={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {isPublished && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#008559]/30 bg-[#E6F8F2] px-4 py-3 text-xs text-[#008559]">
          <div className="flex items-center gap-2 font-semibold">
            <Lock size={15} />
            <span>
              Versi <strong>v{versionDetail.version}</strong> sudah berstatus <strong>Published (Immutable)</strong> agar riwayat skor siswa pada Quiz/Challenge tetap konsisten.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/modules/${versionDetail.gameModuleId}`} className="no-underline">
              <Button variant="primary">Buat Versi Draft Baru</Button>
            </Link>
          </div>
        </div>
      )}

      {/* Split-Pane Studio ala WordPress Customizer: Panel Kiri Bertab (7 kolom) & Panel Kanan Live Preview Sticky (5 kolom) */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* PANEL KIRI */}
        <div className="space-y-4 lg:col-span-7">
          <Card padding={18} className="border-[#E8E8E8] bg-white">
            {/* Pengaturan Manifest Bersama (Max Score & Toggle custom_result_screen) */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] px-4 py-3">
              <label className="flex cursor-pointer items-center gap-2.5">
                <Checkbox
                  size="md"
                  checked={customResultScreen}
                  disabled={isPublished}
                  onChange={(e) => setCustomResultScreen(e.target.checked)}
                />
                <div>
                  <span className="block text-xs font-bold text-[#11181C]">
                    Layar Skor Kustom di Dalam Game (<code>custom_result_screen</code>)
                  </span>
                  <span className="block text-[11px] text-[#606876]">
                    Aktifkan jika kode game menampilkan Pop-Up skor sendiri agar tidak dobel dengan Modal LMS.
                  </span>
                </div>
              </label>

              <div className="w-28">
                <InputField
                  label="Max Score"
                  type="number"
                  min={1}
                  max={1000}
                  disabled={isPublished}
                  value={String(maxScore)}
                  onChange={(e) => setMaxScore(Math.max(1, Math.min(1000, Number(e.target.value) || 100)))}
                  inputSize="sm"
                  fullWidth
                />
              </div>
            </div>

            {!isCustomMode ? (
              /* MODE TEMPLATE: 2 Tab di Panel Kiri (1. Kustomisasi [Default] | 2. Kode Monaco Editor) */
              <Tabs
                value={activeLeftTab}
                onValueChange={(val) => setActiveLeftTab(val as "customize" | "code")}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E8E8] pb-3">
                  <TabsList>
                    <TabsTrigger value="customize">
                      <SlidersHorizontal size={14} />
                      <span>Kustomisasi</span>
                    </TabsTrigger>
                    <TabsTrigger value="code">
                      <Code2 size={14} />
                      <span>Kode (Monaco Editor)</span>
                    </TabsTrigger>
                  </TabsList>

                  {!isPublished && (
                    <div className="flex flex-wrap items-center gap-2">
                      {activeLeftTab === "customize" ? (
                        <Button
                          variant="primary"
                          disabled={isSavingConfig}
                          onClick={handleSaveConfig}
                          leftIcon={<Save size={14} />}
                        >
                          {isSavingConfig ? "Menyimpan..." : "Simpan Config"}
                        </Button>
                      ) : (
                        <>
                          <Button
                            variant="accent-outline"
                            disabled={isResettingFiles}
                            onClick={() => setIsResetConfirmOpen(true)}
                            leftIcon={<RotateCcw size={14} />}
                          >
                            Reset ke Kode Template
                          </Button>
                          <Button
                            variant="primary"
                            disabled={isSavingCode}
                            onClick={handleSaveCodeFiles}
                            leftIcon={<Save size={14} />}
                          >
                            {isSavingCode ? "Menyimpan..." : "Simpan Kode"}
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <TabsContent value="customize" className="max-h-[70vh] overflow-y-auto pr-1">
                  <DynamicSchemaFormBuilder
                    schema={templateMeta?.configSchema ?? {}}
                    value={configState}
                    onChange={setConfigState}
                    disabled={isPublished}
                  />
                </TabsContent>

                <TabsContent value="code">{renderMonacoWorkspace()}</TabsContent>
              </Tabs>
            ) : (
              /* MODE CUSTOM: Langsung Monaco Editor + Panel Upload Asset Pendukung */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E8E8] pb-3">
                  <div className="flex items-center gap-2">
                    <Code2 size={18} className="text-[#3674B5]" />
                    <div>
                      <h2 className="text-sm font-bold text-[#11181C]">Monaco Code Studio (Mode Custom)</h2>
                      <p className="text-[11px] text-[#606876]">
                        Ukuran Bundle: {formatByteSize(totalWorkspaceBytes)} / 5 MB • Mendukung{" "}
                        <code>await Kabiru.complete(&#123; rawScore, rawMax, unit &#125;)</code>
                      </p>
                    </div>
                  </div>

                  {!isPublished && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={uploadInputRef}
                        type="file"
                        multiple
                        accept=".html,.htm,.css,.js,.mjs,.json,.txt,.md"
                        onChange={handleUploadLocalFiles}
                        className="hidden"
                      />
                      <Button
                        variant="primary-outline"
                        leftIcon={<Upload size={14} />}
                        onClick={() => uploadInputRef.current?.click()}
                      >
                        Impor Kode
                      </Button>
                      <Button variant="primary-outline" leftIcon={<FilePlus size={14} />} onClick={openCreateFileModal}>
                        + File Baru
                      </Button>
                      <Button
                        variant="primary"
                        disabled={isSavingCode}
                        onClick={handleSaveCodeFiles}
                        leftIcon={<Save size={14} />}
                      >
                        {isSavingCode ? "Menyimpan..." : "Simpan Kode"}
                      </Button>
                    </div>
                  )}
                </div>

                {renderMonacoWorkspace()}

                {/* Panel Upload Asset Media Pendukung (Cloudflare R2) */}
                <div className="space-y-2.5 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-[#11181C]">Upload Asset Media Pendukung (Cloudflare R2)</h3>
                      <p className="text-[11px] text-[#606876]">
                        Gambar (PNG/JPG/WebP maks 2 MB, tanpa SVG) &amp; Audio (MP3/OGG/WAV maks 3 MB).
                      </p>
                    </div>

                    {!isPublished && (
                      <div className="flex items-center gap-2">
                        <input
                          ref={supportImageRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => handleSupportAssetUpload(e, "image")}
                          className="hidden"
                        />
                        <input
                          ref={supportAudioRef}
                          type="file"
                          accept="audio/mpeg,audio/ogg,audio/wav"
                          onChange={(e) => handleSupportAssetUpload(e, "audio")}
                          className="hidden"
                        />
                        <Button
                          variant="primary-outline"
                          disabled={isUploadingAsset}
                          leftIcon={
                            isUploadingAsset ? (
                              <LoaderCircle size={13} className="animate-spin" />
                            ) : (
                              <ImageIcon size={13} />
                            )
                          }
                          onClick={() => supportImageRef.current?.click()}
                        >
                          Upload Gambar
                        </Button>
                        <Button
                          variant="primary-outline"
                          disabled={isUploadingAsset}
                          leftIcon={
                            isUploadingAsset ? <LoaderCircle size={13} className="animate-spin" /> : <Music size={13} />
                          }
                          onClick={() => supportAudioRef.current?.click()}
                        >
                          Upload Audio
                        </Button>
                      </div>
                    )}
                  </div>

                  {supportAssets.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {supportAssets.map((asset) => (
                        <div
                          key={asset.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#E8E8E8] bg-white px-3 py-2 text-xs"
                        >
                          <code className="truncate font-mono text-[11px] text-[#3A3F48]">{asset.publicUrl}</code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(asset.publicUrl);
                              setCopiedAssetUrl(asset.id);
                              setTimeout(() => setCopiedAssetUrl(null), 1800);
                            }}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-[#D1D3D8] bg-[#FAFCFF] px-2 py-1 text-[11px] font-semibold text-[#277BC0] hover:bg-[#E9F2F9]"
                          >
                            {copiedAssetUrl === asset.id ? <Check size={12} /> : <Copy size={12} />}
                            <span>{copiedAssetUrl === asset.id ? "Tersalin" : "Salin URL"}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* PANEL KANAN: Live Iframe Sandbox Preview + Event Bridge Console (5 kolom, Sticky saat normal, z-[120] saat fullscreen) */}
        <div
          className={
            isPreviewFullscreen
              ? "relative z-[120] lg:col-span-5"
              : "lg:sticky lg:top-[88px] lg:col-span-5"
          }
        >
          <SandboxPreviewPlayer
            title={`Sandbox: ${versionDetail.moduleSlug} (v${versionDetail.version})`}
            versionKey={`${versionId}-${previewReloadTick}`}
            mode="preview"
            customResultScreen={customResultScreen}
            html={entrypointHtmlFile?.content ?? ""}
            files={workspaceFiles}
            config={configState}
            maxScore={maxScore}
            height={470}
            showEventLog
            onFullscreenChange={setIsPreviewFullscreen}
          />
        </div>
      </div>

      {/* Modal Tambah File Baru / Rename File */}
      <Dialog
        open={Boolean(fileModalMode)}
        onClose={() => setFileModalMode(null)}
        onConfirm={handleConfirmFileModal}
        title={
          fileModalMode === "create"
            ? "Tambah File Baru ke Workspace"
            : `Ubah Nama / Path File: ${renameSourcePath ?? ""}`
        }
        description="Masukkan path file relatif (contoh: levels.js, utils/helper.js, styles/board.css, data/questions.json). Mendukung hingga 50 file."
        confirmText={fileModalMode === "create" ? "Buat File" : "Simpan Nama Baru"}
      >
        <div className="space-y-4">
          {fileModalError && (
            <Alert variant="fail" title="Path File Tidak Valid" description={fileModalError} dismissible={false} />
          )}

          <InputField
            label="Path File Relatif"
            requiredMark
            placeholder="Contoh: js/levels.js atau data/questions.json"
            value={filePathInput}
            onChange={(e) => setFilePathInput(e.target.value)}
            fullWidth
          />

          {fileModalMode === "create" && (
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-[#606876]">Contoh Cepat Template File:</span>
              <div className="flex flex-wrap gap-1.5">
                {["levels.js", "utils/helper.js", "styles/animations.css", "data/questions.json"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFilePathInput(preset)}
                    className="cursor-pointer rounded border border-[#D1D3D8] bg-[#FAFCFF] px-2 py-1 font-mono text-[11px] text-[#277BC0] hover:border-[#277BC0] hover:bg-[#E9F2F9]"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Dialog>

      {/* Dialog Konfirmasi Reset ke Kode Template */}
      <DialogConfirmation
        open={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={handleResetTemplateFiles}
        isLoading={isResettingFiles}
        variant="danger"
        title="Reset ke Starter Code Template?"
        description="Seluruh perubahan kode di index.html, style.css, dan script.js akan dikembalikan ke kode bawaan template. Konfigurasi warna, gambar, audio, dan soal Anda TIDAK akan terhapus."
        confirmText="Ya, Reset Kode"
      />

      {/* Dialog Konfirmasi Publikasi Versi */}
      <DialogConfirmation
        open={isPublishConfirmOpen}
        onClose={() => setIsPublishConfirmOpen(false)}
        onConfirm={handlePublishVersion}
        isLoading={isPublishing}
        title={`Publikasikan Versi v${versionDetail.version}?`}
        description="Saat dipublikasikan, seluruh file di workspace beserta konfigurasi akan disimpan dengan checksum SHA-256 dan status versi dikunci menjadi Published (Immutable) agar siap dipakai pada Quiz & Side Quest SMA."
        confirmText="Ya, Publikasikan"
      />
    </div>
  );
}

export default function StudioWorkspacePage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-[#E8E8E8] bg-white p-8 text-center text-xs text-[#606876]">
          Memuat ruang kerja Game Module Studio...
        </div>
      }
    >
      <StudioWorkspaceContent />
    </React.Suspense>
  );
}
