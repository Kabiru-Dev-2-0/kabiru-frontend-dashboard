"use client";

import * as React from "react";
import {
  Bold,
  Code2,
  Columns2,
  Eye,
  Heading2,
  List,
  PenLine,
  Quote,
  Save,
  Table2,
} from "lucide-react";
import { MarkdownPreview } from "@/components/kurikulum/MarkdownPreview";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InputField } from "@/components/ui/InputField";
import { SelectField } from "@/components/ui/SelectField";
import { CreateMaterialSchema, type ContentStatusDto } from "@/types/learning";

export interface MaterialWorkspaceValues {
  id?: string;
  number: number;
  title: string;
  description: string;
  learningOutcome: string;
  summary: string;
  content: string;
  status: ContentStatusDto;
}

interface MaterialEditorWorkspaceProps {
  mode: "create" | "edit";
  topicId: string;
  initialValues: MaterialWorkspaceValues;
  isSaving: boolean;
  onCancel: () => void;
  onSave: (values: MaterialWorkspaceValues) => Promise<void>;
}

const DEFAULT_MARKDOWN_TEMPLATE = `# Judul Materi

## Pengenalan Konsep
Tuliskan penjelasan inti materi di sini dengan bahasa yang mudah dipahami siswa.

## Contoh Kode
\`\`\`python
def contoh_fungsi(nilai):
    return nilai * 2

print(contoh_fungsi(5))
\`\`\`

> **Tips Penting:** Tambahkan catatan ringkas agar siswa tidak salah konsep.

## Latihan Berpikir
Ajukan 1 pertanyaan refleksi untuk membantu siswa memahami konsep sebelum masuk ke latihan.
`;

export function MaterialEditorWorkspace({
  mode,
  topicId,
  initialValues,
  isSaving,
  onCancel,
  onSave,
}: MaterialEditorWorkspaceProps) {
  const [number, setNumber] = React.useState(initialValues.number);
  const [title, setTitle] = React.useState(initialValues.title);
  const [description, setDescription] = React.useState(initialValues.description);
  const [learningOutcome, setLearningOutcome] = React.useState(initialValues.learningOutcome);
  const [summary, setSummary] = React.useState(initialValues.summary);
  const [content, setContent] = React.useState(
    initialValues.content || (mode === "create" ? DEFAULT_MARKDOWN_TEMPLATE : ""),
  );
  const [status, setStatus] = React.useState<ContentStatusDto>(initialValues.status);
  const [viewMode, setViewMode] = React.useState<"write" | "split" | "preview">("split");
  const [validationError, setValidationError] = React.useState<string | null>(null);

  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const insertSnippet = (before: string, after = "", placeholder = "") => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}\n${before}${placeholder}${after}`);
      return;
    }

    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(next);

    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + selected.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = CreateMaterialSchema.safeParse({
      topicId,
      number,
      title,
      description: description.trim() || null,
      learningOutcome: learningOutcome.trim() || null,
      summary: summary.trim() || null,
      content,
      status,
    });

    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? "Periksa kembali isian materi.");
      return;
    }

    if (content.length > 100_000) {
      setValidationError("Konten Markdown melebihi batas maksimal 100.000 karakter.");
      return;
    }

    setValidationError(null);
    await onSave({
      id: initialValues.id,
      number: parsed.data.number,
      title: parsed.data.title,
      description: description.trim(),
      learningOutcome: learningOutcome.trim(),
      summary: summary.trim(),
      content: parsed.data.content,
      status: parsed.data.status,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {validationError && (
        <div className="rounded-xl border border-[#FBC4C7] bg-[#FFF5F5] px-4 py-3 text-xs font-medium text-[#C81E27]">
          {validationError}
        </div>
      )}

      {/* Card 1: Informasi Dasar Materi */}
      <Card padding={20} className="space-y-4 border-[#E8E8E8] bg-white">
        <div className="grid gap-3.5 sm:grid-cols-12">
          <div className="sm:col-span-2">
            <InputField
              label="No. Urut"
              type="number"
              min={1}
              value={String(number)}
              onChange={(e) => setNumber(Math.max(1, Number(e.target.value) || 1))}
              fullWidth
            />
          </div>
          <div className="sm:col-span-7">
            <InputField
              label="Judul Materi"
              requiredMark
              placeholder="Contoh: Pengenalan Array & Kompleksitas Waktu"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              fullWidth
            />
          </div>
          <div className="sm:col-span-3">
            <SelectField
              label="Status Publikasi"
              fullWidth
              value={status}
              onChange={(val) => setStatus(val as ContentStatusDto)}
              options={[
                { label: "Draft (Belum Tampil)", value: "draft" },
                { label: "Published (Tampil di LMS)", value: "published" },
                { label: "Archived (Diarsipkan)", value: "archived" },
              ]}
            />
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <InputField
            label="Deskripsi Singkat"
            placeholder="Ringkasan 1 kalimat tentang materi ini"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            fullWidth
          />
          <InputField
            label="Capaian Pembelajaran (Learning Outcome)"
            placeholder="Contoh: Siswa mampu memahami akses indeks O(1)"
            value={learningOutcome}
            onChange={(e) => setLearningOutcome(e.target.value)}
            fullWidth
          />
        </div>

        <InputField
          label="Ringkasan Materi (Opsional)"
          placeholder="Poin kunci yang ditampilkan di bagian rangkuman siswa"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          fullWidth
        />
      </Card>

      {/* Card 2: Editor Markdown Full-Page */}
      <Card padding={20} className="space-y-3 border-[#E8E8E8] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF1F5] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#11181C]">
              Konten Materi (Markdown) <span className="text-[#FB2C36]">*</span>
            </h2>
            <p className="text-[11px] text-[#888E9B]">
              {content.length.toLocaleString("id-ID")} / 100.000 karakter
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode !== "preview" && (
              <div className="inline-flex items-center gap-0.5 rounded-lg border border-[#E2E6EC] bg-[#F7F9FB] p-0.5">
                <button
                  type="button"
                  title="Sub-judul (##)"
                  onClick={() => insertSnippet("\n## ", "\n", "Sub-judul")}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#606876] hover:bg-white hover:text-[#11181C]"
                >
                  <Heading2 size={14} />
                </button>
                <button
                  type="button"
                  title="Tebal (**teks**)"
                  onClick={() => insertSnippet("**", "**", "teks penting")}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#606876] hover:bg-white hover:text-[#11181C]"
                >
                  <Bold size={14} />
                </button>
                <button
                  type="button"
                  title="Blok Kode Python"
                  onClick={() => insertSnippet("\n```python\n", "\n```\n", "print('Halo Kabiru')")}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#606876] hover:bg-white hover:text-[#11181C]"
                >
                  <Code2 size={14} />
                </button>
                <button
                  type="button"
                  title="Daftar Poin"
                  onClick={() => insertSnippet("\n- ", "\n- Poin kedua", "Poin pertama")}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#606876] hover:bg-white hover:text-[#11181C]"
                >
                  <List size={14} />
                </button>
                <button
                  type="button"
                  title="Catatan / Kutipan (>)"
                  onClick={() => insertSnippet("\n> ", "\n", "Catatan penting untuk siswa.")}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#606876] hover:bg-white hover:text-[#11181C]"
                >
                  <Quote size={14} />
                </button>
                <button
                  type="button"
                  title="Tabel Markdown"
                  onClick={() =>
                    insertSnippet(
                      "\n| Operasi | Kompleksitas |\n|---|---|\n| Akses indeks | O(1) |\n| Pencarian linear | O(n) |\n",
                    )
                  }
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#606876] hover:bg-white hover:text-[#11181C]"
                >
                  <Table2 size={14} />
                </button>
              </div>
            )}

            <div className="inline-flex items-center gap-0.5 rounded-lg border border-[#E2E6EC] bg-[#F4F6F8] p-0.5 text-[11px] font-medium">
              {[
                { id: "write" as const, label: "Tulis", icon: PenLine },
                { id: "split" as const, label: "Split", icon: Columns2 },
                { id: "preview" as const, label: "Preview", icon: Eye },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className={[
                      "inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border-0 px-2.5 transition-colors",
                      active
                        ? "bg-white font-semibold text-[#2370AF] shadow-2xs"
                        : "bg-transparent text-[#606876] hover:text-[#11181C]",
                    ].join(" ")}
                  >
                    <Icon size={13} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className={viewMode === "split" ? "grid gap-4 lg:grid-cols-2" : ""}>
          {viewMode !== "preview" && (
            <textarea
              ref={textareaRef}
              rows={20}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="# Judul Materi&#10;&#10;Tuliskan pembahasan menggunakan format Markdown..."
              className="min-h-[460px] w-full resize-y rounded-lg border border-[#D5DBE3] bg-white p-4 font-mono text-[13px] leading-relaxed text-[#11181C] placeholder:text-[#888E9B] focus:border-[#277BC0] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#277BC0]"
            />
          )}

          {viewMode !== "write" && (
            <div className="min-h-[460px] max-h-[680px] overflow-y-auto rounded-lg border border-[#E2E6EC] bg-[#FAFCFF] p-5">
              <div className="mb-3 border-b border-[#ECEFF4] pb-2 text-[10px] font-semibold uppercase tracking-wider text-[#888E9B]">
                Preview Tampilan Siswa
              </div>
              <MarkdownPreview content={content} />
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#EEF1F5] pt-4">
          <Button type="button" variant="neutral" onClick={onCancel} disabled={isSaving}>
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSaving || !topicId}
            leftIcon={<Save size={15} />}
          >
            {isSaving ? "Menyimpan..." : mode === "edit" ? "Simpan Perubahan" : "Simpan Materi"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
