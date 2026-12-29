package com.studylens.course.model;

import java.time.Instant;
import java.util.List;

public record CompletedQuizRecord(
        String id,
        String stageTitle,
        String difficulty,
        int score,
        int totalQuestions,
        Instant completedAt,
        List<QuizAttemptQuestion> questions,
        String stageId,
        String lessonId,
        String lessonTitle,
        boolean submitted,
        QuizWeaknessAnalysis weaknessAnalysis) {

    public CompletedQuizRecord(
            String id,
            String stageTitle,
            String difficulty,
            int score,
            int totalQuestions,
            Instant completedAt,
            List<QuizAttemptQuestion> questions) {
        this(id, stageTitle, difficulty, score, totalQuestions, completedAt, questions, null, null, null, true, null);
    }

    public CompletedQuizRecord(
            String id,
            String stageTitle,
            String difficulty,
            int score,
            int totalQuestions,
            Instant completedAt,
            List<QuizAttemptQuestion> questions,
            String stageId,
            String lessonId,
            String lessonTitle) {
        this(id, stageTitle, difficulty, score, totalQuestions, completedAt, questions, stageId, lessonId, lessonTitle, true, null);
    }

    public CompletedQuizRecord(
            String id,
            String stageTitle,
            String difficulty,
            int score,
            int totalQuestions,
            Instant completedAt,
            List<QuizAttemptQuestion> questions,
            String stageId,
            String lessonId,
            String lessonTitle,
            boolean submitted) {
        this(id, stageTitle, difficulty, score, totalQuestions, completedAt, questions, stageId, lessonId, lessonTitle, submitted, null);
    }

    public record QuizAttemptQuestion(
            String prompt,
            List<String> options,
            int correctIndex,
            int selectedIndex,
            String explanation) {}

    public record WeakKnowledgeArea(
            String topic,
            String whyMistaken,
            String studyAction,
            List<Integer> questionNumbers,
            String suggestedStageId,
            String suggestedLessonId,
            String suggestedLessonTitle) {}

    public record QuizWeaknessAnalysis(
            String summary,
            List<WeakKnowledgeArea> weakAreas,
            Instant analyzedAt) {}
}
