package com.studylens.course.controller;

import com.studylens.common.dto.ApiErrorResponse;
import com.studylens.common.security.AuthPrincipal;
import com.studylens.course.dto.CourseAiDtos.AnalyzeQuizWeaknessRequest;
import com.studylens.course.dto.CourseAiDtos.AskTutorRequest;
import com.studylens.course.dto.CourseAiDtos.AskTutorResponse;
import com.studylens.course.dto.CourseAiDtos.EvaluateEssayRequest;
import com.studylens.course.dto.CourseAiDtos.EvaluateEssayResponse;
import com.studylens.course.dto.CourseAiDtos.GenerateEssaySetRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateQuizRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateRoadmapRequest;
import com.studylens.course.dto.CourseAiDtos.GenerateRoadmapResponse;
import com.studylens.course.dto.CourseAiDtos.GeneratedEssayExercise;
import com.studylens.course.dto.CourseAiDtos.GeneratedQuizQuestion;
import com.studylens.course.exception.CourseException;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.service.CourseAiService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CompletableFuture;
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

    @PostMapping(value = "/roadmap/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter generateRoadmapStream(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody(required = false) GenerateRoadmapRequest request,
            HttpServletResponse response) {
        response.setHeader("X-Accel-Buffering", "no");
        response.setHeader("Cache-Control", "no-cache");

        SseEmitter emitter = new SseEmitter(300_000L);
        emitter.onTimeout(emitter::complete);
        String userId = principal.id();

        CompletableFuture.runAsync(() -> {
            try {
                GenerateRoadmapResponse result = courseAiService.generateRoadmap(
                        userId,
                        courseId,
                        request,
                        event -> sendSseEvent(emitter, "progress", event));
                sendSseEvent(emitter, "complete", result);
                emitter.complete();
            } catch (CourseException ex) {
                sendSseEvent(
                        emitter,
                        "error",
                        new ApiErrorResponse(ex.getCode().name(), ex.getMessage(), Instant.now(), null));
                emitter.complete();
            } catch (Exception ex) {
                sendSseEvent(
                        emitter,
                        "error",
                        new ApiErrorResponse(
                                "AI_UPSTREAM_ERROR",
                                "Không thể tạo lộ trình bằng AI lúc này. Vui lòng thử lại.",
                                Instant.now(),
                                null));
                emitter.complete();
            }
        });

        return emitter;
    }

    private static void sendSseEvent(SseEmitter emitter, String name, Object data) {
        try {
            emitter.send(SseEmitter.event().name(name).data(data, MediaType.APPLICATION_JSON));
        } catch (IOException | IllegalStateException ex) {
            log.debug("SSE client closed before event '{}': {}", name, ex.getMessage());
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

    @PostMapping("/tutor")
    public ResponseEntity<AskTutorResponse> askTutor(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody AskTutorRequest request) {
        return ResponseEntity.ok(courseAiService.askTutor(principal.id(), courseId, request));
    }
}
