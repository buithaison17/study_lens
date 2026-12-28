package com.studylens.course.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import com.studylens.course.dto.CourseDtos.CourseResponse;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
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
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class CourseAiService {

    private static final int LONG_DOCUMENT_THRESHOLD_CHARS = 12_000;
    private static final int STAGE_DETAIL_CONTEXT_CHARS = 14_000;
    private static final int QUIZ_ESSAY_CONTEXT_CHARS = 16_000;
    private static final int TUTOR_CONTEXT_CHARS = 14_000;
    private static final int MAX_ROADMAP_STAGES = 5;

    private final CourseService courseService;
    private final CourseRepository courseRepository;
    private final OpenAiClient openAiClient;
    private final ObjectMapper objectMapper;
    private final DocumentChunker documentChunker;

    @Autowired
    public CourseAiService(
            CourseService courseService,
            CourseRepository courseRepository,
            OpenAiClient openAiClient,
            ObjectMapper objectMapper,
            DocumentChunker documentChunker) {
        this.courseService = courseService;
        this.courseRepository = courseRepository;
        this.openAiClient = openAiClient;
        this.objectMapper = objectMapper;
        this.documentChunker = documentChunker;
    }

    public CourseAiService(
            CourseService courseService,
            CourseRepository courseRepository,
            OpenAiClient openAiClient,
            ObjectMapper objectMapper) {
        this(courseService, courseRepository, openAiClient, objectMapper, new DocumentChunker());
    }

    public GenerateRoadmapResponse generateRoadmap(
            String userId,
            String courseId,
            GenerateRoadmapRequest request) {
        Course course = courseService.findOwnedCourse(userId, courseId);

        List<CourseDocumentMeta> activeDocs = activeDocuments(course);
        if (activeDocs.isEmpty()) {
            throw new CourseException(
                    CourseErrorCode.DOCUMENT_NOT_FOUND,
                    HttpStatus.BAD_REQUEST,
                    "Vui lòng tải ít nhất 1 tài liệu lên trước khi tạo lộ trình học.");
        }

        String effectiveSyllabus = (request != null && request.syllabusText() != null && !request.syllabusText().isBlank())
                ? request.syllabusText().trim()
                : course.getSyllabusText();

        List<DocumentChunk> chunks = documentChunker.chunkDocuments(effectiveSyllabus, activeDocs);
        String outlineContext = buildRoadmapOutlineContext(course, chunks);

        String outlineSystemPrompt = """
                Bạn là giảng viên đại học thiết kế khung lộ trình ôn thi chuyên sâu cho StudyLens.
                Hãy trả về JSON đúng schema tiếng Việt, bám sát tài liệu và đề cương sinh viên cung cấp.
                Tạo 3 đến 5 chặng học logic từ nền tảng đến vận dụng; mỗi chặng có tiêu đề, tóm tắt, thời lượng ước tính, 3 đến 5 ý trọng tâm (keyPoints) và 3 đến 5 từ khóa tra cứu (focusKeywords).
                """;
        String outlineUserPrompt = "Môn học: " + course.getName() + "\n\n" + outlineContext;

        String rawOutlineJson = openAiClient.generateStructuredJson(
                outlineSystemPrompt,
                outlineUserPrompt,
                "StudyRoadmapOutline",
                roadmapOutlineSchema());

        JsonNode outlineRoot = parseJson(rawOutlineJson);
        String summary = outlineRoot.path("summary").asText("AI đã tạo lộ trình học chi tiết cho môn " + course.getName() + ".");
        JsonNode stagesNode = outlineRoot.path("stages");
        if (stagesNode == null || !stagesNode.isArray() || stagesNode.isEmpty()) {
            throw new CourseException(
                    CourseErrorCode.AI_UPSTREAM_ERROR,
                    HttpStatus.BAD_GATEWAY,
                    "AI chưa tạo được chặng học hợp lệ từ tài liệu. Vui lòng thử lại.");
        }

        List<StudyStage> generatedStages = new ArrayList<>();
        int stageLimit = Math.min(stagesNode.size(), MAX_ROADMAP_STAGES);
        for (int i = 0; i < stageLimit; i++) {
            JsonNode stgNode = stagesNode.get(i);
            String stageTitle = stgNode.path("title").asText("");
            String stageSummary = stgNode.path("summary").asText("");
            int stageMinutes = stgNode.path("estimatedMinutes").asInt(40);
            List<String> keyPointTexts = readStringList(stgNode.path("keyPoints"));
            List<String> focusKeywords = readStringList(stgNode.path("focusKeywords"));

            String stageQuery = stageTitle + " " + stageSummary + " "
                    + String.join(" ", keyPointTexts) + " " + String.join(" ", focusKeywords);
            List<DocumentChunk> relevantChunks = documentChunker.selectRelevantChunks(
                    chunks, stageQuery, STAGE_DETAIL_CONTEXT_CHARS);

            List<StageLesson> lessons = generateStageLessonsWithRetry(
                    course.getName(),
                    stageTitle,
                    stageSummary,
                    keyPointTexts,
                    formatChunks(course.getGoalNote(), relevantChunks, course.getName()));

            List<StudyStage.StageChecklistItem> keyPoints = new ArrayList<>();
            for (String kp : keyPointTexts) {
                keyPoints.add(new StudyStage.StageChecklistItem(CourseService.newId("kp"), kp, false));
            }

            generatedStages.add(new StudyStage(
                    CourseService.newId("stg"),
                    stageTitle,
                    false,
                    stageSummary,
                    stageMinutes,
                    keyPoints,
                    lessons));
        }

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
        return new GenerateRoadmapResponse(CourseResponse.from(saved), summary);
    }

    public List<GeneratedQuizQuestion> generateQuiz(
            String userId,
            String courseId,
            GenerateQuizRequest request) {
        Course course = courseService.findOwnedCourse(userId, courseId);
        String query = request.stageTitle() + " " + stageSummaryFor(course, request.stageId());
        String materialContext = buildFocusedMaterialContext(course, query, QUIZ_ESSAY_CONTEXT_CHARS);

        String systemPrompt = """
                Bạn là chuyên gia ra đề trắc nghiệm đại học của StudyLens.
                Sinh đúng số lượng câu hỏi trắc nghiệm 4 lựa chọn (options có đúng 4 phần tử), chỉ 1 đáp án đúng (correctIndex từ 0 đến 3) kèm giải thích súc tích bằng tiếng Việt.
                """;
        String userPrompt = String.format(
                "Môn học: %s%nChặng cần kiểm tra: %s%nĐộ khó: %s%nSố câu hỏi: %d%n%nNgữ cảnh tài liệu:%n%s",
                course.getName(),
                request.stageTitle(),
                request.difficulty(),
                request.count(),
                materialContext);

        String rawJson = openAiClient.generateStructuredJson(
                systemPrompt,
                userPrompt,
                "QuizQuestionSet",
                quizSchema());

        JsonNode questionsNode = parseJson(rawJson).path("questions");
        List<GeneratedQuizQuestion> result = new ArrayList<>();
        if (questionsNode.isArray()) {
            for (JsonNode q : questionsNode) {
                List<String> options = readStringList(q.path("options"));
                int correctIdx = Math.max(0, Math.min(q.path("correctIndex").asInt(0), Math.max(0, options.size() - 1)));
                result.add(new GeneratedQuizQuestion(
                        CourseService.newId("q"),
                        q.path("prompt").asText(""),
                        options,
                        correctIdx,
                        q.path("explanation").asText("")));
            }
        }
        return result;
    }

    public List<GeneratedEssayExercise> generateEssaySet(
            String userId,
            String courseId,
            GenerateEssaySetRequest request) {
        Course course = courseService.findOwnedCourse(userId, courseId);
        String query = request.stageTitle() + " " + stageSummaryFor(course, request.stageId());
        String materialContext = buildFocusedMaterialContext(course, query, QUIZ_ESSAY_CONTEXT_CHARS);

        String systemPrompt = """
                Bạn là giảng viên ra đề tự luận đại học của StudyLens.
                Sinh đúng số lượng bài tập tự luận bằng tiếng Việt theo phong cách yêu cầu (analysis: phân tích, compare: so sánh, case: tình huống thực tế).
                Mỗi bài cần đề bài rõ ràng, gợi ý dàn ý 3 phần (structureHint) và 3 đến 5 tiêu chí chấm điểm cụ thể (rubricPoints).
                """;
        String userPrompt = String.format(
                "Môn học: %s%nChặng ôn tập: %s%nPhong cách: %s%nSố bài: %d%n%nNgữ cảnh tài liệu:%n%s",
                course.getName(),
                request.stageTitle(),
                request.style(),
                request.count(),
                materialContext);

        String rawJson = openAiClient.generateStructuredJson(
                systemPrompt,
                userPrompt,
                "EssayExerciseSet",
                essaySetSchema());

        JsonNode itemsNode = parseJson(rawJson).path("exercises");
        List<GeneratedEssayExercise> result = new ArrayList<>();
        if (itemsNode.isArray()) {
            for (JsonNode item : itemsNode) {
                result.add(new GeneratedEssayExercise(
                        CourseService.newId("essay"),
                        item.path("topicTitle").asText(request.stageTitle()),
                        item.path("prompt").asText(""),
                        item.path("structureHint").asText(""),
                        readStringList(item.path("rubricPoints"))));
            }
        }
        return result;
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

    private String buildRoadmapOutlineContext(Course course, List<DocumentChunk> chunks) {
        int totalChars = chunks.stream().mapToInt(c -> c.content().length()).sum();
        if (totalChars <= LONG_DOCUMENT_THRESHOLD_CHARS || chunks.size() <= 1) {
            return formatChunks(course.getGoalNote(), chunks, course.getName());
        }

        String mapSystemPrompt = """
                Bạn là trợ lý học thuật tóm tắt tài liệu ôn thi đại học bằng tiếng Việt.
                Hãy rút gọn đoạn tài liệu sau thành gạch đầu dòng ngắn gọn (tối đa 10 dòng): chủ đề chính, định nghĩa/công thức cốt lõi và điểm hay ra thi.
                """;

        StringBuilder condensed = new StringBuilder();
        if (course.getGoalNote() != null && !course.getGoalNote().isBlank()) {
            condensed.append("Mục tiêu: ").append(course.getGoalNote()).append("\n\n");
        }
        condensed.append("Bản tóm tắt theo từng phần tài liệu:\n");
        for (int i = 0; i < chunks.size(); i++) {
            DocumentChunk chunk = chunks.get(i);
            String chunkPrompt = String.format(
                    "Môn học: %s%nNguồn: %s (Phần %d/%d)%n%nNội dung:%n%s",
                    course.getName(), chunk.sourceName(), i + 1, chunks.size(), chunk.content());
            String digest = openAiClient.generateText(
                    mapSystemPrompt,
                    List.of(Map.of("role", "user", "content", chunkPrompt)));
            condensed.append("--- ").append(chunk.sourceName())
                    .append(" [Phần ").append(i + 1).append("] ---\n")
                    .append(digest.trim()).append("\n\n");
        }
        return condensed.toString();
    }

    private List<StageLesson> generateStageLessonsWithRetry(
            String courseName,
            String stageTitle,
            String stageSummary,
            List<String> keyPoints,
            String stageMaterialContext) {
        String detailSystemPrompt = """
                Bạn là giảng viên đại học biên soạn bài học ôn thi chi tiết cho StudyLens.
                Hãy trả về JSON đúng schema tiếng Việt cho duy nhất chặng học được yêu cầu, gồm 2 đến 3 bài học chi tiết có lý thuyết dễ hiểu, khái niệm/công thức kèm ví dụ và các bẫy hay gặp trong đề thi.
                """;
        String detailUserPrompt = String.format(
                "Môn học: %s%nChặng học: %s%nMô tả chặng: %s%nÝ trọng tâm:%n- %s%n%nĐoạn tài liệu liên quan:%n%s",
                courseName,
                stageTitle,
                stageSummary,
                keyPoints.isEmpty() ? stageTitle : String.join("\n- ", keyPoints),
                stageMaterialContext);

        CourseException lastError = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                String rawDetailJson = openAiClient.generateStructuredJson(
                        detailSystemPrompt,
                        detailUserPrompt,
                        "StudyStageDetail",
                        stageDetailSchema());
                JsonNode detailRoot = parseJson(rawDetailJson);
                List<StageLesson> lessons = mapLessons(detailRoot.path("lessons"));
                if (!lessons.isEmpty()) {
                    return lessons;
                }
                lastError = new CourseException(
                        CourseErrorCode.AI_UPSTREAM_ERROR,
                        HttpStatus.BAD_GATEWAY,
                        "AI chưa sinh được bài học chi tiết cho chặng \"" + stageTitle + "\". Vui lòng thử lại.");
            } catch (CourseException ex) {
                if (ex.getCode() != CourseErrorCode.AI_UPSTREAM_ERROR) {
                    throw ex;
                }
                lastError = ex;
            }
        }
        throw lastError;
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
        if (course.getDocuments() == null) return List.of();
        return course.getDocuments().stream()
                .filter(d -> d.getDeletedAt() == null)
                .toList();
    }

    private static String stageSummaryFor(Course course, String stageId) {
        if (stageId == null || course.getStages() == null) return "";
        for (StudyStage stage : course.getStages()) {
            if (stage.getDeletedAt() == null && stageId.equals(stage.getId())) {
                return stage.getSummary() != null ? stage.getSummary() : "";
            }
        }
        return "";
    }

    private static String buildFocusContext(Course course, String stageId, String lessonId) {
        if (stageId == null || course.getStages() == null) return "";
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

    private static List<StageLesson> mapLessons(JsonNode lessonsNode) {
        List<StageLesson> lessons = new ArrayList<>();
        if (lessonsNode == null || !lessonsNode.isArray()) return lessons;

        for (JsonNode lNode : lessonsNode) {
            List<StageLesson.LessonSection> sections = new ArrayList<>();
            for (JsonNode secNode : lNode.path("sections")) {
                sections.add(new StageLesson.LessonSection(
                        CourseService.newId("sec"),
                        secNode.path("heading").asText(""),
                        readStringList(secNode.path("paragraphs")),
                        readStringList(secNode.path("takeaways"))));
            }

            List<StageLesson.LessonConcept> concepts = new ArrayList<>();
            for (JsonNode cNode : lNode.path("concepts")) {
                concepts.add(new StageLesson.LessonConcept(
                        CourseService.newId("con"),
                        cNode.path("term").asText(""),
                        cNode.path("formulaOrRule").asText(""),
                        cNode.path("example").asText("")));
            }

            List<StageLesson.LessonExamTrap> traps = new ArrayList<>();
            for (JsonNode tNode : lNode.path("examTraps")) {
                traps.add(new StageLesson.LessonExamTrap(
                        CourseService.newId("trap"),
                        tNode.path("trap").asText(""),
                        tNode.path("howToAvoid").asText("")));
            }

            lessons.add(new StageLesson(
                    CourseService.newId("les"),
                    lNode.path("title").asText(""),
                    lNode.path("estimatedMinutes").asInt(20),
                    LessonMastery.UNRATED,
                    sections,
                    concepts,
                    traps));
        }
        return lessons;
    }

    private JsonNode parseJson(String rawJson) {
        try {
            return objectMapper.readTree(rawJson);
        } catch (JsonProcessingException ex) {
            throw new CourseException(
                    CourseErrorCode.AI_UPSTREAM_ERROR,
                    HttpStatus.BAD_GATEWAY,
                    "Dữ liệu AI trả về không đúng định dạng JSON mong đợi.");
        }
    }

    private static List<String> readStringList(JsonNode arrayNode) {
        List<String> list = new ArrayList<>();
        if (arrayNode != null && arrayNode.isArray()) {
            for (JsonNode item : arrayNode) {
                if (item.isTextual()) list.add(item.asText());
            }
        }
        return list;
    }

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
        Map<String, Object> stageOutlineSchema = strictObject(Map.of(
                "title", strType(),
                "summary", strType(),
                "estimatedMinutes", intType(),
                "keyPoints", arrayOf(strType()),
                "focusKeywords", arrayOf(strType())));
        return strictObject(Map.of(
                "summary", strType(),
                "stages", arrayOf(stageOutlineSchema)));
    }

    private static Map<String, Object> stageDetailSchema() {
        Map<String, Object> sectionSchema = strictObject(Map.of(
                "heading", strType(),
                "paragraphs", arrayOf(strType()),
                "takeaways", arrayOf(strType())));
        Map<String, Object> conceptSchema = strictObject(Map.of(
                "term", strType(),
                "formulaOrRule", strType(),
                "example", strType()));
        Map<String, Object> trapSchema = strictObject(Map.of(
                "trap", strType(),
                "howToAvoid", strType()));
        Map<String, Object> lessonSchema = strictObject(Map.of(
                "title", strType(),
                "estimatedMinutes", intType(),
                "sections", arrayOf(sectionSchema),
                "concepts", arrayOf(conceptSchema),
                "examTraps", arrayOf(trapSchema)));
        return strictObject(Map.of("lessons", arrayOf(lessonSchema)));
    }

    private static Map<String, Object> quizSchema() {
        Map<String, Object> questionSchema = strictObject(Map.of(
                "prompt", strType(),
                "options", arrayOf(strType()),
                "correctIndex", intType(),
                "explanation", strType()));
        return strictObject(Map.of("questions", arrayOf(questionSchema)));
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
