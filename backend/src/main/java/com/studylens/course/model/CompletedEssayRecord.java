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
        Instant completedAt) {

    public record CompletedEssayItem(
            String prompt,
            String structureHint,
            String draft,
            List<String> rubricPoints,
            List<Integer> checkedIndices,
            boolean passed,
            String aiFeedback) {}
}
