package com.studylens.course.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "essay_attempts")
@CompoundIndex(name = "idx_essay_attempts_user_course", def = "{'userId': 1, 'courseId': 1, 'deletedAt': 1, 'completedAt': -1}")
public class EssayAttempt {

    @Id
    private String id;

    private String userId;
    private String courseId;
    private String stageId;
    private String stageTitle;
    private String lessonId;
    private String lessonTitle;
    private String style;
    private int passedCount;
    private int totalQuestions;
    private boolean submitted = true;
    private Instant completedAt;
    private List<CompletedEssayRecord.CompletedEssayItem> items = new ArrayList<>();
    private CompletedQuizRecord.QuizWeaknessAnalysis weaknessAnalysis;
    private Instant deletedAt;

    public EssayAttempt() {}

    public EssayAttempt(
            String userId,
            String courseId,
            String stageId,
            String stageTitle,
            String lessonId,
            String lessonTitle,
            String style,
            int passedCount,
            int totalQuestions,
            Instant completedAt,
            List<CompletedEssayRecord.CompletedEssayItem> items) {
        this.userId = userId;
        this.courseId = courseId;
        this.stageId = stageId;
        this.stageTitle = stageTitle;
        this.lessonId = lessonId;
        this.lessonTitle = lessonTitle;
        this.style = style;
        this.passedCount = passedCount;
        this.totalQuestions = totalQuestions;
        this.completedAt = completedAt != null ? completedAt : Instant.now();
        this.items = items != null ? new ArrayList<>(items) : new ArrayList<>();
    }

    public CompletedEssayRecord toCompletedEssayRecord() {
        CompletedEssayRecord.CompletedEssayItem first = (items != null && !items.isEmpty()) ? items.get(0) : null;
        return new CompletedEssayRecord(
                id,
                stageTitle,
                style,
                first != null ? first.prompt() : "",
                first != null && first.draft() != null ? first.draft() : "",
                first != null && first.rubricPoints() != null ? first.rubricPoints() : List.of(),
                first != null && first.checkedIndices() != null ? first.checkedIndices().size() : 0,
                first != null && first.aiFeedback() != null ? first.aiFeedback() : "",
                passedCount,
                totalQuestions,
                items != null ? items : List.of(),
                completedAt,
                stageId,
                lessonId,
                lessonTitle,
                submitted,
                weaknessAnalysis);
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getCourseId() { return courseId; }
    public void setCourseId(String courseId) { this.courseId = courseId; }

    public String getStageId() { return stageId; }
    public void setStageId(String stageId) { this.stageId = stageId; }

    public String getStageTitle() { return stageTitle; }
    public void setStageTitle(String stageTitle) { this.stageTitle = stageTitle; }

    public String getLessonId() { return lessonId; }
    public void setLessonId(String lessonId) { this.lessonId = lessonId; }

    public String getLessonTitle() { return lessonTitle; }
    public void setLessonTitle(String lessonTitle) { this.lessonTitle = lessonTitle; }

    public String getStyle() { return style; }
    public void setStyle(String style) { this.style = style; }

    public int getPassedCount() { return passedCount; }
    public void setPassedCount(int passedCount) { this.passedCount = passedCount; }

    public int getTotalQuestions() { return totalQuestions; }
    public void setTotalQuestions(int totalQuestions) { this.totalQuestions = totalQuestions; }

    public boolean isSubmitted() { return submitted; }
    public void setSubmitted(boolean submitted) { this.submitted = submitted; }

    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }

    public List<CompletedEssayRecord.CompletedEssayItem> getItems() { return items; }
    public void setItems(List<CompletedEssayRecord.CompletedEssayItem> items) { this.items = items; }

    public CompletedQuizRecord.QuizWeaknessAnalysis getWeaknessAnalysis() { return weaknessAnalysis; }
    public void setWeaknessAnalysis(CompletedQuizRecord.QuizWeaknessAnalysis weaknessAnalysis) {
        this.weaknessAnalysis = weaknessAnalysis;
    }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
