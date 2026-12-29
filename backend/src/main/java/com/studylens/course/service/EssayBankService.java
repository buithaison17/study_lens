package com.studylens.course.service;

import com.studylens.course.dto.CourseAiDtos.GeneratedEssayExercise;
import com.studylens.course.model.CompletedEssayRecord;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.model.Course;
import com.studylens.course.model.EssayAttempt;
import com.studylens.course.model.EssayQuestionBankItem;
import com.studylens.course.repository.EssayAttemptRepository;
import com.studylens.course.repository.EssayQuestionBankRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;

@Service
public class EssayBankService {

    private final EssayQuestionBankRepository questionBankRepository;
    private final EssayAttemptRepository attemptRepository;

    public EssayBankService(
            EssayQuestionBankRepository questionBankRepository,
            EssayAttemptRepository attemptRepository) {
        this.questionBankRepository = questionBankRepository;
        this.attemptRepository = attemptRepository;
    }

    public List<GeneratedEssayExercise> findRelevantExercises(
            String userId,
            Course course,
            String stageTitle,
            String lessonTitle,
            String lessonContext,
            String style,
            int maxCount) {
        if (maxCount <= 0 || style == null || style.isBlank()) {
            return List.of();
        }

        List<EssayQuestionBankItem> pool = questionBankRepository
                .findAllByStyleAndDeletedAtIsNullOrderByCreatedAtDesc(style.trim());
        if (pool == null || pool.isEmpty()) {
            return List.of();
        }

        String queryText = safe(course != null ? course.getName() : null) + " "
                + safe(stageTitle) + " "
                + safe(lessonTitle) + " "
                + safe(lessonContext);
        Set<String> queryTokens = new HashSet<>(QuizBankService.tokenize(queryText));
        if (queryTokens.isEmpty()) {
            return List.of();
        }

        Set<String> seenPrompts = collectSeenPrompts(userId, course);
        String targetCategoryId = course != null ? safe(course.getCategoryId()) : "";
        String targetCourseNorm = QuizBankService.normalizePrompt(course != null ? course.getName() : "");
        String targetLessonNorm = QuizBankService.normalizePrompt(lessonTitle);

        List<ScoredBankItem> ranked = new ArrayList<>();
        for (EssayQuestionBankItem item : pool) {
            if (item == null || item.getDeletedAt() != null) continue;
            if (item.getPrompt() == null || item.getPrompt().isBlank()) continue;

            Set<String> itemTokens = new HashSet<>(item.getTopicTokens() != null && !item.getTopicTokens().isEmpty()
                    ? item.getTopicTokens()
                    : QuizBankService.tokenize(safe(item.getCourseName()) + " " + safe(item.getStageTitle()) + " "
                            + safe(item.getLessonTitle()) + " " + safe(item.getPrompt())));

            int overlap = 0;
            for (String token : queryTokens) {
                if (itemTokens.contains(token)) overlap++;
            }

            boolean sameCourse = !targetCourseNorm.isEmpty()
                    && targetCourseNorm.equals(QuizBankService.normalizePrompt(item.getCourseName()));
            if (overlap < 2 && !(overlap >= 1 && sameCourse)) {
                continue;
            }

            double score = overlap * 2.0;
            if (!targetCategoryId.isEmpty() && targetCategoryId.equals(item.getCategoryId())) {
                score += 1.5;
            }
            if (sameCourse) {
                score += 2.5;
            }
            if (!targetLessonNorm.isEmpty() && targetLessonNorm.equals(QuizBankService.normalizePrompt(item.getLessonTitle()))) {
                score += 1.5;
            }

            String normPrompt = item.getNormalizedPrompt() != null && !item.getNormalizedPrompt().isBlank()
                    ? item.getNormalizedPrompt()
                    : QuizBankService.normalizePrompt(item.getPrompt());
            boolean seen = seenPrompts.contains(normPrompt);
            ranked.add(new ScoredBankItem(item, normPrompt, seen, score));
        }

        ranked.sort(Comparator.comparing(ScoredBankItem::seen)
                .thenComparing(Comparator.comparingDouble(ScoredBankItem::score).reversed()));

        List<GeneratedEssayExercise> selected = new ArrayList<>();
        Set<String> pickedPrompts = new HashSet<>();
        for (ScoredBankItem candidate : ranked) {
            if (selected.size() >= maxCount) break;
            if (!pickedPrompts.add(candidate.normalizedPrompt())) continue;
            EssayQuestionBankItem item = candidate.item();
            selected.add(new GeneratedEssayExercise(
                    CourseService.newId("essay"),
                    item.getTopicTitle() != null ? item.getTopicTitle() : safe(stageTitle),
                    item.getPrompt(),
                    safe(item.getStructureHint()),
                    item.getRubricPoints() != null ? List.copyOf(item.getRubricPoints()) : List.of()));
        }
        return selected;
    }

    public int saveGeneratedExercises(
            String userId,
            Course course,
            String stageTitle,
            String lessonTitle,
            String style,
            List<GeneratedEssayExercise> exercises) {
        if (exercises == null || exercises.isEmpty()) {
            return 0;
        }
        int savedCount = 0;
        Set<String> batchSeen = new HashSet<>();
        String categoryId = course != null ? course.getCategoryId() : null;
        String courseName = course != null ? course.getName() : null;
        String sourceCourseId = course != null ? course.getId() : null;

        for (GeneratedEssayExercise ex : exercises) {
            if (ex == null || ex.prompt() == null || ex.prompt().isBlank()) continue;

            String normPrompt = QuizBankService.normalizePrompt(ex.prompt());
            if (normPrompt.isEmpty() || !batchSeen.add(normPrompt)) continue;
            if (questionBankRepository.existsByNormalizedPromptAndDeletedAtIsNull(normPrompt)) continue;

            List<String> tokens = new ArrayList<>(new LinkedHashSet<>(QuizBankService.tokenize(
                    safe(courseName) + " " + safe(stageTitle) + " " + safe(lessonTitle) + " "
                            + ex.prompt() + " " + safe(ex.structureHint()))));

            EssayQuestionBankItem item = new EssayQuestionBankItem(
                    categoryId,
                    courseName,
                    stageTitle,
                    lessonTitle,
                    style,
                    ex.topicTitle() != null ? ex.topicTitle() : stageTitle,
                    ex.prompt().trim(),
                    normPrompt,
                    safe(ex.structureHint()),
                    ex.rubricPoints() != null ? ex.rubricPoints() : List.of(),
                    tokens,
                    userId,
                    sourceCourseId);
            questionBankRepository.save(item);
            savedCount++;
        }
        return savedCount;
    }

    public String createDraftAttempt(
            String userId,
            Course course,
            String stageId,
            String stageTitle,
            String lessonId,
            String lessonTitle,
            String style,
            List<GeneratedEssayExercise> exercises) {
        if (userId == null || course == null || course.getId() == null || exercises == null || exercises.isEmpty()) {
            return null;
        }
        List<CompletedEssayRecord.CompletedEssayItem> draftItems = exercises.stream()
                .map(ex -> new CompletedEssayRecord.CompletedEssayItem(
                        ex.prompt(),
                        ex.structureHint() != null ? ex.structureHint() : "",
                        "",
                        ex.rubricPoints() != null ? ex.rubricPoints() : List.of(),
                        List.of(),
                        false,
                        ""))
                .toList();

        EssayAttempt draft = new EssayAttempt(
                userId,
                course.getId(),
                stageId,
                stageTitle != null ? stageTitle.trim() : course.getName(),
                lessonId,
                lessonTitle,
                style != null ? style.trim() : "analysis",
                0,
                draftItems.size(),
                Instant.now(),
                draftItems);
        draft.setSubmitted(false);

        EssayAttempt saved = attemptRepository.save(draft);
        return saved != null ? saved.getId() : draft.getId();
    }

    public boolean saveWeaknessAnalysis(
            String userId,
            String courseId,
            String attemptId,
            CompletedQuizRecord.QuizWeaknessAnalysis analysis) {
        if (userId == null || courseId == null || attemptId == null || attemptId.isBlank() || analysis == null) {
            return false;
        }
        return attemptRepository
                .findByIdAndUserIdAndCourseIdAndDeletedAtIsNull(attemptId.trim(), userId, courseId)
                .map(attempt -> {
                    attempt.setWeaknessAnalysis(analysis);
                    attemptRepository.save(attempt);
                    return true;
                })
                .orElse(false);
    }

    private Set<String> collectSeenPrompts(String userId, Course course) {
        Set<String> seen = new HashSet<>();
        if (userId != null && course != null && course.getId() != null) {
            List<EssayAttempt> attempts = attemptRepository
                    .findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc(userId, course.getId());
            if (attempts != null) {
                for (EssayAttempt attempt : attempts) {
                    if (!attempt.isSubmitted() || attempt.getItems() == null) continue;
                    for (CompletedEssayRecord.CompletedEssayItem item : attempt.getItems()) {
                        seen.add(QuizBankService.normalizePrompt(item.prompt()));
                    }
                }
            }
        }
        if (course != null && course.getEssayHistory() != null) {
            for (CompletedEssayRecord rec : course.getEssayHistory()) {
                if (rec.items() != null && !rec.items().isEmpty()) {
                    for (CompletedEssayRecord.CompletedEssayItem item : rec.items()) {
                        seen.add(QuizBankService.normalizePrompt(item.prompt()));
                    }
                } else if (rec.prompt() != null) {
                    seen.add(QuizBankService.normalizePrompt(rec.prompt()));
                }
            }
        }
        return seen;
    }

    private static String safe(String s) {
        return s == null ? "" : s;
    }

    private record ScoredBankItem(
            EssayQuestionBankItem item,
            String normalizedPrompt,
            boolean seen,
            double score) {}
}
