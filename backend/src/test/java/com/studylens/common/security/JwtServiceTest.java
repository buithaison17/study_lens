package com.studylens.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.studylens.auth.model.AuthProvider;
import com.studylens.auth.model.User;
import com.studylens.common.config.AppProperties;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private static final String TEST_SECRET =
            "dGVzdC1zZWNyZXQta2V5LWZvci1zdHVkeWxlbnMtand0LXNlcnZpY2UtdGVzdHMtMjU2Yml0cw==";

    private static AppProperties props(String secret, long accessMs) {
        return new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Jwt(secret, accessMs, 604800000L),
                new AppProperties.Cookie("studylens_refresh_token", false, "Lax", ""),
                new AppProperties.Google("test-client-id"),
                new AppProperties.PasswordReset(15L),
                new AppProperties.OpenAi("", "https://api.openai.com/v1", "gpt-5.4-mini", 60),
                new AppProperties.Upload(15_728_640L, 60_000));
    }

    @Test
    void generateAndParseValidToken() {
        JwtService jwtService = new JwtService(props(TEST_SECRET, 900_000L));
        User user = new User("Minh Anh", "minhanh@studylens.vn", "hash", AuthProvider.EMAIL, null);
        user.setId("user-123");

        String token = jwtService.generateAccessToken(user);
        Optional<AuthPrincipal> parsed = jwtService.parseAccessToken(token);

        assertThat(parsed).isPresent();
        assertThat(parsed.get().id()).isEqualTo("user-123");
        assertThat(parsed.get().email()).isEqualTo("minhanh@studylens.vn");
        assertThat(parsed.get().fullName()).isEqualTo("Minh Anh");
        assertThat(parsed.get().provider()).isEqualTo(AuthProvider.EMAIL);
    }

    @Test
    void parseReturnsEmptyForTamperedOrInvalidToken() {
        JwtService jwtService = new JwtService(props(TEST_SECRET, 900_000L));
        assertThat(jwtService.parseAccessToken("not.a.valid.jwt")).isEmpty();
    }

    @Test
    void constructorRejectsShortSecret() {
        assertThatThrownBy(() -> new JwtService(props("short", 900_000L)))
                .isInstanceOf(IllegalStateException.class);
    }
}
