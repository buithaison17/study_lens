package com.studylens.course.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.studylens.course.dto.CourseAiDtos.GeneratedEssayExercise;
import com.studylens.course.model.CompletedEssayRecord;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.model.Course;
import com.studylens.course.model.EssayAttempt;
import com.studylens.course.model.EssayQuestionBankItem;
import com.studylens.course.repository.EssayAttemptRepository;
import com.studylens.course.repository.EssayQuestionBankRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class EssayBankServiceTest {

    @Mock
    private EssayQuestionBankRepository questionBankRepository;

    @Mock
    private EssayAttemptRepository attemptRepository;

    private EssayBankService essayBankService;
    private Course econCourse;

    @BeforeEach
    void setUp() {
        essayBankService = new EssayBankService(questionBankRepository, attemptRepository);
        econCourse = new Course("u-2", "Kinh tế vi mô", null, null, List.of());
        econCourse.setId("c-2");
        econCourse.setCategoryId("cat-econ");
        econCourse.setCategoryName("Kinh tế");
    }

    @Test
    void findRelevantExercisesPrioritizesUnseenMatchesStyleAndExcludesUnrelatedSubjects() {
        EssayQuestionBankItem seenRelevant = bankItem(
                "cat-econ", "Kinh tế vi mô", "Cung và Cầu", "Độ co giãn", "analysis",
                "Phân tích mối quan hệ giữa độ co giãn của cầu theo giá và tổng doanh thu.",
                List.of("kinh", "tế", "vi", "mô", "cung", "cầu", "co", "giãn", "doanh", "thu"),
                "u-1");
        EssayQuestionBankItem unseenRelevant = bankItem(
                "cat-econ", "Kinh tế vi mô", "Cung và Cầu", "Cân bằng thị trường", "analysis",
                "Phân tích tác động của giá trần đối với thặng dư tiêu dùng và thiếu hụt hàng hóa.",
                List.of("kinh", "tế", "vi", "mô", "cung", "cầu", "giá", "trần", "cân", "bằng"),
                "u-other");
        EssayQuestionBankItem unrelated = bankItem(
                "cat-it", "Lập trình NestJS", "Module", "Dependency Injection", "analysis",
                "Phân tích vòng đời provider và cơ chế Dependency Injection trong NestJS.",
                List.of("lập", "trình", "nestjs", "module", "provider", "dependency", "injection"),
                "u-other");

        when(questionBankRepository.findAllByStyleAndDeletedAtIsNullOrderByCreatedAtDesc("analysis"))
                .thenReturn(List.of(seenRelevant, unseenRelevant, unrelated));

        EssayAttempt priorAttempt = new EssayAttempt(
                "u-2", "c-2", "stg-1", "Cung và Cầu", "les-1", "Độ co giãn", "analysis",
                1, 1, Instant.now(),
                List.of(new CompletedEssayRecord.CompletedEssayItem(
                        seenRelevant.getPrompt(), "3 phần", "Bài viết", List.of("Ý 1"), List.of(0), true, "Tốt")));
        when(attemptRepository.findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc("u-2", "c-2"))
                .thenReturn(List.of(priorAttempt));

        List<GeneratedEssayExercise> picked = essayBankService.findRelevantExercises(
                "u-2", econCourse, "Cung và Cầu", "Cân bằng thị trường", "", "analysis", 2);

        assertThat(picked).hasSize(2);
        assertThat(picked.get(0).prompt()).isEqualTo(unseenRelevant.getPrompt());
        assertThat(picked.get(1).prompt()).isEqualTo(seenRelevant.getPrompt());
    }

    @Test
    void saveGeneratedExercisesDeduplicatesByNormalizedPrompt() {
        GeneratedEssayExercise dup = new GeneratedEssayExercise(
                "e1", "Cung cầu", "  Phân tích   giá trần? ", "3 phần", List.of("Ý 1"));
        GeneratedEssayExercise fresh = new GeneratedEssayExercise(
                "e2", "Cung cầu", "Phân tích giá sàn nông sản.", "3 phần", List.of("Ý 1", "Ý 2"));

        when(questionBankRepository.existsByNormalizedPromptAndDeletedAtIsNull(
                QuizBankService.normalizePrompt(dup.prompt()))).thenReturn(true);
        when(questionBankRepository.existsByNormalizedPromptAndDeletedAtIsNull(
                QuizBankService.normalizePrompt(fresh.prompt()))).thenReturn(false);

        int saved = essayBankService.saveGeneratedExercises(
                "u-2", econCourse, "Cung cầu", "Giá trần", "analysis", List.of(dup, fresh));

        assertThat(saved).isEqualTo(1);
        verify(questionBankRepository, times(1)).save(any(EssayQuestionBankItem.class));
        verify(questionBankRepository, never()).delete(any());
    }

    @Test
    void createDraftAttemptPersistsUnsubmittedEssayAttemptForUser() {
        when(attemptRepository.save(any(EssayAttempt.class))).thenAnswer(inv -> {
            EssayAttempt att = inv.getArgument(0);
            att.setId("essay-draft-1");
            return att;
        });

        List<GeneratedEssayExercise> exercises = List.of(
                new GeneratedEssayExercise("e1", "Cung cầu", "Phân tích giá trần", "3 phần", List.of("Định nghĩa")));

        String attemptId = essayBankService.createDraftAttempt(
                "u-2", econCourse, "stg-1", "Cung cầu", "les-1", "Giá trần", "analysis", exercises);

        assertThat(attemptId).isEqualTo("essay-draft-1");
        ArgumentCaptor<EssayAttempt> captor = ArgumentCaptor.forClass(EssayAttempt.class);
        verify(attemptRepository).save(captor.capture());
        assertThat(captor.getValue().isSubmitted()).isFalse();
        assertThat(captor.getValue().getUserId()).isEqualTo("u-2");
        assertThat(captor.getValue().getLessonId()).isEqualTo("les-1");
        assertThat(captor.getValue().getItems()).hasSize(1);
    }

    @Test
    void saveWeaknessAnalysisUpdatesOnlyOwnedActiveAttempt() {
        EssayAttempt owned = new EssayAttempt(
                "u-2", "c-2", "stg-1", "Cung cầu", "les-1", "Giá trần", "analysis",
                0, 1, Instant.now(), List.of());
        owned.setId("att-owned");
        CompletedQuizRecord.QuizWeaknessAnalysis analysis = new CompletedQuizRecord.QuizWeaknessAnalysis(
                "Cần bổ sung phân tích tổn thất vô ích.",
                List.of(new CompletedQuizRecord.WeakKnowledgeArea(
                        "Giá trần & thiếu hụt", "Thiếu ví dụ định lượng", "Ôn lại đồ thị", List.of(1), "stg-1", "les-1", "Giá trần")),
                Instant.now());

        when(attemptRepository.findByIdAndUserIdAndCourseIdAndDeletedAtIsNull("att-owned", "u-2", "c-2"))
                .thenReturn(Optional.of(owned));
        when(attemptRepository.findByIdAndUserIdAndCourseIdAndDeletedAtIsNull("att-other", "u-2", "c-2"))
                .thenReturn(Optional.empty());

        assertThat(essayBankService.saveWeaknessAnalysis("u-2", "c-2", "att-owned", analysis)).isTrue();
        assertThat(essayBankService.saveWeaknessAnalysis("u-2", "c-2", "att-other", analysis)).isFalse();
        assertThat(owned.getWeaknessAnalysis()).isEqualTo(analysis);
        verify(attemptRepository, times(1)).save(owned);
    }

    private static EssayQuestionBankItem bankItem(
            String categoryId,
            String courseName,
            String stageTitle,
            String lessonTitle,
            String style,
            String prompt,
            List<String> tokens,
            String userId) {
        return new EssayQuestionBankItem(
                categoryId,
                courseName,
                stageTitle,
                lessonTitle,
                style,
                stageTitle,
                prompt,
                QuizBankService.normalizePrompt(prompt),
                "3 phần: Mở bài - Thân bài - Kết luận",
                List.of("Định nghĩa", "Phân tích ví dụ"),
                tokens,
                userId,
                "src-course");
    }
}
