package com.studylens.course.service;

import com.studylens.course.dto.CourseAiDtos.GeneratedQuizQuestion;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.model.Course;
import com.studylens.course.model.QuizAttempt;
import com.studylens.course.model.QuizQuestionBankItem;
import com.studylens.course.repository.QuizAttemptRepository;
import com.studylens.course.repository.QuizQuestionBankRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

@Service
public class QuizBankService {

    private static final Pattern TOKEN_PATTERN = Pattern.compile("[\\p{L}\\p{N}]{2,}");
    private static final Set<String> STOP_WORDS = Set.of(
            "của", "và", "các", "những", "trong", "cho", "với", "là", "có", "không",
            "một", "được", "khi", "nào", "thế", "về", "từ", "này", "đó", "hãy",
            "cần", "làm", "chặng", "bài", "học", "ôn", "tập", "môn", "theo", "tại",
            "trên", "dưới", "giữa", "hay", "hoặc", "như", "để", "nếu", "thì", "vào",
            "ra", "lên", "xuống", "bằng", "cũng", "đã", "đang", "sẽ", "phần", "câu",
            "hỏi", "toàn", "bộ", "sau", "đây", "đúng", "sai", "nhất", "gì");

    private final QuizQuestionBankRepository questionBankRepository;
    private final QuizAttemptRepository attemptRepository;

    public QuizBankService(
            QuizQuestionBankRepository questionBankRepository,
            QuizAttemptRepository attemptRepository) {
        this.questionBankRepository = questionBankRepository;
        this.attemptRepository = attemptRepository;
    }

    public List<GeneratedQuizQuestion> findRelevantQuestions(
            String userId,
            Course course,
            String stageTitle,
            String lessonTitle,
            String lessonContext,
            String difficulty,
            int maxCount) {
        if (maxCount <= 0 || difficulty == null || difficulty.isBlank()) {
            return List.of();
        }

        List<QuizQuestionBankItem> pool = questionBankRepository
                .findAllByDifficultyAndDeletedAtIsNullOrderByCreatedAtDesc(difficulty.trim());
        if (pool == null || pool.isEmpty()) {
            return List.of();
        }

        String queryText = safe(course != null ? course.getName() : null) + " "
                + safe(stageTitle) + " "
                + safe(lessonTitle) + " "
                + safe(lessonContext);
        Set<String> queryTokens = new HashSet<>(tokenize(queryText));
        if (queryTokens.isEmpty()) {
            return List.of();
        }

        Set<String> seenPrompts = collectSeenPrompts(userId, course);
        String targetCategoryId = course != null ? safe(course.getCategoryId()) : "";
        String targetCourseNorm = normalizePrompt(course != null ? course.getName() : "");
        String targetLessonNorm = normalizePrompt(lessonTitle);

        List<ScoredBankItem> ranked = new ArrayList<>();
        for (QuizQuestionBankItem item : pool) {
            if (item == null || item.getDeletedAt() != null) continue;
            if (item.getPrompt() == null || item.getPrompt().isBlank()) continue;
            if (item.getOptions() == null || item.getOptions().size() < 2) continue;

            Set<String> itemTokens = new HashSet<>(item.getTopicTokens() != null && !item.getTopicTokens().isEmpty()
                    ? item.getTopicTokens()
                    : tokenize(safe(item.getCourseName()) + " " + safe(item.getStageTitle()) + " "
                            + safe(item.getLessonTitle()) + " " + safe(item.getPrompt())));

            int overlap = 0;
            for (String token : queryTokens) {
                if (itemTokens.contains(token)) overlap++;
            }

            boolean sameCourse = !targetCourseNorm.isEmpty()
                    && targetCourseNorm.equals(normalizePrompt(item.getCourseName()));
            // Require meaningful topic overlap so unrelated subjects never leak into a quiz.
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
            if (!targetLessonNorm.isEmpty() && targetLessonNorm.equals(normalizePrompt(item.getLessonTitle()))) {
                score += 1.5;
            }

            String normPrompt = item.getNormalizedPrompt() != null && !item.getNormalizedPrompt().isBlank()
                    ? item.getNormalizedPrompt()
                    : normalizePrompt(item.getPrompt());
            boolean seen = seenPrompts.contains(normPrompt);
            ranked.add(new ScoredBankItem(item, normPrompt, seen, score));
        }

        ranked.sort(Comparator.comparing(ScoredBankItem::seen)
                .thenComparing(Comparator.comparingDouble(ScoredBankItem::score).reversed()));

        List<GeneratedQuizQuestion> selected = new ArrayList<>();
        Set<String> pickedPrompts = new HashSet<>();
        for (ScoredBankItem candidate : ranked) {
            if (selected.size() >= maxCount) break;
            if (!pickedPrompts.add(candidate.normalizedPrompt())) continue;
            QuizQuestionBankItem item = candidate.item();
            selected.add(new GeneratedQuizQuestion(
                    CourseService.newId("q"),
                    item.getPrompt(),
                    List.copyOf(item.getOptions()),
                    item.getCorrectIndex(),
                    safe(item.getExplanation())));
        }
        return selected;
    }

    public int saveGeneratedQuestions(
            String userId,
            Course course,
            String stageTitle,
            String lessonTitle,
            String difficulty,
            List<GeneratedQuizQuestion> questions) {
        if (questions == null || questions.isEmpty()) {
            return 0;
        }
        int savedCount = 0;
        Set<String> batchSeen = new HashSet<>();
        String categoryId = course != null ? course.getCategoryId() : null;
        String courseName = course != null ? course.getName() : null;
        String sourceCourseId = course != null ? course.getId() : null;

        for (GeneratedQuizQuestion q : questions) {
            if (q == null || q.prompt() == null || q.prompt().isBlank()) continue;
            if (q.options() == null || q.options().size() < 2) continue;

            String normPrompt = normalizePrompt(q.prompt());
            if (normPrompt.isEmpty() || !batchSeen.add(normPrompt)) continue;
            if (questionBankRepository.existsByNormalizedPromptAndDeletedAtIsNull(normPrompt)) continue;

            List<String> tokens = new ArrayList<>(new LinkedHashSet<>(tokenize(
                    safe(courseName) + " " + safe(stageTitle) + " " + safe(lessonTitle) + " "
                            + q.prompt() + " " + safe(q.explanation()))));

            QuizQuestionBankItem item = new QuizQuestionBankItem(
                    categoryId,
                    courseName,
                    stageTitle,
                    lessonTitle,
                    difficulty,
                    q.prompt().trim(),
                    normPrompt,
                    q.options(),
                    q.correctIndex(),
                    safe(q.explanation()),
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
            String difficulty,
            List<GeneratedQuizQuestion> questions) {
        if (userId == null || course == null || course.getId() == null || questions == null || questions.isEmpty()) {
            return null;
        }
        List<CompletedQuizRecord.QuizAttemptQuestion> draftQuestions = questions.stream()
                .map(q -> new CompletedQuizRecord.QuizAttemptQuestion(
                        q.prompt(),
                        q.options(),
                        q.correctIndex(),
                        -1,
                        q.explanation()))
                .toList();

        QuizAttempt draft = new QuizAttempt(
                userId,
                course.getId(),
                stageId,
                stageTitle != null ? stageTitle.trim() : course.getName(),
                lessonId,
                lessonTitle,
                difficulty != null ? difficulty.trim() : "medium",
                0,
                draftQuestions.size(),
                Instant.now(),
                draftQuestions);
        draft.setSubmitted(false);

        QuizAttempt saved = attemptRepository.save(draft);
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

    public static String normalizePrompt(String prompt) {
        if (prompt == null) return "";
        return prompt.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    public static List<String> tokenize(String text) {
        if (text == null || text.isBlank()) return List.of();
        List<String> tokens = new ArrayList<>();
        Matcher matcher = TOKEN_PATTERN.matcher(text.toLowerCase(Locale.ROOT));
        while (matcher.find()) {
            String token = matcher.group();
            if (!STOP_WORDS.contains(token)) {
                tokens.add(token);
            }
        }
        return tokens;
    }

    private Set<String> collectSeenPrompts(String userId, Course course) {
        Set<String> seen = new HashSet<>();
        if (userId != null && course != null && course.getId() != null) {
            List<QuizAttempt> attempts = attemptRepository
                    .findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc(userId, course.getId());
            if (attempts != null) {
                for (QuizAttempt attempt : attempts) {
                    if (!attempt.isSubmitted() || attempt.getQuestions() == null) continue;
                    for (CompletedQuizRecord.QuizAttemptQuestion q : attempt.getQuestions()) {
                        seen.add(normalizePrompt(q.prompt()));
                    }
                }
            }
        }
        if (course != null && course.getQuizHistory() != null) {
            for (CompletedQuizRecord rec : course.getQuizHistory()) {
                if (rec.questions() == null) continue;
                for (CompletedQuizRecord.QuizAttemptQuestion q : rec.questions()) {
                    seen.add(normalizePrompt(q.prompt()));
                }
            }
        }
        return seen;
    }

    private static String safe(String s) {
        return s == null ? "" : s;
    }

    private record ScoredBankItem(
            QuizQuestionBankItem item,
            String normalizedPrompt,
            boolean seen,
            double score) {}
}
