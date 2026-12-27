package com.studylens.auth.controller;

import com.studylens.auth.dto.AuthResponse;
import com.studylens.auth.dto.AuthUserResponse;
import com.studylens.auth.dto.ForgotPasswordRequest;
import com.studylens.auth.dto.GoogleLoginRequest;
import com.studylens.auth.dto.LoginRequest;
import com.studylens.auth.dto.LogoutRequest;
import com.studylens.common.dto.MessageResponse;
import com.studylens.auth.dto.RefreshTokenRequest;
import com.studylens.auth.dto.RegisterRequest;
import com.studylens.auth.dto.ResetPasswordRequest;
import com.studylens.auth.exception.AuthErrorCode;
import com.studylens.auth.exception.AuthException;
import com.studylens.common.security.AuthPrincipal;
import com.studylens.common.security.RefreshTokenCookieHelper;
import com.studylens.auth.service.AuthService;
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
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.SET_COOKIE, cookieHelper.buildRefreshCookie(response.refreshToken()).toString())
                .body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookieHelper.buildRefreshCookie(response.refreshToken()).toString())
                .body(response);
    }

    @PostMapping("/google")
    public ResponseEntity<AuthResponse> loginWithGoogle(@Valid @RequestBody GoogleLoginRequest request) {
        AuthResponse response = authService.loginWithGoogle(request);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookieHelper.buildRefreshCookie(response.refreshToken()).toString())
                .body(response);
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(
            @RequestBody(required = false) RefreshTokenRequest request,
            HttpServletRequest httpRequest) {
        String rawRefreshToken = resolveRefreshToken(
                request != null ? request.refreshToken() : null,
                httpRequest);
        if (rawRefreshToken == null) {
            throw new AuthException(
                    AuthErrorCode.INVALID_TOKEN,
                    HttpStatus.UNAUTHORIZED,
                    "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.");
        }

        AuthResponse response = authService.refresh(new RefreshTokenRequest(rawRefreshToken));
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookieHelper.buildRefreshCookie(response.refreshToken()).toString())
                .body(response);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @RequestBody(required = false) LogoutRequest request,
            HttpServletRequest httpRequest) {
        String rawRefreshToken = resolveRefreshToken(
                request != null ? request.refreshToken() : null,
                httpRequest);
        if (rawRefreshToken != null) {
            authService.logout(new LogoutRequest(rawRefreshToken));
        }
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

    private String resolveRefreshToken(String bodyToken, HttpServletRequest httpRequest) {
        if (bodyToken != null && !bodyToken.isBlank()) {
            return bodyToken.trim();
        }
        return cookieHelper.extractFromRequest(httpRequest).orElse(null);
    }
}
