"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Code2, Eye, Layers, Plus } from "lucide-react";
import { SandboxPreviewPlayer } from "@/components/studio/SandboxPreviewPlayer";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Dialog from "@/components/ui/Dialog";
import { InputField } from "@/components/ui/InputField";
import { getTemplatePreviewFiles, MOCK_GAME_TEMPLATES } from "@/data/mock-studio";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { CreateGameModuleSchema, type GameModuleDetailDto, type GameStarterFilesDto, type GameTemplateDetailDto, type GameTemplateListItemDto } from "@/types/game";

export default function TemplatesCatalogPage() {
  const router = useRouter();
  const [templates, setTemplates] = React.useState<GameTemplateListItemDto[]>(MOCK_GAME_TEMPLATES);
  const [selectedTemplate, setSelectedTemplate] = React.useState<GameTemplateListItemDto | null>(null);
  const [previewTemplate, setPreviewTemplate] = React.useState<GameTemplateListItemDto | null>(null);
  const [starterCache, setStarterCache] = React.useState<Record<string, GameStarterFilesDto>>({});
  const [isLoadingPreview, setIsLoadingPreview] = React.useState(false);

  // State Modal Buat Modul dari Template
  const [moduleName, setModuleName] = React.useState("");
  const [moduleSlug, setModuleSlug] = React.useState("");
  const [moduleDesc, setModuleDesc] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    apiFetch<GameTemplateListItemDto[]>("/api/game/templates")
      .then((res) => {
        if (active && Array.isArray(res.data) && res.data.length > 0) {
          setTemplates(res.data);
        }
      })
      .catch(() => {
        // Fallback ke MOCK_GAME_TEMPLATES
      });
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = (tpl: GameTemplateListItemDto) => {
    setSelectedTemplate(tpl);
    setModuleName(`Kuis ${tpl.name} SMA`);
    setModuleSlug(`kuis-${tpl.id.replace(/_/g, "-")}-${Math.floor(100 + Math.random() * 900)}`);
    setModuleDesc(tpl.description ?? "");
    setFormError(null);
  };

  const handleCreateFromTemplate = async () => {
    if (!selectedTemplate) return;
    setFormError(null);

    const parsed = CreateGameModuleSchema.safeParse({
      name: moduleName,
      slug: moduleSlug || undefined,
      description: moduleDesc || null,
      source: "template",
      templateId: selectedTemplate.id,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Data modul tidak valid.");
      return;
    }

    setIsCreating(true);
    try {
      const res = await apiFetch<GameModuleDetailDto>("/api/game/modules", {
        method: "POST",
        body: parsed.data,
      });
      const firstVersionId = res.data?.versions?.[0]?.id;
      if (firstVersionId) {
        router.push(`/modules/studio/${firstVersionId}`);
      } else if (res.data?.id) {
        router.push(`/modules/${res.data.id}`);
      } else {
        router.push("/modules");
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "SIMULATED_OFFLINE_SESSION") {
        // Di mode simulasi offline, langsung buka studio sample template yang sesuai
        const targetSampleVersion =
          selectedTemplate.id === "sorting"
            ? "11111111-1111-4111-8111-111111111704"
            : "11111111-1111-4111-8111-111111111702";
        router.push(`/modules/studio/${targetSampleVersion}?templateId=${selectedTemplate.id}`);
        return;
      }
      setFormError(error instanceof Error ? error.message : "Gagal membuat modul game baru.");
    } finally {
      setIsCreating(false);
    }
  };

  const openPreviewModal = async (tpl: GameTemplateListItemDto) => {
    setPreviewTemplate(tpl);
    if (starterCache[tpl.id]) return;

    setIsLoadingPreview(true);
    try {
      const detail = await apiFetch<GameTemplateDetailDto>(`/api/game/templates/${tpl.id}`);
      const files = detail.data?.starterFiles;
      if (files?.html && files?.css && files?.js) {
        setStarterCache((prev) => ({ ...prev, [tpl.id]: files }));
      }
    } catch {
      // Fallback ke preview offline di mock-studio.ts
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const previewFiles = React.useMemo(() => {
    if (previewTemplate && starterCache[previewTemplate.id]) {
      return starterCache[previewTemplate.id];
    }
    return getTemplatePreviewFiles(previewTemplate?.id ?? "multiple_choice");
  }, [previewTemplate, starterCache]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Badge color="primary-outline" size="sm">
              {templates.length} Built-in Game Engines
            </Badge>
          </div>
          <h1 className="text-2xl font-bold text-[#11181C]">Katalog Template Game</h1>
          <p className="mt-1 text-xs text-[#606876]">
            Pilih salah satu dari {templates.length} template untuk membuat modul game baru melalui Form Konfigurasi tanpa perlu menulis kode.
          </p>
        </div>
      </div>

      {/* Grid 8 Template */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {templates.map((tpl) => {
          const schemaProps = Object.keys(
            (tpl.configSchema?.properties as Record<string, unknown> | undefined) ?? {},
          );

          return (
            <Card key={tpl.id} padding={22} className="flex flex-col justify-between border-[#E8E8E8] bg-white">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E9F2F9] text-[#277BC0]">
                      <Layers size={18} />
                    </span>
                    <div>
                      <h2 className="text-base font-bold text-[#11181C]">{tpl.name}</h2>
                      <code className="text-[11px] text-[#606876]">{tpl.id}</code>
                    </div>
                  </div>
                  <Badge color={tpl.isActive ? "success-outline" : "disabled-outline"} size="sm">
                    {tpl.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed text-[#606876]">{tpl.description}</p>

                <div className="rounded-lg border border-[#E8E8E8] bg-[#FAFCFF] p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#3A3F48]">
                    <Code2 size={13} className="text-[#277BC0]" />
                    <span>Field Form Schema ({schemaProps.length}):</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {schemaProps.map((field) => (
                      <span
                        key={field}
                        className="rounded border border-[#D1D3D8] bg-white px-2 py-0.5 font-mono text-[11px] text-[#3A3F48]"
                      >
                        {field}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-[#E8E8E8] pt-4">
                <Button
                  variant="primary-outline"
                  leftIcon={<Eye size={14} />}
                  onClick={() => void openPreviewModal(tpl)}
                >
                  Coba Demo
                </Button>
                <Button
                  variant="primary"
                  fullWidth
                  leftIcon={<Plus size={15} />}
                  onClick={() => openCreateModal(tpl)}
                >
                  Gunakan Template
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Modal Buat Modul Baru dari Template */}
      <Dialog
        open={Boolean(selectedTemplate)}
        onClose={() => setSelectedTemplate(null)}
        onConfirm={handleCreateFromTemplate}
        isLoading={isCreating}
        title={`Buat Modul dari Template: ${selectedTemplate?.name ?? ""}`}
        description="Modul akan otomatis dibuat bersama draft versi 1.0.0 dan diarahkan ke Form Builder Studio."
        confirmText="Buat & Buka Studio"
      >
        <div className="space-y-4">
          {formError && <Alert variant="fail" title="Validasi Gagal" description={formError} dismissible={false} />}

          <InputField
            label="Nama Modul Game"
            requiredMark
            placeholder="Contoh: Kuis Logika Sorting Array"
            value={moduleName}
            onChange={(e) => setModuleName(e.target.value)}
            fullWidth
          />

          <InputField
            label="Slug Modul (URL Identifier)"
            placeholder="kuis-logika-sorting-array"
            value={moduleSlug}
            onChange={(e) => setModuleSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
            fullWidth
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3A3F48]">Deskripsi Modul</label>
            <textarea
              rows={3}
              value={moduleDesc}
              onChange={(e) => setModuleDesc(e.target.value)}
              placeholder="Tujuan pembelajaran atau ringkasan cara bermain..."
              className="w-full rounded-lg border border-[#BABEC6] bg-white p-2.5 text-xs text-[#3A3F48] focus:border-[#277BC0] focus:outline-none"
            />
          </div>
        </div>
      </Dialog>

      {/* Modal Live Preview Default Config Template */}
      <Dialog
        open={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        showConfirmButton={false}
        cancelText="Tutup Preview"
        title={`Demo Interaktif: ${previewTemplate?.name ?? ""}`}
        description="Menguji runtime defaultConfig template di dalam <iframe sandbox='allow-scripts'>."
        className="max-w-[760px]"
      >
        {previewTemplate && (
          isLoadingPreview && !starterCache[previewTemplate.id] ? (
            <div className="flex h-[360px] items-center justify-center rounded-xl border border-[#E8E8E8] bg-[#F8FAFC] text-xs text-[#606876]">
              Memuat engine template dari server...
            </div>
          ) : (
            <SandboxPreviewPlayer
              title={`Template Engine: ${previewTemplate.id}`}
              html={previewFiles.html}
              css={previewFiles.css}
              js={previewFiles.js}
              config={previewTemplate.defaultConfig}
              maxScore={100}
              height={420}
            />
          )
        )}
      </Dialog>
    </div>
  );
}
