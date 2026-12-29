package com.studylens.course.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "quiz_attempts")
@CompoundIndex(name = "idx_quiz_attempts_user_course", def = "{'userId': 1, 'courseId': 1, 'deletedAt': 1, 'completedAt': -1}")
public class QuizAttempt {

    @Id
    private String id;

    private String userId;
    private String courseId;
    private String stageId;
    private String stageTitle;
    private String lessonId;
    private String lessonTitle;
    private String difficulty;
    private int score;
    private int totalQuestions;
    private boolean submitted = true;
    private Instant completedAt;
    private List<CompletedQuizRecord.QuizAttemptQuestion> questions = new ArrayList<>();
    private CompletedQuizRecord.QuizWeaknessAnalysis weaknessAnalysis;
    private Instant deletedAt;

    public QuizAttempt() {}

    public QuizAttempt(
            String userId,
            String courseId,
            String stageId,
            String stageTitle,
            String lessonId,
            String lessonTitle,
            String difficulty,
            int score,
            int totalQuestions,
            Instant completedAt,
            List<CompletedQuizRecord.QuizAttemptQuestion> questions) {
        this.userId = userId;
        this.courseId = courseId;
        this.stageId = stageId;
        this.stageTitle = stageTitle;
        this.lessonId = lessonId;
        this.lessonTitle = lessonTitle;
        this.difficulty = difficulty;
        this.score = score;
        this.totalQuestions = totalQuestions;
        this.completedAt = completedAt != null ? completedAt : Instant.now();
        this.questions = questions != null ? new ArrayList<>(questions) : new ArrayList<>();
    }

    public CompletedQuizRecord toCompletedQuizRecord() {
        return new CompletedQuizRecord(
                id,
                stageTitle,
                difficulty,
                score,
                totalQuestions,
                completedAt,
                questions,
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

    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }

    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }

    public int getTotalQuestions() { return totalQuestions; }
    public void setTotalQuestions(int totalQuestions) { this.totalQuestions = totalQuestions; }

    public boolean isSubmitted() { return submitted; }
    public void setSubmitted(boolean submitted) { this.submitted = submitted; }

    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }

    public List<CompletedQuizRecord.QuizAttemptQuestion> getQuestions() { return questions; }
    public void setQuestions(List<CompletedQuizRecord.QuizAttemptQuestion> questions) { this.questions = questions; }

    public CompletedQuizRecord.QuizWeaknessAnalysis getWeaknessAnalysis() { return weaknessAnalysis; }
    public void setWeaknessAnalysis(CompletedQuizRecord.QuizWeaknessAnalysis weaknessAnalysis) {
        this.weaknessAnalysis = weaknessAnalysis;
    }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
