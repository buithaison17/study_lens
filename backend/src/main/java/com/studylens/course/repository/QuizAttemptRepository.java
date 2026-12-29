package com.studylens.course.repository;

import com.studylens.course.model.QuizAttempt;
import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface QuizAttemptRepository extends MongoRepository<QuizAttempt, String> {

    Optional<QuizAttempt> findByIdAndUserIdAndCourseIdAndDeletedAtIsNull(
            String id, String userId, String courseId);

    List<QuizAttempt> findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc(
            String userId, String courseId);

    List<QuizAttempt> findAllByUserIdAndDeletedAtIsNullOrderByCompletedAtDesc(String userId);
}
