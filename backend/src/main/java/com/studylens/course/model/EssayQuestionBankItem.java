package com.studylens.course.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "essay_questions")
@CompoundIndex(name = "idx_essay_bank_style_cat", def = "{'style': 1, 'categoryId': 1, 'deletedAt': 1}")
public class EssayQuestionBankItem {

    @Id
    private String id;

    private String categoryId;
    private String courseName;
    private String stageTitle;
    private String lessonTitle;
    private String style;
    private String topicTitle;
    private String prompt;
    private String normalizedPrompt;
    private String structureHint;
    private List<String> rubricPoints = new ArrayList<>();
    private List<String> topicTokens = new ArrayList<>();
    private String createdByUserId;
    private String sourceCourseId;
    private Instant createdAt;
    private Instant deletedAt;

    public EssayQuestionBankItem() {}

    public EssayQuestionBankItem(
            String categoryId,
            String courseName,
            String stageTitle,
            String lessonTitle,
            String style,
            String topicTitle,
            String prompt,
            String normalizedPrompt,
            String structureHint,
            List<String> rubricPoints,
            List<String> topicTokens,
            String createdByUserId,
            String sourceCourseId) {
        this.categoryId = categoryId;
        this.courseName = courseName;
        this.stageTitle = stageTitle;
        this.lessonTitle = lessonTitle;
        this.style = style;
        this.topicTitle = topicTitle;
        this.prompt = prompt;
        this.normalizedPrompt = normalizedPrompt;
        this.structureHint = structureHint;
        this.rubricPoints = rubricPoints != null ? new ArrayList<>(rubricPoints) : new ArrayList<>();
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

    public String getStyle() { return style; }
    public void setStyle(String style) { this.style = style; }

    public String getTopicTitle() { return topicTitle; }
    public void setTopicTitle(String topicTitle) { this.topicTitle = topicTitle; }

    public String getPrompt() { return prompt; }
    public void setPrompt(String prompt) { this.prompt = prompt; }

    public String getNormalizedPrompt() { return normalizedPrompt; }
    public void setNormalizedPrompt(String normalizedPrompt) { this.normalizedPrompt = normalizedPrompt; }

    public String getStructureHint() { return structureHint; }
    public void setStructureHint(String structureHint) { this.structureHint = structureHint; }

    public List<String> getRubricPoints() { return rubricPoints; }
    public void setRubricPoints(List<String> rubricPoints) { this.rubricPoints = rubricPoints; }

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
