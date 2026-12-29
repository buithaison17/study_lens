package com.studylens.course.controller;

import com.studylens.common.dto.ApiErrorResponse;
import com.studylens.common.security.AuthPrincipal;
import com.studylens.course.dto.CourseAiDtos.AnalyzeEssayWeaknessRequest;
import com.studylens.course.dto.CourseAiDtos.AnalyzeQuizWeaknessRequest;
import com.studylens.course.dto.CourseAiDtos.AskTutorRequest;
import com.studylens.course.dto.CourseAiDtos.AskTutorResponse;
import com.studylens.course.dto.CourseAiDtos.EvaluateEssayRequest;
import com.studylens.course.dto.CourseAiDtos.EvaluateEssayResponse;
import com.studylens.course.dto.CourseAiDtos.GenerateEssaySetRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateLessonContentRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateQuizRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateRoadmapRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateRoadmapResponse;
import com.studylens.course.dto.CourseAiDtos.GeneratedEssayExercise;
import com.studylens.course.dto.CourseAiDtos.GeneratedQuizQuestion;
import com.studylens.course.dto.CourseDtos.CourseResponse;
import com.studylens.course.exception.CourseException;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.service.CourseAiService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/v1/courses/{courseId}/ai")
public class CourseAiController {

    private static final Logger log = LoggerFactory.getLogger(CourseAiController.class);
    private static final long ROADMAP_SSE_TIMEOUT_MS = 600_000L;
    private static final long SSE_HEARTBEAT_INTERVAL_SECONDS = 10L;

    private static final ScheduledExecutorService HEARTBEAT_SCHEDULER =
            Executors.newSingleThreadScheduledExecutor(runnable -> {
                Thread t = new Thread(runnable, "studylens-sse-heartbeat");
                t.setDaemon(true);
                return t;
            });

    private final CourseAiService courseAiService;

    public CourseAiController(CourseAiService courseAiService) {
        this.courseAiService = courseAiService;
    }

    @PostMapping("/roadmap")
    public ResponseEntity<GenerateRoadmapResponse> generateRoadmap(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody(required = false) GenerateRoadmapRequest request) {
        return ResponseEntity.ok(courseAiService.generateRoadmap(principal.id(), courseId, request));
    }

    @PostMapping("/stages/{stageId}/lessons/{lessonId}/generate")
    public ResponseEntity<CourseResponse> generateLessonContent(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @PathVariable String stageId,
            @PathVariable String lessonId,
            @RequestBody(required = false) GenerateLessonContentRequest request) {
        boolean force = request != null && Boolean.TRUE.equals(request.force());
        return ResponseEntity.ok(
                courseAiService.generateLessonContent(principal.id(), courseId, stageId, lessonId, force));
    }

    @PostMapping(value = "/roadmap/stream", produces = "text/event-stream;charset=UTF-8")
    public SseEmitter generateRoadmapStream(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody(required = false) GenerateRoadmapRequest request,
            HttpServletResponse response) {
        response.setCharacterEncoding("UTF-8");
        response.setHeader("X-Accel-Buffering", "no");
        response.setHeader("Cache-Control", "no-cache");

        SseEmitter emitter = new SseEmitter(ROADMAP_SSE_TIMEOUT_MS);
        SseChannel channel = new SseChannel(emitter);
        channel.startHeartbeat();
        String userId = principal.id();

        CompletableFuture.runAsync(() -> {
            try {
                GenerateRoadmapResponse result = courseAiService.generateRoadmap(
                        userId,
                        courseId,
                        request,
                        event -> channel.sendEvent("progress", event));
                channel.sendEvent("complete", result);
                channel.complete();
            } catch (CourseException ex) {
                log.warn("Roadmap SSE error for course {}: {} - {}", courseId, ex.getCode(), ex.getMessage());
                channel.sendEvent(
                        "error",
                        new ApiErrorResponse(ex.getCode().name(), ex.getMessage(), Instant.now(), null));
                channel.complete();
            } catch (Exception ex) {
                log.error("Unexpected roadmap SSE error for course {}", courseId, ex);
                channel.sendEvent(
                        "error",
                        new ApiErrorResponse(
                                "AI_UPSTREAM_ERROR",
                                "Không thể tạo lộ trình bằng AI lúc này. Vui lòng thử lại.",
                                Instant.now(),
                                null));
                channel.complete();
            } finally {
                channel.stopHeartbeat();
            }
        });

        return emitter;
    }

    private static final class SseChannel {
        private final SseEmitter emitter;
        private final AtomicBoolean closed = new AtomicBoolean(false);
        private ScheduledFuture<?> heartbeatTask;

        SseChannel(SseEmitter emitter) {
            this.emitter = emitter;
            emitter.onCompletion(this::markClosed);
            emitter.onError(ex -> markClosed());
            emitter.onTimeout(() -> {
                sendEvent(
                        "error",
                        new ApiErrorResponse(
                                "AI_UPSTREAM_ERROR",
                                "Quá thời gian chờ AI tạo lộ trình. Vui lòng thử lại.",
                                Instant.now(),
                                null));
                complete();
            });
        }

        void startHeartbeat() {
            sendComment("connected");
            this.heartbeatTask = HEARTBEAT_SCHEDULER.scheduleAtFixedRate(
                    () -> sendComment("keep-alive"),
                    SSE_HEARTBEAT_INTERVAL_SECONDS,
                    SSE_HEARTBEAT_INTERVAL_SECONDS,
                    TimeUnit.SECONDS);
        }

        synchronized void sendComment(String comment) {
            if (closed.get()) return;
            try {
                emitter.send(SseEmitter.event().comment(comment));
            } catch (IOException | IllegalStateException ex) {
                log.debug("SSE client closed during heartbeat '{}': {}", comment, ex.getMessage());
                markClosed();
            }
        }

        synchronized void sendEvent(String name, Object data) {
            if (closed.get()) return;
            try {
                emitter.send(SseEmitter.event().name(name).data(data, MediaType.APPLICATION_JSON));
            } catch (IOException | IllegalStateException ex) {
                log.debug("SSE client closed before event '{}': {}", name, ex.getMessage());
                markClosed();
            }
        }

        synchronized void complete() {
            if (!closed.compareAndSet(false, true)) return;
            stopHeartbeat();
            try {
                emitter.complete();
            } catch (IllegalStateException ex) {
                log.debug("SSE emitter already completed: {}", ex.getMessage());
            }
        }

        void markClosed() {
            closed.set(true);
            stopHeartbeat();
        }

        void stopHeartbeat() {
            ScheduledFuture<?> task = this.heartbeatTask;
            if (task != null) {
                task.cancel(false);
            }
        }
    }

    @PostMapping("/quiz")
    public ResponseEntity<List<GeneratedQuizQuestion>> generateQuiz(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody GenerateQuizRequest request) {
        return ResponseEntity.ok(courseAiService.generateQuiz(principal.id(), courseId, request));
    }

    @PostMapping("/quiz/analyze")
    public ResponseEntity<CompletedQuizRecord.QuizWeaknessAnalysis> analyzeQuizWeaknesses(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody AnalyzeQuizWeaknessRequest request) {
        return ResponseEntity.ok(courseAiService.analyzeQuizWeaknesses(principal.id(), courseId, request));
    }

    @PostMapping("/essays")
    public ResponseEntity<List<GeneratedEssayExercise>> generateEssays(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody GenerateEssaySetRequest request) {
        return ResponseEntity.ok(courseAiService.generateEssaySet(principal.id(), courseId, request));
    }

    @PostMapping("/essays/evaluate")
    public ResponseEntity<EvaluateEssayResponse> evaluateEssay(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody EvaluateEssayRequest request) {
        return ResponseEntity.ok(courseAiService.evaluateEssay(principal.id(), courseId, request));
    }

    @PostMapping("/essays/analyze")
    public ResponseEntity<CompletedQuizRecord.QuizWeaknessAnalysis> analyzeEssayWeaknesses(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody AnalyzeEssayWeaknessRequest request) {
        return ResponseEntity.ok(courseAiService.analyzeEssayWeaknesses(principal.id(), courseId, request));
    }

    @PostMapping("/tutor")
    public ResponseEntity<AskTutorResponse> askTutor(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody AskTutorRequest request) {
        return ResponseEntity.ok(courseAiService.askTutor(principal.id(), courseId, request));
    }
}
