"use client";

import * as React from "react";
import { MOCK_MATERIALS, MOCK_SUBJECTS, MOCK_TOPICS } from "@/data/mock-studio";
import { apiFetch } from "@/lib/api-client";
import type { EducationLevelCode } from "@/types/auth";
import type { MaterialListItemDto, SubjectItemDto, TopicItemDto } from "@/types/learning";

interface UseCurriculumSelectorOptions {
  initialLevel?: EducationLevelCode;
}

export function useCurriculumSelector(options?: UseCurriculumSelectorOptions) {
  const [selectedLevel, setSelectedLevel] = React.useState<EducationLevelCode>(
    options?.initialLevel ?? "SMA",
  );
  const [subjects, setSubjects] = React.useState<SubjectItemDto[]>(MOCK_SUBJECTS);
  const [topics, setTopics] = React.useState<TopicItemDto[]>(MOCK_TOPICS);
  const [materials, setMaterials] = React.useState<MaterialListItemDto[]>(MOCK_MATERIALS);

  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>(MOCK_SUBJECTS[0]?.id ?? "");
  const [selectedTopicId, setSelectedTopicId] = React.useState<string>(MOCK_TOPICS[0]?.id ?? "");
  const [selectedMaterialId, setSelectedMaterialId] = React.useState<string>(MOCK_MATERIALS[0]?.id ?? "");

  // Fetch subjects setiap kali jenjang berubah
  React.useEffect(() => {
    let active = true;

    apiFetch<SubjectItemDto[]>(`/api/learning/subjects?level=${selectedLevel}`)
      .then((res) => {
        if (!active) return;
        const nextSubjects = Array.isArray(res.data) ? res.data : [];
        setSubjects(nextSubjects);
        if (nextSubjects.length > 0) {
          setSelectedSubjectId(nextSubjects[0].id);
        } else {
          setSelectedSubjectId("");
          setTopics([]);
          setSelectedTopicId("");
          setMaterials([]);
          setSelectedMaterialId("");
        }
      })
      .catch(() => {
        if (!active) return;
        if (selectedLevel === "SMA") {
          setSubjects(MOCK_SUBJECTS);
          setSelectedSubjectId(MOCK_SUBJECTS[0]?.id ?? "");
        } else {
          setSubjects([]);
          setSelectedSubjectId("");
          setTopics([]);
          setSelectedTopicId("");
          setMaterials([]);
          setSelectedMaterialId("");
        }
      });

    return () => {
      active = false;
    };
  }, [selectedLevel]);

  // Fetch topics setiap kali subject berubah
  React.useEffect(() => {
    if (!selectedSubjectId) return;
    let active = true;

    apiFetch<TopicItemDto[]>(`/api/learning/topics?level=${selectedLevel}&subjectId=${selectedSubjectId}`)
      .then((res) => {
        if (!active) return;
        const nextTopics = Array.isArray(res.data) ? res.data : [];
        setTopics(nextTopics);
        if (nextTopics.length > 0) {
          setSelectedTopicId(nextTopics[0].id);
        } else {
          setSelectedTopicId("");
          setMaterials([]);
          setSelectedMaterialId("");
        }
      })
      .catch(() => {
        if (!active) return;
        if (selectedLevel === "SMA" && selectedSubjectId === MOCK_SUBJECTS[0]?.id) {
          setTopics(MOCK_TOPICS);
          setSelectedTopicId(MOCK_TOPICS[0]?.id ?? "");
        } else {
          setTopics([]);
          setSelectedTopicId("");
          setMaterials([]);
          setSelectedMaterialId("");
        }
      });

    return () => {
      active = false;
    };
  }, [selectedLevel, selectedSubjectId]);

  // Fetch materials setiap kali topic berubah
  React.useEffect(() => {
    if (!selectedTopicId) return;
    let active = true;

    apiFetch<MaterialListItemDto[]>(`/api/learning/materials?topicId=${selectedTopicId}`)
      .then((res) => {
        if (!active) return;
        const nextMaterials = Array.isArray(res.data) ? res.data : [];
        setMaterials(nextMaterials);
        if (nextMaterials.length > 0) {
          setSelectedMaterialId((prev) =>
            nextMaterials.some((m) => m.id === prev) ? prev : nextMaterials[0].id,
          );
        } else {
          setSelectedMaterialId("");
        }
      })
      .catch(() => {
        if (!active) return;
        if (selectedTopicId === MOCK_TOPICS[0]?.id) {
          setMaterials(MOCK_MATERIALS);
          setSelectedMaterialId(MOCK_MATERIALS[0]?.id ?? "");
        } else {
          setMaterials([]);
          setSelectedMaterialId("");
        }
      });

    return () => {
      active = false;
    };
  }, [selectedTopicId]);

  const handleSelectLevel = React.useCallback((nextLevel: EducationLevelCode) => {
    setSelectedLevel(nextLevel);
  }, []);

  const handleSelectSubject = React.useCallback((nextSubjectId: string) => {
    setSelectedSubjectId(nextSubjectId);
    if (!nextSubjectId) {
      setTopics([]);
      setSelectedTopicId("");
      setMaterials([]);
      setSelectedMaterialId("");
    }
  }, []);

  const handleSelectTopic = React.useCallback((nextTopicId: string) => {
    setSelectedTopicId(nextTopicId);
    if (!nextTopicId) {
      setMaterials([]);
      setSelectedMaterialId("");
    }
  }, []);

  const activeSubject = React.useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId],
  );

  const activeTopic = React.useMemo(
    () => topics.find((t) => t.id === selectedTopicId) ?? null,
    [topics, selectedTopicId],
  );

  const activeMaterial = React.useMemo(
    () => materials.find((m) => m.id === selectedMaterialId) ?? null,
    [materials, selectedMaterialId],
  );

  return {
    selectedLevel,
    subjects,
    topics,
    materials,
    selectedSubjectId,
    selectedTopicId,
    selectedMaterialId,
    activeSubject,
    activeTopic,
    activeMaterial,
    setSubjects,
    setTopics,
    setMaterials,
    setSelectedSubjectId,
    setSelectedTopicId,
    setSelectedMaterialId,
    handleSelectLevel,
    handleSelectSubject,
    handleSelectTopic,
  };
}
