package com.studylens.course.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.studylens.common.config.AppProperties;
import com.studylens.course.dto.CourseDtos.CourseDocumentResponse;
import com.studylens.course.dto.CourseDtos.CourseResponse;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import com.studylens.course.model.Course;
import com.studylens.course.model.CourseDocumentMeta;
import com.studylens.course.repository.CourseRepository;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

@ExtendWith(MockitoExtension.class)
class CourseDocumentServiceTest {

    @Mock
    private CourseRepository courseRepository;

    @Mock
    private GridFsTemplate gridFsTemplate;

    private CourseDocumentService documentService;

    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Jwt("dGVzdC1zZWNyZXQta2V5LWZvci1zdHVkeWxlbnMtand0LXNlcnZpY2UtdGVzdHMtMjU2Yml0cw==", 900_000L, 604_800_000L),
                new AppProperties.Cookie("studylens_refresh_token", false, "Lax", ""),
                new AppProperties.Google(""),
                new AppProperties.PasswordReset(15L),
                new AppProperties.OpenAi("", "https://api.openai.com/v1", "gpt-5.4-mini", 60),
                new AppProperties.Upload(1024L, 10_000));
        documentService = new CourseDocumentService(courseRepository, gridFsTemplate, new DocumentTextExtractor(props), props);
    }

    @Test
    void uploadStoresInGridFsAndExtractsText() {
        Course course = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        course.setId("c-1");
        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));
        when(gridFsTemplate.store(any(InputStream.class), eq("lecture1.txt"), eq("text/plain"), any(Document.class)))
                .thenReturn(new ObjectId());
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));

        MockMultipartFile file = new MockMultipartFile(
                "file", "lecture1.txt", "text/plain", "Quy luật cung cầu".getBytes(StandardCharsets.UTF_8));

        CourseDocumentResponse res = documentService.upload("u-1", "c-1", file);

        assertThat(res.name()).isEqualTo("lecture1.txt");
        assertThat(res.contentPreview()).contains("Quy luật cung cầu");
        assertThat(course.getDocuments()).hasSize(1);
        assertThat(course.getDocuments().get(0).getExtractedText()).contains("Quy luật cung cầu");
    }

    @Test
    void uploadRejectsFileExceedingLimit() {
        Course course = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        course.setId("c-1");
        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));

        MockMultipartFile bigFile = new MockMultipartFile("file", "big.txt", "text/plain", new byte[2048]);

        assertThatThrownBy(() -> documentService.upload("u-1", "c-1", bigFile))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.FILE_TOO_LARGE);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.PAYLOAD_TOO_LARGE);
                });
    }

    @Test
    void deleteSoftDeletesMetadataAndPreservesGridFsBinary() {
        ObjectId oid = new ObjectId();
        CourseDocumentMeta meta = new CourseDocumentMeta(
                "doc_1", oid.toHexString(), "notes.txt", 12, "text/plain", Instant.now(), "hello", "hello");
        Course course = new Course("u-1", "Toán", null, null, List.of());
        course.setId("c-1");
        course.setDocuments(new ArrayList<>(List.of(meta)));

        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));

        documentService.delete("u-1", "c-1", "doc_1");

        assertThat(meta.getDeletedAt()).isNotNull();
        verify(gridFsTemplate, never()).delete(any(Query.class));
        assertThat(course.getDocuments()).hasSize(1);
        assertThat(CourseResponse.from(course).documents()).isEmpty();
        verify(courseRepository).save(course);
    }
}
