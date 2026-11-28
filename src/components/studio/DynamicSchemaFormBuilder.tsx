"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { SwitchButton } from "@/components/ui/SwitchButton";

interface JsonSchemaProperty {
  type?: string;
  title?: string;
  description?: string;
  default?: unknown;
  minimum?: number;
  maximum?: number;
  maxLength?: number;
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

/**
 * Merender formulir input secara otomatis dari `configSchema` JSON Schema milik 8 template game,
 * sehingga Guru tidak perlu mengedit kode atau JSON mentah secara manual.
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
    <div className="space-y-5">
      {propertyEntries.map(([key, prop]) => {
        const label = prop.title || key;
        const isRequired = requiredFields.has(key);
        const currentVal = value[key];

        // 1. Boolean field
        if (prop.type === "boolean") {
          const checked = Boolean(currentVal ?? prop.default ?? false);
          return (
            <div
              key={key}
              className="flex items-center justify-between rounded-lg border border-[#E8E8E8] bg-[#FAFCFF] px-4 py-3"
            >
              <div>
                <p className="text-xs font-semibold text-[#11181C]">{label}</p>
                {prop.description && <p className="text-[11px] text-[#606876]">{prop.description}</p>}
              </div>
              <SwitchButton
                checked={checked}
                disabled={disabled}
                onChange={(next) => updateField(key, next)}
              />
            </div>
          );
        }

        // 2. Integer / Number field
        if (prop.type === "integer" || prop.type === "number") {
          return (
            <InputField
              key={key}
              label={label}
              requiredMark={isRequired}
              type="number"
              min={prop.minimum}
              max={prop.maximum}
              disabled={disabled}
              value={currentVal !== undefined && currentVal !== null ? String(currentVal) : ""}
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
            <div key={key} className="space-y-2 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-3.5">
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
            <div key={key} className="space-y-2 rounded-xl border border-[#E8E8E8] bg-[#FAFCFF] p-3.5">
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

        // 6. Multiline String (contoh: buggyCode atau prompt panjang)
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
