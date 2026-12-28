package com.studylens.category.service;

import com.studylens.category.model.Category;
import com.studylens.category.repository.CategoryRepository;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class CategoryDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CategoryDataSeeder.class);

    static final List<Category> DEFAULT_CATEGORIES = List.of(
            new Category("kinh-te", "Kinh tế", 1),
            new Category("cntt", "CNTT", 2),
            new Category("toan-dai-cuong", "Toán đại cương", 3),
            new Category("phap-luat", "Pháp luật", 4),
            new Category("ngoai-ngu", "Ngoại ngữ", 5),
            new Category("marketing", "Marketing", 6),
            new Category("tai-chinh-ke-toan", "Tài chính – Kế toán", 7),
            new Category("ky-thuat", "Kỹ thuật", 8),
            new Category("y-duoc", "Y dược", 9),
            new Category("khac", "Khác", 10));

    private final CategoryRepository categoryRepository;

    public CategoryDataSeeder(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        DEFAULT_CATEGORIES.forEach(this::upsertCategory);
        log.info("Verified {} default categories in MongoDB.", DEFAULT_CATEGORIES.size());
    }

    private void upsertCategory(Category seed) {
        categoryRepository.findBySlug(seed.getSlug())
                .ifPresentOrElse(
                        existing -> syncIfChanged(existing, seed),
                        () -> categoryRepository.save(
                                new Category(seed.getSlug(), seed.getName(), seed.getDisplayOrder())));
    }

    private void syncIfChanged(Category existing, Category seed) {
        if (existing.getDisplayOrder() == seed.getDisplayOrder()
                && seed.getName().equals(existing.getName())) {
            return;
        }
        existing.setName(seed.getName());
        existing.setDisplayOrder(seed.getDisplayOrder());
        categoryRepository.save(existing);
    }
}
