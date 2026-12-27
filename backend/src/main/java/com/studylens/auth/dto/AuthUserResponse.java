package com.studylens.auth.dto;

import com.studylens.auth.model.AuthProvider;
import com.studylens.auth.model.User;
import com.studylens.common.security.AuthPrincipal;

public record AuthUserResponse(
        String id,
        String fullName,
        String email,
        AuthProvider provider) {

    public static AuthUserResponse from(User user) {
        return new AuthUserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getProvider());
    }

    public static AuthUserResponse from(AuthPrincipal principal) {
        return new AuthUserResponse(
                principal.id(),
                principal.fullName(),
                principal.email(),
                principal.provider());
    }
}
