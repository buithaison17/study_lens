package com.studylens.course.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.studylens.category.model.Category;
import com.studylens.category.service.CategoryService;
import com.studylens.course.dto.CourseDtos.AttemptPageResponse;
import com.studylens.course.dto.CourseDtos.CourseResponse;
import com.studylens.course.dto.CourseDtos.CreateCourseRequest;
import com.studylens.course.dto.CourseDtos.PublicCourseResponse;
import com.studylens.course.dto.CourseDtos.RecordEssayAttemptRequest;
import com.studylens.course.dto.CourseDtos.RecordQuizAttemptRequest;
import com.studylens.course.dto.CourseDtos.UpdateLessonMasteryRequest;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import com.studylens.course.model.CompletedEssayRecord;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.model.Course;
import com.studylens.course.model.EssayAttempt;
import com.studylens.course.model.LessonMastery;
import com.studylens.course.model.QuizAttempt;
import com.studylens.course.model.StageLesson;
import com.studylens.course.model.StudyActivityLog;
import com.studylens.course.model.StudyStage;
import com.studylens.course.repository.CourseRepository;
import com.studylens.course.repository.EssayAttemptRepository;
import com.studylens.course.repository.QuizAttemptRepository;
import com.studylens.course.repository.StudyActivityRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class CourseServiceTest {

    @Mock
    private CourseRepository courseRepository;

    @Mock
    private StudyActivityRepository activityRepository;

    @Mock
    private CourseDocumentService documentService;

    @Mock
    private CategoryService categoryService;

    @Mock
    private QuizAttemptRepository quizAttemptRepository;

    @Mock
    private EssayAttemptRepository essayAttemptRepository;

    private CourseService courseService;

    @BeforeEach
    void setUp() {
        courseService = new CourseService(
                courseRepository, activityRepository, documentService, categoryService, quizAttemptRepository, essayAttemptRepository);
    }

    @Test
    void createCourseSetsCategoryVisibilityAndStartsWithEmptyStages() {
        Category cat = new Category("kinh-te", "Kinh tế", 1);
        cat.setId("cat-1");
        when(categoryService.resolveByIdOrDefault("cat-1")).thenReturn(cat);
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> {
            Course c = inv.getArgument(0);
            c.setId("c-1");
            return c;
        });

        CourseResponse response = courseService.createCourse(
                "u-1", "Minh Anh", new CreateCourseRequest("  Kinh tế vi mô ", "cat-1", true, null, null, null));

        assertThat(response.id()).isEqualTo("c-1");
        assertThat(response.name()).isEqualTo("Kinh tế vi mô");
        assertThat(response.categoryId()).isEqualTo("cat-1");
        assertThat(response.categoryName()).isEqualTo("Kinh tế");
        assertThat(response.isPublic()).isTrue();
        assertThat(response.authorName()).isEqualTo("Minh Anh");
        assertThat(response.stages()).isEmpty();
    }

    @Test
    void addStageRejectsWhenCourseHasNoDocumentsAndNoExistingStages() {
        Course emptyCourse = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        emptyCourse.setId("c-1");
        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(emptyCourse));

        assertThatThrownBy(() -> courseService.addStage("u-1", "c-1", "Chặng tự thêm"))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.DOCUMENT_NOT_FOUND);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                });
    }

    @Test
    void listPublicCoursesFiltersByCategoryAndQuery() {
        Course pub1 = new Course("u-1", "Kinh tế vi mô", null, "Cung cầu", List.of());
        pub1.setId("c-1");
        pub1.setCategoryId("cat-1");
        pub1.setCategoryName("Kinh tế");
        pub1.setPublic(true);

        Course pub2 = new Course("u-2", "Cấu trúc dữ liệu", null, "Big-O", List.of());
        pub2.setId("c-2");
        pub2.setCategoryId("cat-2");
        pub2.setCategoryName("CNTT");
        pub2.setPublic(true);

        when(courseRepository.findAllByIsPublicTrueAndDeletedAtIsNullOrderByLearnersCountDescCreatedAtDesc())
                .thenReturn(List.of(pub1, pub2));

        List<PublicCourseResponse> filtered = courseService.listPublicCourses("cung", "cat-1");
        assertThat(filtered).hasSize(1);
        assertThat(filtered.get(0).id()).isEqualTo("c-1");
    }

    @Test
    void clonePublicCourseCreatesPrivateCopyAndIncrementsLearners() {
        StudyStage stage = new StudyStage("stg-1", "Chặng 1", true, "Tóm tắt", 30, List.of(), List.of());
        Course source = new Course("u-author", "Kinh tế vi mô", null, "Ôn thi", List.of(stage));
        source.setId("c-pub");
        source.setCategoryId("cat-1");
        source.setCategoryName("Kinh tế");
        source.setPublic(true);
        source.setLearnersCount(5);

        when(courseRepository.findByIdAndIsPublicTrueAndDeletedAtIsNull("c-pub")).thenReturn(Optional.of(source));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> {
            Course c = inv.getArgument(0);
            if (c.getId() == null) c.setId("c-copy");
            return c;
        });

        CourseResponse copy = courseService.clonePublicCourse("u-2", "Bạn B", "c-pub");

        assertThat(copy.id()).isEqualTo("c-copy");
        assertThat(copy.isPublic()).isFalse();
        assertThat(copy.categoryName()).isEqualTo("Kinh tế");
        assertThat(copy.stages().get(0).isCompleted()).isFalse();
        assertThat(source.getLearnersCount()).isEqualTo(6);
    }

    @Test
    void getCourseRejectsOtherUsersOrDeletedCourse() {
        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-other")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> courseService.getCourse("u-other", "c-1"))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.COURSE_NOT_FOUND);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                });
    }

    @Test
    void updateLessonMasteryUpdatesLessonAndRecordsActivity() {
        StageLesson lesson = new StageLesson("les-1", "Cung cầu", 20, LessonMastery.UNRATED, List.of(), List.of(), List.of());
        StudyStage stage = new StudyStage("stg-1", "Chặng 1", false, "Tóm tắt", 40, List.of(), List.of(lesson));
        Course course = new Course("u-1", "Kinh tế vi mô", null, null, List.of(stage));
        course.setId("c-1");

        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(activityRepository.findByUserIdAndDeletedAtIsNull("u-1"))
                .thenReturn(Optional.of(new StudyActivityLog("u-1", new ArrayList<>())));

        CourseResponse updated = courseService.updateLessonMastery(
                "u-1", "c-1", "stg-1", "les-1", new UpdateLessonMasteryRequest(LessonMastery.MASTERED));

        assertThat(updated.stages().get(0).getLessons().get(0).getMastery()).isEqualTo(LessonMastery.MASTERED);
        verify(activityRepository).save(any(StudyActivityLog.class));
    }

    @Test
    void recordQuizAttemptUpdatesExistingDraftAttemptInsteadOfDuplicating() {
        Course course = new Course("u-1", "Giải tích 1", null, null, List.of());
        course.setId("c-1");
        QuizAttempt existingDraft = new QuizAttempt(
                "u-1", "c-1", "stg-1", "Giới hạn", "les-1", "Giới hạn dãy số", "medium",
                0, 1, Instant.now(),
                List.of(new CompletedQuizRecord.QuizAttemptQuestion(
                        "lim?", List.of("0", "1", "2", "3"), 1, -1, "ok")));
        existingDraft.setId("draft-1");
        existingDraft.setSubmitted(false);

        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));
        when(quizAttemptRepository.findByIdAndUserIdAndCourseIdAndDeletedAtIsNull("draft-1", "u-1", "c-1"))
                .thenReturn(Optional.of(existingDraft));
        when(quizAttemptRepository.save(existingDraft)).thenReturn(existingDraft);
        when(quizAttemptRepository.findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc("u-1", "c-1"))
                .thenReturn(List.of(existingDraft));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(activityRepository.findByUserIdAndDeletedAtIsNull("u-1")).thenReturn(Optional.empty());

        CourseResponse updated = courseService.recordQuizAttempt(
                "u-1",
                "c-1",
                new RecordQuizAttemptRequest(
                        "draft-1",
                        "stg-1",
                        "Giới hạn",
                        "les-1",
                        "Giới hạn dãy số",
                        "medium",
                        1,
                        1,
                        List.of(new CompletedQuizRecord.QuizAttemptQuestion(
                                "lim?", List.of("0", "1", "2", "3"), 1, 1, "ok"))));

        assertThat(existingDraft.isSubmitted()).isTrue();
        assertThat(existingDraft.getScore()).isEqualTo(1);
        assertThat(updated.quizHistory()).hasSize(1);
        assertThat(updated.quizHistory().get(0).id()).isEqualTo("draft-1");
        assertThat(updated.quizHistory().get(0).submitted()).isTrue();
        assertThat(updated.quizHistory().get(0).score()).isEqualTo(1);
    }

    @Test
    void recordQuizAttemptPersistsPrivateAttemptForUserAndLesson() {
        Course course = new Course("u-1", "Giải tích 1", null, null, List.of());
        course.setId("c-1");
        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));
        when(quizAttemptRepository.save(any(QuizAttempt.class))).thenAnswer(inv -> {
            QuizAttempt attempt = inv.getArgument(0);
            if (attempt.getId() == null) attempt.setId("att-1");
            return attempt;
        });
        QuizAttempt savedAttempt = new QuizAttempt(
                "u-1", "c-1", "stg-1", "Giới hạn", "les-1", "Giới hạn dãy số", "medium",
                4, 5, Instant.now(),
                List.of(new CompletedQuizRecord.QuizAttemptQuestion(
                        "lim?", List.of("0", "1", "2", "3"), 1, 1, "ok")));
        savedAttempt.setId("att-1");
        when(quizAttemptRepository.findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc("u-1", "c-1"))
                .thenReturn(List.of(savedAttempt));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(activityRepository.findByUserIdAndDeletedAtIsNull("u-1")).thenReturn(Optional.empty());

        CourseResponse updated = courseService.recordQuizAttempt(
                "u-1",
                "c-1",
                new RecordQuizAttemptRequest(
                        "stg-1",
                        "Giới hạn",
                        "les-1",
                        "Giới hạn dãy số",
                        "medium",
                        4,
                        5,
                        List.of(new CompletedQuizRecord.QuizAttemptQuestion(
                                "lim?", List.of("0", "1", "2", "3"), 1, 1, "ok"))));

        verify(quizAttemptRepository).save(any(QuizAttempt.class));
        assertThat(updated.quizSessions()).isEqualTo(1);
        assertThat(updated.quizHistory()).hasSize(1);
        assertThat(updated.quizHistory().get(0).lessonId()).isEqualTo("les-1");
        assertThat(updated.quizHistory().get(0).lessonTitle()).isEqualTo("Giới hạn dãy số");
    }

    @Test
    void recordQuizAttemptIncrementsSessionCountAndPrependsHistory() {
        Course course = new Course("u-1", "Giải tích 1", null, null, List.of());
        course.setId("c-1");
        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(activityRepository.findByUserIdAndDeletedAtIsNull("u-1")).thenReturn(Optional.empty());

        CourseResponse updated = courseService.recordQuizAttempt(
                "u-1",
                "c-1",
                new RecordQuizAttemptRequest(
                        "Giới hạn",
                        "medium",
                        4,
                        5,
                        List.of(new CompletedQuizRecord.QuizAttemptQuestion(
                                "lim?", List.of("0", "1", "2", "3"), 1, 1, "ok"))));

        assertThat(updated.quizSessions()).isEqualTo(1);
        assertThat(updated.quizHistory()).hasSize(1);
        assertThat(updated.quizHistory().get(0).score()).isEqualTo(4);
    }

    @Test
    void getCourseHydratesSavedQuizWeaknessAnalysisOnCompletedQuizRecord() {
        Course course = new Course("u-1", "Toán rời rạc", null, null, List.of());
        course.setId("c-1");
        QuizAttempt attempt = new QuizAttempt(
                "u-1", "c-1", "stg-1", "Đại số Boole", "les-1", "Các định luật Boole", "medium",
                2, 5, Instant.now(),
                List.of(new CompletedQuizRecord.QuizAttemptQuestion(
                        "a v (a ^ b) = ?", List.of("a", "b", "0", "1"), 0, 1, "Luật hấp thụ")));
        attempt.setId("att-1");
        attempt.setWeaknessAnalysis(new CompletedQuizRecord.QuizWeaknessAnalysis(
                "Cần củng cố định luật hấp thụ trong đại số Boole.",
                List.of(new CompletedQuizRecord.WeakKnowledgeArea(
                        "Định luật hấp thụ",
                        "Bạn chọn nhầm b thay vì a.",
                        "Ôn lại bảng 10 định luật Boole.",
                        List.of(1),
                        "stg-1",
                        "les-1",
                        "Các định luật Boole")),
                Instant.now()));

        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));
        when(quizAttemptRepository.findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc("u-1", "c-1"))
                .thenReturn(List.of(attempt));

        CourseResponse res = courseService.getCourse("u-1", "c-1");

        assertThat(res.quizHistory()).hasSize(1);
        assertThat(res.quizHistory().get(0).weaknessAnalysis()).isNotNull();
        assertThat(res.quizHistory().get(0).weaknessAnalysis().summary())
                .contains("định luật hấp thụ");
        assertThat(res.quizHistory().get(0).weaknessAnalysis().weakAreas()).hasSize(1);
        assertThat(res.quizHistory().get(0).weaknessAnalysis().weakAreas().get(0).suggestedLessonId())
                .isEqualTo("les-1");
    }

    @Test
    void listQuizAttemptsAndEssayAttemptsReturnPaginatedSlicesForInfiniteLoading() {
        Course course = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        course.setId("c-1");
        List<QuizAttempt> quizAttempts = new ArrayList<>();
        for (int i = 1; i <= 12; i++) {
            QuizAttempt q = new QuizAttempt("u-1", "c-1", "stg-1", "Chặng " + i, null, null, "medium", 10, 15, Instant.now(), List.of());
            q.setId("q-" + i);
            quizAttempts.add(q);
        }
        List<EssayAttempt> essayAttempts = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            EssayAttempt e = new EssayAttempt("u-1", "c-1", "stg-1", "Chặng " + i, "les-1", "Bài 1", "analysis", 2, 3, Instant.now(), List.of());
            e.setId("e-" + i);
            essayAttempts.add(e);
        }

        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));
        when(quizAttemptRepository.findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc("u-1", "c-1"))
                .thenReturn(quizAttempts);
        when(essayAttemptRepository.findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc("u-1", "c-1"))
                .thenReturn(essayAttempts);

        AttemptPageResponse<CompletedQuizRecord> page0 = courseService.listQuizAttempts("u-1", "c-1", 0, 10);
        AttemptPageResponse<CompletedQuizRecord> page1 = courseService.listQuizAttempts("u-1", "c-1", 1, 10);
        AttemptPageResponse<CompletedEssayRecord> essayPage = courseService.listEssayAttempts("u-1", "c-1", 0, 3);

        assertThat(page0.items()).hasSize(10);
        assertThat(page0.total()).isEqualTo(12);
        assertThat(page0.hasMore()).isTrue();
        assertThat(page1.items()).hasSize(2);
        assertThat(page1.hasMore()).isFalse();

        assertThat(essayPage.items()).hasSize(3);
        assertThat(essayPage.total()).isEqualTo(5);
        assertThat(essayPage.hasMore()).isTrue();
    }

    @Test
    void recordEssayAttemptUpdatesExistingDraftInsteadOfDuplicating() {
        Course course = new Course("u-1", "Kinh tế vi mô", null, null, List.of());
        course.setId("c-1");
        EssayAttempt draft = new EssayAttempt(
                "u-1", "c-1", "stg-1", "Cung cầu", "les-1", "Độ co giãn", "analysis",
                0, 1, Instant.now(),
                List.of(new CompletedEssayRecord.CompletedEssayItem(
                        "Phân tích Ed", "3 phần", "", List.of("Ý 1"), List.of(), false, "")));
        draft.setId("essay-draft-1");
        draft.setSubmitted(false);

        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));
        when(essayAttemptRepository.findByIdAndUserIdAndCourseIdAndDeletedAtIsNull("essay-draft-1", "u-1", "c-1"))
                .thenReturn(Optional.of(draft));
        when(essayAttemptRepository.save(draft)).thenReturn(draft);
        when(essayAttemptRepository.findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc("u-1", "c-1"))
                .thenReturn(List.of(draft));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        when(activityRepository.findByUserIdAndDeletedAtIsNull("u-1")).thenReturn(Optional.empty());

        CourseResponse updated = courseService.recordEssayAttempt(
                "u-1",
                "c-1",
                new RecordEssayAttemptRequest(
                        "essay-draft-1",
                        "stg-1",
                        "Cung cầu",
                        "les-1",
                        "Độ co giãn",
                        "analysis",
                        "Phân tích Ed",
                        "Bài làm đầy đủ",
                        List.of("Ý 1"),
                        1,
                        "Tốt",
                        1,
                        1,
                        List.of(new CompletedEssayRecord.CompletedEssayItem(
                                "Phân tích Ed", "3 phần", "Bài làm đầy đủ", List.of("Ý 1"), List.of(0), true, "Tốt", 85, List.of(), List.of()))));

        assertThat(draft.isSubmitted()).isTrue();
        assertThat(draft.getPassedCount()).isEqualTo(1);
        assertThat(updated.essayHistory()).hasSize(1);
        assertThat(updated.essayHistory().get(0).id()).isEqualTo("essay-draft-1");
        assertThat(updated.essayHistory().get(0).submitted()).isTrue();
    }

    @Test
    void deleteCourseSoftDeletesWithoutHardDeletingOrPurgingGridFs() {
        Course course = new Course("u-1", "Toán", null, null, List.of());
        course.setId("c-1");
        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));

        courseService.deleteCourse("u-1", "c-1");

        assertThat(course.getDeletedAt()).isNotNull();
        verify(courseRepository).save(course);
        verify(courseRepository, never()).delete(any());
        verify(documentService, never()).deleteAllForCourse(any());
    }

    @Test
    void deleteStageSoftDeletesStageAndExcludesItFromResponse() {
        StudyStage stage1 = new StudyStage("stg-1", "Chặng 1", false, "Tóm tắt", 30, List.of(), List.of());
        StudyStage stage2 = new StudyStage("stg-2", "Chặng 2", false, "Tóm tắt", 30, List.of(), List.of());
        Course course = new Course("u-1", "Toán", null, null, List.of(stage1, stage2));
        course.setId("c-1");

        when(courseRepository.findByIdAndUserIdAndDeletedAtIsNull("c-1", "u-1")).thenReturn(Optional.of(course));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));

        CourseResponse response = courseService.deleteStage("u-1", "c-1", "stg-1");

        assertThat(stage1.getDeletedAt()).isNotNull();
        assertThat(course.getStages()).hasSize(2);
        assertThat(response.stages()).extracting(StudyStage::getId).containsExactly("stg-2");
    }
}
