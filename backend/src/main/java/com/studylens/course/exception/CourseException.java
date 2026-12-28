package com.studylens.course.exception;

import org.springframework.http.HttpStatus;

public class CourseException extends RuntimeException {

    private final CourseErrorCode code;
    private final HttpStatus status;

    public CourseException(CourseErrorCode code, HttpStatus status, String message) {
        super(message);
        this.code = code;
        this.status = status;
    }

    public CourseErrorCode getCode() {
        return code;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
