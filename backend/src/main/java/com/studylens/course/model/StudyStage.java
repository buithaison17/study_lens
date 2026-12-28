package com.studylens.course.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

public class StudyStage {

    private String id;
    private String title;
    private boolean completed;
    private Instant completedAt;
    private String summary;
    private Integer estimatedMinutes;
    private List<StageChecklistItem> keyPoints = new ArrayList<>();
    private List<StageLesson> lessons = new ArrayList<>();
    private String personalNote;
    @JsonIgnore
    private Instant deletedAt;

    public StudyStage() {}

    public StudyStage(
            String id,
            String title,
            boolean completed,
            String summary,
            Integer estimatedMinutes,
            List<StageChecklistItem> keyPoints,
            List<StageLesson> lessons) {
        this.id = id;
        this.title = title;
        this.completed = completed;
        this.summary = summary;
        this.estimatedMinutes = estimatedMinutes;
        this.keyPoints = keyPoints != null ? new ArrayList<>(keyPoints) : new ArrayList<>();
        this.lessons = lessons != null ? new ArrayList<>(lessons) : new ArrayList<>();
    }

    public static class StageChecklistItem {
        private String id;
        private String text;
        private boolean done;

        public StageChecklistItem() {}

        public StageChecklistItem(String id, String text, boolean done) {
            this.id = id;
            this.text = text;
            this.done = done;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }

        public boolean isDone() { return done; }
        public void setDone(boolean done) { this.done = done; }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public boolean isCompleted() { return completed; }
    public void setCompleted(boolean completed) { this.completed = completed; }

    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public Integer getEstimatedMinutes() { return estimatedMinutes; }
    public void setEstimatedMinutes(Integer estimatedMinutes) { this.estimatedMinutes = estimatedMinutes; }

    public List<StageChecklistItem> getKeyPoints() { return keyPoints; }
    public void setKeyPoints(List<StageChecklistItem> keyPoints) { this.keyPoints = keyPoints; }

    public List<StageLesson> getLessons() { return lessons; }
    public void setLessons(List<StageLesson> lessons) { this.lessons = lessons; }

    public String getPersonalNote() { return personalNote; }
    public void setPersonalNote(String personalNote) { this.personalNote = personalNote; }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
