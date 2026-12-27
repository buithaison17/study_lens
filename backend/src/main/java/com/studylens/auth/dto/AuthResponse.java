package com.studylens.auth.dto;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        long expiresIn,
        AuthUserResponse user) {

    public static AuthResponse bearer(
            String accessToken,
            String refreshToken,
            long expiresInSeconds,
            AuthUserResponse user) {
        return new AuthResponse(accessToken, refreshToken, "Bearer", expiresInSeconds, user);
    }
}
