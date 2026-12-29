package com.studylens.course.controller;

import com.studylens.common.security.AuthPrincipal;
import com.studylens.course.dto.CourseDtos.AddStageRequest;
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
import com.studylens.course.model.CompletedEssayRecord;
import com.studylens.course.model.CompletedQuizRecord;
import com.studylens.course.service.CourseService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/courses")
public class CourseController {

    private final CourseService courseService;

    public CourseController(CourseService courseService) {
        this.courseService = courseService;
    }

    @GetMapping
    public ResponseEntity<StudyWorkspaceResponse> list(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.getWorkspace(principal.id()));
    }

    @GetMapping("/public")
    public ResponseEntity<List<PublicCourseResponse>> listPublic(
            @RequestParam(name = "q", required = false) String query,
            @RequestParam(name = "categoryId", required = false) String categoryId) {
        return ResponseEntity.ok(courseService.listPublicCourses(query, categoryId));
    }

    @PostMapping
    public ResponseEntity<CourseResponse> create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody CreateCourseRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(courseService.createCourse(principal.id(), principal.fullName(), request));
    }

    @PostMapping("/{courseId}/clone")
    public ResponseEntity<CourseResponse> clonePublic(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(courseService.clonePublicCourse(principal.id(), principal.fullName(), courseId));
    }

    @GetMapping("/{courseId}")
    public ResponseEntity<CourseResponse> get(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId) {
        return ResponseEntity.ok(courseService.getCourse(principal.id(), courseId));
    }

    @PatchMapping("/{courseId}")
    public ResponseEntity<CourseResponse> update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody UpdateCourseRequest request) {
        return ResponseEntity.ok(courseService.updateCourse(principal.id(), courseId, request));
    }

    @DeleteMapping("/{courseId}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId) {
        courseService.deleteCourse(principal.id(), courseId);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{courseId}/stages/{stageId}")
    public ResponseEntity<CourseResponse> updateStage(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @PathVariable String stageId,
            @Valid @RequestBody UpdateStageRequest request) {
        return ResponseEntity.ok(courseService.updateStage(principal.id(), courseId, stageId, request));
    }

    @PostMapping("/{courseId}/stages")
    public ResponseEntity<CourseResponse> addStage(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody AddStageRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(courseService.addStage(principal.id(), courseId, request.title()));
    }

    @DeleteMapping("/{courseId}/stages/{stageId}")
    public ResponseEntity<CourseResponse> deleteStage(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @PathVariable String stageId) {
        return ResponseEntity.ok(courseService.deleteStage(principal.id(), courseId, stageId));
    }

    @PostMapping("/activity")
    public ResponseEntity<List<String>> recordActivity(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(courseService.recordFocusActivity(principal.id()));
    }

    @PatchMapping("/{courseId}/stages/{stageId}/lessons/{lessonId}/mastery")
    public ResponseEntity<CourseResponse> updateLessonMastery(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @PathVariable String stageId,
            @PathVariable String lessonId,
            @Valid @RequestBody UpdateLessonMasteryRequest request) {
        return ResponseEntity.ok(
                courseService.updateLessonMastery(principal.id(), courseId, stageId, lessonId, request));
    }

    @GetMapping("/{courseId}/quiz-attempts")
    public ResponseEntity<AttemptPageResponse<CompletedQuizRecord>> listQuizAttempts(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "10") int size) {
        return ResponseEntity.ok(courseService.listQuizAttempts(principal.id(), courseId, page, size));
    }

    @PostMapping("/{courseId}/quiz-attempts")
    public ResponseEntity<CourseResponse> recordQuizAttempt(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody RecordQuizAttemptRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(courseService.recordQuizAttempt(principal.id(), courseId, request));
    }

    @GetMapping("/{courseId}/essay-attempts")
    public ResponseEntity<AttemptPageResponse<CompletedEssayRecord>> listEssayAttempts(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "10") int size) {
        return ResponseEntity.ok(courseService.listEssayAttempts(principal.id(), courseId, page, size));
    }

    @PostMapping("/{courseId}/essay-attempts")
    public ResponseEntity<CourseResponse> recordEssayAttempt(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable String courseId,
            @Valid @RequestBody RecordEssayAttemptRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(courseService.recordEssayAttempt(principal.id(), courseId, request));
    }
}
