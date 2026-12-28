package com.studylens.course.repository;

import com.studylens.course.model.Course;
import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface CourseRepository extends MongoRepository<Course, String> {

    List<Course> findAllByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(String userId);

    Optional<Course> findByIdAndUserIdAndDeletedAtIsNull(String id, String userId);

    List<Course> findAllByIsPublicTrueAndDeletedAtIsNullOrderByLearnersCountDescCreatedAtDesc();

    Optional<Course> findByIdAndIsPublicTrueAndDeletedAtIsNull(String id);
}
