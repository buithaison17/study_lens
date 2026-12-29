package com.studylens.course.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class CourseAiDtos {

    private CourseAiDtos() {}

    public record GenerateRoadmapRequest(
            @Size(max = 30000) String syllabusText,
            Boolean replaceExisting) {}

    public record GenerateRoadmapResponse(
            CourseDtos.CourseResponse course,
            String summary) {}

    public record GenerateLessonContentRequest(Boolean force) {}

    public record RoadmapProgressEvent(
            int percent,
            String phase,
            String message,
            int completedSteps,
            int totalSteps) {}

    public record GenerateQuizRequest(
            String stageId,
            @NotBlank(message = "Tên chặng không được để trống.") String stageTitle,
            String lessonId,
            String lessonTitle,
            @Min(value = 3, message = "Số câu hỏi tối thiểu là 3.")
            @Max(value = 40, message = "Số câu hỏi tối đa là 40.")
            int count,
            @NotBlank(message = "Độ khó không được để trống.") String difficulty,
            Boolean reuseQuestionBank) {

        public GenerateQuizRequest(String stageId, String stageTitle, int count, String difficulty) {
            this(stageId, stageTitle, null, null, count, difficulty, true);
        }
    }

    public record GeneratedQuizQuestion(
            String id,
            String prompt,
            List<String> options,
            int correctIndex,
            String explanation,
            String attemptId) {

        public GeneratedQuizQuestion(
                String id,
                String prompt,
                List<String> options,
                int correctIndex,
                String explanation) {
            this(id, prompt, options, correctIndex, explanation, null);
        }
    }

    public record MissedQuizQuestion(
            @Min(1) int questionNumber,
            @NotBlank @Size(max = 2000) String prompt,
            @NotEmpty List<String> options,
            int selectedIndex,
            @Min(0) int correctIndex,
            @Size(max = 2000) String explanation) {}

    public record AnalyzeQuizWeaknessRequest(
            String attemptId,
            @NotBlank(message = "Tên chặng không được để trống.") String stageTitle,
            String lessonTitle,
            @NotEmpty(message = "Cần ít nhất 1 câu làm sai để phân tích.")
            @Size(max = 20)
            List<@Valid MissedQuizQuestion> missedQuestions) {}

    public record GenerateEssaySetRequest(
            String stageId,
            @NotBlank(message = "Tên chặng không được để trống.") String stageTitle,
            String lessonId,
            String lessonTitle,
            @Min(value = 1, message = "Số bài tự luận tối thiểu là 1.")
            @Max(value = 6, message = "Số bài tự luận tối đa là 6.")
            int count,
            @NotBlank(message = "Phong cách đề không được để trống.") String style,
            Boolean reuseQuestionBank) {

        public GenerateEssaySetRequest(String stageId, String stageTitle, int count, String style) {
            this(stageId, stageTitle, null, null, count, style, true);
        }
    }

    public record GeneratedEssayExercise(
            String id,
            String topicTitle,
            String prompt,
            String structureHint,
            List<String> rubricPoints,
            String attemptId) {

        public GeneratedEssayExercise(
                String id,
                String topicTitle,
                String prompt,
                String structureHint,
                List<String> rubricPoints) {
            this(id, topicTitle, prompt, structureHint, rubricPoints, null);
        }
    }

    public record WeakEssayItem(
            @Min(1) int questionNumber,
            @NotBlank @Size(max = 2000) String prompt,
            @Size(max = 20000) String draft,
            @Min(0) @Max(100) int scorePercent,
            @Size(max = 2000) String aiFeedback,
            List<String> missingPoints) {}

    public record AnalyzeEssayWeaknessRequest(
            String attemptId,
            @NotBlank(message = "Tên chặng không được để trống.") String stageTitle,
            String lessonTitle,
            @NotEmpty(message = "Cần ít nhất 1 câu tự luận chưa đạt để phân tích.")
            @Size(max = 10)
            List<@Valid WeakEssayItem> weakItems) {}

    public record EvaluateEssayRequest(
            @NotBlank(message = "Đề bài không được để trống.") String prompt,
            @NotEmpty(message = "Khung chấm điểm không được để trống.") List<String> rubricPoints,
            @NotBlank(message = "Bài làm không được để trống.") @Size(max = 20000) String draft,
            List<Integer> checkedIndices) {}

    public record EvaluateEssayResponse(
            boolean passed,
            int scorePercent,
            String feedback,
            List<String> missingPoints,
            List<String> suggestedImprovements) {}

    public record ChatHistoryTurn(
            @NotBlank String role,
            @NotBlank @Size(max = 4000) String content) {}

    public record AskTutorRequest(
            @NotBlank(message = "Câu hỏi không được để trống.") @Size(max = 4000) String question,
            String stageId,
            String lessonId,
            List<ChatHistoryTurn> history) {}

    public record AskTutorResponse(
            String answer,
            List<String> citedDocuments) {}
}
