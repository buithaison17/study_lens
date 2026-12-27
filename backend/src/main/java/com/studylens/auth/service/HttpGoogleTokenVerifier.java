package com.studylens.auth.service;

import com.studylens.auth.exception.AuthErrorCode;
import com.studylens.auth.exception.AuthException;
import com.studylens.common.config.AppProperties;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public class HttpGoogleTokenVerifier implements GoogleTokenVerifier {

    private static final String TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo?id_token={idToken}";

    private final RestClient restClient;
    private final AppProperties appProperties;

    public HttpGoogleTokenVerifier(AppProperties appProperties) {
        this.restClient = RestClient.create();
        this.appProperties = appProperties;
    }

    @Override
    @SuppressWarnings("unchecked")
    public GoogleIdTokenInfo verify(String idToken) {
        String expectedClientId = appProperties.google() != null ? appProperties.google().clientId() : null;
        if (expectedClientId == null || expectedClientId.isBlank()) {
            throw new AuthException(
                    AuthErrorCode.OAUTH_FAILED,
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Đăng nhập Google chưa được cấu hình trên máy chủ (thiếu GOOGLE_CLIENT_ID).");
        }

        try {
            Map<String, Object> payload = restClient.get()
                    .uri(TOKEN_INFO_URL, idToken)
                    .retrieve()
                    .body(Map.class);

            if (payload == null) {
                throw oauthFailed();
            }

            String aud = asString(payload.get("aud"));
            String sub = asString(payload.get("sub"));
            String email = asString(payload.get("email"));
            String name = asString(payload.get("name"));
            boolean emailVerified = "true".equalsIgnoreCase(asString(payload.get("email_verified")));

            if (!expectedClientId.equals(aud) || sub == null || email == null || !emailVerified) {
                throw oauthFailed();
            }

            String resolvedName = (name != null && !name.isBlank())
                    ? name.trim()
                    : email.split("@")[0];

            return new GoogleIdTokenInfo(sub, email.trim().toLowerCase(), resolvedName, true);
        } catch (RestClientException ex) {
            throw oauthFailed();
        }
    }

    private static AuthException oauthFailed() {
        return new AuthException(
                AuthErrorCode.OAUTH_FAILED,
                HttpStatus.UNAUTHORIZED,
                "Không thể xác thực tài khoản Google. Vui lòng thử lại.");
    }

    private static String asString(Object value) {
        return value != null ? String.valueOf(value) : null;
    }
}
