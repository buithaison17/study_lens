package com.studylens.course.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.studylens.course.dto.CourseAiDtos.GeneratedQuizQuestion;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.model.Course;
import com.studylens.course.model.QuizAttempt;
import com.studylens.course.model.QuizQuestionBankItem;
import com.studylens.course.repository.QuizAttemptRepository;
import com.studylens.course.repository.QuizQuestionBankRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class QuizBankServiceTest {

    @Mock
    private QuizQuestionBankRepository questionBankRepository;

    @Mock
    private QuizAttemptRepository attemptRepository;

    private QuizBankService quizBankService;
    private Course algebraCourse;

    @BeforeEach
    void setUp() {
        quizBankService = new QuizBankService(questionBankRepository, attemptRepository);
        algebraCourse = new Course("u-2", "Đại số tuyến tính", null, null, List.of());
        algebraCourse.setId("c-2");
        algebraCourse.setCategoryId("cat-math");
        algebraCourse.setCategoryName("Toán đại cương");
    }

    @Test
    void findRelevantQuestionsReusesSharedBankAcrossUsersPrioritizesUnseenAndFiltersUnrelated() {
        QuizQuestionBankItem seenRelevant = bankItem(
                "cat-math", "Đại số tuyến tính", "Ma trận và Định thức", "Phép nhân ma trận", "medium",
                "Điều kiện để nhân hai ma trận A(m×n) và B(p×q) là gì?",
                List.of("đại", "số", "tuyến", "tính", "ma", "trận", "định", "thức", "nhân"),
                "u-1");
        QuizQuestionBankItem unseenRelevant = bankItem(
                "cat-math", "Đại số", "Ma trận và Định thức", "Định thức cấp 3", "medium",
                "Định thức của ma trận đơn vị cấp n bằng bao nhiêu?",
                List.of("đại", "số", "ma", "trận", "định", "thức", "đơn", "vị"),
                "u-other");
        QuizQuestionBankItem unrelatedSubject = bankItem(
                "cat-econ", "Kinh tế vi mô", "Cung cầu", "Độ co giãn", "medium",
                "Khi giá tăng, lượng cầu hàng hóa thông thường thay đổi thế nào?",
                List.of("kinh", "tế", "vi", "mô", "cung", "cầu", "co", "giãn"),
                "u-other");

        when(questionBankRepository.findAllByDifficultyAndDeletedAtIsNullOrderByCreatedAtDesc("medium"))
                .thenReturn(List.of(seenRelevant, unseenRelevant, unrelatedSubject));

        QuizAttempt priorAttempt = new QuizAttempt(
                "u-2", "c-2", "stg-1", "Ma trận và Định thức", "les-1", "Phép nhân ma trận", "medium",
                1, 1, Instant.now(),
                List.of(new CompletedQuizRecord.QuizAttemptQuestion(
                        seenRelevant.getPrompt(), seenRelevant.getOptions(), 0, 0, "ok")));
        when(attemptRepository.findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc("u-2", "c-2"))
                .thenReturn(List.of(priorAttempt));

        List<GeneratedQuizQuestion> picked = quizBankService.findRelevantQuestions(
                "u-2", algebraCourse, "Ma trận và Định thức", "Định thức và ma trận nghịch đảo", "", "medium", 2);

        // Must exclude unrelated economics question and rank unseen question BEFORE already-seen question
        assertThat(picked).hasSize(2);
        assertThat(picked.get(0).prompt()).isEqualTo(unseenRelevant.getPrompt());
        assertThat(picked.get(1).prompt()).isEqualTo(seenRelevant.getPrompt());
    }

    @Test
    void findRelevantQuestionsRespectsMaxCountCap() {
        QuizQuestionBankItem q1 = bankItem(
                "cat-math", "Đại số", "Ma trận", "Định thức", "basic",
                "Câu hỏi ma trận 1?", List.of("đại", "số", "ma", "trận", "định", "thức"), "u-1");
        QuizQuestionBankItem q2 = bankItem(
                "cat-math", "Đại số", "Ma trận", "Định thức", "basic",
                "Câu hỏi ma trận 2?", List.of("đại", "số", "ma", "trận", "định", "thức"), "u-1");
        QuizQuestionBankItem q3 = bankItem(
                "cat-math", "Đại số", "Ma trận", "Định thức", "basic",
                "Câu hỏi ma trận 3?", List.of("đại", "số", "ma", "trận", "định", "thức"), "u-1");

        when(questionBankRepository.findAllByDifficultyAndDeletedAtIsNullOrderByCreatedAtDesc("basic"))
                .thenReturn(List.of(q1, q2, q3));
        when(attemptRepository.findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc("u-2", "c-2"))
                .thenReturn(List.of());

        List<GeneratedQuizQuestion> picked = quizBankService.findRelevantQuestions(
                "u-2", algebraCourse, "Ma trận", "Định thức", "", "basic", 2);

        assertThat(picked).hasSize(2);
    }

    @Test
    void createDraftAttemptPersistsUnsubmittedQuizForUser() {
        when(attemptRepository.save(any(QuizAttempt.class))).thenAnswer(inv -> {
            QuizAttempt att = inv.getArgument(0);
            att.setId("draft-1");
            return att;
        });

        List<GeneratedQuizQuestion> questions = List.of(
                new GeneratedQuizQuestion("q_1", "Ma trận đơn vị?", List.of("A", "B", "C", "D"), 0, "ok"));

        String attemptId = quizBankService.createDraftAttempt(
                "u-2", algebraCourse, "stg-1", "Ma trận", "les-1", "Định thức", "medium", questions);

        assertThat(attemptId).isEqualTo("draft-1");
        org.mockito.ArgumentCaptor<QuizAttempt> captor = org.mockito.ArgumentCaptor.forClass(QuizAttempt.class);
        verify(attemptRepository).save(captor.capture());
        assertThat(captor.getValue().isSubmitted()).isFalse();
        assertThat(captor.getValue().getUserId()).isEqualTo("u-2");
        assertThat(captor.getValue().getLessonId()).isEqualTo("les-1");
        assertThat(captor.getValue().getQuestions()).hasSize(1);
        assertThat(captor.getValue().getQuestions().get(0).selectedIndex()).isEqualTo(-1);
    }

    @Test
    void saveGeneratedQuestionsDeduplicatesByNormalizedPrompt() {
        GeneratedQuizQuestion duplicate = new GeneratedQuizQuestion(
                "q_1", "  Định thức   của ma trận? ", List.of("A", "B", "C", "D"), 0, "ok");
        GeneratedQuizQuestion brandNew = new GeneratedQuizQuestion(
                "q_2", "Hạng của ma trận không là bao nhiêu?", List.of("0", "1", "2", "n"), 0, "Bằng 0.");

        String dupNorm = QuizBankService.normalizePrompt(duplicate.prompt());
        String newNorm = QuizBankService.normalizePrompt(brandNew.prompt());
        when(questionBankRepository.existsByNormalizedPromptAndDeletedAtIsNull(dupNorm)).thenReturn(true);
        when(questionBankRepository.existsByNormalizedPromptAndDeletedAtIsNull(newNorm)).thenReturn(false);

        int saved = quizBankService.saveGeneratedQuestions(
                "u-2", algebraCourse, "Ma trận", "Hạng ma trận", "medium", List.of(duplicate, brandNew));

        assertThat(saved).isEqualTo(1);
        verify(questionBankRepository, times(1)).save(any(QuizQuestionBankItem.class));
        verify(questionBankRepository, never()).delete(any());
    }

    @Test
    void saveWeaknessAnalysisPersistsOnlyOnOwnedActiveAttempt() {
        QuizAttempt owned = new QuizAttempt(
                "u-2", "c-2", "stg-1", "Ma trận", "les-1", "Định thức", "medium",
                1, 3, Instant.now(), List.of());
        owned.setId("att-owned");
        CompletedQuizRecord.QuizWeaknessAnalysis analysis = new CompletedQuizRecord.QuizWeaknessAnalysis(
                "Cần ôn lại định thức cấp 3.",
                List.of(new CompletedQuizRecord.WeakKnowledgeArea(
                        "Định thức", "Nhầm dấu", "Ôn quy tắc Sarrus", List.of(2), "stg-1", "les-1", "Định thức")),
                Instant.now());

        when(attemptRepository.findByIdAndUserIdAndCourseIdAndDeletedAtIsNull("att-owned", "u-2", "c-2"))
                .thenReturn(Optional.of(owned));
        when(attemptRepository.findByIdAndUserIdAndCourseIdAndDeletedAtIsNull("att-other", "u-2", "c-2"))
                .thenReturn(Optional.empty());

        boolean updatedOwned = quizBankService.saveWeaknessAnalysis("u-2", "c-2", "att-owned", analysis);
        boolean updatedOther = quizBankService.saveWeaknessAnalysis("u-2", "c-2", "att-other", analysis);

        assertThat(updatedOwned).isTrue();
        assertThat(updatedOther).isFalse();
        assertThat(owned.getWeaknessAnalysis()).isEqualTo(analysis);
        verify(attemptRepository, times(1)).save(owned);
    }

    private static QuizQuestionBankItem bankItem(
            String categoryId,
            String courseName,
            String stageTitle,
            String lessonTitle,
            String difficulty,
            String prompt,
            List<String> tokens,
            String userId) {
        return new QuizQuestionBankItem(
                categoryId,
                courseName,
                stageTitle,
                lessonTitle,
                difficulty,
                prompt,
                QuizBankService.normalizePrompt(prompt),
                List.of("A", "B", "C", "D"),
                0,
                "Giải thích",
                tokens,
                userId,
                "src-course");
    }
}
