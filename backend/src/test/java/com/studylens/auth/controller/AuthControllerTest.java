package com.studylens.auth.controller;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.studylens.auth.dto.AuthResponse;
import com.studylens.auth.dto.AuthUserResponse;
import com.studylens.auth.exception.AuthErrorCode;
import com.studylens.auth.exception.AuthException;
import com.studylens.auth.model.AuthProvider;
import com.studylens.auth.model.User;
import com.studylens.auth.service.AuthService;
import com.studylens.auth.service.AuthSessionResult;
import com.studylens.common.config.AppProperties;
import com.studylens.common.config.SecurityConfig;
import com.studylens.common.exception.GlobalExceptionHandler;
import com.studylens.common.security.JwtAuthenticationFilter;
import com.studylens.common.security.JwtService;
import com.studylens.common.security.RefreshTokenCookieHelper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = AuthController.class)
@Import({
    SecurityConfig.class,
    JwtAuthenticationFilter.class,
    JwtService.class,
    RefreshTokenCookieHelper.class,
    GlobalExceptionHandler.class
})
@EnableConfigurationProperties(AppProperties.class)
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private AuthService authService;

    @Test
    void registerReturnsCreatedUserWithoutSessionCookie() throws Exception {
        AuthUserResponse user = new AuthUserResponse("u-1", "Minh Anh", "minhanh@studylens.vn", AuthProvider.EMAIL);
        when(authService.register(any())).thenReturn(user);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Minh Anh",
                                  "email": "minhanh@studylens.vn",
                                  "password": "password123"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE))
                .andExpect(jsonPath("$.id").value("u-1"))
                .andExpect(jsonPath("$.email").value("minhanh@studylens.vn"))
                .andExpect(jsonPath("$.provider").value("email"));
    }

    @Test
    void registerRejectsInvalidPayloadWithValidationErrors() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "A",
                                  "email": "not-an-email",
                                  "password": "123"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.password").exists());
    }

    @Test
    void loginSetsHttpOnlyCookieAndOmitsRefreshTokenFromJson() throws Exception {
        AuthUserResponse user = new AuthUserResponse("u-1", "Minh Anh", "minhanh@studylens.vn", AuthProvider.EMAIL);
        when(authService.login(any()))
                .thenReturn(new AuthSessionResult(AuthResponse.bearer("access-jwt", 900L, user), "refresh-opaque"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "minhanh@studylens.vn",
                                  "password": "password123"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("studylens_refresh_token=refresh-opaque")))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("HttpOnly")))
                .andExpect(jsonPath("$.accessToken").value("access-jwt"))
                .andExpect(jsonPath("$.refreshToken").doesNotExist())
                .andExpect(jsonPath("$.user.provider").value("email"));
    }

    @Test
    void loginReturnsUnauthorizedOnInvalidCredentials() throws Exception {
        when(authService.login(any()))
                .thenThrow(new AuthException(
                        AuthErrorCode.INVALID_CREDENTIALS,
                        HttpStatus.UNAUTHORIZED,
                        "Email hoặc mật khẩu chưa chính xác."));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "loi@studylens.vn",
                                  "password": "wrongpassword"
                                }
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }

    @Test
    void refreshReadsExclusiveHttpOnlyCookieAndRotatesIt() throws Exception {
        AuthUserResponse user = new AuthUserResponse("u-1", "Minh Anh", "minhanh@studylens.vn", AuthProvider.EMAIL);
        when(authService.refresh("cookie-refresh"))
                .thenReturn(new AuthSessionResult(AuthResponse.bearer("new-access", 900L, user), "new-refresh"));

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("studylens_refresh_token", "cookie-refresh")))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("studylens_refresh_token=new-refresh")))
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("HttpOnly")))
                .andExpect(jsonPath("$.accessToken").value("new-access"))
                .andExpect(jsonPath("$.refreshToken").doesNotExist());
    }

    @Test
    void refreshReturnsUnauthorizedWhenCookieMissing() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_TOKEN"));
    }

    @Test
    void logoutRevokesCookieTokenAndClearsCookie() throws Exception {
        mockMvc.perform(post("/api/v1/auth/logout")
                        .cookie(new Cookie("studylens_refresh_token", "cookie-refresh")))
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

        verify(authService).logout("cookie-refresh");
    }

    @Test
    void meReturnsUnauthorizedWithoutToken() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_TOKEN"));
    }

    @Test
    void meReturnsCurrentUserWithValidBearerToken() throws Exception {
        User user = new User("Minh Anh", "minhanh@studylens.vn", "hash", AuthProvider.EMAIL, null);
        user.setId("u-1");
        String accessToken = jwtService.generateAccessToken(user);

        when(authService.getCurrentUser("u-1"))
                .thenReturn(new AuthUserResponse("u-1", "Minh Anh", "minhanh@studylens.vn", AuthProvider.EMAIL));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("u-1"))
                .andExpect(jsonPath("$.email").value("minhanh@studylens.vn"))
                .andExpect(jsonPath("$.provider").value("email"));
    }
}
