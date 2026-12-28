package com.studylens.course.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.studylens.auth.model.AuthProvider;
import com.studylens.auth.model.User;
import com.studylens.category.controller.CategoryController;
import com.studylens.category.dto.CategoryResponse;
import com.studylens.category.service.CategoryService;
import com.studylens.common.config.AppProperties;
import com.studylens.common.config.SecurityConfig;
import com.studylens.common.exception.GlobalExceptionHandler;
import com.studylens.common.security.JwtAuthenticationFilter;
import com.studylens.common.security.JwtService;
import com.studylens.course.dto.CourseAiDtos.GeneratedQuizQuestion;
import com.studylens.course.dto.CourseDtos.CourseDocumentResponse;
import com.studylens.course.dto.CourseDtos.CourseResponse;
import com.studylens.course.dto.CourseDtos.PublicCourseResponse;
import com.studylens.course.service.CourseAiService;
import com.studylens.course.service.CourseDocumentService;
import com.studylens.course.service.CourseService;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = {
    CategoryController.class,
    CourseController.class,
    CourseDocumentController.class,
    CourseAiController.class
})
@Import({
    SecurityConfig.class,
    JwtAuthenticationFilter.class,
    JwtService.class,
    GlobalExceptionHandler.class
})
@EnableConfigurationProperties(AppProperties.class)
class CourseControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private CategoryService categoryService;

    @MockitoBean
    private CourseService courseService;

    @MockitoBean
    private CourseDocumentService documentService;

    @MockitoBean
    private CourseAiService courseAiService;

    private String bearerToken() {
        User user = new User("Minh Anh", "minhanh@studylens.vn", "hash", AuthProvider.EMAIL, null);
        user.setId("u-1");
        return "Bearer " + jwtService.generateAccessToken(user);
    }

    @Test
    void listCoursesRequiresJwt() throws Exception {
        mockMvc.perform(get("/api/v1/courses"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_TOKEN"));
    }

    @Test
    void listCategoriesReturnsSeededList() throws Exception {
        when(categoryService.listAll()).thenReturn(List.of(
                new CategoryResponse("cat-1", "kinh-te", "Kinh tế", 1),
                new CategoryResponse("cat-2", "cntt", "CNTT", 2)));

        mockMvc.perform(get("/api/v1/categories")
                        .header(HttpHeaders.AUTHORIZATION, bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Kinh tế"))
                .andExpect(jsonPath("$[1].slug").value("cntt"));
    }

    @Test
    void createCourseWithCategoryAndVisibilityReturnsCreated() throws Exception {
        CourseResponse res = new CourseResponse(
                "c-1", "Kinh tế vi mô", "cat-1", "Kinh tế", true, "Minh Anh", 1,
                null, null, null, List.of(), List.of(), 0, 0, List.of(), List.of(), Instant.now());
        when(courseService.createCourse(eq("u-1"), eq("Minh Anh"), any())).thenReturn(res);

        mockMvc.perform(post("/api/v1/courses")
                        .header(HttpHeaders.AUTHORIZATION, bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Kinh tế vi mô",
                                  "categoryId": "cat-1",
                                  "isPublic": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("c-1"))
                .andExpect(jsonPath("$.categoryName").value("Kinh tế"))
                .andExpect(jsonPath("$.isPublic").value(true));
    }

    @Test
    void listPublicCoursesReturnsCommunityCourses() throws Exception {
        when(courseService.listPublicCourses(null, null)).thenReturn(List.of(
                new PublicCourseResponse("c-pub", "Giải tích 1", "cat-3", "Toán đại cương",
                        "Ôn thi cuối kỳ", "Minh Anh", List.of("Giới hạn"), 5, 2, 10, Instant.now())));

        mockMvc.perform(get("/api/v1/courses/public")
                        .header(HttpHeaders.AUTHORIZATION, bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("c-pub"))
                .andExpect(jsonPath("$[0].categoryName").value("Toán đại cương"));
    }

    @Test
    void uploadDocumentReturnsCreated() throws Exception {
        CourseDocumentResponse doc = new CourseDocumentResponse(
                "doc_1", "slides.txt", 16, "text/plain", Instant.now(), "Noi dung bai hoc");
        when(documentService.upload(eq("u-1"), eq("c-1"), any())).thenReturn(doc);

        MockMultipartFile file = new MockMultipartFile(
                "file", "slides.txt", "text/plain", "Noi dung bai hoc".getBytes(StandardCharsets.UTF_8));

        mockMvc.perform(multipart("/api/v1/courses/c-1/documents")
                        .file(file)
                        .header(HttpHeaders.AUTHORIZATION, bearerToken()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("doc_1"))
                .andExpect(jsonPath("$.name").value("slides.txt"));
    }

    @Test
    void generateQuizValidatesCountAndReturnsQuestions() throws Exception {
        when(courseAiService.generateQuiz(eq("u-1"), eq("c-1"), any()))
                .thenReturn(List.of(new GeneratedQuizQuestion(
                        "q_1", "Câu 1?", List.of("A", "B", "C", "D"), 0, "Giải thích")));

        mockMvc.perform(post("/api/v1/courses/c-1/ai/quiz")
                        .header(HttpHeaders.AUTHORIZATION, bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "stageTitle": "Cung cầu",
                                  "count": 5,
                                  "difficulty": "medium"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("q_1"))
                .andExpect(jsonPath("$[0].correctIndex").value(0));

        mockMvc.perform(post("/api/v1/courses/c-1/ai/quiz")
                        .header(HttpHeaders.AUTHORIZATION, bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "stageTitle": "Cung cầu",
                                  "count": 1,
                                  "difficulty": "medium"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}
