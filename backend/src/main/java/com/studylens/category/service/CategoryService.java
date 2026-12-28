package com.studylens.category.service;

import com.studylens.category.dto.CategoryResponse;
import com.studylens.category.model.Category;
import com.studylens.category.repository.CategoryRepository;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class CategoryService {

    public static final String DEFAULT_SLUG = "khac";
    public static final String DEFAULT_NAME = "Khác";

    private final CategoryRepository categoryRepository;

    public CategoryService(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    public List<CategoryResponse> listAll() {
        return categoryRepository.findAllByDeletedAtIsNullOrderByDisplayOrderAscNameAsc()
                .stream()
                .map(CategoryResponse::from)
                .toList();
    }

    public Category resolveByIdOrDefault(String categoryId) {
        if (categoryId == null || categoryId.isBlank()) {
            return categoryRepository.findBySlugAndDeletedAtIsNull(DEFAULT_SLUG)
                    .orElseGet(() -> {
                        Category fallback = new Category(DEFAULT_SLUG, DEFAULT_NAME, 10);
                        fallback.setId(DEFAULT_SLUG);
                        return fallback;
                    });
        }
        String trimmed = categoryId.trim();
        return categoryRepository.findByIdAndDeletedAtIsNull(trimmed)
                .or(() -> categoryRepository.findBySlugAndDeletedAtIsNull(trimmed))
                .orElseThrow(() -> new CourseException(
                        CourseErrorCode.CATEGORY_NOT_FOUND,
                        HttpStatus.BAD_REQUEST,
                        "Danh mục môn học không tồn tại."));
    }
}
