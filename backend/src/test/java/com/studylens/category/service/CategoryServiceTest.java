package com.studylens.category.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.studylens.category.model.Category;
import com.studylens.category.repository.CategoryRepository;
import com.studylens.course.exception.CourseErrorCode;
import com.studylens.course.exception.CourseException;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {

    @Mock
    private CategoryRepository categoryRepository;

    private CategoryService categoryService;

    @BeforeEach
    void setUp() {
        categoryService = new CategoryService(categoryRepository);
    }

    @Test
    void listAllReturnsOrderedActiveCategories() {
        Category c1 = new Category("kinh-te", "Kinh tế", 1);
        c1.setId("cat-1");
        Category c2 = new Category("cntt", "CNTT", 2);
        c2.setId("cat-2");
        when(categoryRepository.findAllByDeletedAtIsNullOrderByDisplayOrderAscNameAsc()).thenReturn(List.of(c1, c2));

        var result = categoryService.listAll();
        assertThat(result).hasSize(2);
        assertThat(result.get(0).name()).isEqualTo("Kinh tế");
    }

    @Test
    void resolveByIdOrDefaultReturnsDefaultWhenBlank() {
        Category khac = new Category("khac", "Khác", 10);
        khac.setId("cat-10");
        when(categoryRepository.findBySlugAndDeletedAtIsNull("khac")).thenReturn(Optional.of(khac));

        Category resolved = categoryService.resolveByIdOrDefault(null);
        assertThat(resolved.getId()).isEqualTo("cat-10");
        assertThat(resolved.getName()).isEqualTo("Khác");
    }

    @Test
    void resolveByIdOrDefaultRejectsUnknownOrDeletedCategory() {
        when(categoryRepository.findByIdAndDeletedAtIsNull("unknown")).thenReturn(Optional.empty());
        when(categoryRepository.findBySlugAndDeletedAtIsNull("unknown")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> categoryService.resolveByIdOrDefault("unknown"))
                .isInstanceOf(CourseException.class)
                .satisfies(ex -> {
                    CourseException ce = (CourseException) ex;
                    assertThat(ce.getCode()).isEqualTo(CourseErrorCode.CATEGORY_NOT_FOUND);
                    assertThat(ce.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                });
    }
}
