package com.studylens.auth.service;

import com.studylens.auth.dto.AuthResponse;

public record AuthSessionResult(
        AuthResponse response,
        String refreshToken) {}
