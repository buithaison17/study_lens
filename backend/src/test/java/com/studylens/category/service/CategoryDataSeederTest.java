package com.studylens.category.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.studylens.category.model.Category;
import com.studylens.category.repository.CategoryRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.DefaultApplicationArguments;

@ExtendWith(MockitoExtension.class)
class CategoryDataSeederTest {

    @Mock
    private CategoryRepository categoryRepository;

    private CategoryDataSeeder seeder;

    @BeforeEach
    void setUp() {
        seeder = new CategoryDataSeeder(categoryRepository);
    }

    @Test
    void seedsAllTenDefaultUniversityCategoriesWhenEmpty() {
        when(categoryRepository.findBySlug(any())).thenReturn(Optional.empty());

        seeder.run(new DefaultApplicationArguments());

        ArgumentCaptor<Category> captor = ArgumentCaptor.forClass(Category.class);
        verify(categoryRepository, times(10)).save(captor.capture());

        List<Category> saved = captor.getAllValues();
        assertThat(saved)
                .extracting(Category::getSlug)
                .containsExactly(
                        "kinh-te",
                        "cntt",
                        "toan-dai-cuong",
                        "phap-luat",
                        "ngoai-ngu",
                        "marketing",
                        "tai-chinh-ke-toan",
                        "ky-thuat",
                        "y-duoc",
                        "khac");
        assertThat(saved)
                .extracting(Category::getName)
                .containsExactly(
                        "Kinh tế",
                        "CNTT",
                        "Toán đại cương",
                        "Pháp luật",
                        "Ngoại ngữ",
                        "Marketing",
                        "Tài chính – Kế toán",
                        "Kỹ thuật",
                        "Y dược",
                        "Khác");
        assertThat(saved)
                .extracting(Category::getDisplayOrder)
                .containsExactly(1, 2, 3, 4, 5, 6, 7, 8, 9, 10);
    }

    @Test
    void skipsExistingCategoriesThatAlreadyMatchOrderAndInsertsMissingOnes() {
        Category existingKinhTe = new Category("kinh-te", "Kinh tế", 1);
        existingKinhTe.setId("cat-1");

        when(categoryRepository.findBySlug(any())).thenReturn(Optional.empty());
        when(categoryRepository.findBySlug("kinh-te")).thenReturn(Optional.of(existingKinhTe));

        seeder.run(new DefaultApplicationArguments());

        ArgumentCaptor<Category> captor = ArgumentCaptor.forClass(Category.class);
        verify(categoryRepository, times(9)).save(captor.capture());
        assertThat(captor.getAllValues())
                .extracting(Category::getSlug)
                .doesNotContain("kinh-te")
                .contains("marketing", "tai-chinh-ke-toan", "ky-thuat", "y-duoc");
    }

    @Test
    void updatesDisplayOrderWhenLegacyKhacHasOldOrder() {
        Category legacyKhac = new Category("khac", "Khác", 6);
        legacyKhac.setId("cat-khac");

        when(categoryRepository.findBySlug(any())).thenAnswer(inv -> {
            String slug = inv.getArgument(0);
            if ("khac".equals(slug)) return Optional.of(legacyKhac);
            return Optional.of(new Category(slug, slug, 1));
        });
        // Ensure all non-khac categories already match their expected name & order
        for (Category seed : CategoryDataSeeder.DEFAULT_CATEGORIES) {
            if (!"khac".equals(seed.getSlug())) {
                Category existing = new Category(seed.getSlug(), seed.getName(), seed.getDisplayOrder());
                existing.setId("id-" + seed.getSlug());
                when(categoryRepository.findBySlug(seed.getSlug())).thenReturn(Optional.of(existing));
            }
        }

        seeder.run(new DefaultApplicationArguments());

        assertThat(legacyKhac.getDisplayOrder()).isEqualTo(10);
        verify(categoryRepository, times(1)).save(legacyKhac);
    }

    @Test
    void doesNothingWhenAllCategoriesAlreadySeededAndUpToDate() {
        for (Category seed : CategoryDataSeeder.DEFAULT_CATEGORIES) {
            Category existing = new Category(seed.getSlug(), seed.getName(), seed.getDisplayOrder());
            existing.setId("id-" + seed.getSlug());
            when(categoryRepository.findBySlug(seed.getSlug())).thenReturn(Optional.of(existing));
        }

        seeder.run(new DefaultApplicationArguments());

        verify(categoryRepository, never()).save(any());
    }
}
