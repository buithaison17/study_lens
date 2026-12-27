package com.studylens.auth.controller;

import com.studylens.auth.dto.AuthResponse;
import com.studylens.auth.dto.AuthUserResponse;
import com.studylens.auth.dto.ForgotPasswordRequest;
import com.studylens.auth.dto.GoogleLoginRequest;
import com.studylens.auth.dto.LoginRequest;
import com.studylens.auth.dto.RegisterRequest;
import com.studylens.auth.dto.ResetPasswordRequest;
import com.studylens.auth.exception.AuthErrorCode;
import com.studylens.auth.exception.AuthException;
import com.studylens.auth.service.AuthService;
import com.studylens.auth.service.AuthSessionResult;
import com.studylens.common.dto.MessageResponse;
import com.studylens.common.security.AuthPrincipal;
import com.studylens.common.security.RefreshTokenCookieHelper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final RefreshTokenCookieHelper cookieHelper;

    public AuthController(AuthService authService, RefreshTokenCookieHelper cookieHelper) {
        this.authService = authService;
        this.cookieHelper = cookieHelper;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthUserResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthUserResponse user = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(user);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthSessionResult session = authService.login(request);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookieHelper.buildRefreshCookie(session.refreshToken()).toString())
                .body(session.response());
    }

    @PostMapping("/google")
    public ResponseEntity<AuthResponse> loginWithGoogle(@Valid @RequestBody GoogleLoginRequest request) {
        AuthSessionResult session = authService.loginWithGoogle(request);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookieHelper.buildRefreshCookie(session.refreshToken()).toString())
                .body(session.response());
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(HttpServletRequest httpRequest) {
        String rawRefreshToken = cookieHelper.extractFromRequest(httpRequest)
                .orElseThrow(() -> new AuthException(
                        AuthErrorCode.INVALID_TOKEN,
                        HttpStatus.UNAUTHORIZED,
                        "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại."));

        AuthSessionResult session = authService.refresh(rawRefreshToken);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookieHelper.buildRefreshCookie(session.refreshToken()).toString())
                .body(session.response());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest httpRequest) {
        cookieHelper.extractFromRequest(httpRequest).ifPresent(authService::logout);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookieHelper.buildClearCookie().toString())
                .build();
    }

    @GetMapping("/me")
    public ResponseEntity<AuthUserResponse> me(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(authService.getCurrentUser(principal.id()));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<MessageResponse> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.requestPasswordReset(request);
        return ResponseEntity.ok(new MessageResponse(
                "Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<MessageResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request);
        return ResponseEntity.ok(new MessageResponse("Đặt lại mật khẩu thành công. Bạn có thể đăng nhập lại ngay."));
    }
}
