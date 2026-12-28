package com.studylens.course.service;

import com.mongodb.client.gridfs.model.GridFSFile;
import com.studylens.common.config.AppProperties;
import com.studylens.course.dto.CourseDtos.CourseDocumentResponse;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import com.studylens.course.model.Course;
import com.studylens.course.model.CourseDocumentMeta;
import com.studylens.course.repository.CourseRepository;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.UUID;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.gridfs.GridFsResource;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class CourseDocumentService {

    private static final long DEFAULT_MAX_FILE_SIZE = 15L * 1024 * 1024;
    private static final int PREVIEW_MAX_CHARS = 400;

    private final CourseRepository courseRepository;
    private final GridFsTemplate gridFsTemplate;
    private final DocumentTextExtractor textExtractor;
    private final long maxFileSizeBytes;

    public CourseDocumentService(
            CourseRepository courseRepository,
            GridFsTemplate gridFsTemplate,
            DocumentTextExtractor textExtractor,
            AppProperties properties) {
        this.courseRepository = courseRepository;
        this.gridFsTemplate = gridFsTemplate;
        this.textExtractor = textExtractor;
        this.maxFileSizeBytes = (properties.upload() != null && properties.upload().maxFileSizeBytes() > 0)
                ? properties.upload().maxFileSizeBytes()
                : DEFAULT_MAX_FILE_SIZE;
    }

    public record DownloadedDocument(
            String filename,
            String contentType,
            long sizeBytes,
            GridFsResource resource) {}

    public CourseDocumentResponse upload(String userId, String courseId, MultipartFile file) {
        Course course = findOwnedCourse(userId, courseId);

        if (file == null || file.isEmpty()) {
            throw new CourseException(
                    CourseErrorCode.UNSUPPORTED_FILE_TYPE,
                    HttpStatus.BAD_REQUEST,
                    "Tệp tải lên đang trống.");
        }
        if (file.getSize() > maxFileSizeBytes) {
            throw new CourseException(
                    CourseErrorCode.FILE_TOO_LARGE,
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "Dung lượng tệp vượt quá giới hạn tối đa 15MB.");
        }

        String originalName = sanitizeFilename(file.getOriginalFilename());
        if (!textExtractor.isSupportedFilename(originalName)) {
            throw new CourseException(
                    CourseErrorCode.UNSUPPORTED_FILE_TYPE,
                    HttpStatus.BAD_REQUEST,
                    "Định dạng tệp chưa được hỗ trợ. Chỉ chấp nhận PDF, DOCX, PPTX, TXT hoặc MD.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new CourseException(
                    CourseErrorCode.DOCUMENT_EXTRACTION_FAILED,
                    HttpStatus.BAD_REQUEST,
                    "Không thể đọc dữ liệu tệp tải lên.");
        }

        String extractedText = textExtractor.extractText(originalName, bytes);
        String preview = extractedText.length() > PREVIEW_MAX_CHARS
                ? extractedText.substring(0, PREVIEW_MAX_CHARS) + "…"
                : extractedText;

        String contentType = (file.getContentType() != null && !file.getContentType().isBlank())
                ? file.getContentType()
                : MediaType.APPLICATION_OCTET_STREAM_VALUE;

        Document metadata = new Document()
                .append("userId", userId)
                .append("courseId", courseId)
                .append("originalFilename", originalName);

        ObjectId gridFsId = gridFsTemplate.store(
                new ByteArrayInputStream(bytes),
                originalName,
                contentType,
                metadata);

        CourseDocumentMeta docMeta = new CourseDocumentMeta(
                "doc_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12),
                gridFsId.toHexString(),
                originalName,
                bytes.length,
                contentType,
                Instant.now(),
                preview,
                extractedText);

        if (course.getDocuments() == null) {
            course.setDocuments(new ArrayList<>());
        }
        course.getDocuments().add(docMeta);
        courseRepository.save(course);

        return CourseDocumentResponse.from(docMeta);
    }

    public DownloadedDocument download(String userId, String courseId, String docId) {
        Course course = findOwnedCourse(userId, courseId);
        CourseDocumentMeta meta = findDocument(course, docId);

        GridFSFile gridFsFile = gridFsTemplate.findOne(Query.query(Criteria.where("_id").is(new ObjectId(meta.getGridFsFileId()))));
        if (gridFsFile == null) {
            throw new CourseException(
                    CourseErrorCode.DOCUMENT_NOT_FOUND,
                    HttpStatus.NOT_FOUND,
                    "Không tìm thấy dữ liệu tệp trên hệ thống lưu trữ.");
        }

        GridFsResource resource = gridFsTemplate.getResource(gridFsFile);
        return new DownloadedDocument(meta.getName(), meta.getType(), meta.getSizeBytes(), resource);
    }

    public void delete(String userId, String courseId, String docId) {
        Course course = findOwnedCourse(userId, courseId);
        CourseDocumentMeta meta = findDocument(course, docId);

        meta.setDeletedAt(Instant.now());
        courseRepository.save(course);
    }

    public void deleteAllForCourse(Course course) {
        if (course.getDocuments() == null) return;
        Instant now = Instant.now();
        for (CourseDocumentMeta meta : course.getDocuments()) {
            if (meta.getDeletedAt() == null) {
                meta.setDeletedAt(now);
            }
        }
    }

    private Course findOwnedCourse(String userId, String courseId) {
        return courseRepository.findByIdAndUserIdAndDeletedAtIsNull(courseId, userId)
                .orElseThrow(() -> new CourseException(
                        CourseErrorCode.COURSE_NOT_FOUND,
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy khóa học."));
    }

    private static CourseDocumentMeta findDocument(Course course, String docId) {
        if (course.getDocuments() == null) {
            throw documentNotFound();
        }
        return course.getDocuments().stream()
                .filter(d -> d.getDeletedAt() == null && docId.equals(d.getId()))
                .findFirst()
                .orElseThrow(CourseDocumentService::documentNotFound);
    }

    private static CourseException documentNotFound() {
        return new CourseException(
                CourseErrorCode.DOCUMENT_NOT_FOUND,
                HttpStatus.NOT_FOUND,
                "Không tìm thấy tài liệu trong khóa học này.");
    }

    private static String sanitizeFilename(String rawName) {
        if (rawName == null || rawName.isBlank()) return "document.txt";
        String stripped = rawName.replace('\\', '/');
        int lastSlash = stripped.lastIndexOf('/');
        String base = lastSlash >= 0 ? stripped.substring(lastSlash + 1) : stripped;
        return base.isBlank() ? "document.txt" : base.trim();
    }
}
