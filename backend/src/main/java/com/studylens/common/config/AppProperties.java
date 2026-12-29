package com.studylens.common.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Cors cors,
        Jwt jwt,
        Cookie cookie,
        Google google,
        PasswordReset passwordReset,
        OpenAi openai,
        Upload upload) {

    public record Cors(List<String> allowedOrigins) {}

    public record Jwt(
            String secret,
            long accessTokenExpirationMs,
            long refreshTokenExpirationMs) {}

    public record Cookie(
            String name,
            boolean secure,
            String sameSite,
            String domain) {}

    public record Google(String clientId) {}

    public record PasswordReset(long expirationMinutes) {}

    public record OpenAi(
            String apiKey,
            String baseUrl,
            String model,
            int timeoutSeconds,
            String reasoningEffort) {

        @ConstructorBinding
        public OpenAi {}

        public OpenAi(String apiKey, String baseUrl, String model, int timeoutSeconds) {
            this(apiKey, baseUrl, model, timeoutSeconds, null);
        }
    }

    public record Upload(
            long maxFileSizeBytes,
            int maxExtractedChars) {}
}
