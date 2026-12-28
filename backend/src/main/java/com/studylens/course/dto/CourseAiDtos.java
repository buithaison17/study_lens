package com.studylens.course.dto;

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

    public record RoadmapProgressEvent(
            int percent,
            String phase,
            String message,
            int completedSteps,
            int totalSteps) {}

    public record GenerateQuizRequest(
            String stageId,
            @NotBlank(message = "Tên chặng không được để trống.") String stageTitle,
            @Min(value = 3, message = "Số câu hỏi tối thiểu là 3.")
            @Max(value = 15, message = "Số câu hỏi tối đa là 15.")
            int count,
            @NotBlank(message = "Độ khó không được để trống.") String difficulty) {}

    public record GeneratedQuizQuestion(
            String id,
            String prompt,
            List<String> options,
            int correctIndex,
            String explanation) {}

    public record GenerateEssaySetRequest(
            String stageId,
            @NotBlank(message = "Tên chặng không được để trống.") String stageTitle,
            @Min(value = 1, message = "Số bài tự luận tối thiểu là 1.")
            @Max(value = 6, message = "Số bài tự luận tối đa là 6.")
            int count,
            @NotBlank(message = "Phong cách đề không được để trống.") String style) {}

    public record GeneratedEssayExercise(
            String id,
            String topicTitle,
            String prompt,
            String structureHint,
            List<String> rubricPoints) {}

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
