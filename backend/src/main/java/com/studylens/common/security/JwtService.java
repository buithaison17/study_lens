package com.studylens.common.security;

import com.studylens.auth.model.AuthProvider;
import com.studylens.auth.model.User;
import com.studylens.common.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private static final String CLAIM_EMAIL = "email";
    private static final String CLAIM_FULL_NAME = "fullName";
    private static final String CLAIM_PROVIDER = "provider";

    private final SecretKey signingKey;
    private final long accessTokenExpirationMs;

    public JwtService(AppProperties properties) {
        this.signingKey = buildSigningKey(properties.jwt().secret());
        this.accessTokenExpirationMs = properties.jwt().accessTokenExpirationMs();
    }

    public String generateAccessToken(User user) {
        Instant now = Instant.now();
        Instant expiresAt = now.plusMillis(accessTokenExpirationMs);

        return Jwts.builder()
                .subject(user.getId())
                .claim(CLAIM_EMAIL, user.getEmail())
                .claim(CLAIM_FULL_NAME, user.getFullName())
                .claim(CLAIM_PROVIDER, user.getProvider().getValue())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
    }

    public Optional<AuthPrincipal> parseAccessToken(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(signingKey)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            String id = claims.getSubject();
            String email = claims.get(CLAIM_EMAIL, String.class);
            String fullName = claims.get(CLAIM_FULL_NAME, String.class);
            String providerValue = claims.get(CLAIM_PROVIDER, String.class);

            if (id == null || email == null || fullName == null || providerValue == null) {
                return Optional.empty();
            }

            AuthProvider provider = "google".equalsIgnoreCase(providerValue)
                    ? AuthProvider.GOOGLE
                    : AuthProvider.EMAIL;

            return Optional.of(new AuthPrincipal(id, email, fullName, provider));
        } catch (JwtException | IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    public long getAccessTokenExpirationSeconds() {
        return accessTokenExpirationMs / 1000L;
    }

    private static SecretKey buildSigningKey(String configuredSecret) {
        byte[] keyBytes;
        try {
            keyBytes = Decoders.BASE64.decode(configuredSecret);
        } catch (IllegalArgumentException ex) {
            keyBytes = configuredSecret.getBytes(StandardCharsets.UTF_8);
        }
        if (keyBytes.length < 32) {
            throw new IllegalStateException("app.jwt.secret must be at least 256 bits (32 bytes)");
        }
        return Keys.hmacShaKeyFor(keyBytes);
    }
}
