package com.studylens.auth.service;

public interface PasswordResetSender {

    void sendResetToken(String email, String fullName, String rawToken);
}
