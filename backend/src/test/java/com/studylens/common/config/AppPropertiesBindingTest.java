package com.studylens.common.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;

class AppPropertiesBindingTest {

    @Test
    void bindsOpenAiPropertiesWithOverloadedRecordConstructor() {
        MapConfigurationPropertySource source = new MapConfigurationPropertySource(Map.of(
                "app.openai.api-key", "sk-test-123",
                "app.openai.base-url", "https://www.freeai.com/api/v1",
                "app.openai.model", "cheaperinference/beam-contributor",
                "app.openai.timeout-seconds", "120",
                "app.openai.reasoning-effort", "none"));

        AppProperties bound = new Binder(source).bind("app", AppProperties.class).get();

        assertThat(bound.openai()).isNotNull();
        assertThat(bound.openai().apiKey()).isEqualTo("sk-test-123");
        assertThat(bound.openai().baseUrl()).isEqualTo("https://www.freeai.com/api/v1");
        assertThat(bound.openai().model()).isEqualTo("cheaperinference/beam-contributor");
        assertThat(bound.openai().timeoutSeconds()).isEqualTo(120);
        assertThat(bound.openai().reasoningEffort()).isEqualTo("none");
    }
}
