package com.studylens.course.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "courses")
public class Course {

    @Id
    private String id;

    @Indexed
    private String userId;

    private String name;

    @Indexed
    private String categoryId;

    private String categoryName;

    @Indexed
    private boolean isPublic;

    private String authorName;

    private int learnersCount = 1;

    private String examDate;
    private String goalNote;
    private String syllabusText;

    private List<StudyStage> stages = new ArrayList<>();
    private List<CourseDocumentMeta> documents = new ArrayList<>();
    private int quizSessions;
    private int essaySessions;
    private List<CompletedQuizRecord> quizHistory = new ArrayList<>();
    private List<CompletedEssayRecord> essayHistory = new ArrayList<>();

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;

    @Indexed
    private Instant deletedAt;

    public Course() {}

    public Course(String userId, String name, String examDate, String goalNote, List<StudyStage> stages) {
        this.userId = userId;
        this.name = name;
        this.examDate = examDate;
        this.goalNote = goalNote;
        this.stages = stages != null ? new ArrayList<>(stages) : new ArrayList<>();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getCategoryId() { return categoryId; }
    public void setCategoryId(String categoryId) { this.categoryId = categoryId; }

    public String getCategoryName() { return categoryName; }
    public void setCategoryName(String categoryName) { this.categoryName = categoryName; }

    public boolean isPublic() { return isPublic; }
    public void setPublic(boolean isPublic) { this.isPublic = isPublic; }

    public String getAuthorName() { return authorName; }
    public void setAuthorName(String authorName) { this.authorName = authorName; }

    public int getLearnersCount() { return learnersCount; }
    public void setLearnersCount(int learnersCount) { this.learnersCount = learnersCount; }

    public String getExamDate() { return examDate; }
    public void setExamDate(String examDate) { this.examDate = examDate; }

    public String getGoalNote() { return goalNote; }
    public void setGoalNote(String goalNote) { this.goalNote = goalNote; }

    public String getSyllabusText() { return syllabusText; }
    public void setSyllabusText(String syllabusText) { this.syllabusText = syllabusText; }

    public List<StudyStage> getStages() { return stages; }
    public void setStages(List<StudyStage> stages) { this.stages = stages; }

    public List<CourseDocumentMeta> getDocuments() { return documents; }
    public void setDocuments(List<CourseDocumentMeta> documents) { this.documents = documents; }

    public int getQuizSessions() { return quizSessions; }
    public void setQuizSessions(int quizSessions) { this.quizSessions = quizSessions; }

    public int getEssaySessions() { return essaySessions; }
    public void setEssaySessions(int essaySessions) { this.essaySessions = essaySessions; }

    public List<CompletedQuizRecord> getQuizHistory() { return quizHistory; }
    public void setQuizHistory(List<CompletedQuizRecord> quizHistory) { this.quizHistory = quizHistory; }

    public List<CompletedEssayRecord> getEssayHistory() { return essayHistory; }
    public void setEssayHistory(List<CompletedEssayRecord> essayHistory) { this.essayHistory = essayHistory; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
