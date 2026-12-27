package com.studylens.auth.service;

import com.studylens.auth.dto.AuthResponse;
import com.studylens.auth.dto.AuthUserResponse;
import com.studylens.auth.dto.ForgotPasswordRequest;
import com.studylens.auth.dto.GoogleLoginRequest;
import com.studylens.auth.dto.LoginRequest;
import com.studylens.auth.dto.RegisterRequest;
import com.studylens.auth.dto.ResetPasswordRequest;
import com.studylens.auth.exception.AuthErrorCode;
import com.studylens.auth.exception.AuthException;
import com.studylens.auth.model.AuthProvider;
import com.studylens.auth.model.PasswordResetToken;
import com.studylens.auth.model.RefreshToken;
import com.studylens.auth.model.User;
import com.studylens.auth.repository.PasswordResetTokenRepository;
import com.studylens.auth.repository.RefreshTokenRepository;
import com.studylens.auth.repository.UserRepository;
import com.studylens.common.config.AppProperties;
import com.studylens.common.security.JwtService;
import com.studylens.common.security.TokenHashUtil;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final PasswordResetSender passwordResetSender;
    private final AppProperties appProperties;

    public AuthService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            GoogleTokenVerifier googleTokenVerifier,
            PasswordResetSender passwordResetSender,
            AppProperties appProperties) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.googleTokenVerifier = googleTokenVerifier;
        this.passwordResetSender = passwordResetSender;
        this.appProperties = appProperties;
    }

    public AuthUserResponse register(RegisterRequest request) {
        String normalizedEmail = normalizeEmail(request.email());

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw emailAlreadyExists();
        }

        User user = new User(
                request.fullName().trim(),
                normalizedEmail,
                passwordEncoder.encode(request.password()),
                AuthProvider.EMAIL,
                null);

        try {
            User saved = userRepository.save(user);
            return AuthUserResponse.from(saved);
        } catch (DuplicateKeyException ex) {
            throw emailAlreadyExists();
        }
    }

    public AuthSessionResult login(LoginRequest request) {
        String normalizedEmail = normalizeEmail(request.email());

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(AuthService::invalidCredentials);

        if (user.getPasswordHash() == null
                || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw invalidCredentials();
        }

        return issueSession(user);
    }

    public AuthSessionResult loginWithGoogle(GoogleLoginRequest request) {
        GoogleIdTokenInfo info = googleTokenVerifier.verify(request.idToken());
        String normalizedEmail = normalizeEmail(info.email());

        User user = userRepository.findByEmail(normalizedEmail)
                .map(existing -> {
                    if (existing.getGoogleSubject() == null) {
                        existing.setGoogleSubject(info.subject());
                        return userRepository.save(existing);
                    }
                    return existing;
                })
                .orElseGet(() -> userRepository.save(new User(
                        info.fullName(),
                        normalizedEmail,
                        null,
                        AuthProvider.GOOGLE,
                        info.subject())));

        return issueSession(user);
    }

    public AuthSessionResult refresh(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw invalidToken();
        }

        String tokenHash = TokenHashUtil.sha256Hex(rawRefreshToken.trim());

        RefreshToken stored = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(AuthService::invalidToken);

        if (stored.isRevoked()) {
            throw invalidToken();
        }

        if (stored.getExpiresAt().isBefore(Instant.now())) {
            stored.setRevoked(true);
            refreshTokenRepository.save(stored);
            throw new AuthException(
                    AuthErrorCode.TOKEN_EXPIRED,
                    HttpStatus.UNAUTHORIZED,
                    "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
        }

        User user = userRepository.findById(stored.getUserId())
                .orElseThrow(AuthService::invalidToken);

        stored.setRevoked(true);
        refreshTokenRepository.save(stored);

        return issueSession(user);
    }

    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        String tokenHash = TokenHashUtil.sha256Hex(rawRefreshToken.trim());
        refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(token -> {
            if (!token.isRevoked()) {
                token.setRevoked(true);
                refreshTokenRepository.save(token);
            }
        });
    }

    public AuthUserResponse getCurrentUser(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(AuthService::invalidToken);
        return AuthUserResponse.from(user);
    }

    public void requestPasswordReset(ForgotPasswordRequest request) {
        String normalizedEmail = normalizeEmail(request.email());

        userRepository.findByEmail(normalizedEmail).ifPresent(user -> {
            passwordResetTokenRepository.deleteAllByUserId(user.getId());

            String rawToken = TokenHashUtil.generateOpaqueToken();
            String tokenHash = TokenHashUtil.sha256Hex(rawToken);
            long ttlMinutes = appProperties.passwordReset() != null
                    ? appProperties.passwordReset().expirationMinutes()
                    : 15L;

            PasswordResetToken resetToken = new PasswordResetToken(
                    user.getId(),
                    tokenHash,
                    Instant.now().plus(ttlMinutes, ChronoUnit.MINUTES));
            passwordResetTokenRepository.save(resetToken);

            passwordResetSender.sendResetToken(user.getEmail(), user.getFullName(), rawToken);
        });
    }

    public void resetPassword(ResetPasswordRequest request) {
        String tokenHash = TokenHashUtil.sha256Hex(request.token());

        PasswordResetToken resetToken = passwordResetTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(AuthService::invalidToken);

        if (resetToken.isUsed() || resetToken.getExpiresAt().isBefore(Instant.now())) {
            throw new AuthException(
                    AuthErrorCode.TOKEN_EXPIRED,
                    HttpStatus.BAD_REQUEST,
                    "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
        }

        User user = userRepository.findById(resetToken.getUserId())
                .orElseThrow(AuthService::invalidToken);

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        resetToken.setUsed(true);
        passwordResetTokenRepository.save(resetToken);

        revokeAllUserRefreshTokens(user.getId());
    }

    private AuthSessionResult issueSession(User user) {
        String accessToken = jwtService.generateAccessToken(user);
        String rawRefreshToken = TokenHashUtil.generateOpaqueToken();
        String refreshTokenHash = TokenHashUtil.sha256Hex(rawRefreshToken);

        Instant expiresAt = Instant.now().plusMillis(appProperties.jwt().refreshTokenExpirationMs());
        refreshTokenRepository.save(new RefreshToken(user.getId(), refreshTokenHash, expiresAt));

        AuthResponse response = AuthResponse.bearer(
                accessToken,
                jwtService.getAccessTokenExpirationSeconds(),
                AuthUserResponse.from(user));
        return new AuthSessionResult(response, rawRefreshToken);
    }

    private void revokeAllUserRefreshTokens(String userId) {
        List<RefreshToken> activeTokens = refreshTokenRepository.findAllByUserIdAndRevokedFalse(userId);
        if (!activeTokens.isEmpty()) {
            activeTokens.forEach(token -> token.setRevoked(true));
            refreshTokenRepository.saveAll(activeTokens);
        }
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static AuthException emailAlreadyExists() {
        return new AuthException(
                AuthErrorCode.EMAIL_ALREADY_EXISTS,
                HttpStatus.CONFLICT,
                "Email này đã được đăng ký tài khoản StudyLens. Hãy đăng nhập hoặc dùng email khác.");
    }

    private static AuthException invalidCredentials() {
        return new AuthException(
                AuthErrorCode.INVALID_CREDENTIALS,
                HttpStatus.UNAUTHORIZED,
                "Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại hoặc đặt lại mật khẩu.");
    }

    private static AuthException invalidToken() {
        return new AuthException(
                AuthErrorCode.INVALID_TOKEN,
                HttpStatus.UNAUTHORIZED,
                "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.");
    }
}
