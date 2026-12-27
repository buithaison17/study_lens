package com.studylens.auth.security;

import com.studylens.auth.model.AuthProvider;

public record AuthPrincipal(
        String id,
        String email,
        String fullName,
        AuthProvider provider) {}
