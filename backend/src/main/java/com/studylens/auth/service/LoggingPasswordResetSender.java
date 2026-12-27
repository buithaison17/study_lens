package com.studylens.auth.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class LoggingPasswordResetSender implements PasswordResetSender {

    private static final Logger log = LoggerFactory.getLogger(LoggingPasswordResetSender.class);

    @Override
    public void sendResetToken(String email, String fullName, String rawToken) {
        log.info("Password reset requested for email={} (configure SMTP/email provider in production)", email);
        log.debug("Password reset token for {}: {}", email, rawToken);
    }
}
