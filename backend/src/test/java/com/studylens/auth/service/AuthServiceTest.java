package com.studylens.auth.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    private static final String TEST_SECRET =
            "dGVzdC1zZWNyZXQta2V5LWZvci1zdHVkeWxlbnMtand0LXNlcnZpY2UtdGVzdHMtMjU2Yml0cw==";

    @Mock
    private UserRepository userRepository;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private PasswordResetTokenRepository passwordResetTokenRepository;

    @Mock
    private GoogleTokenVerifier googleTokenVerifier;

    @Mock
    private PasswordResetSender passwordResetSender;

    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        AppProperties properties = new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Jwt(TEST_SECRET, 900_000L, 604_800_000L),
                new AppProperties.Cookie("studylens_refresh_token", false, "Lax", ""),
                new AppProperties.Google("google-client-id"),
                new AppProperties.PasswordReset(15L),
                new AppProperties.OpenAi("", "https://api.openai.com/v1", "gpt-5.4-mini", 60),
                new AppProperties.Upload(15_728_640L, 60_000));
        passwordEncoder = new BCryptPasswordEncoder(4);
        jwtService = new JwtService(properties);
        authService = new AuthService(
                userRepository,
                refreshTokenRepository,
                passwordResetTokenRepository,
                passwordEncoder,
                jwtService,
                googleTokenVerifier,
                passwordResetSender,
                properties);
    }

    @Test
    void registerCreatesUserWithoutIssuingSession() {
        when(userRepository.existsByEmailAndDeletedAtIsNull("an@studylens.vn")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User saved = inv.getArgument(0);
            saved.setId("u-1");
            return saved;
        });

        AuthUserResponse user = authService.register(new RegisterRequest("  An Nguyen ", "  AN@StudyLens.vn ", "secret1234"));

        assertThat(user.id()).isEqualTo("u-1");
        assertThat(user.email()).isEqualTo("an@studylens.vn");
        assertThat(user.fullName()).isEqualTo("An Nguyen");
        assertThat(user.provider()).isEqualTo(AuthProvider.EMAIL);
        verify(refreshTokenRepository, never()).save(any(RefreshToken.class));
    }

    @Test
    void registerThrowsConflictWhenEmailExists() {
        when(userRepository.existsByEmailAndDeletedAtIsNull("an@studylens.vn")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(new RegisterRequest("An", "an@studylens.vn", "secret1234")))
                .isInstanceOf(AuthException.class)
                .satisfies(ex -> {
                    AuthException authEx = (AuthException) ex;
                    assertThat(authEx.getCode()).isEqualTo(AuthErrorCode.EMAIL_ALREADY_EXISTS);
                    assertThat(authEx.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                });
    }

    @Test
    void loginFailsWithInvalidPassword() {
        User user = new User("An", "an@studylens.vn", passwordEncoder.encode("correct123"), AuthProvider.EMAIL, null);
        user.setId("u-1");
        when(userRepository.findByEmailAndDeletedAtIsNull("an@studylens.vn")).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> authService.login(new LoginRequest("an@studylens.vn", "wrongpass")))
                .isInstanceOf(AuthException.class)
                .satisfies(ex -> {
                    AuthException authEx = (AuthException) ex;
                    assertThat(authEx.getCode()).isEqualTo(AuthErrorCode.INVALID_CREDENTIALS);
                    assertThat(authEx.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED);
                });
    }

    @Test
    void loginWithGoogleCreatesNewUserAndIssuesSession() {
        when(googleTokenVerifier.verify("google-id-token"))
                .thenReturn(new GoogleIdTokenInfo("sub-999", "hoa@gmail.com", "Hoa Tran", true));
        when(userRepository.findByEmailAndDeletedAtIsNull("hoa@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User saved = inv.getArgument(0);
            saved.setId("u-google");
            return saved;
        });

        AuthSessionResult session = authService.loginWithGoogle(new GoogleLoginRequest("google-id-token"));

        assertThat(session.refreshToken()).isNotBlank();
        assertThat(session.response().accessToken()).isNotBlank();
        assertThat(session.response().user().id()).isEqualTo("u-google");
        assertThat(session.response().user().provider()).isEqualTo(AuthProvider.GOOGLE);
        assertThat(session.response().user().email()).isEqualTo("hoa@gmail.com");
    }

    @Test
    void refreshRotatesTokenAndSoftDeletesOldOne() {
        String rawRefresh = "raw-refresh-token";
        RefreshToken existing = new RefreshToken("u-1", TokenHashUtil.sha256Hex(rawRefresh), Instant.now().plusSeconds(3600));
        User user = new User("An", "an@studylens.vn", "hash", AuthProvider.EMAIL, null);
        user.setId("u-1");

        when(refreshTokenRepository.findByTokenHashAndDeletedAtIsNull(TokenHashUtil.sha256Hex(rawRefresh)))
                .thenReturn(Optional.of(existing));
        when(userRepository.findByIdAndDeletedAtIsNull("u-1")).thenReturn(Optional.of(user));

        AuthSessionResult session = authService.refresh(rawRefresh);

        assertThat(existing.isRevoked()).isTrue();
        assertThat(existing.getDeletedAt()).isNotNull();
        assertThat(session.response().accessToken()).isNotBlank();
        assertThat(session.refreshToken()).isNotEqualTo(rawRefresh);
    }

    @Test
    void forgotAndResetPasswordSoftDeletesPreviousTokensAndRevokesSessions() {
        User user = new User("An", "an@studylens.vn", passwordEncoder.encode("oldpass123"), AuthProvider.EMAIL, null);
        user.setId("u-1");
        PasswordResetToken oldToken = new PasswordResetToken("u-1", "old-hash", Instant.now().plusSeconds(300));
        when(userRepository.findByEmailAndDeletedAtIsNull("an@studylens.vn")).thenReturn(Optional.of(user));
        when(passwordResetTokenRepository.findAllByUserIdAndDeletedAtIsNull("u-1")).thenReturn(List.of(oldToken));

        authService.requestPasswordReset(new ForgotPasswordRequest("an@studylens.vn"));

        assertThat(oldToken.getDeletedAt()).isNotNull();
        verify(passwordResetTokenRepository).saveAll(List.of(oldToken));

        ArgumentCaptor<String> rawTokenCaptor = ArgumentCaptor.forClass(String.class);
        verify(passwordResetSender).sendResetToken(eq("an@studylens.vn"), eq("An"), rawTokenCaptor.capture());
        String rawToken = rawTokenCaptor.getValue();

        PasswordResetToken storedReset = new PasswordResetToken(
                "u-1",
                TokenHashUtil.sha256Hex(rawToken),
                Instant.now().plusSeconds(600));
        RefreshToken activeSession = new RefreshToken("u-1", "hash-1", Instant.now().plusSeconds(3600));

        when(passwordResetTokenRepository.findByTokenHashAndDeletedAtIsNull(TokenHashUtil.sha256Hex(rawToken)))
                .thenReturn(Optional.of(storedReset));
        when(userRepository.findByIdAndDeletedAtIsNull("u-1")).thenReturn(Optional.of(user));
        when(refreshTokenRepository.findAllByUserIdAndRevokedFalseAndDeletedAtIsNull("u-1"))
                .thenReturn(List.of(activeSession));

        authService.resetPassword(new ResetPasswordRequest(rawToken, "newpass1234"));

        assertThat(passwordEncoder.matches("newpass1234", user.getPasswordHash())).isTrue();
        assertThat(storedReset.isUsed()).isTrue();
        assertThat(storedReset.getDeletedAt()).isNotNull();
        assertThat(activeSession.isRevoked()).isTrue();
        assertThat(activeSession.getDeletedAt()).isNotNull();
    }
}
