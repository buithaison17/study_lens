package com.studylens.course.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "quiz_questions")
@CompoundIndex(name = "idx_quiz_questions_diff_deleted", def = "{'difficulty': 1, 'deletedAt': 1, 'createdAt': -1}")
public class QuizQuestionBankItem {

    @Id
    private String id;

    private String categoryId;
    private String courseName;
    private String stageTitle;
    private String lessonTitle;
    private String difficulty;
    private String prompt;

    @Indexed
    private String normalizedPrompt;

    private List<String> options = new ArrayList<>();
    private int correctIndex;
    private String explanation;
    private List<String> topicTokens = new ArrayList<>();
    private String createdByUserId;
    private String sourceCourseId;

    @CreatedDate
    private Instant createdAt;

    private Instant deletedAt;

    public QuizQuestionBankItem() {}

    public QuizQuestionBankItem(
            String categoryId,
            String courseName,
            String stageTitle,
            String lessonTitle,
            String difficulty,
            String prompt,
            String normalizedPrompt,
            List<String> options,
            int correctIndex,
            String explanation,
            List<String> topicTokens,
            String createdByUserId,
            String sourceCourseId) {
        this.categoryId = categoryId;
        this.courseName = courseName;
        this.stageTitle = stageTitle;
        this.lessonTitle = lessonTitle;
        this.difficulty = difficulty;
        this.prompt = prompt;
        this.normalizedPrompt = normalizedPrompt;
        this.options = options != null ? new ArrayList<>(options) : new ArrayList<>();
        this.correctIndex = correctIndex;
        this.explanation = explanation;
        this.topicTokens = topicTokens != null ? new ArrayList<>(topicTokens) : new ArrayList<>();
        this.createdByUserId = createdByUserId;
        this.sourceCourseId = sourceCourseId;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCategoryId() { return categoryId; }
    public void setCategoryId(String categoryId) { this.categoryId = categoryId; }

    public String getCourseName() { return courseName; }
    public void setCourseName(String courseName) { this.courseName = courseName; }

    public String getStageTitle() { return stageTitle; }
    public void setStageTitle(String stageTitle) { this.stageTitle = stageTitle; }

    public String getLessonTitle() { return lessonTitle; }
    public void setLessonTitle(String lessonTitle) { this.lessonTitle = lessonTitle; }

    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }

    public String getPrompt() { return prompt; }
    public void setPrompt(String prompt) { this.prompt = prompt; }

    public String getNormalizedPrompt() { return normalizedPrompt; }
    public void setNormalizedPrompt(String normalizedPrompt) { this.normalizedPrompt = normalizedPrompt; }

    public List<String> getOptions() { return options; }
    public void setOptions(List<String> options) { this.options = options; }

    public int getCorrectIndex() { return correctIndex; }
    public void setCorrectIndex(int correctIndex) { this.correctIndex = correctIndex; }

    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }

    public List<String> getTopicTokens() { return topicTokens; }
    public void setTopicTokens(List<String> topicTokens) { this.topicTokens = topicTokens; }

    public String getCreatedByUserId() { return createdByUserId; }
    public void setCreatedByUserId(String createdByUserId) { this.createdByUserId = createdByUserId; }

    public String getSourceCourseId() { return sourceCourseId; }
    public void setSourceCourseId(String sourceCourseId) { this.sourceCourseId = sourceCourseId; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
