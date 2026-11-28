"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import Editor from "@monaco-editor/react";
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
  Layers,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Rocket,
  Save,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DynamicSchemaFormBuilder } from "@/components/studio/DynamicSchemaFormBuilder";
import { SandboxPreviewPlayer } from "@/components/studio/SandboxPreviewPlayer";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Breadcrumbs } from "@/components/ui/BreadCrumbs";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import DialogConfirmation from "@/components/ui/DialogConfirmation";
import { InputField } from "@/components/ui/InputField";
import {
  DEFAULT_CUSTOM_STARTER_FILES,
  getMockVersionDetail,
  getTemplatePreviewFiles,
  MOCK_GAME_TEMPLATES,
} from "@/data/mock-studio";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { VirtualStudioFile } from "@/lib/game-bridge";
import {
  MAX_MODULE_VERSION_BYTES,
  RelativeFilePathSchema,
  type GameModuleVersionDetailDto,
  type GameTemplateListItemDto,
} from "@/types/game";

function inferMimeType(relativePath: string): string {
  const lower = relativePath.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
  if (lower.endsWith(".css")) return "text/css";
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
  if (lower.endsWith(".json")) return "application/json";
  if (lower.endsWith(".svg")) return "image/svg+xml";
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
  if (lower.endsWith(".svg") || lower.endsWith(".xml")) return "xml";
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
  if (lower.endsWith(".svg")) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n  <circle cx="50" cy="50" r="40" fill="#277BC0" />\n</svg>\n`;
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

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function StudioWorkspaceContent() {
  const params = useParams<{ versionId: string }>();
  const searchParams = useSearchParams();
  const { canCreateCustomModule } = useAuth();

  const versionId = params.versionId;
  const overrideTemplateId = searchParams.get("templateId");
  const uploadInputRef = React.useRef<HTMLInputElement | null>(null);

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
  const [templateMeta, setTemplateMeta] = React.useState<GameTemplateListItemDto | null>(
    () => MOCK_GAME_TEMPLATES.find((t) => t.id === initialDetail.templateId) ?? MOCK_GAME_TEMPLATES[0],
  );

  // State Form Konfigurasi (Mode Template)
  const [configState, setConfigState] = React.useState<Record<string, unknown>>(initialDetail.config);
  const [maxScore, setMaxScore] = React.useState<number>(() => {
    const m = initialDetail.manifest as Record<string, unknown> | null;
    return typeof m?.max_score === "number" ? m.max_score : 100;
  });

  // State VS Code Multi-File Workspace (hingga 50 file)
  const [workspaceFiles, setWorkspaceFiles] = React.useState<VirtualStudioFile[]>(buildStarterWorkspaceFiles);
  const [openTabs, setOpenTabs] = React.useState<string[]>(["index.html", "style.css", "script.js"]);
  const [activeFilePath, setActiveFilePath] = React.useState<string>("index.html");
  const [isExplorerOpen, setIsExplorerOpen] = React.useState<boolean>(true);

  // Modal Tambah / Rename File
  const [fileModalMode, setFileModalMode] = React.useState<"create" | "rename" | null>(null);
  const [filePathInput, setFilePathInput] = React.useState<string>("");
  const [renameSourcePath, setRenameSourcePath] = React.useState<string | null>(null);
  const [fileModalError, setFileModalError] = React.useState<string | null>(null);

  // Status operasi
  const [isSaving, setIsSaving] = React.useState(false);
  const [isPublishing, setIsPublishing] = React.useState(false);
  const [isPublishConfirmOpen, setIsPublishConfirmOpen] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "fail" | "warning"; message: string } | null>(
    null,
  );

  React.useEffect(() => {
    let active = true;

    async function loadVersionFromGateway() {
      try {
        const res = await apiFetch<GameModuleVersionDetailDto>(`/api/game/versions/${versionId}`);
        if (!active || !res.data) return;

        const v = res.data;
        setVersionDetail(v);
        setConfigState(v.config ?? {});

        const manifestMax = (v.manifest as Record<string, unknown> | null)?.max_score;
        if (typeof manifestMax === "number") setMaxScore(manifestMax);

        if (Array.isArray(v.files) && v.files.length > 0) {
          const loadedFiles: VirtualStudioFile[] = v.files.map((f) => ({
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

          // Pastikan ada minimal 1 entrypoint HTML
          if (!loadedFiles.some((f) => f.isEntrypoint)) {
            const idxHtml = loadedFiles.find((f) => f.relativePath === "index.html" || f.relativePath.endsWith(".html"));
            if (idxHtml) idxHtml.isEntrypoint = true;
          }

          setWorkspaceFiles(loadedFiles);
          const initialPaths = loadedFiles.slice(0, 5).map((f) => f.relativePath);
          setOpenTabs(initialPaths);
          setActiveFilePath(loadedFiles.find((f) => f.isEntrypoint)?.relativePath ?? loadedFiles[0].relativePath);
        }

        if (v.templateId) {
          const localTpl = MOCK_GAME_TEMPLATES.find((t) => t.id === v.templateId);
          if (localTpl) setTemplateMeta(localTpl);

          const tplRes = await apiFetch<GameTemplateListItemDto>(`/api/game/templates/${v.templateId}`).catch(
            () => null,
          );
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
  }, [versionId]);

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

  const templatePreviewBundle = React.useMemo(
    () => getTemplatePreviewFiles(versionDetail.templateId),
    [versionDetail.templateId],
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
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const text = await file.text();
      uploaded.push({
        relativePath: cleanName,
        content: text,
        mimeType: file.type || inferMimeType(cleanName),
        isEntrypoint: false,
      });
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
      message: `${uploaded.length} file berhasil diimpor ke workspace Monaco Editor.`,
    });
  };

  const handleSaveDraft = async () => {
    setFeedback(null);
    setIsSaving(true);

    try {
      if (isCustomMode) {
        if (totalWorkspaceBytes > MAX_MODULE_VERSION_BYTES) {
          setFeedback({
            type: "fail",
            message: "Total ukuran seluruh file melebihi batas 5 MB per versi modul.",
          });
          setIsSaving(false);
          return;
        }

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
              source: "custom",
              template_id: null,
              entry: {
                html: entryHtml,
                ...(firstCss ? { css: firstCss } : {}),
                ...(firstJs ? { js: firstJs } : {}),
              },
              max_score: maxScore,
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
        setFeedback({
          type: "success",
          message: `${workspaceFiles.length} file kode custom & manifest berhasil disimpan ke server.`,
        });
      } else {
        const res = await apiFetch<GameModuleVersionDetailDto>(`/api/game/versions/${versionId}/config`, {
          method: "PATCH",
          body: { config: configState },
        });
        if (res.data) setVersionDetail(res.data);
        setFeedback({ type: "success", message: "Konfigurasi form template berhasil disimpan ke draft." });
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        setFeedback({
          type: "success",
          message: "Perubahan draft tersimpan di memori sesi & langsung diterapkan ke Live Sandbox Preview.",
        });
      } else {
        setFeedback({
          type: "fail",
          message: error instanceof Error ? error.message : "Gagal menyimpan perubahan draft.",
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublishVersion = async () => {
    setFeedback(null);
    setIsPublishing(true);

    try {
      if (!isPublished) {
        await handleSaveDraft();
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
                  ? `Custom IDE (${workspaceFiles.length}/50 File)`
                  : `Template (${versionDetail.templateId})`}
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
              <Button
                variant="primary-outline"
                disabled={isSaving || (isCustomMode && !canCreateCustomModule)}
                onClick={handleSaveDraft}
                leftIcon={<Save size={15} />}
              >
                {isSaving ? "Menyimpan..." : "Simpan Draft"}
              </Button>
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
            <Button
              variant="primary-outline"
              onClick={() =>
                setVersionDetail((prev) => ({
                  ...prev,
                  status: "draft",
                }))
              }
            >
              Buka Kunci Edit (Draft Mode)
            </Button>
            <Link href={`/modules/${versionDetail.gameModuleId}`} className="no-underline">
              <Button variant="primary">Kelola Versi</Button>
            </Link>
          </div>
        </div>
      )}

      {/* Split Workspace Fullscreen: Panel Kiri (IDE / Form, 8 kolom) & Panel Kanan (Live Sandbox Preview, 4 kolom) */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* PANEL KIRI: Dynamic Form Builder (Template) ATAU VS Code Multi-File IDE (Custom) */}
        <div className="space-y-4 lg:col-span-8">
          <Card padding={18} className="border-[#E8E8E8] bg-white">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E8E8] pb-3">
              <div className="flex items-center gap-2">
                {isCustomMode && (
                  <button
                    type="button"
                    onClick={() => setIsExplorerOpen((prev) => !prev)}
                    title={isExplorerOpen ? "Sembunyikan Explorer File" : "Tampilkan Explorer File"}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#D1D3D8] bg-[#FAFCFF] text-[#277BC0] hover:bg-[#E9F2F9]"
                  >
                    {isExplorerOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
                  </button>
                )}
                {isCustomMode ? (
                  <Code2 size={18} className="text-[#3674B5]" />
                ) : (
                  <Layers size={18} className="text-[#277BC0]" />
                )}
                <div>
                  <h2 className="text-sm font-bold text-[#11181C]">
                    {isCustomMode
                      ? "Multi-File Studio IDE (Monaco Editor)"
                      : `Form Konfigurasi Template: ${templateMeta?.name ?? versionDetail.templateId}`}
                  </h2>
                  <p className="text-[11px] text-[#606876]">
                    {isCustomMode
                      ? `Hingga 50 file (.html, .css, .js, .json). SDK: window.Kabiru.readJson("data.json") • Ukuran: ${formatByteSize(totalWorkspaceBytes)} / 5 MB`
                      : "Setiap perubahan form di bawah langsung memperbarui Live Sandbox Preview di sebelah kanan."}
                  </p>
                </div>
              </div>

              <div className="flex items-end gap-2">
                {isCustomMode && !isPublished && canCreateCustomModule && (
                  <>
                    <input
                      ref={uploadInputRef}
                      type="file"
                      multiple
                      accept=".html,.htm,.css,.js,.mjs,.json,.svg,.txt,.md"
                      onChange={handleUploadLocalFiles}
                      className="hidden"
                    />
                    <Button
                      variant="primary-outline"
                      leftIcon={<Upload size={14} />}
                      onClick={() => uploadInputRef.current?.click()}
                    >
                      Impor File
                    </Button>
                    <Button variant="primary" leftIcon={<FilePlus size={14} />} onClick={openCreateFileModal}>
                      + File Baru
                    </Button>
                  </>
                )}

                <div className="w-24">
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
            </div>

            {!isCustomMode ? (
              <DynamicSchemaFormBuilder
                schema={templateMeta?.configSchema ?? {}}
                value={configState}
                onChange={setConfigState}
                disabled={isPublished}
              />
            ) : (
              <div className="space-y-3">
                {!canCreateCustomModule && (
                  <Alert
                    variant="warning"
                    title="Mode Baca (Role Guru)"
                    description="Penyimpanan file kode custom (PUT /game/versions/:id/files) hanya diizinkan untuk role Developer atau Admin."
                    dismissible={false}
                  />
                )}

                {/* VS Code Layout: Collapsible Explorer Sidebar (220px) + Tab Bar & Wide Monaco Editor */}
                <div className="flex overflow-hidden rounded-xl border border-[#2D3139] bg-[#1E1E1E]">
                  {/* Sidebar File Explorer */}
                  {isExplorerOpen && (
                    <aside className="flex w-[220px] shrink-0 flex-col border-r border-[#2D3139] bg-[#181A1F]">
                      <div className="flex items-center justify-between border-b border-[#2D3139] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                        <div className="flex items-center gap-1.5">
                          <FolderOpen size={13} className="text-[#6ADCFC]" />
                          <span>Explorer ({workspaceFiles.length}/50)</span>
                        </div>
                        {!isPublished && canCreateCustomModule && (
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

                      <ul className="m-0 max-h-[600px] flex-1 list-none space-y-0.5 overflow-y-auto p-1.5">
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
                                  isSelected
                                    ? "bg-[#277BC0]/25 font-semibold text-white"
                                    : "text-[#D1D5DB] hover:bg-white/5",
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

                                {!isPublished && canCreateCustomModule && (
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

                  {/* Area Kanan: Open Tabs Bar + Large Monaco Editor */}
                  <div className="flex min-w-0 flex-1 flex-col">
                    {/* Open Tabs Bar ala VS Code */}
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

                    {/* Breadcrumb File Aktif & Info Bahasa */}
                    {activeFile && (
                      <div className="flex items-center justify-between border-b border-[#2D3139] bg-[#1E1E1E] px-3.5 py-1.5 text-[11px] text-[#9CA3AF]">
                        <span className="font-mono">{activeFile.relativePath}</span>
                        <span>
                          Bahasa:{" "}
                          <strong className="text-[#6ADCFC]">{inferMonacoLanguage(activeFile.relativePath)}</strong> •{" "}
                          {formatByteSize(new Blob([activeFile.content]).size)}
                        </span>
                      </div>
                    )}

                    {/* Monaco Editor Instance (Diperbesar ke 620px) */}
                    {activeFile ? (
                      <Editor
                        height="620px"
                        path={activeFile.relativePath}
                        language={inferMonacoLanguage(activeFile.relativePath)}
                        theme="vs-dark"
                        value={activeFile.content}
                        onChange={(val) => handleUpdateActiveFileContent(val ?? "")}
                        options={{
                          readOnly: isPublished || !canCreateCustomModule,
                          minimap: { enabled: true },
                          fontSize: 13,
                          wordWrap: "on",
                          scrollBeyondLastLine: false,
                          automaticLayout: true,
                          tabSize: 2,
                        }}
                      />
                    ) : (
                      <div className="flex h-[620px] items-center justify-center text-xs text-[#9CA3AF]">
                        Pilih atau buat file di Explorer sebelah kiri.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* PANEL KANAN: Live Iframe Sandbox Preview + Event Bridge Console (4 kolom) */}
        <div className="lg:col-span-4">
          <SandboxPreviewPlayer
            title={`Sandbox Runtime: ${versionDetail.moduleSlug} (v${versionDetail.version})`}
            html={isCustomMode ? (entrypointHtmlFile?.content ?? "") : templatePreviewBundle.html}
            css={isCustomMode ? "" : templatePreviewBundle.css}
            js={isCustomMode ? "" : templatePreviewBundle.js}
            files={isCustomMode ? workspaceFiles : undefined}
            config={configState}
            maxScore={maxScore}
            height={470}
            showEventLog
          />
        </div>
      </div>

      {/* Modal Tambah File Baru / Rename File */}
      <Dialog
        open={Boolean(fileModalMode)}
        onClose={() => setFileModalMode(null)}
        onConfirm={handleConfirmFileModal}
        title={fileModalMode === "create" ? "Tambah File Baru ke Workspace" : `Ubah Nama / Path File: ${renameSourcePath ?? ""}`}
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
                {["levels.js", "utils/helper.js", "styles/animations.css", "data/questions.json", "assets/icon.svg"].map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFilePathInput(preset)}
                      className="cursor-pointer rounded border border-[#D1D3D8] bg-[#FAFCFF] px-2 py-1 font-mono text-[11px] text-[#277BC0] hover:border-[#277BC0] hover:bg-[#E9F2F9]"
                    >
                      + {preset}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}
        </div>
      </Dialog>

      {/* Dialog Konfirmasi Publikasi Versi */}
      <DialogConfirmation
        open={isPublishConfirmOpen}
        onClose={() => setIsPublishConfirmOpen(false)}
        onConfirm={handlePublishVersion}
        isLoading={isPublishing}
        title={`Publikasikan Versi v${versionDetail.version}?`}
        description="Saat dipublikasikan, seluruh file di workspace akan disimpan beserta checksum SHA-256 dan status versi dikunci menjadi Published (Immutable) agar siap dipakai pada Quiz & Side Quest SMA."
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
