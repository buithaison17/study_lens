package com.studylens.common.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Cors cors,
        Jwt jwt,
        Cookie cookie,
        Google google,
        PasswordReset passwordReset) {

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
}
