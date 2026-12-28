package com.studylens.course.model;

import java.time.Instant;

public class CourseDocumentMeta {

    private String id;
    private String gridFsFileId;
    private String name;
    private long sizeBytes;
    private String type;
    private Instant uploadedAt;
    private String contentPreview;
    private String extractedText;
    private Instant deletedAt;

    public CourseDocumentMeta() {}

    public CourseDocumentMeta(
            String id,
            String gridFsFileId,
            String name,
            long sizeBytes,
            String type,
            Instant uploadedAt,
            String contentPreview,
            String extractedText) {
        this.id = id;
        this.gridFsFileId = gridFsFileId;
        this.name = name;
        this.sizeBytes = sizeBytes;
        this.type = type;
        this.uploadedAt = uploadedAt;
        this.contentPreview = contentPreview;
        this.extractedText = extractedText;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getGridFsFileId() { return gridFsFileId; }
    public void setGridFsFileId(String gridFsFileId) { this.gridFsFileId = gridFsFileId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public long getSizeBytes() { return sizeBytes; }
    public void setSizeBytes(long sizeBytes) { this.sizeBytes = sizeBytes; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public Instant getUploadedAt() { return uploadedAt; }
    public void setUploadedAt(Instant uploadedAt) { this.uploadedAt = uploadedAt; }

    public String getContentPreview() { return contentPreview; }
    public void setContentPreview(String contentPreview) { this.contentPreview = contentPreview; }

    public String getExtractedText() { return extractedText; }
    public void setExtractedText(String extractedText) { this.extractedText = extractedText; }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}
