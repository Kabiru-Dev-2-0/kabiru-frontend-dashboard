"use client";

import * as React from "react";
import { Card } from "@/components/ui/Card";
import { SelectField } from "@/components/ui/SelectField";
import { EDUCATION_LEVEL_CODES, type EducationLevelCode } from "@/types/auth";
import type { MaterialListItemDto, SubjectItemDto, TopicItemDto } from "@/types/learning";

interface CurriculumFilterBarProps {
  /** "topic" untuk halaman Materi & Topik; "material" untuk halaman Quiz & Practice */
  mode: "topic" | "material";
  selectedLevel: EducationLevelCode;
  /** Jika diisi (misal "SMA" untuk Practice), pemilih jenjang dikunci tanpa opsi SD/SMP */
  lockedLevel?: EducationLevelCode;
  subjects: SubjectItemDto[];
  topics: TopicItemDto[];
  materials?: MaterialListItemDto[];
  selectedSubjectId: string;
  selectedTopicId: string;
  selectedMaterialId?: string;
  onSelectLevel: (level: EducationLevelCode) => void;
  onSelectSubject: (subjectId: string) => void;
  onSelectTopic: (topicId: string) => void;
  onSelectMaterial?: (materialId: string) => void;
}

export function LevelSegmentedControl({
  value,
  onChange,
}: {
  value: EducationLevelCode;
  onChange: (level: EducationLevelCode) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Pilih Jenjang Pendidikan"
      className="grid h-[38px] grid-cols-3 gap-1 rounded-lg border border-[#D5DBE3] bg-[#F4F6F8] p-1"
    >
      {EDUCATION_LEVEL_CODES.map((lvl) => {
        const active = value === lvl;
        return (
          <button
            key={lvl}
            type="button"
            onClick={() => onChange(lvl)}
            className={[
              "cursor-pointer rounded-md border-0 text-xs font-semibold transition-colors",
              active
                ? "bg-[#2370AF] text-white"
                : "bg-transparent text-[#606876] hover:bg-white hover:text-[#11181C]",
            ].join(" ")}
          >
            {lvl}
          </button>
        );
      })}
    </div>
  );
}

export function CurriculumFilterBar({
  mode,
  selectedLevel,
  lockedLevel,
  subjects,
  topics,
  materials = [],
  selectedSubjectId,
  selectedTopicId,
  selectedMaterialId = "",
  onSelectLevel,
  onSelectSubject,
  onSelectTopic,
  onSelectMaterial,
}: CurriculumFilterBarProps) {
  const effectiveLevel = lockedLevel ?? selectedLevel;

  return (
    <Card padding={16} className="border-[#E8E8E8] bg-white">
      <div className="grid items-end gap-3.5 md:grid-cols-12">
        <div className={mode === "topic" ? "flex flex-col gap-2 md:col-span-3" : "flex flex-col gap-2 md:col-span-2"}>
          <label className="text-xs font-medium leading-5 text-[#3A3F48]">Jenjang</label>
          {lockedLevel ? (
            <div
              aria-label={`Jenjang terkunci: khusus ${lockedLevel}`}
              className="flex h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#2370AF]/25 bg-[#EFF6FC] px-3 text-xs font-semibold text-[#2370AF]"
            >
              <span>Khusus {lockedLevel}</span>
            </div>
          ) : (
            <LevelSegmentedControl value={selectedLevel} onChange={onSelectLevel} />
          )}
        </div>

        <div className={mode === "topic" ? "md:col-span-4" : "md:col-span-3"}>
          <SelectField
            label={`Mata Pelajaran (${effectiveLevel})`}
            fullWidth
            value={selectedSubjectId}
            onChange={onSelectSubject}
            placeholder={subjects.length === 0 ? "Belum ada mata pelajaran" : "Pilih mata pelajaran"}
            options={subjects.map((s) => ({
              label: s.name,
              value: s.id,
            }))}
          />
        </div>

        <div className={mode === "topic" ? "md:col-span-5" : "md:col-span-3"}>
          <SelectField
            label="Bab / Topik"
            fullWidth
            value={selectedTopicId}
            onChange={onSelectTopic}
            placeholder={topics.length === 0 ? "Belum ada topik" : "Pilih topik"}
            options={topics.map((t) => ({
              label: `Bab ${t.number}: ${t.title}`,
              value: t.id,
            }))}
          />
        </div>

        {mode === "material" && (
          <div className="md:col-span-4">
            <SelectField
              label="Materi Bacaan"
              fullWidth
              value={selectedMaterialId}
              onChange={(val) => onSelectMaterial?.(val)}
              placeholder={materials.length === 0 ? "Belum ada materi" : "Pilih materi"}
              options={materials.map((m) => ({
                label: `Materi ${m.number}: ${m.title}`,
                value: m.id,
              }))}
            />
          </div>
        )}
      </div>
    </Card>
  );
}
