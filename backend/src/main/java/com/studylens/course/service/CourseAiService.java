package com.studylens.course.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.json.JsonReadFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studylens.course.dto.CourseAiDtos.AnalyzeEssayWeaknessRequest;
import com.studylens.course.dto.CourseAiDtos.AnalyzeQuizWeaknessRequest;
import com.studylens.course.dto.CourseAiDtos.AskTutorRequest;
import com.studylens.course.dto.CourseAiDtos.AskTutorResponse;
import com.studylens.course.dto.CourseAiDtos.ChatHistoryTurn;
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
import com.studylens.course.dto.CourseDtos.CourseResponse;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.model.Course;
import com.studylens.course.model.CourseDocumentMeta;
import com.studylens.course.model.LessonMastery;
import com.studylens.course.model.StageLesson;
import com.studylens.course.model.StudyStage;
import com.studylens.course.repository.CourseRepository;
import com.studylens.course.service.DocumentChunker.DocumentChunk;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class CourseAiService {

    private static final Logger log = LoggerFactory.getLogger(CourseAiService.class);

    private static final int LONG_DOCUMENT_THRESHOLD_CHARS = 12_000;
    private static final int LESSON_DETAIL_CONTEXT_CHARS = 14_000;
    private static final int QUIZ_ESSAY_CONTEXT_CHARS = 16_000;
    private static final int TUTOR_CONTEXT_CHARS = 14_000;
    private static final int MAX_ROADMAP_STAGES = 5;
    private static final int MAX_LESSONS_PER_STAGE = 3;
    private static final int MAX_PARALLEL_AI_CALLS = 3;
    private static final int QUIZ_BATCH_THRESHOLD = 12;
    private static final int QUIZ_BATCH_SIZE = 10;

    private static final Pattern STAGE_PREFIX_PATTERN = Pattern.compile(
            "^\\s*(?:Chặng|Chương|Phần|Stage|Module)\\s*\\d+\\s*[:\\-–—.]\\s*",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern LESSON_PREFIX_PATTERN = Pattern.compile(
            "^\\s*(?:Bài(?:\\s*học)?|Lesson)\\s*\\d+(?:\\.\\d+)?\\s*[:\\-–—.]\\s*",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private final CourseService courseService;
    private final CourseRepository courseRepository;
    private final OpenAiClient openAiClient;
    private final ObjectMapper objectMapper;
    private final ObjectMapper lenientObjectMapper;
    private final DocumentChunker documentChunker;
    private final QuizBankService quizBankService;
    private final EssayBankService essayBankService;

    @Autowired
    public CourseAiService(
            CourseService courseService,
            CourseRepository courseRepository,
            OpenAiClient openAiClient,
            ObjectMapper objectMapper,
            DocumentChunker documentChunker,
            QuizBankService quizBankService,
            EssayBankService essayBankService) {
        this.courseService = courseService;
        this.courseRepository = courseRepository;
        this.openAiClient = openAiClient;
        this.objectMapper = objectMapper;
        this.lenientObjectMapper = objectMapper.copy()
                .enable(JsonReadFeature.ALLOW_TRAILING_COMMA.mappedFeature())
                .enable(JsonReadFeature.ALLOW_UNESCAPED_CONTROL_CHARS.mappedFeature())
                .enable(JsonReadFeature.ALLOW_BACKSLASH_ESCAPING_ANY_CHARACTER.mappedFeature());
        this.documentChunker = documentChunker;
        this.quizBankService = quizBankService;
        this.essayBankService = essayBankService;
    }

    public CourseAiService(
            CourseService courseService,
            CourseRepository courseRepository,
            OpenAiClient openAiClient,
            ObjectMapper objectMapper,
            DocumentChunker documentChunker,
            QuizBankService quizBankService) {
        this(courseService, courseRepository, openAiClient, objectMapper, documentChunker, quizBankService, null);
    }

    public CourseAiService(
            CourseService courseService,
            CourseRepository courseRepository,
            OpenAiClient openAiClient,
            ObjectMapper objectMapper,
            DocumentChunker documentChunker) {
        this(courseService, courseRepository, openAiClient, objectMapper, documentChunker, null, null);
    }

    public CourseAiService(
            CourseService courseService,
            CourseRepository courseRepository,
            OpenAiClient openAiClient,
            ObjectMapper objectMapper) {
        this(courseService, courseRepository, openAiClient, objectMapper, new DocumentChunker(), null, null);
    }

    public GenerateRoadmapResponse generateRoadmap(
            String userId,
            String courseId,
            GenerateRoadmapRequest request) {
        return generateRoadmap(userId, courseId, request, null);
    }

    public GenerateRoadmapResponse generateRoadmap(
            String userId,
            String courseId,
            GenerateRoadmapRequest request,
            Consumer<RoadmapProgressEvent> progressListener) {
        Course course = courseService.findOwnedCourse(userId, courseId);

        List<CourseDocumentMeta> activeDocs = activeDocuments(course);
        if (activeDocs.isEmpty()) {
            throw new CourseException(
                    CourseErrorCode.DOCUMENT_NOT_FOUND,
                    HttpStatus.BAD_REQUEST,
                    "Vui lòng tải ít nhất 1 tài liệu lên trước khi tạo lộ trình học.");
        }

        ProgressTracker progress = new ProgressTracker(progressListener);
        progress.emit(5, "chunking", "Đang đọc và chia nhỏ tài liệu khóa học…", 0, 1);

        String effectiveSyllabus = (request != null && request.syllabusText() != null && !request.syllabusText().isBlank())
                ? request.syllabusText().trim()
                : course.getSyllabusText();

        List<DocumentChunk> chunks = documentChunker.chunkDocuments(effectiveSyllabus, activeDocs);
        String outlineContext = buildRoadmapOutlineContext(course, chunks, progress);

        progress.emit(28, "outline", "AI đang thiết kế khung lộ trình và danh sách bài học…", 0, 1);
        JsonNode outlineRoot = generateOutlineWithRetry(course.getName(), outlineContext);
        String summary = outlineRoot.path("summary")
                .asText("AI đã tạo lộ trình học chi tiết cho môn " + course.getName() + ".");
        JsonNode stagesNode = outlineRoot.path("stages");

        List<StageOutlinePlan> stagePlans = parseStageOutlinePlans(stagesNode);
        List<LessonGenerationTask> lessonTasks = new ArrayList<>();
        for (int sIdx = 0; sIdx < stagePlans.size(); sIdx++) {
            StageOutlinePlan stagePlan = stagePlans.get(sIdx);
            for (LessonOutlinePlan lessonPlan : stagePlan.lessons()) {
                lessonTasks.add(new LessonGenerationTask(sIdx, stagePlan, lessonPlan));
            }
        }

        int totalLessons = lessonTasks.size();
        progress.emit(
                35,
                "lessons",
                String.format("Đã dựng khung %d chặng (%d bài học). Đang biên soạn chi tiết từng bài…",
                        stagePlans.size(), totalLessons),
                0,
                totalLessons);

        AtomicInteger completedLessons = new AtomicInteger(0);
        List<StageLesson> generatedLessons = runInParallel(
                lessonTasks,
                task -> {
                    StageLesson lesson = generateLessonDetailWithRetry(course, chunks, task);
                    int done = completedLessons.incrementAndGet();
                    int pct = 35 + (int) Math.round(60.0 * done / Math.max(1, totalLessons));
                    progress.emit(
                            Math.min(95, pct),
                            "lessons",
                            String.format("Đã biên soạn xong bài %d/%d: %s", done, totalLessons, task.lessonPlan().title()),
                            done,
                            totalLessons);
                    return lesson;
                });

        List<List<StageLesson>> lessonsByStage = new ArrayList<>(stagePlans.size());
        for (int i = 0; i < stagePlans.size(); i++) {
            lessonsByStage.add(new ArrayList<>());
        }
        for (int i = 0; i < lessonTasks.size(); i++) {
            lessonsByStage.get(lessonTasks.get(i).stageIndex()).add(generatedLessons.get(i));
        }

        List<StudyStage> generatedStages = new ArrayList<>(stagePlans.size());
        for (int sIdx = 0; sIdx < stagePlans.size(); sIdx++) {
            StageOutlinePlan plan = stagePlans.get(sIdx);
            List<StudyStage.StageChecklistItem> keyPoints = new ArrayList<>();
            for (String kp : plan.keyPoints()) {
                keyPoints.add(new StudyStage.StageChecklistItem(CourseService.newId("kp"), kp, false));
            }
            generatedStages.add(new StudyStage(
                    CourseService.newId("stg"),
                    plan.title(),
                    false,
                    plan.summary(),
                    plan.estimatedMinutes(),
                    keyPoints,
                    lessonsByStage.get(sIdx)));
        }

        progress.emit(98, "saving", "Đang lưu lộ trình học vào khóa học…", totalLessons, totalLessons);

        if (effectiveSyllabus != null && !effectiveSyllabus.isBlank()) {
            course.setSyllabusText(effectiveSyllabus);
        }

        boolean replace = request == null || request.replaceExisting() == null || request.replaceExisting();
        if (course.getStages() == null) {
            course.setStages(new ArrayList<>(generatedStages));
        } else if (replace) {
            Instant now = Instant.now();
            List<StudyStage> merged = new ArrayList<>(course.getStages());
            for (StudyStage old : merged) {
                if (old.getDeletedAt() == null) {
                    old.setDeletedAt(now);
                }
            }
            merged.addAll(generatedStages);
            course.setStages(merged);
        } else {
            List<StudyStage> merged = new ArrayList<>(course.getStages());
            merged.addAll(generatedStages);
            course.setStages(merged);
        }

        Course saved = courseRepository.save(course);
        courseService.recordTodayActivity(userId);
        progress.emit(100, "complete", "Hoàn tất tạo lộ trình học chi tiết!", totalLessons, totalLessons);
        return new GenerateRoadmapResponse(CourseResponse.from(saved), summary);
    }

    public List<GeneratedQuizQuestion> generateQuiz(
            String userId,
            String courseId,
            GenerateQuizRequest request) {
        Course course = courseService.findOwnedCourse(userId, courseId);
        StageLesson targetLesson = findStageLesson(course, request.stageId(), request.lessonId());
        String effectiveLessonTitle = (request.lessonTitle() != null && !request.lessonTitle().isBlank())
                ? request.lessonTitle().trim()
                : (targetLesson != null ? targetLesson.getTitle() : null);
        String lessonContext = buildLessonQuizContext(targetLesson);

        boolean reuseBank = request.reuseQuestionBank() == null || request.reuseQuestionBank();
        List<GeneratedQuizQuestion> reusedQuestions = List.of();
        if (reuseBank && quizBankService != null && request.count() >= 2) {
            int maxReuse = request.count() / 2;
            reusedQuestions = quizBankService.findRelevantQuestions(
                    userId,
                    course,
                    request.stageTitle(),
                    effectiveLessonTitle,
                    lessonContext,
                    request.difficulty(),
                    maxReuse);
        }

        int aiCount = Math.max(0, request.count() - reusedQuestions.size());
        List<GeneratedQuizQuestion> generatedByAi = new ArrayList<>();

        if (aiCount > 0) {
            String query = request.stageTitle() + " "
                    + (effectiveLessonTitle != null ? effectiveLessonTitle + " " : "")
                    + stageSummaryFor(course, request.stageId());
            String materialContext = buildFocusedMaterialContext(course, query, QUIZ_ESSAY_CONTEXT_CHARS);
            String fullContext = lessonContext.isBlank()
                    ? materialContext
                    : "Nội dung bài học trọng tâm:\n" + lessonContext + "\n\n" + materialContext;

            String systemPrompt = """
                    Bạn là chuyên gia ra đề trắc nghiệm đại học của StudyLens.
                    Sinh đúng số lượng câu hỏi trắc nghiệm 4 lựa chọn (options có đúng 4 phần tử), chỉ 1 đáp án đúng (correctIndex từ 0 đến 3) kèm giải thích súc tích bằng tiếng Việt.
                    """;
            String scopeLine = effectiveLessonTitle != null
                    ? String.format("Chặng: %s%nBài học cụ thể: %s", request.stageTitle(), effectiveLessonTitle)
                    : String.format("Chặng cần kiểm tra: %s", request.stageTitle());

            List<String> avoidPrompts = new ArrayList<>();
            for (GeneratedQuizQuestion existing : reusedQuestions) {
                avoidPrompts.add(existing.prompt());
            }
            Set<String> generatedNorms = new LinkedHashSet<>();
            for (GeneratedQuizQuestion existing : reusedQuestions) {
                generatedNorms.add(QuizBankService.normalizePrompt(existing.prompt()));
            }

            List<Integer> batchSizes = buildQuizBatchSizes(aiCount);
            for (int batchSize : batchSizes) {
                StringBuilder avoidBlock = new StringBuilder();
                if (!avoidPrompts.isEmpty()) {
                    avoidBlock.append("\n\nKHÔNG được lặp lại hoặc viết na ná các câu hỏi đã có sau:\n");
                    int startAvoid = Math.max(0, avoidPrompts.size() - 35);
                    for (int i = startAvoid; i < avoidPrompts.size(); i++) {
                        avoidBlock.append("- ").append(avoidPrompts.get(i)).append('\n');
                    }
                }

                String userPrompt = String.format(
                        "Môn học: %s%n%s%nĐộ khó: %s%nSố câu hỏi: %d%s%n%nNgữ cảnh tài liệu:%n%s",
                        course.getName(),
                        scopeLine,
                        request.difficulty(),
                        batchSize,
                        avoidBlock,
                        fullContext);

                String rawJson = openAiClient.generateStructuredJson(
                        systemPrompt,
                        userPrompt,
                        "QuizQuestionSet",
                        quizSchema());

                JsonNode questionsNode = parseJson(rawJson).path("questions");
                if (questionsNode.isArray()) {
                    for (JsonNode q : questionsNode) {
                        String promptText = q.path("prompt").asText("");
                        String norm = QuizBankService.normalizePrompt(promptText);
                        if (norm.isEmpty() || !generatedNorms.add(norm)) continue;
                        List<String> options = readStringList(q.path("options"));
                        int correctIdx = Math.max(0, Math.min(q.path("correctIndex").asInt(0), Math.max(0, options.size() - 1)));
                        GeneratedQuizQuestion item = new GeneratedQuizQuestion(
                                CourseService.newId("q"),
                                promptText,
                                options,
                                correctIdx,
                                q.path("explanation").asText(""));
                        generatedByAi.add(item);
                        avoidPrompts.add(promptText);
                    }
                }
            }

            if (quizBankService != null && !generatedByAi.isEmpty()) {
                quizBankService.saveGeneratedQuestions(
                        userId, course, request.stageTitle(), effectiveLessonTitle, request.difficulty(), generatedByAi);
            }
        }

        List<GeneratedQuizQuestion> combined = new ArrayList<>(request.count());
        Set<String> seenPrompts = new LinkedHashSet<>();
        for (GeneratedQuizQuestion q : reusedQuestions) {
            if (seenPrompts.add(QuizBankService.normalizePrompt(q.prompt()))) {
                combined.add(q);
            }
        }
        for (GeneratedQuizQuestion q : generatedByAi) {
            if (combined.size() >= request.count()) break;
            if (seenPrompts.add(QuizBankService.normalizePrompt(q.prompt()))) {
                combined.add(q);
            }
        }

        if (quizBankService != null && !combined.isEmpty()) {
            String draftAttemptId = quizBankService.createDraftAttempt(
                    userId,
                    course,
                    request.stageId(),
                    request.stageTitle(),
                    request.lessonId(),
                    effectiveLessonTitle,
                    request.difficulty(),
                    combined);
            if (draftAttemptId != null && !draftAttemptId.isBlank()) {
                return combined.stream()
                        .map(q -> new GeneratedQuizQuestion(
                                q.id(),
                                q.prompt(),
                                q.options(),
                                q.correctIndex(),
                                q.explanation(),
                                draftAttemptId))
                        .toList();
            }
        }
        return combined;
    }

    public CompletedQuizRecord.QuizWeaknessAnalysis analyzeQuizWeaknesses(
            String userId,
            String courseId,
            AnalyzeQuizWeaknessRequest request) {
        Course course = courseService.findOwnedCourse(userId, courseId);
        if (request == null || request.missedQuestions() == null || request.missedQuestions().isEmpty()) {
            throw new CourseException(
                    CourseErrorCode.INVALID_INPUT,
                    HttpStatus.BAD_REQUEST,
                    "Cần ít nhất 1 câu làm sai để AI phân tích điểm yếu kiến thức.");
        }

        Set<Integer> validQuestionNumbers = request.missedQuestions().stream()
                .map(MissedQuizQuestion::questionNumber)
                .collect(Collectors.toCollection(LinkedHashSet::new));

        String systemPrompt = """
                Bạn là gia sư đại học của StudyLens chuyên chẩn đoán lỗ hổng kiến thức từ các câu trắc nghiệm làm sai.
                Trả về JSON tiếng Việt đúng schema:
                - summary: 1-2 câu tóm tắt ngắn gọn bức tranh tổng thể các điểm còn yếu của học viên.
                - weakAreas: gom các câu sai có liên quan thành 1 đến 4 mảng kiến thức yếu (không lặp máy móc từng câu nếu chung 1 mảng). Mỗi mảng gồm:
                  + topic: tên khái niệm / mảng kiến thức còn yếu.
                  + whyMistaken: chỉ rõ lý do học viên dễ nhầm dựa trên đáp án sai họ đã chọn (hoặc việc bỏ trống).
                  + studyAction: hướng dẫn ôn tập cụ thể, súc tích (có thể dùng công thức LaTeX $...$ nếu là môn Toán/Kỹ thuật).
                  + questionNumbers: danh sách số thứ tự câu sai thuộc mảng kiến thức này (chỉ lấy từ các số câu được cung cấp).
                  + suggestedStageId, suggestedLessonId, suggestedLessonTitle: chọn ĐÚNG mã chặng & bài học phù hợp nhất trong mục lục khóa học bên dưới; nếu không có bài nào phù hợp hãy để chuỗi rỗng "".
                """;

        String userPrompt = buildWeaknessAnalysisPrompt(course, request);
        CompletedQuizRecord.QuizWeaknessAnalysis analysis = runWeaknessAnalysisCall(
                course, systemPrompt, userPrompt, validQuestionNumbers);

        if (quizBankService != null && request.attemptId() != null && !request.attemptId().isBlank()) {
            quizBankService.saveWeaknessAnalysis(userId, courseId, request.attemptId(), analysis);
        }
        return analysis;
    }

    private static String buildWeaknessAnalysisPrompt(Course course, AnalyzeQuizWeaknessRequest request) {
        StringBuilder sb = new StringBuilder();
        sb.append("Môn học: ").append(course.getName()).append('\n');
        sb.append("Chặng vừa kiểm tra: ").append(request.stageTitle()).append('\n');
        if (request.lessonTitle() != null && !request.lessonTitle().isBlank()) {
            sb.append("Bài học vừa kiểm tra: ").append(request.lessonTitle().trim()).append('\n');
        }
        appendRoadmapDirectory(sb, course);

        sb.append("\nDanh sách các câu học viên làm sai hoặc bỏ trống:\n");
        for (MissedQuizQuestion q : request.missedQuestions()) {
            List<String> opts = q.options() != null ? q.options() : List.of();
            String selectedText = (q.selectedIndex() >= 0 && q.selectedIndex() < opts.size())
                    ? opts.get(q.selectedIndex())
                    : "Chưa chọn đáp án";
            String correctText = (q.correctIndex() >= 0 && q.correctIndex() < opts.size())
                    ? opts.get(q.correctIndex())
                    : "";
            sb.append("- Câu ").append(q.questionNumber()).append(": ").append(q.prompt()).append('\n');
            sb.append("  Đáp án học viên chọn: ").append(selectedText).append('\n');
            sb.append("  Đáp án đúng: ").append(correctText).append('\n');
            if (q.explanation() != null && !q.explanation().isBlank()) {
                sb.append("  Giải thích: ").append(q.explanation()).append('\n');
            }
        }
        return sb.toString();
    }

    private static List<CompletedQuizRecord.WeakKnowledgeArea> sanitizeWeakAreas(
            Course course,
            JsonNode areasNode,
            Set<Integer> validQuestionNumbers) {
        Map<String, StudyStage> activeStages = new LinkedHashMap<>();
        Map<String, String> lessonToStageId = new LinkedHashMap<>();
        Map<String, String> lessonTitles = new LinkedHashMap<>();
        if (course.getStages() != null) {
            for (StudyStage stage : course.getStages()) {
                if (stage.getDeletedAt() != null || stage.getId() == null) continue;
                activeStages.put(stage.getId(), stage);
                if (stage.getLessons() != null) {
                    for (StageLesson lesson : stage.getLessons()) {
                        if (lesson.getId() != null) {
                            lessonToStageId.put(lesson.getId(), stage.getId());
                            lessonTitles.put(lesson.getId(), lesson.getTitle());
                        }
                    }
                }
            }
        }

        List<CompletedQuizRecord.WeakKnowledgeArea> result = new ArrayList<>();
        for (JsonNode node : areasNode) {
            String topic = node.path("topic").asText("").trim();
            if (topic.isEmpty()) continue;

            List<Integer> qNums = new ArrayList<>();
            Set<Integer> dedup = new LinkedHashSet<>();
            JsonNode numsNode = node.path("questionNumbers");
            if (numsNode.isArray()) {
                for (JsonNode n : numsNode) {
                    int val = n.asInt(-1);
                    if (validQuestionNumbers.contains(val) && dedup.add(val)) {
                        qNums.add(val);
                    }
                }
            }

            String rawStageId = node.path("suggestedStageId").asText("").trim();
            String rawLessonId = node.path("suggestedLessonId").asText("").trim();
            String resolvedStageId = null;
            String resolvedLessonId = null;
            String resolvedLessonTitle = null;

            if (!rawLessonId.isEmpty() && lessonToStageId.containsKey(rawLessonId)) {
                resolvedLessonId = rawLessonId;
                resolvedStageId = lessonToStageId.get(rawLessonId);
                resolvedLessonTitle = lessonTitles.get(rawLessonId);
            } else if (!rawStageId.isEmpty() && activeStages.containsKey(rawStageId)) {
                resolvedStageId = rawStageId;
                resolvedLessonTitle = activeStages.get(rawStageId).getTitle();
            }

            result.add(new CompletedQuizRecord.WeakKnowledgeArea(
                    topic,
                    node.path("whyMistaken").asText("").trim(),
                    node.path("studyAction").asText("").trim(),
                    qNums,
                    resolvedStageId,
                    resolvedLessonId,
                    resolvedLessonTitle));
        }
        return result;
    }

    private static StageLesson findStageLesson(Course course, String stageId, String lessonId) {
        if (lessonId == null || lessonId.isBlank() || course.getStages() == null) return null;
        for (StudyStage stage : course.getStages()) {
            if (stage.getDeletedAt() != null) continue;
            if (stageId != null && !stageId.isBlank() && !stageId.equals(stage.getId())) continue;
            if (stage.getLessons() == null) continue;
            for (StageLesson lesson : stage.getLessons()) {
                if (lessonId.equals(lesson.getId())) {
                    return lesson;
                }
            }
        }
        return null;
    }

    private static String buildLessonQuizContext(StageLesson lesson) {
        if (lesson == null) return "";
        StringBuilder sb = new StringBuilder("Bài học: ").append(lesson.getTitle()).append('\n');
        if (lesson.getSections() != null) {
            for (StageLesson.LessonSection sec : lesson.getSections()) {
                if (sec.heading() != null && !sec.heading().isBlank()) {
                    sb.append("## ").append(sec.heading()).append('\n');
                }
                if (sec.paragraphs() != null) {
                    for (String p : sec.paragraphs()) {
                        sb.append(p).append('\n');
                        if (sb.length() > 6_000) break;
                    }
                }
                if (sb.length() > 6_000) break;
            }
        }
        if (lesson.getConcepts() != null && sb.length() <= 6_000) {
            for (StageLesson.LessonConcept c : lesson.getConcepts()) {
                sb.append("- ").append(c.term()).append(": ").append(c.formulaOrRule()).append('\n');
            }
        }
        return sb.toString();
    }

    public List<GeneratedEssayExercise> generateEssaySet(
            String userId,
            String courseId,
            GenerateEssaySetRequest request) {
        Course course = courseService.findOwnedCourse(userId, courseId);
        StageLesson targetLesson = findStageLesson(course, request.stageId(), request.lessonId());
        String effectiveLessonTitle = (request.lessonTitle() != null && !request.lessonTitle().isBlank())
                ? request.lessonTitle().trim()
                : (targetLesson != null ? targetLesson.getTitle() : null);
        String lessonContext = buildLessonQuizContext(targetLesson);

        boolean reuseBank = request.reuseQuestionBank() == null || request.reuseQuestionBank();
        List<GeneratedEssayExercise> reused = List.of();
        if (reuseBank && essayBankService != null && request.count() >= 2) {
            int maxReuse = request.count() / 2;
            reused = essayBankService.findRelevantExercises(
                    userId,
                    course,
                    request.stageTitle(),
                    effectiveLessonTitle,
                    lessonContext,
                    request.style(),
                    maxReuse);
        }

        int aiCount = Math.max(0, request.count() - reused.size());
        List<GeneratedEssayExercise> generatedByAi = new ArrayList<>();

        if (aiCount > 0) {
            String query = request.stageTitle() + " "
                    + (effectiveLessonTitle != null ? effectiveLessonTitle + " " : "")
                    + stageSummaryFor(course, request.stageId());
            String materialContext = buildFocusedMaterialContext(course, query, QUIZ_ESSAY_CONTEXT_CHARS);
            String fullContext = lessonContext.isBlank()
                    ? materialContext
                    : "Nội dung bài học trọng tâm:\n" + lessonContext + "\n\n" + materialContext;

            StringBuilder avoidBlock = new StringBuilder();
            if (!reused.isEmpty()) {
                avoidBlock.append("\n\nKHÔNG được lặp lại hoặc viết na ná các đề tự luận đã có sau:\n");
                for (GeneratedEssayExercise existing : reused) {
                    avoidBlock.append("- ").append(existing.prompt()).append('\n');
                }
            }

            String systemPrompt = """
                    Bạn là giảng viên ra đề tự luận đại học của StudyLens.
                    Sinh đúng số lượng bài tập tự luận bằng tiếng Việt theo phong cách yêu cầu (analysis: phân tích, compare: so sánh, case: tình huống thực tế).
                    Mỗi bài cần đề bài rõ ràng, gợi ý dàn ý 3 phần (structureHint) và 3 đến 5 tiêu chí chấm điểm cụ thể (rubricPoints).
                    """;
            String scopeLine = effectiveLessonTitle != null
                    ? String.format("Chặng: %s%nBài học cụ thể: %s", request.stageTitle(), effectiveLessonTitle)
                    : String.format("Chặng ôn tập: %s", request.stageTitle());
            String userPrompt = String.format(
                    "Môn học: %s%n%s%nPhong cách: %s%nSố bài: %d%s%n%nNgữ cảnh tài liệu:%n%s",
                    course.getName(),
                    scopeLine,
                    request.style(),
                    aiCount,
                    avoidBlock,
                    fullContext);

            String rawJson = openAiClient.generateStructuredJson(
                    systemPrompt,
                    userPrompt,
                    "EssayExerciseSet",
                    essaySetSchema());

            JsonNode itemsNode = parseJson(rawJson).path("exercises");
            if (itemsNode.isArray()) {
                for (JsonNode item : itemsNode) {
                    generatedByAi.add(new GeneratedEssayExercise(
                            CourseService.newId("essay"),
                            item.path("topicTitle").asText(effectiveLessonTitle != null ? effectiveLessonTitle : request.stageTitle()),
                            item.path("prompt").asText(""),
                            item.path("structureHint").asText(""),
                            readStringList(item.path("rubricPoints"))));
                }
            }

            if (essayBankService != null && !generatedByAi.isEmpty()) {
                essayBankService.saveGeneratedExercises(
                        userId, course, request.stageTitle(), effectiveLessonTitle, request.style(), generatedByAi);
            }
        }

        List<GeneratedEssayExercise> combined = new ArrayList<>(request.count());
        Set<String> seenPrompts = new LinkedHashSet<>();
        for (GeneratedEssayExercise ex : reused) {
            if (seenPrompts.add(QuizBankService.normalizePrompt(ex.prompt()))) {
                combined.add(ex);
            }
        }
        for (GeneratedEssayExercise ex : generatedByAi) {
            if (combined.size() >= request.count()) break;
            if (seenPrompts.add(QuizBankService.normalizePrompt(ex.prompt()))) {
                combined.add(ex);
            }
        }

        if (essayBankService != null && !combined.isEmpty()) {
            String draftAttemptId = essayBankService.createDraftAttempt(
                    userId,
                    course,
                    request.stageId(),
                    request.stageTitle(),
                    request.lessonId(),
                    effectiveLessonTitle,
                    request.style(),
                    combined);
            if (draftAttemptId != null && !draftAttemptId.isBlank()) {
                return combined.stream()
                        .map(ex -> new GeneratedEssayExercise(
                                ex.id(),
                                ex.topicTitle(),
                                ex.prompt(),
                                ex.structureHint(),
                                ex.rubricPoints(),
                                draftAttemptId))
                        .toList();
            }
        }
        return combined;
    }

    public CompletedQuizRecord.QuizWeaknessAnalysis analyzeEssayWeaknesses(
            String userId,
            String courseId,
            AnalyzeEssayWeaknessRequest request) {
        Course course = courseService.findOwnedCourse(userId, courseId);
        if (request == null || request.weakItems() == null || request.weakItems().isEmpty()) {
            throw new CourseException(
                    CourseErrorCode.INVALID_INPUT,
                    HttpStatus.BAD_REQUEST,
                    "Cần ít nhất 1 câu tự luận chưa đạt để AI phân tích điểm yếu kiến thức.");
        }

        Set<Integer> validQuestionNumbers = request.weakItems().stream()
                .map(WeakEssayItem::questionNumber)
                .collect(Collectors.toCollection(LinkedHashSet::new));

        String systemPrompt = """
                Bạn là gia sư đại học của StudyLens chuyên chẩn đoán lỗ hổng kiến thức từ bài làm tự luận của học viên.
                Trả về JSON tiếng Việt đúng schema:
                - summary: 1-2 câu tóm tắt ngắn gọn các lỗ hổng chính trong bài tự luận.
                - weakAreas: gom thành 1 đến 4 mảng kiến thức yếu. Mỗi mảng gồm:
                  + topic: tên khái niệm / mảng kiến thức còn yếu.
                  + whyMistaken: chỉ rõ phần học viên viết thiếu, sai bản chất hoặc bỏ trống.
                  + studyAction: hướng dẫn ôn tập và cách bổ sung lập luận/ví dụ cụ thể (có thể dùng LaTeX $...$).
                  + questionNumbers: danh sách số thứ tự câu tự luận thuộc mảng kiến thức này.
                  + suggestedStageId, suggestedLessonId, suggestedLessonTitle: chọn ĐÚNG mã chặng & bài học phù hợp nhất trong mục lục khóa học bên dưới; nếu không có bài nào phù hợp hãy để chuỗi rỗng "".
                """;

        StringBuilder sb = new StringBuilder();
        sb.append("Môn học: ").append(course.getName()).append('\n');
        sb.append("Chặng vừa kiểm tra: ").append(request.stageTitle()).append('\n');
        if (request.lessonTitle() != null && !request.lessonTitle().isBlank()) {
            sb.append("Bài học vừa kiểm tra: ").append(request.lessonTitle().trim()).append('\n');
        }
        appendRoadmapDirectory(sb, course);
        sb.append("\nDanh sách các câu tự luận học viên cần cải thiện:\n");
        for (WeakEssayItem item : request.weakItems()) {
            sb.append("- Câu ").append(item.questionNumber()).append(" (điểm ").append(item.scorePercent()).append("%): ")
                    .append(item.prompt()).append('\n');
            sb.append("  Bài viết học viên: ")
                    .append(item.draft() == null || item.draft().isBlank() ? "(Bỏ trống)" : item.draft().trim())
                    .append('\n');
            if (item.aiFeedback() != null && !item.aiFeedback().isBlank()) {
                sb.append("  Nhận xét chấm bài: ").append(item.aiFeedback().trim()).append('\n');
            }
            if (item.missingPoints() != null && !item.missingPoints().isEmpty()) {
                sb.append("  Ý còn thiếu: ").append(String.join("; ", item.missingPoints())).append('\n');
            }
        }

        CompletedQuizRecord.QuizWeaknessAnalysis analysis = runWeaknessAnalysisCall(
                course, systemPrompt, sb.toString(), validQuestionNumbers);
        if (essayBankService != null && request.attemptId() != null && !request.attemptId().isBlank()) {
            essayBankService.saveWeaknessAnalysis(userId, courseId, request.attemptId(), analysis);
        }
        return analysis;
    }

    private static List<Integer> buildQuizBatchSizes(int total) {
        if (total <= QUIZ_BATCH_THRESHOLD) {
            return List.of(total);
        }
        List<Integer> batches = new ArrayList<>();
        int remaining = total;
        while (remaining > 0) {
            int next = Math.min(QUIZ_BATCH_SIZE, remaining);
            batches.add(next);
            remaining -= next;
        }
        return batches;
    }

    private static void appendRoadmapDirectory(StringBuilder sb, Course course) {
        sb.append("\nMục lục chặng & bài học hiện có trong khóa học (chỉ được chọn ID từ danh sách này):\n");
        boolean hasRoadmap = false;
        if (course.getStages() != null) {
            for (StudyStage stage : course.getStages()) {
                if (stage.getDeletedAt() != null) continue;
                hasRoadmap = true;
                sb.append("- Stage [id=").append(stage.getId()).append("]: ").append(stage.getTitle()).append('\n');
                if (stage.getLessons() != null) {
                    for (StageLesson lesson : stage.getLessons()) {
                        sb.append("  * Lesson [id=").append(lesson.getId()).append("]: ")
                                .append(lesson.getTitle()).append('\n');
                    }
                }
            }
        }
        if (!hasRoadmap) {
            sb.append("(Chưa có lộ trình bài học — để trống suggestedStageId, suggestedLessonId, suggestedLessonTitle)\n");
        }
    }

    private CompletedQuizRecord.QuizWeaknessAnalysis runWeaknessAnalysisCall(
            Course course,
            String systemPrompt,
            String userPrompt,
            Set<Integer> validQuestionNumbers) {
        CourseException lastError = null;
        JsonNode root = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                String rawJson = openAiClient.generateStructuredJson(
                        systemPrompt,
                        userPrompt,
                        "QuizWeaknessAnalysis",
                        quizWeaknessSchema());
                root = parseJson(rawJson);
                if (root != null && root.path("weakAreas").isArray() && !root.path("weakAreas").isEmpty()) {
                    break;
                }
                lastError = new CourseException(
                        CourseErrorCode.AI_UPSTREAM_ERROR,
                        HttpStatus.BAD_GATEWAY,
                        "AI chưa trả về phân tích điểm yếu hợp lệ. Vui lòng thử lại.");
            } catch (CourseException ex) {
                if (ex.getCode() != CourseErrorCode.AI_UPSTREAM_ERROR) {
                    throw ex;
                }
                lastError = ex;
            }
        }
        if (root == null || !root.path("weakAreas").isArray() || root.path("weakAreas").isEmpty()) {
            throw lastError != null
                    ? lastError
                    : new CourseException(
                            CourseErrorCode.AI_UPSTREAM_ERROR,
                            HttpStatus.BAD_GATEWAY,
                            "AI chưa trả về phân tích điểm yếu hợp lệ. Vui lòng thử lại.");
        }

        String summary = root.path("summary").asText("").trim();
        if (summary.isEmpty()) {
            summary = "Bạn cần củng cố thêm các mảng kiến thức liên quan đến những câu cần cải thiện dưới đây.";
        }
        List<CompletedQuizRecord.WeakKnowledgeArea> weakAreas = sanitizeWeakAreas(
                course, root.path("weakAreas"), validQuestionNumbers);
        return new CompletedQuizRecord.QuizWeaknessAnalysis(summary, weakAreas, Instant.now());
    }

    public EvaluateEssayResponse evaluateEssay(
            String userId,
            String courseId,
            EvaluateEssayRequest request) {
        Course course = courseService.findOwnedCourse(userId, courseId);

        String systemPrompt = """
                Bạn là giảng viên chấm bài tự luận của StudyLens.
                Đánh giá công tâm bài làm sinh viên dựa trên đề bài và khung chấm điểm (rubricPoints).
                Trả về JSON tiếng Việt: passed (true nếu đạt >= 60%), scorePercent (0..100), feedback súc tích, missingPoints (các ý còn thiếu) và suggestedImprovements (gợi ý cải thiện cụ thể).
                """;
        String userPrompt = String.format(
                "Môn học: %s%nĐề bài: %s%nKhung chấm điểm:%n- %s%n%nBài làm của sinh viên:%n%s",
                course.getName(),
                request.prompt(),
                String.join("\n- ", request.rubricPoints()),
                request.draft());

        String rawJson = openAiClient.generateStructuredJson(
                systemPrompt,
                userPrompt,
                "EssayEvaluation",
                essayEvaluationSchema());

        JsonNode root = parseJson(rawJson);
        int scorePercent = Math.max(0, Math.min(100, root.path("scorePercent").asInt(0)));
        return new EvaluateEssayResponse(
                root.path("passed").asBoolean(scorePercent >= 60),
                scorePercent,
                root.path("feedback").asText(""),
                readStringList(root.path("missingPoints")),
                readStringList(root.path("suggestedImprovements")));
    }

    public AskTutorResponse askTutor(
            String userId,
            String courseId,
            AskTutorRequest request) {
        Course course = courseService.findOwnedCourse(userId, courseId);
        List<CourseDocumentMeta> activeDocs = activeDocuments(course);
        String focusContext = buildFocusContext(course, request.stageId(), request.lessonId());

        List<DocumentChunk> allChunks = documentChunker.chunkDocuments(course.getSyllabusText(), activeDocs);
        List<DocumentChunk> selectedChunks = documentChunker.selectRelevantChunks(
                allChunks, request.question() + " " + focusContext, TUTOR_CONTEXT_CHARS);
        String materialContext = formatChunks(course.getGoalNote(), selectedChunks, course.getName());

        String systemPrompt = """
                Bạn là AI Trợ giảng học thuật của StudyLens.
                Hãy giải đáp câu hỏi của sinh viên bằng tiếng Việt rõ ràng, chính xác, có cấu trúc ngắn gọn và lấy ví dụ minh họa sát với tài liệu khóa học.
                Nếu tài liệu không đề cập trực tiếp, hãy giải thích bằng kiến thức chuẩn của môn học và nêu rõ điều đó.
                """;

        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of(
                "role", "user",
                "content", "Ngữ cảnh khóa học \"" + course.getName() + "\":\n" + focusContext + "\n" + materialContext));

        if (request.history() != null) {
            int start = Math.max(0, request.history().size() - 8);
            for (int i = start; i < request.history().size(); i++) {
                ChatHistoryTurn turn = request.history().get(i);
                String role = "assistant".equalsIgnoreCase(turn.role()) ? "assistant" : "user";
                messages.add(Map.of("role", role, "content", turn.content()));
            }
        }
        messages.add(Map.of("role", "user", "content", request.question().trim()));

        String answer = openAiClient.generateText(systemPrompt, messages);
        List<String> citedDocs = resolveCitedDocuments(selectedChunks, activeDocs);

        return new AskTutorResponse(answer.trim(), citedDocs);
    }

    private JsonNode generateOutlineWithRetry(String courseName, String outlineContext) {
        String outlineSystemPrompt = """
                Bạn là giảng viên đại học thiết kế khung lộ trình ôn thi chuyên sâu cho StudyLens.
                Hãy trả về JSON đúng schema tiếng Việt, bám sát tài liệu và đề cương sinh viên cung cấp.

                QUY TẮC:
                - Chia thành 3 đến 5 chặng học logic từ nền tảng đến vận dụng.
                - Mỗi chặng gồm 2 đến 3 bài học (lessons) phân tách rạch ròi theo từng mảng kiến thức chuyên sâu.
                - KHÔNG ghi tiền tố đánh số như "Chặng 1:", "Bài 1.1:" vào đầu trường title (giao diện sẽ tự đánh số).
                - Mỗi bài học ghi rõ objective (mục tiêu cần nắm sau khi học xong) và 3-5 focusKeywords sát tài liệu gốc để truy xuất ngữ cảnh chi tiết.
                """;
        String outlineUserPrompt = "Môn học: " + courseName + "\n\n" + outlineContext;

        CourseException lastError = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                String rawOutlineJson = openAiClient.generateStructuredJson(
                        outlineSystemPrompt,
                        outlineUserPrompt,
                        "StudyRoadmapOutline",
                        roadmapOutlineSchema());
                JsonNode outlineRoot = parseJson(rawOutlineJson);
                JsonNode stagesNode = outlineRoot.path("stages");
                if (stagesNode != null && stagesNode.isArray() && !stagesNode.isEmpty()) {
                    return outlineRoot;
                }
                lastError = new CourseException(
                        CourseErrorCode.AI_UPSTREAM_ERROR,
                        HttpStatus.BAD_GATEWAY,
                        "AI chưa tạo được chặng học hợp lệ từ tài liệu. Vui lòng thử lại.");
            } catch (CourseException ex) {
                if (ex.getCode() != CourseErrorCode.AI_UPSTREAM_ERROR) {
                    throw ex;
                }
                lastError = ex;
            }
        }
        throw lastError;
    }

    private String buildRoadmapOutlineContext(
            Course course,
            List<DocumentChunk> chunks,
            ProgressTracker progress) {
        int totalChars = chunks.stream().mapToInt(c -> c.content().length()).sum();
        if (totalChars <= LONG_DOCUMENT_THRESHOLD_CHARS || chunks.size() <= 1) {
            return formatChunks(course.getGoalNote(), chunks, course.getName());
        }

        String mapSystemPrompt = """
                Bạn là trợ lý học thuật chuyên nghiệp, có nhiệm vụ phân tích và hệ thống hóa chi tiết tài liệu ôn thi đại học bằng tiếng Việt.

                NHIỆM VỤ:
                Đọc kỹ đoạn tài liệu được cung cấp và trích xuất đầy đủ, chính xác mọi kiến thức quan trọng dưới dạng gạch đầu dòng có cấu trúc rõ ràng, đảm bảo không bỏ sót các chi tiết cốt lõi phục vụ cho việc ôn thi.

                CẤU TRÚC TRÍCH XUẤT:
                1. Chủ đề chính: Nêu rõ tên chương/mục hoặc nội dung bao quát của đoạn tài liệu.
                2. Khái niệm & Lý thuyết cốt lõi: Trình bày đầy đủ các định nghĩa, bản chất, đặc điểm, cơ chế hoạt động hoặc phân loại xuất hiện trong bài (giải thích rõ ràng, không chỉ liệt kê tên gọi).
                3. Công thức, Định lý & Quy tắc (nếu có): Giữ nguyên chính xác công thức, định lý, điều kiện áp dụng và ý nghĩa của từng tham số/biến số.
                4. Phương pháp & Ví dụ minh họa (nếu có): Tóm lược các bước giải bài, thuật toán, quy trình thực hiện hoặc ví dụ tiêu biểu để dễ hình dung.
                5. Trọng tâm ôn thi & Lưu ý dễ nhầm lẫn: Chỉ ra các điểm dễ ra câu hỏi trắc nghiệm/tự luận, sự so sánh/khác biệt giữa các khái niệm, các trường hợp ngoại lệ hoặc lỗi sai sinh viên thường gặp.

                QUY TẮC:
                - Bám sát tuyệt đối nội dung đoạn tài liệu gốc; không suy diễn hay thêm kiến thức bên ngoài.
                - Độ dài linh hoạt theo mật độ kiến thức của đoạn văn (không cắt xén thông tin quan trọng để ép ngắn).
                - Dùng tiếng Việt học thuật chuẩn xác; giữ nguyên thuật ngữ tiếng Anh chuyên ngành trong ngoặc đơn nếu có trong tài liệu gốc.
                - Trình bày bằng các gạch đầu dòng phân cấp rõ ràng, mạch lạc.
                """;

        int totalChunks = chunks.size();
        progress.emit(8, "summarizing",
                String.format("Tài liệu dài — đang tóm tắt %d phần nội dung…", totalChunks), 0, totalChunks);

        List<Integer> indices = new ArrayList<>(totalChunks);
        for (int i = 0; i < totalChunks; i++) {
            indices.add(i);
        }

        AtomicInteger completedChunks = new AtomicInteger(0);
        List<String> digests = runInParallel(indices, idx -> {
            DocumentChunk chunk = chunks.get(idx);
            String chunkPrompt = String.format(
                    "Môn học: %s%nNguồn: %s (Phần %d/%d)%n%nNội dung:%n%s",
                    course.getName(), chunk.sourceName(), idx + 1, totalChunks, chunk.content());
            String digest = openAiClient.generateText(
                    mapSystemPrompt,
                    List.of(Map.of("role", "user", "content", chunkPrompt)));
            int done = completedChunks.incrementAndGet();
            int pct = 8 + (int) Math.round(17.0 * done / Math.max(1, totalChunks));
            progress.emit(
                    Math.min(25, pct),
                    "summarizing",
                    String.format("Đã phân tích phần tài liệu %d/%d", done, totalChunks),
                    done,
                    totalChunks);
            return digest;
        });

        StringBuilder condensed = new StringBuilder();
        if (course.getGoalNote() != null && !course.getGoalNote().isBlank()) {
            condensed.append("Mục tiêu: ").append(course.getGoalNote()).append("\n\n");
        }
        condensed.append("Bản tóm tắt theo từng phần tài liệu:\n");
        for (int i = 0; i < totalChunks; i++) {
            condensed.append("--- ").append(chunks.get(i).sourceName())
                    .append(" [Phần ").append(i + 1).append("] ---\n")
                    .append(digests.get(i).trim()).append("\n\n");
        }
        return condensed.toString();
    }

    private StageLesson generateLessonDetailWithRetry(
            Course course,
            List<DocumentChunk> allChunks,
            LessonGenerationTask task) {
        StageOutlinePlan stage = task.stagePlan();
        LessonOutlinePlan lesson = task.lessonPlan();

        String query = stage.title() + " " + lesson.title() + " " + lesson.objective() + " "
                + String.join(" ", lesson.focusKeywords()) + " " + String.join(" ", stage.focusKeywords());
        List<DocumentChunk> relevantChunks = documentChunker.selectRelevantChunks(
                allChunks, query, LESSON_DETAIL_CONTEXT_CHARS);
        String lessonMaterialContext = formatChunks(course.getGoalNote(), relevantChunks, course.getName());

        String detailSystemPrompt = """
                Bạn là giảng viên đại học biên soạn bài giảng ôn thi CHUYÊN SÂU và ĐẦY ĐỦ cho StudyLens.
                Hãy trả về JSON đúng schema tiếng Việt cho DUY NHẤT bài học được yêu cầu, bám sát học liệu cung cấp.

                YÊU CẦU ĐỘ SÂU BẮT BUỘC:
                1. sections (3 đến 4 mục lớn theo mạch từ bản chất -> cơ chế -> vận dụng):
                   - heading: tiêu đề đánh số rõ ràng ("1. ...", "2. ...").
                   - paragraphs: 3 đến 5 đoạn văn giải thích ĐẦY ĐỦ bản chất, cơ chế hoạt động, lý do thiết kế và điều kiện áp dụng. Viết sâu như giáo trình/bài giảng đại học, tuyệt đối KHÔNG tóm tắt sơ sài 1-2 câu. Có thể dùng `inline code`, **chữ đậm** và khối code ```lang ... ``` khi phù hợp với môn CNTT/Toán/Kỹ thuật.
                   - takeaways: 3 đến 4 ý chốt ngắn gọn, sắc bén để ôn nhanh trước giờ thi.
                   - subsections: 2 đến 4 ý triển khai phụ / phân loại chi tiết theo mẫu "Tên ý nhỏ: giải thích đầy đủ vai trò hoặc cách hoạt động" (không chỉ liệt kê tên suông).
                   - examples: 1 đến 3 ví dụ thực tế cụ thể (với môn CNTT kèm đoạn code ngắn chuẩn cú pháp; với môn Kinh tế/Toán/Luật nêu tình huống và các bước phân tích cụ thể).
                   - references: tên tài liệu hoặc chương/mục nguồn liên quan trong học liệu.
                2. concepts (3 đến 5 khái niệm / công thức / quy tắc cốt lõi của bài):
                   - Đầy đủ term, formulaOrRule (định nghĩa chuẩn hoặc công thức/cú pháp), example minh họa rõ ràng, relatedConcepts (1-3 khái niệm liên quan), difficulty ("basic" hoặc "advanced"), commonMistakes (1-2 hiểu nhầm phổ biến).
                3. examTraps (2 đến 4 bẫy đề thi thực tế):
                   - Đầy đủ trap (tình huống dễ mất điểm), howToAvoid (cách phân tích đúng), relatedTopics, preventionTips (1-2 mẹo kiểm tra nhanh), relatedSectionId (tên mục liên quan trong bài hoặc "").
                """;

        String detailUserPrompt = String.format(
                "Môn học: %s%nChặng học: %s — %s%nBài học cần biên soạn: %s%nMục tiêu bài học: %s%nTừ khóa trọng tâm: %s%n%nĐoạn tài liệu liên quan:%n%s",
                course.getName(),
                stage.title(),
                stage.summary(),
                lesson.title(),
                lesson.objective(),
                String.join(", ", lesson.focusKeywords()),
                lessonMaterialContext);

        CourseException lastError = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                String rawDetailJson = openAiClient.generateStructuredJson(
                        detailSystemPrompt,
                        detailUserPrompt,
                        "StudyLessonDetail",
                        lessonDetailSchema());
                JsonNode detailRoot = parseJson(rawDetailJson);
                StageLesson mapped = mapSingleLesson(lesson.title(), lesson.estimatedMinutes(), detailRoot);
                if (!mapped.getSections().isEmpty()) {
                    return mapped;
                }
                lastError = new CourseException(
                        CourseErrorCode.AI_UPSTREAM_ERROR,
                        HttpStatus.BAD_GATEWAY,
                        "AI chưa sinh được nội dung chi tiết cho bài \"" + lesson.title() + "\". Vui lòng thử lại.");
            } catch (CourseException ex) {
                if (ex.getCode() != CourseErrorCode.AI_UPSTREAM_ERROR) {
                    throw ex;
                }
                lastError = ex;
            }
        }
        throw lastError;
    }

    private <T, R> List<R> runInParallel(List<T> items, Function<T, R> worker) {
        if (items.isEmpty()) {
            return List.of();
        }
        if (items.size() == 1) {
            return List.of(worker.apply(items.get(0)));
        }

        int poolSize = Math.min(MAX_PARALLEL_AI_CALLS, items.size());
        ExecutorService executor = Executors.newFixedThreadPool(poolSize);
        List<Future<R>> futures = new ArrayList<>(items.size());
        try {
            for (T item : items) {
                futures.add(executor.submit(() -> worker.apply(item)));
            }
            List<R> results = new ArrayList<>(items.size());
            for (Future<R> future : futures) {
                results.add(future.get());
            }
            return results;
        } catch (ExecutionException ex) {
            for (Future<R> f : futures) {
                f.cancel(true);
            }
            Throwable cause = ex.getCause();
            if (cause instanceof CourseException ce) {
                throw ce;
            }
            if (cause instanceof RuntimeException re) {
                throw re;
            }
            throw new CourseException(
                    CourseErrorCode.AI_UPSTREAM_ERROR,
                    HttpStatus.BAD_GATEWAY,
                    "Không thể hoàn tất quá trình sinh nội dung AI. Vui lòng thử lại.");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            for (Future<R> f : futures) {
                f.cancel(true);
            }
            throw new CourseException(
                    CourseErrorCode.AI_UPSTREAM_ERROR,
                    HttpStatus.BAD_GATEWAY,
                    "Quá trình sinh nội dung AI bị gián đoạn. Vui lòng thử lại.");
        } finally {
            executor.shutdownNow();
        }
    }

    private List<StageOutlinePlan> parseStageOutlinePlans(JsonNode stagesNode) {
        List<StageOutlinePlan> plans = new ArrayList<>();
        int stageLimit = Math.min(stagesNode.size(), MAX_ROADMAP_STAGES);
        for (int i = 0; i < stageLimit; i++) {
            JsonNode stgNode = stagesNode.get(i);
            String stageTitle = stripLeadingPrefix(stgNode.path("title").asText(""), STAGE_PREFIX_PATTERN);
            String stageSummary = stgNode.path("summary").asText("");
            int stageMinutes = stgNode.path("estimatedMinutes").asInt(45);
            List<String> keyPoints = readStringList(stgNode.path("keyPoints"));
            List<String> focusKeywords = readStringList(stgNode.path("focusKeywords"));

            List<LessonOutlinePlan> lessons = new ArrayList<>();
            JsonNode lessonsNode = stgNode.path("lessons");
            if (lessonsNode != null && lessonsNode.isArray()) {
                int lessonLimit = Math.min(lessonsNode.size(), MAX_LESSONS_PER_STAGE);
                for (int j = 0; j < lessonLimit; j++) {
                    JsonNode lNode = lessonsNode.get(j);
                    String lTitle = stripLeadingPrefix(lNode.path("title").asText(""), LESSON_PREFIX_PATTERN);
                    if (lTitle.isBlank()) continue;
                    String objective = lNode.path("objective").asText(stageSummary);
                    int lMinutes = lNode.path("estimatedMinutes").asInt(25);
                    List<String> lKeywords = readStringList(lNode.path("focusKeywords"));
                    lessons.add(new LessonOutlinePlan(
                            lTitle,
                            objective,
                            lMinutes,
                            lKeywords.isEmpty() ? focusKeywords : lKeywords));
                }
            }
            if (lessons.isEmpty()) {
                lessons.add(new LessonOutlinePlan(
                        stageTitle.isBlank() ? "Kiến thức trọng tâm" : stageTitle,
                        stageSummary,
                        Math.max(20, stageMinutes),
                        focusKeywords));
            }
            plans.add(new StageOutlinePlan(stageTitle, stageSummary, stageMinutes, keyPoints, focusKeywords, lessons));
        }
        return plans;
    }

    private static String stripLeadingPrefix(String raw, Pattern pattern) {
        if (raw == null) return "";
        String trimmed = raw.trim();
        String stripped = pattern.matcher(trimmed).replaceFirst("").trim();
        return stripped.isEmpty() ? trimmed : stripped;
    }

    private String buildFocusedMaterialContext(Course course, String query, int maxChars) {
        List<DocumentChunk> chunks = documentChunker.chunkDocuments(course.getSyllabusText(), activeDocuments(course));
        List<DocumentChunk> selected = documentChunker.selectRelevantChunks(chunks, query, maxChars);
        return formatChunks(course.getGoalNote(), selected, course.getName());
    }

    private static String formatChunks(String goalNote, List<DocumentChunk> chunks, String courseName) {
        StringBuilder sb = new StringBuilder();
        if (goalNote != null && !goalNote.isBlank()) {
            sb.append("Mục tiêu: ").append(goalNote).append("\n\n");
        }
        if (chunks != null && !chunks.isEmpty()) {
            sb.append("Tài liệu liên quan:\n");
            for (DocumentChunk chunk : chunks) {
                sb.append("--- ").append(chunk.sourceName()).append(" ---\n")
                        .append(chunk.content()).append("\n\n");
            }
        } else {
            sb.append("Chưa có tài liệu tải lên; hãy xây dựng nội dung chuẩn học thuật cho môn ")
                    .append(courseName)
                    .append(".");
        }
        return sb.toString();
    }

    private static List<String> resolveCitedDocuments(
            List<DocumentChunk> selectedChunks,
            List<CourseDocumentMeta> activeDocs) {
        Set<String> activeDocNames = activeDocs.stream()
                .map(CourseDocumentMeta::getName)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Set<String> matched = new LinkedHashSet<>();
        for (DocumentChunk chunk : selectedChunks) {
            if (activeDocNames.contains(chunk.sourceName())) {
                matched.add(chunk.sourceName());
            }
        }
        return matched.isEmpty() ? new ArrayList<>(activeDocNames) : new ArrayList<>(matched);
    }

    private static List<CourseDocumentMeta> activeDocuments(Course course) {
        if (course.getDocuments() == null)
            return List.of();
        return course.getDocuments().stream()
                .filter(d -> d.getDeletedAt() == null)
                .toList();
    }

    private static String stageSummaryFor(Course course, String stageId) {
        if (stageId == null || course.getStages() == null)
            return "";
        for (StudyStage stage : course.getStages()) {
            if (stage.getDeletedAt() == null && stageId.equals(stage.getId())) {
                return stage.getSummary() != null ? stage.getSummary() : "";
            }
        }
        return "";
    }

    private static String buildFocusContext(Course course, String stageId, String lessonId) {
        if (stageId == null || course.getStages() == null)
            return "";
        for (StudyStage stage : course.getStages()) {
            if (stage.getDeletedAt() == null && stageId.equals(stage.getId())) {
                StringBuilder sb = new StringBuilder("Chặng đang học: ").append(stage.getTitle()).append("\n");
                if (lessonId != null && stage.getLessons() != null) {
                    stage.getLessons().stream()
                            .filter(l -> lessonId.equals(l.getId()))
                            .findFirst()
                            .ifPresent(l -> sb.append("Bài học đang đọc: ").append(l.getTitle()).append("\n"));
                }
                return sb.toString();
            }
        }
        return "";
    }

    private static StageLesson mapSingleLesson(String title, int estimatedMinutes, JsonNode lNode) {
        List<StageLesson.LessonSection> sections = new ArrayList<>();
        if (lNode != null && lNode.path("sections").isArray()) {
            for (JsonNode secNode : lNode.path("sections")) {
                sections.add(new StageLesson.LessonSection(
                        CourseService.newId("sec"),
                        secNode.path("heading").asText(""),
                        readStringList(secNode.path("paragraphs")),
                        readStringList(secNode.path("takeaways")),
                        readStringList(secNode.path("subsections")),
                        readStringList(secNode.path("examples")),
                        readStringList(secNode.path("references"))));
            }
        }

        List<StageLesson.LessonConcept> concepts = new ArrayList<>();
        if (lNode != null && lNode.path("concepts").isArray()) {
            for (JsonNode cNode : lNode.path("concepts")) {
                concepts.add(new StageLesson.LessonConcept(
                        CourseService.newId("con"),
                        cNode.path("term").asText(""),
                        cNode.path("formulaOrRule").asText(""),
                        cNode.path("example").asText(""),
                        readStringList(cNode.path("relatedConcepts")),
                        cNode.path("difficulty").asText(""),
                        readStringList(cNode.path("commonMistakes"))));
            }
        }

        List<StageLesson.LessonExamTrap> traps = new ArrayList<>();
        if (lNode != null && lNode.path("examTraps").isArray()) {
            for (JsonNode tNode : lNode.path("examTraps")) {
                traps.add(new StageLesson.LessonExamTrap(
                        CourseService.newId("trap"),
                        tNode.path("trap").asText(""),
                        tNode.path("howToAvoid").asText(""),
                        readStringList(tNode.path("relatedTopics")),
                        readStringList(tNode.path("preventionTips")),
                        tNode.path("relatedSectionId").asText("")));
            }
        }

        return new StageLesson(
                CourseService.newId("les"),
                title,
                estimatedMinutes,
                LessonMastery.UNRATED,
                sections,
                concepts,
                traps);
    }

    private JsonNode parseJson(String rawJson) {
        try {
            return objectMapper.readTree(rawJson);
        } catch (JsonProcessingException strictEx) {
            try {
                return lenientObjectMapper.readTree(rawJson);
            } catch (JsonProcessingException lenientEx) {
                String preview = rawJson == null ? "null"
                        : rawJson.substring(0, Math.min(200, rawJson.length())).replace('\n', ' ');
                log.warn("Failed to parse AI JSON response: {} | preview={}", lenientEx.getOriginalMessage(), preview);
                throw new CourseException(
                        CourseErrorCode.AI_UPSTREAM_ERROR,
                        HttpStatus.BAD_GATEWAY,
                        "Dữ liệu AI trả về không đúng định dạng JSON mong đợi.");
            }
        }
    }

    private static final class ProgressTracker {
        private final Consumer<RoadmapProgressEvent> listener;
        private final AtomicInteger maxPercent = new AtomicInteger(0);

        ProgressTracker(Consumer<RoadmapProgressEvent> listener) {
            this.listener = listener;
        }

        synchronized void emit(int percent, String phase, String message, int completedSteps, int totalSteps) {
            if (listener == null) return;
            int clamped = Math.max(0, Math.min(100, percent));
            int monotonic = Math.max(maxPercent.get(), clamped);
            maxPercent.set(monotonic);
            listener.accept(new RoadmapProgressEvent(monotonic, phase, message, completedSteps, totalSteps));
        }
    }

    private static List<String> readStringList(JsonNode arrayNode) {
        List<String> list = new ArrayList<>();
        if (arrayNode != null && arrayNode.isArray()) {
            for (JsonNode item : arrayNode) {
                if (item.isTextual())
                    list.add(item.asText());
            }
        }
        return list;
    }

    private record LessonOutlinePlan(
            String title,
            String objective,
            int estimatedMinutes,
            List<String> focusKeywords) {}

    private record StageOutlinePlan(
            String title,
            String summary,
            int estimatedMinutes,
            List<String> keyPoints,
            List<String> focusKeywords,
            List<LessonOutlinePlan> lessons) {}

    private record LessonGenerationTask(
            int stageIndex,
            StageOutlinePlan stagePlan,
            LessonOutlinePlan lessonPlan) {}

    // --- OpenAI Strict JSON Schemas (additionalProperties: false, all properties required) ---

    private static Map<String, Object> strType() {
        return Map.of("type", "string");
    }

    private static Map<String, Object> intType() {
        return Map.of("type", "integer");
    }

    private static Map<String, Object> boolType() {
        return Map.of("type", "boolean");
    }

    private static Map<String, Object> arrayOf(Map<String, Object> items) {
        return Map.of("type", "array", "items", items);
    }

    private static Map<String, Object> strictObject(Map<String, Object> properties) {
        Map<String, Object> obj = new LinkedHashMap<>();
        obj.put("type", "object");
        obj.put("properties", properties);
        obj.put("required", new ArrayList<>(properties.keySet()));
        obj.put("additionalProperties", false);
        return obj;
    }

    private static Map<String, Object> roadmapOutlineSchema() {
        Map<String, Object> lessonOutlineSchema = strictObject(Map.of(
                "title", strType(),
                "objective", strType(),
                "estimatedMinutes", intType(),
                "focusKeywords", arrayOf(strType())));
        Map<String, Object> stageOutlineSchema = strictObject(Map.of(
                "title", strType(),
                "summary", strType(),
                "estimatedMinutes", intType(),
                "keyPoints", arrayOf(strType()),
                "focusKeywords", arrayOf(strType()),
                "lessons", arrayOf(lessonOutlineSchema)));
        return strictObject(Map.of(
                "summary", strType(),
                "stages", arrayOf(stageOutlineSchema)));
    }

    private static Map<String, Object> lessonDetailSchema() {
        Map<String, Object> sectionSchema = strictObject(Map.of(
                "heading", strType(),
                "paragraphs", arrayOf(strType()),
                "takeaways", arrayOf(strType()),
                "subsections", arrayOf(strType()),
                "examples", arrayOf(strType()),
                "references", arrayOf(strType())));
        Map<String, Object> conceptSchema = strictObject(Map.of(
                "term", strType(),
                "formulaOrRule", strType(),
                "example", strType(),
                "relatedConcepts", arrayOf(strType()),
                "difficulty", strType(),
                "commonMistakes", arrayOf(strType())));
        Map<String, Object> trapSchema = strictObject(Map.of(
                "trap", strType(),
                "howToAvoid", strType(),
                "relatedTopics", arrayOf(strType()),
                "preventionTips", arrayOf(strType()),
                "relatedSectionId", strType()));
        return strictObject(Map.of(
                "sections", arrayOf(sectionSchema),
                "concepts", arrayOf(conceptSchema),
                "examTraps", arrayOf(trapSchema)));
    }

    private static Map<String, Object> quizSchema() {
        Map<String, Object> questionSchema = strictObject(Map.of(
                "prompt", strType(),
                "options", arrayOf(strType()),
                "correctIndex", intType(),
                "explanation", strType()));
        return strictObject(Map.of("questions", arrayOf(questionSchema)));
    }

    private static Map<String, Object> quizWeaknessSchema() {
        Map<String, Object> areaSchema = strictObject(Map.of(
                "topic", strType(),
                "whyMistaken", strType(),
                "studyAction", strType(),
                "questionNumbers", arrayOf(intType()),
                "suggestedStageId", strType(),
                "suggestedLessonId", strType(),
                "suggestedLessonTitle", strType()));
        return strictObject(Map.of(
                "summary", strType(),
                "weakAreas", arrayOf(areaSchema)));
    }

    private static Map<String, Object> essaySetSchema() {
        Map<String, Object> exerciseSchema = strictObject(Map.of(
                "topicTitle", strType(),
                "prompt", strType(),
                "structureHint", strType(),
                "rubricPoints", arrayOf(strType())));
        return strictObject(Map.of("exercises", arrayOf(exerciseSchema)));
    }

    private static Map<String, Object> essayEvaluationSchema() {
        return strictObject(Map.of(
                "passed", boolType(),
                "scorePercent", intType(),
                "feedback", strType(),
                "missingPoints", arrayOf(strType()),
                "suggestedImprovements", arrayOf(strType())));
    }
}
