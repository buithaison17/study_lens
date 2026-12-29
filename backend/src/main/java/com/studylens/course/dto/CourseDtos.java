package com.studylens.course.dto;

import com.studylens.course.model.CompletedEssayRecord;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.model.Course;
import com.studylens.course.model.CourseDocumentMeta;
import com.studylens.course.model.LessonMastery;
import com.studylens.course.model.StudyStage;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class CourseDtos {

    private CourseDtos() {}

    public record CreateCourseRequest(
            @NotBlank(message = "Tên môn học không được để trống.")
            @Size(max = 160, message = "Tên môn học tối đa 160 ký tự.")
            String name,
            String categoryId,
            Boolean isPublic,
            @Size(max = 32) String examDate,
            @Size(max = 500) String goalNote,
            List<@NotBlank @Size(max = 200) String> stages) {}

    public record UpdateCourseRequest(
            @Size(min = 1, max = 160, message = "Tên môn học cần từ 1 đến 160 ký tự.")
            String name,
            String categoryId,
            Boolean isPublic,
            @Size(max = 32) String examDate,
            @Size(max = 500) String goalNote,
            @Size(max = 30000) String syllabusText) {}

    public record UpdateStageRequest(
            Boolean completed,
            @Size(max = 5000) String personalNote,
            String toggleChecklistItemId) {}

    public record AddStageRequest(
            @NotBlank(message = "Tên chặng không được để trống.")
            @Size(max = 200, message = "Tên chặng tối đa 200 ký tự.")
            String title) {}

    public record UpdateLessonMasteryRequest(
            @NotNull(message = "Mức độ hiểu bài không được để trống.")
            LessonMastery mastery) {}

    public record RecordQuizAttemptRequest(
            String attemptId,
            String stageId,
            @NotBlank(message = "Tên chặng không được để trống.") String stageTitle,
            String lessonId,
            String lessonTitle,
            @NotBlank String difficulty,
            @Min(0) int score,
            @Min(1) @Max(100) int totalQuestions,
            @NotEmpty @Valid List<CompletedQuizRecord.QuizAttemptQuestion> questions) {

        public RecordQuizAttemptRequest(
                String stageTitle,
                String difficulty,
                int score,
                int totalQuestions,
                List<CompletedQuizRecord.QuizAttemptQuestion> questions) {
            this(null, null, stageTitle, null, null, difficulty, score, totalQuestions, questions);
        }

        public RecordQuizAttemptRequest(
                String stageId,
                String stageTitle,
                String lessonId,
                String lessonTitle,
                String difficulty,
                int score,
                int totalQuestions,
                List<CompletedQuizRecord.QuizAttemptQuestion> questions) {
            this(null, stageId, stageTitle, lessonId, lessonTitle, difficulty, score, totalQuestions, questions);
        }
    }

    public record RecordEssayAttemptRequest(
            String attemptId,
            String stageId,
            @NotBlank(message = "Tên chặng không được để trống.") String stageTitle,
            String lessonId,
            String lessonTitle,
            @NotBlank String style,
            @NotBlank String prompt,
            String draft,
            List<String> rubricPoints,
            @Min(0) int checkedCount,
            String aiFeedback,
            Integer passedCount,
            Integer totalQuestions,
            List<CompletedEssayRecord.CompletedEssayItem> items) {

        public RecordEssayAttemptRequest(
                String stageTitle,
                String style,
                String prompt,
                String draft,
                List<String> rubricPoints,
                int checkedCount,
                String aiFeedback,
                Integer passedCount,
                Integer totalQuestions,
                List<CompletedEssayRecord.CompletedEssayItem> items) {
            this(null, null, stageTitle, null, null, style, prompt, draft, rubricPoints,
                    checkedCount, aiFeedback, passedCount, totalQuestions, items);
        }
    }

    public record AttemptPageResponse<T>(
            List<T> items,
            long total,
            int page,
            int size,
            boolean hasMore) {}

    public record CourseDocumentResponse(
            String id,
            String name,
            long sizeBytes,
            String type,
            Instant uploadedAt,
            String contentPreview) {

        public static CourseDocumentResponse from(CourseDocumentMeta meta) {
            return new CourseDocumentResponse(
                    meta.getId(),
                    meta.getName(),
                    meta.getSizeBytes(),
                    meta.getType(),
                    meta.getUploadedAt(),
                    meta.getContentPreview());
        }
    }

    public record CourseResponse(
            String id,
            String name,
            String categoryId,
            String categoryName,
            boolean isPublic,
            String authorName,
            int learnersCount,
            String examDate,
            String goalNote,
            String syllabusText,
            List<StudyStage> stages,
            List<CourseDocumentResponse> documents,
            int quizSessions,
            int essaySessions,
            List<CompletedQuizRecord> quizHistory,
            List<CompletedEssayRecord> essayHistory,
            Instant createdAt) {

        public static CourseResponse from(Course course) {
            return from(
                    course,
                    course.getQuizHistory() != null ? course.getQuizHistory() : List.of(),
                    course.getEssayHistory() != null ? course.getEssayHistory() : List.of());
        }

        public static CourseResponse from(Course course, List<CompletedQuizRecord> quizHistory) {
            return from(
                    course,
                    quizHistory,
                    course.getEssayHistory() != null ? course.getEssayHistory() : List.of());
        }

        public static CourseResponse from(
                Course course,
                List<CompletedQuizRecord> quizHistory,
                List<CompletedEssayRecord> essayHistory) {
            List<CourseDocumentResponse> docs = course.getDocuments() == null
                    ? List.of()
                    : course.getDocuments().stream()
                            .filter(d -> d.getDeletedAt() == null)
                            .map(CourseDocumentResponse::from)
                            .toList();
            List<StudyStage> activeStages = course.getStages() == null
                    ? List.of()
                    : course.getStages().stream()
                            .filter(s -> s.getDeletedAt() == null)
                            .toList();
            List<CompletedQuizRecord> resolvedHistory = quizHistory != null ? quizHistory : List.of();
            List<CompletedEssayRecord> resolvedEssayHistory = essayHistory != null ? essayHistory : List.of();
            int resolvedSessions = Math.max(course.getQuizSessions(), resolvedHistory.size());
            int resolvedEssaySessions = Math.max(course.getEssaySessions(), resolvedEssayHistory.size());
            return new CourseResponse(
                    course.getId(),
                    course.getName(),
                    course.getCategoryId(),
                    course.getCategoryName(),
                    course.isPublic(),
                    course.getAuthorName(),
                    course.getLearnersCount(),
                    course.getExamDate(),
                    course.getGoalNote(),
                    course.getSyllabusText(),
                    activeStages,
                    docs,
                    resolvedSessions,
                    resolvedEssaySessions,
                    resolvedHistory,
                    resolvedEssayHistory,
                    course.getCreatedAt());
        }
    }

    public record PublicCourseResponse(
            String id,
            String name,
            String categoryId,
            String categoryName,
            String summary,
            String authorName,
            List<String> stages,
            int quizCount,
            int essayCount,
            int learnersCount,
            Instant createdAt) {

        public static PublicCourseResponse from(Course course) {
            List<String> stageTitles = course.getStages() == null
                    ? List.of()
                    : course.getStages().stream()
                            .filter(s -> s.getDeletedAt() == null)
                            .map(StudyStage::getTitle)
                            .toList();
            String summary = (course.getGoalNote() != null && !course.getGoalNote().isBlank())
                    ? course.getGoalNote()
                    : "Lộ trình ôn tập gồm " + stageTitles.size() + " chặng học được chia sẻ trên StudyLens.";
            return new PublicCourseResponse(
                    course.getId(),
                    course.getName(),
                    course.getCategoryId(),
                    course.getCategoryName() != null ? course.getCategoryName() : "Khác",
                    summary,
                    course.getAuthorName() != null ? course.getAuthorName() : "Thành viên StudyLens",
                    stageTitles,
                    course.getQuizSessions(),
                    course.getEssaySessions(),
                    Math.max(1, course.getLearnersCount()),
                    course.getCreatedAt());
        }
    }

    public record StudyWorkspaceResponse(
            List<CourseResponse> subjects,
            List<String> activeDates) {}
}
