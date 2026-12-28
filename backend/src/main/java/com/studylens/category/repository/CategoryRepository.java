package com.studylens.category.repository;

import com.studylens.category.model.Category;
import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface CategoryRepository extends MongoRepository<Category, String> {

    List<Category> findAllByDeletedAtIsNullOrderByDisplayOrderAscNameAsc();

    Optional<Category> findByIdAndDeletedAtIsNull(String id);

    Optional<Category> findBySlugAndDeletedAtIsNull(String slug);

    Optional<Category> findBySlug(String slug);
}
