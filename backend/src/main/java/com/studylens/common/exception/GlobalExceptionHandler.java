package com.studylens.common.exception;

import com.studylens.auth.exception.AuthErrorCode;
import com.studylens.auth.exception.AuthException;
import com.studylens.common.dto.ApiErrorResponse;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(AuthException.class)
    public ResponseEntity<ApiErrorResponse> handleAuthException(AuthException ex) {
        ApiErrorResponse body = new ApiErrorResponse(
                ex.getCode().name(),
                ex.getMessage(),
                Instant.now(),
                null);
        return ResponseEntity.status(ex.getStatus()).body(body);
    }

    @ExceptionHandler(CourseException.class)
    public ResponseEntity<ApiErrorResponse> handleCourseException(CourseException ex) {
        ApiErrorResponse body = new ApiErrorResponse(
                ex.getCode().name(),
                ex.getMessage(),
                Instant.now(),
                null);
        return ResponseEntity.status(ex.getStatus()).body(body);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ApiErrorResponse> handleMaxUploadSize(MaxUploadSizeExceededException ex) {
        ApiErrorResponse body = new ApiErrorResponse(
                CourseErrorCode.FILE_TOO_LARGE.name(),
                "Dung lượng tệp vượt quá giới hạn cho phép (tối đa 15MB).",
                Instant.now(),
                null);
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).body(body);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiErrorResponse> handleValidationException(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.putIfAbsent(error.getField(), error.getDefaultMessage());
        }
        ApiErrorResponse body = new ApiErrorResponse(
                AuthErrorCode.VALIDATION_ERROR.name(),
                "Dữ liệu gửi lên chưa hợp lệ. Vui lòng kiểm tra lại các trường thông tin.",
                Instant.now(),
                fieldErrors);
        return ResponseEntity.badRequest().body(body);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiErrorResponse> handleMalformedJson(HttpMessageNotReadableException ex) {
        ApiErrorResponse body = new ApiErrorResponse(
                AuthErrorCode.VALIDATION_ERROR.name(),
                "Nội dung yêu cầu không đúng định dạng JSON.",
                Instant.now(),
                null);
        return ResponseEntity.badRequest().body(body);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleUnexpected(Exception ex) {
        log.error("Unhandled exception in StudyLens backend", ex);
        ApiErrorResponse body = new ApiErrorResponse(
                AuthErrorCode.INTERNAL_ERROR.name(),
                "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.",
                Instant.now(),
                null);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
    }
}
