package com.studylens.course.controller;

import com.studylens.common.security.AuthPrincipal;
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
import com.studylens.course.service.CourseAiService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/courses/{courseId}/ai")
public class CourseAiController {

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

    @PostMapping("/quiz")
    public ResponseEntity<List<GeneratedQuizQuestion>> generateQuiz(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody GenerateQuizRequest request) {
        return ResponseEntity.ok(courseAiService.generateQuiz(principal.id(), courseId, request));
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
