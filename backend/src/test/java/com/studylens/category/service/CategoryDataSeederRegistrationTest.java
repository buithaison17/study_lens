package com.studylens.category.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import com.studylens.category.repository.CategoryRepository;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

class CategoryDataSeederRegistrationTest {

    @Configuration(proxyBeanMethods = false)
    static class DeferredMongoRepositoryAutoConfig {
        @Bean
        CategoryRepository categoryRepository() {
            return mock(CategoryRepository.class);
        }
    }

    @Test
    void seederBeanRegistersEvenWhenRepositoryComesFromAutoConfiguration() {
        new ApplicationContextRunner()
                .withUserConfiguration(CategoryDataSeeder.class)
                .withConfiguration(AutoConfigurations.of(DeferredMongoRepositoryAutoConfig.class))
                .run(context -> {
                    assertThat(context).hasSingleBean(CategoryDataSeeder.class);
                    assertThat(context).hasSingleBean(CategoryRepository.class);
                });
    }
}
