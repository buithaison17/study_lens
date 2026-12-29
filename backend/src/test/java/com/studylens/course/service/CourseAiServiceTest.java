package com.studylens.course.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studylens.common.config.AppProperties;
import com.studylens.course.dto.CourseAiDtos.AnalyzeEssayWeaknessRequest;
import com.studylens.course.dto.CourseAiDtos.AnalyzeQuizWeaknessRequest;
import com.studylens.course.dto.CourseAiDtos.AskTutorRequest;
import com.studylens.course.dto.CourseAiDtos.AskTutorResponse;
import com.studylens.course.dto.CourseAiDtos.EvaluateEssayRequest;
import com.studylens.course.dto.CourseAiDtos.EvaluateEssayResponse;
import com.studylens.course.dto.CourseAiDtos.GenerateEssaySetRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateQuizRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateRoadmapRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateRoadmapResponse;
import com.studylens.course.dto.CourseAiDtos.GeneratedEssayExercise;
import com.studylens.course.dto.CourseAiDtos.GeneratedQuizQuestion;
import com.studylens.course.dto.CourseAiDtos.MissedQuizQuestion;
import com.studylens.course.dto.CourseAiDtos.RoadmapProgressEvent;
import com.studylens.course.dto.CourseAiDtos.WeakEssayItem;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.model.Course;
import com.studylens.course.model.CourseDocumentMeta;
import com.studylens.course.model.LessonMastery;
import com.studylens.course.model.StageLesson;
import com.studylens.course.model.StudyStage;
import com.studylens.course.repository.CourseRepository;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class CourseAiServiceTest {

    @Mock
    private CourseService courseService;

    @Mock
    private CourseRepository courseRepository;

    @Mock
    private OpenAiClient openAiClient;

    private CourseAiService aiService;
    private Course sampleCourse;

    private static final String OUTLINE_TWO_LESSONS_JSON = """
            {
              "summary": "Lộ trình 1 chặng trọng tâm",
              "stages": [
                {
                  "title": "Chặng 1: Cung và Cầu",
                  "summary": "Nắm vững quy luật cung cầu",
                  "estimatedMinutes": 45,
                  "keyPoints": ["Định nghĩa cầu", "Cân bằng thị trường"],
                  "focusKeywords": ["cung cầu", "độ co giãn"],
                  "lessons": [
                    {
                      "title": "Bài 1.1: Quy luật cầu và đường cầu",
                      "objective": "Hiểu cơ chế giá và lượng cầu",
                      "estimatedMinutes": 25,
                      "focusKeywords": ["quy luật cầu", "độ co giãn"]
                    },
                    {
                      "title": "Bài 1.2: Cân bằng thị trường",
                      "objective": "Phân tích trạng thái dư thừa và thiếu hụt",
                      "estimatedMinutes": 20,
                      "focusKeywords": ["cân bằng thị trường", "giá trần"]
                    }
                  ]
                }
              ]
            }
            """;

    private static final String OUTLINE_SINGLE_LESSON_JSON = """
            {
              "summary": "Lộ trình 1 chặng trọng tâm",
              "stages": [
                {
                  "title": "Chặng 1: Cung và Cầu",
                  "summary": "Nắm vững quy luật cung cầu",
                  "estimatedMinutes": 45,
                  "keyPoints": ["Định nghĩa cầu"],
                  "focusKeywords": ["cung cầu"],
                  "lessons": [
                    {
                      "title": "Bài 1: Quy luật cầu",
                      "objective": "Hiểu quy luật cầu",
                      "estimatedMinutes": 25,
                      "focusKeywords": ["quy luật cầu"]
                    }
                  ]
                }
              ]
            }
            """;

    private static final String LESSON_DETAIL_JSON = """
            {
              "sections": [
                {
                  "heading": "1. Bản chất quy luật cầu",
                  "paragraphs": [
                    "Khi các yếu tố khác không đổi, giá tăng làm lượng cầu giảm.",
                    "Đường cầu dốc xuống từ trái sang phải do hiệu ứng thay thế và hiệu ứng thu nhập.",
                    "Cần phân biệt rõ sự di chuyển dọc đường cầu với dịch chuyển toàn bộ đường cầu."
                  ],
                  "takeaways": ["Phân biệt di chuyển và dịch chuyển", "Giá tỷ lệ nghịch với lượng cầu"],
                  "subsections": ["Hiệu ứng thay thế: người tiêu dùng chuyển sang hàng hóa rẻ hơn."],
                  "examples": ["Ví dụ: Giá cà phê tăng 20% khiến lượng mua giảm 15%."],
                  "references": ["chuong1.pdf"]
                }
              ],
              "concepts": [
                {
                  "term": "Độ co giãn của cầu theo giá",
                  "formulaOrRule": "Ed = %dQ / %dP",
                  "example": "Giá tăng 10%, lượng cầu giảm 20% => Ed = -2",
                  "relatedConcepts": ["Tổng doanh thu"],
                  "difficulty": "basic",
                  "commonMistakes": ["Bỏ quên dấu âm hoặc nhầm với độ dốc đường cầu"]
                }
              ],
              "examTraps": [
                {
                  "trap": "Nhầm dịch chuyển đường cầu khi giá hàng hóa đó thay đổi",
                  "howToAvoid": "Giá của chính hàng hóa chỉ gây di chuyển dọc đường cầu",
                  "relatedTopics": ["Cân bằng thị trường"],
                  "preventionTips": ["Kiểm tra xem biến thay đổi nằm trên trục tung hay ngoài mô hình"],
                  "relatedSectionId": "1. Bản chất quy luật cầu"
                }
              ]
            }
            """;

    @BeforeEach
    void setUp() {
        aiService = new CourseAiService(courseService, courseRepository, openAiClient, new ObjectMapper());
        sampleCourse = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        sampleCourse.setId("c-1");
        sampleCourse.setDocuments(List.of(new CourseDocumentMeta(
                "doc_1", "grid_1", "chuong1.pdf", 1024, "application/pdf", Instant.now(), "Cung cầu", "Quy luật cung cầu và độ co giãn")));
    }

    @Test
    void generateRoadmapBuildsOutlineAndSkeletonLessonsWithoutGeneratingLessonDetails() {
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyRoadmapOutline"), anyMap()))
                .thenReturn(OUTLINE_TWO_LESSONS_JSON);

        GenerateRoadmapResponse res = aiService.generateRoadmap("u-1", "c-1", new GenerateRoadmapRequest(null, true));

        assertThat(res.summary()).isEqualTo("Lộ trình 1 chặng trọng tâm");
        assertThat(res.course().stages()).hasSize(1);
        StudyStage stage = res.course().stages().get(0);
        assertThat(stage.getTitle()).isEqualTo("Cung và Cầu");
        assertThat(stage.getLessons()).hasSize(2);

        StageLesson firstLesson = stage.getLessons().get(0);
        assertThat(firstLesson.getTitle()).isEqualTo("Quy luật cầu và đường cầu");
        assertThat(firstLesson.getObjective()).isEqualTo("Hiểu cơ chế giá và lượng cầu");
        assertThat(firstLesson.getFocusKeywords()).containsExactly("quy luật cầu", "độ co giãn");
        assertThat(firstLesson.getSections()).isEmpty();
        assertThat(firstLesson.getConcepts()).isEmpty();
        assertThat(firstLesson.getExamTraps()).isEmpty();
        assertThat(stage.getLessons().get(1).getTitle()).isEqualTo("Cân bằng thị trường");

        verify(openAiClient, never()).generateStructuredJson(anyString(), anyString(), eq("StudyLessonDetail"), anyMap());
        verify(openAiClient, never()).generateText(anyString(), anyList());
        verify(courseService).recordTodayActivity("u-1");
    }

    @Test
    void generateRoadmapMapsChunksBeforeOutlineForLongDocuments() {
        String longDocText = ("Chương 1 Cung cầu và cân bằng thị trường. " + "Nội dung chi tiết cung cầu. ".repeat(220) + "\n\n")
                + ("Chương 2 Độ co giãn của cầu theo giá Ed. " + "Phân tích độ co giãn và doanh thu. ".repeat(220) + "\n\n")
                + ("Chương 3 Cấu trúc thị trường độc quyền. " + "Doanh thu cận biên và chi phí cận biên. ".repeat(220));
        Course longCourse = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        longCourse.setId("c-long");
        longCourse.setDocuments(List.of(new CourseDocumentMeta(
                "doc_long", "grid_long", "giao-trinh.pdf", 50_000, "application/pdf", Instant.now(), "p", longDocText)));

        when(courseService.findOwnedCourse("u-1", "c-long")).thenReturn(longCourse);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(openAiClient.generateText(anyString(), anyList())).thenReturn("- Tóm tắt chunk ngắn gọn về cung cầu và độ co giãn.");
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyRoadmapOutline"), anyMap()))
                .thenReturn(OUTLINE_SINGLE_LESSON_JSON);

        GenerateRoadmapResponse res = aiService.generateRoadmap("u-1", "c-long", new GenerateRoadmapRequest(null, true));

        assertThat(res.course().stages()).hasSize(1);
        assertThat(res.course().stages().get(0).getLessons()).hasSize(1);
        assertThat(res.course().stages().get(0).getLessons().get(0).getSections()).isEmpty();
        verify(openAiClient, times(new DocumentChunker().chunkDocuments(null, longCourse.getDocuments()).size()))
                .generateText(anyString(), anyList());
        verify(openAiClient, never()).generateStructuredJson(anyString(), anyString(), eq("StudyLessonDetail"), anyMap());
        ArgumentCaptor<String> outlinePromptCaptor = ArgumentCaptor.forClass(String.class);
        verify(openAiClient).generateStructuredJson(anyString(), outlinePromptCaptor.capture(), eq("StudyRoadmapOutline"), anyMap());
        assertThat(outlinePromptCaptor.getValue()).contains("Tóm tắt chunk ngắn gọn");
    }

    @Test
    void generateRoadmapRetriesOnceOnMalformedOutlineJson() {
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyRoadmapOutline"), anyMap()))
                .thenReturn("not valid json")
                .thenReturn(OUTLINE_SINGLE_LESSON_JSON);

        GenerateRoadmapResponse res = aiService.generateRoadmap("u-1", "c-1", new GenerateRoadmapRequest(null, true));

        assertThat(res.course().stages()).hasSize(1);
        verify(openAiClient, times(2)).generateStructuredJson(anyString(), anyString(), eq("StudyRoadmapOutline"), anyMap());
    }

    @Test
    void generateRoadmapEmitsMonotonicProgressEventsUpTo100Percent() {
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyRoadmapOutline"), anyMap()))
                .thenReturn(OUTLINE_TWO_LESSONS_JSON);

        List<RoadmapProgressEvent> events = new CopyOnWriteArrayList<>();
        GenerateRoadmapResponse res = aiService.generateRoadmap(
                "u-1", "c-1", new GenerateRoadmapRequest(null, true), events::add);

        assertThat(res.course().stages()).hasSize(1);
        assertThat(events).isNotEmpty();
        assertThat(events.get(0).percent()).isGreaterThan(0);
        assertThat(events.get(events.size() - 1).percent()).isEqualTo(100);
        for (int i = 1; i < events.size(); i++) {
            assertThat(events.get(i).percent()).isGreaterThanOrEqualTo(events.get(i - 1).percent());
        }
        assertThat(events).extracting(RoadmapProgressEvent::phase).contains("outline", "saving", "complete");
    }

    @Test
    void generateLessonContentGeneratesDeepDetailPreservesIdAndMasteryAndIsIdempotent() {
        StageLesson skeleton = new StageLesson(
                "les-1", "Quy luật cầu và đường cầu", 25, LessonMastery.OKAY,
                List.of(), List.of(), List.of(),
                "Hiểu cơ chế giá và lượng cầu", List.of("quy luật cầu", "độ co giãn"));
        StudyStage stage = new StudyStage("stg-1", "Cung và Cầu", false, "Nắm vững cung cầu", 45, List.of(), List.of(skeleton));
        sampleCourse.setStages(List.of(stage));

        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyLessonDetail"), anyMap()))
                .thenReturn(LESSON_DETAIL_JSON);

        com.studylens.course.dto.CourseDtos.CourseResponse updated = aiService.generateLessonContent(
                "u-1", "c-1", "stg-1", "les-1", false);

        StageLesson populated = updated.stages().get(0).getLessons().get(0);
        assertThat(populated.getId()).isEqualTo("les-1");
        assertThat(populated.getMastery()).isEqualTo(LessonMastery.OKAY);
        assertThat(populated.getSections()).hasSize(1);
        assertThat(populated.getSections().get(0).paragraphs()).hasSize(3);
        assertThat(populated.getConcepts().get(0).commonMistakes()).hasSize(1);
        assertThat(populated.getExamTraps().get(0).preventionTips()).hasSize(1);
        verify(openAiClient, times(1)).generateStructuredJson(anyString(), anyString(), eq("StudyLessonDetail"), anyMap());
        verify(courseService).recordTodayActivity("u-1");

        // Second call without force must NOT call AI again
        aiService.generateLessonContent("u-1", "c-1", "stg-1", "les-1", false);
        verify(openAiClient, times(1)).generateStructuredJson(anyString(), anyString(), eq("StudyLessonDetail"), anyMap());

        // Calling with force=true regenerates
        aiService.generateLessonContent("u-1", "c-1", "stg-1", "les-1", true);
        verify(openAiClient, times(2)).generateStructuredJson(anyString(), anyString(), eq("StudyLessonDetail"), anyMap());
    }

    @Test
    void generateLessonContentParsesLenientJsonAndRetriesOnceOnMalformedDetail() {
        StageLesson skeleton = new StageLesson(
                "les-1", "Ví dụ code", 20, LessonMastery.UNRATED,
                List.of(), List.of(), List.of(), "Nắm cú pháp", List.of("code"));
        sampleCourse.setStages(List.of(new StudyStage("stg-1", "Chặng 1", false, "Tóm tắt", 30, List.of(), List.of(skeleton))));

        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyLessonDetail"), anyMap()))
                .thenReturn("{truncated json")
                .thenReturn("{\n"
                        + "  \"sections\": [\n"
                        + "    {\n"
                        + "      \"heading\": \"1. Ví dụ code\",\n"
                        + "      \"paragraphs\": [\"Đoạn có xuống dòng thô:\nconst x = 1;\"],\n"
                        + "      \"takeaways\": [\"Ý chính\",],\n"
                        + "      \"subsections\": [],\n"
                        + "      \"examples\": [],\n"
                        + "      \"references\": [],\n"
                        + "    },\n"
                        + "  ],\n"
                        + "  \"concepts\": [],\n"
                        + "  \"examTraps\": [],\n"
                        + "}");

        com.studylens.course.dto.CourseDtos.CourseResponse res = aiService.generateLessonContent(
                "u-1", "c-1", "stg-1", "les-1", false);

        assertThat(res.stages().get(0).getLessons().get(0).getSections()).hasSize(1);
        verify(openAiClient, times(2)).generateStructuredJson(anyString(), anyString(), eq("StudyLessonDetail"), anyMap());
    }

    @Test
    void generateLessonContentRejectsUnknownLessonAndPreservesRateLimitErrors() {
        StageLesson skeleton = new StageLesson(
                "les-1", "Bài 1", 20, LessonMastery.UNRATED, List.of(), List.of(), List.of());
        sampleCourse.setStages(List.of(new StudyStage("stg-1", "Chặng 1", false, "Tóm tắt", 30, List.of(), List.of(skeleton))));
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);

        assertThatThrownBy(() -> aiService.generateLessonContent("u-1", "c-1", "stg-1", "les-missing", false))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.LESSON_NOT_FOUND);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                });

        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyLessonDetail"), anyMap()))
                .thenThrow(new CourseException(
                        CourseErrorCode.AI_RATE_LIMITED,
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Hệ thống AI đang quá tải."));

        assertThatThrownBy(() -> aiService.generateLessonContent("u-1", "c-1", "stg-1", "les-1", false))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.AI_RATE_LIMITED);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
                });
        verify(courseRepository, never()).save(any());
    }

    @Test
    void generateRoadmapRejectsWhenAiReturnsEmptyStagesWithoutDeletingExistingStages() {
        StudyStage existingStage = new StudyStage("stg_old", "Chặng cũ", false, "Tóm tắt cũ", 30, List.of(), List.of());
        sampleCourse.setStages(List.of(existingStage));
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyRoadmapOutline"), anyMap()))
                .thenReturn("""
                        {
                          "summary": "Không có chặng nào",
                          "stages": []
                        }
                        """);

        assertThatThrownBy(() -> aiService.generateRoadmap("u-1", "c-1", new GenerateRoadmapRequest(null, true)))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.AI_UPSTREAM_ERROR);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_GATEWAY);
                });

        assertThat(existingStage.getDeletedAt()).isNull();
        verify(courseRepository, never()).save(any());
    }

    @Test
    void generateRoadmapRejectsWhenCourseHasOnlySoftDeletedDocuments() {
        CourseDocumentMeta deletedDoc = new CourseDocumentMeta(
                "doc_del", "grid_del", "old.pdf", 512, "application/pdf", Instant.now(), "Old", "Old text");
        deletedDoc.setDeletedAt(Instant.now());
        Course course = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        course.setId("c-del-doc");
        course.setDocuments(List.of(deletedDoc));
        when(courseService.findOwnedCourse("u-1", "c-del-doc")).thenReturn(course);

        assertThatThrownBy(() -> aiService.generateRoadmap("u-1", "c-del-doc", new GenerateRoadmapRequest(null, true)))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.DOCUMENT_NOT_FOUND);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                });
    }

    @Test
    void generateRoadmapRejectsWhenCourseHasNoUploadedDocuments() {
        Course courseWithoutDocs = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        courseWithoutDocs.setId("c-empty");
        when(courseService.findOwnedCourse("u-1", "c-empty")).thenReturn(courseWithoutDocs);

        assertThatThrownBy(() -> aiService.generateRoadmap("u-1", "c-empty", new GenerateRoadmapRequest("Đề cương", true)))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.DOCUMENT_NOT_FOUND);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                });
    }

    @Test
    void generateQuizReusesUpToHalfFromBankAsksAiForRemainderAndSavesNewQuestions() {
        QuizBankService bankService = org.mockito.Mockito.mock(QuizBankService.class);
        CourseAiService serviceWithBank = new CourseAiService(
                courseService, courseRepository, openAiClient, new ObjectMapper(), new DocumentChunker(), bankService);

        StageLesson lesson = new StageLesson(
                "les-1", "Độ co giãn cầu theo giá", 25, LessonMastery.UNRATED,
                List.of(new StageLesson.LessonSection("s1", "Công thức Ed", List.of("Ed = %dQ / %dP"), List.of(), List.of(), List.of(), List.of())),
                List.of(), List.of());
        StudyStage stage = new StudyStage("stg-1", "Cung và Cầu", false, "Phân tích cung cầu", 45, List.of(), List.of(lesson));
        sampleCourse.setStages(List.of(stage));

        List<GeneratedQuizQuestion> reused = List.of(
                new GeneratedQuizQuestion("q_bank_1", "Câu ngân hàng 1?", List.of("A", "B", "C", "D"), 0, "gt1"),
                new GeneratedQuizQuestion("q_bank_2", "Câu ngân hàng 2?", List.of("A", "B", "C", "D"), 1, "gt2"));

        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(bankService.findRelevantQuestions(
                eq("u-1"), eq(sampleCourse), eq("Cung và Cầu"), eq("Độ co giãn cầu theo giá"), anyString(), eq("medium"), eq(2)))
                .thenReturn(reused);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("QuizQuestionSet"), anyMap()))
                .thenReturn("""
                        {
                          "questions": [
                            {"prompt": "Câu AI mới 1?", "options": ["A", "B", "C", "D"], "correctIndex": 0, "explanation": "ok1"},
                            {"prompt": "Câu AI mới 2?", "options": ["A", "B", "C", "D"], "correctIndex": 1, "explanation": "ok2"},
                            {"prompt": "Câu AI mới 3?", "options": ["A", "B", "C", "D"], "correctIndex": 2, "explanation": "ok3"}
                          ]
                        }
                        """);

        when(bankService.createDraftAttempt(
                eq("u-1"), eq(sampleCourse), eq("stg-1"), eq("Cung và Cầu"), eq("les-1"), eq("Độ co giãn cầu theo giá"), eq("medium"), anyList()))
                .thenReturn("draft_quiz_1");

        List<GeneratedQuizQuestion> quiz = serviceWithBank.generateQuiz(
                "u-1",
                "c-1",
                new GenerateQuizRequest("stg-1", "Cung và Cầu", "les-1", "Độ co giãn cầu theo giá", 5, "medium", true));

        assertThat(quiz).hasSize(5);
        assertThat(quiz.get(0).attemptId()).isEqualTo("draft_quiz_1");
        assertThat(quiz).extracting(GeneratedQuizQuestion::prompt)
                .contains("Câu ngân hàng 1?", "Câu ngân hàng 2?", "Câu AI mới 1?", "Câu AI mới 2?", "Câu AI mới 3?");

        ArgumentCaptor<String> promptCaptor = ArgumentCaptor.forClass(String.class);
        verify(openAiClient).generateStructuredJson(anyString(), promptCaptor.capture(), eq("QuizQuestionSet"), anyMap());
        assertThat(promptCaptor.getValue())
                .contains("Số câu hỏi: 3")
                .contains("Độ co giãn cầu theo giá")
                .contains("Câu ngân hàng 1?");
        verify(bankService).saveGeneratedQuestions(
                eq("u-1"), eq(sampleCourse), eq("Cung và Cầu"), eq("Độ co giãn cầu theo giá"), eq("medium"), anyList());
    }

    @Test
    void generateQuizSkipsBankLookupWhenReuseFlagIsFalseButStillSavesNewQuestions() {
        QuizBankService bankService = org.mockito.Mockito.mock(QuizBankService.class);
        CourseAiService serviceWithBank = new CourseAiService(
                courseService, courseRepository, openAiClient, new ObjectMapper(), new DocumentChunker(), bankService);

        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("QuizQuestionSet"), anyMap()))
                .thenReturn("""
                        {
                          "questions": [
                            {"prompt": "Câu mới A?", "options": ["A", "B", "C", "D"], "correctIndex": 0, "explanation": "ok"},
                            {"prompt": "Câu mới B?", "options": ["A", "B", "C", "D"], "correctIndex": 1, "explanation": "ok"},
                            {"prompt": "Câu mới C?", "options": ["A", "B", "C", "D"], "correctIndex": 2, "explanation": "ok"}
                          ]
                        }
                        """);

        List<GeneratedQuizQuestion> quiz = serviceWithBank.generateQuiz(
                "u-1", "c-1", new GenerateQuizRequest(null, "Cung cầu", null, null, 3, "basic", false));

        assertThat(quiz).hasSize(3);
        verify(bankService, never()).findRelevantQuestions(any(), any(), any(), any(), any(), any(), org.mockito.ArgumentMatchers.anyInt());
        verify(bankService).saveGeneratedQuestions(eq("u-1"), eq(sampleCourse), eq("Cung cầu"), eq(null), eq("basic"), anyList());
    }

    @Test
    void generateQuizAndEssayAndAskTutorSelectRelevantChunksMatchingTopic() {
        Course multiDocCourse = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        multiDocCourse.setId("c-multi");
        multiDocCourse.setDocuments(List.of(
                new CourseDocumentMeta("doc_1", "g1", "chuong1-lich-su.pdf", 10_000, "application/pdf", Instant.now(), "p",
                        "Lịch sử tư tưởng kinh tế cổ điển Adam Smith bàn tay vô hình. ".repeat(220)),
                new CourseDocumentMeta("doc_2", "g2", "chuong2-co-gian.pdf", 10_000, "application/pdf", Instant.now(), "p",
                        "Độ co giãn của cầu theo giá Ed và tác động lên tổng doanh thu TR. ".repeat(220)),
                new CourseDocumentMeta("doc_3", "g3", "chuong3-doc-quyen.pdf", 10_000, "application/pdf", Instant.now(), "p",
                        "Thị trường độc quyền tự nhiên và tổn thất vô ích xã hội DWL. ".repeat(220))));

        when(courseService.findOwnedCourse("u-1", "c-multi")).thenReturn(multiDocCourse);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("QuizQuestionSet"), anyMap()))
                .thenReturn("""
                        {
                          "questions": [
                            {
                              "prompt": "Khi |Ed| > 1, giảm giá làm tổng doanh thu thay đổi thế nào?",
                              "options": ["Tăng", "Giảm", "Không đổi", "Bằng 0"],
                              "correctIndex": 0,
                              "explanation": "Cầu co giãn nhiều nên giảm giá làm TR tăng."
                            }
                          ]
                        }
                        """);

        List<GeneratedQuizQuestion> quiz = aiService.generateQuiz(
                "u-1", "c-multi", new GenerateQuizRequest(null, "Độ co giãn của cầu theo giá", 5, "medium"));
        assertThat(quiz).hasSize(1);
        ArgumentCaptor<String> quizPromptCaptor = ArgumentCaptor.forClass(String.class);
        verify(openAiClient).generateStructuredJson(anyString(), quizPromptCaptor.capture(), eq("QuizQuestionSet"), anyMap());
        assertThat(quizPromptCaptor.getValue()).contains("chuong2-co-gian.pdf");
        assertThat(quizPromptCaptor.getValue().length()).isLessThan(20_000);

        when(openAiClient.generateText(anyString(), anyList())).thenReturn("Tổn thất vô ích DWL xảy ra trong độc quyền.");
        AskTutorResponse tutor = aiService.askTutor(
                "u-1", "c-multi", new AskTutorRequest("Giải thích tổn thất vô ích DWL trong độc quyền", null, null, List.of()));
        assertThat(tutor.answer()).contains("DWL");
        assertThat(tutor.citedDocuments()).contains("chuong3-doc-quyen.pdf");
    }

    @Test
    void generateQuizAndEssayAndEvaluateAndAskTutor() {
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("QuizQuestionSet"), anyMap()))
                .thenReturn("""
                        {
                          "questions": [
                            {
                              "prompt": "Khi giá tăng, lượng cầu thay đổi thế nào?",
                              "options": ["Giảm", "Tăng", "Không đổi", "Bằng 0"],
                              "correctIndex": 0,
                              "explanation": "Theo quy luật cầu."
                            }
                          ]
                        }
                        """);

        List<GeneratedQuizQuestion> quiz = aiService.generateQuiz(
                "u-1", "c-1", new GenerateQuizRequest(null, "Cung cầu", 5, "medium"));
        assertThat(quiz).hasSize(1);
        assertThat(quiz.get(0).correctIndex()).isEqualTo(0);

        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("EssayExerciseSet"), anyMap()))
                .thenReturn("""
                        {
                          "exercises": [
                            {
                              "topicTitle": "Cung cầu",
                              "prompt": "Phân tích tác động của giá trần.",
                              "structureHint": "3 phần",
                              "rubricPoints": ["Nêu định nghĩa", "Phân tích thiếu hụt"]
                            }
                          ]
                        }
                        """);

        List<GeneratedEssayExercise> essays = aiService.generateEssaySet(
                "u-1", "c-1", new GenerateEssaySetRequest(null, "Cung cầu", 2, "analysis"));
        assertThat(essays).hasSize(1);
        assertThat(essays.get(0).rubricPoints()).hasSize(2);

        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("EssayEvaluation"), anyMap()))
                .thenReturn("""
                        {
                          "passed": true,
                          "scorePercent": 85,
                          "feedback": "Lập luận rõ ràng.",
                          "missingPoints": [],
                          "suggestedImprovements": ["Thêm đồ thị minh họa"]
                        }
                        """);

        EvaluateEssayResponse eval = aiService.evaluateEssay(
                "u-1",
                "c-1",
                new EvaluateEssayRequest("Phân tích giá trần", List.of("Nêu định nghĩa"), "Giá trần thấp hơn giá cân bằng gây thiếu hụt.", List.of(0)));
        assertThat(eval.passed()).isTrue();
        assertThat(eval.scorePercent()).isEqualTo(85);

        when(openAiClient.generateText(anyString(), anyList())).thenReturn("Đường cầu dịch chuyển khi thu nhập thay đổi.");
        AskTutorResponse tutor = aiService.askTutor("u-1", "c-1", new AskTutorRequest("Khi nào đường cầu dịch chuyển?", null, null, List.of()));
        assertThat(tutor.answer()).contains("thu nhập");
        assertThat(tutor.citedDocuments()).containsExactly("chuong1.pdf");
    }

    @Test
    void analyzeQuizWeaknessesSendsMissedQuestionsAndRoadmapSanitizesLinksAndPersistsToAttempt() {
        QuizBankService bankService = org.mockito.Mockito.mock(QuizBankService.class);
        CourseAiService serviceWithBank = new CourseAiService(
                courseService, courseRepository, openAiClient, new ObjectMapper(), new DocumentChunker(), bankService);

        StageLesson lesson1 = new StageLesson(
                "les-bool", "Các định luật Đại số Boole", 25, LessonMastery.UNRATED,
                List.of(), List.of(), List.of());
        StageLesson lesson2 = new StageLesson(
                "les-logic", "Phép kéo theo và tương đương lôgích", 20, LessonMastery.UNRATED,
                List.of(), List.of(), List.of());
        StudyStage stage = new StudyStage(
                "stg-1", "Lôgích và Đại số Boole", false, "Nền tảng Boole", 45, List.of(), List.of(lesson1, lesson2));
        sampleCourse.setStages(List.of(stage));

        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("QuizWeaknessAnalysis"), anyMap()))
                .thenReturn("""
                        {
                          "summary": "Bạn đang nhầm ở định luật hấp thụ và phép biến đổi kéo theo.",
                          "weakAreas": [
                            {
                              "topic": "Định luật hấp thụ trong Đại số Boole",
                              "whyMistaken": "Bạn chọn nhầm b thay vì a do chưa nhớ luật $a \\\\lor (a \\\\land b) = a$.",
                              "studyAction": "Ôn lại bảng định luật Boole và tự lập bảng chân trị kiểm chứng.",
                              "questionNumbers": [2, 99],
                              "suggestedStageId": "stg-1",
                              "suggestedLessonId": "les-bool",
                              "suggestedLessonTitle": "Các định luật Đại số Boole"
                            },
                            {
                              "topic": "Phép kéo theo lôgích",
                              "whyMistaken": "Bạn bỏ trống câu hỏi này.",
                              "studyAction": "Ghi nhớ $p \\\\Rightarrow q \\\\equiv \\\\bar{p} \\\\lor q$.",
                              "questionNumbers": [3],
                              "suggestedStageId": "stg-fake",
                              "suggestedLessonId": "les-fake",
                              "suggestedLessonTitle": "Bài không tồn tại"
                            }
                          ]
                        }
                        """);

        AnalyzeQuizWeaknessRequest req = new AnalyzeQuizWeaknessRequest(
                "att-1",
                "Lôgích và Đại số Boole",
                null,
                List.of(
                        new MissedQuizQuestion(
                                2,
                                "Theo tính chất hấp thụ, a v (a ^ b) bằng gì?",
                                List.of("a", "b", "0", "1"),
                                1,
                                0,
                                "Luật hấp thụ cho a v (a ^ b) = a."),
                        new MissedQuizQuestion(
                                3,
                                "Mệnh đề p => q tương đương với mệnh đề nào?",
                                List.of("not p v q", "p ^ q", "not q v p", "p v q"),
                                -1,
                                0,
                                "p => q chỉ sai khi p đúng và q sai.")));

        CompletedQuizRecord.QuizWeaknessAnalysis result = serviceWithBank.analyzeQuizWeaknesses("u-1", "c-1", req);

        assertThat(result.summary()).contains("định luật hấp thụ");
        assertThat(result.analyzedAt()).isNotNull();
        assertThat(result.weakAreas()).hasSize(2);

        CompletedQuizRecord.WeakKnowledgeArea area1 = result.weakAreas().get(0);
        assertThat(area1.questionNumbers()).containsExactly(2);
        assertThat(area1.suggestedStageId()).isEqualTo("stg-1");
        assertThat(area1.suggestedLessonId()).isEqualTo("les-bool");
        assertThat(area1.suggestedLessonTitle()).isEqualTo("Các định luật Đại số Boole");

        CompletedQuizRecord.WeakKnowledgeArea area2 = result.weakAreas().get(1);
        assertThat(area2.questionNumbers()).containsExactly(3);
        assertThat(area2.suggestedStageId()).isNull();
        assertThat(area2.suggestedLessonId()).isNull();
        assertThat(area2.suggestedLessonTitle()).isNull();

        ArgumentCaptor<String> promptCaptor = ArgumentCaptor.forClass(String.class);
        verify(openAiClient).generateStructuredJson(anyString(), promptCaptor.capture(), eq("QuizWeaknessAnalysis"), anyMap());
        assertThat(promptCaptor.getValue())
                .contains("Câu 2")
                .contains("Đáp án học viên chọn: b")
                .contains("Đáp án học viên chọn: Chưa chọn đáp án")
                .contains("les-bool")
                .contains("Các định luật Đại số Boole");

        verify(bankService).saveWeaknessAnalysis(eq("u-1"), eq("c-1"), eq("att-1"), eq(result));
    }

    @Test
    void analyzeQuizWeaknessesRejectsEmptyMissedQuestions() {
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);

        assertThatThrownBy(() -> aiService.analyzeQuizWeaknesses(
                "u-1",
                "c-1",
                new AnalyzeQuizWeaknessRequest("att-1", "Chặng 1", null, List.of())))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                });
        verify(openAiClient, never()).generateStructuredJson(anyString(), anyString(), anyString(), anyMap());
    }

    @Test
    void generateQuizBatchesLargeQuestionCountsUpTo40WithoutDuplicates() {
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        java.util.concurrent.atomic.AtomicInteger batchNo = new java.util.concurrent.atomic.AtomicInteger(0);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("QuizQuestionSet"), anyMap()))
                .thenAnswer(inv -> {
                    int b = batchNo.incrementAndGet();
                    StringBuilder sb = new StringBuilder("{\"questions\":[");
                    for (int i = 1; i <= 10; i++) {
                        if (i > 1) sb.append(',');
                        sb.append("{\"prompt\":\"Câu batch ").append(b).append('.').append(i)
                                .append("?\",\"options\":[\"A\",\"B\",\"C\",\"D\"],\"correctIndex\":0,\"explanation\":\"ok\"}");
                    }
                    sb.append("]}");
                    return sb.toString();
                });

        List<GeneratedQuizQuestion> quiz = aiService.generateQuiz(
                "u-1", "c-1", new GenerateQuizRequest(null, "Cung cầu", null, null, 30, "medium", false));

        assertThat(quiz).hasSize(30);
        verify(openAiClient, times(3)).generateStructuredJson(anyString(), anyString(), eq("QuizQuestionSet"), anyMap());
    }

    @Test
    void generateEssaySetReusesBankCreatesDraftAttemptAndAttachesAttemptId() {
        EssayBankService essayBank = org.mockito.Mockito.mock(EssayBankService.class);
        CourseAiService serviceWithEssayBank = new CourseAiService(
                courseService, courseRepository, openAiClient, new ObjectMapper(), new DocumentChunker(), null, essayBank);

        StageLesson lesson = new StageLesson(
                "les-1", "Độ co giãn cầu", 25, LessonMastery.UNRATED,
                List.of(new StageLesson.LessonSection("s1", "Ed", List.of("Ed = %dQ / %dP"), List.of(), List.of(), List.of(), List.of())),
                List.of(), List.of());
        sampleCourse.setStages(List.of(new StudyStage("stg-1", "Cung cầu", false, "Tóm tắt", 40, List.of(), List.of(lesson))));

        List<GeneratedEssayExercise> reused = List.of(
                new GeneratedEssayExercise("e_bank_1", "Cung cầu", "Đề ngân hàng 1", "3 phần", List.of("Ý 1")));
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(essayBank.findRelevantExercises(
                eq("u-1"), eq(sampleCourse), eq("Cung cầu"), eq("Độ co giãn cầu"), anyString(), eq("analysis"), eq(1)))
                .thenReturn(reused);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("EssayExerciseSet"), anyMap()))
                .thenReturn("""
                        {
                          "exercises": [
                            {
                              "topicTitle": "Độ co giãn cầu",
                              "prompt": "Đề AI mới 1",
                              "structureHint": "3 phần",
                              "rubricPoints": ["Nêu công thức", "Cho ví dụ"]
                            },
                            {
                              "topicTitle": "Độ co giãn cầu",
                              "prompt": "Đề AI mới 2",
                              "structureHint": "3 phần",
                              "rubricPoints": ["Phân tích doanh thu"]
                            }
                          ]
                        }
                        """);
        when(essayBank.createDraftAttempt(
                eq("u-1"), eq(sampleCourse), eq("stg-1"), eq("Cung cầu"), eq("les-1"), eq("Độ co giãn cầu"), eq("analysis"), anyList()))
                .thenReturn("essay_draft_1");

        List<GeneratedEssayExercise> result = serviceWithEssayBank.generateEssaySet(
                "u-1", "c-1", new GenerateEssaySetRequest("stg-1", "Cung cầu", "les-1", "Độ co giãn cầu", 3, "analysis", true));

        assertThat(result).hasSize(3);
        assertThat(result.get(0).attemptId()).isEqualTo("essay_draft_1");
        assertThat(result).extracting(GeneratedEssayExercise::prompt)
                .containsExactly("Đề ngân hàng 1", "Đề AI mới 1", "Đề AI mới 2");
        verify(essayBank).saveGeneratedExercises(
                eq("u-1"), eq(sampleCourse), eq("Cung cầu"), eq("Độ co giãn cầu"), eq("analysis"), anyList());
    }

    @Test
    void analyzeEssayWeaknessesSanitizesRoadmapLinksAndPersistsToEssayAttempt() {
        EssayBankService essayBank = org.mockito.Mockito.mock(EssayBankService.class);
        CourseAiService serviceWithEssayBank = new CourseAiService(
                courseService, courseRepository, openAiClient, new ObjectMapper(), new DocumentChunker(), null, essayBank);

        StageLesson lesson = new StageLesson("les-1", "Độ co giãn cầu", 20, LessonMastery.UNRATED, List.of(), List.of(), List.of());
        sampleCourse.setStages(List.of(new StudyStage("stg-1", "Cung cầu", false, "Tóm tắt", 40, List.of(), List.of(lesson))));

        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("QuizWeaknessAnalysis"), anyMap()))
                .thenReturn("""
                        {
                          "summary": "Bài tự luận còn thiếu ví dụ minh họa cho độ co giãn.",
                          "weakAreas": [
                            {
                              "topic": "Ứng dụng độ co giãn vào doanh thu",
                              "whyMistaken": "Chưa chỉ rõ điều kiện |Ed| > 1 và |Ed| < 1.",
                              "studyAction": "Ôn lại công thức liên hệ giữa Ed và TR.",
                              "questionNumbers": [1, 99],
                              "suggestedStageId": "stg-1",
                              "suggestedLessonId": "les-1",
                              "suggestedLessonTitle": "Độ co giãn cầu"
                            }
                          ]
                        }
                        """);

        CompletedQuizRecord.QuizWeaknessAnalysis analysis = serviceWithEssayBank.analyzeEssayWeaknesses(
                "u-1",
                "c-1",
                new AnalyzeEssayWeaknessRequest(
                        "essay-att-1",
                        "Cung cầu",
                        "Độ co giãn cầu",
                        List.of(new WeakEssayItem(1, "Phân tích Ed và TR", "Bài làm ngắn", 40, "Thiếu điều kiện", List.of("Nêu |Ed| > 1")))));

        assertThat(analysis.summary()).contains("độ co giãn");
        assertThat(analysis.weakAreas()).hasSize(1);
        assertThat(analysis.weakAreas().get(0).questionNumbers()).containsExactly(1);
        assertThat(analysis.weakAreas().get(0).suggestedLessonId()).isEqualTo("les-1");
        verify(essayBank).saveWeaknessAnalysis(eq("u-1"), eq("c-1"), eq("essay-att-1"), eq(analysis));
    }

    @Test
    void repairLatexJsonEscapesPreservesSingleBackslashLatexCommandsAndRealNewlines() throws Exception {
        String rawAiJson = """
                {
                  "formula": "$\\eta : V \\times V \\to \\mathbb{R}$, $\\eta(\\alpha u_1 + \\beta u_2, v)$, $\\eta(u,u) \\ge 0$, $\\eta_1(x,y) \\neq \\eta_1(y,x)$, $u = \\sum x_i e_i$, $0 \\Leftrightarrow u = 0$, $\\frac{1}{2}$",
                  "matrix": "$$\\begin{pmatrix} 4 & -2 \\\\ -2 & 2 \\end{pmatrix}$$",
                  "multiline": "Dòng 1\\nDòng 2\\tCột 2"
                }
                """;
        // Simulate LLM emitting single-backslash LaTeX (turning double backslashes into single backslashes)
        String sloppySingleBackslashJson = rawAiJson
                .replace("\\\\eta", "\\eta")
                .replace("\\\\times", "\\times")
                .replace("\\\\to", "\\to")
                .replace("\\\\mathbb", "\\mathbb")
                .replace("\\\\alpha", "\\alpha")
                .replace("\\\\beta", "\\beta")
                .replace("\\\\ge", "\\ge")
                .replace("\\\\neq", "\\neq")
                .replace("\\\\sum", "\\sum")
                .replace("\\\\Leftrightarrow", "\\Leftrightarrow")
                .replace("\\\\frac", "\\frac")
                .replace("\\\\begin", "\\begin")
                .replace("\\\\end", "\\end");

        String repaired = CourseAiService.repairLatexJsonEscapes(sloppySingleBackslashJson);
        com.fasterxml.jackson.databind.JsonNode node = new ObjectMapper().readTree(repaired);

        String formula = node.path("formula").asText();
        assertThat(formula).contains("\\eta : V \\times V \\to \\mathbb{R}");
        assertThat(formula).contains("\\alpha u_1 + \\beta u_2");
        assertThat(formula).contains("\\ge 0");
        assertThat(formula).contains("\\neq \\eta_1");
        assertThat(formula).contains("\\sum x_i e_i");
        assertThat(formula).contains("\\Leftrightarrow u = 0");
        assertThat(formula).contains("\\frac{1}{2}");

        String matrix = node.path("matrix").asText();
        assertThat(matrix).contains("\\begin{pmatrix}");
        assertThat(matrix).contains("\\end{pmatrix}");

        String multiline = node.path("multiline").asText();
        assertThat(multiline).isEqualTo("Dòng 1\nDòng 2\tCột 2");
    }

    @Test
    void restOpenAiClientRejectsMissingApiKey() {
        AppProperties props = new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Jwt("dGVzdC1zZWNyZXQta2V5LWZvci1zdHVkeWxlbnMtand0LXNlcnZpY2UtdGVzdHMtMjU2Yml0cw==", 900_000L, 604_800_000L),
                new AppProperties.Cookie("studylens_refresh_token", false, "Lax", ""),
                new AppProperties.Google(""),
                new AppProperties.PasswordReset(15L),
                new AppProperties.OpenAi("", "https://api.openai.com/v1", "gpt-5.4-mini", 60),
                new AppProperties.Upload(15_728_640L, 60_000));
        RestOpenAiClient client = new RestOpenAiClient(props);

        assertThatThrownBy(() -> client.generateText("sys", List.of()))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.AI_NOT_CONFIGURED);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                });
    }
}
