package com.studylens.course.repository;

import com.studylens.course.model.EssayQuestionBankItem;
import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface EssayQuestionBankRepository extends MongoRepository<EssayQuestionBankItem, String> {

    boolean existsByNormalizedPromptAndDeletedAtIsNull(String normalizedPrompt);

    List<EssayQuestionBankItem> findAllByStyleAndDeletedAtIsNullOrderByCreatedAtDesc(String style);
}
