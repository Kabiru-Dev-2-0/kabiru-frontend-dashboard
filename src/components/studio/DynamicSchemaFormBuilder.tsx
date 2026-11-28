"use client";

import * as React from "react";
import { Image as ImageIcon, LoaderCircle, Music, Palette, Plus, Trash2, Upload } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { SwitchButton } from "@/components/ui/SwitchButton";
import { apiFetch } from "@/lib/api-client";
import { MAX_GAME_AUDIO_BYTES, MAX_GAME_IMAGE_BYTES, type GameAssetSlotValue } from "@/types/game";
import type { AssetDetailDto } from "@/types/learning";

interface JsonSchemaProperty {
  type?: string;
  title?: string;
  description?: string;
  default?: unknown;
  nullable?: boolean;
  minimum?: number;
  maximum?: number;
  maxLength?: number;
  "x-ui-widget"?: "color" | "image-upload" | "audio-upload" | string;
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
  items?: {
    type?: string;
    properties?: Record<string, JsonSchemaProperty>;
  };
}

export interface DynamicSchemaFormBuilderProps {
  schema: Record<string, unknown>;
  value: Record<string, unknown>;
  onChange: (nextConfig: Record<string, unknown>) => void;
  disabled?: boolean;
}

const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const ALLOWED_AUDIO_MIMES = new Set(["audio/mpeg", "audio/ogg", "audio/wav", "audio/x-wav", "audio/mp3"]);
const HEX_COLOR_REGEX = /^#([0-9A-Fa-f]{6})$/;

export function sanitizeUploadFileName(rawName: string): string {
  const cleaned = rawName.trim().replace(/[^a-zA-Z0-9._-]/g, "-");
  return cleaned.slice(0, 140) || "asset.bin";
}

export function fileToBase64Content(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Gagal membaca file lokal."));
    reader.readAsDataURL(file);
  });
}

export async function uploadGameMediaAsset(file: File, kind: "image" | "audio"): Promise<AssetDetailDto> {
  const lowerName = file.name.toLowerCase();

  if (kind === "image") {
    if (lowerName.endsWith(".svg") || file.type === "image/svg+xml") {
      throw new Error("File .svg tidak diizinkan demi keamanan (XSS). Gunakan PNG, JPEG, atau WebP.");
    }
    if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
      throw new Error("Format gambar wajib PNG, JPEG, atau WebP.");
    }
    if (file.size > MAX_GAME_IMAGE_BYTES) {
      throw new Error("Ukuran gambar melebihi batas maksimal 2 MB.");
    }
  } else {
    if (!ALLOWED_AUDIO_MIMES.has(file.type) && !/\.(mp3|ogg|wav)$/i.test(lowerName)) {
      throw new Error("Format audio wajib MP3, OGG, atau WAV.");
    }
    if (file.size > MAX_GAME_AUDIO_BYTES) {
      throw new Error("Ukuran audio melebihi batas maksimal 3 MB.");
    }
  }

  const normalizedMime =
    kind === "audio" && (file.type === "audio/mp3" || (!file.type && lowerName.endsWith(".mp3")))
      ? "audio/mpeg"
      : kind === "audio" && (file.type === "audio/x-wav" || (!file.type && lowerName.endsWith(".wav")))
        ? "audio/wav"
        : file.type;

  const base64Content = await fileToBase64Content(file);

  const res = await apiFetch<AssetDetailDto>("/api/learning/assets", {
    method: "POST",
    body: {
      kind,
      folder: "game-assets",
      fileName: sanitizeUploadFileName(file.name),
      mimeType: normalizedMime,
      encoding: "base64",
      content: base64Content,
    },
  });

  if (!res.data?.id || !res.data?.publicUrl) {
    throw new Error("Response upload aset tidak mengembalikan ID dan URL publik.");
  }

  return res.data;
}

function MediaSlotUploader({
  label,
  description,
  kind,
  slotValue,
  disabled,
  onChange,
}: {
  label: string;
  description?: string;
  kind: "image" | "audio";
  slotValue: GameAssetSlotValue | null;
  disabled?: boolean;
  onChange: (next: GameAssetSlotValue | null) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  const acceptAttr =
    kind === "image" ? "image/png,image/jpeg,image/webp" : "audio/mpeg,audio/ogg,audio/wav";
  const maxLabel = kind === "image" ? "PNG/JPG/WebP • Maks 2 MB" : "MP3/OGG/WAV • Maks 3 MB";

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError(null);
    setIsUploading(true);
    try {
      const uploaded = await uploadGameMediaAsset(file, kind);
      onChange({
        assetId: uploaded.id,
        url: uploaded.publicUrl,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Gagal mengunggah file aset.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border border-[#E8E8E8] bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E9F2F9] text-[#277BC0]">
            {kind === "image" ? <ImageIcon size={14} /> : <Music size={14} />}
          </span>
          <div>
            <p className="text-xs font-semibold text-[#11181C]">{label}</p>
            <p className="text-[11px] text-[#606876]">{description || maxLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept={acceptAttr}
            disabled={disabled || isUploading}
            onChange={handleSelectFile}
            className="hidden"
          />
          <Button
            variant="primary-outline"
            disabled={disabled || isUploading}
            leftIcon={isUploading ? <LoaderCircle size={13} className="animate-spin" /> : <Upload size={13} />}
            onClick={() => inputRef.current?.click()}
          >
            {isUploading ? "Mengunggah..." : slotValue?.url ? "Ganti File" : "Pilih File"}
          </Button>
          {slotValue?.url && (
            <button
              type="button"
              disabled={disabled || isUploading}
              onClick={() => onChange(null)}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] hover:bg-[#FFEAEB] disabled:opacity-40"
              aria-label={`Hapus aset ${label}`}
              title="Hapus aset (kembali ke default template)"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {uploadError && (
        <Alert variant="fail" title="Upload Ditolak" description={uploadError} onClose={() => setUploadError(null)} />
      )}

      {slotValue?.url && (
        <div className="mt-2 rounded-lg border border-[#E8E8E8] bg-[#FAFCFF] p-2.5">
          {kind === "image" ? (
            <div className="flex items-center gap-3">
              <img
                src={slotValue.url}
                alt={label}
                className="h-12 w-16 rounded-md border border-[#D1D3D8] bg-white object-cover"
              />
              <code className="truncate font-mono text-[11px] text-[#3A3F48]" title={slotValue.url}>
                {slotValue.url}
              </code>
            </div>
          ) : (
            <div className="space-y-1.5">
              <audio controls src={slotValue.url} className="h-8 w-full" />
              <code className="block truncate font-mono text-[10px] text-[#606876]" title={slotValue.url}>
                {slotValue.url}
              </code>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ColorHexField({
  label,
  value,
  defaultColor = "#0284C7",
  disabled,
  onChange,
}: {
  label: string;
  value: unknown;
  defaultColor?: string;
  disabled?: boolean;
  onChange: (hex: string) => void;
}) {
  const normalizedHex =
    typeof value === "string" && HEX_COLOR_REGEX.test(value.trim())
      ? value.trim().toUpperCase()
      : HEX_COLOR_REGEX.test(defaultColor)
        ? defaultColor.toUpperCase()
        : "#0284C7";

  const [draftText, setDraftText] = React.useState<string>(normalizedHex);

  React.useEffect(() => {
    setDraftText(normalizedHex);
  }, [normalizedHex]);

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E8E8] bg-white px-3.5 py-2.5">
      <div className="flex items-center gap-2.5">
        <input
          type="color"
          disabled={disabled}
          value={normalizedHex}
          onChange={(e) => {
            const upper = e.target.value.toUpperCase();
            setDraftText(upper);
            onChange(upper);
          }}
          aria-label={label}
          className="h-8 w-10 cursor-pointer rounded border border-[#BABEC6] bg-white p-0.5 disabled:cursor-not-allowed"
        />
        <span className="text-xs font-semibold text-[#11181C]">{label}</span>
      </div>

      <input
        type="text"
        maxLength={7}
        disabled={disabled}
        value={draftText}
        onChange={(e) => {
          const next = e.target.value.toUpperCase();
          setDraftText(next);
          if (HEX_COLOR_REGEX.test(next)) {
            onChange(next);
          }
        }}
        onBlur={() => {
          if (!HEX_COLOR_REGEX.test(draftText)) {
            setDraftText(normalizedHex);
          }
        }}
        placeholder="#0284C7"
        className="h-8 w-24 rounded-lg border border-[#BABEC6] bg-[#FAFCFF] px-2.5 text-center font-mono text-xs font-semibold text-[#3A3F48] focus:border-[#277BC0] focus:outline-none"
      />
    </div>
  );
}

/**
 * Merender formulir kustomisasi secara otomatis & rekursif dari `configSchema` JSON Schema
 * (mendukung grup `theme`, `assets`, `gameplay`, `content` ala WordPress Customizer).
 */
export function DynamicSchemaFormBuilder({
  schema,
  value,
  onChange,
  disabled = false,
}: DynamicSchemaFormBuilderProps) {
  const properties = (schema?.properties as Record<string, JsonSchemaProperty> | undefined) ?? {};
  const requiredFields = new Set(Array.isArray(schema?.required) ? (schema.required as string[]) : []);
  const propertyEntries = Object.entries(properties);

  const updateField = (key: string, fieldVal: unknown) => {
    onChange({
      ...value,
      [key]: fieldVal,
    });
  };

  if (propertyEntries.length === 0) {
    return (
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[#3A3F48]">Konfigurasi JSON Template</label>
        <textarea
          disabled={disabled}
          rows={8}
          value={JSON.stringify(value, null, 2)}
          onChange={(e) => {
            try {
              const parsed = JSON.parse(e.target.value);
              if (typeof parsed === "object" && parsed !== null) {
                onChange(parsed as Record<string, unknown>);
              }
            } catch {
              // Tunggu JSON valid
            }
          }}
          className="w-full rounded-lg border border-[#BABEC6] bg-white p-3 font-mono text-xs text-[#3A3F48] focus:border-[#277BC0] focus:outline-none"
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {propertyEntries.map(([key, prop]) => {
        const label = prop.title || key;
        const isRequired = requiredFields.has(key);
        const currentVal = value[key];
        const uiWidget = prop["x-ui-widget"];

        // 0A. Widget Color Picker (Hex #RRGGBB)
        if (uiWidget === "color") {
          return (
            <ColorHexField
              key={key}
              label={label}
              value={currentVal}
              defaultColor={typeof prop.default === "string" ? prop.default : "#0284C7"}
              disabled={disabled}
              onChange={(hex) => updateField(key, hex)}
            />
          );
        }

        // 0B. Widget Upload Gambar / Audio ke R2 (POST /api/learning/assets)
        if (uiWidget === "image-upload" || uiWidget === "audio-upload") {
          const parsedSlot =
            currentVal && typeof currentVal === "object" && "url" in (currentVal as Record<string, unknown>)
              ? (currentVal as GameAssetSlotValue)
              : null;

          return (
            <MediaSlotUploader
              key={key}
              label={label}
              description={prop.description}
              kind={uiWidget === "image-upload" ? "image" : "audio"}
              slotValue={parsedSlot}
              disabled={disabled}
              onChange={(nextSlot) => updateField(key, nextSlot)}
            />
          );
        }

        // 0C. Grup Object Bersarang (theme, assets, gameplay, content) -> Render Rekursif
        if (prop.type === "object" && prop.properties) {
          const subRecord =
            currentVal && typeof currentVal === "object" && !Array.isArray(currentVal)
              ? (currentVal as Record<string, unknown>)
              : {};

          const isColorGrid = key === "theme";

          return (
            <section key={key} className="space-y-3 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-4">
              <div className="flex items-center gap-2 border-b border-[#E8E8E8] pb-2.5">
                {isColorGrid && <Palette size={15} className="text-[#277BC0]" />}
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#11181C]">{label}</h3>
              </div>

              {isColorGrid ? (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {Object.entries(prop.properties).map(([subKey, subProp]) => (
                    <ColorHexField
                      key={subKey}
                      label={subProp.title || subKey}
                      value={subRecord[subKey]}
                      defaultColor={typeof subProp.default === "string" ? subProp.default : "#0284C7"}
                      disabled={disabled}
                      onChange={(hex) => updateField(key, { ...subRecord, [subKey]: hex })}
                    />
                  ))}
                </div>
              ) : (
                <DynamicSchemaFormBuilder
                  schema={prop as unknown as Record<string, unknown>}
                  value={subRecord}
                  onChange={(nextSub) => updateField(key, nextSub)}
                  disabled={disabled}
                />
              )}
            </section>
          );
        }

        // 1. Boolean field
        if (prop.type === "boolean") {
          const checked = Boolean(currentVal ?? prop.default ?? false);
          return (
            <div
              key={key}
              className="flex items-center justify-between rounded-lg border border-[#E8E8E8] bg-white px-4 py-3"
            >
              <div>
                <p className="text-xs font-semibold text-[#11181C]">{label}</p>
                {prop.description && <p className="text-[11px] text-[#606876]">{prop.description}</p>}
              </div>
              <SwitchButton checked={checked} disabled={disabled} onChange={(next) => updateField(key, next)} />
            </div>
          );
        }

        // 2. Integer / Number field (mendukung step desimal seperti bgmVolume 0..1)
        if (prop.type === "integer" || prop.type === "number") {
          const fallbackVal = currentVal !== undefined && currentVal !== null ? currentVal : prop.default;
          return (
            <InputField
              key={key}
              label={label}
              requiredMark={isRequired}
              type="number"
              step={prop.type === "number" ? "0.1" : "1"}
              min={prop.minimum}
              max={prop.maximum}
              disabled={disabled}
              value={fallbackVal !== undefined && fallbackVal !== null ? String(fallbackVal) : ""}
              onChange={(e) => {
                const raw = e.target.value;
                updateField(key, raw === "" ? 0 : Number(raw));
              }}
              fullWidth
            />
          );
        }

        // 3. Array of strings / integers
        if (prop.type === "array" && (prop.items?.type === "string" || prop.items?.type === "integer")) {
          const isNumericItem = prop.items?.type === "integer";
          const arr = Array.isArray(currentVal) ? currentVal : [];

          return (
            <div key={key} className="space-y-2 rounded-xl border border-[#E8E8E8] bg-white p-3.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#3A3F48]">
                  {label}
                  {isRequired && <span className="ml-0.5 text-[#FB2C36]">*</span>}
                </label>
                <Button
                  variant="primary-outline"
                  disabled={disabled}
                  leftIcon={<Plus size={14} />}
                  onClick={() => updateField(key, [...arr, isNumericItem ? 0 : `Item ${arr.length + 1}`])}
                >
                  Tambah Baris
                </Button>
              </div>

              <div className="space-y-2">
                {arr.map((item, idx) => (
                  <div key={`${key}-${idx}`} className="flex items-center gap-2">
                    <span className="w-7 shrink-0 text-center font-mono text-xs font-semibold text-[#606876]">
                      #{idx}
                    </span>
                    <input
                      type={isNumericItem ? "number" : "text"}
                      disabled={disabled}
                      value={String(item ?? "")}
                      onChange={(e) => {
                        const nextArr = [...arr];
                        nextArr[idx] = isNumericItem ? Number(e.target.value) : e.target.value;
                        updateField(key, nextArr);
                      }}
                      className="h-9 flex-1 rounded-lg border border-[#BABEC6] bg-white px-3 text-xs text-[#3A3F48] focus:border-[#277BC0] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={disabled || arr.length <= 1}
                      onClick={() => updateField(key, arr.filter((_, i) => i !== idx))}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] hover:bg-[#FFEAEB] disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={`Hapus baris ${idx}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        // 4. Array of objects (contoh: Drag & Drop pairs { item, target })
        if (prop.type === "array" && prop.items?.type === "object" && prop.items?.properties) {
          const subProps = Object.keys(prop.items.properties);
          const pairs = Array.isArray(currentVal) ? (currentVal as Array<Record<string, unknown>>) : [];

          return (
            <div key={key} className="space-y-2 rounded-xl border border-[#E8E8E8] bg-white p-3.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#3A3F48]">
                  {label}
                  {isRequired && <span className="ml-0.5 text-[#FB2C36]">*</span>}
                </label>
                <Button
                  variant="primary-outline"
                  disabled={disabled}
                  leftIcon={<Plus size={14} />}
                  onClick={() => {
                    const emptyObj: Record<string, string> = {};
                    for (const sp of subProps) emptyObj[sp] = "";
                    updateField(key, [...pairs, emptyObj]);
                  }}
                >
                  Tambah Pasangan
                </Button>
              </div>

              <div className="space-y-2">
                {pairs.map((rowObj, idx) => (
                  <div key={`${key}-pair-${idx}`} className="flex items-center gap-2">
                    {subProps.map((sp) => (
                      <input
                        key={sp}
                        type="text"
                        disabled={disabled}
                        placeholder={sp}
                        value={String(rowObj?.[sp] ?? "")}
                        onChange={(e) => {
                          const nextPairs = [...pairs];
                          nextPairs[idx] = { ...nextPairs[idx], [sp]: e.target.value };
                          updateField(key, nextPairs);
                        }}
                        className="h-9 flex-1 rounded-lg border border-[#BABEC6] bg-white px-3 text-xs text-[#3A3F48] focus:border-[#277BC0] focus:outline-none"
                      />
                    ))}
                    <button
                      type="button"
                      disabled={disabled || pairs.length <= 1}
                      onClick={() => updateField(key, pairs.filter((_, i) => i !== idx))}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E8E8E8] bg-white text-[#FB2C36] hover:bg-[#FFEAEB] disabled:opacity-40"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        // 5. Nested Array/Object lainnya (contoh: grid 2D pada Maze Runner)
        if (prop.type === "array" || prop.type === "object") {
          return (
            <div key={key} className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3A3F48]">
                {label} (Format JSON)
                {isRequired && <span className="ml-0.5 text-[#FB2C36]">*</span>}
              </label>
              <textarea
                rows={4}
                disabled={disabled}
                defaultValue={JSON.stringify(currentVal ?? [], null, 2)}
                onBlur={(e) => {
                  try {
                    updateField(key, JSON.parse(e.target.value));
                  } catch {
                    // Biarkan nilai lama jika JSON tidak valid
                  }
                }}
                className="w-full rounded-lg border border-[#BABEC6] bg-white p-2.5 font-mono text-xs text-[#3A3F48] focus:border-[#277BC0] focus:outline-none"
              />
            </div>
          );
        }

        // 6. Multiline String
        if (key === "buggyCode" || (prop.maxLength && prop.maxLength >= 500)) {
          return (
            <div key={key} className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3A3F48]">
                {label}
                {isRequired && <span className="ml-0.5 text-[#FB2C36]">*</span>}
              </label>
              <textarea
                rows={4}
                disabled={disabled}
                value={String(currentVal ?? "")}
                onChange={(e) => updateField(key, e.target.value)}
                className="w-full rounded-lg border border-[#BABEC6] bg-white p-2.5 font-mono text-xs text-[#3A3F48] focus:border-[#277BC0] focus:outline-none"
              />
            </div>
          );
        }

        // 7. Default String Input
        return (
          <InputField
            key={key}
            label={label}
            requiredMark={isRequired}
            disabled={disabled}
            value={String(currentVal ?? "")}
            onChange={(e) => updateField(key, e.target.value)}
            fullWidth
          />
        );
      })}
    </div>
  );
}
