import { z } from "zod";
import { EDUCATION_LEVEL_CODES, type EducationLevelCode } from "@/types/auth";
import { isWithinJsonByteLimit } from "@/types/game";

export const MAX_JSONB_BYTES = 32 * 1024; // 32 KB

export type ContentStatusDto = "draft" | "published" | "archived";
export type DifficultyTypeDto = "easy" | "medium" | "hard";
export type BloomLevelDto = "remember" | "understand" | "apply" | "analyze" | "evaluate" | "create";
export type AssetKindDto = "image" | "audio" | "script" | "bundle" | "document";
export type HintTypeDto = "pseudocode" | "cloze_code" | "full_code";
export type QuestionTypeDto =
  | "multiple_choice"
  | "fill_blank"
  | "drag_drop"
  | "sorting"
  | "true_false"
  | "multi_select"
  | "checkbox"
  | "pattern_painter"
  | "maze_runner"
  | "code_debugger"
  | "case_study";

export const ContentStatusSchema = z.enum(["draft", "published", "archived"]);
export const DifficultyTypeSchema = z.enum(["easy", "medium", "hard"]);
export const BloomLevelSchema = z.enum(["remember", "understand", "apply", "analyze", "evaluate", "create"]);
export const HintTypeSchema = z.enum(["pseudocode", "cloze_code", "full_code"]);
export const QuestionTypeSchema = z.enum([
  "multiple_choice",
  "fill_blank",
  "drag_drop",
  "sorting",
  "true_false",
  "multi_select",
  "checkbox",
  "pattern_painter",
  "maze_runner",
  "code_debugger",
  "case_study",
]);

export const CreateSubjectSchema = z.object({
  educationLevelCode: z.enum(EDUCATION_LEVEL_CODES).default("SMA"),
  name: z.string().trim().min(2, "Nama mata pelajaran minimal 2 karakter").max(150),
});

export const CreateTopicSchema = z.object({
  subjectId: z.string().uuid("Pilih mata pelajaran yang valid"),
  number: z.number().int().min(1, "Nomor urut minimal 1"),
  title: z.string().trim().min(3, "Judul topik minimal 3 karakter").max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  status: ContentStatusSchema.default("draft"),
});

export const CreateMaterialSchema = z.object({
  topicId: z.string().uuid("Pilih topik yang valid"),
  number: z.number().int().min(1, "Nomor urut minimal 1"),
  title: z.string().trim().min(3, "Judul materi minimal 3 karakter").max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  learningOutcome: z.string().trim().max(1000).nullable().optional(),
  content: z.string().trim().min(1, "Konten materi wajib diisi"),
  summary: z.string().trim().max(2000).nullable().optional(),
  status: ContentStatusSchema.default("draft"),
});

export const HintItemInputSchema = z.object({
  level: z.number().int().min(1).max(3),
  type: HintTypeSchema,
  content: z.string().trim().min(1, "Isi hint tidak boleh kosong").max(10_000),
});

export const TestCaseItemInputSchema = z.object({
  input: z.string().min(1, "Input test case wajib diisi").max(5000),
  expectedOutput: z.string().min(1, "Expected output wajib diisi").max(5000),
  weight: z.number().int().min(1).max(100).default(1),
  isHidden: z.boolean().default(false),
});

export const CreateTestSchema = z.object({
  materialId: z.string().uuid("Pilih materi yang valid"),
  gameModuleVersionId: z.string().uuid("Format UUID versi modul game tidak valid").nullable().optional(),
  number: z.number().int().min(1, "Nomor soal minimal 1"),
  title: z.string().trim().min(3, "Judul soal minimal 3 karakter").max(200),
  questionType: QuestionTypeSchema,
  prompt: z.string().trim().min(1, "Instruksi/pertanyaan soal wajib diisi").max(50_000),
  points: z.number().int().min(1).max(1000).default(10),
  difficulty: DifficultyTypeSchema.default("medium"),
  bloomLevel: BloomLevelSchema.default("apply"),
  maxAttempts: z.number().int().min(1).max(100).nullable().optional(),
  payload: z
    .record(z.string(), z.unknown())
    .nullable()
    .optional()
    .refine((val) => !val || isWithinJsonByteLimit(val, MAX_JSONB_BYTES), {
      message: "Payload melebihi batas 32 KB",
    }),
  answerKey: z
    .record(z.string(), z.unknown())
    .nullable()
    .optional()
    .refine((val) => !val || isWithinJsonByteLimit(val, MAX_JSONB_BYTES), {
      message: "Answer key melebihi batas 32 KB",
    }),
  status: ContentStatusSchema.default("published"),
  hints: z.array(HintItemInputSchema).max(3).optional(),
  testCases: z.array(TestCaseItemInputSchema).max(20).optional(),
});

export interface AssetSummaryDto {
  id: string;
  kind: AssetKindDto;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AssetDetailDto extends AssetSummaryDto {
  sha256: string;
  publicUrl: string;
  uploadedBy: string | null;
  createdAt: string;
}

export interface UploadGameAssetPayloadDto {
  kind: "image" | "audio";
  folder: "game-assets";
  fileName: string;
  mimeType: string;
  encoding: "base64";
  content: string;
}

export interface EducationLevelItemDto {
  id: string;
  code: EducationLevelCode;
  name: string;
}

export interface SubjectItemDto {
  id: string;
  educationLevelId: string;
  educationLevelCode: EducationLevelCode;
  name: string;
  publishedTopicCount: number;
}

export interface TopicItemDto {
  id: string;
  subjectId: string;
  subjectName: string;
  number: number;
  title: string;
  description: string | null;
  coverAsset: AssetSummaryDto | null;
  status: ContentStatusDto;
  publishedMaterialCount: number;
}

export interface MaterialListItemDto {
  id: string;
  topicId: string;
  number: number;
  title: string;
  description: string | null;
  learningOutcome: string | null;
  summary: string | null;
  coverAsset: AssetSummaryDto | null;
  status: ContentStatusDto;
  publishedTestCount: number;
  updatedAt: string;
}

export interface PublicTestCaseDto {
  id: string;
  input: string;
  expectedOutput: string;
}

export interface HintSummaryDto {
  id: string;
  level: number;
  type: HintTypeDto;
}

export interface TestHintDetailDto {
  id: string;
  testId: string;
  level: number;
  type: HintTypeDto;
  content: string;
}

export interface QuizGameModuleSummaryDto {
  versionId: string;
  gameModuleId: string;
  moduleSlug: string;
  moduleName: string;
  source: "template" | "custom";
  templateId: string | null;
  version: string;
  maxScore: number;
  config: Record<string, unknown>;
}

export interface PracticeCaseStudyItemDto {
  id: string;
  materialId: string;
  number: number;
  title: string;
  questionType: QuestionTypeDto;
  prompt: string;
  points: number;
  difficulty: DifficultyTypeDto;
  bloomLevel: BloomLevelDto;
  maxAttempts: number | null;
  gameModuleVersionId: string | null;
  gameModule: QuizGameModuleSummaryDto | null;
  payload: Record<string, unknown> | null;
  sampleTestCases: PublicTestCaseDto[];
  availableHints: HintSummaryDto[];
}

export interface QuizItemDto {
  id: string;
  materialId: string;
  number: number;
  title: string;
  questionType: QuestionTypeDto;
  prompt: string;
  points: number;
  difficulty: DifficultyTypeDto;
  bloomLevel: BloomLevelDto;
  maxAttempts: number | null;
  gameModuleVersionId: string | null;
  gameModule: QuizGameModuleSummaryDto | null;
  payload: Record<string, unknown> | null;
}

export interface TestAuthoringItemDto {
  id: string;
  number: number;
  title: string;
  questionType: QuestionTypeDto;
  prompt: string;
  points: number;
  difficulty: DifficultyTypeDto;
  bloomLevel: BloomLevelDto;
  maxAttempts: number | null;
  gameModuleVersionId: string | null;
  payload: Record<string, unknown> | null;
  answerKey: Record<string, unknown> | null;
  status: ContentStatusDto;
  testCases: Array<{
    id: string;
    input: string;
    expectedOutput: string;
    weight: number;
    isHidden: boolean;
  }>;
}

export interface MaterialAuthoringDetailDto {
  id: string;
  topicId: string;
  number: number;
  title: string;
  description: string | null;
  learningOutcome: string | null;
  content: string;
  summary: string | null;
  coverAsset: AssetSummaryDto | null;
  status: ContentStatusDto;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  tests: TestAuthoringItemDto[];
}

export type BadgeEventTypeDto =
  | "challenge_reward"
  | "streak"
  | "total_exp"
  | "test_count"
  | "topic_completion"
  | "practice_rank";

export type ChallengePeriodDto = "daily" | "weekly" | "monthly" | "event" | "permanent";
export type RankTierNameDto = "Perunggu" | "Perak" | "Emas" | "Platinum" | "Diamond";

export interface BadgeCriteriaDto {
  eventType: BadgeEventTypeDto;
  educationLevel?: EducationLevelCode | null;
  minRankTier?: RankTierNameDto | null;
  startsAt?: string | null;
  endsAt?: string | null;
  note?: string | null;
}

export interface BadgeCatalogItemDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  criteria: BadgeCriteriaDto | Record<string, unknown> | null;
  targetValue: number | null;
  iconAsset: AssetSummaryDto | null;
}

export interface ChallengeTierDto {
  id: string;
  tier: "bronze" | "silver" | "gold";
  threshold: number;
  rewardExp: number;
  badge: BadgeCatalogItemDto | null;
}

export interface ChallengeCatalogItemDto {
  id: string;
  code: string;
  type: "streak" | "total_exp" | "test_count" | "topic_completion";
  educationLevelCode: string | null;
  title: string;
  description: string | null;
  period: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  rule?: Record<string, unknown> | null;
  gameModuleVersionId: string | null;
  maxScore: number | null;
  isActive: boolean;
  tiers: ChallengeTierDto[];
}

export interface LearningMutationResultDto {
  success: boolean;
  id: string;
  message?: string;
}
