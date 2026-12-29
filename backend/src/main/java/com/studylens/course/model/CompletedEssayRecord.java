package com.studylens.course.model;

import java.time.Instant;
import java.util.List;

public record CompletedEssayRecord(
        String id,
        String stageTitle,
        String style,
        String prompt,
        String draft,
        List<String> rubricPoints,
        int checkedCount,
        String aiFeedback,
        Integer passedCount,
        Integer totalQuestions,
        List<CompletedEssayItem> items,
        Instant completedAt,
        String stageId,
        String lessonId,
        String lessonTitle,
        boolean submitted,
        CompletedQuizRecord.QuizWeaknessAnalysis weaknessAnalysis) {

    public CompletedEssayRecord(
            String id,
            String stageTitle,
            String style,
            String prompt,
            String draft,
            List<String> rubricPoints,
            int checkedCount,
            String aiFeedback,
            Integer passedCount,
            Integer totalQuestions,
            List<CompletedEssayItem> items,
            Instant completedAt) {
        this(id, stageTitle, style, prompt, draft, rubricPoints, checkedCount, aiFeedback,
                passedCount, totalQuestions, items, completedAt, null, null, null, true, null);
    }

    public record CompletedEssayItem(
            String prompt,
            String structureHint,
            String draft,
            List<String> rubricPoints,
            List<Integer> checkedIndices,
            boolean passed,
            String aiFeedback,
            Integer scorePercent,
            List<String> missingPoints,
            List<String> suggestedImprovements) {

        public CompletedEssayItem(
                String prompt,
                String structureHint,
                String draft,
                List<String> rubricPoints,
                List<Integer> checkedIndices,
                boolean passed,
                String aiFeedback) {
            this(prompt, structureHint, draft, rubricPoints, checkedIndices, passed, aiFeedback, null, List.of(), List.of());
        }
    }
}
