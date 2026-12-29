package com.studylens.course.service;

import com.studylens.category.model.Category;
import com.studylens.category.service.CategoryService;
import com.studylens.course.dto.CourseDtos.AttemptPageResponse;
import com.studylens.course.dto.CourseDtos.CourseResponse;
import com.studylens.course.dto.CourseDtos.CreateCourseRequest;
import com.studylens.course.dto.CourseDtos.PublicCourseResponse;
import com.studylens.course.dto.CourseDtos.RecordEssayAttemptRequest;
import com.studylens.course.dto.CourseDtos.RecordQuizAttemptRequest;
import com.studylens.course.dto.CourseDtos.StudyWorkspaceResponse;
import com.studylens.course.dto.CourseDtos.UpdateCourseRequest;
import com.studylens.course.dto.CourseDtos.UpdateLessonMasteryRequest;
import com.studylens.course.dto.CourseDtos.UpdateStageRequest;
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
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class CourseService {

    private final CourseRepository courseRepository;
    private final StudyActivityRepository activityRepository;
    private final CourseDocumentService documentService;
    private final CategoryService categoryService;
    private final QuizAttemptRepository quizAttemptRepository;
    private final EssayAttemptRepository essayAttemptRepository;

    @Autowired
    public CourseService(
            CourseRepository courseRepository,
            StudyActivityRepository activityRepository,
            CourseDocumentService documentService,
            CategoryService categoryService,
            QuizAttemptRepository quizAttemptRepository,
            EssayAttemptRepository essayAttemptRepository) {
        this.courseRepository = courseRepository;
        this.activityRepository = activityRepository;
        this.documentService = documentService;
        this.categoryService = categoryService;
        this.quizAttemptRepository = quizAttemptRepository;
        this.essayAttemptRepository = essayAttemptRepository;
    }

    public CourseService(
            CourseRepository courseRepository,
            StudyActivityRepository activityRepository,
            CourseDocumentService documentService,
            CategoryService categoryService,
            QuizAttemptRepository quizAttemptRepository) {
        this(courseRepository, activityRepository, documentService, categoryService, quizAttemptRepository, null);
    }

    public CourseService(
            CourseRepository courseRepository,
            StudyActivityRepository activityRepository,
            CourseDocumentService documentService,
            CategoryService categoryService) {
        this(courseRepository, activityRepository, documentService, categoryService, null, null);
    }

    public StudyWorkspaceResponse getWorkspace(String userId) {
        List<Course> courses = courseRepository.findAllByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(userId);
        Map<String, List<CompletedQuizRecord>> attemptsByCourse = new LinkedHashMap<>();
        if (quizAttemptRepository != null) {
            List<QuizAttempt> allAttempts = quizAttemptRepository
                    .findAllByUserIdAndDeletedAtIsNullOrderByCompletedAtDesc(userId);
            if (allAttempts != null) {
                for (QuizAttempt attempt : allAttempts) {
                    attemptsByCourse.computeIfAbsent(attempt.getCourseId(), k -> new ArrayList<>())
                            .add(attempt.toCompletedQuizRecord());
                }
            }
        }
        Map<String, List<CompletedEssayRecord>> essayAttemptsByCourse = new LinkedHashMap<>();
        if (essayAttemptRepository != null) {
            List<EssayAttempt> allEssayAttempts = essayAttemptRepository
                    .findAllByUserIdAndDeletedAtIsNullOrderByCompletedAtDesc(userId);
            if (allEssayAttempts != null) {
                for (EssayAttempt attempt : allEssayAttempts) {
                    essayAttemptsByCourse.computeIfAbsent(attempt.getCourseId(), k -> new ArrayList<>())
                            .add(attempt.toCompletedEssayRecord());
                }
            }
        }
        List<CourseResponse> subjects = courses.stream()
                .map(c -> CourseResponse.from(
                        c,
                        mergeQuizHistory(attemptsByCourse.get(c.getId()), c.getQuizHistory(), null),
                        mergeEssayHistory(essayAttemptsByCourse.get(c.getId()), c.getEssayHistory(), null)))
                .toList();
        List<String> activeDates = activityRepository.findByUserIdAndDeletedAtIsNull(userId)
                .map(StudyActivityLog::getActiveDates)
                .orElse(List.of());
        return new StudyWorkspaceResponse(subjects, activeDates);
    }

    public List<PublicCourseResponse> listPublicCourses(String query, String categoryId) {
        String normalizedQ = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        String normalizedCat = categoryId == null ? "" : categoryId.trim();

        return courseRepository.findAllByIsPublicTrueAndDeletedAtIsNullOrderByLearnersCountDescCreatedAtDesc()
                .stream()
                .filter(c -> normalizedCat.isEmpty()
                        || normalizedCat.equals(c.getCategoryId())
                        || normalizedCat.equalsIgnoreCase(c.getCategoryName()))
                .filter(c -> {
                    if (normalizedQ.isEmpty()) return true;
                    String haystack = (safe(c.getName()) + " " + safe(c.getCategoryName()) + " "
                            + safe(c.getGoalNote()) + " " + safe(c.getAuthorName())).toLowerCase(Locale.ROOT);
                    return haystack.contains(normalizedQ);
                })
                .map(PublicCourseResponse::from)
                .toList();
    }

    public CourseResponse createCourse(String userId, String authorName, CreateCourseRequest request) {
        Category category = categoryService.resolveByIdOrDefault(request.categoryId());

        List<StudyStage> stages = new ArrayList<>();
        if (request.stages() != null && !request.stages().isEmpty()) {
            for (String title : request.stages()) {
                if (title != null && !title.isBlank()) {
                    stages.add(new StudyStage(
                            newId("stg"),
                            title.trim(),
                            false,
                            null,
                            35,
                            List.of(),
                            List.of()));
                }
            }
        }

        Course course = new Course(
                userId,
                request.name().trim(),
                trimOrNull(request.examDate()),
                trimOrNull(request.goalNote()),
                stages);
        course.setCategoryId(category.getId());
        course.setCategoryName(category.getName());
        course.setPublic(Boolean.TRUE.equals(request.isPublic()));
        course.setAuthorName(trimOrNull(authorName));
        course.setLearnersCount(1);

        Course saved = courseRepository.save(course);
        return CourseResponse.from(saved);
    }

    public CourseResponse clonePublicCourse(String userId, String authorName, String publicCourseId) {
        Course source = courseRepository.findByIdAndIsPublicTrueAndDeletedAtIsNull(publicCourseId)
                .orElseThrow(() -> new CourseException(
                        CourseErrorCode.COURSE_NOT_FOUND,
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy khóa học công khai này."));

        List<StudyStage> clonedStages = new ArrayList<>();
        if (source.getStages() != null) {
            for (StudyStage srcStage : source.getStages()) {
                if (srcStage.getDeletedAt() != null) continue;
                List<StudyStage.StageChecklistItem> clonedKeyPoints = srcStage.getKeyPoints() == null
                        ? List.of()
                        : srcStage.getKeyPoints().stream()
                                .map(kp -> new StudyStage.StageChecklistItem(newId("kp"), kp.getText(), false))
                                .toList();
                List<StageLesson> clonedLessons = srcStage.getLessons() == null
                        ? List.of()
                        : srcStage.getLessons().stream()
                                .map(l -> new StageLesson(
                                        newId("les"),
                                        l.getTitle(),
                                        l.getEstimatedMinutes(),
                                        LessonMastery.UNRATED,
                                        l.getSections(),
                                        l.getConcepts(),
                                        l.getExamTraps(),
                                        l.getObjective(),
                                        l.getFocusKeywords()))
                                .toList();
                clonedStages.add(new StudyStage(
                        newId("stg"),
                        srcStage.getTitle(),
                        false,
                        srcStage.getSummary(),
                        srcStage.getEstimatedMinutes(),
                        clonedKeyPoints,
                        clonedLessons));
            }
        }

        Course copy = new Course(
                userId,
                source.getName(),
                null,
                source.getGoalNote(),
                clonedStages);
        copy.setCategoryId(source.getCategoryId());
        copy.setCategoryName(source.getCategoryName());
        copy.setPublic(false);
        copy.setAuthorName(trimOrNull(authorName));
        copy.setLearnersCount(1);

        Course savedCopy = courseRepository.save(copy);

        source.setLearnersCount(Math.max(1, source.getLearnersCount()) + 1);
        courseRepository.save(source);

        return CourseResponse.from(savedCopy);
    }

    public CourseResponse getCourse(String userId, String courseId) {
        Course course = findOwnedCourse(userId, courseId);
        return toHydratedCourseResponse(userId, course, null);
    }

    public CourseResponse updateCourse(String userId, String courseId, UpdateCourseRequest request) {
        Course course = findOwnedCourse(userId, courseId);
        if (request.name() != null) course.setName(request.name().trim());
        if (request.categoryId() != null) {
            Category category = categoryService.resolveByIdOrDefault(request.categoryId());
            course.setCategoryId(category.getId());
            course.setCategoryName(category.getName());
        }
        if (request.isPublic() != null) course.setPublic(request.isPublic());
        if (request.examDate() != null) course.setExamDate(trimOrNull(request.examDate()));
        if (request.goalNote() != null) course.setGoalNote(trimOrNull(request.goalNote()));
        if (request.syllabusText() != null) course.setSyllabusText(request.syllabusText());
        return CourseResponse.from(courseRepository.save(course));
    }

    public void deleteCourse(String userId, String courseId) {
        Course course = findOwnedCourse(userId, courseId);
        Instant now = Instant.now();
        course.setDeletedAt(now);
        courseRepository.save(course);

        if (quizAttemptRepository != null) {
            List<QuizAttempt> attempts = quizAttemptRepository
                    .findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc(userId, courseId);
            if (attempts != null && !attempts.isEmpty()) {
                for (QuizAttempt attempt : attempts) {
                    attempt.setDeletedAt(now);
                }
                quizAttemptRepository.saveAll(attempts);
            }
        }
        if (essayAttemptRepository != null) {
            List<EssayAttempt> essayAttempts = essayAttemptRepository
                    .findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc(userId, courseId);
            if (essayAttempts != null && !essayAttempts.isEmpty()) {
                for (EssayAttempt attempt : essayAttempts) {
                    attempt.setDeletedAt(now);
                }
                essayAttemptRepository.saveAll(essayAttempts);
            }
        }
    }

    public CourseResponse updateStage(String userId, String courseId, String stageId, UpdateStageRequest request) {
        Course course = findOwnedCourse(userId, courseId);
        StudyStage stage = findStage(course, stageId);

        boolean activityRecorded = false;
        if (request.completed() != null) {
            stage.setCompleted(request.completed());
            stage.setCompletedAt(request.completed() ? Instant.now() : null);
            if (request.completed()) activityRecorded = true;
        }
        if (request.personalNote() != null) {
            stage.setPersonalNote(request.personalNote());
        }
        if (request.toggleChecklistItemId() != null && stage.getKeyPoints() != null) {
            for (StudyStage.StageChecklistItem item : stage.getKeyPoints()) {
                if (request.toggleChecklistItemId().equals(item.getId())) {
                    item.setDone(!item.isDone());
                    if (item.isDone()) activityRecorded = true;
                    break;
                }
            }
        }

        Course saved = courseRepository.save(course);
        if (activityRecorded) recordTodayActivity(userId);
        return CourseResponse.from(saved);
    }

    public CourseResponse addStage(String userId, String courseId, String title) {
        Course course = findOwnedCourse(userId, courseId);
        boolean hasDocuments = course.getDocuments() != null
                && course.getDocuments().stream().anyMatch(d -> d.getDeletedAt() == null);
        boolean hasStages = course.getStages() != null
                && course.getStages().stream().anyMatch(s -> s.getDeletedAt() == null);
        if (!hasDocuments && !hasStages) {
            throw new CourseException(
                    CourseErrorCode.DOCUMENT_NOT_FOUND,
                    HttpStatus.BAD_REQUEST,
                    "Vui lòng tải ít nhất 1 tài liệu lên trước khi thêm lộ trình học.");
        }
        if (course.getStages() == null) course.setStages(new ArrayList<>());
        course.getStages().add(new StudyStage(
                newId("stg"),
                title.trim(),
                false,
                null,
                35,
                List.of(),
                List.of()));
        return CourseResponse.from(courseRepository.save(course));
    }

    public CourseResponse deleteStage(String userId, String courseId, String stageId) {
        Course course = findOwnedCourse(userId, courseId);
        StudyStage stage = findStage(course, stageId);
        stage.setDeletedAt(Instant.now());
        return CourseResponse.from(courseRepository.save(course));
    }

    public List<String> recordFocusActivity(String userId) {
        recordTodayActivity(userId);
        return activityRepository.findByUserIdAndDeletedAtIsNull(userId)
                .map(StudyActivityLog::getActiveDates)
                .orElse(List.of());
    }

    public CourseResponse updateLessonMastery(
            String userId,
            String courseId,
            String stageId,
            String lessonId,
            UpdateLessonMasteryRequest request) {
        Course course = findOwnedCourse(userId, courseId);
        StudyStage stage = findStage(course, stageId);
        StageLesson lesson = stage.getLessons().stream()
                .filter(l -> lessonId.equals(l.getId()))
                .findFirst()
                .orElseThrow(() -> new CourseException(
                        CourseErrorCode.LESSON_NOT_FOUND,
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy bài học trong chặng này."));

        lesson.setMastery(request.mastery());
        Course saved = courseRepository.save(course);
        recordTodayActivity(userId);
        return CourseResponse.from(saved);
    }

    public CourseResponse recordQuizAttempt(String userId, String courseId, RecordQuizAttemptRequest request) {
        Course course = findOwnedCourse(userId, courseId);
        Instant now = Instant.now();

        QuizAttempt target = null;
        String requestedAttemptId = trimOrNull(request.attemptId());
        if (requestedAttemptId != null && quizAttemptRepository != null) {
            QuizAttempt existing = quizAttemptRepository
                    .findByIdAndUserIdAndCourseIdAndDeletedAtIsNull(requestedAttemptId, userId, courseId)
                    .orElse(null);
            if (existing != null && !existing.isSubmitted()) {
                existing.setScore(request.score());
                existing.setTotalQuestions(request.totalQuestions());
                existing.setQuestions(new ArrayList<>(request.questions()));
                existing.setSubmitted(true);
                existing.setCompletedAt(now);
                target = existing;
            }
        }

        if (target == null) {
            target = new QuizAttempt(
                    userId,
                    courseId,
                    trimOrNull(request.stageId()),
                    request.stageTitle().trim(),
                    trimOrNull(request.lessonId()),
                    trimOrNull(request.lessonTitle()),
                    request.difficulty().trim(),
                    request.score(),
                    request.totalQuestions(),
                    now,
                    request.questions());
            target.setSubmitted(true);
        }

        QuizAttempt persisted = target;
        if (quizAttemptRepository != null) {
            QuizAttempt savedAttempt = quizAttemptRepository.save(target);
            if (savedAttempt != null) {
                persisted = savedAttempt;
            }
        }
        if (persisted.getId() == null || persisted.getId().isBlank()) {
            persisted.setId(newId("quiz"));
        }

        course.setQuizSessions(course.getQuizSessions() + 1);
        Course saved = courseRepository.save(course);
        recordTodayActivity(userId);
        return toHydratedCourseResponse(userId, saved, persisted.toCompletedQuizRecord(), null);
    }

    public AttemptPageResponse<CompletedQuizRecord> listQuizAttempts(
            String userId, String courseId, int page, int size) {
        Course course = findOwnedCourse(userId, courseId);
        List<CompletedQuizRecord> all = loadHydratedQuizHistory(userId, course, null);
        return slicePage(all, page, size);
    }

    public AttemptPageResponse<CompletedEssayRecord> listEssayAttempts(
            String userId, String courseId, int page, int size) {
        Course course = findOwnedCourse(userId, courseId);
        List<CompletedEssayRecord> all = loadHydratedEssayHistory(userId, course, null);
        return slicePage(all, page, size);
    }

    private static <T> AttemptPageResponse<T> slicePage(List<T> all, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 50));
        long total = all.size();
        int from = safePage * safeSize;
        if (from >= all.size()) {
            return new AttemptPageResponse<>(List.of(), total, safePage, safeSize, false);
        }
        int to = Math.min(from + safeSize, all.size());
        return new AttemptPageResponse<>(all.subList(from, to), total, safePage, safeSize, to < all.size());
    }

    private CourseResponse toHydratedCourseResponse(
            String userId,
            Course course,
            CompletedQuizRecord justCreatedQuiz) {
        return toHydratedCourseResponse(userId, course, justCreatedQuiz, null);
    }

    private CourseResponse toHydratedCourseResponse(
            String userId,
            Course course,
            CompletedQuizRecord justCreatedQuiz,
            CompletedEssayRecord justCreatedEssay) {
        List<CompletedQuizRecord> quizHistory = loadHydratedQuizHistory(userId, course, justCreatedQuiz);
        List<CompletedEssayRecord> essayHistory = loadHydratedEssayHistory(userId, course, justCreatedEssay);
        return CourseResponse.from(course, quizHistory, essayHistory);
    }

    private List<CompletedQuizRecord> loadHydratedQuizHistory(
            String userId,
            Course course,
            CompletedQuizRecord justCreated) {
        List<CompletedQuizRecord> dbAttempts = List.of();
        if (quizAttemptRepository != null && course.getId() != null) {
            List<QuizAttempt> found = quizAttemptRepository
                    .findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc(userId, course.getId());
            if (found != null) {
                dbAttempts = found.stream().map(QuizAttempt::toCompletedQuizRecord).toList();
            }
        }
        return mergeQuizHistory(dbAttempts, course.getQuizHistory(), justCreated);
    }

    private List<CompletedEssayRecord> loadHydratedEssayHistory(
            String userId,
            Course course,
            CompletedEssayRecord justCreated) {
        List<CompletedEssayRecord> dbAttempts = List.of();
        if (essayAttemptRepository != null && course.getId() != null) {
            List<EssayAttempt> found = essayAttemptRepository
                    .findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc(userId, course.getId());
            if (found != null) {
                dbAttempts = found.stream().map(EssayAttempt::toCompletedEssayRecord).toList();
            }
        }
        return mergeEssayHistory(dbAttempts, course.getEssayHistory(), justCreated);
    }

    private static List<CompletedQuizRecord> mergeQuizHistory(
            List<CompletedQuizRecord> dbAttempts,
            List<CompletedQuizRecord> legacyEmbedded,
            CompletedQuizRecord justCreated) {
        Map<String, CompletedQuizRecord> merged = new LinkedHashMap<>();
        if (dbAttempts != null) {
            for (CompletedQuizRecord rec : dbAttempts) {
                if (rec != null && rec.id() != null) merged.putIfAbsent(rec.id(), rec);
            }
        }
        if (justCreated != null && justCreated.id() != null && !merged.containsKey(justCreated.id())) {
            Map<String, CompletedQuizRecord> withNewFirst = new LinkedHashMap<>();
            withNewFirst.put(justCreated.id(), justCreated);
            withNewFirst.putAll(merged);
            merged = withNewFirst;
        }
        if (legacyEmbedded != null) {
            for (CompletedQuizRecord rec : legacyEmbedded) {
                if (rec != null && rec.id() != null) merged.putIfAbsent(rec.id(), rec);
            }
        }
        return new ArrayList<>(merged.values());
    }

    private static List<CompletedEssayRecord> mergeEssayHistory(
            List<CompletedEssayRecord> dbAttempts,
            List<CompletedEssayRecord> legacyEmbedded,
            CompletedEssayRecord justCreated) {
        Map<String, CompletedEssayRecord> merged = new LinkedHashMap<>();
        if (dbAttempts != null) {
            for (CompletedEssayRecord rec : dbAttempts) {
                if (rec != null && rec.id() != null) merged.putIfAbsent(rec.id(), rec);
            }
        }
        if (justCreated != null && justCreated.id() != null && !merged.containsKey(justCreated.id())) {
            Map<String, CompletedEssayRecord> withNewFirst = new LinkedHashMap<>();
            withNewFirst.put(justCreated.id(), justCreated);
            withNewFirst.putAll(merged);
            merged = withNewFirst;
        }
        if (legacyEmbedded != null) {
            for (CompletedEssayRecord rec : legacyEmbedded) {
                if (rec != null && rec.id() != null) merged.putIfAbsent(rec.id(), rec);
            }
        }
        return new ArrayList<>(merged.values());
    }

    public CourseResponse recordEssayAttempt(String userId, String courseId, RecordEssayAttemptRequest request) {
        Course course = findOwnedCourse(userId, courseId);
        Instant now = Instant.now();

        List<CompletedEssayRecord.CompletedEssayItem> resolvedItems =
                (request.items() != null && !request.items().isEmpty())
                        ? new ArrayList<>(request.items())
                        : List.of(new CompletedEssayRecord.CompletedEssayItem(
                                request.prompt(),
                                "",
                                request.draft() != null ? request.draft() : "",
                                request.rubricPoints() != null ? request.rubricPoints() : List.of(),
                                List.of(),
                                request.passedCount() != null && request.passedCount() > 0,
                                request.aiFeedback() != null ? request.aiFeedback() : ""));

        int total = request.totalQuestions() != null ? request.totalQuestions() : resolvedItems.size();
        int passed = request.passedCount() != null
                ? request.passedCount()
                : (int) resolvedItems.stream().filter(CompletedEssayRecord.CompletedEssayItem::passed).count();

        EssayAttempt target = null;
        String requestedAttemptId = trimOrNull(request.attemptId());
        if (requestedAttemptId != null && essayAttemptRepository != null) {
            EssayAttempt existing = essayAttemptRepository
                    .findByIdAndUserIdAndCourseIdAndDeletedAtIsNull(requestedAttemptId, userId, courseId)
                    .orElse(null);
            if (existing != null && !existing.isSubmitted()) {
                existing.setPassedCount(passed);
                existing.setTotalQuestions(total);
                existing.setItems(new ArrayList<>(resolvedItems));
                existing.setSubmitted(true);
                existing.setCompletedAt(now);
                target = existing;
            }
        }

        if (target == null) {
            target = new EssayAttempt(
                    userId,
                    courseId,
                    trimOrNull(request.stageId()),
                    request.stageTitle().trim(),
                    trimOrNull(request.lessonId()),
                    trimOrNull(request.lessonTitle()),
                    request.style().trim(),
                    passed,
                    total,
                    now,
                    resolvedItems);
            target.setSubmitted(true);
        }

        EssayAttempt persisted = target;
        if (essayAttemptRepository != null) {
            EssayAttempt savedAttempt = essayAttemptRepository.save(target);
            if (savedAttempt != null) {
                persisted = savedAttempt;
            }
        }
        if (persisted.getId() == null || persisted.getId().isBlank()) {
            persisted.setId(newId("essay"));
        }

        course.setEssaySessions(course.getEssaySessions() + 1);
        Course saved = courseRepository.save(course);
        recordTodayActivity(userId);
        return toHydratedCourseResponse(userId, saved, null, persisted.toCompletedEssayRecord());
    }

    public Course findOwnedCourse(String userId, String courseId) {
        return courseRepository.findByIdAndUserIdAndDeletedAtIsNull(courseId, userId)
                .orElseThrow(() -> new CourseException(
                        CourseErrorCode.COURSE_NOT_FOUND,
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy khóa học."));
    }

    public void recordTodayActivity(String userId) {
        String today = LocalDate.now(ZoneOffset.UTC).toString();
        StudyActivityLog log = activityRepository.findByUserIdAndDeletedAtIsNull(userId)
                .orElseGet(() -> new StudyActivityLog(userId, new ArrayList<>()));
        if (!log.getActiveDates().contains(today)) {
            log.getActiveDates().add(today);
            activityRepository.save(log);
        }
    }

    private static StudyStage findStage(Course course, String stageId) {
        if (course.getStages() == null) {
            throw stageNotFound();
        }
        return course.getStages().stream()
                .filter(s -> s.getDeletedAt() == null && stageId.equals(s.getId()))
                .findFirst()
                .orElseThrow(CourseService::stageNotFound);
    }

    private static CourseException stageNotFound() {
        return new CourseException(
                CourseErrorCode.STAGE_NOT_FOUND,
                HttpStatus.NOT_FOUND,
                "Không tìm thấy chặng học trong khóa học này.");
    }

    private static String safe(String v) {
        return v == null ? "" : v;
    }

    private static String trimOrNull(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }

    public static String newId(String prefix) {
        return prefix + "_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }
}
