package com.studylens.course.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "study_activity_logs")
public class StudyActivityLog {

    @Id
    private String id;

    @Indexed(unique = true)
    private String userId;

    private List<String> activeDates = new ArrayList<>();

    @Indexed
    private Instant deletedAt;

    public StudyActivityLog() {}

    public StudyActivityLog(String userId, List<String> activeDates) {
        this.userId = userId;
        this.activeDates = activeDates != null ? new ArrayList<>(activeDates) : new ArrayList<>();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public List<String> getActiveDates() { return activeDates; }
    public void setActiveDates(List<String> activeDates) { this.activeDates = activeDates; }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
