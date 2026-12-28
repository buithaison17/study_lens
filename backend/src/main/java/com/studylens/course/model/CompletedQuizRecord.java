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
        List<QuizAttemptQuestion> questions) {

    public record QuizAttemptQuestion(
            String prompt,
            List<String> options,
            int correctIndex,
            int selectedIndex,
            String explanation) {}
}
