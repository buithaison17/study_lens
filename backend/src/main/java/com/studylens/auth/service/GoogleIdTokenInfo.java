package com.studylens.auth.service;

public record GoogleIdTokenInfo(
        String subject,
        String email,
        String fullName,
        boolean emailVerified) {}
