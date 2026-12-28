package com.studylens.course.repository;

import com.studylens.course.model.StudyActivityLog;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface StudyActivityRepository extends MongoRepository<StudyActivityLog, String> {

    Optional<StudyActivityLog> findByUserIdAndDeletedAtIsNull(String userId);
}
