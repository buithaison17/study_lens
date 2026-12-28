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
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import com.studylens.course.model.Course;
import com.studylens.course.model.CourseDocumentMeta;
import com.studylens.course.model.StudyStage;
import com.studylens.course.repository.CourseRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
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

    private static final String OUTLINE_JSON = """
            {
              "summary": "Lộ trình 1 chặng trọng tâm",
              "stages": [
                {
                  "title": "Chặng 1: Cung và Cầu",
                  "summary": "Nắm vững quy luật cung cầu",
                  "estimatedMinutes": 45,
                  "keyPoints": ["Định nghĩa cầu", "Cân bằng thị trường"],
                  "focusKeywords": ["cung cầu", "độ co giãn"]
                }
              ]
            }
            """;

    private static final String STAGE_DETAIL_JSON = """
            {
              "lessons": [
                {
                  "title": "Bài 1: Quy luật cầu",
                  "estimatedMinutes": 20,
                  "sections": [
                    {
                      "heading": "Khái niệm",
                      "paragraphs": ["Giá tăng làm lượng cầu giảm."],
                      "takeaways": ["Phân biệt di chuyển và dịch chuyển"]
                    }
                  ],
                  "concepts": [
                    {
                      "term": "Độ co giãn",
                      "formulaOrRule": "Ed = %dQ / %dP",
                      "example": "Giá tăng 10%, lượng cầu giảm 20%"
                    }
                  ],
                  "examTraps": [
                    {
                      "trap": "Nhầm dịch chuyển đường cầu",
                      "howToAvoid": "Giá của chính hàng hóa chỉ gây di chuyển dọc đường cầu"
                    }
                  ]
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
    void generateRoadmapUsesTwoPhaseOutlineAndPerStageDetailWithoutMapForShortDoc() {
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyRoadmapOutline"), anyMap()))
                .thenReturn(OUTLINE_JSON);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyStageDetail"), anyMap()))
                .thenReturn(STAGE_DETAIL_JSON);

        GenerateRoadmapResponse res = aiService.generateRoadmap("u-1", "c-1", new GenerateRoadmapRequest(null, true));

        assertThat(res.summary()).isEqualTo("Lộ trình 1 chặng trọng tâm");
        assertThat(res.course().stages()).hasSize(1);
        assertThat(res.course().stages().get(0).getLessons()).hasSize(1);
        assertThat(res.course().stages().get(0).getLessons().get(0).getConcepts()).hasSize(1);
        verify(openAiClient, never()).generateText(anyString(), anyList());
        verify(courseService).recordTodayActivity("u-1");
    }

    @Test
    void generateRoadmapMapsChunksBeforeOutlineAndDetailForLongDocuments() {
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
                .thenReturn(OUTLINE_JSON);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyStageDetail"), anyMap()))
                .thenReturn(STAGE_DETAIL_JSON);

        GenerateRoadmapResponse res = aiService.generateRoadmap("u-1", "c-long", new GenerateRoadmapRequest(null, true));

        assertThat(res.course().stages()).hasSize(1);
        assertThat(res.course().stages().get(0).getLessons()).hasSize(1);
        // Long doc (>12k chars) triggers Map summaries via generateText before Outline
        verify(openAiClient, times(new DocumentChunker().chunkDocuments(null, longCourse.getDocuments()).size()))
                .generateText(anyString(), anyList());
        ArgumentCaptor<String> outlinePromptCaptor = ArgumentCaptor.forClass(String.class);
        verify(openAiClient).generateStructuredJson(anyString(), outlinePromptCaptor.capture(), eq("StudyRoadmapOutline"), anyMap());
        assertThat(outlinePromptCaptor.getValue()).contains("Tóm tắt chunk ngắn gọn");
    }

    @Test
    void generateRoadmapRetriesOnceOnMalformedStageDetailJson() {
        when(courseService.findOwnedCourse("u-1", "c-1")).thenReturn(sampleCourse);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyRoadmapOutline"), anyMap()))
                .thenReturn(OUTLINE_JSON);
        when(openAiClient.generateStructuredJson(anyString(), anyString(), eq("StudyStageDetail"), anyMap()))
                .thenReturn("{truncated json")
                .thenReturn(STAGE_DETAIL_JSON);

        GenerateRoadmapResponse res = aiService.generateRoadmap("u-1", "c-1", new GenerateRoadmapRequest(null, true));

        assertThat(res.course().stages()).hasSize(1);
        assertThat(res.course().stages().get(0).getLessons()).hasSize(1);
        verify(openAiClient, times(2)).generateStructuredJson(anyString(), anyString(), eq("StudyStageDetail"), anyMap());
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
