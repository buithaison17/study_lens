package com.studylens.common.security;

import com.studylens.common.config.AppProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Optional;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

@Component
public class RefreshTokenCookieHelper {

    private static final String DEFAULT_COOKIE_NAME = "studylens_refresh_token";
    private static final String COOKIE_PATH = "/api/v1/auth";

    private final AppProperties appProperties;

    public RefreshTokenCookieHelper(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    public ResponseCookie buildRefreshCookie(String rawRefreshToken) {
        long maxAgeMs = appProperties.jwt().refreshTokenExpirationMs();
        return baseBuilder(rawRefreshToken)
                .maxAge(Duration.ofMillis(maxAgeMs))
                .build();
    }

    public ResponseCookie buildClearCookie() {
        return baseBuilder("")
                .maxAge(Duration.ZERO)
                .build();
    }

    public Optional<String> extractFromRequest(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        String cookieName = resolveCookieName();
        for (Cookie cookie : cookies) {
            if (cookieName.equals(cookie.getName()) && cookie.getValue() != null && !cookie.getValue().isBlank()) {
                return Optional.of(cookie.getValue().trim());
            }
        }
        return Optional.empty();
    }

    private ResponseCookie.ResponseCookieBuilder baseBuilder(String value) {
        AppProperties.Cookie cfg = appProperties.cookie();
        boolean secure = cfg != null && cfg.secure();
        String sameSite = (cfg != null && cfg.sameSite() != null && !cfg.sameSite().isBlank())
                ? cfg.sameSite()
                : "Lax";

        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(resolveCookieName(), value)
                .httpOnly(true)
                .secure(secure)
                .path(COOKIE_PATH)
                .sameSite(sameSite);

        if (cfg != null && cfg.domain() != null && !cfg.domain().isBlank()) {
            builder.domain(cfg.domain().trim());
        }
        return builder;
    }

    private String resolveCookieName() {
        AppProperties.Cookie cfg = appProperties.cookie();
        if (cfg != null && cfg.name() != null && !cfg.name().isBlank()) {
            return cfg.name().trim();
        }
        return DEFAULT_COOKIE_NAME;
    }
}
