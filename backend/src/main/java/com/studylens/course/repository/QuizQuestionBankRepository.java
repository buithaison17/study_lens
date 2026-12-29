package com.studylens.course.repository;

import com.studylens.course.model.QuizQuestionBankItem;
import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface QuizQuestionBankRepository extends MongoRepository<QuizQuestionBankItem, String> {

    List<QuizQuestionBankItem> findAllByDifficultyAndDeletedAtIsNullOrderByCreatedAtDesc(String difficulty);

    boolean existsByNormalizedPromptAndDeletedAtIsNull(String normalizedPrompt);
}
