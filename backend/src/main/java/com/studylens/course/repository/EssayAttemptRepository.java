package com.studylens.course.repository;

import com.studylens.course.model.EssayAttempt;
import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface EssayAttemptRepository extends MongoRepository<EssayAttempt, String> {

    Optional<EssayAttempt> findByIdAndUserIdAndCourseIdAndDeletedAtIsNull(
            String id, String userId, String courseId);

    List<EssayAttempt> findAllByUserIdAndCourseIdAndDeletedAtIsNullOrderByCompletedAtDesc(
            String userId, String courseId);

    List<EssayAttempt> findAllByUserIdAndDeletedAtIsNullOrderByCompletedAtDesc(String userId);
}
