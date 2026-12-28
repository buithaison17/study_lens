package com.studylens.course.controller;

import com.studylens.common.security.AuthPrincipal;
import com.studylens.course.dto.CourseDtos.CourseDocumentResponse;
import com.studylens.course.service.CourseDocumentService;
import com.studylens.course.service.CourseDocumentService.DownloadedDocument;
import java.nio.charset.StandardCharsets;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/courses/{courseId}/documents")
public class CourseDocumentController {

    private final CourseDocumentService documentService;

    public CourseDocumentController(CourseDocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CourseDocumentResponse> upload(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @RequestPart("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(documentService.upload(principal.id(), courseId, file));
    }

    @GetMapping("/{docId}/download")
    public ResponseEntity<Resource> download(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @PathVariable String docId) {
        DownloadedDocument downloaded = documentService.download(principal.id(), courseId, docId);

        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(downloaded.filename(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentType(MediaType.parseMediaType(downloaded.contentType()))
                .contentLength(downloaded.sizeBytes())
                .body(downloaded.resource());
    }

    @DeleteMapping("/{docId}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @PathVariable String docId) {
        documentService.delete(principal.id(), courseId, docId);
        return ResponseEntity.noContent().build();
    }
}
